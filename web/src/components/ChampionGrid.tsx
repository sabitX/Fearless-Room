// ChampionGrid.tsx - every champion as a tile (initials + name, no Riot art),
// with a search box and a role filter.

import { useState, type Ref } from 'react';
import { searchChampions } from '../lib/champions';

const ROLES = ['All', 'Top', 'Jungle', 'Mid', 'Bot', 'Support'];

/** Why a champion cannot be chosen right now, shown as a small tag on its tile. */
export type TileStatus = { kind: 'open' } | { kind: 'fearless'; game: number } | { kind: 'ban' } | { kind: 'blue' } | { kind: 'red' };

interface Props {
  champions: string[];
  roles: Record<string, string>;
  statusOf: (champion: string) => TileStatus;
  selected: string | null;
  highlightGame: number; // tiles locked by this game glow (0 = none)
  freshlyLocked: string[]; // just locked by finishing a game: fade animation
  query: string;
  onQuery: (query: string) => void;
  searchRef: Ref<HTMLInputElement>;
  onSelect: (champion: string) => void;
  onEnter: (champion: string) => void; // Enter in the search box: choose the best match
  onScout: (champion: string | null) => void;
}

/** "Kai'Sa" -> "KA", "Lee Sin" -> "LE" */
function initials(name: string): string {
  return name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase();
}

export function ChampionGrid(props: Props) {
  const { champions, roles, statusOf, selected, highlightGame, freshlyLocked, query, onQuery, onSelect, onScout } = props;
  const [role, setRole] = useState('All');

  const shown = searchChampions(champions, query).filter((c) => role === 'All' || roles[c] === role);
  const best = query.trim() === '' ? undefined : shown.find((c) => statusOf(c).kind === 'open');

  return (
    <div className="pool">
      <div className="pool-tools">
        <label className="field">
          <span aria-live="polite">{best ? <>Press Enter to choose <b>{best}</b></> : 'Search champions'}</span>
          <input
            ref={props.searchRef}
            type="search"
            aria-label="Search champions"
            autoComplete="off"
            enterKeyHint="go"
            value={query}
            placeholder="Type a name"
            onChange={(e) => {
              onQuery(e.target.value);
              setRole('All'); // a search looks at every role
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.repeat) return;
              e.preventDefault();
              if (best) props.onEnter(best);
            }}
          />
        </label>
        <div className="pills" role="group" aria-label="Filter by role">
          {ROLES.map((r) => (
            <button key={r} className={r === role ? 'pill on' : 'pill'} aria-pressed={r === role} onClick={() => setRole(r)}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="tiles" onMouseLeave={() => onScout(null)}>
        {shown.map((c) => {
          const status = statusOf(c);
          const off = status.kind !== 'open';
          const tag =
            status.kind === 'fearless' ? `G${status.game}` : status.kind === 'ban' ? 'BAN' : status.kind === 'blue' ? 'B' : status.kind === 'red' ? 'R' : roles[c] ?? '';
          const cls = [
            'tile',
            selected === c ? 'sel' : '',
            off ? 'off' : '',
            status.kind === 'fearless' && status.game === highlightGame ? 'hl' : '',
            freshlyLocked.includes(c) ? 'fresh' : '',
          ].join(' ');
          return (
            <button
              key={c}
              className={cls}
              aria-disabled={off}
              aria-label={`${c}, ${roles[c] ?? 'unknown role'}${off ? ', unavailable' : ''}`}
              onClick={() => {
                onScout(c);
                if (!off) onSelect(c);
              }}
              onMouseEnter={() => onScout(c)}
              onFocus={() => onScout(c)}
            >
              <span className="mono-badge">{initials(c)}</span>
              <span className="tile-name">{c}</span>
              <span className={`tile-tag tag-${status.kind}`}>{tag}</span>
            </button>
          );
        })}
        {shown.length === 0 && <p className="muted none">No champion matches.</p>}
      </div>

      <div className="legend">
        <span><b className="tag-fearless">G1 / G2</b> picked in an earlier game, locked by Fearless</span>
        <span><b>BAN</b> banned this game</span>
        <span><b className="c-blue">B</b> / <b className="c-red">R</b> picked this game</span>
      </div>
    </div>
  );
}
