'use client';

import { track } from '@/lib/analytics';

import { useId, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import type { NotYetBrand } from '@/generated/scooterApi';
import type { MapStyleName, ThemeName } from '@/lib/clientParams';
import { awayEmoji, unshownLabel, unshownNote, type ProviderAway, type UnshownProvider } from '@/lib/dockModel';
import { languageNamer } from '@/lib/formatLocale';
import { SUPPORTED_LOCALES, useI18n, type AppLocale, type LocaleChoice, type TranslationKey } from '@/lib/i18n';
import { formatMinimumRange, rangeFilterHelp, rangeScale, rangeSteps, rangeStepsMeters } from '@/lib/rangeSlider';
import { SITE } from '@/lib/site';
import { isSingular } from '@/lib/uiText';
import { showsBikes, VEHICLE_MODES, type VehicleMode } from '@/lib/vehicleMode';
import type { ProviderGroup, ProviderKind } from '@/lib/providerKinds';
import { vehicleWord } from '@/lib/vehicleWords';
import { measurementSystem, type UnitsChoice } from '@/lib/walking';
import { PROVIDERS, PROVIDER_KEYS } from '@/lib/types';
import { providerSurfaceColor } from '@/lib/providerColor';
import { selectionFeedback } from '@/lib/feedback';
import { APP_STORE_ON, appStoreUrl } from '@/lib/appStore';
import { useIPhone } from '@/lib/useIPhone';
import { FDROID_PAGE, playStoreUrl } from '@/lib/playTest';
import { PLAY_TEST_COPY } from '@/lib/playTestCopy';
import { playTest, useFdroidView, usePlayTestAudience } from '@/lib/usePlayTest';
import Icon from './Icon';
import { CreditsList } from './MapCredits';
import ModalSheet from './ModalSheet';

const LOCALE_LABELS: Record<AppLocale, string> = {
  de: 'Deutsch',
  fr: 'Français',
  it: 'Italiano',
  nl: 'Nederlands',
  nb: 'Norsk',
  pt: 'Português',
  es: 'Español',
  is: 'Íslenska',
  en: 'English',
};

// In the same order whatever the language on screen, so that a row stays where it was tapped.
const LANGUAGES = [...SUPPORTED_LOCALES].sort((a, b) => LOCALE_LABELS[a].localeCompare(LOCALE_LABELS[b], 'en'));

/** The views the settings lead to, each from its row, by their headings. */
type SettingsView = 'language' | 'credits';
const SETTINGS_VIEWS: Record<SettingsView, TranslationKey> = { language: 'set.language', credits: 'set.credits' };

const THEMES: { name: ThemeName; label: TranslationKey }[] = [
  { name: 'auto', label: 'set.auto' },
  { name: 'light', label: 'set.light' },
  { name: 'dark', label: 'set.dark' },
];

// "km" and "mi" are written the same in every language, and spoken in full by their labels.
const UNITS: { name: UnitsChoice; label: TranslationKey; symbol?: string }[] = [
  { name: 'auto', label: 'set.auto' },
  { name: 'metric', label: 'set.kilometres', symbol: 'km' },
  { name: 'imperial', label: 'set.miles', symbol: 'mi' },
];

// What the map shows, in beta: the default first.
const VEHICLE_LABELS: Record<VehicleMode, TranslationKey> = { scooter: 'filter.scooters', bike: 'filter.bikes', both: 'filter.both' };

const MAP_STYLES: { name: MapStyleName; label: TranslationKey }[] = [
  { name: 'calm', label: 'set.calm' },
  { name: 'detailed', label: 'set.detailed' },
];

/** How long the range slider rests on a minimum before it is counted (range_filter), as in the apps. */
const RANGE_REST_MS = 1000;

interface ControlSheetProps {
  open: boolean;
  panel: 'filters' | 'settings';
  /** The range minimum in metres, 0 for none; the slider shows it on a step of the units in use. */
  minRange: number;
  /**
   * What the map shows, chosen at the top of the filters (bikes in beta): scooters, the default, bikes, or both.
   * With bikes alone the range, a scooter's, is not offered; with both it says it is the scooters'.
   */
  vehicles?: VehicleMode;
  /**
   * How far a full battery takes each app's scooters in view that say only their battery, in metres
   * (response.batteryRanges): the line under the slider says what battery they need.
   */
  batteryRanges: Readonly<Record<string, number>>;
  /** The providers whose scooters are shown, whose range help the slider gives. */
  enabledProviders: ReadonlySet<string>;
  /**
   * The lists of providers: one, of the chosen type, with Scooters or Bikes chosen; with Both a list of each type
   * under its own heading (Desk [552], design A). Each with the providers in view, its type's count of each in view
   * with the range minimum whether or not it is ticked, and its ticks.
   */
  providerGroups: readonly ProviderGroup[];
  /** Providers that are not sharing data right now and so have nothing in view, from providerHealth(). */
  downProviders: readonly string[];
  /**
   * Providers that run in view but ScootRadar no longer shows there (unsupportedProviders.ts): greyed rows after the
   * scooters' others, with no tick; a tap explains why (onUnsupportedInfo).
   */
  unsupportedProviders?: readonly string[];
  /** Brands known to run in view that ScootRadar doesn't show yet (meta.notYet): greyed rows after those. */
  notYetBrands?: readonly NotYetBrand[];
  /**
   * Providers that left the view's town within about a month (👋) or put their scooters away for the season (☃️),
   * from providersAway(): greyed rows before those, with the emoji; a tap says when they left or come back.
   */
  awayProviders?: readonly ProviderAway[];
  onUnsupportedInfo?: (provider: UnshownProvider) => void;
  hasActiveFilters: boolean;
  /** What the map shows with the current choices; null while the answer is on its way. */
  showCount: number | null;
  /** Automatic follows the system. */
  theme: ThemeName;
  mapStyle: MapStyleName;
  /** The operators' zones over the map, a preview. */
  zones: boolean;
  /** The operators' parking bays on the map, from street level: on unless turned off in the filters. */
  parking: boolean;
  onClose: () => void;
  /** In metres, a whole step of the units in use, as the slider moves. */
  onMinRangeChange: (meters: number) => void;
  onVehiclesChange?: (vehicles: VehicleMode) => void;
  onProviderToggle: (provider: string, kind: ProviderKind) => void;
  onResetFilters: () => void;
  onThemeChange: (theme: ThemeName) => void;
  onMapStyleChange: (style: MapStyleName) => void;
  onZonesChange: (zones: boolean) => void;
  onParkingChange: (parking: boolean) => void;
}

export default function ControlSheet({
  open,
  panel,
  minRange,
  vehicles = 'scooter',
  batteryRanges,
  enabledProviders,
  providerGroups,
  downProviders,
  unsupportedProviders = [],
  notYetBrands = [],
  awayProviders = [],
  onUnsupportedInfo = () => {},
  hasActiveFilters,
  showCount,
  theme,
  mapStyle,
  zones,
  parking,
  onClose,
  onMinRangeChange,
  onVehiclesChange,
  onProviderToggle,
  onResetFilters,
  onThemeChange,
  onMapStyleChange,
  onZonesChange,
  onParkingChange,
}: ControlSheetProps) {
  const i18n = useI18n();
  const { t, locale, localeChoice, unitsRegion, units, setUnits, formatNumber } = i18n;
  const rangeTitleId = useId();
  const rangeHelpId = useId();
  const rangeScootersId = useId();
  const vehiclesHelpId = useId();
  const zonesHelpId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const languageRowRef = useRef<HTMLButtonElement>(null);
  const creditsRowRef = useRef<HTMLButtonElement>(null);
  const iPhone = useIPhone();
  // The Android app on Google Play, for whom it is (src/lib/playTest.ts).
  const android = usePlayTestAudience() === true;
  const playCopy = PLAY_TEST_COPY[locale];
  const [viewShown, setViewShown] = useState<SettingsView | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  // The settings open on their first view, whatever they showed when they were closed.
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setViewShown(null);
  }
  const filters = panel === 'filters';
  const view = filters ? null : viewShown;
  const tap = (action: () => void) => () => { selectionFeedback(); action(); };

  // Committed within the tap, so that the focus can follow to where the view changed.
  const showView = (next: SettingsView) => () => {
    selectionFeedback();
    flushSync(() => setViewShown(next));
    titleRef.current?.focus();
  };
  // Back on the first view, the focus is on the row that led away from it.
  const hideView = () => {
    const row = view === 'language' ? languageRowRef : creditsRowRef;
    selectionFeedback();
    flushSync(() => setViewShown(null));
    row.current?.focus();
  };

  // Whole kilometres, or whole miles where lengths are in miles; "5 km+", spoken "5 km or more".
  const rangeSystem = measurementSystem(unitsRegion, units);
  // What Automatic writes in here, "Automatic (mi)", as Peek's settings say it: miles in London are no surprise then.
  const automaticMiles = measurementSystem(unitsRegion) !== 'metric';
  const automaticSymbol = automaticMiles ? 'mi' : 'km';
  const automaticName = `${t('set.auto')} (${t(automaticMiles ? 'set.miles' : 'set.kilometres')})`;
  const rangeMax = rangeScale(rangeSystem).max;
  const rangeStep = rangeSteps(minRange, rangeSystem);
  const rangeLabel = formatMinimumRange(minRange, i18n);
  // What battery the scooters that say only their battery need, of each app switched on, and that those saying
  // neither are hidden: the slider's description while a minimum is set.
  const rangeHelp = rangeStep > 0
    ? rangeFilterHelp(minRange, batteryRanges, provider => enabledProviders.has(provider), i18n)
    : null;
  // With bikes alone the range filters nothing, and is not shown; with both, it says whose it is.
  const rangeShown = vehicles !== 'bike';
  const rangeDescribedBy = [rangeHelp ? rangeHelpId : null, vehicles === 'both' ? rangeScootersId : null].filter(Boolean).join(' ');
  // A drag of the slider, or the arrow keys pressed one after another, passes many steps and is one choice: the
  // minimum is counted where it rests a second, as the apps count it, even once the sheet is closed. One left where
  // the slider started, after a drag away and back, is no choice and is not counted.
  const rangeCounting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rangeStart = useRef<number | null>(null);
  // In catalogue order, as the iOS filters list them. With Both, a group without a provider is left out, heading and all.
  const awayKeys = new Set(awayProviders.map(away => away.provider));
  const groups = providerGroups.map(group => ({
    kind: group.kind,
    providers: PROVIDER_KEYS.filter(key => group.providers.includes(key)).map(key => ({
      key,
      ...PROVIDERS[key],
      count: group.counts[key] ?? 0,
      enabled: group.enabled.has(key),
      // Like the dashed chip in the dock.
      down: downProviders.includes(key),
    })),
    // Scooters' alone, as the dock's chips (Ryde's town maps were of scooters).
    unsupported: group.kind === 'scooter'
      ? [
          ...awayProviders.filter(away => !group.providers.includes(away.provider))
            .map(away => ({ key: away.provider, name: away.name, initial: PROVIDERS[away.provider]?.initial ?? away.name.charAt(0),
              notYet: false, away: away as ProviderAway | undefined })),
          ...PROVIDER_KEYS.filter(key => unsupportedProviders.includes(key) && !group.providers.includes(key) && !awayKeys.has(key))
            .map(key => ({ key, name: PROVIDERS[key].name, initial: PROVIDERS[key].initial, notYet: false, away: undefined })),
          ...notYetBrands.filter(brand => !group.providers.includes(brand.id) && !unsupportedProviders.includes(brand.id)
              && !awayKeys.has(brand.id))
            .map(brand => ({ key: brand.id, name: brand.name, initial: PROVIDERS[brand.id]?.initial ?? brand.name.charAt(0).toUpperCase(),
              notYet: true, away: undefined })),
        ]
      : [],
  })).filter((group, _, all) => all.length === 1 || group.providers.length + group.unsupported.length > 0);
  const grouped = providerGroups.length > 1;

  return (
    <ModalSheet
      open={open}
      title={t(filters ? 'filter.title' : view ? SETTINGS_VIEWS[view] : 'set.title')}
      titleRef={titleRef}
      back={view ? { label: t('set.title'), onClick: hideView } : undefined}
      action={filters ? (
        <button type="button" className="sheet-reset" disabled={!hasActiveFilters} onClick={tap(onResetFilters)}>
          {t('filter.reset')}
        </button>
      ) : undefined}
      footer={filters ? (
        // Filters apply as they are chosen, so this is the count on the map.
        <button type="button" className="sheet-primary" aria-live="polite" onClick={tap(onClose)}>
          {showCount === null
            ? t(vehicleWord('dock.finding', vehicles))
            : t(vehicleWord(isSingular(showCount, locale) ? 'filter.show.one' : 'filter.show.other', vehicles), { count: formatNumber(showCount) })}
        </button>
      ) : undefined}
      onClose={onClose}
    >
      {filters ? (
        <>
          <section className="settings-section">
            <h3>
              {t('filter.vehicles')}{' '}
              <span className="beta-tag">{t('filter.beta')}</span>
            </h3>
            <div
              className="seg"
              role="group"
              aria-label={t('filter.vehicles')}
              aria-describedby={showsBikes(vehicles) ? vehiclesHelpId : undefined}
              style={
                {
                  '--segment-index': VEHICLE_MODES.indexOf(vehicles),
                  '--segment-count': VEHICLE_MODES.length,
                } as CSSProperties
              }
            >
              <span className="seg-indicator" aria-hidden="true" />
              {VEHICLE_MODES.map(mode => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={vehicles === mode}
                  onClick={() => {
                    if (vehicles === mode) return;
                    selectionFeedback();
                    onVehiclesChange?.(mode);
                  }}
                >
                  {t(VEHICLE_LABELS[mode])}
                </button>
              ))}
            </div>
            {showsBikes(vehicles) && <p id={vehiclesHelpId} className="filter-help">{t('filter.bikesNew')}</p>}
          </section>
          {rangeShown && <section className="settings-section">
            {/* The slider says its value itself. */}
            <div className="filter-heading">
              <h3 id={rangeTitleId}>{t('filter.range')}</h3>
              <span className="filter-value" aria-hidden="true">{rangeLabel ? `${rangeLabel}+` : t('filter.any')}</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={rangeMax}
              step={1}
              value={rangeStep}
              aria-labelledby={rangeTitleId}
              aria-valuetext={rangeLabel ? t('filter.rangeValue', { distance: rangeLabel }) : t('filter.any')}
              aria-describedby={rangeDescribedBy || undefined}
              style={{ '--range-ratio': rangeStep / rangeMax } as CSSProperties}
              onChange={event => {
                const step = Number(event.currentTarget.value);
                if (step === rangeStep) return;
                const meters = rangeStepsMeters(step, rangeSystem);
                selectionFeedback();
                clearTimeout(rangeCounting.current);
                const start = rangeStart.current ??= minRange;
                rangeCounting.current = setTimeout(() => {
                  rangeStart.current = null;
                  if (meters !== start) track('range_filter', { value: meters });
                }, RANGE_REST_MS);
                onMinRangeChange(meters);
              }}
            />
            {rangeHelp && <p id={rangeHelpId} className="filter-help">{rangeHelp}</p>}
            {vehicles === 'both' && <p id={rangeScootersId} className="filter-help">{t('filter.rangeScooters')}</p>}
          </section>}
          {/* The operators' parking spots, which a rider looking for a vehicle alone may hide (GitHub issue #16): the
              scooter apps' bays, their P markers, and the bike apps' spots, whose bikes are then drawn as free ones
              (Desk [540]). A dock, as Beryl's or Citi Bike's, is a station and stays. */}
          <section className="settings-section">
            <label className="zone-toggle filter-toggle">
              {t('filter.parking')}
              <input
                type="checkbox"
                role="switch"
                checked={parking}
                onChange={event => { selectionFeedback(); onParkingChange(event.currentTarget.checked); }}
              />
            </label>
          </section>
          <section className="settings-section">
            <h3>{t('filter.providers')}</h3>
            {/* No provider operates in this part of the map. */}
            {groups.every(group => group.providers.length + group.unsupported.length === 0) && (
              <div className="settings-group provider-options" role="group" aria-label={t('filter.providers')}>
                <p className="provider-none">{t(vehicleWord('coverage.title', vehicles))}</p>
              </div>
            )}
            {groups.filter(group => group.providers.length + group.unsupported.length > 0).map(group => {
              const heading = t(group.kind === 'bike' ? 'filter.bikes' : 'filter.scooters');
              return (
                <div key={group.kind} className="provider-group">
                  {grouped && (
                    <h4 className="provider-kind">
                      <Icon name={group.kind} size={14} />
                      {heading}
                    </h4>
                  )}
                  <div className="settings-group provider-options" role="group" aria-label={grouped ? heading : t('filter.providers')}>
                    {group.providers.map((provider) => (
                      <button
                        key={provider.key}
                        type="button"
                        className={provider.down ? 'provider-down' : undefined}
                        aria-pressed={provider.enabled}
                        aria-label={provider.down
                          ? t('dock.down.chip', { name: provider.name })
                          : t('providers.toggleLabel', {
                              name: provider.name,
                              count: formatNumber(provider.count),
                              state: t(provider.enabled ? 'providers.selected' : 'providers.notSelected'),
                            })}
                        onClick={tap(() => onProviderToggle(provider.key, group.kind))}
                      >
                        <span
                          className="provider-symbol"
                          style={{ '--provider-color': providerSurfaceColor(provider.key, provider.color) } as CSSProperties}
                        >
                          {provider.initial}
                        </span>
                        <span className="provider-copy">
                          <span>{provider.name}</span>
                          {provider.down && <span className="provider-note">{t('filter.down')}</span>}
                        </span>
                        {!provider.down && <span className="provider-count">{formatNumber(provider.count)}</span>}
                        {/* A check when shown, an empty circle when hidden, a dashed one when chosen but without data. */}
                        <span className="provider-check">
                          {provider.enabled && !provider.down && <Icon name="check" size={14} />}
                        </span>
                      </button>
                    ))}
                    {group.unsupported.map((provider) => (
                      <button
                        key={provider.key}
                        type="button"
                        className="provider-unsupported"
                        aria-haspopup="dialog"
                        aria-label={t(unshownLabel(provider), { name: provider.name })}
                        onClick={tap(() => onUnsupportedInfo({ provider: provider.key, name: provider.name, notYet: provider.notYet,
                          away: provider.away }))}
                      >
                        <span className="provider-symbol">{provider.initial}</span>
                        <span className="provider-copy">
                          <span>{provider.name}</span>
                          <span className="provider-note">{t(unshownNote(provider))}</span>
                        </span>
                        {provider.away
                          ? <span className="chip-away" aria-hidden="true">{awayEmoji(provider.away)}</span>
                          : <Icon name="info" size={18} className="chip-info" />}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        </>
      ) : view === 'credits' ? (
        <div className="settings-group credits-rows">
          <CreditsList />
        </div>
      ) : view === 'language' ? (
        <LanguageList />
      ) : (
        <>
          <section className="settings-section">
            <h3>{t('set.appearance')}</h3>
            <div
              className="seg"
              role="group"
              aria-label={t('set.appearance')}
              style={
                {
                  '--segment-index': THEMES.findIndex(({ name }) => name === theme),
                  '--segment-count': THEMES.length,
                } as CSSProperties
              }
            >
              <span className="seg-indicator" aria-hidden="true" />
              {THEMES.map(({ name, label }) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={theme === name}
                  onClick={() => {
                    if (theme === name) return;
                    selectionFeedback();
                    onThemeChange(name);
                  }}
                >
                  {t(label)}
                </button>
              ))}
            </div>
          </section>
          <section className="settings-section">
            <h3>{t('set.map')}</h3>
            <div className="map-style-options" role="group" aria-label={t('set.map')}>
              {MAP_STYLES.map(({ name, label }) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={mapStyle === name}
                  onClick={() => {
                    if (mapStyle === name) return;
                    selectionFeedback();
                    onMapStyleChange(name);
                  }}
                >
                  <span className={`map-style-preview map-style-${name}`} aria-hidden="true">
                    <span />
                  </span>
                  {t(label)}
                </button>
              ))}
            </div>
            <label className="zone-toggle">
              {t('set.zones')}
              <input
                type="checkbox"
                role="switch"
                checked={zones}
                aria-describedby={zonesHelpId}
                onChange={event => { selectionFeedback(); onZonesChange(event.currentTarget.checked); }}
              />
            </label>
            <p id={zonesHelpId} className="settings-help">{t('set.zonesHelp')}</p>
          </section>
          <section className="settings-section">
            <h3>{t('set.language')}</h3>
            {/* The language on screen, with Automatic beside it while it is the browser's. */}
            <div className="settings-group about-rows">
              <button ref={languageRowRef} type="button" onClick={showView('language')}>
                <span lang={locale}>{LOCALE_LABELS[locale]}</span>
                <span className="row-value">
                  {localeChoice === 'auto' && t('set.languageAuto')}
                  <Icon name="chevron" size={16} strokeWidth={2.2} />
                </span>
              </button>
            </div>
          </section>
          <section className="settings-section">
            <h3>{t('set.units')}</h3>
            {/* Automatic writes lengths and speeds as the time zone's region does, and says which (walking.ts). */}
            <div
              className="seg"
              role="group"
              aria-label={t('set.units')}
              style={
                {
                  '--segment-index': UNITS.findIndex(({ name }) => name === units),
                  '--segment-count': UNITS.length,
                } as CSSProperties
              }
            >
              <span className="seg-indicator" aria-hidden="true" />
              {UNITS.map(({ name, label, symbol }) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={units === name}
                  aria-label={symbol ? t(label) : automaticName}
                  onClick={() => {
                    if (units === name) return;
                    selectionFeedback();
                    track('units_change', { result: name });
                    setUnits(name);
                  }}
                >
                  {symbol ?? `${t(label)} (${automaticSymbol})`}
                </button>
              ))}
            </div>
          </section>
          <section className="settings-section">
            <h3>{t('set.about')}</h3>
            <div className="settings-group about-rows">
              {iPhone && APP_STORE_ON && (
                <a href={appStoreUrl('web-map-settings')}>
                  <span className="app-row-name">
                    {/* eslint-disable-next-line @next/next/no-img-element -- The app's own icon, kept offline with the map. */}
                    <img className="app-row-icon" src="/icon-180.png" alt="" width={30} height={30} />
                    {t('set.iphoneApp')}
                  </span>
                  <span className="row-value">
                    App Store
                    <Icon name="chevron" size={16} strokeWidth={2.2} />
                  </span>
                </a>
              )}
              {android && (
                <a href={playStoreUrl('web-map-settings')} onClick={() => playTest.followed('settings')}>
                  <span className="app-row-name">
                    {/* eslint-disable-next-line @next/next/no-img-element -- The app's own icon, kept offline with the map. */}
                    <img className="app-row-icon" src="/icon-180.png" alt="" width={30} height={30} />
                    {playCopy.app}
                  </span>
                  <span className="row-value">
                    Google Play
                    <Icon name="chevron" size={16} strokeWidth={2.2} />
                  </span>
                </a>
              )}
              {android && FDROID_PAGE && <FdroidRow href={FDROID_PAGE} name={playCopy.app} />}
              <button ref={creditsRowRef} type="button" onClick={showView('credits')}>
                {t('set.credits')}
                <Icon name="chevron" size={16} strokeWidth={2.2} />
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- The notice is loaded as a page of its own, as it always was. */}
              <a href="/privacy">
                {t('set.privacy')}
                <Icon name="chevron" size={16} strokeWidth={2.2} />
              </a>
              <a href={SITE.SOURCE_URL} target="_blank" rel="noreferrer">
                {t('set.source')}
                <Icon name="chevron" size={16} strokeWidth={2.2} />
              </a>
            </div>
          </section>
        </>
      )}
    </ModalSheet>
  );
}

/** The Android app's second row, under Google Play's: its page in F-Droid's catalog. */
function FdroidRow({ href, name }: { href: string; name: string }) {
  const row = useFdroidView('settings');
  return (
    <a ref={row} href={href} onClick={() => playTest.fdroidFollowed('settings')}>
      <span className="app-row-name">
        {/* eslint-disable-next-line @next/next/no-img-element -- The app's own icon, kept offline with the map. */}
        <img className="app-row-icon" src="/icon-180.png" alt="" width={30} height={30} />
        {name}
      </span>
      <span className="row-value">
        F-Droid
        <Icon name="chevron" size={16} strokeWidth={2.2} />
      </span>
    </a>
  );
}

/**
 * Automatic, which follows the browser, then every language by its own name. A tap switches at once and stays on the
 * list; a language that can't be loaded, as without a connection, says so in its row, and the one before stays.
 */
function LanguageList() {
  const { t, locale, localeChoice, browserLocale, setLocale, failedChoice } = useI18n();
  const helpId = useId();
  const nameOf = languageNamer(locale);
  // "German" beside "Deutsch", as the language on screen calls it, unless that is the same name.
  // Norwegian is "Norwegian" beside "Norsk", not "Norwegian Bokmål".
  const nameOnScreen = (language: AppLocale) => {
    const name = nameOf(language);
    const capitalised = name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
    return capitalised === LOCALE_LABELS[language] ? null : capitalised;
  };
  const choose = (choice: LocaleChoice) => () => {
    if (choice === localeChoice) return;
    selectionFeedback();
    track('language_change', { language: choice });
    setLocale(choice);
  };

  return (
    <>
      {/* For screen readers, as it happens; the row says it to everyone. */}
      <p className="sr-only" role="alert">{failedChoice && t('set.languageFailed')}</p>
      <div className="settings-section">
        <div className="settings-group language-rows">
          <button type="button" aria-pressed={localeChoice === 'auto'} aria-describedby={helpId} onClick={choose('auto')}>
            <span className="language-copy">
              <span>{t('set.languageAuto')}</span>
              <span className="language-note">
                {failedChoice === 'auto' ? t('set.languageFailed') : t('set.languageBrowser', { language: LOCALE_LABELS[browserLocale] })}
              </span>
            </span>
            {localeChoice === 'auto' && <Icon name="check" size={20} strokeWidth={2.4} />}
          </button>
        </div>
        <p id={helpId} className="settings-help">{t('set.languageHelp')}</p>
      </div>
      <div className="settings-section">
        <div className="settings-group language-rows">
          {LANGUAGES.map((language) => {
            const other = nameOnScreen(language);
            return (
              <button key={language} type="button" aria-pressed={localeChoice === language} onClick={choose(language)}>
                {failedChoice === language ? (
                  <span className="language-copy">
                    <span lang={language}>{LOCALE_LABELS[language]}</span>
                    <span className="language-note">{t('set.languageFailed')}</span>
                  </span>
                ) : (
                  <span className="language-copy language-copy-inline">
                    <span lang={language}>{LOCALE_LABELS[language]}</span>
                    {other && <span className="language-note">{other}</span>}
                  </span>
                )}
                {localeChoice === language && <Icon name="check" size={20} strokeWidth={2.4} />}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
