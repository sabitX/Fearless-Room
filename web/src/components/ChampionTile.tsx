// ChampionTile.tsx - one champion as a text-only name box. No Riot art.
// The same tile is used on every page, so a state always looks the same:
//   open      plain panel
//   locked    picked in an earlier game (Fearless): dark, striped, lock glyph
//   banned    banned in this game: coral side mark, name struck through, ban glyph
//   picked    picked in this game: 3px side border in the team's colour
//   newest    the latest action: thin amber underline (adds to any state)
// Every state has a glyph or a line as well as a colour, so it reads without colour too.

import type { ButtonHTMLAttributes, Ref } from 'react';
import type { TileState } from '../lib/tiles';
import { BanGlyph, LockGlyph } from './Glyphs';
import { InfoTip } from './InfoTip';

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  name: string;
  state?: TileState;
  meta?: string; // a short second line: role, or the game that locked it
  newest?: boolean;
  selected?: boolean;
  highlight?: boolean; // lit up from outside, e.g. "what Game 2 locked"
  fresh?: boolean; // just locked: fades into the locked look
  static?: boolean; // a plain box, not a button (lists and print)
  ref?: Ref<HTMLButtonElement>;
}

/** A one-line key to the tile states, built from real tiles so it always matches. */
export function TileLegend({ picked = true }: { picked?: boolean }) {
  return (
    <ul className="tile-legend" aria-label="Tile key">
      <li>
        <InfoTip className="legend-btn" label={<ChampionTile static name="Open" />} title="Open">
          <p>Can still be banned or picked in this game.</p>
        </InfoTip>
      </li>
      <li>
        <InfoTip className="legend-btn" label={<ChampionTile static name="Locked" state="locked" />} title="Locked by Fearless">
          <p>Picked in an earlier game of this series, so neither team can pick it again. The tile says which game, for example G2.</p>
        </InfoTip>
      </li>
      <li>
        <InfoTip className="legend-btn" label={<ChampionTile static name="Banned" state="banned" />} title="Banned">
          <p>Banned in this game. A ban lasts one game only, so it is open again in the next game.</p>
        </InfoTip>
      </li>
      {picked && (
        <li>
          <InfoTip className="legend-btn" label={<ChampionTile static name="Picked" state="picked-blue" />} title="Picked">
            <p>Picked in this game: a blue edge for the blue side, a coral edge for the red side. After the game it becomes locked.</p>
          </InfoTip>
        </li>
      )}
    </ul>
  );
}

export function ChampionTile({ name, state = 'open', meta, newest, selected, highlight, fresh, static: isStatic, className = '', ref, ...rest }: Props) {
  const cls = [
    'ctile',
    `is-${state}`,
    newest ? 'is-newest' : '',
    selected ? 'is-selected' : '',
    highlight ? 'is-highlight' : '',
    fresh ? 'is-fresh' : '',
    className,
  ].join(' ');
  const inner = (
    <>
      <span className="ctile-name">{name}</span>
      {meta && <span className="ctile-meta">{meta}</span>}
      {state === 'locked' && <LockGlyph className="ctile-glyph" />}
      {state === 'banned' && <BanGlyph className="ctile-glyph" />}
    </>
  );
  if (isStatic) return <span className={cls} style={rest.style} aria-hidden={rest['aria-hidden']}>{inner}</span>;
  return (
    <button ref={ref} type="button" className={cls} {...rest}>
      {inner}
    </button>
  );
}
