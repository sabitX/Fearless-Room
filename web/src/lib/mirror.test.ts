import { describe, expect, it } from 'vitest';
import type { DraftAction, Game } from '../types';
import { mirrorSummary, readDrafts, type MirrorDraft } from './mirror';

function action(type: DraftAction['type'], team: string, champion: string, seq: number): DraftAction {
  return { seq, type, team, champion };
}

function game(
  index: number,
  actions: DraftAction[],
  options: { seriesId?: string; gameNumber?: number; blue?: string; red?: string } = {},
): Game {
  return {
    seriesId: options.seriesId ?? `series-${index}`,
    event: 'event',
    date: `2026-01-${String(index + 1).padStart(2, '0')}`,
    format: 'best-of-3',
    gameNumber: options.gameNumber ?? 1,
    patch: '1',
    blue: options.blue ?? 'Blue',
    red: options.red ?? 'Red',
    winner: options.blue ?? 'Blue',
    blueLineup: [],
    redLineup: [],
    actions,
  };
}

function predictableHistory(count: number): Game[] {
  return Array.from({ length: count }, (_, index) =>
    game(index, [action('pick', 'Blue', 'Reliable', 1), action('pick', 'Blue', 'Ban me', 2)]),
  );
}

describe('readDrafts', () => {
  it('uses only earlier games and excludes current bans and earlier Fearless picks', () => {
    const history = predictableHistory(9);
    history.push(game(9, [action('pick', 'Blue', 'Locked', 1)], { seriesId: 'target-series' }));
    const target = game(
      10,
      [
        action('ban', 'Red', 'Ban me', 1),
        action('pick', 'Blue', 'Reliable', 2),
        action('pick', 'Blue', 'Ban me', 3),
        action('pick', 'Blue', 'Locked', 4),
        action('pick', 'Blue', 'Future star', 5),
      ],
      { seriesId: 'target-series', gameNumber: 2, red: 'Opponent' },
    );
    const future = Array.from({ length: 12 }, (_, index) =>
      game(11 + index, [action('pick', 'Blue', 'Future star', 1)], { red: 'Opponent' }),
    );

    const drafts = readDrafts([...history, target, ...future], 'Blue', {}, 0);
    const targetDraft = drafts.find((draft) => draft.date === target.date);

    expect(targetDraft).toMatchObject({ opponent: 'Opponent', gameNumber: 2 });
    expect(targetDraft?.called).toContain('Reliable');
    expect(targetDraft?.called).not.toContain('Ban me');
    expect(targetDraft?.called).not.toContain('Locked');
    expect(targetDraft?.called).not.toContain('Future star');
  });

  it('skips games until the team has ten earlier games', () => {
    const firstEligible = game(10, [action('pick', 'Blue', 'Reliable', 1)]);
    const drafts = readDrafts([...predictableHistory(9), firstEligible], 'Blue', {}, 0);

    expect(drafts).toEqual([]);
  });

  it('uses the newest requested team games and returns them oldest to newest', () => {
    const games = [...predictableHistory(10), game(10, [action('pick', 'Blue', 'Reliable', 1)]), game(11, [action('pick', 'Blue', 'Reliable', 1)])];

    expect(readDrafts(games, 'Blue', {}, 1).map((draft) => draft.date)).toEqual(['2026-01-12']);
  });
});

describe('mirrorSummary', () => {
  it('counts drafts with calls, sorts called champions, and finds never-called picks', () => {
    const drafts: MirrorDraft[] = [
      { date: '2026-01-01', opponent: 'Red', gameNumber: 1, picks: ['Zed', 'Azir', 'Akali', 'Rell', 'Alistar'], called: ['Zed', 'Azir'] },
      { date: '2026-01-02', opponent: 'Red', gameNumber: 2, picks: ['Zed', 'Akali', 'Rell', 'Alistar', 'Braum'], called: ['Zed'] },
      { date: '2026-01-03', opponent: 'Red', gameNumber: 3, picks: ['Azir', 'Rell', 'Braum'], called: [] },
    ];

    expect(mirrorSummary(drafts)).toEqual({
      drafts: 3,
      draftsWithCalled: 2,
      called: [
        { champion: 'Zed', count: 2 },
        { champion: 'Azir', count: 1 },
      ],
      underTheRadar: [
        { champion: 'Rell', count: 3 },
        { champion: 'Akali', count: 2 },
        { champion: 'Alistar', count: 2 },
        { champion: 'Braum', count: 2 },
      ],
    });
  });

  it('returns an empty summary for no drafts', () => {
    expect(mirrorSummary([])).toEqual({ drafts: 0, draftsWithCalled: 0, called: [], underTheRadar: [] });
  });
});