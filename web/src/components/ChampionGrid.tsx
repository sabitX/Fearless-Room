// ChampionGrid.tsx - every champion as a text tile (ChampionTile, no Riot art),
// with a search box and a role filter.

import { useState, type KeyboardEvent, type Ref } from 'react';
import { searchChampions } from '../lib/champions';
import { ROLES, TILE_STATE_WORDS, tileLook, type TileStatus } from '../lib/tiles';
import { ChampionTile, TileLegend } from './ChampionTile';

interface Props {
  quick: { label: string; names: string[] } | null; // our ban plan or comfort picks, shown when it is our turn
  champions: string[];
  roles: Record<string, string>;
  statusOf: (champion: string) => TileStatus;
  selected: string | null;
  newest: string | null; // the last champion banned or picked in this game
  highlightGame: number; // tiles locked by this game light up (0 = none)
  freshlyLocked: string[]; // just locked by finishing a game: fade animation
  query: string;
  onQuery: (query: string) => void;
  searchRef: Ref<HTMLInputElement>;
  onSelect: (champion: string) => void;
  onEnter: (champion: string) => void; // chosen with the keyboard: the hold button gets the focus next
  onScout: (champion: string | null) => void;
}

export function ChampionGrid(props: Props) {
  const { champions, roles, statusOf, selected, newest, highlightGame, freshlyLocked, query, onQuery, onSelect, onScout } = props;
  const [role, setRole] = useState('All');

  const shown = searchChampions(champions, query).filter((c) => role === 'All' || roles[c] === role);
  // Tab stops once in the grid; the arrow keys move between champions.
  const [focused, setFocused] = useState('');
  const tabStop = [focused, selected].find((c) => c && shown.includes(c)) ?? shown[0];

  function moveFocus(e: KeyboardEvent<HTMLDivElement>) {
    const tiles = [...e.currentTarget.querySelectorAll<HTMLElement>('.ctile')];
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
  const openCount = shown.filter((c) => statusOf(c).kind === 'open').length;

  return (
    <div className="pool">
      <div className="pool-tools">
        <label className="search">
          <svg className="search-icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            ref={props.searchRef}
            type="search"
            aria-label="Search champions"
            aria-describedby="search-hint"
            autoComplete="off"
            enterKeyHint="go"
            value={query}
            placeholder="Search champions..."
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
      {props.quick && props.quick.names.length > 0 && (
        <div className="quick" role="group" aria-label={props.quick.label}>
          <span className="label">{props.quick.label}</span>
          {props.quick.names.map((c) => (
            <button key={c} type="button" className={selected === c ? 'quick-btn on' : 'quick-btn'} aria-pressed={selected === c} onClick={() => onSelect(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
      <div className="pool-hint">
        <p id="search-hint" aria-live="polite">
          {best ? <>Press Enter to choose <b>{best}</b></> : <><span className="mono">{openCount}</span> open of <span className="mono">{shown.length}</span> shown</>}
        </p>
        <TileLegend />
      </div>

      <div className="tiles" role="group" aria-label="Champions, use the arrow keys to move" onKeyDown={moveFocus} onMouseLeave={() => onScout(null)}>
        {shown.map((c) => {
          const status = statusOf(c);
          const off = status.kind !== 'open';
          const { state, meta } = tileLook(status, roles[c]);
          return (
            <ChampionTile
              key={c}
              name={c}
              state={state}
              meta={meta}
              newest={c === newest}
              selected={selected === c}
              highlight={status.kind === 'fearless' && status.game === highlightGame}
              fresh={freshlyLocked.includes(c)}
              tabIndex={c === tabStop ? 0 : -1}
              aria-disabled={off}
              aria-pressed={selected === c}
              aria-label={`${c}, ${roles[c] ?? 'unknown role'}, ${status.kind === 'fearless' ? `locked by Fearless in Game ${status.game}` : TILE_STATE_WORDS[state]}`}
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
            />
          );
        })}
        {shown.length === 0 && <p className="muted none">No champion matches.</p>}
      </div>
    </div>
  );
}
