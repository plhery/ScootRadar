import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import SmartAppBanner from '@/components/SmartAppBanner';
import { CONTACT_EMAIL, MAP_SHARE_IMAGE, SITE_NAME } from '@/lib/site';

const TITLE = `Accessibility — ${SITE_NAME}`;
const DESCRIPTION =
  `Which accessibility features the ${SITE_NAME} app for iPhone and iPad supports, what comes next, and its known gaps, with what to do meanwhile.`;

// A shared link names this page, not the map: the layout's openGraph and twitter are the map's,
// and a page that sets either replaces the whole of it.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/accessibility' },
  openGraph: {
    type: 'website',
    url: '/accessibility',
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
    locale: 'en_CH',
    images: [MAP_SHARE_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: [MAP_SHARE_IMAGE],
  },
};

// Light whatever the appearance of the app, as the privacy notice is.
export const viewport: Viewport = {
  themeColor: '#f5f4f1',
};

/**
 * The App Store's Accessibility URL: what the app on the App Store, for iPhone and iPad, does
 * for each accessibility feature, by Apple's names for them. "Works today" lists exactly the
 * features declared in App Store Connect; change the two together.
 */
export default function AccessibilityPage() {
  return (
    // In English whatever language the map is shown in, which the layout sets on the whole document.
    <main className="legal-page" lang="en">
      <SmartAppBanner page="/accessibility" />
      <article className="legal-content">
        <Link className="legal-back" href="/map">← Back to {SITE_NAME}</Link>
        <h1>Accessibility</h1>
        <p>
          This page is about the {SITE_NAME} app on the App Store, for iPhone and iPad. For the website, see{' '}
          <a href="#website">below</a>.
        </p>

        <h2>Works today</h2>
        <p>The App Store lists three accessibility features for {SITE_NAME}, on iPhone and iPad:</p>
        <ul>
          <li>
            <strong>Dark Interface:</strong> Settings › Appearance › Dark keeps the whole app dark,
            and so does System when the device is in Dark Mode. The default, Automatic, follows the
            sun: light by day, dark at night.
          </li>
          <li>
            <strong>Reduced Motion:</strong> with Reduce Motion on, the map goes straight to its new
            place without zooming or sliding there: when you tap a cluster, pick a scooter, show the
            walk to it or go back to where you are.
          </li>
          <li>
            <strong>Larger Text:</strong> the app follows the text size you choose, up to the
            largest accessibility sizes. At twice the standard size and above, the zone legend stays
            between the search bar and the scooter&apos;s card, and scrolls when it doesn&apos;t fit,
            so the card stays on the screen. In Filters, providers&apos; names don&apos;t break inside
            a word. Icons grow with the text. On the map, the names and walking times grow with the
            text size up to twice their size, and the counts grow as far as their circles allow. A
            name with no room to show whole is left out rather than cut off.
          </li>
        </ul>

        <h2>Also in the app</h2>
        <p>
          These fixes help, but not yet enough for the App Store to list the feature. They came with
          version 1.4.0, except where it says the next update.
        </p>
        <ul>
          <li>
            <strong>Voice Control:</strong> the search bar, the nearest-scooter button and the price
            answer to the words they show. In the next update, the range slider in Filters answers to
            &ldquo;Range&rdquo;, the word above it.
          </li>
          <li>
            <strong>Sufficient Contrast:</strong> on a provider&apos;s colour, the selected
            scooter&apos;s name, the initials on the dots and on the card, and the parking
            &ldquo;P&rdquo; are written in white or near black, whichever reads better, at least 4.5
            to 1. The small grey text in Settings is darker.
          </li>
          <li>
            <strong>Differentiate Without Color Alone:</strong> the chosen tile in Settings shows a
            checkmark.
          </li>
        </ul>

        <h2>Still working on</h2>
        <ul>
          <li>
            <strong>VoiceOver and Voice Control:</strong> testing on a device, keeping VoiceOver on
            the search while it is open, and describing the map&apos;s zones to someone who
            can&apos;t see them.
          </li>
        </ul>

        <h2>Known gaps</h2>
        <p>
          We are keeping the map&apos;s look as it is, so these two stay for now. Here is what you can
          do meanwhile.
        </p>
        <ul>
          <li>
            <strong>Differentiate Without Color Alone:</strong> some providers&apos; dots differ only
            by colour. Lime&apos;s and Bolt&apos;s are both green, for example. Tap a dot and its card
            names the provider. Zoomed in to the street, the scooters nearest you show the
            provider&apos;s name and the minutes&apos; walk beside them. In Filters, you can turn off
            the providers you don&apos;t use.
          </li>
          <li>
            <strong>Sufficient Contrast:</strong> on the light map, the dots stand out from the map
            less than Apple asks. They stand out more on the dark map: choose Settings › Appearance ›
            Dark. On the dark map, though, the red edge of a zone where riding is forbidden stands
            out less than Apple asks; on the light map it stands out enough. The system&apos;s
            Increase Contrast setting doesn&apos;t change the dots or the zones.
          </li>
        </ul>

        {/* Only what was checked on the website, in December 2026. */}
        <h2 id="website">On the website</h2>
        <p>
          The map works with a keyboard alone: you can always see where the focus is, and Escape closes a
          card or a sheet and takes you back to where you were. A screen reader is given the number of
          scooters in view, each provider with its own count, the nearest scooter once the map knows a
          place to measure from, and the providers whose data is missing. With Reduced Motion on, nothing
          moves by itself. Zoomed in to 200%, no page has to be scrolled sideways. We checked this in
          Chrome, but have not yet listened to it with a screen reader.
        </p>

        <h2 id="contact">Report a problem</h2>
        <p>
          {CONTACT_EMAIL && <>Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.{' '}</>}Tell us which
          device and which screen, and the feature you use, such as VoiceOver or Larger Text.
        </p>

        <p>Last updated 24 December 2026</p>
      </article>
    </main>
  );
}
