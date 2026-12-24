/**
 * What the operators' replies hold, against what our readers use (data/feed-fields.json): a filled field that nobody has
 * decided on shows up by itself, as scootradar_feed_field_unread (docs/OBSERVABILITY.md, "Fields nobody reads"). The
 * cache passes each public document (upstreamJsonCache's onDocument) and each app-map reply here. Only the names of the
 * fields are kept, and how often they are filled: never a value, which some operators' licences let us keep for minutes.
 */

/** Of one kind of reply, the fields its reader uses and those left out on purpose, with the reason. */
export interface KnownFields { read: readonly string[]; left?: Readonly<Record<string, string>> }

interface Seen { seen: number; filled: number; kind: string; set: boolean }
/** By the host it came from, then by field. */
type Reply = Map<string, Map<string, Seen>>;

const PER_LIST = 200;
/** Fields looked at in one reply: a country's zones hold hundreds of thousands of coordinates. */
const PER_REPLY = 60_000;
/** The same document is looked through again after this long, and an app map's next reply, whatever its region. */
const DOCUMENT_AGAIN_MS = 12 * 60 * 60_000;
const REPLY_AGAIN_MS = 10 * 60_000;
const MAX_UNREAD = 300;

/** A key that is data rather than a name, as a list written as an object by id: 4 digits in a row, or a long hexadecimal. */
const isDataKey = (key: string) => /\d{4}|^\d+$|^[0-9a-f-]{12,}$/i.test(key) || key.length > 60;

/** Calls `field` for each field of a reply, lists sampled evenly, with its path: `data.bikes[].lat`. */
export function eachField(reply: unknown, field: (path: string, value: unknown) => void, offset = Math.random()): void {
  let left = PER_REPLY;
  const visit = (value: unknown, path: string, depth: number): void => {
    if (left-- <= 0) return;
    if (path) field(path, value);
    if (Array.isArray(value)) {
      // A list of plain values, as the corners of a polygon or the methods of a payment, is said by its first.
      const plain = value.every(entry => entry === null || typeof entry !== 'object');
      const most = plain ? 1 : depth > 0 ? Math.max(3, Math.floor(PER_LIST / 10 ** depth)) : PER_LIST;
      const step = Math.max(1, value.length / most);
      for (let at = step > 1 ? offset * step : 0; at < value.length; at += step) visit(value[Math.floor(at)], `${path}[]`, depth + 1);
    } else if (value && typeof value === 'object') {
      const keys = Object.keys(value);
      const data = keys.length > 0 && keys.filter(isDataKey).length * 2 > keys.length;
      const entries = data ? keys.slice(0, PER_LIST) : keys;
      for (const key of entries) visit((value as Record<string, unknown>)[key], `${path ? `${path}.` : ''}${data ? '*' : key}`, depth);
    }
  };
  visit(reply, '', 0);
}

/** null, "", [] and {} say nothing; a 0 or false is an answer, though it alone is not worth a look (`set`). */
const isFilled = (value: unknown) => value !== null && value !== undefined && value !== '' &&
  !(typeof value === 'object' && !Object.keys(value).length);

/** `data.*.feeds[].name` stands for any language, and `data.rides.**` for all there is below, itself included. */
function matcher(patterns: readonly string[]): (path: string) => boolean {
  const exact = new Set(patterns);
  const wild = patterns.filter(pattern => pattern.includes('*')).map(pattern => new RegExp(`^${pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\\\.\*\*$/, '(?:[.\\[].*)?').replace(/(?<=^|\\\.)\*(?=\\\.|\\\[|$)/g, '[^.\\[]+')}$`));
  return path => exact.has(path) || wild.some(pattern => pattern.test(path));
}

export class FeedFields {
  private readonly replies = new Map<string, Reply>();
  private readonly looked = new Map<string, number>();
  /** The GBFS documents by address, from the discovery documents. */
  private readonly names = new Map<string, string>();
  private known = new Map<string, (path: string) => boolean>();

  constructor(private readonly now = () => Date.now()) {}

  /** The fields somebody has decided on, data/feed-fields.json: given by the cache, so that the Worker carries none of it. */
  know(known: Readonly<Record<string, KnownFields>>): this {
    this.known = new Map(Object.entries(known).map(([reader, { read, left }]) => {
      // Of a field that is read, the objects it lies in are too: `data.bikes[]` of `data.bikes[].lat`.
      const parents = [...read, ...Object.keys(left ?? {})].flatMap(path =>
        [...path.matchAll(/\.|\[\]/g)].flatMap(({ index, 0: mark }) => mark === '.' ? [path.slice(0, index)] : [path.slice(0, index), path.slice(0, index + 2)]));
      return [reader, matcher([...read, ...Object.keys(left ?? {}), ...parents])];
    }));
    return this;
  }

  /** Whether `key` has not been looked through for `againMs`, which it then is. */
  private due(key: string, againMs: number): boolean {
    const now = this.now();
    if (now - (this.looked.get(key) ?? -Infinity) < againMs) return false;
    this.looked.set(key, now);
    return true;
  }

  /**
   * A public document as it was fetched: a GBFS one by the name its discovery document gives it ("gbfs/vehicle_status"),
   * any other by its host.
   */
  noteDocument(url: string, document: unknown): void {
    const { hostname } = new URL(url);
    const data = (document as { data?: unknown } | null)?.data;
    const lists = data && typeof data === 'object' ? [data, ...Object.values(data)].map(value => (value as { feeds?: unknown } | null)?.feeds) : [];
    const feeds = lists.filter(Array.isArray).flat() as ({ name?: unknown; url?: unknown } | null)[];
    for (const feed of feeds) {
      // Two list their documents over http, and they are asked for over https (trustedFeedUrl).
      if (typeof feed?.url === 'string' && typeof feed.name === 'string') this.names.set(feed.url.replace(/^http:/, 'https:'), feed.name);
    }
    const name = feeds.length ? 'gbfs' : this.names.get(url.replace(/^http:/, 'https:'));
    // sharedmobility.ch's search by place has an address for each view.
    if (this.due(name ? url : url.split('?')[0], DOCUMENT_AGAIN_MS)) this.look(name ? `gbfs/${name}` : `json/${hostname}`, hostname, document);
  }

  /** An app map's reply, as each reader of one says it ("bolt/vehicles"). */
  noteReply(reader: string, reply: unknown): void {
    if (this.due(reader, REPLY_AGAIN_MS)) this.look(reader, 'app', reply);
  }

  private look(reader: string, group: string, reply: unknown): void {
    let groups = this.replies.get(reader);
    if (!groups) this.replies.set(reader, groups = new Map());
    let fields = groups.get(group);
    if (!fields) groups.set(group, fields = new Map());
    eachField(reply, (path, value) => {
      let entry = fields.get(path);
      if (!entry) fields.set(path, entry = { seen: 0, filled: 0, kind: '', set: false });
      entry.seen++;
      if (!isFilled(value)) return;
      entry.filled++;
      entry.kind = Array.isArray(value) ? 'list' : typeof value;
      if (value !== 0 && value !== false) entry.set = true;
    });
  }

  /** The filled fields that data/feed-fields.json doesn't know, with how many hosts fill them; those always 0 or false left out. */
  unread(): { reader: string; field: string; hosts: number }[] {
    const found: { reader: string; field: string; hosts: number }[] = [];
    for (const [reader, groups] of this.replies) {
      const known = this.known.get(reader);
      const counts = new Map<string, number>();
      for (const fields of groups.values()) for (const [path, entry] of fields) {
        if (entry.set && !known?.(path)) counts.set(path, (counts.get(path) ?? 0) + 1);
      }
      for (const [field, count] of counts) {
        // An unknown object is one finding, not one for each field in it.
        if (![...field.matchAll(/\.|\[\]/g)].some(({ index }) => counts.has(field.slice(0, index)))) found.push({ reader, field, hosts: count });
      }
    }
    return found.sort((a, b) => a.reader.localeCompare(b.reader) || a.field.localeCompare(b.field)).slice(0, MAX_UNREAD);
  }

  /** Every field seen since the start, by reader and host: its kind, how often its object was there and how often it was filled. */
  table(): Record<string, Record<string, Record<string, [kind: string, seen: number, filled: number, set: 0 | 1]>>> {
    return Object.fromEntries([...this.replies].map(([reader, groups]) => [reader, Object.fromEntries([...groups].map(([group, fields]) =>
      [group, Object.fromEntries([...fields].map(([path, { kind, seen, filled, set }]) => [path, [kind, seen, filled, set ? 1 : 0]]))]))])) as never;
  }
}

/** The cache's own. */
export const feedFields = new FeedFields();
