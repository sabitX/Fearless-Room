// FearlessRing.tsx - a ring showing how much of the opponent's champion pool is still open,
// plus the list of champions each earlier game locked.

import { Fold } from './Fold';

interface Props {
  opponent: string;
  open: number;
  total: number;
  history: { game: number; picks: string[] }[];
  highlightGame: number;
}

const RADIUS = 40;
const CIRCLE = 2 * Math.PI * RADIUS; // length of the full ring

export function FearlessRing({ opponent, open, total, history, highlightGame }: Props) {
  const filled = total > 0 ? (CIRCLE * open) / total : 0;
  return (
    <Fold id="ring" title="Their pool still open" hint={`${open} of ${total} champions`}>
      <div className="ring-head">
        <svg width="96" height="96" viewBox="0 0 96 96" role="img" aria-label={`${open} of ${total} ${opponent} champions still open`}>
          <circle cx="48" cy="48" r={RADIUS} fill="none" stroke="var(--line)" strokeWidth="8" />
          <circle
            className="ring"
            cx="48" cy="48" r={RADIUS} fill="none" stroke="var(--blue)" strokeWidth="8" strokeLinecap="round"
            strokeDasharray={`${filled.toFixed(1)} ${CIRCLE.toFixed(1)}`}
            transform="rotate(-90 48 48)"
          />
          <text x="48" y="55" textAnchor="middle" fill="var(--text)" fontFamily="JetBrains Mono, monospace" fontSize="20">
            {open}
          </text>
        </svg>
        <div>
          <div className="muted small">
            {open} of the {total} champions {opponent} picked in the sample. Bans, picks and earlier games remove the rest.
          </div>
        </div>
      </div>
      <div className="label">Locked by Fearless</div>
      {history.length === 0 && <div className="muted small">Nothing yet. Finish Game 1 to lock its 10 picks.</div>}
      {history.map((h) => (
        <div key={h.game} className={h.game === highlightGame ? 'history on' : 'history'}>
          <b>Game {h.game}:</b> {h.picks.join(', ')}
        </div>
      ))}
      {history.length > 0 && <div className="muted small">Click a finished game tab at the top to light up what it locked.</div>}
    </Fold>
  );
}
