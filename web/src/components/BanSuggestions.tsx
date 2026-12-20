// BanSuggestions.tsx - Feature 3: who to ban in each game, and why.
// Uses the series from the draft room, so champions already locked by Fearless are never suggested.

import type { Game, GameDraft } from '../types';
import { canShowBanSuggestions } from '../lib/draft';
import { lockedBefore, rankBans } from '../lib/stats';

interface Props {
  opponent: string;
  series: GameDraft[];
  gamesInSeries: number;
  allGames: Game[];
  roles: Record<string, string>;
  sampleSize: number;
}

export function BanSuggestions({ opponent, series, gamesInSeries, allGames, roles, sampleSize }: Props) {
  return (
    <section>
      <h2>Ban suggestions vs {opponent}</h2>
      <p className="muted">
        Suggestions weigh recent picks, wins, availability, and open options in the same role. Champions already picked
        earlier in the series are skipped because banning them would waste a ban.
      </p>

      <div className="grid-3">
        {Array.from({ length: gamesInSeries }, (_, i) => {
          const locked = lockedBefore(series, i);
          const ready = canShowBanSuggestions(series, i);
          const bans = ready ? rankBans(allGames, opponent, sampleSize, roles, locked) : [];
          return (
            <div className="panel" key={i}>
              <h3>Game {i + 1}</h3>
              {!ready && <p className="muted">Updates after Game {i}</p>}
              {ready && locked.size > 0 && <p className="muted small">{locked.size} champions locked by Fearless before this game.</p>}
              {ready && bans.length === 0 && <p className="muted">No open champions left in their pool.</p>}
              {ready && (
                <ol>
                  {bans.map((b) => (
                    <li key={b.champion}>
                      <strong>{b.champion}</strong> <span className="evidence">score {Math.round(b.score)}</span>
                      <div className="reason">{b.reason}</div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
