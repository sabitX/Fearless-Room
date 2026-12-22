// ScoreTable.tsx - the three parts behind each ban score, so a coach can see why one champion ranks above another.
// The parts multiply (see rankBans), so they are shown as they are, not as points that add up.

import type { BanSuggestion } from '../lib/stats';

const percent = (n: number) => `${Math.round(n * 100)}%`;

export function ScoreTable({ bans }: { bans: BanSuggestion[] }) {
  return (
    <div className="score-parts">
      <table>
        <thead>
          <tr>
            <th scope="col">Champion</th>
            <th scope="col">Pick rate</th>
            <th scope="col">Win rate</th>
            <th scope="col">Role share</th>
            <th scope="col">Score (of 100)</th>
          </tr>
        </thead>
        <tbody>
          {bans.map((b) => (
            <tr key={b.champion}>
              <th scope="row">{b.champion}</th>
              <td>{percent(b.pickRate)}</td>
              <td>{percent(b.winRate)}</td>
              <td>{percent(b.roleShare)}</td>
              <td><b>{Math.round(b.score)}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        A ban score ranks ban ideas from 0 to 100; it is not a chance of winning. Score = 100 x pick rate x (0.5 + win rate) x (1 + role share) / 3. Pick rate counts games when the champion was
        available, and recent games count more. With few games, pick rate is lowered and win rate moves towards 50%. Role share
        is the champion's part of their open picks in that role.
      </p>
    </div>
  );
}
