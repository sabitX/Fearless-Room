// session.ts - keeps the series in this browser (localStorage), so a page refresh does not lose it.
// Nothing leaves the computer.

import type { GameDraft } from '../types';
import { draftOrder, NO_BAN } from './draft';

export interface Session {
  isDemo: boolean; // a series drafted on demo teams makes no sense with real data, and the other way round
  myTeam: string;
  opponent: string;
  sample: number;
  gamesInSeries: number;
  series: GameDraft[];
  banPlan: string[] | null; // null = follow the suggestions
  inExample: boolean;
  practice?: boolean; // the computer drafts for the opponent; files from before this option do not have it
}

export function seriesFile(session: Session): string {
  return JSON.stringify(session, null, 2);
}

function teamSlug(team: string): string {
  return team.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

export function seriesFileName(session: Session): string {
  return `fearless-${teamSlug(session.myTeam)}-vs-${teamSlug(session.opponent)}-game-${session.series.length}.json`;
}

const KEY = 'fearless-room-series-v1';

function isGame(g: GameDraft): boolean {
  return (
    Array.isArray(g?.slots) &&
    g.slots.length === 20 &&
    g.slots.every((s) => s === null || typeof s === 'string') &&
    ['blue', 'red'].includes(g.ourSide) &&
    ['blue', 'red'].includes(g.firstSide) &&
    ['won', 'lost', null].includes(g.result)
  );
}

/**
 * Could this series really have been drafted in the app? A hand-edited or damaged file can have the right shape
 * and still break the rules: an unknown champion, one champion twice, a Fearless-locked champion used again,
 * an unfinished game with a result, or a game after the series was already won.
 */
function seriesFits(series: GameDraft[], gamesInSeries: number, known: Set<string>): boolean {
  const winsNeeded = Math.ceil(gamesInSeries / 2);
  const pickedEarlier = new Set<string>();
  let won = 0;
  let lost = 0;
  for (const [i, game] of series.entries()) {
    const isLast = i === series.length - 1;
    const firstEmpty = game.slots.indexOf(null);
    const filled = firstEmpty === -1 ? 20 : firstEmpty;
    if (game.slots.slice(filled).some((c) => c !== null)) return false; // steps are filled in order
    const order = draftOrder(game.firstSide);
    const steps = (game.slots.slice(0, filled) as string[]).map((c, step) => ({ c, type: order[step].type }));
    if (steps.some(({ c, type }) => c === NO_BAN && type !== 'ban')) return false; // only a ban can be missed
    const drafted = steps.filter(({ c }) => c !== NO_BAN);
    const names = drafted.map(({ c }) => c);
    if (names.some((c) => !known.has(c) || pickedEarlier.has(c))) return false;
    if (new Set(names).size !== names.length) return false;
    if (game.result !== null && filled !== 20) return false; // a result needs a full draft
    if (!isLast && game.result === null) return false; // only the live game has no result
    if (won >= winsNeeded || lost >= winsNeeded) return false; // a game after the series was won
    if (game.result === 'won') won += 1;
    if (game.result === 'lost') lost += 1;
    if (isLast && game.result !== null && won < winsNeeded && lost < winsNeeded) return false; // the next game is missing
    for (const { c, type } of drafted) if (type === 'pick') pickedEarlier.add(c);
  }
  return true;
}

/** Read a saved series. Returns null when it is missing, damaged, or does not fit the loaded data. */
export function parseSession(text: string | null, isDemo: boolean, teams: string[], champions: string[]): Session | null {
  if (!text) return null;
  try {
    const s = JSON.parse(text) as Session;
    const knownChampions = new Set(champions);
    const ok =
      s.isDemo === isDemo &&
      teams.includes(s.myTeam) &&
      teams.includes(s.opponent) &&
      s.myTeam !== s.opponent &&
      [0, 10, 20, 50].includes(s.sample) &&
      [3, 5].includes(s.gamesInSeries) &&
      Array.isArray(s.series) &&
      s.series.length >= 1 &&
      s.series.length <= s.gamesInSeries &&
      s.series.every(isGame) &&
      seriesFits(s.series, s.gamesInSeries, knownChampions) &&
      (s.banPlan === null || (Array.isArray(s.banPlan) && s.banPlan.every((c) => typeof c === 'string'))) &&
      typeof s.inExample === 'boolean' &&
      ['undefined', 'boolean'].includes(typeof s.practice);
    if (!ok) return null;
    if (s.banPlan === null || s.banPlan.length === 0) return s;
    const banPlan = [...new Set(s.banPlan.filter((champion) => knownChampions.has(champion)))];
    return { ...s, banPlan: banPlan.length > 0 ? banPlan : null };
  } catch {
    return null;
  }
}

// Some browsers block storage (private windows, strict settings). The app still works, it just won't remember.
export function loadSession(isDemo: boolean, teams: string[], champions: string[]): Session | null {
  try {
    return parseSession(window.localStorage.getItem(KEY), isDemo, teams, champions);
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Not saved. Nothing else to do.
  }
}

// --- Recent series: the last few series a coach worked on, so preparing for two opponents needs no files ----

const RECENT_KEY = 'fearless-room-recent-v1';
export const RECENT_MAX = 5;

export interface RecentSeries {
  session: Session;
  savedAt: string; // ISO time of the last change
}

/** One entry per match-up: a new series against the same opponent replaces the old one. */
const sameMatchUp = (a: Session, b: Session) => a.myTeam === b.myTeam && a.opponent === b.opponent && a.isDemo === b.isDemo;

/** The list with this series first, newest first, at most RECENT_MAX. Pure, so it can be tested. */
export function withRecent(list: RecentSeries[], session: Session, savedAt: string): RecentSeries[] {
  return [{ session, savedAt }, ...list.filter((r) => !sameMatchUp(r.session, session))].slice(0, RECENT_MAX);
}

/** The saved list, keeping only entries that still fit the loaded data. */
export function parseRecent(text: string | null, isDemo: boolean, teams: string[], champions: string[]): RecentSeries[] {
  if (!text) return [];
  try {
    const list = JSON.parse(text) as unknown;
    if (!Array.isArray(list)) return [];
    return list.flatMap((r: RecentSeries) => {
      const session = r && typeof r.savedAt === 'string' ? parseSession(JSON.stringify(r.session), isDemo, teams, champions) : null;
      return session && !session.inExample ? [{ session, savedAt: r.savedAt }] : [];
    });
  } catch {
    return [];
  }
}

export function loadRecent(isDemo: boolean, teams: string[], champions: string[]): RecentSeries[] {
  try {
    return parseRecent(window.localStorage.getItem(RECENT_KEY), isDemo, teams, champions);
  } catch {
    return [];
  }
}

/** Remember the whole list. Entries from the other data (demo or real) are kept, untouched. */
export function saveRecent(list: RecentSeries[], isDemo: boolean): void {
  try {
    const stored = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]') as RecentSeries[];
    const other = Array.isArray(stored) ? stored.filter((r) => r?.session?.isDemo !== isDemo) : [];
    window.localStorage.setItem(RECENT_KEY, JSON.stringify([...list, ...other]));
  } catch {
    // Not saved. The list just starts empty next time.
  }
}
