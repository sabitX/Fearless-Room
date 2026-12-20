import { describe, expect, it } from 'vitest';
import type { DraftAction, Game } from '../types';
import { newGameDraft } from './draft';
import {
  championPool, checkSample, filterGames, gamesOf, initialTeamSelection, lockedBefore, openPerGame, patchesOf, poolByRole, rankBans, rankPool, sampleWarning, tendenciesByPhase,
} from './stats';

function action(type: DraftAction['type'], team: string, champion: string): DraftAction {
  return { seq: 1, type, team, champion };
}

function game(
  gameNumber: number,
  actions: DraftAction[],
  options: { seriesId?: string; winner?: string } = {},
): Game {
  return {
    seriesId: options.seriesId ?? 'series',
    event: 'event',
    date: `2025-01-${String(gameNumber).padStart(2, '0')}`,
    format: 'best-of-3',
    gameNumber,
    patch: '1',
    blue: 'Blue',
    red: 'Red',
    winner: options.winner ?? 'Blue',
    blueLineup: [],
    redLineup: [],
    actions,
  };
}

describe('initialTeamSelection', () => {
  it('selects Cloud9 first and then the first different team', () => {
    expect(initialTeamSelection(['Team A', 'Cloud9 Kia', 'Team B'])).toEqual({
      myTeam: 'Cloud9 Kia',
      opponent: 'Team A',
    });
  });

  it('selects the first team and then the next team when Cloud9 is absent', () => {
    expect(initialTeamSelection(['Team A', 'Team B', 'Team C'])).toEqual({ myTeam: 'Team A', opponent: 'Team B' });
  });
});

describe('checkSample and sampleWarning', () => {
  const on = (date: string, blue: string, red: string): Game => ({ ...game(1, []), date, blue, red });
  // Busy plays 20 recent games. Old stopped long before. New has only two games.
  const games = [
    on('2025-08-01', 'Old', 'Busy'),
    ...Array.from({ length: 18 }, () => on('2026-05-01', 'Busy', 'Someone')),
    on('2026-06-01', 'New', 'Busy'),
    on('2026-06-02', 'New', 'Busy'),
  ];

  it('flags old and thin data', () => {
    expect(checkSample(games, 'Busy', 20)).toEqual({ games: 21, lastPlayed: '2026-06-02', old: false, small: false });
    expect(checkSample(games, 'Old', 20)).toMatchObject({ games: 1, old: true, small: true });
    expect(checkSample(games, 'New', 20)).toMatchObject({ games: 2, old: false, small: true });
  });

  it('does not complain when the coach asked for fewer games than the team has', () => {
    expect(checkSample(games, 'Someone', 10).small).toBe(false);
    expect(checkSample(games, 'Someone', 0).small).toBe(true);
  });

  it('writes one sentence, or nothing', () => {
    expect(sampleWarning(games, 'Busy', 20)).toBe('');
    expect(sampleWarning(games, 'New', 20)).toContain('only 2 games');
    expect(sampleWarning(games, 'Old', 20)).toContain('2025-08-01');
    expect(sampleWarning(games, 'Nobody', 20)).toContain('No games');
  });
});

describe('filterGames and patchesOf', () => {
  const games = [
    { ...game(1, []), patch: '16.9' },
    { ...game(2, []), patch: '16.10', blue: 'Red', red: 'Blue' },
    { ...game(3, []), patch: '16.10' },
    { ...game(4, []), patch: '16.11', blue: 'Other', red: 'Red' },
  ];

  it('lists only the team\'s patches, newest first', () => {
    expect(patchesOf(games, 'Blue')).toEqual([{ patch: '16.10', games: 2 }, { patch: '16.9', games: 1 }]);
  });

  it('filters by patch, by side, and by both', () => {
    const numbers = (patch: string, side: 'blue' | 'red' | '') => filterGames(games, 'Blue', { patch, side }).map((g) => g.gameNumber);
    expect(numbers('', '')).toEqual([1, 2, 3]);
    expect(numbers('16.10', '')).toEqual([2, 3]);
    expect(numbers('', 'red')).toEqual([2]);
    expect(numbers('16.10', 'blue')).toEqual([3]);
  });
});

describe('Fearless locks and pools', () => {
  // Step 0 is a ban and step 6 is the first pick (see DRAFT_ORDER).
  const draft = (ban: string, pick: string) => {
    const d = newGameDraft('blue');
    d.slots[0] = ban;
    d.slots[6] = pick;
    return d;
  };
  const series = [draft('A', 'B'), draft('C', 'D'), newGameDraft('blue')];
  const pool = ['A', 'B', 'D', 'E'].map((champion) => ({ champion, count: 1, wins: 0 }));

  it('locks picks but not bans for later games', () => {
    expect([...lockedBefore(series, 0).keys()]).toEqual([]);
    expect([...lockedBefore(series, 2).entries()]).toEqual([['B', 1], ['D', 2]]);
  });

  it('counts how many champions were open at the start of each game', () => {
    expect(openPerGame(pool, series)).toEqual([4, 3, 2]);
  });

  it('splits a pool by role and hides unavailable champions', () => {
    const result = poolByRole(pool, { A: 'Top', B: 'Top', D: 'Mid' }, new Set(['B', 'D']));
    expect(result.map((r) => r.role)).toEqual(['Top', 'Jungle', 'Mid', 'Bot', 'Support']);
    expect(result[0]).toEqual({ role: 'Top', total: 2, open: ['A'] });
    expect(result[2]).toEqual({ role: 'Mid', total: 1, open: [] });
  });
});

describe('gamesOf, championPool, tendenciesByPhase and rankPool', () => {
  const games = [
    game(1, [action('pick', 'Blue', 'A'), action('pick', 'Red', 'Z')]),
    game(2, [{ ...action('pick', 'Blue', 'A'), seq: 7 }, { ...action('ban', 'Blue', 'C'), seq: 13 }], { winner: 'Red' }),
    game(3, [action('pick', 'Blue', 'B')]),
  ];

  it('keeps the newest games of a team', () => {
    expect(gamesOf(games, 'Blue', 2).map((g) => g.gameNumber)).toEqual([2, 3]);
    expect(gamesOf(games, 'Blue', 0)).toHaveLength(3);
    expect(gamesOf(games, 'Nobody', 0)).toEqual([]);
  });

  it('counts only the team\'s own picks and wins', () => {
    expect(championPool(games, 'Blue')).toEqual([{ champion: 'A', count: 2, wins: 1 }, { champion: 'B', count: 1, wins: 1 }]);
  });

  it('puts each action in its draft phase', () => {
    const phases = tendenciesByPhase(games, 'Blue');
    expect(phases['Pick phase 1'].map((c) => c.champion)).toEqual(['A']);
    expect(phases['Ban phase 2'].map((c) => c.champion)).toEqual(['C']);
  });

  it('ranks a pool by picks plus wins and never suggests a locked champion', () => {
    const pool = championPool(games, 'Blue');
    expect(rankPool(pool, 3, new Set()).map((s) => [s.champion, s.score])).toEqual([['A', 3], ['B', 2]]);
    expect(rankPool(pool, 3, new Set(['A'])).map((s) => s.champion)).toEqual(['B']);
  });
});

describe('rankBans', () => {
  it('does not count games as available after a Fearless lock outside the sample', () => {
    const allGames = [
      game(1, [action('pick', 'Red', 'A')], { seriesId: 'earlier-series' }),
      game(2, [], { seriesId: 'earlier-series' }),
      game(1, [action('pick', 'Blue', 'A')], { seriesId: 'later-series' }),
    ];

    const [result] = rankBans(allGames, 'Blue', 2, { A: 'Top' }, new Set());

    expect(result).toMatchObject({ champion: 'A', picked: 1, wins: 1, available: 1 });
  });

  it('does not count banned games as available', () => {
    const allGames = [
      game(1, [action('pick', 'Blue', 'A')]),
      game(2, [action('ban', 'Red', 'A')]),
    ];

    const [result] = rankBans(allGames, 'Blue', 0, { A: 'Top' }, new Set());

    expect(result).toMatchObject({ picked: 1, available: 1 });
    expect(result.reason).toContain('Picked in 1 of 1 game when available, won 1.');
  });

  it('gives recent picks more weight', () => {
    const allGames = [
      game(1, [action('pick', 'Blue', 'A')], { seriesId: 'first' }),
      game(2, [action('pick', 'Blue', 'B')], { seriesId: 'second' }),
    ];

    const results = rankBans(allGames, 'Blue', 0, { A: 'Top', B: 'Jungle' }, new Set());
    const scores = new Map(results.map((result) => [result.champion, result.score]));

    expect(scores.get('B')).toBeGreaterThan(scores.get('A')!);
  });

  it('raises a champion score when same-role alternatives are unavailable', () => {
    const allGames = [
      game(1, [action('pick', 'Blue', 'A')]),
      game(2, [action('pick', 'Blue', 'B')]),
    ];
    const roles = { A: 'Support', B: 'Support' };
    const allOpen = rankBans(allGames, 'Blue', 0, roles, new Set()).find((result) => result.champion === 'A')!;
    const lockedAlternative = rankBans(allGames, 'Blue', 0, roles, new Set(['B'])).find((result) => result.champion === 'A')!;

    expect(allOpen.openInRole).toBe(2);
    expect(allOpen.reason).toContain('Only 1 other Support pick still open.');
    expect(lockedAlternative.openInRole).toBe(1);
    expect(lockedAlternative.reason).toContain('No other Support picks still open.');
    expect(lockedAlternative.score).toBeGreaterThan(allOpen.score);
  });

  it('uses plural wording for two other same-role options', () => {
    const allGames = [
      game(1, [action('pick', 'Blue', 'A')]),
      game(2, [action('pick', 'Blue', 'B')]),
      game(3, [action('pick', 'Blue', 'C')]),
    ];
    const [result] = rankBans(allGames, 'Blue', 0, { A: 'Support', B: 'Support', C: 'Support' }, new Set());

    expect(result.reason).toContain('Only 2 other Support picks still open.');
  });

  it('uses zero role share when a champion role is unknown', () => {
    const [result] = rankBans([game(1, [action('pick', 'Blue', 'A')])], 'Blue', 0, {}, new Set());

    expect(result.openInRole).toBe(0);
    expect(result.score).toBeCloseTo((100 * (1 / 3) * (0.5 + 3 / 5)) / 3);
  });

  it('returns an empty list when the team has no picked champions', () => {
    expect(rankBans([game(1, [])], 'Blue', 0, {}, new Set())).toEqual([]);
  });
});