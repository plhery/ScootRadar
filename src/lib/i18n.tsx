'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { isolated } from '@/lib/bidi';
import { formatLocale, formatRegion, pageLanguage, placeNameLanguage } from '@/lib/formatLocale';
import { timeZoneUnitsRegion, type UnitsChoice } from '@/lib/walking';
import { SITE_NAME } from '@/lib/site';

export const SUPPORTED_LOCALES = ['de', 'fr', 'it', 'nl', 'nb', 'pt', 'es', 'is', 'en'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

const en = {
    "common.done": "Done",
    "parking.label": "{name} parking: {place}",
  'controls.zoomGroup': 'Map zoom',
  'controls.zoomIn': 'Zoom in',
  'controls.zoomOut': 'Zoom out',
  'controls.compass': 'Reset map to north',
  'controls.compassHint': 'Compass. Rotate the map with two fingers. Use Left and Right arrows here to rotate, or press Enter to face north.',
  'sheet.region': 'Scooter search controls',
  'providers.filter': 'Filter scooters by provider',
  'providers.all': 'All',
  'providers.allLabel': 'All providers, {count}. Show all.',
  'providers.toggleLabel': '{name}, {count}. {state}.',
  'providers.selected': 'Shown',
  'providers.notSelected': 'Hidden',
  'filters.title': 'Filters',
  'filters.active': 'Filters active',
    'map.credits': 'Map & data credits',
  'marker.scooter': '{name} scooter',
  'marker.scooterAway': '{name} scooter, {distance} away',
  'marker.cluster': '{count} scooters: {providers}. Zoom in to separate.',
  'marker.yourLocation': 'Your live location',
  'marker.searchedAddress': 'Searched address: {name}',
  'bar.empty': 'Search city or address',
  'bar.place.noData': 'Tap to search a city or address',
  'bar.place.sub': 'Scooters near this place',
  'bar.locating': 'Finding your location…',
  'bar.clearPlace': 'Clear place',
  'bar.aria.place': 'Showing scooters near {name}. Search another place.',
  'bar.settings': 'Settings',
  'find.placeholder': 'City or address',
  'find.cancel': 'Cancel',
  'find.useLocation': 'Use my location',
  'find.recent': 'Recent',
  'find.forget': 'Forget this place',
  'find.cities': 'Cities with scooters',
  'find.noData': 'No data',
  'find.loading': 'Searching…',
  'find.noResults': 'No places found.',
  'find.error': 'Search isn’t available right now.',
  'find.retry': 'Try again',
  'find.results': 'Suggestions',
  'find.clear': 'Clear search',
  'dock.nearby.one': 'scooter nearby',
  'dock.nearby.other': 'scooters nearby',
  'dock.onMap.one': 'scooter on this map',
  'dock.onMap.other': 'scooters on this map',
  'dock.finding': 'Finding scooters…',
  'dock.waiting': 'Waiting for scooter data',
  'dock.live': 'Live',
  'dock.lead.label': 'to the nearest scooter',
  'dock.lead.detail': '{name}, {minutes} min on foot',
  'dock.lead.detailFrom': '{name}, {minutes} min from {place}',
  'dock.lead.aria': 'Nearest scooter: {name}, {distance} away, {minutes} min on foot. Show details.',
  'dock.lead.ariaFrom': 'Nearest scooter to {place}: {name}, {distance} away, {minutes} min on foot. Show details.',
  'dock.updatedMinutes': 'Updated {count} min ago',
  'dock.updatedAt': 'Updated {time}',
  'dock.cityTotals': 'City totals · refreshed hourly',
  'dock.cityHint': 'Tap a city to see its scooters.',
  'dock.refreshFailed': 'Couldn’t refresh · showing {time}',
  'dock.paused': 'Paused to save data · tap to refresh',
  'dock.offline': 'You’re offline · showing {time}',
  'dock.delayed': 'Data delayed · showing {time}',
  'dock.delayed.one': '{name} data delayed · showing {time}',
  'dock.lastSeen': '{name} updating · faded ones seen at {time}',
  'dock.lastSeen.two': '{first} and {second} updating · faded ones seen at {time}',
  'dock.lastSeen.many': 'Updating · faded ones seen at {time}',
  'dock.lastSeen.idle': '{name}: faded ones last seen at {time}',
  'dock.lastSeen.idle.two': '{first} and {second}: faded ones last seen at {time}',
  'dock.lastSeen.idle.many': 'Faded ones last seen at {time}',
  'providers.faded.updating': 'updating…',
  'providers.faded.seen': 'last seen {time}',
  'providers.faded.seen.one': 'last seen {time}',
  'providers.faded.label': '{count} faded, last seen at {time}.',
  'providers.faded.labelUpdating': '{count} faded, last seen at {time}, updating.',
  'providers.faded.label.one': '{count} faded, last seen at {time}.',
  'providers.faded.labelUpdating.one': '{count} faded, last seen at {time}, updating.',
  'lastSeen.tip': '{name} · last seen {time}',
  'lastSeen.tip.moved': 'May have moved since',
  'lastSeen.tip.updating': 'May have moved · new positions on the way',
  'time.otherDay': '{day} at {time}',
  'dock.tryAgain': 'Try again',
  'dock.down.one': 'No data from {name} right now.',
  'dock.down.two': 'No data from {first} or {second} right now.',
  'dock.down.many': 'No data from {count} providers right now.',
  'dock.down.some': 'No data from some providers right now.',
  'dock.down.chip': '{name}: no data right now',
  'dock.unsupported.chip': '{name}: no longer shown here',
  'dock.unsupported.one': 'ScootRadar no longer shows {name} here.',
  'dock.unsupported.two': 'ScootRadar no longer shows {first} and {second} here.',
  'dock.unsupported.some': 'ScootRadar no longer shows some providers here.',
  'unsupported.title': '{name} isn’t shown here',
  'unsupported.body': 'Unfortunately, ScootRadar can no longer show {name}’s scooters in this area. You can still find them in the {name} app.',
  'unsupported.ok': 'OK',
  'dock.notYet.chip': '{name}: not on ScootRadar yet',
  'dock.notYet.one': 'ScootRadar doesn’t show {name} here yet.',
  'dock.notYet.two': 'ScootRadar doesn’t show {first} or {second} here yet.',
  'dock.notYet.some': 'ScootRadar doesn’t show some providers here yet.',
  'notYet.title': '{name} isn’t on ScootRadar yet',
  'notYet.body': '{name} rents scooters in this area, but ScootRadar can’t show them yet. You can find them in the {name} app.',
  'dock.departed.chip': '{name}: left this area',
  'dock.departedScooters.chip': '{name}: no longer rents scooters here',
  'dock.onBreak.chip': '{name}: on a seasonal break',
  'dock.departed.one': '{name} has left {city}.',
  'dock.departed.two': '{first} and {second} have left this area.',
  'dock.departed.some': 'Some providers have left this area.',
  'dock.departedScooters.one': '{name} no longer rents scooters in {city}.',
  'dock.departedScooters.two': '{first} and {second} no longer rent scooters here.',
  'dock.departedScooters.some': 'Some providers no longer rent scooters here.',
  'departed.title': '{name} has left {city}',
  'departedScooters.title': '{name} no longer rents scooters in {city}',
  'departed.body': '{name} stopped renting scooters in {city} on {date}. Its scooters are no longer on the streets here.',
  'onBreak.title': '{name} is on a seasonal break',
  'onBreak.back': '{name} has put its scooters away for the season in {city}. They’re back in {month}.',
  'onBreak.untilClear': '{name} has put its scooters away for the season in {city}. They’re back once the streets are clear of snow and ice.',
  'onBreak.unknown': '{name} has put its scooters away for the season in {city} and hasn’t said when they’ll be back.',
  'dock.truncated': 'Showing {shown} of {total} — zoom in to see all',
  'dock.parkingUnavailable': 'Parking bays unavailable right now',
  'dock.parkingStale': 'Parking bays may be out of date',
  'dock.curfew': 'Night ban in {city}: no scooter rentals until {time}',
  'dock.season': 'Off season in {city}: scooters are back in {month}',
  'dock.seasonUntilClear': 'Off season in {city}: from {date} until the streets are clear',
  'dock.seasonOver': 'Off season in {city}: scooters are back when the operator reopens',
  'dock.seasonUntilSpring': 'Off season in {city}: scooters are back in spring',
  'dock.empty': 'No scooters here right now. Zoom out or move the map.',
  'fail.outOfDate.title': 'These positions are out of date',
  'fail.outOfDate.body': 'Last update {time}.',
  'fail.refresh': 'Try again',
  'fail.offline': 'You’re offline. Check your connection.',
  'fail.timeout': `${SITE_NAME} took too long to respond.`,
  'fail.busy': `${SITE_NAME} is busy right now. Try again in a moment.`,
  'fail.unavailable': `${SITE_NAME} is having trouble. Try again in a moment.`,
  'fail.unverified': `${SITE_NAME} couldn’t check this browser. Reload the page, or turn off any blocker for this site.`,
  'maint.paused': 'Scooter data is paused for a few minutes of maintenance. Showing scooters from {time}.',
  'maint.down': `${SITE_NAME} is down for a few minutes of maintenance. Scooters will be back shortly.`,
  'maint.backAround': 'Scheduled maintenance, back around {time}.',
  'maint.late': 'Scheduled maintenance is taking longer than planned.',
  'fail.generic': 'Couldn’t load scooters.',
  'coverage.title': 'No scooter data here yet',
  'coverage.body': `${SITE_NAME} covers {cities} in {countries}.`,
  // In every language a no-break space keeps each count on the line of its noun.
  'coverage.cities.one': '{count}\u00a0city',
  'coverage.cities.other': '{count}\u00a0cities',
  'coverage.countries.one': '{count}\u00a0country',
  'coverage.countries.other': '{count}\u00a0countries',
  'coverage.closest': 'Closest cities',
  'coverage.city': '{city} · {distance}',
  'hidden.title.one': '1 scooter hidden by your filters',
  'hidden.title.other': '{count} scooters hidden by your filters',
  'hidden.title.unknown': 'No scooters match your filters here',
  'hidden.showAll.count': 'Show all {count}',
  'hidden.showAll': 'Show all',
  'hidden.edit': 'Edit filters',
  'hidden.only': '{names} only',
  // After hidden.only: {distance} is "5 km" or "3 mi".
  'hidden.range': 'range {distance} or more',
  'card.walk': '≈{minutes} min walk · {distance}',
  'card.walkFrom': '≈{minutes} min walk from {place} · {distance}',
  'card.noOrigin': 'Turn on location to see walking time',
  'card.directions': 'Directions',
  'route.hide': 'Hide route',
  'route.finding': 'Finding the way…',
  'route.shown': 'Route shown: ≈{minutes} min walk · {distance}',
  'route.failed': 'Couldn’t find a walking route.',
  'route.unavailable': 'Walking routes can’t be loaded right now.',
  'route.arrived': 'You’re there.',
  'route.gone': 'No longer on the map. Someone may have taken it.',
  'card.openIn': 'Open in {name}',
  'card.openSite': 'Open {name}’s website',
  'card.price': '≈ {price} for {minutes} min',
  'card.priceFrom': 'From {price} for {minutes} min',
  'card.priceInApp': 'Price shown in the {name} app',
  'card.curfew': 'Night ban in {city}: you can rent it from {time}',
  'card.priceAria': 'Ride estimate, {minutes} minutes. Change duration.',
  'card.duration': '{minutes} min',
  'card.close': 'Close scooter details',
  'card.battery': 'Battery',
  'card.range': 'Range',
  'card.minutesUnit': 'min',
  'card.figure.walk': 'on foot',
  'card.figure.walkFrom': 'from {place}',
  'card.figure.distance': 'away',
  'card.figure.price': '{currency}, {minutes} min',
  'card.figure.battery': 'battery',
  'card.figure.range': 'range',
  'card.facts.both': '{battery}% battery, {range} range',
  'card.facts.battery': '{battery}% battery',
  'card.facts.range': '{range} range',
  'card.note.price': '{unlock} to unlock, then {minute} a minute',
  'card.note.noUnlock': 'No unlock fee, {minute} a minute',
  'card.note.priceFrom': '{unlock} to unlock, then from {minute} a minute',
  'card.note.noUnlockFrom': 'No unlock fee, from {minute} a minute',
  'card.plusTax': '{text} + tax',
  'card.note.listed': '{text} · published price, checked {date}',
  'bay.title': '{name} parking bay',
  'bay.walk': '≈{minutes} min walk',
  'bay.walkFrom': '≈{minutes} min walk from {place}',
  'bay.required': 'You must park in a bay in this zone.',
  'bay.designated': 'Designated scooter parking.',
  'bay.check': 'Check the {name} app before you end your ride.',
  'bay.close': 'Close parking details',
  'loc.nearMe': 'Near me',
  'loc.off.title': 'Location is off',
  'loc.off.body': 'Turn it on for this site, or search a place instead.',
  'loc.seeHow': 'See how',
  'loc.searchPlace': 'Search a place',
  'loc.notFound': 'Couldn’t find your location.',
  'loc.tryAgain': 'Try again',
  'loc.dismiss': 'Dismiss',
  'help.title': 'Turn location back on',
  'help.site.safariIos': 'In Safari, open the page menu in the address bar, choose Website Settings and set Location to Allow.',
  'help.site.chromeIos': 'Reload this page and choose Allow when Chrome asks for your location.',
  'help.site.chromeAndroid': 'Tap the icon at the left of the address bar, then Permissions, and allow Location.',
  'help.site.firefoxAndroid': 'Tap the lock in the address bar and allow Location.',
  'help.site.samsung': 'Tap the lock in the address bar, then Permissions, and allow Location.',
  'help.site.chromeDesktop': 'Click the icon at the left of the address bar and allow Location.',
  'help.site.safariDesktop': 'Open Safari › Settings › Websites › Location and allow this site.',
  'help.site.firefoxDesktop': 'Click the permissions icon at the left of the address bar and clear the blocked Location permission.',
  'help.site.other': 'Open your browser’s settings for this site and allow Location.',
  'help.device.ios': 'If it is still off: Settings › Privacy & Security › Location Services, and allow your browser while using the app.',
  'help.device.android': 'If it is still off: Settings › Location, switch it on and give your browser the Location permission.',
  'help.device.mac': 'If it is still off: System Settings › Privacy & Security › Location Services, and allow your browser.',
  'help.device.windows': 'If it is still off: Settings › Privacy & security › Location, and allow apps to use your location.',
  'help.after': 'Then come back and tap Near me.',
  // On an iPhone, after the steps: {app} is help.appLink, a link to the App Store.
  'help.app': 'Or use the {app}: it asks once and remembers.',
  'help.appLink': 'iPhone app',
  'filter.title': 'Filters',
  'filter.reset': 'Reset',
  'filter.any': 'Any',
  // The filters' range minimum: its heading, what screen readers say of the slider, {distance} a whole number
  // of kilometres or miles ("5 km"), and the paragraph under it while a minimum is set (rangeSlider.ts):
  // filter.batteryOnly with {items} a list of filter.batteryOnlyItem, each a battery and its apps ("9% (Voi)"),
  // then filter.batteryOnlyHidden, {apps} those that even a full battery may not take {length} ("12 km"),
  // and always filter.rangeHelp last.
  'filter.range': 'Range',
  'filter.rangeHelp': 'Scooters without range or battery info are hidden while a minimum is set.',
  'filter.batteryOnly': 'Scooters that only report a battery need at least {items}.',
  'filter.batteryOnlyItem': '{percent}% ({apps})',
  'filter.batteryOnlyHidden': 'Scooters from {apps} that only report a battery are hidden, as a full battery may not reach {length}.',
  'filter.rangeValue': '{distance} or more',
  'filter.providers': 'Providers',
  'filter.parking': 'Parking spots',
  'filter.down': 'No data right now',
  'filter.unsupported': 'No longer shown here',
  'filter.notYet': 'Not on ScootRadar yet',
  'filter.departed': 'Left this area',
  'filter.departedScooters': 'No longer rents scooters here',
  'filter.onBreak': 'On a seasonal break',
  'filter.show.one': 'Show {count} scooter',
  'filter.show.other': 'Show {count} scooters',
  'set.title': 'Settings',
  'set.appearance': 'Appearance',
  'set.auto': 'Automatic',
  'set.light': 'Light',
  'set.dark': 'Dark',
  'set.map': 'Map',
  'set.calm': 'Calm',
  'set.detailed': 'Detailed',
  'set.zones': 'Ride and parking zones',
  'set.zonesHelp': 'A preview: where operators forbid riding or parking, or slow scooters down, as their feeds publish it. Each operator’s app has the final word.',
  'zones.label': 'Zones',
  'zones.noRide': 'No riding',
  'zones.noParking': 'No parking',
  'zones.slow': 'Slow',
  'zones.slowSpeed': 'Slow: {speed}',
  'zones.parking': 'Parking',
  'zones.racksOnly': 'Park only in racks or marked places',
  'zones.pavement': 'Pavement riding at {speed}',
  'zones.zoomIn': 'Zoom in to see the zones',
  'zones.none': 'No zones published here',
  'zones.failed': 'Zones unavailable right now',
  'zones.ruleNotNow': 'not now',
  'set.language': 'Language',
  'set.languageAuto': 'Automatic',
  'set.languageBrowser': '{language}, the language of your browser',
  'set.languageHelp': 'Follows your browser’s language, if you change it there.',
  'set.languageFailed': 'This language couldn’t be loaded. Check your connection and try again.',
  // Settings' choice of units: Automatic (set.auto), km and mi, which read the same in every language and are
  // named to screen readers by set.kilometres and set.miles.
  'set.units': 'Units',
  'set.kilometres': 'Kilometres',
  'set.miles': 'Miles',
  'set.about': 'About',
  'set.credits': 'Map & data credits',
  'set.iphoneApp': 'iPhone app',
  'set.privacy': 'Privacy notice',
  'set.source': 'Source code on GitHub',
  'keys.search': 'Search',
  'keys.nearMe': 'Near me',
  'keys.zoom': 'Zoom',
  'keys.close': 'Close',
  'tip.scooter': '{name} · {battery}% · {minutes} min',
  'tip.scooter.battery': '{name} · {battery}%',
  'tip.scooter.walk': '{name} · {minutes} min',
  // Bikes beside scooters, in beta (docs/bikes-beta.md): the filters' choice, and the map's sentences in its
  // words. A key with ".bike" or ".vehicle" is its scooter sentence's for bikes alone, or for both (vehicleWords.ts).
  'filter.vehicles': 'Vehicles',
  'filter.scooters': 'Scooters',
  'filter.bikes': 'Bikes',
  'filter.both': 'Both',
  'filter.beta': 'Beta',
  'filter.bikesNew': 'Bikes are new: not every app’s bikes are on the map yet.',
  'filter.rangeScooters': 'The range applies to scooters only.',
  'filter.show.one.bike': 'Show {count} bike',
  'filter.show.other.bike': 'Show {count} bikes',
  'filter.show.one.vehicle': 'Show {count} vehicle',
  'filter.show.other.vehicle': 'Show {count} vehicles',
  'dock.nearby.one.bike': 'bike nearby',
  'dock.nearby.other.bike': 'bikes nearby',
  'dock.nearby.one.vehicle': 'vehicle nearby',
  'dock.nearby.other.vehicle': 'vehicles nearby',
  'dock.onMap.one.bike': 'bike on this map',
  'dock.onMap.other.bike': 'bikes on this map',
  'dock.onMap.one.vehicle': 'vehicle on this map',
  'dock.onMap.other.vehicle': 'vehicles on this map',
  'dock.finding.bike': 'Finding bikes…',
  'dock.finding.vehicle': 'Finding vehicles…',
  'dock.waiting.bike': 'Waiting for bike data',
  'dock.waiting.vehicle': 'Waiting for vehicle data',
  'dock.lead.label.bike': 'to the nearest bike',
  'dock.lead.label.vehicle': 'to the nearest vehicle',
  'dock.lead.aria.bike': 'Nearest bike: {name}, {distance} away, {minutes} min on foot. Show details.',
  'dock.lead.aria.vehicle': 'Nearest vehicle: {name}, {distance} away, {minutes} min on foot. Show details.',
  'dock.lead.ariaFrom.bike': 'Nearest bike to {place}: {name}, {distance} away, {minutes} min on foot. Show details.',
  'dock.lead.ariaFrom.vehicle': 'Nearest vehicle to {place}: {name}, {distance} away, {minutes} min on foot. Show details.',
  'dock.cityHint.bike': 'Tap a city to see its bikes.',
  'dock.cityHint.vehicle': 'Tap a city to see its vehicles.',
  'dock.empty.bike': 'No bikes here right now. Zoom out or move the map.',
  'dock.empty.vehicle': 'No vehicles here right now. Zoom out or move the map.',
  'dock.season.bike': 'Off season in {city}: bikes are back in {month}',
  'dock.seasonUntilSpring.bike': 'Off season in {city}: bikes are back in spring',
  'coverage.title.bike': 'No bike data here yet',
  'coverage.title.vehicle': 'No vehicle data here yet',
  'hidden.title.one.bike': '1 bike hidden by your filters',
  'hidden.title.other.bike': '{count} bikes hidden by your filters',
  'hidden.title.unknown.bike': 'No bikes match your filters here',
  'hidden.title.one.vehicle': '1 vehicle hidden by your filters',
  'hidden.title.other.vehicle': '{count} vehicles hidden by your filters',
  'hidden.title.unknown.vehicle': 'No vehicles match your filters here',
  'fail.generic.bike': 'Couldn’t load bikes.',
  'fail.generic.vehicle': 'Couldn’t load vehicles.',
  'maint.paused.bike': 'Bike data is paused for a few minutes of maintenance. Showing bikes from {time}.',
  'maint.paused.vehicle': 'Vehicle data is paused for a few minutes of maintenance. Showing vehicles from {time}.',
  'maint.down.bike': `${SITE_NAME} is down for a few minutes of maintenance. Bikes will be back shortly.`,
  'maint.down.vehicle': `${SITE_NAME} is down for a few minutes of maintenance. Vehicles will be back shortly.`,
  'sheet.region.bike': 'Bike search controls',
  'sheet.region.vehicle': 'Vehicle search controls',
  'providers.filter.bike': 'Filter bikes by provider',
  'providers.filter.vehicle': 'Filter vehicles by provider',
  'bar.place.sub.bike': 'Bikes near this place',
  'bar.place.sub.vehicle': 'Vehicles near this place',
  'bar.aria.place.bike': 'Showing bikes near {name}. Search another place.',
  'bar.aria.place.vehicle': 'Showing vehicles near {name}. Search another place.',
  'marker.cluster.bike': '{count} bikes: {providers}. Zoom in to separate.',
  'marker.cluster.vehicle': '{count} vehicles: {providers}. Zoom in to separate.',
  'marker.ebike': '{name} e-bike',
  'marker.ebikeAway': '{name} e-bike, {distance} away',
  'marker.bike': '{name} bike',
  'marker.bikeAway': '{name} bike, {distance} away',
  'marker.cargoEbike': '{name} cargo e-bike',
  'marker.cargoEbikeAway': '{name} cargo e-bike, {distance} away',
  'marker.cargoBike': '{name} cargo bike',
  'marker.cargoBikeAway': '{name} cargo bike, {distance} away',
  'card.kind.ebike': 'E-bike',
  'card.kind.bike': 'Bike',
  'card.kind.cargoEbike': 'Cargo e-bike',
  'card.kind.cargoBike': 'Cargo bike',
  'card.pedal': 'Pedal bike',
  'card.figure.pedal': 'pedal bike',
  'card.close.bike': 'Close bike details',
  // A town of bikes alone, as Paris, with scooters chosen: the dock offers its bikes (docs/bikes-catalog-plan.md).
  'bikesHere.title': 'No scooters here, but bikes',
  'bikesHere.body': 'This town has shared bikes and no scooters.',
  'bikesHere.action': 'Show bikes',
  // A bike station: a dock of its app's, or a parking spot the app counts its bikes at (virtual) (docs/bikes-beta.md, "Stations").
  'station.label.dock': '{name} station',
  'station.label.virtual': '{name} parking spot',
  'station.marker.one': '{label}: {count} bike to rent',
  'station.marker.other': '{label}: {count} bikes to rent',
  'station.marker.closed': '{label}: closed',
  'station.figure.bikes.one': 'bike to rent',
  'station.figure.bikes.other': 'bikes to rent',
  'station.figure.ebikes.one': 'e-bike to rent',
  'station.figure.ebikes.other': 'e-bikes to rent',
  'station.figure.electric': 'of them electric',
  'station.figure.cargo.one': 'cargo bike among them',
  'station.figure.cargo.other': 'cargo bikes among them',
  'station.figure.docks.one': 'place to return',
  'station.figure.docks.other': 'places to return',
  'station.noDock': 'No dock',
  'station.figure.noDock': 'leave it at the spot',
  'station.closed': 'Closed: no bike can be taken or returned here now.',
  'station.close': 'Close station details',
} as const;

export type TranslationKey = keyof typeof en;
export type Dictionary = Record<TranslationKey, string>;

/** Whether the app has a sentence of that key, in every language: each has every key English has. */
export function isTranslationKey(key: string): key is TranslationKey {
  return Object.hasOwn(en, key);
}

/** Every key of the app's sentences, from English, which has them all. */
export function translationKeys(): TranslationKey[] {
  return Object.keys(en) as TranslationKey[];
}

/**
 * The sentences of the languages this page has: English comes with its code, the others each in a file of their own
 * (src/languages), of which a page asks for its reader's alone.
 */
const sentencesOf: Partial<Record<AppLocale, Dictionary>> & { en: Dictionary } = { en };

/** Whether the page has the language's sentences, and can be shown in it. */
function isHere(locale: AppLocale): boolean {
  return sentencesOf[locale] !== undefined;
}

/** Keeps a language's sentences, as its file has them: "{site}" there is the name of the site. */
export function keepSentences(locale: AppLocale, written: Dictionary): void {
  sentencesOf[locale] = Object.fromEntries(
    Object.entries(written).map(([key, sentence]) => [key, sentence.replaceAll('{site}', SITE_NAME)])
  ) as Dictionary;
}

/** Forgets every language but English, as a page that has just opened. For tests. */
export function forgetSentences(): void {
  for (const locale of SUPPORTED_LOCALES) if (locale !== 'en') delete sentencesOf[locale];
}

/** A file of an older release than the server's, which no longer has it. */
class LanguageGone extends Error {}

/** Brings a language's sentences: what the page asked for as it opened (firstLanguage.ts), or its file. */
async function bringSentences(locale: AppLocale): Promise<void> {
  if (isHere(locale)) return;
  const early = window.scooterLanguage;
  let written: unknown;
  if (early?.locale === locale && early.sentences) {
    const asked = early.sentences;
    // Once: where it failed, the next try asks again.
    early.sentences = undefined;
    written = await asked;
  } else {
    const file = early?.files[locale];
    if (!file) throw new Error(`No file for ${locale}`);
    const response = await fetch(file);
    if (response.status === 404) throw new LanguageGone();
    if (!response.ok) throw new Error(`${file} answered ${response.status}`);
    written = await response.json();
  }
  keepSentences(locale, written as Dictionary);
}

type TranslationValues = Record<string, string | number>;

// Spanish as Mexico, the US and the rest of Latin America write it: "scooter"
// where Spain's copy says "patinete" ("Scooter de Lime", "3 scooters cerca").
// Both words are masculine, so the sentence around the word stays as it is.
// The format region picks it (formatLocale.ts); it is not a language of its
// own. The regions are those CLDR gives es-419 as parent; iOS does the same in
// ScooterLanguage.swift.
const LATIN_AMERICAN_SPANISH_REGIONS: ReadonlySet<string> = new Set([
  '419', 'AR', 'BO', 'BR', 'BZ', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'GT',
  'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY', 'SV', 'US', 'UY', 'VE',
]);

/** Whether the UI language in the region says "scooter" for Spain's "patinete": Spanish in Latin America and the US. */
export function saysScooter(locale: AppLocale, region: string | undefined): boolean {
  return locale === 'es' && region !== undefined && LATIN_AMERICAN_SPANISH_REGIONS.has(region);
}

const inLatinAmerica = (sentence: string) => sentence.replaceAll('Patinete', 'Scooter').replaceAll('patinete', 'scooter');

/**
 * The sentence of the key in the language, its {placeholders} replaced by the
 * values; in Latin American Spanish when the region is one of Latin America's.
 * A value in Hebrew or Arabic is set apart from the sentence, which keeps its own
 * order: "נחלת בנימין 105, 4 min from …", not the comma and the 4 drawn into the name.
 */
export function translate(locale: AppLocale, key: TranslationKey, values: TranslationValues = {}, region?: string): string {
  const sentence = (sentencesOf[locale] ?? en)[key];
  return Object.entries(values).reduce(
    (result, [name, value]) => result.replaceAll(`{${name}}`, isolated(String(value))),
    saysScooter(locale, region) ? inLatinAmerica(sentence) : sentence
  );
}

/** A language the visitor picked in the settings, or Automatic: the browser's, whichever it is. */
export type LocaleChoice = AppLocale | 'auto';

interface I18nContextValue {
  locale: AppLocale;
  /** What the settings show as chosen. */
  localeChoice: LocaleChoice;
  /** The first of the app's languages the browser asks for, English when it asks for none: the one Automatic shows. */
  browserLocale: AppLocale;
  /** The region numbers, times, prices and distances are written for: "US", "CA", "CH". See formatLocale.ts. */
  region: string;
  /**
   * The region whose units Automatic writes lengths and speeds in: the browser's time zone's ("US", "GB", or "001"
   * for anywhere metric), or the format region's where the zone names no place. See walking.ts.
   */
  unitsRegion: string;
  /** The language the map writes place names in where its tiles have them: "en", or "el" in a Greek browser. See formatLocale.ts. */
  nameLanguage: string;
  /**
   * Shows the app in the language from now on, or in the browser's again with 'auto': at once if the page has its
   * sentences, else as soon as they have come. Where they can't be had, the choice before stands again.
   */
  setLocale: (choice: LocaleChoice) => void;
  /** The last choice, if its language's sentences couldn't be had. */
  failedChoice: LocaleChoice | null;
  /** The units chosen in the settings, which every length and speed is written in: Automatic, the region's, until then. See walking.ts. */
  units: UnitsChoice;
  /** Writes lengths and speeds in the units from now on, or in the region's again with 'auto'. */
  setUnits: (choice: UnitsChoice) => void;
  t: (key: TranslationKey, values?: TranslationValues) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);
const LOCALE_STORAGE_KEY = 'scooters-locale';
const UNITS_STORAGE_KEY = 'scooters-units';
// The waits before the reader's language is asked for again, when it did not come as the page opened.
const LANGUAGE_RETRIES_MS = [2_000, 5_000, 15_000, 30_000, 60_000];
const UNITS: ReadonlySet<string> = new Set<UnitsChoice>(['metric', 'imperial']);

function supportedLocale(value: string | null | undefined): AppLocale | null {
  if (!value) return null;
  const language = value.toLowerCase().split('-')[0];
  // Norwegian is asked for as "no" or "nn" as often as "nb", and the app's is the nearest of all.
  if (language === 'no' || language === 'nn') return 'nb';
  return SUPPORTED_LOCALES.find((locale) => locale === language) ?? null;
}

function navigatorLanguages(): readonly string[] {
  return navigator.languages.length > 0 ? [...navigator.languages] : [navigator.language];
}

function preferredLocale(requested: readonly string[]): AppLocale {
  for (const language of requested) {
    const supported = supportedLocale(language);
    if (supported) return supported;
  }
  return 'en';
}

// Automatic keeps nothing, so the next visit follows the browser too.
function storeChoice(choice: LocaleChoice): void {
  try {
    if (choice === 'auto') localStorage.removeItem(LOCALE_STORAGE_KEY);
    else localStorage.setItem(LOCALE_STORAGE_KEY, choice);
  } catch {}
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // Automatic and empty until mounted, so the first render is in English and matches the server's.
  const [localeChoice, setLocaleChoice] = useState<LocaleChoice>('auto');
  const [browserLanguages, setBrowserLanguages] = useState<readonly string[]>([]);
  const [units, setUnitsChoice] = useState<UnitsChoice>('auto');
  const [timeZone, setTimeZone] = useState<string | undefined>(undefined);
  const browserLocale = useMemo(() => preferredLocale(browserLanguages), [browserLanguages]);
  const wantedLocale = localeChoice === 'auto' ? browserLocale : localeChoice;
  // The language on screen: the one wanted once its sentences are here, until then the one before.
  const [locale, setShownLocale] = useState<AppLocale>('en');
  if (locale !== wantedLocale && isHere(wantedLocale)) setShownLocale(wantedLocale);
  const [failedChoice, setFailedChoice] = useState<LocaleChoice | null>(null);
  // Counts the choices, so that a language that did not come is asked for again when it is chosen again.
  const [choices, setChoices] = useState(0);
  // A choice in the settings whose language is on its way, and the one to go back to if it can't be had.
  const change = useRef<{ from: LocaleChoice; to: LocaleChoice } | null>(null);
  const region = useMemo(() => formatRegion(locale, browserLanguages), [browserLanguages, locale]);
  // The map's names need no sentences: they are written once, not in English first.
  const nameLanguage = useMemo(() => placeNameLanguage(wantedLocale, browserLanguages), [browserLanguages, wantedLocale]);
  const unitsRegion = timeZoneUnitsRegion(timeZone) ?? region;

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      let stored: string | null = null;
      let storedUnits: string | null = null;
      try {
        stored = localStorage.getItem(LOCALE_STORAGE_KEY);
        storedUnits = localStorage.getItem(UNITS_STORAGE_KEY);
      } catch {}
      // Most often the reader's language is here before the app has started.
      const early = window.scooterLanguage;
      if (early?.locale && early.ready && !isHere(early.locale)) keepSentences(early.locale, early.ready);
      setLocaleChoice(supportedLocale(stored) ?? 'auto');
      setUnitsChoice(storedUnits !== null && UNITS.has(storedUnits) ? storedUnits as UnitsChoice : 'auto');
      setBrowserLanguages(navigatorLanguages());
      try {
        setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      } catch {}
    }, 0);
    // A browser whose languages are changed while the page is open says so: Automatic follows at once.
    const followBrowser = () => setBrowserLanguages(navigatorLanguages());
    window.addEventListener('languagechange', followBrowser);
    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('languagechange', followBrowser);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = pageLanguage(locale, region);
  }, [locale, region]);

  useEffect(() => {
    if (isHere(wantedLocale)) {
      change.current = null;
      return;
    }
    let over = false;
    let tries = 0;
    let retryId: number | undefined;
    const bring = async () => {
      window.clearTimeout(retryId);
      try {
        await bringSentences(wantedLocale);
        if (!over) setShownLocale(wantedLocale);
      } catch (failure) {
        if (over) return;
        const chosen = change.current;
        if (!chosen) {
          // As the page opened: it stays in English, and tries again.
          if (tries < LANGUAGE_RETRIES_MS.length) retryId = window.setTimeout(bring, LANGUAGE_RETRIES_MS[tries++]);
        } else if (failure instanceof LanguageGone) {
          // A release has taken the place of this page's: the new one opens in the language chosen, which is kept.
          window.location.reload();
        } else {
          change.current = null;
          setFailedChoice(chosen.to);
          setLocaleChoice(chosen.from);
          storeChoice(chosen.from);
          setChoices(count => count + 1);
        }
      }
    };
    void bring();
    window.addEventListener('online', bring);
    return () => {
      over = true;
      window.clearTimeout(retryId);
      window.removeEventListener('online', bring);
    };
  }, [choices, wantedLocale]);

  const setLocale = useCallback((choice: LocaleChoice) => {
    // Of several choices while the first is on its way, the one to go back to stays the one on screen.
    change.current = isHere(choice === 'auto' ? browserLocale : choice)
      ? null
      : { from: change.current?.from ?? localeChoice, to: choice };
    setFailedChoice(null);
    setLocaleChoice(choice);
    storeChoice(choice);
    setChoices(count => count + 1);
  }, [browserLocale, localeChoice]);

  // The same for the units: Automatic follows the region on the next visit too.
  const setUnits = useCallback((choice: UnitsChoice) => {
    setUnitsChoice(choice);
    try {
      if (choice === 'auto') localStorage.removeItem(UNITS_STORAGE_KEY);
      else localStorage.setItem(UNITS_STORAGE_KEY, choice);
    } catch {}
  }, []);

  const t = useCallback(
    (key: TranslationKey, values?: TranslationValues) => translate(locale, key, values, region),
    [locale, region]
  );

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(formatLocale(locale, region), options).format(value),
    [locale, region]
  );

  const value = useMemo(
    () => ({ locale, localeChoice, browserLocale, region, unitsRegion, nameLanguage, setLocale, failedChoice, units, setUnits, t, formatNumber }),
    [browserLocale, failedChoice, formatNumber, locale, localeChoice, nameLanguage, region, setLocale, setUnits, t, units, unitsRegion]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
