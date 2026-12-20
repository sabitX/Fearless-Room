// PrintBrief.tsx - Feature 4: a one-page pre-match brief you can print or save as PDF.
// It reuses the same calculations as the other features, in a compact layout.

import type { Game, PlannedGame } from '../types';
import { PHASES } from '../lib/draft';
import { banSuggestions, championPool, lockedBefore, record, tendenciesByPhase } from '../lib/stats';

interface Props {
  myTeam: string;
  opponent: string;
  opponentGames: Game[];
  plan: PlannedGame[];
  gamesInSeries: number;
}

export function PrintBrief({ myTeam, opponent, opponentGames, plan, gamesInSeries }: Props) {
  const n = opponentGames.length;
  if (n === 0) return <p>No games found for {opponent}.</p>;

  const byPhase = tendenciesByPhase(opponentGames, opponent);
  const pool = championPool(opponentGames, opponent);
  const { wins, losses } = record(opponentGames, opponent);
  const patches = [...new Set(opponentGames.map((g) => g.patch))].join(', ');

  return (
    <section className="brief">
      <div className="no-print">
        <button onClick={() => window.print()}>Print / Save as PDF</button>
      </div>

      <h2>
        Pre-match brief: {myTeam} vs {opponent}
      </h2>
      <p>
        Sample: last {n} games of {opponent} ({wins}W {losses}L), patches {patches}. Best-of-{gamesInSeries}, Fearless
        draft. Champion pool: {pool.length} champions.
      </p>

      <h3>Draft tendencies (top 3 per phase)</h3>
      <table>
        <thead>
          <tr>
            {PHASES.map((p) => (
              <th key={p}>{p}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2].map((row) => (
            <tr key={row}>
              {PHASES.map((p) => {
                const item = byPhase[p][row];
                return <td key={p}>{item ? `${item.champion} (${item.count}/${n})` : '-'}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Ban plan per game</h3>
      <table>
        <thead>
          <tr>
            <th>Game</th>
            <th>Suggested bans</th>
            <th>Their pool open</th>
          </tr>
        </thead>
        <tbody>
          {plan.slice(0, gamesInSeries).map((_, i) => {
            const locked = lockedBefore(plan, i);
            const bans = banSuggestions(pool, n, locked, 3);
            const open = pool.filter((c) => !locked.has(c.champion)).length;
            return (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{bans.map((b) => `${b.champion} (picked ${b.picked}/${n}, won ${b.wins})`).join(', ') || '-'}</td>
                <td>
                  {open} of {pool.length}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h3>Notes</h3>
      <div className="notes-box" />
    </section>
  );
}
