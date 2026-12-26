// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { LANGUAGE_FILES, firstLanguageScript, type FirstLanguage } from '@/languages/firstLanguage';
import { FRAME_SENTENCES, FRAME_WORDS_SCRIPT } from '@/languages/frameWords';
import { formatRegion } from '@/lib/formatLocale';
import { I18nProvider, SUPPORTED_LOCALES, forgetSentences, translate, translationKeys, useI18n, type LocaleChoice } from '@/lib/i18n';
import { SITE_NAME } from '@/lib/site';
import { LANGUAGES, keepEveryLanguage } from '@/test/languages';

const placeholders = (sentence: string) => (sentence.match(/\{\w+\}/g) ?? []).sort();

describe('the files of the languages', () => {
  it('are those of every language but English, each with an address', () => {
    const others = SUPPORTED_LOCALES.filter(locale => locale !== 'en').sort();
    expect(Object.keys(LANGUAGES).sort()).toEqual(others);
    expect(Object.keys(LANGUAGE_FILES).sort()).toEqual(others);
    for (const [locale, file] of Object.entries(LANGUAGE_FILES)) expect(file).toMatch(new RegExp(`/${locale}\\b.*\\.json$`));
  });

  it.each(Object.entries(LANGUAGES))('%s has the sentences English has, and no other, with something in each', (_, sentences) => {
    expect(Object.keys(sentences).sort()).toEqual(translationKeys().sort());
    expect(Object.values(sentences).filter(sentence => !sentence.trim())).toEqual([]);
  });

  it.each(Object.entries(LANGUAGES))('%s leaves room for nothing the app does not give', (_, sentences) => {
    const unknown = Object.entries(sentences).filter(([key, sentence]) => {
      const given = new Set(placeholders(translate('en', key as keyof typeof sentences)));
      return placeholders(sentence).some(name => name !== '{site}' && !given.has(name));
    });
    expect(unknown).toEqual([]);
  });

  it('are read with the name of the site in it', () => {
    expect(LANGUAGES.pt['fail.timeout']).toContain('{site}');
    expect(translate('pt', 'fail.timeout')).toBe(`O ${SITE_NAME} demorou demasiado a responder.`);
  });
});

const FILES = Object.fromEntries(Object.keys(LANGUAGE_FILES).map(locale => [locale, `/files/${locale}.json`]));

/** What the server answers for each file, by its language: its sentences unless it is told otherwise. */
let answers: Record<string, () => Promise<Response>>;
const asked = vi.fn();

function serve() {
  vi.stubGlobal('fetch', async (file: string) => {
    asked(file);
    const locale = file.match(/(\w+)\.json$/)![1];
    return answers[locale]?.() ?? Response.json(LANGUAGES[locale as keyof typeof LANGUAGES]);
  });
}

/** Opens the page in a browser of these languages, up to where its app starts. */
function openPage(languages: string[], chosen?: string) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
  if (chosen !== undefined) localStorage.setItem('scooters-locale', chosen);
  new Function(firstLanguageScript(FILES))();
  return window.scooterLanguage as FirstLanguage;
}

const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

function App() {
  const { t, locale, localeChoice, setLocale, failedChoice } = useI18n();
  const button = (choice: LocaleChoice) => <button type="button" onClick={() => setLocale(choice)}>{choice}</button>;
  return (
    <>
      <output>{`${t('set.title')} ${locale} ${localeChoice} ${failedChoice ?? '-'}`}</output>
      {button('de')}{button('fr')}{button('en')}{button('auto')}
    </>
  );
}
const start = () => render(<I18nProvider><App /></I18nProvider>);
const says = () => screen.getByRole('status').textContent;
const choose = (choice: LocaleChoice) => fireEvent.click(screen.getByRole('button', { name: choice }));

describe('the reader\'s language', () => {
  beforeEach(() => {
    forgetSentences();
    answers = {};
    asked.mockClear();
    serve();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
    delete window.scooterLanguage;
    document.documentElement.lang = '';
    keepEveryLanguage();
  });

  it.each([
    [['de-CH', 'en'], undefined],
    [['sv', 'nn-NO', 'en'], undefined],
    [['no'], undefined],
    [['en-US', 'fr'], undefined],
    [['sv'], undefined],
    [['de'], 'it'],
    [['de'], 'en'],
    [['PT-br'], 'pl'],
    [['es-MX'], ''],
    [['constructor', 'is'], undefined],
  ])('is asked for as the page opens, the same as the app then shows: a browser in %s, %s chosen', async (languages, chosen) => {
    const first = openPage(languages, chosen);
    const early = [...asked.mock.calls];
    expect(early).toHaveLength(first.locale ? 1 : 0);
    start();
    await settle(10);
    expect(says()).toContain(` ${first.locale ?? 'en'} `);
    // And nothing else was asked for.
    expect(asked.mock.calls).toEqual(early);
  });

  it('is on screen as soon as the app has started, where its sentences came first', async () => {
    openPage(['de-CH']);
    await settle();
    start();
    // The first render matches the server's.
    expect(says()).toBe('Settings en auto -');
    act(() => { vi.advanceTimersByTime(0); });
    expect(says()).toBe('Einstellungen de auto -');
    expect(document.documentElement.lang).toBe('de-CH');
  });

  it('takes the place of English once it has come, where the app started first', async () => {
    let arrive!: () => void;
    answers.de = () => new Promise(resolve => { arrive = () => resolve(Response.json(LANGUAGES.de)); });
    openPage(['de-CH']);
    start();
    await settle(500);
    expect(says()).toBe('Settings en auto -');
    expect(document.documentElement.lang).toMatch(/^en/);
    arrive();
    await settle();
    expect(says()).toBe('Einstellungen de auto -');
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('is asked for by the app as it starts, where it was lost before', async () => {
    answers.de = () => Promise.reject(new TypeError('Failed to fetch'));
    openPage(['de-CH']);
    await settle(8_000);
    delete answers.de;
    start();
    await settle();
    await settle();
    expect(says()).toBe('Einstellungen de auto -');
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it('is asked for again when it does not come, and at once when the connection is back', async () => {
    answers.de = () => Promise.reject(new TypeError('Failed to fetch'));
    openPage(['de-CH']);
    start();
    await settle();
    await settle(1_900);
    expect(asked).toHaveBeenCalledTimes(2);
    await settle(200);
    expect(asked).toHaveBeenCalledTimes(3);
    expect(says()).toBe('Settings en auto -');

    delete answers.de;
    fireEvent(window, new Event('online'));
    await settle();
    expect(says()).toBe('Einstellungen de auto -');
    await settle(300_000);
    expect(asked).toHaveBeenCalledTimes(4);
  });

  it('is not asked for without end', async () => {
    answers.de = () => Promise.resolve(new Response('', { status: 503 }));
    openPage(['de']);
    start();
    await settle();
    await settle(3_600_000);
    expect(asked).toHaveBeenCalledTimes(7);
    expect(says()).toBe('Settings en auto -');
  });

  it('chosen in the settings is on screen once it has come, and is asked for once', async () => {
    openPage(['de']);
    await settle();
    start();
    await settle();
    choose('fr');
    expect(localStorage.getItem('scooters-locale')).toBe('fr');
    await settle();
    expect(says()).toBe('Réglages fr fr -');
    choose('de');
    expect(says()).toBe('Einstellungen de de -');
    choose('fr');
    expect(says()).toBe('Réglages fr fr -');
    expect(asked.mock.calls).toEqual([['/files/de.json'], ['/files/fr.json']]);
  });

  it('chosen without a connection says that it can\'t be had, and the one before stays, for the next visit too', async () => {
    openPage(['de'], 'en');
    start();
    await settle();
    answers.fr = () => Promise.reject(new TypeError('Failed to fetch'));
    choose('fr');
    await settle();
    expect(says()).toBe('Settings en en fr');
    expect(localStorage.getItem('scooters-locale')).toBe('en');
    // Nothing goes on asking for a language nobody waits for.
    await settle(300_000);
    expect(asked).toHaveBeenCalledTimes(1);

    // Another choice takes the message away; the same one, with a connection, works.
    choose('auto');
    await settle();
    expect(says()).toBe('Einstellungen de auto -');
    delete answers.fr;
    choose('fr');
    await settle();
    expect(says()).toBe('Réglages fr fr -');
  });

  it('chosen after another that came goes back to that one when it can\'t be had, not to the first', async () => {
    openPage(['en']);
    start();
    await settle();
    choose('de');
    await settle();
    answers.fr = () => Promise.reject(new TypeError('Failed to fetch'));
    choose('fr');
    await settle();
    expect(says()).toBe('Einstellungen de de fr');
    expect(localStorage.getItem('scooters-locale')).toBe('de');
  });

  it('chosen by its name after it did not come as the page opened is asked for at once', async () => {
    answers.de = () => Promise.reject(new TypeError('Failed to fetch'));
    openPage(['de']);
    start();
    await settle();
    choose('de');
    await settle();
    expect(says()).toBe('Settings en auto de');
    delete answers.de;
    choose('de');
    await settle();
    expect(says()).toBe('Einstellungen de de -');
  });

  it('is the last one chosen, whichever comes first', async () => {
    let arrive!: () => void;
    answers.fr = () => new Promise(resolve => { arrive = () => resolve(Response.json(LANGUAGES.fr)); });
    openPage(['en']);
    start();
    await settle();
    choose('fr');
    choose('de');
    await settle();
    expect(says()).toBe('Einstellungen de de -');
    arrive();
    await settle();
    expect(says()).toBe('Einstellungen de de -');
  });

  it('chosen on a page whose release is gone from the server opens the new release in it', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    openPage(['en']);
    start();
    await settle();
    answers.fr = () => Promise.resolve(new Response('', { status: 404 }));
    choose('fr');
    await settle();
    expect(reload).toHaveBeenCalledOnce();
    expect(localStorage.getItem('scooters-locale')).toBe('fr');
  });
});

describe('the sentences of the page\'s frame, before the app starts', () => {
  const Frame = () => {
    const { t } = useI18n();
    return (
      <>
        <span className="bar-placeholder" suppressHydrationWarning>{t('bar.empty')}</span>
        <div className="sheet-count" suppressHydrationWarning><i />{t('dock.finding')}</div>
        <span className="zone-legend-note" suppressHydrationWarning>{t('zones.zoomIn')}</span>
      </>
    );
  };
  const app = <I18nProvider><Frame /></I18nProvider>;
  const frame = () => FRAME_SENTENCES.map(([place]) => document.querySelector(place)!.textContent);
  /** The page as it was built, up to where its app starts. */
  const openFrame = (languages: string[], chosen?: string) => {
    document.body.innerHTML = `<div id="page">${renderToString(app)}</div>`;
    const { locale = 'en' } = openPage(languages, chosen);
    new Function(FRAME_WORDS_SCRIPT)();
    return locale;
  };

  beforeEach(() => {
    answers = {};
    serve();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
    delete window.scooterLanguage;
    document.body.innerHTML = '';
    document.documentElement.lang = '';
    keepEveryLanguage();
  });

  it.each<[languages: string[], chosen: string | undefined]>([
    ...SUPPORTED_LOCALES.map((locale): [string[], undefined] => [[locale], undefined]),
    [['de-CH', 'en'], undefined],
    [['nn-NO'], undefined],
    [['sv', 'fr-CA'], undefined],
    [['en-US'], 'it'],
    [['de'], 'en'],
    [['sv'], undefined],
    [['es-ES'], undefined],
    [['es-MX', 'es'], undefined],
    [['es', 'en-US'], undefined],
    [['es-419'], undefined],
    [['en-US', 'es-US'], 'es'],
    [['ja', 'es-MX'], undefined],
    [['pt-BR', 'es-ES', 'es-AR'], 'es'],
    // Quechua: its likely region is Peru.
    [['qu', 'es-ES'], undefined],
    [[], undefined],
  ])('are those the app then writes: a browser in %s, %s chosen', (languages, chosen) => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-CL');
    const locale = openFrame(languages, chosen);
    const region = formatRegion(locale, languages.length ? languages : ['es-CL']);
    expect(frame()).toEqual(FRAME_SENTENCES.map(([, key]) => translate(locale, key, {}, region)));
  });

  it('stay as they are while the app starts, which has nothing to complain of', async () => {
    forgetSentences();
    vi.useFakeTimers();
    openFrame(['de-CH']);
    const german = FRAME_SENTENCES.map(([, key]) => LANGUAGES.de[key]);
    const seen: (string | null)[][] = [];
    const watch = new MutationObserver(() => seen.push(frame()));
    watch.observe(document.body, { subtree: true, childList: true, characterData: true });
    const complaints = vi.fn();
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    const root = await act(async () => hydrateRoot(document.getElementById('page')!, app, { onRecoverableError: complaints }));
    await settle(10);
    expect(frame()).toEqual(german);
    expect(seen.filter(sentences => sentences.join() !== german.join())).toEqual([]);
    expect(complaints).not.toHaveBeenCalled();
    expect(said).not.toHaveBeenCalled();
    watch.disconnect();
    await act(async () => root.unmount());
  });
});
