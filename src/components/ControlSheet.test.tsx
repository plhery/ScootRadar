// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ControlSheet from '@/components/ControlSheet';
import { track } from '@/lib/analytics';
import { appStoreUrl } from '@/lib/appStore';
import { I18nProvider, forgetSentences } from '@/lib/i18n';
import { PROVIDER_KEYS } from '@/lib/types';
import { keepEveryLanguage } from '@/test/languages';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

type Props = React.ComponentProps<typeof ControlSheet>;

function sheetProps(overrides: Partial<Props> = {}): Props {
  const enabledProviders = overrides.enabledProviders ?? new Set(PROVIDER_KEYS);
  return {
    open: true,
    panel: 'filters',
    minRange: 0,
    batteryRanges: {},
    enabledProviders,
    providerGroups: [{ kind: 'scooter', providers: ['lime', 'bird', 'dott', 'bolt'], counts: { bolt: 4, dott: 2, lime: 1200 }, enabled: enabledProviders }],
    downProviders: [],
    hasActiveFilters: false,
    showCount: 14,
    theme: 'auto',
    mapStyle: 'calm',
    zones: false,
    parking: true,
    onClose: vi.fn(),
    onMinRangeChange: vi.fn(),
    onProviderToggle: vi.fn(),
    onResetFilters: vi.fn(),
    onVehiclesChange: vi.fn(),
    onThemeChange: vi.fn(),
    onMapStyleChange: vi.fn(),
    onZonesChange: vi.fn(),
    onParkingChange: vi.fn(),
    ...overrides,
  };
}

function renderSheet(overrides: Partial<Props> = {}) {
  const props = sheetProps(overrides);
  const view = render(<I18nProvider><ControlSheet {...props} /></I18nProvider>);
  const rerender = (next: Partial<Props>) =>
    view.rerender(<I18nProvider><ControlSheet {...props} {...next} /></I18nProvider>);
  return { ...view, props, rerender };
}

const providerRows = () =>
  within(screen.getByRole('group', { name: 'Providers' })).getAllByRole('button');
// The thousands separator of Swiss numbers depends on the runtime's locale data.
const grouped = (value: number) => new Intl.NumberFormat('en-CH').format(value);

beforeEach(() => {
  localStorage.setItem('scooters-locale', 'en');
  localStorage.removeItem('scooters-units');
  // jsdom has neither modal dialogs nor animations.
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('prefers-reduced-motion') }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('ControlSheet filters', () => {
  it('is a dialog named Filters that opens and closes with the page', () => {
    const { rerender, container } = renderSheet({ open: false });
    const dialog = container.querySelector('dialog')!;
    expect(dialog.open).toBe(false);

    rerender({ open: true });
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBe(dialog);
    expect(dialog.open).toBe(true);

    rerender({ open: false });
    expect(dialog.open).toBe(false);
  });

  it('offers the range minimum after the vehicles, on a slider of whole kilometres up to 30, and no battery minimum', () => {
    const { props, rerender } = renderSheet();
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map(heading => heading.textContent))
      .toEqual(['Vehicles Beta', 'Range', 'Providers']);
    expect(screen.queryByRole('group', { name: 'Battery' })).toBeNull();
    expect(screen.queryByRole('button', { name: '60%+' })).toBeNull();
    expect(within(dialog).getAllByRole('slider')).toHaveLength(1);
    const range = screen.getByRole('slider', { name: 'Range' });
    expect([range.getAttribute('min'), range.getAttribute('max'), range.getAttribute('step')]).toEqual(['0', '30', '1']);
    expect(range).toHaveValue('0');
    expect(range).toHaveAttribute('aria-valuetext', 'Any');
    expect(dialog.querySelector('.filter-value')).toHaveTextContent('Any');
    // Nothing is hidden while any range will do.
    expect(range).not.toHaveAccessibleDescription();
    expect(dialog.querySelector('.filter-help')).toBeNull();

    // As a finger moves it, then lets go: counted once, where it rests a second, as the apps count it.
    vi.useFakeTimers();
    fireEvent.input(range, { target: { value: '4' } });
    fireEvent.input(range, { target: { value: '5' } });
    fireEvent.change(range);
    expect(vi.mocked(props.onMinRangeChange).mock.calls).toEqual([[4000], [5000]]);
    vi.advanceTimersByTime(999);
    expect(track).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(track).toHaveBeenCalledExactlyOnceWith('range_filter', { value: 5000 });

    rerender({ minRange: 5000 });
    expect(range).toHaveValue('5');
    expect(range).toHaveAttribute('aria-valuetext', '5 km or more');
    expect(dialog.querySelector('.filter-value')).toHaveTextContent('5 km+');
    // Every app here gives a range: only the scooters that say neither are hidden.
    expect(range).toHaveAccessibleDescription('Scooters without range or battery info are hidden while a minimum is set.');
    // Further than the slider goes, it is at its end.
    rerender({ minRange: 45_000 });
    expect(range).toHaveValue('30');
    expect(dialog.querySelector('.filter-value')).toHaveTextContent('30 km+');
  });

  it('counts the minimum the arrow keys leave the slider at once it rests a second, not at each step', () => {
    vi.useFakeTimers();
    renderSheet();
    const range = screen.getByRole('slider', { name: 'Range' });
    // Each press of → is a step and a change of its own, a little under a second apart.
    for (const value of ['1', '2', '3']) {
      fireEvent.input(range, { target: { value } });
      fireEvent.change(range);
      vi.advanceTimersByTime(600);
    }
    expect(track).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(track).toHaveBeenCalledExactlyOnceWith('range_filter', { value: 3000 });
    // Closing the sheet before the second is up still counts where it was left.
    fireEvent.input(range, { target: { value: '2' } });
    cleanup();
    vi.advanceTimersByTime(1000);
    expect(track).toHaveBeenLastCalledWith('range_filter', { value: 2000 });
    expect(track).toHaveBeenCalledTimes(2);
  });

  it('counts nothing where the slider is dragged away and back to where it started before it rests', () => {
    // In kilometres wherever the runtime places the visitor.
    localStorage.setItem('scooters-units', 'metric');
    vi.useFakeTimers();
    const { rerender } = renderSheet({ minRange: 5000 });
    const range = screen.getByRole('slider', { name: 'Range' });
    // Out to 7 km and back to 5 within the second: the minimum has not changed.
    for (const value of ['6', '7', '6', '5']) {
      fireEvent.input(range, { target: { value } });
      rerender({ minRange: Number(value) * 1000 });
    }
    fireEvent.change(range);
    vi.advanceTimersByTime(1000);
    expect(track).not.toHaveBeenCalled();
    // The next move starts from where it rested: a move to 6 km is counted, and so is one back to 5 after it.
    fireEvent.input(range, { target: { value: '6' } });
    rerender({ minRange: 6000 });
    vi.advanceTimersByTime(1000);
    expect(track).toHaveBeenCalledExactlyOnceWith('range_filter', { value: 6000 });
    fireEvent.input(range, { target: { value: '5' } });
    rerender({ minRange: 5000 });
    vi.advanceTimersByTime(1000);
    expect(track).toHaveBeenLastCalledWith('range_filter', { value: 5000 });
    expect(track).toHaveBeenCalledTimes(2);
  });

  it('says under the slider what battery the scooters that only report one need, of the apps switched on', () => {
    const batteryRanges = { lime: 11_500, bolt: 29_400, voi: 72_800 };
    const { rerender } = renderSheet({ minRange: 6000, batteryRanges });
    const range = screen.getByRole('slider', { name: 'Range' });
    const help = screen.getByRole('dialog').querySelector('.filter-help')!;
    expect(range).toHaveAccessibleDescription('Scooters that only report a battery need at least 9% (Voi), 21% (Bolt) and 53% (Lime). ' +
      'Scooters without range or battery info are hidden while a minimum is set.');
    expect(range.getAttribute('aria-describedby')).toBe(help.id);

    rerender({ minRange: 12_000 });
    expect(range).toHaveAccessibleDescription('Scooters that only report a battery need at least 17% (Voi) and 41% (Bolt). ' +
      'Scooters from Lime that only report a battery are hidden, as a full battery may not reach 12 km. ' +
      'Scooters without range or battery info are hidden while a minimum is set.');

    rerender({ minRange: 6000, enabledProviders: new Set(PROVIDER_KEYS.filter(provider => provider !== 'bolt')) });
    expect(range).toHaveAccessibleDescription('Scooters that only report a battery need at least 9% (Voi) and 53% (Lime). ' +
      'Scooters without range or battery info are hidden while a minimum is set.');

    rerender({ minRange: 0 });
    expect(range).not.toHaveAccessibleDescription();
    expect(screen.getByRole('dialog').querySelector('.filter-help')).toBeNull();
  });

  it('counts the range in whole miles up to 20 where lengths are in miles, a minimum in kilometres on the nearest', async () => {
    localStorage.setItem('scooters-units', 'imperial');
    const { props } = renderSheet({ minRange: 5000 });
    const range = screen.getByRole('slider', { name: 'Range' });
    await vi.waitFor(() => expect(range).toHaveAttribute('max', '20'));
    expect(range).toHaveValue('3');
    expect(range).toHaveAttribute('aria-valuetext', '3 mi or more');
    expect(screen.getByRole('dialog').querySelector('.filter-value')).toHaveTextContent('3 mi+');

    // On fake timers, so that the minimum counted a second on is not counted in the tests after this one.
    vi.useFakeTimers();
    fireEvent.input(range, { target: { value: '4' } });
    expect(props.onMinRangeChange).toHaveBeenCalledExactlyOnceWith(6437);
    fireEvent.input(range, { target: { value: '0' } });
    expect(props.onMinRangeChange).toHaveBeenLastCalledWith(0);
    vi.advanceTimersByTime(1000);
    expect(track).toHaveBeenCalledExactlyOnceWith('range_filter', { value: 0 });
  });

  it('says the range minimum in the language on screen', async () => {
    localStorage.setItem('scooters-locale', 'de');
    const { rerender } = renderSheet();
    const range = await screen.findByRole('slider', { name: 'Reichweite' });
    expect(range).toHaveAttribute('aria-valuetext', 'Beliebig');
    rerender({ minRange: 12_000 });
    expect(range).toHaveAttribute('aria-valuetext', '12 km oder mehr');
    expect(range).toHaveAccessibleDescription('Scooter ohne Reichweiten- oder Akkuangabe werden ausgeblendet, solange eine Mindestreichweite gewählt ist.');
    rerender({ minRange: 6000, batteryRanges: { lime: 11_500, bolt: 29_400, voi: 72_800 } });
    expect(range).toHaveAccessibleDescription('Scooter, die nur ihren Akkustand melden, brauchen mindestens 9% (Voi), 21% (Bolt) und 53% (Lime). ' +
      'Scooter ohne Reichweiten- oder Akkuangabe werden ausgeblendet, solange eine Mindestreichweite gewählt ist.');
  });

  it('lists the providers of this part of the map in catalogue order with their counts', () => {
    const { props } = renderSheet({ enabledProviders: new Set(['bolt', 'bird', 'lime']) });
    const rows = providerRows();
    expect(rows.map(row => row.getAttribute('aria-label'))).toEqual([
      'Bolt, 4. Shown.',
      'Bird, 0. Shown.',
      'Dott, 2. Hidden.',
      `Lime, ${grouped(1200)}. Shown.`,
    ]);
    expect(rows.map(row => row.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'false', 'true']);
    expect(rows.map(row => row.querySelector('.provider-count')?.textContent)).toEqual(['4', '0', '2', grouped(1200)]);
    // A check for a provider that is shown, an empty circle for one that is hidden.
    expect(rows.map(row => row.querySelector('.provider-check svg') !== null)).toEqual([true, true, false, true]);

    fireEvent.click(rows[2]);
    expect(props.onProviderToggle).toHaveBeenCalledExactlyOnceWith('dott', 'scooter');
  });

  it('lists the providers of each type under its own heading with Both chosen, an app with both types in each', () => {
    const scooters = new Set(PROVIDER_KEYS);
    const bikes = new Set(PROVIDER_KEYS.filter(provider => provider !== 'publibike'));
    const { props } = renderSheet({
      vehicles: 'both',
      providerGroups: [
        { kind: 'scooter', providers: ['publibike', 'bolt', 'lime'], counts: { bolt: 95, lime: 120, publibike: 118 }, enabled: scooters },
        { kind: 'bike', providers: ['publibike', 'lime'], counts: { lime: 66, publibike: 339 }, enabled: bikes },
      ],
    });
    expect(screen.getAllByRole('heading', { level: 4 }).map(heading => heading.textContent)).toEqual(['Scooters', 'Bikes']);
    const scooterRows = within(screen.getByRole('group', { name: 'Scooters' })).getAllByRole('button');
    const bikeRows = within(screen.getByRole('group', { name: 'Bikes' })).getAllByRole('button');
    expect(scooterRows.map(row => row.getAttribute('aria-label'))).toEqual(['Bolt, 95. Shown.', 'Lime, 120. Shown.', 'PubliBike / Velospot, 118. Shown.']);
    expect(bikeRows.map(row => row.getAttribute('aria-label'))).toEqual(['Lime, 66. Shown.', 'PubliBike / Velospot, 339. Hidden.']);
    fireEvent.click(bikeRows[1]);
    expect(props.onProviderToggle).toHaveBeenCalledExactlyOnceWith('publibike', 'bike');
  });

  it('leaves out, with Both chosen, a type no provider has in view, heading and all', () => {
    renderSheet({
      vehicles: 'both',
      providerGroups: [
        { kind: 'scooter', providers: ['bolt'], counts: { bolt: 4 }, enabled: new Set(PROVIDER_KEYS) },
        { kind: 'bike', providers: [], counts: {}, enabled: new Set(PROVIDER_KEYS) },
      ],
    });
    expect(screen.getAllByRole('heading', { level: 4 }).map(heading => heading.textContent)).toEqual(['Scooters']);
    expect(screen.queryByRole('group', { name: 'Bikes' })).toBeNull();
  });

  it('says that a provider is not sharing data instead of counting it, and keeps it a choice', () => {
    const { props } = renderSheet({ downProviders: ['bird'] });
    const [bolt, bird, dott, lime] = providerRows();
    expect(bird).toHaveAccessibleName('Bird: no data right now');
    expect(bird).toHaveTextContent('No data right now');
    expect(bird.querySelector('.provider-count')).toBeNull();
    // Chosen, but nothing to promise: the circle is dashed and has no check.
    expect(bird).toHaveClass('provider-down');
    expect(bird).toHaveAttribute('aria-pressed', 'true');
    expect(bird.querySelector('.provider-check svg')).toBeNull();
    // The others are counted as before.
    for (const row of [bolt, dott, lime]) expect(row).not.toHaveClass('provider-down');
    expect(lime).toHaveAccessibleName(`Lime, ${grouped(1200)}. Shown.`);

    fireEvent.click(bird);
    expect(props.onProviderToggle).toHaveBeenCalledExactlyOnceWith('bird', 'scooter');
  });

  it('lists a provider ScootRadar no longer shows last, greyed, and explains it rather than filtering', () => {
    const onUnsupportedInfo = vi.fn();
    const { props } = renderSheet({ unsupportedProviders: ['ryde', 'lime'], onUnsupportedInfo });
    const rows = providerRows();
    // Lime runs here after all, so only Ryde, after the others.
    expect(rows.map(row => row.getAttribute('aria-label') ?? row.textContent).at(-1)).toBe('Ryde: no longer shown here');
    const ryde = rows.at(-1)!;
    expect(ryde).toHaveClass('provider-unsupported');
    expect(ryde).toHaveTextContent('No longer shown here');
    expect(ryde).not.toHaveAttribute('aria-pressed');
    expect(ryde.querySelector('.provider-count')).toBeNull();
    expect(rows.filter(row => row.classList.contains('provider-unsupported'))).toHaveLength(1);

    fireEvent.click(ryde);
    expect(onUnsupportedInfo).toHaveBeenCalledExactlyOnceWith({ provider: 'ryde', name: 'Ryde', notYet: false });
    expect(props.onProviderToggle).not.toHaveBeenCalled();
  });

  it('lists a provider gone from here or on a break before those, with its emoji, and explains it', () => {
    const onUnsupportedInfo = vi.fn();
    const bird = { kind: 'departed' as const, provider: 'bird', name: 'Bird', city: 'Zürich', left: '2026-12-07' };
    // The page takes them out of the providers that run here.
    const { props } = renderSheet({ unsupportedProviders: ['ryde'], onUnsupportedInfo,
      providerGroups: [{ kind: 'scooter', providers: ['lime', 'dott', 'bolt'], counts: { bolt: 4, dott: 2, lime: 1200 }, enabled: new Set(['lime']) }],
      awayProviders: [bird, { kind: 'onBreak', provider: 'spin', name: 'Spin', city: 'Zürich', back: '2027-03-15' }] });
    const rows = providerRows();
    expect(rows.map(row => row.getAttribute('aria-label') ?? row.textContent).slice(-3))
      .toEqual(['Bird: left this area', 'Spin: on a seasonal break', 'Ryde: no longer shown here']);
    const row = rows.at(-3)!;
    expect(row).toHaveClass('provider-unsupported');
    expect(row).toHaveTextContent('Left this area');
    expect(row.querySelector('.chip-away')).toHaveTextContent('👋');
    expect(row.querySelector('.chip-info')).toBeNull();
    expect(row.querySelector('.provider-count')).toBeNull();
    expect(rows.at(-2)!.querySelector('.chip-away')).toHaveTextContent('☃️');

    fireEvent.click(row);
    expect(onUnsupportedInfo).toHaveBeenCalledExactlyOnceWith({ provider: 'bird', name: 'Bird', notYet: false, away: bird });
    expect(props.onProviderToggle).not.toHaveBeenCalled();
  });

  it('lists a brand ScootRadar doesn’t show yet after those, by its own name, and explains it', () => {
    const onUnsupportedInfo = vi.fn();
    const { props } = renderSheet({ unsupportedProviders: ['ryde'],
      notYetBrands: [{ id: 'trott', name: 'Trott’' }, { id: 'lime', name: 'Lime' }], onUnsupportedInfo });
    const rows = providerRows();
    // Lime runs here after all, so only Trott’, after Ryde.
    expect(rows.map(row => row.getAttribute('aria-label') ?? row.textContent).slice(-2))
      .toEqual(['Ryde: no longer shown here', 'Trott’: not on ScootRadar yet']);
    const trott = rows.at(-1)!;
    expect(trott).toHaveClass('provider-unsupported');
    expect(trott).toHaveTextContent('TTrott’Not on ScootRadar yet');

    fireEvent.click(trott);
    expect(onUnsupportedInfo).toHaveBeenCalledExactlyOnceWith({ provider: 'trott', name: 'Trott’', notYet: true });
    expect(props.onProviderToggle).not.toHaveBeenCalled();
  });

  it('lists it where it alone runs, rather than saying no provider operates', () => {
    renderSheet({ providerGroups: [{ kind: 'scooter', providers: [], counts: {}, enabled: new Set() }], showCount: 0,
      unsupportedProviders: ['ryde'] });
    expect(providerRows().map(row => row.getAttribute('aria-label'))).toEqual(['Ryde: no longer shown here']);
  });

  it('says so where no provider operates', () => {
    renderSheet({ providerGroups: [{ kind: 'scooter', providers: [], counts: {}, enabled: new Set() }], showCount: 0 });
    const group = screen.getByRole('group', { name: 'Providers' });
    expect(within(group).queryAllByRole('button')).toHaveLength(0);
    expect(group).toHaveTextContent('No scooter data here yet');
  });

  it('resets only when a filter is active', () => {
    const { props, rerender } = renderSheet();
    const reset = screen.getByRole('button', { name: 'Reset' });
    expect(reset).toBeDisabled();
    fireEvent.click(reset);
    expect(props.onResetFilters).not.toHaveBeenCalled();

    rerender({ hasActiveFilters: true });
    expect(reset).toBeEnabled();
    fireEvent.click(reset);
    expect(props.onResetFilters).toHaveBeenCalledOnce();
  });

  it.each([
    ['fr', 'Afficher 0 trottinette', 'Afficher 1 trottinette', 'Afficher 2 trottinettes'],
    ['de', '0 Scooter anzeigen', '1 Scooter anzeigen', '2 Scooter anzeigen'],
    ['it', 'Mostra 0 monopattini', 'Mostra 1 monopattino', 'Mostra 2 monopattini'],
    ['en', 'Show 0 scooters', 'Show 1 scooter', 'Show 2 scooters'],
  ])('counts none, one and two scooters as %s does', async (locale, none, one, two) => {
    localStorage.setItem('scooters-locale', locale);
    const { rerender, container } = renderSheet({ showCount: 0 });
    // French takes the singular for none; the other three the plural.
    const show = container.querySelector('.sheet-primary')!;
    await vi.waitFor(() => expect(show).toHaveTextContent(none));
    rerender({ showCount: 1 });
    expect(show).toHaveTextContent(one);
    rerender({ showCount: 2 });
    expect(show).toHaveTextContent(two);
  });

  it('ends with a button that says what the map will show and closes the sheet', () => {
    const { props, rerender } = renderSheet();
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    expect(within(dialog).queryByRole('button', { name: 'Done' })).toBeNull();
    const show = within(dialog).getByRole('button', { name: 'Show 14 scooters' });

    rerender({ showCount: 1 });
    expect(show).toHaveTextContent('Show 1 scooter');
    rerender({ showCount: 0 });
    expect(show).toHaveTextContent('Show 0 scooters');
    rerender({ showCount: 2000 });
    expect(show).toHaveTextContent(`Show ${grouped(2000)} scooters`);
    // The answer for a new minimum is on its way: there is no count to promise.
    rerender({ showCount: null });
    expect(show).toHaveTextContent('Finding scooters…');

    fireEvent.click(show);
    expect(props.onClose).toHaveBeenCalledOnce();
  });

  it('closes with Escape', () => {
    const { props } = renderSheet();
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(props.onClose).toHaveBeenCalledOnce();
  });
});

describe('ControlSheet vehicles (bikes in beta)', () => {
  const vehicleButtons = () =>
    within(screen.getByRole('group', { name: 'Vehicles' })).getAllByRole('button');

  it('offers Scooters, Bikes or Both at the top, marked Beta, with Scooters chosen until another is', () => {
    const { props, rerender } = renderSheet();
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    const heading = within(dialog).getAllByRole('heading', { level: 3 })[0];
    expect(heading).toHaveTextContent('Vehicles Beta');
    expect(heading.querySelector('.beta-tag')).toHaveTextContent('Beta');
    expect(vehicleButtons().map(button => [button.textContent, button.getAttribute('aria-pressed')]))
      .toEqual([['Scooters', 'true'], ['Bikes', 'false'], ['Both', 'false']]);
    expect(dialog).not.toHaveTextContent('Bikes are new');

    fireEvent.click(screen.getByRole('button', { name: 'Bikes' }));
    expect(props.onVehiclesChange).toHaveBeenCalledWith('bike');
    rerender({ vehicles: 'bike' });
    expect(vehicleButtons().map(button => button.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    // Choosing what is chosen changes nothing.
    fireEvent.click(screen.getByRole('button', { name: 'Bikes' }));
    expect(props.onVehiclesChange).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Both' }));
    expect(props.onVehiclesChange).toHaveBeenLastCalledWith('both');
  });

  it('says bikes are new while they are shown', () => {
    const { rerender } = renderSheet({ vehicles: 'bike' });
    const note = 'Bikes are new: not every app’s bikes are on the map yet.';
    const group = screen.getByRole('group', { name: 'Vehicles' });
    expect(screen.getByText(note).id).toBe(group.getAttribute('aria-describedby'));
    rerender({ vehicles: 'both' });
    expect(screen.getByText(note)).toBeInTheDocument();
    rerender({ vehicles: 'scooter' });
    expect(screen.queryByText(note)).toBeNull();
    expect(group).not.toHaveAttribute('aria-describedby');
  });

  it('hides the range with bikes alone, and says with both that it is the scooters\'', () => {
    const { rerender } = renderSheet({ vehicles: 'bike', minRange: 8000 });
    expect(screen.queryByRole('slider', { name: 'Range' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Filters' })).not.toHaveTextContent('The range applies to scooters only.');

    rerender({ vehicles: 'both' });
    const range = screen.getByRole('slider', { name: 'Range' });
    const line = screen.getByText('The range applies to scooters only.');
    expect(range.getAttribute('aria-describedby')?.split(' ')).toContain(line.id);

    rerender({ vehicles: 'scooter' });
    expect(screen.queryByText('The range applies to scooters only.')).toBeNull();
  });

  it('says what the Show button will show in the words of the mode', () => {
    const { rerender, container } = renderSheet({ vehicles: 'bike', showCount: 14 });
    const show = container.querySelector('.sheet-primary')!;
    expect(show).toHaveTextContent('Show 14 bikes');
    rerender({ showCount: 1 });
    expect(show).toHaveTextContent('Show 1 bike');
    rerender({ showCount: null });
    expect(show).toHaveTextContent('Finding bikes…');
    rerender({ vehicles: 'both', showCount: 2 });
    expect(show).toHaveTextContent('Show 2 vehicles');
    rerender({ vehicles: 'both', showCount: 1 });
    expect(show).toHaveTextContent('Show 1 vehicle');
    rerender({ vehicles: 'scooter', showCount: 2 });
    expect(show).toHaveTextContent('Show 2 scooters');
  });

  it('says no data in the words of the mode where no provider operates', () => {
    renderSheet({ vehicles: 'bike', providerGroups: [{ kind: 'bike', providers: [], counts: {}, enabled: new Set() }], showCount: 0 });
    expect(screen.getByRole('group', { name: 'Providers' })).toHaveTextContent('No bike data here yet');
  });

  it('names the choices in the language on screen', async () => {
    localStorage.setItem('scooters-locale', 'fr');
    renderSheet({ vehicles: 'both' });
    const group = await vi.waitFor(() => screen.getByRole('group', { name: 'Véhicules' }));
    expect(within(group).getAllByRole('button').map(button => button.textContent)).toEqual(['Trottinettes', 'Vélos', 'Les deux']);
    expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('Véhicules Bêta');
  });
});

describe('ControlSheet settings', () => {
  const settings = (overrides: Partial<Props> = {}) => renderSheet({ panel: 'settings', ...overrides });
  const pressed = (group: HTMLElement) =>
    within(group).getAllByRole('button').map(button => `${button.textContent}:${button.getAttribute('aria-pressed')}`);

  it('is a dialog named Settings with appearance, map, language, units and About, in that order', () => {
    settings();
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map(heading => heading.textContent))
      .toEqual(['Appearance', 'Map', 'Language', 'Units', 'About']);
    // The sources live in the credits; nothing is left of the English-only footer.
    expect(within(dialog).queryByRole('link', { name: /MobiData BW/ })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Reset' })).toBeNull();
  });

  it('offers the appearance as Automatic, Light or Dark', () => {
    const { props, rerender } = settings();
    const appearance = screen.getByRole('group', { name: 'Appearance' });
    expect(pressed(appearance)).toEqual(['Automatic:true', 'Light:false', 'Dark:false']);

    fireEvent.click(within(appearance).getByRole('button', { name: 'Dark' }));
    expect(props.onThemeChange).toHaveBeenCalledExactlyOnceWith('dark');
    // The appearance already chosen is not chosen again.
    fireEvent.click(within(appearance).getByRole('button', { name: 'Automatic' }));
    expect(props.onThemeChange).toHaveBeenCalledOnce();

    rerender({ panel: 'settings', theme: 'dark' });
    expect(pressed(appearance)).toEqual(['Automatic:false', 'Light:false', 'Dark:true']);
  });

  it('offers the units as Automatic, km or mi, spoken in full, and keeps them', async () => {
    settings();
    const units = screen.getByRole('group', { name: 'Units' });
    // Automatic says what it writes in here, as Peek's settings do.
    expect(pressed(units)).toEqual(['Automatic (km):true', 'km:false', 'mi:false']);
    expect(within(units).getAllByRole('button').map(button => button.getAttribute('aria-label')))
      .toEqual(['Automatic (Kilometres)', 'Kilometres', 'Miles']);

    fireEvent.click(within(units).getByRole('button', { name: 'Miles' }));
    expect(track).toHaveBeenCalledExactlyOnceWith('units_change', { result: 'imperial' });
    expect(localStorage.getItem('scooters-units')).toBe('imperial');
    expect(pressed(units)).toEqual(['Automatic (km):false', 'km:false', 'mi:true']);
    expect(units.style.getPropertyValue('--segment-index')).toBe('2');
    // The units already chosen are not chosen again.
    fireEvent.click(within(units).getByRole('button', { name: 'Miles' }));
    expect(track).toHaveBeenCalledOnce();

    fireEvent.click(within(units).getByRole('button', { name: 'Automatic (Kilometres)' }));
    expect(localStorage.getItem('scooters-units')).toBeNull();
    cleanup();

    // The test browser asks for en-US; in Zurich Automatic writes kilometres all the same.
    process.env.TZ = 'Europe/Zurich';
    localStorage.setItem('scooters-units', 'metric');
    settings();
    await vi.waitFor(() => expect(pressed(screen.getByRole('group', { name: 'Units' })))
      .toEqual(['Automatic (km):false', 'km:true', 'mi:false']));
  });

  it('says Automatic writes miles where the time zone measures in them, whatever the browser\'s language', async () => {
    process.env.TZ = 'Europe/London';
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-CH']);
    localStorage.setItem('scooters-locale', 'en');
    settings();
    await vi.waitFor(() => expect(pressed(screen.getByRole('group', { name: 'Units' })))
      .toEqual(['Automatic (mi):true', 'km:false', 'mi:false']));
    expect(screen.getByRole('button', { name: 'Automatic (Miles)' })).toBeInTheDocument();
  });

  it('names the units in the language on screen, and writes km and mi in every one', async () => {
    localStorage.setItem('scooters-locale', 'de');
    settings();
    const units = await screen.findByRole('group', { name: 'Einheiten' });
    expect(within(units).getAllByRole('button').map(button => button.getAttribute('aria-label') ?? button.textContent))
      .toEqual(['Automatisch (Kilometer)', 'Kilometer', 'Meilen']);
    expect(within(units).getAllByRole('button').map(button => button.textContent)).toEqual(['Automatisch (km)', 'km', 'mi']);
  });

  it('offers the map as Calm or Detailed, each with a picture', () => {
    const { props, rerender } = settings();
    const map = screen.getByRole('group', { name: 'Map' });
    expect(pressed(map)).toEqual(['Calm:true', 'Detailed:false']);
    expect(map.querySelector('.map-style-calm')).not.toBeNull();
    expect(map.querySelector('.map-style-detailed')).not.toBeNull();

    fireEvent.click(within(map).getByRole('button', { name: 'Detailed' }));
    expect(props.onMapStyleChange).toHaveBeenCalledExactlyOnceWith('detailed');
    fireEvent.click(within(map).getByRole('button', { name: 'Calm' }));
    expect(props.onMapStyleChange).toHaveBeenCalledOnce();

    rerender({ panel: 'settings', mapStyle: 'detailed' });
    expect(pressed(map)).toEqual(['Calm:false', 'Detailed:true']);
  });

  it('offers the parking bays as a switch in the filters, before the providers, on until turned off', () => {
    const { props, rerender } = renderSheet();
    const parking = screen.getByRole('switch', { name: 'Parking spots' });
    expect(parking).toBeChecked();
    // Between the vehicles and the providers, as in the apps.
    expect(screen.getByRole('group', { name: 'Vehicles' }).compareDocumentPosition(parking) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(parking.compareDocumentPosition(screen.getByRole('group', { name: 'Providers' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(parking);
    expect(props.onParkingChange).toHaveBeenCalledExactlyOnceWith(false);
    rerender({ parking: false });
    expect(parking).not.toBeChecked();
    // Not a setting: the settings panel has no such switch.
    rerender({ panel: 'settings' });
    expect(screen.queryByRole('switch', { name: 'Parking spots' })).toBeNull();
  });

  it('offers the operators\' zones as a switch, off until turned on', () => {
    const { props, rerender } = settings();
    const zones = screen.getByRole('switch', { name: 'Ride and parking zones' });
    expect(zones).not.toBeChecked();
    expect(zones).toHaveAccessibleDescription(/Each operator’s app has the final word/);
    fireEvent.click(zones);
    expect(props.onZonesChange).toHaveBeenCalledExactlyOnceWith(true);
    rerender({ panel: 'settings', zones: true });
    expect(zones).toBeChecked();
  });

  const browserLanguages = (languages: string[]) => vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
  // The row of the Language section, which leads to the list of languages, and what it says on its left and right.
  const languageRow = (heading = 'Language') =>
    within(screen.getByRole('heading', { name: heading, level: 3 }).closest('section')!).getByRole('button');
  const rowSays = (row: HTMLElement) => [...row.children].map(part => part.textContent);
  // Each choice of the list as it reads, its lines apart, then whether it is the one chosen and has the check.
  const languageChoices = () =>
    [...screen.getByRole('dialog').querySelectorAll('button[aria-pressed]')].map(choice => {
      const lines = [...choice.querySelectorAll('.language-copy > span')].map(line => line.textContent).join(' / ');
      return `${lines}:${choice.getAttribute('aria-pressed')}${choice.querySelector('svg') ? ' ✓' : ''}`;
    });
  const choice = (name: string) => screen.getByText(name, { selector: '.language-copy > span' }).closest('button')!;

  it('shows the language on screen in one row, and says Automatic while it is the browser\'s', async () => {
    settings();
    // English was chosen: nothing more to say.
    await vi.waitFor(() => expect(rowSays(languageRow())).toEqual(['English', '']));
    expect(languageRow().querySelector('[lang]')).toHaveAttribute('lang', 'en');
    cleanup();

    localStorage.removeItem('scooters-locale');
    browserLanguages(['de-CH', 'en']);
    settings();
    await vi.waitFor(() => expect(rowSays(languageRow('Sprache'))).toEqual(['Deutsch', 'Automatisch']));
    expect(languageRow('Sprache').querySelector('[lang]')).toHaveAttribute('lang', 'de');
  });

  it('lists Automatic, then every language by its own name, and leads back to the row', async () => {
    settings();
    await vi.waitFor(() => expect(rowSays(languageRow())).toEqual(['English', '']));
    fireEvent.click(languageRow());
    const languages = screen.getByRole('dialog', { name: 'Language' });
    expect(within(languages).getByRole('heading', { name: 'Language', level: 2 })).toHaveFocus();
    expect(within(languages).queryByRole('group', { name: 'Appearance' })).toBeNull();
    expect(languageChoices()).toEqual([
      'Automatic / English, the language of your browser:false',
      // In the same order in every language; the name on screen beside each, but English's own.
      'Deutsch / German:false',
      'English:true ✓',
      'Español / Spanish:false',
      'Français / French:false',
      'Íslenska / Icelandic:false',
      'Italiano / Italian:false',
      'Nederlands / Dutch:false',
      'Norsk / Norwegian:false',
      'Português / Portuguese:false',
    ]);
    expect(choice('Deutsch').querySelector('[lang]')).toHaveAttribute('lang', 'de');
    expect(choice('Íslenska').querySelector('[lang]')).toHaveAttribute('lang', 'is');
    expect(choice('Automatic')).toHaveAccessibleDescription('Follows your browser’s language, if you change it there.');

    fireEvent.click(within(languages).getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(languageRow()).toHaveFocus();
  });

  it('switches at once, stays on the list, and keeps the language chosen', async () => {
    settings();
    await vi.waitFor(() => expect(rowSays(languageRow())).toEqual(['English', '']));
    fireEvent.click(languageRow());
    fireEvent.click(choice('Deutsch'));
    expect(track).toHaveBeenCalledExactlyOnceWith('language_change', { language: 'de' });
    expect(localStorage.getItem('scooters-locale')).toBe('de');
    const sprache = screen.getByRole('dialog', { name: 'Sprache' });
    expect(languageChoices()).toEqual([
      'Automatisch / English, die Sprache deines Browsers:false',
      'Deutsch:true ✓',
      'English / Englisch:false',
      'Español / Spanisch:false',
      'Français / Französisch:false',
      'Íslenska / Isländisch:false',
      'Italiano / Italienisch:false',
      'Nederlands / Niederländisch:false',
      'Norsk / Norwegisch:false',
      'Português / Portugiesisch:false',
    ]);
    // The language already chosen is not chosen again.
    fireEvent.click(choice('Deutsch'));
    expect(track).toHaveBeenCalledOnce();

    fireEvent.click(within(sprache).getByRole('button', { name: 'Einstellungen' }));
    expect(rowSays(languageRow('Sprache'))).toEqual(['Deutsch', '']);
    expect(languageRow('Sprache')).toHaveFocus();
  });

  it('says in its row that a language can\'t be loaded, and to screen readers as it happens, and keeps the one before', async () => {
    settings();
    await vi.waitFor(() => expect(rowSays(languageRow())).toEqual(['English', '']));
    fireEvent.click(languageRow());
    const failed = 'This language couldn’t be loaded. Check your connection and try again.';
    forgetSentences();
    try {
      choice('Français').focus();
      fireEvent.click(choice('Français'));
      await vi.waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(failed));
      expect(languageChoices().filter(line => line.includes(failed))).toEqual([`Français / ${failed}:false`]);
      expect(languageChoices()).toContain('English:true ✓');
      expect(choice('Français')).toHaveFocus();
      expect(localStorage.getItem('scooters-locale')).toBe('en');
    } finally {
      keepEveryLanguage();
    }
    fireEvent.click(choice('Français'));
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    expect(screen.getByRole('dialog', { name: 'Langue' })).toBeInTheDocument();
  });

  it('forgets the language chosen with Automatic, and follows the browser\'s', async () => {
    browserLanguages(['de-CH', 'en']);
    settings();
    await vi.waitFor(() => expect(rowSays(languageRow())).toEqual(['English', '']));
    fireEvent.click(languageRow());
    expect(languageChoices()[0]).toBe('Automatic / Deutsch, the language of your browser:false');

    fireEvent.click(choice('Automatic'));
    expect(track).toHaveBeenCalledExactlyOnceWith('language_change', { language: 'auto' });
    expect(localStorage.getItem('scooters-locale')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Sprache' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('de-CH');
    // The check is on Automatic alone, though German is on screen.
    expect(languageChoices().filter(line => line.endsWith('✓'))).toEqual(['Automatisch / Deutsch, die Sprache deines Browsers:true ✓']);

    fireEvent.click(screen.getByRole('button', { name: 'Einstellungen' }));
    expect(rowSays(languageRow('Sprache'))).toEqual(['Deutsch', 'Automatisch']);
  });

  it('opens on the first view again when closed on the list of languages', () => {
    const { rerender } = settings();
    fireEvent.click(languageRow());
    expect(screen.getByRole('dialog', { name: 'Language' })).toBeInTheDocument();
    rerender({ panel: 'settings', open: false });
    rerender({ panel: 'settings', open: true });
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
  });

  it('leads from About to the privacy notice and to the source code', () => {
    settings();
    expect(screen.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', '/privacy');
    const source = screen.getByRole('link', { name: 'Source code on GitHub' });
    expect(source).toHaveAttribute('href', 'https://github.com/plhery/ScootRadar');
    expect(source).toHaveAttribute('target', '_blank');
    expect(source).toHaveAttribute('rel', 'noreferrer');
  });

  it.each([
    ['Safari', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'],
    ['Chrome', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/141.0.0.0 Mobile/15E148 Safari/604.1'],
  ])('leads first from About to the iPhone app on an iPhone, in %s', (_browser, userAgent) => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
    try {
      settings();
      const about = screen.getByRole('heading', { name: 'About' }).nextElementSibling!;
      const app = within(about as HTMLElement).getAllByRole('link')[0];
      expect(app.querySelector('.app-row-name')).toHaveTextContent(/^iPhone app$/);
      expect(app).toHaveAttribute('href', appStoreUrl('web-map-settings'));
      expect(app.querySelector('img')).toHaveAttribute('src', '/icon-180.png');
      expect(app.querySelector('.row-value')).toHaveTextContent('App Store');
    } finally {
      agent.mockRestore();
    }
  });

  it.each([
    ['an iPad', 'Mozilla/5.0 (iPad; CPU OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'],
    ['a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'],
    ['Android', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36'],
  ])('does not lead to the iPhone app on %s', (_device, userAgent) => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
    try {
      settings();
      expect(screen.queryByRole('link', { name: /iPhone app/ })).toBeNull();
      expect(screen.getAllByRole('link').map(link => link.textContent)).toEqual(['Privacy notice', 'Source code on GitHub']);
    } finally {
      agent.mockRestore();
    }
  });

  it('opens the credits list from About, and leads back to where it was opened', () => {
    const { rerender } = settings();
    fireEvent.click(screen.getByRole('button', { name: 'Map & data credits' }));
    const credits = screen.getByRole('dialog', { name: 'Map & data credits' });
    // The view starts at its heading; the settings themselves are out of the way.
    expect(within(credits).getByRole('heading', { name: 'Map & data credits', level: 2 })).toHaveFocus();
    expect(within(credits).queryByRole('group', { name: 'Appearance' })).toBeNull();
    const links = within(credits).getAllByRole('link');
    expect(links.map(link => link.textContent)).toEqual([
      '© OpenStreetMap contributors',
      'OpenFreeMap © OpenMapTiles',
      'Walking routes · Valhalla, FOSSGIS',
      'Fix the map · OpenStreetMap',
      'Mobility data CH',
      'France: Dott, Bird, Lime, Voi, Pony, Naolib Micromob’',
      // Each country's own, from data/countries.json: the GBFS feeds credited together, then the licences.
      'DE/IT/BE/UK/PT/ES/IS/DK/SE/LV/PL/HU/GR/CY/FI/HR/UA: Dott, Bolt, Hopp, Lime, Voi, Zeus, Yoio, Bird, Elerent, Hoppy, Ride Mobility, HSL city bikes, 3electra',
      'US/CA/CR/BQ/DO: Bird, Bolt, Lime, Veo, Spin, Lyft, Hopp',
      'AE/SA/IL/BH: Dott, SAHAM, Bird, Lime, Hopp',
      'NZ: Flamingo, JOLT',
      'CH: MobiData BW shared bike data',
      'FR: Bordeaux Métropole open data · Licence Ouverte',
      "FR: levélo, Métropole d'Aix-Marseille-Provence · ODbL",
      "FR: Vilvolt, Communauté d'agglomération d'Épinal · ODbL",
      'FR: Vélivert, Saint-Étienne Métropole (Régie Vélivert - Fifteen) · ODbL',
      'FR: LE vélo STAR, STAR (Rennes Métropole) · ODbL',
      'FR: Vélonecy, Grand Annecy · ODbL',
      'FR: C.vélo, Clermont Auvergne Métropole / SMTC-AC, CityBike France · Licence Ouverte 2.0',
      'FR: Vélo Tanlib, Tanlib (Niort Agglo) · Licence Ouverte 2.0',
      'DE: MobiData BW e-scooter data',
      'CH/DE: MobiData BW · dl-de/by-2-0, modified',
      'Voi Technology Germany GmbH via NRW.Mobidrom, CC BY-SA 4.0, modified',
      'DE: StadtRAD stations, Freie und Hansestadt Hamburg, Behörde für Verkehr und Mobilitätswende (BVM)',
      'DE: StadtRAD stations · dl-de/by-2-0, modified',
      'CH/DE: MobiData BW cargo bike data',
      'DE: esel.ac Bikesharing e. V.',
      'DE: esel.ac Bikesharing e. V. · CC BY 4.0, modified',
      'BE: Pony · transportdata.be',
      'NO: Entur AS · NLOD',
      'NO: Oslo Bysykkel · NLOD',
      'NO: Trondheim Bysykkel · NLOD',
      'NO: Kartverket boundaries · CC BY 4.0',
      'UK: Beryl · CDLA-Permissive-2.0',
      'UK: Santander Cycles · Powered by TfL Open Data',
      'UK: Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map data © and database rights [2019]',
      'UK: ONS boundaries · OGL v3.0',
      'PT: DGT boundaries · CC BY 4.0',
      'ES: BIKI, Fuente: AUVASA',
      'ES: BIKI · CC BY 3.0 ES, modified',
      'DE/SE: Qick map',
      'DE/IT/NO/ES/GR: RideMovi map',
      'DE/AT/IT/ES/PL/HU/GR/FI: Dott map',
      'DE/AT/IT/NO/UK/DK/SE/FI: Voi map',
      'DE/NO/SE/FI: Ryde map',
      'US: GCOO map and zones',
      'CA: MoVe rider map',
      'AT/PT/US/CA: Bird map',
      'NZ: Flamingo · CC BY 4.0',
      'JP: LUUP map',
      'BR: IBGE boundaries',
      'BR/CL/MX/KZ/AZ/GE: JET map',
      'UZ/GE: JET app',
      'BR/CL/MX/KZ/CO/BY: Whoosh map',
      'ZA: Zippy rider map',
      'AU: Neuron map',
      'AU/TR/MY/KR: Beam map',
      'KR: GCOO map',
      'KR: Kickgoing map',
      'KR: Alpaca map',
      'CH/FR/DE/IT/BE/UK/PT/ES/SE/PL/FI/UA/US/CA/IL/NZ/AU/TR/KR: OpenStreetMap boundaries · ODbL',
      'LT: Cyclocity Vilnius, JCDecaux · Open Licence',
      'SK: WhiteBikes, Cyklokoalícia',
      'SI: BicikeLJ and MBajk, JCDecaux · Open Licence',
      'DE/BE/PT/IS/SE/LV/PL/CY/UA/KZ/RO/EE/LT/SK/BG/MD/SI/IE: Bolt map',
      'CH/FR/DE/AT/IT/BE/NO/UK/PT/ES/DK/SE/PL/HU/GR/US/CA/AE/IL/NZ/JP/CL/MX/RO/CZ/QA/AU/IE: Lime map',
      'IE: Bleeper, Dublin City Council (Smart Dublin)',
      'IE: Moby, Dublin City Council (Smart Dublin)',
      'IE: Smart Dublin · CC BY 4.0, modified',
      'TR/MK/BA/XK: BinBin map',
      'CH/DE/AT/IT/BE/NO/UK/PT/DK/LV/PL/HU/GR/CY/UA/US/CA/AE/IL/NZ/JP/CL/MX/RO/CZ/QA/AU/EE/LT/SK/BG/MD/SI/IE/MK/BA/XK: GeoNames · CC BY 4.0',
      'NL: OV-fiets · NS',
      'NL: OV-fiets fallback · openOV · CC BY-SA 3.0',
      'NL: Dashboard Deelmobiliteit · CROW',
      'AR: BA Ecobici, Gobierno de la Ciudad de Buenos Aires, Secretaría de Transporte',
      'AR: BA Ecobici · CC BY 2.5 AR, modified',
      'Search · Geoapify',
      'Search · Photon, komoot',
      'Parking · Métropole Européenne de Lille',
    ]);
    // Sources open beside the map instead of taking its place.
    expect(links.every(link => link.getAttribute('target') === '_blank' && link.getAttribute('rel') === 'noreferrer')).toBe(true);
    expect(within(credits).getByRole('button', { name: 'Done' })).toBeInTheDocument();

    fireEvent.click(within(credits).getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Map & data credits' })).toHaveFocus();

    // Closed on the credits, the settings open on their first view again.
    fireEvent.click(screen.getByRole('button', { name: 'Map & data credits' }));
    rerender({ panel: 'settings', open: false });
    rerender({ panel: 'settings', open: true });
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
  });

  it('closes with Done', () => {
    const { props } = settings();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(props.onClose).toHaveBeenCalledOnce();
  });
});
