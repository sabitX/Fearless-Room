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

/** Written in a ban slot when a team did not ban in time. It is not a champion, so it locks nothing. */
export const NO_BAN = 'No ban';

export interface DraftStep {
  side: Side;
  type: 'ban' | 'pick';
}

/**
 * Who does what at each of the 20 steps, written as a short code:
 * B/R = blue/red side, b/p = ban/pick. This is the order when blue drafts first;
 * when red drafts first, the two sides trade places.
 */
const ORDER_CODE = 'Bb Rb Bb Rb Bb Rb Bp Rp Rp Bp Bp Rp Rb Bb Rb Bb Rp Bp Bp Rp';

const BLUE_FIRST: DraftStep[] = ORDER_CODE.split(' ').map((code) => ({
  side: code[0] === 'B' ? 'blue' : 'red',
  type: code[1] === 'b' ? 'ban' : 'pick',
}));

export function otherSide(side: Side): Side {
  return side === 'blue' ? 'red' : 'blue';
}

const RED_FIRST: DraftStep[] = BLUE_FIRST.map((s) => ({ ...s, side: otherSide(s.side) }));

/** The 20 steps, for a game where this side drafts first. */
export function draftOrder(firstSide: Side): DraftStep[] {
  return firstSide === 'blue' ? BLUE_FIRST : RED_FIRST;
}

/** Ban or pick? The same for both sides, so it does not matter who drafts first. */
export function stepType(index: number): DraftStep['type'] {
  return BLUE_FIRST[index].type;
}

/** A readable name for a step (0-based index), e.g. "Blue ban 2" or "Red pick 4". */
export function stepName(index: number, firstSide: Side): string {
  const order = draftOrder(firstSide);
  const step = order[index];
  // Count how many steps of the same side and type happened up to this one.
  const number = order.slice(0, index + 1).filter((s) => s.side === step.side && s.type === step.type).length;
  return `${step.side === 'blue' ? 'Blue' : 'Red'} ${step.type} ${number}`;
}

/** A fresh, empty game for the draft room. */
export function newGameDraft(ourSide: Side, firstSide: Side = 'blue'): GameDraft {
  return { slots: Array(20).fill(null), ourSide, firstSide, result: null };
}

/**
 * The step that Undo goes back to: the last one drafted, or -1 when there is none.
 * Steps of skipSide do not count (in practice, the computer drafts those).
 */
export function undoStep(draft: GameDraft, skipSide: Side | null): number {
  const order = draftOrder(draft.firstSide);
  return draft.slots.findLastIndex((champion, i) => champion !== null && order[i].side !== skipSide);
}

/** Whether anything has been drafted yet, so we know when to ask before clearing it. */
export function hasProgress(series: GameDraft[]): boolean {
  return series.some((game) => game.result !== null || game.slots.some((s) => s !== null));
}

/** Whether this game exists and every earlier game in the series has finished. */
export function canShowBanSuggestions(series: GameDraft[], gameIndex: number): boolean {
  return gameIndex < series.length && series.slice(0, gameIndex).every((game) => game.result !== null);
}
