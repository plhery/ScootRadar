package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.api.ScooterLoadFailure
import com.plhery.scootradar.core.api.ScooterMaintenance
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.RentalCurfew
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterCardContent
import com.plhery.scootradar.core.model.ScooterCityCatalog
import com.plhery.scootradar.core.model.ScooterCityDistance
import com.plhery.scootradar.core.model.ScooterClusteringPolicy
import com.plhery.scootradar.core.model.ScooterCountContext
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterDockHint
import com.plhery.scootradar.core.model.ScooterDockLead
import com.plhery.scootradar.core.model.ScooterDockLine
import com.plhery.scootradar.core.model.ScooterDockNotice
import com.plhery.scootradar.core.model.ScooterDockStatus
import com.plhery.scootradar.core.model.ScooterDockSummary
import com.plhery.scootradar.core.model.ScooterFadedApp
import com.plhery.scootradar.core.model.ScooterFadedCount
import com.plhery.scootradar.core.model.ScooterFilterSummary
import com.plhery.scootradar.core.model.ScooterFiltering
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterLastSeenStatus
import com.plhery.scootradar.core.model.ScooterLoadIssue
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScooterNotYetBrand
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterPlural
import com.plhery.scootradar.core.model.ScooterProviderAway
import com.plhery.scootradar.core.model.ScooterProviderEntry
import com.plhery.scootradar.core.model.ScooterProviderGroup
import com.plhery.scootradar.core.model.ScooterProviderHealth
import com.plhery.scootradar.core.model.ScooterSearchBarState
import com.plhery.scootradar.core.model.ScooterSeasonalPause
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScooterWalkTarget
import com.plhery.scootradar.core.model.briefName
import com.plhery.scootradar.core.model.formatted
import com.plhery.scootradar.core.model.isolated
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.roundedAwayFromZero
import com.plhery.scootradar.core.model.stringFormat
import com.plhery.scootradar.core.model.timeIntervalSince
import com.plhery.scootradar.core.model.unknownBrandName
import java.text.Collator
import java.time.Instant
import java.util.Locale

// What the screen reads of ios/ScootRadar/ViewModels/ScooterMapModel.swift: the selection, the dock and its cards, and the walk to each.

/**
 * The selected scooter. A walk keeps it on the card when the data no longer lists it: zoomed out, where
 * the data counts scooters in clusters, or gone, when someone may have taken it.
 */
val ScooterMapController.selectedScooter: Scooter?
    get() {
        val id = selectedScooterID.value ?: return null
        vehiclesByID[id]?.let { return it }
        val walk = walk.value ?: return null
        if (!walk.holdsCard) return null
        val target = walk.target as? ScooterWalkTarget.Scooter ?: return null
        return target.scooter.takeIf { it.id == id }
    }

/** The selected bay, while it is still drawn on the map. */
val ScooterMapController.selectedParking: ScooterParking?
    get() {
        val id = selectedParkingID.value ?: return null
        return mapParking.firstOrNull { it.id == id }
    }

/** The selected bike station, while its sign is drawn on the map, as the latest data has it. */
val ScooterMapController.selectedStation: ScooterBikeStation?
    get() {
        val id = selectedStationID.value ?: return null
        return mapStations.firstOrNull { it.id == id }
    }

val ScooterMapController.searchBarState: ScooterSearchBarState
    get() {
        searchedDestination.value?.let { return ScooterSearchBarState.Place(it, kinds = vehicleKinds.value) }
        if (isLocating.value) return ScooterSearchBarState.Locating
        // Once located the bar stays a search field: the dot on the map says where you are.
        return ScooterSearchBarState.Empty
    }

/** The six covered cities nearest to the map centre, for "Cities with scooters". */
val ScooterMapController.nearbyCities: List<ScooterCityDistance>
    get() = ScooterCityCatalog.nearest(to = viewport.value.center, count = 6, among = catalog.cities)

/**
 * The map centre for the address search, which finds places near it first: only when the map shows a
 * city or less, and rounded to about a kilometre, as on the web.
 */
val ScooterMapController.searchNear: GeoPoint?
    get() {
        if (viewportZoomLevel.value < ScooterMapController.searchNearMinimumZoom) return null
        val centre = viewport.value.center
        return GeoPoint(
            latitude = (centre.latitude * 100).roundedAwayFromZero() / 100,
            longitude = (centre.longitude * 100).roundedAwayFromZero() / 100,
        )
    }

/** The three covered cities nearest to the map centre, for the outside-coverage card. */
val ScooterMapController.closestCities: List<ScooterCityDistance>
    get() = ScooterCityCatalog.nearest(to = viewport.value.center, count = 3, among = catalog.cities)

val ScooterMapController.activeOrigin: NearbyOrigin?
    get() {
        searchedDestination.value?.let { return NearbyOrigin.SearchedDestination(it) }
        userLocation.value?.let { return NearbyOrigin.UserLocation(it) }
        return null
    }

/**
 * The origin while it is on the map or within half a map of it. Distances from an origin far out of sight
 * say nothing about the scooters shown: the dots then keep one size and none is named.
 */
val ScooterMapController.mapOrigin: GeoPoint?
    get() {
        val point = activeOrigin?.point ?: return null
        return point.takeIf { viewport.value.expanded(by = 0.5).contains(it) }
    }

/**
 * The nearest of the scooters in view, filters applied: the ones the count and the chips are of. Only
 * while the place walked from is on the map and every scooter has its own dot, as on the web.
 */
val ScooterMapController.dockLead: ScooterDockLead?
    get() = ScooterDockLead.nearest(
        of = leadScooters,
        from = activeOrigin?.point,
        viewport = viewport.value,
        grouped = responseMetadata.value?.mode == "clusters" || ScooterClusteringPolicy.shouldCluster(viewportZoom.value),
        kinds = vehicleKinds.value,
    )

/** What the card of a scooter says under its name. */
fun ScooterMapController.cardContent(scooter: Scooter): ScooterCardContent = ScooterCardContent(
    scooter = scooter,
    metres = walkingDistance(scooter),
    placeTitle = searchedDestination.value?.title,
    quote = ridePriceQuote(scooter),
    curfew = RentalCurfew.active(
        at = GeoPoint(latitude = scooter.latitude, longitude = scooter.longitude),
        on = clock(),
        among = catalog.curfews,
    ),
)

val ScooterMapController.visibleCount: Int get() = visibleScooterCount.value

/**
 * No provider listed in the Filters is off: of the kinds shown, every one in view; with Both, every one of the Scooters
 * group with its scooters on and of the Bikes group with its bikes on (Desk [552]). Off, the filters are active.
 */
val ScooterMapController.allProvidersSelected: Boolean
    get() = when (vehicleKinds.value) {
        ScooterVehicleKinds.Scooters -> enabledProviders.value.containsAll(availableProviders)
        ScooterVehicleKinds.Bikes -> enabledBikeProviders.value.containsAll(availableProviders)
        ScooterVehicleKinds.Both ->
            enabledProviders.value.containsAll(scooterGroupProviders) && enabledBikeProviders.value.containsAll(bikeGroupProviders)
    }

/**
 * With Both, the providers of the Filters' Scooters group, in catalogue order: as the list with Scooters, those of
 * scooters operating in the viewport, or with scooters in view.
 */
val ScooterMapController.scooterGroupProviders: List<ScooterProvider>
    get() {
        if (vehicleKinds.value == ScooterVehicleKinds.Scooters) return availableProviders
        val scooters = scooterCounts
        val providers = catalog.providers(viewport.value).toSet() + scooters.filterValues { it > 0 }.keys
        val unsupported = unsupportedProviders.toSet() + awayProviders.map { it.provider }
        return ScooterProvider.entries.filter { it in providers && it !in unsupported }
    }

/**
 * With Both, the providers of the Filters' Bikes group, in catalogue order: those with bikes in view, whether or not
 * they are shown, and of systems of bikes alone in the viewport; so not Bolt in Zürich, whose scooters alone are there.
 */
val ScooterMapController.bikeGroupProviders: List<ScooterProvider>
    get() {
        if (vehicleKinds.value == ScooterVehicleKinds.Bikes) return availableProviders
        val providers = catalog.bikeProviders(viewport.value).toSet() + visibleBikeProviderCounts.value.filterValues { it > 0 }.keys
        return ScooterProvider.entries.filter { it in providers }
    }

/** Of each provider's vehicles in view that pass the range filter, whether or not it is shown, the scooters. */
private val ScooterMapController.scooterCounts: Map<ScooterProvider, Int>
    get() {
        val bikes = visibleBikeProviderCounts.value
        return visibleProviderCounts.value.mapValues { (provider, count) -> (count - (bikes[provider] ?: 0)).coerceAtLeast(0) }
    }

/**
 * The providers of the kinds of vehicle shown that run in the viewport, whatever their feeds hold: with Bikes alone,
 * those that rent bikes here (Desk [796]).
 */
private val ScooterMapController.operatingProviders: List<ScooterProvider>
    get() = when (vehicleKinds.value) {
        ScooterVehicleKinds.Scooters -> catalog.providers(viewport.value)
        ScooterVehicleKinds.Bikes -> catalog.providersWithBikes(viewport.value)
        ScooterVehicleKinds.Both -> catalog.providers(viewport.value, bikes = true)
    }

/**
 * The providers operating in the viewport, or with vehicles in view: with bikes chosen, those of bikes alone too, as
 * Dott and Voi in Paris (providersForViewport on the web), and with Bikes alone not those that rent scooters alone here,
 * as Voi in Oslo, unless a bike of theirs is in view, faded or not. Not those ScootRadar no longer shows here
 * ([unsupportedProviders]), nor those gone from here or on a break ([awayProviders]), whatever this build's catalog
 * says of them. One with vehicles in view is listed whatever
 * the range minimum hides, at 0 then, as on the website: the catalog names no longer every Swiss operator in every
 * Swiss town, so Bird's last scooters in Zürich would otherwise take it off the list.
 */
val ScooterMapController.availableProviders: List<ScooterProvider>
    get() {
        // With Bikes alone a count of 0 is a provider's whose scooters alone are in a group, until the bikes' answer.
        val inView = if (vehicleKinds.value == ScooterVehicleKinds.Bikes) {
            visibleLastSeenProviderCounts.value.filterValues { it > 0 }.keys
        } else {
            visibleProviderCounts.value.keys
        }
        val providers = operatingProviders.toSet() + inView + unfilteredVisibleProviders
        val unsupported = unsupportedProviders.toSet() + awayProviders.map { it.provider }
        return ScooterProvider.entries.filter { it in providers && it !in unsupported }
    }

/**
 * The providers that rent scooters in view but that ScootRadar no longer shows here, in catalogue order: those the
 * latest answer names (meta.unsupported), as Ryde in Umeå since 14 December 2026, of the providers this build knows.
 * They are none of the Filters' providers: never counted, toggled, enabled or down, and "All" is all without them. A
 * provider with a vehicle in view after all is shown as any other. None with bikes alone, for which the server names
 * none, and none of an answer for another place ([ScooterMapController.answerNamesAppsOfView]).
 */
val ScooterMapController.unsupportedProviders: List<ScooterProvider>
    get() {
        if (!vehicleKinds.value.includesScooters || !answerNamesAppsOfView) return emptyList()
        val named = responseMetadata.value?.unsupported.orEmpty()
        if (named.isEmpty()) return emptyList()
        val providers = named.mapNotNullTo(HashSet()) { ScooterProvider.fromRawValue(it) }
        val inView = unfilteredVisibleProviders
        return ScooterProvider.entries.filter { it in providers && it !in inView }
    }

/**
 * The providers that have left the view's town within about a month (meta.departed), as Bird Zürich on 7 December
 * 2026, then those that have put their scooters away for the season there (meta.onBreak), each once, as on the
 * website (providersAway in dockModel.ts): those of the latest answer this build knows, but none with scooters in view,
 * counted or faded, whatever the filters hide, which is listed as any other. They are none of the Filters' providers:
 * never counted, toggled, enabled or down, and "All" is all without them. None with bikes alone: scooters' alone; and
 * none of an answer for another place ([ScooterMapController.answerNamesAppsOfView]).
 */
val ScooterMapController.awayProviders: List<ScooterProviderAway>
    get() {
        if (!vehicleKinds.value.includesScooters || !answerNamesAppsOfView) return emptyList()
        val metadata = responseMetadata.value ?: return emptyList()
        if (metadata.departed.isEmpty() && metadata.onBreak.isEmpty()) return emptyList()
        val present = unfilteredVisibleProviders + visibleLastSeenProviderCounts.value.filterValues { it > 0 }.keys
        return ScooterProviderAway.listed(metadata.departed, metadata.onBreak, present)
    }

/**
 * The brands known to rent scooters in view whose scooters ScootRadar doesn't show yet, by name, sorted by name as the
 * server sorts them: those the latest answer names (meta.notYet), whether or not this build knows them, as a Trott'
 * where ScootRadar reads no feed of its. They are none of the Filters' providers: never counted, toggled, enabled or
 * down. A brand that is a provider in view after all, with a vehicle in view or among the dock's chips, or that is no
 * longer shown here ([unsupportedProviders]) or away ([awayProviders]), which says more, is left out. None with bikes
 * alone, for which the server names none, and none of an answer for another place
 * ([ScooterMapController.answerNamesAppsOfView]).
 */
val ScooterMapController.notYetBrands: List<ScooterNotYetBrand>
    get() {
        if (!vehicleKinds.value.includesScooters || !answerNamesAppsOfView) return emptyList()
        val named = responseMetadata.value?.notYet.orEmpty()
        if (named.isEmpty()) return emptyList()
        val shown = (unfilteredVisibleProviders + availableProviders + unsupportedProviders + awayProviders.map { it.provider })
            .mapTo(HashSet()) { it.rawValue }
        // String.localeCompare(name, 'en') on the website and the server.
        val byName = Collator.getInstance(Locale.ENGLISH)
        return named.filter { it.id !in shown }.sortedWith { a, b -> byName.compare(a.name, b.name) }
    }

/** Scooters chosen where only bikes are shared, as in Paris: a provider of bikes alone operates in the view. */
val ScooterMapController.bikesHere: Boolean
    get() = vehicleKinds.value == ScooterVehicleKinds.Scooters && catalog.providers(viewport.value, bikes = true).isNotEmpty()

/**
 * Bikes alone chosen where scooters are rented, as in Bergen, whose providers rent no bikes: the dock says there are no
 * bikes, not that ScootRadar has no data here.
 */
private val ScooterMapController.scootersHere: Boolean
    get() = vehicleKinds.value == ScooterVehicleKinds.Bikes && catalog.providers(viewport.value).isNotEmpty()

/** A range minimum, an app switched off, kinds of vehicle other than scooters alone, or the parking bays hidden. */
val ScooterMapController.hasActiveFilters: Boolean
    get() = filtersVehicles || vehicleKinds.value != ScooterVehicleKinds.Scooters || !showsParking.value

/**
 * The filters that hide vehicles: a range minimum or an app switched off. The kinds chosen are those asked for, not
 * hidden: Bikes alone, with no other filter, hides nothing (the iPhone's hiddenByFilters, the website's filtersActive).
 */
private val ScooterMapController.filtersVehicles: Boolean
    get() = minimumRange.value > 0 || !allProvidersSelected

/**
 * The providers that are not sharing data here: a feed of theirs failed, they operate in the viewport and
 * the map holds none of their scooters in view, whatever the rider's filters hide. City totals name no
 * one, and neither does data that cannot tell who has scooters here: loaded for another area, or already
 * without the scooters under the range minimum, which the server leaves out of clusters. A provider
 * ScootRadar no longer shows here is never down, and its areas in failedSources are no failure; nor is one gone from
 * here or on a break, which is none of the view's providers (as on the website). While the answer that follows a move
 * within the same area loads, what was known just before holds, so that the notice and the dashed chip do not leave and
 * come back with every move of the map (loadingNearby on the website).
 */
val ScooterMapController.providerHealth: ScooterProviderHealth
    get() {
        val responseMetadata = responseMetadata.value
        if (responseMetadata == null || responseMetadata.overview || (queryMinimumRange ?: 0) != 0) {
            return ScooterProviderHealth.healthy
        }
        val inView = if (viewportIsLoaded) {
            unfilteredVisibleProviders
        } else {
            answeredView?.takeIf { (bounds, _) ->
                loadIssue.value == null && answerIsForKindsShown && bounds.intersects(viewport.value)
            }?.second ?: return ScooterProviderHealth.healthy
        }
        return ScooterProviderHealth(
            failedSources = responseMetadata.failedSources,
            operating = operatingProviders,
            inView = inView,
            unsupported = unsupportedProviders.toSet() + awayProviders.map { it.provider },
        )
    }

/**
 * The calm lines under the dock status: a night ban, the season, providers down, providers no longer shown here where
 * no other operates, truncation, parking. A night ban is a scooter rule, of which nothing is said with bikes alone
 * (docs/bikes-beta.md), and the parking bays are not spoken of while Parking spots is off, as none is on the map.
 */
val ScooterMapController.dockNotices: List<ScooterDockNotice>
    get() {
        val responseMetadata = responseMetadata.value ?: return emptyList()
        return ScooterDockNotice.notices(
            curfew = if (vehicleKinds.value.includesScooters) {
                RentalCurfew.active(at = viewport.value.center, on = clock(), among = catalog.curfews)
            } else {
                null
            },
            // No season while a provider ScootRadar no longer shows here, or a brand it doesn't show yet, operates in
            // view: it may run through it, as Ryde in Jyväskylä (dockModel.ts).
            season = if (unsupportedProviders.isEmpty() && notYetBrands.isEmpty()) season(responseMetadata.seasonOver) else null,
            // Bikes in view, with Both, say nothing of the scooters.
            scootersInView = unfilteredScootersInView,
            health = providerHealth,
            metadata = responseMetadata,
            shownCount = representedVehicleCount,
            parking = showsParking.value,
            everyUnsupported = everyUnsupportedProvider,
            everyNotYet = everyNotYetBrand,
            everyDeparted = everyAwayProvider.filterIsInstance<ScooterProviderAway.Departed>(),
        )
    }

/**
 * The season of the town in the middle of the view, for the vehicles chosen: its scooters', or its bike shares' with
 * Bikes alone, and with Both where no app has scooters, as in Kladno (seasonAt on the website). Any bike in view ends the
 * bikes', whatever the rider's filters hide.
 */
private fun ScooterMapController.season(seasonOver: Set<String>): ScooterSeasonalPause.Active? {
    val center = viewport.value.center
    val kinds = vehicleKinds.value
    if (kinds.includesScooters) {
        ScooterSeasonalPause.active(at = center, on = clock(), among = catalog.cities, seasonOver = seasonOver)?.let { return it }
    }
    if (!kinds.includesBikes || unfilteredVisibleCount > 0) return null
    if (kinds.includesScooters && catalog.cities.any { it.bounds.contains(center) }) return null
    return ScooterSeasonalPause.activeForBikes(at = center, on = clock(), among = catalog.bikeSeasons)
}

/**
 * The providers ScootRadar no longer shows here, where they are the only ones in view, as Ryde in Umeå: the dock's
 * notice names them, in place of the card of the closest cities. Empty where another provider operates in view, whose
 * scooters the chips count beside their greyed ones.
 */
private val ScooterMapController.everyUnsupportedProvider: List<ScooterProvider>
    get() {
        val unsupported = unsupportedProviders
        if (unsupported.isEmpty() || availableProviders.isNotEmpty()) return emptyList()
        return unsupported
    }

/**
 * The brands ScootRadar doesn't show here yet, where no provider it shows operates in view, as a Trott' alone: the
 * dock's notice names them, after those no longer shown here, in place of the card of the closest cities. Empty where a
 * provider it shows operates in view, whose scooters the chips count beside their greyed ones.
 */
private val ScooterMapController.everyNotYetBrand: List<ScooterNotYetBrand>
    get() {
        val notYet = notYetBrands
        if (notYet.isEmpty() || availableProviders.isNotEmpty()) return emptyList()
        return notYet
    }

/**
 * No provider operates in view but those ScootRadar no longer shows here, as Ryde in Umeå, doesn't show yet, or that
 * have left or are on a break, as Bird in Bloomington.
 */
internal val ScooterMapController.everyProviderUnshown: Boolean
    get() = everyUnsupportedProvider.isNotEmpty() || everyNotYetBrand.isNotEmpty() || everyAwayProvider.isNotEmpty()

/**
 * The providers gone from here or on a break, where no provider ScootRadar shows operates in view, as Bird alone in
 * Zürich after 7 December 2026: the town is no gap in the coverage, and the dock says so, of those gone in a notice of
 * its own and of those on a break in the season's, in place of the card of the closest cities. Empty where a provider
 * it shows operates in view, whose scooters the chips count beside their greyed ones.
 */
private val ScooterMapController.everyAwayProvider: List<ScooterProviderAway>
    get() {
        val away = awayProviders
        if (away.isEmpty() || availableProviders.isNotEmpty()) return emptyList()
        return away
    }

fun ScooterMapController.count(provider: ScooterProvider): Int = visibleProviderCounts.value[provider] ?: 0

val ScooterMapController.allProviderCount: Int get() = visibleProviderCounts.value.values.sum()

/**
 * Of each app among the faded scooters: when its were seen, and whether new positions are on their way, which none
 * is while the map is paused, as it asks for nothing.
 */
val ScooterMapController.lastSeenStatuses: Map<ScooterProvider, ScooterLastSeenStatus>
    get() {
        val statuses = lastSeenProviders.value
        if (!isPausedForIdle.value) return statuses
        return statuses.mapValues { (_, status) -> status.copy(updating = false) }
    }

/**
 * The apps whose scooters are drawn faded on the map now, in catalogue order: in view, past the filters, and with
 * a status from the server. Those the dock's status line names.
 */
val ScooterMapController.fadedApps: List<ScooterFadedApp>
    get() {
        if (visibleLastSeenCount.value == 0) return emptyList()
        val statuses = lastSeenStatuses
        val counts = visibleLastSeenProviderCounts.value
        val shown = shownProviders
        return ScooterProvider.entries.mapNotNull { provider ->
            val status = statuses[provider] ?: return@mapNotNull null
            if ((counts[provider] ?: 0) == 0 || provider !in shown) return@mapNotNull null
            ScooterFadedApp(provider = provider, status = status)
        }
    }

/**
 * Of delayed data, the apps the answer names late (meta.staleProviders), of those switched on, with when the oldest of
 * their positions shown were seen: the dock names the one late app. Null where the data is not delayed or the answer
 * does not name them (city totals, an answer the server kept from before, an older server).
 */
val ScooterMapController.staleApps: Map<ScooterProvider, Instant>?
    get() {
        if (responseMetadata.value?.stale != true) return null
        val shown = shownProviders
        return staleProviders?.filterKeys { it in shown }
    }

/**
 * The providers of the dock's chips and the panel's list, in catalogue order: those in view, each on where it is shown
 * ([shownProviders]: with Both, its scooters or its bikes), counting its vehicles of the kinds shown.
 */
val ScooterMapController.filterProviders: List<ScooterProviderEntry>
    get() = providerEntries(
        providers = availableProviders,
        enabled = shownProviders,
        counts = visibleProviderCounts.value,
        fadedCounts = visibleLastSeenProviderCounts.value,
    )

/**
 * The Filters' lists of providers: with Scooters or Bikes one, today's, whose ticks are those of that kind; with Both,
 * one for the scooters and one for the bikes, each with its own ticks and counts, and one without a provider left out
 * (Desk [552], design A). The scooters' list ends with the providers gone from here or on a break, then those
 * ScootRadar no longer shows here, then the brands it doesn't show yet, greyed, without a tick.
 */
val ScooterMapController.filterGroups: List<ScooterProviderGroup>
    get() {
        val kinds = vehicleKinds.value
        val unsupported = awayEntries + unsupportedEntries
        val notYet = notYetBrands
        if (kinds != ScooterVehicleKinds.Both) {
            return listOf(ScooterProviderGroup(kind = kinds, entries = filterProviders + unsupported, notYet = notYet))
        }
        val bikes = visibleBikeProviderCounts.value
        val fadedBikes = visibleLastSeenBikeProviderCounts.value
        val faded = visibleLastSeenProviderCounts.value
        val scooters = ScooterProviderGroup(
            kind = ScooterVehicleKinds.Scooters,
            entries = providerEntries(
                providers = scooterGroupProviders,
                enabled = enabledProviders.value,
                counts = scooterCounts,
                fadedCounts = faded.mapValues { (provider, count) -> count - (fadedBikes[provider] ?: 0) },
            ) + unsupported,
            notYet = notYet,
        )
        val bikeGroup = ScooterProviderGroup(
            kind = ScooterVehicleKinds.Bikes,
            entries = providerEntries(providers = bikeGroupProviders, enabled = enabledBikeProviders.value, counts = bikes, fadedCounts = fadedBikes),
        )
        return listOf(scooters, bikeGroup).filter { !it.isEmpty }
    }

private fun ScooterMapController.providerEntries(
    providers: List<ScooterProvider>,
    enabled: Set<ScooterProvider>,
    counts: Map<ScooterProvider, Int>,
    fadedCounts: Map<ScooterProvider, Int>,
): List<ScooterProviderEntry> {
    val down = providerHealth.downProviders.toSet()
    val isFilteringProviders = !allProvidersSelected
    val statuses = lastSeenStatuses
    return providers.map { provider ->
        val isDown = provider in down
        val isEnabled = provider in enabled
        val fadedCount = fadedCounts[provider] ?: 0
        ScooterProviderEntry(
            provider = provider,
            count = counts[provider] ?: 0,
            isEnabled = isEnabled,
            isSelected = isFilteringProviders && isEnabled && !isDown,
            isDown = isDown,
            faded = statuses[provider]?.takeIf { fadedCount > 0 }?.let {
                ScooterFadedCount(count = fadedCount, seenAt = it.seenAt, updating = it.updating)
            },
        )
    }
}

/**
 * The chips after "All": providers that are down first, then by count, largest first, then, greyed, those gone from
 * here or on a break, and last those ScootRadar no longer shows here. Ties keep the catalogue order. The brands it
 * doesn't show yet follow them ([notYetBrands]).
 */
val ScooterMapController.dockChips: List<ScooterProviderEntry>
    get() {
        val entries = filterProviders
        // sortedByDescending is stable: ties keep the catalogue order.
        val sharing = entries.filter { !it.isDown }.sortedByDescending { it.count }
        return entries.filter { it.isDown } + sharing + awayEntries + unsupportedEntries
    }

/** The chips and rows of the providers gone from here, then of those on a break ([awayProviders]). */
private val ScooterMapController.awayEntries: List<ScooterProviderEntry>
    get() = awayProviders.map { ScooterProviderEntry.away(it) }

/**
 * The chips and rows of the providers ScootRadar no longer shows here, in catalogue order: not one away, whose chip
 * says it.
 */
private val ScooterMapController.unsupportedEntries: List<ScooterProviderEntry>
    get() {
        val away = awayProviders.mapTo(HashSet()) { it.provider }
        return unsupportedProviders.filter { it !in away }.map { ScooterProviderEntry.unsupported(it) }
    }

/**
 * What the filter sheet's "Show n scooters" button promises, bikes or vehicles: filters apply as they are chosen, so
 * this is the count on the map.
 */
val ScooterMapController.showResultsTitle: String
    get() = ScooterFiltering.showResultsTitle(count = visibleCount, kinds = vehicleKinds.value)

/** "Finding scooters…", bikes or vehicles: the button's and the dock's words while the answer for the view is on its way. */
val ScooterMapController.findingTitle: String
    get() = when (vehicleKinds.value) {
        ScooterVehicleKinds.Scooters -> localized("Finding scooters…")
        ScooterVehicleKinds.Bikes -> localized("Finding bikes…")
        ScooterVehicleKinds.Both -> localized("Finding vehicles…")
    }

/** "Waiting for scooter data", bike or vehicle: nothing has loaded and the load failed. */
val ScooterMapController.waitingTitle: String
    get() = when (vehicleKinds.value) {
        ScooterVehicleKinds.Scooters -> localized("Waiting for scooter data")
        ScooterVehicleKinds.Bikes -> localized("Waiting for bike data")
        ScooterVehicleKinds.Both -> localized("Waiting for vehicle data")
    }

/** "No scooter data here yet", bike or vehicle: where no app of the catalogue operates. */
val ScooterMapController.noDataTitle: String
    get() = noDataTitle(vehicleKinds.value)

/** "No scooter data here yet" for the kinds shown. */
fun noDataTitle(kinds: ScooterVehicleKinds): String = when (kinds) {
    ScooterVehicleKinds.Scooters -> localized("No scooter data here yet")
    ScooterVehicleKinds.Bikes -> localized("No bike data here yet")
    ScooterVehicleKinds.Both -> localized("No vehicle data here yet")
}

/**
 * The providers listed under Passes: those operating in the viewport or with a pass, and every provider when that leaves
 * none. Those of scooters too with Bikes alone: a pass is no matter of what the map shows.
 */
val ScooterMapController.passProviders: List<ScooterProvider>
    get() {
        val scooters = if (vehicleKinds.value == ScooterVehicleKinds.Bikes) catalog.providers(viewport.value) else emptyList()
        val operating = availableProviders.toSet() + scooters
        val listed = ScooterProvider.entries.filter { it in operating || ridePass(it).enabled }
        return listed.ifEmpty { ScooterProvider.entries }
    }

/** What the dock shows. */
val ScooterMapController.dock: ScooterDockContent
    get() {
        selectedScooter?.let { return ScooterDockContent.Scooter(it) }
        selectedParking?.let { return ScooterDockContent.Parking(it) }
        selectedStation?.let { return ScooterDockContent.Station(it) }
        val loadIssue = loadIssue.value
        if (loadIssue is ScooterLoadIssue.OutOfDate) {
            // The notice under the search bar says why the map is empty, and that it is coming back.
            if (maintenance.value != null) return ScooterDockContent.Waiting
            return ScooterDockContent.OutOfDate(loadIssue.failure, lastUpdate = loadIssue.lastUpdate)
        }
        val lastUpdated = lastUpdated.value
            ?: return if (loadIssue == null) ScooterDockContent.Finding(chips = emptyList()) else ScooterDockContent.Waiting

        // A failure already explains an empty map.
        val isEmpty = visibleCount == 0 && loadIssue == null
        // Faded scooters on the map: it is not empty, and the status line says whose they are.
        val hasFaded = visibleLastSeenCount.value > 0
        val fadedApps = fadedApps
        // Providers ScootRadar no longer shows here, as Ryde in Umeå, brands it doesn't show yet, or providers gone from
        // here or on a break, as Bird in Zürich: their town is no gap in the coverage, and the dock names them rather
        // than sending the rider to the closest cities.
        val everyUnsupported = everyUnsupportedProvider
        val everyNotYet = everyNotYetBrand
        val everyAway = everyAwayProvider
        if (isEmpty) {
            // No provider operates here, whatever the pending request answers. With scooters chosen in a town of
            // bikes alone, as Paris, the dock offers its bikes rather than saying there is no data (the website's).
            if (availableProviders.isEmpty() && !hasFaded && everyUnsupported.isEmpty() && everyNotYet.isEmpty() &&
                everyAway.isEmpty() && !scootersHere
            ) {
                return if (bikesHere) ScooterDockContent.BikesHere else ScooterDockContent.OutsideCoverage(closestCities)
            }
            // The data on the map is for another area: no count to show yet.
            if (!viewportIsLoaded) return ScooterDockContent.Finding(chips = dockChips, notYet = notYetBrands)
            if (!hasFaded) hiddenByFilters?.let { return ScooterDockContent.FiltersHideEverything(it) }
            // None counted yet, only faded ones: the server's sweep is finding them, which may take a minute or two.
            // The line under says whose and since when.
            if (isFilling) {
                return ScooterDockContent.Finding(
                    chips = dockChips,
                    notices = dockNotices,
                    status = ScooterDockStatus.Updating.of(fadedApps),
                    notYet = notYetBrands,
                )
            }
            // Bikes whose answer is still refreshing, as a Lime group's first sweep for its e-bikes: none found yet is
            // not "No bikes here" until an answer that is not refreshing holds none (docs/bikes-beta.md).
            if (vehicleKinds.value.includesBikes && responseMetadata.value?.refreshing == true) {
                return ScooterDockContent.Finding(chips = dockChips, notices = dockNotices, notYet = notYetBrands)
            }
        }

        val isOverview = responseMetadata.value?.overview == true
        val down = providerHealth.downProviders
        val everyProviderDown = down.isNotEmpty() && down.toSet().containsAll(availableProviders)
        val everyProviderUnsupported = everyUnsupported.isNotEmpty()
        val everyProviderNotYet = everyNotYet.isNotEmpty()
        val everyProviderAway = everyAway.isNotEmpty()
        val hint = if (isEmpty) {
            if (everyProviderDown || everyProviderUnsupported || everyProviderNotYet || everyProviderAway || hasFaded) {
                null
            } else {
                ScooterDockHint.EmptyArea
            }
        } else {
            if (isOverview && visibleCount > 0) ScooterDockHint.TapCity else null
        }
        return ScooterDockContent.Summary(
            ScooterDockSummary(
                count = visibleCount,
                countContext = if (activeOrigin?.let { viewport.value.contains(it.point) } == true) {
                    ScooterCountContext.Nearby
                } else {
                    ScooterCountContext.OnThisMap
                },
                lastUpdated = lastUpdated,
                refreshFailure = refreshFailure,
                isOverview = isOverview,
                isDelayed = responseMetadata.value?.stale == true,
                underMaintenance = maintenance.value != null,
                notices = dockNotices,
                hint = hint,
                chips = dockChips,
                notYet = notYetBrands,
                lead = if (isOverview) null else dockLead,
                everyProviderDown = everyProviderDown,
                everyProviderUnsupported = everyProviderUnsupported,
                everyProviderNotYet = everyProviderNotYet,
                everyProviderAway = everyProviderAway,
                fadedApps = fadedApps,
                staleApps = staleApps,
                kinds = vehicleKinds.value,
            ),
        )
    }

/** Scooters stand faded where they were last seen while the server collects new positions of their apps. */
internal val ScooterMapController.isFilling: Boolean
    get() = loadIssue.value == null && fadedApps.any { it.status.updating }

/**
 * A refresh that failed while the server is down is no failure to retry by hand: the notice says it, and the map asks
 * again by itself.
 */
private val ScooterMapController.refreshFailure: ScooterLoadFailure?
    get() = (loadIssue.value as? ScooterLoadIssue.RefreshFailed)?.failure?.takeIf { maintenance.value == null }

/**
 * The failed refresh or the delay to report at the top of a scooter or bay card, which hides the dock's
 * own status line. Null while the data is healthy, and while faded scooters stand where they were last
 * seen, which the dock reports as an update rather than a delay.
 */
val ScooterMapController.cardStatus: ScooterDockStatus?
    get() {
        if (maintenance.value != null) lastUpdated.value?.let { return ScooterDockStatus.Delayed(showing = it) }
        val loadIssue = loadIssue.value
        if (loadIssue is ScooterLoadIssue.RefreshFailed) {
            return if (loadIssue.failure == ScooterLoadFailure.Offline) {
                ScooterDockStatus.Offline(showing = loadIssue.showing)
            } else {
                ScooterDockStatus.RefreshFailed(showing = loadIssue.showing)
            }
        }
        if (isFilling) return null
        return delayedStatus
    }

/**
 * While the server behind the scooter data is down: the calm notice under the search bar, as on the web and the
 * iPhone. "Scooter data is paused for a few minutes of maintenance. Showing scooters from 22:02." over the scooters
 * kept, "ScootRadar is down for a few minutes of maintenance. Scooters will be back shortly." without any, and
 * "Scheduled maintenance, back around 22:20." after either when it was announced, or once that time has passed on
 * this device's clock, "Scheduled maintenance is taking longer than planned." Null otherwise.
 */
val ScooterMapController.maintenanceNotice: String?
    get() = maintenanceNotice(maintenance.value, loadIssue.value, lastUpdated.value, clock())

/** The notice of [maintenanceNotice] as it reads at [now], from the states a screen collects. */
fun maintenanceNotice(maintenance: ScooterMaintenance?, loadIssue: ScooterLoadIssue?, lastUpdated: Instant?, now: Instant): String? {
    maintenance ?: return null
    val showing = if (loadIssue is ScooterLoadIssue.OutOfDate) null else lastUpdated
    val lines = mutableListOf(
        showing?.let {
            stringFormat(
                localized("Scooter data is paused for a few minutes of maintenance. Showing scooters from %@."),
                ScooterDockStatus.clockTime(it),
            )
        } ?: ScooterLoadFailure.Maintenance.message,
    )
    maintenance.backAround?.let {
        lines += if (it > now) {
            stringFormat(localized("Scheduled maintenance, back around %@."), ScooterDockStatus.clockTime(it))
        } else {
            localized("Scheduled maintenance is taking longer than planned.")
        }
    }
    return lines.joinToString(" ")
}

/**
 * Data the dock calls delayed: a stale answer naming an app switched on as late by [ScooterDockStatus.delayedAfter]
 * or more, or one that names none, late as a whole. Null otherwise, as for an answer of feeds being collected again,
 * the first of a view outside Switzerland mostly, whose positions are not late.
 */
internal val ScooterMapController.delayedStatus: ScooterDockStatus.Delayed?
    get() {
        val lastUpdated = lastUpdated.value
        if (responseMetadata.value?.stale != true || lastUpdated == null) return null
        return ScooterDockStatus.Delayed.of(showing = lastUpdated, apps = staleApps, at = clock())
    }

/**
 * What TalkBack is told when the dock turns into a card, which happens far from the marker that was
 * activated: the card's own first lines. Null for the count and its chips.
 */
val ScooterMapController.dockAnnouncement: String?
    get() = when (val dock = dock) {
        is ScooterDockContent.Scooter -> {
            val scooter = dock.scooter
            val name = vehicleName(scooter)
            listOfNotNull(name, walkingSummary(scooter)).joinToString(", ")
        }
        is ScooterDockContent.Parking -> {
            val parking = dock.parking
            val heading = listOf(parking.bayTitle, parkingSubtitle(parking))
                .filter { it.isNotEmpty() }
                .joinToString(", ")
            "$heading. ${parking.notice}"
        }
        is ScooterDockContent.Station -> {
            val station = dock.station
            val heading = listOf(station.title, stationSubtitle(station))
                .filter { it.isNotEmpty() }
                .joinToString(", ")
            if (station.isRenting) {
                val figures = station.figures.joinToString(", ") { "${it.value} ${it.label}" }
                "$heading. $figures"
            } else {
                "$heading. ${localized("Bike station closed notice")}"
            }
        }
        is ScooterDockContent.OutOfDate -> {
            val title = localized("These positions are out of date")
            "$title. ${ScooterDockStatus.outOfDateBody(dock.failure, lastUpdate = dock.lastUpdate)}"
        }
        is ScooterDockContent.Finding, ScooterDockContent.Waiting, is ScooterDockContent.OutsideCoverage,
        ScooterDockContent.BikesHere, is ScooterDockContent.FiltersHideEverything, is ScooterDockContent.Summary,
        -> null
    }

/**
 * What the dock shows, in the one line a folded panel has under its search bar: the nearest scooter as
 * "23 m · Bird · 1 min · Live", the count with the status where there is none, and the title of any other
 * card. The map is beside it, so it says no more than a glance needs and fits the panel's width at the
 * standard text size: "3'784 scooters", not "on this map". The status changes as the data ages, so ask
 * again over time.
 */
fun ScooterMapController.dockLine(at: Instant): ScooterDockLine = when (val dock = dock) {
    is ScooterDockContent.Scooter -> {
        val scooter = dock.scooter
        // The provider's name with its colour beside it says which card it is.
        val walk = approximateWalkingMinutes(scooter)?.let { walkPart(minutes = it) }
        ScooterDockLine(
            mark = ScooterDockLine.Mark.Provider(scooter.providerInfo),
            title = scooter.providerInfo?.briefName ?: unknownBrandName(scooter.provider),
            details = listOfNotNull(walk, formattedDistance(scooter)),
        )
    }
    is ScooterDockContent.Parking -> {
        val parking = dock.parking
        val walk = approximateWalkingMinutes(parking)?.let { walkPart(minutes = it) }
        ScooterDockLine(
            mark = ScooterDockLine.Mark.Provider(parking.providerInfo),
            title = parking.bayTitle,
            details = listOfNotNull(parking.name.ifEmpty { null }, walk),
        )
    }
    is ScooterDockContent.Station -> {
        val station = dock.station
        val walk = approximateWalkingMinutes(station)?.let { walkPart(minutes = it) }
        ScooterDockLine(
            mark = ScooterDockLine.Mark.Provider(station.providerInfo),
            title = station.title,
            details = listOfNotNull(station.place.ifEmpty { null }, walk),
        )
    }
    is ScooterDockContent.OutOfDate -> ScooterDockLine(
        mark = ScooterDockLine.Mark.Symbol("clock"),
        title = localized("These positions are out of date"),
        isWarning = true,
    )
    is ScooterDockContent.Finding -> ScooterDockLine(
        mark = ScooterDockLine.Mark.Progress,
        title = findingTitle,
        status = dock.status,
    )
    ScooterDockContent.Waiting -> ScooterDockLine(
        mark = ScooterDockLine.Mark.Symbol("hourglass"),
        title = waitingTitle,
    )
    is ScooterDockContent.OutsideCoverage -> ScooterDockLine(
        mark = ScooterDockLine.Mark.Symbol("map"),
        title = noDataTitle,
    )
    ScooterDockContent.BikesHere -> ScooterDockLine(
        mark = ScooterDockLine.Mark.Symbol("bicycle"),
        title = localized("No scooters here, but bikes"),
    )
    is ScooterDockContent.FiltersHideEverything -> ScooterDockLine(
        mark = ScooterDockLine.Mark.Symbol("line.3.horizontal.decrease"),
        title = dock.summary.title,
        details = if (dock.summary.body.isEmpty()) emptyList() else listOf(dock.summary.body),
    )
    is ScooterDockContent.Summary -> {
        val summary = dock.summary
        // Beside the nearest scooter the dock leaves "Live" out; alone on its line the status is the only
        // one in view, so it is always said.
        val status = summary.status(at = at)
        val lead = summary.lead
        if (lead != null) {
            ScooterDockLine(
                mark = ScooterDockLine.Mark.Provider(lead.scooter.providerInfo),
                title = lead.distance,
                details = listOf(lead.briefProviderName, stringFormat(localized("%lld min"), lead.minutes.toLong())),
                status = status,
            )
        } else {
            val count = summary.count.formatted(ScooterLanguage.current.locale)
            val one = ScooterPlural.isSingular(summary.count)
            val noun = when (summary.kinds) {
                ScooterVehicleKinds.Scooters -> if (one) localized("scooter") else localized("scooters")
                ScooterVehicleKinds.Bikes -> if (one) localized("bike") else localized("bikes")
                ScooterVehicleKinds.Both -> if (one) localized("vehicle") else localized("vehicles")
            }
            ScooterDockLine(mark = ScooterDockLine.Mark.Symbol(summary.kinds.symbol), title = "$count $noun", status = status)
        }
    }
}

/**
 * Whether the data on the map was loaded for the area on screen. Only then is an empty map a fact about
 * the area rather than a load in progress.
 */
internal val ScooterMapController.viewportIsLoaded: Boolean
    get() = queryCovers(viewport.value, zoom = viewportZoom.value, pending = false)

/** The filters and what they hide, when they are the reason the loaded area is empty. */
private val ScooterMapController.hiddenByFilters: ScooterFilterSummary?
    get() {
        // The bays hidden hide no vehicle.
        if (!filtersVehicles) return null
        // The response cannot tell how many scooters there are once the server filtered clustered data by
        // range or cut the list short.
        val isCountKnown = (queryMinimumRange ?: 0) == 0 &&
            responseMetadata.value?.truncated != true
        val hiddenCount: Int? = if (isCountKnown) unfilteredVisibleCount else null
        // Filters that hide nothing are not the reason the map is empty.
        if (hiddenCount == 0) return null
        // Nor, as far as can be told, is a range minimum in a town whose scooters are away for the season, which the dock
        // says instead: none is known here whatever the apps switched off.
        if (hiddenCount == null && visibleProviderCounts.value.values.sum() == 0 &&
            dockNotices.any { it is ScooterDockNotice.Season }
        ) {
            return null
        }

        var providers: List<ScooterProvider> = emptyList()
        // Named only where one here is off for all it has: with Both, an app whose bikes alone are off is on the map
        // (filterSummary on the website).
        val shown = shownProviders
        if (availableProviders.any { it !in shown }) {
            providers = availableProviders.filter { it in shown }
            if (providers.isEmpty()) {
                providers = ScooterProvider.entries.filter { it in shown }
            }
        }
        return ScooterFilterSummary(
            hiddenCount = hiddenCount,
            providers = providers,
            // Bikes alone are judged by no range.
            minimumRange = if (minimumRange.value > 0 && vehicleKinds.value.includesScooters) minimumRange.value else null,
            kinds = vehicleKinds.value,
        )
    }

/**
 * "Lime scooter", or "Lime e-bike" or "Lime bike", "nextbike cargo e-bike" or "nextbike cargo bike" for a cargo bike:
 * what TalkBack names a vehicle by, on the map and as its card opens.
 */
fun vehicleName(scooter: Scooter): String {
    val provider = scooter.providerInfo?.displayName ?: unknownBrandName(scooter.provider)
    val ebike = scooter.vehicleType == "ebike"
    return when {
        !scooter.isBike -> stringFormat(localized("%@ scooter"), provider)
        scooter.isCargo -> stringFormat(localized(if (ebike) "%@ cargo e-bike" else "%@ cargo bike"), provider)
        ebike -> stringFormat(localized("%@ e-bike"), provider)
        else -> stringFormat(localized("%@ bike"), provider)
    }
}

fun ScooterMapController.formattedDistance(scooter: Scooter): String? {
    routeDistance(ScooterWalkTarget.Scooter(scooter))?.let { return Scooter.formattedLength(it) }
    val origin = activeOrigin?.point ?: return null
    return scooter.formattedDistance(from = origin)
}

fun ScooterMapController.straightLineDistance(scooter: Scooter): Double? {
    val origin = activeOrigin?.point ?: return null
    return scooter.distance(from = origin)
}

/** What is left to walk along the route on the map, or else the straight line. */
fun ScooterMapController.walkingDistance(scooter: Scooter): Double? = routeDistance(ScooterWalkTarget.Scooter(scooter)) ?: straightLineDistance(scooter)

fun ScooterMapController.approximateWalkingMinutes(scooter: Scooter): Int? {
    val distance = walkingDistance(scooter) ?: return null
    if (!distance.isFinite()) return null
    return ScooterMapLook.walkingMinutes(metres = distance)
}

fun ScooterMapController.approximateWalkingMinutes(parking: ScooterParking): Int? {
    routeDistance(ScooterWalkTarget.Parking(parking))?.let { return ScooterMapLook.walkingMinutes(metres = it) }
    val origin = activeOrigin?.point ?: return null
    val distance = ScooterMapController.distance(origin, GeoPoint(latitude = parking.latitude, longitude = parking.longitude))
    if (!distance.isFinite()) return null
    return ScooterMapLook.walkingMinutes(metres = distance)
}

/**
 * The walk to a bike station: along the route on the map, else in a straight line from where walking times start,
 * else from where the server measured it; null without any.
 */
fun ScooterMapController.approximateWalkingMinutes(station: ScooterBikeStation): Int? {
    routeDistance(ScooterWalkTarget.Station(station))?.let { return ScooterMapLook.walkingMinutes(metres = it) }
    val origin = activeOrigin?.point
    val distance = if (origin != null) ScooterMapController.distance(origin, station.coordinate) else station.distanceMeters
    if (distance == null || !distance.isFinite()) return null
    return ScooterMapLook.walkingMinutes(metres = distance)
}

/**
 * The second line of the scooter card: "≈4 min walk · 320 m", or "≈4 min walk from Zürich HB · 320 m" when
 * the origin is a searched place. Null without an origin.
 */
fun ScooterMapController.walkingSummary(scooter: Scooter): String? {
    val minutes = approximateWalkingMinutes(scooter) ?: return null
    val distance = formattedDistance(scooter) ?: return null
    val searchedDestination = searchedDestination.value
    if (searchedDestination != null) {
        return stringFormat(
            localized("≈%1\$lld min walk from %2\$@ · %3\$@"),
            minutes.toLong(),
            searchedDestination.title.isolated,
            distance,
        )
    }
    return stringFormat(localized("≈%1\$lld min walk · %2\$@"), minutes.toLong(), distance)
}

/**
 * The second line of the bay card: "Rue Faidherbe · ≈3 min walk", with "from Zürich HB" when the origin is
 * a searched place, or the name alone without an origin.
 */
fun ScooterMapController.parkingSubtitle(parking: ScooterParking): String {
    val minutes = approximateWalkingMinutes(parking) ?: return parking.name
    val walk = walkPart(minutes = minutes)
    if (parking.name.isEmpty()) return walk
    return stringFormat(localized("%1\$@ · %2\$@"), parking.name.isolated, walk)
}

/**
 * The second line of a bike station's card, as a bay's: "Old Street · ≈3 min walk", the walk alone for a virtual
 * station, which is unnamed, and the name alone without an origin.
 */
fun ScooterMapController.stationSubtitle(station: ScooterBikeStation): String {
    val place = station.place
    val minutes = approximateWalkingMinutes(station) ?: return place
    val walk = walkPart(minutes = minutes)
    if (place.isEmpty()) return walk
    return stringFormat(localized("%1\$@ · %2\$@"), place.isolated, walk)
}

/** "≈3 min walk", or "≈3 min walk from Zürich HB" when the origin is a searched place. */
private fun ScooterMapController.walkPart(minutes: Int): String {
    val searchedDestination = searchedDestination.value
        ?: return stringFormat(localized("≈%lld min walk"), minutes.toLong())
    return stringFormat(localized("≈%1\$lld min walk from %2\$@"), minutes.toLong(), searchedDestination.title.isolated)
}
