// GuessPanel.tsx - what the opponent may ban or pick next. The maths is in lib/predict.ts.

import type { Guess } from '../lib/predict';
import { listHint } from '../lib/tiles';
import { Fold } from './Fold';

interface Props {
  opponent: string;
  type: 'ban' | 'pick' | null; // their next step, null when they have none left
  guesses: Guess[];
  roles: Record<string, string>;
  selected: string | null;
  onSelect: (champion: string) => void;
}

// From web/scripts/backtest-draft.ts. Change these when the formula changes.
const TESTED = { pick: 33, ban: 37 };

export function GuessPanel({ opponent, type, guesses, roles, selected, onSelect }: Props) {
  if (!type) return <Fold id="guess" headingLevel={3} title={`What ${opponent} may do next`} hint="They have no bans or picks left in this game">{null}</Fold>;
  return (
    <Fold id="guess" headingLevel={3} title={`What ${opponent} may ${type} next`} hint={listHint(guesses.map((g) => g.champion)) || 'Not enough games to guess'}>
      <p className="muted small fold-first">
        A chance is a game where the champion was still open{type === 'pick' ? ' and they still needed the role' : ''}. These are guesses: in our
        test on real pro drafts, the real {type} was one of the three in {TESTED[type]} of 100 cases.
      </p>
      <div className="sug-row">
        {guesses.map((g, i) => (
          <button key={g.champion} className={selected === g.champion ? 'sug on' : 'sug'} aria-pressed={selected === g.champion} onClick={() => onSelect(g.champion)}>
            <span className="sug-top">
              <span className="mono muted">{i + 1}</span>
              <b className="sug-name">{g.champion}</b>
              <span className="muted small">{roles[g.champion] ?? ''}</span>
            </span>
            <span className="muted small sug-why">{g.reason}</span>
          </button>
        ))}
      </div>
    </Fold>
  );
}
