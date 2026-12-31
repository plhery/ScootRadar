import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The landing page, src/app/(site)/[[...path]]/page.tsx: one page per
// language, English at the root, served by the same Worker as the map and under
// the same security policy.

/** Where each language is. */
const ADDRESS = { en: '/', de: '/de', fr: '/fr', it: '/it', nl: '/nl', nb: '/nb', pt: '/pt', es: '/es', is: '/is' };

const HEADLINES = {
  en: /^There are \d+ scooters around you\.$/,
  de: /^Um dich herum stehen \d+ E-Scooter\.$/,
  fr: /^Il y a \d+ trottinettes autour de vous\.$/,
  it: /^Ci sono \d+ monopattini intorno a te\.$/,
  nl: /^Er staan \d+ deelsteps om je heen\.$/,
  nb: /^Det står \d+ elsparkesykler rundt deg\.$/,
  pt: /^Há \d+ trotinetes à sua volta\.$/,
  es: /^Hay \d+ patinetes a tu alrededor\.$/,
  is: /^Í kringum þig (?:er \d+ rafskúta|eru \d+ rafskútur)\.$/,
};

/** What the browser refused or threw while the page was open. */
function complaints(page: Page): string[] {
  const heard: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') heard.push(message.text());
  });
  page.on('pageerror', error => heard.push(String(error)));
  return heard;
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [locale, headline] of Object.entries(HEADLINES)) {
  test(`the landing page reads in ${locale}, with its pictures and its fonts`, async ({ page }) => {
    const heard = complaints(page);
    await page.goto(ADDRESS[locale as keyof typeof ADDRESS]);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(headline);

    // Seven providers beside the phone, the nearest first.
    const cards = page.locator('.near-card');
    await expect(cards).toHaveCount(7);
    await expect(cards.first()).toContainText('Voi');
    await expect(cards.first()).toContainText('31 m');

    // The pictures further down load as they come into view.
    const pictures = page.locator('main img');
    await expect(pictures).toHaveCount(5);
    for (const picture of await pictures.all()) {
      await picture.scrollIntoViewIfNeeded();
      await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBe(780);
      await expect(picture).toHaveAttribute('src', new RegExp(`^/landing/${locale}-`));
      expect(await picture.getAttribute('alt')).not.toBe('');
    }

    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('800 40px "Red Hat Display"'))).toBe(true);
    expect(await overflow(page)).toBe(0);
    expect(heard).toEqual([]);
  });
}

test('the landing page changes language from its bar and stays where it is', async ({ page }) => {
  await page.goto('/');
  // Three seats: the page's language, the one guessed for the visitor, and Others. Where the
  // visitor is decides the second for this browser, which asks for English only.
  const languages = page.getByRole('group', { name: 'Language' });
  const seats = languages.getByRole('link');
  await expect(seats.first()).toHaveAccessibleName('English');
  await expect(seats.first()).toHaveAttribute('aria-current', 'page');
  expect(await seats.count()).toBeLessThanOrEqual(2);

  // Behind Others, every language, by its own name.
  await languages.getByRole('button', { name: 'Others' }).click();
  const list = page.locator('#languages');
  await expect(list).toBeVisible();
  const items = list.getByRole('link');
  await expect(items).toHaveCount(Object.keys(ADDRESS).length);
  for (const [locale, address] of Object.entries(ADDRESS)) {
    await expect(list.locator(`a[hreflang="${locale}"]`)).toHaveAttribute('href', address);
  }
  await expect(items.first()).toContainText('Deutsch');
  await expect(list.locator('a[hreflang="fr"]')).toContainText('French');
  await expect(list.locator('a[hreflang="en"]')).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();

  await languages.getByRole('button', { name: 'Others' }).click();
  await list.locator('a[hreflang="fr"]').click();
  await expect(page).toHaveURL(/\/fr$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINES.fr);
  const langue = page.getByRole('group', { name: 'Langue' });
  await expect(langue.getByRole('link', { name: 'Français' })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveTitle(/^Carte des trottinettes électriques en libre-service/);

  // And back to English, which is the browser's: the second seat.
  await expect(langue.getByRole('link').nth(1)).toHaveAccessibleName('English');
  await langue.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test.describe('in an Italian browser', () => {
  test.use({ locale: 'it-IT' });

  test('the second seat is the language of the browser', async ({ page }) => {
    // The page as built offers English; the Worker offers this visitor Italian instead.
    await page.goto('/fr');
    const langue = page.getByRole('group', { name: 'Langue' });
    await expect(langue.getByRole('link')).toHaveCount(2);
    await expect(langue.getByRole('link').nth(1)).toHaveAccessibleName('Italiano');
    await expect(langue.getByRole('link').nth(1)).toHaveAttribute('href', '/it');
  });

  test('the root opens in Italian, and English chosen on the site stays English', async ({ page }) => {
    await page.goto('/?utm_source=share');
    await expect(page).toHaveURL(/\/it\?utm_source=share$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINES.it);

    await page.getByRole('contentinfo').locator('a[hreflang="en"][href="/"]').click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.reload();
    await expect(page).toHaveURL(/:\d+\/$/);
  });
});

test('every language of the site is in the footer, written out', async ({ page }) => {
  await page.goto('/de');
  const footer = page.getByRole('contentinfo').getByRole('navigation', { name: 'Sprache' });
  await expect(footer.getByRole('link')).toHaveText(
    ['Deutsch', 'English', 'Español', 'Français', 'Íslenska', 'Italiano', 'Nederlands', 'Norsk', 'Português'],
  );
  await expect(footer.getByRole('link', { name: 'Deutsch' })).toHaveAttribute('aria-current', 'page');
  for (const [locale, address] of Object.entries(ADDRESS)) {
    await expect(footer.locator(`a[hreflang="${locale}"]`)).toHaveAttribute('href', address);
  }
});

test.describe('on the narrowest phone', () => {
  // A phone, with all 320 px for the page.
  test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });

  test('the name of the app stays clear of the button, in every language', async ({ page }) => {
    for (const address of Object.values(ADDRESS)) {
      await page.goto(address);
      // Measured in the app's own fonts, as the page shows once they have loaded.
      const ownFonts = await page.evaluate(async () => {
        const fonts = ['.brand', '.pill-cta'].map(selector => {
          const style = getComputedStyle(document.querySelector(selector)!);
          return `${style.fontWeight} ${style.fontSize} ${style.fontFamily.split(',')[0]}`;
        });
        await Promise.all(fonts.map(font => document.fonts.load(font)));
        return fonts.every(font => document.fonts.check(font));
      });
      expect(ownFonts, address).toBe(true);
      expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(320);
      const { space, layout } = await page.evaluate(() => {
        const name = [...document.querySelector('.brand')!.childNodes].find(node => node.nodeType === Node.TEXT_NODE)!;
        const range = document.createRange();
        range.selectNodeContents(name);
        const text = range.getBoundingClientRect();
        // Where each part of the bar is, for a failure that shows only in CI.
        const parts = [...document.querySelector('.pill')!.children].flatMap(part => {
          const box = part.getBoundingClientRect();
          return box.width ? [`${part.className} ${box.left.toFixed(1)}+${box.width.toFixed(1)}@${box.top.toFixed(0)}`] : [];
        });
        const style = getComputedStyle(document.querySelector('.brand')!);
        return {
          space: document.querySelector('.pill-cta')!.getBoundingClientRect().left - text.right,
          layout: `name ${text.left.toFixed(1)}+${text.width.toFixed(1)} in ${style.fontWeight} ${style.fontSize}; ${parts.join('; ')}`,
        };
      });
      expect(space, `${address}: ${layout}`).toBeGreaterThanOrEqual(8);
    }
  });
});

test('the landing page tells a search engine where each language is', async ({ page }) => {
  await page.goto('/de');
  const site = 'https://scootradar.com';
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${site}/de`);
  for (const [locale, address] of Object.entries({ ...ADDRESS, 'x-default': '/' })) {
    await expect(page.locator(`link[rel="alternate"][hreflang="${locale}"]`))
      .toHaveAttribute('href', new RegExp(`^${site}${address === '/' ? '/?' : address}$`));
  }

  // A shared link shows the picture of its language, which is there.
  const share = page.locator('meta[property="og:image"]');
  await expect(share).toHaveAttribute('content', `${site}/share/de.png`);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  const picture = await page.request.get('/share/de.png');
  expect(picture.headers()['content-type']).toBe('image/png');

  // What the page says in so many words, its questions as the page asks them.
  const described = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() ?? '');
  const types = described['@graph'].map((entity: { '@type': string }) => entity['@type']);
  expect(types).toEqual(['Organization', 'WebSite', 'WebApplication', 'MobileApplication', 'MobileApplication', 'FAQPage']);
  // The iPhone app, on the App Store, and the Android app, on Google Play and F-Droid.
  expect(described['@graph'][3]).toMatchObject({
    '@id': `${site}/#iphone-app`,
    installUrl: 'https://apps.apple.com/app/id6823614854',
    operatingSystem: 'iOS 26 or later',
    offers: { '@type': 'Offer', price: '0' },
  });
  expect(described['@graph'][4]).toMatchObject({
    '@id': `${site}/#android-app`,
    installUrl: 'https://play.google.com/store/apps/details?id=com.plhery.scootradar',
    sameAs: ['https://f-droid.org/packages/com.plhery.scootradar/'],
    operatingSystem: 'Android 12 or later',
    offers: { '@type': 'Offer', price: '0' },
  });
  const asked = described['@graph'][5].mainEntity.map((question: { name: string }) => question.name);
  await expect(page.locator('#faq dt')).toHaveText(asked);
  expect(asked[0]).toBe('Gibt es eine einzige App für Lime, Bolt, Bird, Voi und Dott?');
  // Free wherever it is used, so in no currency.
  expect(described['@graph'][2].offers).toEqual({ '@type': 'Offer', price: '0' });
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'de_CH');
  await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveCount(0);

  // French is written for Canada too.
  await page.goto('/fr');
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'fr_CH');
  await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute('content', 'fr_CA');

  const listed = await (await page.request.get('/sitemap.xml')).text();
  for (const address of ['/', '/de', '/fr', '/it', '/map', '/privacy', '/accessibility']) expect(listed).toContain(`<loc>${site}${address}</loc>`);
  expect(listed).not.toContain(`${site}/en`);
});

test('the landing page leads to the map, and to the map of a city', async ({ page }) => {
  await page.goto('/');
  for (const open of await page.getByRole('link', { name: 'Open the map' }).all()) {
    await expect(open).toHaveAttribute('href', '/map');
  }
  await expect(page.getByRole('link', { name: 'Open the map' })).toHaveCount(3);

  const cities = page.locator('#cities');
  await expect(cities.getByRole('heading', { level: 2 })).toHaveText(/^\d[\d'’,]*\u00a0cities\.$/);
  await expect(cities.locator('.lede')).toHaveText(/^Shared e-scooters from \d+\u00a0providers in \d+\u00a0countries\. Where no provider/);
  await expect(cities.getByRole('link', { name: 'Zürich', exact: true })).toHaveAttribute('href', /^\/map\?origin=47\.\d+,8\.\d+$/);
  await expect(cities.getByRole('link', { name: 'Roma', exact: true })).toHaveAttribute('href', /^\/map\?origin=41\.\d+,12\.\d+$/);
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Accessibility' })).toHaveAttribute('href', '/accessibility');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Android app on F-Droid' }))
    .toHaveAttribute('href', 'https://f-droid.org/packages/com.plhery.scootradar/');

  // The map is another document, with its own layout: the link loads it whole.
  await page.getByRole('link', { name: 'Open the map' }).first().click();
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator('.app-shell')).toBeVisible();
});

test('the landing page leads to the iPhone app, with its code to scan beside the first button on a computer, and to the Android app on Google Play', async ({ page, isMobile }) => {
  await page.goto('/de');
  const store = (campaign: string) => `https://apps.apple.com/app/apple-store/id6823614854?pt=129628155&ct=${campaign}&mt=8`;
  const hero = page.locator('.hero').getByRole('link', { name: 'iPhone-App laden' });
  const closing = page.locator('.closing').getByRole('link', { name: 'iPhone-App laden' });
  // Each button counted where it is.
  await expect(hero).toHaveAttribute('href', store('web-hero'));
  await expect(closing).toHaveAttribute('href', store('web-closing'));
  // A phone drawn in outline beside the words, not Apple's mark.
  await expect(hero.locator('svg rect')).toHaveCount(1);
  await expect(hero.locator('svg')).toHaveAttribute('aria-hidden', 'true');

  // The Android app's under it, both times, but not on an iPhone (this project's phone).
  const android = (section: string) => page.locator(section).getByRole('link', { name: 'Android-App laden' });
  if (isMobile) {
    await expect(page.locator('html')).toHaveAttribute('data-iphone', '');
    await expect(android('.hero')).toBeHidden();
    await expect(android('.closing')).toBeHidden();
  } else {
    await expect(android('.hero')).toBeVisible();
    // Under the iPhone app's, as wide.
    const iphoneBox = (await hero.boundingBox())!;
    const androidBox = (await android('.hero').boundingBox())!;
    expect(androidBox.y).toBeGreaterThanOrEqual(iphoneBox.y + iphoneBox.height);
    expect(androidBox.x).toBeCloseTo(iphoneBox.x, 0);
    expect(androidBox.width).toBeCloseTo(iphoneBox.width, 0);
    await expect(android('.closing')).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=com.plhery.scootradar&referrer=utm_source%3Dwebsite%26utm_medium%3Dlink%26utm_campaign%3Dweb-landing');
  }

  // A phone opens the link itself; a computer has a code for the phone to scan, which says so.
  const code = page.locator('.hero .app-qr');
  if (isMobile) {
    await expect(code).toBeHidden();
  } else {
    await expect(code).toBeVisible();
    await expect(code).toHaveText('Mit der Kamera deines iPhone scannen');
    const box = (await code.locator('svg').boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(100);
    // Browser bounding rectangles can differ by fractional pixels for a square SVG.
    expect(box.height).toBeCloseTo(box.width, 2);
    await expect(page.locator('.closing .app-qr')).toHaveCount(0);
  }

  // Safari offers the app above the page too, to open on it.
  const banner = 'meta[name="apple-itunes-app"]';
  await expect(page.locator(banner)).toHaveAttribute(
    'content',
    'app-id=6823614854, app-argument=https://scootradar.com/de, affiliate-data=pt=129628155&ct=web-banner',
  );
  await page.goto('/guides/e-scooters-zurich');
  await expect(page.locator(banner)).toHaveAttribute(
    'content',
    'app-id=6823614854, app-argument=https://scootradar.com/guides/e-scooters-zurich, affiliate-data=pt=129628155&ct=web-banner',
  );
});

test.describe('on Android', () => {
  // Playwright gives Chromium the client hints its user agent names, so this one names Android 14: Chrome's own,
  // "Android 10; K" on every phone, would be read as Android 10, which the app does not run on.
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36' });

  test('a guide and the landing page lead the visitor to the Android app, from the first paint and under the page’s policy', async ({ page }) => {
    const heard = complaints(page);
    await page.goto('/guides/e-scooters-zurich');
    // Marked by the head's script, which the Worker gives the response's nonce.
    await expect(page.locator('html')).toHaveAttribute('data-android-test', 'offer');
    const card = page.getByRole('complementary', { name: 'Get our Android app' });
    await expect(card.getByRole('link', { name: 'Install' })).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=com.plhery.scootradar&referrer=utm_source%3Dwebsite%26utm_medium%3Dlink%26utm_campaign%3Dweb-guide');
    // × hides it for a week, and says so.
    await card.getByRole('button', { name: 'Not now' }).click();
    await expect(card).toBeHidden();
    await expect(page.getByRole('status')).toContainText('Hidden for a week');

    // The landing page's button stays: it is where the iPhone app's was, with its code.
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-android-test', 'quiet');
    const hero = page.locator('.hero');
    await expect(hero.getByRole('link', { name: 'Get the iPhone app' })).toBeHidden();
    await expect(hero.locator('.app-qr')).toBeHidden();
    await expect(hero.getByRole('link', { name: 'Get the Android app' })).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=com.plhery.scootradar&referrer=utm_source%3Dwebsite%26utm_medium%3Dlink%26utm_campaign%3Dweb-landing');
    expect(heard).toEqual([]);
  });
});

test.describe('on an Android the app does not install on', () => {
  // Android 11, below the app's minSdk 31: Playwright gives Chromium the client hints this names, and WebKit none,
  // so one reads the version from the hints and the other from the user agent, as Firefox on Android gives it.
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 11; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36' });

  test('the landing page offers neither app, only the map', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-older-android', '');
    for (const section of ['.hero', '.closing']) {
      const actions = page.locator(section).locator('.cta-row');
      await expect(actions.getByRole('link', { name: 'Get the Android app' }), section).toBeHidden();
      await expect(actions.getByRole('link', { name: 'Get the iPhone app' }), section).toBeHidden();
      await expect(actions.locator('.app-qr'), section).toBeHidden();
      await expect(actions.getByRole('link', { name: 'Open the map' }), section).toBeVisible();
      await expect(actions.getByRole('link', { name: 'Open the map' }), section).toHaveAttribute('href', '/map');
    }
  });
});

test('the landing page says it is open source under its first button, with a link to the code', async ({ page }) => {
  await page.goto('/fr');
  const code = 'https://github.com/plhery/ScootRadar';
  const note = page.locator('.hero .note');
  await expect(note).toHaveText('Gratuit. Sans compte, sans pub. Open source.');
  await expect(note.getByRole('link', { name: 'Open source' })).toHaveAttribute('href', code);
  // The mark of GitHub is beside the words, not one of them.
  await expect(note.locator('svg')).toHaveAttribute('aria-hidden', 'true');

  // And where the page ends: in its last note, and in the footer as before.
  await expect(page.locator('.closing').getByRole('link', { name: 'open source' })).toHaveAttribute('href', code);
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Code source sur GitHub' })).toHaveAttribute('href', code);
});

test('the last line of the landing page names what else its maker makes, in its language', async ({ page }) => {
  await page.goto('/fr');
  const maker = page.getByRole('contentinfo').locator('.maker');
  await expect(maker).toHaveText('Par le créateur de X Horoscope, d’UnfollowMonkey et du suivi de colis Peek.');
  // Each site at its page in French, and the maker on X.
  for (const [name, address] of Object.entries({
    créateur: 'https://x.com/plhery',
    'X Horoscope': 'https://x-horoscope.com/fr/x',
    UnfollowMonkey: 'https://unfollow-monkey.com/fr',
    'suivi de colis Peek': 'https://peektracker.com/fr',
  })) {
    await expect(maker.getByRole('link', { name, exact: true })).toHaveAttribute('href', address);
  }
  // Plain links, which tell each site the visit came from here.
  for (const link of await maker.getByRole('link').all()) await expect(link).not.toHaveAttribute('rel');

  // In Spanish, each site at its Spanish page; in Norwegian, which none of them
  // is written in, at its English page.
  for (const [path, addresses] of Object.entries({
    '/es': ['https://x.com/plhery', 'https://x-horoscope.com/es/x', 'https://unfollow-monkey.com/es', 'https://peektracker.com/es'],
    '/nb': ['https://x.com/plhery', 'https://x-horoscope.com/en/x', 'https://unfollow-monkey.com/en', 'https://peektracker.com'],
  })) {
    await page.goto(path);
    const links = page.locator('.maker a');
    await expect(links, path).toHaveCount(addresses.length);
    for (const [index, address] of addresses.entries()) await expect(links.nth(index), path).toHaveAttribute('href', address);
  }

  await page.goto('/');
  await expect(page.locator('.maker')).toHaveText('By the maker of X Horoscope, UnfollowMonkey and the Peek parcel tracker.');
  await expect(page.locator('.maker').getByRole('link', { name: 'Peek parcel tracker' })).toHaveAttribute('href', 'https://peektracker.com');
  // Above it, the guides of the language, and the list of them last.
  const guides = page.getByRole('contentinfo').getByRole('navigation', { name: 'Guides' }).getByRole('link');
  await expect(guides.last()).toHaveText('All guides');
  await expect(guides.last()).toHaveAttribute('href', '/guides');
});

test('a link to the map from when it was at the root still opens the map', async ({ page, request }) => {
  // The Worker answers before any page is rendered, and keeps what the link carries.
  const moved = await request.get('/?origin=47.3769,8.5417&theme=dark', { maxRedirects: 0 });
  expect(moved.status()).toBe(308);
  expect(new URL(moved.headers().location).pathname + new URL(moved.headers().location).search)
    .toBe('/map?origin=47.3769,8.5417&theme=dark');

  await page.goto('/?theme=dark');
  await expect(page).toHaveURL(/\/map\?theme=dark$/);
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'dark');

  // What the map does not read is no reason to leave the landing page.
  const kept = await request.get('/?utm_source=share', { maxRedirects: 0 });
  expect(kept.status()).toBe(200);
});

test('an app installed while the root was the map opens on the map', async ({ page }) => {
  // What tells an installed app from a visitor, on Android and on iOS.
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true });
  });
  await page.goto('/');
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator('.app-shell')).toBeVisible();

  // The Worker sends the root of a browser in another language to its landing page: the app opens there.
  await page.goto('/de');
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator('.app-shell')).toBeVisible();

  // The guides never were the map.
  await page.goto('/guides');
  await expect(page).toHaveURL(/\/guides$/);
});

test('English has one address', async ({ request }) => {
  const second = await request.get('/en', { maxRedirects: 0 });
  expect(second.status()).toBe(308);
  expect(new URL(second.headers().location, 'http://site').pathname).toBe('/');
});

test('the landing page is accessible, and its targets are big enough for a finger', async ({ page }) => {
  // At rest: further down, a figure is dim until it has scrolled into view.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(accessibility.violations).toEqual([]);

  for (const link of await page.locator('.pill a:visible, .btn:visible, .note a, .footer a').all()) {
    const box = (await link.boundingBox())!;
    expect(box.height, await link.innerText()).toBeGreaterThanOrEqual(38);
  }
});

/** What the scroll moves, as it is drawn now. */
const drawn = (page: Page) => page.evaluate(() => {
  const style = (selector: string, pseudo?: string) => getComputedStyle(document.querySelector(selector)!, pseudo);
  const offset = (value: string) => (value === 'none' ? 0 : parseFloat(value));
  return {
    // How far along its track the range filter is set, from 0 ("any") to 1 (30 km).
    reach: Math.round((document.querySelector('.reach-fill')!.getBoundingClientRect().width
      / document.querySelector('.reach-track')!.getBoundingClientRect().width) * 100) / 100,
    title: style('.know .title').backgroundPositionX,
    titleInk: style('.know .title').webkitTextFillColor,
    lastWords: style('.closing .display').backgroundPositionX,
    cells: [...document.querySelectorAll('.cell')].map(cell => getComputedStyle(cell).opacity),
    tiles: [...document.querySelectorAll('.tiles li')].map(tile => getComputedStyle(tile).opacity),
    phones: [...document.querySelectorAll('.cell-shot .phone, .cities-phone')].map(phone => offset(getComputedStyle(phone).translate.split(' ')[1] ?? 'none')),
    figures: [...document.querySelectorAll('.cell .figure')].map(figure => getComputedStyle(figure).opacity),
    bar: style('.pill').backgroundColor,
  };
});

test('what follows the scroll starts unlit and ends as the page is at rest', async ({ page }) => {
  await page.goto('/');
  test.skip(!(await page.evaluate(() => CSS.supports('animation-timeline: view()'))), 'this browser has no scroll timelines');

  // At the top nothing further down has happened yet.
  const before = await drawn(page);
  expect(before.reach).toBe(0);
  expect(before.title).toBe('100%');
  expect(before.tiles).toEqual(Array(6).fill('0'));
  expect(Number(before.figures[0])).toBeLessThan(0.3);

  // Each has its own stretch of the page. All of it is over at the bottom, the
  // last words included, which have the least page left under them.
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await expect.poll(async () => (await drawn(page)).lastWords).toBe('0%');
  const after = await drawn(page);
  // A third of the way, at "10 km+".
  expect(after.reach).toBe(0.33);
  expect(after.title).toBe('0%');
  expect(after.cells).toEqual(after.cells.map(() => '1'));
  expect(after.tiles).toEqual(Array(6).fill('1'));
  expect(after.phones).toEqual(after.phones.map(() => 0));
  expect(after.figures).toEqual(after.figures.map(() => '1'));
  if (page.viewportSize()!.width >= 760) {
    // The bar is glass once the page has moved under it.
    const clear = /[/,] 0\)$/;
    expect(before.bar).toMatch(clear);
    expect(after.bar).not.toMatch(clear);
  }
});

test('without motion the landing page is at rest from the start', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const still = await drawn(page);
  // The filter is drawn set; the titles are lit; nothing waits for the scroll.
  expect(still.reach).toBe(0.33);
  expect(still.titleInk).toBe('rgb(244, 245, 247)');
  expect(still.cells).toEqual(still.cells.map(() => '1'));
  expect(still.tiles).toEqual(Array(6).fill('1'));
  expect(still.figures).toEqual(still.figures.map(() => '1'));
  expect(still.phones).toEqual(still.phones.map(() => 0));
});

test('the landing page has no page for a language it does not speak', async ({ page }) => {
  expect((await page.goto('/sv'))?.status()).toBe(404);
  expect((await page.goto('/de/zurich'))?.status()).toBe(404);
  expect((await page.goto('/en/zurich'))?.status()).toBe(404);
});

test.describe('an address that leads nowhere', () => {
  const TITLES = {
    en: 'This page doesn’t exist',
    de: 'Diese Seite gibt es nicht',
    fr: 'Cette page n’existe pas',
    it: 'Questa pagina non esiste',
    nl: 'Deze pagina bestaat niet',
    nb: 'Denne siden finnes ikke',
    pt: 'Esta página não existe',
    es: 'Esta página no existe',
    is: 'Þessi síða er ekki til',
  };

  for (const [locale, title] of Object.entries(TITLES)) {
    test(`says so in ${locale}, and leads to the map and the guides`, async ({ page }) => {
      const heard = complaints(page);
      const answer = await page.goto(locale === 'en' ? '/zurich' : `/${locale}/zurich`);
      expect(answer?.status()).toBe(404);
      // The page is whole before its script, and stays as it is once React has taken it over.
      await page.waitForLoadState('networkidle');
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(page.locator('article:visible')).toHaveAttribute('lang', locale);
      await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', 'noindex');

      const links = await page.getByRole('link').evaluateAll(all => all.map(link => link.getAttribute('href')!));
      expect(links).toHaveLength(3);
      expect(links.slice(0, 2)).toEqual(['/map', '/map']);
      expect((await page.request.get(links[2])).status(), links[2]).toBe(200);

      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
      expect(await overflow(page)).toBe(0);
      // The browser reports the 404 itself.
      expect(heard.filter(message => !message.includes('status of 404'))).toEqual([]);
    });
  }

  test('answers in the browser’s language where the address names none', async ({ request }) => {
    const asked = async (address: string, language: string) => {
      const answer = await request.get(address, { headers: { 'Accept-Language': language } });
      expect(answer.status(), address).toBe(404);
      const html = await answer.text();
      expect(html).toContain('<meta name="robots" content="noindex"');
      const shown = [...html.matchAll(/<article[^>]*>/g)].map(([tag]) => tag).filter(tag => !/\shidden/.test(tag));
      expect(shown).toHaveLength(1);
      return [html.match(/<html[^>]*\slang="(\w+)"/)?.[1], shown[0].match(/\slang="(\w+)"/)?.[1]];
    };
    expect(await asked('/nowhere', 'nn-NO,no;q=0.9,en;q=0.8')).toEqual(['nb', 'nb']);
    expect(await asked('/guides/nowhere', 'sv,is;q=0.5')).toEqual(['is', 'is']);
    expect(await asked('/fr/nulle-part', 'de')).toEqual(['fr', 'fr']);
    expect(await asked('/nowhere', 'sv')).toEqual(['en', 'en']);
  });
});

test.describe('before any script runs', () => {
  test.use({ javaScriptEnabled: false });

  test('the landing page is already whole', async ({ page }) => {
    await page.goto('/de');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINES.de);
    await expect(page.locator('.near-card')).toHaveCount(7);
    await expect(page.locator('.stage-phone img')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Karte öffnen' }).first()).toHaveAttribute('href', '/map');
  });
});
