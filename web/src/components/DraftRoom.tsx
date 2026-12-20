// DraftRoom.tsx - Feature 2: the Fearless series planner, as a live draft screen.
//
// How it works:
//   - The series is a list of GameDraft objects (one per game). The last one is "live".
//   - Each game has 20 slots, filled in DRAFT_ORDER (ban, ban, ... pick, pick).
//   - Fearless: champions PICKED in earlier games are locked for the rest of the series.
//   - When the 20 steps are done the coach records who won, and the next game starts.

import { useMemo, useState } from 'react';
import type { GameDraft } from '../types';
import { DRAFT_ORDER, newGameDraft, stepName } from '../lib/draft';
import { lockedBefore, picksOf, rankBans, rankPool, scoutChampion, type ChampionCount } from '../lib/stats';
import type { Game } from '../types';
import { useCountdown, usePrefersReducedMotion } from '../lib/hooks';
import { SideColumn } from './SideColumn';
import { ChampionGrid, type TileStatus } from './ChampionGrid';
import { ScoutCard } from './ScoutCard';
import { HoldButton } from './HoldButton';
import { BanPlan } from './BanPlan';
import { FearlessRing } from './FearlessRing';
import { PoolPanel } from './PoolPanel';

const STEP_SECONDS = 30;

interface Props {
  myTeam: string;
  opponent: string;
  series: GameDraft[];
  setSeries: (series: GameDraft[]) => void;
  banPlan: string[];
  setBanPlan: (plan: string[]) => void;
  gamesInSeries: number; // 3 or 5
  champions: string[];
  roles: Record<string, string>;
  allGames: Game[];
  opponentGames: Game[];
  opponentPool: ChampionCount[];
  ourPool: ChampionCount[];
  ourSampleSize: number;
  isDemo: boolean;
}

export function DraftRoom(props: Props) {
  const { myTeam, opponent, series, setSeries, banPlan, setBanPlan, gamesInSeries, champions, roles, allGames, opponentGames, opponentPool, ourPool } = props;
  const reducedMotion = usePrefersReducedMotion();

  // --- Where are we in the series? -----------------------------------------
  const gameIndex = series.length - 1; // the live game (0-based)
  const live = series[gameIndex];
  const step = live.slots.findIndex((s) => s === null); // next empty slot
  const draftDone = step === -1;
  const currentStep = draftDone ? 20 : step;
  const winsNeeded = Math.ceil(gamesInSeries / 2); // 2 in a Bo3, 3 in a Bo5
  const ourWins = series.filter((g) => g.result === 'won').length;
  const theirWins = series.filter((g) => g.result === 'lost').length;
  const seriesOver = ourWins >= winsNeeded || theirWins >= winsNeeded;

  const blueTeam = live.ourSide === 'blue' ? myTeam : opponent;
  const redTeam = live.ourSide === 'blue' ? opponent : myTeam;
  const actingSide = draftDone ? null : DRAFT_ORDER[step].side;
  const actingIsUs = actingSide === live.ourSide;

  // --- Local screen state (not part of the saved series) ---------------------
  const [selected, setSelected] = useState<string | null>(null);
  const [scouted, setScouted] = useState<string | null>(null);
  const [poppedStep, setPoppedStep] = useState(-1);
  const [freshlyLocked, setFreshlyLocked] = useState<string[]>([]);
  const [highlightGame, setHighlightGame] = useState(0);
  const [timerOn, setTimerOn] = useState(!reducedMotion); // reduced motion: timer starts paused
  const secondsLeft = useCountdown(STEP_SECONDS, timerOn && !draftDone, `${gameIndex}-${currentStep}`);

  // --- Who is available? ----------------------------------------------------
  const locked = useMemo(() => lockedBefore(series, gameIndex), [series, gameIndex]); // Fearless locks
  const takenNow = new Map<string, TileStatus>(); // banned or picked in THIS game
  live.slots.forEach((c, i) => {
    if (c) takenNow.set(c, DRAFT_ORDER[i].type === 'ban' ? { kind: 'ban' } : { kind: DRAFT_ORDER[i].side });
  });
  const statusOf = (c: string): TileStatus => {
    const game = locked.get(c);
    if (game) return { kind: 'fearless', game };
    return takenNow.get(c) ?? { kind: 'open' };
  };
  const isAvailable = (c: string) => statusOf(c).kind === 'open';
  const unavailable = { has: (c: string) => !isAvailable(c) };

  // --- Suggestions for the step being drafted now -----------------------------
  let suggestionTitle = 'Draft complete';
  let suggestions = [] as ReturnType<typeof rankPool>;
  let sampleTeam = opponent;
  let sampleSize = opponentGames.length;
  if (!draftDone) {
    const type = DRAFT_ORDER[step].type;
    if (actingIsUs && type === 'ban') {
      suggestionTitle = `Ban ideas vs ${opponent}`;
      suggestions = rankBans(allGames, opponent, opponentGames.length, roles, unavailable, 3);
    } else if (actingIsUs) {
      suggestionTitle = `Comfort picks for ${myTeam}`;
      suggestions = rankPool(ourPool, props.ourSampleSize, unavailable, 3);
      sampleTeam = myTeam;
      sampleSize = props.ourSampleSize;
    } else {
      suggestionTitle = `${opponent} likely ${type === 'ban' ? 'to pick (worth keeping in mind)' : 'picks'}`;
      suggestions = rankPool(opponentPool, opponentGames.length, unavailable, 3);
    }
  }

  // --- Actions --------------------------------------------------------------
  function updateLive(change: Partial<GameDraft>) {
    setSeries([...series.slice(0, -1), { ...live, ...change }]);
  }

  function lockIn() {
    if (!selected || draftDone || !isAvailable(selected)) return;
    const slots = [...live.slots];
    slots[step] = selected;
    updateLive({ slots });
    setPoppedStep(step);
    setSelected(null);
  }

  // Nothing drafted yet, but there is an earlier game: undo takes back who won it.
  const canReopen = live.result !== null || (step === 0 && gameIndex > 0);

  function undo() {
    if (canReopen) {
      const finished = live.result !== null ? gameIndex : gameIndex - 1;
      setSeries([...series.slice(0, finished), { ...series[finished], result: null }]);
      setFreshlyLocked([]);
      setHighlightGame(0);
      return;
    }
    const last = draftDone ? 19 : step - 1;
    if (last < 0) return;
    const slots = [...live.slots];
    slots[last] = null;
    updateLive({ slots });
    setPoppedStep(-1);
  }

  function finishGame(result: 'won' | 'lost') {
    const finished = { ...live, result };
    const over =
      [...series.slice(0, -1), finished].filter((g) => g.result === result).length >= winsNeeded ||
      series.length >= gamesInSeries;
    const next = over ? [] : [newGameDraft(live.ourSide)];
    setSeries([...series.slice(0, -1), finished, ...next]);
    // The 10 picks fade into Fearless locks (CSS animation), then the class is removed.
    setFreshlyLocked(picksOf(live));
    window.setTimeout(() => setFreshlyLocked([]), 1300);
    setHighlightGame(0);
  }

  // --- Scout card -----------------------------------------------------------
  const scoutName = scouted ?? selected ?? banPlan[0] ?? champions[0];
  const scoutStatus = statusOf(scoutName);
  const statusText =
    scoutStatus.kind === 'fearless'
      ? `Locked by Fearless: picked in Game ${scoutStatus.game}`
      : scoutStatus.kind === 'ban'
        ? 'Banned this game'
        : scoutStatus.kind === 'open'
          ? 'Open to pick'
          : 'Picked this game';

  // --- Ring: how much of the opponent's pool is still open --------------------
  const poolOpen = opponentPool.filter((c) => isAvailable(c.champion)).length;

  // --- Timer text -----------------------------------------------------------
  const timerLow = secondsLeft <= 10 && !draftDone;
  const timerText = draftDone ? '-' : `0:${String(secondsLeft).padStart(2, '0')}`;
  const phase = draftDone ? 'All 20 steps done' : step < 6 ? 'Ban phase 1' : step < 12 ? 'Pick phase 1' : step < 16 ? 'Ban phase 2' : 'Pick phase 2';

  return (
    <div className="draft-room">
      {/* Game tabs: G1..G5 */}
      <nav className="game-tabs" aria-label="Games in this series">
        <span className="muted small">Bo{gamesInSeries}</span>
        {Array.from({ length: gamesInSeries }, (_, i) => {
          const g = series[i];
          const past = g && g.result !== null;
          const isLive = i === gameIndex && !past;
          const label = `G${i + 1}${past ? (g.result === 'won' ? ' W' : ' L') : isLive ? ' LIVE' : ''}`;
          return (
            <button
              key={i}
              className={['tab', isLive ? 'live' : '', highlightGame === i + 1 ? 'on' : ''].join(' ')}
              disabled={!past && !isLive}
              aria-pressed={highlightGame === i + 1}
              onClick={() => past && setHighlightGame(highlightGame === i + 1 ? 0 : i + 1)}
            >
              {label}
            </button>
          );
        })}
        <button className="btn btn-ghost" onClick={() => updateLive({ slots: Array(20).fill(null) })} disabled={draftDone && live.result !== null}>
          Restart game
        </button>
        <button
          className="btn btn-ghost"
          disabled={step !== 0}
          title="Only before the first ban"
          onClick={() => updateLive({ ourSide: live.ourSide === 'blue' ? 'red' : 'blue' })}
        >
          Swap sides
        </button>
      </nav>

      {/* Banner: whose turn, phase, timer */}
      <section className="banner" aria-label="Current draft step">
        <div aria-hidden="true">
          <div className="drift" style={{ left: '4%', background: 'var(--blue)' }} />
          <div className="drift" style={{ left: '22%', background: 'var(--blue)', animationDelay: '-3s' }} />
          <div className="drift" style={{ right: '22%', background: 'var(--red)', animationDelay: '-5s' }} />
          <div className="drift" style={{ right: '4%', background: 'var(--red)', animationDelay: '-1s' }} />
        </div>
        <div className="banner-inner">
          <div className="banner-side">
            <div className="label c-blue">Blue side</div>
            <div className="banner-team">{blueTeam}</div>
            <div className="mono muted small">
              Series {myTeam} {ourWins} - {theirWins} {opponent}
            </div>
          </div>
          <div className="banner-mid">
            <div className="label muted">{seriesOver ? 'Series over' : phase}</div>
            <div aria-live="polite" className={`step-name ${draftDone ? 'c-amber' : actingSide === 'blue' ? 'c-blue' : 'c-red'}`}>
              {seriesOver ? (ourWins > theirWins ? `${myTeam} win` : `${opponent} win`) : draftDone ? 'Draft complete' : stepName(step)}
            </div>
            <div className="timer">
              <div className="timer-track">
                <div className={timerLow ? 'timer-fill low' : 'timer-fill'} style={{ width: `${(secondsLeft / STEP_SECONDS) * 100}%` }} />
              </div>
              <span className={`mono timer-text ${timerLow ? 'c-red' : 'c-amber'}`}>{timerText}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setTimerOn(!timerOn)}>
                {timerOn ? 'Pause' : 'Start timer'}
              </button>
            </div>
            <div className="mono muted small">Step {Math.min(currentStep + 1, 20)} of 20</div>
          </div>
          <div className="banner-side right">
            <div className="label c-red">Red side</div>
            <div className="banner-team">{redTeam}</div>
            <div className="mono muted small">{STEP_SECONDS} s per step</div>
          </div>
        </div>
      </section>

      {/* Blue column | champion pool | red column */}
      <div className="draft-main">
        <SideColumn side="blue" teamName={blueTeam} slots={live.slots} currentStep={currentStep} poppedStep={poppedStep} />

        <section className="draft-center" aria-label="Champion pool">
          <ChampionGrid
            champions={champions}
            roles={roles}
            statusOf={statusOf}
            selected={selected}
            highlightGame={highlightGame}
            freshlyLocked={freshlyLocked}
            onSelect={setSelected}
            onScout={setScouted}
          />
          <div className="panel scout-row">
            <ScoutCard
              champion={scoutName}
              role={roles[scoutName] ?? 'Unknown role'}
              status={statusText}
              statusClass={scoutStatus.kind === 'fearless' ? 'c-amber' : scoutStatus.kind === 'open' ? 'c-blue' : 'muted'}
              opponent={opponent}
              scout={scoutChampion(opponentGames, opponent, scoutName)}
            />
            <div className="actions">
              <HoldButton
                label={!draftDone && DRAFT_ORDER[step].type === 'ban' ? `Hold to ban ${selected ?? ''}` : `Hold to lock ${selected ?? ''}`}
                disabled={!selected || draftDone}
                instant={reducedMotion}
                onConfirm={lockIn}
              />
              {draftDone && live.result === null && (
                <div className="finish">
                  <button className="btn btn-light" onClick={() => finishGame('won')}>{myTeam} won</button>
                  <button className="btn btn-light" onClick={() => finishGame('lost')}>{opponent} won</button>
                </div>
              )}
              <button className="btn btn-ghost" disabled={currentStep === 0 && !canReopen} onClick={undo}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3L2 7l4 4M2 7h8a4 4 0 010 8H8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                {canReopen ? `Undo Game ${live.result !== null ? gameIndex + 1 : gameIndex} result` : 'Undo last step'}
              </button>
            </div>
          </div>
        </section>

        <SideColumn side="red" teamName={redTeam} slots={live.slots} currentStep={currentStep} poppedStep={poppedStep} />
      </div>

      {/* Suggestions | ban plan | ring */}
      <div className="draft-bottom">
        <section className="panel suggestions">
          <h2>{suggestionTitle}</h2>
          {suggestions.map((s, i) => (
            <button key={s.champion} className={selected === s.champion ? 'sug on' : 'sug'} onClick={() => { setSelected(s.champion); setScouted(s.champion); }}>
              <span className="sug-top">
                <span className="mono muted">0{i + 1}</span>
                <b className="sug-name">{s.champion}</b>
                <span className="muted small">{roles[s.champion] ?? ''}</span>
                <span className="mono muted small">score {Math.round(s.score)}</span>
              </span>
              <span className="muted small sug-why">{s.reason}</span>
            </button>
          ))}
          {!draftDone && suggestions.length === 0 && <p className="muted small">No open champions in this pool.</p>}
          <p className="muted small">From the last {sampleSize} games of {sampleTeam} in the {props.isDemo ? 'demo data' : 'GRID data'}. Taken champions are hidden.</p>
        </section>

        <BanPlan plan={banPlan} isAvailable={isAvailable} onChange={setBanPlan} onSelect={setSelected} />

        <FearlessRing
          opponent={opponent}
          open={poolOpen}
          total={opponentPool.length}
          history={series.filter((g) => g.result !== null).map((g, i) => ({ game: i + 1, picks: picksOf(g) }))}
          highlightGame={highlightGame}
        />
      </div>

      <PoolPanel
        teams={[
          { name: myTeam, pool: ourPool, ours: true },
          { name: opponent, pool: opponentPool, ours: false },
        ]}
        roles={roles}
        series={series}
        unavailable={unavailable}
      />
    </div>
  );
}
