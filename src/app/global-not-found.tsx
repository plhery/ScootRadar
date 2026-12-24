import type { Metadata, Viewport } from 'next';
import { RELEASE_META } from '@/lib/errorReportsConfig';
import { guidesIn, guidesPath } from '@/lib/guides';
import { DEFAULT_LANDING_LOCALE, LANDING_LOCALES, linkedParts, type LandingLocale } from '@/lib/landingCopy';
import { NOT_FOUND_COPY } from '@/lib/landingNotFound';
import { MAP_PATH } from '@/lib/mapAddress';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { display, geistSans, text } from './fonts';
import './globals.css';

// The number is read alike in every language: React would write the title it was built with again over another.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `404 | ${SITE_NAME}`,
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icon-180.png', sizes: '180x180', type: 'image/png' }],
  },
};

// Light whatever the appearance of the system, as the privacy notice is.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f5f4f1',
};

function NotFoundText({ locale }: { locale: LandingLocale }) {
  const copy = NOT_FOUND_COPY[locale];
  const links: Record<string, string> = { map: MAP_PATH, guides: guidesPath(locale) };
  const sentence = `${copy.address} ${copy.map}${guidesIn(locale).length > 0 ? copy.guides : ''}.`;
  return (
    <article className="legal-content" lang={locale} data-not-found-in={locale} hidden={locale !== DEFAULT_LANDING_LOCALE}>
      {/* Anchors, not route changes: each leads to a page under another root layout. */}
      <a className="legal-back" href={MAP_PATH}>← {copy.back}</a>
      <h1>{copy.title}</h1>
      <p>
        {linkedParts(sentence).map(({ text: words, link }) => (link ? <a key={link} href={links[link]}>{words}</a> : words))}
      </p>
    </article>
  );
}

/**
 * The page of every address that leads nowhere: Next answers it with status 404 and keeps it out of search
 * engines (noindex). It is built once and holds its text in every language of the site; the Worker, worker.ts,
 * shows the visitor's and names it in the document, so that a screen reader reads it with the right voice.
 * Without the Worker it is in English.
 */
export default function GlobalNotFound() {
  return (
    <html lang={DEFAULT_LANDING_LOCALE} data-not-found="" suppressHydrationWarning>
      <head>
        {/* The commit the page is built from, as Workers Builds names it, for its error reports. */}
        {process.env.WORKERS_CI_COMMIT_SHA && <meta name={RELEASE_META} content={process.env.WORKERS_CI_COMMIT_SHA} />}
      </head>
      <body className={`${geistSans.variable} ${display.variable} ${text.variable}`}>
        <main className="legal-page">
          {LANDING_LOCALES.map(locale => <NotFoundText key={locale} locale={locale} />)}
        </main>
      </body>
    </html>
  );
}
