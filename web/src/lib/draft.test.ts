import { describe, expect, it } from 'vitest';
import { canShowBanSuggestions, draftOrder, hasProgress, newGameDraft, stepName, stepType, undoStep } from './draft';

describe('canShowBanSuggestions', () => {
  it('allows existing games only after every earlier game finishes', () => {
    const unfinished = newGameDraft('blue');
    const finished = { ...newGameDraft('blue'), result: 'won' as const };

    expect(canShowBanSuggestions([unfinished], 0)).toBe(true);
    expect(canShowBanSuggestions([finished], 1)).toBe(false);
    expect(canShowBanSuggestions([finished, unfinished], 1)).toBe(true);
    expect(canShowBanSuggestions([finished, unfinished], 2)).toBe(false);
    expect(canShowBanSuggestions([finished, finished, unfinished], 2)).toBe(true);
  });
});

describe('who drafts first', () => {
  it('swaps only the sides when red drafts first', () => {
    const blueFirst = draftOrder('blue');
    const redFirst = draftOrder('red');
    expect(redFirst).toHaveLength(20);
    redFirst.forEach((s, i) => {
      expect(s.side).not.toBe(blueFirst[i].side);
      expect(s.type).toBe(blueFirst[i].type);
      expect(stepType(i)).toBe(s.type);
    });
    for (const side of ['blue', 'red'] as const) {
      expect(redFirst.filter((s) => s.side === side && s.type === 'ban')).toHaveLength(5);
      expect(redFirst.filter((s) => s.side === side && s.type === 'pick')).toHaveLength(5);
    }
  });

  it('names the steps for the side that acts', () => {
    expect([stepName(0, 'blue'), stepName(0, 'red')]).toEqual(['Blue ban 1', 'Red ban 1']);
    expect([stepName(6, 'red'), stepName(7, 'red')]).toEqual(['Red pick 1', 'Blue pick 1']);
  });
});

describe('hasProgress', () => {
  it('is true after the first ban or a finished game', () => {
    const empty = newGameDraft('blue');
    expect(hasProgress([empty])).toBe(false);
    expect(hasProgress([{ ...empty, slots: ['Vi', ...empty.slots.slice(1)] }])).toBe(true);
    expect(hasProgress([{ ...empty, result: 'won' }, empty])).toBe(true);
  });
});

describe('undoStep', () => {
  it('goes to the last step, or to our own last step in practice', () => {
    const empty = newGameDraft('blue');
    const draft = { ...empty, slots: empty.slots.map((s, i) => (i < 4 ? `c${i}` : s)) };
    expect(undoStep(empty, null)).toBe(-1);
    expect(undoStep(draft, null)).toBe(3);
    expect(undoStep(draft, 'red')).toBe(2);
    expect(undoStep({ ...newGameDraft('blue', 'red'), slots: ['c0', ...empty.slots.slice(1)] }, 'red')).toBe(-1);
  });
});
