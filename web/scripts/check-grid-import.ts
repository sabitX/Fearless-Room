// check-grid-import.ts - proof that "Load GRID data" in the browser gives the same file as build_stats.py.
// It runs the browser's import code (src/lib/gridImport.ts, gridFeed.ts) in Node on the real GRID files
// and compares every game and every role with a stats.json the Python script made.
//
//   npm run check:grid -- ../../stl-hackathon-2026-grid-starter public/data/stats.json
//
// The GRID files are licensed: they stay outside the repo and are only read here.

import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { StatsFile } from '../src/types';
import { buildStatsFile, gamesFromStates, readSeriesList } from '../src/lib/gridImport';
import { readFeedStates } from '../src/lib/gridFeed';

async function main() {
  const dataDir = resolve(process.argv[2] ?? '../../stl-hackathon-2026-grid-starter');
  const expectedPath = resolve(process.argv[3] ?? 'public/data/stats.json');
  const csvPath = join(dataDir, 'lol', 'series.csv');
  if (!existsSync(csvPath)) throw new Error(`Cannot find ${csvPath}. Give the GRID starter folder as the first argument.`);

  const rows = readSeriesList(readFileSync(csvPath, 'utf8'));
  if (typeof rows === 'string') throw new Error(rows);

  const started = Date.now();
  const perSeries = [];
  for (const [i, row] of rows.entries()) {
    const path = join(dataDir, row.file);
    if (!existsSync(path)) {
      perSeries.push([]);
      continue;
    }
    const states = await readFeedStates(createReadStream(path, { highWaterMark: 1 << 16 }));
    perSeries.push(gamesFromStates(states, row));
    if ((i + 1) % 100 === 0) console.error(`${i + 1} of ${rows.length} series read`);
  }
  const built = buildStatsFile(perSeries);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);

  const expected = JSON.parse(readFileSync(expectedPath, 'utf8')) as StatsFile;
  // Round-trip through JSON, so "missing" and "null" compare the way they are saved.
  const ours = JSON.parse(JSON.stringify(built)) as StatsFile;

  let problems = 0;
  if (ours.games.length !== expected.games.length) {
    console.log(`Game count differs: ${ours.games.length} here, ${expected.games.length} in ${expectedPath}`);
    problems++;
  }
  const n = Math.min(ours.games.length, expected.games.length);
  for (let i = 0; i < n && problems < 10; i++) {
    if (!isDeepStrictEqual(ours.games[i], expected.games[i])) {
      console.log(`Game ${i} differs:\n  here:   ${JSON.stringify(ours.games[i]).slice(0, 300)}\n  python: ${JSON.stringify(expected.games[i]).slice(0, 300)}`);
      problems++;
    }
  }
  if (!isDeepStrictEqual(ours.roles, expected.roles)) {
    console.log('Champion roles differ.');
    problems++;
  }
  if (JSON.stringify(Object.keys(ours.roles)) !== JSON.stringify(Object.keys(expected.roles))) {
    console.log('Champion role order differs.');
    problems++;
  }
  console.log(`${rows.length} series, ${ours.games.length} games, ${Object.keys(ours.roles).length} champion roles, read in ${seconds} s.`);
  console.log(problems === 0 ? 'SAME as the Python file.' : `${problems} difference(s) found.`);
  process.exitCode = problems === 0 ? 0 : 1;
}

void main();
