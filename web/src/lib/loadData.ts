// loadData.ts - choose the match data the app uses, in this order:
//   1. data the coach loaded in this browser (Match data in the top bar, kept in IndexedDB),
//   2. public/data/stats.json, made by scripts/build_stats.py from licensed GRID data (NOT in git),
//   3. demo-stats.json: made-up teams and games, so the app still runs for anyone who clones it.

import type { StatsFile } from '../types';
import { getLoaded, type LoadedInfo } from './dataStore';
import { championRoles } from './roles';

export interface LoadedData {
  stats: StatsFile;
  isDemo: boolean;
  loaded: LoadedInfo | null; // set when the data came from "Load GRID data"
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
  const own = await getLoaded();
  // Data kept in this browser may be from an older version of the app, so its roles are worked out again.
  if (own) return { stats: { ...own.stats, roles: { ...own.stats.roles, ...championRoles(own.stats.games) } }, isDemo: false, loaded: own.info };
  const real = await tryLoad('./data/stats.json');
  if (real) return { stats: real, isDemo: false, loaded: null };
  const demo = await tryLoad('./data/demo-stats.json');
  if (demo) return { stats: demo, isDemo: true, loaded: null };
  throw new Error('No data found. Run scripts/build_stats.py first (see README).');
}
