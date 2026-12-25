import { describe, expect, it } from 'vitest';
import type { Game } from '../types';
import { championEdge, MAX_SHOWN_CHANCE, shownChance, teamRatings, winChance, type WinChanceInput } from './winChance';

function game(date: string, blue: string, red: string, winner: string, champion?: string): Game {
  return {
    seriesId: `${date}-${blue}-${red}`,
    event: 'Test event',
    date,
    format: 'best-of-3',
    gameNumber: 1,
    patch: '1.0',
    blue,
    red,
    winner,
    blueLineup: [],
    redLineup: [],
    actions: champion ? [{ seq: 7, type: 'pick', team: blue, champion }] : [],
  };
}

function input(overrides: Partial<WinChanceInput> = {}): WinChanceInput {
  return {
    earlierGames: [],
    myTeam: 'Blue Team',
    opponent: 'Red Team',
    mySide: 'blue',
    picks: [],
    sample: 20,
    weights: { wRating: 1, wSide: 1, wChampion: 1 },
    ...overrides,
  };
}

describe('win chance', () => {
  it('gives equal teams 50% with neutral weights', () => {
    expect(winChance(input({ weights: { wRating: 0, wSide: 0, wChampion: 0 } })).chance).toBe(0.5);
  });

  it('rates a team above 1500 after wins and its opponents below 1500', () => {
    const ratings = teamRatings([
      game('2026-01-01', 'A', 'B', 'A'),
      game('2026-01-02', 'A', 'B', 'A'),
    ]);
    expect(ratings.get('A')).toBeGreaterThan(1500);
    expect(ratings.get('B')).toBeLessThan(1500);
  });

  it('gives a positive edge to a champion always won with and zero to an unpicked champion', () => {
    const games = [game('2026-01-01', 'A', 'B', 'A', 'Ahri'), game('2026-01-02', 'A', 'B', 'A', 'Ahri')];
    expect(championEdge(games, 'A', 'Ahri', 20)).toBeGreaterThan(0);
    expect(championEdge(games, 'A', 'Orianna', 20)).toBe(0);
  });

  it('complements the chance when the teams and sides are swapped', () => {
    const earlierGames = [game('2026-01-01', 'Blue Team', 'Red Team', 'Blue Team', 'Ahri')];
    const picks = [{ team: 'Blue Team', champion: 'Ahri' }, { team: 'Red Team', champion: 'Orianna' }];
    const original = winChance(input({ earlierGames, picks })).chance;
    const swapped = winChance(input({
      earlierGames,
      myTeam: 'Red Team',
      opponent: 'Blue Team',
      mySide: 'red',
      picks,
    })).chance;
    expect(swapped).toBeCloseTo(1 - original, 12);
  });

  it('reports the chance shift from a single active part', () => {
    const neutral = { wRating: 0, wSide: 0, wChampion: 0 };
    const cases = [
      { weights: { ...neutral, wRating: 1 }, part: 0, earlierGames: [game('2026-01-01', 'Blue Team', 'Red Team', 'Blue Team')] },
      { weights: { ...neutral, wSide: 1 }, part: 1, earlierGames: [game('2026-01-01', 'Blue Team', 'Red Team', 'Blue Team')] },
      {
        weights: { ...neutral, wChampion: 1 },
        part: 2,
        earlierGames: [game('2026-01-01', 'Blue Team', 'Red Team', 'Blue Team', 'Ahri')],
        picks: [{ team: 'Blue Team', champion: 'Ahri' }],
      },
    ];

    for (const testCase of cases) {
      const result = winChance(input({ ...testCase, sample: 20 }));
      expect(result.parts[testCase.part].value).toBeCloseTo(result.chance - 0.5, 12);
    }
  });
});

describe('shownChance', () => {
  it('never shows more than 70% or less than 30%', () => {
    expect([0.05, 0.3, 0.5, 0.62, 0.95].map(shownChance)).toEqual([1 - MAX_SHOWN_CHANCE, 0.3, 0.5, 0.62, MAX_SHOWN_CHANCE].map((c) => expect.closeTo(c, 10)));
  });
});
