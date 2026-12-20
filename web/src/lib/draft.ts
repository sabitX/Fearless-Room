// draft.ts - small helpers about the professional draft order.
//
// A pro League of Legends draft has 20 steps in four phases:
//   steps  1-6  : Ban phase 1  (3 bans per team)
//   steps  7-12 : Pick phase 1 (3 picks per team)
//   steps 13-16 : Ban phase 2  (2 bans per team)
//   steps 17-20 : Pick phase 2 (2 picks per team)

export type Phase = 'Ban phase 1' | 'Pick phase 1' | 'Ban phase 2' | 'Pick phase 2';

export const PHASES: Phase[] = ['Ban phase 1', 'Pick phase 1', 'Ban phase 2', 'Pick phase 2'];

/** Which phase a draft step (1..20) belongs to. */
export function phaseOf(seq: number): Phase {
  if (seq <= 6) return 'Ban phase 1';
  if (seq <= 12) return 'Pick phase 1';
  if (seq <= 16) return 'Ban phase 2';
  return 'Pick phase 2';
}
