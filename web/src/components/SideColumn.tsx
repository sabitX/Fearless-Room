// SideColumn.tsx - one side of the draft (blue or red): its 5 bans and 5 picks,
// with how many champions the team still has open in each role.

import { draftOrder, type Side } from '../lib/draft';
import { LOW_POOL, type RolePool } from '../lib/stats';

interface Props {
  side: Side;
  teamName: string;
  firstSide: Side; // which side drafts first in this game
  pools: RolePool[]; // the team's champion pool, split by role
  slots: (string | null)[]; // all 20 slots of the live game
  currentStep: number; // index of the step being drafted now (20 = done)
  poppedStep: number; // the step that was locked last, gets a small "pop" animation
}

export function SideColumn({ side, teamName, firstSide, pools, slots, currentStep, poppedStep }: Props) {
  // The step numbers (0-19) that belong to this side, split into bans and picks.
  const steps = draftOrder(firstSide).map((s, i) => ({ ...s, i })).filter((s) => s.side === side);
  const bans = steps.filter((s) => s.type === 'ban');
  const picks = steps.filter((s) => s.type === 'pick');

  // CSS classes for one slot: empty, active (being drafted now), filled, and "pop" right after locking.
  const slotClass = (i: number, base: string) =>
    [base, i === currentStep ? 'is-active' : slots[i] ? 'is-filled' : 'is-empty', i === poppedStep ? 'pop' : ''].join(' ');

  return (
    <section className={`panel side-col side-${side}`} aria-label={`${side} side draft`}>
      <div className="side-team">{teamName}</div>
      <div className="label">Still open by role</div>
      <ul className="role-counts">
        {pools.map((r) => (
          <li
            key={r.role}
            className={r.open.length <= LOW_POOL ? 'low' : ''}
            title={`${r.role}: ${r.open.length} of ${r.total} open${r.open.length > 0 ? ` (${r.open.join(', ')})` : ''}`}
          >
            <b className="mono">{r.open.length}</b> {r.role === 'Support' ? 'Supp' : r.role === 'Jungle' ? 'Jgl' : r.role}
          </li>
        ))}
      </ul>
      <div className="label">Bans</div>
      <div className="ban-row">
        {bans.map((s) => (
          <div key={s.i} className={slotClass(s.i, 'ban-slot')}>
            {slots[s.i] ?? (s.i === currentStep ? 'Now' : '-')}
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
