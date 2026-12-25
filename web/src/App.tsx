// App.tsx - the main screen: loads the data, holds the shared settings
// (my team, opponent, sample size, series plan) and shows one feature tab at a time.

import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Game, GameDraft } from './types';
import { loadData } from './lib/loadData';
import { loadNote, type LoadedInfo } from './lib/dataStore';
import { dataFacts, dataSourceLine } from './lib/matchData';
import { MatchDataControl, MatchDataDialog } from './components/MatchData';
import { championPool, checkSample, gamesOf, initialTeamSelection, listChampions, listTeams, lineupWarning, lockedBefore, rankBans, sampleWarning } from './lib/stats';
import { allChampions, USUAL_ROLES } from './lib/champions';
import { loadRecent, loadSession, parseSession, saveRecent, saveSession, seriesFile, seriesFileName, withRecent, type RecentSeries, type Session } from './lib/session';
import { useHashTab } from './lib/hooks';
import { findExampleSeries } from './lib/example';
import { formatDate } from './lib/format';
import { Home } from './components/Home';
import { Footer } from './components/Footer';
import { NavIcon } from './components/NavIcon';
import { Tour, type TourPage } from './components/Tour';
import { HomeHeader } from './components/HomeHeader';
import { InfoPage, type InfoTab } from './components/InfoPage';
import { hasProgress, newGameDraft, otherSide } from './lib/draft';
import { BanSuggestions } from './components/BanSuggestions';
import { PrintBrief } from './components/PrintBrief';
import { RealGame } from './components/RealGame';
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
const PAGE_NAMES: Record<Tab, string> = {
  home: '',
  ...Object.fromEntries(TABS.map((t) => [t.id, t.label])),
  help: 'Help and questions',
  terms: 'Terms of use',
  privacy: 'Privacy',
} as Record<Tab, string>;
const TAB_IDS: Tab[] = ['home', ...TABS.map((t) => t.id), ...INFO_TABS];
const TOUR_SEEN = 'fearless-room-tour'; // set once the tour was started or turned down

function tourSeen(): boolean {
  try {
    return localStorage.getItem(TOUR_SEEN) !== null;
  } catch {
    return true; // storage blocked: do not offer it on every visit
  }
}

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
  const [loadedInfo, setLoadedInfo] = useState<LoadedInfo | null>(null); // data the coach loaded (Match data)
  const [dataOpen, setDataOpen] = useState(() => loadNote() !== ''); // open again after a load, to confirm it
  const [error, setError] = useState('');
  const [tab, setTab] = useHashTab<Tab>(TAB_IDS, 'home');
  const [tourStep, setTourStep] = useState<number | null>(null); // the "New here?" tour, open at this step
  const [tourOffer, setTourOffer] = useState(() => !tourSeen()); // first visit: offer the tour
  const tourGoTo = useCallback((page: TourPage) => setTab(page), [setTab]);
  const [myTeam, setMyTeam] = useState('');
  const [opponent, setOpponent] = useState('');
  const [sample, setSample] = useState(20); // last N games of the opponent (0 = all)
  const [gamesInSeries, setGamesInSeries] = useState(5);
  const [series, setSeries] = useState<GameDraft[]>(newSeries);
  const [draftKey, setDraftKey] = useState(0);
  const [inExample, setInExample] = useState(false); // the example series from the home page is open
  const [realOpen, setRealOpen] = useState(false); // example series: "What really happened" is open
  const [practice, setPractice] = useState(false); // the computer drafts for the opponent
  const [settingsOpen, setSettingsOpen] = useState(false); // phones only: the settings fold away
  const [savedBanPlan, setSavedBanPlan] = useState<string[] | null>(null);
  const [seriesFileError, setSeriesFileError] = useState('');
  const [recent, setRecent] = useState<RecentSeries[]>([]); // the last few series, newest first (Home: Recent series)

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
      .then(({ stats, isDemo, loaded }) => {
        setGames(stats.games);
        setRoles({ ...USUAL_ROLES, ...stats.roles });
        setIsDemo(isDemo);
        setLoadedInfo(loaded);
        const { recent, older } = sortTeams(stats.games);
        const teams = [...recent, ...older];

        // Continue the series saved in this browser, if there is one.
        const known = allChampions(listChampions(stats.games));
        setRecent(loadRecent(isDemo, teams, known));
        const saved = loadSession(isDemo, teams, known);
        const savedExample = saved?.inExample ? findExampleSeries(stats.games) : null;
        const exampleFits = savedExample?.myTeam === saved?.myTeam && savedExample?.opponent === saved?.opponent;
        if (saved && (!saved.inExample || exampleFits)) {
          restoreSession(saved);
          return;
        }
        const selection = initialTeamSelection(teams, stats.games);
        setMyTeam(selection.myTeam);
        setOpponent(selection.opponent);
      })
      .catch((e: Error) => setError(e.message));
  }, [restoreSession]);

  // --- Save the series after every change, so a refresh does not lose it ------
  const loaded = allGames.length > 0;
  // A series with drafted steps is also stored at the top of Recent series, so a refresh or a switch loses nothing.
  useEffect(() => {
    if (!loaded) return;
    const session: Session = { isDemo, myTeam, opponent, sample, gamesInSeries, series, banPlan: savedBanPlan, inExample, practice };
    saveSession(session);
    saveRecent(!inExample && hasProgress(series) ? withRecent(recent, session, new Date().toISOString()) : recent, isDemo);
  }, [loaded, isDemo, myTeam, opponent, sample, gamesInSeries, series, savedBanPlan, inExample, practice, recent]);

  /** Before the open series is replaced: put it in Recent series, so Home can open it again. */
  function keepCurrent() {
    if (inExample || !hasProgress(series)) return;
    const session: Session = { isDemo, myTeam, opponent, sample, gamesInSeries, series, banPlan: savedBanPlan, inExample, practice };
    setRecent(withRecent(recent, session, new Date().toISOString()));
  }

  // Fetch the other pages right after the first one, so they still open if the internet drops at a venue.
  useEffect(() => {
    if (loaded) void Promise.allSettled([loadTendencies(), loadDraftRoom()]);
  }, [loaded]);

  // A new page opens at its top, however it was opened (menu, button, link or Back).
  // The browser would put Back at an old, half-loaded position instead, so it is told not to.
  const shownTab = useRef(tab);
  useLayoutEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  }, []);
  useLayoutEffect(() => {
    if (shownTab.current === tab) return;
    shownTab.current = tab;
    window.scrollTo(0, 0);
  }, [tab]);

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
  const facts = useMemo(() => dataFacts(allGames), [allGames]); // all the data, not just the example's earlier games
  const opponentGames = useMemo(() => gamesOf(games, opponent, sample), [games, opponent, sample]);
  const pool = useMemo(() => championPool(opponentGames, opponent), [opponentGames, opponent]);
  const myGames = useMemo(() => gamesOf(games, myTeam, sample), [games, myTeam, sample]);
  const ourPool = useMemo(() => championPool(myGames, myTeam), [myGames, myTeam]);
  const currentGameLocked = lockedBefore(series, series.length - 1);
  const ourSide = series[series.length - 1].ourSide; // blue and coral always mean the side, never the team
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
    () => {
      const of = (team: string) => [sampleWarning(games, team, sample), lineupWarning(games, team, sample)].filter(Boolean).join(' ');
      return { opponent: of(opponent), myTeam: of(myTeam) };
    },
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
    keepCurrent();
    setDraftKey((key) => key + 1);
    setInExample(false);
    setPractice(false);
    setSavedBanPlan(null);
    setSeries(newSeries());
  }

  /** Ask before drafted games are put away. True = go ahead. */
  function okToClear(): boolean {
    if (!unsavedWork) return true;
    // An example series is not kept anywhere. Your own series stays in Recent series until a new one against the same team replaces it.
    return window.confirm(
      inExample
        ? `This clears the example series: ${myTeam} vs ${opponent}, Game ${series.length}. Continue?`
        : `Put away your series ${myTeam} vs ${opponent}, Game ${series.length}? You can open it again from Recent series on the Home page, until you draft a new series against ${opponent}.`,
    );
  }

  /** Home: open a series from Recent series. The one open now is already kept there, so nothing is lost. */
  function openRecent(entry: RecentSeries) {
    if (inExample && !okToClear()) return; // a changed example is not kept, so ask first
    keepCurrent();
    restoreSession(entry.session);
    setTab('planner');
    window.scrollTo(0, 0);
  }

  function forgetRecent(entry: RecentSeries) {
    setRecent(recent.filter((r) => r !== entry)); // the effect above stores the shorter list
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
      saved = parseSession(await file.text(), isDemo, [...teams.recent, ...teams.older], champions);
    } catch {
      saved = null;
    }
    if (!saved || saved.inExample) {
      setSeriesFileError('This file does not fit. It may be damaged, or made with other match data.');
      return;
    }
    if (!okToClear()) return;
    keepCurrent();
    restoreSession(saved);
    setSeriesFileError('');
    setTab('planner');
  }

  function openExample() {
    if (!example || !okToClear()) return;
    keepCurrent();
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

  /** "New here?": the guided tour. With no series in progress it opens the example series,
   *  so the draft room shows a real Fearless situation (locked champions) instead of an empty board. */
  function startTour() {
    if (!unsavedWork && example) {
      setInExample(true);
      setPractice(false);
      setMyTeam(example.myTeam);
      setOpponent(example.opponent);
      setGamesInSeries(5);
      setSample(20);
      setSavedBanPlan(null);
      setSeries(example.series);
    }
    markTourSeen();
    setTourOffer(false);
    setTourStep(0);
  }

  function markTourSeen() {
    try {
      localStorage.setItem(TOUR_SEEN, '1');
    } catch {
      // storage blocked: the offer just shows again next time
    }
  }

  /** Menu click. On the page already open, go back to its top (a new page does this by itself). */
  function openPage(next: Tab) {
    if (next === tab) window.scrollTo(0, 0);
    setTab(next);
  }

  const infoTab = INFO_TABS.find((t) => t === tab);
  const dataSource = loadedInfo ? 'loaded' : isDemo ? 'demo' : 'built';
  const confirmReplace = () =>
    !unsavedWork || window.confirm('Your series in progress is cleared if its teams are not in the new data. Continue?');
  const planning = tab !== 'home' && !infoTab; // the pages that use the team settings

  // The browser tab names the open page. The brief also names the teams, because a saved PDF takes this as its file name.
  const pageName = tab === 'brief' && myTeam ? `Pre-match brief, ${myTeam} vs ${opponent}` : PAGE_NAMES[tab];
  useEffect(() => {
    document.title = pageName ? `${pageName} · Fearless Room` : 'Fearless Room';
  }, [pageName]);

  if (error) return <main className="error">{error}</main>;
  if (allGames.length === 0) return <main>Loading data...</main>;

  return (
    <div className="shell">
      <aside className="sidebar no-print">
        <a className="side-logo" href="#home" aria-label="Fearless Room, home">
          <img src="./logo-mark.webp" alt="" width={40} height={40} />
        </a>
        <nav className="tabs" aria-label="Pages" ref={tabsRef}>
          <button className={tab === 'home' ? 'active' : ''} aria-current={tab === 'home' ? 'page' : undefined} onClick={() => openPage('home')}>
            <NavIcon page="home" />
            <span>Home</span>
          </button>
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => openPage(t.id)}>
              <NavIcon page={t.id} />
              <span>{t.label}</span>
            </button>
          ))}
          <span className="tab-line" aria-hidden="true" />
        </nav>
        <button className="side-tour" aria-label="New here? Take a short tour" onClick={startTour}>
          <NavIcon page="tour" />
          <span>New here?</span>
        </button>
      </aside>
      <main>
        <header className="no-print">
          <div className="topbar">
            {planning ? (
              <>
                <h1 className="sr-only">Fearless Room</h1>
                <div className="scoreboard" aria-label="Series score">
                  <div className="sb-side sb-mine" data-side={ourSide}>
                    <span className="sb-label">My team</span>
                    <span className="sb-team">{myTeam}</span>
                  </div>
                  <span className="sb-score" aria-label={`${ourWins} to ${theirWins}`}>
                    <span>{ourWins}</span>
                    <span className="sb-dash" aria-hidden="true">–</span>
                    <span>{theirWins}</span>
                  </span>
                  <div className="sb-side" data-side={otherSide(ourSide)}>
                    <span className="sb-label">Opponent</span>
                    <span className="sb-team">{opponent}</span>
                  </div>
                  <span className="sb-state">
                    {seriesOver ? <b>Final</b> : <><span className="live-dot" aria-hidden="true" /><b>Game {series.length} live</b></>}
                    <span aria-hidden="true">·</span>
                    <span><span className="mono">{lockedCount}</span> locked</span>
                  </span>
                </div>
                <MatchDataControl className="wide-only" source={dataSource} facts={facts} fromFile={loadedInfo?.from === 'file'} onOpen={() => setDataOpen(true)} />
              </>
            ) : (
              <HomeHeader
                isHome={tab === 'home'}
                active={unsavedWork}
                series={series}
                gamesInSeries={gamesInSeries}
                myTeam={myTeam}
                opponent={opponent}
                onStart={startPlanning}
              />
            )}
          </div>
          {inExample && example && planning && (
            <p className="example-note">
              <span>
                <b>Example<span className="wide-only"> series</span></b>
                <span className="wide-only">: {example.myTeam} vs {example.opponent}, {isDemo ? 'made-up' : `played on ${formatDate(example.date)}`}. Games 1 to 3 are filled in. Everything here uses only earlier games.</span>
              </span>
              <span className="example-note-actions">
                {isDemo && (
                  <button className="link-btn" onClick={() => setDataOpen(true)}>
                    Load real data
                  </button>
                )}
                <button className="btn btn-ghost btn-sm" aria-expanded={realOpen} onClick={() => setRealOpen(!realOpen)}>
                  {realOpen ? 'Hide the real game' : 'What really happened'}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={newSeriesByCoach}>New series</button>
              </span>
            </p>
          )}

          {inExample && example && planning && realOpen && <RealGame example={example} roles={roles} isDemo={isDemo} />}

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
            <span className="controls-note" title={`${opponent} games used for the opponent numbers`}>
              Sample: <span className="mono">{opponentGames.length}</span> {opponent} {opponentGames.length === 1 ? 'game' : 'games'}
            </span>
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
            <MatchDataControl className="phone-only" source={dataSource} facts={facts} fromFile={loadedInfo?.from === 'file'} onOpen={() => setDataOpen(true)} />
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
            showDataStrip={isDemo}
            onOpenData={() => setDataOpen(true)}
            continueLabel={unsavedWork ? `${myTeam} vs ${opponent}, Game ${series.length}` : ''}
            recent={recent.filter((r) => !(unsavedWork && !inExample && r.session.myTeam === myTeam && r.session.opponent === opponent))}
            onOpenRecent={openRecent}
            onForgetRecent={forgetRecent}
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
            onOpenData={() => setDataOpen(true)}
          />
        )}
        </Suspense>
        {tab === 'bans' && (
          <BanSuggestions
            myTeam={myTeam}
            opponent={opponent}
            ourPool={ourPool}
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
        <Footer isDemo={isDemo} dataLine={isDemo ? '' : dataSourceLine(facts, loadedInfo?.from === 'repo')} onOpenData={() => setDataOpen(true)} />
        <MatchDataDialog
          open={dataOpen}
          onClose={() => setDataOpen(false)}
          source={dataSource}
          facts={facts}
          loaded={loadedInfo}
          confirmReplace={confirmReplace}
        />
        {tourOffer && tab === 'home' && tourStep === null && !dataOpen && (
          <aside className="tour-offer no-print" aria-label="Tour">
            <p>
              <strong>New here?</strong> Take a one-minute tour of Fearless Room.
            </p>
            <div className="tour-offer-actions">
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  markTourSeen();
                  setTourOffer(false);
                }}
              >
                No thanks
              </button>
              <button type="button" className="btn btn-amber btn-sm" onClick={startTour}>
                Start the tour
              </button>
            </div>
          </aside>
        )}
        {tourStep !== null && (
          <Tour step={tourStep} page={tab} onStep={setTourStep} onClose={() => setTourStep(null)} goTo={tourGoTo} />
        )}
      </main>
    </div>
  );
}
