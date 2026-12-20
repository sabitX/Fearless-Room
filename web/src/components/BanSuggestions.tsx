// BanSuggestions.tsx - Feature 3: who to ban in each game, and why.
// Uses the series plan, so champions already locked by Fearless are never suggested.

import type { PlannedGame } from '../types';
import type { ChampionCount } from '../lib/stats';
import { banSuggestions, lockedBefore } from '../lib/stats';

interface Props {
  opponent: string;
  plan: PlannedGame[];
  gamesInSeries: number;
  pool: ChampionCount[];
  sampleSize: number;
}

export function BanSuggestions({ opponent, plan, gamesInSeries, pool, sampleSize }: Props) {
  return (
    <section>
      <h2>Ban suggestions vs {opponent}</h2>
      <p className="muted">
        Score = times they picked it + times they won with it. Champions already used in the series are skipped,
        because banning them would waste a ban.
      </p>

      <div className="grid-3">
        {plan.slice(0, gamesInSeries).map((_, i) => {
          const locked = lockedBefore(plan, i);
          const bans = banSuggestions(pool, sampleSize, locked);
          return (
            <div className="card" key={i}>
              <h3>Game {i + 1}</h3>
              {bans.length === 0 && <p className="muted">No open champions left in their pool.</p>}
              <ol>
                {bans.map((b) => (
                  <li key={b.champion}>
                    <strong>{b.champion}</strong> <span className="evidence">score {b.score}</span>
                    <div className="reason">{b.reason}</div>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}
