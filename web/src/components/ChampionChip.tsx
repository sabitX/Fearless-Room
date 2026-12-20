// ChampionChip.tsx - a small text "chip" for a champion.
// We show names only (no Riot images), so the app uses only our own art.

interface Props {
  name: string;
  locked?: boolean; // true = already used in this Fearless series, shown greyed out
  note?: string; // optional small text, e.g. "7 of 10"
}

export function ChampionChip({ name, locked = false, note }: Props) {
  return (
    <span className={locked ? 'chip chip-locked' : 'chip'} title={locked ? `${name} is already used in this series` : name}>
      {name}
      {note && <small> {note}</small>}
    </span>
  );
}
