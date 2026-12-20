// App.tsx - the main screen: loads the data, holds the shared settings
// (my team, opponent, sample size, series plan) and shows one feature tab at a time.

import { useEffect, useMemo, useState } from 'react';
import type { Game, PlannedGame } from './types';
import { loadData } from './lib/loadData';
import { championPool, gamesOf, listChampions, listTeams } from './lib/stats';
import { Tendencies } from './components/Tendencies';
import { SeriesPlanner } from './components/SeriesPlanner';
import { BanSuggestions } from './components/BanSuggestions';
import { PrintBrief } from './components/PrintBrief';

type Tab = 'tendencies' | 'planner' | 'bans' | 'brief';

const TABS: { id: Tab; label: string }[] = [
  { id: 'tendencies', label: '1. Opponent tendencies' },
  { id: 'planner', label: '2. Fearless planner' },
  { id: 'bans', label: '3. Ban suggestions' },
  { id: 'brief', label: '4. Pre-match brief' },
];

/** An empty plan: 5 games, 5 pick slots per team. */
function emptyPlan(): PlannedGame[] {
  return Array.from({ length: 5 }, () => ({ ourPicks: ['', '', '', '', ''], theirPicks: ['', '', '', '', ''] }));
}

export default function App() {
  // --- State ---------------------------------------------------------------
  const [games, setGames] = useState<Game[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('tendencies');
  const [myTeam, setMyTeam] = useState('');
  const [opponent, setOpponent] = useState('');
  const [sample, setSample] = useState(20); // last N games of the opponent (0 = all)
  const [gamesInSeries, setGamesInSeries] = useState(5);
  const [plan, setPlan] = useState<PlannedGame[]>(emptyPlan);

  // --- Load data once when the page opens ------------------------------------
  useEffect(() => {
    loadData()
      .then(({ stats, isDemo }) => {
        setGames(stats.games);
        setIsDemo(isDemo);
        const teams = listTeams(stats.games);
        // Default "my team" to Cloud9 Kia if it is in the data, else the first team.
        setMyTeam(teams.find((t) => t.startsWith('Cloud9')) ?? teams[0]);
        setOpponent(teams.find((t) => !t.startsWith('Cloud9')) ?? teams[1]);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  // --- Derived values (recalculated only when their inputs change) ----------
  const teams = useMemo(() => listTeams(games), [games]);
  const champions = useMemo(() => listChampions(games), [games]);
  const opponentGames = useMemo(() => gamesOf(games, opponent, sample), [games, opponent, sample]);
  const pool = useMemo(() => championPool(opponentGames, opponent), [opponentGames, opponent]);

  if (error) return <main className="error">{error}</main>;
  if (games.length === 0) return <main>Loading data...</main>;

  return (
    <main>
      <header className="no-print">
        <h1>
          <img src="/favicon.svg" alt="" width={28} height={28} /> Fearless Room
        </h1>
        <p className="muted">Draft prep for Fearless best-of series. {games.length} pro games loaded.</p>
        {isDemo && (
          <p className="demo-banner">
            Demo data (made-up teams). Run scripts/build_stats.py with the GRID data to see real games.
          </p>
        )}

        {/* Shared settings used by every feature */}
        <div className="controls">
          <label>
            My team
            <select value={myTeam} onChange={(e) => setMyTeam(e.target.value)}>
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
                setPlan(emptyPlan()); // a new opponent means a new series plan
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
            <select value={sample} onChange={(e) => setSample(Number(e.target.value))}>
              <option value={10}>Last 10 games</option>
              <option value={20}>Last 20 games</option>
              <option value={50}>Last 50 games</option>
              <option value={0}>All games</option>
            </select>
          </label>
          <label>
            Series
            <select value={gamesInSeries} onChange={(e) => setGamesInSeries(Number(e.target.value))}>
              <option value={3}>Best of 3</option>
              <option value={5}>Best of 5</option>
            </select>
          </label>
        </div>

        <nav>
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === 'tendencies' && <Tendencies opponent={opponent} opponentGames={opponentGames} />}
      {tab === 'planner' && (
        <SeriesPlanner
          myTeam={myTeam}
          opponent={opponent}
          plan={plan}
          gamesInSeries={gamesInSeries}
          pool={pool}
          champions={champions}
          onChange={setPlan}
        />
      )}
      {tab === 'bans' && (
        <BanSuggestions
          opponent={opponent}
          plan={plan}
          gamesInSeries={gamesInSeries}
          pool={pool}
          sampleSize={opponentGames.length}
        />
      )}
      {tab === 'brief' && (
        <PrintBrief
          myTeam={myTeam}
          opponent={opponent}
          opponentGames={opponentGames}
          plan={plan}
          gamesInSeries={gamesInSeries}
        />
      )}
    </main>
  );
}
