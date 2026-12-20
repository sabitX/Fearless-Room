// PrintBrief.tsx - Feature 4: a one-page pre-match brief you can print or save as PDF.
// It reuses the same calculations as the other features, in a compact layout.

import type { Game, GameDraft } from '../types';
import { canShowBanSuggestions, PHASES } from '../lib/draft';
import { championPool, lockedBefore, rankBans, record, tendenciesByPhase } from '../lib/stats';

interface Props {
  myTeam: string;
  opponent: string;
  allGames: Game[];
  roles: Record<string, string>;
  opponentGames: Game[];
  series: GameDraft[];
  banPlan: string[];
  gamesInSeries: number;
}

export function PrintBrief({ myTeam, opponent, allGames, roles, opponentGames, series, banPlan, gamesInSeries }: Props) {
  const n = opponentGames.length;
  if (n === 0) return <p>No games found for {opponent}.</p>;

  const byPhase = tendenciesByPhase(opponentGames, opponent);
  const pool = championPool(opponentGames, opponent);
  const { wins, losses } = record(opponentGames, opponent);
  const patches = [...new Set(opponentGames.map((g) => g.patch))].join(', ');
  const currentGameLocked = lockedBefore(series, series.length - 1);
  const banReasons = new Map(
    rankBans(allGames, opponent, n, roles, currentGameLocked, Math.max(5, banPlan.length)).map((suggestion) => [
      suggestion.champion,
      suggestion,
    ]),
  );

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
            <th>My ban order / suggestions</th>
            <th>Their pool open</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: gamesInSeries }, (_, i) => {
            const locked = lockedBefore(series, i);
            const ready = canShowBanSuggestions(series, i);
            const isCurrentGame = i === series.length - 1;
            const finishedGame = series[i]?.result != null;
            const open = pool.filter((c) => !locked.has(c.champion)).length;
            return (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>
                  {finishedGame ? (
                    <><strong>Finished</strong> — {series[i].result === 'won' ? myTeam : opponent} won</>
                  ) : isCurrentGame ? (
                    ready && banPlan.length > 0 ? (
                      <ol className="print-ban-plan">
                        {banPlan.map((champion) => {
                          const suggestion = banReasons.get(champion);
                          return (
                            <li key={champion}>
                              <strong>{champion}</strong>{' '}
                              {suggestion && (
                                <>
                                  <span className="evidence">score {Math.round(suggestion.score)}</span>{' '}
                                  <span className="reason">{suggestion.reason}</span>
                                </>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    ) : ready ? (
                      '-'
                    ) : (
                      `Updates after Game ${i}`
                    )
                  ) : (
                    `Updates after Game ${i}`
                  )}
                </td>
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
