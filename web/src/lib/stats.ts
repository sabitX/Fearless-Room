// stats.ts - every calculation the app does on the games list.
// All functions are "pure": same input -> same output, no side effects.
// That makes them easy to test and easy to explain.

import type { Game, GameDraft } from '../types';
import { DRAFT_ORDER, PHASES, phaseOf, type Phase } from './draft';

/** All team names, the team with the most games first. */
export function listTeams(games: Game[]): string[] {
  const count = new Map<string, number>();
  for (const g of games) {
    count.set(g.blue, (count.get(g.blue) ?? 0) + 1);
    count.set(g.red, (count.get(g.red) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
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
  return draft.slots.filter((c, i): c is string => c !== null && DRAFT_ORDER[i].type === 'pick');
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
