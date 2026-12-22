// gridFeed.ts - unpack one GRID feed (.jsonl.zst) piece by piece and read its final states.
// A feed unpacks to about 40 times its size (up to ~50 MB), so it is streamed, never held whole.
// fzstd is a small Zstandard decoder in plain JavaScript (MIT licence); browsers cannot unpack .zst themselves.

import { Decompress } from 'fzstd';
import { FeedReader, type GridSeriesState } from './gridImport';

/** Read a whole feed and return the last full state of each feed session. */
export async function readFeedStates(chunks: AsyncIterable<Uint8Array>): Promise<GridSeriesState[]> {
  const reader = new FeedReader();
  const text = new TextDecoder();
  const unzip = new Decompress((data) => reader.push(text.decode(data, { stream: true })));
  for await (const chunk of chunks) unzip.push(chunk);
  unzip.push(new Uint8Array(0), true);
  reader.push(text.decode());
  return reader.finish();
}

/** A browser File (or any Blob) as pieces of bytes. */
export async function* blobChunks(blob: Blob): AsyncIterable<Uint8Array> {
  const reader = blob.stream().getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    yield value;
  }
}
