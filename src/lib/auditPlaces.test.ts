import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { auditPlace, reportAuditPlace, type AuditPlacesEnvironment } from '@/lib/auditPlaces';
import { DAILY_CHECK_REQUEST } from '@/lib/dailyCheck';

const TOKEN = 'audit-token-of-thirty-two-chars-or-more';
const PLACES = '# our places\n192.0.2.1 the Mac\n2001:db8:1:2::/64 the server\n\nnot-an-address';
const env = { SCOOTER_AUDIT_TOKEN: TOKEN, SCOOTER_AUDIT_PLACES: PLACES, SCOOTER_SNAPSHOT_API_URL: 'https://cache.example/api/scooters',
  SCOOTER_SNAPSHOT_API_TOKEN: 'cache-token' };
const LYON = '/api/scooters?south=45.74&west=4.82&north=45.77&east=4.87&zoom=15';
const ask = (path: string, address: string | null, init: RequestInit = {}) => new Request(`https://scootradar.com${path}`,
  { ...init, headers: { ...(address ? { 'cf-connecting-ip': address } : {}), 'X-Scooter-Audit': TOKEN, ...init.headers } });

afterEach(() => { vi.restoreAllMocks(); });

describe('where a request with the audit token comes from', () => {
  it('is ours from an address the secret names, by the IPv4 address or the IPv6 /64', () => {
    for (const address of ['192.0.2.1', '::ffff:192.0.2.1', '2001:db8:1:2::1', '2001:DB8:1:2:a:b:c:d']) {
      expect(auditPlace(ask(LYON, address), PLACES), address).toBe('ours');
      expect(auditPlace(ask(DAILY_CHECK_REQUEST, address), PLACES), address).toBe('ours');
    }
    for (const address of ['192.0.2.2', '2001:db8:1:3::1', 'not-an-address', null]) {
      expect(auditPlace(ask(LYON, address), PLACES), String(address)).toBe('elsewhere');
    }
  });

  it('is the daily check from anywhere for that one request, whole and unchanged', () => {
    expect(DAILY_CHECK_REQUEST).toBe('/api/scooters?south=47.36&west=8.52&north=47.39&east=8.57');
    expect(auditPlace(ask(DAILY_CHECK_REQUEST, '203.0.113.7'), PLACES)).toBe('daily');
    for (const path of [`${DAILY_CHECK_REQUEST}&zoom=15`, `${DAILY_CHECK_REQUEST}&vehicles=bikes`, `${DAILY_CHECK_REQUEST}&`,
      DAILY_CHECK_REQUEST.replace('/api/scooters', '/api/zones'), DAILY_CHECK_REQUEST.replace('/api/scooters', '/api/scooters/'),
      DAILY_CHECK_REQUEST.replace('8.57', '8.58'), DAILY_CHECK_REQUEST.replace('47.36', '47.360'),
      '/api/scooters?west=8.52&south=47.36&north=47.39&east=8.57', '/api/scooters', '/']) {
      expect(auditPlace(ask(path, '203.0.113.7'), PLACES), path).toBe('elsewhere');
    }
    expect(auditPlace(ask(DAILY_CHECK_REQUEST, '203.0.113.7', { method: 'POST' }), PLACES)).toBe('elsewhere');
  });

  it('is elsewhere for every request, our own and the daily check\'s too, while the secret names no place', () => {
    for (const places of [undefined, '', '  \n', '# 192.0.2.1', 'not-an-address', '192.0.2.0/24']) {
      for (const [path, address] of [[LYON, '192.0.2.1'], [DAILY_CHECK_REQUEST, '203.0.113.7']]) {
        expect(auditPlace(ask(path, address), places), String(places)).toBe('elsewhere');
      }
    }
  });
});

describe('what the cache is told', () => {
  async function told(request: Request, environment: AuditPlacesEnvironment = env, answers = [204]) {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null, { status: answers.shift() ?? 204 }));
    fetcher.mockClear();
    const waiting: Promise<unknown>[] = [];
    reportAuditPlace(request, environment, promise => waiting.push(promise), 0);
    await Promise.all(waiting);
    return fetcher.mock.calls;
  }

  it('is the place alone, never the address, nor the audit token', async () => {
    const [[url, init], ...more] = await told(ask(LYON, '203.0.113.7'));
    expect(more).toEqual([]);
    expect(String(url)).toBe('https://cache.example/api/own-checks?place=elsewhere');
    expect(init).toMatchObject({ method: 'POST', redirect: 'manual', headers: { Authorization: 'Bearer cache-token' } });
    expect(JSON.stringify([url, init])).not.toMatch(/203\.0\.113|audit-token/);
    expect(String((await told(ask(DAILY_CHECK_REQUEST, '203.0.113.7')))[0][0])).toBe('https://cache.example/api/own-checks?place=daily');
  });

  it('is nothing from our places, nor of any request without the right token', async () => {
    expect(await told(ask(LYON, '192.0.2.1'))).toEqual([]);
    for (const token of ['', 'audit-token-of-thirty-two-chars-or-mor', `${TOKEN}x`]) {
      expect(await told(ask(LYON, '203.0.113.7', { headers: { 'X-Scooter-Audit': token } }))).toEqual([]);
    }
    expect(await told(new Request(`https://scootradar.com${LYON}`, { headers: { 'cf-connecting-ip': '203.0.113.7' } }))).toEqual([]);
    expect(await told(ask(LYON, '203.0.113.7'), { ...env, SCOOTER_AUDIT_TOKEN: undefined })).toEqual([]);
  });

  it('is told once more when the cache did not take it, then a line in the log, without the address', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await told(ask(LYON, '203.0.113.7'), env, [503, 204])).toHaveLength(2);
    expect(warn).not.toHaveBeenCalled();
    expect(await told(ask(LYON, '203.0.113.7'), env, [503, 404])).toHaveLength(2);
    expect(await told(ask(LYON, '203.0.113.7'), { ...env, SCOOTER_SNAPSHOT_API_URL: undefined })).toHaveLength(0);
    expect(warn.mock.calls).toEqual([
      ['{"event":"audit_place_report_failure","place":"elsewhere","failure":404}'],
      ['{"event":"audit_place_report_failure","place":"elsewhere","failure":"no cache to tell"}']]);
  });
});

it('is asked by the Worker of every request, before anything answers it', () => {
  // worker.ts wraps the built application, so no test can run it.
  const worker = readFileSync('worker.ts', 'utf8');
  const body = worker.slice(worker.indexOf('async fetch('));
  expect(body.indexOf('reportAuditPlace(request')).toBeGreaterThan(0);
  expect(body.indexOf('reportAuditPlace(request')).toBeLessThan(body.indexOf('return '));
});
