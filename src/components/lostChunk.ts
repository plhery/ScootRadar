/** The waits before a part of the app that did not come is asked for again; the last one holds from then on. */
export const CHUNK_RETRY_MS = [1_000, 2_000, 5_000, 10_000, 30_000];

/**
 * Loads a part of the app (`load` is its import), and again while its files are lost on the way: after waits that grow,
 * and at once when the browser is back online. Next's loader forgets a file that failed, so the next import asks for it
 * anew. `here` is given the part, and whether it was lost before; `failed` an error of its code, which no other try
 * mends. Gives the way to call it off.
 */
export function bringChunk<T>(load: () => Promise<T>, here: (part: T, lost: boolean) => void, failed: (error: unknown) => void): () => void {
  let over = false;
  let tries = 0;
  let timer = 0;
  const bring = () => {
    window.clearTimeout(timer);
    timer = 0;
    load().then(
      part => { if (!over) here(part, tries > 0); },
      (error: unknown) => {
        if (over) return;
        if (error instanceof Error && error.name === 'ChunkLoadError') {
          timer = window.setTimeout(bring, CHUNK_RETRY_MS[Math.min(tries, CHUNK_RETRY_MS.length - 1)]);
          tries += 1;
        } else failed(error);
      },
    );
  };
  const online = () => { if (timer) bring(); };
  window.addEventListener('online', online);
  bring();
  return () => {
    over = true;
    window.clearTimeout(timer);
    window.removeEventListener('online', online);
  };
}
