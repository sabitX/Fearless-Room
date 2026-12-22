import { describe, expect, it } from 'vitest';
import type { Game } from '../types';
import { dataFacts, dataSourceLine, filesFromDrop, leagueOf, monthOf } from './matchData';

const game = (seriesId: string, date: string, event: string) => ({ seriesId, date, event }) as Game;

describe('dataFacts', () => {
  it('counts games and series, lists leagues by size, and finds the dates', () => {
    const facts = dataFacts([
      game('1', '2025-03-01', 'LEC - Spring 2025'),
      game('1', '2025-03-01', 'LEC - Spring 2025'),
      game('2', '2025-01-15', 'LTA North - Split 1 2025'),
      game('3', '2026-10-12', 'LTA South - Split 3 2025'),
      game('4', '2026-02-02', 'LCK - LCK Cup 2025'),
    ]);
    expect(facts).toEqual({ games: 5, series: 4, leagues: ['LEC', 'LTA', 'LCK'], firstDate: '2025-01-15', lastDate: '2026-10-12' });
  });

  it('names the league of an event', () => {
    expect(leagueOf('LTA Cross-Conference - Regional Championship 2025')).toBe('LTA');
    expect(leagueOf('LCS - Promotion 2026')).toBe('LCS');
  });
});

describe('filesFromDrop', () => {
  // A made-up folder, like the browser's file system entries.
  const file = (name: string) => ({ isFile: true, isDirectory: false, name, file: (ok: (f: File) => void) => ok(new File(['x'], name)) });
  const folder = (name: string, children: unknown[]) => ({
    isFile: false,
    isDirectory: true,
    name,
    createReader: () => {
      let given = false;
      // Like the browser: at most 100 entries per call, then an empty list at the end.
      const batches = [children.slice(0, 100), children.slice(100)].filter((b) => b.length > 0);
      return { readEntries: (ok: (e: unknown[]) => void) => ok(given ? batches.splice(0, 1)[0] ?? [] : ((given = true), batches.splice(0, 1)[0] ?? [])) };
    },
  });
  const drop = (entries: unknown[]) =>
    ({ items: entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry })), files: [] }) as unknown as DataTransfer;

  it('walks a dropped folder, also past 100 files', async () => {
    const feeds = Array.from({ length: 150 }, (_, i) => file(`events_${i}_grid.jsonl.zst`));
    const files = await filesFromDrop(drop([folder('lol', [file('series.csv'), ...feeds, folder('sub', [file('deep.txt')])])]));
    expect(files).toHaveLength(152);
    expect(files.map((f) => f.name)).toContain('series.csv');
    expect(files.map((f) => f.name)).toContain('deep.txt');
  });

  it('takes plain files when there are no entries', async () => {
    const plain = new File(['{}'], 'stats.json');
    const files = await filesFromDrop({ items: [], files: [plain] } as unknown as DataTransfer);
    expect(files).toEqual([plain]);
  });
});

describe('dataSourceLine', () => {
  const facts = { games: 1697, series: 728, leagues: ['LCK', 'LEC', 'LTA', 'LCS'], firstDate: '2025-01-15', lastDate: '2026-10-12' };

  it('says how many games, which months and leagues, and that GRID collected them', () => {
    expect(dataSourceLine(facts, false)).toBe(
      'Based on 1,697 professional League of Legends games from January 2025 to October 2026 (LCK, LEC, LTA and LCS), collected by GRID (grid.gg), the official esports data provider.',
    );
  });

  it('names the official repository when the data was loaded from it', () => {
    expect(dataSourceLine(facts, true)).toMatch(/provider, loaded from the official Cloud9 x JetBrains hackathon repository\.$/);
  });

  it('reads a month from a date', () => {
    expect(monthOf('2026-10-12')).toBe('October 2026');
  });
});
