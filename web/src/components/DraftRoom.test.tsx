// @vitest-environment jsdom
// The live draft can be operated from the keyboard, including when a champion is Fearless-locked.

import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { newGameDraft, NO_BAN } from '../lib/draft';
import type { Game, GameDraft } from '../types';
import { DraftRoom } from './DraftRoom';
import { HOLD_MS } from './HoldButton';

const CHAMPIONS = ['Ahri', 'Jax', 'Lux'];
const ROLES = { Ahri: 'Mid', Jax: 'Top', Lux: 'Support' };

beforeAll(() => {
  window.matchMedia ??= (() => ({
    matches: false,
    media: '',
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  })) as typeof window.matchMedia;
});
afterEach(cleanup);

const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

function setup(initialSeries: GameDraft[] = [newGameDraft('blue')], allGames: Game[] = []) {
  function TestRoom() {
    const [series, setSeries] = useState(initialSeries);
    return (
      <DraftRoom
        myTeam="Blue Team"
        opponent="Red Team"
        series={series}
        setSeries={setSeries}
        banPlan={[]}
        setBanPlan={() => {}}
        resetBanPlan={null}
        onNewSeries={() => {}}
        gamesInSeries={3}
        champions={CHAMPIONS}
        roles={ROLES}
        allGames={allGames}
        opponentGames={[]}
        opponentPool={[]}
        ourPool={[]}
        ourSampleSize={0}
        isDemo={false}
        inExample={false}
        practice={false}
        setPractice={() => {}}
        fileError=""
        onSaveFile={() => {}}
        onOpenFile={() => {}}
        onExample={null}
        onOpenData={() => {}}
      />
    );
  }

  return render(<TestRoom />);
}

describe('DraftRoom keyboard access', () => {
  it('chooses a champion with Enter, locks it with a held Enter, then undoes with Space', async () => {
    setup();
    const search = screen.getByRole('searchbox', { name: 'Search champions' });
    fireEvent.change(search, { target: { value: 'Ahri' } });
    fireEvent.keyDown(search, { key: 'Enter' });

    const hold = screen.getByRole('button', { name: /Hold to ban Ahri/ });
    expect(document.activeElement).toBe(hold);
    fireEvent.keyDown(hold, { key: 'Enter' });
    await wait(HOLD_MS + 150);
    fireEvent.keyUp(hold, { key: 'Enter' });

    const undo = screen.getByRole('button', { name: 'Undo: Ahri ban' }) as HTMLButtonElement;
    expect(undo.disabled).toBe(false);
    expect(document.activeElement).toBe(search);
    fireEvent.keyDown(undo, { key: ' ' });
    fireEvent.keyUp(undo, { key: ' ' });
    fireEvent.click(undo);

    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Choose a champion')).toBeTruthy();
  });

  it('uses one grid tab stop with arrow navigation and keeps outside buttons tabbable', () => {
    const earlier = newGameDraft('blue');
    earlier.slots[6] = 'Ahri';
    earlier.result = 'won';
    const live = newGameDraft('blue');
    const { container } = setup([earlier, live]);

    const locked = screen.getByRole('button', { name: 'Ahri, Mid, locked by Fearless in Game 1' });
    expect(locked.getAttribute('aria-disabled')).toBe('true');

    const grid = screen.getByRole('group', { name: 'Champions, use the arrow keys to move' });
    const tiles = [...grid.querySelectorAll<HTMLButtonElement>('.ctile')];
    expect(tiles.filter((tile) => tile.tabIndex === 0)).toHaveLength(1);
    expect(tiles[0].tabIndex).toBe(0);
    tiles[0].focus();
    fireEvent.keyDown(tiles[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tiles[1]);
    expect(tiles.filter((tile) => tile.tabIndex === 0)).toHaveLength(1);
    expect(tiles[1].tabIndex).toBe(0);

    const enabledButtonsOutsideGrid = [...container.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
      .filter((button) => !grid.contains(button));
    expect(enabledButtonsOutsideGrid.length).toBeGreaterThan(0);
    expect(enabledButtonsOutsideGrid.every((button) => button.tabIndex >= 0)).toBe(true);

    fireEvent.click(locked);
    const search = screen.getByRole('searchbox', { name: 'Search champions' });
    fireEvent.change(search, { target: { value: 'Ahri' } });
    fireEvent.keyDown(search, { key: 'Enter' });
    expect((screen.getByRole('button', { name: /Hold to ban/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('cancels the accessible lock confirmation with Escape and returns focus to the lock button', () => {
    setup();
    const search = screen.getByRole('searchbox', { name: 'Search champions' });
    fireEvent.change(search, { target: { value: 'Ahri' } });
    fireEvent.keyDown(search, { key: 'Enter' });
    const hold = screen.getByRole('button', { name: /Hold to ban Ahri/ });
    fireEvent.click(hold);

    screen.getByRole('group', { name: 'Ban Ahri?' });
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    expect(document.activeElement).toBe(confirm);
    fireEvent.keyDown(confirm, { key: 'Escape' });

    expect(screen.queryByRole('group', { name: 'Ban Ahri?' })).toBeNull();
    expect(document.activeElement).toBe(hold);
  });

  it('cancels the accessible lock confirmation with Cancel and returns focus to the lock button', () => {
    setup();
    const search = screen.getByRole('searchbox', { name: 'Search champions' });
    fireEvent.change(search, { target: { value: 'Ahri' } });
    fireEvent.keyDown(search, { key: 'Enter' });
    const hold = screen.getByRole('button', { name: /Hold to ban Ahri/ });
    fireEvent.click(hold);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('group', { name: 'Ban Ahri?' })).toBeNull();
    expect(document.activeElement).toBe(hold);
  });
});

describe('DraftRoom sides and missed bans', () => {
  // Blue Team won every earlier game, so it is the clear favourite.
  const games = Array.from({ length: 12 }, (_, i): Game => ({
    seriesId: String(i), event: 'E', date: `2026-01-${10 + i}`, format: 'best-of-1', gameNumber: 1, patch: '1',
    blue: 'Blue Team', red: 'Red Team', winner: 'Blue Team', blueLineup: [], redLineup: [], actions: [],
  }));
  const widthOf = (container: HTMLElement, part: string) => parseFloat(container.querySelector<HTMLElement>(`.win-chance-${part}`)!.style.width);

  it.each(['blue', 'red'] as const)('paints our win chance in the colour of our side (%s)', (side) => {
    const { container } = setup([newGameDraft(side)], games);
    const ours = widthOf(container, side);
    const theirs = widthOf(container, side === 'blue' ? 'red' : 'blue');
    expect(ours).toBeGreaterThan(theirs);
    expect(ours).toBeLessThanOrEqual(70);
    expect(screen.getByText(side === 'blue' ? /Blue is Blue Team, coral is Red Team/ : /Blue is Red Team, coral is Blue Team/)).toBeTruthy();
  });

  it('lets a team miss a ban, twice, and locks nothing', () => {
    setup();
    for (const next of ['Red ban 1', 'Blue ban 2']) {
      fireEvent.click(screen.getByRole('button', { name: 'No ban' }));
      fireEvent.click(screen.getByRole('button', { name: /Hold to skip this ban/ }));
      screen.getByRole('group', { name: 'Skip this ban?' });
      fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
      expect(screen.getAllByText(next).length).toBeGreaterThan(0);
    }
    expect(screen.getByRole('button', { name: 'Undo: no ban' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /, open$/ })).toHaveLength(CHAMPIONS.length);
  });

  it('has no No ban button for a pick', () => {
    const live = newGameDraft('blue');
    live.slots.fill(NO_BAN, 0, 6);
    setup([live]);
    expect(screen.queryByRole('button', { name: 'No ban' })).toBeNull();
  });
});
