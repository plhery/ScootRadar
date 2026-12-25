import { createHash } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { COUNTRY_CREDIT_LINKS } from '../src/generated/mapStart';
import { PROVIDER_KEYS } from '../src/generated/providers';
import { visitFromSwitzerland } from './swissVisitor';

const coarsePointer = (page: Page) => page.evaluate(() => matchMedia('(pointer: coarse)').matches);
/** A wide window with a mouse: the card of a scooter or bay opens beside its marker, and the providers are a legend. */
const desktopLayout = (page: Page) => page.evaluate(() => matchMedia('(min-width: 900px) and (pointer: fine)').matches);
/** What holds the card of the selected scooter or bay: the dock on a phone, the popover on a desktop. */
const cardSurface = async (page: Page) => await desktopLayout(page) ? '.marker-popover' : '.sheet';

type Box = { x: number; y: number; width: number; height: number };
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const centre = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

async function zoomTo(page: Page, target: number) {
  const map = page.locator('.leaflet-container');
  // Touch screens have no zoom buttons; there the keyboard stands in for a pinch.
  const buttons = await page.locator('.map-zoom-controls').isVisible();
  let current = Number(await map.getAttribute('data-zoom'));
  while (current !== target) {
    const zoomIn = current < target;
    const next = current + (zoomIn ? 1 : -1);
    if (buttons) {
      await page.locator('.map-zoom-controls').getByRole('button', {
        name: zoomIn ? 'Zoom in' : 'Zoom out',
        exact: true,
      }).click();
    } else {
      await map.press(zoomIn ? 'Equal' : 'Minus');
    }
    await expect(map).toHaveAttribute('data-zoom', String(next));
    current = next;
  }
}

async function focusFixtureArea(page: Page) {
  await page.locator('.cluster-marker').first().click();
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '10');
}

/** Turns the map by 45° the way two fingers do. */
async function rotateWithTwoFingers(page: Page) {
  await page.locator('.leaflet-container').evaluate(async element => {
    const rect = element.getBoundingClientRect();
    const send = (type: string, angle: number) => {
      const touches = type === 'touchend' ? [] : [0, Math.PI].map((offset, identifier) => ({
        identifier, target: element,
        clientX: rect.x + rect.width / 2 + Math.cos(angle + offset) * 70,
        clientY: rect.y + rect.height / 2 + Math.sin(angle + offset) * 70,
      }));
      // WebKit exposes TouchEvent but disallows constructing Touch objects.
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(event, { touches, targetTouches: touches, changedTouches: touches });
      element.dispatchEvent(event);
    };
    send('touchstart', 0);
    send('touchmove', Math.PI / 4);
    await new Promise(requestAnimationFrame);
    send('touchmove', Math.PI / 2);
    // Hold before lifting, as a deliberate rotation without a momentum fling.
    await new Promise(resolve => setTimeout(resolve, 180));
    send('touchend', Math.PI / 2);
  });
}

/**
 * Near me, pressed once the map shows its first scooters: pressed while the page
 * is still starting, slower on mobile WebKit, the button does nothing yet.
 */
async function pressNearMe(page: Page) {
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await page.getByRole('button', { name: 'Near me', exact: true }).click();
}

async function allowLocationWithCompass(page: Page, permission: 'granted' | 'denied') {
  await page.evaluate(permission => {
    // Emulated mobile WebKit otherwise inherits the host monitor's angle.
    Object.defineProperty(window.screen, 'orientation', {
      configurable: true, value: Object.assign(new EventTarget(), { angle: 0 }),
    });
    Object.defineProperty(window, 'DeviceOrientationEvent', {
      configurable: true,
      value: class extends Event {
        static requestPermission(absolute: boolean) {
          document.body.dataset.compassRequested = String(absolute);
          return Promise.resolve(permission);
        }
      },
    });
    const position = {
      coords: { latitude: 47.3769, longitude: 8.5417, accuracy: 5,
        altitude: null, altitudeAccuracy: null, heading: 270, speed: 0, toJSON: () => ({}) },
      timestamp: Date.now(), toJSON: () => ({}),
    };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) => queueMicrotask(() => success(position)),
        watchPosition: (success: PositionCallback) => { queueMicrotask(() => success(position)); return 1; },
        clearWatch: () => {},
      },
    });
  }, permission);
}

const scooterResponse = {
  vehicles: [
    {
      provider: 'lime',
      lat: 47.3769,
      lng: 8.5417,
      battery: 82,
      range_m: 14_000,
      vehicle_id: 'lime-1',
      deep_link: null,
      rental_uris: { ios: 'https://li.me/ride', android: 'https://li.me/ride', web: 'https://li.me/ride' },
      pricing: { currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: 35 },
      distance_m: 8,
    },
    {
      provider: 'bird',
      lat: 47.37691,
      lng: 8.54171,
      battery: 64,
      range_m: 10_000,
      vehicle_id: 'bird-1',
      deep_link: null,
      distance_m: 9,
    },
    {
      provider: 'bolt',
      lat: 47.37692,
      lng: 8.54172,
      battery: 58,
      range_m: 9_000,
      vehicle_id: 'bolt-1',
      deep_link: null,
      distance_m: 10,
    },
  ],
  clusters: [],
  providers: { lime: 1, bird: 1, bolt: 1 },
  meta: {
    partial: false,
    stale: false,
    failedSources: [],
    sources: { national: 'fresh', hopp: 'fresh' },
    generatedAt: new Date().toISOString(),
    truncated: false,
    totalVehicles: 3,
    mode: 'vehicles',
    zoom: 17,
  },
};

test.beforeEach(async ({ page }) => {
  await visitFromSwitzerland(page);
  await page.addInitScript(() => {
    const denied: GeolocationPositionError = {
      code: 1,
      message: 'Permission denied',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition: (_success: PositionCallback, error?: PositionErrorCallback) => {
          queueMicrotask(() => error?.(denied));
          return 1;
        },
        clearWatch: () => {},
        getCurrentPosition: (_success: PositionCallback, error?: PositionErrorCallback) => {
          queueMicrotask(() => error?.(denied));
        },
      },
    });
  });

  // The ground of the map: its address from here, and tiles with nothing but the land on them.
  await page.route('https://tiles.openfreemap.org/planet', route => route.fulfill({
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ tiles: ['https://tiles.openfreemap.org/planet/e2e/{z}/{x}/{y}.pbf'] }),
  }));
  await page.route('https://tiles.openfreemap.org/planet/e2e/**', route => route.fulfill({
    contentType: 'application/x-protobuf',
    headers: { 'access-control-allow-origin': '*' },
    body: '',
  }));

  // The zones are on unless turned off: none are published here, and no operator's feed is read.
  await page.route('**/api/zones?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({
    zones: [], meta: { generatedAt: new Date().toISOString(), pending: false, truncated: false },
  }) }));

  await page.route('**/api/scooters?**', async (route) => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    const response = zoom <= 15
      ? {
          ...scooterResponse,
          vehicles: [],
          clusters: [{
            id: '15:1:1',
            lat: 47.37691,
            lng: 8.54171,
            count: 3,
            providers: { lime: 1, bird: 1, bolt: 1 },
          }],
          meta: { ...scooterResponse.meta, mode: 'clusters', zoom },
        }
      : {
          ...scooterResponse,
          meta: { ...scooterResponse.meta, mode: 'vehicles', zoom },
        };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    });
  });
});

test('normalizes malformed URL settings without breaking the app', async ({ page }) => {
  await page.goto('/map?origin=not-a-coordinate&minBattery=wat&tile=sepia&theme=neon&map=3d');
  await expect(page.locator('.leaflet-container')).toBeVisible();

  await expect.poll(() => new URL(page.url()).searchParams.has('origin')).toBe(false);
  expect(new URL(page.url()).search).toBe('');
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'auto');
  await expect(page.locator('.app-shell')).toHaveAttribute('data-map', 'calm');
});

test('does not invent a distance without location and offers walking directions', async ({ page, isMobile }) => {
  await page.goto('/map');
  await focusFixtureArea(page);
  await zoomTo(page, 16);

  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
  await page.getByRole('button', { name: 'Bird scooter', exact: true }).click();
  const card = page.locator('.dock-card');
  await expect(card.getByRole('heading', { name: 'Bird' })).toBeVisible();
  await expect(card.getByText(/min walk/)).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Turn on location to see walking time' })).toBeVisible();
  // No walk to show: the figures are what is known of the scooter itself.
  await expect(card.locator('.card-figure strong')).toHaveText(['64%', '10km']);
  await expect(card.locator('.card-figure-label')).toHaveText(['battery', 'range']);
  await expect(card.getByText('Price shown in the Bird app')).toBeVisible();
  // Bird's feed links no scooter. A phone gets Bird's own app instead, or its store page; a
  // computer has no app to open. Directions draw the walk on the map (e2e/walk.e2e.ts), so
  // Directions is a button and the card leaves nothing else to follow.
  if (isMobile) await expect(card.getByRole('link')).toHaveText(['Open in Bird']);
  else await expect(card.getByRole('link')).toHaveCount(0);
  await expect(card.locator('.card-actions').getByRole('button')).toHaveText(['Directions']);
  await expect(card.getByRole('button', { name: 'Directions', exact: true })).not.toHaveClass(/card-action-primary/);
  await expect(card.locator('.card-footnote')).toHaveCount(0);
  if (await desktopLayout(page)) {
    // On a desktop the card is beside the marker, and the dock keeps the count and the providers.
    await expect(page.getByRole('dialog', { name: 'Bird scooter' })).toBeVisible();
    await expect(page.locator('.sheet .dock-card')).toHaveCount(0);
    await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
    await expect(page.getByRole('group', { name: 'Filter scooters by provider' })).toBeVisible();
  } else {
    // While a scooter is selected the dock shows only its card.
    await expect(page.locator('.sheet-count')).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Filter scooters by provider' })).toHaveCount(0);
  }
  const accessibility = await new AxeBuilder({ page }).include(await cardSurface(page)).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await card.getByRole('button', { name: 'Close scooter details' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
});

test('scooters parked on one spot are set apart, and each takes its own press', async ({ page }) => {
  await page.goto('/map?origin=47.3769,8.5417');
  const lights = page.locator('.scooter-marker');
  await expect(lights).toHaveCount(3);
  // No pile and no number stands in for them.
  await expect(page.locator('.cluster-marker')).toHaveCount(0);
  // The three are within two metres of each other: drawn where they are, one would hide the others.
  await expect(async () => {
    const drawn = await lights.evaluateAll(elements => elements.map(element => {
      const box = element.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, size: box.width };
    }));
    drawn.forEach((one, index) => drawn.slice(index + 1).forEach(other => {
      const apart = Math.hypot(one.x - other.x, one.y - other.y);
      expect(apart).toBeGreaterThanOrEqual(Math.max(one.size, other.size));
      // They stay around their spot.
      expect(apart).toBeLessThan(30);
    }));
  }).toPass();

  const card = page.locator('.dock-card');
  for (const name of ['Lime', 'Bird', 'Bolt']) {
    await page.getByRole('button', { name: `${name} scooter`, exact: true }).locator('.scooter-marker').click();
    await expect(card.getByRole('heading', { name })).toBeVisible();
    await card.getByRole('button', { name: 'Close scooter details' }).click();
    await expect(card).toHaveCount(0);
  }
});

test('a tap on the map closes the card, and a card that closed does not open again by itself', async ({ page }) => {
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  const bird = page.getByRole('button', { name: 'Bird scooter', exact: true });
  const card = page.locator('.dock-card');
  await bird.click();
  await expect(card.getByRole('heading', { name: 'Bird' })).toBeVisible();
  await expect(page.locator('.scooter-marker-selected')).toHaveCount(1);

  // Somewhere on the map with nothing on it.
  const map = page.locator('.leaflet-container');
  const area = (await map.boundingBox())!;
  await map.click({ position: { x: Math.round(area.width * 0.86), y: Math.round(area.height * 0.4) } });
  await expect(card).toHaveCount(0);
  await expect(page.locator('.scooter-marker-selected')).toHaveCount(0);

  // Further out the scooters are a cluster, so the card of one of them closes...
  await bird.click();
  await expect(card.getByRole('heading', { name: 'Bird' })).toBeVisible();
  await zoomTo(page, 15);
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await expect(card).toHaveCount(0);
  // ...and stays closed when the scooter is on the map again.
  await zoomTo(page, 16);
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
  await expect(card).toHaveCount(0);
  await expect(page.locator('.scooter-marker-selected')).toHaveCount(0);
});

test('scooter card shows the walk, the battery and a ride estimate whose duration is remembered', async ({ page }) => {
  await page.goto('/map');
  await allowLocationWithCompass(page, 'granted');
  await pressNearMe(page);
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  // Your location is on screen, so the count says nearby.
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters nearby$/);
  // The dock leads with the nearest one: how far, whose, and how long on foot. The count is left to screen readers.
  const lead = page.locator('.dock-lead');
  await expect(lead).toHaveAccessibleName(/^Nearest scooter: Lime, \d+ m away, 1 min on foot\. Show details\.$/);
  await expect(lead.locator('.dock-lead-figure')).toHaveText(/^\d+m$/);
  await expect(lead.locator('.dock-lead-label')).toHaveText('to the nearest scooter');
  await expect(lead.locator('.dock-lead-detail')).toHaveText('Lime, 1 min on foot');
  await expect(page.locator('.sheet-count')).toHaveClass(/sr-only/);
  expect((await lead.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // Lime alone, which is remembered below; that line opens its card.
  await page.getByRole('button', { name: 'Lime, 1. Shown.', exact: true }).click();
  await lead.click();

  const card = page.locator('.dock-card');
  await expect(card.getByRole('heading', { name: 'Lime' })).toBeVisible();
  await expect(page.locator('.scooter-marker-selected')).toHaveCount(1);
  // Three figures: the walk, the distance and what ten minutes cost.
  await expect(card.locator('.card-figure strong')).toHaveText([/^1min$/, /^\d+m$/, '4.50']);
  await expect(card.locator('.card-figure-label')).toHaveText(['on foot', 'away', 'CHF, 10 min']);
  // A screen reader hears the walk as one sentence.
  await expect(card.getByText(/^≈1 min walk · \d+ m$/)).toHaveCount(1);
  // The battery and the range are the line under the name; a good battery has no colour of its own.
  await expect(card.locator('.card-title p')).toHaveText('82% battery, 14 km range');
  await expect(card.locator('.card-title p')).not.toHaveClass(/card-facts-/);
  // One franc to unlock and 35 centimes a minute.
  await expect(card.locator('.card-note')).toHaveText(/^CHF\s1\.00 to unlock, then CHF\s0\.35 a minute$/);
  await expect(card.getByText(/for 10 min/)).toHaveText(/^≈ CHF\s4\.50 for 10 min$/);
  const picker = card.getByRole('combobox', { name: 'Ride estimate, 10 minutes. Change duration.' });
  // Measured once the card has settled in: it arrives slightly scaled down.
  await page.locator(await desktopLayout(page) ? '.marker-popover' : '.dock-card')
    .evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
  const target = await picker.boundingBox();
  expect(target!.height).toBeGreaterThanOrEqual(44);
  expect(target!.width).toBeGreaterThanOrEqual(44);
  await picker.selectOption('20');
  await expect(card.getByText(/for 20 min/)).toHaveText(/^≈ CHF\s8\.00 for 20 min$/);
  await expect(card.locator('.card-figure strong').last()).toHaveText('8.00');
  await expect(card.locator('.card-figure-label').last()).toHaveText('CHF, 20 min');
  await expect(card.getByRole('combobox', { name: 'Ride estimate, 20 minutes. Change duration.' })).toHaveValue('20');
  expect(await page.evaluate(() => localStorage.getItem('scooters-ride-minutes'))).toBe('20');

  const open = card.getByRole('link', { name: 'Open in Lime' });
  await expect(open).toHaveAttribute('href', 'https://li.me/ride');
  // The app's blue on every provider, never the provider's colour.
  expect(await open.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(0, 112, 235)');
  // A short walk: Directions draws it on the map instead of leaving for a maps app.
  const directions = card.getByRole('button', { name: 'Directions', exact: true });
  await expect(directions).toBeVisible();
  await expect(directions).not.toHaveClass(/card-action-primary/);
  await expect(card.getByRole('link', { name: 'Directions' })).toHaveCount(0);
  // The card ends with its two buttons.
  await expect(card.locator('.card-footnote')).toHaveCount(0);
  const accessibility = await new AxeBuilder({ page }).include(await cardSurface(page)).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  // The chosen duration is still there for the next scooter and the next visit.
  // That visit has no stand-in location, so it must not locate by itself because this one did.
  await page.evaluate(() => localStorage.removeItem('scooters-located-once'));
  await page.reload();
  await expect(page.locator('.scooter-marker')).toHaveCount(0);
  await focusFixtureArea(page);
  await zoomTo(page, 16);
  // The provider choice is remembered as well, so Lime is still on its own.
  await expect(page.locator('.scooter-marker')).toHaveCount(1);
  await page.getByRole('button', { name: /^Lime scooter/ }).click();
  await expect(page.locator('.dock-card').getByText(/for 20 min/)).toHaveText(/^≈ CHF\s8\.00 for 20 min$/);
});

test('a price in forints is in whole forints, in Safari too', async ({ page }) => {
  // Hopp in Pécs: HUF 272 to start and HUF 76 a minute. WebKit gives the forint
  // the two decimals of ISO 4217, which nobody in Hungary writes.
  const hopp = { ...scooterResponse.vehicles[0], provider: 'hopp', vehicle_id: 'hopp-1', rental_uris: undefined,
    pricing: { currency: 'HUF', unlock_fee_minor_units: 27_200, minute_fee_minor_units: 7_600 } };
  await page.route('**/api/scooters?**', route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    if (zoom <= 15) return route.fallback();
    return route.fulfill({ json: {
      ...scooterResponse, vehicles: [hopp], providers: { hopp: 1 },
      meta: { ...scooterResponse.meta, totalVehicles: 1, mode: 'vehicles', zoom },
    } });
  });
  await page.goto('/map');
  await focusFixtureArea(page);
  await zoomTo(page, 16);
  await page.getByRole('button', { name: 'Hopp scooter', exact: true }).click();

  const card = page.locator('.dock-card');
  await expect(card.locator('.card-figure strong')).toHaveText(['82%', '14km', /^1['’]032$/]);
  await expect(card.locator('.card-figure-label')).toHaveText(['battery', 'range', 'HUF, 10 min']);
  await expect(card.locator('.card-note')).toHaveText(/^HUF\s272 to unlock, then HUF\s76 a minute$/);
  await expect(card.getByText(/for 10 min/)).toHaveText(/^≈ HUF\s1['’]032 for 10 min$/);
});

test('a phone opens Voi’s, Dott’s and Bolt’s apps where their rider maps link no scooter', async ({ page, isMobile }) => {
  // Each opens on a link its app claims (data/providers.json); a computer has no app to open.
  const apps = [
    ['voi', 'Voi', 'https://lqfa.adj.st/closest_vehicle?adj_t=b2hnabv&adj_deep_link=voiapp%3A%2F%2Fnearest'],
    ['dott', 'Dott', 'https://v.ridedott.com/'],
    ['bolt', 'Bolt', 'https://bolt.sng.link/Epy3j/o9sr'],
  ];
  const vehicles = apps.map(([provider], index) => ({ ...scooterResponse.vehicles[1], provider,
    vehicle_id: `${provider}-1`, lat: 47.3759 + index * 0.001, lng: 8.5417, rental_uris: undefined }));
  await page.route('**/api/scooters?**', route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    if (zoom <= 15) return route.fallback();
    return route.fulfill({ json: {
      ...scooterResponse, vehicles, providers: { voi: 1, dott: 1, bolt: 1 },
      meta: { ...scooterResponse.meta, totalVehicles: 3, mode: 'vehicles', zoom },
    } });
  });
  await page.goto('/map');
  await focusFixtureArea(page);
  await zoomTo(page, 16);

  const card = page.locator('.dock-card');
  for (const [, name, link] of apps) {
    await page.getByRole('button', { name: `${name} scooter`, exact: true }).click();
    await expect(card.getByRole('heading', { name })).toBeVisible();
    if (isMobile) await expect(card.getByRole('link')).toHaveText([`Open in ${name}`]);
    if (isMobile) await expect(card.getByRole('link')).toHaveAttribute('href', link);
    else await expect(card.getByRole('link')).toHaveCount(0);
    await card.getByRole('button', { name: 'Close scooter details' }).click();
    await expect(card).toHaveCount(0);
  }
});

test('the units chosen in the settings write every length in them, in a country that measures in kilometres, and stay', async ({ page }) => {
  await page.goto('/map');
  await allowLocationWithCompass(page, 'granted');
  await pressNearMe(page);
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  const lead = page.locator('.dock-lead');
  await expect(lead.locator('.dock-lead-figure')).toHaveText(/^\d+m$/);

  const trigger = page.getByRole('button', { name: 'Settings', exact: true });
  await trigger.click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  const units = settings.getByRole('group', { name: 'Units' });
  await expect(units.getByRole('button')).toHaveText(['Automatic (km)', 'km', 'mi']);
  await expect(units.getByRole('button', { name: 'Automatic' })).toHaveAttribute('aria-pressed', 'true');
  await units.getByRole('button', { name: 'Miles' }).click();
  await expect(units.getByRole('button', { name: 'Miles' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();

  // Feet under half a mile outside the UK, and miles from there: the card's range of 14 km.
  await expect(lead.locator('.dock-lead-figure')).toHaveText(/^[\d,]+ft$/);
  await lead.click();
  const card = page.locator('.dock-card');
  await expect(card.locator('.card-title p')).toHaveText('82% battery, 8.7 mi range');
  // Kept with the language, not in the link.
  expect(await page.evaluate(() => localStorage.getItem('scooters-units'))).toBe('imperial');
  expect(new URL(page.url()).searchParams.has('units')).toBe(false);

  await page.reload();
  await trigger.click();
  await expect(units.getByRole('button', { name: 'Miles' })).toHaveAttribute('aria-pressed', 'true');
  await units.getByRole('button', { name: 'Automatic' }).click();
  expect(await page.evaluate(() => localStorage.getItem('scooters-units'))).toBeNull();
});

test.describe('in a browser that asks for US English', () => {
  // In UTC, which names no place: the map opens on Switzerland and lengths follow the language's region, as they
  // would not in a named zone (en-US in Zurich writes kilometres, walking.ts; a US zone opens the map on a US city).
  test.use({ locale: 'en-US', timezoneId: 'UTC' });

  test('numbers, prices and distances are written the US way', async ({ page }) => {
    const hopp = { ...scooterResponse.vehicles[0], provider: 'hopp', vehicle_id: 'hopp-1', rental_uris: undefined,
      pricing: { currency: 'HUF', unlock_fee_minor_units: 27_200, minute_fee_minor_units: 7_600 } };
    await page.route('**/api/scooters?**', route => {
      const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
      if (zoom <= 15) return route.fallback();
      return route.fulfill({ json: {
        ...scooterResponse, vehicles: [hopp], providers: { hopp: 1 },
        meta: { ...scooterResponse.meta, totalVehicles: 1, mode: 'vehicles', zoom },
      } });
    });
    await page.goto('/map');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
    await focusFixtureArea(page);
    await zoomTo(page, 16);
    await page.getByRole('button', { name: 'Hopp scooter', exact: true }).click();

    const card = page.locator('.dock-card');
    // A range of 14 km, in miles as iOS gives it in the US.
    await expect(card.locator('.card-figure strong')).toHaveText(['82%', '8.7mi', '1,032']);
    await expect(card.getByText(/for 10 min/)).toHaveText(/^≈ HUF\s1,032 for 10 min$/);
  });
});

test.describe('in a browser set to the Berlin time zone', () => {
  test.use({ timezoneId: 'Europe/Berlin' });

  test('the map opens on Berlin and asks for its scooters', async ({ page }) => {
    const boxes: number[][] = [];
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/scooters') return;
      boxes.push(['south', 'west', 'north', 'east'].map(side => Number(url.searchParams.get(side))));
    });
    await page.goto('/map');
    await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '13');
    await expect.poll(() => boxes.some(([south, west, north, east]) =>
      south < 52.52 && north > 52.52 && west < 13.405 && east > 13.405)).toBe(true);
  });
});

test('a refresh that fails keeps the scooters, says so in the dock and recovers with Try again', async ({ page }) => {
  let fail = false;
  await page.route('**/api/scooters?**', async route => {
    if (fail) await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    else await route.fallback();
  });
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '16');

  // A new view needs a new answer, and there is none.
  fail = true;
  await zoomTo(page, 15);
  const status = page.getByRole('status').filter({ hasText: /^Couldn’t refresh · showing \d\d:\d\d$/ });
  await expect(status).toBeVisible();
  // What was loaded stays on the map, not faded, and nothing is shown under the search bar.
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
  await expect(page.locator('.map-notices')).toBeEmpty();
  const retry = page.locator('.sheet').getByRole('button', { name: 'Try again' });
  expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const accessibility = await new AxeBuilder({ page }).include('.sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await page.getByRole('button', { name: 'Bird, 1. Shown.', exact: true }).click();
  await page.getByRole('button', { name: 'Bird scooter', exact: true }).click();
  await expect(page.locator('.dock-card').getByRole('heading', { name: 'Bird' })).toBeVisible();
  const issue = page.locator('.dock-issue');
  if (await desktopLayout(page)) {
    // On a desktop the card is beside the marker: the dock keeps its status line and its button.
    await expect(status).toBeVisible();
    await expect(issue).toHaveCount(0);
  } else {
    // With a scooter selected the card hides the status line, so the failure moves above it.
    await expect(issue).toHaveText(/Couldn’t refresh · showing \d\d:\d\d/);
  }

  fail = false;
  await page.locator('.sheet').getByRole('button', { name: 'Try again' }).click();
  await expect(issue).toHaveCount(0);
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await expect(status).toHaveCount(0);
  await expect(page.locator('.sheet').getByRole('button', { name: 'Try again' })).toHaveCount(0);
});

test('a provider gone from the town is greyed with a waving hand, and says when it left', async ({ page }) => {
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse,
      vehicles: scooterResponse.vehicles.filter(vehicle => vehicle.provider !== 'bird'),
      providers: { lime: 1, bolt: 1 },
      meta: { ...scooterResponse.meta, mode: 'vehicles', totalVehicles: 2, zoom,
        departed: [{ provider: 'bird', city: 'Zürich', left: '2026-12-07' }] },
    }) });
  });
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(2);
  const chips = page.getByRole('group', { name: 'Filter scooters by provider' }).getByRole('button');
  const bird = chips.filter({ hasText: 'Bird' });
  await expect(bird).toHaveAccessibleName('Bird: left this area');
  await expect(bird).toContainText('👋');
  await expect(bird).not.toHaveAttribute('aria-pressed');
  // After the providers counted.
  await expect(chips.last()).toHaveAccessibleName('Bird: left this area');
  // Beside providers that are shown, the chip says it: no notice.
  await expect(page.getByText('Bird has left Zürich.')).toHaveCount(0);
  const accessibility = await new AxeBuilder({ page }).include('.sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await bird.click();
  const sheet = page.getByRole('dialog', { name: 'Bird has left Zürich' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(/Bird stopped renting scooters in Zürich on (7 December|December 7)\./);
  await sheet.getByRole('button', { name: 'OK' }).click();
  await expect(sheet).toBeHidden();

  // The filters list it greyed too, with no tick.
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  const row = filters.getByRole('button', { name: 'Bird: left this area' });
  await expect(row).toContainText('Left this area');
  await expect(row).toContainText('👋');
  await expect(row.locator('.provider-count')).toHaveCount(0);
  await expect(row).not.toHaveAttribute('aria-pressed');
});

test('a provider that is not sharing data comes first among the providers, dashed, with a calm notice', async ({ page }) => {
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse,
      vehicles: scooterResponse.vehicles.filter(vehicle => vehicle.provider !== 'bird'),
      providers: { lime: 1, bolt: 1 },
      meta: { ...scooterResponse.meta, partial: true, failedSources: ['national:dott_zurich'],
        mode: 'vehicles', totalVehicles: 2, zoom },
    }) });
  });
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(2);
  await expect(page.getByText('No data from Dott right now.')).toBeVisible();
  const desktop = await desktopLayout(page);
  // The chips of a phone start with "All"; the legend of a desktop has a row for each provider only.
  const chips = page.getByRole('group', { name: 'Filter scooters by provider' }).getByRole('button');
  const first = desktop ? 0 : 1;
  if (!desktop) await expect(chips.nth(0)).toHaveAccessibleName('All providers, 2. Show all.');
  await expect(chips.nth(first)).toHaveAccessibleName('Dott: no data right now');
  // Dashed: the outline of the chip, or the circle where the row of the legend would have its check.
  const dashed = desktop ? chips.nth(first).locator('.legend-check') : chips.nth(first);
  expect(await dashed.evaluate(element => getComputedStyle(element).borderTopStyle)).toBe('dashed');
  await expect(chips.nth(first).locator('svg')).toHaveCount(1);
  // Then by count; ties keep the catalogue order.
  await expect(chips.nth(first + 1)).toHaveAccessibleName('Bolt, 1. Shown.');
  await expect(chips.nth(first + 2)).toHaveAccessibleName('Lime, 1. Shown.');
  // Calm: nothing in the app is announced as an alert, and nothing is shown under the search bar.
  await expect(page.locator('.app-shell').getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.map-notices')).toBeEmpty();
  const accessibility = await new AxeBuilder({ page }).include('.sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  // The filters say the same instead of a count, and keep the provider a choice.
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  const dott = filters.getByRole('button', { name: 'Dott: no data right now' });
  await expect(dott).toContainText('No data right now');
  await expect(dott.locator('.provider-count')).toHaveCount(0);
  await expect(dott).toHaveAttribute('aria-pressed', 'true');
  const circle = () => dott.locator('.provider-check').evaluate(element => getComputedStyle(element).borderTopStyle);
  expect(await circle()).toBe('dashed');
  await expect(dott.locator('.provider-check svg')).toHaveCount(0);
  await expect(filters.getByRole('button', { name: 'Bolt, 1. Shown.' }).locator('.provider-check svg')).toHaveCount(1);
  const sheetAccessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(sheetAccessibility.violations).toEqual([]);
  await dott.click();
  await expect(dott).toHaveAttribute('aria-pressed', 'false');
  expect(await circle()).toBe('solid');
});

test('one failed feed does not make a provider look down beside its scooters, and city totals name nobody', async ({ page }) => {
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    // A feed of Bird and one of Voi failed. Bird still has a scooter here; Voi operates here and has none.
    const meta = { ...scooterResponse.meta, partial: true, zoom,
      failedSources: ['national:bird_basel', 'national:voi_zurich', 'city-overview'] };
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(zoom <= 10
      ? { ...scooterResponse, vehicles: [],
          clusters: [{ id: 'city:ch:zurich', city: 'Zürich', lat: 47.3769, lng: 8.5417, count: 3,
            providers: { lime: 1, bird: 1, bolt: 1 } }],
          meta: { ...meta, mode: 'clusters', overview: true, refreshAfterSeconds: 3600 } }
      : { ...scooterResponse, meta: { ...meta, mode: 'vehicles' } }) });
  });
  const providers = page.getByRole('group', { name: 'Filter scooters by provider' });
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });

  // City totals: whatever failed, nobody is named, in the dock or in the filters.
  await page.goto('/map');
  await expect(page.getByText('City totals · refreshed hourly')).toBeVisible();
  await expect(providers.getByRole('button', { name: 'Voi, 0. Shown.' })).toBeVisible();
  await expect(page.getByText(/No data from/)).toHaveCount(0);
  await expect(page.locator('.chip-down, .legend-down')).toHaveCount(0);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(filters.getByRole('button', { name: 'Voi, 0. Shown.' })).toBeVisible();
  await expect(filters.locator('.provider-down')).toHaveCount(0);
  await expect(filters.getByText('No data right now')).toHaveCount(0);

  // In the street: Voi shows nothing and is named; Bird is counted like the others.
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  await expect(page.getByText('No data from Voi right now.')).toBeVisible();
  await expect(providers.getByRole('button', { name: 'Voi: no data right now' })).toBeVisible();
  await expect(providers.getByRole('button', { name: 'Bird, 1. Shown.' })).toBeVisible();
  await expect(page.locator('.chip-down, .legend-down')).toHaveCount(1);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(filters.getByRole('button', { name: 'Bird, 1. Shown.' })).toBeVisible();
  await expect(filters.locator('.provider-down')).toHaveCount(1);

  // Hiding Bird's scooter, which goes 10 km, with a range minimum is the rider's choice, not Bird's silence.
  await filters.getByRole('slider', { name: 'Range' }).fill('11');
  await expect(filters.getByRole('button', { name: 'Bird, 0. Shown.' })).toBeVisible();
  await expect(filters.locator('.provider-down')).toHaveCount(1);
});

test('an area without scooter data offers the closest cities and makes the one chosen the place', async ({ page }) => {
  await page.route('**/api/scooters?**', async route => {
    const url = new URL(route.request().url());
    // Nothing around Lungern; the fixtures everywhere else, Bern included.
    if (Number(url.searchParams.get('north')) > 47 || Number(url.searchParams.get('south')) > 46.85) return route.fallback();
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse, vehicles: [], clusters: [], providers: {},
      meta: { ...scooterResponse.meta, totalVehicles: 0, zoom: Number(url.searchParams.get('zoom')) },
    }) });
  });
  await page.goto('/map?origin=46.7741,8.1558');
  const dock = page.locator('.sheet');
  await expect(dock.getByRole('heading', { name: 'No scooter data here yet' })).toBeVisible();
  await expect(dock.getByText(/^ScootRadar covers \d[\d'’,]*\u00a0cities in \d+\u00a0countries\.$/)).toBeVisible();
  await expect(page.locator('.sheet-count')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Filter scooters by provider' })).toHaveCount(0);
  const cities = dock.getByRole('group', { name: 'Closest cities' }).getByRole('button');
  await expect(cities).toHaveCount(3);
  await expect(cities.first()).toHaveText(/^Bern · 5\d km$/);
  const accessibility = await new AxeBuilder({ page }).include('.sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await cities.first().click();
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '13');
  await expect(dock.getByRole('heading', { name: 'No scooter data here yet' })).toHaveCount(0);
  // The city is now the place: the bar names it, and walking times start there.
  await expect(page.getByRole('button', { name: 'Showing scooters near Bern. Search another place.' })).toBeVisible();
  await expect(page.locator('.sheet-count')).toHaveText(/scooters nearby$/);
});

test('the search bar does not promise scooters near a searched place without scooter data', async ({ page }) => {
  await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([
    { lat: 46.7741, lng: 8.1558, display_name: 'Lungern, OW', title: 'Lungern', subtitle: 'OW', covered: false },
  ]) }));
  await page.route('**/api/scooters?**', async route => {
    const url = new URL(route.request().url());
    // Nothing around Lungern; the fixtures everywhere else, Bern included.
    if (Number(url.searchParams.get('north')) > 47 || Number(url.searchParams.get('south')) > 46.85) return route.fallback();
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse, vehicles: [], clusters: [], providers: {},
      meta: { ...scooterResponse.meta, totalVehicles: 0, zoom: Number(url.searchParams.get('zoom')) },
    }) });
  });
  await page.goto('/map');
  await page.getByRole('button', { name: 'Search city or address' }).click();
  const input = page.getByRole('combobox');
  await input.fill('Lungern');
  // The search itself already says that there is no scooter data there.
  await expect(page.getByRole('option', { name: 'Lungern, OW, No data' })).toBeVisible();
  await input.press('Enter');

  await expect(page.locator('.sheet').getByRole('heading', { name: 'No scooter data here yet' })).toBeVisible();
  const bar = page.getByRole('button', { name: 'Lungern. Tap to search a city or address' });
  await expect(bar).toContainText('Tap to search a city or address');
  await expect(bar).not.toContainText('Scooters near this place');
  await expect(page.getByRole('button', { name: 'Clear place' })).toBeVisible();
});

test('says how many scooters the filters hide, and shows them again or opens the filters', async ({ page }) => {
  // Every provider but Hopp turned off, as the filters keep them.
  await page.addInitScript(off => {
    if (!sessionStorage.getItem('seeded')) localStorage.setItem('scooters-providers-off', JSON.stringify(off));
    sessionStorage.setItem('seeded', 'true');
  }, PROVIDER_KEYS.filter(provider => provider !== 'hopp'));
  await page.goto('/map?origin=47.3769,8.5417');
  const dock = page.locator('.sheet');
  await expect(dock.getByRole('heading', { name: '3 scooters hidden by your filters' })).toBeVisible();
  // Whole: the dock's announcement for screen readers holds it too for five seconds, after the title.
  await expect(dock.getByText('Hopp only', { exact: true })).toBeVisible();
  await expect(page.locator('.scooter-marker')).toHaveCount(0);
  await expect(page.locator('.sheet-count')).toHaveCount(0);
  const accessibility = await new AxeBuilder({ page }).include('.sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await dock.getByRole('button', { name: 'Edit filters' }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  await expect(filters).toBeVisible();
  // The sheet promises what the map shows: nothing, while only Hopp is switched on.
  await filters.getByRole('button', { name: 'Show 0 scooters' }).click();
  await expect(filters).not.toBeVisible();

  await dock.getByRole('button', { name: 'Show all 3' }).click();
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
});

test('an empty covered area keeps the count and the chips and says what to do', async ({ page }) => {
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse, vehicles: [], clusters: [], providers: {},
      meta: { ...scooterResponse.meta, totalVehicles: 0, mode: 'vehicles', zoom },
    }) });
  });
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.sheet-count')).toHaveText(/^0\s*scooters on this map$/);
  await expect(page.getByText('No scooters here right now. Zoom out or move the map.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Lime, 0\./ })).toBeVisible();
});

test('scooters being collected again stand faded where they were last seen until the server has them again', async ({ page }) => {
  let stage: 'none' | 'idle' | 'some' | 'all' = 'none';
  const seenAt = Date.now() - 40 * 60_000;
  const seen = (id: string, lat: number, lng: number) => ({ ...scooterResponse.vehicles[0], vehicle_id: id, lat, lng });
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    if (zoom <= 15) return route.fallback();
    const sweeping = { stale: true, refreshing: true, refreshAfterSeconds: 3, lastSeenAt: new Date(seenAt).toISOString() };
    await route.fulfill({ json: stage === 'none' || stage === 'idle' ? {
      ...scooterResponse, vehicles: [], providers: {}, lastSeen: {
        ...(stage === 'idle' && { providers: { lime: { seenAt: new Date(seenAt).toISOString(), updating: false } } }),
        vehicles: [seen('lime-2', 47.3775, 8.5427), seen('lime-3', 47.3763, 8.5405)], clusters: [] },
      meta: { ...scooterResponse.meta, ...sweeping, totalVehicles: 0, mode: 'vehicles', zoom },
    } : stage === 'some' ? {
      ...scooterResponse, lastSeen: { vehicles: [seen('lime-3', 47.3763, 8.5405)], clusters: [] },
      meta: { ...scooterResponse.meta, ...sweeping, mode: 'vehicles', zoom },
    } : { ...scooterResponse, meta: { ...scooterResponse.meta, mode: 'vehicles', zoom } } });
  });
  // Without the zones, whose legend can stand over a faded scooter the test presses (Zürich's, once its dock lost
  // Bird's row in 1214ac974).
  await page.goto('/map?origin=47.3769,8.5417&zones=0');
  await expect(page.locator('.last-seen-light')).toHaveCount(2);
  // A server that does not say whose are on their way says all of them while it is refreshing: they breathe.
  await expect(page.locator('.last-seen-light.last-seen-updating')).toHaveCount(2);
  // None counted yet: the dock is still finding them, says whose they are, and does not call the area empty.
  await expect(page.locator('.sheet-count')).toHaveText('Finding scooters…');
  // 40 minutes ago is yesterday just after midnight, and then names its day: "Tue 23:28".
  const seenLine = /^Lime updating · faded ones seen (?:[A-Z][a-z]{2} )?at \d\d:\d\d$/;
  await expect(page.locator('.sheet .sheet-sub')).toHaveText(seenLine);
  await expect(page.getByText('No scooters here right now. Zoom out or move the map.')).toHaveCount(0);
  // A press goes through them to the map, which says whose the one pressed is and when it was seen. It presses the
  // highest light the dock's panels and the map's controls leave clear: which they cover depends on the panel's rows
  // and the fonts (the zones' legend covered the highest in 1214ac974, and something else on Linux's Chrome from the
  // evening of 15 December 2026, never on a Mac). What covered a light is logged.
  await expect(page.locator('.last-seen-wrap').first()).toHaveCSS('pointer-events', 'none');
  const clear = await page.evaluate(() => {
    const centres = [...document.querySelectorAll('.last-seen-light')].map(light => {
      const box = light.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }).sort((a, b) => a.y - b.y);
    const covered: string[] = [];
    for (const centre of centres) {
      const top = document.elementFromPoint(centre.x, centre.y);
      if (top?.closest('.leaflet-container') && !top.closest('.leaflet-control-container')) return { ...centre, covered };
      covered.push(top ? `${top.tagName.toLowerCase()}.${[...top.classList].join('.')} in ${top.parentElement?.className ?? ''}` : 'nothing');
    }
    return { ...centres[0], covered };
  });
  if (clear.covered.length) console.log(`faded lights covered: ${clear.covered.join('; ')}`);
  await page.mouse.click(clear.x, clear.y);
  const fadedTip = page.locator('.last-seen-tip');
  await expect(fadedTip.locator('strong')).toHaveText(/^Lime · last seen (?:[A-Z][a-z]{2} at )?\d\d:\d\d$/);
  await expect(fadedTip.locator('span')).toHaveText('May have moved · new positions on the way');
  const detail = page.getByRole('button', { name: /Lime · last seen/ }).first();
  for (const key of ['Enter', 'Space']) {
    await page.mouse.click(clear.x, clear.y);
    await detail.focus();
    await detail.press(key);
    await expect(fadedTip).toBeVisible();
  }
  // It has nothing to rent: no card opens.
  await expect(page.locator('.dock-card')).toHaveCount(0);

  stage = 'idle';
  await expect(fadedTip.locator('span')).toHaveText('May have moved since', { timeout: 10_000 });
  // The next answers, a few seconds apart, bring the scooters the sweep has found.
  stage = 'some';
  await expect(page.locator('.scooter-marker')).toHaveCount(3, { timeout: 10_000 });
  await expect(page.locator('.last-seen-light')).toHaveCount(1);
  await expect(page.locator('.sheet .sheet-sub')).toHaveText(seenLine);
  stage = 'all';
  await expect(page.locator('.last-seen-light')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
});

test('installs the production service worker and reloads offline', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit cannot reliably reload while offline');
  await page.goto('/map');

  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active && navigator.serviceWorker.controller);
  })).toBe(true);

  // Reload once under service-worker control so hashed Next.js assets enter
  // the app cache before testing a cold offline navigation.
  await page.reload();
  await expect(page.locator('.leaflet-container')).toBeVisible();

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.sheet')).toBeVisible();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await context.setOffline(false);
});

test('offline, the installed map is in the reader\'s language, and says which it can\'t load', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit cannot reliably reload while offline');
  await page.goto('/map');
  await page.evaluate(() => localStorage.setItem('scooters-locale', 'de'));
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active && navigator.serviceWorker.controller);
  })).toBe(true);
  await page.reload();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'de-CH');
  await expect(page.locator('.leaflet-container')).toBeVisible();

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(html).toHaveAttribute('lang', 'de-CH');
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('dialog', { name: 'Einstellungen', exact: true }).getByRole('button', { name: 'Deutsch', exact: true }).click();
  const languages = page.getByRole('dialog', { name: 'Sprache', exact: true });
  await languages.getByRole('button', { name: 'Français Französisch', exact: true }).click();
  await expect(languages.getByRole('button', {
    name: 'Français Diese Sprache konnte nicht geladen werden. Prüfe deine Verbindung und versuche es nochmals.',
    exact: true,
  })).toBeVisible();
  await expect(languages.getByRole('button', { name: 'Deutsch', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(html).toHaveAttribute('lang', 'de-CH');

  await context.setOffline(false);
  await languages.getByRole('button', { name: /^Français / }).click();
  await expect(html).toHaveAttribute('lang', 'fr-CH');
});

test('a page asks for its reader\'s language alone, and for the map\'s code before the app does', async ({ page, request }) => {
  // The page as it is sent: the map's code is named in it, and not to be asked for yet.
  const sent = await (await request.get('/map')).text();
  const later = [...sent.matchAll(/<link [^>]*rel="later"[^>]*>/g)].map(([link]) => link);
  expect(later.filter(link => link.includes('as="script"')).length).toBeGreaterThan(1);
  expect(later.filter(link => link.includes('as="style"'))).toHaveLength(1);
  expect(sent).not.toMatch(/<link [^>]*rel="preload"[^>]*as="script"/);

  const languages: string[] = [];
  page.on('request', asked => {
    if (asked.url().endsWith('.json') && asked.url().includes('/_next/static/')) languages.push(new URL(asked.url()).pathname.split('/').at(-1)!);
  });
  await page.goto('/map');
  await expect(page.locator('.leaflet-container')).toBeVisible();
  expect(languages).toEqual([]);
  expect(await page.locator('head link[rel="preload"][as="script"]').count()).toBeGreaterThan(0);

  await page.evaluate(() => localStorage.setItem('scooters-locale', 'fr'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CH');
  expect(languages).toEqual([expect.stringMatching(/^fr\./)]);
});

test('the page is in its reader\'s language before any of its code is there, and stays so as the app starts', async ({ page, request }) => {
  const sentences = ['.bar-placeholder', '.sheet-count', '.zone-legend-note'];
  const said = () => page.evaluate(places => places.map(place => document.querySelector(place)?.textContent), sentences);
  const german = ['Stadt oder Adresse suchen', 'Scooter werden gesucht…', 'Vergrössern, um die Zonen zu sehen'];
  // The page is the same for everyone.
  expect(await (await request.get('/map')).text()).toContain('>Search city or address<');
  await page.addInitScript(() => localStorage.setItem('scooters-locale', 'de'));
  let start!: () => void;
  const held = new Promise<void>(resolve => { start = resolve; });
  await page.route('**/_next/static/chunks/*.js', async route => { await held; await route.continue(); });
  const wrong: string[] = [];
  page.on('pageerror', error => wrong.push(error.message));
  await page.goto('/map', { waitUntil: 'commit' });
  await expect.poll(said).toEqual(german);
  start();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de-CH');
  await expect(page.locator('.bar-placeholder')).toHaveText(german[0]);
  await expect(page.locator('.leaflet-container')).toBeVisible();
  expect(wrong).toEqual([]);
});

// Winterthur in this test and in that of the kept map: every page brings the cities it opens on, Zurich among them.
test('every link gets the same page, without the parameters of the link in it', async ({ request }) => {
  const shell = async (path: string, headers: Record<string, string> = {}) => {
    const response = await request.get(path, { headers });
    const nonce = response.headers()['content-security-policy']?.match(/'nonce-([^']+)'/)?.[1];
    const body = await response.text();
    // Served as it was built, not rendered for this request.
    expect(response.headers()['x-nextjs-cache'], path).toBe('HIT');
    // Like the nonce, the link in Safari's Smart App Banner is written into each
    // response alone, for the iPhone app to open on.
    const page = body.replace(/(app-argument=)[^,"]*/, '$1');
    return nonce ? page.replaceAll(nonce, '') : page;
  };
  const plain = await shell('/map');
  expect(plain).toContain('class="app-shell"');
  const banner = async (path: string) =>
    (await (await request.get(path)).text()).match(/<meta name="apple-itunes-app" content="([^"]*)"/)?.[1];
  expect(await banner('/map?origin=47.4988,8.7237&theme=dark')).toBe(
    'app-id=6823614854, app-argument=https://scootradar.com/map?origin=47.4988%2C8.7237&amp;theme=dark, affiliate-data=pt=129628155&amp;ct=web-banner',
  );
  expect(await banner('/map')).toBe('app-id=6823614854, app-argument=https://scootradar.com/map, affiliate-data=pt=129628155&amp;ct=web-banner');
  // A render shared between requests that arrive together would hand a visitor
  // the page of someone else's request: a link with coordinates, the router's
  // own request with its parameter, or a crawler's, which is rendered differently.
  const router = { RSC: '1', 'Next-Router-Prefetch': '1' };
  // The parameter the server expects beside those two headers.
  const checked = createHash('sha256').update('1,0,0,0').digest().subarray(0, 12).toString('base64url');
  const rounds = await Promise.all(Array.from({ length: 4 }, async (_, round) => {
    const [first, link, , second, crawler, , third] = await Promise.all([
      shell('/map'),
      shell(`/map?origin=47.4988,8.7237&theme=dark&run=${round}`),
      shell(`/map?origin=47.4988,8.7237&_rsc=${checked}`, router),
      shell('/map'),
      shell('/map?origin=47.4988,8.7237', { 'User-Agent': 'Twitterbot/1.0' }),
      shell(`/map?_rsc=${checked}`, router),
      shell('/map'),
    ]);
    return [first, link, second, crawler, third];
  }));
  expect(rounds.flat().filter(html => html !== plain)).toHaveLength(0);
  expect(plain).not.toContain('47.4988');
  expect(plain).not.toContain('_rsc');
  // What the router is sent says nothing of the link either.
  const flight = await shell(`/map?origin=47.4988,8.7237&_rsc=${checked}`, router);
  expect(flight).not.toContain('47.4988');
  expect(flight).not.toContain('class="app-shell"');
});

test('opening a link under the service worker does not look like a new version and reload', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'service workers are blocked in the WebKit project');
  await page.goto('/map');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  let loads = 0;
  page.on('request', sent => { if (sent.isNavigationRequest()) loads += 1; });
  await page.goto('/map?theme=dark&map=detailed');
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'dark');
  // The worker compares the page it is given with the one it kept; a difference reloads at once.
  await page.waitForTimeout(1500);
  expect(loads).toBe(1);
  await expect(page.locator('.app-shell')).toHaveAttribute('data-map', 'detailed');
});

test('the map the service worker keeps holds no place of a link it was opened with, whose banner still opens that place', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'service workers are blocked in the WebKit project');
  const nonceOf = (policy: string | null | undefined) => policy?.match(/'nonce-([^']+)'/)?.[1];
  // What the worker asks of the server, and the map it was given last.
  const asked: string[] = [];
  let pending = 0;
  let lastMap: string | undefined;
  context.on('request', request => {
    if (!request.serviceWorker()) return;
    asked.push(request.url());
    pending += 1;
  });
  const settled = async (request: import('@playwright/test').Request) => {
    if (!request.serviceWorker()) return;
    if (new URL(request.url()).pathname === '/map') lastMap = nonceOf((await request.response())?.headers()['content-security-policy']);
    pending -= 1;
  };
  context.on('requestfinished', settled);
  context.on('requestfailed', settled);
  // A link's place sent to the server is answered as slowly as a phone's network would: the page's own update
  // check, once it has loaded, would wait for the same answer and keep it.
  await context.route(url => url.pathname === '/map' && url.searchParams.has('origin'), async route => {
    await new Promise(resolve => setTimeout(resolve, 2_000));
    await route.continue();
  });
  // What the app cache holds, address and page; each map the server gives has a nonce of its own.
  const kept = () => page.evaluate(async () => {
    const cache = await caches.open('scooters-app-v6');
    return Promise.all((await cache.keys()).map(async request => {
      const response = (await cache.match(request))!;
      return { url: request.url, policy: response.headers.get('Content-Security-Policy'), body: await response.text() };
    }));
  });

  await page.goto('/map');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  // The map is kept when the worker installs, and again by the page's update check: a launch while that check is
  // under way shares its answer.
  await expect.poll(() => asked.filter(url => new URL(url).pathname === '/map').length >= 2 && pending === 0).toBe(true);
  const before = asked.length;
  await page.goto('/map?origin=47.4988,8.7237');
  // The worker writes the address it serves, scootradar.com's in production.
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute(
    'content',
    /^app-id=6823614854, app-argument=[^,]*\/map\?origin=47\.4988%2C8\.7237, /,
  );
  // The launch asks for the map again and keeps it, as does the page's update check.
  await expect.poll(async () => asked.length > before && pending === 0 &&
    nonceOf((await kept()).find(entry => entry.url.endsWith('/map'))?.policy) === lastMap).toBe(true);
  for (const entry of await kept()) {
    expect(entry.url).not.toContain('47.4988');
    expect(entry.body).not.toContain('47.4988');
  }
  expect(asked.filter(url => url.includes('47.4988'))).toEqual([]);
});

test('a page opened from a link has one Smart App Banner, which opens the app on the link, and a page opened from there its own', async ({
  page,
}) => {
  const banner = page.locator('meta[name="apple-itunes-app"]');
  // Once React has taken up the tag the page came with, or added its own: it marks the nodes it holds.
  const hydrated = () => page.waitForFunction(() => [...document.querySelectorAll('meta[name="apple-itunes-app"]')]
    .some(tag => Object.keys(tag).some(key => key.startsWith('__reactFiber$'))));
  const opening = (address: string) => `app-id=6823614854, app-argument=${address}, affiliate-data=pt=129628155&ct=web-banner`;

  await page.goto('/map?origin=47.3769,8.5417');
  await hydrated();
  await expect(banner).toHaveCount(1);
  await expect(banner).toHaveAttribute('content', /^app-id=6823614854, app-argument=[^,]*\/map\?origin=47\.3769%2C8\.5417, /);

  await page.goto('/de?utm_source=newsletter');
  await hydrated();
  await expect(banner).toHaveCount(1);
  await expect(banner).toHaveAttribute('content', opening('https://scootradar.com/de?utm_source=newsletter'));

  await page.goto('/privacy?utm_source=app');
  await hydrated();
  await expect(banner).toHaveCount(1);
  await expect(banner).toHaveAttribute('content', opening('https://scootradar.com/privacy?utm_source=app'));
  // Back to the map without loading a page: the link the privacy notice was opened with goes with it.
  await page.getByRole('link', { name: '← Back to ScootRadar' }).click();
  await expect(page).toHaveURL(/\/map$/);
  await expect(banner).toHaveAttribute('content', opening('https://scootradar.com/map'));
  await expect(banner).toHaveCount(1);
});

test('says that location is off under the search bar, stays dismissed and leads to search', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map');

  await expect(page.getByText('Location is off')).toHaveCount(0);
  const nearMe = page.getByRole('button', { name: 'Near me', exact: true });
  await nearMe.click();

  const card = page.getByRole('status').filter({ hasText: 'Location is off' });
  await expect(card).toContainText('Turn it on for this site, or search a place instead.');
  await expect(page.locator('.leaflet-container')).toBeVisible();
  // Locating has not worked yet, so the button keeps its label.
  await expect(nearMe).toBeEnabled();
  // Full width under the search bar, once it has settled in.
  await card.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const island = await page.locator('.search-island').boundingBox();
  const box = await card.boundingBox();
  expect(box!.width).toBeCloseTo(island!.width, 0);
  expect(box!.y).toBeGreaterThan(island!.y + island!.height);
  for (const button of await card.getByRole('button').all()) {
    const target = await button.boundingBox();
    expect(target!.height).toBeGreaterThanOrEqual(44);
  }
  const accessibility = await new AxeBuilder({ page }).include('.map-notices').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await card.getByRole('button', { name: 'Dismiss' }).click();
  await expect(card).toHaveCount(0);
  await nearMe.click();
  await card.getByRole('button', { name: 'Search a place' }).click();
  await expect(page.getByRole('combobox', { name: 'City or address' })).toBeFocused();
  await expect(card).toBeHidden();
  // Searching was the answer to the card: it is not back when the search closes.
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.sheet')).not.toHaveAttribute('inert');
  await expect(card).toHaveCount(0);
  await nearMe.click();
  await expect(card).toBeVisible();
});

test('See how explains how to turn location back on in this browser and on this device', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map');
  await pressNearMe(page);
  const card = page.getByRole('status').filter({ hasText: 'Location is off' });
  // The help comes before the way around it; the last button dismisses the card.
  await expect(card.getByRole('button')).toHaveText(['See how', 'Search a place', '']);
  const seeHow = card.getByRole('button', { name: 'See how' });
  await seeHow.click();

  const help = page.getByRole('dialog', { name: 'Turn location back on', exact: true });
  await expect(help).toBeVisible();
  // The two projects are a desktop Chrome on Windows and Safari on an iPhone.
  await expect(help.getByRole('listitem')).toHaveText(browserName === 'webkit'
    ? [
        '1In Safari, open the page menu in the address bar, choose Website Settings and set Location to Allow.',
        '2If it is still off: Settings › Privacy & Security › Location Services, and allow your browser while using the app.',
      ]
    : [
        '1Click the icon at the left of the address bar and allow Location.',
        '2If it is still off: Settings › Privacy & security › Location, and allow apps to use your location.',
      ]);
  await expect(help.getByText('Then come back and tap Near me.')).toBeVisible();
  // On an iPhone, the app that asks once and remembers; it is not made for the other.
  if (browserName === 'webkit') {
    await expect(help.locator('.help-app')).toHaveText('Or use the iPhone app: it asks once and remembers.');
    await expect(help.getByRole('link', { name: 'iPhone app' })).toHaveAttribute(
      'href',
      'https://apps.apple.com/app/apple-store/id6823614854?pt=129628155&ct=web-map-location&mt=8',
    );
  } else {
    await expect(help.getByRole('link')).toHaveCount(0);
  }
  await help.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const accessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  // Done leads back to the card, which waits for the next attempt.
  await help.getByRole('button', { name: 'Done' }).click();
  await expect(help).not.toBeVisible();
  await expect(seeHow).toBeFocused();
  await seeHow.click();
  await page.keyboard.press('Escape');
  await expect(help).not.toBeVisible();
  await expect(card).toBeVisible();

  // The longest wording on the smallest screen: the sheet stays on it, with its button.
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => localStorage.setItem('scooters-locale', 'de'));
  await page.reload();
  await page.getByRole('button', { name: 'In meiner Nähe', exact: true }).click();
  await page.getByRole('button', { name: 'So geht’s' }).click();
  const hilfe = page.getByRole('dialog', { name: 'Standort wieder aktivieren', exact: true });
  await expect(hilfe.getByRole('listitem')).toHaveCount(2);
  await hilfe.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const box = (await hilfe.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(568);
  await expect(hilfe.getByRole('button', { name: 'Fertig' })).toBeInViewport({ ratio: 1 });
  const last = hilfe.getByText(browserName === 'webkit'
    ? 'Oder nutze die iPhone-App, die einmal fragt und es sich merkt.'
    : 'Komm dann zurück und tippe auf «In meiner Nähe».');
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
});

test('a load that fails says why under the search bar and recovers with Try again', async ({ page }) => {
  let fail = true;
  await page.route('**/api/scooters?**', async route => {
    if (fail) await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    else await route.fallback();
  });
  await page.goto('/map');
  const banner = page.getByRole('alert').filter({ hasText: 'ScootRadar is having trouble. Try again in a moment.' });
  await expect(banner).toBeVisible();
  await expect(page.locator('.cluster-marker')).toHaveCount(0);
  // Nothing has loaded: the dock has no count and no chips to offer.
  await expect(page.locator('.sheet-count')).toHaveText('Waiting for scooter data');
  await expect(page.getByRole('group', { name: 'Filter scooters by provider' })).toHaveCount(0);
  // That line is all the dock shows: the places kept for notices and a hint are empty and take no room.
  expect(await page.locator('.sheet-title-row').evaluate(element => getComputedStyle(element).paddingBottom)).toBe('0px');
  for (const place of ['.dock-notes', '.dock-hint-status', '.map-status']) {
    expect(await page.locator(place).evaluate(element => element.getBoundingClientRect().height), place).toBe(0);
  }
  const accessibility = await new AxeBuilder({ page }).include('.map-notices').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);
  if (await desktopLayout(page)) {
    // Beside the search bar there is room for the sentence on one line.
    const sentence = (await banner.locator('> span').boundingBox())!;
    expect(sentence.height).toBeLessThan(20);
    expect(overlap((await banner.boundingBox())!, (await page.locator('.map-navigation').boundingBox())!)).toBe(false);
  }

  fail = false;
  await banner.getByRole('button', { name: 'Try again' }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
});

test('a busy Try again keeps its label where motion is reduced, and turns a spinner where it is not', async ({ page }) => {
  let release = () => {};
  let fail = true;
  await page.route('**/api/scooters?**', async route => {
    if (fail) return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    // The retry takes its time.
    await new Promise<void>(resolve => { release = resolve; });
    await route.fallback();
  });
  const look = (button: ReturnType<Page['locator']>) => button.evaluate(element => ({
    label: getComputedStyle(element.querySelector('span')!).opacity,
    spinner: getComputedStyle(element, '::after').content,
  }));
  await page.goto('/map');
  const retry = page.locator('.load-banner').getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  fail = false;
  await retry.click();
  await expect(retry).toHaveAttribute('aria-busy', 'true');
  // In motion: the label makes way for a spinner that turns.
  await expect.poll(() => look(retry)).toEqual({ label: '0', spinner: '""' });

  // Reduced motion stops every animation: a still ring without a label would look stuck.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => look(retry)).toEqual({ label: '0.5', spinner: 'none' });
  await expect(retry).toHaveText('Try again');

  release();
  await expect(page.locator('.load-banner')).toHaveCount(0);
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
});

test('the Tab key goes through the search bar, the dock and the buttons over the map before its markers', async ({ page, browserName }) => {
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  // What a stop of the Tab key belongs to.
  const part = () => page.evaluate(() => {
    const stop = document.activeElement!;
    if (stop.closest('.search-island')) return 'search bar';
    if (stop.closest('.map-notices')) return 'notices';
    if (stop.closest('.sheet')) return 'dock';
    if (stop.closest('.leaflet-marker-pane')) return 'markers';
    if (stop.matches('.leaflet-container')) return 'map';
    if (stop.closest('.map-navigation')) return 'compass and zoom';
    // Near me, the credits, and the legend of the zones once they are drawn.
    if (stop.closest('.map-corner')) return 'corner';
    return stop.tagName;
  });
  // The page itself is in that order, whatever a browser makes of the Tab key.
  const inPage = await page.evaluate(() => ['.search-island', '.map-notices', '.sheet', '.fab-stack', '.map-navigation', '.leaflet-container']
    .map(selector => document.querySelector(selector)!)
    .every((element, index, all) => index === 0 ||
      Boolean(all[index - 1].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)));
  expect(inPage).toBe(true);

  test.skip(browserName === 'webkit', 'Safari takes the Tab key to buttons and links only with Option held.');
  const parts: string[] = [];
  for (let presses = 0; presses < 60 && parts.at(-1) !== 'markers'; presses++) {
    await page.keyboard.press('Tab');
    const now = await part();
    if (parts.at(-1) !== now) parts.push(now);
  }
  // Every marker is a stop: they come after what is always there, not before it.
  const expected = await desktopLayout(page)
    ? ['search bar', 'dock', 'corner', 'compass and zoom', 'map', 'markers']
    : ['search bar', 'dock', 'corner', 'map', 'markers'];
  expect(parts.filter(name => name !== 'compass and zoom' || expected.includes(name))).toEqual(expected);

  // The map says what it is, in a page with a main part and a heading.
  await expect(page.getByRole('main').getByRole('region', { name: 'Map', exact: true })).toHaveClass(/leaflet-container/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ScootRadar');
});

test('clusters at zoom 15 and separates scooters above it', async ({ page }) => {
  await page.goto('/map');
  const map = page.locator('.leaflet-container');
  await expect(map).toHaveAttribute('data-zoom', '8');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);

  await focusFixtureArea(page);
  await zoomTo(page, 15);
  await expect(map).toHaveAttribute('data-zoom', '15');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);

  await zoomTo(page, 16);
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
});

test('city overview drills directly into the city and preserves unchanged marker nodes', async ({ page }) => {
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse, vehicles: [],
      clusters: [{ id: 'city:ch:zurich', city: 'Zürich', lat: 47.3769, lng: 8.5417, count: 3,
        providers: { lime: 1, bird: 1, bolt: 1 } }],
      meta: { ...scooterResponse.meta, generatedAt: new Date().toISOString(), mode: 'clusters', zoom,
        // City totals up to zoom 10, as the server answers.
        ...(zoom <= 10 ? { overview: true, refreshAfterSeconds: 3600 } : {}) },
    }) });
  });
  await page.goto('/map');
  const marker = page.locator('.cluster-marker-wrap');
  await expect(marker).toHaveCount(1);
  // The dock says what the numbers are and how to get further; no age for hourly totals.
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
  await expect(page.getByText('City totals · refreshed hourly')).toBeVisible();
  await expect(page.getByText('Tap a city to see its scooters.')).toBeVisible();
  await expect(page.getByText('Live', { exact: true })).toHaveCount(0);
  const original = await marker.elementHandle();
  await marker.click();
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '13');
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
  await expect(page.getByText('City totals · refreshed hourly')).toHaveCount(0);
  await expect(page.getByText('Tap a city to see its scooters.')).toHaveCount(0);
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
  expect(await original?.evaluate(node => node.isConnected)).toBe(true);
});

test('a map panned across the 180° line keeps the scooters and the town totals on both sides of it', async ({ page }) => {
  // East of New Zealand: two scooters a few metres either side of the line, and a town total each side.
  const scooters = [
    { ...scooterResponse.vehicles[0], provider: 'flamingo', vehicle_id: 'west', lat: -40.5, lng: 179.9998 },
    { ...scooterResponse.vehicles[0], provider: 'flamingo', vehicle_id: 'east', lat: -40.5, lng: -179.9998 },
  ];
  const towns = [
    { id: 'city:nz:bop:Tauranga', city: 'Tauranga', lat: -37.6878, lng: 176.1651, count: 4, providers: { flamingo: 4 } },
    { id: 'city:nz:cit:Chatham Islands', city: 'Chatham Islands', lat: -43.95, lng: -176.56, count: 2, providers: { jolt: 2 } },
  ];
  const asked: { zoom: number; west: number; east: number }[] = [];
  await page.route('**/api/scooters?**', async route => {
    const params = new URL(route.request().url()).searchParams;
    const [south, west, north, east, zoom] = ['south', 'west', 'north', 'east', 'zoom'].map(name => Number(params.get(name)));
    asked.push({ zoom, west, east });
    // A west greater than the east is a box across the line.
    const inBox = ({ lat, lng }: { lat: number; lng: number }) => lat >= south && lat <= north &&
      (west <= east ? lng >= west && lng <= east : lng >= west || lng <= east);
    const meta = { ...scooterResponse.meta, generatedAt: new Date().toISOString(), zoom };
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(zoom > 15
      ? { ...scooterResponse, vehicles: scooters.filter(inBox), providers: { flamingo: scooters.filter(inBox).length },
          meta: { ...meta, mode: 'vehicles' } }
      : { ...scooterResponse, vehicles: [], clusters: towns.filter(inBox), providers: {},
          meta: { ...meta, mode: 'clusters', ...(zoom <= 10 ? { overview: true, refreshAfterSeconds: 3600 } : {}) } }) });
  });
  const map = page.locator('.leaflet-container');
  // Where each marker is from the middle of the map, and whether it is on the screen.
  const places = async (selector: string) => {
    const frame = (await map.boundingBox())!;
    return page.locator(selector).evaluateAll((elements, frame) => elements.map(element => {
      const box = element.getBoundingClientRect();
      const dx = box.x + box.width / 2 - (frame.x + frame.width / 2);
      const dy = box.y + box.height / 2 - (frame.y + frame.height / 2);
      return { dx, onScreen: Math.abs(dx) < frame.width / 2 && Math.abs(dy) < frame.height / 2 };
    }), frame);
  };
  const middle = (found: { dx: number }[]) => found.reduce((sum, { dx }) => sum + dx, 0) / found.length;

  // In the street, 40 px west of the line: both scooters are east of the middle.
  await page.goto('/map?origin=-40.5,179.99914');
  await expect(map).toHaveAttribute('data-zoom', '16');
  await expect.poll(async () => (await places('.scooter-marker')).filter(place => place.onScreen).length).toBe(2);
  expect(middle(await places('.scooter-marker'))).toBeGreaterThan(0);
  await expect(page.locator('.sheet-count')).toHaveText(/^2\s*scooters on this map$/);
  expect(asked.at(-1)!.west).toBeGreaterThan(asked.at(-1)!.east);

  // One step east takes the middle of the map past the line: the scooters stay, now west of it.
  await map.press('ArrowRight');
  await expect.poll(async () => middle(await places('.scooter-marker'))).toBeLessThan(0);
  expect((await places('.scooter-marker')).map(place => place.onScreen)).toEqual([true, true]);
  await expect(page.locator('.sheet-count')).toHaveText(/^2\s*scooters on this map$/);

  // Zoomed out to the country with the middle past the line: one sane request across it, and
  // Tauranga west of the line and the Chatham Islands east of it are both drawn and counted.
  await zoomTo(page, 6);
  await expect.poll(async () => (await places('.cluster-marker')).filter(place => place.onScreen).length).toBe(2);
  await expect(page.locator('.sheet-count')).toHaveText(/^6\s*scooters on this map$/);
  const country = asked.at(-1)!;
  expect(country.zoom, JSON.stringify(asked)).toBeLessThanOrEqual(10);
  expect(country.west, JSON.stringify(asked)).toBeGreaterThan(country.east);
  expect(country.east - country.west + 360).toBeLessThan(90);
});

test('Whoosh in Santiago shows its battery, range and rider-app link', async ({ page, isMobile }) => {
  await page.route('**/api/scooters?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({
    vehicles: [{ provider: 'whoosh', vehicle_id: 'whoosh-santiago-1', lat: -33.412388, lng: -70.598442,
      battery: 80, range_m: 19000, deep_link: null, distance_m: null }],
    clusters: [], providers: { whoosh: 1 },
    meta: { ...scooterResponse.meta, sources: { chile: 'fresh' }, totalVehicles: 1, mode: 'vehicles', zoom: 16 },
  }) }));
  await page.goto('/map?origin=-33.412388,-70.598442');
  await expect(page.getByRole('button', { name: /^Whoosh, / })).toBeVisible();
  await expect(page.getByRole('button', { name: /^PubliBike, / })).toHaveCount(0);
  await page.getByRole('button', { name: 'Whoosh scooter', exact: true }).locator('.scooter-marker').click();
  const card = page.locator('.dock-card');
  await expect(card.getByRole('heading', { name: 'Whoosh' })).toBeVisible();
  await expect(card.locator('.card-figure strong')).toHaveText(['80%', '19km']);
  await expect(card.getByText('Price shown in the Whoosh app')).toBeVisible();
  if (isMobile) await expect(card.getByRole('link', { name: 'Open in Whoosh' })).toBeVisible();
});

test('French map controls omit Swiss providers while keeping the local operator', async ({ page }) => {
  await page.goto('/map?origin=45.75,4.85');
  await expect(page.getByRole('button', { name: /^Dott, / })).toBeVisible();
  await expect(page.getByRole('button', { name: /^PubliBike, / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Hopp, / })).toHaveCount(0);
});

for (const city of [
  { name: 'Berlin', origin: '52.52,13.405', provider: 'Dott' },
  { name: 'Roma', origin: '41.9028,12.4964', provider: 'Bird' },
]) {
  test(`${city.name} offers only its reviewed providers`, async ({ page }) => {
    await page.goto(`/map?origin=${city.origin}`);
    await expect(page.getByRole('button', { name: new RegExp(`^${city.provider}, `) })).toBeVisible();
    await expect(page.getByRole('button', { name: /^PubliBike, / })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Pony, / })).toHaveCount(0);
  });
}

test('combines provider filters and resets them together', async ({ page }) => {
  await page.goto('/map');
  await focusFixtureArea(page);
  await zoomTo(page, 16);
  await expect(page.locator('.scooter-marker')).toHaveCount(3);

  await page.getByRole('button', { name: /^Bolt, 1\./ }).click();
  await page.getByRole('button', { name: /^Lime, 1\./ }).click();
  await expect(page.locator('.scooter-marker')).toHaveCount(2);

  await page.getByRole('button', { name: 'Filters active', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  await expect(filters.getByRole('button', { name: 'Show 2 scooters' })).toBeVisible();
  await filters.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  await filters.getByRole('button', { name: 'Show 3 scooters' }).click();
  await expect(filters).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeFocused();
});

test('the operators\' zones are drawn unless turned off, for the providers shown, with what they mean', async ({ page }) => {
  const square = (south: number, west: number) =>
    [[[[south, west], [south, west + 0.003], [south + 0.002, west + 0.003], [south + 0.002, west], [south, west]]]];
  // Zürich's own zones are drawn too, each kind merged with the operators', their kinds named once with the operators' in the legend.
  const edges = page.locator('.leaflet-zones-edges-pane g path');
  const edge = (kind: string) => page.evaluate(kind => {
    const path = document.querySelector<SVGPathElement>(`.leaflet-zones-edges-pane .zone-edge-${kind}`)!;
    return { length: path.getTotalLength(), rings: path.getAttribute('d')!.split('M').length - 1 };
  }, kind);
  // 0.0015° of longitude in pixels at zoom 16.
  const halfSquare = 0.0015 * 256 * 2 ** 16 / 360;
  const asked: string[] = [];
  await page.route('**/api/zones?**', route => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      zones: [
        // Over two of Zürich's no-riding zones, by the Bahnhofquai.
        { id: 'lime:0', provider: 'lime', kind: 'noRide', polygons: square(47.375, 8.538) },
        // The same rule of another operator, over half of Lime's.
        { id: 'voi:0', provider: 'voi', kind: 'noRide', polygons: square(47.375, 8.5395) },
        // Over a corner of Zürich's no-parking zone at the Central.
        { id: 'bird:0', provider: 'bird', kind: 'noParking', polygons: square(47.377, 8.542) },
        { id: 'bolt:0', provider: 'bolt', kind: 'slow', maxSpeedKph: 10, polygons: square(47.379, 8.539) },
      ],
      meta: { generatedAt: new Date().toISOString(), pending: false, truncated: false },
    }) });
  });
  await page.goto('/map');
  await focusFixtureArea(page);
  // Further out than zoom 14, nothing is asked for, and a word says why there are none.
  const legend = page.getByRole('group', { name: 'Zones' });
  const kinds = legend.locator('.zone-legend-item');
  await expect(legend).toHaveText('Zoom in to see the zones');
  expect(asked).toEqual([]);

  await zoomTo(page, 16);
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  // Bolt's slow zone's limit; Zürich's zones have none of their own.
  await expect(kinds).toHaveText(['No riding', 'No parking', 'Slow: 10 km/h', 'Parking']);
  await expect(legend.locator('.zone-legend-credit')).toHaveText('Stadt Zürich');
  // On a desktop it is in the corner beside the credits; in a narrower window above them, clear of the keys. It rode
  // up by the height of the providers' list, to the middle of the map.
  if (await desktopLayout(page)) {
    const size = page.viewportSize()!;
    await expect(edges).toHaveCount(4);
    const whole = await edge('noRide');
    const from = async (other: string) => centre((await page.locator(other).boundingBox())!).y - centre((await legend.boundingBox())!).y;
    await expect.poll(async () => Math.abs(await from('.map-attribution'))).toBeLessThan(2);
    await page.setViewportSize({ width: 1024, height: size.height });
    await expect.poll(() => from('.map-attribution')).toBeGreaterThan(30);
    expect(await from('.map-attribution')).toBeLessThan(90);
    expect(overlap((await legend.boundingBox())!, (await page.locator('.key-hints').boundingBox())!)).toBe(false);
    await page.setViewportSize(size);
    // The edges are cut at the window's, and drawn again a fifth of a second after it changed.
    await expect.poll(() => edge('noRide')).toEqual(whole);
  }
  // One shape and one edge for each kind, the operators' zones and the city's merged, under the scooters.
  await expect(edges).toHaveCount(4);
  expect(asked.length).toBeGreaterThan(0);
  const noRide = await edge('noRide');
  const noParking = await edge('noParking');
  // No parking's and slow zones' edges keep clear of no riding's.
  for (const kind of ['noParking', 'slow']) {
    await expect(page.locator(`.leaflet-zones-edges-pane .zone-edge-${kind}`)).toHaveAttribute('mask', 'url(#zone-edges-clear-of-no-riding)');
  }
  await expect(page.locator('#zone-edges-clear-of-no-riding path')).toHaveCount(1);
  // Told apart without their colours, on the map as in the legend: no riding hatched
  // within a solid edge, no parking's edge dashed and slow's dotted.
  const drawn = await page.evaluate(() => ({
    fill: getComputedStyle(document.querySelector('.leaflet-zones-noRide-pane .zone-fill-noRide')!).fill,
    edges: ['noRide', 'noParking', 'slow'].map(kind => document.querySelector(`.leaflet-zones-edges-pane .zone-edge-${kind}`)!.getAttribute('stroke-dasharray')),
    swatches: ['noRide', 'noParking', 'slow'].map(kind => getComputedStyle(document.querySelector(`.zone-legend-item .zone-swatch-${kind}`)!).borderTopStyle),
  }));
  expect(drawn).toEqual({ fill: 'url("#zone-no-ride-hatch")', edges: [null, '6 4', '0.1 4'], swatches: ['solid', 'dashed', 'dotted'] });
  // Lime alone: its zone alone with the city's. Voi's half beyond it no longer lengthens its top and
  // bottom, where Voi's whole square drawn apart would have been an edge of its own; Bird's square
  // gone, the city's no-parking zone it overlapped keeps as many rings, as Bird's was none of its own.
  await page.getByRole('button', { name: /^Lime, 1\./ }).click();
  await expect(page.locator('.scooter-marker')).toHaveCount(1);
  await expect(edges).toHaveCount(3);
  // To 5 px: Leaflet rounds each corner to the pixel.
  expect(noRide.length - (await edge('noRide')).length).toBeCloseTo(2 * halfSquare, -1);
  const cityNoParking = await edge('noParking');
  expect(cityNoParking.rings).toBe(noParking.rings);
  expect(cityNoParking.length).toBeLessThan(noParking.length);

  // Turned off: the operators' are no longer drawn, the city's still are, named and credited, and the choice is kept.
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  const zones = settings.getByRole('switch', { name: 'Ride and parking zones' });
  await expect(zones).toBeChecked();
  await zones.click();
  await expect(zones).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(settings).not.toBeVisible();
  await expect.poll(() => new URL(page.url()).search).toBe('?zones=0');
  await expect(kinds).toHaveText(['No riding', 'No parking', 'Parking']);
  await expect(legend.locator('.zone-legend-credit')).toHaveText('Stadt Zürich');
  await expect(edges).toHaveCount(3);
  await expect(page.locator('.leaflet-zones-edges-pane .zone-edge-slow')).toHaveCount(0);

  // On the next visit too: further out, not even the word to zoom in.
  await page.goto('/map');
  await expect.poll(() => new URL(page.url()).search).toBe('?zones=0');
  await expect(legend).toHaveCount(0);
});

test('a city\'s own zones are drawn from zoom 14, zones on or off: a fill and an edge for each rule, and who sets it', async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on('response', response => {
    if (response.request().resourceType() === 'script') scripts.push(response.text().catch(() => ''));
  });
  const bergenLoaded = async () => (await Promise.all(scripts)).some(body => body.includes('bergen-no-parking-'));
  // Away from Bergen, its zones are not loaded: they are no part of the map page.
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  expect(await bergenLoaded()).toBe(false);

  // Bergen's Torget, at street level, with the operators' zones off.
  await page.clock.install();
  await page.goto('/map?origin=60.3955,5.3245&zones=0');
  const legend = page.getByRole('group', { name: 'Zones' });
  // Each kind once, and the city credited once, linked to where it says so.
  await expect(legend.locator('.zone-legend-item')).toHaveText(['No riding', 'No parking', 'Slow', 'Parking']);
  await expect(legend.locator('.zone-legend-credit')).toHaveText('Bergen kommune');
  await expect(legend.getByRole('link', { name: 'Bergen kommune' }))
    .toHaveAttribute('href', /^https:\/\/www\.bergen\.kommune\.no\//);
  expect(await bergenLoaded()).toBe(true);
  // However many zones, one fill and one edge for each rule, each kind's fill in its pane, parking
  // at the bottom, then the edges.
  const paths = page.locator('.leaflet-overlay-pane path[class^="zone-"]');
  await expect(paths).toHaveCount(8);
  expect(await paths.evaluateAll(elements => elements.map(element => element.getAttribute('class')))).toEqual(
    ['fill', 'edge'].flatMap(part => ['parking', 'slow', 'noParking', 'noRide'].map(kind => `zone-${part}-${kind}`)));
  const firstPath = await paths.first().elementHandle();
  await page.clock.fastForward(31_000);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  expect(await firstPath!.evaluate(path => path.isConnected)).toBe(true);
  // Parking in its green, filled as one shape within a solid edge, as its swatch is.
  const parking = await page.evaluate(() => {
    const fill = document.querySelector('.leaflet-zones-parking-pane .zone-fill-parking')!;
    const edge = document.querySelector('.leaflet-zones-edges-pane .zone-edge-parking')!;
    return {
      fill: getComputedStyle(fill).fill, fillRule: fill.getAttribute('fill-rule'),
      fillOpacity: Number(fill.getAttribute('fill-opacity')) * Number(getComputedStyle(fill.closest('.leaflet-pane')!).opacity),
      stroke: getComputedStyle(edge).stroke, dashes: edge.getAttribute('stroke-dasharray'),
      swatch: getComputedStyle(document.querySelector('.zone-swatch-parking')!).borderTopStyle,
    };
  });
  expect(parking).toEqual({
    fill: 'rgb(26, 127, 55)', fillRule: 'nonzero', fillOpacity: 0.25, stroke: 'rgb(26, 127, 55)', dashes: null, swatch: 'solid',
  });

  // Further out than zoom 14, neither drawn nor told.
  await zoomTo(page, 13);
  await expect(paths).toHaveCount(0);
  await expect(legend).toHaveCount(0);
});

test('Seoul\'s streets closed to riding at hours of the day are hatched the other way, on the map as in the legend', async ({ page }) => {
  // Hongdae's Red Road, at street level, with the operators' zones off.
  await page.goto('/map?origin=37.554,126.924&zones=0');
  const legend = page.getByRole('group', { name: 'Zones' });
  await expect(legend.locator('.zone-legend-rule')).toHaveText(/^No riding 12:00–23:00/);
  const fill = page.locator('.leaflet-zones-noRide-pane .zone-fill-noRide');
  await expect(fill).toHaveCount(1);
  const drawn = await page.evaluate(() => ({
    fill: getComputedStyle(document.querySelector('.leaflet-zones-noRide-pane .zone-fill-noRide')!).fill,
    pattern: document.querySelector('#zone-no-ride-hatch-timed')!.getAttribute('patternTransform'),
    edge: getComputedStyle(document.querySelector('.leaflet-zones-edges-pane .zone-edge-noRide')!).stroke,
    swatch: getComputedStyle(document.querySelector('.zone-legend-rule .zone-swatch')!).backgroundImage,
  }));
  expect(drawn).toMatchObject({ fill: 'url("#zone-no-ride-hatch-timed")', pattern: 'rotate(-45)', edge: 'rgb(217, 45, 32)' });
  expect(drawn.swatch).toMatch(/^repeating-linear-gradient\(45deg, /);
});

test('Nagoya\'s pavements where a scooter may ride are drawn from zoom 14 as lines, credited to the Aichi police and JARTIC', async ({ page }) => {
  test.slow();
  // Sakae, at street level, with the operators' zones off.
  await page.goto('/map?origin=35.1688,136.9086&zones=0');
  const legend = page.getByRole('group', { name: 'Zones' });
  await expect(legend.locator('.zone-legend-item')).toHaveText(['Pavement riding at 6 km/h']);
  await expect(legend.locator('.zone-legend-credit')).toHaveText('Aichi police, data JARTIC');
  const link = legend.getByRole('link', { name: 'Aichi police, data JARTIC' });
  await expect(link).toHaveAttribute('href', 'https://www.npa.go.jp/bureau/traffic/anzen/tokuteikogata.html');
  await expect(link).toHaveAttribute('title',
    /6 km\/h.*出典：「交通規制情報」（https:\/\/www\.jartic\.or\.jp\/service\/opendata\/）（公益財団法人日本道路交通情報センター）を加工して作成$/);
  // Every pavement in view is one path of lines, in its teal, a few pixels wide and not filled,
  // which takes no tap or click from the scooters; its swatch is a line too.
  const paths = page.locator('.leaflet-overlay-pane path[class^="zone-"]');
  await expect(paths).toHaveCount(1);
  const pavement = () => page.evaluate(() => {
    const edge = document.querySelector('.leaflet-zones-edges-pane .zone-edge-pavement')!;
    return {
      className: edge.getAttribute('class'), stroke: getComputedStyle(edge).stroke, width: edge.getAttribute('stroke-width'),
      cap: edge.getAttribute('stroke-linecap'), fill: edge.getAttribute('fill'), pointerEvents: getComputedStyle(edge).pointerEvents,
      lines: edge.getAttribute('d')!.split('M').length - 1,
      swatch: getComputedStyle(document.querySelector('.zone-swatch-pavement')!).height,
    };
  });
  const light = await pavement();
  expect(light).toEqual({
    className: 'zone-edge-pavement', stroke: 'rgb(11, 114, 133)', width: '3', cap: 'round', fill: 'none',
    pointerEvents: 'none', lines: expect.any(Number), swatch: '4px',
  });
  expect(light.lines).toBeGreaterThan(10);
  await page.goto('/map?origin=35.1688,136.9086&zones=0&theme=dark');
  await expect(paths).toHaveCount(1);
  expect((await pavement()).stroke).toBe('rgb(59, 201, 219)');

  // On the narrowest phone, in every language, the legend fits: the kind on a second line if need
  // be, who says so whole (CI's fonts set them wider), and nothing out of the legend.
  await page.setViewportSize({ width: 320, height: 568 });
  const legendFit = async () => {
    await expect(page.locator('.zone-legend a').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    return page.locator('.zone-legend').evaluate(element => {
      const box = element.getBoundingClientRect();
      const link = element.querySelector('a')!;
      return {
        inside: [...element.querySelectorAll('*')].every(child => {
          const { left, right } = child.getBoundingClientRect();
          return left >= box.left - 0.5 && right <= box.right + 0.5;
        }),
        onScreen: box.right <= innerWidth,
        linkWhole: link.getClientRects().length === 1,
        lines: Math.round(element.querySelector('.zone-legend-item')!.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight)),
      };
    });
  };
  for (const locale of ['de', 'fr', 'it', 'nl', 'nb', 'pt', 'es', 'is', 'en']) {
    await page.evaluate(language => localStorage.setItem('scooters-locale', language), locale);
    await page.goto('/map?origin=35.1688,136.9086&zones=0');
    const fit = await legendFit();
    expect(fit, locale).toEqual({ inside: true, onScreen: true, linkWhole: true, lines: expect.any(Number) });
    expect(fit.lines, locale).toBeLessThanOrEqual(2);
  }

  // Further out than zoom 14, neither drawn nor told.
  await zoomTo(page, 13);
  await expect(paths).toHaveCount(0);
  await expect(legend).toHaveCount(0);

  // Who says so longer than a line, as München's office and its licence: on lines of its own, all
  // of it within the legend, not out of it and off the screen.
  await page.goto('/map?origin=48.1374,11.5755&zones=0');
  await expect(legend.getByRole('link', { name: 'Landeshauptstadt München, Mobilitätsreferat, DL-DE BY 2.0' }).first()).toBeVisible();
  expect(await legendFit()).toEqual({ inside: true, onScreen: true, linkWhole: true, lines: expect.any(Number) });
});

test('central Helsingborg, where scooters park only in racks or marked places, is drawn from zoom 14, credited to the city', async ({ page }) => {
  test.slow();
  // Stortorget, at street level, with the operators' zones off.
  await page.goto('/map?origin=56.0455,12.6945&zones=0');
  const legend = page.getByRole('group', { name: 'Zones' });
  await expect(legend.locator('.zone-legend-item')).toHaveText(['Park only in racks or marked places']);
  await expect(legend.locator('.zone-legend-credit')).toHaveText('Helsingborgs stad');
  await expect(legend.getByRole('link', { name: 'Helsingborgs stad' })).toHaveAttribute('href',
    /^https:\/\/rdt\.transportstyrelsen\.se\/rdt\/AF06_View\.aspx\?.*ForeskriftId=670e14f8-a3d8-447a-ae02-8021396b466a/);
  // The area is one fill, barely there, within an edge of dashes and dots in its violet, neither
  // taking a tap or a click from the scooters; its swatch is dashed.
  const paths = page.locator('.leaflet-overlay-pane path[class^="zone-"]');
  await expect(paths).toHaveCount(2);
  const area = () => page.evaluate(() => {
    const fill = document.querySelector('.leaflet-zones-racksOnly-pane .zone-fill-racksOnly')!;
    const edge = document.querySelector('.leaflet-zones-edges-pane .zone-edge-racksOnly')!;
    return {
      fill: getComputedStyle(fill).fill,
      fillOpacity: Number(fill.getAttribute('fill-opacity')) * Number(getComputedStyle(fill.closest('.leaflet-pane')!).opacity),
      stroke: getComputedStyle(edge).stroke,
      dashes: edge.getAttribute('stroke-dasharray'), pointerEvents: getComputedStyle(edge).pointerEvents,
      swatch: getComputedStyle(document.querySelector('.zone-swatch-racksOnly')!).borderTopStyle,
    };
  });
  expect(await area()).toEqual({
    fill: 'rgb(124, 58, 237)', fillOpacity: 0.06, stroke: 'rgb(124, 58, 237)', dashes: '10 4 1 4', pointerEvents: 'none', swatch: 'dashed',
  });
  await page.goto('/map?origin=56.0455,12.6945&zones=0&theme=dark');
  await expect(paths).toHaveCount(2);
  expect((await area()).stroke).toBe('rgb(185, 140, 255)');

  // On the narrowest phone, in every language, the legend fits: the rule on a second line if need
  // be, who says so whole.
  await page.setViewportSize({ width: 320, height: 568 });
  for (const locale of ['de', 'fr', 'it', 'nl', 'nb', 'pt', 'es', 'is', 'en']) {
    await page.evaluate(language => localStorage.setItem('scooters-locale', language), locale);
    await page.goto('/map?origin=56.0455,12.6945&zones=0');
    await expect(page.locator('.zone-legend a')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const fit = await page.locator('.zone-legend').evaluate(element => {
      const box = element.getBoundingClientRect();
      const link = element.querySelector('a')!;
      return {
        inside: [...element.querySelectorAll('*')].every(child => {
          const { left, right } = child.getBoundingClientRect();
          return left >= box.left - 0.5 && right <= box.right + 0.5;
        }),
        onScreen: box.right <= innerWidth,
        linkWhole: link.getClientRects().length === 1,
        lines: Math.round(element.querySelector('.zone-legend-item')!.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight)),
      };
    });
    expect(fit, locale).toEqual({ inside: true, onScreen: true, linkWhole: true, lines: expect.any(Number) });
    expect(fit.lines, locale).toBeLessThanOrEqual(2);
  }

  // Further out than zoom 14, neither drawn nor told.
  await zoomTo(page, 13);
  await expect(paths).toHaveCount(0);
  await expect(legend).toHaveCount(0);
});

test('the filters offer a range minimum and providers with their counts, and say what the map will show', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  const reset = filters.getByRole('button', { name: 'Reset', exact: true });
  const show = filters.locator('.sheet-primary');
  await expect(reset).toBeDisabled();
  await expect(show).toHaveText('Show 3 scooters');
  await expect(filters.getByRole('button', { name: 'Done' })).toHaveCount(0);

  // What the map shows first, scooters until bikes leave their beta (docs/bikes-beta.md), then the range, on its
  // slider, and no battery minimum.
  const sections = await filters.getByRole('heading', { level: 3 }).allTextContents();
  expect(sections).toEqual(['Vehicles Beta', 'Range', 'Providers']);
  await expect(filters.getByRole('group', { name: 'Vehicles' }).getByRole('button', { name: 'Scooters' })).toHaveAttribute('aria-pressed', 'true');
  await expect(filters.getByRole('group', { name: 'Battery' })).toHaveCount(0);
  await expect(filters.getByRole('button', { name: /^\d+%\+$/ })).toHaveCount(0);
  const range = filters.getByRole('slider', { name: 'Range' });
  await expect(filters.getByRole('slider')).toHaveCount(1);
  const help = filters.locator('.filter-help');
  await expect(help).toHaveCount(0);

  await range.fill('10');
  await expect(help).toBeVisible();
  await expect(reset).toBeEnabled();
  // Lime goes 14 km and Bird 10; Bolt, at 9, no longer counts.
  await expect(show).toHaveText('Show 2 scooters');
  await expect(page.locator('.scooter-marker')).toHaveCount(2);
  await expect.poll(() => new URL(page.url()).searchParams.get('minRange')).toBe('10000');

  // One list in catalogue order: what each provider has in view, switched on or not.
  const providers = filters.getByRole('group', { name: 'Providers' }).getByRole('button');
  await expect(providers.nth(0)).toHaveAccessibleName('Bolt, 0. Shown.');
  await expect(providers.nth(1)).toHaveAccessibleName('Bird, 1. Shown.');
  const lime = filters.getByRole('button', { name: /^Lime, 1\./ });
  await expect(lime.locator('.provider-count')).toHaveText('1');
  await lime.click();
  await expect(lime).toHaveAccessibleName('Lime, 1. Hidden.');
  await expect(lime).toHaveAttribute('aria-pressed', 'false');
  await expect(show).toHaveText('Show 1 scooter');
  await expect(page.locator('.scooter-marker')).toHaveCount(1);

  // Everything in the sheet can be tapped, and nothing reaches past its edge.
  await filters.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const sheet = (await filters.boundingBox())!;
  for (const button of await filters.getByRole('button').all()) {
    const target = (await button.boundingBox())!;
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.x).toBeGreaterThanOrEqual(sheet.x);
    expect(target.x + target.width).toBeLessThanOrEqual(sheet.x + sheet.width);
  }
  const accessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await reset.click();
  await expect(range).toHaveValue('0');
  await expect(lime).toHaveAttribute('aria-pressed', 'true');
  await expect(help).toHaveCount(0);
  await expect(reset).toBeDisabled();
  await expect(show).toHaveText('Show 3 scooters');
  await expect.poll(() => new URL(page.url()).searchParams.has('minRange')).toBe(false);

  await show.click();
  await expect(filters).not.toBeVisible();
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
});

test('the filters offer a range minimum on a slider, in kilometres or miles', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map?origin=47.3769,8.5417');
  await expect(page.locator('.scooter-marker')).toHaveCount(3);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  const show = filters.locator('.sheet-primary');
  const range = filters.getByRole('slider', { name: 'Range' });
  const value = filters.locator('.filter-value');
  // Every scooter here gives its range: the filters say only what the minimum leaves out of the others.
  const help = 'Scooters without range or battery info are hidden while a minimum is set.';
  await expect(range).toHaveValue('0');
  await expect(range).toHaveAttribute('aria-valuetext', 'Any');
  await expect(value).toHaveText('Any');
  await expect(filters.locator('.filter-help')).toHaveCount(0);
  // As wide as the sheet's sections and a finger's height, once the sheet has risen.
  await filters.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const slider = (await range.boundingBox())!;
  expect(slider.height).toBeGreaterThanOrEqual(44);
  expect(slider.width).toBeGreaterThan(300);

  // Step by step with the keys: Lime goes 14 km, Bird 10 and Bolt 9.
  await range.focus();
  for (let step = 0; step < 10; step++) await page.keyboard.press('ArrowRight');
  await expect(range).toHaveValue('10');
  await expect(range).toHaveAttribute('aria-valuetext', '10 km or more');
  await expect(value).toHaveText('10 km+');
  await expect(range).toHaveAccessibleDescription(help);
  await expect(filters.locator('.filter-help')).toHaveText(help);
  await expect(show).toHaveText('Show 2 scooters');
  await expect(page.locator('.scooter-marker')).toHaveCount(2);
  await expect.poll(() => new URL(page.url()).search).toBe('?minRange=10000');
  const accessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await range.fill('15');
  await expect(value).toHaveText('15 km+');
  await expect(show).toHaveText('Show 0 scooters');
  await expect.poll(() => new URL(page.url()).search).toBe('?minRange=15000');

  // In miles: 20 at most, 15 km the nearest whole mile, 9, which Lime's 14 km (8.7 mi) doesn't reach, and 8 does.
  await filters.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(range).toHaveValue('0');
  await expect.poll(() => new URL(page.url()).search).toBe('');
  await range.fill('15');
  await show.click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await settings.getByRole('group', { name: 'Units' }).getByRole('button', { name: 'Miles' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Filters active', exact: true }).click();
  await expect(range).toHaveAttribute('max', '20');
  await expect(range).toHaveValue('9');
  await expect(value).toHaveText('9 mi+');
  await expect(range).toHaveAttribute('aria-valuetext', '9 mi or more');
  await expect(show).toHaveText('Show 0 scooters');
  await expect.poll(() => new URL(page.url()).search).toBe('?minRange=14484');
  await range.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(value).toHaveText('8 mi+');
  await expect(show).toHaveText('Show 1 scooter');
  await expect.poll(() => new URL(page.url()).search).toBe('?minRange=12875');
});

test('the filters say what battery the scooters that only report one need, from the answer\'s full ranges', async ({ page }) => {
  // Beside the three that give their range, one of Lime, Bolt and Voi each that reports only its battery.
  const batteryOnly = (provider: string, battery: number) => ({
    provider, lat: 47.37693, lng: 8.54173, battery, range_m: null, vehicle_id: `${provider}-2`, deep_link: null, distance_m: 11,
  });
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    // 50% of Lime's 11.5 km is 5.75 km, 30% of Bolt's 29.4 km 8.82 km, 10% of Voi's 72.8 km 7.28 km.
    const vehicles = [...scooterResponse.vehicles, batteryOnly('lime', 50), batteryOnly('bolt', 30), batteryOnly('voi', 10)];
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse, vehicles, providers: { lime: 2, bird: 1, bolt: 2, voi: 1 },
      batteryRanges: { lime: 11_500, bolt: 29_400, voi: 72_800 },
      meta: { ...scooterResponse.meta, totalVehicles: vehicles.length, mode: 'vehicles', zoom },
    }) });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map?origin=47.3769,8.5417&minRange=6000');
  await expect(page.locator('.scooter-marker')).toHaveCount(5);
  await page.getByRole('button', { name: 'Filters active', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  const range = filters.getByRole('slider', { name: 'Range' });
  const show = filters.locator('.sheet-primary');
  const last = 'Scooters without range or battery info are hidden while a minimum is set.';
  // The Lime at 50% does not reach 6 km; the others do. WebKit lists three as en-US does, with a comma before "and".
  await expect(show).toHaveText('Show 5 scooters');
  await expect(range).toHaveAccessibleDescription(new RegExp(
    `^Scooters that only report a battery need at least 9% \\(Voi\\), 21% \\(Bolt\\),? and 53% \\(Lime\\)\\. ${last}$`));

  // Bolt switched off is left out of the line.
  await filters.getByRole('button', { name: /^Bolt, 2\./ }).click();
  await expect(range).toHaveAccessibleDescription(`Scooters that only report a battery need at least 9% (Voi) and 53% (Lime). ${last}`);
  await filters.getByRole('button', { name: /^Bolt, 2\./ }).click();

  // Further than even a full battery of Lime's may go, its scooters that report only a battery are all hidden.
  await range.fill('12');
  await expect(range).toHaveAccessibleDescription('Scooters that only report a battery need at least 17% (Voi) and 41% (Bolt). ' +
    `Scooters from Lime that only report a battery are hidden, as a full battery may not reach 12 km. ${last}`);
  await expect(filters.locator('.filter-help')).toHaveText(
    /^Scooters that only report a battery need at least 17% \(Voi\) and 41% \(Bolt\)\. Scooters from Lime/);
  await expect(show).toHaveText('Show 1 scooter');
  const accessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  await range.fill('0');
  await expect(filters.locator('.filter-help')).toHaveCount(0);
  await expect(show).toHaveText('Show 6 scooters');
});

test('a battery minimum from an old link is ignored, and the server applies the range minimum to clusters', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname === '/api/scooters') {
      requested.push(`${url.searchParams.get('zoom')}:${url.searchParams.get('minBattery')}:${url.searchParams.get('minRange')}`);
    }
  });
  await page.goto('/map?minBattery=45');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await expect.poll(() => requested.at(-1)).toBe('8:null:null');
  await expect.poll(() => new URL(page.url()).search).toBe('');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  await expect(filters.getByRole('slider', { name: 'Range' })).toHaveValue('0');
  // The clusters stand for three scooters.
  await expect(filters.locator('.sheet-primary')).toHaveText('Show 3 scooters');
  await filters.getByRole('slider', { name: 'Range' }).fill('5');
  await expect.poll(() => requested.at(-1)).toBe('8:null:5000');
  await expect(filters.locator('.sheet-primary')).toHaveText('Show 3 scooters');
});

const paradeplatz = [
  { lat: 47.3779, lng: 8.5403, display_name: 'Zürich HB', title: 'Zürich HB', subtitle: 'Train', covered: true },
  { lat: 47.3695, lng: 8.5389, display_name: 'Paradeplatz 2 8001 Zürich', title: 'Paradeplatz 2', subtitle: '8001 Zürich', covered: true },
  { lat: 46.7741, lng: 8.1558, display_name: 'Paradeplatz (OW) - Lungern', title: 'Paradeplatz', subtitle: 'Lungern OW', covered: false },
];

/** Every button of the open search or the bar is at least 44 px in both directions. */
async function expectTouchTargets(page: Page) {
  const island = page.locator('.search-island');
  // Measured once the content has settled in: it arrives slightly scaled down.
  // Results arriving can replace a transition, which rejects its finished promise.
  await island.evaluate(element => Promise.allSettled(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  for (const button of await island.getByRole('button').or(island.getByRole('option')).all()) {
    const target = await button.boundingBox();
    expect(target!.height).toBeGreaterThanOrEqual(44);
    expect(target!.width).toBeGreaterThanOrEqual(44);
  }
}

test('the search bar is a search field until a place is chosen, and shows a location on its way', async ({ page }) => {
  await page.addInitScript(() => {
    const position = {
      coords: { latitude: 47.3769, longitude: 8.5417, accuracy: 5,
        altitude: null, altitudeAccuracy: null, heading: null, speed: 0, toJSON: () => ({}) },
      timestamp: Date.now(), toJSON: () => ({}),
    };
    // The fix arrives when the test asks for it.
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) => {
          document.addEventListener('fix', () => success(position), { once: true });
        },
        watchPosition: () => 1,
        clearWatch: () => {},
      },
    });
  });
  await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(paradeplatz) }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map');
  const island = page.locator('.search-island');
  const buttons = island.getByRole('button');

  // Nothing chosen: the bar reads like an empty search field.
  await expect(buttons).toHaveText(['Search city or address', '', '']);
  await expect(buttons.nth(1)).toHaveAccessibleName('Filters');
  await expect(buttons.nth(2)).toHaveAccessibleName('Settings');
  const height = (await island.boundingBox())!.height;
  const accessibility = () => new AxeBuilder({ page }).include('.search-island').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect((await accessibility()).violations).toEqual([]);

  // A location on its way shows in the bar itself, not in a banner.
  await page.getByRole('button', { name: 'Near me', exact: true }).click();
  await expect(buttons.first()).toHaveText('Finding your location…');
  await expect(buttons.first().locator('.mini-spinner')).toBeVisible();
  await expect(page.locator('.map-notices :is(.load-banner, .location-card)')).toHaveCount(0);
  expect((await accessibility()).violations).toEqual([]);

  await page.evaluate(() => document.dispatchEvent(new Event('fix')));
  // Once located the bar is a search field again: the dot on the map says where you are.
  await expect(buttons.first()).toHaveText('Search city or address');
  await expect(page.locator('.user-location-marker')).toBeVisible();
  await expect(island.getByRole('button', { name: 'Clear place' })).toHaveCount(0);
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters nearby$/);
  expect((await accessibility()).violations).toEqual([]);

  // A searched place wins over your location, and has a button to clear it.
  await buttons.first().click();
  await page.getByRole('combobox').fill('Zürich HB');
  await page.getByRole('option', { name: 'Zürich HB, Train' }).click();
  const place = island.getByRole('button', { name: 'Showing scooters near Zürich HB. Search another place.' });
  await expect(place).toContainText('Scooters near this place');
  await expect(page.locator('.destination-marker')).toBeVisible();
  await expect(buttons).toHaveCount(4);
  await expectTouchTargets(page);
  expect((await accessibility()).violations).toEqual([]);
  // The bar keeps its height in every state.
  await expect.poll(async () => (await island.boundingBox())!.height).toBe(height);

  // Clearing the place falls back to your location.
  await island.getByRole('button', { name: 'Clear place' }).click();
  await expect(buttons.first()).toBeFocused();
  await expect(page.locator('.destination-marker')).toHaveCount(0);
  await expect(island.getByRole('button', { name: 'Clear place' })).toHaveCount(0);
  // Nowhere does the bar speak of an origin any more.
  await expect(island).not.toContainText(/origin/i);
});

test('the bar keeps its second line whole beside the clear button in every language, down to 320 px', async ({ page }) => {
  // Ten page loads take 18 to 23 s of the usual 30 on mobile WebKit alone, and more beside a second worker.
  test.slow();
  // Exercise the Linux font fallback on macOS too, where the system font wins.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    document.body.style.fontFamily = 'var(--font-geist-sans), sans-serif';
  }, { once: true }));
  await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(paradeplatz) }));
  const island = page.locator('.search-island');
  const line = island.locator('.bar-copy span');
  const whole = () => line.evaluate(element =>
    element.scrollHeight <= element.clientHeight + 1 && element.scrollWidth <= element.clientWidth + 1);
  const choose = async (query: string, option: 'first' | 'last') => {
    await island.locator('.bar-button').click();
    await page.getByRole('combobox').fill(query);
    await page.getByRole('option')[option]().click();
  };
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/map');
    await page.evaluate(() => localStorage.setItem('scooters-locale', 'en'));
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    const height = (await island.boundingBox())!.height;
    // The sentences are longer than in English; in Italian the line does not fit beside the button.
    for (const [locale, near, neutral] of [
      ['de', 'Scooter in der Nähe dieses Orts', 'Tippe, um einen Ort zu suchen'],
      ['fr', 'Trottinettes près de ce lieu', 'Touchez pour rechercher un lieu'],
      ['it', 'Monopattini vicino a questo luogo', 'Tocca per cercare un luogo'],
    ]) {
      await page.evaluate(language => localStorage.setItem('scooters-locale', language), locale);
      await page.reload();
      await choose('Zürich HB', 'first');
      await expect(line).toHaveText(near);
      // It may take two lines; nothing of it is cut off, and the bar is as tall as before.
      expect(await whole()).toBe(true);
      await expect.poll(async () => (await island.boundingBox())!.height).toBe(height);
      await expect(island.locator('.bar-copy strong')).toHaveText('Zürich HB');
      // The same for the line under a place without scooter data.
      await choose('Paradeplatz', 'last');
      await expect(line).toHaveText(neutral);
      expect(await whole()).toBe(true);
      await expect.poll(async () => (await island.boundingBox())!.height).toBe(height);
    }
  }
});

test('the open search starts on the field and offers your location, the place chosen last time and cities with scooters', async ({ page }) => {
  await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map');
  const island = page.locator('.search-island');
  const map = page.locator('.leaflet-container');
  await page.getByRole('button', { name: 'Search city or address' }).click();

  const input = page.getByRole('combobox', { name: 'City or address' });
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await expect(page.locator('.sheet')).toHaveAttribute('inert', '');
  // The field comes first: no title, and no shortcut to the filters.
  await expect(island.getByRole('heading')).toHaveCount(0);
  await expect(island.getByRole('button', { name: 'Filters' })).toHaveCount(0);
  expect((await input.boundingBox())!.y).toBeLessThan((await island.getByRole('button', { name: 'Use my location' }).boundingBox())!.y);
  // Nothing has been chosen yet.
  await expect(island.getByRole('button', { name: /^Recent/ })).toHaveCount(0);
  // The six covered cities nearest to the middle of the map, which shows Switzerland.
  const cities = island.getByRole('group', { name: 'Cities with scooters' }).getByRole('button');
  await expect(cities).toHaveCount(6);
  await expect(cities.first()).toHaveText('Wädenswil');
  await expectTouchTargets(page);
  const accessibility = () => new AxeBuilder({ page }).include('.search-island').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect((await accessibility()).violations).toEqual([]);

  // A chip is like choosing the city as a place: the map shows the whole city.
  await cities.first().click();
  await expect(page.locator('.sheet')).not.toHaveAttribute('inert');
  const bar = island.getByRole('button', { name: 'Showing scooters near Wädenswil. Search another place.' });
  await expect(bar).toBeFocused();
  await expect(map).toHaveAttribute('data-zoom', '13');
  await expect(page.locator('.destination-marker')).toBeVisible();

  // The city is now the place chosen last time, under your location, with the cities nearest to it underneath.
  await bar.click();
  const recent = island.getByRole('button', { name: 'Recent, Wädenswil, Switzerland' });
  await expect(recent).toHaveText('WädenswilSwitzerland');
  const forget = island.getByRole('button', { name: 'Forget this place' });
  await expect(forget).toBeVisible();
  // Measured once the search has settled in: its content slides into place as it opens, between one measure and the next.
  await island.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const location = (await island.getByRole('button', { name: 'Use my location' }).boundingBox())!;
  const row = (await recent.boundingBox())!;
  expect(row.y).toBeGreaterThanOrEqual(location.y + location.height - 1);
  // The ✕ ends the row's line.
  const cross = (await forget.boundingBox())!;
  expect(cross.x).toBeGreaterThanOrEqual(row.x + row.width - 1);
  expect(Math.abs(cross.y + cross.height / 2 - (row.y + row.height / 2))).toBeLessThan(2);
  await expect(island.getByText('Recent')).toHaveCount(0);
  await expect(cities.first()).toHaveText('Wädenswil');
  await expectTouchTargets(page);
  expect((await accessibility()).violations).toEqual([]);
  // It stays in this browser under its own key, and nowhere else.
  const stored = await page.evaluate(() => {
    const local = { ...localStorage };
    const recentPlace = local['scooters-recent-place'];
    delete local['scooters-recent-place'];
    return { recentPlace, elsewhere: JSON.stringify([local, { ...sessionStorage }, document.cookie]) };
  });
  expect(JSON.parse(stored.recentPlace)).toMatchObject({ title: 'Wädenswil', city: true });
  expect(stored.elsewhere).not.toMatch(/denswil|47\.22/);
  expect(page.url()).not.toMatch(/denswil|47\.22/);

  // Cancel closes the search and leaves the place as it was.
  await island.getByRole('button', { name: 'Cancel' }).click();
  await expect(bar).toBeFocused();
  await expect(input).toHaveCount(0);
  // Escape does the same from the field.
  await bar.click();
  await input.fill('Be');
  await input.press('Escape');
  await expect(bar).toBeFocused();

  // The next visit offers it again; its ✕ forgets it, here and in storage, and the keyboard stays in the field.
  await page.reload();
  await page.getByRole('button', { name: 'Search city or address' }).click();
  await expect(cities).toHaveCount(6);
  await expect(recent).toBeVisible();
  await forget.click();
  await expect(recent).toHaveCount(0);
  await expect(forget).toHaveCount(0);
  await expect(input).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('scooters-recent-place'))).toBeNull();
  await page.reload();
  await page.getByRole('button', { name: 'Search city or address' }).click();
  await expect(cities).toHaveCount(6);
  await expect(island.getByRole('button', { name: /^Recent/ })).toHaveCount(0);
});

test('typing lists places with a second line, tags those without scooter data, and walking times start from the chosen place', async ({ page }) => {
  await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(paradeplatz) }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map');
  const island = page.locator('.search-island');
  await page.getByRole('button', { name: 'Search city or address' }).click();
  const input = page.getByRole('combobox');
  await input.fill('Paradeplatz');

  const options = page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option');
  await expect(options).toHaveText(['Zürich HBTrain', 'Paradeplatz 28001 Zürich', 'ParadeplatzLungern OWNo data']);
  await expect(options.nth(2)).toHaveAccessibleName('Paradeplatz, Lungern OW, No data');
  // The suggestions make way for the places.
  await expect(island.getByRole('button', { name: 'Use my location' })).toHaveCount(0);
  // The first place is the one Enter chooses, and it is shown as such.
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
  await expect(input).toHaveAttribute('aria-activedescendant', (await options.first().getAttribute('id'))!);
  await expectTouchTargets(page);
  const accessibility = await new AxeBuilder({ page }).include('.search-island').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  // The clear button empties the field only, and the keyboard stays with it.
  await island.getByRole('button', { name: 'Clear search' }).click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expect(island.getByRole('button', { name: 'Use my location' })).toBeVisible();

  await input.fill('Zürich HB');
  await expect(options).toHaveCount(3);
  await input.press('ArrowDown');
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
  await input.press('ArrowUp');
  await input.press('Enter');
  await expect(page.locator('.sheet')).not.toHaveAttribute('inert');
  const bar = island.getByRole('button', { name: 'Showing scooters near Zürich HB. Search another place.' });
  await expect(bar).toBeFocused();
  await expect(bar).toContainText('Scooters near this place');
  // Its pin on the map carries the name the bar shows.
  await expect(page.locator('.destination-marker')).toBeVisible();
  // A picture with a name: not a button, and not a stop for the Tab key.
  const pin = page.getByRole('img', { name: 'Searched address: Zürich HB, Train' });
  await expect(pin).toBeVisible();
  await expect(page.getByRole('button', { name: /^Searched address/ })).toHaveCount(0);
  expect(await pin.getAttribute('tabindex')).toBeNull();

  // Walking times are measured from the place, some 160 m from the scooters.
  await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters nearby$/);
  await page.getByRole('button', { name: 'Lime, 1. Shown.', exact: true }).click();
  await page.getByRole('button', { name: /^Lime scooter/ }).click();
  const card = page.locator('.dock-card');
  await expect(card.getByText(/^≈\d min walk from Zürich HB · 1\d\d m$/)).toBeVisible();

  // Without the place and without a location there is no walk to measure.
  await island.getByRole('button', { name: 'Clear place' }).click();
  await expect(card.getByRole('button', { name: 'Turn on location to see walking time' })).toBeVisible();
  await expect(island.getByRole('button', { name: 'Search city or address' })).toBeFocused();
  // The search text and the place stay out of the address, and the place is stored as the one chosen last
  // time only, under its own key: what was typed is not kept at all.
  expect(page.url()).not.toMatch(/HB|47\.37/);
  const stored = await page.evaluate(() => {
    const local = { ...localStorage };
    const recentPlace = local['scooters-recent-place'];
    delete local['scooters-recent-place'];
    return { recentPlace, elsewhere: JSON.stringify([local, { ...sessionStorage }]) };
  });
  expect(JSON.parse(stored.recentPlace)).toMatchObject({ title: 'Zürich HB', lat: 47.3779 });
  expect(stored.recentPlace).not.toContain('Paradeplatz');
  expect(stored.elsewhere).not.toMatch(/HB|Paradeplatz|47\.37/);
});

test('the address search itself finds a typed city with scooter data first, with its country in the language on screen', async ({ page }) => {
  // Nothing stands in for /api/geocode here: it answers cities with scooter data without asking a search service.
  await page.goto('/map');
  await page.evaluate(() => localStorage.setItem('scooters-locale', 'de'));
  await page.reload();
  const island = page.locator('.search-island');
  await page.getByRole('button', { name: 'Stadt oder Adresse suchen' }).click();
  const answer = page.waitForResponse(response => new URL(response.url()).pathname === '/api/geocode');
  await page.getByRole('combobox').fill('Biel');
  expect(await (await answer).json()).toEqual([
    // display_name stays English for older apps.
    { lat: 47.1368, lng: 7.2468, display_name: 'Biel/Bienne, Switzerland', title: 'Biel/Bienne', subtitle: 'Schweiz', covered: true },
    { lat: 52.024, lng: 8.5372, display_name: 'Bielefeld, Germany', title: 'Bielefeld', subtitle: 'Deutschland', covered: true },
    { lat: 49.82245, lng: 19.04686, display_name: 'Bielsko-Biała, Poland', title: 'Bielsko-Biała', subtitle: 'Polen', covered: true },
  ]);
  const options = page.getByRole('listbox', { name: 'Vorschläge' }).getByRole('option');
  await expect(options).toHaveText(['Biel/BienneSchweiz', 'BielefeldDeutschland', 'Bielsko-BiałaPolen']);

  // Enter takes the first row, and the map goes to Biel.
  await page.keyboard.press('Enter');
  await expect(island.getByRole('combobox')).toHaveCount(0);
  await expect(island).toContainText('Biel/Bienne');
  await expect(page.getByRole('img', { name: 'Gesuchte Adresse: Biel/Bienne, Schweiz' })).toBeVisible();
  // A typed city is shown as a whole, like a "Cities with scooters" chip, not one street in its middle.
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '13');
});

test('the search says that it is searching, that nothing was found, and that it is not available', async ({ page }) => {
  let answer: 'wait' | 'nothing' | 'broken' | 'places' = 'wait';
  let release = () => {};
  await page.route('**/api/geocode', async route => {
    if (answer === 'wait') await new Promise<void>(resolve => { release = resolve; });
    if (answer === 'broken') return route.fulfill({ status: 502, contentType: 'application/json', body: '{}' });
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(answer === 'places' ? paradeplatz : []) });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map');
  const island = page.locator('.search-island');
  await page.getByRole('button', { name: 'Search city or address' }).click();
  const input = page.getByRole('combobox');
  const status = island.getByRole('status');

  await input.fill('Xyzzy');
  await expect(status).toHaveText('Searching…');
  await expect(island.getByRole('button', { name: 'Use my location' })).toHaveCount(0);
  answer = 'nothing';
  release();
  await expect(status).toHaveText('No places found.');
  await expect(island.getByRole('button', { name: 'Try again' })).toHaveCount(0);

  answer = 'broken';
  await input.fill('Paradeplatz');
  await expect(status).toHaveText('Search isn’t available right now.');
  const retry = island.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await expectTouchTargets(page);
  const accessibility = await new AxeBuilder({ page }).include('.search-island').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  // The same text is searched again, and typing can go on.
  answer = 'places';
  await retry.click();
  await expect(page.getByRole('option')).toHaveCount(3);
  await expect(status).toBeEmpty();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('Paradeplatz');
});

test('the open search ends above the bottom of a short window and scrolls to what does not fit', async ({ page }) => {
  await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(paradeplatz) }));
  // As little room as a phone on its side leaves above the keyboard.
  await page.setViewportSize({ width: 320, height: 240 });
  await page.goto('/map');
  const island = page.locator('.search-island');
  await page.getByRole('button', { name: 'Search city or address' }).click();
  const cities = island.getByRole('group', { name: 'Cities with scooters' }).getByRole('button');
  await expect(cities).toHaveCount(6);
  // The island grows to the room there is and no further.
  await expect.poll(async () => {
    const box = (await island.boundingBox())!;
    return Math.round(box.y + box.height);
  }).toBe(240 - 12);

  // The field stays in place; the last city is below the fold and can be reached.
  const field = (await page.getByRole('combobox').boundingBox())!;
  expect(field.y).toBeGreaterThan(0);
  await expect(cities.last()).not.toBeInViewport({ ratio: 0.5 });
  await cities.last().click();
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '13');
  await expect(page.getByRole('combobox')).toHaveCount(0);

  // The arrow keys bring a place that is out of view back into it, and the field stays where it is.
  await island.locator('.bar-button').click();
  const input = page.getByRole('combobox');
  await input.fill('Paradeplatz');
  const options = page.getByRole('option');
  await expect(options).toHaveCount(3);
  await expect(options.last()).not.toBeInViewport({ ratio: 1 });
  await input.press('ArrowUp');
  await expect(options.last()).toHaveAttribute('aria-selected', 'true');
  await expect(options.last()).toBeInViewport({ ratio: 1 });
  expect((await input.boundingBox())!.y).toBeCloseTo(field.y, 0);
  expect(await island.evaluate(element => element.scrollTop)).toBe(0);
});

/** What the appearance and the map style come to on screen. */
const look = (page: Page) => page.evaluate(() => {
  const value = (element: Element, property: string) => getComputedStyle(element).getPropertyValue(property).trim();
  const themeColor = [...document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
    .find(meta => !meta.media || matchMedia(meta.media).matches);
  return {
    ink: value(document.querySelector('.app-shell')!, '--ink'),
    controls: value(document.documentElement, 'color-scheme'),
    page: value(document.body, 'background-color'),
    ground: document.querySelector('.leaflet-container')!.getAttribute('data-ground'),
    detail: document.querySelector('.app-shell')!.getAttribute('data-map'),
    bars: themeColor?.content,
  };
});
/** The colour the ground is drawn in: the land of a tile, which has nothing else on it here. */
const land = (page: Page) => page.locator('.map-basemap canvas').first().evaluate((canvas: HTMLCanvasElement) => {
  const [red, green, blue] = canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
  return `rgb(${red}, ${green}, ${blue})`;
});
const LIGHT = { ink: '#10131a', controls: 'normal', page: 'rgb(238, 240, 244)', bars: '#eef0f4' };
const DARK = { ink: '#f4f5f7', controls: 'dark', page: 'rgb(11, 14, 20)', bars: '#0b0e14' };
/** The ground follows the appearance, at one of two levels of detail. */
const GROUND = {
  calm: { ground: 'day', detail: 'calm' },
  calmDark: { ground: 'night', detail: 'calm' },
  detailed: { ground: 'day', detail: 'detailed' },
  detailedDark: { ground: 'night', detail: 'detailed' },
};

test('the appearance follows the system until one is chosen, and the map is calm or detailed in both', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/map');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await expect(page.locator('.map-basemap')).toHaveCount(1);
  await expect.poll(() => look(page)).toEqual({ ...LIGHT, ...GROUND.calm });
  // The ground is drawn in the colours of the appearance.
  await expect.poll(() => land(page)).toBe(LIGHT.page);

  // Automatic: the system decides, also while the page is open.
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => look(page)).toEqual({ ...DARK, ...GROUND.calmDark });
  await expect.poll(() => land(page)).toBe(DARK.page);
  expect(new URL(page.url()).search).toBe('');

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  const appearance = settings.getByRole('group', { name: 'Appearance' });
  await expect(appearance.getByRole('button')).toHaveText(['Automatic', 'Light', 'Dark']);
  await expect(appearance.getByRole('button', { name: 'Automatic' })).toHaveAttribute('aria-pressed', 'true');
  const darkAccessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(darkAccessibility.violations).toEqual([]);

  // Light on a dark system.
  await appearance.getByRole('button', { name: 'Light' }).click();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => look(page)).toEqual({ ...LIGHT, ...GROUND.calm });
  await expect.poll(() => new URL(page.url()).search).toBe('?theme=light');

  const map = settings.getByRole('group', { name: 'Map' });
  await expect(map.getByRole('button')).toHaveText(['Calm', 'Detailed']);
  await expect(map.getByRole('button', { name: 'Calm' })).toHaveAttribute('aria-pressed', 'true');
  await map.getByRole('button', { name: 'Detailed' }).click();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-map', 'detailed');
  await expect.poll(() => look(page)).toEqual({ ...LIGHT, ...GROUND.detailed });
  await expect.poll(() => new URL(page.url()).search).toBe('?theme=light&map=detailed');

  // Dark on a light system.
  await page.emulateMedia({ colorScheme: 'light' });
  await appearance.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => look(page)).toEqual({ ...DARK, ...GROUND.detailedDark });
  await map.getByRole('button', { name: 'Calm' }).click();
  await expect.poll(() => look(page)).toEqual({ ...DARK, ...GROUND.calmDark });
  await expect.poll(() => new URL(page.url()).search).toBe('?theme=dark');
  // The pictures of the two map styles are in the colours of the ground.
  expect(await map.locator('.map-style-preview').first().evaluate(element => getComputedStyle(element).backgroundColor)).toBe(DARK.page);

  // The choice comes back with the page, and Automatic leaves nothing in the link.
  await page.reload();
  await expect(page.locator('.map-basemap')).toHaveCount(1);
  await expect.poll(() => look(page)).toEqual({ ...DARK, ...GROUND.calmDark });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(appearance.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
  await appearance.getByRole('button', { name: 'Automatic' }).click();
  await expect.poll(() => look(page)).toEqual({ ...LIGHT, ...GROUND.calm });
  await expect.poll(() => new URL(page.url()).search).toBe('');
  expect(await map.locator('.map-style-preview').first().evaluate(element => getComputedStyle(element).backgroundColor)).toBe(LIGHT.page);
});

test.describe('before any script runs', () => {
  test.use({ javaScriptEnabled: false, colorScheme: 'dark' });

  test('a dark system gets the dark appearance with the first paint', async ({ page }) => {
    await page.goto('/map');
    await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'auto');
    await expect(page.locator('.sheet')).toBeVisible();
    expect(await page.evaluate(() => {
      const value = (element: Element, property: string) => getComputedStyle(element).getPropertyValue(property).trim();
      const themeColor = [...document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
        .find(meta => matchMedia(meta.media).matches);
      return {
        ink: value(document.querySelector('.app-shell')!, '--ink'),
        controls: value(document.documentElement, 'color-scheme'),
        page: value(document.body, 'background-color'),
        shell: value(document.querySelector('.app-shell')!, 'background-color'),
        bars: themeColor?.content,
      };
    })).toEqual({ ...DARK, shell: DARK.page });
  });
});

test('a chosen appearance is on the page before the app starts, under the content security policy', async ({ page }) => {
  // The app's own scripts never arrive here: what shows is what the first paint shows.
  await page.route('**/_next/static/**', route => route.request().resourceType() === 'script' ? route.abort() : route.fallback());
  const firstPaint = () => page.evaluate(() => {
    const value = (element: Element, property: string) => getComputedStyle(element).getPropertyValue(property).trim();
    const shell = document.querySelector('.app-shell')!;
    return {
      theme: shell.getAttribute('data-theme'),
      ink: value(shell, '--ink'),
      controls: value(document.documentElement, 'color-scheme'),
      page: value(document.body, 'background-color'),
    };
  });
  const { bars: lightBars, ...light } = LIGHT;
  const { bars: darkBars, ...dark } = DARK;
  expect([lightBars, darkBars]).toEqual(['#eef0f4', '#0b0e14']);

  // Nothing chosen: the system's appearance, left to the stylesheet.
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/map');
  await expect(page.locator('.sheet')).toBeVisible();
  expect(await firstPaint()).toEqual({ theme: 'auto', ...light });

  // Dark chosen on this device, on a light system.
  await page.evaluate(() => localStorage.setItem('scooters-params', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await expect(page.locator('.sheet')).toBeVisible();
  expect(await firstPaint()).toEqual({ theme: 'dark', ...dark });

  // A link that says Light wins over what is saved, on a dark system too.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/map?theme=light');
  await expect(page.locator('.sheet')).toBeVisible();
  // That it applies at all shows that the policy let the script through: it carries
  // the nonce of its response, like the app's own scripts.
  expect(await firstPaint()).toEqual({ theme: 'light', ...light });
  expect((await page.request.get('/map')).headers()['content-security-policy']).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic' https:\/\/challenges\.cloudflare\.com;/);
});

test('the map starts with nothing refused by its content security policy', async ({ page }) => {
  await page.addInitScript(() => {
    const refused: string[] = [];
    Object.assign(window, { refused });
    document.addEventListener('securitypolicyviolation', event => refused.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
  await page.goto('/map');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  // Next's hint to fetch a script early carries the nonce, and the rotation
  // adapter finds its panes' rules in the page rather than adding a style of its own.
  expect(await page.evaluate(() => (window as Window & { refused?: string[] }).refused)).toEqual([]);
  await expect(page.locator('style#leaflet-rotate-panes')).toHaveCount(1);
  expect(await page.locator('.leaflet-norotate-pane').evaluate(pane => getComputedStyle(pane).zIndex)).toBe('600');
});

test('the map asks Turnstile for its pass in the background, once, under its content security policy', async ({ page }) => {
  await page.addInitScript(() => {
    const refused: string[] = [];
    Object.assign(window, { refused });
    document.addEventListener('securitypolicyviolation', event => refused.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
  // Turnstile, stood in for by a script that answers with a token naming what it was asked for.
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'window.turnstile = { render(container, options) { setTimeout(() => options.callback(`${options.sitekey}:${options.action}`), 0); return "widget"; }, remove() {} };',
  }));
  const passes: unknown[] = [];
  await page.route('**/api/pass', async route => {
    passes.push({ method: route.request().method(), body: route.request().postDataJSON() });
    await route.fulfill({ json: { pass: 'a-pass', expiresAt: Math.floor(Date.now() / 1000) + 86_400 } });
  });
  // Every answer says the browser holds no pass, as the Worker does until it has one.
  const carried: (string | undefined)[] = [];
  await page.route('**/api/scooters?**', route => {
    carried.push(route.request().headers()['x-scooter-pass']);
    return route.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'X-Scooter-Pass': 'none' }, body: JSON.stringify({ ...scooterResponse, vehicles: [],
        clusters: [{ id: '15:1:1', lat: 47.37691, lng: 8.54171, count: 3, providers: { lime: 1, bird: 1, bolt: 1 } }],
        meta: { ...scooterResponse.meta, mode: 'clusters', zoom: Number(new URL(route.request().url()).searchParams.get('zoom')) } }) });
  });
  const given = page.waitForResponse('**/api/pass');
  await page.goto('/map');
  // The map is not kept waiting: the check starts once its first answer is shown.
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  expect(passes).toEqual([]);
  await expect.poll(() => passes, { timeout: 15_000 }).toEqual([{ method: 'POST', body: { token: '0x4AAAAAAGHng4PaY6p_ONop:map' } }]);
  await (await given).finished();
  expect(carried[0]).toBeUndefined();
  // The next request carries the pass, cookie or not. Later answers ask for one too, and are not checked again.
  await zoomTo(page, Number(await page.locator('.leaflet-container').getAttribute('data-zoom')) - 1);
  await expect.poll(() => carried.at(-1)).toBe('a-pass');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  expect(passes).toHaveLength(1);
  expect(await page.evaluate(() => (window as Window & { refused?: string[] }).refused)).toEqual([]);
});

test('the tiles are not loaded again when the appearance or the map style changes', async ({ page }) => {
  const tiles = { asked: 0, answered: 0 };
  page.on('request', request => { if (request.url().endsWith('.pbf')) tiles.asked += 1; });
  page.on('requestfinished', request => { if (request.url().endsWith('.pbf')) tiles.answered += 1; });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/map');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await expect.poll(() => land(page)).toBe(LIGHT.page);
  await expect.poll(() => tiles.asked > 0 && tiles.answered === tiles.asked).toBe(true);
  const loaded = tiles.asked;
  // The same layer throughout: its tiles are drawn again in other colours.
  await page.locator('.map-basemap').evaluate(element => { element.setAttribute('data-first', 'true'); });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await settings.getByRole('button', { name: 'Dark', exact: true }).click();
  await settings.getByRole('button', { name: 'Detailed', exact: true }).click();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-map', 'detailed');
  await expect.poll(() => land(page)).toBe(DARK.page);
  await expect(page.locator('.map-basemap')).toHaveAttribute('data-first', 'true');
  expect(tiles.asked).toBe(loaded);
});

test('links and settings saved with the old map style carry over', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/map?tile=dark');
  await expect(page.locator('.map-basemap')).toHaveCount(1);
  await expect.poll(() => new URL(page.url()).search).toBe('?theme=dark');
  await expect.poll(() => look(page)).toEqual({ ...DARK, ...GROUND.calmDark });

  // "OSM" is the detailed map and sets no appearance. A link's settings are for its visit alone: the dark one of
  // the link above was not saved, and the system's light one is back.
  await page.goto('/map?tile=osm');
  await expect(page.locator('.map-basemap')).toHaveCount(1);
  await expect.poll(() => new URL(page.url()).search).toBe('?map=detailed');
  await expect.poll(() => look(page)).toEqual({ ...LIGHT, ...GROUND.detailed });
  expect(await page.evaluate(() => localStorage.getItem('scooters-params'))).toBe('{}');

  // A home-screen launch has no link: the settings come from the device, here as an older release left them,
  // with a battery minimum the map no longer has.
  await page.evaluate(() => localStorage.setItem('scooters-params', JSON.stringify({ tile: 'dark', minBattery: '45' })));
  await page.goto('/map');
  await expect(page.locator('.map-basemap')).toHaveCount(1);
  await expect.poll(() => new URL(page.url()).search).toBe('?theme=dark');
  expect(await page.evaluate(() => localStorage.getItem('scooters-params'))).toBe('{"theme":"dark"}');
});

test('the settings name the languages, and About leads to the credits, the privacy notice and the source code', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map');
  const trigger = page.getByRole('button', { name: 'Settings', exact: true });
  await trigger.click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await expect(settings).toBeVisible();
  expect(await settings.getByRole('heading', { level: 3 }).allTextContents()).toEqual(['Appearance', 'Map', 'Language', 'Units', 'About']);

  // One row for the language, which says that it is the browser's, and leads to the list of them.
  const languageRow = settings.getByRole('button', { name: 'English Automatic', exact: true });
  await languageRow.click();
  const languages = page.getByRole('dialog', { name: 'Language', exact: true });
  await expect(languages.getByRole('heading', { name: 'Language', level: 2 })).toBeFocused();
  const automatic = languages.getByRole('button', { name: 'Automatic English, the language of your browser', exact: true });
  await expect(automatic).toHaveAttribute('aria-pressed', 'true');
  await expect(automatic).toHaveAccessibleDescription('Follows your browser’s language, if you change it there.');
  const choices = languages.locator('button[aria-pressed]');
  await expect(choices.locator('[lang]')).toHaveText(['Deutsch', 'English', 'Español', 'Français', 'Íslenska', 'Italiano', 'Nederlands', 'Norsk', 'Português']);
  await expect(languages.getByRole('button', { name: 'Deutsch German', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(languages.getByRole('button', { pressed: true })).toHaveCount(1);

  // A language applies at once and the list stays; Automatic follows the browser again and keeps nothing.
  await languages.getByRole('button', { name: 'Deutsch German', exact: true }).click();
  const sprache = page.getByRole('dialog', { name: 'Sprache', exact: true });
  await expect(sprache.getByRole('button', { name: 'Deutsch', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de-CH');
  expect(await page.evaluate(() => localStorage.getItem('scooters-locale'))).toBe('de');
  await sprache.getByRole('button', { name: 'Automatisch English, die Sprache deines Browsers', exact: true }).click();
  await expect(automatic).toHaveAttribute('aria-pressed', 'true');
  await expect(languages.getByRole('button', { pressed: true })).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('scooters-locale'))).toBeNull();

  await languages.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const list = (await languages.boundingBox())!;
  for (const control of await languages.getByRole('button').all()) {
    const target = (await control.boundingBox())!;
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(target.x).toBeGreaterThanOrEqual(list.x);
    expect(target.x + target.width).toBeLessThanOrEqual(list.x + list.width);
  }
  const languagesAccessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(languagesAccessibility.violations).toEqual([]);
  await languages.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(settings).toBeVisible();
  await expect(languageRow).toBeFocused();

  // Everything can be tapped, and nothing reaches past the sheet.
  await settings.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const sheet = (await settings.boundingBox())!;
  for (const control of await settings.getByRole('button').or(settings.getByRole('link')).all()) {
    const target = (await control.boundingBox())!;
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.x).toBeGreaterThanOrEqual(sheet.x);
    expect(target.x + target.width).toBeLessThanOrEqual(sheet.x + sheet.width);
  }
  const accessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  // The sources that the footer used to list in English live in the credits. On
  // an iPhone, About leads first to the iPhone app; it is not made for the other.
  if (browserName === 'webkit') {
    await expect(settings.getByRole('link')).toHaveText([/^iPhone app\s*App Store$/, 'Privacy notice', 'Source code on GitHub']);
    const app = settings.getByRole('link', { name: 'iPhone app App Store', exact: true });
    await expect(app).toHaveAttribute('href', 'https://apps.apple.com/app/apple-store/id6823614854?pt=129628155&ct=web-map-settings&mt=8');
    await expect(app.locator('img')).toHaveJSProperty('complete', true);
    expect(await app.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(180);
  } else {
    await expect(settings.getByRole('link')).toHaveText(['Privacy notice', 'Source code on GitHub']);
  }
  await settings.getByRole('button', { name: 'Map & data credits' }).click();
  const credits = page.getByRole('dialog', { name: 'Map & data credits', exact: true });
  await expect(credits.getByRole('heading', { name: 'Map & data credits', level: 2 })).toBeFocused();
  // The map's, the search's, Switzerland's, France's and Lille's, and each country's own.
  await expect(credits.getByRole('link')).toHaveCount(9 + COUNTRY_CREDIT_LINKS.length);
  await expect(credits.getByRole('link', { name: '© OpenStreetMap contributors' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  await expect(credits.getByRole('link', { name: 'OpenFreeMap © OpenMapTiles' })).toHaveAttribute('href', 'https://openfreemap.org/');
  // The walking routes come from FOSSGIS's Valhalla, whose terms ask for both: its credit, and a way to fix the map.
  await expect(credits.getByRole('link', { name: 'Walking routes · Valhalla, FOSSGIS' })).toHaveAttribute('href', 'https://routing.openstreetmap.de/about.html');
  await expect(credits.getByRole('link', { name: 'Fix the map · OpenStreetMap' })).toHaveAttribute('href', 'https://www.openstreetmap.org/fixthemap');
  // Places across Europe come from Geoapify, whose free plan asks for its credit, and from komoot's Photon when Geoapify cannot answer.
  await expect(credits.getByRole('link', { name: 'Search · Geoapify' })).toHaveAttribute('href', 'https://www.geoapify.com/');
  await expect(credits.getByRole('link', { name: 'Search · Geoapify' })).toHaveAttribute('target', '_blank');
  await expect(credits.getByRole('link', { name: 'Search · Photon, komoot' })).toHaveAttribute('href', 'https://photon.komoot.io/');
  await expect(credits.getByRole('link', { name: 'Parking · Métropole Européenne de Lille' })).toBeVisible();
  // Kyiv's curfew area and the towns' outlines are OpenStreetMap's boundaries, whose licence asks for its credit.
  await expect(credits.getByRole('link', { name: 'CH/FR/DE/IT/BE/UK/PT/ES/SE/PL/FI/UA/US/CA/IL/NZ/AU/TR/KR: OpenStreetMap boundaries · ODbL' })).toHaveAttribute('href', 'https://opendatacommons.org/licenses/odbl/');
  for (const control of await credits.getByRole('button').or(credits.getByRole('link')).all()) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  // Its longest lines, the countries of one source without a space between them, are broken and not cut.
  expect(await credits.locator('.credits-list').evaluate(list => list.scrollWidth - list.clientWidth)).toBe(0);
  const creditsAccessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(creditsAccessibility.violations).toEqual([]);
  await credits.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(settings.getByRole('button', { name: 'Map & data credits' })).toBeFocused();

  const source = settings.getByRole('link', { name: 'Source code on GitHub' });
  await expect(source).toHaveAttribute('href', 'https://github.com/plhery/ScootRadar');
  await expect(source).toHaveAttribute('target', '_blank');

  // Escape closes the sheet and the keyboard is back where it left.
  await page.keyboard.press('Escape');
  await expect(settings).not.toBeVisible();
  await expect(trigger).toBeFocused();

  // Opened again, the settings start on their first view, and lead to the privacy notice.
  await trigger.click();
  await settings.getByRole('button', { name: 'Map & data credits' }).click();
  await credits.getByRole('button', { name: 'Done' }).click();
  await expect(credits).not.toBeVisible();
  await trigger.click();
  await expect(settings.getByRole('group', { name: 'Appearance' })).toBeVisible();
  await settings.getByRole('link', { name: 'Privacy notice' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { name: 'Privacy', exact: true })).toBeVisible();
});

test('the settings fit a small screen and scroll to their last row', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/map');
  await page.evaluate(() => localStorage.setItem('scooters-locale', 'fr'));
  await page.reload();
  await page.getByRole('button', { name: 'Réglages', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Réglages', exact: true });
  await settings.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const box = (await settings.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(568);
  // The longest labels stay inside their buttons.
  for (const button of await settings.getByRole('group', { name: 'Apparence' }).getByRole('button').all()) {
    expect(await button.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  const last = settings.getByRole('link', { name: 'Code source sur GitHub' });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(settings.getByRole('button', { name: 'Terminé' })).toBeInViewport({ ratio: 1 });

  // So do the languages, each with the name French gives it.
  await settings.getByRole('button', { name: 'Français', exact: true }).click();
  const langues = page.getByRole('dialog', { name: 'Langue', exact: true });
  await expect(langues.getByRole('button', { name: 'Nederlands Néerlandais', exact: true })).toBeVisible();
  for (const choice of await langues.locator('button[aria-pressed]').all()) {
    expect(await choice.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
});

test('the settings rise no higher than under the search bar, and scroll to what does not fit', async ({ page }) => {
  await page.goto('/map');
  const trigger = page.getByRole('button', { name: 'Settings', exact: true });
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  for (const [width, height] of [[390, 844], [375, 667], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await trigger.click();
    await settings.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
    const island = (await page.locator('.search-island').boundingBox())!;
    const sheet = (await settings.boundingBox())!;
    expect(sheet.y, `${width}×${height}`).toBeGreaterThanOrEqual(island.y + island.height + 9.5);
    await expect(settings.getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });
    const last = settings.getByRole('link', { name: 'Source code on GitHub' });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(settings).not.toBeVisible();
  }
});

test('primary controls have no WCAG A/AA accessibility violations', async ({ page }) => {
  await page.goto('/map');
  await expect(page.locator('.sheet')).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include('.sheet')
    .include('.search-island')
    .include('.fab-stack')
    .include('.map-zoom-controls')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();

  expect(results.violations).toEqual([]);
});

test('reduced motion and narrow screens retain accessible controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/map');
  const duration = await page.locator('.sheet').evaluate(element => getComputedStyle(element).transitionDuration);
  expect(duration.split(',').every(value => parseFloat(value) < 0.001)).toBe(true);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Filters', exact: true });
  const accessibility = await new AxeBuilder({ page }).include('.control-sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);
  const box = await dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  // The button at the bottom stays in view however short the screen is.
  const show = dialog.getByRole('button', { name: 'Show 3 scooters' });
  await expect(show).toBeInViewport({ ratio: 1 });
  const showBox = (await show.boundingBox())!;
  expect(showBox.y + showBox.height).toBeLessThanOrEqual(box!.y + box!.height);
  await show.click();
  await expect(dialog).not.toBeVisible();
});

test('first launch shows the map at once, a labelled Near me button and compact credits', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map');
  // No card stands between the visitor and the map.
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Find a scooter nearby')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /refresh/i })).toHaveCount(0);
  // Check the production CSS: prefix ordering must retain the standard blur
  // declaration through minification, including in Chromium.
  const dock = page.locator('.sheet');
  expect(await dock.evaluate(element => getComputedStyle(element).backdropFilter)).toContain('blur(');

  const nearMe = page.getByRole('button', { name: 'Near me', exact: true });
  await expect(nearMe).toBeVisible();
  const box = await nearMe.boundingBox();
  expect(box!.height).toBe(52);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390 - 12);
  // In one frame: the dock grows as its count comes in, and the button rises with its top.
  const gap = await dock.evaluate((sheet, button) => sheet.getBoundingClientRect().top - button!.getBoundingClientRect().bottom,
    await nearMe.elementHandle());
  expect(gap).toBeGreaterThan(0);
  expect(await page.evaluate(() => localStorage.getItem('scooters-located-once'))).toBeNull();

  await expect(page.getByRole('link', { name: '© OpenStreetMap', exact: true })).toBeVisible();
  const credits = page.getByRole('region', { name: 'Map & data credits' });
  await expect(credits).toBeHidden();
  const creditBox = await page.locator('.map-attribution').boundingBox();
  expect(creditBox!.x + creditBox!.width).toBeLessThan(box!.x);
  expect(creditBox!.height).toBeLessThanOrEqual(34);
  expect(creditBox!.width).toBeLessThan(180);
  const accessibility = await new AxeBuilder({ page }).include('.fab-stack').include('.map-attribution').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  const infoButton = page.getByRole('button', { name: 'Map & data credits' });
  // The capsule is small, but what can be pressed around its link and its button is 44 px high.
  const pressedAt = (x: number, y: number) => page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest('a, button')?.textContent?.trim() || document.elementFromPoint(x, y)?.closest('a, button')?.getAttribute('aria-label'),
    [x, y],
  );
  const info = centre((await infoButton.boundingBox())!);
  expect(await pressedAt(info.x, info.y - 21)).toBe('Map & data credits');
  expect(await pressedAt(info.x, info.y + 21)).toBe('Map & data credits');
  expect(await pressedAt(info.x + 21, info.y)).toBe('Map & data credits');
  const link = centre((await page.getByRole('link', { name: '© OpenStreetMap', exact: true }).boundingBox())!);
  expect(await pressedAt(link.x, link.y - 21)).toBe('© OpenStreetMap');
  expect(await pressedAt(link.x, link.y + 21)).toBe('© OpenStreetMap');
  await infoButton.click();
  await expect(credits).toBeVisible();
  await expect(credits.getByRole('link', { name: 'Search · Geoapify' })).toBeVisible();
  await expect(credits.getByRole('link', { name: 'Parking · Métropole Européenne de Lille' })).toBeVisible();
  // No line of it is wider than the panel, which would hide its end and make the panel move sideways.
  expect(await credits.evaluate(panel => panel.scrollWidth - panel.clientWidth)).toBe(0);
  const expandedAccessibility = await new AxeBuilder({ page }).include('#map-credits').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(expandedAccessibility.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(credits).toBeHidden();
  await expect(infoButton).toBeFocused();
});

test('locating once zooms to the street, turns Near me into the icon button and is remembered', async ({ page }) => {
  await page.goto('/map');
  await allowLocationWithCompass(page, 'granted');
  await pressNearMe(page);
  await expect(page.getByRole('img', { name: 'Your live location' })).toBeVisible();
  // About 350 m across on a phone, as on iOS.
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '17');
  // The icon alone from now on, under the name the location help uses for it.
  const locate = page.getByRole('button', { name: 'Near me', exact: true });
  await expect(locate).toBeEnabled();
  await expect(locate).toHaveClass(/\bfab\b/);
  await expect(page.locator('.near-me')).toHaveCount(0);
  const box = await locate.boundingBox();
  expect(box!.width).toBe(46);
  expect(box!.height).toBe(46);
  // Only the fact is kept, never the position.
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('47.37');
  expect(await page.evaluate(() => localStorage.getItem('scooters-located-once'))).toBe('1');
  expect(new URL(page.url()).search).not.toContain('47.37');

  await page.reload();
  await expect(locate).toBeVisible();
  await expect(locate).toHaveClass(/\bfab\b/);
  await expect(page.locator('.near-me')).toHaveCount(0);
});

test('locates by itself when location is already granted, without a tap', async ({ page }) => {
  await page.addInitScript(() => {
    const position = {
      coords: { latitude: 47.3769, longitude: 8.5417, accuracy: 5,
        altitude: null, altitudeAccuracy: null, heading: null, speed: 0, toJSON: () => ({}) },
      timestamp: Date.now(), toJSON: () => ({}),
    };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) => queueMicrotask(() => success(position)),
        watchPosition: (success: PositionCallback) => { queueMicrotask(() => success(position)); return 1; },
        clearWatch: () => {},
      },
    });
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: async () => ({ state: 'granted' }) },
    });
  });
  await page.goto('/map');
  await expect(page.getByRole('img', { name: 'Your live location' })).toBeVisible();
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '17');
  await expect(page.locator('.fab')).toBeEnabled();
  await expect(page.locator('.fab')).toHaveAccessibleName('Near me');
});

test('a visitor who has not granted location is never located without a tap', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: () => { document.documentElement.dataset.locateRequested = 'true'; },
        watchPosition: () => 1,
        clearWatch: () => {},
      },
    });
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: async () => ({ state: 'prompt' }) },
    });
  });
  await page.goto('/map');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Near me', exact: true })).toBeEnabled();
  await expect(page.locator('html')).not.toHaveAttribute('data-locate-requested', 'true');
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '8');
});

test('zoom buttons and the compass show only where they are needed', async ({ page }) => {
  await page.goto('/map');
  const zoom = page.locator('.map-zoom-controls');
  const compass = page.locator('.map-compass');
  await expect(page.locator('.cluster-marker')).toHaveCount(1);
  if (await coarsePointer(page)) {
    // Touch: pinch to zoom, and a compass only while the map is turned.
    await expect(zoom).toBeHidden();
    await expect(compass).toBeHidden();
    await rotateWithTwoFingers(page);
    await expect(page.getByRole('button', { name: 'Reset map to north' })).toBeVisible();
    await expect(zoom).toBeHidden();
    return;
  }
  await expect(zoom).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reset map to north' })).toBeVisible();
  // A small window on its side keeps the compass and drops the zoom buttons.
  await page.setViewportSize({ width: 800, height: 480 });
  await expect(zoom).toBeHidden();
  await expect(compass).toBeVisible();
  await page.setViewportSize({ width: 800, height: 600 });
  await expect(zoom).toBeVisible();
  await page.setViewportSize({ width: 1000, height: 480 });
  await expect(zoom).toBeVisible();
});

test('publishes a standalone privacy notice', async ({ page }) => {
  // The notice is a light page whatever the appearance of the app or of the system.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/privacy');

  await expect(page.getByRole('heading', { name: 'Privacy' })).toBeVisible();
  await expect(page.getByText(/has no user accounts/)).toBeVisible();
  await expect(page.getByText('in the iOS and Android apps under Settings › About › Privacy')).toBeVisible();
  expect(await page.evaluate(() => ({
    controls: getComputedStyle(document.documentElement).colorScheme,
    page: getComputedStyle(document.body).backgroundColor,
    bars: [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map(meta => meta.content),
  }))).toEqual({ controls: 'normal', page: 'rgb(245, 244, 241)', bars: ['#f5f4f1'] });
});

test('publishes an accessibility page for the apps on the App Store, accessible itself', async ({ page }) => {
  await page.goto('/accessibility');

  await expect(page.getByRole('heading', { level: 1, name: 'Accessibility' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Works today', 'Also in the app', 'Still working on', 'Known gaps', 'On the website', 'Report a problem']);
  await expect(page.getByRole('link', { name: 'hello@scootradar.com' })).toHaveAttribute('href', 'mailto:hello@scootradar.com');
  const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);
});

test('compass rotates the map, preserves marker interaction and resets north', async ({ page }) => {
  await page.goto('/map');
  await focusFixtureArea(page);
  await zoomTo(page, 16);
  // By class: a compass that is hidden has no role to find it by.
  const compass = page.locator('.map-compass');
  const touch = await coarsePointer(page);
  if (touch) {
    // On a touch screen the compass appears with the rotation it can undo.
    await expect(compass).toBeHidden();
    await rotateWithTwoFingers(page);
    await expect(compass).toHaveAttribute('data-bearing', '45');
    await expect(page.getByRole('button', { name: 'Reset map to north' })).toBeVisible();
  } else {
    await expect(compass).toBeVisible();
    await compass.focus();
    for (let step = 1; step <= 3; step++) {
      await compass.press('ArrowRight');
      await expect(compass).toHaveAttribute('data-bearing', String(step * 15));
    }
  }
  const mapPane = page.locator('.leaflet-rotate-pane');
  expect(await mapPane.evaluate(element => getComputedStyle(element).transform)).not.toBe('none');
  await zoomTo(page, 17);
  await expect(compass).toHaveAttribute('data-bearing', '45');
  // These fixtures share the same parking spot; isolate one provider so an
  // overlapping scooter cannot intercept the click after rotation.
  await page.getByRole('button', { name: 'Bird, 1. Shown.', exact: true }).click();
  await page.getByRole('button', { name: 'Bird scooter', exact: true }).click();
  await expect(page.locator('.dock-card')).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include('.map-navigation').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);
  await compass.click();
  await expect(compass).toHaveAttribute('data-bearing', '0');
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '17');
  await expect(page.locator('.dock-card')).toBeVisible();
  if (touch) await expect(compass).toBeHidden();
  else await expect(compass).toBeVisible();

  // The open search has the map to itself.
  await page.getByRole('button', { name: 'Search city or address' }).click();
  await expect(page.getByRole('combobox', { name: 'City or address' })).toBeVisible();
  await expect(compass).toBeHidden();
});

test('compass honors reduced motion and takes the short route across north', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/map');
  const compass = page.locator('.map-compass');
  await expect(compass).toBeEnabled();
  if (await coarsePointer(page)) {
    // Hidden at north on a touch screen, so the rotation comes from two fingers
    // and the reset from a tap; neither animates.
    await rotateWithTwoFingers(page);
    await expect(compass).toHaveAttribute('data-bearing', '45');
    await compass.press('ArrowRight');
    await expect(compass).toHaveAttribute('data-bearing', '60');
    await compass.press('Enter');
    await expect(compass).toHaveAttribute('data-bearing', '0');
    await expect(compass).toBeHidden();
    return;
  }
  await compass.press('ArrowLeft');
  await expect(compass).toHaveAttribute('data-bearing', '345');
  await compass.press('Enter');
  await expect(compass).toHaveAttribute('data-bearing', '0');
});

test('phone direction follows compass readings and stays aligned on a rotated map', async ({ page }) => {
  const response = await page.goto('/map');
  expect(response?.headers()['permissions-policy']).toContain('magnetometer=(self)');
  await allowLocationWithCompass(page, 'granted');
  await pressNearMe(page);
  const dot = page.getByRole('img', { name: 'Your live location' });
  const beam = page.locator('.user-heading-beam');
  await expect(dot).toBeVisible();
  await expect(beam).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-compass-requested', 'true');
  const originalDot = await dot.elementHandle();
  // A phone emits a stream as it turns; permission and GPS resolve separately.
  await expect.poll(async () => {
    await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('deviceorientation'), {
      absolute: false, alpha: 20, beta: 0, gamma: 0, webkitCompassHeading: 90, webkitCompassAccuracy: 5,
    })));
    return beam.isVisible();
  }).toBe(true);
  await expect(beam).toHaveAttribute('data-heading', '90');
  await expect(beam).toHaveAttribute('data-screen-heading', '90');
  const compass = page.locator('.map-compass');
  if (await coarsePointer(page)) {
    await rotateWithTwoFingers(page);
    await expect(compass).toHaveAttribute('data-bearing', '45');
    await expect(beam).toHaveAttribute('data-screen-heading', '135');
  } else {
    await compass.press('ArrowRight');
    await expect(compass).toHaveAttribute('data-bearing', '15');
    await expect(beam).toHaveAttribute('data-screen-heading', '105');
  }
  await compass.click();
  await expect(beam).toHaveAttribute('data-screen-heading', '90');
  await page.evaluate(() => {
    Object.defineProperty(screen.orientation, 'angle', { configurable: true, value: 90 });
    screen.orientation.dispatchEvent(new Event('change'));
  });
  await expect(beam).toHaveAttribute('data-heading', '180');
  await page.evaluate(() => {
    Object.defineProperty(screen.orientation, 'angle', { configurable: true, value: 0 });
    window.dispatchEvent(Object.assign(new Event('deviceorientationabsolute'), { absolute: true, alpha: 180, beta: 0, gamma: 0 }));
    window.dispatchEvent(Object.assign(new Event('deviceorientation'), { absolute: false, alpha: 0, beta: 0, gamma: 0 }));
  });
  await expect(beam).toHaveAttribute('data-heading', '180');
  expect(await originalDot?.evaluate(element => element.isConnected)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const duration = await beam.evaluate(element => getComputedStyle(element).transitionDuration);
  expect(duration.split(',').every(value => parseFloat(value) < 0.001)).toBe(true);
});

test('denying motion permission keeps location usable without inventing a direction', async ({ page }) => {
  await page.goto('/map');
  await allowLocationWithCompass(page, 'denied');
  await pressNearMe(page);
  await expect(page.getByRole('img', { name: 'Your live location' })).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-compass-requested', 'true');
  // No message about it: the direction is simply not drawn.
  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('deviceorientation'), {
    absolute: false, alpha: 20, beta: 0, gamma: 0, webkitCompassHeading: 90, webkitCompassAccuracy: 5,
  })));
  await expect(page.locator('.user-heading-beam')).toBeHidden();
  await expect(page.getByText(/motion access/i)).toHaveCount(0);
  await expect(page.locator('.map-notices')).toBeEmpty();
  await expect(page.locator('.fab')).toBeEnabled();
});

test('two-finger rotation updates the compass and can be reset', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch rotation is exercised on mobile WebKit.');
  await page.goto('/map');
  const compass = page.locator('.map-compass');
  await expect(compass).toBeEnabled();
  await expect(compass).toBeHidden();
  await rotateWithTwoFingers(page);
  await expect(compass).toHaveAttribute('data-bearing', '45');
  await expect(page.getByRole('button', { name: 'Reset map to north' })).toBeVisible();
  await compass.click();
  await expect(compass).toHaveAttribute('data-bearing', '0');
  await expect(compass).toBeHidden();
});

test('parking bays appear at street zoom, open one selection at a time and follow provider filters', async ({ page }) => {
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse, clusters: [], providers: { dott: 1 },
      // The scooter stands some 150 m from the bay, so that neither marker covers the other.
      vehicles: [{ ...scooterResponse.vehicles[1], provider: 'dott', vehicle_id: 'dott-1', lat: 45.7511, lng: 4.8512 }],
      parking: [{ id: 'dott:bay', provider: 'dott', name: 'Place test', lat: 45.75, lng: 4.85, mandatory: true }],
      meta: { ...scooterResponse.meta, mode: 'vehicles', totalVehicles: 1, zoom },
    }) });
  });
  await page.goto('/map?origin=45.75,4.85');
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '16');
  const marker = page.getByRole('button', { name: 'Dott parking: Place test', exact: true });
  await expect(marker).toBeVisible();
  // The sign is small; what can be pressed around it is not.
  const sign = (await marker.boundingBox())!;
  expect(Math.min(sign.width, sign.height)).toBeGreaterThanOrEqual(44);
  // Bays are not scooters.
  await expect(page.locator('.sheet-count')).toHaveText(/^1\s*scooter on this map$/);

  await marker.click();
  const card = page.locator('.dock-card');
  await expect(card.getByRole('heading', { name: 'Dott parking bay' })).toBeVisible();
  // No origin, so no walking time: the name of the bay alone.
  await expect(card.locator('.card-title p')).toHaveText('Place test');
  await expect(card.getByText('You must park in a bay in this zone.')).toBeVisible();
  // Directions is the one button of a bay, in the app's blue; it draws the walk on the map (e2e/walk.e2e.ts).
  await expect(card.getByRole('link')).toHaveCount(0);
  await expect(card.locator('.card-actions').getByRole('button')).toHaveText(['Directions']);
  await expect(card.getByRole('button', { name: 'Directions', exact: true })).toHaveClass(/card-action-primary/);
  await expect(card.getByText('Check the Dott app before you end your ride.')).toBeVisible();
  if (await desktopLayout(page)) {
    // On a desktop the card is beside the bay, and the dock keeps the count.
    await expect(page.getByRole('dialog', { name: 'Dott parking bay' })).toBeVisible();
    await expect(page.locator('.sheet-count')).toHaveText(/^1\s*scooter on this map$/);
  } else {
    // The card takes the dock.
    await expect(page.locator('.sheet-count')).toHaveCount(0);
  }
  // Leaflet's own popup is not used, and the bay is marked on the map.
  await expect(page.locator('.leaflet-popup')).toHaveCount(0);
  await expect(marker.locator('.parking-marker')).toHaveClass(/parking-marker-selected/);
  const accessibility = await new AxeBuilder({ page }).include(await cardSurface(page)).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  // A scooter takes the bay's place, and the bay the scooter's.
  await page.getByRole('button', { name: 'Dott scooter', exact: true }).click();
  await expect(card.getByRole('heading', { name: 'Dott', exact: true })).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Dott parking bay' })).toHaveCount(0);
  await expect(marker.locator('.parking-marker')).not.toHaveClass(/parking-marker-selected/);
  await expect(page.locator('.scooter-marker-selected')).toHaveCount(1);
  await marker.click();
  await expect(card.getByRole('heading', { name: 'Dott parking bay' })).toBeVisible();
  await expect(page.locator('.scooter-marker-selected')).toHaveCount(0);

  await card.getByRole('button', { name: 'Close parking details' }).click();
  await expect(card).toHaveCount(0);
  await expect(marker.locator('.parking-marker')).not.toHaveClass(/parking-marker-selected/);
  await expect(page.locator('.sheet-count')).toHaveText(/^1\s*scooter on this map$/);

  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
  await filters.getByRole('button', { name: /Dott/ }).click();
  await expect(marker).toHaveCount(0);
  await filters.getByRole('button', { name: /Dott/ }).click();
  await filters.getByRole('button', { name: 'Show 1 scooter' }).click();
  await expect(filters).not.toBeVisible();
  await expect(marker).toBeVisible();
  await zoomTo(page, 15);
  await expect(marker).toHaveCount(0);
});

test('names in Hebrew read right to left in the English app, at the left of their lines and apart from what follows them', async ({ page }, testInfo) => {
  const rothschild = { lat: 45.7505, lng: 4.8505, display_name: 'שדרות רוטשילד 22, 6688218 תל אביב-יפו',
    title: 'שדרות רוטשילד 22', subtitle: '6688218 תל אביב-יפו', covered: true };
  await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([rothschild]) }));
  await page.route('**/api/scooters?**', async route => {
    const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      ...scooterResponse, clusters: [], vehicles: [], providers: { dott: 0 },
      parking: [{ id: 'dott:nahalat', provider: 'dott', name: 'נחלת בנימין 105', lat: 45.75, lng: 4.85, mandatory: false }],
      meta: { ...scooterResponse.meta, mode: 'vehicles', totalVehicles: 0, zoom },
    }) });
  });
  await page.goto('/map?origin=45.75,4.85');
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '16');
  /** Its direction, and how far its text starts from the left of its box. */
  const layout = (selector: string) => page.locator(selector).first().evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return { direction: getComputedStyle(element).direction,
      indent: Math.abs(Math.round(range.getBoundingClientRect().left - element.getBoundingClientRect().left)) };
  });

  await page.getByRole('button', { name: 'Search city or address' }).click();
  await page.getByRole('combobox').fill('רוטשילד');
  const option = page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option');
  await expect(option).toHaveText('שדרות רוטשילד 226688218 תל אביב-יפו');
  expect(await layout('.place-row .place-title')).toEqual({ direction: 'rtl', indent: 0 });
  expect(await layout('.place-row .place-subtitle')).toEqual({ direction: 'rtl', indent: 0 });
  const searchShot = testInfo.outputPath('hebrew-place-in-the-search.png');
  await page.locator('.search-island').screenshot({ path: searchShot });
  await testInfo.attach('hebrew place in the search', { path: searchShot, contentType: 'image/png' });
  await option.click();
  expect(await layout('.bar-copy strong')).toEqual({ direction: 'rtl', indent: 0 });

  await page.getByRole('button', { name: /^Dott parking: .*נחלת בנימין 105/ }).click();
  const where = page.locator('.dock-card .card-title p');
  await expect(where).toHaveText(/^נחלת בנימין 105 · ≈1 min walk from ⁨שדרות רוטשילד 22⁩$/);
  const name = where.locator('[dir="auto"]');
  expect(await name.evaluate(element => getComputedStyle(element).direction)).toBe('rtl');
  // The name first, at the left, and the walk after it: on its right, or on the next line.
  const [line, nameBox, walkBox] = await Promise.all([where.boundingBox(), name.boundingBox(), where.locator('.bay-walk').boundingBox()]);
  expect(Math.abs(nameBox!.x - line!.x)).toBeLessThan(1);
  expect(walkBox!.x >= nameBox!.x + nameBox!.width || walkBox!.y >= nameBox!.y + nameBox!.height - 1).toBe(true);
  const cardShot = testInfo.outputPath('hebrew-parking-bay.png');
  await page.locator('.dock-card').screenshot({ path: cardShot });
  await testInfo.attach('hebrew parking bay', { path: cardShot, contentType: 'image/png' });
});

test.describe('on a desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'The desktop layout needs a wide window with a mouse.');

  test('the providers are a legend under the search bar, one row each, with the behaviour of the chips', async ({ page }) => {
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    await expect(page.locator('.sheet-count')).toHaveText(/^3\s*scooters on this map$/);
    const legend = page.getByRole('group', { name: 'Filter scooters by provider' });
    const rows = legend.getByRole('button');
    // Most scooters first, ties in catalogue order, and no "All".
    await expect(rows).toHaveCount(7);
    await expect(rows.nth(0)).toHaveAccessibleName('Bolt, 1. Shown.');
    await expect(rows.nth(1)).toHaveAccessibleName('Bird, 1. Shown.');
    await expect(rows.nth(2)).toHaveAccessibleName('Lime, 1. Shown.');
    await expect(legend.getByRole('button', { name: /^All providers/ })).toHaveCount(0);

    // One under the other, all in view without scrolling sideways.
    const boxes = await rows.evaluateAll(list => list.map(row => row.getBoundingClientRect().toJSON() as Box));
    for (const [index, box] of boxes.entries()) {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBe(boxes[0].x);
      if (index > 0) expect(box.y).toBeGreaterThanOrEqual(boxes[index - 1].y + boxes[index - 1].height);
    }
    expect(await legend.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await expect(rows.last()).toBeInViewport({ ratio: 1 });
    // The legend ends the dock: the place kept after it for a hint is empty and takes no room.
    expect(await legend.evaluate(element => getComputedStyle(element).marginBottom)).toBe('-8px');
    expect((await page.locator('.dock-hint-status').boundingBox())!.height).toBe(0);
    // Under the search bar, in the same corner.
    const bar = (await page.locator('.search-island').boundingBox())!;
    const dock = (await page.locator('.sheet').boundingBox())!;
    expect(dock.x).toBe(bar.x);
    expect(dock.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    const accessibility = await new AxeBuilder({ page }).include('.sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(accessibility.violations).toEqual([]);

    // The first click shows that provider alone, the second everything again.
    await rows.nth(2).click();
    await expect(page.locator('.scooter-marker')).toHaveCount(1);
    await expect(rows.nth(0)).toHaveAccessibleName('Bolt, 1. Hidden.');
    await expect(rows.nth(0).locator('.legend-check svg')).toHaveCount(0);
    await expect(rows.nth(2).locator('.legend-check svg')).toHaveCount(1);
    await page.getByRole('button', { name: 'Lime, 1. Shown.', exact: true }).click();
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAccessibleName('Bolt, 1. Shown.');
  });

  test('the card of a scooter opens beside its marker, stays beside it and closes with Escape', async ({ page }) => {
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    // The fixtures share one spot; isolate Lime so that its marker takes the click.
    await page.getByRole('button', { name: 'Lime, 1. Shown.', exact: true }).click();
    const marker = page.getByRole('button', { name: /^Lime scooter/ });
    await marker.click();

    const card = page.getByRole('dialog', { name: 'Lime scooter' });
    await expect(card).toHaveAttribute('data-placed', 'true');
    await expect(card.getByRole('heading', { name: 'Lime' })).toBeVisible();
    await expect(card.getByRole('link', { name: 'Open in Lime' })).toBeVisible();
    // The dock keeps the count and the providers.
    await expect(page.locator('.sheet-count')).toHaveText(/^1\s*scooter on this map$/);
    await expect(page.getByRole('group', { name: 'Filter scooters by provider' })).toBeVisible();
    await expect(page.locator('.sheet .dock-card')).toHaveCount(0);

    // From the centre of the marker to the nearer edge of the card, and how far the arrow is from the marker's height.
    const beside = async () => {
      const [target, box, arrow] = await Promise.all([
        marker.boundingBox(), card.boundingBox(), card.locator('.marker-popover-arrow').boundingBox(),
      ]);
      const at = centre(target!);
      return {
        right: Math.round(box!.x - at.x),
        left: Math.round(at.x - (box!.x + box!.width)),
        arrow: Math.abs(Math.round(centre(arrow!).y - at.y)) <= 1,
      };
    };
    await expect(card).toHaveAttribute('data-side', 'right');
    await expect.poll(beside).toMatchObject({ right: 31, arrow: true });

    // The focus moves into the card, and back to the marker when Escape closes it.
    await expect(card).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
    await expect(marker).toBeFocused();
    await expect(page.locator('.scooter-marker-selected')).toHaveCount(0);

    // Another ride length leaves the focus on its list; Escape closes the card from there too.
    await marker.click();
    const length = card.getByRole('combobox', { name: /^Ride estimate/ });
    await length.selectOption('20');
    await length.focus();
    await expect(card.getByText(/for 20 min/)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
    await expect(marker).toBeFocused();
    await page.evaluate(() => localStorage.removeItem('scooters-ride-minutes'));

    // Dragged towards the right edge, the marker takes its card along, and the card changes sides.
    await marker.click();
    await expect.poll(beside).toMatchObject({ right: 31, arrow: true });
    await page.mouse.move(640, 620);
    await page.mouse.down();
    await page.mouse.move(930, 620, { steps: 12 });
    // Held before it is released, as a deliberate drag without a fling.
    await page.waitForTimeout(180);
    await page.mouse.up();
    await expect(card).toHaveAttribute('data-side', 'left');
    await expect.poll(beside).toMatchObject({ left: 31, arrow: true });
    const viewport = page.viewportSize()!;
    const box = (await card.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);

    // Zooming moves the marker on the screen; the card ends up beside it again.
    await page.keyboard.press('+');
    await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '17');
    await expect(card).toBeVisible();
    await expect.poll(async () => {
      const gap = await beside();
      return gap.arrow && (gap.left === 31 || gap.right === 31);
    }).toBe(true);
    const accessibility = await new AxeBuilder({ page }).include('.marker-popover').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(accessibility.violations).toEqual([]);

    await card.getByRole('button', { name: 'Close scooter details' }).click();
    await expect(card).toHaveCount(0);
  });

  test('a scooter under the pointer says who runs it, how charged it is and how far the walk is', async ({ page }) => {
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    await page.getByRole('button', { name: 'Bird, 1. Shown.', exact: true }).click();
    // Once there is a location the marker's name also says how far it is.
    const bird = page.getByRole('button', { name: /^Bird scooter/ });
    const tip = page.locator('.map-tip');
    await expect(tip).toBeHidden();
    // The map's own tip takes the place of the browser's.
    await expect(bird).not.toHaveAttribute('title');

    // Without a location there is no walk to tell.
    await bird.hover();
    await expect(tip).toHaveText('Bird · 64%');
    // Just above the light, which is small inside what can be pressed, and never in the way of the pointer.
    const target = (await bird.locator('.scooter-marker').boundingBox())!;
    const shown = (await tip.boundingBox())!;
    expect(Math.abs(centre(shown).x - centre(target).x)).toBeLessThanOrEqual(1);
    expect(shown.y + shown.height).toBeLessThanOrEqual(target.y);
    expect(shown.y + shown.height).toBeGreaterThan(target.y - 14);
    expect(await tip.evaluate(element => getComputedStyle(element).pointerEvents)).toBe('none');
    await page.mouse.move(640, 620);
    await expect(tip).toBeHidden();

    // With a location the walk is part of it.
    await allowLocationWithCompass(page, 'granted');
    await page.keyboard.press('l');
    await expect(page.locator('.leaflet-container')).toHaveAttribute('data-zoom', '17');
    await bird.hover();
    await expect(tip).toHaveText('Bird · 64% · 1 min');
    await page.mouse.move(640, 620);
    await expect(tip).toBeHidden();

    // The keyboard gets the same as the pointer.
    await bird.focus();
    await expect(tip).toHaveText('Bird · 64% · 1 min');
    // The card of the selected scooter says all of it.
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Bird scooter' })).toBeVisible();
    await expect(tip).toBeHidden();
    await bird.hover();
    await expect(tip).toBeHidden();
  });

  test('the keys listed in the corner search, locate, zoom and close', async ({ page }) => {
    await page.goto('/map');
    await allowLocationWithCompass(page, 'granted');
    const map = page.locator('.leaflet-container');
    await expect(map).toHaveAttribute('data-zoom', '8');
    await expect(page.locator('.key-hints li')).toHaveText(['/Search', 'LNear me', '+ −Zoom', 'EscClose']);
    // The strip has the bottom left corner; the credits and the locate button share the right one.
    const hints = (await page.locator('.key-hints').boundingBox())!;
    const credits = (await page.locator('.map-attribution').boundingBox())!;
    const locate = (await page.locator('.fab-stack').boundingBox())!;
    expect(hints.x).toBe(24);
    expect(overlap(hints, credits)).toBe(false);
    expect(overlap(credits, locate)).toBe(false);
    expect(credits.x + credits.width).toBeLessThanOrEqual(locate.x);
    const accessibility = await new AxeBuilder({ page })
      .include('.key-hints').include('.map-corner').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(accessibility.violations).toEqual([]);

    await page.keyboard.press('+');
    await expect(map).toHaveAttribute('data-zoom', '9');
    await page.keyboard.press('-');
    await expect(map).toHaveAttribute('data-zoom', '8');

    // "/" opens the search on its field, and the character stays out of it.
    await page.keyboard.press('/');
    const field = page.getByRole('combobox', { name: 'City or address' });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('');
    // In a field the keys are letters.
    await page.keyboard.type('l+');
    await expect(field).toHaveValue('l+');
    await expect(map).toHaveAttribute('data-zoom', '8');
    await page.keyboard.press('Escape');
    await expect(field).toHaveCount(0);

    await page.keyboard.press('l');
    await expect(map).toHaveAttribute('data-zoom', '17');
    await expect(page.locator('.user-location-marker')).toBeVisible();

    // Escape closes a sheet first and leaves the card under it open.
    await page.getByRole('button', { name: 'Lime, 1. Shown.', exact: true }).click();
    await page.getByRole('button', { name: /^Lime scooter/ }).click();
    const card = page.getByRole('dialog', { name: 'Lime scooter' });
    await expect(card).toBeVisible();
    await page.getByRole('button', { name: 'Filters active', exact: true }).click();
    const filters = page.getByRole('dialog', { name: 'Filters', exact: true });
    await expect(filters).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(filters).not.toBeVisible();
    await expect(card).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
  });

  test('a window made narrower takes the card into the dock, and gives it back when it is wide again', async ({ page }) => {
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    await page.getByRole('button', { name: 'Bird, 1. Shown.', exact: true }).click();
    const bird = page.getByRole('button', { name: 'Bird scooter', exact: true });
    await bird.click();
    const popover = page.getByRole('dialog', { name: 'Bird scooter' });
    await expect(popover.getByRole('heading', { name: 'Bird' })).toBeVisible();
    await expect(bird).not.toHaveAttribute('title');

    // Under 900 px the layout is the phone's: the card in the dock, chips with "All", no keys.
    await page.setViewportSize({ width: 800, height: 720 });
    await expect(popover).toHaveCount(0);
    await expect(page.locator('.sheet .dock-card').getByRole('heading', { name: 'Bird' })).toBeVisible();
    await expect(page.locator('.sheet-count')).toHaveCount(0);
    await expect(page.locator('.key-hints')).toHaveCount(0);
    await expect(bird).toHaveAttribute('title', 'Bird scooter');
    // Zoomed in to 200 % a desktop has this layout too: of the keys Escape still closes the card.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'All providers, 3. Show all.' })).toBeVisible();

    await bird.click();
    await expect(page.locator('.sheet .dock-card')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(popover).toHaveAttribute('data-placed', 'true');
    await expect(page.locator('.sheet .dock-card')).toHaveCount(0);
    await expect(page.locator('.sheet-count')).toHaveText(/^1\s*scooter on this map$/);
    await expect(page.locator('.key-hints')).toBeVisible();
  });

  test('what went wrong is said beside the search bar, clear of the dock', async ({ page }) => {
    await page.goto('/map');
    await expect(page.locator('.cluster-marker')).toHaveCount(1);
    await page.getByRole('button', { name: 'Near me', exact: true }).click();
    const notice = page.locator('.map-notices');
    await expect(notice.getByText('Location is off')).toBeVisible();

    const box = (await notice.boundingBox())!;
    expect(overlap(box, (await page.locator('.search-island').boundingBox())!)).toBe(false);
    expect(overlap(box, (await page.locator('.sheet').boundingBox())!)).toBe(false);
    expect(overlap(box, (await page.locator('.map-navigation').boundingBox())!)).toBe(false);
  });
});

test.describe('on a wide touch screen', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('a tablet keeps the dock at the bottom with its chips and its card', async ({ page }) => {
    await page.goto('/map?origin=47.3769,8.5417');
    test.skip(!await coarsePointer(page), 'This browser reports a mouse even with a touch screen.');
    expect(await desktopLayout(page)).toBe(false);
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    await expect(page.locator('.key-hints')).toHaveCount(0);

    const chips = page.getByRole('group', { name: 'Filter scooters by provider' });
    await expect(chips.getByRole('button', { name: 'All providers, 3. Show all.' })).toBeVisible();
    const dock = (await page.locator('.sheet').boundingBox())!;
    expect(dock.y + dock.height).toBeGreaterThan(768 - 60);

    await page.getByRole('button', { name: 'Bird, 1. Shown.', exact: true }).click();
    await page.getByRole('button', { name: 'Bird scooter', exact: true }).click();
    await expect(page.locator('.sheet .dock-card').getByRole('heading', { name: 'Bird' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.sheet-count')).toHaveCount(0);
  });
});

test.describe('on a small phone, or one held on its side', () => {
  const pick = async (page: Page, name: 'Bird' | 'Lime') => {
    // The three scooters stand on one spot: one provider alone leaves one marker to press.
    await page.getByRole('button', { name: `${name}, 1. Shown.`, exact: true }).click();
    const marker = page.getByRole('button', { name: `${name} scooter`, exact: true });
    // Zürich's zones' legend stands over it on so narrow a screen: it is pressed as a key would.
    await marker.press('Enter');
    await expect(page.locator('.sheet .dock-card').getByRole('heading', { name })).toBeVisible();
    return marker;
  };
  /** The two buttons of a card: how high each is, and whether one is under the other. */
  const buttons = async (card: ReturnType<Page['locator']>, second: string) => {
    const [directions, open] = [
      // Directions is a button that draws the walk; the app's own is a link.
      (await card.getByRole('button', { name: 'Directions', exact: true }).boundingBox())!,
      (await card.getByRole('link', { name: second }).boundingBox())!,
    ];
    return {
      heights: [Math.round(directions.height), Math.round(open.height)],
      stacked: Math.abs(open.y - directions.y) >= Math.min(directions.height, open.height),
    };
  };
  /** The room between the bottom of a marker and the top of the dock; negative when the dock covers it. */
  const roomAboveDock = async (page: Page, marker: ReturnType<Page['locator']>) => {
    const [scooter, dock] = [(await marker.boundingBox())!, (await page.locator('.sheet').boundingBox())!];
    return Math.round(dock.y - (scooter.y + scooter.height));
  };

  test('a scooter picked just above the dock moves clear of the card that opens over it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // The scooters stand some 380 m south of the middle of the map: just above the dock.
    await page.goto('/map?origin=47.38036,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    const before = (await page.getByRole('button', { name: 'Bird scooter', exact: true }).boundingBox())!;
    expect(before.y + before.height).toBeLessThan((await page.locator('.sheet').boundingBox())!.y);

    // The card is taller than the dock was and would cover the scooter: the map moves up by what is needed.
    const marker = await pick(page, 'Bird');
    await expect.poll(async () => (await marker.boundingBox())!.y).toBeLessThan(before.y - 20);
    await expect.poll(() => roomAboveDock(page, marker)).toBeGreaterThanOrEqual(0);
    await expect(page.locator('.scooter-marker-selected')).toHaveCount(1);
  });

  test('a scooter that its card does not cover stays where it is', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    const marker = await pick(page, 'Bird');
    const before = (await marker.boundingBox())!;
    // Longer than the dock takes to settle and the map to move.
    await page.waitForTimeout(900);
    expect((await marker.boundingBox())!.y).toBe(before.y);
  });

  test('a card opened from the keyboard takes the focus, and hands it back to its scooter when it closes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    await page.getByRole('button', { name: 'Bird, 1. Shown.', exact: true }).click();
    const marker = page.getByRole('button', { name: 'Bird scooter', exact: true });
    await marker.focus();
    await page.keyboard.press('Enter');
    // The dock is the far end of the page from the markers: the card is named and gets the focus.
    const card = page.getByRole('group', { name: 'Bird scooter', exact: true });
    await expect(card).toBeFocused();
    await expect(card.getByRole('heading', { name: 'Bird' })).toBeVisible();

    await card.getByRole('button', { name: 'Close scooter details' }).focus();
    await page.keyboard.press('Enter');
    await expect(card).toHaveCount(0);
    await expect(marker).toBeFocused();
  });

  test('a phone on its side shows a card whole, keeps its scooter in view and gives the open search the corner of the credits', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    const marker = await pick(page, 'Lime');
    const card = page.locator('.sheet .dock-card');
    await expect(card.getByRole('link', { name: 'Open in Lime' })).toBeVisible();

    // Nothing of the card is left to scroll to, down to its buttons.
    const content = page.locator('.sheet-content');
    await expect.poll(() => content.evaluate(element => element.scrollHeight - element.clientHeight)).toBe(0);
    const actions = card.locator('.card-actions');
    await expect.poll(async () => { const box = (await actions.boundingBox())!; return box.y + box.height; }).toBeLessThan(390);
    expect(overlap((await page.locator('.sheet').boundingBox())!, (await page.locator('.search-island').boundingBox())!)).toBe(false);
    // The scooter stood in the middle of the map, where the card now is.
    await expect.poll(() => roomAboveDock(page, marker)).toBeGreaterThanOrEqual(0);

    const credits = page.locator('.map-attribution');
    await expect(credits).toBeVisible();
    await page.getByRole('button', { name: 'Search city or address' }).click();
    await expect(page.getByRole('combobox')).toBeFocused();
    await expect(credits).toBeHidden();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(credits).toBeVisible();
  });

  test('a searched place that the visitor dragged under the dock is left there when a card closes', async ({ page }) => {
    // Some 550 m south of the scooters, so that they stay well above the dock and the card.
    await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([
      { lat: 47.37195, lng: 8.5417, display_name: 'Bürkliplatz', title: 'Bürkliplatz', subtitle: 'Zürich ZH', covered: true },
    ]) }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/map');
    await page.getByRole('button', { name: 'Search city or address' }).click();
    await page.getByRole('combobox').fill('Bürkliplatz');
    await expect(page.getByRole('option', { name: /^Bürkliplatz/ })).toBeVisible();
    await page.getByRole('combobox').press('Enter');
    const pin = page.getByRole('img', { name: 'Searched address: Bürkliplatz, Zürich ZH' });
    await expect(pin).toBeVisible();
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    await page.getByRole('button', { name: 'Bird, 1. Shown.', exact: true }).click();
    const marker = page.getByRole('button', { name: /^Bird scooter/ });
    await expect(marker).toBeVisible();

    // The visitor moves the map: the pin ends up behind the dock.
    const dock = page.locator('.sheet');
    const [place, sheet] = [(await pin.boundingBox())!, (await dock.boundingBox())!];
    const distance = Math.round(sheet.y + 24 - place.y);
    await page.mouse.move(120, 300);
    await page.mouse.down();
    await page.mouse.move(120, 300 + distance, { steps: 12 });
    // Held still before letting go, so that the map does not glide on.
    await page.waitForTimeout(250);
    await page.mouse.up();
    await expect.poll(async () => (await pin.boundingBox())!.y).toBeGreaterThan(sheet.y);
    // Once the map has come to rest.
    await page.waitForTimeout(600);
    const before = (await marker.boundingBox())!;
    expect(before.y + before.height).toBeLessThan(sheet.y - 230);

    // A card opens and closes; its scooter is far above it. The map stays where the visitor left it.
    await marker.click();
    await expect(page.locator('.sheet .dock-card').getByRole('heading', { name: 'Bird' })).toBeVisible();
    await page.waitForTimeout(700);
    expect((await marker.boundingBox())!.y).toBe(before.y);
    await page.getByRole('button', { name: 'Close scooter details' }).click();
    await expect(page.locator('.sheet .dock-card')).toHaveCount(0);
    // Longer than the dock takes to settle and the map to move.
    await page.waitForTimeout(900);
    expect((await marker.boundingBox())!.y).toBe(before.y);
    expect((await pin.boundingBox())!.y).toBeGreaterThan((await dock.boundingBox())!.y);
  });

  test('a phone on its side shows Near me as its icon alone, clear of the location card and the credits', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/map');
    // The longest of the four labels.
    await page.evaluate(() => localStorage.setItem('scooters-locale', 'de'));
    await page.reload();
    const nearMe = page.getByRole('button', { name: 'In meiner Nähe', exact: true });
    await expect(nearMe).toBeVisible();
    // Still the filled button of a device that has not located yet, with its name; only the label is left out.
    await expect(nearMe).toHaveClass(/near-me/);
    await expect(page.locator('.near-me-label')).toBeHidden();
    // Once it has come in: it is a hair smaller while it does.
    await expect.poll(async () => {
      const size = (await nearMe.boundingBox())!;
      return [Math.round(size.width), Math.round(size.height)];
    }).toEqual([52, 52]);

    // Location is refused here: the card that says so is not under the button, and neither are the credits.
    await nearMe.click();
    const card = page.locator('.location-card');
    await expect(card).toBeVisible();
    await expect(nearMe).toBeEnabled();
    await expect.poll(async () => {
      const button = (await nearMe.boundingBox())!;
      return overlap(button, (await card.boundingBox())!) || overlap(button, (await page.locator('.map-attribution').boundingBox())!);
    }).toBe(false);

    // Held upright again, the label is back.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.near-me-label')).toBeVisible();
    await expect(nearMe).toHaveText('In meiner Nähe');
  });

  test('a window zoomed to 200 % keeps the compass and Near me clear of each other, with a card open and without', async ({ page }) => {
    // A laptop's window of 1280 by 800, as the page sees it at 200 %.
    await page.setViewportSize({ width: 640, height: 400 });
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
    // A touch screen has a compass only while the map is turned.
    if (coarse) await rotateWithTwoFingers(page);
    const compass = page.locator('.map-compass');
    const nearMe = page.locator('.fab-stack button');
    await expect(compass).toBeVisible();
    await expect(nearMe).toBeVisible();
    const apart = async () => !overlap((await compass.boundingBox())!, (await nearMe.boundingBox())!)
      && !overlap((await compass.boundingBox())!, (await page.locator('.search-island').boundingBox())!)
      && !overlap((await compass.boundingBox())!, (await page.locator('.sheet').boundingBox())!);
    await expect.poll(apart).toBe(true);

    await page.locator('.scooter-marker-wrap').first().press('Enter');
    await expect(page.locator('.sheet .dock-card')).toBeVisible();
    // Once the card has come up, and the button with it: just under the search bar, where the compass was.
    await expect.poll(async () => (await nearMe.boundingBox())!.y).toBeLessThan(100);
    await expect.poll(apart).toBe(true);
  });

  test('a narrow phone keeps the two buttons of a card on one line each, and the search field is 44 px high', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/map?origin=47.3769,8.5417');
    await expect(page.locator('.scooter-marker')).toHaveCount(3);
    await pick(page, 'Lime');
    const card = page.locator('.sheet .dock-card');
    // Once the card has arrived: both at their one-line height, side by side.
    await expect.poll(() => buttons(card, 'Open in Lime')).toEqual({ heights: [48, 48], stacked: false });

    await page.getByRole('button', { name: /^Search city or address/ }).click();
    expect((await page.getByRole('combobox').boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });

  test('two labels that do not fit side by side go one under the other', async ({ page }) => {
    await page.route('**/api/scooters?**', async route => {
      const zoom = Number(new URL(route.request().url()).searchParams.get('zoom'));
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
        ...scooterResponse, clusters: [], providers: { publibike: 1 },
        vehicles: [{
          ...scooterResponse.vehicles[0], provider: 'publibike', vehicle_id: 'publibike-1',
          rental_uris: { ios: 'https://www.publibike.ch/ride', android: 'https://www.publibike.ch/ride', web: 'https://www.publibike.ch/ride' },
        }],
        meta: { ...scooterResponse.meta, mode: 'vehicles', totalVehicles: 1, zoom },
      }) });
    });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/map?origin=47.3769,8.5417');
    await page.locator('.scooter-marker-wrap').press('Enter');
    const card = page.locator('.sheet .dock-card');
    // "Open in PubliBike / Velospot" is wider than what 320 px leave beside "Directions".
    const open = card.getByRole('link', { name: 'Open in PubliBike / Velospot' });
    await expect(open).toBeVisible();
    await expect.poll(() => buttons(card, 'Open in PubliBike / Velospot')).toEqual({ heights: [48, 48], stacked: true });
    const widths = [(await open.boundingBox())!.width, (await card.getByRole('button', { name: 'Directions', exact: true }).boundingBox())!.width];
    expect(Math.abs(widths[0] - widths[1])).toBeLessThan(2);
    // The card is still shown whole.
    expect(await page.locator('.sheet-content').evaluate(element => element.scrollHeight - element.clientHeight)).toBe(0);
  });

  test('on a narrow phone the credits make way for a long Near me, and a searched place stays in view above the card', async ({ page }) => {
    await page.route('**/api/geocode', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([
      { lat: 46.7741, lng: 8.1558, display_name: 'Lungern, OW', title: 'Lungern', subtitle: 'OW', covered: false },
    ]) }));
    await page.route('**/api/scooters?**', async route => {
      const url = new URL(route.request().url());
      // Nothing around Lungern; the fixtures everywhere else.
      if (Number(url.searchParams.get('north')) > 47) return route.fallback();
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
        ...scooterResponse, vehicles: [], clusters: [], providers: {},
        meta: { ...scooterResponse.meta, totalVehicles: 0, zoom: Number(url.searchParams.get('zoom')) },
      }) });
    });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/map');
    await page.evaluate(() => localStorage.setItem('scooters-locale', 'de'));
    await page.reload();

    // "In meiner Nähe" leaves no room beside it on 320 px.
    const nearMe = page.getByRole('button', { name: 'In meiner Nähe', exact: true });
    const credits = page.locator('.map-attribution');
    await expect(nearMe).toBeVisible();
    await expect(credits).toBeVisible();
    const boxes = async () => ({
      nearMe: (await nearMe.boundingBox())!, credits: (await credits.boundingBox())!, dock: (await page.locator('.sheet').boundingBox())!,
    });
    // Once the dock has its height: the credits are above the button, not under it.
    await expect.poll(async () => {
      const now = await boxes();
      return now.credits.y + now.credits.height <= now.nearMe.y && now.nearMe.y + now.nearMe.height <= now.dock.y;
    }).toBe(true);

    await page.getByRole('button', { name: 'Stadt oder Adresse suchen' }).click();
    const input = page.getByRole('combobox');
    await input.fill('Lungern');
    await expect(page.getByRole('option', { name: /^Lungern/ })).toBeVisible();
    await input.press('Enter');
    await expect(page.locator('.sheet').getByRole('heading', { name: 'Hier gibt es noch keine Scooter-Daten' })).toBeVisible();
    // The card that says so is tall: the place it is about is not left under it or under the controls on it.
    const pin = page.getByRole('img', { name: 'Gesuchte Adresse: Lungern, OW' });
    await expect.poll(async () => {
      const [place, around] = [(await pin.boundingBox())!, await boxes()];
      return Object.values(around).some(box => overlap(place, box));
    }).toBe(false);
    const place = (await pin.boundingBox())!;
    expect(place.y).toBeGreaterThan((await page.locator('.search-island').boundingBox())!.y);
  });
});
