// App.tsx - the main screen: loads the data, holds the shared settings
// (my team, opponent, sample size, series plan) and shows one feature tab at a time.

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Game, GameDraft } from './types';
import { loadData } from './lib/loadData';
import { championPool, checkSample, gamesOf, initialTeamSelection, listChampions, listTeams, lockedBefore, rankBans, sampleWarning } from './lib/stats';
import { allChampions, USUAL_ROLES } from './lib/champions';
import { loadSession, parseSession, saveSession, seriesFile, seriesFileName, type Session } from './lib/session';
import { useHashTab } from './lib/hooks';
import { findExampleSeries } from './lib/example';
import { Home } from './components/Home';
import { Footer } from './components/Footer';
import { NavIcon } from './components/NavIcon';
import { InfoPage, type InfoTab } from './components/InfoPage';
import { hasProgress, newGameDraft } from './lib/draft';
import { BanSuggestions } from './components/BanSuggestions';
import { PrintBrief } from './components/PrintBrief';
import { Mirror } from './components/Mirror';

// The two biggest pages load after the first screen, so the home page opens sooner.
const loadTendencies = () => import('./components/Tendencies');
const loadDraftRoom = () => import('./components/DraftRoom');
const Tendencies = lazy(() => loadTendencies().then((m) => ({ default: m.Tendencies })));
const DraftRoom = lazy(() => loadDraftRoom().then((m) => ({ default: m.DraftRoom })));

type Tab = InfoTab | 'home' | 'tendencies' | 'planner' | 'bans' | 'mirror' | 'brief';

const TABS: { id: Exclude<Tab, InfoTab | 'home'>; label: string }[] = [
  { id: 'tendencies', label: 'Opponent tendencies' },
  { id: 'planner', label: 'Draft room' },
  { id: 'bans', label: 'Ban suggestions' },
  { id: 'mirror', label: 'Mirror' },
  { id: 'brief', label: 'Pre-match brief' },
];

const INFO_TABS: InfoTab[] = ['help', 'terms', 'privacy'];
const TAB_IDS: Tab[] = ['home', ...TABS.map((t) => t.id), ...INFO_TABS];

/** Teams with recent games first, so a team from last year is never the default. */
function sortTeams(games: Game[]): { recent: string[]; older: string[] } {
  const teams = listTeams(games);
  const isOld = (t: string) => checkSample(games, t, 0).old;
  return { recent: teams.filter((t) => !isOld(t)), older: teams.filter(isOld) };
}

/** A new series: just Game 1, empty, with my team on blue side. */
function newSeries(): GameDraft[] {
  return [newGameDraft('blue')];
}

/** The teams in a menu, split so a coach can see whose games are out of date. */
function TeamOptions({ teams, except }: { teams: { recent: string[]; older: string[] }; except?: string }) {
  const list = (names: string[]) => names.filter((t) => t !== except).map((t) => <option key={t}>{t}</option>);
  if (teams.older.length === 0) return list(teams.recent);
  return (
    <>
      <optgroup label="Played recently">{list(teams.recent)}</optgroup>
      <optgroup label="Older data only">{list(teams.older)}</optgroup>
    </>
  );
}

export default function App() {
  // --- State ---------------------------------------------------------------
  const [allGames, setGames] = useState<Game[]>([]);
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useHashTab<Tab>(TAB_IDS, 'home');
  const [myTeam, setMyTeam] = useState('');
  const [opponent, setOpponent] = useState('');
  const [sample, setSample] = useState(20); // last N games of the opponent (0 = all)
  const [gamesInSeries, setGamesInSeries] = useState(5);
  const [series, setSeries] = useState<GameDraft[]>(newSeries);
  const [draftKey, setDraftKey] = useState(0);
  const [inExample, setInExample] = useState(false); // the example series from the home page is open
  const [practice, setPractice] = useState(false); // the computer drafts for the opponent
  const [settingsOpen, setSettingsOpen] = useState(false); // phones only: the settings fold away
  const [savedBanPlan, setSavedBanPlan] = useState<string[] | null>(null);
  const [seriesFileError, setSeriesFileError] = useState('');

  const restoreSession = useCallback((saved: Session) => {
    setDraftKey((key) => key + 1);
    setMyTeam(saved.myTeam);
    setOpponent(saved.opponent);
    setSample(saved.sample);
    setGamesInSeries(saved.gamesInSeries);
    setSeries(saved.series);
    setSavedBanPlan(saved.banPlan);
    setInExample(saved.inExample);
    setPractice(saved.practice ?? false);
  }, []);

  // --- Load data once when the page opens ------------------------------------
  useEffect(() => {
    loadData()
      .then(({ stats, isDemo }) => {
        setGames(stats.games);
        setRoles({ ...USUAL_ROLES, ...stats.roles });
        setIsDemo(isDemo);
        const { recent, older } = sortTeams(stats.games);
        const teams = [...recent, ...older];

        // Continue the series saved in this browser, if there is one.
        const saved = loadSession(isDemo, teams);
        const savedExample = saved?.inExample ? findExampleSeries(stats.games) : null;
        const exampleFits = savedExample?.myTeam === saved?.myTeam && savedExample?.opponent === saved?.opponent;
        if (saved && (!saved.inExample || exampleFits)) {
          restoreSession(saved);
          return;
        }
        const selection = initialTeamSelection(teams);
        setMyTeam(selection.myTeam);
        setOpponent(selection.opponent);
      })
      .catch((e: Error) => setError(e.message));
  }, [restoreSession]);

  // --- Save the series after every change, so a refresh does not lose it ------
  const loaded = allGames.length > 0;
  useEffect(() => {
    if (loaded) saveSession({ isDemo, myTeam, opponent, sample, gamesInSeries, series, banPlan: savedBanPlan, inExample, practice });
  }, [loaded, isDemo, myTeam, opponent, sample, gamesInSeries, series, savedBanPlan, inExample, practice]);

  // Fetch the other pages right after the first one, so they still open if the internet drops at a venue.
  useEffect(() => {
    if (loaded) void Promise.allSettled([loadTendencies(), loadDraftRoom()]);
  }, [loaded]);

  // On a phone the tabs scroll sideways, so bring the open one into view.
  const tabsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    tabsRef.current?.querySelector('.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [tab, loaded]);

  // A soft box slides behind the open page in the menu. Measured again when the menu changes size.
  useEffect(() => {
    const nav = tabsRef.current;
    if (!nav) return;
    const place = () => {
      const active = nav.querySelector<HTMLElement>('.active');
      nav.style.setProperty('--line-x', `${active?.offsetLeft ?? 0}px`);
      nav.style.setProperty('--line-y', `${active?.offsetTop ?? 0}px`);
      nav.style.setProperty('--line-w', `${active?.offsetWidth ?? 0}px`);
      nav.style.setProperty('--line-h', `${active?.offsetHeight ?? 0}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    nav.querySelectorAll('button').forEach((button) => observer.observe(button));
    observer.observe(nav);
    return () => observer.disconnect();
  }, [tab, loaded]);

  // --- Derived values (recalculated only when their inputs change) ----------
  const teams = useMemo(() => sortTeams(allGames), [allGames]);
  const champions = useMemo(() => allChampions(listChampions(allGames)), [allGames]);
  const example = useMemo(() => findExampleSeries(allGames), [allGames]);
  // The example only uses games played before it, so it cannot "know" the result.
  const games = inExample && example ? example.gamesBefore : allGames;
  const opponentGames = useMemo(() => gamesOf(games, opponent, sample), [games, opponent, sample]);
  const pool = useMemo(() => championPool(opponentGames, opponent), [opponentGames, opponent]);
  const myGames = useMemo(() => gamesOf(games, myTeam, sample), [games, myTeam, sample]);
  const ourPool = useMemo(() => championPool(myGames, myTeam), [myGames, myTeam]);
  const currentGameLocked = lockedBefore(series, series.length - 1);
  // The scoreboard at the top: series score, which game is live, how many champions Fearless has locked.
  const winsNeeded = Math.ceil(gamesInSeries / 2);
  const ourWins = series.filter((g) => g.result === 'won').length;
  const theirWins = series.filter((g) => g.result === 'lost').length;
  const seriesOver = ourWins >= winsNeeded || theirWins >= winsNeeded;
  const lockedCount = seriesOver ? lockedBefore(series, series.length).size : currentGameLocked.size;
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
  const warnings = useMemo(
    () => ({ opponent: sampleWarning(games, opponent, sample), myTeam: sampleWarning(games, myTeam, sample) }),
    [games, opponent, myTeam, sample],
  );
  // Work the coach would lose by starting over. The example as we opened it does not count.
  const untouchedExample = inExample && example !== null && JSON.stringify(series) === JSON.stringify(example.series);
  const unsavedWork = hasProgress(series) && !untouchedExample;
  const banPlan = savedBanPlan ?? suggestedBanPlan;
  const updateBanPlan = (plan: string[]) => setSavedBanPlan(plan);
  const updateSeries = (nextSeries: GameDraft[]) => {
    if (nextSeries.length !== series.length) setSavedBanPlan(null); // a different game is live now
    setSeries(nextSeries);
  };

  /** Start a fresh, empty series (and leave the example, if it was open). */
  function restart() {
    setDraftKey((key) => key + 1);
    setInExample(false);
    setPractice(false);
    setSavedBanPlan(null);
    setSeries(newSeries());
  }

  /** Ask before drafted games are thrown away. True = go ahead. */
  function okToClear(): boolean {
    return !unsavedWork || window.confirm(`This clears your series: ${myTeam} vs ${opponent}, Game ${series.length}. Continue?`);
  }

  function newSeriesByCoach() {
    if (okToClear()) restart();
  }

  function saveSeriesFile() {
    const session: Session = { isDemo, myTeam, opponent, sample, gamesInSeries, series, banPlan: savedBanPlan, inExample, practice };
    const blob = new Blob([seriesFile(session)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = seriesFileName(session);
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setSeriesFileError('');
  }

  async function openSeriesFile(file: File) {
    let saved: Session | null;
    try {
      saved = parseSession(await file.text(), isDemo, [...teams.recent, ...teams.older]);
    } catch {
      saved = null;
    }
    if (!saved || saved.inExample) {
      setSeriesFileError('This file does not fit. It may be damaged, or made with other match data.');
      return;
    }
    if (!okToClear()) return;
    restoreSession(saved);
    setSeriesFileError('');
    setTab('planner');
  }

  function openExample() {
    if (!example || !okToClear()) return;
    setInExample(true);
    setPractice(false);
    setMyTeam(example.myTeam);
    setOpponent(example.opponent);
    setGamesInSeries(5);
    setSample(20);
    setSavedBanPlan(null);
    setSeries(example.series);
    setTab('planner');
    window.scrollTo(0, 0);
  }

  /** From the home page: carry on with the saved series, or start a new one. */
  function startPlanning() {
    if (!unsavedWork && inExample) restart();
    setTab('planner');
    window.scrollTo(0, 0);
  }

  const infoTab = INFO_TABS.find((t) => t === tab);
  const planning = tab !== 'home' && !infoTab; // the pages that use the team settings

  if (error) return <main className="error">{error}</main>;
  if (allGames.length === 0) return <main>Loading data...</main>;

  return (
    <div className="shell">
      <aside className="sidebar no-print">
        <a className="side-logo" href="#home" aria-label="Fearless Room, home">
          <img src="./favicon.svg" alt="" width={32} height={32} />
        </a>
        <nav className="tabs" aria-label="Pages" ref={tabsRef}>
          <button className={tab === 'home' ? 'active' : ''} aria-current={tab === 'home' ? 'page' : undefined} onClick={() => setTab('home')}>
            <NavIcon page="home" />
            <span>Home</span>
          </button>
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <NavIcon page={t.id} />
              <span>{t.label}</span>
            </button>
          ))}
          <span className="tab-line" aria-hidden="true" />
        </nav>
      </aside>
      <main>
        <header className="no-print">
          <div className="topbar">
            {planning ? (
              <>
                <h1 className="sr-only">Fearless Room</h1>
                <div className="scoreboard" aria-label="Series">
                  <span className="sb-team">{myTeam}</span>
                  <span className="sb-score" aria-label={`${ourWins} to ${theirWins}`}>
                    {ourWins}<span aria-hidden="true">–</span>{theirWins}
                  </span>
                  <span className="sb-team">{opponent}</span>
                  <span className="sb-state">
                    {seriesOver ? <b>Final</b> : <><span className="sb-dot" aria-hidden="true" /><b>Game {series.length} live</b></>}
                    <span aria-hidden="true">·</span>
                    <span>{lockedCount} locked</span>
                  </span>
                </div>
              </>
            ) : (
              <>
                <a className="brand" href="#home">
                  {/* The home page has its own h1, so the name is only a heading on the other pages. */}
                  {tab === 'home' ? <span className="brand-name">FEARLESS ROOM</span> : <h1 className="brand-name">FEARLESS ROOM</h1>}
                </a>
                <span className="brand-tagline">Draft planner for Fearless series</span>
                <div className="head-right">
                  {/* The series in progress as a small scoreboard, one click back into the draft room. */}
                  <button className="series-chip" onClick={startPlanning}>
                    {unsavedWork ? (
                      <>
                        <span className="chip-team">{myTeam}</span>
                        <span className="chip-score" aria-label={`${ourWins} to ${theirWins}`}>
                          {ourWins}<span aria-hidden="true">–</span>{theirWins}
                        </span>
                        <span className="chip-team">{opponent}</span>
                        <span className="chip-game">{seriesOver ? 'Final' : `Game ${series.length}`}</span>
                        <span className="chip-go">Continue ›</span>
                      </>
                    ) : (
                      <>
                        <span className="chip-game">No series yet</span>
                        <span className="chip-go">Start a series ›</span>
                      </>
                    )}
                  </button>
                  <span className="data-tag" title={isDemo ? 'Made-up teams, so the app can be shown in public' : 'Real pro games from GRID'}>
                    <span className="sb-dot" aria-hidden="true" />
                    {isDemo ? 'Demo data' : 'GRID data'}
                  </span>
                </div>
              </>
            )}
          </div>
          {inExample && example && planning && (
            <p className="example-note">
              <span>
                <b>Example series:</b> {example.myTeam} vs {example.opponent}, {isDemo ? 'made-up' : `played on ${example.date}`}. Games 1 to 3 are filled in.{' '}
                <span className="wide-only">Everything here uses only earlier games.</span>
              </span>
              <button className="btn btn-ghost btn-sm" onClick={newSeriesByCoach}>Start my own series</button>
            </p>
          )}

          {/* Shared settings used by every feature */}
          {planning && (
            <button className="btn btn-ghost settings-toggle" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(!settingsOpen)}>
              <span>Teams, sample and series</span>
              <span className="c-amber">{settingsOpen ? 'Close' : 'Change'}</span>
            </button>
          )}
          {planning && <div className={settingsOpen ? 'controls open' : 'controls'}>
            <label>
              My team
              <select
                value={myTeam}
                onChange={(e) => {
                  if (!okToClear()) return;
                  const nextMyTeam = e.target.value;
                  setMyTeam(nextMyTeam);
                  if (nextMyTeam === opponent) setOpponent(myTeam);
                  restart();
                }}
              >
                <TeamOptions teams={teams} />
              </select>
            </label>
            <label>
              Opponent
              <select
                value={opponent}
                onChange={(e) => {
                  if (!okToClear()) return;
                  setOpponent(e.target.value);
                  restart(); // a new opponent means a new series
                }}
              >
                <TeamOptions teams={teams} except={myTeam} />
              </select>
            </label>
            <label>
              Sample
              <select
                value={sample}
                onChange={(e) => setSample(Number(e.target.value))}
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
                  if (!okToClear()) return;
                  setGamesInSeries(Number(e.target.value));
                  restart();
                }}
              >
                <option value={3}>Best of 3</option>
                <option value={5}>Best of 5</option>
              </select>
            </label>
          </div>}

          {planning && (warnings.opponent || warnings.myTeam) && (
            <div className="data-warning" role="status">
              {warnings.opponent && <p>{warnings.opponent}</p>}
              {warnings.myTeam && <p>{warnings.myTeam}</p>}
            </div>
          )}
        </header>

        {tab === 'home' && (
          <Home
            champions={champions}
            roles={roles}
            example={example}
            isDemo={isDemo}
            continueLabel={unsavedWork ? `${myTeam} vs ${opponent}, Game ${series.length}` : ''}
            onStart={startPlanning}
            onExample={openExample}
          />
        )}
        <Suspense fallback={<p className="muted page-loading">Loading...</p>}>
        {tab === 'tendencies' && <Tendencies key={opponent} opponent={opponent} allGames={games} sample={sample} />}
        {tab === 'planner' && (
          <DraftRoom
            key={draftKey}
            myTeam={myTeam}
            opponent={opponent}
            series={series}
            setSeries={updateSeries}
            banPlan={banPlan}
            setBanPlan={updateBanPlan}
            resetBanPlan={savedBanPlan ? () => setSavedBanPlan(null) : null}
            onNewSeries={newSeriesByCoach}
            onSaveFile={saveSeriesFile}
            onOpenFile={openSeriesFile}
            onExample={example ? openExample : null}
            inExample={inExample}
            practice={practice}
            setPractice={setPractice}
            fileError={seriesFileError}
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
        </Suspense>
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
        {tab === 'mirror' && (
          <Mirror myTeam={myTeam} opponent={opponent} allGames={games} roles={roles} sample={sample} series={series} />
        )}
        {tab === 'brief' && (
          <PrintBrief
            myTeam={myTeam}
            opponent={opponent}
            allGames={games}
            roles={roles}
            opponentGames={opponentGames}
            ourPool={ourPool}
            warning={warnings.opponent}
            series={series}
            banPlan={banPlan}
            gamesInSeries={gamesInSeries}
          />
        )}
        {infoTab && <InfoPage page={infoTab} isDemo={isDemo} />}
        <Footer isDemo={isDemo} />
      </main>
    </div>
  );
}
