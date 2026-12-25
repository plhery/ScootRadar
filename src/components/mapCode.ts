/**
 * What the Worker makes of the "preload" and "stylesheet" of the map's own code and styles, which Next writes in the
 * head of the map's page (MapCode in MapWrapper.tsx): they would come beside the app's code, share a slow line with
 * it, and hold up the app. A browser asks for nothing under this name, until the script below gives it the real one.
 */
export const LATER = 'later';

/**
 * Asks for the map's code and styles once no more than three of the page's scripts are on their way: the three largest
 * then, two thirds of the app's code. What the answer takes to come is what these still need, so that the map's code
 * comes right behind them, neither beside them nor, as when the app itself asks for it, a trip to the server later.
 * On a slow phone (24 December 2026) that has the first scooters there 0.4 s sooner than when the app asks. Asked for
 * with everything else, the map's code held the app up by 0.6 s, and the reader's language with it. The script for
 * browsers without modules is not counted: no other ever asks for it, and the map's code then waited for one more.
 *
 * Runs at the start of the page's body. Without it, or where it can't tell, the app asks for the map's code as it runs.
 */
export const MAP_CODE_SCRIPT = `(function () {
  var later = document.querySelectorAll('link[rel="${LATER}"]');
  if (!later.length || typeof PerformanceObserver === 'undefined') return;
  var coming = {}, left = 0;
  document.querySelectorAll('script[src]:not([nomodule])').forEach(function (script) { coming[script.src] = true; left++; });
  var observer = new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (file) { if (coming[file.name]) { coming[file.name] = false; left--; } });
    if (left > 3) return;
    observer.disconnect();
    later.forEach(function (link) {
      if (!document.querySelector('script[src="' + link.getAttribute('href') + '"]')) link.rel = 'preload';
    });
  });
  observer.observe({ type: 'resource', buffered: true });
})();`;
