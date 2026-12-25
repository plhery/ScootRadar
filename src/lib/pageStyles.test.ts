import { describe, expect, it, vi } from 'vitest';
import { pageStyles } from '@/lib/pageStyles';

const assets = (text: string, status = 200) => ({ fetch: vi.fn(async () => new Response(text, { status })) });

describe('the map\'s styles in the page', () => {
  it('are the file\'s, with the addresses of its fonts as they hold from the page', async () => {
    const files = assets('@font-face{src:url(../media/a.woff2)format("woff2"),url("../media/b.woff2")}.a{background:url(/icon.svg)}' +
      '.b{mask:url(data:image/svg+xml,%3Csvg/%3E)}.c{fill:url(#shade)}');
    expect(await pageStyles('/_next/static/chunks/one.css', files)).toBe(
      '@font-face{src:url(/_next/static/media/a.woff2)format("woff2"),url(/_next/static/media/b.woff2)}.a{background:url(/icon.svg)}' +
      '.b{mask:url(data:image/svg+xml,%3Csvg/%3E)}.c{fill:url(#shade)}');
    // Read once, for all the pages this isolate answers.
    await pageStyles('/_next/static/chunks/one.css', files);
    expect(files.fetch).toHaveBeenCalledTimes(1);
    expect(files.fetch).toHaveBeenCalledWith('https://assets.local/_next/static/chunks/one.css');
  });

  it('are left to the file when it can\'t be read, or would end the page\'s style, and asked for again', async () => {
    expect(await pageStyles('/_next/static/chunks/two.css', assets('', 404))).toBeNull();
    expect(await pageStyles('/_next/static/chunks/two.css', { fetch: async () => { throw new Error('down'); } })).toBeNull();
    expect(await pageStyles('/_next/static/chunks/two.css', assets('.a::after{content:"</style>"}'))).toBeNull();
    expect(await pageStyles('/_next/static/chunks/two.css', assets('.a{color:red}'))).toBe('.a{color:red}');
  });
});
