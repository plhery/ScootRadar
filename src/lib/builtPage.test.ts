import { describe, expect, it } from 'vitest';
import { builtPageResponse } from './builtPage';

const page = (headers: Record<string, string> = {}, status = 200) => new Response('<p>map</p>', { status, headers: {
  'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 's-maxage=31536000, stale-while-revalidate=2592000', ETag: '"a1"',
  'X-Frame-Options': 'DENY', 'X-OpenNext-Cache': 'HIT', ...headers } });
const asked = (headers: Record<string, string> = {}, method = 'GET') => new Request('https://scootradar.com/map', { method, headers });

describe('builtPageResponse', () => {
  it('sends a page the browser does not have, without letting it show an old copy', async () => {
    const answer = builtPageResponse(asked(), page());
    expect(answer.status).toBe(200);
    expect(await answer.text()).toBe('<p>map</p>');
    expect(answer.headers.get('Cache-Control')).toBe('s-maxage=31536000');
    expect(answer.headers.get('ETag')).toBe('"a1"');
    expect(answer.headers.get('X-NextJS-Cache')).toBe('HIT');
    expect(answer.headers.has('X-OpenNext-Cache')).toBe(false);
    expect(await builtPageResponse(asked({ 'If-None-Match': '"a0"' }), page()).text()).toBe('<p>map</p>');
  });

  it.each(['"a1"', 'W/"a1"', '"a0", W/"a1"', '*'])('answers 304 to a browser that has it (%s), with no type for worker.ts to give a new nonce to', async known => {
    for (const method of ['GET', 'HEAD']) {
      const answer = builtPageResponse(asked({ 'If-None-Match': known }, method), page());
      expect(answer.status).toBe(304);
      expect(await answer.text()).toBe('');
      expect(answer.headers.has('Content-Type')).toBe(false);
      expect(answer.headers.get('ETag')).toBe('"a1"');
      expect(answer.headers.get('X-Frame-Options')).toBe('DENY');
    }
  });

  it('leaves what Next\'s server answered, a missing page and another method', async () => {
    const next = new Response('x', { headers: { ETag: '"a1"', 'Cache-Control': 's-maxage=1, stale-while-revalidate=2' } });
    expect(builtPageResponse(asked({ 'If-None-Match': '"a1"' }), next)).toBe(next);
    expect(builtPageResponse(asked({ 'If-None-Match': '"a1"' }), page({}, 404)).status).toBe(404);
    expect(builtPageResponse(asked({ 'If-None-Match': '"a1"' }, 'POST'), page()).status).toBe(200);
  });
});
