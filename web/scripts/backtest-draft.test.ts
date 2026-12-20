import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DraftAction, Game, StatsFile } from '../src/types';
import { draftOrder, newGameDraft } from '../src/lib/draft';
import { draftHabits, filledRoles, practiceChoice } from '../src/lib/predict';
import { evaluateGuesses, evaluateSaves, rolesFrom, toDraft } from './backtest-draft';

function game(n: number, steps: Record<number, string>, extra: Partial<Game> = {}): Game {
  const actions = draftOrder('blue').map((s, i): DraftAction => ({
    seq: i + 1, type: s.type, team: s.side === 'blue' ? 'A' : 'B', champion: steps[i] ?? `x-${n}-${i}`,
  }));
  return {
    seriesId: `s${n}`, event: '', date: `2026-01-${String(n).padStart(2, '0')}`, format: 'best-of-3', gameNumber: 1, patch: '1',
    blue: 'A', red: 'B', winner: 'A', blueLineup: [], redLineup: [], actions, ...extra,
  };
}

describe('toDraft', () => {
  it('reads side, order and result, and rejects an unfinished draft', () => {
    expect(toDraft(game(1, {}), 'B')).toMatchObject({ ourSide: 'red', firstSide: 'blue', result: 'lost' });
    expect(toDraft({ ...game(1, {}), actions: [] }, 'A')).toBeNull();
  });
});

describe('rolesFrom', () => {
  it('uses the usual place of the player', () => {
    const lineup = (top: string, jungle: string): [string, string][] => [['T', top], ['J', jungle]];
    const games = [1, 2].map((n) => game(n, {}, { blueLineup: lineup('NewTop', 'NewJungle') }));
    games.push(game(3, {}, { blueLineup: [['J', 'NewJungle'], ['T', 'NewTop']] }));
    expect(rolesFrom(games)).toMatchObject({ NewTop: 'Top', NewJungle: 'Jungle' });
  });
});

describe('evaluateGuesses', () => {
  it('tests only the chosen games, with at least ten earlier ones', () => {
    const games = Array.from({ length: 12 }, (_, i) => game(i + 1, { 6: 'Vi' }));
    const result = evaluateGuesses(games, { Vi: 'Jungle' }, (g) => g === games[11] || g === games[2]);
    expect(result['picks, new guess'].steps).toBe(10); // 5 picks for each team, in one game
    expect(result['picks, new guess'].top3).toBeGreaterThanOrEqual(1);
  });
});

describe('evaluateSaves', () => {
  const roles = { Ahri: 'Mid', Azir: 'Mid' };
  const history = Array.from({ length: 10 }, (_, i) => game(i + 1, { 6: i < 7 ? 'Ahri' : 'Azir' }));
  const series = (first: Record<number, string>, second: Record<number, string>) =>
    [first, second].map((steps, i) => game(20 + i, steps, { seriesId: 'final', format: 'best-of-5', gameNumber: i + 1 }));

  it('sees a pick that was held back and used in a later game', () => {
    const { save } = evaluateSaves([...history, ...series({ 6: 'Azir' }, { 6: 'Ahri' })], roles);
    expect(save).toMatchObject({ pickedBest: 0, pickedNext: 1, laterGames: 1, openLater: 1, pickedLater: 1 });
  });

  it('sees a best pick that was played anyway', () => {
    const { save } = evaluateSaves([...history, ...series({ 6: 'Ahri' }, {})], roles);
    expect(save).toMatchObject({ roles: 1, pickedBest: 1, laterGames: 0 });
  });
});

describe('a whole practice draft', () => {
  it('drafts a full game on the demo data: no champion twice and five roles on each side', () => {
    const demo = JSON.parse(readFileSync('public/data/demo-stats.json', 'utf8')) as StatsFile;
    const [one, two] = [demo.games[0].blue, demo.games[0].red];
    const habitsBySide = {
      blue: draftHabits(demo.games, one, two, 20, demo.roles),
      red: draftHabits(demo.games, two, one, 20, demo.roles),
    };
    const order = draftOrder('blue');
    for (const random of [0, 0.3, 0.6, 0.99]) {
      let d = newGameDraft('blue');
      for (let step = 0; step < 20; step += 1) {
        const gone = new Set(d.slots.filter((c) => c !== null));
        const choice = practiceChoice(habitsBySide[order[step].side], d, step, demo.roles, Object.keys(demo.roles), gone, random);
        d = { ...d, slots: d.slots.map((c, i) => (i === step ? choice : c)) };
      }
      expect(new Set(d.slots).size).toBe(20);
      expect(filledRoles(d, 'blue', demo.roles).size).toBe(5);
      expect(filledRoles(d, 'red', demo.roles).size).toBe(5);
    }
  });
});
