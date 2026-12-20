// LockBar.tsx - the bar that stays at the bottom of the screen while drafting:
// what is being decided, the hold-to-lock button, undo, and who won once the draft is done.
// It never scrolls away, so on a phone the champion and the lock button are always together.

import type { Ref } from 'react';
import type { Side } from '../lib/draft';
import { HoldButton } from './HoldButton';

interface Props {
  step: { name: string; side: Side; type: 'ban' | 'pick' } | null; // null = all 20 steps are done
  selected: string | null;
  selectedRole: string;
  warning: string; // what this pick costs later in the series, '' when nothing
  waitingFor: string; // practice: the computer is choosing for this team, '' when it is not
  myTeam: string;
  opponent: string;
  seriesResult: string; // '' while the series is still going
  reducedMotion: boolean;
  undoLabel: string;
  canUndo: boolean;
  holdRef: Ref<HTMLButtonElement>;
  onLock: (byKeyboard: boolean) => void;
  onUndo: () => void;
  onFinish: (result: 'won' | 'lost') => void;
  onNewSeries: () => void;
}

export function LockBar(props: Props) {
  const { step, selected, selectedRole, myTeam, opponent, seriesResult } = props;
  const verb = step?.type === 'ban' ? 'ban' : 'lock';

  return (
    <div className="lock-bar" role="region" aria-label="Current decision">
      <div className="lock-what">
        {step && <div className={`small c-${step.side}`}>{step.name}</div>}
        {step && <div className={selected ? 'lock-name' : 'lock-name muted'}>{selected ?? (props.waitingFor ? `${props.waitingFor} are choosing` : 'Choose a champion')}</div>}
        {step && selected && <div className="muted small lock-role">{selectedRole}</div>}
        <div className="c-amber small lock-warning" role="status">{props.warning}</div>
        {!step && <div className="lock-name">{seriesResult || 'Who won this game?'}</div>}
      </div>

      {step && (
        <HoldButton
          ref={props.holdRef}
          label={props.waitingFor ? 'Wait for your turn' : selected ? `Hold to ${verb} ${selected}` : `Hold to ${verb}`}
          disabled={!selected || props.waitingFor !== ''}
          instant={props.reducedMotion}
          onConfirm={props.onLock}
        />
      )}
      {!step && !seriesResult && (
        <div className="finish">
          <button className="btn btn-light" onClick={() => props.onFinish('won')}>{myTeam} won</button>
          <button className="btn btn-light" onClick={() => props.onFinish('lost')}>{opponent} won</button>
        </div>
      )}
      {seriesResult && <button className="btn btn-amber" onClick={props.onNewSeries}>New series</button>}

      <button className="btn btn-ghost lock-undo" disabled={!props.canUndo} onClick={props.onUndo} aria-label={props.undoLabel}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3L2 7l4 4M2 7h8a4 4 0 010 8H8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span className="wide-only">{props.undoLabel}</span>
      </button>
    </div>
  );
}
