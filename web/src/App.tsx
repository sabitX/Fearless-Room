// App.tsx - the main screen: loads the data, holds the shared settings
// (my team, opponent, sample size, series plan) and shows one feature tab at a time.

import { useEffect, useMemo, useState } from 'react';
import type { Game, GameDraft } from './types';
import { loadData } from './lib/loadData';
import { championPool, gamesOf, initialTeamSelection, listChampions, listTeams, lockedBefore, rankBans } from './lib/stats';
import { findExampleSeries } from './lib/example';
import { Home } from './components/Home';
import { Tendencies } from './components/Tendencies';
import { DraftRoom } from './components/DraftRoom';
import { newGameDraft } from './lib/draft';
import { BanSuggestions } from './components/BanSuggestions';
import { PrintBrief } from './components/PrintBrief';

type Tab = 'home' | 'tendencies' | 'planner' | 'bans' | 'brief';

const TABS: { id: Tab; label: string }[] = [
  { id: 'tendencies', label: '1. Opponent tendencies' },
  { id: 'planner', label: '2. Fearless draft room' },
  { id: 'bans', label: '3. Ban suggestions' },
  { id: 'brief', label: '4. Pre-match brief' },
];

/** A new series: just Game 1, empty, with my team on blue side. */
function newSeries(): GameDraft[] {
  return [newGameDraft('blue')];
}

export default function App() {
  // --- State ---------------------------------------------------------------
  const [allGames, setGames] = useState<Game[]>([]);
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('home');
  const [myTeam, setMyTeam] = useState('');
  const [opponent, setOpponent] = useState('');
  const [sample, setSample] = useState(20); // last N games of the opponent (0 = all)
  const [gamesInSeries, setGamesInSeries] = useState(5);
  const [series, setSeries] = useState<GameDraft[]>(newSeries);
  const [inExample, setInExample] = useState(false); // the example series from the home page is open
  const [savedBanPlan, setSavedBanPlan] = useState<string[] | null>(null);

  // --- Load data once when the page opens ------------------------------------
  useEffect(() => {
    loadData()
      .then(({ stats, isDemo }) => {
        setGames(stats.games);
        setRoles(stats.roles ?? {});
        setIsDemo(isDemo);
        const teams = listTeams(stats.games);
        const selection = initialTeamSelection(teams);
        setMyTeam(selection.myTeam);
        setOpponent(selection.opponent);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  // --- Derived values (recalculated only when their inputs change) ----------
  const teams = useMemo(() => listTeams(allGames), [allGames]);
  const champions = useMemo(() => listChampions(allGames), [allGames]);
  const example = useMemo(() => findExampleSeries(allGames), [allGames]);
  // The example only uses games played before it, so it cannot "know" the result.
  const games = inExample && example ? example.gamesBefore : allGames;
  const opponentGames = useMemo(() => gamesOf(games, opponent, sample), [games, opponent, sample]);
  const pool = useMemo(() => championPool(opponentGames, opponent), [opponentGames, opponent]);
  const myGames = useMemo(() => gamesOf(games, myTeam, sample), [games, myTeam, sample]);
  const ourPool = useMemo(() => championPool(myGames, myTeam), [myGames, myTeam]);
  const currentGameLocked = lockedBefore(series, series.length - 1);
  const currentGameLockedKey = [...currentGameLocked.keys()].sort().join('\u0000');
  const suggestedBanPlan = useMemo(
    () =>
      rankBans(
        games,
        opponent,
        opponentGames.length,
        roles,
        new Set(currentGameLockedKey ? currentGameLockedKey.split('\u0000') : []),
        5,
      ).map((suggestion) => suggestion.champion),
    [games, opponent, opponentGames.length, roles, currentGameLockedKey],
  );
  const banPlan = savedBanPlan ?? suggestedBanPlan;
  const updateBanPlan = (plan: string[]) => setSavedBanPlan(plan);
  const updateSeries = (nextSeries: GameDraft[]) => {
    if (nextSeries.length !== series.length) setSavedBanPlan(null); // a different game is live now
    setSeries(nextSeries);
  };

  /** Start a fresh, empty series (and leave the example, if it was open). */
  function restart() {
    setInExample(false);
    setSavedBanPlan(null);
    setSeries(newSeries());
  }

  function openExample() {
    if (!example) return;
    setInExample(true);
    setMyTeam(example.myTeam);
    setOpponent(example.opponent);
    setGamesInSeries(5);
    setSample(20);
    setSavedBanPlan(null);
    setSeries(example.series);
    setTab('planner');
    window.scrollTo(0, 0);
  }

  function startPlanning() {
    if (inExample) restart();
    setTab('tendencies');
    window.scrollTo(0, 0);
  }

  if (error) return <main className="error">{error}</main>;
  if (allGames.length === 0) return <main>Loading data...</main>;

  return (
    <main>
      <header className="no-print">
        <div className="brand">
          <img src="./favicon.svg" alt="" width={34} height={34} />
          <div>
            {/* The home page has its own h1, so the name is only a heading on the other tabs. */}
            {tab === 'home' ? <div className="brand-name">FEARLESS ROOM</div> : <h1 className="brand-name">FEARLESS ROOM</h1>}
            <div className="muted small">Draft tool for League of Legends coaches. {allGames.length} {isDemo ? 'made-up demo' : 'pro'} games loaded.</div>
          </div>
        </div>
        {isDemo && (
          <p className="demo-banner">
            Demo data (made-up teams). Run scripts/build_stats.py with the GRID data to see real games.
          </p>
        )}

        {inExample && example && tab !== 'home' && (
          <p className="example-note">
            <span>
              <b>Example series:</b> {example.myTeam} vs {example.opponent}, {isDemo ? 'made-up' : `played on ${example.date}`}. Games 1
              to 3 are filled in, and everything here uses only earlier games.
            </span>
            <button className="btn btn-ghost btn-sm" onClick={restart}>Start my own series</button>
          </p>
        )}

        {/* Shared settings used by every feature */}
        {tab !== 'home' && <div className="controls">
          <label>
            My team
            <select
              value={myTeam}
              onChange={(e) => {
                const nextMyTeam = e.target.value;
                setMyTeam(nextMyTeam);
                if (nextMyTeam === opponent) setOpponent(myTeam);
                restart();
              }}
            >
              {teams.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Opponent
            <select
              value={opponent}
              onChange={(e) => {
                setOpponent(e.target.value);
                restart(); // a new opponent means a new series
              }}
            >
              {teams
                .filter((t) => t !== myTeam)
                .map((t) => (
                  <option key={t}>{t}</option>
                ))}
            </select>
          </label>
          <label>
            Sample
            <select
              value={sample}
              onChange={(e) => {
                setSample(Number(e.target.value));
                setSavedBanPlan(null);
              }}
            >
              <option value={10}>Last 10 games</option>
              <option value={20}>Last 20 games</option>
              <option value={50}>Last 50 games</option>
              <option value={0}>All games</option>
            </select>
          </label>
          <label>
            Series
            <select
              value={gamesInSeries}
              onChange={(e) => {
                setGamesInSeries(Number(e.target.value));
                restart();
              }}
            >
              <option value={3}>Best of 3</option>
              <option value={5}>Best of 5</option>
            </select>
          </label>
        </div>}

        <nav className="tabs">
          <button className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}>
            Home
          </button>
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === 'home' && (
        <Home
          champions={champions}
          roles={roles}
          example={example}
          isDemo={isDemo}
          onStart={startPlanning}
          onExample={openExample}
        />
      )}
      {tab === 'tendencies' && <Tendencies key={opponent} opponent={opponent} allGames={games} sample={sample} />}
      {tab === 'planner' && (
        <DraftRoom
          myTeam={myTeam}
          opponent={opponent}
          series={series}
          setSeries={updateSeries}
          banPlan={banPlan}
          setBanPlan={updateBanPlan}
          gamesInSeries={gamesInSeries}
          champions={champions}
          roles={roles}
          allGames={games}
          opponentGames={opponentGames}
          opponentPool={pool}
          ourPool={ourPool}
          ourSampleSize={myGames.length}
          isDemo={isDemo}
        />
      )}
      {tab === 'bans' && (
        <BanSuggestions
          opponent={opponent}
          series={series}
          gamesInSeries={gamesInSeries}
          allGames={games}
          roles={roles}
          sampleSize={opponentGames.length}
        />
      )}
      {tab === 'brief' && (
        <PrintBrief
          myTeam={myTeam}
          opponent={opponent}
          allGames={games}
          roles={roles}
          opponentGames={opponentGames}
          series={series}
          banPlan={banPlan}
          gamesInSeries={gamesInSeries}
        />
      )}
    </main>
  );
}
