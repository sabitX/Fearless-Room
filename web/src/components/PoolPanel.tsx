// PoolPanel.tsx - both teams' champion pools side by side, split by role.
// Shows where each team is running out of options as the Fearless series goes on.

import { openPerGame, poolByRole, type ChampionCount } from '../lib/stats';
import type { GameDraft } from '../types';

interface Props {
  teams: { name: string; pool: ChampionCount[]; ours: boolean }[];
  roles: Record<string, string>;
  series: GameDraft[];
  unavailable: { has(champion: string): boolean };
}

const LOW = 2; // this many open champions or fewer in a role is a warning

export function PoolPanel({ teams, roles, series, unavailable }: Props) {
  return (
    <section className="panel">
      <h2>Champion pools by role</h2>
      <p className="muted small">
        Champions each team picked in the sample that are still open right now. Amber means {LOW} or fewer are left in that role.
      </p>
      <div className="pools">
        {teams.map((team) => (
          <div key={team.name}>
            <h3>
              {team.name} <span className="muted small">{team.ours ? 'my team' : 'opponent'}</span>
            </h3>
            <div className="mono muted small">
              Open at the start of each game: {openPerGame(team.pool, series).map((n, i) => `G${i + 1} ${n}`).join(', ')}
            </div>
            {poolByRole(team.pool, roles, unavailable).map((r) => (
              <div key={r.role} className={r.open.length <= LOW ? 'pool-role low' : 'pool-role'}>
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
    </section>
  );
}
