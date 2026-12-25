import { describe, expect, it } from 'vitest';
import type { GameDraft } from '../types';
import { draftOrder, newGameDraft, NO_BAN } from './draft';
import { parseRecent, parseSession, RECENT_MAX, seriesFile, seriesFileName, withRecent, type Session } from './session';

const teams = ['A', 'B'];
const champions = Array.from({ length: 60 }, (_, i) => `Champ${i}`);
/** A full draft of 20 different champions, starting at champions[from]. */
const fullGame = (from: number, result: 'won' | 'lost' | null): GameDraft => ({
  ...newGameDraft('blue', 'red'),
  slots: champions.slice(from, from + 20),
  result,
});
const session: Session = {
  isDemo: false, myTeam: 'A', opponent: 'B', sample: 20, gamesInSeries: 5, banPlan: ['Champ0'], inExample: false,
  series: [fullGame(0, 'won'), newGameDraft('red')],
};
const parseText = (text: string | null) => parseSession(text, false, teams, champions);
const parse = (change: object) => parseText(JSON.stringify({ ...session, ...change }));

describe('parseSession', () => {
  it('gives back what was saved', () => {
    expect(parseText(JSON.stringify(session))).toEqual(session);
  });

  it('cleans invalid and duplicate names from the ban plan', () => {
    expect(parse({ banPlan: ['Nobody', 'Champ1'] })?.banPlan).toEqual(['Champ1']);
    expect(parse({ banPlan: ['Champ1', 'Champ1'] })?.banPlan).toEqual(['Champ1']);
    expect(parse({ banPlan: ['Champ1', ''] })?.banPlan).toEqual(['Champ1']);
    expect(parse({ banPlan: ['Nobody', 'Unknown'] })?.banPlan).toBeNull();
    expect(parse({ banPlan: ['Champ2', 'Champ1'] })?.banPlan).toEqual(['Champ2', 'Champ1']);
    expect(parse({ banPlan: null })?.banPlan).toBeNull();
    expect(parse({ banPlan: [] })?.banPlan).toEqual([]);
  });

  it('ignores anything that is damaged or does not fit the loaded data', () => {
    expect(parseText(null)).toBeNull();
    expect(parseText('')).toBeNull();
    expect(parseText('{not json')).toBeNull();
    expect(parseText('null')).toBeNull();
    expect(parse({ isDemo: true })).toBeNull();
    expect(parse({ myTeam: 'Gone' })).toBeNull();
    expect(parse({ opponent: 'Gone' })).toBeNull();
    expect(parse({ opponent: 'A' })).toBeNull();
    expect(parse({ series: [] })).toBeNull();
    expect(parse({ series: [{ ...newGameDraft('blue'), slots: ['Vi'] }] })).toBeNull();
    expect(parse({ gamesInSeries: 99 })).toBeNull();
    expect(parse({ banPlan: [1] })).toBeNull();
    expect(parse({ practice: 'yes' })).toBeNull();
    expect(parse({ practice: true })?.practice).toBe(true);
  });

  it('refuses a series that breaks the draft rules', () => {
    const live = (slots: (string | null)[]): GameDraft => ({ ...newGameDraft('blue'), slots: [...slots, ...Array(20 - slots.length).fill(null)] });
    // A champion the data does not know.
    expect(parse({ series: [live(['Nobody'])] })).toBeNull();
    // The same champion twice in one game.
    expect(parse({ series: [live(['Champ1', 'Champ1'])] })).toBeNull();
    // A gap: step 3 is filled but step 2 is not.
    expect(parse({ series: [live(['Champ1', null, 'Champ2'])] })).toBeNull();
    // A champion picked in Game 1 used again in Game 2 (Fearless lock). Game 1 picks start at step 7 (index 6).
    const pickedInGame1 = fullGame(0, 'won').slots[draftOrder('red').findIndex((s) => s.type === 'pick')]!;
    expect(parse({ series: [fullGame(0, 'won'), live([pickedInGame1])] })).toBeNull();
    // A champion only banned in Game 1 is fine in Game 2.
    const bannedInGame1 = fullGame(0, 'won').slots[0]!;
    expect(parse({ series: [fullGame(0, 'won'), live([bannedInGame1])] })).not.toBeNull();
    // A result on an unfinished draft.
    expect(parse({ series: [{ ...live(['Champ1']), result: 'won' }] })).toBeNull();
    // An earlier game with no result.
    expect(parse({ series: [fullGame(0, null), newGameDraft('blue')] })).toBeNull();
    // A finished game with no next game, while the series is not over.
    expect(parse({ series: [fullGame(0, 'won')] })).toBeNull();
  });

  it('accepts a series that is over, and refuses a game after the end', () => {
    const bo3 = (series: GameDraft[]) => parse({ gamesInSeries: 3, series });
    expect(bo3([fullGame(0, 'won'), fullGame(20, 'won')])).not.toBeNull();
    expect(bo3([fullGame(0, 'won'), fullGame(20, 'won'), newGameDraft('blue')])).toBeNull();
  });
});

describe('series files', () => {
  it('opens a saved series exactly as it was saved', () => {
    const text = seriesFile(session);
    expect(text).toContain('\n  "isDemo"');
    expect(parseText(text)).toEqual(session);
  });

  it('opens an older series file without the optional practice field', () => {
    const olderSession: Session = { ...session, practice: true };
    delete olderSession.practice;

    expect(parseText(seriesFile(olderSession))).toEqual(olderSession);
  });

  it('uses the team names and live game number in the file name', () => {
    expect(seriesFileName({ ...session, myTeam: 'Cloud9 Kia', opponent: 'Karmine Corp' })).toBe(
      'fearless-cloud9-kia-vs-karmine-corp-game-2.json',
    );
    expect(seriesFileName({ ...session, myTeam: 'Team A (2)' })).toBe('fearless-team-a-2-vs-b-game-2.json');
  });
});

describe('recent series', () => {
  const vs = (opponent: string): Session => ({ ...session, opponent });
  const allTeams = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

  it('puts the newest first and keeps one entry per match-up', () => {
    let list = withRecent([], vs('B'), '2026-12-01');
    list = withRecent(list, vs('C'), '2026-12-02');
    list = withRecent(list, vs('B'), '2026-12-03');
    expect(list.map((r) => [r.session.opponent, r.savedAt])).toEqual([['B', '2026-12-03'], ['C', '2026-12-02']]);
  });

  it(`keeps at most ${RECENT_MAX}`, () => {
    const list = ['B', 'C', 'D', 'E', 'F', 'G'].reduce((l, o, i) => withRecent(l, vs(o), `2026-12-0${i + 1}`), [] as ReturnType<typeof withRecent>);
    expect(list).toHaveLength(RECENT_MAX);
    expect(list[0].session.opponent).toBe('G');
  });

  it('drops entries that are damaged or do not fit the loaded data', () => {
    const text = JSON.stringify([
      { session: vs('B'), savedAt: '2026-12-01' },
      { session: vs('Gone'), savedAt: '2026-12-01' },
      { session: { ...vs('C'), inExample: true }, savedAt: '2026-12-01' },
      { session: vs('D') },
      null,
    ]);
    expect(parseRecent(text, false, allTeams, champions).map((r) => r.session.opponent)).toEqual(['B']);
    expect(parseRecent('{oops', false, allTeams, champions)).toEqual([]);
    expect(parseRecent(text, true, allTeams, champions)).toEqual([]);
  });
});

describe('parseSession with a missed ban', () => {
  const withNoBan = (...steps: number[]): GameDraft => {
    const game = fullGame(0, null);
    for (const step of steps) game.slots[step] = NO_BAN;
    return game;
  };

  it('accepts "No ban" in ban steps, more than once', () => {
    expect(parse({ series: [withNoBan(0, 1, 12)] })?.series[0].slots[0]).toBe(NO_BAN);
  });

  it('refuses it in a pick step', () => {
    expect(parse({ series: [withNoBan(6)] })).toBeNull();
  });
});
