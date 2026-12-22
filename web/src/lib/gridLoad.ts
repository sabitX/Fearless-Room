// gridLoad.ts - load GRID match data and build the stats file, in this browser. Three ways:
//   importFiles: the files the coach chose (a GRID data folder, or a stats.json);
//   importFromRepo: straight from the official hackathon repository on GitHub, which its licence asks projects
//     to load the data from rather than bundle it;
//   importFromLink: from a link the coach pasted (checked first by lib/dataLink.ts). Nothing is uploaded any way.
// The feeds are shared among a few background workers, so 745 series take about a minute, not three.

import type { Game, StatsFile } from '../types';
import { baseName, buildStatsFile, readSeriesList, readStatsFile, type SeriesRow } from './gridImport';
import { describe, type LoadedInfo } from './dataStore';
import { folderOf, type DataLink } from './dataLink';
import type { FeedTask } from './gridWorker';

export interface Progress {
  done: number;
  total: number;
}

export interface ImportResult {
  stats: StatsFile;
  info: LoadedInfo;
  missing: number; // series in series.csv whose file was not chosen
  failed: number; // feed files that could not be read
}

const isFeed = (name: string) => name.endsWith('.jsonl.zst');

/** The official GRID data starter of the Cloud9 x JetBrains hackathon. */
export const GRID_REPO = 'https://github.com/cloud9esports/stl-hackathon-2026-grid-starter';
const GRID_RAW = 'https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/main/';

const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

/**
 * Download the first address that answers. Returns the text and where it came from, or 'network' when nothing
 * could be reached at all (no internet, or a site that does not let other pages read it), or 'missing'.
 */
async function fetchFirst(candidates: string[], signal: AbortSignal): Promise<{ url: string; text: string } | 'network' | 'missing'> {
  let reached = false;
  for (const url of candidates) {
    try {
      const response = await fetch(url, { signal });
      reached = true;
      if (response.ok) return { url, text: await response.text() };
    } catch (error) {
      if (isAbort(error)) throw error;
    }
  }
  return reached ? 'missing' : 'network';
}

/** series.csv and the feeds next to it: download, read, and build the stats file. */
async function importFromCsvText(
  csvUrl: string,
  csv: string,
  info: { from: 'repo' | 'link'; link?: string },
  onProgress: (p: Progress) => void,
  signal: AbortSignal,
): Promise<ImportResult | string> {
  const rows = readSeriesList(csv);
  if (typeof rows === 'string') return rows;
  const folder = folderOf(csvUrl); // the feeds sit next to series.csv, as in the official starter
  const tasks: FeedTask[] = rows.map((row, index) => ({ index, row, file: folder + baseName(row.file) }));
  const { perSeries, failed } = await readFeeds(rows, tasks, onProgress, signal);
  if (failed === tasks.length) {
    return 'None of the match files could be downloaded. They must sit next to series.csv. Check the internet connection and try again.';
  }
  const stats = buildStatsFile(perSeries);
  if (stats.games.length === 0) return 'The files were read, but they hold no finished games with a draft.';
  return { stats, info: describe(stats, info.from, tasks.length - failed, info.link), missing: 0, failed };
}

/** Download series.csv and every League of Legends feed it names from the official repository, and build the stats file. */
export async function importFromRepo(onProgress: (p: Progress) => void, signal: AbortSignal): Promise<ImportResult | string> {
  const csv = await fetchFirst([`${GRID_RAW}lol/series.csv`], signal);
  if (csv === 'network') return 'The GRID repository could not be reached. Check the internet connection and try again.';
  if (csv === 'missing') return 'The GRID repository did not send its series list. Try again later, or load your own copy.';
  return importFromCsvText(csv.url, csv.text, { from: 'repo' }, onProgress, signal);
}

/** Load from a link the coach pasted: a series.csv with its feeds, or a ready-made stats.json. */
export async function importFromLink(link: DataLink, onProgress: (p: Progress) => void, signal: AbortSignal): Promise<ImportResult | string> {
  const found = await fetchFirst(link.kind === 'csv' ? link.candidates : [link.url], signal);
  if (found === 'network') {
    return 'This link could not be reached. Check the internet connection, or the site may not allow other pages to load its files.';
  }
  if (found === 'missing') {
    return link.kind === 'csv'
      ? 'No series.csv was found at this link. The folder must hold series.csv and the .jsonl.zst files. A private repository cannot be read.'
      : 'Nothing was found at this link. Check that it is right and that the file is public.';
  }
  if (link.kind === 'stats') {
    const stats = readStatsFile(found.text);
    if (typeof stats === 'string') return `This link does not hold a Fearless Room stats file: ${stats}`;
    return { stats, info: describe(stats, 'link', 0, link.label), missing: 0, failed: 0 };
  }
  return importFromCsvText(found.url, found.text, { from: 'link', link: link.label }, onProgress, signal);
}

/** Build the stats file from the chosen files, or return a message saying what is wrong. */
export async function importFiles(files: File[], onProgress: (p: Progress) => void, signal: AbortSignal): Promise<ImportResult | string> {
  // A ready-made stats.json (made by build_stats.py, or by this app before).
  const json = files.filter((f) => f.name.endsWith('.json'));
  if (json.length === 1 && !files.some((f) => isFeed(f.name))) {
    const stats = readStatsFile(await json[0].text());
    if (typeof stats === 'string') return stats;
    return { stats, info: describe(stats, 'file', 0), missing: 0, failed: 0 };
  }

  const csvs = files.filter((f) => f.name === 'series.csv');
  const feeds = new Map(files.filter((f) => isFeed(f.name)).map((f) => [f.name, f]));
  if (csvs.length === 0) {
    return feeds.size > 0
      ? 'series.csv is missing. Choose the whole data folder, which holds series.csv and the .jsonl.zst files.'
      : 'No GRID files found. Choose a GRID data folder (series.csv and .jsonl.zst files), or a stats.json file.';
  }
  // A whole starter folder may hold more than one series.csv: use the one whose feeds are here.
  let rows: SeriesRow[] | string = 'series.csv could not be read.';
  let best = -1;
  for (const csv of csvs) {
    const list = readSeriesList(await csv.text());
    const found = typeof list === 'string' ? -1 : list.filter((row) => feeds.has(baseName(row.file))).length;
    if (found > best) {
      best = found;
      rows = list;
    }
  }
  if (typeof rows === 'string') return rows;

  const tasks: FeedTask[] = [];
  rows.forEach((row, index) => {
    const file = feeds.get(baseName(row.file));
    if (file) tasks.push({ index, file, row });
  });
  if (tasks.length === 0) return 'None of the series in series.csv has its .jsonl.zst file here. Choose the data folder itself.';

  const { perSeries, failed } = await readFeeds(rows, tasks, onProgress, signal);
  const stats = buildStatsFile(perSeries);
  if (stats.games.length === 0) return 'The files were read, but they hold no finished games with a draft.';
  return { stats, info: describe(stats, 'grid', tasks.length - failed), missing: rows.length - tasks.length, failed };
}

/** Share the feeds among a few background workers; each sends back one series' games. */
async function readFeeds(rows: SeriesRow[], tasks: FeedTask[], onProgress: (p: Progress) => void, signal: AbortSignal) {
  const perSeries: Game[][] = rows.map(() => []);
  let failed = 0;
  let done = 0;
  onProgress({ done, total: tasks.length });

  const count = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1, tasks.length));
  const workers = Array.from({ length: count }, () => new Worker(new URL('./gridWorker.ts', import.meta.url), { type: 'module' }));
  const stopAll = () => workers.forEach((w) => w.terminate());
  try {
    await new Promise<void>((resolve, reject) => {
      let next = 0;
      const give = (worker: Worker) => {
        if (next < tasks.length) worker.postMessage(tasks[next++]);
      };
      signal.addEventListener('abort', () => reject(new DOMException('Stopped', 'AbortError')), { once: true });
      for (const worker of workers) {
        worker.onmessage = ({ data }: MessageEvent<{ index: number; games?: Game[]; error?: string }>) => {
          if (data.games) perSeries[data.index] = data.games;
          else failed++;
          done++;
          onProgress({ done, total: tasks.length });
          if (done === tasks.length) resolve();
          else give(worker);
        };
        worker.onerror = (event) => {
          event.preventDefault();
          reject(new Error('The background reader stopped: ' + (event.message || 'unknown error')));
        };
        give(worker);
      }
    });
  } finally {
    stopAll();
  }
  return { perSeries, failed };
}
