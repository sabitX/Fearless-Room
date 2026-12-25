// roles.ts - which role each champion is played in, worked out from the line-ups.
// The same steps, with the same whole numbers, as champion_roles() in scripts/build_stats.py.
//
// GRID has no role field, and its player order is often mixed. But every team has exactly one player
// in each role, so in every line-up we look for the split of five roles that fits best.

import type { Game } from '../types';
import { USUAL_ROLES } from './champions';

export const ROLE_NAMES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];

// The points a player or champion has for each role.
const START_POINTS = 3; // everyone, for every role, so nothing is impossible
const SLOT_POINTS = 1; // a player, for each game in this list position
const USUAL_POINTS = 60; // a champion, for the role it is usually played in
const GAME_POINTS = 10; // for each game in which we gave them the role
const ROUNDS = 6; // the roles stop changing before this

type Points = Map<string, number[]>;

/** Every way to give five players the five roles, in the same order as Python's itertools.permutations. */
const ROLE_ORDERS: number[][] = (function orders(left: number[]): number[][] {
  if (left.length === 0) return [[]];
  return left.flatMap((role) => orders(left.filter((r) => r !== role)).map((rest) => [role, ...rest]));
})([0, 1, 2, 3, 4]);

/** How well each role fits, as whole numbers, so Python and the browser get the same answer. */
function fit(points: number[]): number[] {
  const total = points.reduce((sum, p) => sum + p, 0);
  return points.map((p) => Math.floor(Math.log(p / total) * 1_000_000 + 0.5));
}

const copy = (from: Points): Points => new Map([...from].map(([name, points]) => [name, [...points]]));
const fits = (from: Points): Points => new Map([...from].map(([name, points]) => [name, fit(points)]));

/** Plain string order, as Python sorts strings (not the locale's order). */
export function byCodePoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Each champion's role: the one it got most often. Its usual role counts as 6 extra games,
 * so one strange game does not change it. Line-ups that do not have five full entries are left out.
 */
export function championRoles(games: Game[]): Record<string, string> {
  const lineups = games
    .flatMap((g) => [g.blueLineup ?? [], g.redLineup ?? []])
    .filter((lineup) => lineup.length === 5 && lineup.every(([player, champion]) => player && champion));

  const playerStart: Points = new Map();
  const championStart: Points = new Map();
  for (const lineup of lineups) {
    lineup.forEach(([player, champion], slot) => {
      if (!playerStart.has(player)) playerStart.set(player, Array(5).fill(START_POINTS));
      playerStart.get(player)![slot] += SLOT_POINTS;
      if (championStart.has(champion)) return;
      const points = Array(5).fill(START_POINTS) as number[];
      const usual = ROLE_NAMES.indexOf(USUAL_ROLES[champion]);
      if (usual >= 0) points[usual] += USUAL_POINTS;
      championStart.set(champion, points);
    });
  }

  let players = playerStart;
  let champions = championStart;
  for (let round = 0; round < ROUNDS; round++) {
    const playerFit = fits(players);
    const championFit = fits(champions);
    players = copy(playerStart);
    champions = copy(championStart);
    for (const lineup of lineups) {
      const table = lineup.map(([player, champion]) => {
        const own = playerFit.get(player)!;
        return championFit.get(champion)!.map((points, role) => points + own[role]);
      });
      let best = ROLE_ORDERS[0];
      let bestScore = -Infinity;
      for (const order of ROLE_ORDERS) {
        const score = table[0][order[0]] + table[1][order[1]] + table[2][order[2]] + table[3][order[3]] + table[4][order[4]];
        if (score > bestScore) {
          best = order;
          bestScore = score;
        }
      }
      lineup.forEach(([player, champion], i) => {
        players.get(player)![best[i]] += GAME_POINTS;
        champions.get(champion)![best[i]] += GAME_POINTS;
      });
    }
  }

  return Object.fromEntries(
    [...champions.keys()].sort(byCodePoint).map((champion) => {
      const points = champions.get(champion)!;
      return [champion, ROLE_NAMES[points.indexOf(Math.max(...points))]];
    }),
  );
}
