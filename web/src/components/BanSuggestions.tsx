// BanSuggestions.tsx - Feature 3: who to ban in each game, and why.
// Uses the series from the draft room, so champions already locked by Fearless are never suggested.

import type { GameDraft } from '../types';
import type { ChampionCount } from '../lib/stats';
import { lockedBefore, rankPool } from '../lib/stats';

interface Props {
  opponent: string;
  series: GameDraft[];
  gamesInSeries: number;
  pool: ChampionCount[];
  sampleSize: number;
}

export function BanSuggestions({ opponent, series, gamesInSeries, pool, sampleSize }: Props) {
  return (
    <section>
      <h2>Ban suggestions vs {opponent}</h2>
      <p className="muted">
        Score = times they picked it + times they won with it. Champions already picked earlier in the series (in the
        draft room) are skipped, because banning them would waste a ban.
      </p>

      <div className="grid-3">
        {Array.from({ length: gamesInSeries }, (_, i) => {
          const locked = lockedBefore(series, i);
          const bans = rankPool(pool, sampleSize, locked);
          return (
            <div className="panel" key={i}>
              <h3>Game {i + 1}</h3>
              {locked.size > 0 && <p className="muted small">{locked.size} champions locked by Fearless before this game.</p>}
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
