// BanSuggestions.tsx - Feature 3: who to ban in each game, and why.
// Uses the series from the draft room, so champions already locked by Fearless are never suggested.

import type { Game, GameDraft } from '../types';
import { canShowBanSuggestions } from '../lib/draft';
import { lockedBefore, rankBans } from '../lib/stats';
import { Fold } from './Fold';
import { ScoreTable } from './ScoreTable';

interface Props {
  opponent: string;
  series: GameDraft[];
  gamesInSeries: number;
  allGames: Game[];
  roles: Record<string, string>;
  sampleSize: number;
}

export function BanSuggestions({ opponent, series, gamesInSeries, allGames, roles, sampleSize }: Props) {
  const current = series.length - 1; // the game being drafted now, or the last one when the series is over
  const seriesOver = series[current].result !== null;
  const locked = lockedBefore(series, current);
  const bansFor = (game: number) =>
    canShowBanSuggestions(series, game) ? rankBans(allGames, opponent, sampleSize, roles, lockedBefore(series, game)) : [];
  const bans = bansFor(current);
  const otherGames = Array.from({ length: gamesInSeries }, (_, i) => i).filter((i) => i !== current);

  return (
    <section>
      <h2>Ban suggestions vs {opponent}</h2>
      <p className="muted">
        Suggestions weigh recent picks, wins, availability, and open options in the same role. Champions already picked
        earlier in the series are skipped because banning them would waste a ban.
      </p>

      <div className="panel ban-now">
        <div className="ban-now-head">
          <h3>Game {current + 1}</h3>
          {!seriesOver && <span className="now-tag">Now</span>}
          {locked.size > 0 && <span className="muted small">{locked.size} champions locked by Fearless before this game</span>}
        </div>
        {bans.length === 0 ? (
          <p className="muted">No open champions left in their pool.</p>
        ) : (
          <ol className="ban-rows">
            {bans.map((b, i) => (
              <li key={b.champion}>
                <span className="mono muted" aria-hidden="true">{i + 1}</span>
                <span>
                  <strong className="ban-name">{b.champion}</strong> <span className="muted small">{roles[b.champion] ?? ''}</span>
                </span>
                <span className="reason">
                  {b.reason} {b.limited && <span className="evidence-tag">Limited evidence</span>}
                </span>
                <span className="ban-score" aria-label={`Ban score ${Math.round(b.score)} out of 100`}>
                  <b className="mono">{Math.round(b.score)}</b>
                  <span className="muted small">/100</span>
                  <span className="score-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, b.score)}%` }} /></span>
                </span>
              </li>
            ))}
          </ol>
        )}
        {bans.length > 0 && (
          <Fold id="ban-scores" className="fold-plain" title="How these scores are worked out">
            <ScoreTable bans={bans} />
          </Fold>
        )}
      </div>

      <h3 className="ban-others-title">Other games in this series</h3>
      <ul className="ban-others">
        {otherGames.map((i) => (
          <li key={i}>
            <b>Game {i + 1}</b>
            <span className="muted small">
              {i < current
                ? bansFor(i).map((b) => b.champion).join(', ') || 'No open champions left in their pool.'
                : seriesOver
                  ? 'Not played'
                  : `Updates after Game ${i}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
