import type { Game } from '../types';
import { gamesOf, rankBans } from './stats';

const MIN_EARLIER_GAMES = 10; // Fewer earlier games than this is too little to predict from.

export interface MirrorDraft {
  date: string;
  opponent: string;
  gameNumber: number;
  picks: string[];
  called: string[];
}

export interface MirrorChampionCount {
  champion: string;
  count: number;
}

export interface MirrorSummary {
  drafts: number;
  draftsWithCalled: number;
  called: MirrorChampionCount[];
  underTheRadar: MirrorChampionCount[];
}

/** For each sampled team draft, compare its picks with the top five from earlier games only. */
export function readDrafts(
  allGames: Game[],
  team: string,
  roles: Record<string, string>,
  sample: number,
): MirrorDraft[] {
  // The team's own games are enough: they also hold every earlier game of the same series.
  const teamGames = gamesOf(allGames, team, 0);
  const firstSampled = sample > 0 ? Math.max(0, teamGames.length - sample) : 0;
  const drafts: MirrorDraft[] = [];

  for (let index = Math.max(firstSampled, MIN_EARLIER_GAMES); index < teamGames.length; index += 1) {
    const game = teamGames[index];
    const earlierGames = teamGames.slice(0, index);

    const unavailable = new Set<string>();
    for (const action of game.actions) {
      if (action.type === 'ban') unavailable.add(action.champion);
    }
    for (const earlier of earlierGames) {
      if (earlier.seriesId !== game.seriesId) continue;
      for (const action of earlier.actions) {
        if (action.type === 'pick') unavailable.add(action.champion);
      }
    }

    const topFive = new Set(rankBans(earlierGames, team, 20, roles, unavailable, 5).map((suggestion) => suggestion.champion));
    const picks = game.actions
      .filter((action) => action.team === team && action.type === 'pick')
      .map((action) => action.champion)
      .slice(0, 5);
    drafts.push({
      date: game.date,
      opponent: game.blue === team ? game.red : game.blue,
      gameNumber: game.gameNumber,
      picks,
      called: picks.filter((champion) => topFive.has(champion)),
    });
  }

  return drafts;
}

/** Summarize called picks and picks that have stayed out of every top-five prediction. */
export function mirrorSummary(drafts: MirrorDraft[]): MirrorSummary {
  const calledCounts = new Map<string, number>();
  const pickCounts = new Map<string, number>();

  for (const draft of drafts) {
    for (const champion of new Set(draft.called)) {
      calledCounts.set(champion, (calledCounts.get(champion) ?? 0) + 1);
    }
    for (const champion of new Set(draft.picks)) {
      pickCounts.set(champion, (pickCounts.get(champion) ?? 0) + 1);
    }
  }

  const sortCounts = (counts: Map<string, number>) =>
    [...counts.entries()]
      .map(([champion, count]) => ({ champion, count }))
      .sort((a, b) => b.count - a.count || a.champion.localeCompare(b.champion));
  const called = sortCounts(calledCounts);
  const underTheRadar = sortCounts(pickCounts).filter((entry) => entry.count >= 2 && !calledCounts.has(entry.champion));

  return {
    drafts: drafts.length,
    draftsWithCalled: drafts.filter((draft) => draft.called.length > 0).length,
    called,
    underTheRadar,
  };
}
