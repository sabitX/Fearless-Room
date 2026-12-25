import { describe, expect, it } from 'vitest';
import type { Game } from '../types';
import { draftOrder, type Side } from './draft';
import { findExampleSeries } from './example';
import { lockedBefore } from './stats';

/** A best-of-5 where every pick and ban is a different made-up champion. */
function bestOf5(seriesId: string, blue: string, red: string, count: number, date: string, first: Side = 'blue'): Game[] {
  return Array.from({ length: count }, (_, n) => ({
    seriesId, event: 'Test', date, format: 'best-of-5', gameNumber: n + 1, patch: '1',
    blue, red, winner: n === 0 ? blue : red, blueLineup: [], redLineup: [],
    actions: draftOrder(first).map((s, i) => ({ seq: i + 1, type: s.type, team: s.side === 'blue' ? blue : red, champion: `${seriesId}-${n}-${i}` })),
  }));
}

describe('findExampleSeries', () => {
  const older = bestOf5('old', 'Team A', 'Cloud9 Kia', 4, '2026-01-01');
  const newer = bestOf5('new', 'Team A', 'Team B', 5, '2026-02-01');
  const short = bestOf5('short', 'Team A', 'Cloud9 Kia', 3, '2026-03-01');

  it('prefers Cloud9, opens at an empty Game 4 and uses only earlier games', () => {
    const example = findExampleSeries([...newer.slice(0, 2), ...older, ...short])!;
    expect(example).toMatchObject({ myTeam: 'Cloud9 Kia', opponent: 'Team A', date: '2026-01-01' });
    expect(example.series.map((g) => g.result)).toEqual(['lost', 'won', 'won', null]);
    expect(example.series[3].slots.every((s) => s === null)).toBe(true);
    expect(example.gamesBefore).toHaveLength(2);
    expect(example.real).toMatchObject({ game: { gameNumber: 4 }, ourWins: 3, theirWins: 1 });
    expect(lockedBefore(example.series, 3).size).toBe(30);
  });

  it('uses the newest series when Cloud9 is not in the data', () => {
    expect(findExampleSeries([...bestOf5('x', 'C', 'D', 4, '2025-01-01'), ...newer])?.date).toBe('2026-02-01');
  });

  it('accepts a series where red drafted first, and remembers it', () => {
    const example = findExampleSeries(bestOf5('r', 'Team A', 'Cloud9 Kia', 4, '2026-04-01', 'red'))!;
    expect(example.series.map((g) => g.firstSide)).toEqual(['red', 'red', 'red', 'red']);
    expect(example.series[0].slots[0]).toBe('r-0-0');
  });

  it('returns null when nothing reached Game 4 or the order is different', () => {
    expect(findExampleSeries(short)).toBeNull();
    expect(findExampleSeries(newer.map((g) => ({ ...g, actions: [...g.actions].reverse() })))).toBeNull();
  });
});
