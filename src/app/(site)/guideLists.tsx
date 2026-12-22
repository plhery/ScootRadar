'use client';

import type { GuideLink } from '@/lib/guides';

// The lists of a language's guides, on every page of the site. A page carries its content a second time,
// as the data React takes the page over with. A server component's list is in that data element by element,
// which takes more than the list itself, and /guides had each guide there three times. These lists cost it
// their words alone, and once for all the lists of the page, which are given the same array (guideLinks):
// React sends an object it has already sent as a reference to it.

/** The guides in the footer: list items, for the list of all of them to be added last. */
export function FooterGuides({ guides }: { guides: readonly GuideLink[] }) {
  return guides.map(([href, name]) => <li key={href}><a href={href}>{name}</a></li>);
}

/** The guides with what each is about, but for the one being read. */
export function GuideList({ guides, descriptions, except }: {
  guides: readonly GuideLink[];
  /** What each guide is about, in the order of the guides. */
  descriptions: readonly string[];
  /** The address of the page the list is on. */
  except?: string;
}) {
  return (
    <ul className="guide-list">
      {guides.map(([href, name], index) => href !== except && (
        <li key={href}>
          <a href={href}>
            <span className="guide-list-name">{name}</span>
            <span className="guide-list-text">{descriptions[index]}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Structured data in its tag. Nothing in it can close the tag: "<" is written as its escape. */
export function StructuredData({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

/** The structured data of the page that lists the guides: who writes it, the page with the guides, and the way there. */
export function GuideIndexData({ before, page, guides, after }: {
  before: object;
  page: { url: string };
  guides: readonly GuideLink[];
  after: object;
}) {
  const mainEntity = {
    '@type': 'ItemList',
    itemListElement: guides.map(([href, name], index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: new URL(href, page.url).href,
      name,
    })),
  };
  return <StructuredData data={{ '@context': 'https://schema.org', '@graph': [before, { ...page, mainEntity }, after] }} />;
}
