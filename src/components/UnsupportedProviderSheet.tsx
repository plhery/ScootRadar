'use client';

import { useState } from 'react';
import type { UnshownProvider } from '@/lib/dockModel';
import { useI18n } from '@/lib/i18n';
import ModalSheet from './ModalSheet';

interface UnsupportedProviderSheetProps {
  /** The provider whose greyed chip or row was tapped; null while the sheet is closed. */
  provider: UnshownProvider | null;
  onClose: () => void;
}

/**
 * Why a provider that runs here is greyed: ScootRadar no longer shows its scooters in this area, as Ryde's in the
 * towns its rider map was read for until 14 December 2026 (data/unsupported-providers.json), or doesn't show them
 * yet (data/not-yet-providers.json). Either way, they are in the provider's own app.
 */
export default function UnsupportedProviderSheet({ provider, onClose }: UnsupportedProviderSheetProps) {
  const { t } = useI18n();
  // Kept while the sheet closes, so that its text does not go blank as it slides away.
  const [shown, setShown] = useState(provider);
  if (provider !== null && provider !== shown) setShown(provider);
  const name = shown?.name ?? '';
  const notYet = shown?.notYet ?? false;
  return (
    <ModalSheet
      open={provider !== null}
      title={t(notYet ? 'notYet.title' : 'unsupported.title', { name })}
      action={<button type="button" className="done-button" onClick={onClose}>{t('unsupported.ok')}</button>}
      onClose={onClose}
    >
      <p className="unsupported-body">{t(notYet ? 'notYet.body' : 'unsupported.body', { name })}</p>
    </ModalSheet>
  );
}
