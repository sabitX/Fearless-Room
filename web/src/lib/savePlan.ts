// savePlan.ts - "Use now or save": which of our comfort picks to play in this game,
// and which to keep for a later game of the Fearless series.
// Simple rules, so a coach can check every answer. Pure functions, like stats.ts.

import type { GameDraft } from '../types';
import { draftOrder } from './draft';
import { lockedBefore, poolByRole, rankPool, type ChampionCount } from './stats';

export const COMFORT_PICKS = 2; // picked at least this often in the sample = a comfort pick, not a one-time try
const CONTESTED_PICKS = 2; // the opponent picked it at least this often = they may take it before we can

export interface RolePlan {
  role: string;
  picked: string | null; // our pick in this role this game, when it is already made
  use: ChampionCount | null; // play this one now
  save: ChampionCount | null; // keep this one for a later game
  left: number; // our comfort picks in this role that Fearless has not locked (a ban only lasts one game)
  tight: boolean; // no spare champion for the games that may still come
  reason: string;
}

export interface SavePlan {
  gamesLeft: number; // how many games may still be played, this one included
  nothingToSave: '' | 'last' | 'must-win'; // why saving makes no sense now, or '' when it does
  roles: RolePlan[];
}

const games = (n: number) => `${n} ${n === 1 ? 'game' : 'games'}`;

/** The plan for the live game, which is the last one in the series. */
export function planSaves(
  ourPool: ChampionCount[],
  theirPool: ChampionCount[],
  roles: Record<string, string>,
  series: GameDraft[],
  gamesInSeries: number,
): SavePlan {
  const live = series[series.length - 1];
  const order = draftOrder(live.firstSide);
  const gamesLeft = gamesInSeries - series.length + 1;
  const losses = series.filter((g) => g.result === 'lost').length;
  const nothingToSave = gamesLeft <= 1 ? 'last' : losses === Math.ceil(gamesInSeries / 2) - 1 ? 'must-win' : '';

  // Picks are gone for the whole series. Bans are gone for this game only.
  const gone = new Set(lockedBefore(series, series.length - 1).keys());
  const bannedNow = new Set<string>();
  const ourPicks: string[] = [];
  live.slots.forEach((champion, i) => {
    if (!champion) return;
    if (order[i].type === 'ban') bannedNow.add(champion);
    else {
      gone.add(champion);
      if (order[i].side === live.ourSide) ourPicks.push(champion);
    }
  });

  const counts = new Map(ourPool.map((c) => [c.champion, c]));
  // Best first, in the same order as the comfort picks in the draft room.
  const ranked = rankPool(ourPool, 0, gone, ourPool.length).map((s) => counts.get(s.champion)!);
  const theirPicks = new Map(theirPool.map((c) => [c.champion, c.count]));

  const plan = poolByRole(ranked, roles, gone).map(({ role, open }): RolePlan => {
    const isComfort = (c: string) => counts.get(c)!.count >= COMFORT_PICKS;
    const left = open.filter(isComfort).length;
    const tight = left <= gamesLeft;
    const base = { role, picked: null, use: null, save: null, left, tight };

    const picked = ourPicks.find((c) => roles[c] === role);
    if (picked) return { ...base, picked, reason: `${left} left in this role for later games.` };

    const playable = open.filter((c) => !bannedNow.has(c));
    const [best, second] = playable.filter(isComfort).map((c) => counts.get(c)!);
    if (!best) {
      const why = left === 0 ? 'No comfort pick is left in this role.' : 'Our comfort picks in this role are banned this game.';
      return { ...base, use: counts.get(playable[0]) ?? null, reason: playable[0] ? `${why} This is the best of the rest.` : why };
    }
    const use = { ...base, use: best };

    // Last game or one loss from the end: the panel says it once above the rows, so the rows add nothing.
    if (nothingToSave) return { ...use, reason: '' };
    if (!tight) return { ...use, reason: `Enough choices: ${left} comfort picks for up to ${games(gamesLeft)}.` };
    if (left === 1) return { ...use, reason: `The only comfort pick left for up to ${games(gamesLeft)}.` };
    const theirs = theirPicks.get(best.champion) ?? 0;
    if (theirs >= CONTESTED_PICKS) {
      return { ...use, reason: `Few choices, but the opponent picked it in ${games(theirs)} and may take it. Do not wait.` };
    }
    if (!second) return { ...use, reason: 'The only comfort pick not banned this game.' };
    return { ...base, use: second, save: best, reason: `Few choices: ${left} comfort picks for up to ${games(gamesLeft)}.` };
  });

  return { gamesLeft, nothingToSave, roles: plan };
}

export const MAIN_PICKS_PER_ROLE = 2;

/**
 * Our main picks: in each role, our best two comfort picks still open, in the same order as "Use now or save".
 * A ban idea in this list is a clash: the app would tell the coach to ban a champion the team wants to play.
 * Returns champion -> how often we picked it.
 */
export function ourMainPicks(
  ourPool: ChampionCount[],
  roles: Record<string, string>,
  unavailable: { has(champion: string): boolean },
): Map<string, number> {
  const counts = new Map(ourPool.map((c) => [c.champion, c.count]));
  const perRole = new Map<string, number>();
  const main = new Map<string, number>();
  for (const { champion } of rankPool(ourPool, 0, unavailable, ourPool.length)) {
    const count = counts.get(champion) ?? 0;
    const role = roles[champion] ?? '';
    const taken = perRole.get(role) ?? 0;
    if (count < COMFORT_PICKS || taken >= MAIN_PICKS_PER_ROLE) continue;
    perRole.set(role, taken + 1);
    main.set(champion, count);
  }
  return main;
}

/** The one sentence that explains the "We play it too" tag. */
export function playItTooNote(myTeam: string, opponent: string): string {
  return `We play it too: one of ${myTeam}'s two most played champions still open in that role. If you can pick it first, that takes it from ${opponent} for the rest of the series and frees this ban.`;
}

/** A warning when locking this champion leaves a role short for the games after this one, or ''. */
export function pickWarning(plan: SavePlan, ourPool: ChampionCount[], roles: Record<string, string>, champion: string): string {
  const row = plan.roles.find((r) => r.role === roles[champion]);
  if (!row || plan.nothingToSave || !ourPool.some((c) => c.champion === champion && c.count >= COMFORT_PICKS)) return '';
  const after = row.left - 1;
  const gamesAfter = plan.gamesLeft - 1;
  if (after >= gamesAfter) return '';
  return `After this pick, ${after === 0 ? 'no' : `only ${after}`} ${row.role} comfort ${after === 1 ? 'pick is' : 'picks are'} left for up to ${gamesAfter} more ${gamesAfter === 1 ? 'game' : 'games'}.`;
}
