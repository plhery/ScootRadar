'use client';

import { useState } from 'react';
import type { ProviderAway, UnshownProvider } from '@/lib/dockModel';
import { useI18n, type AppLocale, type TranslationKey } from '@/lib/i18n';
import { formatDayOfYear, formatMonth } from '@/lib/uiText';
import ModalSheet from './ModalSheet';

interface UnsupportedProviderSheetProps {
  /** The provider whose greyed chip or row was tapped; null while the sheet is closed. */
  provider: UnshownProvider | null;
  onClose: () => void;
}

/**
 * Why a provider that runs here is greyed: ScootRadar no longer shows its scooters in this area, as Ryde's in the
 * towns its rider map was read for until 14 December 2026 (data/unsupported-providers.json), or doesn't show them
 * yet (data/not-yet-providers.json). Either way, they are in the provider's own app. Or why one has none here: it
 * left the town within about a month (👋, data/departed-providers.json), with the day it left, or put its scooters
 * away for the season (☃️, seasonalPauses.ts), with the month they come back when it is known.
 */
export default function UnsupportedProviderSheet({ provider, onClose }: UnsupportedProviderSheetProps) {
  const { t, locale, region } = useI18n();
  // Kept while the sheet closes, so that its text does not go blank as it slides away.
  const [shown, setShown] = useState(provider);
  if (provider !== null && provider !== shown) setShown(provider);
  const name = shown?.name ?? '';
  const notYet = shown?.notYet ?? false;
  const away = shown?.away;
  const [title, body] = away
    ? awayTexts(away, locale, region)
    : [{ key: notYet ? 'notYet.title' : 'unsupported.title', values: { name } } as const,
      { key: notYet ? 'notYet.body' : 'unsupported.body', values: { name } } as const];
  return (
    <ModalSheet
      open={provider !== null}
      title={t(title.key, title.values)}
      action={<button type="button" className="done-button" onClick={onClose}>{t('unsupported.ok')}</button>}
      onClose={onClose}
    >
      <p className="unsupported-body">{t(body.key, body.values)}</p>
    </ModalSheet>
  );
}

interface SheetText {
  key: TranslationKey;
  values: Record<string, string>;
}

/** "Bird has left Zürich", or "Dott no longer rents scooters in Bruxelles", and the day it left, or "Voi is on a seasonal break" and the month its scooters are back. */
function awayTexts(away: ProviderAway, locale: AppLocale, region: string): [SheetText, SheetText] {
  const { name, city } = away;
  if (away.kind === 'departed') {
    return [
      { key: away.bikesStay ? 'departedScooters.title' : 'departed.title', values: { name, city } },
      { key: 'departed.body', values: { name, city, date: formatDayOfYear(away.left.slice(5), locale, region) } },
    ];
  }
  const title: SheetText = { key: 'onBreak.title', values: { name } };
  if (away.back) {
    return [title, { key: 'onBreak.back', values: { name, city, month: formatMonth(Number(away.back.slice(5, 7)), locale, region) } }];
  }
  return [title, { key: away.untilClear ? 'onBreak.untilClear' : 'onBreak.unknown', values: { name, city } }];
}
