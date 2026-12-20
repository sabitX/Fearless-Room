// draft.ts - small helpers about the professional draft order.
//
// A pro League of Legends draft has 20 steps in four phases:
//   steps  1-6  : Ban phase 1  (3 bans per team)
//   steps  7-12 : Pick phase 1 (3 picks per team)
//   steps 13-16 : Ban phase 2  (2 bans per team)
//   steps 17-20 : Pick phase 2 (2 picks per team)

import type { GameDraft } from '../types';

export type Side = 'blue' | 'red';
export type Phase = 'Ban phase 1' | 'Pick phase 1' | 'Ban phase 2' | 'Pick phase 2';

export const PHASES: Phase[] = ['Ban phase 1', 'Pick phase 1', 'Ban phase 2', 'Pick phase 2'];

/** Which phase a draft step (1..20) belongs to. */
export function phaseOf(seq: number): Phase {
  if (seq <= 6) return 'Ban phase 1';
  if (seq <= 12) return 'Pick phase 1';
  if (seq <= 16) return 'Ban phase 2';
  return 'Pick phase 2';
}

export interface DraftStep {
  side: Side;
  type: 'ban' | 'pick';
}

/**
 * Who does what at each of the 20 steps, written as a short code:
 * B/R = blue/red side, b/p = ban/pick. Same order as the real drafts in the data.
 */
const ORDER_CODE = 'Bb Rb Bb Rb Bb Rb Bp Rp Rp Bp Bp Rp Rb Bb Rb Bb Rp Bp Bp Rp';

export const DRAFT_ORDER: DraftStep[] = ORDER_CODE.split(' ').map((code) => ({
  side: code[0] === 'B' ? 'blue' : 'red',
  type: code[1] === 'b' ? 'ban' : 'pick',
}));

/** A readable name for a step (0-based index), e.g. "Blue ban 2" or "Red pick 4". */
export function stepName(index: number): string {
  const step = DRAFT_ORDER[index];
  // Count how many steps of the same side and type happened up to this one.
  const number = DRAFT_ORDER.slice(0, index + 1).filter((s) => s.side === step.side && s.type === step.type).length;
  return `${step.side === 'blue' ? 'Blue' : 'Red'} ${step.type} ${number}`;
}

/** A fresh, empty game for the draft room. */
export function newGameDraft(ourSide: Side): GameDraft {
  return { slots: Array(20).fill(null), ourSide, result: null };
}

/** Whether this game exists and every earlier game in the series has finished. */
export function canShowBanSuggestions(series: GameDraft[], gameIndex: number): boolean {
  return gameIndex < series.length && series.slice(0, gameIndex).every((game) => game.result !== null);
}
