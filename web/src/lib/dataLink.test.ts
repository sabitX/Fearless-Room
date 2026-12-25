import { describe, expect, it } from 'vitest';
import { folderOf, parseDataLink } from './dataLink';

const RAW = 'https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter';

describe('parseDataLink: links that work', () => {
  it('reads a GitHub repository link, looking in its lol folder first', () => {
    expect(parseDataLink(' https://github.com/cloud9esports/stl-hackathon-2026-grid-starter ')).toEqual({
      kind: 'csv',
      candidates: [`${RAW}/HEAD/lol/series.csv`, `${RAW}/HEAD/series.csv`],
      label: 'github.com/cloud9esports/stl-hackathon-2026-grid-starter',
    });
    expect(parseDataLink('https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git/')).toMatchObject({
      candidates: [`${RAW}/HEAD/lol/series.csv`, `${RAW}/HEAD/series.csv`],
    });
  });

  it('reads a folder link on a branch', () => {
    expect(parseDataLink('https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/tree/main/lol')).toMatchObject({
      kind: 'csv',
      candidates: [`${RAW}/main/lol/series.csv`, `${RAW}/main/lol/lol/series.csv`],
      label: 'github.com/cloud9esports/stl-hackathon-2026-grid-starter/lol',
    });
  });

  it('reads a link to the file itself, on GitHub or elsewhere', () => {
    expect(parseDataLink('https://github.com/a/b/blob/main/lol/series.csv')).toMatchObject({
      kind: 'csv',
      candidates: ['https://raw.githubusercontent.com/a/b/main/lol/series.csv'],
    });
    expect(parseDataLink('https://github.com/a/b/blob/main/data/stats.json')).toMatchObject({
      kind: 'stats',
      url: 'https://raw.githubusercontent.com/a/b/main/data/stats.json',
    });
    expect(parseDataLink(`${RAW}/main/lol/series.csv`)).toMatchObject({ kind: 'csv', candidates: [`${RAW}/main/lol/series.csv`] });
    expect(parseDataLink('https://data.example.org/lol/stats.json')).toMatchObject({ kind: 'stats', label: 'data.example.org/lol/stats.json' });
  });

  it('encodes decoded GitHub path segments in download addresses', () => {
    expect(parseDataLink('https://github.com/a/b/blob/main/x%23y/stats.json')).toMatchObject({
      kind: 'stats',
      url: 'https://raw.githubusercontent.com/a/b/main/x%23y/stats.json',
      label: 'github.com/a/b/x#y/stats.json',
    });
    expect(parseDataLink('https://github.com/a/b/tree/main/folder%20name')).toMatchObject({
      kind: 'csv',
      candidates: [
        'https://raw.githubusercontent.com/a/b/main/folder%20name/series.csv',
        'https://raw.githubusercontent.com/a/b/main/folder%20name/lol/series.csv',
      ],
      label: 'github.com/a/b/folder name',
    });
  });
});

describe('parseDataLink: links that are refused, with the reason', () => {
  it.each([
    ['', 'not a full web link'],
    ['github.com/a/b', 'not a full web link'],
    ['http://github.com/a/b', 'start with https://'],
    ['ftp://example.org/series.csv', 'start with https://'],
    ['https://user:secret@example.org/series.csv', 'user name or password'],
    ['https://github.com/', 'link of a GitHub repository'],
    ['https://github.com/onlyowner', 'link of a GitHub repository'],
    ['https://github.com/a/b/issues/1', 'link of a folder or file'],
    ['https://github.com/a/b/blob/main/README.md', 'not series.csv or a stats.json'],
    ['https://example.org/data/', 'must end in series.csv or stats.json'],
    ['https://example.org/other.csv', 'must end in series.csv or stats.json'],
    ['https://example.org/data/config.json', 'stats.json'],
    ['https://example.org/a%', 'This link has a mistake near a % sign. Copy it again from your browser.'],
    ['https://example.org/%zz/stats.json', 'This link has a mistake near a % sign. Copy it again from your browser.'],
    ['https://github.com/a/b/tree/main/100%/x', 'This link has a mistake near a % sign. Copy it again from your browser.'],
    ['https://github.com/a/b/tree/main/..%2F..%2F..%2Fc%2Fd', 'This GitHub link is not accepted. Open the folder on GitHub and copy its link.'],
  ])('%s', (link, reason) => {
    const result = parseDataLink(link);
    expect(typeof result).toBe('string');
    expect(result).toContain(reason);
  });
});

describe('folderOf', () => {
  it('gives the folder a file sits in', () => {
    expect(folderOf(`${RAW}/HEAD/lol/series.csv`)).toBe(`${RAW}/HEAD/lol/`);
  });
});
