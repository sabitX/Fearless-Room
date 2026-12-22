// FearlessRing.tsx - how much of the opponent's champion pool is still open, as one bar,
// plus the champions each earlier game locked. (It was a ring; a bar is easier to read exactly.)

import { Fold } from './Fold';

interface Props {
  opponent: string;
  open: number;
  total: number;
  history: { game: number; picks: string[] }[];
  highlightGame: number;
}

export function FearlessRing({ opponent, open, total, history, highlightGame }: Props) {
  return (
    <Fold id="ring" headingLevel={3} title="Their pool still open" hint={`${open} of ${total} champions`}>
      <div className="pool-meter fold-first">
        <span className="pool-meter-num mono">{open}<span className="muted"> / {total}</span></span>
        <div className="stat-bar" role="img" aria-label={`${open} of ${total} ${opponent} champions still open`}>
          <div style={{ width: `${total > 0 ? (open / total) * 100 : 0}%` }} />
        </div>
      </div>
      <p className="muted small">
        Of the {total} champions {opponent} picked in the sample, {open} are still open. Bans, picks and earlier games remove the rest.
      </p>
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
