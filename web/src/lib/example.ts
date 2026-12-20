// example.ts - finds a real past series to show as the example on the home page.

import type { Game, GameDraft } from '../types';
import { DRAFT_ORDER, newGameDraft, type Side } from './draft';

const FINISHED_GAMES = 3; // the example opens at Game 4, with three games already played

export interface ExampleSeries {
  myTeam: string;
  opponent: string;
  date: string;
  /** Only the games played before this series, so suggestions cannot "know" what happened in it. */
  gamesBefore: Game[];
  /** Games 1 to 3 as they were really drafted, then an empty Game 4. */
  series: GameDraft[];
}

/** True when a past draft has all 20 steps in the same order as our draft room. */
function fitsDraftOrder(g: Game): boolean {
  return (
    g.actions.length === DRAFT_ORDER.length &&
    g.actions.every((a, i) => a.type === DRAFT_ORDER[i].type && a.team === g[DRAFT_ORDER[i].side])
  );
}

/**
 * The newest best-of-5 that reached Game 4, with Cloud9 in it if possible.
 * allGames must be sorted oldest first. Returns null when no series fits.
 */
export function findExampleSeries(allGames: Game[]): ExampleSeries | null {
  const bySeries = new Map<string, Game[]>();
  for (const g of allGames) {
    if (g.format === 'best-of-5') bySeries.set(g.seriesId, [...(bySeries.get(g.seriesId) ?? []), g]);
  }
  const usable = [...bySeries.values()]
    .filter((s) => s.length > FINISHED_GAMES && s.slice(0, FINISHED_GAMES).every(fitsDraftOrder))
    .reverse(); // newest first

  const isCloud9 = (team: string) => team.startsWith('Cloud9');
  const games = usable.find((s) => isCloud9(s[0].blue) || isCloud9(s[0].red)) ?? usable[0];
  if (!games) return null;

  const [first] = games;
  const myTeam = isCloud9(first.red) ? first.red : first.blue;
  const opponent = myTeam === first.blue ? first.red : first.blue;
  const sideOf = (g: Game): Side => (g.blue === myTeam ? 'blue' : 'red');

  return {
    myTeam,
    opponent,
    date: first.date,
    gamesBefore: allGames.slice(0, allGames.indexOf(first)),
    series: [
      ...games.slice(0, FINISHED_GAMES).map((g): GameDraft => ({
        slots: g.actions.map((a) => a.champion),
        ourSide: sideOf(g),
        result: g.winner === myTeam ? 'won' : 'lost',
      })),
      newGameDraft(sideOf(games[FINISHED_GAMES])),
    ],
  };
}
