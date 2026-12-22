// gridWorker.ts - runs in the background (a Web Worker), so the page stays smooth while feeds unpack.
// It gets one feed file at a time, reads it, and sends back that series' games.

import { blobChunks, readFeedStates } from './gridFeed';
import { gamesFromStates, type SeriesRow } from './gridImport';

export interface FeedTask {
  index: number; // the series' place in series.csv
  file: File;
  row: SeriesRow;
}

const worker = self as unknown as {
  onmessage: (event: MessageEvent<FeedTask>) => void;
  postMessage: (message: unknown) => void;
};

worker.onmessage = async ({ data: { index, file, row } }) => {
  try {
    const states = await readFeedStates(blobChunks(file));
    worker.postMessage({ index, games: gamesFromStates(states, row) });
  } catch (error) {
    worker.postMessage({ index, error: error instanceof Error ? error.message : String(error) });
  }
};
