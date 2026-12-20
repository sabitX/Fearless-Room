// session.ts - keeps the series in this browser (localStorage), so a page refresh does not lose it.
// Nothing leaves the computer.

import type { GameDraft } from '../types';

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

/** Read a saved series. Returns null when it is missing, damaged, or does not fit the loaded data. */
export function parseSession(text: string | null, isDemo: boolean, teams: string[]): Session | null {
  if (!text) return null;
  try {
    const s = JSON.parse(text) as Session;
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
      (s.banPlan === null || (Array.isArray(s.banPlan) && s.banPlan.every((c) => typeof c === 'string'))) &&
      typeof s.inExample === 'boolean' &&
      ['undefined', 'boolean'].includes(typeof s.practice);
    return ok ? s : null;
  } catch {
    return null;
  }
}

// Some browsers block storage (private windows, strict settings). The app still works, it just won't remember.
export function loadSession(isDemo: boolean, teams: string[]): Session | null {
  try {
    return parseSession(window.localStorage.getItem(KEY), isDemo, teams);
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
