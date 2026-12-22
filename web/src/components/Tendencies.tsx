// Tendencies.tsx - Feature 1: what the opponent picks and bans in each draft phase.
// Every number comes with its evidence, e.g. "7 of 10 games".

import { useMemo, useState } from 'react';
import type { Game } from '../types';
import { PHASES, type Side } from '../lib/draft';
import { draftByStage, filterGames, gamesOf, patchesOf, record, tendenciesByPhase, type GameStage } from '../lib/stats';
import { formatRange } from '../lib/format';

interface Props {
  opponent: string;
  allGames: Game[];
  sample: number; // keep their last N games after filtering (0 = all)
  topN?: number;
}

/** top = the highest count in its list. Ties all count as top, so no champion looks more common than it is. */
function TendencyRow({ champion, count, games, top }: { champion: string; count: number; games: number; top: boolean }) {
  const width = games > 0 ? (count / games) * 100 : 0;

  return (
    <li className={top ? 'tendency-row top' : 'tendency-row'}>
      <div className="tendency-row-head">
        <strong>{champion}</strong>
        <span className="evidence">
          <span className="mono">{count}</span> of <span className="mono">{games}</span><span className="unit"> {games === 1 ? 'game' : 'games'}</span>
        </span>
      </div>
      <div className="stat-bar tendency-bar" aria-hidden="true">
        <div style={{ width: `${width}%` }} />
      </div>
    </li>
  );
}

const stageRange = (s: { from: string; to: string }) => formatRange(s.from, s.to);
const patchRange = (s: { patchFrom: string; patchTo: string }) =>
  s.patchFrom === s.patchTo ? `patch ${s.patchFrom}` : `patches ${s.patchFrom} to ${s.patchTo}`;

export function Tendencies({ opponent, allGames, sample, topN = 5 }: Props) {
  const [patch, setPatch] = useState('');
  const [side, setSide] = useState<Side | ''>('');
  const [stage, setStage] = useState<GameStage | ''>('');

  const patches = useMemo(() => patchesOf(allGames, opponent), [allGames, opponent]);
  // Filter first, then take the newest N, so "last 20" means 20 games that match.
  const games = useMemo(
    () => gamesOf(filterGames(allGames, opponent, { patch, side, stage }), opponent, sample),
    [allGames, opponent, patch, side, stage, sample],
  );
  const byStage = useMemo(
    () => draftByStage(allGames, opponent, { patch, side }, sample),
    [allGames, opponent, patch, side, sample],
  );

  // Usually every stage covers the same dates (each series has a Game 1 and 2): then say it once, not three times.
  const stagesWithGames = (['1', '2', '3+'] as const).map((k) => byStage[k]).filter((s) => s.games > 0);
  const datesShared =
    stagesWithGames.length > 1 && stagesWithGames.every((s) => s.from === stagesWithGames[0].from && s.to === stagesWithGames[0].to);

  const n = games.length;
  const byPhase = tendenciesByPhase(games, opponent);
  const { wins, losses } = record(games, opponent);

  return (
    <section className="tendencies">
      <h2>{opponent}: draft tendencies</h2>
      <div className="controls open">
        <label>
          Patch
          <select value={patch} onChange={(e) => setPatch(e.target.value)}>
            <option value="">All patches</option>
            {patches.map((p) => (
              <option key={p.patch} value={p.patch}>
                {p.patch} ({p.games} {p.games === 1 ? 'game' : 'games'})
              </option>
            ))}
          </select>
        </label>
        <label>
          Side
          <select value={side} onChange={(e) => setSide(e.target.value as Side | '')}>
            <option value="">Both sides</option>
            <option value="blue">Blue side</option>
            <option value="red">Red side</option>
          </select>
        </label>
        <label>
          Game in series
          <select value={stage} onChange={(e) => setStage(e.target.value as GameStage | '')}>
            <option value="">All games</option>
            <option value="1">Game 1</option>
            <option value="2">Game 2</option>
            <option value="3+">Games 3 to 5</option>
          </select>
        </label>
      </div>

      {n === 0 ? (
        <p>No games found for {opponent} with these filters.</p>
      ) : (
        <>
          <p className="record">
            <span className="big-num">
              {wins} <span className="big-of">{wins === 1 ? 'win' : 'wins'}</span> {losses} <span className="big-of">{losses === 1 ? 'loss' : 'losses'}</span>
            </span>
          </p>
          <p className="muted">
            Based on {n} {n === 1 ? 'game' : 'games'}, {formatRange(games[0].date, games[n - 1].date)}.
            {n < 5 && ' This is a small sample, so treat it as a hint only.'}
          </p>

          <div className="grid-4 phase-grid">
            {PHASES.map((phase) => (
              <div className="panel phase-panel" key={phase}>
                <h3>{phase}</h3>
                {byPhase[phase].length === 0 && <p className="muted">No data</p>}
                <ol>
                  {byPhase[phase].slice(0, topN).map((row) => (
                    <TendencyRow key={row.champion} champion={row.champion} count={row.count} games={n} top={row.count === byPhase[phase][0].count} />
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </>
      )}

      <section className="series-comparison">
        <h2>How their draft changes during a series</h2>
        {datesShared ? (
          <p className="muted">All stages use games from {stageRange(stagesWithGames[0])}, {patchRange(stagesWithGames[0])}.</p>
        ) : (
          <p className="muted">
            Each column uses {sample > 0 ? `their last ${sample} games` : 'all their games'} of that stage, so it can reach
            further back than the numbers above. Check the dates and patches before you trust an old habit.
          </p>
        )}
        <div className="grid-4 stage-grid">
          {([
            ['1', 'Game 1'],
            ['2', 'Game 2'],
            ['3+', 'Games 3 to 5'],
          ] as const).map(([stageKey, title]) => {
            const summary = byStage[stageKey];
            return (
              <div className="panel stage-panel" key={stageKey}>
                <h3>{title}</h3>
                <p className="muted stage-games">
                  {summary.games === 0 ? 'No games' : `${summary.games} ${summary.games === 1 ? 'game' : 'games'}`}
                  {summary.games > 0 && !datesShared && (
                    <span className="stage-dates">
                      {stageRange(summary)}
                      <br />
                      {patchRange(summary)}
                    </span>
                  )}
                </p>
                {summary.games > 0 && summary.games < 5 && (
                  <p className="muted stage-warning">Small sample, so treat it as a hint only.</p>
                )}
                <div className="stage-lists">
                  <div className="stage-list-group">
                    <h4 className="stage-heading">Top picks</h4>
                    {summary.picks.length === 0 ? (
                      <p className="muted">No data</p>
                    ) : (
                      <ol>
                        {summary.picks.map((row) => (
                          <TendencyRow key={row.champion} champion={row.champion} count={row.count} games={summary.games} top={row.count === summary.picks[0].count} />
                        ))}
                      </ol>
                    )}
                  </div>
                  <div className="stage-list-group">
                    <h4 className="stage-heading">Top bans</h4>
                    {summary.bans.length === 0 ? (
                      <p className="muted">No data</p>
                    ) : (
                      <ol>
                        {summary.bans.map((row) => (
                          <TendencyRow key={row.champion} champion={row.champion} count={row.count} games={summary.games} top={row.count === summary.bans[0].count} />
                        ))}
                      </ol>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </section>
  );
}
