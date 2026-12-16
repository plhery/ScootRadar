package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bird
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import com.plhery.scootradar.core.model.LiveCatalog
import com.plhery.scootradar.core.model.LiveCatalogFixtures
import com.plhery.scootradar.core.model.LiveCatalogFixtures.TEST_KEY
import com.plhery.scootradar.core.model.LiveCatalogStore
import com.plhery.scootradar.core.model.ScooterResponse
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * A brand the live catalog adds, on the map as one the app was built with (docs/live-catalog.md, "What the apps do"):
 * on in the filters unless the rider kept one app alone, turned off for good when the rider turns it off, and counted
 * as live when its card opens.
 */
class ScooterLiveBrandsTest {
    @get:Rule
    val folder = TemporaryFolder()

    @After
    fun tearDown() {
        LiveCatalog.resetForTesting()
    }

    /** The app launched with the website's file and zzz_test saved, as the first read of the catalog installs it. */
    private fun launch(store: LiveCatalogStore = LiveCatalogStore.standard(folder.root)): ScooterProvider {
        LiveCatalog.resetForTesting()
        assertTrue(LiveCatalog.configure(store))
        return checkNotNull(ScooterProvider.fromRawValue(TEST_KEY))
    }

    private fun saveCopy(store: LiveCatalogStore = LiveCatalogStore.standard(folder.root)) {
        assertTrue(store.write(LiveCatalogStore.Copy(LiveCatalogFixtures.bytes(LiveCatalogFixtures.withTestBrand()), etag = "\"a\"")))
    }

    @Test
    fun aNewBrandIsOnWhateverTheRiderTurnedOffBefore() = runTest {
        saveCopy()
        val zzz = launch()

        val fresh = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        assertTrue(zzz in fresh.enabledProviders.value)
        assertEquals(ScooterProvider.entries.toSet(), fresh.enabledProviders.value)

        // Bird turned off by a build before the brand came: the brand is on.
        val defaults = InMemoryScooterDefaults()
        defaults.set(listOf("bird"), forKey = "disabled-providers")
        val earlier = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        assertEquals(ScooterProvider.entries.toSet() - Bird, earlier.enabledProviders.value)
        assertTrue(zzz in earlier.enabledBikeProviders.value)
    }

    @Test
    fun aRiderWithOneAppKeepsOneApp() = runTest {
        saveCopy()
        val zzz = launch()
        val defaults = InMemoryScooterDefaults()
        defaults.set("lime", forKey = "only-provider")
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        assertEquals(setOf(Lime), model.enabledProviders.value)
        assertFalse(zzz in model.enabledProviders.value)
    }

    @Test
    fun aNewBrandTurnedOffStaysOffAtTheNextLaunch() = runTest {
        saveCopy()
        val zzz = launch()
        val defaults = InMemoryScooterDefaults()
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        model.toggle(zzz)
        assertFalse(zzz in model.enabledProviders.value)
        assertEquals(listOf(TEST_KEY), defaults.stringArray(forKey = "disabled-providers"))

        // The next launch, of this build or of an update: the copy is read again, checked, and the brand stays off.
        val again = launch()
        assertEquals(zzz, again)
        val relaunched = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        assertEquals(ScooterProvider.entries.toSet() - zzz, relaunched.enabledProviders.value)

        // Turned on again, it is on.
        relaunched.toggle(zzz)
        assertTrue(zzz in relaunched.enabledProviders.value)
        assertEquals(emptyList<String>(), defaults.stringArray(forKey = "disabled-providers"))
    }

    @Test
    fun aNewBrandsVehicleIsCountedAndItsCardOpeningCountedAsLive() = runTest {
        saveCopy()
        val zzz = launch()
        val analytics = RecordingAnalytics()
        val live = scooter(id = "zzz-1", provider = TEST_KEY)
        val lime = scooter(id = "lime-1", provider = "lime", latitude = 47.3772)
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(live, lime)))
        val model = makeController(api, analytics = analytics)
        model.setUserLocation(GeoPoint(latitude = 47.3769, longitude = 8.5417))
        model.refresh()
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })

        assertEquals(1, model.visibleProviderCounts.value[zzz])
        model.selectScooter(live.id)
        model.selectScooter(lime.id)
        assertEquals(
            listOf(
                TrackedEvent("vehicle_select", provider = TEST_KEY, kind = "live"),
                TrackedEvent("vehicle_select", provider = "lime"),
            ),
            analytics.events.filter { it.name == "vehicle_select" },
        )
    }
}
