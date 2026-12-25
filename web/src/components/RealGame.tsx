// RealGame.tsx - "What really happened": the real Game 4 of the example series next to our five ban ideas for it.
// The ideas use only the games before the series, so this is an honest look at one case, hit or miss.

import { useMemo } from 'react';
import type { ExampleSeries } from '../lib/example';
import { gamesOf, lockedBefore, rankBans } from '../lib/stats';

const SAMPLE = 20;

interface Props {
  example: ExampleSeries;
  roles: Record<string, string>;
  isDemo: boolean;
}

export function RealGame({ example, roles, isDemo }: Props) {
  const { myTeam, opponent, gamesBefore, series, real } = example;
  const ideas = useMemo(
    () => rankBans(gamesBefore, opponent, gamesOf(gamesBefore, opponent, SAMPLE).length, roles, lockedBefore(series, series.length - 1), 5).map((b) => b.champion),
    [gamesBefore, opponent, roles, series],
  );
  const did = (type: 'ban' | 'pick', team: string) => real.game.actions.filter((a) => a.type === type && a.team === team).map((a) => a.champion);
  const theirPicks = did('pick', opponent);
  const ourBans = did('ban', myTeam);
  const picked = ideas.filter((c) => theirPicks.includes(c));
  const banned = ideas.filter((c) => ourBans.includes(c));
  const list = (names: string[]) =>
    names.map((name, i) => (
      <span key={name}>
        {i > 0 && ', '}
        {ideas.includes(name) ? <b className="c-amber">{name} (idea {ideas.indexOf(name) + 1})</b> : name}
      </span>
    ));

  return (
    <section className="real-game panel" aria-label="What really happened">
      <h2>What really happened in Game {real.game.gameNumber}{isDemo && ' (made-up game)'}</h2>
      <p>
        {real.game.winner} won this game. Final score: {myTeam} {real.ourWins}–{real.theirWins} {opponent}.
      </p>
      <dl>
        <dt>Our 5 ban ideas</dt>
        <dd>{ideas.join(', ')}</dd>
        <dt>{opponent} picked</dt>
        <dd>{list(theirPicks)}</dd>
        <dt>{myTeam} banned</dt>
        <dd>{list(ourBans)}</dd>
      </dl>
      <p>
        {picked.length > 0
          ? `${opponent} picked ${picked.length} of our 5 ideas: ${picked.join(', ')}.`
          : `${opponent} picked none of our 5 ideas.`}
        {banned.length > 0 && ` ${myTeam} really banned ${banned.join(', ')}.`}{' '}
        <span className="muted">This is one game. In our test on 729 real pro drafts, the 5 ideas had at least one real pick in 83% of them.</span>
      </p>
    </section>
  );
}
