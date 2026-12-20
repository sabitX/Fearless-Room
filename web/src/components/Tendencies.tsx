// Tendencies.tsx - Feature 1: what the opponent picks and bans in each draft phase.
// Every number comes with its evidence, e.g. "7 of 10 games".

import { useMemo, useState } from 'react';
import type { Game } from '../types';
import { PHASES, type Side } from '../lib/draft';
import { filterGames, gamesOf, patchesOf, record, tendenciesByPhase } from '../lib/stats';

interface Props {
  opponent: string;
  allGames: Game[];
  sample: number; // keep their last N games after filtering (0 = all)
  topN?: number;
}

export function Tendencies({ opponent, allGames, sample, topN = 5 }: Props) {
  const [patch, setPatch] = useState('');
  const [side, setSide] = useState<Side | ''>('');

  const patches = useMemo(() => patchesOf(allGames, opponent), [allGames, opponent]);
  // Filter first, then take the newest N, so "last 20" means 20 games that match.
  const games = useMemo(
    () => gamesOf(filterGames(allGames, opponent, { patch, side }), opponent, sample),
    [allGames, opponent, patch, side, sample],
  );

  const n = games.length;
  const byPhase = tendenciesByPhase(games, opponent);
  const { wins, losses } = record(games, opponent);

  return (
    <section>
      <h2>{opponent}: draft tendencies</h2>
      <div className="controls">
        <label>
          Patch
          <select value={patch} onChange={(e) => setPatch(e.target.value)}>
            <option value="">All patches</option>
            {patches.map((p) => (
              <option key={p.patch} value={p.patch}>
                {p.patch} ({p.games} {p.games === 1 ? 'game' : 'games'})
              </option>
            ))}
          </select>
        </label>
        <label>
          Side
          <select value={side} onChange={(e) => setSide(e.target.value as Side | '')}>
            <option value="">Both sides</option>
            <option value="blue">Blue side</option>
            <option value="red">Red side</option>
          </select>
        </label>
      </div>

      {n === 0 ? (
        <p>No games found for {opponent} with these filters.</p>
      ) : (
        <>
          <p className="muted">
            Based on {n} {n === 1 ? 'game' : 'games'} ({wins}W {losses}L), {games[0].date} to {games[n - 1].date}.
            {n < 5 && ' This is a small sample, so treat it as a hint only.'}
          </p>

          <div className="grid-4">
            {PHASES.map((phase) => (
              <div className="panel" key={phase}>
                <h3>{phase}</h3>
                {byPhase[phase].length === 0 && <p className="muted">No data</p>}
                <ol>
                  {byPhase[phase].slice(0, topN).map((row) => (
                    <li key={row.champion}>
                      <strong>{row.champion}</strong>
                      <span className="evidence">
                        {row.count} of {n} {n === 1 ? 'game' : 'games'}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
