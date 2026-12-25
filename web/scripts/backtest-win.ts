import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Game, StatsFile } from '../src/types';
import { blueSideEdge, championEdge, MAX_SHOWN_CHANCE, shownChance, teamRatings, type WinChanceWeights } from '../src/lib/winChance';
import { orderedGames, tuningSeries } from './backtest';

const SAMPLE_SIZE = 20;
const WEIGHT_VALUES = [0, 0.25, 0.5, 0.75, 1, 1.5, 2];
const BASELINE_BRIER = 0.25;

interface Features {
  game: Game;
  rating: number;
  side: number;
  champion: number;
  result: 0 | 1;
}

interface Metrics {
  games: number;
  accuracy: number;
  brier: number;
  confidentFavoriteWins: number;
  confidentFavorites: number;
  strongFavoriteWins: number; // the favourite had MAX_SHOWN_CHANCE or more
  strongFavorites: number;
}

function featuresFor(games: Game[]): Features[] {
  return games.map((game, index) => {
    const earlierGames = games.slice(0, index);
    const ratings = teamRatings(earlierGames);
    const rating = ((ratings.get(game.blue) ?? 1500) - (ratings.get(game.red) ?? 1500)) / 400 * Math.log(10);
    const edge = blueSideEdge(earlierGames);
    const side = Math.log((0.5 + edge) / (0.5 - edge));
    const picks = game.actions.filter((action) => action.type === 'pick');
    const champion = picks.reduce(
      (sum, pick) => sum + (pick.team === game.blue ? 1 : -1) * championEdge(earlierGames, pick.team, pick.champion, SAMPLE_SIZE),
      0,
    );
    return { game, rating, side, champion, result: game.winner === game.blue ? 1 : 0 };
  });
}

function probability(features: Features, weights: WinChanceWeights, includeChampions = true): number {
  const champion = includeChampions ? weights.wChampion * features.champion : 0;
  const total = weights.wRating * features.rating + weights.wSide * features.side + champion;
  return 1 / (1 + Math.exp(-total));
}

function score(features: Features[], weights: WinChanceWeights, includeChampions = true): number {
  return features.reduce((sum, feature) => {
    const error = probability(feature, weights, includeChampions) - feature.result;
    return sum + error * error;
  }, 0) / features.length;
}

function metrics(features: Features[], predict: (feature: Features) => number): Metrics {
  let correct = 0;
  let brierTotal = 0;
  let confidentFavorites = 0;
  let confidentFavoriteWins = 0;
  let strongFavorites = 0;
  let strongFavoriteWins = 0;

  for (const feature of features) {
    const chance = predict(feature);
    const error = chance - feature.result;
    brierTotal += error * error;
    if (chance === 0.5) correct += 0.5;
    else if ((chance > 0.5) === (feature.result === 1)) correct += 1;

    if (chance >= 0.6 || chance <= 0.4) {
      confidentFavorites += 1;
      if ((chance > 0.5) === (feature.result === 1)) confidentFavoriteWins += 1;
    }
    if (chance !== shownChance(chance)) {
      strongFavorites += 1;
      if ((chance > 0.5) === (feature.result === 1)) strongFavoriteWins += 1;
    }
  }

  return {
    games: features.length,
    accuracy: features.length === 0 ? 0 : correct / features.length,
    brier: features.length === 0 ? 0 : brierTotal / features.length,
    confidentFavoriteWins,
    confidentFavorites,
    strongFavoriteWins,
    strongFavorites,
  };
}

function formatMetrics(label: string, result: Metrics): string {
  const favoriteRecord = `${result.confidentFavoriteWins}/${result.confidentFavorites}`;
  return `${label.padEnd(27)} ${String(result.games).padStart(5)}  ${(100 * result.accuracy).toFixed(1).padStart(6)}%  ${result.brier.toFixed(4).padStart(7)}  ${favoriteRecord}`;
}

function main(): void {
  const dataPath = fileURLToPath(new URL('../public/data/stats.json', import.meta.url));
  const stats = JSON.parse(readFileSync(dataPath, 'utf8')) as StatsFile;
  const games = orderedGames(stats.games);
  const trainingSeries = tuningSeries(games);
  const features = featuresFor(games);
  const tuning = features.filter(({ game }) => trainingSeries.has(game.seriesId));
  const finalTest = features.filter(({ game }) => !trainingSeries.has(game.seriesId));
  let weights: WinChanceWeights = { wRating: 0, wSide: 0, wChampion: 0 };
  let bestScore = Number.POSITIVE_INFINITY;

  // Tune on completed-draft Brier score in the oldest 70%; the newest 30% is never used here.
  for (const wRating of WEIGHT_VALUES) {
    for (const wSide of WEIGHT_VALUES) {
      for (const wChampion of WEIGHT_VALUES) {
        const candidate = { wRating, wSide, wChampion };
        const candidateScore = score(tuning, candidate);
        if (candidateScore < bestScore) {
          bestScore = candidateScore;
          weights = candidate;
        }
      }
    }
  }

  const onlyRatingAndSide = { ...weights, wChampion: 0 };
  const unitRatingAndSide = { wRating: 1, wSide: 1, wChampion: 0 };
  const alwaysFifty = metrics(finalTest, () => 0.5);
  const ratingSide = metrics(finalTest, (feature) => probability(feature, unitRatingAndSide, false));
  const beforeDraft = metrics(finalTest, (feature) => probability(feature, onlyRatingAndSide, false));
  const afterDraft = metrics(finalTest, (feature) => probability(feature, weights));

  console.log(`Chosen weights (oldest 70%, completed-draft Brier ${bestScore.toFixed(4)}): wRating=${weights.wRating}, wSide=${weights.wSide}, wChampion=${weights.wChampion}`);
  console.log('Newest 30% held-out test (accuracy is expected hit rate; a 50% tie gets half credit):');
  console.log(`${'Method'.padEnd(27)} Games  Accuracy    Brier  60%+ favourites won`);
  console.log(formatMetrics('Always 50%', alwaysFifty));
  console.log(formatMetrics('Ratings + side (unit weights)', ratingSide));
  console.log(formatMetrics('Full model before draft', beforeDraft));
  console.log(formatMetrics('Full model after draft', afterDraft));
  console.log(`Above the ${100 * MAX_SHOWN_CHANCE}% the app shows at most: the favourite won ${beforeDraft.strongFavoriteWins}/${beforeDraft.strongFavorites}`);
  console.log(`Baseline Brier: ${BASELINE_BRIER.toFixed(4)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();