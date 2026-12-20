// ScoutCard.tsx - real GRID numbers about one champion for the opponent.

import type { ChampionScout } from '../lib/stats';

interface Props {
  champion: string;
  role: string;
  status: string; // e.g. "Open to pick" or "Locked by Fearless: picked in Game 1"
  statusClass: string;
  opponent: string;
  scout: ChampionScout;
}

/** One labelled bar, e.g. "Picked by them   7/20". */
function StatBar({ label, value, max, text }: { label: string; value: number; max: number; text: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <div className="stat-bar" aria-hidden="true">
        <div style={{ width: `${pct}%` }} />
      </div>
      <span className="mono stat-val">{text}</span>
    </div>
  );
}

export function ScoutCard({ champion, role, status, statusClass, opponent, scout }: Props) {
  const n = scout.games;
  return (
    <div className="scout" aria-live="polite">
      <div className="muted small">Scout card: {opponent}, last {n} games</div>
      <div className="scout-name">
        {champion} <span className="muted small">{role}</span>
      </div>
      <div className={`small ${statusClass}`}>{status}</div>
      <StatBar label="Picked by them" value={scout.picked} max={n} text={`${scout.picked}/${n}`} />
      <StatBar
        label="They won when picked"
        value={scout.wins}
        max={scout.picked}
        text={scout.picked ? `${scout.wins}/${scout.picked}` : '-'}
      />
      <StatBar label="Banned by them" value={scout.banned} max={n} text={`${scout.banned}/${n}`} />
    </div>
  );
}
