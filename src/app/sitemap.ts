import type { MetadataRoute } from 'next';
import { GUIDES, guidePath, guidesIn, guidesPath, translationsOf } from '@/lib/guides';
import { DEFAULT_LANDING_LOCALE, LANDING_LOCALES, landingPath } from '@/lib/landingCopy';
import { MAP_PATH } from '@/lib/mapAddress';
import { SITE_URL as SITE } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const address = (path: string) => new URL(path, SITE).href;
  // The landing page is one page per language, English at the root, and each names the others, with the
  // English one for a reader of none of them, as the pages themselves do.
  const languages = {
    ...Object.fromEntries(LANDING_LOCALES.map(locale => [locale, address(landingPath(locale))])),
    'x-default': address(landingPath(DEFAULT_LANDING_LOCALE)),
  };
  // The guides are listed in each language that has some; a guide names itself in the others it is written in.
  const listed = LANDING_LOCALES.filter(locale => guidesIn(locale).length > 0);
  const lists = {
    ...Object.fromEntries(listed.map(locale => [locale, address(guidesPath(locale))])),
    'x-default': address(guidesPath(DEFAULT_LANDING_LOCALE)),
  };
  const lastUpdate = (locale: (typeof LANDING_LOCALES)[number]) =>
    new Date(guidesIn(locale).map(guide => guide.updated).sort().at(-1)!);

  return [
    // The landing pages have no date: their texts change with no day of theirs, and their towns with the catalog. They
    // said 12 October 2026, the day of their figures, after texts of 22 December.
    ...LANDING_LOCALES.map(locale => ({
      url: address(landingPath(locale)),
      changeFrequency: 'monthly' as const,
      priority: locale === DEFAULT_LANDING_LOCALE ? 1 : 0.8,
      alternates: { languages },
    })),
    // Neither has the map a date: what it shows is live.
    {
      url: `${SITE}${MAP_PATH}`,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    ...listed.map(locale => ({
      url: address(guidesPath(locale)),
      lastModified: lastUpdate(locale),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
      alternates: { languages: lists },
    })),
    ...GUIDES.map(guide => {
      const translations = translationsOf(guide);
      const english = translations.find(translation => translation.locale === DEFAULT_LANDING_LOCALE);
      return {
        url: address(guidePath(guide)),
        lastModified: new Date(guide.updated),
        changeFrequency: 'monthly' as const,
        priority: 0.7,
        ...(translations.length > 1 && {
          alternates: {
            languages: {
              ...Object.fromEntries(translations.map(translation => [translation.locale, address(guidePath(translation))])),
              ...(english ? { 'x-default': address(guidePath(english)) } : {}),
            },
          },
        }),
      };
    }),
    {
      url: `${SITE}/privacy`,
      // The day the notice says it was last updated.
      lastModified: new Date('2026-12-25'),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE}/accessibility`,
      // The day the page says it was last updated.
      lastModified: new Date('2026-12-24'),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ];
}
