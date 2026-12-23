// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import StationCard, { type SelectedStation } from '@/components/StationCard';
import { I18nProvider } from '@/lib/i18n';
import { track } from '@/lib/analytics';
import { PROVIDERS, type BikeStation } from '@/lib/types';

vi.mock('@/lib/analytics', async original => ({ ...await original<object>(), track: vi.fn() }));

const dock: BikeStation = {
  id: 'beryl_gb_leeds:12', provider: 'beryl', name: 'Town Hall', lat: 53.8, lng: -1.55, virtual: false, renting: true,
  bikes: 5, ebikes: 2, docks: 9, rental_uris: { ios: 'https://beryl.cc/bay/12', android: 'https://beryl.cc/bay/12', web: 'https://beryl.cc/bay/12' },
};

function renderCard(station: Partial<BikeStation> = {}, selection: Partial<SelectedStation> = {}) {
  const props = {
    selection: { station: { ...dock, ...station }, walk: { distanceM: 240, place: null }, ...selection },
    onClose: vi.fn(),
    walk: { view: null, tooFar: false, onStart: vi.fn(), onHide: vi.fn() },
  };
  render(<I18nProvider><StationCard {...props} /></I18nProvider>);
  return props;
}

const figures = () => [...document.querySelectorAll('.card-figure')].map(figure => figure.textContent);

describe('a bike station\'s card', () => {
  it('counts the bikes to rent, the electric ones among them and the places to return one', () => {
    const props = renderCard();
    expect(screen.getByRole('heading', { name: 'Beryl station' })).toBeVisible();
    expect(document.querySelector('.card-title p')).toHaveTextContent(/^Town Hall · ≈3 min walk$/);
    expect(figures()).toEqual(['5 bikes to rent5bikes to rent', '2 of them electric2of them electric', '9 places to return9places to return']);
    expect(screen.getByRole('link', { name: 'Open in Beryl' })).toHaveAttribute('href', 'https://beryl.cc/bay/12');
    fireEvent.click(screen.getByRole('button', { name: 'Directions' }));
    expect(props.walk.onStart).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close station details' }));
    expect(props.onClose).toHaveBeenCalled();
  });

  it('counts the cargo bikes among them, as nextbike\'s CARGObikes, one as one', () => {
    renderCard({ cargo: 2 });
    expect(figures()).toEqual(['5 bikes to rent5bikes to rent', '2 of them electric2of them electric',
      '2 cargo bikes among them2cargo bikes among them', '9 places to return9places to return']);
    cleanup();
    renderCard({ bikes: 1, ebikes: 0, cargo: 1 });
    expect(figures()).toEqual(['1 bike to rent1bike to rent', '1 cargo bike among them1cargo bike among them',
      '9 places to return9places to return']);
  });

  it('says a parking spot of its app has no dock, and one bike as one', () => {
    renderCard({ provider: 'lime', name: '', virtual: true, bikes: 1, ebikes: 1, docks: undefined, rental_uris: undefined },
      { walk: null });
    expect(screen.getByRole('heading', { name: 'Lime parking spot' })).toBeVisible();
    expect(document.querySelector('.card-title p')).toBeNull();
    expect(figures()).toEqual(['1 e-bike to rent1e-bike to rent', 'No dock, leave it at the spotNo dockleave it at the spot']);
  });

  it('shows an empty station with none to rent and its places to return', () => {
    renderCard({ bikes: 0, ebikes: 0, docks: 12 });
    expect(figures()).toEqual(['0 bikes to rent0bikes to rent', '12 places to return12places to return']);
  });

  it('opens the site of a brand without an app, says so and counts it, on a computer as on a phone', () => {
    PROVIDERS.zz_site = { name: 'Zed Bikes', color: '#123456', initial: 'Zb', site: 'https://bikes.example/rent' };
    try {
      renderCard({ provider: 'zz_site', rental_uris: { ios: 'https://elsewhere.example/', android: 'https://elsewhere.example/', web: 'https://elsewhere.example/' } });
      const open = screen.getByRole('link', { name: 'Open Zed Bikes’s website' });
      expect(open).toHaveAttribute('href', 'https://bikes.example/rent');
      expect(open).toHaveClass('card-action-primary');
      expect(screen.queryByRole('link', { name: 'Open in Zed Bikes' })).toBeNull();
      fireEvent.click(open);
      expect(track).toHaveBeenLastCalledWith('rental_open', { provider: 'zz_site', target: 'station', result: 'site' });
      cleanup();
      renderCard({ provider: 'zz_site', renting: false, rental_uris: undefined });
      expect(screen.queryAllByRole('link')).toHaveLength(0);
    } finally {
      delete PROVIDERS.zz_site;
    }
  });

  it('says a closed station is closed, with nothing to open', () => {
    renderCard({ renting: false, bikes: 0, ebikes: 0, docks: 0 });
    expect(screen.getByText('Closed: no bike can be taken or returned here now.')).toBeVisible();
    expect(figures()).toEqual([]);
    expect(screen.queryByRole('link', { name: 'Open in Beryl' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Directions' })).toHaveClass('card-action-primary');
  });
});
