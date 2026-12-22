// ScoreTable.tsx - the three parts behind each ban score, so a coach can see why one champion ranks above another.
// The parts multiply (see rankBans), so they are shown as they are, not as points that add up.

import type { BanSuggestion } from '../lib/stats';

const percent = (n: number) => `${Math.round(n * 100)}%`;

export function ScoreTable({ bans }: { bans: BanSuggestion[] }) {
  // One real row, so the coach sees why "5 of 7" and the weighted rate are not the same number.
  const example = bans.find((b) => b.available > 0);
  return (
    <div className="score-parts">
      <table>
        <thead>
          <tr>
            <th scope="col">Champion</th>
            <th scope="col">Weighted pick rate</th>
            <th scope="col">Weighted win rate</th>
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
        Weighted means two things: recent games count more, and with few games the pick rate is lowered and the win rate moves
        towards 50%, so a lucky 3 of 3 does not look like a sure pick.
        {example && (
          <>
            {' '}That is why the numbers differ from the plain counts: {example.champion} was picked in {example.picked} of{' '}
            {example.available} games when available ({percent(example.picked / example.available)}), weighted {percent(example.pickRate)}.
          </>
        )}{' '}
        Role share is the champion's part of their open picks in that role. Score = 100 x pick rate x (0.5 + win rate) x (1 +
        role share) / 3. A ban score ranks ban ideas; it is not a chance of winning.
      </p>
    </div>
  );
}
