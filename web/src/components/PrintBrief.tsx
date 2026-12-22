// PrintBrief.tsx - Feature 4: a one-page pre-match brief you can print or save as PDF.
// It reuses the same calculations as the other features, in a compact layout.

import type { Game, GameDraft } from '../types';
import { canShowBanSuggestions, PHASES } from '../lib/draft';
import { ourMainPicks, planSaves, playItTooNote } from '../lib/savePlan';
import { championPool, lockedBefore, picksOf, poolByRole, rankBans, record, tendenciesByPhase, type ChampionCount } from '../lib/stats';
import { DATA_NOTICE, RIOT_NOTICE } from '../lib/legal';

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
  const ours = ourMainPicks(ourPool, roles, currentGameLocked);
  const clash = seriesRunning && banPlan.some((c) => ours.has(c) && !currentGameLocked.has(c));
  const banReasons = new Map(
    rankBans(allGames, opponent, n, roles, currentGameLocked, Math.max(5, banPlan.length)).map((suggestion) => [
      suggestion.champion,
      suggestion,
    ]),
  );

  // Every game already played, with the 10 picks it locked for the rest of the series.
  const finishedGames = series.flatMap((game, i) => (game.result !== null ? [{ game: i + 1, picks: picksOf(game) }] : []));
  const lockedTotal = finishedGames.reduce((sum, g) => sum + g.picks.length, 0);

  return (
    <section className="brief">
      <div className="no-print">
        <button className="btn btn-amber" onClick={() => window.print()}>Print / Save as PDF</button>
      </div>

      <p className="brief-brand">FEARLESS ROOM · Match preparation</p>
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
            const known = i <= series.length - 1; // a later game's pool depends on games not played yet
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
                                <span className="reason">
                                  picked <span className="mono">{suggestion.picked}/{suggestion.available}</span> when open, won{' '}
                                  <span className="mono">{suggestion.wins}</span> · score <span className="mono">{Math.round(suggestion.score)}</span>/100
                                  {suggestion.limited && ' · limited evidence'}
                                </span>
                              )}
                              {ours.has(champion) && <span className="reason"> · we play it too</span>}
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
                <td>{known ? `${open} of ${pool.length}` : '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {clash && <p className="brief-small">{playItTooNote(myTeam, opponent)}</p>}

      {finishedGames.length > 0 && (
        <>
          <h3>Locked by Fearless: {lockedTotal} champions, for both teams</h3>
          <table className="brief-locked">
            <tbody>
              {finishedGames.map((g) => (
                <tr key={g.game}>
                  <th scope="row">Game {g.game}</th>
                  <td>{g.picks.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {seriesRunning && (
        <>
          <h3>Our most played champions still open in Game {series.length} (games picked, won)</h3>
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

      <h3>Coach notes</h3>
      <div className="notes-box" />
      <p className="brief-notice">FEARLESS ROOM · {DATA_NOTICE} {RIOT_NOTICE}</p>
    </section>
  );
}
