// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { USUAL_ROLES } from '../lib/champions';
import { newGameDraft } from '../lib/draft';
import type { ChampionCount } from '../lib/stats';
import type { DraftAction, Game, GameDraft } from '../types';
import { PrintBrief } from './PrintBrief';

afterEach(cleanup);

const MY_TEAM = 'The Magnificently Prepared Blue-Side Championship Team';
const OPPONENT = 'The Exceptionally Well-Scouted Red-Side Challenger Organization';
const ROLE_NAMES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];
const PICK_SLOTS = [6, 7, 8, 9, 10, 11, 16, 17, 18, 19];

const LOCKED_BY_ROLE = Object.fromEntries(
  ROLE_NAMES.map((role) => [role, Object.keys(USUAL_ROLES).filter((champion) => USUAL_ROLES[champion] === role).slice(0, 8)]),
);
const LOCKED = ROLE_NAMES.flatMap((role) => LOCKED_BY_ROLE[role]);
const OPEN_BY_ROLE = Object.fromEntries(
  ROLE_NAMES.map((role) => [role, Object.keys(USUAL_ROLES).filter((champion) => USUAL_ROLES[champion] === role).slice(8, 18)]),
);
const BAN_BY_ROLE = Object.fromEntries(ROLE_NAMES.map((role) => [role, OPEN_BY_ROLE[role][0]]));
const BAN_ORDER = [...ROLE_NAMES].reverse().map((role) => BAN_BY_ROLE[role]);

const ourPool: ChampionCount[] = ROLE_NAMES.flatMap((role) =>
  OPEN_BY_ROLE[role].map((champion, index) => ({ champion, count: 20 - index, wins: 10 - index })),
);

function opponentGame(gameNumber: number): Game {
  const actions: DraftAction[] = BAN_ORDER.flatMap((champion, index): DraftAction[] =>
    gameNumber === index
      ? [{ seq: 7 + index, type: 'pick', team: OPPONENT, champion }]
      : [{ seq: index + 1, type: 'ban', team: MY_TEAM, champion }],
  );
  return {
    seriesId: `scout-${gameNumber}`,
    event: 'Regional League',
    date: `2026-06-${String(gameNumber + 1).padStart(2, '0')}`,
    format: 'best-of-5',
    gameNumber: gameNumber + 1,
    patch: '16.10',
    blue: MY_TEAM,
    red: OPPONENT,
    winner: gameNumber < 3 ? OPPONENT : MY_TEAM,
    blueLineup: [],
    redLineup: [],
    actions,
  };
}

const opponentGames = Array.from({ length: 5 }, (_, i) => opponentGame(i));

function finishedGame(champions: string[], result: 'won' | 'lost'): GameDraft {
  const game = newGameDraft('blue');
  PICK_SLOTS.forEach((slot, index) => {
    game.slots[slot] = champions[index];
  });
  game.result = result;
  return game;
}

function seriesWithFortyLocks(): GameDraft[] {
  return [
    ...Array.from({ length: 4 }, (_, game) => finishedGame(LOCKED.slice(game * 10, (game + 1) * 10), game % 2 === 0 ? 'won' : 'lost')),
    newGameDraft('blue'),
  ];
}

function props(series: GameDraft[]) {
  return {
    myTeam: MY_TEAM,
    opponent: OPPONENT,
    allGames: opponentGames,
    roles: USUAL_ROLES,
    opponentGames,
    ourPool,
    warning: '',
    series,
    banPlan: BAN_ORDER,
    gamesInSeries: 5,
  };
}

describe('PrintBrief', () => {
  it('prints both teams, the coach’s ban order, all Fearless locks, and open picks for every role', () => {
    const { container } = render(<PrintBrief {...props(seriesWithFortyLocks())} />);

    expect(screen.getByRole('heading', { level: 2, name: `Pre-match brief: ${MY_TEAM} vs ${OPPONENT}` })).toBeTruthy();
    const banItems = [...container.querySelectorAll('.print-ban-plan li')];
    expect(banItems.map((item) => item.querySelector('strong')?.textContent)).toEqual(BAN_ORDER);
    expect(banItems.every((item) => item.textContent?.includes('limited evidence') && item.textContent.includes('we play it too'))).toBe(true);

    const lockedHeading = screen.getByRole('heading', { level: 3, name: 'Locked by Fearless: 40 champions, for both teams' });
    expect(lockedHeading).toBeTruthy();
    const lockedTable = container.querySelector('.brief-locked');
    for (const champion of LOCKED) expect(lockedTable?.textContent).toContain(champion);

    const openTable = container.querySelectorAll('.brief table.even')[1];
    expect([...openTable.querySelectorAll('thead th')].map((heading) => heading.textContent)).toEqual(ROLE_NAMES);
    for (const role of ROLE_NAMES) {
      expect(OPEN_BY_ROLE[role]).toHaveLength(10);
      for (const champion of OPEN_BY_ROLE[role].slice(0, 3)) expect(openTable.textContent).toContain(champion);
    }
  });

  it('shows open picks when no champions have been locked yet', () => {
    const { container } = render(<PrintBrief {...props([newGameDraft('blue')])} />);

    expect(screen.queryByRole('heading', { name: /Locked by Fearless/ })).toBeNull();
    const openTable = container.querySelectorAll('.brief table.even')[1];
    for (const role of ROLE_NAMES) {
      for (const champion of OPEN_BY_ROLE[role].slice(0, 3)) expect(openTable.textContent).toContain(champion);
    }
    expect(container.querySelector('.brief')).toBeTruthy();
  });
});