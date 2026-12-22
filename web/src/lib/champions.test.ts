import { describe, expect, it } from 'vitest';
import { allChampions, searchChampions, USUAL_ROLES } from './champions';

describe('allChampions', () => {
  it('has the full list once each, and adds newer champions from the data', () => {
    const all = allChampions(['Vi', 'Brand New Champion']);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(Object.keys(USUAL_ROLES).length + 1);
    for (const name of ['Teemo', 'Katarina', 'Nunu & Willump', "Bel'Veth", 'Brand New Champion']) expect(all).toContain(name);
  });
});

describe('searchChampions', () => {
  const all = allChampions([]);
  it('puts the best match first', () => {
    expect(searchChampions(all, 'vi')[0]).toBe('Vi');
    expect(searchChampions(all, 'ja')[0]).toBe('Janna');
    expect(searchChampions(all, 'sin')[0]).toBe('Singed');
  });
  it('does not need apostrophes, spaces or capitals', () => {
    expect(searchChampions(all, 'ksante')[0]).toBe("K'Sante");
    expect(searchChampions(all, ' LEE sin')[0]).toBe('Lee Sin');
  });
  it('knows the short names coaches use', () => {
    expect(['tf', 'mf', 'j4', 'gp', 'xz', 'lb', 'asol'].map((q) => searchChampions(all, q)[0])).toEqual([
      'Twisted Fate', 'Miss Fortune', 'Jarvan IV', 'Gangplank', 'Xin Zhao', 'LeBlanc', 'Aurelion Sol',
    ]);
  });
  it('returns everything for an empty search and nothing for nonsense', () => {
    expect(searchChampions(all, '  ')).toEqual(all);
    expect(searchChampions(all, 'qqqq')).toEqual([]);
  });
});
