// dataStore.ts - keep match data the coach loaded (see DataLoader) in this browser, so the next visit opens with it.
// IndexedDB, not localStorage: the file is about 3 MB, more than localStorage reliably holds.
// Nothing here is sent anywhere. "Remove loaded data" deletes it; so does clearing the site's data in the browser.

import type { StatsFile } from '../types';

export interface LoadedInfo {
  from: 'grid' | 'repo' | 'file' | 'link'; // GRID feed files chosen by the coach, the official GRID repository, a ready-made stats.json, or a link
  link?: string; // where a link load came from, e.g. github.com/owner/repo
  series: number; // series read (0 for a ready-made file)
  games: number;
  firstDate: string;
  lastDate: string;
  loadedAt: string; // ISO time
}

export interface LoadedData {
  stats: StatsFile;
  info: LoadedInfo;
}

const DB = 'fearless-room';
const STORE = 'data';
const KEY = 'loaded';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('This browser cannot keep data (no IndexedDB).'));
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open the browser storage.'));
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? new Error('Browser storage failed.'));
      tx.onabort = () => reject(tx.error ?? new Error('Browser storage is full or blocked.'));
    });
  } finally {
    db.close();
  }
}

/** The loaded data, or null when there is none (or the browser cannot keep it). */
export async function getLoaded(): Promise<LoadedData | null> {
  try {
    const value = await run('readonly', (store) => store.get(KEY) as IDBRequest<LoadedData | undefined>);
    return value && Array.isArray(value.stats?.games) ? value : null;
  } catch {
    return null;
  }
}

export function saveLoaded(data: LoadedData): Promise<IDBValidKey> {
  return run('readwrite', (store) => store.put(data, KEY));
}

export function clearLoaded(): Promise<undefined> {
  return run('readwrite', (store) => store.delete(KEY));
}

/** The summary shown to the coach, from the finished file. */
export function describe(stats: StatsFile, from: LoadedInfo['from'], series: number, link?: string): LoadedInfo {
  const dates = stats.games.map((g) => g.date).sort();
  const info: LoadedInfo = { from, series, games: stats.games.length, firstDate: dates[0] ?? '', lastDate: dates[dates.length - 1] ?? '', loadedAt: new Date().toISOString() };
  return link ? { ...info, link } : info;
}

/* A one-time message for after the reload that follows a load ("Loaded 1,697 games."). */
const NOTE_KEY = 'fearless-room-load-note';
export const loadNote = () => sessionStorage.getItem(NOTE_KEY) ?? '';
export const setLoadNote = (text: string) => sessionStorage.setItem(NOTE_KEY, text);
export const clearLoadNote = () => sessionStorage.removeItem(NOTE_KEY);
