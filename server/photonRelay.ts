import type { IncomingMessage, ServerResponse } from 'node:http';
import { SERVICE_USER_AGENT } from '../src/lib/serviceIdentity';

/**
 * Asks komoot's Photon for the Worker's address searches (searchPhoton in src/app/api/geocode/route.ts),
 * whose own calls it refuses in part: they leave from addresses all of Cloudflare's customers share.
 *
 * What a rider typed is neither logged nor kept here. It comes in the body, as Traefik logs each request's
 * URL; no error is logged or reported, as one may quote the address asked for; and Sentry gets no breadcrumb
 * of the call, whose URL holds it (beforeBreadcrumb in errorReporting.ts).
 */
export const PHOTON_PATH = '/api/photon';
export const PHOTON_ORIGIN = 'https://photon.komoot.io';
// The Worker waits as long, then asks Photon itself.
const PHOTON_TIMEOUT_MS = 3_000;
// A search has up to 160 characters, each up to twelve bytes once encoded.
const MAX_BODY_BYTES = 4_096;
const PARAMETERS = new Set(['q', 'limit', 'lang', 'bbox', 'layer', 'lat', 'lon', 'location_bias_scale']);

/** The body, or null for one too long or cut off. */
async function readBody(request: IncomingMessage): Promise<string | null> {
  if (Number(request.headers['content-length'] ?? 0) > MAX_BODY_BYTES) return null;
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of request) {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) return null;
      chunks.push(Buffer.from(chunk));
    }
  } catch { return null; }
  return Buffer.concat(chunks).toString('utf8');
}

/** Answers with Photon's places, 429 where Photon says there were too many searches, or 502 where it gave none. */
export async function relayPhoton(request: IncomingMessage, response: ServerResponse, ask: typeof fetch = fetch): Promise<void> {
  const body = await readBody(request);
  const search = new URLSearchParams(body ?? '');
  if (!search.get('q') || [...search.keys()].some(name => !PARAMETERS.has(name))) {
    if (!response.destroyed) { response.writeHead(400); response.end('{}'); }
    return;
  }
  const gone = new AbortController();
  response.once('close', () => gone.abort());
  let status = 502;
  let places = '{}';
  try {
    const answer = await ask(`${PHOTON_ORIGIN}/api/?${search}`, {
      headers: { Accept: 'application/json', 'User-Agent': SERVICE_USER_AGENT },
      signal: AbortSignal.any([gone.signal, AbortSignal.timeout(PHOTON_TIMEOUT_MS)]),
    });
    if (answer.ok) {
      places = await answer.text();
      status = 200;
    } else {
      await answer.body?.cancel();
      if (answer.status === 429) status = 429;
    }
  } catch { /* Down, refusing or slow: 502, counted by its status (scootradar_http_requests_total). */ }
  if (response.destroyed) return;
  response.writeHead(status);
  response.end(places);
}
