package com.plhery.scootradar.app

import android.app.Activity
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import com.plhery.scootradar.BuildConfig
import com.plhery.scootradar.core.api.ScooterAPIClient
import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.map.ScooterHeadingReading
import com.plhery.scootradar.core.map.ScooterLocationError
import com.plhery.scootradar.core.map.ScooterLocationFix
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.model.CityZoneCache
import com.plhery.scootradar.core.model.LiveCatalogUpdater
import com.plhery.scootradar.core.model.RecentPlaceStore
import com.plhery.scootradar.core.model.ScooterDefaults
import com.plhery.scootradar.core.model.ScooterLanguageChoice
import com.plhery.scootradar.core.model.ScooterMapStart
import com.plhery.scootradar.core.model.ScooterScreenshotCamera
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.map.GroundTiles
import com.plhery.scootradar.map.MapCameraMemory
import com.plhery.scootradar.ui.ScreenState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant

/**
 * Holds the map's controller for as long as the screen lives, through a rotation or a resized window, as the
 * iPhone's ScooterMapModel lives with its scene. Observing the activity, it tells the controller when the app
 * comes to the foreground and leaves it, as the scene's phase does on the iPhone. Whether the panel was folded is
 * all it keeps for a screen the system makes again after ending the app's process, as the scene's storage keeps it
 * (X-AD18).
 */
class ScooterMapViewModel(
    container: AppContainer,
    /** The app's defaults, with a debug launch's arguments in front. */
    defaults: ScooterDefaults = container.defaults,
    /** Where the last place chosen in the search is kept between launches. */
    recentPlace: RecentPlaceStore = container.recentPlace,
    languageAtLaunch: ScooterLanguageChoice,
    /** The phone's location service, which the activity lets ask the rider, and the controller hears from. */
    val location: AndroidLocationManager = container.locationManager(),
    /** The app's analytics, which the map also tracks with: a tap on a bay or a cluster. */
    val analytics: ScooterAnalytics = container.analytics,
    /** Where the map's scooters come from: the server, or a test's own answers. */
    private val api: ScooterAPIClient = container.api,
    /** The clock the map reads: the phone's, or a test's. */
    now: () -> Instant = Instant::now,
    /** Where the cities' zones the app downloads are kept. */
    cityZoneCache: CityZoneCache? = container.cityZoneCache,
    /**
     * What asks for the live catalog, from [api], as the screen starts and comes back, and as the map meets a brand the
     * app doesn't know: none in a JVM test's app.
     */
    private val liveCatalog: LiveCatalogUpdater? = container.liveCatalog,
    /** What the screen keeps through the end of the process: `@SceneStorage("panelCollapsed")`. */
    savedState: SavedStateHandle,
) : ViewModel(), DefaultLifecycleObserver {
    // Dispatchers.Main, not viewModelScope's Main.immediate: the controller's work starts after the call that
    // asked for it returns, as a Swift Task does.
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    /** Where the search bar asks for places. */
    val addressSearch = container.addressSearch

    /** Where the map opens, by the phone's time zone. */
    val start: ScooterMapStart = container.start

    /** The camera a recreated activity opens on. */
    val camera = MapCameraMemory()

    /** What the screen has open, which a recreated activity shows as it was. */
    val screen = ScreenState(scope)

    /** Where the ground's tiles are, asked for once for the screen. */
    val groundTiles = GroundTiles.openFreeMap(container.api.client)

    /** A debug build's camera for screenshots, from the launch's ScreenshotCamera extra (MAP-005). */
    val screenshotCamera: ScooterScreenshotCamera.Camera? =
        if (BuildConfig.READS_LAUNCH_ARGUMENTS) ScooterScreenshotCamera.fromLaunchArguments(defaults) else null

    /** A debug or benchmark build's map tour, from the launch's MapTour extra: how many seconds after the map is made (MapTour). */
    val mapTour: Double? =
        if (BuildConfig.READS_LAUNCH_ARGUMENTS) defaults.string(forKey = LaunchArgumentDefaults.MAP_TOUR)?.toDoubleOrNull() else null

    val controller = ScooterMapController(
        api = api,
        locationManager = location,
        defaults = defaults,
        recentPlaceStore = recentPlace,
        scope = scope,
        directions = container.directions,
        openInMaps = container::openInMaps,
        phoneLanguages = container.languages::phoneLanguages,
        languageAtLaunch = languageAtLaunch,
        keepAppLanguages = container.languages::keep,
        analytics = analytics,
        start = container.start,
        debug = BuildConfig.DEBUG,
        cityZoneCache = cityZoneCache,
        learnBrands = { keys -> liveCatalog?.learn(keys, api) },
        now = now,
    )

    init {
        // On the main thread, as CLLocationManager's delegate calls the iPhone's model.
        location.delegate = object : AndroidLocationManager.Delegate {
            override fun authorizationChanged() = controller.authorizationChanged()

            override fun locationsUpdated(locations: List<ScooterLocationFix>) = controller.locationsUpdated(locations)

            override fun headingUpdated(heading: ScooterHeadingReading) = controller.headingUpdated(heading)

            override fun locationFailed(error: ScooterLocationError) = controller.locationFailed(error)
        }
        // The panel opens folded if it was left so, before the screen is drawn: it doesn't fold before the eyes.
        if (savedState.get<Boolean>(PANEL_COLLAPSED) == true) controller.setPanelCollapsed(true)
        scope.launch { controller.isPanelCollapsed.collect { savedState[PANEL_COLLAPSED] = it } }
        scope.launch { container.networkBack.collect { controller.networkCameBack() } }
    }

    private var hasStarted = false

    /**
     * The kinds of vehicle the link that opened the app shows, which the screen applies once it is drawn: the map opens
     * on them rather than on those saved, so vehicles_start says them (MainActivity sets it before the first start).
     */
    var launchVehicleKinds: ScooterVehicleKinds? = null

    /**
     * The activity is being made again for a new configuration: a font size, a language, a density. The iPhone's
     * scene keeps its phase through such a change, so it is neither a leave nor a return.
     */
    private var recreating = false

    /**
     * The screen's first appearance starts the controller; each later one is a return to the foreground. The
     * location service hears of it first, so that the controller finds the permission as the rider left it.
     */
    override fun onStart(owner: LifecycleOwner) {
        if (!hasStarted) {
            hasStarted = true
            location.cameToForeground()
            analytics.track()
            analytics.track("app_open")
            // What the Vehicles control opened on, saved or a link's, once an app start: vehicles_filter counts only
            // its changes, and a rider who chose Bikes keeps them (Desk [552], as the website's vehicles_start).
            analytics.track("vehicles_start", result = (launchVehicleKinds ?: controller.vehicleKinds.value).analyticsResult)
            controller.start()
            liveCatalog?.refreshIfDue(api)
        } else if (recreating) {
            recreating = false
        } else {
            location.cameToForeground()
            analytics.track("app_foreground")
            controller.becameActive()
            liveCatalog?.refreshIfDue(api)
        }
    }

    override fun onStop(owner: LifecycleOwner) {
        if ((owner as? Activity)?.isChangingConfigurations == true) {
            recreating = true
            return
        }
        controller.becameInactive()
        location.leftForeground()
    }

    override fun onCleared() {
        location.close()
        scope.cancel()
    }

    companion object {
        /** The key the panel's fold is kept under, the iPhone's scene storage key. */
        const val PANEL_COLLAPSED = "panelCollapsed"
    }
}
