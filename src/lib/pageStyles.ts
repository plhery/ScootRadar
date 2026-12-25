// The map's styles in the page itself, which worker.ts writes there: the browser draws the page's frame as soon as it
// has the page, not a trip to the server later, 1.2 s on a slow phone. Next has a setting for it (inlineCss), but for
// every page, and on the website's a headline drawn that soon would miss its own typeface (display in src/app/fonts.ts).

/** Each file's text, as this isolate has read it: its address is made from what it holds. */
const read = new Map<string, string>();

/**
 * The text of one of the page's style files, its addresses as they hold from a page: the file's are relative to
 * itself. Null when it can't be read, or can't stand in a page; the page then keeps asking for the file.
 */
export async function pageStyles(href: string, assets: { fetch(url: string): Promise<Response> }): Promise<string | null> {
  const kept = read.get(href);
  if (kept !== undefined) return kept;
  try {
    const file = new URL(href, 'https://assets.local');
    const response = await assets.fetch(file.href);
    if (!response.ok) return null;
    const styles = (await response.text()).replace(/url\((["']?)(?!["']?(?:[a-z]+:|\/|#))([^"')]+)\1\)/gi,
      (_whole, _quote, path: string) => `url(${new URL(path, file).pathname})`);
    if (styles.includes('</')) return null;
    read.set(href, styles);
    return styles;
  } catch {
    return null;
  }
}
