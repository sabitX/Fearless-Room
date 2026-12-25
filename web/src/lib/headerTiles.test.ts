import { describe, expect, it } from 'vitest';
import { newGameDraft, NO_BAN } from './draft';
import { headerTiles } from './headerTiles';
import type { GameDraft } from '../types';

// Steps 0-5 are bans, 6-11 picks, 12-15 bans, 16-19 picks (see draft.ts).
function game(fill: Record<number, string>, result: GameDraft['result'] = null): GameDraft {
  const g = newGameDraft('blue');
  for (const [step, champion] of Object.entries(fill)) g.slots[Number(step)] = champion;
  return { ...g, result };
}

describe('headerTiles', () => {
  it('is empty before anything is drafted', () => {
    expect(headerTiles([newGameDraft('blue')], 6)).toEqual([]);
  });

  it('shows the live game first (picks newest first, then its newest ban), then locked champions', () => {
    const series = [
      game({ 0: 'Zed', 6: 'Ahri', 7: 'Lee Sin' }, 'won'),
      game({ 0: 'Vi', 1: 'Jax', 6: 'Rumble', 7: 'Orianna' }),
    ];
    expect(headerTiles(series, 6)).toEqual([
      { champion: 'Orianna', kind: 'pick', game: 2 },
      { champion: 'Rumble', kind: 'pick', game: 2 },
      { champion: 'Jax', kind: 'ban', game: 2 },
      { champion: 'Lee Sin', kind: 'locked', game: 1 },
      { champion: 'Ahri', kind: 'locked', game: 1 },
    ]);
  });

  it('keeps the ban and drops the oldest locks when there is no room', () => {
    const series = [game({ 6: 'A', 7: 'B', 8: 'C' }, 'won'), game({ 0: 'X', 6: 'D' })];
    expect(headerTiles(series, 3).map((t) => t.champion)).toEqual(['D', 'X', 'C']);
  });

  it('shows at most half the tiles as live picks, so earlier locks still show', () => {
    const series = [game({ 6: 'A' }, 'won'), game({ 6: 'P1', 7: 'P2', 8: 'P3', 9: 'P4', 10: 'P5' })];
    expect(headerTiles(series, 6).map((t) => t.champion)).toEqual(['P5', 'P4', 'P3', 'A']);
  });

  it('fills the room with live picks in Game 1, when nothing is locked yet', () => {
    const series = [game({ 6: 'P1', 7: 'P2', 8: 'P3', 9: 'P4', 10: 'P5' })];
    expect(headerTiles(series, 6).map((t) => t.champion)).toEqual(['P5', 'P4', 'P3', 'P2', 'P1']);
  });

  it('shows only locks once the last game has a result', () => {
    const series = [game({ 0: 'X', 6: 'A' }, 'won'), game({ 0: 'Y', 6: 'B' }, 'won')];
    expect(headerTiles(series, 6)).toEqual([
      { champion: 'B', kind: 'locked', game: 2 },
      { champion: 'A', kind: 'locked', game: 1 },
    ]);
  });
});

describe('headerTiles with a missed ban', () => {
  it('leaves it out', () => {
    expect(headerTiles([game({ 0: 'Vi', 1: NO_BAN })], 6)).toEqual([{ champion: 'Vi', kind: 'ban', game: 1 }]);
  });
});
