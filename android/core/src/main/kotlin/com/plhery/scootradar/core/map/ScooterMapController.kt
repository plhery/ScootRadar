package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.api.ScooterAPIClient
import com.plhery.scootradar.core.api.ScooterAPIError
import com.plhery.scootradar.core.api.ScooterAPIJson
import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.api.ScooterLoadFailure
import com.plhery.scootradar.core.api.ScooterMaintenance
import com.plhery.scootradar.core.api.WalkingDirectionsClient
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.AppleMapStyle
import com.plhery.scootradar.core.model.GeoBounds
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.MapFocusRequest
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.MapZoomRequest
import com.plhery.scootradar.core.model.ProviderRidePass
import com.plhery.scootradar.core.model.RecentPlaceStore
import com.plhery.scootradar.core.model.RideEstimateDuration
import com.plhery.scootradar.core.model.RidePriceEstimator
import com.plhery.scootradar.core.model.RidePriceQuote
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterAppearance
import com.plhery.scootradar.core.model.ScooterAwayExplanation
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterCatalog
import com.plhery.scootradar.core.model.ScooterCity
import com.plhery.scootradar.core.model.ScooterCityCatalog
import com.plhery.scootradar.core.model.ScooterCityGrouping
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterClusteringPolicy
import com.plhery.scootradar.core.model.ScooterDateFormat
import com.plhery.scootradar.core.model.ScooterDefaults
import com.plhery.scootradar.core.model.ScooterFiltering
import com.plhery.scootradar.core.model.ScooterFollowUpQuery
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterLanguageChoice
import com.plhery.scootradar.core.model.ScooterLinks
import com.plhery.scootradar.core.model.ScooterLastSeenStatus
import com.plhery.scootradar.core.model.ScooterLoadIssue
import com.plhery.scootradar.core.model.ScooterLocationIssue
import com.plhery.scootradar.core.model.ScooterMapCameraPolicy
import com.plhery.scootradar.core.model.ScooterMapLink
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScooterMapStart
import com.plhery.scootradar.core.model.ScooterNotYetBrand
import com.plhery.scootradar.core.model.ScooterNotYetExplanation
import com.plhery.scootradar.core.model.ScooterProviderAway
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterRangeFilter
import com.plhery.scootradar.core.model.ScooterRefreshPolicy
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.core.model.ScooterReviewPrompt
import com.plhery.scootradar.core.model.ScooterStartPlace
import com.plhery.scootradar.core.model.ScooterUnits
import com.plhery.scootradar.core.model.ScooterUnsupportedExplanation
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScooterWalk
import com.plhery.scootradar.core.model.ScooterWalkAnnouncement
import com.plhery.scootradar.core.model.ScooterWalkFailure
import com.plhery.scootradar.core.model.ScooterWalkNote
import com.plhery.scootradar.core.model.ScooterWalkPhase
import com.plhery.scootradar.core.model.ScooterWalkTarget
import com.plhery.scootradar.core.model.ScooterZone
import com.plhery.scootradar.core.model.ScooterZoneArea
import com.plhery.scootradar.core.model.ScooterZoneSpeeds
import com.plhery.scootradar.core.model.ScooterZoneState
import com.plhery.scootradar.core.model.ScreenSize
import com.plhery.scootradar.core.model.CityRuleZone
import com.plhery.scootradar.core.model.CityZoneCache
import com.plhery.scootradar.core.model.CityZoneDownloads
import com.plhery.scootradar.core.model.UserInterfaceStyle
import com.plhery.scootradar.core.model.WalkRoute
import com.plhery.scootradar.core.model.addingTimeInterval
import com.plhery.scootradar.core.model.city
import com.plhery.scootradar.core.model.distance
import com.plhery.scootradar.core.model.shows
import com.plhery.scootradar.core.model.timeIntervalSince
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeParseException
import java.util.Locale
import java.util.TimeZone
import kotlin.coroutines.CoroutineContext
import kotlin.math.abs
import kotlin.math.max
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer

// ios/ScootRadar/ViewModels/ScooterMapModel.swift.

/**
 * What the map screen shows and does: the scooters, groups and bays of the area on screen, the filters, the
 * selection and its card, the rider's location and heading, the walk to a scooter and the zones.
 *
 * Confined to one thread, the main thread in the app, as the iPhone's model is to the main actor: every call,
 * and every callback of the location manager, comes on it, and `scope` runs all of its work there, its
 * requests, timers and waits, after the call that started them returns. Nothing in it takes a lock.
 *
 * What the screen observes is a StateFlow; what is worked out from it is a plain property, read again when
 * one of them changes.
 */
class ScooterMapController(
    internal val api: ScooterAPIClient,
    internal val locationManager: ScooterLocationManager,
    private val defaults: ScooterDefaults,
    /**
     * Where the last place chosen in the search is kept between launches: a SharedPreferences file of its own in
     * the app, outside its backups, and memory in tests and previews.
     */
    private val recentPlaceStore: RecentPlaceStore = RecentPlaceStore(),
    /**
     * Where the controller's requests, timers and waits run: the screen's, on the main thread. Its dispatcher is
     * Dispatchers.Main, not Main.immediate, so that work starts after the call that asked for it returns, as a
     * Swift Task does.
     */
    internal val scope: CoroutineScope,
    internal val directions: WalkingDirectionsClient,
    internal val openInMaps: (ScooterWalkTarget) -> Unit,
    private val locationTimeout: Duration = 5.seconds,
    private val refreshPolicy: ScooterRefreshPolicy = ScooterRefreshPolicy.standard,
    now: () -> Instant = Instant::now,
    /**
     * The phone's languages, most preferred first, as BCP 47 tags: the system's, as the iPhone's AppleLanguages
     * of any application are, not the app's. A language chosen for the app becomes Locale.getDefault() and
     * LocaleList.getDefault(), so the app reads LocaleManagerCompat.getSystemLocales.
     */
    private val phoneLanguages: () -> List<String>,
    /** What the language followed as the app started: a language chosen for the app, or the phone's. */
    languageAtLaunch: ScooterLanguageChoice = ScooterLanguageChoice.Automatic,
    /**
     * Keeps the language chosen where Android reads the app's language at launch, its application locales:
     * one tag, or none for Automatic, so that Android follows the phone's languages again.
     */
    private val keepAppLanguages: (List<String>) -> Unit = {},
    /** Where the screen's events go; none in tests and previews. */
    internal val analytics: ScooterAnalytics? = null,
    start: ScooterMapStart = ScooterMapStart.switzerland,
    /** A debug build: a screenshot's camera and a review prompt can be asked for in the defaults. */
    debug: Boolean = false,
    /** The cities, service areas, night bans and street rules the map reads: the generated catalog, or a test's own. */
    internal val catalog: ScooterCatalog = ScooterCatalog.Generated,
    /**
     * Where the cities' zones the app downloads are kept: the app's caches (CityZoneCache.standard), or nowhere in
     * tests and previews, which download them again.
     */
    cityZoneCache: CityZoneCache? = null,
    /** Where those files are read, checked and written: away from the main thread. */
    cityZoneFiles: CoroutineContext = Dispatchers.IO,
    /**
     * Adds to the catalog in use those of the brands of these keys, which it lacks, that the website's has
     * (LiveCatalogUpdater.learn); nothing in tests and previews.
     */
    private val learnBrands: suspend (Set<String>) -> Unit = {},
    /**
     * The providers the builds before only-provider knew, which a list of those turned off that one of them kept is
     * read against, once: [PROVIDERS_TO_BUILD_10], or a test's own, which pretends a provider was added since.
     */
    providersOfEarlierBuilds: Set<String> = PROVIDERS_TO_BUILD_10,
) {
    internal val clock: () -> Instant = now

    private val _vehicles = MutableStateFlow<List<Scooter>>(emptyList())
    val vehicles: StateFlow<List<Scooter>> = _vehicles.asStateFlow()

    private val _clusters = MutableStateFlow<List<ScooterCluster>>(emptyList())
    val clusters: StateFlow<List<ScooterCluster>> = _clusters.asStateFlow()

    /**
     * While the server collects an app's map again, where the scooters and groups its sweep has not reached
     * yet were last seen: drawn faded and counted nowhere.
     */
    private val _lastSeenVehicles = MutableStateFlow<List<Scooter>>(emptyList())
    val lastSeenVehicles: StateFlow<List<Scooter>> = _lastSeenVehicles.asStateFlow()

    private val _lastSeenClusters = MutableStateFlow<List<ScooterCluster>>(emptyList())
    val lastSeenClusters: StateFlow<List<ScooterCluster>> = _lastSeenClusters.asStateFlow()

    /**
     * Of each app among them, as the server said: when its were seen, on this device's clock, and whether new
     * positions of its are on their way. `lastSeenStatuses` is what the map says, none on its way while it is paused.
     */
    private val _lastSeenProviders = MutableStateFlow<Map<ScooterProvider, ScooterLastSeenStatus>>(emptyMap())
    val lastSeenProviders: StateFlow<Map<ScooterProvider, ScooterLastSeenStatus>> = _lastSeenProviders.asStateFlow()

    /**
     * The apps the answer shown names late (meta.staleProviders), with when the oldest of their positions shown were
     * seen, on this device's clock. Null where it does not name them. Set with `responseMetadata`, which tells the
     * chrome; `staleApps` is what the dock reads.
     */
    internal var staleProviders: Map<ScooterProvider, Instant>? = null
        private set

    private val _parking = MutableStateFlow<List<ScooterParking>>(emptyList())
    val parking: StateFlow<List<ScooterParking>> = _parking.asStateFlow()

    /**
     * The bays drawn on the map: zoom 16 and closer, for the providers that are shown ([shownProviders]: of the kinds
     * shown, and with Both of a kind they have here), and the bay walked to wherever the map is; none while Parking spots
     * is off in the Filters, the bay walked to neither, as its card closes and the walk with it. With Bikes alone, none
     * of a provider that rents no bikes here (docs/bikes-beta.md, "Bikes alone").
     */
    val mapParking: List<ScooterParking>
        get() {
            if (!showsParking.value) return emptyList()
            val shown = if (viewportZoom.value < 16 || parking.value.isEmpty()) {
                mutableListOf()
            } else {
                val providers = if (vehicleKinds.value == ScooterVehicleKinds.Bikes) {
                    shownProviders intersect availableProviders.toSet()
                } else {
                    shownProviders
                }
                parking.value.filter { location ->
                    val provider = ScooterProvider.fromRawValue(location.provider) ?: return@filter false
                    provider in providers && viewport.value.contains(location.latitude, location.longitude)
                }.toMutableList()
            }
            val held = walk.value?.heldParking
            if (held != null && shown.none { it.id == held.id }) shown += held
            return shown
        }

    private val _stations = MutableStateFlow<List<ScooterBikeStation>>(emptyList())

    /**
     * The bike stations of the answer shown (docs/bikes-beta.md, "Stations"): the server sends them in vehicle mode
     * when bikes are asked for. Cleared with the scooters when the data is out of date.
     */
    val stations: StateFlow<List<ScooterBikeStation>> = _stations.asStateFlow()

    /**
     * The stations drawn on the map, never with scooters alone: a parking spot's sign, as Lime's, from the scale at
     * which a dot takes its app's initials ([ScooterMapLook.closeUpMetresPerPoint], the website's CLOSE_UP_ZOOM 18), a
     * docked share's, as Citi Bike's, from two levels further out ([ScooterMapLook.drawsSign], the website's
     * DOCKED_SHARE_ZOOM 16); for the providers whose bikes are shown, in view; and no app's parking spot (a virtual station,
     * as Lime's or Pony's) while Parking spots is off, its bikes then drawn as free ones (Desk [540]), where a dock, as
     * Beryl's, stays. Further out a docked bike is a dot of its own, and zoomed out it joins its app's group. And the
     * station walked to wherever the map is, as the latest data has it, or as it was when Directions was pressed.
     */
    val mapStations: List<ScooterBikeStation>
        get() {
            val shown = if (!vehicleKinds.value.includesBikes) {
                mutableListOf()
            } else {
                val zoomLevel = viewportZoomLevel.value
                val latitude = viewport.value.center.latitude
                val parking = showsParking.value
                stations.value.filter { station ->
                    ScooterMapLook.drawsSign(station, zoomLevel = zoomLevel, latitude = latitude) &&
                        (parking || !station.isVirtual) &&
                        enabledBikeProviders.value.shows(station.providerInfo) && viewport.value.contains(station.latitude, station.longitude)
                }.toMutableList()
            }
            val held = walk.value?.heldStation
            if (held != null && shown.none { it.id == held.id }) shown += stations.value.firstOrNull { it.id == held.id } ?: held
            return shown
        }

    private val _viewport = MutableStateFlow(GeoBounds(start.region))
    val viewport: StateFlow<GeoBounds> = _viewport.asStateFlow()

    private val _viewportZoom = MutableStateFlow(start.zoom)
    val viewportZoom: StateFlow<Int> = _viewportZoom.asStateFlow()

    /** The zoom as the map has it, between whole levels: it decides which city totals are drawn as one. */
    private val _viewportZoomLevel = MutableStateFlow(start.zoom.toDouble())
    val viewportZoomLevel: StateFlow<Double> = _viewportZoomLevel.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _isLocating = MutableStateFlow(false)
    val isLocating: StateFlow<Boolean> = _isLocating.asStateFlow()

    /** What went wrong with loading, until a load succeeds again. */
    private val _loadIssue = MutableStateFlow<ScooterLoadIssue?>(null)
    val loadIssue: StateFlow<ScooterLoadIssue?> = _loadIssue.asStateFlow()

    /**
     * The server behind the scooter data is down, as the last answer said, whether it gave scooters kept from before or
     * none: the calm notice under the search bar (maintenanceNotice). Null once the server answers.
     */
    private val _maintenance = MutableStateFlow<ScooterMaintenance?>(null)
    val maintenance: StateFlow<ScooterMaintenance?> = _maintenance.asStateFlow()

    /**
     * When the data on the map was observed. It survives the map being cleared, so the out-of-date card can
     * say when the last update was.
     */
    private val _lastUpdated = MutableStateFlow<Instant?>(null)
    val lastUpdated: StateFlow<Instant?> = _lastUpdated.asStateFlow()

    private val _responseMetadata = MutableStateFlow<ScooterResponseMetadata?>(null)
    val responseMetadata: StateFlow<ScooterResponseMetadata?> = _responseMetadata.asStateFlow()

    /**
     * Why a provider isn't shown here, as a tap on its greyed chip asks ([explainUnsupported]), until it is dismissed;
     * null while none is asked.
     */
    private val _unsupportedExplanation = MutableStateFlow<ScooterUnsupportedExplanation?>(null)
    val unsupportedExplanation: StateFlow<ScooterUnsupportedExplanation?> = _unsupportedExplanation.asStateFlow()

    /** The providers whose greyed chip this launch has counted as shown (unsupported_view, once each). */
    private val unsupportedChipsCounted = mutableSetOf<ScooterProvider>()

    /**
     * Where the scooters of a brand ScootRadar doesn't show here yet are, as a tap on its greyed chip asks
     * ([explainNotYet]), until it is dismissed; null while none is asked.
     */
    private val _notYetExplanation = MutableStateFlow<ScooterNotYetExplanation?>(null)
    val notYetExplanation: StateFlow<ScooterNotYetExplanation?> = _notYetExplanation.asStateFlow()

    /** The ids of the brands whose greyed chip this launch has counted as shown (not_yet_view, once each). */
    private val notYetChipsCounted = mutableSetOf<String>()

    /**
     * Why a provider gone from here, or on a seasonal break, has no scooters here, as a tap on its greyed chip asks
     * ([explainAway]), until it is dismissed; null while none is asked.
     */
    private val _awayExplanation = MutableStateFlow<ScooterAwayExplanation?>(null)
    val awayExplanation: StateFlow<ScooterAwayExplanation?> = _awayExplanation.asStateFlow()

    /**
     * The greyed chips of providers away this launch has counted as shown, by their counter and provider
     * (departed_view or on_break_view, once each).
     */
    private val awayChipsCounted = mutableSetOf<Pair<String, ScooterProvider>>()

    /**
     * How far a full battery takes, at the least, each app's scooters in view that report a battery and no range, in
     * metres, by provider id, as the latest answer said (batteryRanges), at every zoom and whatever the filters; empty
     * where it said nothing. The range filter judges such a scooter by it where the app filters the scooters itself,
     * and the filters say from it what battery each app's need (ScooterRangeFilter.help).
     */
    private val _batteryRanges = MutableStateFlow<Map<String, Int>>(emptyMap())
    val batteryRanges: StateFlow<Map<String, Int>> = _batteryRanges.asStateFlow()

    private val _userLocation = MutableStateFlow<GeoPoint?>(null)
    val userLocation: StateFlow<GeoPoint?> = _userLocation.asStateFlow()

    private val _userHeading = MutableStateFlow<ScooterUserHeading?>(null)
    val userHeading: StateFlow<ScooterUserHeading?> = _userHeading.asStateFlow()

    /** True once this device has located successfully. Only this boolean is stored. */
    private val _hasLocatedOnce = MutableStateFlow(defaults.bool(forKey = HAS_LOCATED_ONCE_KEY))
    val hasLocatedOnce: StateFlow<Boolean> = _hasLocatedOnce.asStateFlow()

    private var locationProblem: ScooterLocationIssue? = null
    private var locationIssueDismissed = false

    /** The location card under the search bar, unless it was dismissed. The next locate attempt brings it back. */
    private val _locationIssue = MutableStateFlow<ScooterLocationIssue?>(null)
    val locationIssue: StateFlow<ScooterLocationIssue?> = _locationIssue.asStateFlow()

    init {
        keepOneAppOfEarlierBuilds(defaults, providersOfEarlierBuilds)
        readBikeChoiceOfEarlierBuilds(defaults)
    }

    /** The providers whose scooters are shown: the Filters' providers with Scooters, and their Scooters group with Both. */
    private val _enabledProviders = MutableStateFlow(savedProviders(defaults) ?: ScooterProvider.entries.toSet())
    val enabledProviders: StateFlow<Set<ScooterProvider>> = _enabledProviders.asStateFlow()

    /**
     * The providers whose bikes are shown, apart from those whose scooters are (Desk [552]), so that a rider can hide
     * PubliBike's bikes and keep its scooters: the Filters' providers with Bikes, and their Bikes group with Both. Kept
     * as the scooters' are, a rider with one app's bikes alone keeping them alone. Until either set first changes, they
     * are those turned off for the scooters, which the builds before kept for both.
     */
    private val _enabledBikeProviders = MutableStateFlow(savedBikeProviders(defaults) ?: _enabledProviders.value)
    val enabledBikeProviders: StateFlow<Set<ScooterProvider>> = _enabledBikeProviders.asStateFlow()

    /**
     * The providers shown as the kinds shown read them: those of the scooters with Scooters, of the bikes with Bikes,
     * and with Both those on for a kind they have here, by what they rent rather than by the count of the minute: Bolt,
     * which rents no bikes in Zürich, is off there once its scooters are. One that rents both here, or neither, is on in
     * either set. A chip is on for them, and they have their zones and parking bays drawn (providersOn in
     * src/lib/providerKinds.ts, the iPhone's providersShown).
     */
    val shownProviders: Set<ScooterProvider>
        get() = when (vehicleKinds.value) {
            ScooterVehicleKinds.Scooters -> enabledProviders.value
            ScooterVehicleKinds.Bikes -> enabledBikeProviders.value
            ScooterVehicleKinds.Both -> shownOfEitherKind(enabledProviders.value, enabledBikeProviders.value)
        }

    private fun shownOfEitherKind(scooters: Set<ScooterProvider>, bikes: Set<ScooterProvider>): Set<ScooterProvider> {
        if (scooters == bikes) return scooters
        val renting = catalog.providers(viewport.value).toSet()
        val rentingBikes = catalog.providersWithBikes(viewport.value).toSet()
        return (scooters + bikes).filterTo(LinkedHashSet()) { provider ->
            val bikesInView = visibleBikeProviderCounts.value[provider] ?: 0
            val hasScooters = provider in renting || (visibleProviderCounts.value[provider] ?: 0) > bikesInView
            val hasBikes = provider in rentingBikes || bikesInView > 0
            hasScooters == hasBikes || provider in (if (hasScooters) scooters else bikes)
        }
    }

    private val _selectedScooterID = MutableStateFlow<String?>(null)
    val selectedScooterID: StateFlow<String?> = _selectedScooterID.asStateFlow()

    /**
     * Counts each scooter chosen and each card closed, but not a card that follows its scooter to a new id, which is
     * the same choice: the dock animates, TalkBack reads the card and the phone ticks on it, not on the id.
     */
    private val _scooterChoices = MutableStateFlow(0)
    val scooterChoices: StateFlow<Int> = _scooterChoices.asStateFlow()
    private var isFollowingScooter = false

    /** Selecting a bay clears the selected scooter, and the other way round. */
    private val _selectedParkingID = MutableStateFlow<String?>(null)
    val selectedParkingID: StateFlow<String?> = _selectedParkingID.asStateFlow()

    /** A scooter, a bay or a bike station: one selected at a time, selecting one clears the others. */
    private val _selectedStationID = MutableStateFlow<String?>(null)
    val selectedStationID: StateFlow<String?> = _selectedStationID.asStateFlow()

    /**
     * The panel of a large window folded down to its search bar and one line under it, as the card of Maps
     * folds. Choosing a scooter or a bay opens it again, since their cards are in it. A phone's dock never
     * folds.
     */
    private val _isPanelCollapsed = MutableStateFlow(false)
    val isPanelCollapsed: StateFlow<Boolean> = _isPanelCollapsed.asStateFlow()

    private val _searchedDestination = MutableStateFlow<MapDestination?>(null)
    val searchedDestination: StateFlow<MapDestination?> = _searchedDestination.asStateFlow()

    /**
     * The last place the rider chose: a place found in the search, a city's chip, in the search or under the dock
     * outside coverage, or this place itself again. The open search offers it until another is chosen or the rider
     * forgets it. It is kept on the device between launches, outside its backups: the one precise place the app
     * stores, as the privacy notice says. A city a link opens is not remembered.
     */
    private val _recentPlace = MutableStateFlow(recentPlaceStore.load())
    val recentPlace: StateFlow<MapDestination?> = _recentPlace.asStateFlow()

    private val _focusRequest = MutableStateFlow<MapFocusRequest?>(null)
    val focusRequest: StateFlow<MapFocusRequest?> = _focusRequest.asStateFlow()

    /** A step in or out asked from the keyboard, Ctrl+ and Ctrl−. */
    private val _zoomRequest = MutableStateFlow<MapZoomRequest?>(null)
    val zoomRequest: StateFlow<MapZoomRequest?> = _zoomRequest.asStateFlow()

    /**
     * The walk to the selected scooter or bay, from a tap on Directions until the route is hidden, the card
     * closes or the walk ends on its own. Null while the card simply offers Directions.
     */
    internal val _walk = MutableStateFlow<ScooterWalk?>(null)
    val walk: StateFlow<ScooterWalk?> = _walk.asStateFlow()

    /**
     * What TalkBack is told about the walk: that the way is being found, the route that was found, that none
     * was, or that the rider is there.
     */
    internal val _walkAnnouncement = MutableStateFlow<ScooterWalkAnnouncement?>(null)
    val walkAnnouncement: StateFlow<ScooterWalkAnnouncement?> = _walkAnnouncement.asStateFlow()

    /** Goes up with each moment to ask for a rating: the screen asks once the map has rested. */
    internal val _reviewMoments = MutableStateFlow(0)
    val reviewMoments: StateFlow<Int> = _reviewMoments.asStateFlow()

    /** The moment to ask for a rating came, and the screen has not asked yet (`takeReviewMoment`). */
    var reviewDue: Boolean = false
        internal set

    /**
     * The units lengths and speeds are written in: the phone's on Automatic, or those chosen in Settings, which change
     * them at once, the range filter's steps with them.
     */
    private val _units = MutableStateFlow(
        ScooterUnits.fromRawValue(defaults.string(forKey = UNITS_KEY) ?: "") ?: ScooterUnits.Automatic,
    )
    val units: StateFlow<ScooterUnits> = _units.asStateFlow()

    init {
        ScooterUnits.current = _units.value
    }

    /**
     * The minimum range in metres as it was set, kept as it is; 0 for Any. It is read in whole steps of the unit shown
     * (minimumRange), so that units chosen in Settings and chosen back give the same minimum.
     */
    private var chosenMinimumRange: Int = max(0, defaults.int(forKey = MINIMUM_RANGE_KEY) ?: 0)

    /**
     * The minimum range in metres a link to the map set, which the map filters by in place of the one chosen for this
     * visit alone: it is not saved, and the next launch shows the rider's own again, as the website does since
     * 1a271490 (review of 14 November 2026, S4; Desk [373]). Any choice of the rider's, Reset too, ends it.
     */
    private var linkMinimumRange: Int? = null

    init {
        // The battery minimum of the builds with a battery filter is kept, now that the range is the filters' only
        // minimum, as the range that share of a full battery's 10 km reaches, 60% as 6 km, where no range is set:
        // the filters judge the scooters of an app the answer names no figure for by 10 km (Desk [372]). It is then
        // forgotten, and the range set beside one kept as it was.
        val battery = defaults.int(forKey = LEGACY_MINIMUM_BATTERY_KEY)
        if (battery != null && battery > 0 && defaults.int(forKey = MINIMUM_RANGE_KEY) == null) {
            chosenMinimumRange = battery.coerceAtMost(100) * ScooterRangeFilter.DEFAULT_FULL_BATTERY / 100
            defaults.set(chosenMinimumRange, forKey = MINIMUM_RANGE_KEY)
        }
        defaults.removeObject(forKey = LEGACY_MINIMUM_BATTERY_KEY)
    }

    /**
     * The minimum range in metres the map filters by and asks for: the one set, in the nearest whole step of the
     * slider's unit, no further than its last; 0 for Any.
     */
    private val _minimumRange = MutableStateFlow(
        ScooterRangeFilter.snapped(chosenMinimumRange, ScooterRangeFilter.Unit.of(ScooterLanguage.current.locale)),
    )
    val minimumRange: StateFlow<Int> = _minimumRange.asStateFlow()

    /** The kinds of vehicle the rider chose, kept like the other settings: scooters until Bikes or Both is chosen. */
    private var chosenVehicleKinds: ScooterVehicleKinds =
        ScooterVehicleKinds.fromRawValue(defaults.string(forKey = VEHICLE_KINDS_KEY)) ?: ScooterVehicleKinds.Scooters

    /**
     * The kinds a link to the map set, shown in place of the rider's for its visit alone, as its minimum range is
     * (linkMinimumRange): not saved, and ended by a choice of the rider's, Reset too.
     */
    private var linkVehicleKinds: ScooterVehicleKinds? = null

    /**
     * The kinds of vehicle the map shows and asks for, in beta (docs/bikes-beta.md): scooters, as before, until Bikes or
     * Both is chosen in the filters, and kept like the other settings.
     */
    private val _vehicleKinds = MutableStateFlow(chosenVehicleKinds)
    val vehicleKinds: StateFlow<ScooterVehicleKinds> = _vehicleKinds.asStateFlow()

    // The quiet ground is what the dots are made for; a style chosen in Settings is kept.
    private val _mapStyle = MutableStateFlow(
        AppleMapStyle.fromRawValue(defaults.string(forKey = MAP_STYLE_KEY) ?: "") ?: AppleMapStyle.Quiet,
    )
    val mapStyle: StateFlow<AppleMapStyle> = _mapStyle.asStateFlow()

    /** The zones as the rider set them in Settings, kept on the device; a link's are shown for its visit alone. */
    private var chosenShowsZones: Boolean = defaults.boolean(forKey = SHOWS_ZONES_KEY) ?: true
    private var linkShowsZones: Boolean? = null

    /** The operators' zones over the map, on unless turned off in Settings, or by a link for its visit. */
    private val _showsZones = MutableStateFlow(chosenShowsZones)
    val showsZones: StateFlow<Boolean> = _showsZones.asStateFlow()

    /** Parking spots as the rider set it, kept on the device; a link's is shown for its visit alone. */
    private var chosenShowsParking: Boolean = defaults.boolean(forKey = SHOWS_PARKING_KEY) ?: true
    private var linkShowsParking: Boolean? = null

    /**
     * The operators' parking spots on the map: on, as before, unless Parking spots is switched off in the Filters
     * (Desk [543], answer "filter"; issue #16), and kept like the other filters. Off is a filter Reset turns back on.
     * Off hides the scooter apps' bays, their "P" markers, and the bike apps' spots, Lime's and Pony's virtual
     * stations, whose bikes are then drawn as free ones (Desk [540]); a dock, as Beryl's or Citi Bike's, stays.
     */
    private val _showsParking = MutableStateFlow(chosenShowsParking)
    val showsParking: StateFlow<Boolean> = _showsParking.asStateFlow()

    /** What the zones' legend says. */
    internal val _zoneState = MutableStateFlow(ScooterZoneState.Off)
    val zoneState: StateFlow<ScooterZoneState> = _zoneState.asStateFlow()

    /**
     * The zones drawn on the map: those of the providers shown, from zoom 14, and the cities' rules and zones, which
     * show whether or not the zones are on.
     */
    internal val _mapZones = MutableStateFlow<List<ScooterZone>>(emptyList())
    val mapZones: StateFlow<List<ScooterZone>> = _mapZones.asStateFlow()

    internal val _mapZonesRevision = MutableStateFlow(0)
    val mapZonesRevision: StateFlow<Int> = _mapZonesRevision.asStateFlow()

    /**
     * The cities' rules and zones over the map, for the legend; each is one of mapZones, which may draw more of them,
     * just off the map.
     */
    internal val _mapRuleZones = MutableStateFlow<List<CityRuleZone.Shown>>(emptyList())
    val mapRuleZones: StateFlow<List<CityRuleZone.Shown>> = _mapRuleZones.asStateFlow()

    /**
     * The cities over the map whose zones are downloaded and not drawn, for the legend: that they are on their way,
     * or unavailable.
     */
    internal val _mapZoneNotices = MutableStateFlow<List<CityZoneDownloads.Notice>>(emptyList())
    val mapZoneNotices: StateFlow<List<CityZoneDownloads.Notice>> = _mapZoneNotices.asStateFlow()

    /** How many of mapZones are the operators'. */
    internal val _mapOperatorZoneCount = MutableStateFlow(0)
    val mapOperatorZoneCount: StateFlow<Int> = _mapOperatorZoneCount.asStateFlow()

    /**
     * Whether the map holds zones of the place, though none may be in view: of the operators shown, in the area answered
     * for or near it, or of a city. The legend then never says that they are not known.
     */
    internal val _mapHoldsZones = MutableStateFlow(false)
    val mapHoldsZones: StateFlow<Boolean> = _mapHoldsZones.asStateFlow()

    /** The limits of the operators' slow zones among mapZones, which the legend's "Slow" says: "Slow: 6 km/h". */
    internal val _mapOperatorSlowSpeeds = MutableStateFlow(ScooterZoneSpeeds())
    val mapOperatorSlowSpeeds: StateFlow<ScooterZoneSpeeds> = _mapOperatorSlowSpeeds.asStateFlow()

    // Day and night until one is chosen in Settings.
    private val _appearance = MutableStateFlow(
        ScooterAppearance.fromRawValue(defaults.string(forKey = APPEARANCE_KEY) ?: "") ?: ScooterAppearance.Sun,
    )
    val appearance: StateFlow<ScooterAppearance> = _appearance.asStateFlow()

    /**
     * What the app's language follows: the phone's languages, or one chosen in Settings. A choice changes the
     * app's own text at once. A language is kept where Android reads the app's language at launch, which is
     * where the Settings of the phone keep the one chosen there; Automatic takes it away, so that Android
     * follows the phone's languages again.
     */
    private val _languageChoice = MutableStateFlow(languageAtLaunch)
    val languageChoice: StateFlow<ScooterLanguageChoice> = _languageChoice.asStateFlow()

    /** The language the app is shown in. */
    private val _language = MutableStateFlow(ScooterLanguage.current)
    val language: StateFlow<ScooterLanguage> = _language.asStateFlow()

    private val _rideEstimateMinutes = MutableStateFlow(
        RideEstimateDuration.normalized(defaults.int(forKey = RIDE_ESTIMATE_MINUTES_KEY) ?: RideEstimateDuration.defaultMinutes),
    )
    val rideEstimateMinutes: StateFlow<Int> = _rideEstimateMinutes.asStateFlow()

    private val _ridePasses = MutableStateFlow(loadRidePasses(defaults))
    val ridePasses: StateFlow<Map<ScooterProvider, ProviderRidePass>> = _ridePasses.asStateFlow()

    private var isTrackingHeading = false
    /** The app is in front: a load that comes in meanwhile may be the moment to ask for a rating. */
    internal var isSceneActive = true
        private set

    /** When the map was last touched, a key pressed or the app brought back to the front. */
    private var lastInteractionAt: Instant = now()

    private val _isPausedForIdle = MutableStateFlow(false)

    /** Automatic refreshes stopped, `refreshPolicy.idlePause` after the last touch, until the next one: said under the search bar. */
    val isPausedForIdle: StateFlow<Boolean> = _isPausedForIdle.asStateFlow()

    /** The route being found, and the number of the latest request: an answer to an earlier one is not wanted any more. */
    internal var routeTask: Job? = null
    internal var routeRequests = 0
    internal var routeRevisions = 0
    internal var walkAnnouncements = 0

    /**
     * How precise the last location was, in metres: the halo round the rider's dot, as MKUserLocationView draws
     * it; and a location this vague may lie that far from the path without the rider having left it.
     */
    private val _locationAccuracy = MutableStateFlow(0.0)
    val locationAccuracy: StateFlow<Double> = _locationAccuracy.asStateFlow()

    /** Says when to ask for a rating (ScooterReviewPrompt). */
    internal val reviewPrompt: ScooterReviewPrompt = ScooterReviewPrompt(defaults = defaults, version = ScooterLinks.appVersion)
        .also { it.forgetLastOpenIn() }

    // What the data on the map was requested for: the dock only reports an area as empty once the data covers it.
    private var queryBounds: GeoBounds? = null
    private var queryZoom: Int? = null
    internal var queryMinimumRange: Int? = null
        private set
    private var queryKinds: ScooterVehicleKinds? = null
    private var pendingQueryBounds: GeoBounds? = null
    private var pendingQueryZoom: Int? = null
    private var pendingQueryMinimumRange: Int? = null
    private var pendingQueryKinds: ScooterVehicleKinds? = null
    private var fetchTask: Job? = null
    /** `range_filter`, sent a second after the slider's last step. */
    private var rangeTrackingTask: Job? = null
    /** The minimum the slider rested on before the drag under way, if one is: a drag back to it is no choice. */
    private var rangeBeforeDrag: Int? = null
    private var refreshTimerTask: Job? = null
    private var parkingExpiryTask: Job? = null
    private var brandsTask: Job? = null

    /** When the previous request finished, whatever its outcome. */
    private var lastAttemptAt: Instant? = null
    private var lastSuccessAt: Instant? = null

    /** The gap before the next request when the data on screen asked for a quick follow-up. */
    private var followUpGap: Double? = null

    /**
     * Until when a 429 holds the map's requests, for scooters and zones alike, which share the Worker's limit
     * ([noteRefusal]), and how many came in a row.
     */
    private var refusedUntil: Instant? = null
    private var refusals = 0

    /** When a change of the phone's network was last answered with a request ([takeNetworkAsk]). */
    private var networkAskedAt: Instant? = null

    /**
     * The network changed, or the app came back to the front, with the request under way: it was sent before, and is
     * asked for again at once if it fails.
     */
    private var asksAgainIfItFails = false

    /** The last response was refreshing, for this query; its follow-up was already granted. */
    private var followedUpQuery: ScooterFollowUpQuery? = null
    private var vehiclesExpireAt: Instant? = null
    private var parkingExpireAt: Instant? = null
    private var locationTimeoutTask: Job? = null
    private var knownAuthorizationStatus: ScooterAuthorizationStatus = locationManager.authorizationStatus
    private var activeRequestID: Long? = null
    private var fetchRequests = 0L
    private var bestLocationCandidate: ScooterLocationFix? = null

    /** Set while a card asked for the location: the first fix leaves the map where it is. */
    private var keepsMapOnFirstFix = false

    /**
     * Counts the places and cities the rider sent the map to, and the moves of the map by hand before the rider's
     * position is known (mapMovedByHand), so that a fix can tell whether one was made while it was on its way.
     */
    private var placeChoices = 0
    private var placeChoicesAtLocate = 0
    private var focusToken = 0
    private var zoomToken = 0
    private var hasStarted = false

    /** Scooters are asked for, and walks measured, from here until the phone's location is known. */
    private val startCenter: GeoPoint = start.center
    private var distanceOrigin: GeoPoint = start.center

    /** The [vehicles] by id, the latest of two with one id, made when first asked for: no card or walk open, no answer needs it. */
    internal val vehiclesByID: Map<String, Scooter>
        get() {
            val listed = vehicles.value
            if (listed !== indexedVehicles) {
                vehicleIndex = listed.associateBy { it.id }
                indexedVehicles = listed
            }
            return vehicleIndex
        }
    private var indexedVehicles: List<Scooter>? = null
    private var vehicleIndex: Map<String, Scooter> = emptyMap()

    /** The scooters of its app seen beside the scooter the card or the walk follows, while it follows it. */
    internal val neighbours = ScooterNeighbours()

    /** The zones of the area last answered for, with whether asking failed; they stay drawn while a new area's are on their way. */
    internal var zoneAnswer: ScooterZoneAnswer? = null

    /** Complete answers of the last few minutes, newest first, which serve views within their area as the browser's copy does on the web. */
    internal var recentZoneAnswers: List<ScooterZoneAnswer> = emptyList()
    internal var zoneTask: Job? = null
    internal var zoneTaskArea: ScooterZoneArea? = null

    /** The refreshes that asked again for the zones of the area asked for last, which could not be had. */
    internal var failedZoneAsksMade = 0

    /** Whether zones_error was sent for the area asked for last: once for it, whatever its asks again. */
    internal var zoneFailureTracked = false

    /**
     * Where the cities' zones drawn were picked, the map and half of it again on each side: where hundreds are near,
     * as in Bergen, nearly any pan brings one in or takes one out, and the overlay, the operators' zones with them,
     * would be merged again each time. Within it, the same are drawn.
     */
    internal var ruleZoneArea: GeoBounds? = null

    /**
     * The catalog's cities' zones being read away from the map's thread, which the map's first frame doesn't wait for:
     * they are drawn once read.
     */
    internal var ruleZonesTask: Job? = null

    /**
     * The zones of the cities the app downloads rather than has built in (docs/city-zone-downloads.md): asked for over
     * the same area as the cities' zones built in, and drawn with them once here.
     */
    internal val cityZoneDownloads = CityZoneDownloads(
        api = api, cache = cityZoneCache, scope = scope, now = now, builtIn = catalog.zoneDownloads,
        builtInCities = catalog.zoneCities, files = cityZoneFiles,
    )

    private val _mapScooters = MutableStateFlow<List<Scooter>>(emptyList())
    val mapScooters: StateFlow<List<Scooter>> = _mapScooters.asStateFlow()

    /**
     * The scooters shown, filters applied, with the bikes docked at a station whose sign is drawn, which [mapScooters]
     * leaves to the sign: the nearest of them leads the dock, as on the website.
     */
    internal var leadScooters: List<Scooter> = emptyList()
        private set

    private val _mapScootersRevision = MutableStateFlow(0)
    val mapScootersRevision: StateFlow<Int> = _mapScootersRevision.asStateFlow()

    private val _mapClusters = MutableStateFlow<List<ScooterCluster>>(emptyList())
    val mapClusters: StateFlow<List<ScooterCluster>> = _mapClusters.asStateFlow()

    private val _mapClustersRevision = MutableStateFlow(0)
    val mapClustersRevision: StateFlow<Int> = _mapClustersRevision.asStateFlow()

    /** The last-seen scooters and groups drawn faded, filtered as those above. */
    private val _mapLastSeenScooters = MutableStateFlow<List<Scooter>>(emptyList())
    val mapLastSeenScooters: StateFlow<List<Scooter>> = _mapLastSeenScooters.asStateFlow()

    private val _mapLastSeenClusters = MutableStateFlow<List<ScooterCluster>>(emptyList())
    val mapLastSeenClusters: StateFlow<List<ScooterCluster>> = _mapLastSeenClusters.asStateFlow()

    private val _mapLastSeenRevision = MutableStateFlow(0)
    val mapLastSeenRevision: StateFlow<Int> = _mapLastSeenRevision.asStateFlow()

    private val _visibleScooterCount = MutableStateFlow(0)
    val visibleScooterCount: StateFlow<Int> = _visibleScooterCount.asStateFlow()

    /** The faded scooters in view that pass the filters, counted apart from the others. */
    private val _visibleLastSeenCount = MutableStateFlow(0)
    val visibleLastSeenCount: StateFlow<Int> = _visibleLastSeenCount.asStateFlow()

    /** The faded scooters in view per provider, past the range filter and before the provider filter, as the chips count the others. */
    private val _visibleLastSeenProviderCounts = MutableStateFlow<Map<ScooterProvider, Int>>(emptyMap())
    val visibleLastSeenProviderCounts: StateFlow<Map<ScooterProvider, Int>> = _visibleLastSeenProviderCounts.asStateFlow()

    private val _visibleProviderCounts = MutableStateFlow<Map<ScooterProvider, Int>>(emptyMap())
    val visibleProviderCounts: StateFlow<Map<ScooterProvider, Int>> = _visibleProviderCounts.asStateFlow()

    /**
     * Of [visibleProviderCounts], the bikes, and of [visibleLastSeenProviderCounts] the faded ones: the Filters count
     * each app's bikes and scooters apart with Both (Desk [552]).
     */
    private val _visibleBikeProviderCounts = MutableStateFlow<Map<ScooterProvider, Int>>(emptyMap())
    val visibleBikeProviderCounts: StateFlow<Map<ScooterProvider, Int>> = _visibleBikeProviderCounts.asStateFlow()

    private val _visibleLastSeenBikeProviderCounts = MutableStateFlow<Map<ScooterProvider, Int>>(emptyMap())
    val visibleLastSeenBikeProviderCounts: StateFlow<Map<ScooterProvider, Int>> = _visibleLastSeenBikeProviderCounts.asStateFlow()

    internal var unfilteredVisibleCount = 0
        private set
    internal var unfilteredVisibleProviders: Set<ScooterProvider> = emptySet()
        private set

    /** Whether a scooter is in view, whatever the filters hide: the season's line gives way to one, not to a bike. */
    internal var unfilteredScootersInView = false
        private set

    /**
     * The last view the data covered and who had vehicles in it, whatever the filters hide: what [providerHealth] goes by
     * while the answer for a view near it loads.
     */
    internal var answeredView: Pair<GeoBounds, Set<ScooterProvider>>? = null
        private set

    init {
        if (debug) {
            // A screenshot's camera stays where it was set when the rider is located.
            keepsMapOnFirstFix = defaults.string(forKey = "ScreenshotCamera") != null
            // Every calm map with a fresh feed is the moment to ask, the first one too.
            reviewPrompt.alwaysDue = defaults.bool(forKey = "ReviewPromptDue")
        }
        locationManager.distanceFilter = DISTANCE_FILTER
        // What has come, or failed to, is drawn or said at once.
        cityZoneDownloads.onChange = { rebuildMapZones() }
    }

    // What the screen sets.

    fun setViewport(value: GeoBounds) {
        if (viewportIsLoaded) answeredView = viewport.value to unfilteredVisibleProviders
        _viewport.value = value
        rebuildVisibleCounts()
    }

    fun setUserLocation(value: GeoPoint?) {
        val oldValue = _userLocation.value
        _userLocation.value = value
        if (value != oldValue) walkOriginDidChange()
    }

    fun setSelectedScooterID(value: String?) {
        val oldValue = _selectedScooterID.value
        _selectedScooterID.value = value
        if (value != null) {
            setSelectedParkingID(null)
            setSelectedStationID(null)
        }
        if (value == oldValue) return
        // A bike docked at a station drawn shows while its card is open, and goes back to the sign's count after.
        rebuildMapScooters()
        if (!isFollowingScooter) {
            _scooterChoices.value += 1
            // Another choice: its neighbours are those around it now.
            neighbours.forget()
            value?.let { vehiclesByID[it] }?.let { neighbours.note(it, seen = vehicles.value + lastSeenVehicles.value) }
        }
        endWalkIfTargetLeftSelection()
    }

    /** Moves the selection to the scooter's new id, the same choice. */
    internal fun follow(to: String) {
        isFollowingScooter = true
        setSelectedScooterID(to)
        isFollowingScooter = false
    }

    private fun setSelectedParkingID(value: String?) {
        val oldValue = _selectedParkingID.value
        _selectedParkingID.value = value
        if (value != oldValue) endWalkIfTargetLeftSelection()
    }

    private fun setSelectedStationID(value: String?) {
        val oldValue = _selectedStationID.value
        _selectedStationID.value = value
        if (value != oldValue) endWalkIfTargetLeftSelection()
    }

    fun setPanelCollapsed(value: Boolean) {
        _isPanelCollapsed.value = value
    }

    fun setSearchedDestination(value: MapDestination?) {
        val oldValue = _searchedDestination.value
        _searchedDestination.value = value
        if (value != oldValue) walkOriginDidChange()
    }

    fun setMapStyle(value: AppleMapStyle) {
        val oldValue = _mapStyle.value
        _mapStyle.value = value
        if (oldValue != value) analytics?.track("map_style", result = value.rawValue)
        defaults.set(value.rawValue, forKey = MAP_STYLE_KEY)
    }

    /** The rider's choice in Settings: saved, and it ends a link's for the visit. */
    fun setShowsZones(value: Boolean) {
        linkShowsZones = null
        if (value != chosenShowsZones) {
            chosenShowsZones = value
            defaults.set(value, forKey = SHOWS_ZONES_KEY)
        }
        if (value != showsZones.value) analytics?.track("zones_toggle", result = if (value) "enabled" else "disabled")
        showZones()
    }

    /** Shows the zones as a link set them for its visit, or else as the rider did. */
    private fun showZones() {
        val value = linkShowsZones ?: chosenShowsZones
        if (value == _showsZones.value) return
        _showsZones.value = value
        updateZones()
    }

    fun setAppearance(value: ScooterAppearance) {
        val oldValue = _appearance.value
        _appearance.value = value
        if (oldValue != value) {
            // Under the name and with the values the web sends.
            analytics?.track("map_style", result = if (value == ScooterAppearance.System) "auto" else value.rawValue)
        }
        defaults.set(value.rawValue, forKey = APPEARANCE_KEY)
    }

    fun setUnits(value: ScooterUnits) {
        val oldValue = _units.value
        _units.value = value
        if (oldValue == value) return
        // With the values the web sends: "auto", "metric" or "imperial".
        analytics?.track("units_change", result = value.rawValue)
        ScooterUnits.current = value
        defaults.set(value.rawValue, forKey = UNITS_KEY)
        // A minimum range is read in whole steps of the new unit: 5 km becomes 3 mi.
        if (readMinimumRange()) refetchFilteredClusters()
    }

    /** The range slider's unit: kilometres, or miles where lengths are written in miles. */
    val rangeUnit: ScooterRangeFilter.Unit
        get() = ScooterRangeFilter.Unit.of(language.value.locale(units.value))

    /**
     * Reads the minimum range set in whole steps of the slider's unit, as it is now, and filters the map by it; whether
     * it changed.
     */
    private fun readMinimumRange(): Boolean {
        val next = ScooterRangeFilter.snapped(linkMinimumRange ?: chosenMinimumRange, rangeUnit)
        if (next == _minimumRange.value) return false
        _minimumRange.value = next
        filtersDidChange()
        return true
    }

    fun setLanguageChoice(value: ScooterLanguageChoice) {
        val oldValue = _languageChoice.value
        _languageChoice.value = value
        if (oldValue == value) return
        when (value) {
            ScooterLanguageChoice.Automatic -> {
                analytics?.track("language_change", result = "auto")
                keepAppLanguages(emptyList())
                setLanguage(phoneLanguage)
            }
            is ScooterLanguageChoice.Language -> {
                analytics?.track("language_change", result = value.language.rawValue)
                keepAppLanguages(listOf(value.language.rawValue))
                setLanguage(value.language)
            }
        }
    }

    private fun setLanguage(value: ScooterLanguage) {
        val oldValue = _language.value
        _language.value = value
        if (oldValue == value) return
        ScooterLanguage.current = value
        // Countries are named in it.
        rebuildMapClusters()
        // A language without a region measures as its language most likely means, as English does in miles.
        if (readMinimumRange()) refetchFilteredClusters()
    }

    /** The language the app follows on Automatic: the first of the phone's languages it is translated into, or else English. */
    val phoneLanguage: ScooterLanguage get() = ScooterLanguage.fromPreferences(phoneLanguages())

    /**
     * The phone's languages changed while the app runs: on Automatic the app's text is in the phone's new language
     * at once, as an iPhone's app is when it opens again (iOS ends the apps when the phone's language changes, so
     * they start in it). A language chosen for the app stays. An Android seam: the app calls it as its configuration's
     * locales change.
     */
    fun phoneLanguagesChanged(platformChoice: ScooterLanguageChoice = _languageChoice.value) {
        _languageChoice.value = platformChoice
        setLanguage((platformChoice as? ScooterLanguageChoice.Language)?.language ?: phoneLanguage)
        // The phone's region may have changed with them, and with it the units of Automatic.
        if (readMinimumRange()) refetchFilteredClusters()
    }

    /** Light or dark now. Automatic goes by the sun where the rider is, or where the map opened until they are located. */
    val interfaceStyle: UserInterfaceStyle
        get() = appearance.value.interfaceStyle(clock(), userLocation.value ?: startCenter)

    private fun setVehicles(value: List<Scooter>) {
        _vehicles.value = value
        rebuildMapScooters()
        rebuildVisibleCounts()
    }

    private fun setClusters(value: List<ScooterCluster>) {
        _clusters.value = value
        rebuildMapClusters()
        rebuildVisibleCounts()
    }

    private fun setLastSeenVehicles(value: List<Scooter>) {
        _lastSeenVehicles.value = value
        rebuildMapLastSeen()
        rebuildVisibleCounts()
    }

    private fun setLastSeenClusters(value: List<ScooterCluster>) {
        _lastSeenClusters.value = value
        rebuildMapLastSeen()
        rebuildVisibleCounts()
    }

    private fun setLocationProblem(value: ScooterLocationIssue?) {
        val oldValue = locationProblem
        locationProblem = value
        if (value != oldValue) locationIssueDismissed = false
        _locationIssue.value = if (locationIssueDismissed) null else locationProblem
    }

    private fun setLocationIssueDismissed(value: Boolean) {
        locationIssueDismissed = value
        _locationIssue.value = if (locationIssueDismissed) null else locationProblem
    }

    /** The providers whose scooters are shown, [value], and whose bikes are, [bikes]: kept, and the map redrawn. */
    private fun setEnabledProviders(value: Set<ScooterProvider>, bikes: Set<ScooterProvider> = enabledBikeProviders.value) {
        _enabledProviders.value = value
        _enabledBikeProviders.value = bikes
        saveProviders(defaults, value, disabledKey = DISABLED_PROVIDERS_KEY, onlyKey = ONLY_PROVIDER_KEY)
        // Those of the bikes, saved from the first change of either, after which the two go their own ways.
        saveProviders(defaults, bikes, disabledKey = DISABLED_BIKE_PROVIDERS_KEY, onlyKey = ONLY_BIKE_PROVIDER_KEY)
        rebuildMapScooters()
        rebuildMapClusters()
        rebuildMapLastSeen()
        rebuildMapZones()
        rebuildVisibleCounts()
        clearSelectionIfHidden()
    }

    private val _brandsRevision = MutableStateFlow(0)

    /**
     * Counts the times brands were learned while the map shows ([learnBrandsOf]): the same vehicles then have another
     * name and colour, which the map's markers and the cards are drawn again for.
     */
    val brandsRevision: StateFlow<Int> = _brandsRevision.asStateFlow()

    /**
     * The brands of the answer that the catalog in use lacks, as one put on the map since this launch's was saved, are
     * taken from the website's at once (docs/live-catalog.md, "What the apps do with it"). Until it comes, and where it
     * doesn't have them, their vehicles are drawn in no colour, under a name made of the key.
     */
    private fun learnBrandsOf(response: ScooterResponse, receivedAt: Instant) {
        val unknown = response.unknownBrands
        if (unknown.isEmpty() || brandsTask != null) return
        brandsTask = scope.launch {
            try {
                learnBrands(unknown)
            } finally {
                brandsTask = null
            }
            val learned = unknown.mapNotNull(ScooterProvider::fromRawValue)
            if (learned.isEmpty()) return@launch
            // What the answer still shown says of when its apps' vehicles were seen left out the brand.
            if (lastSuccessAt == receivedAt) {
                _lastSeenProviders.value = lastSeenStatuses(response, receivedAt = receivedAt)
                staleProviders = staleProviderTimes(response, receivedAt = receivedAt)
            }
            // The filters with the brand, as at a launch that knows it, but for one app alone, scooters or bikes, which
            // stays alone.
            fun Set<ScooterProvider>.withLearned(disabledKey: String): Set<ScooterProvider> {
                val off = defaults.stringArray(forKey = disabledKey).orEmpty()
                return if (size == 1) this else this + learned.filter { it.rawValue !in off }
            }
            setEnabledProviders(
                enabledProviders.value.withLearned(DISABLED_PROVIDERS_KEY),
                bikes = enabledBikeProviders.value.withLearned(DISABLED_BIKE_PROVIDERS_KEY),
            )
            _brandsRevision.value += 1
        }
    }

    private fun assignMinimumRange(metres: Int) {
        linkMinimumRange = null
        chosenMinimumRange = metres
        defaults.set(metres, forKey = MINIMUM_RANGE_KEY)
        if (!readMinimumRange()) filtersDidChange()
    }

    /**
     * The rider's choice in the Filters sheet's Vehicles, or Show bikes in the dock of a town of bikes alone, counted as
     * `vehicles_filter` as on the website; Reset's return to Scooters sends `filters_reset` alone.
     */
    fun chooseVehicleKinds(value: ScooterVehicleKinds) {
        if (value == vehicleKinds.value) return
        analytics?.track("vehicles_filter", result = value.analyticsResult)
        setVehicleKinds(value)
    }

    /** Scooters, Bikes or Both, as the rider chose: saved, and it ends a link's for the visit. */
    fun setVehicleKinds(value: ScooterVehicleKinds) {
        linkVehicleKinds = null
        if (value != chosenVehicleKinds) {
            chosenVehicleKinds = value
            // Scooters, every app's start, is no choice to keep: the key stays as no build before bikes wrote it.
            if (value == ScooterVehicleKinds.Scooters) {
                defaults.removeObject(forKey = VEHICLE_KINDS_KEY)
            } else {
                defaults.set(value.rawValue, forKey = VEHICLE_KINDS_KEY)
            }
        }
        showVehicleKinds()
    }

    /**
     * Shows the kinds a link set for its visit, or else the rider's; whether they changed. The vehicles of the kinds no
     * longer shown leave the map at once, and those now shown are asked for at any zoom. So do the groups the server
     * counted, which are of the kinds asked for then ([answerIsForKindsShown]).
     */
    private fun showVehicleKinds(): Boolean {
        val value = linkVehicleKinds ?: chosenVehicleKinds
        if (value == _vehicleKinds.value) return false
        _vehicleKinds.value = value
        if (value != ScooterVehicleKinds.Bikes) bikesAloneCounted = false
        // The groups are those of the kinds shown alone, and the zones follow the providers of the kinds shown.
        rebuildMapClusters()
        filtersDidChange()
        rebuildMapZones()
        fetchIfNeeded(viewport.value, debounce = true)
        return true
    }

    /**
     * The rider's choice in the Filters sheet's Parking spots switch, counted as `parking_filter` as on the website;
     * Reset's return to on sends `filters_reset` alone.
     */
    fun chooseShowsParking(value: Boolean) {
        if (value == showsParking.value) return
        analytics?.track("parking_filter", result = if (value) "enabled" else "disabled")
        setShowsParking(value)
    }

    /** Parking spots as the rider chose, or Reset: saved, and it ends a link's for the visit. */
    private fun setShowsParking(value: Boolean) {
        linkShowsParking = null
        if (value != chosenShowsParking) {
            chosenShowsParking = value
            // On, every app's start, is no choice to keep, as Scooters is not.
            if (value) defaults.removeObject(forKey = SHOWS_PARKING_KEY) else defaults.set(false, forKey = SHOWS_PARKING_KEY)
        }
        showParking()
    }

    /**
     * Shows the parking spots as a link set them for its visit, or else as the rider did; hidden, a bay's card that is
     * open closes, and the walk to it, and a bike app's spot's card, its bikes drawn as free ones ([mapStations]).
     */
    private fun showParking() {
        val value = linkShowsParking ?: chosenShowsParking
        if (value == _showsParking.value) return
        _showsParking.value = value
        rebuildMapScooters()
        clearSelectionIfHidden()
    }

    /** The minimum range changed, or the unit it is read in, or the kinds of vehicle shown. */
    private fun filtersDidChange() {
        rebuildMapScooters()
        rebuildMapLastSeen()
        rebuildVisibleCounts()
        clearSelectionIfHidden()
    }

    internal fun setWalk(value: ScooterWalk?) {
        val oldValue = _walk.value
        _walk.value = value
        walkDidChange(oldValue)
    }

    fun setRideEstimateMinutes(minutes: Int) {
        val normalizedMinutes = RideEstimateDuration.normalized(minutes)
        if (normalizedMinutes == rideEstimateMinutes.value) return
        analytics?.track("ride_duration", value = normalizedMinutes)
        _rideEstimateMinutes.value = normalizedMinutes
        defaults.set(normalizedMinutes, forKey = RIDE_ESTIMATE_MINUTES_KEY)
    }

    fun ridePass(provider: ScooterProvider): ProviderRidePass = ridePasses.value[provider] ?: ProviderRidePass()

    fun setRidePass(pass: ProviderRidePass, provider: ScooterProvider) {
        analytics?.track("ride_pass_change", provider = provider.rawValue)
        _ridePasses.value = ridePasses.value + (provider to pass)
        persistRidePasses()
    }

    fun ridePriceQuote(
        scooter: Scooter,
        now: Instant = Instant.now(),
        zone: ZoneId = ScooterDateFormat.timeZone(),
    ): RidePriceQuote? {
        val pricing = scooter.pricing ?: return null
        val pass = scooter.providerInfo?.let { ridePass(it) }
        return RidePriceEstimator.quote(
            pricing = pricing,
            durationMinutes = rideEstimateMinutes.value,
            pass = pass,
            now = now,
            zone = zone,
        )
    }

    fun start() {
        if (hasStarted) return
        hasStarted = true

        if (locationManager.authorizationStatus.isAuthorized) {
            startHeadingUpdates()
            val cachedLocation = locationManager.location
            if (cachedLocation != null &&
                ScooterLocationPolicy.isAcceptable(cachedLocation, maximumAccuracy = ScooterLocationPolicy.preferredAccuracy)
            ) {
                acceptLocation(cachedLocation)
            } else {
                requestLocationAccess()
                if (cachedLocation != null && ScooterLocationPolicy.isRecent(cachedLocation)) showRecentLocation(cachedLocation)
            }
        } else {
            refresh()
        }
    }

    /**
     * The phone's last fix of a few minutes ago, at the start, while the fresh fix is found: the map opens there and
     * asks for its scooters at once, rather than show the start's city until the fix comes or the wait ends. It is
     * not taken as the rider's position: no dot and no walking times. The fresh fix then moves the map to itself and
     * asks for scooters if its view isn't loaded yet, unless the rider moved the map by hand meanwhile
     * (mapMovedByHand); without one in time, the map stays here and says so. A link's place, or a place chosen
     * meanwhile, keeps the map where it is, as for the fresh fix.
     */
    private fun showRecentLocation(location: ScooterLocationFix) {
        if (userLocation.value != null || !isLocating.value || keepsMapOnFirstFix || placeChoices != placeChoicesAtLocate) return
        focusAndLoad(location.coordinate)
    }

    /**
     * The size of the window, which the map fills, in points; null while nobody has told it. With it the scooters are
     * asked for where the map is going to show, before it gets there or is even made.
     */
    var window: ScreenSize? = null

    /**
     * The map goes to the rider's place at the zoom of Near me, and the scooters there are asked for at once: all those
     * of the view the map comes to, so that it asks for nothing more when it gets there. Where it comes to another
     * view, as turned or beside a panel, it asks for that one's then.
     */
    private fun focusAndLoad(point: GeoPoint) {
        requestUserFocus(point)
        val focusedViewport = GeoBounds(
            MapRegion.around(center = point, latitudinalMeters = userFocusMeters, longitudinalMeters = userFocusMeters),
        )
        setViewport(focusedViewport)
        _viewportZoom.value = USER_FOCUS_ZOOM
        val view = window?.takeIf { it.width > 0 && it.height > 0 }
            ?.let { ScooterMapCameraPolicy.openingView(point, meters = userFocusMeters, size = it) }
        fetchIfNeeded(view ?: focusedViewport, zoom = viewportZoom.value)
    }

    fun becameActive() {
        // Android may freeze an app that was left, and its connections run out meanwhile.
        if (!isSceneActive && fetchTask != null) asksAgainIfItFails = true
        isSceneActive = true
        // Coming back to the app counts as a touch.
        lastInteractionAt = clock()
        _isPausedForIdle.value = false
        if (hasStarted) startHeadingUpdates()
        expireParkingIfNeeded()
        // A city's rules may have started or ended with their hours meanwhile.
        rebuildMapZones()
        // Back in the foreground a due refresh starts at once. The old data stays on the map until the outcome
        // is known.
        refreshIfDue(respectingAttemptGap = false)
        // Data not due for a refresh is as fresh as one would make it, and the map may be the moment to ask for
        // a rating. Before the first load, as while the first fix is found, that load decides.
        if (fetchTask == null && lastSuccessAt != null) reviewAfterLoad()
    }

    fun becameInactive() {
        isSceneActive = false
        stopHeadingUpdates()
        refreshTimerTask?.cancel()
        refreshTimerTask = null
        // A moment to ask for a rating ends when the rider leaves.
        reviewDue = false
    }

    private fun startHeadingUpdates() {
        if (!isSceneActive || isTrackingHeading || !locationManager.isHeadingAvailable ||
            !locationManager.authorizationStatus.isAuthorized
        ) {
            return
        }
        isTrackingHeading = true
        // Location updates let the phone resolve true north for the map.
        locationManager.startUpdatingLocation()
        locationManager.startUpdatingHeading()
    }

    /** Which way up the screen shows, for the heading to be the way the person faces. */
    fun setHeadingOrientation(orientation: ScooterDeviceOrientation) {
        if (locationManager.headingOrientation == orientation) return
        locationManager.headingOrientation = orientation
    }

    private fun stopHeadingUpdates() {
        locationManager.stopUpdatingHeading()
        isTrackingHeading = false
        _userHeading.value = null
    }

    /** What the refresh timer does when it fires: bays past their time go, and the scooters are fetched again once they are due or have expired. */
    fun autoRefreshIfNeeded() {
        expireParkingIfNeeded()
        // A city's rules start and end with their hours.
        rebuildMapZones()
        refreshIfDue(respectingAttemptGap = true)
    }

    private val refreshAfter: Double
        get() {
            maintenance.value?.let { return refreshPolicy.maintenanceGap(it) }
            refreshPolicy.askedFollowUp(responseMetadata.value)?.let { return it }
            val seconds = responseMetadata.value?.refreshAfterSeconds
            if (seconds == null || seconds <= 0) return refreshPolicy.defaultRefreshAfter
            return seconds.toDouble()
        }

    /**
     * When the data on the map was last what was asked for; null while a load has failed, which stays due until one
     * succeeds: a view moved to as the line dropped waited for the refresh of the view before it, up to a minute with
     * the line long back.
     */
    private val freshSince: Instant?
        get() = lastSuccessAt.takeIf { _loadIssue.value == null }

    private fun refreshIfDue(respectingAttemptGap: Boolean) {
        // A request in flight decides the outcome; nothing is cleared meanwhile.
        if (!isSceneActive || fetchTask != null) return
        if (lastAttemptAt == null) {
            if (!isLocating.value) refresh()
            return
        }

        val due = if (respectingAttemptGap || maintenance.value != null) {
            refreshPolicy.nextAttempt(
                lastSuccess = freshSince,
                refreshAfter = refreshAfter,
                expiresAt = vehiclesExpireAt,
                lastAttempt = lastAttemptAt,
                attemptGap = followUpGap,
            )
        } else {
            refreshPolicy.refreshDue(
                lastSuccess = freshSince,
                refreshAfter = refreshAfter,
                expiresAt = vehiclesExpireAt,
                attemptGap = followUpGap,
            )
        }
        if (clock() >= maxOf(due, refusedUntil ?: due)) {
            // Nobody has touched the map for a while: it stops asking until someone does.
            if (clock().timeIntervalSince(lastInteractionAt) >= refreshPolicy.idlePause) {
                _isPausedForIdle.value = true
                scheduleRulesCheckWhilePaused()
            } else {
                refresh()
            }
        } else {
            scheduleAutomaticRefresh()
        }
    }

    /**
     * The phone is online again, or on another network: what failed is asked for at once, not at the end of the gap
     * between attempts, as on the website. A request still under way was sent before, and is asked for again at once
     * if it fails.
     */
    fun networkCameBack() {
        if (fetchTask != null) {
            asksAgainIfItFails = true
        } else if (isSceneActive && _loadIssue.value != null && takeNetworkAsk()) {
            refreshIfDue(respectingAttemptGap = false)
        }
    }

    /** One such ask per gap: a phone leaving a Wi-Fi may change its network several times in a few seconds. */
    private fun takeNetworkAsk(): Boolean {
        val now = clock()
        if (networkAskedAt?.let { now.timeIntervalSince(it) < refreshPolicy.minimumAttemptGap } == true) return false
        networkAskedAt = now
        return true
    }

    /** A touch anywhere in the window, or a key: a paused map refreshes at once if its data is due, and the automatic refreshes start again. */
    fun noteInteraction() {
        lastInteractionAt = clock()
        // The ask for a rating waits for a map nobody touches: the next fresh load is the next moment.
        reviewDue = false
        if (!_isPausedForIdle.value) return
        _isPausedForIdle.value = false
        // A city's rules may have started or ended with their hours since the last look.
        rebuildMapZones()
        refreshIfDue(respectingAttemptGap = false)
    }

    /**
     * The paused map has no refresh timer, whose ticks redraw a city's rules by the clock: its rules over the map are
     * looked at every [ScooterRefreshPolicy.pausedRulesCheck] instead, and redrawn when one has started or ended with
     * its hours, as Seoul's at noon and 23:00 (fresh-eyes review of 14 November 2026, S5; the iPhone's b9eafbd2).
     * Nothing is fetched.
     */
    private fun scheduleRulesCheckWhilePaused() {
        refreshTimerTask?.cancel()
        val wait = refreshPolicy.pausedRulesCheck
        refreshTimerTask = scope.launch {
            delay(wait.seconds)
            if (!_isPausedForIdle.value) return@launch
            refreshTimerTask = null
            val now = clock()
            if (mapRuleZones.value.any { it.inForce != it.rule.inForce(at = now) }) rebuildMapZones()
            scheduleRulesCheckWhilePaused()
        }
    }

    private fun scheduleAutomaticRefresh() {
        refreshTimerTask?.cancel()
        refreshTimerTask = null
        if (!isSceneActive || fetchTask != null || lastAttemptAt == null) return

        val nextAttempt = refreshPolicy.nextAttempt(
            lastSuccess = freshSince,
            refreshAfter = refreshAfter,
            expiresAt = vehiclesExpireAt,
            lastAttempt = lastAttemptAt,
            attemptGap = followUpGap,
        )
        val wait = max(0.0, maxOf(nextAttempt, refusedUntil ?: nextAttempt).timeIntervalSince(clock()))
        refreshTimerTask = scope.launch {
            delay(wait.seconds)
            refreshTimerTask = null
            autoRefreshIfNeeded()
        }
    }

    fun updateViewport(region: MapRegion, zoom: Int, zoomLevel: Double? = null) {
        val nextViewport = GeoBounds(region)
        setViewport(nextViewport)
        _viewportZoom.value = zoom
        updateZones()
        val nextZoomLevel = zoomLevel ?: zoom.toDouble()
        if (nextZoomLevel != viewportZoomLevel.value) {
            _viewportZoomLevel.value = nextZoomLevel
            if (responseMetadata.value?.overview == true) rebuildMapClusters()
        }
        // The stations drawn change with the view, and with them the docked bikes their signs count.
        rebuildMapScooters()
        clearSelectionIfHidden()

        if (queryCovers(nextViewport, zoom = zoom, pending = false)) {
            if (fetchTask != null && !queryCovers(nextViewport, zoom = zoom, pending = true)) {
                cancelPendingFetch()
            }
            return
        }
        if (queryCovers(nextViewport, zoom = zoom, pending = true)) return
        scheduleFetch(nextViewport.expanded(by = 0.25), zoom = zoom, debounce = true)
    }

    fun refresh() {
        scheduleFetch(viewport.value.expanded(by = 0.25), zoom = viewportZoom.value, debounce = false)
        askAgainForFailedZones()
    }

    /** "Try again" and "Refresh": a manual refresh, fetched at once, after a refusal too. */
    fun retryLoad() {
        analytics?.track("refresh")
        refusedUntil = null
        refresh()
    }

    /**
     * A 429 says this network asked too often: the map asks for nothing more until the wait it names is over, neither by
     * itself nor as it moves, or the refused minute would go on being asked for.
     */
    internal fun noteRefusal(error: Throwable) {
        if (error !is ScooterAPIError.Refused) return
        val now = clock()
        // The scooters' and the zones' of the same moment are one refusal.
        if (now >= (refusedUntil ?: now)) refusals += 1
        val until = now.addingTimeInterval(refreshPolicy.refusedGap(error.retryAfter, refusals))
        refusedUntil = maxOf(until, refusedUntil ?: until)
    }

    /** What is left of that wait, never more than the longest one, should this device's clock be set back meanwhile. */
    internal val refusalWait: Duration
        get() {
            val left = refusedUntil?.timeIntervalSince(clock()) ?: return Duration.ZERO
            return left.coerceIn(0.0, refreshPolicy.maximumRetryAfter).seconds
        }

    /** Every provider's scooters and bikes, "All" and Show all. */
    fun showAllProviders() {
        analytics?.track("providers_all")
        setEnabledProviders(ScooterProvider.entries.toSet(), bikes = ScooterProvider.entries.toSet())
    }

    /** Only these providers, of the kinds shown: their scooters, their bikes, or both with Both. */
    fun showProviders(providers: Set<ScooterProvider>) {
        analytics?.track(
            "provider_filter",
            provider = if (providers.size == 1) providers.firstOrNull()?.rawValue else null,
            value = providers.size,
        )
        when (vehicleKinds.value) {
            ScooterVehicleKinds.Scooters -> setEnabledProviders(providers)
            ScooterVehicleKinds.Bikes -> setEnabledProviders(enabledProviders.value, bikes = providers)
            ScooterVehicleKinds.Both -> setEnabledProviders(providers, bikes = providers)
        }
    }

    /**
     * A provider's chip in the dock, or its row in the panel's list: from all, that one alone; from that one alone, all;
     * else the one shown or hidden, of the kinds shown. With Both, it acts on its scooters and bikes together, hiding
     * both where either shows, else showing both (SPEC-552).
     */
    fun toggleQuickProvider(provider: ScooterProvider) {
        if (allProvidersSelected) {
            showProviders(setOf(provider))
        } else if (shownProviders == setOf(provider)) {
            showAllProviders()
        } else {
            val shown = provider in shownProviders
            analytics?.track("provider_filter", provider = provider.rawValue, result = if (shown) "disabled" else "enabled")
            fun Set<ScooterProvider>.toggled() = if (shown) this - provider else this + provider
            when (vehicleKinds.value) {
                ScooterVehicleKinds.Scooters -> setEnabledProviders(enabledProviders.value.toggled())
                ScooterVehicleKinds.Bikes -> setEnabledProviders(enabledProviders.value, bikes = enabledBikeProviders.value.toggled())
                ScooterVehicleKinds.Both -> setEnabledProviders(enabledProviders.value.toggled(), bikes = enabledBikeProviders.value.toggled())
            }
        }
    }

    /**
     * A provider's tick in the Filters: its scooters', or with [kind] Bikes its bikes' (Desk [552]); by default those
     * of the kinds shown, the scooters' with Both. `provider_filter` says which, `kind` scooter or bike.
     */
    fun toggle(provider: ScooterProvider, kind: ScooterVehicleKinds = vehicleKinds.value) {
        val bikes = kind == ScooterVehicleKinds.Bikes
        val enabled = if (bikes) enabledBikeProviders.value else enabledProviders.value
        val shown = provider in enabled
        analytics?.track(
            "provider_filter",
            provider = provider.rawValue,
            result = if (shown) "disabled" else "enabled",
            kind = if (bikes) "bike" else "scooter",
        )
        val next = if (shown) enabled - provider else enabled + provider
        if (bikes) setEnabledProviders(enabledProviders.value, bikes = next) else setEnabledProviders(next)
    }

    /**
     * Whether the dock's greyed chips are counted as shown at this zoom: not over the city totals, where it lists those of
     * a whole country, which nobody there looked for, as on the iPhone and the website.
     */
    fun countsGreyedChips(zoom: Int = viewportZoom.value): Boolean = zoom > ScooterClusteringPolicy.maximumOverviewZoom

    /** Whether a town shown with Bikes alone was counted since they were chosen, or the app started with them. */
    private var bikesAloneCounted = false

    /**
     * An answer for the view with Bikes alone chosen: counted as `bikes_only_view` with how many of the providers running
     * here the map leaves out, those that rent no bikes here, once each time Bikes is chosen or the app starts with it,
     * neither over the city totals nor where no provider runs (docs/analytics.md, "Feature use").
     */
    private fun noteBikesAlone() {
        if (vehicleKinds.value != ScooterVehicleKinds.Bikes || bikesAloneCounted || !countsGreyedChips() || !viewportIsLoaded) return
        val here = catalog.providers(viewport.value, bikes = true)
        if (here.isEmpty()) return
        bikesAloneCounted = true
        analytics?.track("bikes_only_view", value = (here - availableProviders.toSet()).size)
    }

    /**
     * The dock shows the greyed chips of these providers, which ScootRadar no longer shows here
     * ([unsupportedProviders]): each is counted the first time this launch shows it (unsupported_view, with the
     * provider), as the iPhone and the website count theirs.
     */
    fun unsupportedChipsShown(providers: List<ScooterProvider>) {
        if (!countsGreyedChips()) return
        for (provider in providers) {
            if (unsupportedChipsCounted.add(provider)) analytics?.track("unsupported_view", provider = provider.rawValue)
        }
    }

    /**
     * A tap on the greyed chip of a provider ScootRadar no longer shows here: what it changes is nothing on the map, but
     * the explanation, which says why (unsupported_open, with the provider, at each tap).
     */
    fun explainUnsupported(provider: ScooterProvider) {
        analytics?.track("unsupported_open", provider = provider.rawValue)
        _unsupportedExplanation.value = ScooterUnsupportedExplanation(provider)
    }

    /** The explanation's OK, or its window dismissed. */
    fun dismissUnsupportedExplanation() {
        _unsupportedExplanation.value = null
    }

    /**
     * The dock shows the greyed chips of these brands, whose scooters ScootRadar doesn't show here yet ([notYetBrands]):
     * each is counted the first time this launch shows it (not_yet_view, with the brand's id), as the website counts
     * them.
     */
    fun notYetChipsShown(brands: List<ScooterNotYetBrand>) {
        if (!countsGreyedChips()) return
        for (brand in brands) {
            if (notYetChipsCounted.add(brand.id)) analytics?.track("not_yet_view", provider = brand.id)
        }
    }

    /**
     * A tap on the greyed chip of a brand ScootRadar doesn't show here yet: what it changes is nothing on the map, but
     * the explanation, which says where its scooters are (not_yet_open, with the brand's id, at each tap).
     */
    fun explainNotYet(brand: ScooterNotYetBrand) {
        analytics?.track("not_yet_open", provider = brand.id)
        _notYetExplanation.value = ScooterNotYetExplanation(brand)
    }

    /** That explanation's OK, or its window dismissed. */
    fun dismissNotYetExplanation() {
        _notYetExplanation.value = null
    }

    /**
     * The dock shows the greyed chips of these providers, gone from here or on a break ([awayProviders]): each is counted
     * the first time this launch shows it so (departed_view or on_break_view, with the provider), as the website counts
     * them.
     */
    fun awayChipsShown(away: List<ScooterProviderAway>) {
        if (!countsGreyedChips()) return
        for (entry in away) {
            if (!awayChipsCounted.add(entry.viewEvent to entry.provider)) continue
            analytics?.track(entry.viewEvent, provider = entry.provider.rawValue)
        }
    }

    /**
     * A tap on the greyed chip of a provider gone from here or on a break: what it changes is nothing on the map, but the
     * explanation, which says when it left or when its scooters are back (departed_open or on_break_open, with the
     * provider, at each tap).
     */
    fun explainAway(away: ScooterProviderAway) {
        analytics?.track(away.openEvent, provider = away.provider.rawValue)
        _awayExplanation.value = ScooterAwayExplanation(away)
    }

    /** That explanation's OK, or its window dismissed. */
    fun dismissAwayExplanation() {
        _awayExplanation.value = null
    }

    /**
     * Reset in the filters, back to scooters and with the parking spots; or, [keepsVehicles], the dock's "Show all": it
     * shows what the filters hide of the vehicles chosen, and leaves the spots as they are, which hide no vehicle, as
     * the iPhone's does.
     */
    fun resetFilters(keepsVehicles: Boolean = false) {
        analytics?.track("filters_reset")
        // A range the slider had not rested on was never chosen.
        rangeTrackingTask?.cancel()
        rangeBeforeDrag = null
        val minimumChanged = minimumRange.value != 0
        assignMinimumRange(0)
        setEnabledProviders(ScooterProvider.entries.toSet(), bikes = ScooterProvider.entries.toSet())
        val kindsChanged = !keepsVehicles && vehicleKinds.value != ScooterVehicleKinds.Scooters
        if (!keepsVehicles) {
            // Each ends a link's for the visit, as the minimum does, also where the link's was already the reset one.
            setShowsParking(true)
            setVehicleKinds(ScooterVehicleKinds.Scooters)
        }
        if (!kindsChanged && minimumChanged) refetchFilteredClusters()
    }

    /**
     * Sets the minimum range in metres to the nearest whole step of the slider's unit (4 900 m → 5 km, or 3 mi where
     * lengths are in miles).
     */
    fun setMinimumRange(metres: Int) {
        val normalizedValue = ScooterRangeFilter.snapped(metres, rangeUnit)
        if (normalizedValue == minimumRange.value) return
        // The first step after a rest starts a drag.
        val before = rangeBeforeDrag ?: minimumRange.value
        rangeBeforeDrag = before
        assignMinimumRange(normalizedValue)
        refetchFilteredClusters()
        // A drag of the slider passes many steps and is one choice: the minimum is counted where it rests, in metres,
        // and not at all where it rests where the drag started, as on the website (docs/analytics.md; review lane R5).
        rangeTrackingTask?.cancel()
        rangeTrackingTask = scope.launch {
            delay(1.seconds)
            rangeBeforeDrag = null
            if (normalizedValue != before) analytics?.track("range_filter", value = normalizedValue)
        }
    }

    /**
     * The groups the server counted were counted with the minimums of before: they are asked for again. They stay on
     * the map until the new ones come, as any answer stays until the next: emptied now, the count, the chips and
     * "Show n scooters" were those of the few scooters standing alone, "Show 1 scooter" over Zürich for a second.
     */
    private fun refetchFilteredClusters() {
        if (!ScooterClusteringPolicy.shouldCluster(viewportZoom.value)) return
        scheduleFetch(viewport.value.expanded(by = 0.25), zoom = viewportZoom.value, debounce = true)
    }

    fun focusOnUser() {
        analytics?.track("locate")
        setSearchedDestination(null)
        keepsMapOnFirstFix = false
        val userLocation = userLocation.value
        if (userLocation != null) {
            requestUserFocus(userLocation)
        } else {
            _isLocating.value = true
            requestLocationAccess()
        }
    }

    /** Ctrl+ and Ctrl−: the map comes `by` steps closer in, or goes out with a negative number, around what is in the middle of it. */
    fun zoom(by: Int) {
        if (by == 0) return
        zoomToken += 1
        _zoomRequest.value = MapZoomRequest(steps = by, token = zoomToken)
    }

    /**
     * "Turn on location to see walking time" on a card: locates like Near me, but the map stays where it is,
     * so the card is not closed by the map moving away from the scooter.
     */
    fun locateForWalkingTime() {
        if (userLocation.value != null) return
        analytics?.track("locate")
        keepsMapOnFirstFix = true
        _isLocating.value = true
        requestLocationAccess()
    }

    /** Chooses a place found in the search: it becomes the origin for walking times, the search remembers it and the map moves there. */
    fun focusOnAddress(destination: MapDestination) {
        analytics?.track("search_select")
        choosePlace(destination, remembers = true)
    }

    /** The remembered place, chosen again in the open search: as a place found there. */
    fun chooseRecentPlace() {
        val place = recentPlace.value ?: return
        analytics?.track("search_select", result = "recent")
        choosePlace(place, remembers = true)
    }

    /**
     * The ✕ of the remembered place: it is forgotten, here and on the device. The bar and the map stay as they are,
     * also when they show it.
     */
    fun forgetRecentPlace() {
        if (recentPlace.value == null) return
        analytics?.track("search_forget")
        _recentPlace.value = null
        recentPlaceStore.save(null)
    }

    /** Makes [destination] the place, which is remembered when [remembers]: when the rider chose it. */
    private fun choosePlace(destination: MapDestination, remembers: Boolean) {
        // A walk under way goes on from the new place when it is still a walk from there. Its route then shows
        // the place and the scooter, and the map fits it rather than move to the place first.
        val keepsWalk = walk.value?.let { it.isUnderway && WalkRoute.isWalk(from = destination.point, to = it.target.point) } ?: false
        if (!keepsWalk) {
            setSelectedScooterID(null)
            setSelectedParkingID(null)
            setSelectedStationID(null)
        }
        placeChoices += 1
        setSearchedDestination(destination)
        if (remembers) rememberPlace(destination)
        if (keepsWalk) return
        focusToken += 1
        _focusRequest.value = if (destination.kind == MapDestination.Kind.City) {
            MapFocusRequest.city(destination.point, token = focusToken)
        } else {
            MapFocusRequest(point = destination.point, token = focusToken)
        }
    }

    /** A "Cities with scooters" chip: like choosing the city as a place. */
    fun chooseCity(city: ScooterCity) {
        focusOnAddress(city.destination)
    }

    /** A closest-city chip: the city becomes the place, like its chip in the search, so walking times start there and not at the place without data. */
    fun focusOnCity(city: ScooterCity) {
        choosePlace(city.destination, remembers = true)
    }

    /**
     * A link to the map from the website (ScooterMapLink). A city's centre, which is what the site's links
     * carry, opens like the city chosen in the search; any other point moves the map there and clears a
     * place searched before, so the bar shows its placeholder as for a map the rider moved. Either way
     * the first fix of the rider's location leaves the map where the link put it, also when the link opened
     * the app before locating began. The search does not remember the city: the link chose it, not the rider, and the
     * website does not remember it either.
     */
    fun open(link: ScooterMapLink) {
        // A link changes the map: a moment to ask for a rating waits for its fresh load.
        reviewDue = false
        // The link's minimum, zones, kinds of vehicle and parking bays are for this visit: the rider's own stay saved,
        // and no range_filter, zones_toggle, vehicles_filter or parking_filter is sent, as the rider chose none. A link
        // without one shows the rider's own again, as on the iPhone and the website, where each link is a page of its
        // own: a second link, which Android hands to the running app, kept the first one's minimum.
        linkMinimumRange = link.minimumRange?.let { max(0, it) }
        linkShowsZones = link.showsZones
        linkVehicleKinds = link.vehicleKinds
        linkShowsParking = link.showsParking
        showZones()
        showParking()
        // Both before the request, which asks for the kinds and the minimum shown.
        val minimumChanged = readMinimumRange()
        if (!showVehicleKinds() && minimumChanged) refetchFilteredClusters()
        val origin = link.origin
        if (origin == null) {
            analytics?.track("link_open", result = "map")
            return
        }
        keepsMapOnFirstFix = true
        val city = ScooterCityCatalog.city(linkedAt = origin, among = catalog.cities + catalog.bikeCities)
        if (city != null) {
            analytics?.track("link_open", result = "city")
            choosePlace(city.destination, remembers = false)
        } else {
            analytics?.track("link_open", result = "place")
            // The bar says what the map shows: a place searched before is not where the map goes, so it
            // leaves the bar, as when the rider moves the map (clearAddressSearch).
            setSearchedDestination(null)
            focusToken += 1
            _focusRequest.value = MapFocusRequest.city(origin, token = focusToken)
        }
    }

    /** The place the open search offers again, in place of the one before, here and on the device. */
    private fun rememberPlace(destination: MapDestination) {
        if (destination == recentPlace.value) return
        _recentPlace.value = destination
        recentPlaceStore.save(destination)
    }

    /** The card header: centres the scooter and leaves the zoom as it is. */
    fun focusOnScooter(scooter: Scooter) {
        selectScooter(scooter.id)
        focusToken += 1
        _focusRequest.value = MapFocusRequest.center(scooter.coordinate, token = focusToken)
    }

    fun clearAddressSearch() {
        setSearchedDestination(null)
    }

    /**
     * A hand moved the map: a pan, a pinch, a turn, a tilt or a double tap, never a move the camera makes itself.
     * Before the rider's position is known, it counts as a place chosen: the fix, when it comes, shows the rider's
     * dot and measures walking times from it, but leaves the map where the rider took it. Until 24 November 2026 only
     * a link or a chosen place did, and the fix moved the map away from where the rider had panned while it was being
     * found, as from the last fix the map opens on since 20 November (week review of 24 November 2026, choice 9).
     */
    fun mapMovedByHand() {
        if (userLocation.value == null) placeChoices += 1
    }

    fun selectScooter(id: String?) {
        if (id == selectedScooterID.value) return
        val vehicle = id?.let { vehiclesByID[it] }
        val provider = vehicle?.provider
        // Of a brand the live catalog added, kind live (docs/live-catalog.md, "Use counter"); of a cargo bike, cargo.
        analytics?.track(
            if (id == null) "vehicle_dismiss" else "vehicle_select",
            provider = provider,
            kind = ScooterAnalytics.providerKind(provider),
            cargo = vehicle?.isCargoBike == true,
        )
        setSelectedScooterID(id)
        // Its card opens in the panel, which unfolds to show it.
        if (id != null) _isPanelCollapsed.value = false
    }

    /** Selects a parking bay by id, or closes the bay card with null. The map reports `parking_select` itself, so nothing is tracked here. */
    fun selectParking(id: String?) {
        if (id == selectedParkingID.value) return
        if (id != null) {
            setSelectedScooterID(null)
            setSelectedStationID(null)
        }
        setSelectedParkingID(id)
        if (id != null) _isPanelCollapsed.value = false
    }

    /**
     * Selects a bike station by id, which clears the scooter and the bay selected, or closes the station's card with
     * null. The map reports `station_select` itself, so nothing is tracked here.
     */
    fun selectStation(id: String?) {
        if (id == selectedStationID.value) return
        if (id != null) {
            setSelectedScooterID(null)
            setSelectedParkingID(null)
        }
        setSelectedStationID(id)
        if (id != null) _isPanelCollapsed.value = false
    }

    /** A tap on the map background: closes the scooter's, the bay's or the station's card. */
    fun clearSelection() {
        selectScooter(null)
        setSelectedParkingID(null)
        setSelectedStationID(null)
    }

    fun dismissLocationIssue() {
        setLocationIssueDismissed(true)
    }

    private fun passesMinimums(scooter: Scooter): Boolean =
        vehicleKinds.value.includes(scooter) &&
            ScooterFiltering.passesRange(scooter, minimumRange = minimumRange.value, batteryRanges = batteryRanges.value)

    internal fun rebuildMapScooters() {
        val next = ScooterFiltering.mapScooters(
            from = vehicles.value,
            minimumRange = minimumRange.value,
            batteryRanges = batteryRanges.value,
            enabledProviders = enabledProviders.value,
            kinds = vehicleKinds.value,
            enabledBikeProviders = enabledBikeProviders.value,
        ).toMutableList()
        // The scooter walked to stays on the map whatever the map shows around it.
        val held = walk.value?.heldScooter
        if (held != null && next.none { it.id == held.id }) next += held
        leadScooters = next.toList()
        // A bike docked at a station whose sign is drawn is counted on the sign, not drawn itself, but for the one
        // whose card is open (the website's mapVehicles).
        val drawnStations = if (next.any { it.stationID != null }) mapStations.mapTo(HashSet()) { it.id } else emptySet()
        if (drawnStations.isNotEmpty()) {
            val kept = setOfNotNull(selectedScooterID.value, held?.id)
            next.removeAll { scooter -> scooter.stationID?.let { it in drawnStations } == true && scooter.id !in kept }
        }
        if (next == mapScooters.value) return
        _mapScooters.value = next
        _mapScootersRevision.value += 1
    }

    /**
     * Whether the answer on the map was asked for with the kinds shown. A group counts its bikes apart only where it holds
     * some, so with Bikes just chosen Zürich's scooters read as 850 bikes until the bikes came, and for as long as the
     * phone was offline: another choice's groups are not shown, as on the iPhone and the website.
     */
    internal val answerIsForKindsShown: Boolean
        get() = queryKinds?.let { it == vehicleKinds.value } ?: true

    /**
     * Whether what the answer on the map says of the apps not shown here (meta.unsupported, departed, onBreak, notYet)
     * is said of the view: the answer was asked for with scooters, and its box meets the view, so that they stay while
     * the answer for a view moved a little is on its way, and go once the map is in another town, as on the iPhone.
     * Bird's 👋 of Zürich stood in Basel, where Bird rents scooters, until Basel's answer came, or for as long as the
     * phone was offline.
     */
    internal val answerNamesAppsOfView: Boolean
        get() = queryKinds?.includesScooters == true && queryBounds?.intersects(viewport.value) == true

    private val shownClusters: List<ScooterCluster> get() = if (answerIsForKindsShown) clusters.value else emptyList()
    private val shownLastSeenClusters: List<ScooterCluster>
        get() = if (answerIsForKindsShown) lastSeenClusters.value else emptyList()

    private fun rebuildMapClusters() {
        var next = shownClusters.mapNotNull { it.filtered(enabledProviders.value, enabledBikeProviders.value, vehicleKinds.value) }
        if (responseMetadata.value?.overview == true) {
            val language = language.value
            val locale = language.locale
            next = ScooterCityGrouping.group(next, zoomLevel = viewportZoomLevel.value, language = language) { code ->
                regionName(code, locale)
            }
        }
        if (next == mapClusters.value) return
        _mapClusters.value = next
        _mapClustersRevision.value += 1
    }

    /** A faded group keeps the providers that are shown, as the others do, and is drawn only where the server groups the scooters. */
    private fun rebuildMapLastSeen() {
        val scooters = ScooterFiltering.mapScooters(
            from = lastSeenVehicles.value,
            minimumRange = minimumRange.value,
            batteryRanges = batteryRanges.value,
            enabledProviders = enabledProviders.value,
            kinds = vehicleKinds.value,
            enabledBikeProviders = enabledBikeProviders.value,
        )
        val groups = if (responseMetadata.value?.mode == "clusters") {
            shownLastSeenClusters.mapNotNull { it.filtered(enabledProviders.value, enabledBikeProviders.value, vehicleKinds.value) }
        } else {
            emptyList()
        }
        if (scooters == mapLastSeenScooters.value && groups == mapLastSeenClusters.value) return
        _mapLastSeenScooters.value = scooters
        _mapLastSeenClusters.value = groups
        _mapLastSeenRevision.value += 1
    }

    /**
     * What the map holds in view: of the vehicles and groups shown, how many pass the filters; and of each provider,
     * how many pass the range filter, whether or not it is shown, and of those its bikes (Desk [552]). A group's
     * vehicles of a kind no longer shown are counted nowhere, as a vehicle's are not.
     */
    private fun rebuildVisibleCounts() {
        val kinds = vehicleKinds.value
        val summary = ScooterFiltering.visibleSummary(
            vehicles = vehicles.value,
            viewport = viewport.value,
            minimumRange = minimumRange.value,
            batteryRanges = batteryRanges.value,
            enabledProviders = enabledProviders.value,
            kinds = kinds,
            enabledBikeProviders = enabledBikeProviders.value,
        )
        var count = summary.count
        val providers = summary.providerCounts.toMutableMap()
        val bikes = summary.bikeProviderCounts.toMutableMap()
        var unfilteredCount = summary.unfilteredCount
        val unfilteredProviders = summary.unfilteredProviders.toMutableSet()
        if (responseMetadata.value?.mode == "clusters") {
            for (cluster in shownClusters) {
                if (!viewport.value.contains(cluster.latitude, cluster.longitude)) continue
                count += cluster.filtered(enabledProviders.value, enabledBikeProviders.value, kinds)?.count ?: 0
                for (providerID in cluster.providers.keys) {
                    val (providerCount, providerBikes) = cluster.ofKinds(providerID, kinds)
                    unfilteredCount += providerCount
                    val provider = ScooterProvider.fromRawValue(providerID) ?: continue
                    if (providerCount > 0) unfilteredProviders += provider
                    providers[provider] = (providers[provider] ?: 0) + providerCount
                    if (providerBikes > 0) bikes[provider] = (bikes[provider] ?: 0) + providerBikes
                }
            }
        }
        // Before the counts, whose collectors read them (availableProviders).
        unfilteredVisibleCount = unfilteredCount
        unfilteredVisibleProviders = unfilteredProviders
        // Every bike passes the range minimum, so all of them are counted.
        unfilteredScootersInView = unfilteredCount > bikes.values.sum()
        _visibleScooterCount.value = count
        _visibleProviderCounts.value = providers
        _visibleBikeProviderCounts.value = bikes

        val lastSeen = ScooterFiltering.visibleSummary(
            vehicles = lastSeenVehicles.value,
            viewport = viewport.value,
            minimumRange = minimumRange.value,
            batteryRanges = batteryRanges.value,
            enabledProviders = enabledProviders.value,
            kinds = kinds,
            enabledBikeProviders = enabledBikeProviders.value,
        )
        var lastSeenCount = lastSeen.count
        val lastSeenProviders = lastSeen.providerCounts.toMutableMap()
        val lastSeenBikes = lastSeen.bikeProviderCounts.toMutableMap()
        if (responseMetadata.value?.mode == "clusters") {
            for (cluster in shownLastSeenClusters) {
                if (!viewport.value.contains(cluster.latitude, cluster.longitude)) continue
                lastSeenCount += cluster.filtered(enabledProviders.value, enabledBikeProviders.value, kinds)?.count ?: 0
                for (providerID in cluster.providers.keys) {
                    val provider = ScooterProvider.fromRawValue(providerID) ?: continue
                    val (providerCount, providerBikes) = cluster.ofKinds(providerID, kinds)
                    lastSeenProviders[provider] = (lastSeenProviders[provider] ?: 0) + providerCount
                    if (providerBikes > 0) lastSeenBikes[provider] = (lastSeenBikes[provider] ?: 0) + providerBikes
                }
            }
        }
        _visibleLastSeenCount.value = lastSeenCount
        _visibleLastSeenProviderCounts.value = lastSeenProviders
        _visibleLastSeenBikeProviderCounts.value = lastSeenBikes
    }

    /** Of [providerID]'s vehicles in the group, those of the kinds shown, and of these its bikes. */
    private fun ScooterCluster.ofKinds(providerID: String, kinds: ScooterVehicleKinds): Pair<Int, Int> {
        val total = providers[providerID] ?: 0
        val bikes = bikes(providerID, kinds)
        val scooters = if (kinds.includesScooters) total - bikes else 0
        val shownBikes = if (kinds.includesBikes) bikes else 0
        return (scooters + shownBikes) to shownBikes
    }

    internal val representedVehicleCount: Int
        get() = vehicles.value.size + clusters.value.sumOf { it.count }

    /**
     * A station's card closes as a bay's does: out of view, further out than its sign, its provider switched off, or
     * with scooters alone; the station walked to stays.
     */
    internal fun clearStationIfHidden() {
        val selectedStationID = selectedStationID.value
        if (selectedStationID != null && mapStations.none { it.id == selectedStationID }) {
            setSelectedStationID(null)
        }
    }

    private fun clearSelectionIfHidden() {
        val selectedParkingID = selectedParkingID.value
        if (selectedParkingID != null && mapParking.none { it.id == selectedParkingID }) {
            setSelectedParkingID(null)
        }
        clearStationIfHidden()

        // The scooter walked to stays selected wherever the map goes.
        val selectedScooter = selectedScooter ?: return
        if (walk.value?.heldScooter?.id == selectedScooter.id) return
        val remainsVisible = viewport.value.contains(selectedScooter.latitude, selectedScooter.longitude) &&
            passesMinimums(selectedScooter) &&
            (allProvidersSelected || ScooterFiltering.ProviderFilter(enabledProviders.value, enabledBikeProviders.value).passes(selectedScooter))

        if (!remainsVisible) {
            setSelectedScooterID(null)
        }
    }

    private fun scheduleFetch(bounds: GeoBounds, zoom: Int, debounce: Boolean) {
        fetchTask?.cancel()
        refreshTimerTask?.cancel()
        refreshTimerTask = null

        fetchRequests += 1
        val requestID = fetchRequests
        val fetchOrigin = userLocation.value ?: startCenter
        val requestMinimumRange = requestedMinimumRange(zoom)
        val requestKinds = vehicleKinds.value
        activeRequestID = requestID
        pendingQueryBounds = bounds
        pendingQueryZoom = zoom
        pendingQueryMinimumRange = requestMinimumRange
        pendingQueryKinds = requestKinds
        val wait = maxOf(if (debounce) 180.milliseconds else Duration.ZERO, refusalWait)
        fetchTask = scope.launch {
            try {
                if (wait > Duration.ZERO) delay(wait)
                if (!isActive) return@launch
                _isLoading.value = true
                asksAgainIfItFails = false

                val response = try {
                    api.scooters(
                        bounds = bounds,
                        zoom = zoom,
                        minimumRange = requestMinimumRange,
                        kinds = requestKinds,
                    )
                } catch (_: CancellationException) {
                    return@launch
                } catch (error: Exception) {
                    if (activeRequestID != requestID) return@launch
                    // Retries repeat every few seconds; report a failure once, when it starts.
                    if (loadIssue.value == null) {
                        analytics?.track("data_error", result = "request_failed")
                    }
                    lastAttemptAt = clock()
                    noteRefusal(error)
                    // Asked again quietly while the server is down, when the Worker says.
                    val maintenance = (error as? ScooterAPIError)?.maintenance
                    _maintenance.value = maintenance
                    followUpGap = maintenance?.let(refreshPolicy::maintenanceGap)
                        ?: if (asksAgainIfItFails && takeNetworkAsk()) refreshPolicy.minimumFollowUp else null
                    handleLoadFailure(ScooterLoadFailure(error))
                    reviewAfterLoad()
                    return@launch
                }
                if (!isActive || activeRequestID != requestID) return@launch
                // The backend preserves recent successful feeds independently. Accept healthy cities even when
                // another operator is unavailable. A response is shown whatever its own timestamps say.
                val receivedAt = clock()
                // The card's scooter as it was, unless a walk holds it (followWalkTarget), and the ids listed before.
                val cardScooter = selectedScooter?.takeUnless { scooter ->
                    walk.value?.let { it.holdsCard && it.target == ScooterWalkTarget.Scooter(scooter) } == true
                }
                val previousIDs = if (cardScooter == null && walk.value == null) emptySet() else vehiclesByID.keys.toSet()
                val generatedAt = apiDate(response.meta?.generatedAt, clockOffset = response.clockOffset)
                val observedAt = minOf(generatedAt ?: receivedAt, receivedAt)
                _vehicles.value = response.vehicles
                _clusters.value = response.clusters
                _lastSeenVehicles.value = response.lastSeenVehicles
                _lastSeenClusters.value = response.lastSeenClusters
                _parking.value = response.parking
                _stations.value = response.stations
                staleProviders = staleProviderTimes(response, receivedAt = receivedAt)
                _responseMetadata.value = response.meta
                _batteryRanges.value = response.batteryRanges
                queryBounds = bounds
                queryZoom = zoom
                queryMinimumRange = requestMinimumRange
                queryKinds = requestKinds
                followWalkTarget(response.meta, loadedFor = bounds, previousIDs = previousIDs, kinds = requestKinds)
                if (cardScooter != null) followCardScooter(cardScooter, previousIDs = previousIDs)
                // Only from an answer that lists the card's scooter under its own id, live or faded, is every other id
                // near it another scooter: one that doesn't (groups, cut short, or faded under the id of a read the walk
                // missed) may list it under a new id, which would stand as a neighbour on its own spot and keep the walk
                // from ever following it there (the iPhone's a0848d8e).
                selectedScooter?.let { card ->
                    val listed = response.vehicles + response.lastSeenVehicles
                    if (listed.any { it.id == card.id }) neighbours.note(card, seen = listed)
                }
                rebuildMapScooters()
                rebuildMapClusters()
                rebuildMapLastSeen()
                rebuildVisibleCounts()
                // With Both, an app is on for the kinds it has here, those in view among them (shownProviders).
                if (_vehicleKinds.value == ScooterVehicleKinds.Both) rebuildMapZones()
                distanceOrigin = fetchOrigin
                _lastUpdated.value = observedAt
                _lastSeenProviders.value = lastSeenStatuses(response, receivedAt = receivedAt)
                lastSuccessAt = receivedAt
                lastAttemptAt = receivedAt
                refusals = 0
                // The server is collecting feeds of this answer again: ask again when it says (followUpMs), at
                // once while a quick feed is on its way. A server that does not say is asked once more soon, but
                // only once in a row, unless scooters stand where they were last seen, which its sweeps replace.
                val query = ScooterFollowUpQuery(
                    bounds = bounds,
                    zoom = zoom,
                    minimumRange = requestMinimumRange,
                    kinds = requestKinds,
                )
                val refreshing = response.meta?.refreshing == true
                val filling = response.lastSeenVehicles.isNotEmpty() || response.lastSeenClusters.isNotEmpty()
                // Kept scooters while the server is down: asked again when the Worker says.
                _maintenance.value = response.maintenance
                followUpGap = response.maintenance?.let(refreshPolicy::maintenanceGap)
                    ?: refreshPolicy.askedFollowUp(response.meta)
                    ?: if (refreshing && (filling || followedUpQuery != query)) refreshPolicy.followUpGap else null
                followedUpQuery = if (refreshing) query else null
                // Back after loads that failed, each of which asked again for zones lost with them: those come back
                // with these scooters, however long the phone was offline (askAgainForFailedZones).
                val recovered = loadIssue.value != null
                _loadIssue.value = null
                if (recovered) {
                    failedZoneAsksMade = 0
                    askAgainForFailedZones()
                }
                scheduleDataExpiry(response.meta, receivedAt = receivedAt, clockOffset = response.clockOffset)
                expireParkingIfNeeded()
                clearSelectionIfHidden()
                learnBrandsOf(response, receivedAt = receivedAt)
                noteBikesAlone()
                reviewAfterLoad()
            } finally {
                if (activeRequestID == requestID) clearPendingFetch()
            }
        }
    }

    private fun handleLoadFailure(failure: ScooterLoadFailure) {
        val lastUpdated = lastUpdated.value
        if (lastUpdated == null) {
            _loadIssue.value = ScooterLoadIssue.FirstLoadFailed(failure)
            return
        }
        val loadIssue = loadIssue.value
        if (loadIssue is ScooterLoadIssue.OutOfDate) {
            _loadIssue.value = ScooterLoadIssue.OutOfDate(failure, lastUpdate = loadIssue.lastUpdate)
            return
        }
        val vehiclesExpireAt = vehiclesExpireAt
        if (vehiclesExpireAt == null || clock() < vehiclesExpireAt) {
            // The data on the map is still valid and stays exactly as it is.
            _loadIssue.value = ScooterLoadIssue.RefreshFailed(failure, showing = lastUpdated)
            return
        }

        // Only now is the data both expired and impossible to renew. The stations count the bikes cleared.
        _stations.value = emptyList()
        setVehicles(emptyList())
        setClusters(emptyList())
        setLastSeenVehicles(emptyList())
        setLastSeenClusters(emptyList())
        _lastSeenProviders.value = emptyMap()
        staleProviders = null
        // The figures were those of the scooters cleared (the iPhone's ScooterMapModel since 6fe33d6d).
        _batteryRanges.value = emptyMap()
        setSelectedScooterID(null)
        setSelectedParkingID(null)
        setSelectedStationID(null)
        queryBounds = null
        _loadIssue.value = ScooterLoadIssue.OutOfDate(failure, lastUpdate = lastUpdated)
    }

    private fun clearPendingFetch() {
        _isLoading.value = false
        activeRequestID = null
        pendingQueryBounds = null
        pendingQueryZoom = null
        pendingQueryMinimumRange = null
        pendingQueryKinds = null
        fetchTask = null
        scheduleAutomaticRefresh()
    }

    private fun cancelPendingFetch() {
        fetchTask?.cancel()
        clearPendingFetch()
    }

    /**
     * The server's times are moved onto this device's clock first: a clock that is minutes fast would
     * otherwise find every response expired on arrival.
     */
    private fun scheduleDataExpiry(meta: ScooterResponseMetadata?, receivedAt: Instant, clockOffset: Double) {
        val observedAt = minOf(receivedAt, apiDate(meta?.generatedAt, clockOffset) ?: receivedAt)
        val maximumAge = if (meta?.overview == true) 3.0 * 3600 else 900.0
        // Scooters past this moment are only cleared once a refresh has failed.
        vehiclesExpireAt = minOf(apiDate(meta?.expiresAt, clockOffset) ?: distantFuture, observedAt.addingTimeInterval(maximumAge))
        val parkingExpireAt = minOf(apiDate(meta?.parkingExpiresAt, clockOffset) ?: distantFuture, receivedAt.addingTimeInterval(300.0))
        this.parkingExpireAt = parkingExpireAt

        parkingExpiryTask?.cancel()
        val wait = max(0.0, parkingExpireAt.timeIntervalSince(receivedAt))
        parkingExpiryTask = scope.launch {
            delay(wait.seconds)
            expireParkingIfNeeded()
        }
    }

    /** Parking bays expire on their own schedule, whatever happens to the scooters. */
    fun expireParkingIfNeeded() {
        val parkingExpireAt = parkingExpireAt ?: return
        if (clock() < parkingExpireAt) return
        this.parkingExpireAt = null
        _parking.value = emptyList()
        clearSelectionIfHidden()
    }

    private fun fetchIfNeeded(targetViewport: GeoBounds, zoom: Int? = null, debounce: Boolean = false) {
        val targetZoom = zoom ?: viewportZoom.value
        if (queryCovers(targetViewport, zoom = targetZoom, pending = false)) {
            if (fetchTask != null && !queryCovers(targetViewport, zoom = targetZoom, pending = true)) {
                cancelPendingFetch()
            }
            return
        }
        if (queryCovers(targetViewport, zoom = targetZoom, pending = true)) return
        scheduleFetch(targetViewport.expanded(by = 0.25), zoom = targetZoom, debounce = debounce)
    }

    internal fun queryCovers(targetViewport: GeoBounds, zoom: Int, pending: Boolean): Boolean {
        val bounds = if (pending) pendingQueryBounds else queryBounds
        val storedZoom = if (pending) pendingQueryZoom else queryZoom
        val storedMinimumRange = if (pending) pendingQueryMinimumRange else queryMinimumRange
        val storedKinds = if (pending) pendingQueryKinds else queryKinds
        if (bounds?.contains(targetViewport) != true || storedZoom == null ||
            !ScooterClusteringPolicy.representationsMatch(storedZoom, zoom)
        ) {
            return false
        }

        return storedKinds == vehicleKinds.value && storedMinimumRange == requestedMinimumRange(zoom)
    }

    /**
     * The minimum range a request at the zoom asks the server for: grouped, the scooters are filtered there; one by one,
     * here. Bikes alone have no range to be judged by, and none is sent (docs/bikes-beta.md).
     */
    private fun requestedMinimumRange(zoom: Int): Int =
        if (ScooterClusteringPolicy.shouldCluster(zoom) && vehicleKinds.value.includesScooters) minimumRange.value else 0

    private val isLocationAuthorized: Boolean get() = locationManager.authorizationStatus.isAuthorized

    private fun requestLocationAccess() {
        // A new attempt brings a dismissed card back and retires the last "not found", or "not precise".
        setLocationIssueDismissed(false)
        if (locationProblem == ScooterLocationIssue.NotFound || locationProblem == ScooterLocationIssue.Imprecise) {
            setLocationProblem(null)
        }
        placeChoicesAtLocate = placeChoices

        when (locationManager.authorizationStatus) {
            ScooterAuthorizationStatus.NotDetermined -> {
                setLocationProblem(null)
                _isLocating.value = true
                // The wait for a fix starts with the answer to the prompt, however long that takes: the
                // authorization callback begins it.
                locationManager.requestWhenInUseAuthorization()
            }
            ScooterAuthorizationStatus.AuthorizedAlways, ScooterAuthorizationStatus.AuthorizedWhenInUse -> {
                setLocationProblem(null)
                _isLocating.value = true
                locationManager.startUpdatingLocation()
                startHeadingUpdates()
                if (userLocation.value == null) {
                    beginLocationTimeout()
                }
            }
            ScooterAuthorizationStatus.Denied -> {
                setLocationProblem(ScooterLocationIssue.Denied)
                _isLocating.value = false
                finishLocationAttemptWithoutFix()
            }
            ScooterAuthorizationStatus.Restricted -> {
                setLocationProblem(ScooterLocationIssue.Restricted)
                _isLocating.value = false
                finishLocationAttemptWithoutFix()
            }
        }
    }

    /** The location service's authorization changed, or is reported: `locationManager.authorizationStatus` says what it is. */
    fun authorizationChanged() {
        val status = locationManager.authorizationStatus
        val statusChanged = status != knownAuthorizationStatus
        knownAuthorizationStatus = status
        if (!status.isAuthorized) {
            stopHeadingUpdates()
        }
        if (status == ScooterAuthorizationStatus.Denied || status == ScooterAuthorizationStatus.Restricted) forgetUserLocation()
        // The location service can deliver the current authorization state as soon as it is listened to. Wait
        // until the app has actually requested a location so that setting up cannot unexpectedly recentre
        // the map.
        if (!hasStarted && !isLocating.value) return

        when (status) {
            ScooterAuthorizationStatus.AuthorizedAlways, ScooterAuthorizationStatus.AuthorizedWhenInUse -> {
                setLocationProblem(null)
                locationManager.startUpdatingLocation()
                startHeadingUpdates()
                // With a position already in hand there is nothing to wait for.
                if (userLocation.value == null) {
                    _isLocating.value = true
                    beginLocationTimeout()
                }
            }
            ScooterAuthorizationStatus.Denied, ScooterAuthorizationStatus.Restricted -> {
                // The same goes for the location card: a refusal that was already known, with no request
                // pending, answers nothing the user just did.
                if (!statusChanged && !isLocating.value) return
                setLocationProblem(
                    if (status == ScooterAuthorizationStatus.Denied) ScooterLocationIssue.Denied else ScooterLocationIssue.Restricted,
                )
                _isLocating.value = false
                finishLocationAttemptWithoutFix()
            }
            ScooterAuthorizationStatus.NotDetermined -> setLocationProblem(null)
        }
    }

    /** The location service reported positions, oldest first. */
    fun locationsUpdated(locations: List<ScooterLocationFix>) {
        val location = ScooterLocationPolicy.bestCandidate(locations) ?: return

        if (bestLocationCandidate?.let { location.horizontalAccuracy < it.horizontalAccuracy } ?: true) {
            bestLocationCandidate = location
        }

        if (location.horizontalAccuracy > ScooterLocationPolicy.preferredAccuracy) return
        acceptLocation(location)
    }

    /** The compass reported which way the phone points. */
    fun headingUpdated(heading: ScooterHeadingReading) {
        if (!isTrackingHeading) return
        if (abs(heading.timestamp.timeIntervalSince(Instant.now())) > 10) {
            _userHeading.value = null
            return
        }
        _userHeading.value = ScooterUserHeading(
            trueHeading = heading.trueHeading,
            magneticHeading = heading.magneticHeading,
            accuracy = heading.headingAccuracy,
        )
    }

    private fun acceptLocation(location: ScooterLocationFix) {
        locationTimeoutTask?.cancel()
        locationTimeoutTask = null
        bestLocationCandidate = null

        val nextLocation = location.coordinate
        val hadLocation = userLocation.value != null
        if (!hadLocation) analytics?.track("location_result", result = "success")
        _locationAccuracy.value = location.horizontalAccuracy
        setUserLocation(nextLocation)
        _isLocating.value = false
        setLocationProblem(null)
        if (!hasLocatedOnce.value) {
            _hasLocatedOnce.value = true
            defaults.set(true, forKey = HAS_LOCATED_ONCE_KEY)
        }

        // A place chosen while the fix was on its way is the later wish, however late the fix is: the map stays
        // there and the place stays the origin. So is a move of the map by hand (mapMovedByHand): the map stays
        // where the rider took it.
        val keepsMap = keepsMapOnFirstFix || placeChoices != placeChoicesAtLocate
        keepsMapOnFirstFix = false
        if (!hadLocation && keepsMap) {
            // Also when a card asked: the walking time appears and the map stays put.
            distanceOrigin = nextLocation
        } else if (!hadLocation) {
            distanceOrigin = nextLocation
            focusAndLoad(nextLocation)
        } else if (distance(distanceOrigin, nextLocation) >= max(75.0, location.horizontalAccuracy)) {
            distanceOrigin = nextLocation
        }
    }

    private fun requestUserFocus(point: GeoPoint) {
        focusToken += 1
        _focusRequest.value = MapFocusRequest(
            point = point,
            token = focusToken,
            latitudinalMeters = userFocusMeters,
            longitudinalMeters = userFocusMeters,
        )
    }

    /** The location service could not locate the phone. */
    fun locationFailed(error: ScooterLocationError) {
        if (error == ScooterLocationError.Denied) {
            forgetUserLocation()
            when (locationManager.authorizationStatus) {
                ScooterAuthorizationStatus.Denied -> setLocationProblem(ScooterLocationIssue.Denied)
                ScooterAuthorizationStatus.Restricted -> setLocationProblem(ScooterLocationIssue.Restricted)
                else -> {}
            }
        }
        // The location service keeps trying after "location unknown"; the timeout decides.
        if (error == ScooterLocationError.LocationUnknown && locationTimeoutTask != null) return
        _isLocating.value = false
        finishLocationAttemptWithoutFix()
    }

    /**
     * Location taken back in Settings or turned off for the whole phone, or refused by the location service: where
     * the rider was goes with it, so that nothing goes on using it, a walk from there, the next Directions or the
     * scooters asked for around it, until location is allowed again. A searched place stays, and its walk with it.
     */
    private fun forgetUserLocation() {
        bestLocationCandidate = null
        _locationAccuracy.value = 0.0
        distanceOrigin = startCenter
        setUserLocation(null)
    }

    private fun beginLocationTimeout() {
        locationTimeoutTask?.cancel()
        val timeout = locationTimeout
        locationTimeoutTask = scope.launch {
            delay(timeout)

            val bestLocationCandidate = bestLocationCandidate
            if (bestLocationCandidate != null) {
                acceptLocation(bestLocationCandidate)
            } else {
                _isLocating.value = false
                finishLocationAttemptWithoutFix()
            }
        }
    }

    private fun finishLocationAttemptWithoutFix() {
        // Allowed, and still no position in time: with the approximate location alone, no other attempt finds one.
        if (locationProblem == null && userLocation.value == null && isLocationAuthorized) {
            setLocationProblem(
                if (locationManager.isApproximateOnly) ScooterLocationIssue.Imprecise else ScooterLocationIssue.NotFound,
            )
        }
        analytics?.track("location_result", result = if (locationProblem == ScooterLocationIssue.Denied) "denied" else "unavailable")
        keepsMapOnFirstFix = false
        val walk = walk.value
        if (walk != null && walk.phase == ScooterWalkPhase.Locating) {
            setWalk(walk.copy(phase = ScooterWalkPhase.Failed(ScooterWalkFailure.NoLocation)))
            announceWalk(ScooterWalkNote.NoLocation.text)
        }
        locationTimeoutTask?.cancel()
        locationTimeoutTask = null
        bestLocationCandidate = null
        fetchIfNeeded(viewport.value)
    }

    private fun persistRidePasses() {
        val storedPasses = ridePasses.value.mapKeys { (provider, _) -> provider.rawValue }
        val encodedPasses = try {
            ScooterAPIJson.encodeToString(ridePassesSerializer, storedPasses)
        } catch (_: Exception) {
            return
        }
        defaults.set(encodedPasses.encodeToByteArray(), forKey = RIDE_PASSES_KEY)
    }

    companion object {
        val switzerlandCenter: GeoPoint get() = ScooterMapStart.switzerlandCenter

        /** Where the app's map opens: the covered city nearest the phone's time zone (ScooterStartPlace). */
        val start: ScooterMapStart by lazy { ScooterStartPlace.start(forTimeZone = TimeZone.getDefault().id) }

        /** Locating shows about 350 m across, like zoom 17 on the web. */
        const val userFocusMeters: Double = 350.0
        private const val USER_FOCUS_ZOOM = 17

        const val searchNearMinimumZoom: Double = 10.0

        /**
         * The location service reports a move of this many metres. While the rider walks a route, of a few
         * metres: the trail behind them goes as they walk.
         */
        internal const val DISTANCE_FILTER: Double = 20.0
        internal const val WALKING_DISTANCE_FILTER: Double = 5.0

        /** Coalesces the moves of one gesture, as the web does. */
        val zoneDebounce: Duration = 250.milliseconds

        /** While some feeds' zones are still being read, the same area is asked for again this much later, a few times. */
        val zonePendingRetry: Duration = 3.seconds
        const val zonePendingRetries: Int = 3

        /**
         * The refreshes of the scooters that ask again for an area's zones that could not be had, as the web asks for an
         * unreadable feed's three more times; then they are asked for when the map comes to the area anew.
         */
        const val failedZoneAsks: Int = 3

        /** The server lets an answer be kept five minutes, in seconds. */
        const val zoneAnswerLifetime: Double = 300.0
        internal const val RECENT_ZONE_ANSWER_LIMIT = 8

        /** Where the builds with a battery filter kept its minimum. */
        private const val LEGACY_MINIMUM_BATTERY_KEY = "minimum-battery"
        private const val MINIMUM_RANGE_KEY = "minimum-range"
        internal const val VEHICLE_KINDS_KEY = "vehicles"
        private const val UNITS_KEY = "units"
        private const val MAP_STYLE_KEY = "apple-map-style"
        private const val SHOWS_ZONES_KEY = "map-zones"
        private const val SHOWS_PARKING_KEY = "map-parking"
        private const val APPEARANCE_KEY = "appearance"
        private const val DISABLED_PROVIDERS_KEY = "disabled-providers"
        /** The providers whose bikes are off, apart from their scooters, since Desk [552] (5 December 2026). */
        internal const val DISABLED_BIKE_PROVIDERS_KEY = "disabled-bike-providers"
        /** The provider on where it is the only one, kept beside those turned off since 10 November 2026. */
        private const val ONLY_PROVIDER_KEY = "only-provider"
        /** The provider whose bikes are on where one's alone are, kept beside those off since the version after 1.5.20. */
        private const val ONLY_BIKE_PROVIDER_KEY = "only-bike-provider"
        /** True once the bikes' list of a build before only-bike-provider was read for the choice it was kept with. */
        private const val BIKE_PROVIDERS_CHECKED_KEY = "disabled-bike-providers-checked"
        /** True once the providers turned off were read against those of the builds before only-provider. */
        private const val ONE_APP_CHECKED_KEY = "providers-one-app-checked"

        /**
         * The 40 providers every build knew from the first on Play to 10 (1.5.0, 14 November 2026), frozen: the builds
         * before only-provider (to 7) kept a rider's one app as all of these but it turned off. A later catalog adds
         * others, which those lists leave out.
         */
        internal val PROVIDERS_TO_BUILD_10: Set<String> = setOf(
            "alpaca", "beam", "beryl", "binbin", "bird", "bolt", "bolt_hopp", "dart", "deer", "dott", "elerent", "flamingo",
            "gcoo", "hopp", "hoppy", "jet", "jolt", "kickgoing", "lime", "luup", "lyft", "move", "naolib", "pony",
            "publibike", "qick", "ride_mobility", "ridemovi", "ryde", "saham", "spin", "swing", "veo", "voi", "whoosh",
            "xingxing", "yoio", "zelectra", "zeus", "zippy",
        )

        /**
         * A rider of a build before only-provider who kept one app alone keeps it the only one, those added since
         * staying off (Desk card 350, item 4): where no only-provider is kept and the providers turned off leave one
         * of [earlier] alone on, that one is kept as it. Read against [earlier], not this build's catalog, so that an
         * update that also adds a provider finds the one app (review of 14 November 2026, S6; Desk [373]); and once,
         * at the first launch of a build with it, so that a later rider's list, which leaves out a provider added
         * since that they turned on beside it, is not cut back to one app.
         */
        private fun keepOneAppOfEarlierBuilds(defaults: ScooterDefaults, earlier: Set<String>) {
            if (defaults.bool(forKey = ONE_APP_CHECKED_KEY)) return
            defaults.set(true, forKey = ONE_APP_CHECKED_KEY)
            if (defaults.string(forKey = ONLY_PROVIDER_KEY) != null) return
            val off = defaults.stringArray(forKey = DISABLED_PROVIDERS_KEY) ?: return
            val only = (earlier - off.toSet()).singleOrNull()?.let { ScooterProvider.fromRawValue(it) } ?: return
            defaults.set(only.rawValue, forKey = ONLY_PROVIDER_KEY)
        }

        /**
         * The bikes' list of a build before only-bike-provider, read for the choice it was kept with ([providersChosen]),
         * and what is then on kept: once, at the first launch of a build with it, after [keepOneAppOfEarlierBuilds], so
         * that a list kept since, which leaves out a provider turned on beside one, is not cut back to that one.
         */
        private fun readBikeChoiceOfEarlierBuilds(defaults: ScooterDefaults) {
            if (defaults.bool(forKey = BIKE_PROVIDERS_CHECKED_KEY)) return
            defaults.set(true, forKey = BIKE_PROVIDERS_CHECKED_KEY)
            if (defaults.string(forKey = ONLY_BIKE_PROVIDER_KEY) != null) return
            val off = defaults.stringArray(forKey = DISABLED_BIKE_PROVIDERS_KEY) ?: return
            val chosen = providersChosen(
                bikesOff = off.toSet(),
                scootersOff = defaults.stringArray(forKey = DISABLED_PROVIDERS_KEY).orEmpty().toSet(),
                onlyScooters = defaults.string(forKey = ONLY_PROVIDER_KEY),
                catalog = ScooterProvider.entries.map { it.rawValue }.toSet(),
            )
            fun providers(of: Set<String>) = of.mapNotNull { ScooterProvider.fromRawValue(it) }.toSet()
            chosen?.scooters?.let {
                saveProviders(defaults, providers(it), disabledKey = DISABLED_PROVIDERS_KEY, onlyKey = ONLY_PROVIDER_KEY)
            }
            val bikes = chosen?.let { providers(it.bikes) } ?: savedBikeProviders(defaults).orEmpty()
            // As it was kept, only one app's bikes alone are kept anew, as the only ones from now on.
            if (chosen != null || bikes.size == 1) {
                saveProviders(defaults, bikes, disabledKey = DISABLED_BIKE_PROVIDERS_KEY, onlyKey = ONLY_BIKE_PROVIDER_KEY)
            }
        }

        /**
         * Keeps the providers turned off, as the iPhone does since 17118b3b: one a later catalog adds shows. And the one
         * on, where one alone is: a rider with one app keeps one app, those a later catalog adds staying off (Desk card
         * 350, item 4; the website's scooters-provider-only and scooters-bike-provider-only).
         */
        private fun saveProviders(defaults: ScooterDefaults, on: Set<ScooterProvider>, disabledKey: String, onlyKey: String) {
            defaults.set((ScooterProvider.entries - on).map { it.rawValue }.sorted(), forKey = disabledKey)
            val only = on.singleOrNull()
            if (only != null) defaults.set(only.rawValue, forKey = onlyKey) else defaults.removeObject(forKey = onlyKey)
        }
        private const val RIDE_ESTIMATE_MINUTES_KEY = "ride-estimate-minutes-v1"
        private const val RIDE_PASSES_KEY = "provider-ride-passes-v1"
        private const val HAS_LOCATED_ONCE_KEY = "has-located-once"

        /** Date.distantFuture: the first day of the year 4001. */
        private val distantFuture: Instant = Instant.ofEpochSecond(64_092_211_200)

        private val ridePassesSerializer = MapSerializer(String.serializer(), ProviderRidePass.serializer())

        /**
         * The saved provider choice: every provider but those turned off, of which one this version doesn't know is
         * passed over, as on the iPhone since 17118b3b (ScooterMapModel.swift:478-479; PLAN §0, LOG-288's fix). The
         * iPhone also reads its old list of those turned on, enabled-providers, until the filters next change, turning
         * off only the eight providers of before 11 October 2026 it lacks (:480-487); no Android build that reached a
         * rider wrote that list, so there is none to read here. Where one provider alone was on, and this version knows
         * it, only it is: those added since stay off (Desk card 350, item 4).
         */
        private fun savedProviders(defaults: ScooterDefaults): Set<ScooterProvider>? {
            defaults.string(forKey = ONLY_PROVIDER_KEY)?.let { ScooterProvider.fromRawValue(it) }?.let { return setOf(it) }
            val disabledIDs = defaults.stringArray(forKey = DISABLED_PROVIDERS_KEY) ?: return null
            return ScooterProvider.entries.toSet() - disabledIDs.mapNotNull { ScooterProvider.fromRawValue(it) }.toSet()
        }

        /**
         * The saved choice of bikes: every provider but those whose bikes were turned off, of which one this version
         * doesn't know is passed over; or the one whose bikes alone were on, where this version knows it. Null until
         * either set first changes: the bikes then take the scooters' choice.
         */
        private fun savedBikeProviders(defaults: ScooterDefaults): Set<ScooterProvider>? {
            defaults.string(forKey = ONLY_BIKE_PROVIDER_KEY)?.let { ScooterProvider.fromRawValue(it) }?.let { return setOf(it) }
            val disabledIDs = defaults.stringArray(forKey = DISABLED_BIKE_PROVIDERS_KEY) ?: return null
            return ScooterProvider.entries.toSet() - disabledIDs.mapNotNull { ScooterProvider.fromRawValue(it) }.toSet()
        }

        private fun loadRidePasses(defaults: ScooterDefaults): Map<ScooterProvider, ProviderRidePass> {
            val encodedPasses = defaults.data(forKey = RIDE_PASSES_KEY) ?: return emptyMap()
            val storedPasses = try {
                ScooterAPIJson.decodeFromString(ridePassesSerializer, encodedPasses.decodeToString())
            } catch (_: Exception) {
                return emptyMap()
            }
            return storedPasses.entries.mapNotNull { (providerID, pass) ->
                ScooterProvider.fromRawValue(providerID)?.let { it to pass }
            }.toMap()
        }

        /**
         * Each app's among the faded scooters of an answer (lastSeen.providers), on this device's clock and never later
         * than the answer came. A server that does not say gives the oldest time of them all, and says them all
         * updating while it is refreshing.
         */
        internal fun lastSeenStatuses(response: ScooterResponse, receivedAt: Instant): Map<ScooterProvider, ScooterLastSeenStatus> {
            fun deviceTime(value: String?): Instant? = apiDate(value, clockOffset = response.clockOffset)?.let { minOf(it, receivedAt) }
            response.lastSeenProviders?.let { said ->
                val statuses = LinkedHashMap<ScooterProvider, ScooterLastSeenStatus>()
                for ((providerID, status) in said) {
                    val provider = ScooterProvider.fromRawValue(providerID) ?: continue
                    val seenAt = deviceTime(status.seenAt) ?: continue
                    statuses[provider] = ScooterLastSeenStatus(seenAt = seenAt, updating = status.updating)
                }
                return statuses
            }
            val seenAt = deviceTime(response.meta?.lastSeenAt) ?: return emptyMap()
            val updating = response.meta?.refreshing == true
            val providers = response.lastSeenVehicles.map { it.provider } + response.lastSeenClusters.flatMap { it.providers.keys }
            return providers.mapNotNull(ScooterProvider::fromRawValue).associateWith { ScooterLastSeenStatus(seenAt = seenAt, updating = updating) }
        }

        /**
         * The apps an answer names late (meta.staleProviders), on this device's clock and never later than the answer
         * came; null where it does not name them, empty where it names none. An app this build does not know, which
         * the map counts nowhere, and a time that cannot be read are left out.
         */
        internal fun staleProviderTimes(response: ScooterResponse, receivedAt: Instant): Map<ScooterProvider, Instant>? {
            val named = response.meta?.staleProviders ?: return null
            val times = LinkedHashMap<ScooterProvider, Instant>()
            for ((providerID, value) in named) {
                val provider = ScooterProvider.fromRawValue(providerID) ?: continue
                times[provider] = apiDate(value, clockOffset = response.clockOffset)?.let { minOf(it, receivedAt) } ?: continue
            }
            return times
        }

        /** A time the server wrote, on the clock of this device: `clockOffset` is how far this clock is ahead of the server's. */
        private fun apiDate(value: String?, clockOffset: Double): Instant? {
            value ?: return null
            val date = try {
                OffsetDateTime.parse(value).toInstant()
            } catch (_: DateTimeParseException) {
                return null
            }
            return date.addingTimeInterval(clockOffset)
        }

        /** The country or region in the locale's language, or its code in capitals where it has no name. */
        private fun regionName(code: String, locale: Locale): String {
            val region = try {
                Locale.Builder().setRegion(code).build()
            } catch (_: Exception) {
                return code.uppercase()
            }
            // The JDK answers a region it has no name for with its code.
            return region.getDisplayCountry(locale).takeIf { it.isNotEmpty() && it != region.country } ?: code.uppercase()
        }

        internal fun distance(start: GeoPoint, end: GeoPoint): Double = start.distance(to = end)
    }
}
