// BanPlan.tsx - the coach's ban priority list.
// Reorder by dragging a row, or with the up/down arrow buttons (keyboard friendly).

import { useState } from 'react';

interface Props {
  plan: string[];
  isAvailable: (champion: string) => boolean;
  onChange: (plan: string[]) => void;
  onSelect: (champion: string) => void;
  onReset: (() => void) | null; // go back to the suggested order; null when the plan already follows it
}

/** Return a new array with the item at `from` moved to `to`. */
function move(list: string[], from: number, to: number): string[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function BanPlan({ plan, isAvailable, onChange, onSelect, onReset }: Props) {
  const [dragFrom, setDragFrom] = useState(-1);
  const [dragOver, setDragOver] = useState(-1);

  function endDrag() {
    setDragFrom(-1);
    setDragOver(-1);
  }

  return (
    <section className="ban-plan" aria-label="Ban plan">
      <div className="ban-plan-head">
        <h2>Ban plan</h2>
        <span className="muted small">Drag or use the arrows to change the order. Click a name to select it.</span>
        {onReset && (
          <button className="btn btn-ghost btn-sm" onClick={onReset}>
            Use the suggested order
          </button>
        )}
      </div>
      <div className="plan-list">
      {plan.map((champ, i) => {
        const ok = isAvailable(champ);
        return (
          <div
            key={champ}
            className={['plan-row', dragFrom === i ? 'drag' : '', dragOver === i && dragFrom !== i ? 'over' : ''].join(' ')}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', champ);
              setDragFrom(i);
            }}
            onDragOver={(e) => {
              e.preventDefault(); // needed so the browser allows a drop here
              setDragOver(i);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom >= 0 && dragFrom !== i) onChange(move(plan, dragFrom, i));
              endDrag();
            }}
            onDragEnd={endDrag}
          >
            <svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true" className="grip">
              <g fill="currentColor">
                <circle cx="3" cy="4" r="1.5" /><circle cx="9" cy="4" r="1.5" />
                <circle cx="3" cy="9" r="1.5" /><circle cx="9" cy="9" r="1.5" />
                <circle cx="3" cy="14" r="1.5" /><circle cx="9" cy="14" r="1.5" />
              </g>
            </svg>
            <span className="mono muted">{i + 1}</span>
            <button className={ok ? 'plan-name' : 'plan-name gone'} onClick={() => ok && onSelect(champ)}>
              {champ}
            </button>
            <button className="icon-btn" aria-label={`Move ${champ} earlier`} disabled={i === 0} onClick={() => onChange(move(plan, i, i - 1))}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 9l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
            <button className="icon-btn" aria-label={`Move ${champ} later`} disabled={i === plan.length - 1} onClick={() => onChange(move(plan, i, i + 1))}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          </div>
        );
      })}
      </div>
      {plan.length === 0 && <p className="muted small">No ban ideas: their pool is empty in this sample.</p>}
    </section>
  );
}
