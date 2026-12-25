// DraftRoom.tsx - Feature 2: the Fearless series planner, as a live draft screen.
//
// How it works:
//   - The series is a list of GameDraft objects (one per game). The last one is "live".
//   - Each game has 20 slots, filled in the order of draftOrder() (ban, ban, ... pick, pick).
//   - Fearless: champions PICKED in earlier games are locked for the rest of the series.
//   - When the 20 steps are done the coach records who won, and the next game starts.
//   - Practice: the computer drafts the opponent's steps, from their past drafts.

import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { GameDraft } from '../types';
import { draftOrder, hasProgress, newGameDraft, NO_BAN, otherSide, phaseOf, stepName, undoStep } from '../lib/draft';
import { lockedBefore, picksOf, poolByRole, rankBans, rankPool, scoutChampion, type BanSuggestion, type ChampionCount } from '../lib/stats';
import type { Game } from '../types';
import { ourMainPicks, pickWarning, planSaves, playItTooNote } from '../lib/savePlan';
import { draftHabits, guessStep, nextStepOf, practiceChoice } from '../lib/predict';
import { useCountdown, usePrefersReducedMotion } from '../lib/hooks';
import { shownChance, WIN_CHANCE_SAMPLE_SIZE, WIN_CHANCE_WEIGHTS, winChance, winChanceTestSentence } from '../lib/winChance';
import { SideColumn } from './SideColumn';
import { ChampionGrid } from './ChampionGrid';
import { listHint, tileLook, type TileStatus } from '../lib/tiles';
import { DraftTimer } from './DraftTimer';
import { ScoutCard } from './ScoutCard';
import { LockBar } from './LockBar';
import { BanPlan } from './BanPlan';
import { FearlessRing } from './FearlessRing';
import { PoolPanel } from './PoolPanel';
import { SavePanel } from './SavePanel';
import { GuessPanel } from './GuessPanel';
import { Fold } from './Fold';
import { ScoreTable } from './ScoreTable';

const STEP_SECONDS = 30;
const COMPUTER_MS = 900; // practice: a short wait, so the coach can follow what the computer does

interface Props {
  myTeam: string;
  opponent: string;
  series: GameDraft[];
  setSeries: (series: GameDraft[]) => void;
  banPlan: string[];
  setBanPlan: (plan: string[]) => void;
  resetBanPlan: (() => void) | null;
  onNewSeries: () => void;
  gamesInSeries: number; // 3 or 5
  champions: string[];
  roles: Record<string, string>;
  allGames: Game[];
  opponentGames: Game[];
  opponentPool: ChampionCount[];
  ourPool: ChampionCount[];
  ourSampleSize: number;
  isDemo: boolean;
  inExample: boolean;
  practice: boolean; // the computer drafts for the opponent
  setPractice: (on: boolean) => void;
  fileError: string;
  onSaveFile: () => void;
  onOpenFile: (file: File) => void;
  onExample: (() => void) | null; // open the example series; null when there is none
  onOpenData: () => void; // open Match data, to load real GRID data in place of the demo
}

export function DraftRoom(props: Props) {
  const { myTeam, opponent, series, setSeries, banPlan, setBanPlan, gamesInSeries, champions, roles, allGames, opponentGames, opponentPool, ourPool } = props;
  const reducedMotion = usePrefersReducedMotion();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Where are we in the series? -----------------------------------------
  const gameIndex = series.length - 1; // the live game (0-based)
  const live = series[gameIndex];
  const step = live.slots.findIndex((s) => s === null); // next empty slot
  const draftDone = step === -1;
  const currentStep = draftDone ? 20 : step;
  const order = draftOrder(live.firstSide);
  const winsNeeded = Math.ceil(gamesInSeries / 2); // 2 in a Bo3, 3 in a Bo5
  const ourWins = series.filter((g) => g.result === 'won').length;
  const theirWins = series.filter((g) => g.result === 'lost').length;
  const seriesOver = ourWins >= winsNeeded || theirWins >= winsNeeded;

  const blueTeam = live.ourSide === 'blue' ? myTeam : opponent;
  const redTeam = live.ourSide === 'blue' ? opponent : myTeam;
  const winChanceResult = useMemo(() => {
    const liveOrder = draftOrder(live.firstSide);
    const picks = live.slots.flatMap((champion, index) => {
      if (!champion || liveOrder[index].type !== 'pick') return [];
      return [{ team: liveOrder[index].side === 'blue' ? blueTeam : redTeam, champion }];
    });
    return winChance({
      earlierGames: allGames,
      myTeam,
      opponent,
      mySide: live.ourSide,
      picks,
      sample: WIN_CHANCE_SAMPLE_SIZE,
      weights: WIN_CHANCE_WEIGHTS,
    });
  }, [allGames, blueTeam, live.firstSide, live.ourSide, live.slots, myTeam, opponent, redTeam]);
  const myWinChance = shownChance(winChanceResult.chance);
  const blueWinChance = live.ourSide === 'blue' ? myWinChance : 1 - myWinChance;
  const formatPart = (value: number) => {
    const points = Math.round(value * 100);
    return `${points > 0 ? '+' : points < 0 ? '−' : ''}${Math.abs(points)}`;
  };
  const actingSide = draftDone ? null : order[step].side;
  const actingIsUs = actingSide === live.ourSide;

  // --- Local screen state (not part of the saved series) ---------------------
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const roomRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const holdRef = useRef<HTMLButtonElement>(null);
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
    if (c && c !== NO_BAN) takenNow.set(c, order[i].type === 'ban' ? { kind: 'ban' } : { kind: order[i].side });
  });
  const statusOf = (c: string): TileStatus => {
    const game = locked.get(c);
    if (game) return { kind: 'fearless', game };
    return takenNow.get(c) ?? { kind: 'open' };
  };
  const isAvailable = (c: string) => statusOf(c).kind === 'open';
  const unavailable = { has: (c: string) => !isAvailable(c) };

  // --- What the opponent may do next -----------------------------------------
  const theirSide = otherSide(live.ourSide);
  const habits = useMemo(
    () => draftHabits(allGames, opponent, myTeam, opponentGames.length, roles),
    [allGames, opponent, myTeam, opponentGames.length, roles],
  );
  const theirStep = nextStepOf(live, theirSide);
  const guesses = theirStep === -1 ? [] : guessStep(habits, live, theirStep, roles, unavailable);

  // --- Practice: the computer makes the opponent's choice ---------------------
  const computerTurn = props.practice && !draftDone && !actingIsUs && live.result === null;
  useEffect(() => {
    if (!computerTurn) return;
    const id = window.setTimeout(() => {
      const gone = new Set([...locked.keys(), ...live.slots.filter((c) => c !== null)]);
      const choice = practiceChoice(habits, live, step, roles, champions, gone, Math.random());
      if (!choice) return;
      setSeries([...series.slice(0, -1), { ...live, slots: live.slots.map((c, i) => (i === step ? choice : c)) }]);
      setPoppedStep(step);
      setSelected((current) => (current === choice ? null : current)); // they took the champion we were about to lock
    }, COMPUTER_MS);
    return () => window.clearTimeout(id);
  }, [computerTurn, series, live, step, locked, habits, roles, champions, setSeries]);

  // --- Ideas for our next ban or pick (also while the opponent decides) --------
  const ourStep = nextStepOf(live, live.ourSide);
  let suggestionTitle = 'Draft complete';
  let banIdeas: BanSuggestion[] = []; // ideas ranked with the ban score
  let comfortPicks: { champion: string; reason: string }[] = []; // or our own best picks
  let sampleTeam = opponent;
  let sampleSize = opponentGames.length;
  if (!draftDone && ourStep === -1) suggestionTitle = `${myTeam} have no bans or picks left in this game`;
  if (ourStep !== -1) {
    if (order[ourStep].type === 'ban') {
      suggestionTitle = `Ban ideas vs ${opponent}`;
      banIdeas = rankBans(allGames, opponent, opponentGames.length, roles, unavailable, 3);
    } else {
      suggestionTitle = `Comfort picks for ${myTeam}`;
      comfortPicks = rankPool(ourPool, props.ourSampleSize, unavailable, 3);
      sampleTeam = myTeam;
      sampleSize = props.ourSampleSize;
    }
  }

  // A ban idea that is also one of our comfort picks: picking it ourselves may be better than banning it.
  const ours = ourMainPicks(ourPool, roles, unavailable);
  const suggestions = [
    ...banIdeas.map(({ champion, reason, limited }) => ({ champion, reason, limited, ours: ours.get(champion) ?? 0 })),
    ...comfortPicks.map(({ champion, reason }) => ({ champion, reason, limited: false, ours: 0 })),
  ];
  const oursNote = playItTooNote(myTeam, opponent);
  const planExplainsOurs = banPlan.some((c) => ours.has(c) && isAvailable(c)); // the ban plan next to it already says it

  // --- Use now or save: which comfort picks to keep for a later game -----------
  const savePlan = planSaves(ourPool, opponentPool, roles, series, gamesInSeries);
  const ourPickNow = !draftDone && actingIsUs && order[step].type === 'pick';
  const saved = new Set(ourPickNow ? savePlan.roles.map((r) => r.save?.champion) : []);
  const warning = ourPickNow && selected ? pickWarning(savePlan, ourPool, roles, selected) : '';

  // --- Actions --------------------------------------------------------------
  function updateLive(change: Partial<GameDraft>) {
    setSeries([...series.slice(0, -1), { ...live, ...change }]);
  }

  function lockIn(byKeyboard: boolean) {
    if (!selected || draftDone || computerTurn || !isAvailable(selected)) return;
    if (selected === NO_BAN && order[step].type !== 'ban') return;
    const slots = [...live.slots];
    slots[step] = selected;
    updateLive({ slots });
    setPoppedStep(step);
    setSelected(null);
    setQuery('');
    if (byKeyboard) searchRef.current?.focus(); // ready to type the next name
  }

  // In practice, undo goes back to our own last step, because the computer would fill in its steps again.
  const undoTo = undoStep(live, props.practice ? theirSide : null);
  const notStarted = undoTo === -1;
  // Nothing drafted yet, but there is an earlier game: undo takes back who won it.
  const canReopen = live.result !== null || (notStarted && gameIndex > 0);

  function undo() {
    if (canReopen) {
      const finished = live.result !== null ? gameIndex : gameIndex - 1;
      const winner = series[finished].result === 'won' ? myTeam : opponent;
      if (!window.confirm(`Undo the Game ${finished + 1} result (${winner} won)? Its 10 picks will no longer be locked.`)) return;
      setSeries([...series.slice(0, finished), { ...series[finished], result: null }]);
      setFreshlyLocked([]);
      setHighlightGame(0);
      return;
    }
    if (notStarted) return;
    updateLive({ slots: live.slots.map((c, i) => (i < undoTo ? c : null)) });
    setPoppedStep(-1);
  }

  function finishGame(result: 'won' | 'lost') {
    const finished = { ...live, result };
    const over =
      [...series.slice(0, -1), finished].filter((g) => g.result === result).length >= winsNeeded ||
      series.length >= gamesInSeries;
    const next = over ? [] : [newGameDraft(live.ourSide, live.firstSide)];
    setSeries([...series.slice(0, -1), finished, ...next]);
    // The 10 picks fade into Fearless locks (CSS animation), then the class is removed.
    setFreshlyLocked(picksOf(live));
    window.setTimeout(() => setFreshlyLocked([]), 1300);
    roomRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' }); // back up to the next draft
    setHighlightGame(0);
  }

  function restartGame() {
    if (!window.confirm(`Clear all picks and bans of Game ${gameIndex + 1}? Earlier games stay.`)) return;
    updateLive({ slots: Array(20).fill(null) });
    setSelected(null);
    setPoppedStep(-1);
  }

  function select(champion: string) {
    setSelected(champion);
    setScouted(champion);
  }

  // --- Scout card -----------------------------------------------------------
  const scoutName = scouted ?? (selected === NO_BAN ? null : selected) ?? banPlan[0] ?? champions[0];
  const scoutStatus = statusOf(scoutName);
  const scout = scoutChampion(opponentGames, opponent, scoutName);
  const statusText =
    scoutStatus.kind === 'fearless'
      ? `Locked by Fearless: picked in Game ${scoutStatus.game}`
      : scoutStatus.kind === 'ban'
        ? 'Banned this game'
        : scoutStatus.kind === 'open'
          ? 'Open to pick'
          : 'Picked this game';

  // --- Their pool still open ---------------------------------------------------
  const poolOpen = opponentPool.filter((c) => isAvailable(c.champion)).length;

  // --- Ban plan evidence: the score parts for each champion Fearless has not locked ----
  const banEvidence = useMemo(
    () => new Map(rankBans(allGames, opponent, opponentGames.length, roles, locked, 500).map((b) => [b.champion, b])),
    [allGames, opponent, opponentGames.length, roles, locked],
  );

  // --- Texts ------------------------------------------------------------------
  const phase = draftDone ? 'All 20 steps done' : `${phaseOf(step + 1)} · step ${step + 1} of 20`;
  const seriesResult = seriesOver ? `${ourWins > theirWins ? myTeam : opponent} win the series ${Math.max(ourWins, theirWins)}-${Math.min(ourWins, theirWins)}` : '';
  const openByRole = { [live.ourSide]: poolByRole(ourPool, roles, unavailable), [otherSide(live.ourSide)]: poolByRole(opponentPool, roles, unavailable) };
  const lastFilled = live.slots.findLastIndex((c) => c !== null);
  const newest = lastFilled >= 0 ? live.slots[lastFilled] : null;
  const undoLabel = canReopen
    ? `Undo Game ${live.result !== null ? gameIndex + 1 : gameIndex} result`
    : notStarted
      ? 'Undo'
      : `Undo: ${live.slots[undoTo] === NO_BAN ? 'no ban' : `${live.slots[undoTo]} ${order[undoTo].type}`}`;
  const theirType = theirStep === -1 ? null : order[theirStep].type;
  const intelHint = [
    theirType ? `${opponent} may ${theirType}: ${listHint(guesses.map((g) => g.champion))}` : '',
    suggestions.length > 0 ? `Ideas: ${listHint(suggestions.map((s) => s.champion))}` : '',
  ].filter(Boolean).join('  ·  ') || 'Nothing to guess right now';
  const savedNames = savePlan.roles.flatMap(({ save }) => (save ? [save.champion] : []));
  const planningHint = `${savedNames.length > 0 ? `Save: ${listHint(savedNames)}` : 'Nothing to save'}  ·  their pool ${poolOpen} of ${opponentPool.length} open`;
  const myPct = Math.round(myWinChance * 100);
  const bluePct = live.ourSide === 'blue' ? myPct : 100 - myPct;
  // The model ignores picks when their weight is 0, so the number is the chance before the draft.
  const winChanceWhen = WIN_CHANCE_WEIGHTS.wChampion === 0 ? 'before the draft' : 'now';

  // --- Quick choices: our ban plan or comfort picks, right above the champions when it is our turn ----
  const ourTurnNow = !draftDone && actingIsUs && !computerTurn;
  const quick = !ourTurnNow
    ? null
    : order[step].type === 'ban'
      ? { label: 'Your ban plan', names: banPlan.filter(isAvailable).slice(0, 3) }
      : { label: 'Comfort picks', names: comfortPicks.map((c) => c.champion) };

  return (
    <div className="draft-room" ref={roomRef}>
      {props.fileError && (
        <div className="data-warning" role="alert">
          <p>{props.fileError}</p>
        </div>
      )}

      {/* Series navigation: G1 W, G2 L, G3 LIVE, ... and the series options */}
      <div className="game-bar">
        <nav className="game-tabs" aria-label="Games in this series">
          <span className="label game-tabs-label">Best of {gamesInSeries}</span>
          {Array.from({ length: gamesInSeries }, (_, i) => {
            const g = series[i];
            const past = g && g.result !== null;
            const isLive = i === gameIndex && !past;
            const result = past ? (g.result === 'won' ? 'W' : 'L') : isLive ? 'LIVE' : '';
            return (
              <button
                key={i}
                className={['game-tab', isLive ? 'is-live' : '', past ? `is-${g.result}` : '', highlightGame === i + 1 ? 'is-on' : ''].join(' ')}
                disabled={!past && !isLive}
                aria-pressed={past ? highlightGame === i + 1 : undefined}
                aria-current={isLive ? 'step' : undefined}
                title={past ? `Light up what Game ${i + 1} locked` : isLive ? 'Drafting now' : 'Not played yet'}
                onClick={() => past && setHighlightGame(highlightGame === i + 1 ? 0 : i + 1)}
              >
                <span className="mono">G{i + 1}</span>
                {result && <span className="game-tab-result">{result}</span>}
              </button>
            );
          })}
        </nav>
        <Fold id="options" className="fold-options" title="Series options" hint={`${live.firstSide === 'blue' ? 'Blue' : 'Red'} drafts first`}>
          <div className="game-setup">
          <div className="first-side" role="group" aria-label="Which side drafts first" title={notStarted ? '' : 'Only before the first ban'}>
            <span className="muted small">Drafts first</span>
            {(['blue', 'red'] as const).map((side) => (
              <button
                key={side}
                className={live.firstSide === side ? `pill on-${side}` : 'pill'}
                aria-pressed={live.firstSide === side}
                disabled={!notStarted}
                onClick={() => updateLive({ firstSide: side, slots: Array(20).fill(null) })}
              >
                {side === 'blue' ? 'Blue' : 'Red'}
              </button>
            ))}
          </div>
          <button
            className="btn btn-ghost btn-sm"
            disabled={!notStarted}
            title={notStarted ? `${myTeam} plays ${live.ourSide} now` : 'Only before the first ban'}
            onClick={() => updateLive({ ourSide: theirSide, slots: Array(20).fill(null) })}
          >
            Swap sides
          </button>
          <button className="btn btn-ghost btn-sm" aria-pressed={props.practice} disabled={seriesOver} onClick={() => props.setPractice(!props.practice)}>
            {props.practice ? 'Stop practice' : 'Practice draft'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={restartGame} disabled={step === 0 || live.result !== null}>
            Restart game
          </button>
          <button className="btn btn-ghost btn-sm" onClick={props.onNewSeries} disabled={!hasProgress(series)}>
            New series
          </button>
          <button className="btn btn-ghost btn-sm" onClick={props.onSaveFile} disabled={!hasProgress(series) || props.inExample}>
            Save file
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => fileInputRef.current?.click()}>
            Open file
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) props.onOpenFile(file);
            }}
          />
          </div>
        </Fold>
      </div>

      {/* Live draft banner: blue side | step, timer, win chance | red side */}
      <section className={`banner${draftDone ? '' : ` turn-${actingSide}`}`} aria-label="Current draft step">
        <div className="banner-side">
          <div className="label c-blue">Blue side{live.firstSide === 'blue' && <span className="wide-only"> · first</span>}</div>
          <div className="banner-team">{blueTeam}</div>
          <div className="banner-who">{live.ourSide === 'blue' ? 'My team' : 'Opponent'}</div>
        </div>
        <div className="banner-mid">
          <div className="label">{seriesOver ? 'Series over' : phase}</div>
          <div aria-live="polite" className={`step-name ${draftDone ? '' : actingSide === 'blue' ? 'c-blue' : 'c-red'}`}>
            {seriesOver ? (ourWins > theirWins ? `${myTeam} win` : `${opponent} win`) : draftDone ? 'Draft complete' : stepName(step, live.firstSide)}
          </div>
          <DraftTimer secondsLeft={secondsLeft} total={STEP_SECONDS} running={timerOn} done={draftDone} onToggle={() => setTimerOn(!timerOn)} />
          <Fold
            id="win-chance"
            title="What moves the win chance"
            className="fold-plain win-chance-fold"
            summary={(
              <span className="win-chance-summary" title="What moves the win chance">
                <span className="win-chance-label">
                  Win chance {winChanceWhen}: {myTeam} <b className="mono">{myPct}%</b>
                </span>
                <span className="mono c-blue">{bluePct}%</span>
                <span className="win-chance-bar" role="img" aria-label={`${myTeam} ${myPct}%, ${opponent} ${100 - myPct}%`}>
                  <span className="win-chance-blue" style={{ width: `${blueWinChance * 100}%` }} />
                  <span className="win-chance-red" style={{ width: `${(1 - blueWinChance) * 100}%` }} />
                </span>
                <span className="mono c-red">{100 - bluePct}%</span>
                <span className="win-chance-more" aria-hidden="true" />
                <span className="sr-only">What moves the win chance</span>
              </span>
            )}
          >
            <p className="muted small fold-first">
              An estimate from past games, not a promise. Blue is {blueTeam}, coral is {redTeam}.
              {WIN_CHANCE_WEIGHTS.wChampion === 0 && ' The picks in this draft do not change it.'} How many points each part adds or takes away:
            </p>
            <ul className="win-chance-parts">
              {winChanceResult.parts.map((part) => <li key={part.label}><span>{part.label}</span><b>{formatPart(part.value)}</b></li>)}
            </ul>
            {props.isDemo && <p className="muted small">Here it uses the made-up demo games. The test below was on real pro games.</p>}
            <p className="muted small">{winChanceTestSentence()} Teams from different leagues rarely play each other, so compare them with care.</p>
          </Fold>
        </div>
        <div className="banner-side right">
          <div className="label c-red">Red side{live.firstSide === 'red' && <span className="wide-only"> · first</span>}</div>
          <div className="banner-team">{redTeam}</div>
          <div className="banner-who">{live.ourSide === 'red' ? 'My team' : 'Opponent'}</div>
        </div>
      </section>

      {props.practice && !seriesOver && (
        <p className="example-note practice-note">
          <span>
            <b>Practice draft:</b> the computer drafts for {opponent}, with choices based on their past drafts. You draft for {myTeam}.
          </span>
          <button className="btn btn-ghost btn-sm" onClick={() => props.setPractice(false)}>Stop practice</button>
        </p>
      )}

      {!hasProgress(series) && !props.inExample && !props.practice && (
        <p className="first-run">
          <span>New series: check the teams at the top, set who drafts first in Series options, then type the first ban below.</span>
          <span className="first-run-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => props.setPractice(true)}>
              Practice against {opponent}
            </button>
            {props.onExample && (
              <button className="btn btn-ghost btn-sm" onClick={props.onExample}>
                See an example series
              </button>
            )}
            {props.isDemo && (
              <button className="link-btn" onClick={props.onOpenData}>
                Load real data
              </button>
            )}
          </span>
        </p>
      )}

      {/* Three columns: blue side | champion pool | red side */}
      <div className="draft-main">
        <SideColumn side="blue" teamName={blueTeam} isMyTeam={live.ourSide === 'blue'} roles={roles} firstSide={live.firstSide} pools={openByRole.blue} slots={live.slots} currentStep={currentStep} poppedStep={poppedStep} />

        <section className="draft-center" aria-label="Champion pool">
          <ChampionGrid
            quick={quick}
            champions={champions}
            roles={roles}
            statusOf={statusOf}
            selected={selected}
            newest={newest}
            highlightGame={highlightGame}
            freshlyLocked={freshlyLocked}
            query={query}
            onQuery={setQuery}
            searchRef={searchRef}
            onSelect={select}
            onEnter={(c) => {
              // Draw the selection now, because the button only takes focus once it is switched on.
              flushSync(() => select(c));
              holdRef.current?.focus({ preventScroll: true });
            }}
            onScout={setScouted}
          />
        </section>

        <SideColumn side="red" teamName={redTeam} isMyTeam={live.ourSide === 'red'} roles={roles} firstSide={live.firstSide} pools={openByRole.red} slots={live.slots} currentStep={currentStep} poppedStep={poppedStep} />
      </div>

      {/* Below the draft: the ban plan, then the strategy panels in two groups */}
      <div className="draft-lower">
        {draftDone ? (
          <section className="panel draft-done">
            <h2>{seriesOver ? 'Series over' : 'Draft complete'}</h2>
            <p className="muted fold-first">
              {seriesOver ? `${seriesResult}.` : 'Choose who won in the bar below. The 10 picks then lock for the rest of the series.'}
            </p>
          </section>
        ) : (
          <BanPlan
            plan={banPlan}
            lookOf={(c) => tileLook(statusOf(c), roles[c])}
            isAvailable={isAvailable}
            evidence={banEvidence}
            sampleText={`From the last ${opponentGames.length} games of ${opponent}`}
            ours={ours}
            oursNote={oursNote}
            onChange={setBanPlan}
            onSelect={select}
            onReset={props.resetBanPlan}
          />
        )}

        <div className="strategy">
          <Fold id="grp-intel" className="fold-group" defaultOpen title="Draft intelligence" hint={intelHint}>
            {!draftDone && (
              <GuessPanel opponent={opponent} type={theirType} guesses={guesses} roles={roles} selected={selected} onSelect={select} />
            )}
            {!draftDone && (
              <Fold id="ideas" headingLevel={3} defaultOpen title={suggestionTitle} hint={listHint(suggestions.map((s) => s.champion)) || (ourStep === -1 ? '' : 'No open champions in this pool')}>
                {ourStep !== -1 && <p className="muted small fold-first">
                  From the last {sampleSize} games of {sampleTeam} in the {props.isDemo ? 'demo data' : 'GRID data'}
                </p>}
                <div className="sug-row">
                  {suggestions.map((s, i) => (
                    <button key={s.champion} className={selected === s.champion ? 'sug on' : 'sug'} aria-pressed={selected === s.champion} onClick={() => select(s.champion)}>
                      <span className="sug-top">
                        <span className="mono muted">{i + 1}</span>
                        <b className="sug-name">{s.champion}</b>
                        <span className="muted small">{roles[s.champion] ?? ''}</span>
                        {saved.has(s.champion) && <span className="save-tag">Save for later</span>}
                      </span>
                      <span className="muted small sug-why">{s.reason}</span>
                      {s.limited && <span className="evidence-tag">Limited evidence</span>}
                      {s.ours > 0 && <span className="ours-tag">We play it too · picked {s.ours}</span>}
                    </button>
                  ))}
                </div>
                {suggestions.some((s) => s.ours > 0) && !planExplainsOurs && <p className="ours-note small">{oursNote}</p>}
                {banIdeas.length > 0 && <ScoreTable bans={banIdeas} />}
              </Fold>
            )}
            <Fold id="scout" headingLevel={3} title={`Scout card: ${scoutName}`} hint={`${opponent} picked it in ${scout.picked} of ${scout.games} games`}>
              <ScoutCard
                champion={scoutName}
                role={roles[scoutName] ?? 'Unknown role'}
                status={statusText}
                statusClass={scoutStatus.kind === 'open' ? 'c-blue' : 'muted'}
                opponent={opponent}
                scout={scout}
              />
            </Fold>
          </Fold>

          <Fold id="grp-plan" className="fold-group" defaultOpen title="Planning" hint={planningHint}>
            {!draftDone && <SavePanel plan={savePlan} team={myTeam} game={gameIndex + 1} />}
            <PoolPanel
              teams={[
                { name: myTeam, pool: ourPool, ours: true },
                { name: opponent, pool: opponentPool, ours: false },
              ]}
              roles={roles}
              series={series}
              unavailable={unavailable}
            />
            <FearlessRing
              opponent={opponent}
              open={poolOpen}
              total={opponentPool.length}
              history={series.filter((g) => g.result !== null).map((g, i) => ({ game: i + 1, picks: picksOf(g) }))}
              highlightGame={highlightGame}
            />
          </Fold>
        </div>
      </div>

      <LockBar
        step={draftDone ? null : { name: stepName(step, live.firstSide), ...order[step], phase: phaseOf(step + 1) }}
        selected={selected}
        selectedRole={selected && selected !== NO_BAN ? (roles[selected] ?? 'Unknown role') : ''}
        warning={warning}
        waitingFor={computerTurn ? opponent : ''}
        myTeam={myTeam}
        opponent={opponent}
        seriesResult={seriesResult}
        undoLabel={undoLabel}
        canUndo={!notStarted || canReopen}
        holdRef={holdRef}
        ourSide={live.ourSide}
        onNoBan={(byKeyboard) => {
          flushSync(() => setSelected(NO_BAN));
          if (byKeyboard) holdRef.current?.focus({ preventScroll: true });
        }}
        onLock={lockIn}
        onUndo={undo}
        onFinish={finishGame}
        onNewSeries={props.onNewSeries}
      />
    </div>
  );
}
