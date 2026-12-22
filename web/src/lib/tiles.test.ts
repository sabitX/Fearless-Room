import { describe, expect, it } from 'vitest';
import { listHint, tileLook } from './tiles';

describe('tileLook', () => {
  it('shows the role on an open tile', () => {
    expect(tileLook({ kind: 'open' }, 'Mid')).toEqual({ state: 'open', meta: 'Mid' });
    expect(tileLook({ kind: 'open' }, undefined)).toEqual({ state: 'open', meta: '' });
  });

  it('names the game that locked a champion', () => {
    expect(tileLook({ kind: 'fearless', game: 2 }, 'Top')).toEqual({ state: 'locked', meta: 'G2' });
  });

  it('gives bans and each side its own look', () => {
    expect(tileLook({ kind: 'ban' }, 'Top').state).toBe('banned');
    expect(tileLook({ kind: 'blue' }, 'Top').state).toBe('picked-blue');
    expect(tileLook({ kind: 'red' }, 'Top').state).toBe('picked-red');
  });
});

describe('listHint', () => {
  it('lists up to two names in full', () => {
    expect(listHint([])).toBe('');
    expect(listHint(['Taliyah'])).toBe('Taliyah');
    expect(listHint(['Taliyah', 'Jax'])).toBe('Taliyah · Jax');
  });

  it('counts the rest', () => {
    expect(listHint(['Taliyah', 'Jax', 'Azir', 'Vi'])).toBe('Taliyah · Jax · 2 more');
  });
});
