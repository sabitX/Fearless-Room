import { describe, expect, it } from 'vitest';
import type { DraftAction, Game } from '../types';
import { newGameDraft } from './draft';
import {
  championPool, checkSample, draftByStage, filterGames, gamesOf, initialTeamSelection, lineupWarning, lockedBefore, openPerGame, patchesOf, poolByRole, rankBans, rankPool, sampleWarning, tendenciesByPhase,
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

  it('starts with the last team they played, when that team is in the list', () => {
    const last = { ...game(1, []), blue: 'Team B', red: 'Cloud9 Kia' };
    expect(initialTeamSelection(['Team A', 'Cloud9 Kia', 'Team B'], [last]).opponent).toBe('Team B');
    expect(initialTeamSelection(['Team A', 'Cloud9 Kia'], [last]).opponent).toBe('Team A');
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
    expect(checkSample(games, 'Busy', 20)).toMatchObject({ games: 21, lastPlayed: '2026-06-02', old: false, stale: false, small: false });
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
    expect(sampleWarning(games, 'Old', 20)).toContain('1 Aug 2025');
    expect(sampleWarning(games, 'Nobody', 20)).toContain('No games');
  });

  it('says when a team is a few months and patches behind', () => {
    const withPatch = (date: string, blue: string, red: string, patch: string): Game => ({ ...on(date, blue, red), patch });
    const later = [
      ...Array.from({ length: 20 }, () => withPatch('2026-06-07', 'Away', 'Busy', '16.10')),
      withPatch('2026-10-12', 'Busy', 'Someone', '16.17'),
    ];
    expect(checkSample(later, 'Away', 20)).toMatchObject({ old: false, stale: true, lastPatch: '16.10', newestPatch: '16.17' });
    expect(sampleWarning(later, 'Away', 20)).toBe(
      'Not recent: Away last played on 7 Jun 2026 (patch 16.10). The data runs to 12 Oct 2026 (patch 16.17), so their picks may have changed.',
    );
    expect(sampleWarning(later, 'Busy', 20)).not.toContain('Not recent');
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

  it('filters by game stage, alone and together with patch and side', () => {
    const stagedGames = [
      { ...game(1, []), patch: '16.9' },
      { ...game(2, []), patch: '16.10', blue: 'Red', red: 'Blue' },
      { ...game(3, []), patch: '16.10' },
      { ...game(4, []), patch: '16.10', blue: 'Red', red: 'Blue' },
      { ...game(5, []), patch: '16.11' },
    ];
    const numbers = (filter: { patch: string; side: 'blue' | 'red' | ''; stage?: '1' | '2' | '3+' | '' }) =>
      filterGames(stagedGames, 'Blue', filter).map((g) => g.gameNumber);

    expect(numbers({ patch: '', side: '', stage: '1' })).toEqual([1]);
    expect(numbers({ patch: '', side: '', stage: '2' })).toEqual([2]);
    expect(numbers({ patch: '', side: '', stage: '3+' })).toEqual([3, 4, 5]);
    expect(numbers({ patch: '', side: '' })).toEqual([1, 2, 3, 4, 5]);
    expect(numbers({ patch: '16.10', side: 'red', stage: '3+' })).toEqual([4]);
  });
});

describe('draftByStage', () => {
  it('counts only the team\'s own picks and bans in the right stages, sorted by count then name', () => {
    const games = [
      game(1, [
        action('pick', 'Blue', 'Zeri'),
        action('pick', 'Blue', 'Ashe'),
        action('pick', 'Blue', 'Ahri'),
        action('pick', 'Blue', 'Aatrox'),
        action('ban', 'Blue', 'Aatrox'),
        action('pick', 'Red', 'Enemy pick'),
        action('ban', 'Red', 'Enemy ban'),
      ]),
      game(2, [action('pick', 'Blue', 'Zeri'), action('ban', 'Blue', 'Braum'), action('pick', 'Red', 'Zeri'), action('ban', 'Red', 'Aatrox')]),
      game(3, [action('pick', 'Blue', 'Ahri'), action('ban', 'Blue', 'Aatrox')]),
      game(4, [action('pick', 'Blue', 'Akali'), action('ban', 'Blue', 'Braum')]),
      game(5, [action('pick', 'Blue', 'Akali'), action('ban', 'Blue', 'Braum')]),
    ];

    expect(draftByStage(games, 'Blue', { patch: '', side: '' }, 0)).toEqual({
      '1': {
        games: 1,
        from: '2025-01-01',
        to: '2025-01-01',
        patchFrom: '1',
        patchTo: '1',
        picks: [{ champion: 'Aatrox', count: 1 }, { champion: 'Ahri', count: 1 }, { champion: 'Ashe', count: 1 }],
        bans: [{ champion: 'Aatrox', count: 1 }],
      },
      '2': { games: 1, from: '2025-01-02', to: '2025-01-02', patchFrom: '1', patchTo: '1', picks: [{ champion: 'Zeri', count: 1 }], bans: [{ champion: 'Braum', count: 1 }] },
      '3+': {
        games: 3,
        from: '2025-01-03',
        to: '2025-01-05',
        patchFrom: '1',
        patchTo: '1',
        picks: [{ champion: 'Akali', count: 2 }, { champion: 'Ahri', count: 1 }],
        bans: [{ champion: 'Braum', count: 2 }, { champion: 'Aatrox', count: 1 }],
      },
    });
  });

  it('applies the newest sample limit separately to every stage', () => {
    const games = [
      game(1, [action('pick', 'Blue', 'Old 1')]),
      game(1, [action('pick', 'Blue', 'New 1')]),
      game(2, [action('pick', 'Blue', 'Old 2')]),
      game(2, [action('pick', 'Blue', 'New 2')]),
      game(3, [action('pick', 'Blue', 'Old 3+')]),
      game(4, [action('pick', 'Blue', 'New 3+')]),
    ];

    const result = draftByStage(games, 'Blue', { patch: '', side: '' }, 1);

    expect(result['1']).toMatchObject({ games: 1, picks: [{ champion: 'New 1', count: 1 }] });
    expect(result['2']).toMatchObject({ games: 1, picks: [{ champion: 'New 2', count: 1 }] });
    expect(result['3+']).toMatchObject({ games: 1, picks: [{ champion: 'New 3+', count: 1 }] });
  });

  it('returns an empty summary for a stage with no games', () => {
    const result = draftByStage([game(1, [action('pick', 'Blue', 'A')])], 'Blue', { patch: '', side: '' }, 0);

    expect(result['2']).toEqual({ games: 0, from: '', to: '', patchFrom: '', patchTo: '', picks: [], bans: [] });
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
  it('returns the three parts that multiply to the score', () => {
    const allGames = [game(1, [action('pick', 'Blue', 'A')]), game(2, [action('pick', 'Blue', 'B')])];

    for (const { pickRate, winRate, roleShare, score } of rankBans(allGames, 'Blue', 0, { A: 'Top', B: 'Top' }, new Set())) {
      expect(score).toBeCloseTo((100 * pickRate * (0.5 + winRate) * (1 + roleShare)) / 3);
    }
  });

  it('calculates the exact score from recency, availability, wins, and role share', () => {
    const allGames = [
      game(1, [action('pick', 'Blue', 'A')], { seriesId: 'fearless', winner: 'Blue' }),
      game(2, [action('pick', 'Blue', 'B')], { seriesId: 'fearless', winner: 'Red' }),
      game(1, [action('pick', 'Blue', 'B')], { seriesId: 'open', winner: 'Red' }),
      game(1, [action('pick', 'Blue', 'B'), action('pick', 'Red', 'A')], { seriesId: 'opponent-pick', winner: 'Blue' }),
      game(1, [action('pick', 'Blue', 'A')], { seriesId: 'last', winner: 'Red' }),
    ];

    const result = rankBans(allGames, 'Blue', 0, { A: 'Top', B: 'Top' }, new Set()).find(({ champion }) => champion === 'A')!;

    expect(result).toMatchObject({ picked: 2, wins: 1, available: 3 });
    expect(result.pickRate).toBeCloseTo(0.37979753767107194);
    expect(result.winRate).toBe(0.5);
    expect(result.roleShare).toBeCloseTo(0.48062933941485764);
    expect(result.score).toBeCloseTo(18.744645910443623, 12);
  });

  it('marks evidence as limited below five available games', () => {
    const games = (count: number) => Array.from({ length: count }, (_, i) => game(i + 1, [action('pick', 'Blue', 'A')], { seriesId: `s${i}` }));

    expect(rankBans(games(4), 'Blue', 0, {}, new Set())[0].limited).toBe(true);
    expect(rankBans(games(5), 'Blue', 0, {}, new Set())[0].limited).toBe(false);
  });

  it('does not count games as available after a Fearless lock outside the sample', () => {
    const allGames = [
      game(1, [action('pick', 'Red', 'A')], { seriesId: 'earlier-series' }),
      game(2, [], { seriesId: 'earlier-series' }),
      game(1, [action('pick', 'Blue', 'A')], { seriesId: 'later-series' }),
    ];

    const [result] = rankBans(allGames, 'Blue', 2, { A: 'Top' }, new Set());

    expect(result).toMatchObject({ champion: 'A', picked: 1, wins: 1, available: 1 });
  });

  it('counts a ban as unavailable only in its own game', () => {
    const first = game(1, [action('pick', 'Blue', 'A')], { seriesId: 'first' });
    const second = game(1, [action('ban', 'Red', 'A')], { seriesId: 'second' });
    const withBan = rankBans([first, second], 'Blue', 0, { A: 'Top' }, new Set()).find(({ champion }) => champion === 'A')!;
    const withoutBan = rankBans([first, { ...second, actions: [] }], 'Blue', 0, { A: 'Top' }, new Set()).find(({ champion }) => champion === 'A')!;

    expect(withBan.available).toBe(1);
    expect(withoutBan.available).toBe(2);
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

describe('lineupWarning', () => {
  const five = (...names: string[]): [string, string][] => names.map((name) => [name, 'Ahri']);
  const old = five('Ann', 'Bob', 'Cem', 'Dee', 'Eli');
  const now = five('Ann', 'Bob', 'Cem', 'Dee', 'Fay');
  const games = (before: number, after: number) =>
    Array.from({ length: before + after }, (_, i) => ({ ...game(i + 1, []), blueLineup: i < before ? old : now }));

  it('names the new player when the last five played few of the games together', () => {
    expect(lineupWarning(games(8, 2), 'Blue', 20)).toBe(
      "Line-up change: the five players of the last Blue game played together in only 2 of these 10 games. New: Fay. Some picks may belong to other players.",
    );
  });

  it('does not call a test account a new player', () => {
    const test = games(8, 2).map((g, i) => (i < 8 ? g : { ...g, blueLineup: five('Ann', 'Bob', 'Cem', 'Dee', 'CupTest1') }));
    expect(lineupWarning(test, 'Blue', 20)).toBe('');
    expect(lineupWarning([...test, { ...game(11, []), blueLineup: old }], 'Blue', 20)).toBe('');
  });

  it('says nothing when the same five played most games, or without line-ups', () => {
    expect(lineupWarning(games(5, 5), 'Blue', 20)).toBe('');
    expect(lineupWarning(games(8, 2), 'Blue', 2)).toBe('');
    expect(lineupWarning(games(8, 2), 'Red', 20)).toBe('');
    expect(lineupWarning([], 'Blue', 20)).toBe('');
  });
});
