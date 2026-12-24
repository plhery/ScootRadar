// @vitest-environment jsdom

import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MapNotices from '@/components/MapNotices';
import { I18nProvider } from '@/lib/i18n';

function renderNotices(overrides: Partial<React.ComponentProps<typeof MapNotices>> = {}) {
  const props: React.ComponentProps<typeof MapNotices> = {
    loadFailure: null,
    loading: false,
    locationError: null,
    hidden: false,
    onRetryLoad: vi.fn(),
    onRetryLocate: vi.fn(),
    onSeeHow: vi.fn(),
    onSearchPlace: vi.fn(),
    onDismissLocation: vi.fn(),
    ...overrides,
  };
  const view = render(<I18nProvider><MapNotices {...props} /></I18nProvider>);
  return { ...view, props };
}

let stackHeight = 0;

beforeEach(() => {
  localStorage.setItem('scooters-locale', 'en');
  stackHeight = 0;
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ height: stackHeight }) as DOMRect
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('MapNotices', () => {
  it('shows nothing while all is well', () => {
    const { container } = renderNotices();

    expect(container.querySelector('.map-notices')).toHaveTextContent(/^$/);
    expect(container.querySelector('.load-banner, .location-card')).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--notices-h')).toBe('0px');
  });

  it('hands the focus to the search bar when a notice leaves with the button that was pressed', () => {
    const bar = document.body.appendChild(document.createElement('button'));
    bar.className = 'bar-button';
    const { props, rerender } = renderNotices({ loadFailure: 'timeout' });
    const again = (changes: Partial<React.ComponentProps<typeof MapNotices>>) =>
      rerender(<I18nProvider><MapNotices {...props} loadFailure={null} {...changes} /></I18nProvider>);
    // The scooters have loaded: the banner is gone, and "Try again" with it.
    screen.getByRole('button', { name: 'Try again' }).focus();
    again({});
    expect(bar).toHaveFocus();

    // The location is asked for once more: the card is gone while it is on its way.
    again({ locationError: 'unavailable' });
    screen.getByRole('button', { name: 'Try again' }).focus();
    again({});
    expect(bar).toHaveFocus();
    bar.remove();
  });

  it('has the place of the location card in the page before there is a card, and puts the card inside it', () => {
    // A screen reader says what comes to stand in an announcing element that is already there:
    // "Finding your location…" is heard, and "Location is off" must be heard after it.
    const props = { loadFailure: null, loading: false, hidden: false, onRetryLoad: vi.fn(), onRetryLocate: vi.fn(),
      onSeeHow: vi.fn(), onSearchPlace: vi.fn(), onDismissLocation: vi.fn() };
    const view = render(<I18nProvider><MapNotices {...props} locationError={null} /></I18nProvider>);
    const place = screen.getByRole('status');
    expect(place).toBeEmptyDOMElement();

    view.rerender(<I18nProvider><MapNotices {...props} locationError="denied" /></I18nProvider>);
    expect(screen.getByRole('status')).toBe(place);
    expect(place).toHaveTextContent('Location is off');
    expect(place.querySelector('.location-card')).toBeInTheDocument();

    view.rerender(<I18nProvider><MapNotices {...props} locationError="unavailable" /></I18nProvider>);
    expect(screen.getByRole('status')).toBe(place);
    expect(place).toHaveTextContent('Couldn’t find your location.');
  });

  it.each([
    ['offline', 'You’re offline. Check your connection.'],
    ['timeout', 'ScootRadar took too long to respond.'],
    ['busy', 'ScootRadar is busy right now. Try again in a moment.'],
    ['unavailable', 'ScootRadar is having trouble. Try again in a moment.'],
    ['failed', 'Couldn’t load scooters.'],
  ] as const)('explains a %s load failure and offers to try again', (loadFailure, sentence) => {
    const { props } = renderNotices({ loadFailure });

    const banner = screen.getByRole('alert');
    expect(banner).toHaveTextContent(sentence);
    fireEvent.click(within(banner).getByRole('button', { name: 'Try again' }));
    expect(props.onRetryLoad).toHaveBeenCalledOnce();
  });

  it('says which vehicles could not be loaded, in the words of what the map shows', () => {
    const { rerender, props } = renderNotices({ loadFailure: 'failed', vehicles: 'bike' });
    const again = (changes: Partial<typeof props>) => rerender(<I18nProvider><MapNotices {...props} {...changes} /></I18nProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load bikes.');
    again({ vehicles: 'both' });
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load vehicles.');
    // A reason that names no vehicle says it as before.
    again({ loadFailure: 'offline' });
    expect(screen.getByRole('alert')).toHaveTextContent('You’re offline. Check your connection.');
  });

  it('marks the retry button busy while a request is running', () => {
    renderNotices({ loadFailure: 'offline', loading: true });

    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute('aria-busy', 'true');
  });

  it('says that location is off, and offers to show how to turn it on or to search instead', () => {
    const { props } = renderNotices({ locationError: 'denied' });

    const card = screen.getByRole('status');
    expect(card).toHaveTextContent('Location is off');
    expect(card).toHaveTextContent('Turn it on for this site, or search a place instead.');
    expect(within(card).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    // The help comes first: it is what the sentence above promises.
    expect(within(card).getAllByRole('button').map(button => button.textContent))
      .toEqual(['See how', 'Search a place', '']);
    const seeHow = within(card).getByRole('button', { name: 'See how' });
    expect(seeHow).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(seeHow);
    expect(props.onSeeHow).toHaveBeenCalledOnce();
    // The sheet returns the focus to where it was opened from, also where a tap does not focus a button.
    expect(seeHow).toHaveFocus();
    expect(props.onSearchPlace).not.toHaveBeenCalled();
    fireEvent.click(within(card).getByRole('button', { name: 'Search a place' }));
    expect(props.onSearchPlace).toHaveBeenCalledOnce();
    fireEvent.click(within(card).getByRole('button', { name: 'Dismiss' }));
    expect(props.onDismissLocation).toHaveBeenCalledOnce();
  });

  it('offers another attempt when the location could not be found', () => {
    const { props } = renderNotices({ locationError: 'unavailable' });

    const card = screen.getByRole('status');
    expect(card).toHaveTextContent('Couldn’t find your location.');
    expect(within(card).queryByRole('button', { name: 'Search a place' })).not.toBeInTheDocument();
    // Nothing was refused, so there is nothing to turn back on.
    expect(within(card).queryByRole('button', { name: 'See how' })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Try again' }));
    expect(props.onRetryLocate).toHaveBeenCalledOnce();
    fireEvent.click(within(card).getByRole('button', { name: 'Dismiss' }));
    expect(props.onDismissLocation).toHaveBeenCalledOnce();
  });

  it('stacks the load failure above the location card', () => {
    const { container } = renderNotices({ loadFailure: 'failed', locationError: 'denied' });

    const [first, second] = [...container.querySelector('.map-notices')!.children];
    expect(first).toHaveAttribute('role', 'alert');
    expect(second).toHaveAttribute('role', 'status');
  });

  it('reserves its height so the map controls beside the search bar move down', () => {
    stackHeight = 98;
    const { unmount } = renderNotices({ locationError: 'denied' });

    expect(document.documentElement.style.getPropertyValue('--notices-h')).toBe('106px');
    unmount();
    expect(document.documentElement.style.getPropertyValue('--notices-h')).toBe('');
  });

  it('says calmly that the server is down for maintenance, with no warning and no button', () => {
    const at = new Date(2026, 10, 18, 22, 2).getTime();
    const back = new Date(2026, 10, 18, 22, 20).getTime();
    const { container } = renderNotices({ maintenance: [{ key: 'maint.paused', time: at }, { key: 'maint.backAround', time: back }] });
    const banner = container.querySelector('.maintenance-banner')!;
    expect(banner).toHaveTextContent('Scooter data is paused for a few minutes of maintenance. Showing scooters from 22:02. '
      + 'Scheduled maintenance, back around 22:20.');
    expect(banner.closest('[role="status"]')).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(banner.querySelector('svg')).not.toBeNull();
    expect(container.querySelector('.paused-banner:not(.maintenance-banner)')).toBeNull();
  });

  it('says the maintenance in the words of what the map shows', () => {
    const at = new Date(2026, 10, 18, 22, 2).getTime();
    const { container } = renderNotices({ maintenance: [{ key: 'maint.paused', time: at }], vehicles: 'bike' });
    expect(container.querySelector('.maintenance-banner'))
      .toHaveTextContent('Bike data is paused for a few minutes of maintenance. Showing bikes from 22:02.');
  });

  it('shows how to resume an idle map during maintenance', () => {
    const { container } = renderNotices({ paused: true, maintenance: [{ key: 'maint.backAround', time: 0 }] });
    expect(screen.getByRole('status')).toHaveTextContent(/tap to refresh/i);
    expect(container.querySelector('.maintenance-banner')).toBeNull();
  });

  it('is out of reach while the search panel is open', () => {
    const { container } = renderNotices({ loadFailure: 'failed', hidden: true });

    const stack = container.querySelector('.map-notices');
    expect(stack).toHaveAttribute('inert');
    expect(stack).toHaveAttribute('aria-hidden', 'true');
  });
});
