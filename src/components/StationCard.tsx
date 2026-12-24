'use client';

import type { CSSProperties } from 'react';
import { track } from '@/lib/analytics';
import { selectionFeedback } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { providerInkColor, providerSurfaceColor } from '@/lib/providerColor';
import { operatorAppLink, operatorSite, rentalLinkForPlatform, rentalPlatform } from '@/lib/rentalLinks';
import { PROVIDERS, type BikeStation } from '@/lib/types';
import { isSingular } from '@/lib/uiText';
import { walkingMinutes, type WalkEstimate } from '@/lib/walking';
import Icon from './Icon';
import { Figure } from './ScooterCard';
import { WalkButton, WalkStatus, type CardWalk } from './WalkAction';

export interface SelectedStation {
  station: BikeStation;
  /** Null without an origin: neither your location nor a searched place. */
  walk: WalkEstimate | null;
}

interface StationCardProps {
  selection: SelectedStation;
  onClose: () => void;
  /** Directions, and the way it draws on the map. */
  walk: CardWalk;
}

/** "Lime parking spot", "Beryl station": what a station is, by its app. */
export function stationLabelKey(station: BikeStation) {
  return station.virtual ? 'station.label.virtual' as const : 'station.label.dock' as const;
}

/**
 * What the dock shows for the selected bike station (docs/bikes-beta.md, "Stations"): whose it is, the bikes to
 * rent there and how many of them are electric or cargo bikes, the places to return one, the walk, and its app.
 */
export default function StationCard({ selection, onClose, walk: cardWalk }: StationCardProps) {
  const { t, formatNumber, locale } = useI18n();
  const { station, walk } = selection;
  const provider = PROVIDERS[station.provider];
  const name = provider?.name ?? station.provider;
  const walkLine = walk && t(walk.place ? 'bay.walkFrom' : 'bay.walk', {
    minutes: formatNumber(walkingMinutes(walk.distanceM)),
    ...(walk.place ? { place: walk.place } : {}),
  });
  // Empty for Lime's and Pony's parking spots, which their feeds name by codes, and PubliBike's, unnamed.
  const place = station.name.trim();
  const closed = !station.renting;
  // All electric, as Lime's: "e-bikes to rent"; some, as Beryl's: how many, beside.
  const allElectric = station.bikes > 0 && station.ebikes === station.bikes;
  const mixed = station.ebikes > 0 && station.ebikes < station.bikes;
  // Its cargo bikes, as nextbike's CARGObikes, counted among its bikes, electric or not.
  const cargo = station.cargo ?? 0;
  const one = (count: number) => isSingular(count, locale);
  const bikesLabel = allElectric
    ? t(one(station.bikes) ? 'station.figure.ebikes.one' : 'station.figure.ebikes.other')
    : t(one(station.bikes) ? 'station.figure.bikes.one' : 'station.figure.bikes.other');

  const platform = typeof navigator === 'undefined' ? 'web' : rentalPlatform(navigator.userAgent, navigator.maxTouchPoints);
  const stationLink = rentalLinkForPlatform(station, platform);
  const appLink = stationLink ? null : operatorAppLink(station.provider, platform);
  const site = stationLink || appLink ? null : operatorSite(station.provider);
  const rentalLink = stationLink ?? appLink ?? site;

  return (
    <div
      className="dock-card scooter-card station-card"
      style={{
        '--provider-color': providerSurfaceColor(station.provider, '#8e8e93'),
        '--provider-ink': providerInkColor(station.provider),
      } as CSSProperties}
    >
      <div className="card-head">
        <span className="card-symbol" aria-hidden="true">{provider?.initial ?? '?'}</span>
        <div className="card-title">
          <h2>{t(stationLabelKey(station), { name })}</h2>
          {(place || walkLine) && (
            <p>
              {place && <span dir="auto">{place}</span>}
              {place && walkLine && ' · '}
              {walkLine && <span className="bay-walk">{walkLine}</span>}
            </p>
          )}
        </div>
        <button
          type="button"
          className="card-close"
          onClick={() => {
            selectionFeedback();
            onClose();
          }}
          aria-label={t('station.close')}
        >
          <Icon name="close" size={17} />
        </button>
      </div>

      {closed ? (
        <p className="bay-notice bay-notice-required">
          <Icon name="info" size={17} />
          <span>{t('station.closed')}</span>
        </p>
      ) : (
        <div className="card-figures">
          <Figure value={formatNumber(station.bikes)} label={bikesLabel} spoken={`${formatNumber(station.bikes)} ${bikesLabel}`} />
          {mixed && (
            <Figure
              value={formatNumber(station.ebikes)}
              label={t('station.figure.electric')}
              spoken={`${formatNumber(station.ebikes)} ${t('station.figure.electric')}`}
            />
          )}
          {cargo > 0 && (
            <Figure
              value={formatNumber(cargo)}
              label={t(one(cargo) ? 'station.figure.cargo.one' : 'station.figure.cargo.other')}
              spoken={`${formatNumber(cargo)} ${t(one(cargo) ? 'station.figure.cargo.one' : 'station.figure.cargo.other')}`}
            />
          )}
          {station.virtual ? (
            <Figure value={t('station.noDock')} label={t('station.figure.noDock')} spoken={`${t('station.noDock')}, ${t('station.figure.noDock')}`} />
          ) : station.docks !== undefined && (
            <Figure
              value={formatNumber(station.docks)}
              label={t(one(station.docks) ? 'station.figure.docks.one' : 'station.figure.docks.other')}
              spoken={`${formatNumber(station.docks)} ${t(one(station.docks) ? 'station.figure.docks.one' : 'station.figure.docks.other')}`}
            />
          )}
        </div>
      )}

      <div className="card-actions">
        {rentalLink && !closed && (
          <a
            className="card-action-primary"
            href={rentalLink}
            target="_blank"
            rel="noreferrer"
            onClick={() => { track('rental_open', { provider: station.provider, target: 'station', ...(appLink && { result: 'app' }), ...(site && { result: 'site' }), ...(cargo > 0 && { cargo: true }) }); selectionFeedback(); }}
          >
            <Icon name="bike" size={18} />
            {t(site ? 'card.openSite' : 'card.openIn', { name })}
          </a>
        )}
        <WalkButton walk={cardWalk} lat={station.lat} lng={station.lng} provider={station.provider} target="station" primary={!rentalLink || closed} />
      </div>
      <WalkStatus view={cardWalk.view} />
    </div>
  );
}
