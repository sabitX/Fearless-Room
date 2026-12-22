// SavePanel.tsx - "Use now or save": one line per role with the comfort pick to play
// in this game and the one to keep for later. The rules are in lib/savePlan.ts.

import { COMFORT_PICKS, type SavePlan } from '../lib/savePlan';
import type { ChampionCount } from '../lib/stats';
import { Fold } from './Fold';

const evidence = (c: ChampionCount) => `picked ${c.count}, won ${c.wins}`;

export function SavePanel({ plan, team, game }: { plan: SavePlan; team: string; game: number }) {
  const saved = plan.roles.flatMap(({ role, save }) => (save ? [`${save.champion} (${role})`] : []));
  return (
    <Fold id="save" headingLevel={3} title="Use now or save" hint={saved.length > 0 ? `Save for later: ${saved.join(', ')}` : 'Nothing to save in this game'}>
      <p className="small fold-first">{team}, Game {game}</p>
      <p className="muted small">
        {plan.nothingToSave === 'last'
          ? 'This is the last game, so there is nothing to save.'
          : plan.nothingToSave === 'must-win'
            ? 'One more loss ends the series, so do not save anything.'
            : `Up to ${plan.gamesLeft} games can still be played, this one included. When a role has few comfort picks left, keep the best one for later.`}{' '}
        A comfort pick is a champion the team picked {COMFORT_PICKS} or more times in the sample.
      </p>
      <ul className="save-rows">
        {plan.roles.map((r) => (
          <li key={r.role} className="save-row">
            <span className="pool-role-name">{r.role}</span>
            <span>
              <span className="muted small">{r.picked ? 'Picked' : 'Use now'}</span>{' '}
              <b>{r.picked ?? r.use?.champion ?? 'None'}</b>{' '}
              {r.use && <span className="muted small">{evidence(r.use)}</span>}
            </span>
            <span>
              {r.save && (
                <>
                  <span className="muted small">Save</span> <b>{r.save.champion}</b>{' '}
                  <span className="muted small">{evidence(r.save)}</span>
                </>
              )}
            </span>
            {r.reason && <span className="muted small">{r.reason}</span>}
          </li>
        ))}
      </ul>
    </Fold>
  );
}
