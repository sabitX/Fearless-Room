import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Game, GameDraft } from '../types';
import { lockedBefore, rankBans, gamesOf } from '../lib/stats';
import { mirrorSummary, readDrafts, type MirrorDraft } from '../lib/mirror';

interface Props {
  myTeam: string;
  opponent: string;
  allGames: Game[];
  roles: Record<string, string>;
  sample: number;
  series: GameDraft[];
}

export function Mirror({ myTeam, opponent, allGames, roles, sample, series }: Props) {
  const drafts = useMemo(() => readDrafts(allGames, myTeam, roles, sample), [allGames, myTeam, roles, sample]);
  const summary = useMemo(() => mirrorSummary(drafts), [drafts]);
  const opponentSummary = useMemo(
    () => mirrorSummary(readDrafts(allGames, opponent, roles, sample)),
    [allGames, opponent, roles, sample],
  );
  const teamSampleSize = useMemo(() => gamesOf(allGames, myTeam, sample).length, [allGames, myTeam, sample]);
  const currentLocks = useMemo(() => lockedBefore(series, series.length - 1), [series]);
  const bans = useMemo(
    () => rankBans(allGames, myTeam, teamSampleSize, roles, currentLocks, 5),
    [allGames, myTeam, teamSampleSize, roles, currentLocks],
  );
  const [selectedDraft, setSelectedDraft] = useState<MirrorDraft | null>(null);
  const selected = selectedDraft && drafts.includes(selectedDraft) ? selectedDraft : drafts[drafts.length - 1];
  const strip = useRef<HTMLDivElement>(null);

  // The newest draft is selected first, so start the strip at its newest end.
  useLayoutEffect(() => {
    if (strip.current) strip.current.scrollLeft = strip.current.scrollWidth;
  }, [drafts]);

  return (
    <section className="mirror">
      <h2>Mirror: how predictable is {myTeam}?</h2>
      <p className="muted">This is what an opponent could guess from your earlier games. It uses the same score as Ban suggestions.</p>
      <div className="big-stats">
        {[
          { team: myTeam, ...summary },
          { team: opponent, ...opponentSummary },
        ].map(({ team, drafts: total, draftsWithCalled }) => (
          <p className="panel big-stat" key={team}>
            <strong>{team}</strong>
            {total > 0 ? (
              <>
                <span className="big-num">
                  {draftsWithCalled} <span className="big-of">of {total}</span>
                </span>
                <span className="muted small">drafts had at least one predictable pick</span>
              </>
            ) : (
              <span className="muted small">Not enough earlier games</span>
            )}
          </p>
        ))}
      </div>
      <p className="muted small mirror-note">Predictable does not mean bad. This does not show that a surprising draft wins more.</p>

      {drafts.length === 0 ? (
        <p>Not enough earlier games to show this.</p>
      ) : (
        <>
          <div className="mirror-strip" ref={strip} role="group" aria-label="Drafts, oldest to newest">
            {drafts.map((draft) => {
              const called = new Set(draft.called);
              const picksLabel = draft.picks.map((pick) => `${pick}, ${called.has(pick) ? 'predicted' : 'not predicted'}`).join('; ');
              return (
                <button
                  className={`mirror-tile${draft === selected ? ' selected' : ''}`}
                  type="button"
                  key={`${draft.date}-${draft.gameNumber}-${draft.opponent}`}
                  aria-label={`${draft.date}, ${draft.opponent}, Game ${draft.gameNumber}. Picks: ${picksLabel}`}
                  aria-pressed={draft === selected}
                  onClick={() => setSelectedDraft(draft)}
                >
                  <span className="mirror-tile-title">Game {draft.gameNumber}</span>
                  <span className="mirror-tile-date">{draft.date}</span>
                  <span className="mirror-squares" aria-hidden="true">
                    {draft.picks.map((pick, pickIndex) => (
                      <span className={called.has(pick) ? 'mirror-square called' : 'mirror-square'} key={`${pick}-${pickIndex}`} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          {selected && (
            <section className="panel mirror-selected" aria-live="polite">
              <h3>{selected.date}: vs {selected.opponent}, Game {selected.gameNumber}</h3>
              <ul className="mirror-picks">
                {selected.picks.map((pick, index) => {
                  const wasCalled = selected.called.includes(pick);
                  return (
                    <li key={`${pick}-${index}`}>
                      <strong>{pick}</strong>
                      <span className={wasCalled ? 'mirror-status called' : 'mirror-status'}>{wasCalled ? 'Predicted' : 'Not predicted'}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <div className="mirror-panels">
            <section className="panel">
              <h3>What they would ban against us</h3>
              {bans.length === 0 ? <p className="muted">No open champions in our pool.</p> : (
                <ol>
                  {bans.map((ban) => (
                    <li key={ban.champion}>
                      <strong>{ban.champion}</strong>
                      <div className="reason">{ban.reason}</div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="panel">
              <h3>Our most predictable picks</h3>
              {summary.called.length === 0 ? <p className="muted">No predicted picks in these drafts.</p> : (
                <ol>
                  {summary.called.slice(0, 5).map((entry) => (
                    <li key={entry.champion}>
                      <strong>{entry.champion}</strong>
                      <span className="evidence">predicted in {entry.count} of {summary.drafts} drafts</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="panel">
              <h3>Under the radar</h3>
              {summary.underTheRadar.length === 0 ? <p className="muted">No picks stayed under the radar in 2 or more drafts.</p> : (
                <ol>
                  {summary.underTheRadar.slice(0, 5).map((entry) => (
                    <li key={entry.champion}>
                      <strong>{entry.champion}</strong>
                      <span className="evidence">picked in {entry.count} drafts</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
