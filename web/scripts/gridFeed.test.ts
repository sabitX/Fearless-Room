// Unpacking a .zst feed, as "Load GRID data" does in the browser. The feed is MADE UP, not GRID data.
// It lives here, not in src/, because it uses Node to make the .zst file.

import { describe, expect, it } from 'vitest';
import { zstdCompressSync } from 'node:zlib';
import { readFeedStates } from '../src/lib/gridFeed';

const fullState = (numbers: number[]) =>
  JSON.stringify({
    events: [{ type: 'series-update', includesFullState: true, seriesState: { format: 'best-of-3', games: numbers.map((sequenceNumber) => ({ sequenceNumber })) } }],
  });
const small = (type: string) => JSON.stringify({ events: [{ type, includesFullState: false }] });

describe('readFeedStates', () => {
  it('unpacks a feed given in small pieces and keeps its last full state', async () => {
    const text = [small('a'), fullState([1]), small('b'), fullState([1, 2]), small('c')].join('\n') + '\n';
    const packed = new Uint8Array(zstdCompressSync(Buffer.from(text)));
    async function* pieces() {
      for (let i = 0; i < packed.length; i += 50) yield packed.subarray(i, i + 50);
    }
    const states = await readFeedStates(pieces());
    expect(states).toHaveLength(1);
    expect(states[0].games?.map((g) => g.sequenceNumber)).toEqual([1, 2]);
  });
});
