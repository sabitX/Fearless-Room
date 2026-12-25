// @vitest-environment jsdom
// The hold button must never lock a champion by mistake: these tests hold, let go and click it for real (real timers).

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HOLD_MS, HoldButton } from './HoldButton';

beforeAll(() => {
  // jsdom has no pointer capture; the button only needs the call to exist.
  Element.prototype.setPointerCapture ??= () => {};
});
afterEach(cleanup);

const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

function setup(disabled = false) {
  const onConfirm = vi.fn();
  render(<HoldButton label="Hold to ban Jax" question="Ban Jax?" disabled={disabled} onConfirm={onConfirm} />);
  return { onConfirm, button: screen.getByRole('button', { name: /Hold to ban Jax/ }) };
}

describe('HoldButton', () => {
  it('does not lock on a quick press', async () => {
    const { onConfirm, button } = setup();
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    await wait(150);
    fireEvent.pointerUp(button, { button: 0, pointerId: 1 });
    await wait(HOLD_MS + 100);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('locks once after a full hold', async () => {
    const { onConfirm, button } = setup();
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    await wait(HOLD_MS + 150);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(false);
    await wait(HOLD_MS + 100); // still holding: no second lock
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('locks after a full hold even when the browser draws no frames', async () => {
    const frames = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    const { onConfirm, button } = setup();
    fireEvent.keyDown(button, { key: 'Enter' });
    await wait(HOLD_MS + 150);
    frames.mockRestore();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('does not lock when the browser cancels the touch', async () => {
    const { onConfirm, button } = setup();
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    await wait(200);
    fireEvent.pointerCancel(button, { pointerId: 1 });
    await wait(HOLD_MS);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('locks with a held Enter key, not a short one', async () => {
    const { onConfirm, button } = setup();
    fireEvent.keyDown(button, { key: 'Enter' });
    await wait(150);
    fireEvent.keyUp(button, { key: 'Enter' });
    await wait(HOLD_MS);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.keyDown(button, { key: 'Enter' });
    await wait(HOLD_MS + 150);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(true);
  });

  it('asks first when a screen reader sends a plain click', () => {
    const { onConfirm, button } = setup();
    fireEvent.click(button); // detail 0: no real mouse press behind it
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('does nothing while switched off', async () => {
    const { onConfirm, button } = setup(true);
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    fireEvent.click(button);
    await wait(HOLD_MS + 100);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
  });
});
