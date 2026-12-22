// Tests for "Load GRID data". The feed below is MADE UP (teams A and B, players a1..b5):
// no licensed GRID data is in the repo. Unpacking .zst is tested in scripts/gridFeed.test.ts;
// the check on the real files is scripts/check-grid-import.ts.

import { describe, expect, it } from 'vitest';
import type { Game } from '../types';
import { buildStatsFile, championRoles, FeedReader, gameToRecord, gamesFromStates, parseCsv, readSeriesList, readStatsFile, type SeriesRow } from './gridImport';

const row: SeriesRow = { series_id: '9', event: 'Test Cup', scheduled_start: '2026-03-04T10:00:00Z', teams: 'A vs B', file: 'lol/events_9_grid.jsonl.zst' };

const team = (id: string, side: string, won: boolean) => ({
  id,
  name: `Team ${id}`,
  side,
  won,
  players: [1, 2, 3, 4, 5].map((i) => ({ name: `${id.toLowerCase()}${i}`, character: { name: `${id}-champ${i}` } })),
});
const game = (n: number, finished = true) => ({
  sequenceNumber: n,
  finished,
  titleVersion: { name: '16.5' },
  teams: [team('A', 'blue', true), team('B', 'red', false)],
  draftActions: [
    { sequenceNumber: 2, type: 'ban' as const, drafter: { id: 'B' }, draftable: { name: 'Ahri' } },
    { sequenceNumber: 1, type: 'ban' as const, drafter: { id: 'A' }, draftable: { name: 'Jax' } },
    { sequenceNumber: 3, type: 'pick' as const, drafter: { id: 'A' }, draftable: { name: 'A-champ1' } },
  ],
});
const fullState = (games: unknown[], extra = {}) =>
  JSON.stringify({ events: [{ type: 'series-update', includesFullState: true, seriesState: { format: 'best-of-3', games, ...extra } }] });
const small = (type: string) => JSON.stringify({ events: [{ type, includesFullState: false }] });

describe('parseCsv / readSeriesList', () => {
  it('reads quoted fields, commas, quotes and CRLF line ends', () => {
    const rows = parseCsv('a,b,c\r\n1,"x, y","say ""hi"""\r\n2,,z\r\n');
    expect(rows).toEqual([
      { a: '1', b: 'x, y', c: 'say "hi"' },
      { a: '2', b: '', c: 'z' },
    ]);
  });
  it('asks for the right columns', () => {
    expect(readSeriesList('name,file\nx,y')).toMatch(/series_id/);
    expect(readSeriesList('series_id,event,stage,scheduled_start,teams,file\n9,Cup,G,2026-01-01T00:00:00Z,A vs B,lol/x.zst')).toHaveLength(1);
  });
});

describe('FeedReader', () => {
  it('keeps the last full state, even when lines arrive in pieces', () => {
    const text = [small('a'), fullState([game(1, false)]), small('b'), fullState([game(1)]), small('c')].join('\n') + '\n';
    const reader = new FeedReader();
    for (let i = 0; i < text.length; i += 7) reader.push(text.slice(i, i + 7));
    const states = reader.finish();
    expect(states).toHaveLength(1);
    expect(states[0].games?.[0].finished).toBe(true);
  });

  it('starts a new session at grid-started-feed, as the Python script does', () => {
    const started = JSON.stringify({ events: [{ type: 'grid-started-feed' }] });
    const text = [started, fullState([game(1)]), started, fullState([game(2)])].join('\n');
    const reader = new FeedReader();
    reader.push(text);
    expect(reader.finish().map((s) => s.games?.[0].sequenceNumber)).toEqual([1, 2]);
  });

  it('gives nothing for a feed without a full state', () => {
    const reader = new FeedReader();
    reader.push(small('a') + '\n' + small('b'));
    expect(reader.finish()).toEqual([]);
  });
});

describe('gameToRecord', () => {
  it('turns a finished game into a record with the draft in order', () => {
    const record = gameToRecord(game(2), row, 'best-of-3')!;
    expect(record).toMatchObject({ seriesId: '9', event: 'Test Cup', date: '2026-03-04', format: 'best-of-3', gameNumber: 2, patch: '16.5', blue: 'Team A', red: 'Team B', winner: 'Team A' });
    expect(record.actions.map((a) => [a.seq, a.team, a.champion])).toEqual([
      [1, 'Team A', 'Jax'],
      [2, 'Team B', 'Ahri'],
      [3, 'Team A', 'A-champ1'],
    ]);
    expect(record.blueLineup[0]).toEqual(['a1', 'A-champ1']);
  });

  it('skips unfinished games, games without a draft, and invalid series', () => {
    expect(gameToRecord(game(1, false), row, 'best-of-3')).toBeNull();
    expect(gameToRecord({ ...game(1), draftActions: [] }, row, 'best-of-3')).toBeNull();
    expect(gamesFromStates([{ valid: false, games: [game(1)] }], row)).toEqual([]);
    expect(gamesFromStates([{ format: 'best-of-3', games: [game(1), game(2, false)] }], row)).toHaveLength(1);
  });
});

describe('championRoles and buildStatsFile', () => {
  const g = (date: string, id: string, n: number, blue: [string, string][]): Game => ({
    seriesId: id, event: 'E', date, format: 'best-of-3', gameNumber: n, patch: '1', blue: 'A', red: 'B', winner: 'A',
    blueLineup: blue, redLineup: [], actions: [],
  });

  it("gives a champion its players' usual role", () => {
    const lineup = (c: string): [string, string][] => [['top', c], ['jg', 'Vi'], ['mid', 'Ahri'], ['bot', 'Jinx'], ['sup', 'Nami']];
    const games = [g('2026-01-01', '1', 1, lineup('Jax')), g('2026-01-02', '2', 1, lineup('Ornn'))];
    expect(championRoles(games)).toEqual({ Ahri: 'Mid', Jax: 'Top', Jinx: 'Bot', Nami: 'Support', Ornn: 'Top', Vi: 'Jungle' });
  });

  it('sorts games oldest first, then by series and game number', () => {
    const file = buildStatsFile([[g('2026-02-01', '5', 2, []), g('2026-02-01', '5', 1, [])], [g('2026-01-01', '7', 1, [])]]);
    expect(file.games.map((x) => `${x.date}/${x.seriesId}/${x.gameNumber}`)).toEqual(['2026-01-01/7/1', '2026-02-01/5/1', '2026-02-01/5/2']);
  });
});

describe('readStatsFile', () => {
  it('accepts a stats file and explains a wrong one', () => {
    const ok = JSON.stringify({ roles: {}, games: [{ blue: 'A', red: 'B', date: '2026-01-01', actions: [] }] });
    expect(typeof readStatsFile(ok)).toBe('object');
    expect(readStatsFile('{')).toMatch(/not valid JSON/);
    expect(readStatsFile('{"games": 3}')).toMatch(/not a Fearless Room stats file/);
    expect(readStatsFile('{"roles": {}, "games": []}')).toMatch(/no games/);
  });
});
