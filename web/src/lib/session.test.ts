import { describe, expect, it } from 'vitest';
import { newGameDraft } from './draft';
import { parseSession, seriesFile, seriesFileName, type Session } from './session';

const teams = ['A', 'B'];
const session: Session = {
  isDemo: false, myTeam: 'A', opponent: 'B', sample: 20, gamesInSeries: 5, banPlan: ['Vi'], inExample: false,
  series: [{ ...newGameDraft('blue', 'red'), result: 'won' }, newGameDraft('red')],
};

describe('parseSession', () => {
  it('gives back what was saved', () => {
    expect(parseSession(JSON.stringify(session), false, teams)).toEqual(session);
  });

  it('ignores anything that is damaged or does not fit the loaded data', () => {
    const parse = (change: object) => parseSession(JSON.stringify({ ...session, ...change }), false, teams);
    expect(parseSession(null, false, teams)).toBeNull();
    expect(parseSession('{not json', false, teams)).toBeNull();
    expect(parseSession('null', false, teams)).toBeNull();
    expect(parse({ isDemo: true })).toBeNull();
    expect(parse({ opponent: 'Gone' })).toBeNull();
    expect(parse({ opponent: 'A' })).toBeNull();
    expect(parse({ series: [] })).toBeNull();
    expect(parse({ series: [{ ...newGameDraft('blue'), slots: ['Vi'] }] })).toBeNull();
    expect(parse({ gamesInSeries: 99 })).toBeNull();
    expect(parse({ banPlan: [1] })).toBeNull();
    expect(parse({ practice: 'yes' })).toBeNull();
    expect(parse({ practice: true })?.practice).toBe(true);
  });
});

describe('series files', () => {
  it('writes an indented session that parseSession can read', () => {
    const text = seriesFile(session);
    expect(text).toContain('\n  "isDemo"');
    expect(parseSession(text, false, teams)).toEqual(session);
  });

  it('uses the team names and live game number in the file name', () => {
    expect(seriesFileName({ ...session, myTeam: 'Cloud9 Kia', opponent: 'Karmine Corp' })).toBe(
      'fearless-cloud9-kia-vs-karmine-corp-game-2.json',
    );
    expect(seriesFileName({ ...session, myTeam: 'Team A (2)' })).toBe('fearless-team-a-2-vs-b-game-2.json');
  });
});
