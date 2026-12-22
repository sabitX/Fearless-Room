// MatchData.tsx - which match data the app uses, and loading new GRID data.
//   MatchDataControl: the "Match data" button in the top bar, with the data in use at a glance.
//   MatchDataDialog: "In use" facts on the left; on the right, one click loads the data from the official GRID
//   repository, a pasted link loads it from another place (only links that pass lib/dataLink.ts can be loaded),
//   or the coach drops their own copy of the folder.
// The files are read in this browser (lib/gridLoad.ts); nothing is uploaded. The result is kept in
// IndexedDB (lib/dataStore.ts) and the page reloads, so every page uses it.

import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { clearLoaded, clearLoadNote, loadNote, saveLoaded, setLoadNote, type LoadedInfo } from '../lib/dataStore';
import { GRID_REPO, importFiles, importFromLink, importFromRepo, type ImportResult, type Progress } from '../lib/gridLoad';
import { LINK_HELP, parseDataLink } from '../lib/dataLink';
import { filesFromDrop, type DataFacts, type DataSource } from '../lib/matchData';
import { formatDate, formatRange } from '../lib/format';
import { ChevronGlyph, CrossGlyph, FolderGlyph, LockGlyph } from './Glyphs';

const GRID = 'https://grid.gg';
const n = (value: number) => value.toLocaleString('en-US');

/* ------------------------------------------------------------------ the top-bar control */

interface ControlProps {
  source: DataSource;
  facts: DataFacts;
  fromFile: boolean; // a ready-made stats.json was loaded, not GRID feeds
  onOpen: () => void;
  className?: string;
}

/** The newest game is what a coach checks first: how fresh is this? */
export function MatchDataControl({ source, facts, fromFile, onOpen, className = '' }: ControlProps) {
  const text = source === 'demo' ? 'Demo · made-up teams' : `${fromFile ? 'Stats file' : 'GRID'} · to ${formatDate(facts.lastDate)}`;
  return (
    <div className={`md-control ${className}`}>
      <button type="button" className="md-chip" aria-haspopup="dialog" onClick={onOpen}>
        <span className="md-chip-label">Match data</span>
        <span className={`md-dot is-${source}`} aria-hidden="true" />
        <span className="md-chip-text">{text}</span>
        <ChevronGlyph />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ the dialog */

interface DialogProps {
  open: boolean;
  onClose: () => void;
  source: DataSource;
  facts: DataFacts;
  loaded: LoadedInfo | null;
  confirmReplace: () => boolean; // asks first when a series is in progress
}

const TITLES: Record<DataSource | 'repo' | 'link', string> = {
  loaded: 'GRID data, loaded in this browser',
  repo: 'GRID data, from the official hackathon repository',
  link: 'Match data, loaded from a link',
  built: 'GRID data, built on this computer',
  demo: 'Demo data: made-up teams',
};

export function MatchDataDialog({ open, onClose, source, facts, loaded, confirmReplace }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const stop = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const [note] = useState(loadNote); // "Loaded 1,697 games." after the reload
  const busy = progress !== null;

  useEffect(() => clearLoadNote(), []);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const [downloading, setDownloading] = useState(false); // the load in progress downloads (repository or link)
  const [linkText, setLinkText] = useState('');
  const linkId = useId();
  // Checked while typing: only a link that passes can be loaded. Whether the files are there is checked on Load.
  const link = linkText.trim() ? parseDataLink(linkText) : null;
  const linkProblem = typeof link === 'string' ? link : '';

  function start(files: File[]) {
    if (files.length === 0) return;
    setDownloading(false);
    void load((onProgress, signal) => importFiles(files, onProgress, signal));
  }

  function startRepo() {
    setDownloading(true);
    void load(importFromRepo);
  }

  function startLink(event: FormEvent) {
    event.preventDefault();
    if (!link || typeof link === 'string') return;
    setDownloading(true);
    void load((onProgress, signal) => importFromLink(link, onProgress, signal));
  }

  async function load(work: (onProgress: (p: Progress) => void, signal: AbortSignal) => Promise<ImportResult | string>) {
    if (busy || !confirmReplace()) return;
    setError('');
    const controller = new AbortController();
    stop.current = controller;
    setProgress({ done: 0, total: 0 });
    try {
      const result = await work(setProgress, controller.signal);
      if (typeof result === 'string') {
        setError(result);
        return;
      }
      await saveLoaded({ stats: result.stats, info: result.info });
      const extra = [
        result.missing > 0 && `${n(result.missing)} series in series.csv had no file`,
        result.failed > 0 && `${n(result.failed)} files could not be read and were skipped`,
      ].filter(Boolean);
      setLoadNote(`Loaded ${n(result.info.games)} games.${extra.length ? ` Note: ${extra.join('; ')}.` : ''}`);
      window.location.reload();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(e instanceof Error ? e.message : String(e));
    } finally {
      stop.current = null;
      setProgress(null);
    }
  }

  function chosen(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = ''; // choosing the same folder again still works
    void start(files);
  }

  function dropped(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(false);
    if (busy) return;
    filesFromDrop(event.dataTransfer).then(start, () => setError('The dropped files could not be read. Try Choose folder.'));
  }

  async function remove() {
    if (!confirmReplace()) return;
    await clearLoaded();
    window.location.reload();
  }

  const close = () => !busy && onClose();
  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <dialog
      ref={dialog}
      className="md-dialog"
      aria-labelledby="md-title"
      onCancel={(e) => {
        e.preventDefault(); // Esc: close through React state, and never in the middle of reading
        close();
      }}
      onClick={(e) => e.target === dialog.current && close()} // a click on the dark backdrop
    >
      <div className="md-head">
        <h2 id="md-title">Match data</h2>
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Close" onClick={close} disabled={busy}>
          <CrossGlyph size={14} />
        </button>
      </div>

      <div className="md-body">
        <section className="md-inuse" aria-labelledby="md-inuse-title">
          <p className="md-eyebrow" id="md-inuse-title">In use</p>
          <p className="md-source">
            <span className={`md-dot is-${source}`} aria-hidden="true" />
            {loaded?.from === 'file' ? 'Stats file, loaded in this browser' : TITLES[loaded?.from === 'repo' || loaded?.from === 'link' ? loaded.from : source]}
          </p>
          <dl className="md-facts">
            <dt>Games</dt>
            <dd className="mono">{n(facts.games)}</dd>
            <dt>Series</dt>
            <dd className="mono">{n(facts.series)}</dd>
            {source !== 'demo' && (
              <>
                <dt>Leagues</dt>
                <dd>{facts.leagues.join(' · ')}</dd>
              </>
            )}
            <dt>Dates</dt>
            <dd>
              {formatRange(facts.firstDate, facts.lastDate)}
            </dd>
            {loaded && (
              <>
                <dt>Loaded</dt>
                <dd>{formatDate(loaded.loadedAt)}</dd>
              </>
            )}
            {loaded?.link && (
              <>
                <dt>From</dt>
                <dd className="md-link-from">{loaded.link}</dd>
              </>
            )}
          </dl>
          {source === 'demo' && (
            <p className="md-hint">
              GRID match data can't be hosted on this site, so the demo uses made-up teams. Load it from the official
              repository to see real pro games.
            </p>
          )}
          {note && <p className="md-done" role="status">{note}</p>}
          {loaded && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={remove} disabled={busy}>
              Remove loaded data
            </button>
          )}
        </section>

        <section className="md-load" aria-labelledby="md-load-title">
          <p className="md-eyebrow" id="md-load-title">Load new data</p>
          <div className="md-repo">
            <button type="button" className={`btn ${source === 'demo' ? 'btn-amber' : 'btn-ghost'}`} onClick={startRepo} disabled={busy}>
              {loaded?.from === 'repo' ? 'Load again from the official GRID repository' : 'Load from the official GRID repository'}
            </button>
            <p>
              Downloads the League of Legends data of the Cloud9 x JetBrains hackathon (745 series, about 356 MB) from{' '}
              <a href={GRID_REPO} target="_blank" rel="noreferrer">
                GitHub
              </a>{' '}
              straight into this browser. About 2 to 3 minutes on a fast connection.
            </p>
          </div>
          <form className="md-link" onSubmit={startLink} noValidate>
            <label htmlFor={linkId}>Or load from a link</label>
            <div className="md-link-row">
              <input
                id={linkId}
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://github.com/owner/repository"
                value={linkText}
                onChange={(e) => setLinkText(e.target.value)}
                aria-invalid={linkProblem ? true : undefined}
                aria-describedby={`${linkId}-hint`}
                disabled={busy}
              />
              <button type="submit" className="btn btn-ghost" disabled={busy || !link || !!linkProblem}>
                Load
              </button>
            </div>
            <p id={`${linkId}-hint`} className={linkProblem ? 'md-link-hint is-bad' : 'md-link-hint'} aria-live="polite">
              {linkProblem || (link && typeof link !== 'string' ? `Ready to load from ${link.label}.` : LINK_HELP)}
            </p>
          </form>
          <p className="md-or">Or use your own copy</p>
          <div
            className={['md-drop', over && 'is-over', busy && 'is-busy'].filter(Boolean).join(' ')}
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy) setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={dropped}
          >
            {busy ? (
              <div className="md-progress">
                <span>
                  {progress.total === 0 ? 'Starting...' : (
                    <>
                      {downloading ? 'Downloading and reading' : 'Reading'} series <span className="mono">{n(progress.done)}</span> of{' '}
                      <span className="mono">{n(progress.total)}</span>
                    </>
                  )}
                </span>
                <span className="md-track" role="progressbar" aria-label="Reading the GRID files" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <span style={{ width: `${pct}%` }} />
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => stop.current?.abort()}>
                  Stop
                </button>
              </div>
            ) : (
              <>
                <FolderGlyph className="md-folder" />
                <strong>Drop the GRID data folder here</strong>
                <span className="muted">or</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => folderInput.current?.click()}>
                  Choose folder
                </button>
              </>
            )}
          </div>
          {error && <p className="md-error" role="alert">{error}</p>}
          <div className="md-more">
            <button type="button" className="link-btn" onClick={() => fileInput.current?.click()} disabled={busy}>
              Load a stats.json instead
            </button>
            <details className="md-where">
              <summary>Where do I get the files?</summary>
              <ol>
                <li>
                  <b>Get the data.</b> League of Legends match data comes from <a href={GRID}>GRID</a>, the official esports
                  data provider. Your organisation needs its own GRID data licence; Fearless Room does not supply data.
                </li>
                <li>
                  <b>Prepare one folder.</b> It holds <code>series.csv</code>, with one row per series (series_id, event,
                  scheduled_start, teams, file), and the <code>.jsonl.zst</code> event feed of each series named in it.
                </li>
                <li>
                  <b>Load it.</b> Drop the folder on the box above, or click Choose folder. About 750 series take a minute.
                </li>
                <li>
                  <b>Keep it current.</b> After new matches, add their feeds and rows to <code>series.csv</code> and load the
                  folder again. The new data replaces the old.
                </li>
              </ol>
            </details>
          </div>
          <input ref={folderInput} type="file" hidden multiple onChange={chosen} {...{ webkitdirectory: '' }} />
          <input ref={fileInput} type="file" hidden multiple accept=".json,.zst,.csv" onChange={chosen} />
        </section>
      </div>

      <p className="md-foot">
        <LockGlyph size={14} />
        Read in this browser only. Nothing is uploaded, even if your browser calls it uploading.
      </p>
    </dialog>
  );
}
