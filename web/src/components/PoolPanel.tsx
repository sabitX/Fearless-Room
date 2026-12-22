// PoolPanel.tsx - both teams' champion pools side by side, split by role.
// Shows where each team is running out of options as the Fearless series goes on.

import { LOW_POOL, openPerGame, poolByRole, type ChampionCount } from '../lib/stats';
import type { GameDraft } from '../types';
import { Fold } from './Fold';

interface Props {
  teams: { name: string; pool: ChampionCount[]; ours: boolean }[];
  roles: Record<string, string>;
  series: GameDraft[];
  unavailable: { has(champion: string): boolean };
}

export function PoolPanel({ teams, roles, series, unavailable }: Props) {
  return (
    <Fold id="pools" headingLevel={3} title="Champion pools by role" hint="Both teams, what is still open">
      <p className="muted small">
        Champions each team picked in the sample that are still open right now. Amber means {LOW_POOL} or fewer are left in that role.
      </p>
      <div className="pools">
        {teams.map((team) => (
          <div key={team.name} className={team.ours ? 'pool-team ours' : 'pool-team theirs'}>
            <h3>
              {team.name} <span className="muted small">{team.ours ? 'my team' : 'opponent'}</span>
            </h3>
            <div className="mono muted small">
              Open at the start of each game: {openPerGame(team.pool, series).map((n, i) => `G${i + 1} ${n}`).join(', ')}
            </div>
            {poolByRole(team.pool, roles, unavailable).map((r) => (
              <div key={r.role} className={r.open.length <= LOW_POOL ? 'pool-role low' : 'pool-role'}>
                <span className="pool-role-name">{r.role}</span>
                <div className="stat-bar" aria-hidden="true">
                  <div style={{ width: `${r.total > 0 ? (r.open.length / r.total) * 100 : 0}%` }} />
                </div>
                <span className="mono small">{r.open.length} of {r.total}</span>
                <span className="muted small pool-names">
                  {r.open.length === 0 ? 'None left' : r.open.slice(0, 4).join(', ')}
                  {r.open.length > 4 && ` and ${r.open.length - 4} more`}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Fold>
  );
}
