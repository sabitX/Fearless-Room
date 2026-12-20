// HoldButton.tsx - "hold to lock in": press and hold for 0.7 s to confirm.
// This stops a coach from locking a champion by a quick mis-click.
// Keyboard users press Enter or Space, which locks at once.
// With reduced motion turned on, a normal click locks at once too.

import { useRef, useState } from 'react';

interface Props {
  label: string;
  disabled: boolean;
  instant: boolean; // true = no hold needed (reduced motion)
  onConfirm: () => void;
}

const HOLD_MS = 700;

export function HoldButton({ label, disabled, instant, onConfirm }: Props) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  function start() {
    if (disabled) return;
    if (instant) return onConfirm();
    setHolding(true);
    timer.current = window.setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, HOLD_MS);
  }

  function cancel() {
    window.clearTimeout(timer.current);
    setHolding(false);
  }

  return (
    <button
      className="btn btn-amber hold"
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      // e.detail === 0 means the "click" came from the keyboard, not a mouse.
      onClick={(e) => {
        if (e.detail === 0 && !disabled) onConfirm();
      }}
    >
      <span className={holding ? 'hold-fill on' : 'hold-fill'} style={{ transitionDuration: holding ? `${HOLD_MS}ms` : '150ms' }} aria-hidden="true" />
      <span className="hold-text">{holding ? 'Keep holding...' : label}</span>
    </button>
  );
}
