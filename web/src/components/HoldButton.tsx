// HoldButton.tsx - "hold to lock in": press and hold for 0.7 s to confirm.
// This stops a coach from locking a champion by a quick mis-click.
// Keyboard users press Enter or Space, which locks at once.
// With reduced motion turned on, a normal click locks at once too.

import { useRef, useState, type Ref } from 'react';

interface Props {
  label: string;
  disabled: boolean;
  instant: boolean; // true = no hold needed (reduced motion)
  onConfirm: (byKeyboard: boolean) => void;
  ref?: Ref<HTMLButtonElement>;
}

const HOLD_MS = 700;

export function HoldButton({ label, disabled, instant, onConfirm, ref }: Props) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  function start() {
    if (disabled) return;
    if (instant) return onConfirm(false);
    setHolding(true);
    timer.current = window.setTimeout(() => {
      setHolding(false);
      onConfirm(false);
    }, HOLD_MS);
  }

  function cancel() {
    window.clearTimeout(timer.current);
    setHolding(false);
  }

  return (
    <button
      ref={ref}
      className="btn btn-amber hold"
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      // e.detail === 0 means the "click" came from the keyboard, not a mouse.
      onClick={(e) => {
        if (e.detail === 0 && !disabled) onConfirm(true);
      }}
      // Holding Enter down must not lock by repeating.
      onKeyDown={(e) => {
        if (e.repeat) e.preventDefault();
      }}
      onContextMenu={(e) => e.preventDefault()} // a long press on a phone would open a menu
    >
      <span className={holding ? 'hold-fill on' : 'hold-fill'} style={{ transitionDuration: holding ? `${HOLD_MS}ms` : '150ms' }} aria-hidden="true" />
      <span className="hold-text">{holding ? 'Keep holding...' : label}</span>
    </button>
  );
}
