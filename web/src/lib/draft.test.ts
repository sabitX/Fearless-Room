import { describe, expect, it } from 'vitest';
import { canShowBanSuggestions, newGameDraft } from './draft';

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