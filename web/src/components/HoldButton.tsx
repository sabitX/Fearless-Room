// HoldButton.tsx - "hold to confirm": press and hold for 0.7 s to lock in a ban or pick.
// A quick click never locks, so a mis-click cannot cost a champion.
//   - Mouse, pen or touch: press to start; letting go early, or the browser cancelling the touch, stops it.
//   - Keyboard: hold Enter or Space; letting go early stops it.
// A ring (CSS conic-gradient) fills while holding. It is set straight on the element, so the
// page does not re-render 60 times a second. One hold = one lock: a second one needs a new press.
// Screen readers (NVDA, JAWS in browse mode) turn Enter into a plain click, which cannot be held.
// Such a click opens a small "Ban Jax? Confirm / Cancel" box instead, so they can still lock, in two steps.

import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react';

interface Props {
  label: string;
  question: string; // for the confirm box, e.g. Ban Jax?
  disabled: boolean;
  onConfirm: (byKeyboard: boolean) => void;
  ref?: Ref<HTMLButtonElement>;
}

export const HOLD_MS = 700;

export function HoldButton({ label, question, disabled, onConfirm, ref }: Props) {
  const [asking, setAsking] = useState(false);
  const [askedFor, setAskedFor] = useState(question);
  if (askedFor !== question) {
    // A different champion or step: close the box (state adjusted during render, no effect needed).
    setAskedFor(question);
    setAsking(false);
  }
  const buttonRef = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => buttonRef.current!, []);
  const ringRef = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  const timer = useRef(0);
  const holding = useRef<null | 'pointer' | 'key'>(null);
  const fired = useRef(false); // locked during this press: wait for the release
  const confirmRef = useRef(onConfirm);
  useEffect(() => {
    confirmRef.current = onConfirm;
  });

  function setProgress(p: number) {
    const ring = ringRef.current;
    if (!ring) return;
    ring.style.setProperty('--p', String(p));
    ring.parentElement?.classList.toggle('is-holding', p > 0);
  }

  function start(by: 'pointer' | 'key') {
    if (disabled || holding.current || fired.current) return;
    holding.current = by;
    const began = performance.now();
    // One clock for start and progress (the frame's own timestamp can come from a different clock).
    const tick = () => {
      setProgress(Math.min(1, (performance.now() - began) / HOLD_MS));
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    // A timer locks, not the drawing: a busy browser may draw no frames for a while.
    timer.current = window.setTimeout(() => {
      cancelAnimationFrame(frame.current);
      fired.current = true;
      holding.current = null;
      setProgress(0);
      confirmRef.current(by === 'key');
    }, HOLD_MS);
  }

  /** Let go: stop a hold that has not finished, and allow the next press. */
  function release() {
    clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
    holding.current = null;
    fired.current = false;
    setProgress(0);
  }

  useEffect(() => () => {
    clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
  }, []);
  // Switched off mid-hold (the champion was taken): stop.
  useEffect(() => {
    if (disabled) release();
  }, [disabled]);

  const isHoldKey = (e: KeyboardEvent) => e.key === 'Enter' || e.key === ' ';

  function cancelConfirmation() {
    setAsking(false);
    buttonRef.current?.focus();
  }

  return (
    <>
    <button
      ref={buttonRef}
      type="button"
      className="btn btn-amber hold"
      disabled={disabled}
      aria-describedby="hold-help"
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId); // keep the hold even if the finger drifts a little
        start('pointer');
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={() => holding.current === 'pointer' && release()}
      onKeyDown={(e) => {
        if (!isHoldKey(e)) return;
        e.preventDefault(); // no click from the key: only the hold locks
        if (!e.repeat) start('key');
      }}
      onKeyUp={(e) => {
        if (!isHoldKey(e)) return;
        e.preventDefault();
        release();
      }}
      onBlur={release}
      // A click with no mouse press behind it (detail 0) comes from a screen reader or another tool, not a hold.
      onClick={(e) => {
        if (e.detail === 0 && !disabled) setAsking(true);
      }}
      onContextMenu={(e) => e.preventDefault()} // a long press on a phone would open a menu
    >
      <span ref={ringRef} className="hold-ring" aria-hidden="true" />
      <span className="hold-text">{label}</span>
      <span id="hold-help" className="sr-only">Press and hold, with the mouse or the Enter key, to confirm.</span>
    </button>
    {asking && !disabled && (
      <span
        className="hold-confirm"
        role="group"
        aria-label={question}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          e.stopPropagation();
          cancelConfirmation();
        }}
      >
        <span className="hold-confirm-q">{question}</span>
        <button
          type="button"
          className="btn btn-amber btn-sm"
          autoFocus
          onClick={() => {
            setAsking(false);
            onConfirm(true);
          }}
        >
          Confirm
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={cancelConfirmation}>Cancel</button>
      </span>
    )}
    </>
  );
}
