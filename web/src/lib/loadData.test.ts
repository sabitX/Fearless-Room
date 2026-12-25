import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StatsFile } from '../types';

const { getLoaded } = vi.hoisted(() => ({ getLoaded: vi.fn() }));

vi.mock('./dataStore', () => ({ getLoaded }));

import { loadData } from './loadData';

const coachStats: StatsFile = { roles: { Coach: 'coach' }, games: [] };
const realStats: StatsFile = { roles: { Real: 'real' }, games: [] };
const demoStats: StatsFile = { roles: { Demo: 'demo' }, games: [] };
const loadedInfo = {
  from: 'file' as const,
  series: 0,
  games: 0,
  firstDate: '',
  lastDate: '',
  loadedAt: '2026-12-25T00:00:00.000Z',
};

function response(body: string, ok = true): Response {
  return { ok, text: async () => body } as Response;
}

describe('loadData', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.clearAllMocks();
    getLoaded.mockResolvedValue(null);
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses the coach-loaded data before either file', async () => {
    getLoaded.mockResolvedValue({ stats: coachStats, info: loadedInfo });

    await expect(loadData()).resolves.toEqual({ stats: coachStats, isDemo: false, loaded: loadedInfo });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses the real file before the demo file', async () => {
    fetchMock.mockResolvedValueOnce(response(JSON.stringify(realStats)));

    await expect(loadData()).resolves.toEqual({ stats: realStats, isDemo: false, loaded: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('./data/stats.json');
  });

  it('uses the demo file when the real file is missing', async () => {
    fetchMock
      .mockResolvedValueOnce(response('', false))
      .mockResolvedValueOnce(response(JSON.stringify(demoStats)));

    await expect(loadData()).resolves.toEqual({ stats: demoStats, isDemo: true, loaded: null });
    expect(fetchMock.mock.calls).toEqual([['./data/stats.json'], ['./data/demo-stats.json']]);
  });

  it('falls back to the demo file when the real-file request returns HTML', async () => {
    fetchMock
      .mockResolvedValueOnce(response('<!doctype html><html></html>'))
      .mockResolvedValueOnce(response(JSON.stringify(demoStats)));

    await expect(loadData()).resolves.toEqual({ stats: demoStats, isDemo: true, loaded: null });
    expect(fetchMock.mock.calls).toEqual([['./data/stats.json'], ['./data/demo-stats.json']]);
  });

  it('throws when the coach data and both files are missing', async () => {
    fetchMock
      .mockResolvedValueOnce(response('', false))
      .mockResolvedValueOnce(response('', false));

    await expect(loadData()).rejects.toThrow('No data found. Run scripts/build_stats.py first (see README).');
    expect(fetchMock.mock.calls).toEqual([['./data/stats.json'], ['./data/demo-stats.json']]);
  });
});