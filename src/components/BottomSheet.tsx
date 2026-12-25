'use client';

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { NearbyCoveredCity } from '@/lib/coveredCities';
import {
  formatCoverageCity,
  type DockChip,
  type DockChips,
  type DockIssue,
  type DockLead,
  type DockModel,
  type DockStatus,
  awayEmoji,
  type UnshownProvider,
  unshownLabel,
  unshownNote,
} from '@/lib/dockModel';
import { selectionFeedback } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { formatFilterSummary } from '@/lib/nothingToShow';
import { providerSurfaceColor } from '@/lib/providerColor';
import { PROVIDERS } from '@/lib/types';
import { formatUiText } from '@/lib/uiText';
import { focusMap } from '@/lib/useFocusHandover';
import type { VehicleMode } from '@/lib/vehicleMode';
import { vehicleNameKey, vehicleWord } from '@/lib/vehicleWords';
import { distanceParts, formatDistance } from '@/lib/walking';
import Icon from './Icon';
import ParkingCard, { type SelectedParking } from './ParkingCard';
import RetryButton from './RetryButton';
import StationCard, { stationLabelKey, type SelectedStation } from './StationCard';
import ScooterCard, { type SelectedVehicle } from './ScooterCard';
import type { CardWalk } from './WalkAction';

interface BottomSheetProps {
  /** What the dock shows while nothing is selected, from dockModel(). */
  dock: DockModel;
  /** Trouble with the data, for the line above a card, from dockIssue(). */
  issue: DockIssue | null;
  /** A scooter, a parking bay or a bike station, one at a time: selecting one clears the others. */
  selectedVehicle: SelectedVehicle | null;
  selectedParking: SelectedParking | null;
  selectedStation?: SelectedStation | null;
  /**
   * The desktop layout: the providers are a legend, one under the other, and
   * the card of a selected scooter or bay opens beside its marker instead of here.
   */
  desktop?: boolean;
  /** The marker of the selection; it gets the focus back when the card in the dock closes. */
  selectionAnchor: () => HTMLElement | null;
  hidden: boolean;
  onShowAllProviders: () => void;
  onProviderToggle: (provider: string) => void;
  /**
   * Explains why a provider is greyed, from its chip: no longer shown (DockChip.unsupported) or not shown yet
   * (DockChip.notYet).
   */
  onUnsupportedInfo?: (provider: UnshownProvider) => void;
  onClearSelection: () => void;
  onResetFilters: () => void;
  onEditFilters: () => void;
  /** Fetches at once; "Try again" exists only where a failure is shown. */
  onRetry: () => void;
  onCitySelect: (city: NearbyCoveredCity) => void;
  /** Shows bikes, from the card of a town of bikes alone with scooters chosen (dock.kind 'bikesHere'). */
  onShowBikes?: () => void;
  /** Opens the card of the nearest scooter, from the first line of the dock. */
  onSelectNearest: () => void;
  onLocate: () => void;
  /** The location asked for from a card is on its way. */
  locating?: boolean;
  /** Directions on the card of the selection, and the way it draws on the map. */
  walk: CardWalk;
  /** What the map shows, whose words the dock's own labels speak (the model's speak them already); scooters when absent. */
  vehicles?: VehicleMode;
}

function tap(action: () => void) {
  return () => {
    selectionFeedback();
    action();
  };
}

function StatusText({ status }: { status: DockStatus }) {
  const i18n = useI18n();
  return (
    <div className={`sheet-sub ${status.kind === 'failure' ? 'sheet-sub-warning' : ''}`}>
      {status.kind === 'live' && <span className="freshness-dot" aria-hidden="true" />}
      {status.kind === 'updating' && <span className="mini-spinner" aria-hidden="true" />}
      {status.kind === 'lastSeen' && <span className="faded-dot" aria-hidden="true" />}
      {status.kind === 'failure' && <Icon name="warning" size={13} strokeWidth={2.2} />}
      <span>{formatUiText(status.text, i18n)}</span>
    </div>
  );
}

/**
 * The first line of the dock while the walk starts on screen: how far the
 * nearest scooter is, whose it is and how long on foot. Pressing it opens its card.
 */
function LeadLine({ lead, vehicles, onSelect }: { lead: DockLead; vehicles: VehicleMode; onSelect: () => void }) {
  const i18n = useI18n();
  const { t, formatNumber } = i18n;
  const distance = distanceParts(lead.distanceM, i18n);
  const values = {
    name: lead.name,
    minutes: formatNumber(lead.minutes),
    distance: formatDistance(lead.distanceM, i18n),
    ...(lead.place ? { place: lead.place } : {}),
  };
  return (
    <button
      type="button"
      className="dock-lead"
      onClick={tap(onSelect)}
      aria-label={t(vehicleWord(lead.place ? 'dock.lead.ariaFrom' : 'dock.lead.aria', vehicles), values)}
    >
      <span className="dock-lead-figure">
        {distance.value}
        <small>{distance.unit}</small>
      </span>
      <span className="dock-lead-copy">
        <span className="dock-lead-label">{t(vehicleWord('dock.lead.label', vehicles))}</span>
        <span className="dock-lead-detail">
          <span
            className="chip-dot"
            style={{ background: providerSurfaceColor(lead.provider, '#8e8e93') }}
            aria-hidden="true"
          />
          {t(lead.place ? 'dock.lead.detailFrom' : 'dock.lead.detail', values)}
        </span>
      </span>
      <Icon name="chevron" size={18} className="dock-lead-chevron" />
    </button>
  );
}

/**
 * The chip of a provider ScootRadar no longer shows here, or of a brand it doesn't show yet: greyed, with an info icon
 * in place of a count, and no filter to toggle. It opens the explanation. So is that of a provider gone from here or on
 * a break (DockChip.away), with a waving hand or a snowman in place of the icon.
 */
function UnsupportedChip({ chip, className, onInfo, children }: {
  chip: DockChip;
  className: string;
  onInfo: (provider: UnshownProvider) => void;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      aria-label={t(unshownLabel(chip), { name: chip.name })}
      onClick={tap(() => onInfo({ provider: chip.provider, name: chip.name, notYet: chip.notYet,
        ...(chip.away ? { away: chip.away } : {}) }))}
    >
      <span className="chip-dot" aria-hidden="true" />
      {children ?? chip.name}
      {chip.away
        ? <span className="chip-away" aria-hidden="true">{awayEmoji(chip.away)}</span>
        : <Icon name="info" size={14} className="chip-info" />}
    </button>
  );
}

function ProviderChips({ chips, vehicles, onShowAll, onToggle, onInfo }: {
  chips: DockChips;
  vehicles: VehicleMode;
  onShowAll: () => void;
  onToggle: (provider: string) => void;
  onInfo: (provider: UnshownProvider) => void;
}) {
  const { t, formatNumber } = useI18n();
  const chipLabel = useChipLabel();
  return (
    <div className="chips" role="group" aria-label={t(vehicleWord('providers.filter', vehicles))}>
      <button
        type="button"
        className={`chip ${chips.allSelected ? 'chip-selected' : ''}`}
        onClick={() => {
          if (!chips.allSelected) selectionFeedback();
          onShowAll();
        }}
        aria-pressed={chips.allSelected}
        aria-label={t('providers.allLabel', { count: formatNumber(chips.allCount) })}
      >
        {t('providers.all')}
        <span className="chip-count">{formatNumber(chips.allCount)}</span>
      </button>
      {chips.providers.map((chip) => chip.unsupported || chip.notYet || chip.away ? (
        <UnsupportedChip key={chip.provider} chip={chip} className="chip chip-unsupported" onInfo={onInfo} />
      ) : (
        <button
          type="button"
          key={chip.provider}
          className={`chip ${chip.down ? 'chip-down' : chip.selected ? 'chip-selected' : ''}`}
          onClick={tap(() => onToggle(chip.provider))}
          aria-pressed={chip.enabled}
          aria-label={chipLabel(chip)}
        >
          <span
            className="chip-dot"
            style={{ background: providerSurfaceColor(chip.provider, PROVIDERS[chip.provider].color) }}
            aria-hidden="true"
          />
          {chip.name}
          {chip.down
            ? <Icon name="warning" size={14} className="chip-warning" />
            : <ChipCount chip={chip} className="chip-count" />}
        </button>
      ))}
    </div>
  );
}

/**
 * How many a provider has in view; with none counted but some faded where they were last seen, how
 * many of those, greyed, after a spinner while new positions are on their way.
 */
function ChipCount({ chip, className }: { chip: DockChip; className: string }) {
  const { formatNumber } = useI18n();
  const faded = chip.count === 0 ? chip.faded : null;
  return (
    <span className={`${className}${faded ? ` ${className}-faded` : ''}`}>
      {chip.faded?.updating && <span className="mini-spinner" aria-hidden="true" />}
      {formatNumber(faded ? faded.count : chip.count)}
    </span>
  );
}

/**
 * "02:46", or "Wed 02:46" when the faded ones were seen on another day. A sentence counting one of them is singular,
 * and so is the legend's line under their count, "1 · position de 02:46".
 */
function seenText(faded: NonNullable<DockChip['faded']>, key: 'providers.faded.seen' | 'providers.faded.label' | 'providers.faded.labelUpdating',
  i18n: ReturnType<typeof useI18n>) {
  const weekday = new Date(faded.seenAt).toDateString() !== new Date().toDateString();
  return formatUiText({ key, numbers: { count: faded.count }, time: faded.seenAt, ...(weekday ? { weekday } : {}),
    one: { key: `${key}.one` as const, count: faded.count } }, i18n);
}

/**
 * The legend's line of a provider's faded ones. Beside the count of its scooters shown it says how many the faded ones are,
 * "2 faded, last seen Wed at 20:59": without their number it read as if all 713 of Lime's in Dortmund were two days old.
 */
function fadedNote(chip: DockChip, faded: NonNullable<DockChip['faded']>, i18n: ReturnType<typeof useI18n>) {
  if (faded.updating) return i18n.t('providers.faded.updating');
  return chip.count === 0 ? seenText(faded, 'providers.faded.seen', i18n) : seenText(faded, 'providers.faded.label', i18n).replace(/\.$/, '');
}

/**
 * The chip's accessible name: what the provider is, how many it has in view, whether they are shown,
 * and of its faded ones how many, since when, and whether they are being updated.
 */
function useChipLabel() {
  const i18n = useI18n();
  const { t, formatNumber } = i18n;
  return (chip: DockChip) => chip.down
    ? t('dock.down.chip', { name: chip.name })
    : [
        t('providers.toggleLabel', {
          name: chip.name,
          count: formatNumber(chip.count),
          state: t(chip.enabled ? 'providers.selected' : 'providers.notSelected'),
        }),
        ...(chip.faded ? [seenText(chip.faded, chip.faded.updating ? 'providers.faded.labelUpdating' : 'providers.faded.label', i18n)] : []),
      ].join(' ');
}

/** The providers of the desktop dock: all in view without scrolling sideways, with the behaviour of the chips. */
function ProviderLegend({ chips, vehicles, onToggle, onInfo }: {
  chips: DockChips;
  vehicles: VehicleMode;
  onToggle: (provider: string) => void;
  onInfo: (provider: UnshownProvider) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const chipLabel = useChipLabel();
  return (
    <div className="legend" role="group" aria-label={t(vehicleWord('providers.filter', vehicles))}>
      {chips.providers.map((chip) => chip.unsupported || chip.notYet || chip.away ? (
        <UnsupportedChip key={chip.provider} chip={chip} className="legend-unsupported" onInfo={onInfo}>
          <span className="legend-name">
            {chip.name}
            <small className="legend-faded">{t(unshownNote(chip))}</small>
          </span>
        </UnsupportedChip>
      ) : (
        <button
          type="button"
          key={chip.provider}
          className={chip.down ? 'legend-down' : undefined}
          onClick={tap(() => onToggle(chip.provider))}
          aria-pressed={chip.enabled}
          aria-label={chipLabel(chip)}
        >
          <span
            className="chip-dot"
            style={{ background: providerSurfaceColor(chip.provider, PROVIDERS[chip.provider].color) }}
            aria-hidden="true"
          />
          <span className="legend-name">
            {chip.name}
            {/* Of its faded ones: being updated, or since when they stand as last seen. */}
            {chip.faded && !chip.down && (
              <small className="legend-faded">{fadedNote(chip, chip.faded, i18n)}</small>
            )}
          </span>
          {chip.down
            ? <Icon name="warning" size={14} className="chip-warning" />
            : <ChipCount chip={chip} className="legend-count" />}
          {/* A check when shown, nothing when hidden, a dashed circle when chosen but without data. */}
          <span className="legend-check">
            {chip.enabled && !chip.down && <Icon name="check" size={16} strokeWidth={2.2} />}
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * A card hides the count and the status line, so trouble with the data moves to
 * one line above it. The place of that line is there while all is well, empty:
 * a screen reader says what comes to stand in an announcing element that is
 * already on the page, not one that arrives with its text.
 */
function CardIssue({ issue, onRetry }: { issue: DockIssue | null; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className={issue ? 'dock-issue' : undefined}>
      <div role="status">{issue && <StatusText status={issue.status} />}</div>
      {issue?.retry && (
        <RetryButton className="dock-retry" busy={issue.busy} onRetry={onRetry}>
          {t('dock.tryAgain')}
        </RetryButton>
      )}
    </div>
  );
}

/**
 * The card of a selected scooter or parking bay in the dock. The dock is the
 * far end of the page from the markers, so the focus moves into the card when
 * it opens, and back to its marker when it closes with the focus inside, as
 * the card beside a marker does on a desktop. To the map where the marker has
 * left it: the scooter was taken, or is counted in a group.
 */
function DockSelection({ label, selectionKey, anchor, children }: {
  /** Names the card: "Lime scooter", "Dott parking bay". */
  label: string;
  /** Changes with the scooter or bay shown. */
  selectionKey: string;
  anchor: () => HTMLElement | null;
  children: ReactNode;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    card.focus({ preventScroll: true });
    return () => {
      if (!card.contains(document.activeElement)) return;
      const marker = anchor();
      if (marker) marker.focus({ preventScroll: true });
      else focusMap();
    };
  }, [anchor, selectionKey]);

  return (
    <div ref={cardRef} className="dock-selection" role="group" aria-label={label} tabIndex={-1}>
      {children}
    </div>
  );
}

/**
 * What is announced has held this long. A page opens in English for a moment, whatever its reader's language, and a
 * town of bikes alone counts "0 scooters" before the catalogs say what it has instead: neither is worth hearing.
 */
const ANNOUNCED_AFTER_MS = 250;
/** How long an announcement stays in the page: read out at once, and gone before anyone reading through the dock gets there. */
const ANNOUNCED_MS = 5_000;

/**
 * What a screen reader hears of the dock as it changes. It is one element that is always in the page: the count and the
 * cards take each other's place, and a text that arrives together with its element is often not read, so that nobody was
 * told of a town without scooters. What was said already is not said again when a card closes over it.
 */
function Announcement({ text, quiet }: { text: string; quiet: boolean }) {
  const lineRef = useRef<HTMLParagraphElement>(null);
  const saidRef = useRef('');
  useEffect(() => {
    const line = lineRef.current;
    if (!line || quiet || text === saidRef.current) return;
    const clear = () => { line.textContent = ''; };
    let timer = window.setTimeout(() => {
      saidRef.current = text;
      line.textContent = text;
      timer = window.setTimeout(clear, ANNOUNCED_MS);
    }, ANNOUNCED_AFTER_MS);
    return () => { window.clearTimeout(timer); clear(); };
  }, [quiet, text]);
  return <p ref={lineRef} className="dock-said sr-only" aria-live="polite" aria-atomic="true" />;
}

/** The row under the providers: what to do in an empty area, or an invitation to tap a city. */
function HintLine({ children }: { children: ReactNode }) {
  return (
    <p className="dock-note dock-hint">
      <Icon name="pin" size={15} />
      <span>{children}</span>
    </p>
  );
}

/** The head of a card that replaces the count and the chips: a tinted symbol, a title, a sentence. */
function StateHead({ icon, tone, title, body, alert = false }: {
  icon: 'clock' | 'map' | 'filters' | 'bike';
  tone: 'warning' | 'info';
  title: string;
  body: string;
  alert?: boolean;
}) {
  return (
    <div className="state-head">
      <span className={`state-symbol state-symbol-${tone}`}>
        <Icon name={icon} size={21} />
      </span>
      <div className="state-copy" role={alert ? 'alert' : undefined}>
        <h2>{title}</h2>
        {body && <p>{body}</p>}
      </div>
    </div>
  );
}

export default function BottomSheet({
  dock,
  issue,
  selectedVehicle,
  selectedParking,
  selectedStation = null,
  desktop = false,
  selectionAnchor,
  hidden,
  onShowAllProviders,
  onProviderToggle,
  onUnsupportedInfo = () => {},
  onClearSelection,
  onResetFilters,
  onEditFilters,
  onRetry,
  onCitySelect,
  onShowBikes,
  onSelectNearest,
  onLocate,
  locating = false,
  walk,
  vehicles = 'scooter',
}: BottomSheetProps) {
  const i18n = useI18n();
  const { t, formatNumber } = i18n;
  const sheetRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const text = (value: Parameters<typeof formatUiText>[0]) => formatUiText(value, i18n);

  useLayoutEffect(() => {
    const content = contentRef.current;
    const sheet = sheetRef.current;
    if (!content || !sheet) return;
    // Measure natural content once per resize. CSS animates the dock height;
    // neither dragging the map nor animation frames trigger React renders.
    const update = () => {
      const height = Math.ceil(content.getBoundingClientRect().height);
      sheet.style.height = `${height}px`;
      document.documentElement.style.setProperty('--sheet-peek-h', `${height}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(content);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--sheet-peek-h');
    };
  }, []);

  // The count, or the card that stands in its place. The out-of-date card is an alert of its own.
  const spoken = dock.kind === 'summary'
    ? `${dock.count.value === null ? '' : `${formatNumber(dock.count.value)} `}${text(dock.count.label)}`
    : dock.kind === 'outOfDate'
      ? ''
      : `${text(dock.title)}. ${dock.kind === 'filtersHideAll' ? formatFilterSummary(dock.summary, i18n) : text(dock.body)}`;
  const cardInDock = !desktop && Boolean(selectedVehicle ?? selectedParking ?? selectedStation);

  let content: ReactNode;
  if (selectedVehicle && !desktop) {
    const { vehicle } = selectedVehicle;
    // The card stays the same card while it follows its scooter under new ids.
    const key = selectedVehicle.choice ?? `${vehicle.provider}:${vehicle.vehicle_id ?? `${vehicle.lat}:${vehicle.lng}`}`;
    content = (
      <DockSelection
        label={t(vehicleNameKey(vehicle), { name: PROVIDERS[vehicle.provider]?.name ?? vehicle.provider })}
        selectionKey={key}
        anchor={selectionAnchor}
      >
        <CardIssue issue={issue} onRetry={onRetry} />
        <ScooterCard
          key={key}
          selection={selectedVehicle}
          onClose={onClearSelection}
          onLocate={onLocate}
          locating={locating}
          walk={walk}
        />
      </DockSelection>
    );
  } else if (selectedParking && !desktop) {
    const { parking } = selectedParking;
    content = (
      <DockSelection
        label={t('bay.title', { name: PROVIDERS[parking.provider]?.name ?? parking.provider })}
        selectionKey={parking.id}
        anchor={selectionAnchor}
      >
        <CardIssue issue={issue} onRetry={onRetry} />
        <ParkingCard key={parking.id} selection={selectedParking} onClose={onClearSelection} walk={walk} />
      </DockSelection>
    );
  } else if (selectedStation && !desktop) {
    const { station } = selectedStation;
    content = (
      <DockSelection
        label={t(stationLabelKey(station), { name: PROVIDERS[station.provider]?.name ?? station.provider })}
        selectionKey={station.id}
        anchor={selectionAnchor}
      >
        <CardIssue issue={issue} onRetry={onRetry} />
        <StationCard key={station.id} selection={selectedStation} onClose={onClearSelection} walk={walk} />
      </DockSelection>
    );
  } else if (dock.kind === 'outOfDate') {
    content = (
      <div className="dock-card">
        <StateHead
          icon="clock"
          tone="warning"
          title={text(dock.title)}
          body={dock.body.map(text).join(' ')}
          alert
        />
        <div className="card-actions">
          <RetryButton className="card-action-primary" busy={dock.busy} onRetry={onRetry}>
            <Icon name="refresh" size={18} />
            {text(dock.action)}
          </RetryButton>
        </div>
      </div>
    );
  } else if (dock.kind === 'outsideCoverage') {
    content = (
      <div className="dock-card">
        <StateHead icon="map" tone="info" title={text(dock.title)} body={text(dock.body)} />
        {dock.cities.length > 0 && (
          <>
            <p className="state-label" id="closest-cities">{text(dock.label)}</p>
            <div className="city-chips" role="group" aria-labelledby="closest-cities">
              {dock.cities.map((entry) => (
                <button
                  type="button"
                  key={entry.city.id}
                  className="chip"
                  onClick={tap(() => onCitySelect(entry.city))}
                >
                  <Icon name="pin" size={15} />
                  {formatCoverageCity(entry, i18n)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    );
  } else if (dock.kind === 'bikesHere') {
    content = (
      <div className="dock-card">
        <StateHead icon="bike" tone="info" title={text(dock.title)} body={text(dock.body)} />
        {onShowBikes && (
          <div className="card-actions">
            <button type="button" className="card-action-primary" onClick={tap(onShowBikes)}>
              <Icon name="bike" size={18} />
              {text(dock.action)}
            </button>
          </div>
        )}
      </div>
    );
  } else if (dock.kind === 'filtersHideAll') {
    content = (
      <div className="dock-card">
        <StateHead
          icon="filters"
          tone="info"
          title={text(dock.title)}
          body={formatFilterSummary(dock.summary, i18n)}
        />
        <div className="card-actions">
          <button type="button" className="card-action-primary" onClick={tap(onResetFilters)}>
            {/* "Show all 1" reads badly; one hidden scooter gets the plain label. */}
            {dock.hiddenCount === 1 ? t('hidden.showAll') : text(dock.showAll)}
          </button>
          <button type="button" onClick={tap(onEditFilters)}>
            {text(dock.edit)}
          </button>
        </div>
      </div>
    );
  } else {
    const urgent = dock.status?.kind === 'failure';
    // The nearest scooter says what "Live" would: the line is kept for what is not as it should be.
    const calm = dock.status && !urgent && !(dock.lead && dock.status.kind === 'live') ? dock.status : null;
    content = (
      <>
        <div className="sheet-title-row">
          <div className="dock-summary">
            {dock.lead && <LeadLine lead={dock.lead} vehicles={vehicles} onSelect={onSelectNearest} />}
            {/* With the nearest scooter in front the count is on "All"; a screen reader still finds it here.
                "Finding scooters…" the page has written in the visitor's language already (frameWords.ts). */}
            <div className={`sheet-count${dock.lead ? ' sr-only' : ''}`} suppressHydrationWarning>
              {dock.count.value === null ? (
                <>
                  {dock.phase === 'finding' && <span className="mini-spinner" aria-hidden="true" />}
                  {text(dock.count.label)}
                </>
              ) : (
                <>
                  <span key={dock.count.value} className="sheet-count-num">
                    {formatNumber(dock.count.value)}
                  </span>
                  {text(dock.count.label)}
                </>
              )}
            </div>
            {calm && <StatusText status={calm} />}
            {/* Stays mounted, so that a failure is announced when it appears. */}
            <div role="status">{dock.status && urgent && <StatusText status={dock.status} />}</div>
          </div>
          {dock.retry && (
            <RetryButton className="dock-retry" busy={dock.busy} onRetry={onRetry}>
              {t('dock.tryAgain')}
            </RetryButton>
          )}
        </div>

        {/* The places of the notices, and of the line for an empty area under the
            providers, stay mounted for the same reason; empty, they take no room. */}
        <div className="dock-notes" role="status">
          {dock.notices.map((notice) => (
            <p key={notice.kind} className={`dock-note${notice.kind === 'curfew' || notice.kind === 'season' || notice.kind === 'unsupported'
              || notice.kind === 'notYet' || notice.kind === 'departed' ? ' dock-note-calm' : ''}`}>
              <Icon name={notice.kind === 'curfew' ? 'moon' : notice.kind === 'season' ? 'calendar'
                : notice.kind === 'unsupported' || notice.kind === 'notYet' || notice.kind === 'departed' ? 'info' : 'warning'}
                size={13} strokeWidth={2.2} />
              <span>{text(notice.text)}</span>
            </p>
          ))}
        </div>

        {dock.chips && (desktop
          ? <ProviderLegend chips={dock.chips} vehicles={vehicles} onToggle={onProviderToggle} onInfo={onUnsupportedInfo} />
          : <ProviderChips chips={dock.chips} vehicles={vehicles} onShowAll={onShowAllProviders} onToggle={onProviderToggle}
            onInfo={onUnsupportedInfo} />
        )}

        <div className="dock-hint-status" role="status">
          {dock.hint?.kind === 'empty' && <HintLine>{text(dock.hint.text)}</HintLine>}
        </div>
        {/* The invitation under city totals is not something to announce. */}
        {dock.hint?.kind === 'cityHint' && <HintLine>{text(dock.hint.text)}</HintLine>}
      </>
    );
  }

  return (
    <div
      ref={sheetRef}
      className="sheet glass"
      role="region"
      aria-label={t(vehicleWord('sheet.region', vehicles))}
      inert={hidden}
      aria-hidden={hidden}
    >
      <div ref={contentRef} className="sheet-content">
        <Announcement text={spoken} quiet={cardInDock} />
        {content}
      </div>
    </div>
  );
}
