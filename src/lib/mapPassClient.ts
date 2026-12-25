import { MAP_PASS_ACTION, MAP_PASS_HEADER, MAP_PASS_PATH } from '@/lib/mapPass';
import { SITE } from '@/lib/site';

/**
 * The web map's Turnstile widget (DEPLOY.md, "Map passes"): invisible, for the site's host. Its key is the
 * deployment's TURNSTILE_SITE_KEY, its secret the Worker's TURNSTILE_SECRET_KEY. Without a key the map never
 * asks for a pass, and a Worker given the secret refuses it its scooters.
 */
export const TURNSTILE_SITE_KEY = SITE.TURNSTILE_SITE_KEY;
const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/**
 * After a try, passed or not, the next waits this long: a pass lasts a day, and a refused browser stays refused. Not
 * where the pass had counted and no longer does, as once a phone has left the Wi-Fi it was given on (noteMapPassCounted).
 */
export const MAP_PASS_RETRY_MS = 10 * 60_000;
/** How long after the answer that asks for it the check starts: the map, its tiles and scooters, come first. */
export const MAP_PASS_DELAY_MS = 3_000;
/**
 * After a try that failed, or a pass the next answer did not count (as from yet another network), how long a map that
 * needs its pass now (mapPassNow) waits before it tries again: meanwhile it says this browser could not be checked.
 */
export const MAP_PASS_URGENT_RETRY_MS = 30_000;
const CHECK_TIMEOUT_MS = 30_000;

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  remove(widget: string): void;
}

declare global {
  interface Window { turnstile?: Turnstile }
}

let loading: Promise<Turnstile> | null = null;
let triedAt = -Infinity;
let failedAt = -Infinity;
let running: Promise<boolean> | null = null;
/**
 * The pass this page was given, which its requests carry as the apps' do (mapPassHeaders), beside the cookie: a browser
 * that refuses cookies kept none, and its map was asked for a pass again and again, each given and lost: an iPhone's in
 * December 2026, five in seven minutes.
 */
let held: { pass: string; expiresAt: number } | null = null;
/** Whether an answer has counted this browser's pass since the last try. */
let counted = false;
/** Why the last try gave none, for the count of failed loads (mapPassFailure). */
let failure: string | null = null;

/** A try that gave no pass, named for the count: `script`, `timeout`, `unsupported`, `turnstile_<code>`, `pass_<status>`. */
class PassFailure extends Error {
  constructor(readonly reason: string) { super(`No map pass: ${reason}`); }
}

/** Turnstile's script, loaded once, with the page's nonce, which it gives what it loads (CSP, 'strict-dynamic'). */
function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    if (window.turnstile) { resolve(window.turnstile); return; }
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce ?? '';
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new PassFailure('script'));
    script.onerror = () => reject(new PassFailure('script'));
    document.head.appendChild(script);
  }).catch(error => {
    loading = null;
    throw error;
  });
  return loading;
}

/**
 * A token of the invisible widget, which shows nothing; its frame is removed once it has answered. `patient`: a check
 * that fails is made again by Turnstile, 8 seconds later, until CHECK_TIMEOUT_MS: one in twelve first checks failed in
 * December 2026, and many such browsers passed a later one. Otherwise the first failure ends it, for a map that has
 * no scooters to show meanwhile and says so.
 */
async function turnstileToken(patient: boolean): Promise<string> {
  const turnstile = await loadTurnstile();
  const container = document.createElement('div');
  container.setAttribute('aria-hidden', 'true');
  container.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.appendChild(container);
  let widget: string | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      let last = 'timeout';
      const timer = window.setTimeout(() => reject(new PassFailure(last)), CHECK_TIMEOUT_MS);
      const fail = (reason: string) => { window.clearTimeout(timer); reject(new PassFailure(reason)); };
      widget = turnstile.render(container, {
        sitekey: TURNSTILE_SITE_KEY,
        action: MAP_PASS_ACTION,
        retry: patient ? 'auto' : 'never',
        'refresh-expired': 'never',
        'response-field': false,
        callback: (token: string) => { window.clearTimeout(timer); resolve(token); },
        // With Turnstile's code (developers.cloudflare.com/turnstile/troubleshooting/client-side-errors). True: it is
        // handled here, and Turnstile writes no error to the console.
        'error-callback': (code: unknown) => {
          last = `turnstile_${/^\d{3,6}$/.test(String(code)) ? code : 'unknown'}`;
          if (!patient) fail(last);
          return true;
        },
        'timeout-callback': () => fail('timeout'),
        'unsupported-callback': () => fail('unsupported'),
      });
    });
  } finally {
    if (widget) turnstile.remove(widget);
    container.remove();
  }
}

/** The pass the Worker answers for a token and also sets as a cookie, which alone serves where the answer can't be read. */
async function passFor(token: string): Promise<typeof held> {
  const response = await fetch(MAP_PASS_PATH, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }), cache: 'no-store', signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) })
    .catch(() => { throw new PassFailure('pass_unanswered'); });
  if (!response.ok) throw new PassFailure(`pass_${response.status}`);
  const given = await response.json().catch(() => null) as { pass?: unknown; expiresAt?: unknown } | null;
  return typeof given?.pass === 'string' && typeof given.expiresAt === 'number' ? { pass: given.pass, expiresAt: given.expiresAt * 1000 } : null;
}

/** One try, after `delayMs`: Turnstile's token, then the pass for it. Whether the Worker gave it. */
function tryForPass(now: number, delayMs: number): Promise<boolean> {
  triedAt = now;
  counted = false;
  running = (async () => {
    if (delayMs) await new Promise(resolve => window.setTimeout(resolve, delayMs));
    held = await passFor(await turnstileToken(delayMs > 0));
    failure = null;
    return true;
  })().catch(error => {
    failedAt = Date.now();
    failure = error instanceof PassFailure ? error.reason : 'script';
    return false;
  }).finally(() => { running = null; });
  return running;
}

/** What the map's requests for scooters carry: the pass this page was given, until it expires. */
export function mapPassHeaders(now = Date.now()): Record<string, string> {
  return held && held.expiresAt > now ? { [MAP_PASS_HEADER]: held.pass } : {};
}

/**
 * Asks for the map pass (src/lib/mapPass.ts) when an answer says this browser holds none: MAP_PASS_DELAY_MS
 * later, at most once every MAP_PASS_RETRY_MS, or MAP_PASS_URGENT_RETRY_MS once a pass that had counted no longer does,
 * never while a try runs, and never in the way of the map, whose requests go on meanwhile. Its network's first answers
 * of the day come without a pass; past them the cache asks for one first (server/visitorLedger.ts,
 * PASS_GRACE_REQUESTS), and the map then gets it at once (mapPassNow).
 */
export function askForMapPass(now = Date.now()): void {
  if (!TURNSTILE_SITE_KEY || running || typeof document === 'undefined') return;
  if (now - triedAt < (counted ? MAP_PASS_URGENT_RETRY_MS : MAP_PASS_RETRY_MS)) return;
  void tryForPass(now, MAP_PASS_DELAY_MS);
}

/**
 * An answer of scooters that did not ask for a pass: this browser's counts. An answer that asks for one later, as from
 * another network or a day on, has the map ask for it at once rather than MAP_PASS_RETRY_MS after the last: on 8
 * December 2026 a phone two minutes off the network its pass was for spent the new one's first answers in three
 * minutes, and had no scooters until it was back.
 */
export function noteMapPassCounted(): void {
  counted = true;
}

/**
 * The pass now, for an answer that asks for it first (428): the try under way, or a new one at once, unless one
 * failed within MAP_PASS_URGENT_RETRY_MS. Resolves to whether this browser was given one.
 */
export function mapPassNow(now = Date.now()): Promise<boolean> {
  if (!TURNSTILE_SITE_KEY || typeof document === 'undefined') return Promise.resolve(false);
  if (running) return running;
  if (now - failedAt < MAP_PASS_URGENT_RETRY_MS) return Promise.resolve(false);
  return tryForPass(now, 0);
}

/** The answer after a pass still asked for one, as from a network that changes with each request: the next try waits. */
export function noteMapPassUnheld(now = Date.now()): void {
  failedAt = now;
  failure = 'unheld';
}

/** Why this browser has no pass, for the count of failed loads (docs/analytics.md, data_error); null before a try failed. */
export const mapPassFailure = (): string | null => failure;

/** How long after `since` mapPassNow tries again: until then, a map that needs its pass is answered 428 for nothing. */
export const mapPassWaitMs = (since: number): number => Math.max(0, failedAt + MAP_PASS_URGENT_RETRY_MS - since);

/** For the tests: forget the last try and the loaded script. */
export function resetMapPassForTests(): void {
  loading = null;
  triedAt = -Infinity;
  failedAt = -Infinity;
  running = null;
  held = null;
  counted = false;
  failure = null;
}
