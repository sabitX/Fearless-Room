// LockBar.tsx - the action bar at the bottom of the screen while drafting:
// left, the step being decided; middle, the hold-to-confirm button; right, undo with the last action.
// When the 20 steps are done, the middle asks who won. It never scrolls away while drafting.

import type { Ref } from 'react';
import { NO_BAN, otherSide, type Side } from '../lib/draft';
import { HoldButton } from './HoldButton';
import { UndoGlyph } from './Glyphs';

interface Props {
  step: { name: string; side: Side; type: 'ban' | 'pick'; phase: string } | null; // null = all 20 steps are done
  selected: string | null;
  selectedRole: string;
  warning: string; // what this pick costs later in the series, '' when nothing
  waitingFor: string; // practice: the computer is choosing for this team, '' when it is not
  myTeam: string;
  opponent: string;
  ourSide: Side; // the winner buttons take the colour of each side
  seriesResult: string; // '' while the series is still going
  undoLabel: string; // e.g. "Undo: Jax ban"
  canUndo: boolean;
  holdRef: Ref<HTMLButtonElement>;
  onNoBan: (byKeyboard: boolean) => void; // this team did not ban in time
  onLock: (byKeyboard: boolean) => void;
  onUndo: () => void;
  onFinish: (result: 'won' | 'lost') => void;
  onNewSeries: () => void;
}

export function LockBar(props: Props) {
  const { step, selected, selectedRole, myTeam, opponent, seriesResult } = props;
  const verb = step?.type === 'ban' ? 'ban' : 'pick';
  const skipping = selected === NO_BAN;
  const label = skipping ? 'Hold to skip this ban' : selected ? `Hold to ${verb} ${selected}` : `Hold to ${verb}`;

  return (
    <div className="lock-bar" role="region" aria-label="Current decision">
      <div className="lock-what">
        {step ? (
          <>
            <div className="lock-step">
              <span className={`lock-side-dot dot-${step.side}`} aria-hidden="true" />
              <span className={`lock-step-name c-${step.side}`}>{step.name}</span>
              <span className="lock-phase">{step.phase}</span>
            </div>
            <div className="lock-choice">
              {selected ? (
                <><b>{selected}</b> <span className="muted">{selectedRole}</span></>
              ) : (
                <span className="muted">{props.waitingFor ? `${props.waitingFor} are choosing` : 'Choose a champion'}</span>
              )}
              {step.type === 'ban' && !props.waitingFor && !skipping && (
                <button
                  type="button"
                  className="link-btn no-ban"
                  title="For a team that did not ban in time"
                  onClick={(e) => props.onNoBan(e.detail === 0)}
                >
                  No ban
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="lock-step-name">{seriesResult || 'Who won this game?'}</div>
        )}
        <div className="c-amber lock-warning" role="status">{props.warning}</div>
      </div>

      <div className="lock-main">
        {step && (
          <HoldButton
            ref={props.holdRef}
            label={props.waitingFor ? 'Wait for your turn' : label}
            question={skipping ? 'Skip this ban?' : `${verb === 'ban' ? 'Ban' : 'Pick'} ${selected ?? ''}?`}
            disabled={!selected || props.waitingFor !== ''}
            onConfirm={props.onLock}
          />
        )}
        {!step && !seriesResult && (
          <div className="finish">
            <button className="btn btn-ghost" data-side={props.ourSide} onClick={() => props.onFinish('won')}>{myTeam} won</button>
            <button className="btn btn-ghost" data-side={otherSide(props.ourSide)} onClick={() => props.onFinish('lost')}>{opponent} won</button>
          </div>
        )}
        {seriesResult && <button className="btn btn-amber" onClick={props.onNewSeries}>New series</button>}
      </div>

      <div className="lock-end">
        <button className="btn btn-ghost lock-undo" disabled={!props.canUndo} onClick={props.onUndo} aria-label={props.undoLabel}>
          <UndoGlyph />
          <span className="wide-only">{props.undoLabel}</span>
        </button>
      </div>
    </div>
  );
}
