// gridLoad.ts - "Load GRID data": read the files the coach chose and build the stats file, in this browser.
// The feeds are shared among a few background workers, so 745 series take about a minute, not three.

import type { Game, StatsFile } from '../types';
import { baseName, buildStatsFile, readSeriesList, readStatsFile, type SeriesRow } from './gridImport';
import { describe, type LoadedInfo } from './dataStore';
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

  const stats = buildStatsFile(perSeries);
  if (stats.games.length === 0) return 'The files were read, but they hold no finished games with a draft.';
  return { stats, info: describe(stats, 'grid', tasks.length - failed), missing: rows.length - tasks.length, failed };
}
