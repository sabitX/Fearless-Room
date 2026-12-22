// gridImport.ts - turn GRID League feeds into the app's stats file, in the browser.
// It is the same work as scripts/build_stats.py, step for step, so both give the same file:
//   1. series.csv lists the series and the feed file of each one.
//   2. Each feed is read line by line; we keep the LAST full state of each feed session.
//   3. From that state we take, for every finished game: teams, patch, game number, picks, bans, winner.
//   4. Champion roles are worked out from the players' usual list positions.
// The files never leave the computer: this code only runs in the coach's own browser (or in Node for the check script).

import type { DraftAction, Game, LineupEntry, StatsFile } from '../types';

/* ------------------------------------------------------------------ series.csv */

export interface SeriesRow {
  series_id: string;
  event: string;
  scheduled_start: string;
  teams: string;
  file: string; // e.g. lol/events_2754338_grid.jsonl.zst
}

/** Read a CSV file (with "quoted, fields") into objects keyed by the header row. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0] !== '');
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((key, i) => [key, r[i] ?? ''])));
}

/** The series list, or an error message a coach can act on. */
export function readSeriesList(text: string): SeriesRow[] | string {
  const rows = parseCsv(text);
  const needed = ['series_id', 'event', 'scheduled_start', 'teams', 'file'];
  if (rows.length === 0 || needed.some((key) => !(key in rows[0]))) {
    return 'This series.csv does not look like the GRID starter one (it needs series_id, event, scheduled_start, teams and file).';
  }
  return rows as unknown as SeriesRow[];
}

/** "lol/events_1_grid.jsonl.zst" -> "events_1_grid.jsonl.zst": a folder can be chosen at any level. */
export const baseName = (path: string) => path.split(/[\\/]/).pop() ?? path;

/* ------------------------------------------------------------------ the feed */

// The parts of a GRID state we read. Everything else in the feed is skipped.
interface GridTeam {
  id: string;
  name: string;
  side?: string;
  won?: boolean;
  players?: { name?: string | null; character?: { name?: string | null } | null }[] | null;
}
interface GridGame {
  sequenceNumber?: number | null;
  finished?: boolean;
  titleVersion?: { name?: string | null } | null;
  teams?: GridTeam[] | null;
  draftActions?:
    | { sequenceNumber: number; type: 'ban' | 'pick'; drafter: { id: string }; draftable?: { name?: string | null } | null }[]
    | null;
}
export interface GridSeriesState {
  valid?: boolean;
  format?: string;
  games?: GridGame[] | null;
}
interface GridEvent {
  type?: string;
  includesFullState?: boolean;
  seriesState?: GridSeriesState | null;
}

const FULL_STATE = /"includesFullState"\s*:\s*true/;
const STARTED = 'grid-started-feed';

/**
 * Reads a feed one line at a time and keeps the last full state of each feed session
 * (a new session starts at a 'grid-started-feed' event), like final_states() in build_stats.py.
 * Full-state lines are big (up to ~0.3 MB) and there are many, so they are only kept as text,
 * and only the last one of each session is parsed. That makes the import several times faster.
 */
export class FeedReader {
  private sessions: (GridSeriesState | null)[] = [];
  private pending: string | null = null; // last full-state line of the current session, not parsed yet
  private rest = '';

  /** Add the next piece of the unpacked text (it may end in the middle of a line). */
  push(text: string): void {
    const lines = (this.rest + text).split('\n');
    this.rest = lines.pop() ?? '';
    for (const line of lines) this.line(line);
  }

  /** The last full state of every session, after the whole feed was pushed. */
  finish(): GridSeriesState[] {
    if (this.rest) this.line(this.rest);
    this.rest = '';
    this.flush();
    return this.sessions.filter((s): s is GridSeriesState => !!s);
  }

  private line(line: string): void {
    if (line.includes(STARTED)) {
      // Rare: parse it and follow its events in order, as the Python script does.
      this.flush();
      const envelope = JSON.parse(line) as { events: GridEvent[] };
      for (const event of envelope.events) {
        if (event.type === STARTED) this.sessions.push(null);
        this.apply(event);
      }
    } else if (FULL_STATE.test(line)) {
      this.pending = line;
    }
  }

  private apply(event: GridEvent): void {
    if (!event.includesFullState || !event.seriesState) return;
    if (this.sessions.length === 0) this.sessions.push(null);
    this.sessions[this.sessions.length - 1] = event.seriesState;
  }

  private flush(): void {
    if (this.pending === null) return;
    const envelope = JSON.parse(this.pending) as { events: GridEvent[] };
    this.pending = null;
    for (const event of envelope.events) this.apply(event);
  }
}

/* ------------------------------------------------------------------ games */

/** One finished game from the GRID state as our small record, or null (unfinished or no draft). Like game_to_record(). */
export function gameToRecord(game: GridGame, row: SeriesRow, format: string | undefined): Game | null {
  const teams = game.teams ?? [];
  const blue = teams.find((t) => t.side === 'blue');
  const red = teams.find((t) => t.side === 'red');
  const winner = teams.find((t) => t.won);
  if (!game.finished || !blue || !red || !winner) return null;
  const draft = game.draftActions ?? [];
  if (draft.length === 0) return null;

  const names = new Map(teams.map((t) => [t.id, t.name]));
  const actions: DraftAction[] = [];
  for (const action of [...draft].sort((a, b) => a.sequenceNumber - b.sequenceNumber)) {
    const champion = action.draftable?.name;
    if (!champion) continue;
    actions.push({ seq: action.sequenceNumber, type: action.type, team: names.get(action.drafter.id) ?? action.drafter.id, champion });
  }
  const lineup = (team: GridTeam): LineupEntry[] => (team.players ?? []).map((p) => [p.name || '', p.character?.name || '']);

  return {
    seriesId: row.series_id,
    event: row.event,
    date: row.scheduled_start.slice(0, 10),
    format: format ?? (null as unknown as string),
    gameNumber: game.sequenceNumber ?? (null as unknown as number),
    patch: game.titleVersion?.name ?? (null as unknown as string),
    blue: blue.name,
    red: red.name,
    winner: winner.name,
    blueLineup: lineup(blue),
    redLineup: lineup(red),
    actions,
  };
}

/** Every game worth keeping from one feed's final states (series GRID marks invalid are left out). */
export function gamesFromStates(states: GridSeriesState[], row: SeriesRow): Game[] {
  const games: Game[] = [];
  for (const state of states) {
    if (state.valid === false) continue;
    for (const game of state.games ?? []) {
      const record = gameToRecord(game, row, state.format);
      if (record) games.push(record);
    }
  }
  return games;
}

/* ------------------------------------------------------------------ roles and the file */

const ROLE_NAMES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];

/** The key with the highest count; on a tie the one counted first (as Python's Counter.most_common). */
function mostCommon<K>(counts: Map<K, number>): K | undefined {
  let best: K | undefined;
  let bestCount = -1;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best;
}

function bump<K>(map: Map<string, Map<K, number>>, outer: string, inner: K): void {
  let counts = map.get(outer);
  if (!counts) map.set(outer, (counts = new Map()));
  counts.set(inner, (counts.get(inner) ?? 0) + 1);
}

/**
 * Each champion's usual role. GRID has no role field, so, like champion_roles():
 * a player's role is the list position (0-4) they appear in most often,
 * and a champion's role is the most common role of the players who picked it.
 */
export function championRoles(games: Game[]): Record<string, string> {
  const playerSlots = new Map<string, Map<number, number>>();
  for (const g of games) {
    for (const lineup of [g.blueLineup, g.redLineup]) {
      lineup.slice(0, 5).forEach(([player], index) => bump(playerSlots, player, index));
    }
  }
  const playerRole = new Map([...playerSlots].map(([player, slots]) => [player, mostCommon(slots)!]));

  const champRoles = new Map<string, Map<number, number>>();
  for (const g of games) {
    for (const lineup of [g.blueLineup, g.redLineup]) {
      for (const [player, champion] of lineup) {
        const role = playerRole.get(player);
        if (champion && role !== undefined) bump(champRoles, champion, role);
      }
    }
  }
  const roles: Record<string, string> = {};
  for (const champion of [...champRoles.keys()].sort(byCodePoint)) roles[champion] = ROLE_NAMES[mostCommon(champRoles.get(champion)!)!];
  return roles;
}

/** Plain string order, as Python sorts strings (not the locale's order). */
function byCodePoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The stats file from the games of every series, given in series.csv order.
 * Oldest first, so "recent games" are easy to take from the end.
 */
export function buildStatsFile(gamesPerSeries: Game[][]): StatsFile {
  const games = gamesPerSeries.flat();
  // Array sort is stable, like Python's, so games with the same key keep their order.
  games.sort((a, b) => byCodePoint(a.date, b.date) || byCodePoint(a.seriesId, b.seriesId) || (a.gameNumber || 0) - (b.gameNumber || 0));
  return { roles: championRoles(games), games };
}

/* ------------------------------------------------------------------ a ready-made file */

/** A stats.json someone already built: check it has the shape the app needs. */
export function readStatsFile(text: string): StatsFile | string {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return 'This file is not valid JSON.';
  }
  const file = data as Partial<StatsFile>;
  const looksRight =
    !!file &&
    Array.isArray(file.games) &&
    typeof file.roles === 'object' &&
    file.games.every((g) => g && typeof g.blue === 'string' && typeof g.red === 'string' && typeof g.date === 'string' && Array.isArray(g.actions));
  if (!looksRight) return 'This JSON file is not a Fearless Room stats file (it needs "roles" and "games").';
  if (file.games!.length === 0) return 'This stats file has no games.';
  return file as StatsFile;
}
