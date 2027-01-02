package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bird
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import com.plhery.scootradar.core.model.LiveCatalog
import com.plhery.scootradar.core.model.LiveCatalogFixtures
import com.plhery.scootradar.core.model.LiveCatalogFixtures.TEST_KEY
import com.plhery.scootradar.core.model.LiveCatalogSnapshot
import com.plhery.scootradar.core.model.LiveCatalogStore
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * A brand the live catalog adds, on the map as one the app was built with (docs/live-catalog.md, "What the apps do"):
 * on in the filters unless the rider kept one app alone, turned off for good when the rider turns it off, and counted
 * as live when its card opens. One the map meets that the catalog in use lacks is taken from the website's at once.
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

    /** The website's catalog as the map asks for a brand's: it answers once told what. */
    private class Website {
        val asked = mutableListOf<Set<String>>()
        private val answer = CompletableDeferred<LiveCatalogSnapshot?>()

        suspend fun learn(keys: Set<String>) {
            asked += keys
            answer.await()?.let { LiveCatalog.add(keys, it) }
        }

        fun answer(catalog: LiveCatalogSnapshot?) = answer.complete(catalog)
    }

    private val zurich = GeoPoint(latitude = 47.3769, longitude = 8.5417)

    private val central = ScooterBikeStation(
        id = "zzz:1",
        provider = TEST_KEY,
        name = "Central",
        latitude = zurich.latitude,
        longitude = zurich.longitude,
        isVirtual = false,
        isRenting = true,
        bikes = 2,
        ebikes = 0,
        docks = 4,
    )

    @Test
    fun aBrandTheMapMeetsIsTakenFromTheWebsiteAtOnce() = runTest {
        LiveCatalog.installForTesting(null)
        val vehicles = listOf(scooter("z1", TEST_KEY), scooter("z2", TEST_KEY), scooter("l1", "lime"))
        val api = StubScooterAPI(ScooterResponse(vehicles = vehicles, stations = listOf(central)))
        val website = Website()
        val model = makeController(api, learnBrands = website::learn)
        model.setUserLocation(zurich)
        model.refresh()
        assertTrue(waitUntil { website.asked.isNotEmpty() && !model.isLoading.value })
        assertEquals(listOf(setOf(TEST_KEY)), website.asked)
        assertEquals(3, model.visibleCount)
        assertEquals(listOf(Lime to 1), model.dockChips.filter { it.count > 0 }.map { it.provider to it.count })
        val bike = model.mapScooters.value.first { it.vehicleID == "z1" }
        assertFalse(bike.opensRental)
        assertFalse(central.opens)
        model.selectScooter(bike.id)

        website.answer(LiveCatalogFixtures.snapshot())
        assertTrue(waitUntil { model.brandsRevision.value == 1 })
        val zzz = checkNotNull(ScooterProvider.fromRawValue(TEST_KEY))
        assertEquals(listOf(zzz to 2, Lime to 1), model.dockChips.filter { it.count > 0 }.map { it.provider to it.count })
        assertEquals(3, model.visibleCount)
        assertEquals(ScooterProvider.entries.toSet(), model.enabledProviders.value)
        assertEquals(ScooterProvider.entries.toSet(), model.enabledBikeProviders.value)
        assertFalse(model.hasActiveFilters)
        assertEquals(bike.id, model.selectedScooterID.value)
        assertEquals("Zed Test", bike.providerName)
        assertTrue(bike.opensRental)
        assertEquals("Zed Test", central.providerName)
        assertTrue(central.opens)

        // Known now, it is asked for no more.
        model.refresh()
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        settle()
        assertEquals(1, website.asked.size)
        assertEquals(1, model.brandsRevision.value)
    }

    @Test
    fun aGroupsBrandIsLearnedToo() = runTest {
        LiveCatalog.installForTesting(null)
        val group = ScooterCluster(
            id = "15:1:1",
            latitude = zurich.latitude,
            longitude = zurich.longitude,
            count = 12,
            providers = mapOf(TEST_KEY to 12),
        )
        val website = Website()
        website.answer(LiveCatalogFixtures.snapshot())
        val response = ScooterResponse(
            vehicles = emptyList(),
            clusters = listOf(group),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), totalVehicles = 12, mode = "clusters", zoom = 15),
        )
        val model = makeController(StubScooterAPI(response), learnBrands = website::learn)
        model.setUserLocation(zurich)
        model.refresh()
        assertTrue(waitUntil { model.brandsRevision.value == 1 })
        val zzz = checkNotNull(ScooterProvider.fromRawValue(TEST_KEY))
        assertEquals(listOf(setOf(TEST_KEY)), website.asked)
        assertEquals(12, model.visibleProviderCounts.value[zzz])
        assertEquals(12, model.visibleCount)
    }

    @Test
    fun aBrandTheWebsiteLacksIsAskedForWithTheNextAnswer() = runTest {
        LiveCatalog.installForTesting(null)
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(scooter("z1", TEST_KEY))))
        val website = Website()
        website.answer(null)
        val model = makeController(api, learnBrands = website::learn)
        model.setUserLocation(zurich)
        model.refresh()
        assertTrue(waitUntil { website.asked.size == 1 && !model.isLoading.value })
        assertEquals(1, model.visibleCount)
        assertEquals(0, model.brandsRevision.value)
        model.refresh()
        assertTrue(waitUntil { website.asked.size == 2 })
        assertNull(ScooterProvider.fromRawValue(TEST_KEY))
        assertEquals(0, model.brandsRevision.value)
    }

    @Test
    fun aBrandTheMapMeetsKeepsTheRidersFilters() = runTest {
        suspend fun model(keep: (InMemoryScooterDefaults) -> Unit): Pair<ScooterMapController, InMemoryScooterDefaults> {
            LiveCatalog.installForTesting(null)
            val defaults = InMemoryScooterDefaults()
            keep(defaults)
            val website = Website()
            website.answer(LiveCatalogFixtures.snapshot())
            val api = StubScooterAPI(ScooterResponse(vehicles = listOf(scooter("z1", TEST_KEY))))
            val model = makeController(api, defaults = defaults, learnBrands = website::learn)
            model.setUserLocation(zurich)
            model.refresh()
            assertTrue(waitUntil { model.brandsRevision.value == 1 })
            return model to defaults
        }

        // Voi off: the brand is on beside it.
        val (filtered, kept) = model { it.set(listOf("voi"), forKey = "disabled-providers") }
        val zzz = checkNotNull(ScooterProvider.fromRawValue(TEST_KEY))
        assertEquals(ScooterProvider.entries.toSet() - Voi, filtered.enabledProviders.value)
        assertEquals(1, filtered.visibleCount)
        assertEquals(listOf("voi"), kept.stringArray(forKey = "disabled-providers"))

        // One app alone stays alone.
        val (alone, aloneKept) = model { it.set("lime", forKey = "only-provider") }
        assertEquals(setOf(Lime), alone.enabledProviders.value)
        assertEquals(0, alone.visibleCount)
        assertEquals("lime", aloneKept.string(forKey = "only-provider"))

        // So do one app's bikes, beside every app's scooters.
        val (bikesAlone, bikesAloneKept) = model { it.set("lime", forKey = "only-bike-provider") }
        assertEquals(setOf(Lime), bikesAlone.enabledBikeProviders.value)
        assertEquals(ScooterProvider.entries.toSet(), bikesAlone.enabledProviders.value)
        assertEquals("lime", bikesAloneKept.string(forKey = "only-bike-provider"))

        // Turned off at an earlier launch that knew it, it stays off.
        val (off, offKept) = model { it.set(listOf(TEST_KEY), forKey = "disabled-providers") }
        assertFalse(zzz in off.enabledProviders.value)
        assertEquals(0, off.visibleCount)
        assertEquals(listOf(TEST_KEY), offKept.stringArray(forKey = "disabled-providers"))
    }
}
