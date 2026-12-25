import { describe, expect, it } from 'vitest';
import type { Game } from '../types';
import { championRoles, ROLE_NAMES } from './roles';
import { USUAL_ROLES } from './champions';

type Lineup = [string, string][];
let n = 0;
const game = (blueLineup: Lineup, redLineup: Lineup = []): Game => ({
  seriesId: String(++n), event: 'E', date: '2026-01-01', format: 'best-of-3', gameNumber: 1, patch: '1', blue: 'A', red: 'B', winner: 'A',
  blueLineup, redLineup, actions: [],
});
const lineup = (top: string, jungle: string, mid: string, bot: string, support: string): Lineup =>
  [['Tina', top], ['Jo', jungle], ['Mo', mid], ['Bea', bot], ['Sam', support]];

describe('championRoles', () => {
  it('gives every champion of a normal line-up its role', () => {
    expect(championRoles([game(lineup('Jax', 'Vi', 'Ahri', 'Jinx', 'Nami'))])).toEqual({
      Ahri: 'Mid', Jax: 'Top', Jinx: 'Bot', Nami: 'Support', Vi: 'Jungle',
    });
  });

  it('is not fooled when the players are listed in a mixed order', () => {
    const mixed = lineup('Jax', 'Vi', 'Ahri', 'Jinx', 'Nami').reverse();
    expect(championRoles(Array.from({ length: 5 }, () => game(mixed)))).toMatchObject({ Jax: 'Top', Vi: 'Jungle', Nami: 'Support' });
  });

  it('learns the role of a new champion from the players', () => {
    const known = Array.from({ length: 5 }, () => game(lineup('Jax', 'Vi', 'Ahri', 'Jinx', 'Nami').reverse()));
    const withNew = game(lineup('Jax', 'Brand New', 'Ahri', 'Jinx', 'Nami').reverse());
    expect(championRoles([...known, withNew])['Brand New']).toBe('Jungle');
  });

  it('changes a usual role only after enough games', () => {
    expect(USUAL_ROLES.Zyra).toBe('Support');
    const zyraJungle = (times: number) => championRoles(Array.from({ length: times }, () => game(lineup('Jax', 'Zyra', 'Ahri', 'Jinx', 'Nami')))).Zyra;
    expect(zyraJungle(1)).toBe('Support');
    expect(zyraJungle(10)).toBe('Jungle');
  });

  it('skips games without full line-ups, also in hand-made files', () => {
    const bare = { ...game([]), blueLineup: undefined, redLineup: undefined } as unknown as Game;
    expect(championRoles([bare, game([['Tina', 'Jax']])])).toEqual({});
  });

  it('only gives roles we know', () => {
    const roles = Object.values(championRoles([game(lineup('Jax', 'Vi', 'Ahri', 'Jinx', 'Nami'), lineup('Ornn', 'Sejuani', 'Azir', 'Ezreal', 'Rell'))]));
    expect(roles).toHaveLength(10);
    expect(roles.every((role) => ROLE_NAMES.includes(role))).toBe(true);
  });
});
