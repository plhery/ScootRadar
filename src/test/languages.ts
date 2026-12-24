import de from '@/languages/de.json';
import es from '@/languages/es.json';
import fr from '@/languages/fr.json';
import is from '@/languages/is.json';
import it from '@/languages/it.json';
import nb from '@/languages/nb.json';
import nl from '@/languages/nl.json';
import pt from '@/languages/pt.json';
import { keepSentences, type AppLocale, type Dictionary } from '@/lib/i18n';

// For a test in a language other than English: imported, it has every language's sentences here from the start. A page
// asks for its reader's as it opens (src/languages/firstLanguage.ts).

/** The sentences of every language but English, as their files have them. TypeScript checks that none is missing. */
export const LANGUAGES: Record<Exclude<AppLocale, 'en'>, Dictionary> = { de, es, fr, is, it, nb, nl, pt };

export function keepEveryLanguage(): void {
  for (const [locale, sentences] of Object.entries(LANGUAGES)) keepSentences(locale as AppLocale, sentences);
}

keepEveryLanguage();
