// hooks.ts - two small custom React hooks used by the draft room.

import { useEffect, useState } from 'react';

/**
 * true when the user asked their system for less motion
 * (the "prefers-reduced-motion" setting). Updates live if they change it.
 */
export function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange); // clean up when the component goes away
  }, []);

  return reduced;
}

/**
 * A countdown in whole seconds.
 * - Starts again from `seconds` every time `resetKey` changes (e.g. a new draft step).
 * - Only ticks while `running` is true.
 */
export function useCountdown(seconds: number, running: boolean, resetKey: string): number {
  const [left, setLeft] = useState(seconds);

  // New step -> full time again. (Adjusting state during render when a key changes
  // is the React-recommended way to "reset" state, no effect needed.)
  const [lastKey, setLastKey] = useState(resetKey);
  if (lastKey !== resetKey) {
    setLastKey(resetKey);
    setLeft(seconds);
  }

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [running]);

  return left;
}
