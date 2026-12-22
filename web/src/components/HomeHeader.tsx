// HomeHeader.tsx - the top bar on the home and info pages: the name, the newest champions of the series
// (picked, locked by Fearless, banned), the games of the series as steps, and one button into the draft room.
// Our own shapes only: champion names in tiles, no game art.

import type { GameDraft } from '../types';
import { headerTiles, type HeaderTile } from '../lib/headerTiles';

const MAX_TILES = 6;

interface Props {
  isHome: boolean; // the home page has its own h1
  active: boolean; // the coach has a series in progress
  series: GameDraft[];
  gamesInSeries: number;
  myTeam: string;
  opponent: string;
  onStart: () => void;
}

function LockMark() {
  return (
    <svg className="tile-mark" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <rect x="2" y="5.5" width="8" height="5.5" rx="1" fill="currentColor" />
      <path d="M4 5.5V4a2 2 0 014 0v1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function BanMark() {
  return (
    <svg className="tile-mark" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2.8 9.2l6.4-6.4" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

const TILE_WORDS: Record<HeaderTile['kind'], string> = { pick: 'picked in', locked: 'locked by', ban: 'banned in' };

function StepMark({ result }: { result: 'won' | 'lost' }) {
  return result === 'won' ? (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
  );
}

export function HomeHeader({ isHome, active, series, gamesInSeries, myTeam, opponent, onStart }: Props) {
  const winsNeeded = Math.ceil(gamesInSeries / 2);
  const ourWins = series.filter((g) => g.result === 'won').length;
  const theirWins = series.filter((g) => g.result === 'lost').length;
  const seriesOver = ourWins >= winsNeeded || theirWins >= winsNeeded;
  const tiles = active ? headerTiles(series, MAX_TILES) : [];

  return (
    <div className="home-head">
      <div className="brand-block">
        <a className="brand" href="#home">
          {/* The home page has its own h1, so the name is only a heading on the other pages. */}
          {isHome ? <span className="brand-name">FEARLESS ROOM</span> : <h1 className="brand-name">FEARLESS ROOM</h1>}
        </a>
        <span className="brand-tagline">
          <span className="tag-mark" aria-hidden="true" />
          Draft planner for Fearless series
        </span>
      </div>

      <ul className="head-tiles" aria-label="Newest champions in this series">
        {tiles.length === 0
          ? (
              <li className="head-tile empty">
                <LockMark />
                Start a series: your picks, bans and locked champions show here.
              </li>
            )
          : tiles.map((t) => (
              <li key={`${t.kind}-${t.champion}`} className={`head-tile ${t.kind}`} title={`${t.champion}, ${TILE_WORDS[t.kind]} Game ${t.game}`}>
                <span className="tile-name">{t.champion}</span>
                <span className="sr-only">, {TILE_WORDS[t.kind]} Game {t.game}</span>
                {t.kind === 'locked' && <LockMark />}
                {t.kind === 'ban' && <BanMark />}
              </li>
            ))}
      </ul>

      <div className="head-series">
        <span className="label">
          <svg className="crown" width="15" height="13" viewBox="0 0 15 13" aria-hidden="true">
            <path d="M2 10.5L1 3.5l3.6 3L7.5 1.5l2.9 5 3.6-3-1 7z" />
            <path d="M2.5 12.3h10" />
          </svg>
          Fearless series · Best of {gamesInSeries}
        </span>
        <ol className="head-steps" aria-label="Games">
          {Array.from({ length: gamesInSeries }, (_, i) => {
            const game = active ? series[i] : undefined;
            const result = game?.result ?? null;
            const live = game !== undefined && result === null;
            const state = result ?? (live ? 'live' : seriesOver ? 'unused' : 'next');
            const words = result ? (result === 'won' ? 'won' : 'lost') : live ? 'drafting now' : 'not played';
            return (
              <li key={i} className={`head-step ${state}`}>
                {result ? <StepMark result={result} /> : <span aria-hidden="true">{i + 1}</span>}
                <span className="sr-only">Game {i + 1}: {words}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="head-actions">
        {active ? (
          <span className="head-status">
            <span className="chip-team">{myTeam}</span>
            <span className="chip-score" aria-label={`${ourWins} to ${theirWins}`}>
              {ourWins}<span aria-hidden="true">–</span>{theirWins}
            </span>
            <span className="chip-team">{opponent}</span>
          </span>
        ) : (
          <span className="head-status muted">
            <LockMark />
            No series yet
          </span>
        )}
        <button className={isHome ? 'btn btn-ghost head-go' : 'btn btn-amber head-go'} onClick={onStart}>
          {active ? 'Continue ›' : 'Start a series ›'}
        </button>
      </div>
    </div>
  );
}
