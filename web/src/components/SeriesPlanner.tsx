// SeriesPlanner.tsx - Feature 2: plan a Fearless series from Game 1 to Game 5.
//
// Fearless rule: once a champion is picked (by either team) it cannot be
// picked again in the same series. So for each game we:
//   - grey out champions used in earlier games, and
//   - show how much of the opponent's usual champion pool is still open.

import type { PlannedGame } from '../types';
import type { ChampionCount } from '../lib/stats';
import { lockedBefore, lostFromPool } from '../lib/stats';
import { ChampionChip } from './ChampionChip';

interface Props {
  myTeam: string;
  opponent: string;
  plan: PlannedGame[];
  gamesInSeries: number; // 3 for best-of-3, 5 for best-of-5
  pool: ChampionCount[]; // opponent's champion pool from the sample
  champions: string[]; // every champion name, for the input suggestions
  onChange: (plan: PlannedGame[]) => void;
}

export function SeriesPlanner({ myTeam, opponent, plan, gamesInSeries, pool, champions, onChange }: Props) {
  // Update one pick slot, then hand a NEW plan array to the parent (React state must not be mutated).
  function setPick(gameIndex: number, side: 'ourPicks' | 'theirPicks', slot: number, value: string) {
    const next = plan.map((g) => ({ ourPicks: [...g.ourPicks], theirPicks: [...g.theirPicks] }));
    next[gameIndex][side][slot] = value.trim();
    onChange(next);
  }

  return (
    <section>
      <h2>Fearless series planner</h2>
      <p className="muted">
        Type the picks of each game. Champions used earlier in the series turn grey, and you can see {opponent}'s pool
        shrink.
      </p>

      {/* One shared suggestion list for every input box. */}
      <datalist id="champion-list">
        {champions.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {plan.slice(0, gamesInSeries).map((game, i) => {
        const locked = lockedBefore(plan, i);
        const lost = lostFromPool(pool, locked);
        const open = pool.length - lost.length;

        return (
          <div className="card game-card" key={i}>
            <h3>Game {i + 1}</h3>
            <p>
              <strong>{opponent}</strong> pool still open: <strong>{open}</strong> of {pool.length} champions
              {lost.length > 0 && <> (lost {lost.map((c) => c.champion).join(', ')})</>}
            </p>
            <div className="meter" aria-hidden="true">
              <div style={{ width: `${pool.length ? (open / pool.length) * 100 : 0}%` }} />
            </div>

            <div className="pick-columns">
              {(['ourPicks', 'theirPicks'] as const).map((side) => (
                <div key={side}>
                  <h4>{side === 'ourPicks' ? myTeam : opponent} picks</h4>
                  {game[side].map((value, slot) => {
                    const isLocked = value !== '' && locked.has(value);
                    return (
                      <input
                        key={slot}
                        list="champion-list"
                        value={value}
                        placeholder={`Pick ${slot + 1}`}
                        className={isLocked ? 'input-error' : ''}
                        title={isLocked ? `${value} was already picked earlier in this series` : ''}
                        onChange={(e) => setPick(i, side, slot, e.target.value)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            {locked.size > 0 && (
              <div>
                <h4>Locked by Fearless ({locked.size})</h4>
                <div className="chips">
                  {[...locked].sort().map((c) => (
                    <ChampionChip key={c} name={c} locked />
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
