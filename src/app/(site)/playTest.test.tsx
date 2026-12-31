// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { track } from '@/lib/analytics';
import { FDROID_PAGE, PLAY_TEST_ATTRIBUTE, PLAY_TEST_STORAGE_KEY, playStoreUrl } from '@/lib/playTest';
import { PLAY_TEST_COPY } from '@/lib/playTestCopy';
import { OLDER_ANDROID_ATTRIBUTE, resetPlayTestViews } from '@/lib/usePlayTest';
import { FdroidLink, PlayTestButton, PlayTestCard, PlayTestSite } from './playTest';
import { watchedElements } from '@/test/intersection';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
// The invitation as it is when switched on, whatever the switch says.
vi.mock('@/lib/playTest', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/playTest')>()), PLAY_TEST_ON: true }));

const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const de = PLAY_TEST_COPY.de;
const shown = () => document.documentElement.getAttribute(PLAY_TEST_ATTRIBUTE);
const remembered = () => JSON.parse(localStorage.getItem(PLAY_TEST_STORAGE_KEY) ?? '{}');
const card = () => screen.getByRole('complementary', { name: de.title });

beforeEach(() => {
  localStorage.clear();
  resetPlayTestViews();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute(PLAY_TEST_ATTRIBUTE);
});

async function renderGuide(userAgent = ANDROID) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  render(<main><PlayTestCard copy={de} /><PlayTestSite place="guide" /></main>);
  await act(async () => {});
}

describe('a guide’s card', () => {
  it('is shown to an Android visitor, as the head’s script guessed, and counted', async () => {
    await renderGuide();
    expect(shown()).toBe('offer');
    expect(card()).toHaveTextContent('Hol dir unsere Android-AppKostenlos auf Google Play, ab Android 12.Installieren');
    expect(track).toHaveBeenCalledWith('invite_view', { place: 'guide' });
  });

  it('is taken back from a visitor the browser says is not invited', async () => {
    document.documentElement.setAttribute(PLAY_TEST_ATTRIBUTE, 'offer');
    await renderGuide(DESKTOP);
    expect(shown()).toBeNull();
    expect(track).not.toHaveBeenCalled();
  });

  it('leads to the app on Google Play, and is not offered again once followed', async () => {
    await renderGuide();
    const link = within(card()).getByRole('link', { name: 'Installieren' });
    expect(link).toHaveAttribute('href', playStoreUrl('web-guide'));
    fireEvent.click(link);
    expect(track).toHaveBeenLastCalledWith('invite_install', { place: 'guide' });
    expect(remembered()).toEqual({ followed: true });
    expect(shown()).toBe('quiet');
  });

  it('is hidden for a week by ×, which leaves “Nie mehr zeigen” in its place', async () => {
    await renderGuide();
    fireEvent.click(within(card()).getByRole('button', { name: 'Nicht jetzt' }));
    expect(shown()).toBe('quiet');
    expect(track).toHaveBeenLastCalledWith('invite_dismiss', { place: 'guide' });
    expect(screen.getByRole('status')).toHaveTextContent('Eine Woche ausgeblendetNie mehr zeigen');
    fireEvent.click(screen.getByRole('button', { name: 'Nie mehr zeigen' }));
    expect(remembered().never).toBe(true);
    expect(track).toHaveBeenLastCalledWith('invite_never', { place: 'guide' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('stays hidden for a tester who took the closed test’s three steps', async () => {
    localStorage.setItem(PLAY_TEST_STORAGE_KEY, JSON.stringify({ steps: [1, 2, 3] }));
    await renderGuide();
    expect(shown()).toBe('quiet');
    expect(track).not.toHaveBeenCalled();
  });
});

describe('the landing page’s Android button', () => {
  async function renderLanding(userAgent: string) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
    render(<main><PlayTestButton copy={PLAY_TEST_COPY.en} /><PlayTestSite place="landing" /></main>);
    await act(async () => {});
  }

  it('stays for an Android visitor who asked for no more invitations, and leads to the app on Google Play', async () => {
    localStorage.setItem(PLAY_TEST_STORAGE_KEY, JSON.stringify({ never: true }));
    await renderLanding(ANDROID);
    expect(shown()).toBe('quiet');
    expect(track).toHaveBeenCalledWith('invite_view', { place: 'landing' });
    const link = screen.getByRole('link', { name: 'Get the Android app' });
    expect(link).toHaveAttribute('href', playStoreUrl('web-landing'));
    fireEvent.click(link);
    expect(track).toHaveBeenLastCalledWith('invite_install', { place: 'landing' });
  });

  it('is beside the iPhone app’s on a computer, and counted there', async () => {
    await renderLanding(DESKTOP);
    expect(shown()).toBeNull();
    expect(track).toHaveBeenCalledWith('invite_view', { place: 'landing' });
    expect(screen.getByRole('link', { name: 'Get the Android app' })).toBeInTheDocument();
  });

  it('is not counted on an iPhone, where it gives way to the iPhone app’s', async () => {
    await renderLanding(IPHONE);
    expect(shown()).toBeNull();
    expect(track).not.toHaveBeenCalled();
  });

  // The app installs on Android 12 or later (its minSdk, 31).
  const older = () => document.documentElement.hasAttribute(OLDER_ANDROID_ATTRIBUTE);
  function hinting(platformVersion: string) {
    Object.defineProperty(navigator, 'userAgentData', {
      configurable: true,
      value: { getHighEntropyValues: async () => ({ platform: 'Android', platformVersion }) },
    });
  }
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'userAgentData');
    document.documentElement.removeAttribute(OLDER_ANDROID_ATTRIBUTE);
  });

  it('gives way on an Android older than the app installs on, as Firefox’s user agent says, and is not counted', async () => {
    await renderLanding('Mozilla/5.0 (Android 11; Mobile; rv:144.0) Gecko/144.0 Firefox/144.0');
    expect(older()).toBe(true);
    expect(track).not.toHaveBeenCalled();
  });

  it('gives way on an Android older than the app installs on, as Chrome’s client hints say behind “Android 10; K”', async () => {
    hinting('11.0.0');
    await renderLanding(ANDROID);
    expect(older()).toBe(true);
    expect(track).not.toHaveBeenCalled();
  });

  it('stays where the client hints say Android 12, and where nothing says which Android it is', async () => {
    hinting('12.0.0');
    await renderLanding(ANDROID);
    expect(older()).toBe(false);
    expect(track).toHaveBeenCalledWith('invite_view', { place: 'landing' });
    cleanup();
    resetPlayTestViews();
    vi.mocked(track).mockClear();
    Reflect.deleteProperty(navigator, 'userAgentData');
    await renderLanding(ANDROID);
    expect(older()).toBe(false);
    expect(track).toHaveBeenCalledWith('invite_view', { place: 'landing' });
  });
});

describe('the link to F-Droid in the page’s foot', () => {
  it('leads to the app in F-Droid’s catalog, counted as shown once it comes into view, and as followed', () => {
    const page = watchedElements();
    render(<FdroidLink copy={de} />);
    const link = screen.getByRole('link', { name: 'Android-App auf F-Droid' });
    expect(link).toHaveAttribute('href', FDROID_PAGE);
    page.outside();
    expect(track).not.toHaveBeenCalled();
    page.inView();
    page.inView();
    expect(vi.mocked(track).mock.calls).toEqual([['fdroid_view', { place: 'footer' }]]);
    fireEvent.click(link);
    expect(track).toHaveBeenLastCalledWith('fdroid_open', { place: 'footer' });
    // As after Google Play's link, the app is not offered again.
    expect(remembered()).toEqual({ followed: true });
  });

  it('is there in a browser that can’t say what is in view, and only its taps count', () => {
    render(<FdroidLink copy={de} />);
    fireEvent.click(screen.getByRole('link'));
    expect(vi.mocked(track).mock.calls).toEqual([['fdroid_open', { place: 'footer' }]]);
  });
});
