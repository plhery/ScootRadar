// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import AnalyticsPreference from '@/components/AnalyticsPreference';

const saved = JSON.stringify({ id: '0b9f6a2e-3c1d-4e5f-8a7b-9c0d1e2f3a4b', created: Date.UTC(2026, 11, 5) });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('AnalyticsPreference', () => {
  it("turns usage statistics off and on for this browser, deleting the rider's random ID when off", () => {
    localStorage.setItem('scootradar-rider-id', saved);
    render(<AnalyticsPreference />);
    const box = screen.getByRole('checkbox', { name: 'Share usage statistics on this browser' });
    expect(box).toBeChecked();
    fireEvent.click(box);
    expect(box).not.toBeChecked();
    expect(localStorage.getItem('umami.disabled')).toBe('1');
    expect(localStorage.getItem('scootradar-rider-id')).toBeNull();
    fireEvent.click(box);
    expect(box).toBeChecked();
    expect(localStorage.getItem('umami.disabled')).toBeNull();
    // A new ID is made with the next page view or event, not here.
    expect(localStorage.getItem('scootradar-rider-id')).toBeNull();
  });
});
