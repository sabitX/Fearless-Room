import { describe, expect, it } from 'vitest';
import type { GameDraft } from '../types';
import { newGameDraft } from './draft';
import { ourMainPicks, pickWarning, planSaves, playItTooNote } from './savePlan';

const champ = (champion: string, count: number, wins = 0) => ({ champion, count, wins });
const mids = [champ('Ahri', 9, 6), champ('Azir', 5, 3), champ('Orianna', 2, 1)];
const roles = { Ahri: 'Mid', Azir: 'Mid', Orianna: 'Mid', Syndra: 'Mid', Viktor: 'Mid', Taliyah: 'Mid' };
const finished = (result: 'won' | 'lost'): GameDraft => ({ ...newGameDraft('blue'), result });
/** A live game (we are blue and draft first) with these steps filled in. Step 0 = our ban, 6 = our pick, 7 = their pick. */
const live = (steps: Record<number, string> = {}): GameDraft => {
  const draft = newGameDraft('blue');
  return { ...draft, slots: draft.slots.map((s, i) => steps[i] ?? s) };
};
const mid = (series: GameDraft[], pool = mids, theirs: ReturnType<typeof champ>[] = [], length = 5) =>
  planSaves(pool, theirs, roles, series, length).roles.find((r) => r.role === 'Mid')!;

describe('planSaves', () => {
  it('saves the best pick and plays the next one when a role is short', () => {
    const row = mid([live()]);
    expect(row.save?.champion).toBe('Ahri');
    expect(row.use?.champion).toBe('Azir');
    expect(row.reason).toBe('Few choices: 3 comfort picks for up to 5 games.');
  });

  it('plays the best pick when there is a spare one', () => {
    const row = mid([live()], mids, [], 3);
    expect(row.save?.champion).toBe('Ahri'); // 3 champions for 3 games is not a spare one
    const deep = mid([live()], [...mids, champ('Syndra', 2)], [], 3);
    expect(deep.use?.champion).toBe('Ahri');
    expect(deep.save).toBeNull();
  });

  it('does not save a pick the opponent also plays', () => {
    const row = mid([live()], mids, [champ('Ahri', 2)]);
    expect(row.use?.champion).toBe('Ahri');
    expect(row.save).toBeNull();
    expect(mid([live()], mids, [champ('Ahri', 1)]).save?.champion).toBe('Ahri');
  });

  it('saves nothing in the last game or when one more loss ends the series', () => {
    const last = [finished('won'), finished('lost'), live()];
    expect(planSaves(mids, [], roles, last, 3).nothingToSave).toBe('last');
    const mustWin = [finished('lost'), finished('lost'), live()];
    expect(planSaves(mids, [], roles, mustWin, 5).nothingToSave).toBe('must-win');
    expect(mid(mustWin).use?.champion).toBe('Ahri');
    // Being one win from the title is not a reason to spend everything.
    expect(planSaves(mids, [], roles, [finished('won'), finished('won'), live()], 5).nothingToSave).toBe('');
  });

  it('counts a banned champion as left for later, but does not play it now', () => {
    const row = mid([live({ 0: 'Ahri' })]);
    expect(row.left).toBe(3);
    expect(row.use?.champion).toBe('Orianna');
    expect(row.save?.champion).toBe('Azir');
    expect(mid([live({ 0: 'Ahri', 1: 'Azir', 2: 'Orianna' })]).reason).toContain('banned this game');
  });

  it('drops champions picked by either team and shows our own pick', () => {
    expect(mid([live({ 7: 'Ahri' })]).left).toBe(2);
    const row = mid([live({ 6: 'Azir' })]);
    expect(row.picked).toBe('Azir');
    expect(row.left).toBe(2);
    const before: GameDraft = { ...live({ 6: 'Ahri', 7: 'Azir' }), result: 'won' };
    expect(mid([before, live()]).left).toBe(1);
    expect(mid([before, live()]).reason).toBe('The only comfort pick left for up to 4 games.');
  });

  it('does not count a champion picked only once as a comfort pick', () => {
    const row = mid([live()], [champ('Ahri', 9, 6), champ('Syndra', 1, 1), champ('Viktor', 1, 1)]);
    expect(row.left).toBe(1);
    expect(row.use?.champion).toBe('Ahri');
    expect(row.save).toBeNull();
    const rest = mid([live()], [champ('Syndra', 1, 1)]);
    expect(rest.use?.champion).toBe('Syndra');
    expect(rest.reason).toBe('No comfort pick is left in this role. This is the best of the rest.');
  });

  it('says when a role has no comfort pick at all', () => {
    expect(mid([live()], []).reason).toBe('No comfort pick is left in this role.');
  });
});

describe('pickWarning', () => {
  const warn = (series: GameDraft[], champion: string, pool = mids, length = 5) =>
    pickWarning(planSaves(pool, [], roles, series, length), pool, roles, champion);

  it('warns when the role runs short after the pick', () => {
    expect(warn([live()], 'Ahri')).toBe('After this pick, only 2 Mid comfort picks are left for up to 4 more games.');
    expect(warn([live()], 'Ahri', mids.slice(0, 2))).toContain('only 1 Mid comfort pick is left');
    expect(warn([live()], 'Ahri', mids.slice(0, 1))).toContain('no Mid comfort picks are left');
  });

  it('stays quiet when there is enough, nothing to save, or the pick is not from our pool', () => {
    expect(warn([live()], 'Ahri', mids, 3)).toBe('');
    expect(warn([finished('lost'), live()], 'Ahri', mids, 3)).toBe('');
    expect(warn([live()], 'Viktor')).toBe('');
  });
});

describe('planSaves when nothing can be saved', () => {
  it('leaves the row reason empty, because the panel says it once', () => {
    const mustWin = mid([finished('lost'), finished('lost'), live()]);
    expect(mustWin.use?.champion).toBe('Ahri');
    expect(mustWin.reason).toBe('');
  });
});

describe('ourMainPicks', () => {
  const tops = { Rumble: 'Top', KSante: 'Top', Jax: 'Top', Gnar: 'Top' };
  it('keeps our best two comfort picks per role that are still open', () => {
    const pool = [champ('Rumble', 3, 2), champ('Ahri', 1, 1), champ('KSante', 4, 3), champ('Jax', 2, 0), champ('Azir', 5, 3)];
    const main = ourMainPicks(pool, { ...roles, ...tops }, new Set());
    expect([...main]).toEqual([['Azir', 5], ['KSante', 4], ['Rumble', 3]]); // Jax is third at Top, Ahri was picked once
  });

  it('moves up the next one when a main pick is locked', () => {
    const pool = [champ('Rumble', 3, 2), champ('KSante', 4, 3), champ('Jax', 2, 0)];
    expect([...ourMainPicks(pool, tops, new Set(['KSante'])).keys()]).toEqual(['Rumble', 'Jax']);
  });

  it('explains the clash in one sentence', () => {
    expect(playItTooNote('Cloud9 Kia', 'Karmine Corp')).toContain('takes it from Karmine Corp for the rest of the series');
  });
});
