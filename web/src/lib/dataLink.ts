// dataLink.ts - "Load from a link" in Match data: is the pasted link one the app can load, and from where?
// Accepted: a GitHub repository, a folder in one, or a direct https link to a series.csv or a stats.json.
// Pure, so every rule is tested. Whether the files are really there is checked when they are downloaded.

/** What to download: series.csv (the first address that works; its .jsonl.zst feeds sit next to it), or a stats.json. */
export type DataLink = { kind: 'csv'; candidates: string[]; label: string } | { kind: 'stats'; url: string; label: string };

const RAW = 'https://raw.githubusercontent.com';
const NAME = /^[A-Za-z0-9._-]+$/; // a GitHub owner, repository or branch name
const isCsv = (path: string) => /(^|\/)series\.csv$/i.test(path);
const isJson = (path: string) => /(^|\/)stats\.json$/i.test(path);
const join = (...parts: string[]) => parts.filter(Boolean).join('/');

export const LINK_HELP =
  'A GitHub repository or folder with series.csv and the .jsonl.zst files, or a direct link to a series.csv or a stats.json.';

/** Read a pasted link. Returns what to download, or one sentence saying why the link cannot be used. */
export function parseDataLink(input: string): DataLink | string {
  const text = input.trim();
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return 'This is not a full web link. Paste one that starts with https://';
  }
  if (url.protocol !== 'https:') return 'Only secure links are accepted: the link must start with https://';
  if (url.username || url.password) return 'Links with a user name or password in them are not accepted.';

  const host = url.hostname.toLowerCase();
  let segments: string[];
  try {
    segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return 'This link has a mistake near a % sign. Copy it again from your browser.';
  }

  if (host === 'github.com' || host === 'www.github.com') {
    if (segments.some((segment) => segment.split('/').includes('..'))) {
      return 'This GitHub link is not accepted. Open the folder on GitHub and copy its link.';
    }
    const [owner, repoName = '', mode, ref, ...rest] = segments;
    const repo = repoName.replace(/\.git$/i, '');
    if (!owner || !repo || !NAME.test(owner) || !NAME.test(repo)) {
      return 'Paste the link of a GitHub repository, for example https://github.com/owner/repository';
    }
    const label = `github.com/${owner}/${repo}`;
    const root = `${RAW}/${owner}/${repo}`;
    if (!mode) {
      // The repository itself: its default branch (HEAD), in a lol folder like the official starter, or at the top.
      return { kind: 'csv', candidates: [`${root}/HEAD/lol/series.csv`, `${root}/HEAD/series.csv`], label };
    }
    if ((mode !== 'tree' && mode !== 'blob') || !ref || !NAME.test(ref)) {
      return 'Paste the repository link, or the link of a folder or file in it.';
    }
    const path = rest.join('/');
    const downloadPath = rest.map(encodeURIComponent).join('/');
    const at = `${label}${path ? `/${path}` : ''}`;
    if (mode === 'tree') {
      const folder = join(root, ref, downloadPath);
      return { kind: 'csv', candidates: [`${folder}/series.csv`, `${folder}/lol/series.csv`], label: at };
    }
    if (isCsv(path)) return { kind: 'csv', candidates: [join(root, ref, downloadPath)], label: at };
    if (isJson(path)) return { kind: 'stats', url: join(root, ref, downloadPath), label: at };
    return 'This link opens a file that is not series.csv or a stats.json.';
  }

  // Any other https address (raw.githubusercontent.com or your own server): it must name the file.
  const label = `${host}${url.pathname}`;
  if (isCsv(url.pathname)) return { kind: 'csv', candidates: [url.href], label };
  if (isJson(url.pathname)) return { kind: 'stats', url: url.href, label };
  return 'Outside GitHub, the link must end in series.csv or stats.json.';
}

/** The folder a series.csv sits in, so its feeds can be found next to it. */
export function folderOf(csvUrl: string): string {
  return csvUrl.slice(0, csvUrl.lastIndexOf('/') + 1);
}
