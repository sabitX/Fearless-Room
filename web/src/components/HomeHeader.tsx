// HomeHeader.tsx - the top bar on the home and info pages: the name, the newest champions of the series
// (picked, locked by Fearless, banned), the games of the series as steps, and one button into the draft room.
// Every part explains itself when clicked (InfoTip). Our own shapes only: champion names in tiles, no game art.

import type { GameDraft } from '../types';
import { headerTiles, type HeaderTile } from '../lib/headerTiles';
import { InfoTip } from './InfoTip';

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

/** What a champion tile in the strip means, for its description. */
function tileTip(t: HeaderTile): { title: string; text: string } {
  if (t.kind === 'pick') {
    return { title: `${t.champion}: picked in Game ${t.game}`, text: `Picked in the game being drafted now. When Game ${t.game} ends, Fearless locks it for both teams for the rest of the series.` };
  }
  if (t.kind === 'ban') {
    return { title: `${t.champion}: banned in Game ${t.game}`, text: 'Banned in the game being drafted now. A ban lasts one game only, so it can be picked again in the next game.' };
  }
  return { title: `${t.champion}: locked`, text: `Picked in Game ${t.game}. Fearless locks it for both teams for the rest of the series, so neither side can pick it again.` };
}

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
  const start = { text: active ? 'Continue ›' : 'Start a series ›', onClick: onStart };
  const winner = ourWins >= winsNeeded ? myTeam : opponent;
  const liveGame = active ? series.find((g) => g.result === null) : undefined;
  const liveSteps = liveGame ? liveGame.slots.filter((c) => c !== null).length : 0;

  /** What one game of the series means, for its step's description. */
  function stepText(i: number, state: string): string {
    if (state === 'won') return `${myTeam} won. Its 10 picks are locked for both teams for the rest of the series.`;
    if (state === 'lost') return `${opponent} won. Its 10 picks are locked for both teams for the rest of the series.`;
    if (state === 'live') return `Being drafted now: ${liveSteps} of 20 steps done. Champions picked in earlier games are locked.`;
    if (state === 'unused') return `Not needed: ${winner} already won the series.`;
    return active
      ? `Not played yet. Every champion picked before Game ${i + 1} will be locked in it.`
      : `Not played yet. Start a series to plan Game ${i + 1} with the champions that are still open.`;
  }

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
              <li className="head-tile-item grow">
                <InfoTip
                  className="head-tile empty"
                  label={
                    <>
                      <LockMark />
                      Start a series: your picks, bans and locked champions show here.
                    </>
                  }
                  title="The champion strip"
                  action={start}
                >
                  <p>Once a series is running, this strip shows its newest champions:</p>
                  <ul>
                    <li><b>Picks</b> of the game being drafted now (amber border)</li>
                    <li>its newest <b>ban</b> (coral, with the ban mark)</li>
                    <li>champions <b>locked</b> by Fearless in earlier games (lock mark), newest first</li>
                  </ul>
                </InfoTip>
              </li>
            )
          : tiles.map((t) => {
              const tip = tileTip(t);
              return (
                <li key={`${t.kind}-${t.champion}`} className="head-tile-item">
                  <InfoTip
                    className={`head-tile ${t.kind}`}
                    label={
                      <>
                        <span className="tile-name">{t.champion}</span>
                        <span className="sr-only">, {TILE_WORDS[t.kind]} Game {t.game}</span>
                        {t.kind === 'locked' && <LockMark />}
                        {t.kind === 'ban' && <BanMark />}
                      </>
                    }
                    title={tip.title}
                    action={{ text: 'Open the draft room ›', onClick: onStart }}
                  >
                    <p>{tip.text}</p>
                  </InfoTip>
                </li>
              );
            })}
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
              <li key={i}>
                <InfoTip
                  className={`head-step ${state}`}
                  label={
                    <>
                      {result ? <StepMark result={result} /> : <span aria-hidden="true">{i + 1}</span>}
                      <span className="sr-only">Game {i + 1}: {words}</span>
                    </>
                  }
                  title={`Game ${i + 1}: ${words}`}
                >
                  <p>{stepText(i, state)}</p>
                </InfoTip>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="head-actions">
        {active ? (
          <InfoTip
            className="head-status"
            label={
              <>
                <span className="chip-team">{myTeam}</span>
                <span className="chip-score" aria-label={`${ourWins} to ${theirWins}`}>
                  {ourWins}<span aria-hidden="true">–</span>{theirWins}
                </span>
                <span className="chip-team">{opponent}</span>
              </>
            }
            title={`${myTeam} ${ourWins}–${theirWins} ${opponent}`}
            action={start}
          >
            <p>
              Best of {gamesInSeries}: the first team to {winsNeeded} wins takes the series.{' '}
              {seriesOver ? `The series is over: ${winner} won.` : `Game ${series.length} is being drafted now.`}
            </p>
            <p>Your series is saved in this browser, so you can come back to it later.</p>
          </InfoTip>
        ) : (
          <InfoTip
            className="head-status muted"
            label={
              <>
                <LockMark />
                No series yet
              </>
            }
            title="No series yet"
            action={start}
          >
            <p>You have not started a series in this browser.</p>
            <p>
              Start one to plan every game of a Best of {gamesInSeries}. After each game its 10 picks lock for both teams,
              and the app shows what is still open. Your series is saved in this browser.
            </p>
          </InfoTip>
        )}
        <button className={isHome ? 'btn btn-ghost head-go' : 'btn btn-amber head-go'} onClick={onStart}>
          {active ? 'Continue ›' : 'Start a series ›'}
        </button>
      </div>
    </div>
  );
}
