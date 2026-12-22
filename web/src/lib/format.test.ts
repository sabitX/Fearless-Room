import { describe, expect, it } from 'vitest';
import { formatDate, formatRange } from './format';

describe('formatDate', () => {
  it('writes a date the short, readable way', () => {
    expect(formatDate('2026-10-03')).toBe('3 Oct 2026');
    expect(formatDate('2025-01-15T12:00:00Z')).toBe('15 Jan 2025');
  });

  it('leaves text that is not a date alone', () => {
    expect(formatDate('')).toBe('');
    expect(formatDate('soon')).toBe('soon');
  });
});

describe('formatRange', () => {
  it('says a shared year once', () => {
    expect(formatRange('2026-05-10', '2026-06-07')).toBe('10 May to 7 Jun 2026');
    expect(formatRange('2025-09-26', '2026-06-07')).toBe('26 Sep 2025 to 7 Jun 2026');
    expect(formatRange('2026-06-07', '2026-06-07')).toBe('7 Jun 2026');
  });
});
