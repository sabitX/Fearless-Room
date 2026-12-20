import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Game, StatsFile } from '../src/types';
import { championPool, rankBans, rankPool } from '../src/lib/stats';

const MINIMUM_HISTORY_GAMES = 10;
const SAMPLE_SIZE = 20;
const TUNING_FRACTION = 0.7;

interface Metrics {
  drafts: number;
  banHits: number;
  poolHits: number;
  banDraftsWithHit: number;
  poolDraftsWithHit: number;
}

export function orderedGames(games: Game[]): Game[] {
  return [...games].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.seriesId.localeCompare(b.seriesId) ||
      a.gameNumber - b.gameNumber,
  );
}

export function tuningSeries(games: Game[]): Set<string> {
  const dates = [...new Set(games.map((game) => game.date))].sort();
  const tuningDateCount = Math.floor(dates.length * TUNING_FRACTION);
  const boundaryDate = dates[tuningDateCount];
  const result = new Set<string>();

  for (const game of games) {
    if (!boundaryDate || game.date < boundaryDate) result.add(game.seriesId);
  }

  return result;
}

function hitCount(ranked: { champion: string }[], picked: Set<string>): number {
  return ranked.filter(({ champion }) => picked.has(champion)).length;
}

export function rankForDraft(
  earlierGames: Game[],
  currentGame: Game,
  team: string,
  roles: Record<string, string>,
  sampleSize = SAMPLE_SIZE,
): { banRanked: ReturnType<typeof rankBans>; poolRanked: ReturnType<typeof rankPool> } {
  const unavailable = new Set(
    currentGame.actions.filter((action) => action.type === 'ban').map((action) => action.champion),
  );

  for (const earlier of earlierGames) {
    if (earlier.seriesId !== currentGame.seriesId || earlier.gameNumber >= currentGame.gameNumber) continue;
    for (const action of earlier.actions) {
      if (action.type === 'pick') unavailable.add(action.champion);
    }
  }

  const sample = earlierGames
    .filter((game) => game.blue === team || game.red === team)
    .slice(-sampleSize);

  return {
    banRanked: rankBans(earlierGames, team, sampleSize, roles, unavailable, 5),
    poolRanked: rankPool(championPool(sample, team), sample.length, unavailable, 5),
  };
}

export function evaluate(games: Game[], roles: Record<string, string>, tuning: Set<string>, isTuning: boolean): Metrics {
  const metrics: Metrics = {
    drafts: 0,
    banHits: 0,
    poolHits: 0,
    banDraftsWithHit: 0,
    poolDraftsWithHit: 0,
  };

  games.forEach((currentGame, gameIndex) => {
    if (tuning.has(currentGame.seriesId) !== isTuning) return;

    const earlierGames = games.slice(0, gameIndex);
    const teams = new Set([currentGame.blue, currentGame.red]);

    for (const team of teams) {
      const history = earlierGames.filter((game) => game.blue === team || game.red === team);
      if (history.length < MINIMUM_HISTORY_GAMES) continue;

      const picked = new Set(
        currentGame.actions
          .filter((action) => action.team === team && action.type === 'pick')
          .map((action) => action.champion),
      );
      const { banRanked, poolRanked } = rankForDraft(earlierGames, currentGame, team, roles);
      const banHits = hitCount(banRanked, picked);
      const poolHits = hitCount(poolRanked, picked);

      metrics.drafts += 1;
      metrics.banHits += banHits;
      metrics.poolHits += poolHits;
      if (banHits > 0) metrics.banDraftsWithHit += 1;
      if (poolHits > 0) metrics.poolDraftsWithHit += 1;
    }
  });

  return metrics;
}

function printMetrics(label: string, metrics: Metrics): void {
  const average = (hits: number) => (metrics.drafts === 0 ? 0 : hits / metrics.drafts);
  const percent = (draftsWithHit: number) =>
    metrics.drafts === 0 ? 0 : (100 * draftsWithHit) / metrics.drafts;

  console.log(`${label}: ${metrics.drafts} drafts tested`);
  console.log(
    `  rankBans: ${average(metrics.banHits).toFixed(2)} average hits out of 5; ${percent(metrics.banDraftsWithHit).toFixed(1)}% with at least 1 hit`,
  );
  console.log(
    `  rankPool: ${average(metrics.poolHits).toFixed(2)} average hits out of 5; ${percent(metrics.poolDraftsWithHit).toFixed(1)}% with at least 1 hit`,
  );
}

function main(): void {
  const dataPath = fileURLToPath(new URL('../public/data/stats.json', import.meta.url));
  const stats = JSON.parse(readFileSync(dataPath, 'utf8')) as StatsFile;
  // Champion roles were inferred from all games, which is a small leak of future information.
  const games = orderedGames(stats.games);
  const tuning = tuningSeries(games);

  printMetrics('Tuning (oldest 70% by date)', evaluate(games, stats.roles, tuning, true));
  printMetrics('Final (newest 30% by date)', evaluate(games, stats.roles, tuning, false));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();