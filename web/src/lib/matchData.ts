// matchData.ts - the facts a coach wants about the match data in use, and reading a dropped folder.

import type { Game } from '../types';

export type DataSource = 'loaded' | 'built' | 'demo';

export interface DataFacts {
  games: number;
  series: number;
  leagues: string[]; // most games first, e.g. LCK, LEC, LTA, LCS
  firstDate: string;
  lastDate: string;
}

/** "LTA North - Split 2 2025" -> "LTA". */
export const leagueOf = (event: string) => event.split(' - ')[0].trim().split(' ')[0];

export function dataFacts(games: Game[]): DataFacts {
  const leagues = new Map<string, number>();
  const series = new Set<string>();
  let firstDate = '';
  let lastDate = '';
  for (const g of games) {
    series.add(g.seriesId);
    const league = leagueOf(g.event ?? '');
    if (league) leagues.set(league, (leagues.get(league) ?? 0) + 1);
    if (!firstDate || g.date < firstDate) firstDate = g.date;
    if (g.date > lastDate) lastDate = g.date;
  }
  return {
    games: games.length,
    series: series.size,
    leagues: [...leagues].sort((a, b) => b[1] - a[1]).map(([name]) => name),
    firstDate,
    lastDate,
  };
}

/** "2025-01-15" -> "January 2025". */
export const monthOf = (date: string) =>
  new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** ["LCK", "LEC", "LTA"] -> "LCK, LEC and LTA". */
const listOf = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** Where the real data in use comes from, in one sentence (for the footer). */
export function dataSourceLine(facts: DataFacts, fromRepo: boolean): string {
  const leagues = facts.leagues.length ? ` (${listOf(facts.leagues)})` : '';
  const repo = fromRepo ? ', loaded from the official Cloud9 x JetBrains hackathon repository' : '';
  return (
    `Based on ${facts.games.toLocaleString('en-US')} professional League of Legends games from ${monthOf(facts.firstDate)} ` +
    `to ${monthOf(facts.lastDate)}${leagues}, collected by GRID (grid.gg), the official esports data provider${repo}.`
  );
}

/**
 * The files of a drag and drop, including everything inside dropped folders.
 * The browser only lets us look at the dropped items during the drop event, so the entries
 * are taken right away and the folders are walked afterwards.
 */
export function filesFromDrop(data: DataTransfer): Promise<File[]> {
  const entries = [...data.items]
    .filter((item) => item.kind === 'file')
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => !!entry);
  if (entries.length === 0) return Promise.resolve([...data.files]);
  return Promise.all(entries.map(walk)).then((lists) => lists.flat());
}

async function walk(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) {
    return [await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))];
  }
  if (!entry.isDirectory) return [];
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const children: FileSystemEntry[] = [];
  // readEntries gives at most 100 at a time: keep asking until it gives none.
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (batch.length === 0) break;
    children.push(...batch);
  }
  return (await Promise.all(children.map(walk))).flat();
}
