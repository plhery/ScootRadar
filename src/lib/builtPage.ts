/** Set by OpenNext on what it served from the pages as they were built, without Next's server (open-next.config.ts). */
const SERVED_AS_BUILT = 'X-OpenNext-Cache';

/**
 * A page served as it was built, answered as Next's server answers it: a browser that still has it is
 * told so (304), where OpenNext would send all of it again, and may keep it no longer than before, where
 * OpenNext lets it show an old copy for 30 days while it asks for the new one. The 304 names no
 * Content-Type, so worker.ts gives it no Content-Security-Policy: the browser's copy keeps its own, whose
 * nonce its scripts carry.
 */
export function builtPageResponse(request: Request, response: Response): Response {
  if (!response.headers.has(SERVED_AS_BUILT)) return response;
  const headers = new Headers(response.headers);
  // The name Next's server gives it, which CI's sitemap check and DEPLOY.md read.
  headers.set('X-NextJS-Cache', headers.get(SERVED_AS_BUILT)!);
  headers.delete(SERVED_AS_BUILT);
  const kept = headers.get('Cache-Control')?.split(',').map(part => part.trim()).filter(part => !part.startsWith('stale-while-revalidate='));
  if (kept) headers.set('Cache-Control', kept.join(', '));
  const init = { status: response.status, statusText: response.statusText, headers };

  const etag = headers.get('ETag');
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (!read || response.status !== 200 || !etag || !names(request.headers.get('If-None-Match'), etag)) return new Response(response.body, init);
  void response.body?.cancel();
  headers.delete('Content-Type');
  headers.delete('Content-Length');
  return new Response(null, { status: 304, headers });
}

/** Whether If-None-Match names the ETag, weak or not: Cloudflare weakens it as it compresses the page. */
function names(ifNoneMatch: string | null, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const strong = (tag: string) => tag.trim().replace(/^W\//, '');
  return ifNoneMatch.trim() === '*' || ifNoneMatch.split(',').some(tag => strong(tag) === strong(etag));
}
