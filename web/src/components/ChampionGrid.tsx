// ChampionGrid.tsx - every champion as a tile (initials + name, no Riot art),
// with a search box and a role filter.

import { useState, type KeyboardEvent, type Ref } from 'react';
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
  onEnter: (champion: string) => void; // chosen with the keyboard: the lock button gets the focus next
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
  // Tab stops once in the grid; the arrow keys move between champions.
  const [focused, setFocused] = useState('');
  const tabStop = [focused, selected].find((c) => c && shown.includes(c)) ?? shown[0];

  function moveFocus(e: KeyboardEvent<HTMLDivElement>) {
    const tiles = [...e.currentTarget.querySelectorAll<HTMLElement>('.tile')];
    const from = tiles.indexOf(document.activeElement as HTMLElement);
    if (from < 0) return;
    const firstOfRow2 = tiles.findIndex((t) => t.offsetTop > tiles[0].offsetTop);
    const columns = firstOfRow2 < 0 ? tiles.length : firstOfRow2;
    const to = { ArrowLeft: from - 1, ArrowRight: from + 1, ArrowUp: from - columns, ArrowDown: from + columns, Home: 0, End: tiles.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); // the page must not scroll
    tiles[to]?.focus();
  }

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

      <div className="tiles" role="group" aria-label="Champions, use the arrow keys to move" onKeyDown={moveFocus} onMouseLeave={() => onScout(null)}>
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
              tabIndex={c === tabStop ? 0 : -1}
              aria-disabled={off}
              aria-label={`${c}, ${roles[c] ?? 'unknown role'}${off ? ', unavailable' : ''}`}
              onClick={(e) => {
                onScout(c);
                if (off) return;
                // e.detail === 0 means the "click" came from the keyboard, not a mouse.
                if (e.detail === 0) props.onEnter(c);
                else onSelect(c);
              }}
              onMouseEnter={() => onScout(c)}
              onFocus={() => {
                setFocused(c);
                onScout(c);
              }}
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
