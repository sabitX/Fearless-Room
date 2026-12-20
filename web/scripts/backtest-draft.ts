// backtest-draft.ts - checks two more ideas on real past drafts:
//   1. the guess for a team's next ban or pick (lib/predict.ts)
//   2. "Use now or save" (lib/savePlan.ts): do real teams hold back the picks it says to save?
// Run with: npm run backtest:draft

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Game, GameDraft, StatsFile } from '../src/types';
import { USUAL_ROLES } from '../src/lib/champions';
import { draftOrder, newGameDraft, type Side } from '../src/lib/draft';
import { draftHabits, guessStep } from '../src/lib/predict';
import { planSaves } from '../src/lib/savePlan';
import { championPool, earlierPicksOf, gamesOf, rankBans } from '../src/lib/stats';
import { orderedGames, tuningSeries } from './backtest';

const SAMPLE = 20;
const MINIMUM_HISTORY_GAMES = 10;
const ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];

type Roles = Record<string, string>;

/** Champion roles worked out from these games only (the same two steps as build_stats.py), so newer games stay unseen. */
export function rolesFrom(games: Game[]): Roles {
  const lineups = games.flatMap((g) => [g.blueLineup, g.redLineup]);
  const add = (map: Map<string, number[]>, key: string, i: number) => {
    const row = map.get(key) ?? ROLES.map(() => 0);
    row[i] += 1;
    map.set(key, row);
  };
  const best = (row: number[]) => row.indexOf(Math.max(...row));
  const players = new Map<string, number[]>();
  for (const lineup of lineups) lineup.slice(0, 5).forEach(([player], i) => add(players, player, i));
  const champions = new Map<string, number[]>();
  for (const lineup of lineups) for (const [player, champion] of lineup.slice(0, 5)) add(champions, champion, best(players.get(player)!));
  return { ...USUAL_ROLES, ...Object.fromEntries([...champions].map(([c, row]) => [c, ROLES[best(row)]])) };
}

/** A past game as a draft-room game for one team, or null when it does not have our 20 steps in order. */
export function toDraft(game: Game, team: string): GameDraft | null {
  const ourSide: Side = game.blue === team ? 'blue' : 'red';
  const first = (['blue', 'red'] as const).find((side) => {
    const order = draftOrder(side);
    return game.actions.length === 20 && game.actions.every((a, i) => a.type === order[i].type && a.team === game[order[i].side]);
  });
  if (!first) return null;
  return { ...newGameDraft(ourSide, first), slots: game.actions.map((a) => a.champion), result: game.winner === team ? 'won' : 'lost' };
}

interface Score {
  steps: number;
  top1: number;
  top3: number;
}

/** Guess every step of every game in the chosen part, with only earlier games. */
export function evaluateGuesses(games: Game[], roles: Roles, include: (g: Game) => boolean): Record<string, Score> {
  const totals: Record<string, Score> = {};
  const record = (name: string, ranked: string[], real: string) => {
    const row = (totals[name] ??= { steps: 0, top1: 0, top3: 0 });
    row.steps += 1;
    if (ranked[0] === real) row.top1 += 1;
    if (ranked.slice(0, 3).includes(real)) row.top3 += 1;
  };
  const locks = earlierPicksOf(games);

  games.forEach((game, index) => {
    if (!include(game)) return;
    const full = toDraft(game, game.blue);
    if (!full) return;
    const earlier = games.slice(0, index);
    for (const team of [game.blue, game.red]) {
      if (gamesOf(earlier, team, 0).length < MINIMUM_HISTORY_GAMES) continue;
      const other = team === game.blue ? game.red : game.blue;
      const habits = draftHabits(earlier, team, other, SAMPLE, roles);
      const teamGames = gamesOf(earlier, team, 0);
      game.actions.forEach((action, step) => {
        if (action.team !== team) return;
        const before: GameDraft = { ...full, slots: full.slots.map((c, i) => (i < step ? c : null)) };
        const gone = new Set([...locks.get(game)!, ...before.slots.filter((c) => c !== null)]);
        const guesses = guessStep(habits, before, step, roles, gone).map((g) => g.champion);
        record(`${action.type}s, new guess`, guesses, action.champion);
        if (action.type === 'pick') {
          const old = rankBans(teamGames, team, SAMPLE, roles, gone, 3).map((b) => b.champion);
          record('picks, ban score (used before)', old, action.champion);
        }
      });
    }
  });
  return totals;
}

export interface SaveScore {
  save: { roles: number; pickedBest: number; pickedNext: number; laterGames: number; openLater: number; pickedLater: number };
  play: { roles: number; pickedBest: number };
}

/**
 * For each role in each best-of-5 game, after all bans: did the team pick its best comfort pick?
 * "save" = the plan says to keep it, "play" = the plan says to use it now.
 * A best pick that the other team took is left out, because there was no choice.
 */
export function evaluateSaves(games: Game[], roles: Roles, include: (g: Game) => boolean = () => true): SaveScore {
  const score: SaveScore = {
    save: { roles: 0, pickedBest: 0, pickedNext: 0, laterGames: 0, openLater: 0, pickedLater: 0 },
    play: { roles: 0, pickedBest: 0 },
  };
  const bySeries = new Map<string, Game[]>();
  for (const g of games) if (g.format === 'best-of-5') bySeries.set(g.seriesId, [...(bySeries.get(g.seriesId) ?? []), g]);

  for (const series of bySeries.values()) {
    if (!include(series[0])) continue;
    const earlier = games.slice(0, games.indexOf(series[0]));
    for (const team of [series[0].blue, series[0].red]) {
      const other = team === series[0].blue ? series[0].red : series[0].blue;
      if (gamesOf(earlier, team, 0).length < MINIMUM_HISTORY_GAMES) continue;
      const ourPool = championPool(gamesOf(earlier, team, SAMPLE), team);
      const theirPool = championPool(gamesOf(earlier, other, SAMPLE), other);
      const drafts = series.map((g) => toDraft(g, team));
      const picks = (g: Game, who: string) => new Set(g.actions.filter((a) => a.type === 'pick' && a.team === who).map((a) => a.champion));

      for (let i = 0; i < series.length; i += 1) {
        // A missing game or an unusual draft would make the Fearless locks wrong, so stop there.
        if (series[i].gameNumber !== i + 1 || !drafts[i]) break;
        const order = draftOrder(drafts[i]!.firstSide);
        const bansOnly = { ...drafts[i]!, result: null, slots: drafts[i]!.slots.map((c, s) => (order[s].type === 'ban' ? c : null)) };
        const plan = planSaves(ourPool, theirPool, roles, [...(drafts.slice(0, i) as GameDraft[]), bansOnly], 5);
        if (plan.nothingToSave) continue;
        const ours = picks(series[i], team);
        const theirs = picks(series[i], other);
        for (const row of plan.roles) {
          if (row.left === 0 || !row.use) continue;
          const best = (row.save ?? row.use).champion;
          if (theirs.has(best)) continue;
          if (!row.save) {
            score.play.roles += 1;
            if (ours.has(best)) score.play.pickedBest += 1;
            continue;
          }
          score.save.roles += 1;
          if (ours.has(row.use.champion)) score.save.pickedNext += 1;
          if (ours.has(best)) {
            score.save.pickedBest += 1;
            continue;
          }
          // They held it back. Was it still there in a later game, and did they use it?
          const later = series.slice(i + 1);
          if (later.length === 0) continue;
          score.save.laterGames += 1;
          const next = later[0];
          if (!next.actions.some((a) => a.champion === best && (a.type === 'ban' || a.team === other))) score.save.openLater += 1;
          if (later.some((g) => picks(g, team).has(best))) score.save.pickedLater += 1;
        }
      }
    }
  }
  return score;
}

function main(): void {
  const dataPath = fileURLToPath(new URL('../public/data/stats.json', import.meta.url));
  const stats = JSON.parse(readFileSync(dataPath, 'utf8')) as StatsFile;
  const games = orderedGames(stats.games);
  const tuning = tuningSeries(games);
  const roles = rolesFrom(games.filter((g) => tuning.has(g.seriesId)));
  const percent = (part: number, all: number) => `${all === 0 ? 0 : ((100 * part) / all).toFixed(1)}%`;

  const only = process.argv[2]; // "guesses" or "saves", or nothing for both
  if (only !== 'saves') {
    console.log('Next ban or pick, newest 30% by date, only earlier games used:');
    for (const [name, s] of Object.entries(evaluateGuesses(games, roles, (g) => !tuning.has(g.seriesId)))) {
      console.log(`  ${name}: ${s.steps} steps, first guess right ${percent(s.top1, s.steps)}, in the top 3 ${percent(s.top3, s.steps)}`);
    }
  }
  if (only !== 'guesses') {
    const { save, play } = evaluateSaves(games, stats.roles);
    console.log('Use now or save, best-of-5 series:');
    console.log(`  Plan says play the best pick: ${play.roles} roles, team picked it ${percent(play.pickedBest, play.roles)}`);
    console.log(`  Plan says save the best pick: ${save.roles} roles, team picked it anyway ${percent(save.pickedBest, save.roles)}, picked the suggested one ${percent(save.pickedNext, save.roles)}`);
    console.log(`  Held back with a later game: ${save.laterGames}, open in the next game ${percent(save.openLater, save.laterGames)}, used later ${percent(save.pickedLater, save.laterGames)}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
