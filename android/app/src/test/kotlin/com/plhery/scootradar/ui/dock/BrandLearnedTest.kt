package com.plhery.scootradar.ui.dock

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.EmptyScooterAPI
import com.plhery.scootradar.FakeLocationManager
import com.plhery.scootradar.RecordingAnalytics
import com.plhery.scootradar.StubScooterAPI
import com.plhery.scootradar.TestControllers
import com.plhery.scootradar.core.api.ScooterAPIClient
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.LiveCatalog
import com.plhery.scootradar.core.model.LiveCatalogDownload
import com.plhery.scootradar.core.model.LiveCatalogStore
import com.plhery.scootradar.core.model.LiveCatalogUpdater
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.offset
import com.plhery.scootradar.scooter
import com.plhery.scootradar.ui.RecordingHaptics
import com.plhery.scootradar.ui.ScooterMapScreen
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.util.Locale

/**
 * A card open on a brand the app doesn't know, put on the map since its catalog was saved (docs/live-catalog.md, "What
 * the apps do with it"): the brand's name and its Open in come to the card as the website's catalog does, without the
 * card being opened again.
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class BrandLearnedTest {
    @get:Rule
    val compose = createComposeRule()

    @get:Rule
    val folder = TemporaryFolder()

    private val controllers = TestControllers()
    private val analytics = RecordingAnalytics()
    private val haptics = RecordingHaptics()
    private val locale = Locale.getDefault()
    private val rider = GeoPoint(latitude = 47.3769, longitude = 8.5417)
    private val place = rider.offset(east = 0, north = 100)

    /** The website's catalog, once it has come. */
    private val websiteAnswers = CompletableDeferred<Unit>()

    @Before
    fun setUp() {
        Locale.setDefault(Locale.US)
        ScooterLanguage.current = ScooterLanguage.En
        forgetTheBrand()
    }

    @After
    fun tearDown() {
        controllers.close()
        ScooterLanguage.current = ScooterLanguage.atLaunch
        Locale.setDefault(locale)
        forgetTheBrand()
    }

    /** All the app's tests share one process, whose catalog keeps a brand it learned: :core's own reset, internal to it. */
    private fun forgetTheBrand() {
        LiveCatalog::class.java.methods.single { it.name.startsWith("resetForTesting") }.invoke(LiveCatalog)
    }

    @Test
    fun aScootersCardTakesTheNameAndTheButtonOfItsBrand() {
        val target = scooter(id = "s1", provider = "zzz_test", latitude = place.latitude, longitude = place.longitude)
        val model = show(ScooterResponse(vehicles = listOf(target)))
        compose.runOnIdle { model.selectScooter(target.id) }
        compose.waitForIdle()
        compose.onNodeWithText("Zzz Test").assertExists()
        compose.onAllNodesWithText("Open in", substring = true).assertCountEquals(0)

        learn(model)
        compose.onNodeWithText("Zed Test").assertExists()
        compose.onNodeWithText("Open in Zed Test").assertExists()
        compose.onAllNodesWithText("Zzz Test", substring = true).assertCountEquals(0)
        assertEquals(target.id, model.selectedScooterID.value)
    }

    @Test
    fun aStationsCardTakesThemToo() {
        val station = ScooterBikeStation(
            id = "zzz:1", provider = "zzz_test", name = "Central", latitude = place.latitude, longitude = place.longitude,
            isVirtual = false, isRenting = true, bikes = 3, ebikes = 0, docks = 5,
        )
        val docked = scooter(id = "b1", provider = "zzz_test", latitude = place.latitude, longitude = place.longitude)
            .copy(vehicleType = "bike", stationID = station.id)
        val model = show(ScooterResponse(vehicles = listOf(docked), stations = listOf(station)))
        compose.runOnIdle { model.selectStation(station.id) }
        compose.waitForIdle()
        compose.onNodeWithText("Zzz Test station").assertExists()
        compose.onAllNodesWithText("Open in", substring = true).assertCountEquals(0)

        learn(model)
        compose.onNodeWithText("Zed Test station").assertExists()
        compose.onNodeWithText("Open in Zed Test").assertExists()
        compose.onAllNodesWithText("Zzz Test", substring = true).assertCountEquals(0)
        assertEquals(station.id, model.selectedStationID.value)
    }

    /**
     * The website's catalog comes, with the brand, which is then on in the filters: the rider chose nothing, so the phone
     * doesn't tick for it, as it did for the card's opening.
     */
    private fun learn(model: ScooterMapController) {
        assertEquals(1, haptics.ticks)
        val on = model.enabledProviders.value
        compose.runOnIdle {
            websiteAnswers.complete(Unit)
            assertTrue(controllers.waitUntil { model.brandsRevision.value == 1 })
        }
        compose.waitForIdle()
        assertEquals(1, (model.enabledProviders.value - on).size)
        assertEquals(1, haptics.ticks)
    }

    /** The screen with the answer on its map, the rider located 100 m from it, close up. */
    private fun show(response: ScooterResponse): ScooterMapController {
        val updater = LiveCatalogUpdater(
            store = LiveCatalogStore(folder.root),
            build = "1",
            scope = CoroutineScope(Dispatchers.Unconfined),
            analytics = { null },
            files = Dispatchers.Unconfined,
        )
        val model = controllers.make(
            StubScooterAPI(response),
            locationManager = FakeLocationManager(),
            learnBrands = { keys ->
                websiteAnswers.await()
                updater.learn(keys, Website)
            },
        )
        model.setVehicleKinds(ScooterVehicleKinds.Both)
        model.setUserLocation(rider)
        model.updateViewport(MapRegion(rider, latitudeDelta = 0.004, longitudeDelta = 0.004), zoom = 18, zoomLevel = 18.0)
        assertTrue(controllers.waitUntil { model.lastUpdated.value != null && !model.isLoading.value })
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                ScooterMapScreen(controller = model, map = {}, analytics = analytics.analytics)
            }
        }
        compose.waitForIdle()
        return model
    }

    /** scootradar.com's catalog as it is in the repository, with the brand. */
    private object Website : ScooterAPIClient by EmptyScooterAPI {
        override suspend fun liveCatalog(etag: String?): LiveCatalogDownload {
            val file = JSONObject(File("../../public/catalog/v1.json").readText())
            file.getJSONArray("providers").put(
                JSONObject(
                    """
                    {"key": "zzz_test", "name": "Zed Test", "initials": "Zt", "color": "#123456",
                     "app": {"link": "https://zzz.example/", "appStoreId": 123, "googlePlayId": "com.example.zzz"},
                     "systemIds": {"prefixes": ["zzz_"]}}
                    """,
                ),
            )
            file.getJSONArray("matcherOrder").put("zzz_test")
            return LiveCatalogDownload(file.toString().encodeToByteArray(), etag = null)
        }
    }
}
