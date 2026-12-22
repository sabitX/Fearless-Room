// tiles.ts - the rules behind a champion tile (ChampionTile.tsx): which look a champion gets,
// the words a screen reader hears, and the short one-line lists used in closed panels.

export type TileState = 'open' | 'locked' | 'banned' | 'picked-blue' | 'picked-red';

/** Why a champion cannot be chosen right now in the draft room. */
export type TileStatus = { kind: 'open' } | { kind: 'fearless'; game: number } | { kind: 'ban' } | { kind: 'blue' } | { kind: 'red' };

export const ROLES = ['All', 'Top', 'Jungle', 'Mid', 'Bot', 'Support'];

/** Words for screen readers, so the state is not only a look. */
export const TILE_STATE_WORDS: Record<TileState, string> = {
  open: 'open',
  locked: 'locked by Fearless',
  banned: 'banned',
  'picked-blue': 'picked by blue side',
  'picked-red': 'picked by red side',
};

/** The tile look and its short second line for a status. */
export function tileLook(status: TileStatus, role: string | undefined): { state: TileState; meta: string } {
  switch (status.kind) {
    case 'fearless': return { state: 'locked', meta: `G${status.game}` };
    case 'ban': return { state: 'banned', meta: 'Ban' };
    case 'blue': return { state: 'picked-blue', meta: 'Blue' };
    case 'red': return { state: 'picked-red', meta: 'Red' };
    default: return { state: 'open', meta: role ?? '' };
  }
}

/** "Taliyah · Jax · 2 more": a short one-line list for a closed panel. */
export function listHint(names: string[], shown = 2): string {
  if (names.length <= shown) return names.join(' · ');
  return `${names.slice(0, shown).join(' · ')} · ${names.length - shown} more`;
}
