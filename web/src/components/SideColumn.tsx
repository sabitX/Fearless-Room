// SideColumn.tsx - one side of the draft (blue or red): how many of the team's champions are
// still open in each role, then its 5 ban slots and 5 pick slots.

import { draftOrder, NO_BAN, type Side } from '../lib/draft';
import { LOW_POOL, type RolePool } from '../lib/stats';
import { InfoTip } from './InfoTip';

const SHORT_ROLE: Record<string, string> = { Top: 'TOP', Jungle: 'JNG', Mid: 'MID', Bot: 'BOT', Support: 'SUP' };

interface Props {
  side: Side;
  teamName: string;
  isMyTeam: boolean;
  pools: RolePool[]; // the team's champion pool, split by role
  slots: (string | null)[]; // all 20 slots of the live game
  roles: Record<string, string>;
  firstSide: Side; // which side drafts first in this game
  currentStep: number; // index of the step being drafted now (20 = done)
  poppedStep: number; // the step that was locked last, gets a small "pop" animation
}

export function SideColumn({ side, teamName, isMyTeam, pools, slots, roles, firstSide, currentStep, poppedStep }: Props) {
  // The step numbers (0-19) that belong to this side, split into bans and picks.
  const steps = draftOrder(firstSide).map((s, i) => ({ ...s, i })).filter((s) => s.side === side);
  const bans = steps.filter((s) => s.type === 'ban');
  const picks = steps.filter((s) => s.type === 'pick');

  // CSS classes for one slot: empty, active (being drafted now), filled, and "pop" right after locking.
  const slotClass = (i: number, base: string) =>
    [base, i === currentStep ? 'is-active' : slots[i] ? 'is-filled' : 'is-empty', i === poppedStep ? 'pop' : ''].join(' ');

  return (
    <section className={`side-col side-${side}`} aria-label={`${side === 'blue' ? 'Blue' : 'Red'} side: ${teamName}`}>
      <header className="side-head">
        <span className="label">{side === 'blue' ? 'Blue side' : 'Red side'}</span>
        <span className="side-team">{teamName}</span>
        <span className="side-who">{isMyTeam ? 'My team' : 'Opponent'}</span>
      </header>

      <div className="side-block">
        <div className="label">Still open by role</div>
        <ul className="role-counts">
          {pools.map((r) => (
            <li key={r.role}>
              <InfoTip
                className={r.open.length <= LOW_POOL ? 'role-count low' : 'role-count'}
                label={
                  <>
                    <b className="mono">{r.open.length}</b>
                    <span>{SHORT_ROLE[r.role] ?? r.role}</span>
                    <span className="sr-only">{` ${r.role}, of ${r.total}`}</span>
                  </>
                }
                title={`${teamName}, ${r.role}: ${r.open.length} of ${r.total} open`}
              >
                <p>
                  {teamName} played {r.total} {r.role} {r.total === 1 ? 'champion' : 'champions'} in the sample games.{' '}
                  {r.open.length} {r.open.length === 1 ? 'is' : 'are'} still open in this game: not locked by Fearless, and not
                  banned or picked yet.
                </p>
                {r.open.length > 0 && (
                  <p>
                    <b>Open:</b> {r.open.join(', ')}
                  </p>
                )}
                {r.open.length <= LOW_POOL && <p>Amber: {LOW_POOL} or fewer left, so this role is running out of options.</p>}
              </InfoTip>
            </li>
          ))}
        </ul>
      </div>

      <div className="side-block">
        <div className="label">Bans</div>
        <ol className="ban-row">
          {bans.map((s, n) => (
            <li key={s.i} className={slotClass(s.i, 'ban-slot')}>
              {slots[s.i] === NO_BAN ? (
                <span className="slot-empty">{NO_BAN}</span>
              ) : slots[s.i] ? (
                <span className="ban-slot-name">
                  <span className="sr-only">Banned: </span>{slots[s.i]}
                </span>
              ) : (
                <span className="slot-empty">{s.i === currentStep ? 'Now' : `B${n + 1}`}</span>
              )}
            </li>
          ))}
        </ol>
      </div>

      <div className="side-block">
        <div className="label">Picks</div>
        <ol className="pick-list">
          {picks.map((s, n) => {
            const champion = slots[s.i];
            const role = champion ? roles[champion] : undefined;
            return (
              <li key={s.i} className={slotClass(s.i, 'pick-slot')}>
                <span className="pick-hint mono">P{n + 1}{role && <> · {SHORT_ROLE[role] ?? role}</>}</span>
                <span className="pick-name">{champion ?? (s.i === currentStep ? 'Picking now' : '')}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
