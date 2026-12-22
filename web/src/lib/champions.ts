// champions.ts - the full champion list, so any champion can be banned or picked in the
// draft room, even one that no pro team has drafted in the loaded games. Also the name search.

/** Every champion under the role they are usually played in. Roles worked out from the data win over this. */
const BY_ROLE: Record<string, string> = {
  Top: "Aatrox, Ambessa, Camille, Cho'Gath, Darius, Dr. Mundo, Fiora, Gangplank, Garen, Gnar, Gragas, Gwen, Illaoi, Irelia, Jax, Jayce, K'Sante, Kayle, Kennen, Kled, Malphite, Mordekaiser, Nasus, Olaf, Ornn, Quinn, Renekton, Riven, Rumble, Sett, Shen, Singed, Sion, Teemo, Tryndamere, Urgot, Volibear, Warwick, Yorick, Zaahen",
  Jungle:
    "Amumu, Bel'Veth, Briar, Diana, Ekko, Elise, Evelynn, Fiddlesticks, Graves, Hecarim, Ivern, Jarvan IV, Karthus, Kayn, Kha'Zix, Kindred, Lee Sin, Lillia, Maokai, Master Yi, Naafiri, Nidalee, Nocturne, Nunu & Willump, Pantheon, Poppy, Rammus, Rek'Sai, Rengar, Sejuani, Shaco, Shyvana, Skarner, Taliyah, Trundle, Udyr, Vi, Viego, Wukong, Xin Zhao, Zac",
  Mid: 'Ahri, Akali, Akshan, Anivia, Annie, Aurelion Sol, Aurora, Azir, Cassiopeia, Fizz, Galio, Heimerdinger, Hwei, Kassadin, Katarina, LeBlanc, Lissandra, Lux, Malzahar, Mel, Neeko, Orianna, Qiyana, Ryze, Swain, Sylas, Syndra, Talon, Twisted Fate, Veigar, Vex, Viktor, Vladimir, Xerath, Yasuo, Yone, Zed, Zoe',
  Bot: "Aphelios, Ashe, Caitlyn, Corki, Draven, Ezreal, Jhin, Jinx, Kai'Sa, Kalista, Kog'Maw, Lucian, Miss Fortune, Nilah, Samira, Senna, Sivir, Smolder, Tristana, Twitch, Varus, Vayne, Xayah, Yunara, Zeri, Ziggs",
  Support:
    "Alistar, Bard, Blitzcrank, Brand, Braum, Janna, Karma, Leona, Lulu, Milio, Morgana, Nami, Nautilus, Pyke, Rakan, Rell, Renata Glasc, Seraphine, Sona, Soraka, Tahm Kench, Taric, Thresh, Vel'Koz, Yuumi, Zilean, Zyra",
};

export const USUAL_ROLES: Record<string, string> = Object.fromEntries(
  Object.entries(BY_ROLE).flatMap(([role, names]) => names.split(', ').map((name) => [name, role])),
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
