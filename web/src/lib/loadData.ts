// loadData.ts - load the stats file the Python script made.
//
// The real file (public/data/stats.json) is made from licensed GRID data,
// so it is NOT in git. If it is missing we load demo-stats.json instead:
// made-up teams and games, so the app still runs for anyone who clones it.

import type { StatsFile } from '../types';

export interface LoadedData {
  stats: StatsFile;
  isDemo: boolean;
}

async function tryLoad(url: string): Promise<StatsFile | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    // The dev server may answer a missing file with index.html, so parse carefully.
    const data = JSON.parse(await res.text()) as StatsFile;
    return Array.isArray(data.games) ? data : null;
  } catch {
    return null;
  }
}

export async function loadData(): Promise<LoadedData> {
  const real = await tryLoad('./data/stats.json');
  if (real) return { stats: real, isDemo: false };
  const demo = await tryLoad('./data/demo-stats.json');
  if (demo) return { stats: demo, isDemo: true };
  throw new Error('No data found. Run scripts/build_stats.py first (see README).');
}
