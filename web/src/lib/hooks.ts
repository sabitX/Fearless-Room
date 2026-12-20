// hooks.ts - small custom React hooks.

import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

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

/**
 * The open tab, kept in the address bar (#planner). A refresh stays on the same tab,
 * and the browser's Back button goes to the previous tab instead of leaving the app.
 */
export function useHashTab<T extends string>(tabs: readonly T[], fallback: T): [T, (tab: T) => void] {
  const read = () => tabs.find((t) => `#${t}` === window.location.hash) ?? fallback;
  const [tab, setTab] = useState<T>(read);

  useEffect(() => {
    const onChange = () => setTab(tabs.find((t) => `#${t}` === window.location.hash) ?? fallback);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [tabs, fallback]);

  function open(next: T) {
    setTab(next);
    if (read() !== next) window.location.hash = next;
  }
  return [tab, open];
}

/** True from the moment the element first comes into view, so an animation can play once. */
export function useSeen(ref: RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || seen) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.3 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, seen]);
  return seen;
}
