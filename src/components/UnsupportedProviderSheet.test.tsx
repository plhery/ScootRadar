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
});
