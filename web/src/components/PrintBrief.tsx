// PrintBrief.tsx - Feature 4: a one-page pre-match brief you can print or save as PDF.
// It reuses the same calculations as the other features, in a compact layout.

import type { Game, GameDraft } from '../types';
import { canShowBanSuggestions, PHASES } from '../lib/draft';
import { planSaves } from '../lib/savePlan';
import { championPool, lockedBefore, poolByRole, rankBans, record, tendenciesByPhase, type ChampionCount } from '../lib/stats';

interface Props {
  myTeam: string;
  opponent: string;
  allGames: Game[];
  roles: Record<string, string>;
  opponentGames: Game[];
  ourPool: ChampionCount[];
  warning: string; // old or thin data, '' when fine
  series: GameDraft[];
  banPlan: string[];
  gamesInSeries: number;
}

export function PrintBrief({ myTeam, opponent, allGames, roles, opponentGames, ourPool, warning, series, banPlan, gamesInSeries }: Props) {
  const n = opponentGames.length;
  if (n === 0) return <p>No games found for {opponent}.</p>;

  const byPhase = tendenciesByPhase(opponentGames, opponent);
  const pool = championPool(opponentGames, opponent);
  const { wins, losses } = record(opponentGames, opponent);
  const patches = [...new Set(opponentGames.map((g) => g.patch))].join(', ');
  const currentGameLocked = lockedBefore(series, series.length - 1);
  // Our most-played champions that are still open, so the players see what they can fall back on.
  const seriesRunning = series[series.length - 1].result === null;
  const bestFirst = [...ourPool].sort((a, b) => b.count + b.wins - (a.count + a.wins) || a.champion.localeCompare(b.champion)); // same order as rankPool
  const ourOpen = poolByRole(bestFirst, roles, currentGameLocked);
  const savePlan = planSaves(ourPool, pool, roles, series, gamesInSeries);
  const ourCount = new Map(ourPool.map((c) => [c.champion, c]));
  const banReasons = new Map(
    rankBans(allGames, opponent, n, roles, currentGameLocked, Math.max(5, banPlan.length)).map((suggestion) => [
      suggestion.champion,
      suggestion,
    ]),
  );

  return (
    <section className="brief">
      <div className="no-print">
        <button className="btn btn-amber" onClick={() => window.print()}>Print / Save as PDF</button>
      </div>

      <h2>
        Pre-match brief: {myTeam} vs {opponent}
      </h2>
      <p>
        Sample: last {n} games of {opponent} ({wins}W {losses}L), patches {patches}. Best-of-{gamesInSeries}, Fearless
        draft. Champion pool: {pool.length} champions.
      </p>
      {warning && <p className="brief-warning">{warning}</p>}

      <h3>Draft tendencies (top 3 per phase)</h3>
      <table className="even">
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
                    <><strong>Finished:</strong> {series[i].result === 'won' ? myTeam : opponent} won</>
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
                                  <span className="reason">{suggestion.reason}{suggestion.limited && ' Limited evidence.'}</span>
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

      {seriesRunning && (
        <>
          <h3>Our comfort picks still open in Game {series.length} (games picked, won)</h3>
          <table className="even">
            <thead>
              <tr>
                {ourOpen.map((r) => (
                  <th key={r.role}>{r.role}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2].map((row) => (
                <tr key={row}>
                  {ourOpen.map((r) => {
                    const c = ourCount.get(r.open[row]);
                    return <td key={r.role}>{c ? `${c.champion} (${c.count}, ${c.wins})` : row === 0 ? 'None left' : '-'}</td>;
                  })}
                </tr>
              ))}
              <tr>
                {savePlan.roles.map((r) => (
                  <td key={r.role}>
                    <strong>{r.picked ? 'Picked' : 'Use'}:</strong> {r.picked ?? r.use?.champion ?? '-'}
                    {r.save && <><br /><strong>Save:</strong> {r.save.champion}</>}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </>
      )}

      <h3>Notes</h3>
      <div className="notes-box" />
    </section>
  );
}
