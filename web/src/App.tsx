// App.tsx - the main screen: loads the data, holds the shared settings
// (my team, opponent, sample size, series plan) and shows one feature tab at a time.

import { useEffect, useMemo, useState } from 'react';
import type { Game, GameDraft } from './types';
import { loadData } from './lib/loadData';
import { championPool, gamesOf, listChampions, listTeams } from './lib/stats';
import { Tendencies } from './components/Tendencies';
import { DraftRoom } from './components/DraftRoom';
import { newGameDraft } from './lib/draft';
import { BanSuggestions } from './components/BanSuggestions';
import { PrintBrief } from './components/PrintBrief';

type Tab = 'tendencies' | 'planner' | 'bans' | 'brief';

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
  const [games, setGames] = useState<Game[]>([]);
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('tendencies');
  const [myTeam, setMyTeam] = useState('');
  const [opponent, setOpponent] = useState('');
  const [sample, setSample] = useState(20); // last N games of the opponent (0 = all)
  const [gamesInSeries, setGamesInSeries] = useState(5);
  const [series, setSeries] = useState<GameDraft[]>(newSeries);

  // --- Load data once when the page opens ------------------------------------
  useEffect(() => {
    loadData()
      .then(({ stats, isDemo }) => {
        setGames(stats.games);
        setRoles(stats.roles ?? {});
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
  const myGames = useMemo(() => gamesOf(games, myTeam, sample), [games, myTeam, sample]);
  const ourPool = useMemo(() => championPool(myGames, myTeam), [myGames, myTeam]);

  if (error) return <main className="error">{error}</main>;
  if (games.length === 0) return <main>Loading data...</main>;

  return (
    <main>
      <header className="no-print">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={34} height={34} />
          <div>
            <h1>FEARLESS ROOM</h1>
            <div className="muted small">Draft tool for League of Legends coaches. {games.length} pro games loaded.</div>
          </div>
        </div>
        {isDemo && (
          <p className="demo-banner">
            Demo data (made-up teams). Run scripts/build_stats.py with the GRID data to see real games.
          </p>
        )}

        {/* Shared settings used by every feature */}
        <div className="controls">
          <label>
            My team
            <select
              value={myTeam}
              onChange={(e) => {
                setMyTeam(e.target.value);
                setSeries(newSeries());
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
                setSeries(newSeries()); // a new opponent means a new series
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
            <select
              value={gamesInSeries}
              onChange={(e) => {
                setGamesInSeries(Number(e.target.value));
                setSeries(newSeries());
              }}
            >
              <option value={3}>Best of 3</option>
              <option value={5}>Best of 5</option>
            </select>
          </label>
        </div>

        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === 'tendencies' && <Tendencies opponent={opponent} opponentGames={opponentGames} />}
      {tab === 'planner' && (
        <DraftRoom
          myTeam={myTeam}
          opponent={opponent}
          series={series}
          setSeries={setSeries}
          gamesInSeries={gamesInSeries}
          champions={champions}
          roles={roles}
          opponentGames={opponentGames}
          opponentPool={pool}
          ourPool={ourPool}
          ourSampleSize={myGames.length}
        />
      )}
      {tab === 'bans' && (
        <BanSuggestions
          opponent={opponent}
          series={series}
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
          series={series}
          gamesInSeries={gamesInSeries}
        />
      )}
    </main>
  );
}
