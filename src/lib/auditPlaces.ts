import { sameBytes, utf8 } from '@/lib/bytes';
import { clientNetwork } from '@/lib/clientNetwork';
import { DAILY_CHECK_REQUEST } from '@/lib/dailyCheck';
import { readNetwork } from '@/lib/scooterBanLines';
import { SCOOTER_AUDIT_HEADER } from '@/lib/scooterClient';

/**
 * Tells of our audit token (SCOOTER_AUDIT_HEADER) used from an address that is none of ours, at the first request: the
 * requests with it are in no count of visitors, so a stranger who had it and asked for less than our own checks do
 * would show nowhere (docs/OBSERVABILITY.md, "Scraping"). It changes nothing in what a request is answered.
 */
export interface AuditPlacesEnvironment {
  SCOOTER_AUDIT_TOKEN?: string;
  /**
   * The Worker secret naming the addresses our scripts ask from, one a line, an IPv4 address or an IPv6 /64, then
   * anything said of it. They are in no code and no log. Without one address that can be read, no place is ours.
   */
  SCOOTER_AUDIT_PLACES?: string;
  SCOOTER_SNAPSHOT_API_URL?: string;
  SCOOTER_SNAPSHOT_API_TOKEN?: string;
}

/** Whether the request carries our scripts' token. */
export function fromOurScripts(request: Request, token: string | undefined) {
  const sent = request.headers.get(SCOOTER_AUDIT_HEADER);
  return !!token && token.length >= 32 && sent !== null && sameBytes(utf8(sent), utf8(token));
}

/**
 * Where a request with the token comes from: one of our places, `daily` for the daily check's own request from any
 * other (dailyCheck.ts: the whole request, so that nothing larger or different passes for it), or `elsewhere`.
 * Without a place of ours to compare with, everything is `elsewhere`, the daily check too: a setting lost shows by
 * the next morning at the latest.
 */
export function auditPlace(request: Request, places: string | undefined): 'ours' | 'daily' | 'elsewhere' {
  const ours = new Set((places ?? '').split(/\r?\n/).flatMap(line => readNetwork(line.trim().split(/\s+/)[0], clientNetwork) ?? []));
  if (!ours.size) return 'elsewhere';
  if (ours.has(clientNetwork(request.headers.get('cf-connecting-ip') ?? ''))) return 'ours';
  const { pathname, search } = new URL(request.url);
  return request.method === 'GET' && `${pathname}${search}` === DAILY_CHECK_REQUEST ? 'daily' : 'elsewhere';
}

const REPORT_TIMEOUT_MS = 5_000;

/** Tells the cache, which counts them for Grafana, of a request with the token from none of our places: that alone, never the address. */
export function reportAuditPlace(request: Request, env: AuditPlacesEnvironment, waitUntil: (promise: Promise<unknown>) => void, retryMs = 2_000) {
  if (!fromOurScripts(request, env.SCOOTER_AUDIT_TOKEN)) return;
  const place = auditPlace(request, env.SCOOTER_AUDIT_PLACES);
  if (place !== 'ours') waitUntil(report(place, env, retryMs));
}

/** Asked twice if need be, as one request may be all there is to tell of. */
async function report(place: 'daily' | 'elsewhere', env: AuditPlacesEnvironment, retryMs: number) {
  let failure: string | number = 'no cache to tell';
  for (let attempt = 0; attempt < 2 && env.SCOOTER_SNAPSHOT_API_URL && env.SCOOTER_SNAPSHOT_API_TOKEN; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, retryMs));
    try {
      const url = new URL('/api/own-checks', env.SCOOTER_SNAPSHOT_API_URL);
      url.searchParams.set('place', place);
      // As for scooters, the cache's token goes to no redirect target.
      const { status } = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${env.SCOOTER_SNAPSHOT_API_TOKEN}` },
        redirect: 'manual', signal: AbortSignal.timeout(REPORT_TIMEOUT_MS) });
      if (status === 204) return;
      failure = status;
    } catch (error) {
      failure = error instanceof Error ? error.name : 'UnknownError';
    }
  }
  console.warn(JSON.stringify({ event: 'audit_place_report_failure', place, failure }));
}
