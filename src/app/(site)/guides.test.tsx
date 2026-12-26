// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GUIDES, guideCity } from '@/lib/guides';
import { mapAt } from '@/lib/mapAddress';
import { GuidePage } from './guides';

describe('the map in a guide', () => {
  const headerButton = () => document.querySelector('.top .pill-cta');

  it('opens on the guide’s city from the button at the top, as from the one at the end', () => {
    const guide = GUIDES.find(({ city, locale }) => city && locale === 'de')!;
    render(<GuidePage guide={guide} />);
    const there = mapAt(guideCity(guide.city!)!.center);
    expect(headerButton()).toHaveAttribute('href', there);
    expect(document.querySelector('.guide-map a')).toHaveAttribute('href', there);
  });

  it('opens where the reader is from a guide that is about no city', () => {
    render(<GuidePage guide={GUIDES.find(({ city, locale }) => !city && locale === 'de')!} />);
    expect(headerButton()).toHaveAttribute('href', '/map');
  });
});
