import type { Game } from '../types';
import type { Side } from './draft';

export interface WinChanceWeights {
  wRating: number;
  wSide: number;
  wChampion: number;
}

export interface WinChancePick {
  team: string;
  champion: string;
}

export interface WinChanceInput {
  earlierGames: Game[];
  myTeam: string;
  opponent: string;
  mySide: Side;
  picks: WinChancePick[];
  sample: number;
  weights: WinChanceWeights;
}

export interface WinChancePart {
  label: string;
  value: number;
}

export interface WinChanceResult {
  chance: number;
  parts: WinChancePart[];
}

export interface WinChanceBacktestResult {
  games: number;
  accuracy: number;
  brier: number;
  confidentFavoriteWins: number;
  confidentFavorites: number;
  baselineBrier: number;
  unitRatingSideBrier: number;
  unitRatingSideAccuracy: number; // the simpler version: ratings and side with untuned weights
}

const K_FACTOR = 24;
const LN_10 = Math.log(10);

// Oldest-70% GRID backtest (completed-draft Brier 0.2194); see `npm run backtest:win`.
export const WIN_CHANCE_WEIGHTS: WinChanceWeights = {
  wRating: 1.5,
  wSide: 0.75,
  wChampion: 0,
};

/**
 * The app never shows more than this for the favourite. In the test the big numbers were too sure:
 * teams given more than 70% (75%, 85%, 90%...) won 70% of their games. See `npm run backtest:win`.
 */
export const MAX_SHOWN_CHANCE = 0.7;
export const STRONG_FAVOURITES = { games: 179, wins: 126 };

/** The chance as the app shows it: never above 70% or below 30%. */
export function shownChance(chance: number): number {
  return Math.min(MAX_SHOWN_CHANCE, Math.max(1 - MAX_SHOWN_CHANCE, chance));
}

export const WIN_CHANCE_SAMPLE_SIZE = 20;

// Held-out results from the newest 30% of local GRID games; 391 games.
export const WIN_CHANCE_BACKTEST: WinChanceBacktestResult = {
  games: 391,
  accuracy: 0.642,
  brier: 0.233,
  confidentFavoriteWins: 184,
  confidentFavorites: 280,
  baselineBrier: 0.25,
  unitRatingSideBrier: 0.2273,
  unitRatingSideAccuracy: 0.645,
};

function chronologically(games: Game[]): Game[] {
  return [...games].sort(
    (a, b) => a.date.localeCompare(b.date) || a.seriesId.localeCompare(b.seriesId) || a.gameNumber - b.gameNumber,
  );
}

export function teamRatings(games: Game[]): Map<string, number> {
  const ratings = new Map<string, number>();
  const ratingOf = (team: string) => {
    if (!ratings.has(team)) ratings.set(team, 1500);
    return ratings.get(team)!;
  };

  for (const game of chronologically(games)) {
    const blueRating = ratingOf(game.blue);
    const redRating = ratingOf(game.red);
    if (game.winner !== game.blue && game.winner !== game.red) continue;

    const blueExpected = 1 / (1 + 10 ** ((redRating - blueRating) / 400));
    const blueResult = game.winner === game.blue ? 1 : 0;
    const change = K_FACTOR * (blueResult - blueExpected);
    ratings.set(game.blue, blueRating + change);
    ratings.set(game.red, redRating - change);
  }

  return ratings;
}

export function blueSideEdge(games: Game[]): number {
  const blueWins = games.filter((game) => game.winner === game.blue).length;
  return (blueWins + 10) / (games.length + 20) - 0.5;
}

export function championEdge(games: Game[], team: string, champion: string, sample: number): number {
  if (sample <= 0) return 0;
  const teamGames = chronologically(games)
    .filter((game) => game.blue === team || game.red === team)
    .slice(-sample);
  const picks = teamGames.filter((game) => game.actions.some((action) => action.type === 'pick' && action.team === team && action.champion === champion));
  if (picks.length === 0) return 0;
  const wins = picks.filter((game) => game.winner === team).length;
  return (wins + 2) / (picks.length + 4) - 0.5;
}

function logistic(value: number): number {
  return 1 / (1 + Math.exp(-value));
}

function logit(probability: number): number {
  return Math.log(probability / (1 - probability));
}

export function winChance(input: WinChanceInput): WinChanceResult {
  const { earlierGames, myTeam, opponent, mySide, picks, sample, weights } = input;
  const ratings = teamRatings(earlierGames);
  const rating = weights.wRating * ((ratings.get(myTeam) ?? 1500) - (ratings.get(opponent) ?? 1500)) / 400 * LN_10;
  const edge = blueSideEdge(earlierGames);
  const sideLogit = logit(0.5 + edge);
  const side = weights.wSide * (mySide === 'blue' ? sideLogit : -sideLogit);
  const myChampionEdges = picks
    .filter((pick) => pick.team === myTeam)
    .reduce((sum, pick) => sum + championEdge(earlierGames, myTeam, pick.champion, sample), 0);
  const theirChampionEdges = picks
    .filter((pick) => pick.team === opponent)
    .reduce((sum, pick) => sum + championEdge(earlierGames, opponent, pick.champion, sample), 0);
  const champion = weights.wChampion * (myChampionEdges - theirChampionEdges);
  const total = rating + side + champion;
  const chance = logistic(total);

  return {
    chance,
    parts: [
      { label: 'Team strength (past results)', value: chance - logistic(total - rating) },
      { label: 'Side (blue wins a little more often)', value: chance - logistic(total - side) },
      ...(weights.wChampion === 0 ? [] : [{ label: 'Champions picked so far', value: chance - logistic(total - champion) }]),
    ],
  };
}

/** The test result in plain words, for the panel and the Help page. */
export function winChanceTestSentence(): string {
  const r = WIN_CHANCE_BACKTEST;
  if (r.games === 0) return 'It has not been tested on real games yet.';
  const percent = Math.round((100 * r.confidentFavoriteWins) / r.confidentFavorites);
  const picks = WIN_CHANCE_WEIGHTS.wChampion === 0 ? ' Picks do not change it: past results with a champion did not make the test better.' : '';
  const tuned = (100 * r.accuracy).toFixed(1);
  const simple = (100 * r.unitRatingSideAccuracy).toFixed(1);
  const simpler = r.unitRatingSideAccuracy > r.accuracy
    ? ` A simpler version with untuned weights did slightly better (${simple}% of games right, against ${tuned}%).`
    : ` A simpler version with untuned weights got ${simple}% of games right, against ${tuned}%.`;
  return `Tested on ${r.games} newer pro games, using only the games before each one: the team given 60% or more won ${r.confidentFavoriteWins} of ${r.confidentFavorites} times (${percent}%).${simpler}${picks} It never shows more than ${Math.round(100 * MAX_SHOWN_CHANCE)}%: teams given more than that won ${STRONG_FAVOURITES.wins} of ${STRONG_FAVOURITES.games} times (${Math.round((100 * STRONG_FAVOURITES.wins) / STRONG_FAVOURITES.games)}%), so a bigger number would be too sure.`;
}
