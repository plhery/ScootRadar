import type { AppLocale, Dictionary } from '@/lib/i18n';

// The languages of the map, each in a file of its own: a page asks for its reader's alone, where it used to carry
// all nine, 40 KB of the 50 for no one. English is in the app's code (src/lib/i18n.tsx): the page is built in it.
// Every other language has each of its sentences, by the same keys; languages.test.ts checks that.

/** The address of each language's file. It is made from what the file holds, so it is kept for good, offline too (public/sw.js). */
export const LANGUAGE_FILES: Readonly<Record<Exclude<AppLocale, 'en'>, string>> = {
  de: new URL('./de.json', import.meta.url).href,
  fr: new URL('./fr.json', import.meta.url).href,
  it: new URL('./it.json', import.meta.url).href,
  nl: new URL('./nl.json', import.meta.url).href,
  nb: new URL('./nb.json', import.meta.url).href,
  pt: new URL('./pt.json', import.meta.url).href,
  es: new URL('./es.json', import.meta.url).href,
  is: new URL('./is.json', import.meta.url).href,
};

/** What the script below leaves for I18nProvider. */
export interface FirstLanguage {
  files: Partial<Record<string, string>>;
  /** The reader's language, unless it is English, and its sentences: on their way, then here. */
  locale?: AppLocale;
  sentences?: Promise<Dictionary>;
  ready?: Dictionary;
}

declare global {
  interface Window {
    scooterLanguage?: FirstLanguage;
  }
}

/**
 * Runs at the start of the body of the map's page, before the app: asks for the reader's language while the app's code
 * is on its way, so that it is there when the app starts. The language is the one chosen in the settings, else the
 * first of the browser's that the app has, as I18nProvider has it; the test keeps the two in step. Written as text
 * because it is not part of any bundle; the Worker gives it the nonce of the response like every other script of the
 * page.
 */
export function firstLanguageScript(files: Readonly<Record<string, string>> = LANGUAGE_FILES): string {
  return `(function () {
  var files = ${JSON.stringify(files)};
  var first = window.scooterLanguage = { files: files };
  try {
    var known = function (tag) {
      var language = String(tag || '').toLowerCase().split('-')[0];
      if (language === 'no' || language === 'nn') return 'nb';
      return language === 'en' || Object.prototype.hasOwnProperty.call(files, language) ? language : null;
    };
    var locale = null;
    try { locale = known(localStorage.getItem('scooters-locale')); } catch (denied) {}
    var asked = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i = 0; !locale && i < asked.length; i++) locale = known(asked[i]);
    if (!locale || locale === 'en') return;
    first.locale = locale;
    first.sentences = fetch(files[locale]).then(function (response) {
      if (!response.ok) throw new Error('The language answered ' + response.status);
      return response.json();
    }).then(function (sentences) { return first.ready = sentences; });
    first.sentences.catch(function () {});
  } catch (error) {}
})();`;
}
