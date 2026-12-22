// DraftTimer.tsx - the 30-second step timer under the step name.
// A quiet bar with a tick every 5 seconds. Only the last 5 seconds get colour (amber, then coral at 2).
// It counts the real time of this step; it does nothing when it reaches 0, it only shows time.

import { PauseGlyph, PlayGlyph } from './Glyphs';

interface Props {
  secondsLeft: number;
  total: number;
  running: boolean;
  done: boolean; // no step left: show a dash
  onToggle: () => void;
}

export function DraftTimer({ secondsLeft, total, running, done, onToggle }: Props) {
  const level = done ? '' : secondsLeft <= 2 ? 'is-critical' : secondsLeft <= 5 ? 'is-low' : '';
  const ticks = Array.from({ length: total / 5 - 1 }, (_, i) => ((i + 1) * 5 * 100) / total);
  return (
    <div className={`timer ${level}`}>
      <div className="timer-track" role="timer" aria-label={done ? 'No step left' : `${secondsLeft} seconds left${running ? '' : ', paused'}`}>
        <div className="timer-fill" style={{ width: `${done ? 0 : (secondsLeft / total) * 100}%` }} />
        {ticks.map((left) => <span key={left} className="timer-tick" style={{ left: `${left}%` }} aria-hidden="true" />)}
      </div>
      <span className="timer-text mono" aria-hidden="true">{done ? '–' : `0:${String(secondsLeft).padStart(2, '0')}`}</span>
      <button type="button" className="icon-btn timer-toggle" onClick={onToggle} disabled={done} aria-label={running ? 'Pause timer' : 'Start timer'} title={running ? 'Pause timer' : 'Start timer'}>
        {running ? <PauseGlyph /> : <PlayGlyph />}
      </button>
    </div>
  );
}
