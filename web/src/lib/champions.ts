// champions.ts - the full champion list, so any champion can be banned or picked in the
// draft room, even one that no pro team has drafted in the loaded games. Also the name search.

import BY_ROLE from './usualRoles.json'; // also read by scripts/build_stats.py

/** Every champion and the role it is usually played in. Roles worked out from the data win over this. */
export const USUAL_ROLES: Record<string, string> = Object.fromEntries(
  Object.entries(BY_ROLE).flatMap(([role, names]) => names.map((name) => [name, role])),
);

/** The full list plus any newer champion found in the data, A to Z. */
export function allChampions(inData: string[]): string[] {
  return [...new Set([...Object.keys(USUAL_ROLES), ...inData])].sort();
}

/** Short names coaches type that the name itself does not give away. */
const NICKNAMES: Record<string, string> = { asol: 'Aurelion Sol', gp: 'Gangplank', j4: 'Jarvan IV', lb: 'LeBlanc', ww: 'Warwick', mundo: 'Dr. Mundo' };

/** "K'Sante" -> "ksante", so nobody has to type the apostrophe. */
function plain(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Champions matching a search, best match first: "vi" gives Vi before Viego, "tf" gives Twisted Fate. */
export function searchChampions(champions: string[], query: string): string[] {
  const q = plain(query);
  if (q === '') return champions;
  const rank = (name: string): number => {
    const words = name.split(' ').map(plain).filter(Boolean);
    if (plain(name) === q || NICKNAMES[q] === name) return 0;
    if (plain(name).startsWith(q)) return 1;
    if (words.length > 1 && words.map((w) => w[0]).join('') === q) return 2;
    if (words.some((w) => w.startsWith(q))) return 3;
    return plain(name).includes(q) ? 4 : 5;
  };
  return champions
    .map((name) => ({ name, rank: rank(name) }))
    .filter((c) => c.rank < 5)
    .sort((a, b) => a.rank - b.rank) // stable, so equal matches stay A to Z
    .map((c) => c.name);
}
