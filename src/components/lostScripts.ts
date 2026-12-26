import { SERVICE_WORKER_LAST_RELOAD_KEY, SERVICE_WORKER_RELOAD_GUARD_MS } from '@/lib/serviceWorkerUpdates';

/**
 * Asks again for the page's own scripts and styles that did not come, once the line is back. The browser asks for each
 * once: where the connection broke in the page's first seconds, as when a phone leaves its Wi-Fi, one script of the
 * app was missing, nothing asked for it again, and the page stood at "Finding scooters…" until the rider reloaded it.
 *
 * First after half a second, as a new connection is often there at once, then after waits that grow to half a minute,
 * and whenever the browser says it is online again. A script given another tag runs like the first would have, and the
 * app, which waits for the last of them, starts. Those the app asks for itself carry a handler of its own (`onerror`)
 * and are left to it (MapWrapper.tsx asks again for the map's).
 *
 * One that a new release has replaced since the page was sent never comes: at the third try it is looked at, and the
 * page reloaded when it is gone, no sooner than 15 seconds after the last time (serviceWorkerUpdates.ts).
 *
 * Runs at the start of the page's body, before any of them can have failed. Written as text because it is not part of
 * any bundle; the Worker gives it the nonce of the response like every other script of the page.
 */
export const LOST_SCRIPTS_SCRIPT = `(function () {
  var nonce = document.currentScript && document.currentScript.nonce;
  var waits = [500, 1000, 2000, 4000, 8000, 15000, 30000], lost = [], tries = 0, timer = 0;
  var look = function (file) {
    fetch(file, { cache: 'no-store' }).then(function (answer) {
      if (answer.status !== 404 || Date.now() - Number(sessionStorage.getItem('${SERVICE_WORKER_LAST_RELOAD_KEY}')) < ${SERVICE_WORKER_RELOAD_GUARD_MS}) return;
      sessionStorage.setItem('${SERVICE_WORKER_LAST_RELOAD_KEY}', String(Date.now()));
      location.reload();
    }).catch(function () {});
  };
  var ask = function () {
    clearTimeout(timer);
    timer = 0;
    tries++;
    if (tries === 3 && navigator.onLine) look(lost[0].getAttribute('src') || lost[0].getAttribute('href'));
    lost.splice(0).forEach(function (tag) {
      var script = tag.tagName === 'SCRIPT', again = document.createElement(script ? 'script' : 'link');
      if (nonce) again.nonce = nonce;
      if (script) {
        again.async = true;
        again.src = tag.getAttribute('src');
      } else {
        again.rel = 'stylesheet';
        again.href = tag.getAttribute('href');
      }
      // The app's loader takes away one it listened to itself.
      if (tag.isConnected) tag.after(again);
      else document.head.appendChild(again);
    });
  };
  addEventListener('error', function (event) {
    var tag = event.target;
    if (!tag || tag.onerror || !(tag.tagName === 'SCRIPT' || tag.tagName === 'LINK' && tag.rel === 'stylesheet')) return;
    if ((tag.getAttribute('src') || tag.getAttribute('href') || '').indexOf('/_next/static/') !== 0) return;
    window.scooterFilesLost = true;
    lost.push(tag);
    timer = timer || setTimeout(ask, waits[Math.min(tries, waits.length - 1)]);
  }, true);
  addEventListener('online', function () {
    tries = 0;
    if (lost.length) ask();
  });
})();`;

declare global {
  interface Window {
    /** A script or style of the page did not come and was asked for again: counted once the app has started (MapWrapper.tsx). */
    scooterFilesLost?: boolean;
  }
}
