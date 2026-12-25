import type { AppLocale, Dictionary } from '@/lib/i18n';
import { inLatinAmerica, LATIN_AMERICAN_SPANISH_REGIONS } from '@/lib/latinAmericanSpanish';
import de from './de.json';
import es from './es.json';
import fr from './fr.json';
import is from './is.json';
import it from './it.json';
import nb from './nb.json';
import nl from './nl.json';
import pt from './pt.json';

// The page of the map is built in English, and its frame is on a slow phone's screen 2.5 seconds before the app is there
// to write it in the visitor's language. Its three sentences are few enough for the page to bring them in every one.
// Only the server reads this file, whole as it is with the languages'.

/** The sentences the frame shows, each with the element it stands at the end of. */
export const FRAME_SENTENCES = [
  ['.bar-placeholder', 'bar.empty'],
  ['.sheet-count', 'dock.finding'],
  ['.zone-legend-note', 'zones.zoomIn'],
] as const;

const written = (sentences: Dictionary) => FRAME_SENTENCES.map(([, key]) => sentences[key]);
const languages: Record<Exclude<AppLocale, 'en'>, Dictionary> = { de, fr, it, nl, nb, pt, es, is };
const WORDS = {
  ...Object.fromEntries(Object.entries(languages).map(([locale, sentences]) => [locale, written(sentences)])),
  'es-419': written(es).map(inLatinAmerica),
};

/**
 * Runs once the frame is parsed, before the app: writes its sentences in the visitor's language, which the script at the
 * start of the page has found (firstLanguage.ts), and in Latin America's Spanish where i18n.tsx writes it. The app starts
 * in English, as the page is built, and leaves these as they are (suppressHydrationWarning) until it has the language
 * itself. Written as text because it is not part of any bundle; the test keeps it in step with the app, and the Worker
 * gives it the nonce of the response like every other script of the page.
 */
export const FRAME_WORDS_SCRIPT = `(function () {
  try {
    var locale = window.scooterLanguage.locale;
    if (!locale) return;
    if (locale === 'es') {
      var asked = (navigator.languages.length ? navigator.languages : [navigator.language]).map(function (tag) { return new Intl.Locale(tag); });
      var region = /^(?:de|fr|it|nl|nb|no|nn|pt|es|is|en)$/.test(asked[0].language)
        ? (asked.filter(function (tag) { return tag.language === 'es' && tag.region; })[0] || {}).region
        : asked[0].region || asked[0].maximize().region;
      if (${JSON.stringify([...LATIN_AMERICAN_SPANISH_REGIONS].join(' '))}.split(' ').indexOf(region) >= 0) locale = 'es-419';
    }
    var words = ${JSON.stringify(WORDS)}[locale];
    ${JSON.stringify(FRAME_SENTENCES.map(([place]) => place))}.forEach(function (place, index) {
      var element = document.querySelector(place);
      if (element) element.lastChild.nodeValue = words[index];
    });
  } catch (error) {}
})();`;
