// types.ts - the shape of the data the Python script writes (stats.json),
// plus the shape of the series the coach drafts in the app.

import type { Side } from './lib/draft';

/** One step of a real draft from the data: a ban or a pick by one team. */
export interface DraftAction {
  seq: number; // 1..20, the order of the action in the draft
  type: 'ban' | 'pick';
  team: string; // team name that made the action
  champion: string;
}

/** [player name, champion name], in the order GRID lists the players. */
export type LineupEntry = [string, string];

/** One game (one match on Summoner's Rift) inside a series. */
export interface Game {
  seriesId: string;
  event: string;
  date: string; // YYYY-MM-DD
  format: string; // e.g. "best-of-3"
  gameNumber: number; // 1 = Game 1 of the series
  patch: string;
  blue: string;
  red: string;
  winner: string;
  blueLineup: LineupEntry[];
  redLineup: LineupEntry[];
  actions: DraftAction[];
}

/** The whole stats.json file. */
export interface StatsFile {
  roles: Record<string, string>; // champion -> "Top" | "Jungle" | "Mid" | "Bot" | "Support"
  games: Game[];
}

/** One game the coach drafts in the Fearless draft room. */
export interface GameDraft {
  slots: (string | null)[]; // 20 entries, one per draft step (see draftOrder); null = not done yet; a ban can be NO_BAN
  ourSide: Side; // which side my team plays this game
  firstSide: Side; // which side bans and picks first (red can, since teams choose side and draft order separately)
  result: 'won' | 'lost' | null; // null = still drafting / not finished
}
