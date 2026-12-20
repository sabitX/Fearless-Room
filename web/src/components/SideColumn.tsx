// SideColumn.tsx - one side of the draft (blue or red): its 5 bans and 5 picks.

import { DRAFT_ORDER, type Side } from '../lib/draft';

interface Props {
  side: Side;
  teamName: string;
  slots: (string | null)[]; // all 20 slots of the live game
  currentStep: number; // index of the step being drafted now (20 = done)
  poppedStep: number; // the step that was locked last, gets a small "pop" animation
}

export function SideColumn({ side, teamName, slots, currentStep, poppedStep }: Props) {
  // The step numbers (0-19) that belong to this side, split into bans and picks.
  const steps = DRAFT_ORDER.map((s, i) => ({ ...s, i })).filter((s) => s.side === side);
  const bans = steps.filter((s) => s.type === 'ban');
  const picks = steps.filter((s) => s.type === 'pick');

  // CSS classes for one slot: empty, active (being drafted now), filled, and "pop" right after locking.
  const slotClass = (i: number, base: string) =>
    [base, i === currentStep ? 'is-active' : slots[i] ? 'is-filled' : 'is-empty', i === poppedStep ? 'pop' : ''].join(' ');

  return (
    <section className={`panel side-col side-${side}`} aria-label={`${side} side draft`}>
      <div className="side-team">{teamName}</div>
      <div className="label">Bans</div>
      <div className="ban-row">
        {bans.map((s) => (
          <div key={s.i} className={slotClass(s.i, 'ban-slot')} title={slots[s.i] ?? ''}>
            {slots[s.i] ? slots[s.i]!.slice(0, 5) : s.i === currentStep ? 'Now' : '-'}
          </div>
        ))}
      </div>
      <div className="label">Picks</div>
      {picks.map((s, n) => (
        <div key={s.i} className={slotClass(s.i, 'pick-slot')}>
          <span className="mono muted">P{n + 1}</span>
          <span className="pick-name">{slots[s.i] ?? (s.i === currentStep ? 'Picking now' : 'Empty')}</span>
        </div>
      ))}
    </section>
  );
}
