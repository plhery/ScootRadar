'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { selectionFeedback } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { failureReasonKey, type LoadFailure } from '@/lib/loadFailure';
import type { LiveLocationError } from '@/lib/useLiveLocation';
import { formatUiText, type UiText } from '@/lib/uiText';
import type { VehicleMode } from '@/lib/vehicleMode';
import { vehicleText, vehicleWord } from '@/lib/vehicleWords';
import { useFocusHandover } from '@/lib/useFocusHandover';
import Icon from './Icon';
import RetryButton from './RetryButton';

interface MapNoticesProps {
  /** Why scooters could not be loaded; null when there is nothing to say. */
  loadFailure: LoadFailure | null;
  /** A request for scooters is running. */
  loading: boolean;
  /** Why the last attempt to locate failed; null once it is dismissed or retried. */
  locationError: LiveLocationError | null;
  /** Nobody has touched the page for half an hour, so the scooters no longer refresh until a touch. */
  paused?: boolean;
  /** The server behind the scooter data is down for maintenance: what to say, from maintenanceNotice(). */
  maintenance?: UiText[] | null;
  hidden: boolean;
  onRetryLoad: () => void;
  onRetryLocate: () => void;
  /** Opens the steps that turn location back on for this site. */
  onSeeHow: () => void;
  onSearchPlace: () => void;
  onDismissLocation: () => void;
  /** Under them, while nothing went wrong: the invitation to test the Android app. */
  children?: ReactNode;
  /** What the map shows, which the notices name: scooters, bikes, or both. */
  vehicles?: VehicleMode;
}

/** Each of its buttons but "See how" closes it, and the focus goes on to the search bar with them. */
function LocationCard({ children }: { children: ReactNode }) {
  const cardRef = useRef<HTMLDivElement>(null);
  useFocusHandover(cardRef);
  return <div ref={cardRef} className="location-card glass">{children}</div>;
}

/** What went wrong, under the search bar: scooters that did not load, a location that is off or not found. */
export default function MapNotices({
  loadFailure,
  loading,
  locationError,
  paused = false,
  maintenance = null,
  hidden,
  onRetryLoad,
  onRetryLocate,
  onSeeHow,
  onSearchPlace,
  onDismissLocation,
  children,
  vehicles = 'scooter',
}: MapNoticesProps) {
  const i18n = useI18n();
  const { t } = i18n;
  const stackRef = useRef<HTMLDivElement>(null);
  const tap = (action: () => void) => () => { selectionFeedback(); action(); };

  useLayoutEffect(() => {
    const stack = stackRef.current;
    if (!stack) return;
    // The compass and zoom buttons share this corner on narrow screens; they
    // move down by the height of whatever is shown here.
    const update = () => {
      const height = Math.ceil(stack.getBoundingClientRect().height);
      document.documentElement.style.setProperty('--notices-h', height > 0 ? `${height + 8}px` : '0px');
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stack);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--notices-h');
    };
  }, []);

  return (
    <div ref={stackRef} className="map-notices" inert={hidden} aria-hidden={hidden}>
      {loadFailure && !paused && (
        <div className="load-banner glass" role="alert">
          <Icon name="warning" size={17} strokeWidth={2.2} />
          <span>{t(vehicleWord(failureReasonKey(loadFailure), vehicles))}</span>
          <RetryButton busy={loading} onRetry={onRetryLoad}>{t('dock.tryAgain')}</RetryButton>
        </div>
      )}
      {/* Always there: a screen reader says what comes to stand in an announcing
          element that is already on the page, not one that arrives with its text. */}
      <div className="map-status" role="status">
        {/* Any touch, click or key refreshes, wherever it lands (useScooterData). */}
        {/* Calm: no warning and no button, as the map asks again by itself, and gone once the data is back. */}
        {maintenance && !loadFailure && !paused && (
          <div className="load-banner paused-banner maintenance-banner glass">
            <Icon name="clock" size={17} strokeWidth={2.2} />
            <span>{maintenance.map(line => formatUiText(vehicleText(line, vehicles), i18n)).join(' ')}</span>
          </div>
        )}
        {paused && (
          <div className="load-banner paused-banner glass">
            <Icon name="refresh" size={17} strokeWidth={2.2} />
            <span>{t('dock.paused')}</span>
          </div>
        )}
        {locationError && (
          <LocationCard>
            <span className="location-card-symbol">
              <Icon name="locationOff" size={19} />
            </span>
            <div className="location-card-copy">
              {locationError === 'denied' ? (
                <>
                  <strong>{t('loc.off.title')}</strong>
                  <p>{t('loc.off.body')}</p>
                </>
              ) : (
                <strong>{t('loc.notFound')}</strong>
              )}
              <div className="location-card-actions">
                {locationError === 'denied' ? (
                  <>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={(event) => {
                        // Safari does not focus a button that is tapped: the sheet returns the focus here when it closes.
                        event.currentTarget.focus({ preventScroll: true });
                        selectionFeedback();
                        onSeeHow();
                      }}
                    >
                      {t('loc.seeHow')}
                    </button>
                    <button type="button" onClick={tap(onSearchPlace)}>{t('loc.searchPlace')}</button>
                  </>
                ) : (
                  <button type="button" onClick={tap(onRetryLocate)}>{t('loc.tryAgain')}</button>
                )}
              </div>
            </div>
            <button
              type="button"
              className="location-card-close"
              onClick={tap(onDismissLocation)}
              aria-label={t('loc.dismiss')}
            >
              <Icon name="close" size={17} />
            </button>
          </LocationCard>
        )}
      </div>
      {!loadFailure && !maintenance && !locationError && children}
    </div>
  );
}
