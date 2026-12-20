import { describe, expect, it } from 'vitest';
import type { DraftAction, Game } from '../types';
import { draftOrder, newGameDraft } from './draft';
import { draftHabits, filledRoles, guessStep, nextStepOf, practiceChoice } from './predict';

// Steps (0-based, blue first): blue bans 0 2 4, picks 6 9 10, bans 13 15, picks 17 18.
const roles: Record<string, string> = { Ahri: 'Mid', Azir: 'Mid', Vi: 'Jungle', Sejuani: 'Jungle', Gnar: 'Top' };

/** A full game where every step is a filler champion, except the ones given. Teams: A = blue, B = red. */
function game(n: number, steps: Record<number, string>, seriesId = `s${n}`, gameNumber = 1): Game {
  const actions = draftOrder('blue').map((s, i): DraftAction => ({
    seq: i + 1,
    type: s.type,
    team: s.side === 'blue' ? 'A' : 'B',
    champion: steps[i] ?? `filler-${n}-${i}`,
  }));
  return {
    seriesId, event: '', date: `2026-01-${String(n).padStart(2, '0')}`, format: 'best-of-5', gameNumber, patch: '1',
    blue: 'A', red: 'B', winner: 'A', blueLineup: [], redLineup: [], actions,
  };
}
const habitsOf = (games: Game[]) => draftHabits(games, 'A', 'B', 20, roles);
const draft = (steps: Record<number, string> = {}) => {
  const d = newGameDraft('red');
  return { ...d, slots: d.slots.map((s, i) => steps[i] ?? s) };
};
const none = new Set<string>();

describe('draftHabits', () => {
  it('counts a chance only when the champion was open', () => {
    const habits = habitsOf([
      game(1, { 6: 'Vi' }),
      game(2, { 1: 'Vi' }), // banned by B: no chance
      game(3, { 7: 'Vi' }), // picked by B: no chance
      game(4, {}), // open, not taken
    ]);
    expect(habits.team[1].get('Vi')).toMatchObject({ taken: 1, chances: 2 });
  });

  it('counts no chance when Fearless had locked the champion', () => {
    const habits = habitsOf([game(1, { 6: 'Vi' }, 'same', 1), game(2, {}, 'same', 2)]);
    expect(habits.team[1].get('Vi')).toMatchObject({ taken: 1, chances: 1 });
  });

  it('counts no chance when the role was already filled', () => {
    const habits = habitsOf([game(1, { 6: 'Ahri' }), game(2, { 17: 'Azir' })]);
    expect(habits.team[3].get('Azir')).toMatchObject({ taken: 1, chances: 1 }); // game 1 already had Ahri as Mid
  });

  it('keeps the parts of the draft apart', () => {
    const habits = habitsOf([game(1, { 6: 'Vi', 17: 'Gnar' })]);
    expect(habits.team[1].get('Gnar')).toMatchObject({ taken: 0 });
    expect(habits.team[3].get('Gnar')).toMatchObject({ taken: 1 });
  });
});

describe('guessStep', () => {
  const games = [1, 2, 3, 4, 5].map((n) => game(n, { 0: 'Gnar', 6: 'Vi', 9: n > 2 ? 'Ahri' : 'Azir' }));
  const habits = habitsOf(games);

  it('puts the most common choice first and gives the evidence', () => {
    const [first] = guessStep(habits, draft(), 6, roles, none);
    expect(first).toMatchObject({ champion: 'Vi', taken: 5, chances: 5 });
    expect(first.reason).toBe('Picked in 5 of 5 chances at this point of the draft.');
    expect(guessStep(habits, draft(), 0, roles, none)[0].champion).toBe('Gnar');
  });

  it('skips champions that are gone', () => {
    expect(guessStep(habits, draft(), 6, roles, new Set(['Vi']))[0].champion).toBe('Ahri');
  });

  it('moves a champion down when its role is filled', () => {
    const drafted = { ...newGameDraft('red'), slots: draft({ 6: 'Sejuani' }).slots };
    const names = guessStep(habits, drafted, 9, roles, new Set(['Sejuani'])).map((g) => g.champion);
    expect(names[0]).toBe('Ahri');
    expect(names).not.toContain('Vi');
  });

  it('gives nothing when there are no games', () => {
    expect(guessStep(draftHabits([], 'A', 'B', 20, roles), draft(), 6, roles, none)).toEqual([]);
  });
});

describe('filledRoles and nextStepOf', () => {
  it('reads the picks of one side only', () => {
    const d = draft({ 0: 'Gnar', 6: 'Vi', 7: 'Ahri' });
    expect([...filledRoles(d, 'blue', roles)]).toEqual(['Jungle']);
    expect([...filledRoles(d, 'red', roles)]).toEqual(['Mid']);
  });

  it('finds the next step of a side', () => {
    expect(nextStepOf(draft(), 'red')).toBe(1);
    expect(nextStepOf({ ...draft(), slots: Array(20).fill('x') }, 'blue')).toBe(-1);
  });
});

describe('practiceChoice', () => {
  const games = [1, 2, 3, 4].map((n) => game(n, { 6: n > 1 ? 'Vi' : 'Sejuani', 9: 'Ahri' }));
  const habits = habitsOf(games);
  const open = Object.keys(roles);

  it('takes the best guess for a low number and can take another for a high one', () => {
    expect(practiceChoice(habits, draft(), 6, roles, open, none, 0)).toBe('Ahri');
    expect(practiceChoice(habits, draft(), 6, roles, open, none, 0.999)).not.toBe('Ahri');
  });

  it('never picks a role twice, and never a champion that is gone', () => {
    const d = draft({ 6: 'Vi' });
    for (let r = 0; r < 1; r += 0.05) {
      const choice = practiceChoice(habits, d, 9, roles, open, new Set(['Vi', 'Ahri']), r);
      expect(['Vi', 'Ahri', 'Sejuani']).not.toContain(choice);
    }
  });

  it('still finds a champion without any games', () => {
    const empty = draftHabits([], 'A', 'B', 20, roles);
    expect(practiceChoice(empty, draft(), 6, roles, open, none, 0.5)).toBe('Ahri');
    expect(practiceChoice(empty, draft(), 6, roles, open, new Set(open), 0.5)).toBeNull();
  });
});
