// types.ts - the shape of the data the Python script writes (stats.json).
// Keeping the types in one file makes it easy to see what the app works with.

/** One step of a draft: a ban or a pick by one team. */
export interface DraftAction {
  seq: number; // 1..20, the order of the action in the draft
  type: 'ban' | 'pick';
  team: string; // team name that made the action
  champion: string;
}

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
  actions: DraftAction[];
}

/** The whole stats.json file. */
export interface StatsFile {
  games: Game[];
}

/** What the user has entered for one game of the planned series. */
export interface PlannedGame {
  ourPicks: string[]; // 5 slots, empty string = not filled yet
  theirPicks: string[];
}
