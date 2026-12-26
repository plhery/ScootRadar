import { START_CITIES } from '@/generated/startCities';
import { VIEW_PACE } from '@/lib/requestPace';
import { VIEWPORT_FETCH_PADDING } from '@/lib/scooterDataState';
import { CITY_ZOOM, LINK_ZOOM } from '@/lib/useFirstScooters';

/** The cities the map opens on, as the page brings them to the script below and to the app (startPlace.ts). */
export const START_PLACES = START_CITIES.map(start => start.join(',')).join('|');

/**
 * Asks for the scooters where the map opens, a link's place or the city of the device's time zone, while the app's code
 * is still on its way: on a slow phone that takes two seconds, and the answer is then there before the map that shows
 * it. The app takes the request up once it has started, when it is for the box it asks for itself (askFirstScooters in
 * useFirstScooters.ts); otherwise it cancels it and sends its own, so one that differs costs a request and never shows
 * another view's scooters.
 *
 * Only where all of it is plain: a map of a usual size away from the poles and the date line, with a choice of vehicles
 * it can read, no least range over a city, which the app reads with its slider's steps, no refusal being waited out and
 * few requests in the last minute (requestPace.ts). Anything else is left to the app, as is a browser where a line of
 * this fails.
 *
 * Runs once the page's frame is parsed, whose size is the map's. Written as text because it is not part of any bundle;
 * the test keeps it in step with the app. The Worker gives it the nonce of the response like every other script of the
 * page.
 */
export const FIRST_SCOOTERS_SCRIPT = `(function () {
  var starts = window.scooterStarts = '${START_PLACES}';
  try {
    var shell = document.querySelector('.app-shell');
    var link = new URLSearchParams(location.search);
    var saved = JSON.parse(localStorage.getItem('scooters-params') || 'null');
    var origin = link.get('origin'), place = null, zoom = ${LINK_ZOOM};
    if (origin !== null) {
      place = /^-?\\d+(?:\\.\\d+)?,-?\\d+(?:\\.\\d+)?$/.test(origin) && origin.split(',');
    } else if (link.get('minRange') === null && !(saved && 'minRange' in saved)) {
      var timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      zoom = ${CITY_ZOOM};
      place = starts.split('|').map(function (start) { return start.split(','); })
        .filter(function (start) { return start[2].split(' ').indexOf(timeZone) >= 0; })[0];
    }
    if (!shell || !place || Math.abs(place[0]) > 80 || Math.abs(place[1]) > 175) return;
    var width = shell.clientWidth, height = shell.clientHeight;
    if (!width || !height || width > 8000 || height > 8000) return;
    var chosen = link.get('vehicles');
    if (chosen === null) chosen = saved && typeof saved.vehicles === 'string' ? saved.vehicles : 'scooter';
    var vehicles = { scooter: '', bike: '&vehicles=bike', 'scooter,bike': '&vehicles=scooter,bike', 'bike,scooter': '&vehicles=scooter,bike' }[chosen];
    if (typeof vehicles !== 'string') return;
    var now = Date.now();
    var sent = JSON.parse(localStorage.getItem('scooters-requests') || '[]').filter(function (at) { return at > now - 60000 && at <= now; });
    if (sent.length >= ${VIEW_PACE} || Number(localStorage.getItem('scooters-refused-until')) > now) return;

    var R = 6378137, degree = Math.PI / 180, radian = 180 / Math.PI, part = 0.5 / (Math.PI * R), scale = 256 * Math.pow(2, zoom);
    var sin = Math.sin(place[0] * degree);
    var left = Math.round(scale * (part * (R * place[1] * degree) + 0.5) - width / 2);
    var top = Math.round(scale * (-part * (R * Math.log((1 + sin) / (1 - sin)) / 2) + 0.5) - height / 2);
    var lat = function (y) { return (2 * Math.atan(Math.exp((y / scale - 0.5) / -part / R)) - Math.PI / 2) * radian; };
    var lng = function (x) { return (x / scale - 0.5) / part * radian / R; };
    var south = lat(top + height), north = lat(top), west = lng(left), east = lng(left + width);
    var up = (north - south) * ${VIEWPORT_FETCH_PADDING}, along = (east - west) * ${VIEWPORT_FETCH_PADDING};
    var key = 'south=' + (south - up).toFixed(5) + '&west=' + (west - along).toFixed(5) +
      '&north=' + (north + up).toFixed(5) + '&east=' + (east + along).toFixed(5) + '&zoom=' + zoom + vehicles;

    var viewId = crypto.randomUUID(), controller = new AbortController();
    localStorage.setItem('scooters-requests', JSON.stringify(sent.concat(now)));
    var first = { key: key, viewId: viewId, controller: controller, answeredAt: null };
    first.response = fetch('/api/scooters?' + key, {
      headers: { 'X-Scooter-View': viewId + '.1' }, cache: 'no-store', priority: 'low', signal: controller.signal
    }).then(function (response) { first.answeredAt = Date.now(); return response; });
    first.response.catch(function () { first.failed = true; });
    window.scooterFirst = first;
  } catch (error) {}
})();`;
