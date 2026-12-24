// @vitest-environment jsdom

import { useRef } from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { focusCard, focusMap, useFocusHandover } from '@/lib/useFocusHandover';

function Leaving({ next }: { next?: (leaving: HTMLElement) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useFocusHandover(ref, next);
  return <button ref={ref}>Try again</button>;
}

beforeEach(() => {
  document.body.innerHTML = '<button class="bar-button">Search</button><div class="map-container" tabindex="0"></div>';
});

it('hands the focus on to the search bar when the element that has it leaves', () => {
  const view = render(<p><Leaving /></p>);
  screen.getByRole('button', { name: 'Try again' }).focus();
  view.rerender(<p />);
  expect(screen.getByRole('button', { name: 'Search' })).toHaveFocus();
});

it('leaves the focus where it is when it is elsewhere', () => {
  const view = render(<p><Leaving /></p>);
  document.querySelector<HTMLElement>('.map-container')!.focus();
  view.rerender(<p />);
  expect(document.querySelector('.map-container')).toHaveFocus();
});

it('hands it to the card around the element, or to the map', () => {
  const view = render(<div role="group" aria-label="Lime scooter" tabIndex={-1}><Leaving next={focusCard} /></div>);
  screen.getByRole('button', { name: 'Try again' }).focus();
  view.rerender(<div role="group" aria-label="Lime scooter" tabIndex={-1} />);
  expect(screen.getByRole('group', { name: 'Lime scooter' })).toHaveFocus();

  view.rerender(<div><Leaving next={focusMap} /></div>);
  screen.getByRole('button', { name: 'Try again' }).focus();
  view.rerender(<div />);
  expect(document.querySelector('.map-container')).toHaveFocus();
});
