// gridWorker.ts - runs in the background (a Web Worker), so the page stays smooth while feeds unpack.
// It gets one feed at a time (a chosen file, or the address of one in the official GRID repository),
// reads it, and sends back that series' games.

import { blobChunks, readFeedStates } from './gridFeed';
import { gamesFromStates, type SeriesRow } from './gridImport';

export interface FeedTask {
  index: number; // the series' place in series.csv
  file: Blob | string; // a chosen file, or a web address to download it from
  row: SeriesRow;
}

/** Download one feed, trying once more if the network drops. */
async function download(url: string): Promise<Blob> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Download failed (${response.status})`);
      return await response.blob();
    } catch (error) {
      if (attempt >= 2) throw error;
    }
  }
}

const worker = self as unknown as {
  onmessage: (event: MessageEvent<FeedTask>) => void;
  postMessage: (message: unknown) => void;
};

worker.onmessage = async ({ data: { index, file, row } }) => {
  try {
    const blob = typeof file === 'string' ? await download(file) : file;
    const states = await readFeedStates(blobChunks(blob));
    worker.postMessage({ index, games: gamesFromStates(states, row) });
  } catch (error) {
    worker.postMessage({ index, error: error instanceof Error ? error.message : String(error) });
  }
};
