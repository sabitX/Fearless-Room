// predict.ts - guesses what a team will ban or pick next, from their past drafts.
//
// For every champion we count CHANCES: games where it was still open at this point of the
// draft and, for a pick, the team still needed its role. Then: how often did they take it?
// Other pro teams' drafts count too, because a team also follows what is strong right now.
// The weights were chosen on older matches and checked on newer ones (web/scripts/backtest.ts).

import type { Game, GameDraft } from '../types';
import { draftOrder, otherSide, stepType, type Side } from './draft';
import { earlierPicksOf, gamesOf, rankBans } from './stats';

const HALF_LIFE_GAMES = 10; // a team's older games count less: half after ten games
const TEAM_PRIOR = 2; // two extra "not taken" chances, so 1 of 1 does not look certain
const LEAGUE_GAMES = 200; // how many recent games of all teams show what is strong now
const LEAGUE_PRIOR = 4;
const LEAGUE_WEIGHT = 1.5;
const FILLED_ROLE = 0.05; // a second champion for the same role is rare, but flex picks happen

/** Where each part of the draft starts and ends (0-based steps, end not included). */
const PARTS = [
  { start: 0, end: 6 },
  { start: 6, end: 12 },
  { start: 12, end: 16 },
  { start: 16, end: 20 },
];
const partOf = (step: number) => PARTS.findIndex((p) => step < p.end);

interface Habit {
  taken: number;
  chances: number;
  rate: number; // recent games count more, and few chances pull it towards 0
}

export interface Habits {
  team: Map<string, Habit>[]; // one map per part of the draft
  league: Map<string, Habit>[];
  otherPickRate: Map<string, number>; // how often the other team picks a champion: a reason to ban it
}

export interface Guess {
  champion: string;
  taken: number;
  chances: number;
  score: number; // only for the order, not a percentage
  reason: string;
}

/** Count chances and choices for one part of the draft. Newest game last; weightOf gets how many games ago it was. */
function countPart(
  drafts: { game: Game; team: string }[],
  part: number,
  champions: string[],
  roles: Record<string, string>,
  locks: Map<Game, Set<string>>,
  weightOf: (gamesAgo: number) => number,
  prior: number,
): Map<string, Habit> {
  const { start, end } = PARTS[part];
  const isPick = stepType(start) === 'pick';
  const count = new Map(champions.map((c) => [c, { taken: 0, chances: 0, weightTaken: 0, weightChances: 0 }]));

  drafts.forEach(({ game, team }, index) => {
    const weight = weightOf(drafts.length - 1 - index);
    const gone = new Set(locks.get(game));
    const filled = new Set<string>();
    const mine = new Set<string>();
    game.actions.slice(0, end).forEach((a, step) => {
      if (step >= start && a.team === team) {
        mine.add(a.champion);
        return;
      }
      gone.add(a.champion);
      if (a.type === 'pick' && a.team === team && roles[a.champion]) filled.add(roles[a.champion]);
    });
    for (const champion of champions) {
      const took = mine.has(champion);
      if (!took && (gone.has(champion) || (isPick && filled.has(roles[champion])))) continue;
      const row = count.get(champion)!;
      row.chances += 1;
      row.weightChances += weight;
      if (took) {
        row.taken += 1;
        row.weightTaken += weight;
      }
    }
  });

  return new Map(
    [...count].map(([champion, r]) => [champion, { taken: r.taken, chances: r.chances, rate: r.weightTaken / (r.weightChances + prior) }]),
  );
}

/** Everything the guesses need about a team. Slow enough to keep (useMemo); guessing from it is fast. */
export function draftHabits(allGames: Game[], team: string, other: string, sample: number, roles: Record<string, string>): Habits {
  const isFull = (g: Game) => g.actions.length === 20;
  const locks = earlierPicksOf(allGames);
  const teamDrafts = gamesOf(allGames, team, sample).filter(isFull).map((game) => ({ game, team }));
  const leagueDrafts = allGames
    .slice(-LEAGUE_GAMES)
    .filter(isFull)
    .flatMap((game) => [{ game, team: game.blue }, { game, team: game.red }]);
  const champions = [...new Set([...teamDrafts, ...leagueDrafts].flatMap(({ game }) => game.actions.map((a) => a.champion)))];
  const fade = (gamesAgo: number) => 0.5 ** (gamesAgo / HALF_LIFE_GAMES);

  return {
    team: PARTS.map((_, part) => countPart(teamDrafts, part, champions, roles, locks, fade, TEAM_PRIOR)),
    league: PARTS.map((_, part) => countPart(leagueDrafts, part, champions, roles, locks, () => 1, LEAGUE_PRIOR)),
    otherPickRate: new Map(rankBans(allGames, other, sample, roles, new Set(), Infinity).map((b) => [b.champion, b.pickRate])),
  };
}

/** The roles a side has already picked in this game. */
export function filledRoles(draft: GameDraft, side: Side, roles: Record<string, string>): Set<string> {
  const order = draftOrder(draft.firstSide);
  return new Set(
    draft.slots.flatMap((c, i) => (c && order[i].type === 'pick' && order[i].side === side && roles[c] ? [roles[c]] : [])),
  );
}

/** The next empty step of this side, or -1 when it has none left. */
export function nextStepOf(draft: GameDraft, side: Side): number {
  return draftOrder(draft.firstSide).findIndex((s, i) => s.side === side && draft.slots[i] === null);
}

/** Best guesses for one step, most likely first. */
export function guessStep(
  habits: Habits,
  draft: GameDraft,
  step: number,
  roles: Record<string, string>,
  unavailable: { has(champion: string): boolean },
  howMany = 3,
): Guess[] {
  const part = partOf(step);
  const { type, side } = draftOrder(draft.firstSide)[step];
  // A pick needs a role of their own; a ban is aimed at a role the other team still needs.
  const filled = filledRoles(draft, type === 'pick' ? side : otherSide(side), roles);
  const verb = type === 'pick' ? 'Picked' : 'Banned';

  return [...habits.team[part].entries()]
    .filter(([champion]) => !unavailable.has(champion))
    .map(([champion, own]) => {
      const league = habits.league[part].get(champion)!;
      const otherPicks = type === 'ban' ? (habits.otherPickRate.get(champion) ?? 0) : 0;
      const score = (own.rate + LEAGUE_WEIGHT * league.rate + otherPicks) * (filled.has(roles[champion]) ? FILLED_ROLE : 1);
      const reason =
        own.taken > 0
          ? `${verb} in ${own.taken} of ${own.chances} chances at this point of the draft.`
          : league.taken > 0
            ? `Not one of their habits here. All teams: ${verb.toLowerCase()} in ${league.taken} of ${league.chances} chances.`
            : 'The other team picks it often, so it is a likely ban.';
      return { champion, taken: own.taken, chances: own.chances, score, reason };
    })
    .filter((g) => g.score > 0)
    .sort((a, b) => b.score - a.score || a.champion.localeCompare(b.champion))
    .slice(0, howMany);
}

const PRACTICE_CHOICES = 5; // the computer chooses among its best five, so two practice drafts are not the same

/**
 * What the computer drafts for the opponent in a practice draft: one of its best guesses,
 * the likely ones more often. It never picks two champions for the same role.
 * random = a number from 0 up to 1. Returns null only when no champion is open.
 */
export function practiceChoice(
  habits: Habits,
  draft: GameDraft,
  step: number,
  roles: Record<string, string>,
  champions: string[],
  unavailable: { has(champion: string): boolean },
  random: number,
): string | null {
  const { type, side } = draftOrder(draft.firstSide)[step];
  const filled = type === 'pick' ? filledRoles(draft, side, roles) : new Set<string>();
  const blocked = { has: (c: string) => unavailable.has(c) || filled.has(roles[c]) };
  const guesses = guessStep(habits, draft, step, roles, blocked, PRACTICE_CHOICES);
  if (guesses.length === 0) return champions.find((c) => !blocked.has(c)) ?? champions.find((c) => !unavailable.has(c)) ?? null;

  let left = random * guesses.reduce((sum, g) => sum + g.score, 0);
  for (const g of guesses) {
    left -= g.score;
    if (left < 0) return g.champion;
  }
  return guesses[0].champion;
}
