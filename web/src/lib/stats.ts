// stats.ts - every calculation the app does on the games list.
// All functions are "pure": same input -> same output, no side effects.
// That makes them easy to test and easy to explain.

import type { Game, GameDraft } from '../types';
import { PHASES, phaseOf, stepType, type Phase, type Side } from './draft';
import { formatDate } from './format';

export type GameStage = '1' | '2' | '3+';

/** All team names, the team with the most games first. */
export function listTeams(games: Game[]): string[] {
  const count = new Map<string, number>();
  for (const g of games) {
    count.set(g.blue, (count.get(g.blue) ?? 0) + 1);
    count.set(g.red, (count.get(g.red) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

/** Choose default teams, preferring Cloud9 for my team when available. */
export function initialTeamSelection(teams: string[], allGames: Game[] = []): { myTeam: string; opponent: string } {
  const myTeam = teams.find((team) => team.startsWith('Cloud9')) ?? teams[0] ?? '';
  const last = gamesOf(allGames, myTeam, 1)[0]; // their last opponent: same league, recent games
  const lastOpponent = last ? (last.blue === myTeam ? last.red : last.blue) : '';
  const opponent = teams.includes(lastOpponent) ? lastOpponent : (teams.find((team) => team !== myTeam) ?? '');
  return { myTeam, opponent };
}

/** All champion names seen in any draft, A to Z. */
export function listChampions(games: Game[]): string[] {
  const names = new Set<string>();
  for (const g of games) for (const a of g.actions) names.add(a.champion);
  return [...names].sort();
}

/**
 * The games a team played, newest last.
 * limit = how many of their most recent games to keep (0 = all).
 */
export function gamesOf(games: Game[], team: string, limit: number): Game[] {
  const played = games.filter((g) => g.blue === team || g.red === team);
  return limit > 0 ? played.slice(-limit) : played;
}

const OLD_AFTER_DAYS = 180; // half a year without a game before the newest one in the data = last season
const STALE_AFTER_DAYS = 60; // two months behind = several patches behind, so say which patch the numbers are from
const SMALL_SAMPLE = 20; // fewer games than this is a thin sample

/** How far a team's numbers can be trusted. sample = the chosen number of games (0 = all). */
export interface SampleCheck {
  games: number; // all their games in the data
  lastPlayed: string; // YYYY-MM-DD, or '' when they have no games
  lastPatch: string; // the patch of their newest game, or ''
  newest: string; // the newest game in the whole data: date and patch
  newestPatch: string;
  old: boolean; // last season: put them under "Older data only" in the team menus
  stale: boolean; // two months or more behind the newest game (also true when old)
  small: boolean;
}

export function checkSample(allGames: Game[], team: string, sample: number): SampleCheck {
  const played = gamesOf(allGames, team, 0);
  const last = allGames[allGames.length - 1];
  const newest = last?.date ?? '';
  const newestPatch = last?.patch ?? '';
  if (played.length === 0) return { games: 0, lastPlayed: '', lastPatch: '', newest, newestPatch, old: false, stale: false, small: true };
  const mine = played[played.length - 1];
  const daysBehind = (Date.parse(newest) - Date.parse(mine.date)) / 86_400_000;
  return {
    games: played.length,
    lastPlayed: mine.date,
    lastPatch: mine.patch,
    newest,
    newestPatch,
    old: daysBehind > OLD_AFTER_DAYS,
    stale: daysBehind > STALE_AFTER_DAYS,
    small: played.length < SMALL_SAMPLE && (sample === 0 || played.length < sample),
  };
}

/** The same check as one sentence for the coach, or '' when the data is fine. */
export function sampleWarning(allGames: Game[], team: string, sample: number): string {
  const { games, lastPlayed, lastPatch, newest, newestPatch, old, stale, small } = checkSample(allGames, team, sample);
  if (games === 0) return `No games of ${team} in the data.`;
  const count = `only ${games} ${games === 1 ? 'game' : 'games'} of ${team} in the data`;
  const patch = (p: string) => (p ? ` (patch ${p})` : '');
  const when = `${formatDate(lastPlayed)}${patch(lastPatch)}`;
  const runsTo = `The data runs to ${formatDate(newest)}${patch(newestPatch)}`;
  if (old && small) return `Old and thin data: ${count}, the last one on ${when}. Their team and style may have changed.`;
  if (old) return `Old data: ${team} last played on ${when}. Their team and style may have changed.`;
  if (stale && small) return `Not recent and thin: ${count}, the last one on ${when}. ${runsTo}, so their picks may have changed.`;
  if (stale) return `Not recent: ${team} last played on ${when}. ${runsTo}, so their picks may have changed.`;
  if (small) return `Thin data: ${count}. Treat the numbers as hints.`;
  return '';
}

/** A name such as "CupTest1" in the data is a tournament test account, so we do not know who played. */
const TEST_ACCOUNT = /test\d+$/i;

/** A warning when the five players of a team's last game played less than half of the sample together, or ''. */
export function lineupWarning(allGames: Game[], team: string, sample: number): string {
  const lineups = gamesOf(allGames, team, sample).map((g) => ((g.blue === team ? g.blueLineup : g.redLineup) ?? []).map(([player]) => player));
  const now = lineups[lineups.length - 1] ?? [];
  if (now.length !== 5 || lineups.length < 5) return '';
  const known = (five: string[]) => five.filter((player) => !TEST_ACCOUNT.test(player));
  const nowKnown = known(now);
  // A test account may be anyone, so it never counts as a change.
  const together = lineups.filter((five) => {
    const theirs = known(five);
    return nowKnown.filter((player) => theirs.includes(player)).length >= Math.min(nowKnown.length, theirs.length);
  }).length;
  if (together >= lineups.length / 2) return '';
  const fresh = nowKnown.filter((player) => lineups.filter((five) => five.includes(player)).length < lineups.length / 2);
  const names = fresh.length > 0 ? ` New: ${fresh.join(', ')}.` : '';
  return `Line-up change: the five players of the last ${team} game played together in only ${together} of these ${lineups.length} games.${names} Some picks may belong to other players.`;
}

/** The patches a team played on, newest first, with how many games on each. allGames is oldest first. */
export function patchesOf(allGames: Game[], team: string): { patch: string; games: number }[] {
  const count = new Map<string, number>();
  for (const g of gamesOf(allGames, team, 0).reverse()) count.set(g.patch, (count.get(g.patch) ?? 0) + 1);
  return [...count.entries()].map(([patch, games]) => ({ patch, games }));
}

/** A team's games on one patch, side, and/or game stage. An empty filter value means "any". */
export function filterGames(
  allGames: Game[],
  team: string,
  filter: { patch: string; side: Side | ''; stage?: GameStage | '' },
): Game[] {
  return gamesOf(allGames, team, 0).filter(
    (g) =>
      (filter.patch === '' || g.patch === filter.patch) &&
      (filter.side === '' || g[filter.side] === team) &&
      (filter.stage === undefined || filter.stage === '' ||
        (filter.stage === '1' ? g.gameNumber === 1 : filter.stage === '2' ? g.gameNumber === 2 : g.gameNumber >= 3)),
  );
}

/** One row of a "top champions" table, with the evidence behind it. */
export interface ChampionCount {
  champion: string;
  count: number; // in how many games it happened
  wins: number; // how many of those games the team won
}

/** Sort counts from most to least common, then A to Z for ties. */
function sortCounts(map: Map<string, ChampionCount>): ChampionCount[] {
  return [...map.values()].sort((a, b) => b.count - a.count || a.champion.localeCompare(b.champion));
}

export interface StageChampionCount {
  champion: string;
  count: number;
}

export interface StageTendencies {
  games: number;
  from: string; // date of the oldest game in this stage's sample, '' when none
  to: string; // date of the newest one
  patchFrom: string; // patch of the oldest game, '' when none
  patchTo: string; // patch of the newest one
  picks: StageChampionCount[];
  bans: StageChampionCount[];
}

function topActions(teamGames: Game[], team: string, type: 'pick' | 'ban'): StageChampionCount[] {
  const counts = new Map<string, number>();
  for (const game of teamGames) {
    const champions = new Set(
      game.actions.filter((action) => action.team === team && action.type === type).map((action) => action.champion),
    );
    for (const champion of champions) counts.set(champion, (counts.get(champion) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([champion, count]) => ({ champion, count }))
    .sort((a, b) => b.count - a.count || a.champion.localeCompare(b.champion))
    .slice(0, 3);
}

/** The team's top picks and bans in each game stage, after patch/side filters and a per-stage sample limit. */
export function draftByStage(
  allGames: Game[],
  team: string,
  filter: { patch: string; side: Side | '' },
  sample: number,
): Record<GameStage, StageTendencies> {
  const summarize = (stage: GameStage): StageTendencies => {
    const teamGames = gamesOf(filterGames(allGames, team, { ...filter, stage }), team, sample);
    const byDate = [...teamGames].sort((a, b) => a.date.localeCompare(b.date));
    return {
      games: teamGames.length,
      from: byDate[0]?.date ?? '',
      to: byDate.at(-1)?.date ?? '',
      patchFrom: byDate[0]?.patch ?? '',
      patchTo: byDate.at(-1)?.patch ?? '',
      picks: topActions(teamGames, team, 'pick'),
      bans: topActions(teamGames, team, 'ban'),
    };
  };

  return { '1': summarize('1'), '2': summarize('2'), '3+': summarize('3+') };
}

/**
 * Opponent tendencies: for each draft phase, which champions the team
 * picked or banned, and in how many of the games.
 */
export function tendenciesByPhase(teamGames: Game[], team: string): Record<Phase, ChampionCount[]> {
  // One counter per phase.
  const perPhase = new Map<Phase, Map<string, ChampionCount>>();
  for (const p of PHASES) perPhase.set(p, new Map());

  for (const g of teamGames) {
    const won = g.winner === team;
    for (const a of g.actions) {
      if (a.team !== team) continue; // only the team's own actions
      const counter = perPhase.get(phaseOf(a.seq))!;
      const row = counter.get(a.champion) ?? { champion: a.champion, count: 0, wins: 0 };
      row.count += 1;
      if (won) row.wins += 1;
      counter.set(a.champion, row);
    }
  }

  const result = {} as Record<Phase, ChampionCount[]>;
  for (const p of PHASES) result[p] = sortCounts(perPhase.get(p)!);
  return result;
}

/** Every champion the team picked (any phase), most-picked first. This is their "pool". */
export function championPool(teamGames: Game[], team: string): ChampionCount[] {
  const counter = new Map<string, ChampionCount>();
  for (const g of teamGames) {
    const won = g.winner === team;
    for (const a of g.actions) {
      if (a.team !== team || a.type !== 'pick') continue;
      const row = counter.get(a.champion) ?? { champion: a.champion, count: 0, wins: 0 };
      row.count += 1;
      if (won) row.wins += 1;
      counter.set(a.champion, row);
    }
  }
  return sortCounts(counter);
}

/** Wins and losses of a team in a list of games. */
export function record(teamGames: Game[], team: string): { wins: number; losses: number } {
  const wins = teamGames.filter((g) => g.winner === team).length;
  return { wins, losses: teamGames.length - wins };
}

/** Real numbers about one champion for one team, for the scout card. */
export interface ChampionScout {
  games: number; // sample size
  picked: number; // games the team picked it
  wins: number; // of those, games they won
  banned: number; // games the team banned it
}

export function scoutChampion(teamGames: Game[], team: string, champion: string): ChampionScout {
  let picked = 0;
  let wins = 0;
  let banned = 0;
  for (const g of teamGames) {
    const mine = g.actions.filter((a) => a.team === team && a.champion === champion);
    if (mine.some((a) => a.type === 'pick')) {
      picked += 1;
      if (g.winner === team) wins += 1;
    }
    if (mine.some((a) => a.type === 'ban')) banned += 1;
  }
  return { games: teamGames.length, picked, wins, banned };
}

/** The champions picked (not banned) in one drafted game. */
export function picksOf(draft: GameDraft): string[] {
  return draft.slots.filter((c, i): c is string => c !== null && stepType(i) === 'pick');
}

/**
 * Fearless rule: a champion picked by EITHER team in an earlier game of the
 * series cannot be picked again in this series.
 * Returns champion -> the game number (1-based) that locked it, for games before `gameIndex` (0-based).
 */
export function lockedBefore(series: GameDraft[], gameIndex: number): Map<string, number> {
  const locked = new Map<string, number>();
  for (let i = 0; i < gameIndex && i < series.length; i++) {
    for (const c of picksOf(series[i])) locked.set(c, i + 1);
  }
  return locked;
}

const ROLE_ORDER = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];

export const LOW_POOL = 2; // this many open champions or fewer in a role is a warning

/** One role of a team's pool: how many champions they picked there, and which are still open. */
export interface RolePool {
  role: string;
  total: number;
  open: string[]; // most picked first
}

/** Split a pool by role and drop the champions that are not available. */
export function poolByRole(
  pool: ChampionCount[],
  roles: Record<string, string>,
  unavailable: { has(champion: string): boolean },
): RolePool[] {
  return ROLE_ORDER.map((role) => {
    const inRole = pool.map((c) => c.champion).filter((c) => roles[c] === role);
    return { role, total: inRole.length, open: inRole.filter((c) => !unavailable.has(c)) };
  });
}

/** How many champions of a pool were open at the start of each game drafted so far. */
export function openPerGame(pool: ChampionCount[], series: GameDraft[]): number[] {
  return series.map((_, i) => {
    const locked = lockedBefore(series, i);
    return pool.filter((c) => !locked.has(c.champion)).length;
  });
}

/** A pick or ban idea with the reason we show to the coach. */
export interface Suggestion {
  champion: string;
  picked: number; // games picked in the sample
  wins: number; // of those, games won
  score: number;
  reason: string;
}

/**
 * Rank a team's pool, skipping champions that are not available.
 *
 * Idea (simple on purpose so it is easy to explain):
 *   score = times picked + times won with it.
 *   A champion picked often AND won with scores highest.
 *
 * Used for:
 *   - ban suggestions  (the OPPONENT's pool: take away their best champions)
 *   - pick suggestions (OUR pool: our most reliable comfort picks)
 */
export function rankPool(
  pool: ChampionCount[],
  sampleSize: number,
  unavailable: { has(champion: string): boolean },
  howMany = 5,
): Suggestion[] {
  return pool
    .filter((c) => !unavailable.has(c.champion))
    .map((c) => ({
      champion: c.champion,
      picked: c.count,
      wins: c.wins,
      score: c.count + c.wins,
      reason: `Picked in ${c.count} of ${sampleSize} games, won ${c.wins} of those ${c.count}.`,
    }))
    .sort((a, b) => b.score - a.score || a.champion.localeCompare(b.champion))
    .slice(0, howMany);
}

const RECENCY_HALF_LIFE_GAMES = 10; // The recency weight halves every ten games.
const PRIOR_COUNT = 2; // Two prior observations smooth the availability and win estimates.
const WIN_RATE_PRIOR_GAMES = 4; // Four prior games temper the win-rate estimate.

export const LIMITED_EVIDENCE = 5; // available in fewer games than this = say the evidence is limited

/** A ranked ban option with its availability and role evidence. */
export interface BanSuggestion {
  champion: string;
  picked: number;
  wins: number;
  available: number;
  openInRole: number;
  pickRate: number; // the three parts of the score, each 0 to 1
  winRate: number;
  roleShare: number;
  limited: boolean; // few games to go on, so the coach should be careful
  score: number;
  reason: string;
}

/** For each game, the champions already picked in earlier games of its series (the Fearless locks). */
export function earlierPicksOf(allGames: Game[]): Map<Game, Set<string>> {
  const gamesBySeries = new Map<string, Game[]>();
  for (const game of allGames) {
    const seriesGames = gamesBySeries.get(game.seriesId) ?? [];
    seriesGames.push(game);
    gamesBySeries.set(game.seriesId, seriesGames);
  }

  const earlierPicksByGame = new Map<Game, Set<string>>();
  for (const seriesGames of gamesBySeries.values()) {
    const orderedGames = [...seriesGames].sort((a, b) => a.gameNumber - b.gameNumber);
    const picksInEarlierGames = new Set<string>();
    let groupStart = 0;
    while (groupStart < orderedGames.length) {
      let groupEnd = groupStart + 1;
      while (groupEnd < orderedGames.length && orderedGames[groupEnd].gameNumber === orderedGames[groupStart].gameNumber) {
        groupEnd += 1;
      }

      const earlierPicks = new Set(picksInEarlierGames);
      for (let i = groupStart; i < groupEnd; i += 1) earlierPicksByGame.set(orderedGames[i], earlierPicks);
      for (let i = groupStart; i < groupEnd; i += 1) {
        for (const action of orderedGames[i].actions) {
          if (action.type === 'pick') picksInEarlierGames.add(action.champion);
        }
      }
      groupStart = groupEnd;
    }
  }
  return earlierPicksByGame;
}

/** Rank the team's sampled champion pool using availability, recency, and role share. */
export function rankBans(
  allGames: Game[],
  team: string,
  limit: number,
  roles: Record<string, string>,
  unavailable: { has(champion: string): boolean },
  howMany = 5,
): BanSuggestion[] {
  const sample = gamesOf(allGames, team, limit);
  const earlierPicksByGame = earlierPicksOf(allGames);

  const champions = new Set<string>();
  const sampledGames = sample.map((game, index) => {
    const pickedByTeam = new Set<string>();
    const blocked = new Set<string>();
    for (const action of game.actions) {
      if (action.type === 'ban' || (action.type === 'pick' && action.team !== team)) blocked.add(action.champion);
      if (action.team === team && action.type === 'pick') {
        champions.add(action.champion);
        pickedByTeam.add(action.champion);
      }
    }
    for (const champion of earlierPicksByGame.get(game) ?? []) blocked.add(champion);
    return {
      game,
      weight: 0.5 ** ((sample.length - index - 1) / RECENCY_HALF_LIFE_GAMES),
      pickedByTeam,
      blocked,
    };
  });

  const pool = [...champions].map((champion) => {
    let weightedPicks = 0;
    let weightedAvailable = 0;
    let picked = 0;
    let wins = 0;
    let available = 0;

    sampledGames.forEach(({ game, weight, pickedByTeam, blocked }) => {
      if (pickedByTeam.has(champion)) {
        picked += 1;
        available += 1;
        weightedPicks += weight;
        weightedAvailable += weight;
        if (game.winner === team) wins += 1;
        return;
      }

      if (!blocked.has(champion)) {
        available += 1;
        weightedAvailable += weight;
      }
    });

    return {
      champion,
      picked,
      wins,
      available,
      pickRate: weightedPicks / (weightedAvailable + PRIOR_COUNT),
      winRate: (wins + PRIOR_COUNT) / (picked + WIN_RATE_PRIOR_GAMES),
    };
  });

  const roleStats = new Map<string, { count: number; pickRate: number }>();
  for (const champion of pool) {
    const role = roles[champion.champion];
    if (!role || unavailable.has(champion.champion)) continue;
    const current = roleStats.get(role) ?? { count: 0, pickRate: 0 };
    current.count += 1;
    current.pickRate += champion.pickRate;
    roleStats.set(role, current);
  }

  return pool
    .filter((champion) => !unavailable.has(champion.champion))
    .map((champion) => {
      const role = roles[champion.champion];
      const roleStatsForChampion = role ? roleStats.get(role) : undefined;
      const openInRole = roleStatsForChampion?.count ?? 0;
      const roleShare = roleStatsForChampion
        ? champion.pickRate / roleStatsForChampion.pickRate
        : 0;
      const score = (100 * champion.pickRate * (0.5 + champion.winRate) * (1 + roleShare)) / 3;
      const otherOpenInRole = openInRole - 1;
      const availableGameLabel = champion.available === 1 ? 'game' : 'games';
      const roleReason = role
        ? otherOpenInRole === 0
          ? ` No other ${role} picks still open.`
          : otherOpenInRole === 1
            ? ` Only 1 other ${role} pick still open.`
            : otherOpenInRole === 2
              ? ` Only 2 other ${role} picks still open.`
              : ` ${otherOpenInRole} other ${role} picks still open.`
        : ' Role unknown, so no role share is applied.';

      return {
        champion: champion.champion,
        picked: champion.picked,
        wins: champion.wins,
        available: champion.available,
        openInRole,
        pickRate: champion.pickRate,
        winRate: champion.winRate,
        roleShare,
        limited: champion.available < LIMITED_EVIDENCE,
        score,
        reason: `Picked in ${champion.picked} of ${champion.available} ${availableGameLabel} when available, won ${champion.wins}.${roleReason}`,
      };
    })
    .sort((a, b) => b.score - a.score || a.champion.localeCompare(b.champion))
    .slice(0, howMany);
}
