// @vitest-environment jsdom
// The ban plan can be reordered by dragging the grip or with the arrow keys, and it shows the numbers behind the order.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { BanSuggestion } from '../lib/stats';
import { BanPlan } from './BanPlan';

const PLAN = ['Taliyah', 'Jax', 'Azir', 'Vi', 'Ornn'];
const ROW_HEIGHT = 40;

beforeAll(() => {
  Element.prototype.setPointerCapture ??= () => {};
  // jsdom does no layout: give every row a height, so a drag can be measured in rows.
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => ROW_HEIGHT });
});
afterEach(cleanup);

const taliyah: BanSuggestion = {
  champion: 'Taliyah', picked: 4, wins: 3, available: 7, openInRole: 3,
  pickRate: 0.5, winRate: 0.6, roleShare: 0.4, limited: false, score: 41, reason: '',
};

function setup() {
  const onChange = vi.fn();
  const onSelect = vi.fn();
  render(
    <BanPlan
      plan={PLAN}
      lookOf={() => ({ state: 'open', meta: '' })}
      isAvailable={() => true}
      evidence={new Map([['Taliyah', taliyah]])}
      sampleText="From the last 7 games of Team B"
      ours={new Map([['Jax', 3]])}
      oursNote="We play it too: test note."
      onChange={onChange}
      onSelect={onSelect}
      onReset={null}
    />,
  );
  return { onChange, onSelect };
}

describe('BanPlan', () => {
  it('moves a champion down two rows when its grip is dragged', () => {
    const { onChange } = setup();
    const grip = screen.getByRole('button', { name: 'Move Taliyah, now number 1' });
    fireEvent.pointerDown(grip, { button: 0, pointerId: 1, clientY: 100 });
    fireEvent.pointerMove(grip, { pointerId: 1, clientY: 100 + 2 * ROW_HEIGHT + 5 });
    fireEvent.pointerUp(grip, { pointerId: 1, clientY: 100 + 2 * ROW_HEIGHT + 5 });
    expect(onChange).toHaveBeenCalledWith(['Jax', 'Azir', 'Taliyah', 'Vi', 'Ornn']);
  });

  it('keeps the order when a drag ends where it started', () => {
    const { onChange } = setup();
    const grip = screen.getByRole('button', { name: 'Move Jax, now number 2' });
    fireEvent.pointerDown(grip, { button: 0, pointerId: 1, clientY: 100 });
    fireEvent.pointerMove(grip, { pointerId: 1, clientY: 110 });
    fireEvent.pointerUp(grip, { pointerId: 1, clientY: 110 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves a champion with the arrow keys', () => {
    const { onChange } = setup();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Move Jax, now number 2' }), { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(['Jax', 'Taliyah', 'Azir', 'Vi', 'Ornn']);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Move Ornn, now number 5' }), { key: 'ArrowDown' });
    expect(onChange).toHaveBeenCalledTimes(1); // the last one cannot go lower
  });

  it('selects a champion when its name is clicked', () => {
    const { onSelect } = setup();
    fireEvent.click(screen.getByRole('button', { name: /^3\. Azir/ }));
    expect(onSelect).toHaveBeenCalledWith('Azir');
  });

  it('shows the counts behind the order, with the sample', () => {
    setup();
    expect(screen.getByText(/Spend early on/).textContent).toBe('Spend early on Taliyah: 4/7 when open');
    const row = screen.getByRole('row', { name: /Taliyah/ });
    expect(within(row).getByText('41')).toBeTruthy();
    expect(screen.getByText(/From the last 7 games of Team B/)).toBeTruthy();
  });

  it('marks a ban idea that is also one of our comfort picks, and explains it once', () => {
    setup();
    expect(within(screen.getByRole('row', { name: /Jax/ })).getByText('We play it too')).toBeTruthy();
    expect(screen.queryByRole('row', { name: /Taliyah.*We play it too/ })).toBeNull();
    expect(screen.getAllByText('We play it too: test note.')).toHaveLength(1);
  });
});
