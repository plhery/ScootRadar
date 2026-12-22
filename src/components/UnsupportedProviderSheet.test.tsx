// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UnsupportedProviderSheet from '@/components/UnsupportedProviderSheet';
import { I18nProvider } from '@/lib/i18n';

beforeEach(() => {
  localStorage.setItem('scooters-locale', 'en');
  // jsdom has neither modal dialogs nor animations.
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('prefers-reduced-motion') }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('UnsupportedProviderSheet', () => {
  it('says that ScootRadar can no longer show the provider here, and closes with OK', () => {
    const onClose = vi.fn();
    const view = render(<I18nProvider><UnsupportedProviderSheet provider={{ provider: 'ryde', name: 'Ryde', notYet: false }} onClose={onClose} /></I18nProvider>);

    expect(screen.getByRole('dialog', { name: 'Ryde isn’t shown here' })).toBeVisible();
    expect(screen.getByText('Unfortunately, ScootRadar can no longer show Ryde’s scooters in this area. ' +
      'You can still find them in the Ryde app.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(onClose).toHaveBeenCalledOnce();

    // Its words stay while it slides away.
    view.rerender(<I18nProvider><UnsupportedProviderSheet provider={null} onClose={onClose} /></I18nProvider>);
    expect(screen.getByRole('heading', { name: 'Ryde isn’t shown here', hidden: true })).toBeInTheDocument();
  });

  it('says that a brand is not on ScootRadar yet, by the name it is given, and that its scooters are in its app', () => {
    render(<I18nProvider>
      <UnsupportedProviderSheet provider={{ provider: 'trott', name: 'Trott’', notYet: true }} onClose={() => {}} />
    </I18nProvider>);

    expect(screen.getByRole('dialog', { name: 'Trott’ isn’t on ScootRadar yet' })).toBeVisible();
    expect(screen.getByText('Trott’ rents scooters in this area, but ScootRadar can’t show them yet. ' +
      'You can find them in the Trott’ app.')).toBeVisible();
  });

  it('says that a provider has left the town, and the day it left', () => {
    render(<I18nProvider>
      <UnsupportedProviderSheet provider={{ provider: 'bird', name: 'Bird', notYet: false,
        away: { kind: 'departed', provider: 'bird', name: 'Bird', city: 'Zürich', left: '2026-12-07' } }} onClose={() => {}} />
    </I18nProvider>);

    expect(screen.getByRole('dialog', { name: 'Bird has left Zürich' })).toBeVisible();
    expect(screen.getByText(/^Bird stopped renting scooters in Zürich on (7 December|December 7)\. Its scooters are no longer on the streets here\.$/))
      .toBeVisible();
  });

  it('says that a provider whose bikes stay in the town no longer rents scooters there, not that it has left', () => {
    render(<I18nProvider>
      <UnsupportedProviderSheet provider={{ provider: 'dott', name: 'Dott', notYet: false,
        away: { kind: 'departed', provider: 'dott', name: 'Dott', city: 'Bruxelles', left: '2026-12-18', bikesStay: true } }} onClose={() => {}} />
    </I18nProvider>);

    expect(screen.getByRole('dialog', { name: 'Dott no longer rents scooters in Bruxelles' })).toBeVisible();
    expect(screen.getByText(/^Dott stopped renting scooters in Bruxelles on (18 December|December 18)\. /)).toBeVisible();
  });

  it('says that a provider is on a seasonal break, with the month its scooters are back when it is known', () => {
    const away = { kind: 'onBreak' as const, provider: 'bird', name: 'Bird', city: 'Bloomington, IN' };
    const view = render(<I18nProvider>
      <UnsupportedProviderSheet provider={{ provider: 'bird', name: 'Bird', notYet: false, away: { ...away, back: '2027-03-15' } }}
        onClose={() => {}} />
    </I18nProvider>);
    expect(screen.getByRole('dialog', { name: 'Bird is on a seasonal break' })).toBeVisible();
    expect(screen.getByText('Bird has put its scooters away for the season in Bloomington, IN. They’re back in March.')).toBeVisible();

    view.rerender(<I18nProvider>
      <UnsupportedProviderSheet provider={{ provider: 'bird', name: 'Bird', notYet: false, away: { ...away, untilClear: true } }}
        onClose={() => {}} />
    </I18nProvider>);
    expect(screen.getByText('Bird has put its scooters away for the season in Bloomington, IN. ' +
      'They’re back once the streets are clear of snow and ice.')).toBeVisible();

    view.rerender(<I18nProvider>
      <UnsupportedProviderSheet provider={{ provider: 'bird', name: 'Bird', notYet: false, away }} onClose={() => {}} />
    </I18nProvider>);
    expect(screen.getByText('Bird has put its scooters away for the season in Bloomington, IN and hasn’t said when they’ll be back.'))
      .toBeVisible();
  });
});
