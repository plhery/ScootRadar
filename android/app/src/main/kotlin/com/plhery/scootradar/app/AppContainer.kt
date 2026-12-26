package com.plhery.scootradar.app

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import android.webkit.WebView
import androidx.core.net.toUri
import com.plhery.scootradar.BuildConfig
import com.plhery.scootradar.core.api.AddressSearchAPI
import com.plhery.scootradar.core.api.AddressSearchAPIClient
import com.plhery.scootradar.core.api.AnalyticsIdentityStore
import com.plhery.scootradar.core.api.ScooterAPI
import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.api.ScootRadarWalkingDirections
import com.plhery.scootradar.core.api.mapsURL
import com.plhery.scootradar.core.model.CityZoneCache
import com.plhery.scootradar.core.model.LiveCatalogStore
import com.plhery.scootradar.core.model.LiveCatalogUpdater
import com.plhery.scootradar.core.model.RecentPlaceStore
import com.plhery.scootradar.core.model.ScooterDateFormat
import com.plhery.scootradar.core.model.ScooterDefaults
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterLinks
import com.plhery.scootradar.core.model.ScooterListFormat
import com.plhery.scootradar.core.model.ScooterMapStart
import com.plhery.scootradar.core.model.ScooterMeasureFormat
import com.plhery.scootradar.core.model.ScooterNumberFormat
import com.plhery.scootradar.core.model.ScooterStartPlace
import com.plhery.scootradar.core.model.ScooterWalkTarget
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow

/**
 * What the app's screens share for as long as the app runs: its defaults, the server, the formats :core asks
 * the platform for, and the phone's languages. The Application makes one as it starts.
 */
class AppContainer(
    private val context: Context,
    /** Whether the app asks the website for the live catalog: not in a JVM test's app (TestScooterApplication). */
    asksForLiveCatalog: Boolean = true,
) {
    val defaults: ScooterDefaults =
        SharedPreferencesScooterDefaults(context.getSharedPreferences("ScooterDefaults", Context.MODE_PRIVATE))

    /**
     * The last place chosen in the search, in a file of its own, RecentPlace.xml, so that no backup takes it: the
     * backups take ScooterDefaults.xml and the app's language only (backup_rules.xml, data_extraction_rules.xml).
     * Whether the place has data is read as it was written by this build, by its version code, as versionName is
     * shared by several.
     */
    val recentPlace = RecentPlaceStore(
        SharedPreferencesScooterDefaults(context.getSharedPreferences("RecentPlace", Context.MODE_PRIVATE)),
        build = BuildConfig.VERSION_CODE.toString(),
    )

    /**
     * The install's analytics id, in a file of its own, AnalyticsId.xml, which no backup takes either: a reinstall or a
     * new phone has a new id.
     */
    val analyticsId = AnalyticsIdentityStore(
        SharedPreferencesScooterDefaults(context.getSharedPreferences("AnalyticsId", Context.MODE_PRIVATE)),
    )

    val languages = AppLanguages(context)

    val formats = AndroidFormats(context)

    /** The app's own scope, which outlives every screen: where analytics sends from. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    /** The server, with the pass that proves the app genuine where the store's build has one (StorePass). */
    val api = ScooterAPI(isOffline = ::isOffline, pass = storePassSource(context, scope))

    /**
     * Asks the website for the live catalog as the map shows, at most every 6 hours, and keeps a new copy in
     * filesDir/LiveCatalog for the next launch, which the Application installs as it starts (docs/live-catalog.md). By
     * the build's version code: an update asks at once, as the map does for a brand it meets that the app doesn't know.
     */
    val liveCatalog: LiveCatalogUpdater? = if (asksForLiveCatalog) {
        LiveCatalogUpdater(
            store = LiveCatalogStore.standard(context.filesDir),
            build = BuildConfig.VERSION_CODE.toString(),
            scope = scope,
            analytics = { analytics },
        )
    } else {
        null
    }

    /** That the phone's network reaches the internet again, or is another one, for the map to ask again (watchNetwork). */
    val networkBack = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    val directions = ScootRadarWalkingDirections()

    /**
     * Where the cities' zones the app downloads are kept: cacheDir/CityZones/v1, among the app's caches, which no
     * backup takes and Android may clear when space runs short (LOG-423).
     */
    val cityZoneCache: CityZoneCache by lazy { CityZoneCache.standard(context.cacheDir) }

    /** The server's address search, which the search bar asks for places. */
    val addressSearch: AddressSearchAPIClient by lazy { AddressSearchAPI(client = api.client) }

    /**
     * Whether a debug build was started for the analytics smoke test, as the iPhone app's simulator is with
     * `-analytics-smoke-test`: set from the launch before [analytics] is first read.
     */
    var analyticsSmokeTest = false

    /** "ScootRadar Android" in Umami: the release build sends, a debug build only when started for the smoke test. */
    val analytics: ScooterAnalytics by lazy {
        ScooterAnalytics(
            sends = sendsAnalytics(BuildConfig.BUILD_TYPE, analyticsSmokeTest),
            userAgent = ScooterAnalytics.userAgent(Build.VERSION.RELEASE, chromeMajor()),
            defaults = defaults,
            identity = analyticsId,
            scope = scope,
        )
    }

    /**
     * That the rider refused the app location, in a file of its own, LocationAnswer.xml, which no backup takes: Android
     * takes the permission back with the app, so a reinstall or a new phone is asked, as the iPhone's is.
     */
    private val locationAnswer: ScooterDefaults by lazy {
        SharedPreferencesScooterDefaults(context.getSharedPreferences("LocationAnswer", Context.MODE_PRIVATE)).also {
            AndroidLocationManager.takeRefusal(from = defaults, to = it, isUpdate = ::isUpdate)
        }
    }

    /** Whether the app was updated on this phone since it was installed on it. */
    private fun isUpdate(): Boolean = context.packageManager.getPackageInfo(context.packageName, 0).run { lastUpdateTime > firstInstallTime }

    /** The phone's location service for a screen, which its controller asks and hears from. */
    fun locationManager(): AndroidLocationManager = AndroidLocationManager(context, locationAnswer)

    /** Where the map opens: the covered city nearest the phone's time zone, as this run starts. */
    val start: ScooterMapStart by lazy { ScooterStartPlace.start(forTimeZone = java.util.TimeZone.getDefault().id) }

    /** Sets what :core reads from the platform, before anything is shown. */
    fun setHooks() {
        ScooterNumberFormat.integer = formats::integer
        ScooterNumberFormat.amount = formats::amount
        ScooterNumberFormat.currency = formats::currency
        ScooterMeasureFormat.length = formats::length
        ScooterDateFormat.skeleton = formats::skeleton
        ScooterDateFormat.timeZone = formats::timeZone
        ScooterListFormat.and = formats::and
        ScooterLanguage.launchLocale = { languages.launchLocale }
        ScooterLinks.appVersion = BuildConfig.VERSION_NAME
    }

    /**
     * Ends the server's requests under way as the phone goes offline, by [lost]: a socket of the network Android lost
     * may wait out its 20 seconds, where the iPhone's URLSession ends its requests as offline at once (X-M21). Android
     * tells a default network's callback of its loss only when no other network takes its place, and what it says of
     * the networks within the callback may be out of date, so the loss is enough (review-app-ah 2). A network taking
     * the place of another, as mobile data takes a Wi-Fi's that no longer reaches the internet, is [switched]: the
     * server's connections kept on the one left close. A network that reaches the internet, where there was none or
     * another, is [reached]: the map asks again for what failed ([networkBack]). Called once, as the app starts.
     */
    fun watchNetwork(
        switched: () -> Unit = api::networkChanged,
        reached: () -> Unit = { networkBack.tryEmit(Unit) },
        lost: () -> Unit = api::networkLost,
    ) {
        val connectivity = context.getSystemService(ConnectivityManager::class.java) ?: return
        connectivity.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
            // The network the phone's requests go out on: Android calls a callback on one thread, one call at a time.
            private var current: Network? = null

            /** The network that reached the internet last, that of the app's start among them; null once it no longer does. */
            private var reaching: Network? = connectivity.activeNetwork.takeUnless { isOffline() }

            override fun onAvailable(network: Network) {
                val previous = current
                current = network
                if (previous != null && previous != network) switched()
            }

            // Told right after onAvailable, and again once Android has seen the network reach the internet.
            override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
                val previous = reaching
                reaching = network.takeIf { capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) }
                if (reaching != null && reaching != previous) reached()
            }

            override fun onLost(network: Network) {
                current = null
                reaching = null
                lost()
            }
        })
    }

    /** Whether the phone has no network that reaches the internet just now: none Android has validated. */
    fun isOffline(): Boolean {
        val connectivity = context.getSystemService(ConnectivityManager::class.java) ?: return false
        val capabilities = connectivity.getNetworkCapabilities(connectivity.activeNetwork) ?: return true
        return !capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }

    /** Google Maps with walking directions to the scooter or the bay, in its app or else the browser (X-AD10). */
    fun openInMaps(target: ScooterWalkTarget) {
        val intent = Intent(Intent.ACTION_VIEW, target.mapsURL.toUri()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            context.startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            // Nothing on the phone opens a web address.
        }
    }

    /** The major version of the phone's WebView, which is Chrome's: 0 when it has none. */
    private fun chromeMajor(): Int =
        WebView.getCurrentWebViewPackage()?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0

    companion object {
        /**
         * Whether a build of [buildType] sends analytics: the `release` build type itself, which is the one that goes
         * to Play, or a debug build started for the smoke test. The builds made from release to measure the app and
         * to record its Baseline Profile (benchmarkRelease, nonMinifiedRelease) are not debuggable either, but run
         * on an emulator, whose sessions must count nowhere. The Baseline Profile plugin makes them with
         * `initWith(release)`, so a flag set only on release would follow them; the build type's name does not.
         */
        fun sendsAnalytics(buildType: String, smokeTest: Boolean): Boolean = buildType == "release" || smokeTest
    }
}
