// headerTiles.ts - which champions the small strip in the home header shows.
// The game being drafted comes first (its newest picks, then its newest ban), then the champions
// locked by earlier games, newest first. The tiles at the end are the first to go on a narrow screen.

import type { GameDraft } from '../types';
import { NO_BAN, stepType } from './draft';

export interface HeaderTile {
  champion: string;
  kind: 'pick' | 'locked' | 'ban'; // picked in the live game, locked by an earlier game, banned in the live game
  game: number; // 1-based game number
}

/** The filled steps of one game of this type, newest first. */
function newestFirst(game: GameDraft, type: 'pick' | 'ban'): string[] {
  return game.slots.filter((c, i): c is string => c !== null && c !== NO_BAN && stepType(i) === type).reverse();
}

/** At most `max` tiles. Live picks take at most half, unless nothing is locked yet; the oldest locks are dropped first. */
export function headerTiles(series: GameDraft[], max: number): HeaderTile[] {
  const last = series.at(-1);
  const live = last && last.result === null ? last : null;
  const liveNumber = series.length;
  const finished = live ? series.slice(0, -1) : series;

  const ban = live ? newestFirst(live, 'ban').slice(0, 1).map((champion) => ({ champion, kind: 'ban' as const, game: liveNumber })) : [];
  const allLocked = finished
    .flatMap((game, index) => newestFirst(game, 'pick').map((champion) => ({ champion, kind: 'locked' as const, game: index + 1 })))
    .sort((a, b) => b.game - a.game); // stable sort: inside a game the newest pick stays first
  const pickRoom = allLocked.length > 0 ? Math.ceil(max / 2) : max - ban.length;
  const picks = live
    ? newestFirst(live, 'pick').slice(0, pickRoom).map((champion) => ({ champion, kind: 'pick' as const, game: liveNumber }))
    : [];
  const locked = allLocked.slice(0, Math.max(0, max - ban.length - picks.length));

  return [...picks, ...ban, ...locked];
}
