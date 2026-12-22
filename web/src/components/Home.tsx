// Home.tsx - the welcome page. The headline sits inside the champion board,
// and the board replays an example series, so the problem is visible before it is explained.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { ExampleSeries } from '../lib/example';
import type { RecentSeries } from '../lib/session';
import { usePrefersReducedMotion, useSeen } from '../lib/hooks';
import { championPool, gamesOf, lockedBefore, poolByRole, rankBans } from '../lib/stats';
import { ChampionTile, TileLegend } from './ChampionTile';
import { formatDate } from '../lib/format';

interface Props {
  champions: string[];
  roles: Record<string, string>;
  example: ExampleSeries | null;
  isDemo: boolean;
  showDataStrip: boolean; // demo only: point to Match data
  onOpenData: () => void;
  continueLabel: string; // the series in progress, '' when there is none
  recent: RecentSeries[]; // other series kept in this browser, newest first
  onOpenRecent: (entry: RecentSeries) => void;
  onForgetRecent: (entry: RecentSeries) => void;
  onStart: () => void;
  onExample: () => void;
}

const STEP_MS = 900; // time between games while the board plays
const SAMPLE = 20;

export function Home({ champions, roles, example, isDemo, showDataStrip, onOpenData, continueLabel, recent, onOpenRecent, onForgetRecent, onStart, onExample }: Props) {
  const reducedMotion = usePrefersReducedMotion();
  const last = example ? example.series.length - 1 : 0; // index of Game 4
  const [shown, setShown] = useState(reducedMotion ? last : 0);
  const [playing, setPlaying] = useState(!reducedMotion);
  const [showAll, setShowAll] = useState(false); // phones: only the locked tiles, unless the visitor asks for all

  // Play Game 1 to Game 4 once. Choosing a game stops it.
  useEffect(() => {
    if (!playing || shown >= last) return;
    const id = window.setTimeout(() => setShown(shown + 1), STEP_MS);
    return () => window.clearTimeout(id);
  }, [playing, shown, last]);

  const locked = useMemo(() => (example ? lockedBefore(example.series, shown) : new Map<string, number>()), [example, shown]);

  // Real output of the app for the example, used in the three points below the board.
  const proof = useMemo(() => {
    if (!example) return null;
    const { gamesBefore, myTeam, opponent, series } = example;
    const gone = lockedBefore(series, series.length - 1);
    const pool = championPool(gamesOf(gamesBefore, opponent, SAMPLE), opponent);
    return { myTeam, opponent, bans: rankBans(gamesBefore, opponent, SAMPLE, roles, gone), pools: poolByRole(pool, roles, gone) };
  }, [example, roles]);

  const poolsRef = useRef<HTMLUListElement>(null);
  const testedRef = useRef<HTMLElement>(null);
  const poolsSeen = useSeen(poolsRef);
  const testedSeen = useSeen(testedRef);
  const newLocks = [...locked].filter(([, game]) => game === shown).map(([c]) => c); // they flip one after another

  return (
    <div className="home">
      <section className={showAll ? 'board show-all' : 'board'} aria-label="Champion board">
        <div className="board-hero">
          <h1>By Game 4, 30&nbsp;champions are gone. <span>What do you ban now?</span></h1>
          <p>
            In a Fearless series, every pick is locked for both teams until the series ends. Fearless Room helps League of
            Legends coaches plan all five games, not just the next draft.
          </p>
          <div className="home-actions">
            {continueLabel && (
              <button className="btn btn-amber" onClick={onStart}>
                Continue your series
              </button>
            )}
            {!continueLabel && (
              <button className="btn btn-amber" onClick={onStart}>
                Open the draft room
              </button>
            )}
            {example && (
              <button className="btn btn-ghost" onClick={onExample}>
                See an example series
              </button>
            )}
            <span className="muted small continue-what">{continueLabel || 'Plan all five games and track locked champions.'}</span>
          </div>
          {example && (
            <div className="board-steps">
              <div role="group" aria-label="Show the board before each game">
                {example.series.map((_, i) => (
                  <button
                    key={i}
                    className={i === shown ? 'tab on' : 'tab'}
                    aria-pressed={i === shown}
                    onClick={() => {
                      setPlaying(false);
                      setShown(i);
                    }}
                  >
                    Game {i + 1}
                  </button>
                ))}
              </div>
              <span>
                <b key={locked.size} className="lock-count"><span className="mono">{locked.size}</span> locked</b>, <span className="mono">{champions.length - locked.size}</span> open
              </span>
              <TileLegend picked={false} />
            </div>
          )}
        </div>
        {champions.map((c) => {
          const game = locked.get(c);
          return (
            <ChampionTile
              key={c}
              static
              name={c}
              state={game ? 'locked' : 'open'}
              newest={game !== undefined && game === shown}
              style={{ '--flip': newLocks.indexOf(c) } as CSSProperties}
              aria-hidden
            />
          );
        })}
        <button type="button" className="btn btn-ghost btn-sm board-more" aria-pressed={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show only the locked champions' : `Show all ${champions.length} champions`}
        </button>
      </section>

      {showDataStrip && (
        <p className="data-strip">
          <span>
            <b>This demo uses made-up teams.</b> Fearless Room is built on pro match data from January 2025 to October
            2026, collected by GRID (grid.gg). It can't be hosted here, but you can load it from the official hackathon
            repository in one click.
          </span>
          <button type="button" className="link-btn" onClick={onOpenData}>
            Load real data →
          </button>
        </p>
      )}

      {recent.length > 0 && (
        <section className="recent" aria-labelledby="recent-title">
          <h2 id="recent-title">Recent series</h2>
          <ul>
            {recent.map((entry) => {
              const { myTeam, opponent, series, gamesInSeries } = entry.session;
              const won = series.filter((g) => g.result === 'won').length;
              const lost = series.filter((g) => g.result === 'lost').length;
              const over = Math.max(won, lost) >= Math.ceil(gamesInSeries / 2);
              return (
                <li key={`${myTeam}|${opponent}`}>
                  <button type="button" className="recent-open" onClick={() => onOpenRecent(entry)}>
                    <b>{myTeam} vs {opponent}</b>
                    <span className="muted small">
                      {over ? 'Final' : `Game ${series.length}`} · <span className="mono">{won}–{lost}</span> · Best of {gamesInSeries} · last change{' '}
                      {formatDate(entry.savedAt)}
                    </span>
                  </button>
                  <button type="button" className="link-btn small" aria-label={`Forget ${myTeam} vs ${opponent}`} onClick={() => onForgetRecent(entry)}>
                    Forget
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="how">
        <h2>How it works</h2>
        <ol>
          <li>
            <h3>Choose the teams</h3>
            <p>Pick your team and the opponent. Their past drafts are already in the app.</p>
          </li>
          <li>
            <h3>See who is locked</h3>
            <p>Record each game. Every champion picked by either team is locked for the rest of the series.</p>
          </li>
          <li>
            <h3>Get ban ideas</h3>
            <p>See who to ban in the next game, with the reason and the games behind it.</p>
          </li>
        </ol>
      </section>

      {proof && (
        <section className="points">
          <h2>What it tells you before Game 4</h2>
          <p className="muted">
            {proof.myTeam} vs {proof.opponent}, {isDemo ? 'a made-up series' : `played on ${formatDate(example!.date)}`}. These answers use only
            earlier games.
          </p>

          <div className="point">
            <div>
              <h3>Who to ban, and why</h3>
              <p>It counts how often they pick a champion when they can, so Fearless locks and bans don't hide a favourite.</p>
            </div>
            <ul className="point-proof">
              {proof.bans.slice(0, 2).map((b) => (
                <li key={b.champion}>
                  <b>{b.champion}:</b> {b.reason}
                </li>
              ))}
            </ul>
          </div>

          <div className="point">
            <div>
              <h3>Where they are running out</h3>
              <p>The opponent's champion pool, role by role, next to your own. Both shrink as the series goes on.</p>
            </div>
            <ul ref={poolsRef} className={poolsSeen ? 'point-proof grow seen' : 'point-proof grow'}>
              {proof.pools.map((r) => (
                <li key={r.role} className="point-role">
                  <b>{r.role}</b>
                  <span className="stat-bar" aria-hidden="true">
                    <span style={{ width: `${r.total > 0 ? (r.open.length / r.total) * 100 : 0}%` }} />
                  </span>
                  <span>
                    {r.open.length} of {r.total} open
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="point">
            <div>
              <h3>What to hand the players</h3>
              <p>Your own ban order and their draft habits on one printed A4 page.</p>
            </div>
            <ol className="point-proof point-order">
              {proof.bans.map((b) => (
                <li key={b.champion}>{b.champion}</li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <section ref={testedRef} className={testedSeen ? 'tested grow seen' : 'tested grow'}>
        <div>
          <h2>Tested on real pro drafts</h2>
          <p>
            We replayed 729 pro team drafts, giving the app only the games played before each one. This shows how well it
            predicts picks. It does not promise that a ban wins the game.
          </p>
          {isDemo && (
            <p className="tested-demo">
              These results come from 729 real pro drafts. The teams and matches in this demo are made up.
            </p>
          )}
        </div>
        <dl>
          <dt>Fearless Room's top 5 included a champion they went on to pick</dt>
          <dd>
            <span className="tested-track" aria-hidden="true"><span className="ours" style={{ width: '82.7%' }} /></span>
            <b>83% of drafts</b>
          </dd>
          <dt>Counting picks and wins, the simple way</dt>
          <dd>
            <span className="tested-track" aria-hidden="true"><span style={{ width: '70.5%' }} /></span>
            <b>71% of drafts</b>
          </dd>
        </dl>
      </section>
    </div>
  );
}
