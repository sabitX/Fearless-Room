// Tendencies.tsx - Feature 1: what the opponent picks and bans in each draft phase.
// Every number comes with its evidence, e.g. "7 of 10 games".

import type { Game } from '../types';
import { PHASES } from '../lib/draft';
import { record, tendenciesByPhase } from '../lib/stats';

interface Props {
  opponent: string;
  opponentGames: Game[]; // already filtered to the chosen sample (e.g. last 20 games)
  topN?: number;
}

export function Tendencies({ opponent, opponentGames, topN = 5 }: Props) {
  const n = opponentGames.length;
  if (n === 0) return <p>No games found for {opponent}.</p>;

  const byPhase = tendenciesByPhase(opponentGames, opponent);
  const { wins, losses } = record(opponentGames, opponent);

  return (
    <section>
      <h2>{opponent}: draft tendencies</h2>
      <p className="muted">
        Based on their last {n} games ({wins}W {losses}L), {opponentGames[0].date} to {opponentGames[n - 1].date}.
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
                    {row.count} of {n} games
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
