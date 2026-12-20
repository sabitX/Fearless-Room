import { describe, expect, it } from 'vitest';
import type { DraftAction, Game } from '../src/types';
import { evaluate, orderedGames, rankForDraft, tuningSeries } from './backtest';

function action(type: DraftAction['type'], team: string, champion: string): DraftAction {
  return { seq: 1, type, team, champion };
}

function game(
  date: string,
  seriesId: string,
  gameNumber: number,
  blueChampion: string,
  redChampion: string,
  extraActions: DraftAction[] = [],
): Game {
  return {
    seriesId,
    event: 'event',
    date,
    format: 'best-of-3',
    gameNumber,
    patch: '1',
    blue: 'Blue',
    red: 'Red',
    winner: 'Blue',
    blueLineup: [],
    redLineup: [],
    actions: [action('pick', 'Blue', blueChampion), action('pick', 'Red', redChampion), ...extraActions],
  };
}

describe('backtest helpers', () => {
  it('orders games by date, series, then game number', () => {
    const games = [
      game('2025-01-02', 'series-b', 1, 'A', 'B'),
      game('2025-01-01', 'series-z', 2, 'A', 'B'),
      game('2025-01-01', 'series-a', 2, 'A', 'B'),
      game('2025-01-01', 'series-a', 1, 'A', 'B'),
    ];

    expect(orderedGames(games).map(({ seriesId, gameNumber }) => `${seriesId}-${gameNumber}`)).toEqual([
      'series-a-1',
      'series-a-2',
      'series-z-2',
      'series-b-1',
    ]);
  });

  it('keeps every game in a series on the same side of the date split', () => {
    const dates = Array.from({ length: 10 }, (_, index) => `2025-01-${String(index + 1).padStart(2, '0')}`);
    const games = dates.map((date, index) =>
      game(date, index === 8 ? 'series-spanning-boundary' : `series-${index}`, 1, 'A', 'B'),
    );
    games.push(game(dates[6], 'series-spanning-boundary', 2, 'A', 'B'));

    const trainingSeries = tuningSeries(games);

    expect(trainingSeries.has('series-spanning-boundary')).toBe(true);
    expect(trainingSeries.has('series-9')).toBe(false);
  });

  it('excludes current bans and earlier series locks from both rankings', () => {
    const history = Array.from({ length: 10 }, (_, index) =>
      game(
        `2025-01-${String(index + 1).padStart(2, '0')}`,
        index === 0 ? 'current-series' : `series-${index}`,
        1,
        index === 0 ? 'Locked' : index === 1 ? 'Banned' : 'Comfort',
        index === 0 ? 'RedLocked' : 'RedComfort',
      ),
    );
    const current = game('2025-01-11', 'current-series', 2, 'Comfort', 'RedComfort', [
      action('ban', 'Red', 'Banned'),
    ]);

    const ranked = rankForDraft(history, current, 'Blue', {});

    expect(ranked.banRanked.map(({ champion }) => champion)).toEqual(['Comfort']);
    expect(ranked.poolRanked.map(({ champion }) => champion)).toEqual(['Comfort']);
  });

  it('evaluates only historical predictions for teams with enough earlier games', () => {
    const history = Array.from({ length: 10 }, (_, index) =>
      game(
        `2025-01-${String(index + 1).padStart(2, '0')}`,
        index === 0 ? 'current-series' : `series-${index}`,
        1,
        index === 0 ? 'Locked' : index === 1 ? 'Banned' : 'Comfort',
        index === 0 ? 'RedLocked' : 'RedComfort',
      ),
    );
    const current = game('2025-01-11', 'current-series', 2, 'Comfort', 'RedComfort', [
      action('ban', 'Red', 'Banned'),
    ]);
    const games = orderedGames([...history, current]);
    const trainingSeries = tuningSeries(games);

    expect(evaluate(games, {}, trainingSeries, true)).toMatchObject({
      drafts: 2,
      banHits: 2,
      poolHits: 2,
      banDraftsWithHit: 2,
      poolDraftsWithHit: 2,
    });
  });
});