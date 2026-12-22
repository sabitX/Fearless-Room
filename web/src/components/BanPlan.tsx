// BanPlan.tsx - the coach's ban priority list, 1 to 5, and why it is in this order.
// Reorder by dragging the six-dot grip (mouse, pen or touch), or focus the grip and use the up/down arrow keys.
// While dragging, the row lifts and the others slide to make room; letting go saves the new order.

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { BanSuggestion } from '../lib/stats';
import type { TileState } from '../lib/tiles';
import { ChampionTile } from './ChampionTile';
import { Fold } from './Fold';
import { GripGlyph } from './Glyphs';

interface Props {
  plan: string[];
  lookOf: (champion: string) => { state: TileState; meta: string };
  isAvailable: (champion: string) => boolean;
  evidence: Map<string, BanSuggestion>; // the ban score parts for champions still open
  sampleText: string; // e.g. "From the last 20 games of Team B"
  ours: Map<string, number>; // our own comfort picks: a ban idea we also play
  oursNote: string; // the sentence that explains the "We play it too" tag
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

interface Drag {
  from: number;
  over: number;
  dy: number; // how far the pointer moved since the press
  step: number; // height of one row plus the gap
}

export function BanPlan({ plan, lookOf, isAvailable, evidence, sampleText, ours, oursNote, onChange, onSelect, onReset }: Props) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const startY = useRef(0);

  function grab(e: PointerEvent<HTMLButtonElement>, index: number) {
    if (e.button !== 0) return;
    const row = e.currentTarget.closest<HTMLElement>('.plan-row');
    if (!row?.parentElement) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const gap = parseFloat(getComputedStyle(row.parentElement).rowGap) || 0;
    startY.current = e.clientY;
    setDrag({ from: index, over: index, dy: 0, step: row.offsetHeight + gap });
  }

  function follow(e: PointerEvent<HTMLButtonElement>) {
    if (!drag) return;
    const dy = e.clientY - startY.current;
    const over = Math.max(0, Math.min(plan.length - 1, drag.from + Math.round(dy / drag.step)));
    setDrag({ ...drag, dy, over });
  }

  function drop() {
    if (drag && drag.over !== drag.from) onChange(move(plan, drag.from, drag.over));
    setDrag(null);
  }

  function byKeys(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : -1;
    if (to < 0 || to >= plan.length) return;
    e.preventDefault();
    onChange(move(plan, index, to));
  }

  /** Where a row sits while another one is dragged. */
  function placeOf(i: number): string | undefined {
    if (!drag) return undefined;
    if (i === drag.from) return `translateY(${drag.dy}px)`;
    if (drag.from < drag.over && i > drag.from && i <= drag.over) return `translateY(${-drag.step}px) scale(0.98)`;
    if (drag.over < drag.from && i >= drag.over && i < drag.from) return `translateY(${drag.step}px) scale(0.98)`;
    return 'scale(0.98)';
  }

  const first = plan.find((c) => evidence.has(c));
  const firstEvidence = first ? evidence.get(first) : undefined;
  const lead = first && firstEvidence ? `Spend early on ${first}: ${firstEvidence.picked}/${firstEvidence.available} when open` : '';
  const clashes = plan.filter((c) => ours.has(c) && isAvailable(c));

  return (
    <section className="ban-plan panel" aria-label="Ban plan">
      <div className="ban-plan-head">
        <h2>Ban plan</h2>
        {onReset && (
          <button className="btn btn-ghost btn-sm" onClick={onReset}>
            Use the suggested order
          </button>
        )}
      </div>
      <p id="plan-help" className="muted small fold-first">Drag the dots, or focus them and use the up and down arrow keys. Click a name to select it.</p>
      <ol className={drag ? 'plan-list is-dragging' : 'plan-list'}>
        {plan.map((champ, i) => {
          const ok = isAvailable(champ);
          const { state, meta } = lookOf(champ);
          return (
            <li key={champ} className={drag?.from === i ? 'plan-row is-lifted' : 'plan-row'} style={{ transform: placeOf(i) }}>
              <span className="plan-num mono" aria-hidden="true">{i + 1}</span>
              <ChampionTile
                name={champ}
                state={state}
                meta={ours.has(champ) && ok ? `${meta} · We play it too` : meta}
                className="plan-tile"
                aria-disabled={!ok}
                aria-label={`${i + 1}. ${champ}${ok ? ', select it' : `, ${meta === 'Ban' ? 'banned' : 'not available'}`}`}
                onClick={() => ok && onSelect(champ)}
              />
              <button
                type="button"
                className="icon-btn plan-grip"
                aria-label={`Move ${champ}, now number ${i + 1}`}
                aria-describedby="plan-help"
                onPointerDown={(e) => grab(e, i)}
                onPointerMove={follow}
                onPointerUp={drop}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => byKeys(e, i)}
              >
                <GripGlyph />
              </button>
            </li>
          );
        })}
      </ol>
      {plan.length === 0 && <p className="muted small">No ban ideas: their pool is empty in this sample.</p>}

      {clashes.length > 0 && <p className="ours-note small">{oursNote}</p>}

      {plan.length > 0 && (
        <Fold id="plan-why" className="fold-plain plan-why" headingLevel={3} title="Why this order" hint={lead}>
          <table className="plan-why-table">
            <thead>
              <tr>
                <th scope="col">Champion</th>
                <th scope="col">Picked when open</th>
                <th scope="col">Won</th>
                <th scope="col">Score /100</th>
              </tr>
            </thead>
            <tbody>
              {plan.map((champ) => {
                const ev = evidence.get(champ);
                return (
                  <tr key={champ}>
                    <th scope="row">
                      {champ}
                      {ev?.limited && <span className="limited-mark">Limited evidence</span>}
                      {ours.has(champ) && <span className="limited-mark ours-mark">We play it too</span>}
                    </th>
                    {ev ? (
                      <>
                        <td className="mono">{ev.picked}/{ev.available}</td>
                        <td className="mono">{ev.wins}</td>
                        <td className="mono">{Math.round(ev.score)}</td>
                      </>
                    ) : (
                      <td colSpan={3} className="muted">{isAvailable(champ) ? 'Not in their picks in this sample' : 'Not available now'}</td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted small">{sampleText}. A ban score ranks ban ideas; it is not a win chance.</p>
        </Fold>
      )}
    </section>
  );
}
