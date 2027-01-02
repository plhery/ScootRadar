package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bird
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Dott
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Publibike
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterCatalog
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterDefaults
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Bikes
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Both
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Scooters
import java.time.Instant
import java.util.Locale
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

// Desk [552], design A (SPEC-552): each app's bikes shown or hidden apart from its scooters, so that a rider can hide
// PubliBike's bikes and keep its scooters. The Filters list the two apart with Both; the map, the counts, the stations,
// the bays and the chips follow.
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterProviderSetsTest {
    private val launchLocale = ScooterLanguage.launchLocale
    private val centre = GeoPoint(47.3769, 8.5417)
    private val zurich = MapRegion(centre, latitudeDelta = 0.002, longitudeDelta = 0.002)
    private val all = ScooterProvider.entries.toSet()

    /** In Zürich: Bolt's scooter, PubliBike's scooter and two bikes, and Lime's bike. */
    private val vehicles = listOf(
        scooter(id = "bolt", provider = "bolt"),
        scooter(id = "pb-scooter", provider = "publibike"),
        bike("pb-ebike", provider = "publibike"),
        bike("pb-bike", provider = "publibike", type = "bike"),
        bike("lime-bike", provider = "lime"),
    )

    @Before
    fun showEnglish() {
        ScooterLanguage.launchLocale = { Locale.US }
        ScooterLanguage.current = ScooterLanguage.En
    }

    @After
    fun showTheLaunchLanguage() {
        ScooterLanguage.current = ScooterLanguage.atLaunch
        ScooterLanguage.launchLocale = launchLocale
    }

    @Test
    fun withoutABikeChoiceSavedTheBikesTakeTheScootersOnesAndAreSavedFromTheFirstChange() = runTest {
        val defaults = InMemoryScooterDefaults()
        // Saved by a build before Desk [552]: Bird off, which hid its scooters and its bikes.
        defaults.set(listOf("bird"), forKey = "disabled-providers")
        val model = idle(defaults)
        assertEquals(all - Bird, model.enabledProviders.value)
        assertEquals(all - Bird, model.enabledBikeProviders.value)
        // Nothing is written until either changes.
        assertNull(defaults.stringArray(forKey = "disabled-bike-providers"))

        // Lime's scooters off: the bikes are saved as they were.
        model.toggle(Lime)
        assertEquals(listOf("bird", "lime"), defaults.stringArray(forKey = "disabled-providers"))
        assertEquals(listOf("bird"), defaults.stringArray(forKey = "disabled-bike-providers"))

        // From then on the two go their own ways: Bird's bikes on, its scooters still off.
        model.setVehicleKinds(Bikes)
        model.toggle(Bird)
        assertEquals(all - Bird - Lime, model.enabledProviders.value)
        assertEquals(all, model.enabledBikeProviders.value)
        assertEquals(emptyList<String>(), defaults.stringArray(forKey = "disabled-bike-providers"))
        val restored = idle(defaults)
        assertEquals(all - Bird - Lime, restored.enabledProviders.value)
        assertEquals(all, restored.enabledBikeProviders.value)
    }

    @Test
    fun theBikesTurnedOffAreKeptSoAnAppAddedLaterHasItsBikesOn() = runTest {
        val defaults = InMemoryScooterDefaults()
        // Saved before Voi came, and with an app since dropped.
        defaults.set(listOf("dott", "gone-since"), forKey = "disabled-bike-providers")
        defaults.set(listOf("lime"), forKey = "disabled-providers")
        val model = idle(defaults)
        assertEquals(all - Dott, model.enabledBikeProviders.value)
        assertEquals(all - Lime, model.enabledProviders.value)

        // Two apps' bikes: one added later comes on beside them.
        model.setVehicleKinds(Bikes)
        model.showProviders(setOf(Dott, Lime))
        assertEquals(setOf(Dott, Lime), model.enabledBikeProviders.value)
        assertEquals(all - Lime, model.enabledProviders.value)
        val disabled = defaults.stringArray(forKey = "disabled-bike-providers").orEmpty()
        defaults.set(disabled - "voi", forKey = "disabled-bike-providers")
        assertEquals(setOf(Dott, Lime, Voi), idle(defaults).enabledBikeProviders.value)
    }

    /**
     * One app alone stays alone when the catalog grows, its bikes as its scooters, with Both and with Bikes; a tap on its
     * chip then shows all. Found with Long Beach Bike Share, on the map since 27 December 2026: its bikes came on beside
     * Voi alone, and the tap left them as the only ones on, an empty map.
     */
    @Test
    fun aRiderWithOneAppsBikesAloneKeepsThemAloneWhenTheCatalogGrows() = runTest {
        for (kinds in listOf(Both, Bikes)) {
            val defaults = InMemoryScooterDefaults()
            /** As kept before PubliBike was in the catalog: the lists lack it. */
            fun saveWithoutPublibike() {
                for (key in listOf("disabled-providers", "disabled-bike-providers")) {
                    defaults.set(defaults.stringArray(forKey = key).orEmpty() - "publibike", forKey = key)
                }
            }
            val first = idle(defaults)
            first.setVehicleKinds(kinds)
            first.toggleQuickProvider(Voi)
            assertEquals(setOf(Voi), first.enabledBikeProviders.value)
            assertEquals("voi", defaults.string(forKey = "only-bike-provider"))
            saveWithoutPublibike()

            val second = idle(defaults)
            second.setVehicleKinds(kinds)
            assertEquals(setOf(Voi), second.enabledBikeProviders.value)
            assertEquals(if (kinds == Both) setOf(Voi) else all, second.enabledProviders.value)
            second.toggleQuickProvider(Voi)
            assertEquals(all, second.enabledBikeProviders.value)
            assertEquals(all, second.enabledProviders.value)
            assertNull(defaults.string(forKey = "only-bike-provider"))

            // Two on: one added since comes on, as before.
            second.toggleQuickProvider(Voi)
            second.toggle(Lime, Bikes)
            assertNull(defaults.string(forKey = "only-bike-provider"))
            saveWithoutPublibike()
            assertEquals(setOf(Lime, Publibike, Voi), idle(defaults).enabledBikeProviders.value)
        }
    }

    /**
     * The bikes' list of a build before only-bike-provider is read once for the choice it was kept with: Long Beach Bike
     * Share had joined the bikes of every app shown alone until then.
     */
    @Test
    fun aBikeListKeptBeforeTheRuleForOneAppIsReadOnceForItsChoice() = runTest {
        class Start(val scooters: Set<ScooterProvider>, val bikes: Set<ScooterProvider>, val defaults: InMemoryScooterDefaults)
        fun ids(providers: Set<ScooterProvider>) = providers.map { it.rawValue }.sorted()
        /** Starts twice on what a build before kept, and gives the sets of the first start, which the second has too. */
        fun start(scootersOff: Set<ScooterProvider>, bikesOff: List<String>?, only: String? = null): Start {
            val defaults = InMemoryScooterDefaults()
            defaults.set(true, forKey = "providers-one-app-checked")
            defaults.set(ids(scootersOff), forKey = "disabled-providers")
            if (only != null) defaults.set(only, forKey = "only-provider")
            if (bikesOff != null) defaults.set(bikesOff, forKey = "disabled-bike-providers")
            val first = idle(defaults)
            assertTrue(defaults.bool(forKey = "disabled-bike-providers-checked"))
            val kept = defaults.stringArray(forKey = "disabled-bike-providers")
            val second = idle(defaults)
            assertEquals(first.enabledProviders.value, second.enabledProviders.value)
            assertEquals(first.enabledBikeProviders.value, second.enabledBikeProviders.value)
            assertEquals(kept, defaults.stringArray(forKey = "disabled-bike-providers"))
            return Start(first.enabledProviders.value, first.enabledBikeProviders.value, defaults)
        }
        val longBeach = checkNotNull(ScooterProvider.fromRawValue("long_beach_bike_share"))
        val neuron = checkNotNull(ScooterProvider.fromRawValue("neuron"))
        /** A list of those off, kept before Long Beach Bike Share was in the catalog. */
        fun offBeforeLongBeach(vararg on: ScooterProvider) = ids(all - on.toSet() - longBeach)

        // Voi alone with Both: alone again. With Bikes too, the scooters all on.
        val one = start(scootersOff = all - Voi, only = "voi", bikesOff = offBeforeLongBeach(Voi))
        assertEquals(setOf(Voi), one.scooters)
        assertEquals(setOf(Voi), one.bikes)
        assertEquals("voi", one.defaults.string(forKey = "only-bike-provider"))
        assertEquals(ids(all - Voi), one.defaults.stringArray(forKey = "disabled-bike-providers"))
        val bikesAlone = start(scootersOff = emptySet(), bikesOff = offBeforeLongBeach(Voi))
        assertEquals(all, bikesAlone.scooters)
        assertEquals(setOf(Voi), bikesAlone.bikes)

        // Neuron alone, the newest when it was chosen, which its list doesn't say: as its scooters are.
        val newest = start(scootersOff = all - neuron, only = "neuron", bikesOff = offBeforeLongBeach(neuron))
        assertEquals(setOf(neuron), newest.bikes)
        assertEquals("neuron", newest.defaults.string(forKey = "only-bike-provider"))

        // Voi alone with Both, then tapped once Long Beach had joined it: the map was empty but for its bikes. All again.
        val tapped = start(scootersOff = all, bikesOff = offBeforeLongBeach())
        assertEquals(all, tapped.scooters)
        assertEquals(all, tapped.bikes)
        assertEquals(emptyList<String>(), tapped.defaults.stringArray(forKey = "disabled-providers"))
        assertEquals(emptyList<String>(), tapped.defaults.stringArray(forKey = "disabled-bike-providers"))
        // The same once Neuron had joined it, then Long Beach came, the only one on for scooters: nobody chose it.
        val joined = start(scootersOff = all - longBeach, only = "long_beach_bike_share", bikesOff = ids(all - neuron - longBeach))
        assertEquals(all, joined.scooters)
        assertEquals(all, joined.bikes)
        assertNull(joined.defaults.string(forKey = "only-provider"))

        // With Bikes alone it can't be told from a choice: the scooters, all on or Voi's, and the bikes stay.
        val bikesTapped = start(scootersOff = emptySet(), bikesOff = offBeforeLongBeach())
        assertEquals(all, bikesTapped.scooters)
        assertEquals(setOf(longBeach), bikesTapped.bikes)
        assertEquals("long_beach_bike_share", bikesTapped.defaults.string(forKey = "only-bike-provider"))
        val voisScooters = start(scootersOff = all - Voi, only = "voi", bikesOff = offBeforeLongBeach())
        assertEquals(setOf(Voi), voisScooters.scooters)
        assertEquals(setOf(longBeach), voisScooters.bikes)

        // Lime and Long Beach, chosen with Both since: as kept, though Lime chosen alone before has Long Beach's bikes too.
        val newestTwo = start(scootersOff = all - Lime - longBeach, bikesOff = ids(all - Lime - longBeach))
        assertEquals(setOf(Lime, longBeach), newestTwo.scooters)
        assertEquals(setOf(Lime, longBeach), newestTwo.bikes)
        assertNull(newestTwo.defaults.string(forKey = "only-bike-provider"))

        // Two on: as kept. So is a list that hides one app, and one that hides none.
        val two = start(scootersOff = all - Lime - Voi, bikesOff = offBeforeLongBeach(Lime, Voi))
        assertEquals(setOf(Lime, Voi), two.scooters)
        assertEquals(setOf(Lime, longBeach, Voi), two.bikes)
        assertNull(two.defaults.string(forKey = "only-bike-provider"))
        assertEquals(all - Publibike, start(scootersOff = emptySet(), bikesOff = listOf("publibike")).bikes)
        assertEquals(all, start(scootersOff = all - Voi, only = "voi", bikesOff = emptyList()).bikes)

        // None kept: the bikes take the scooters' choice, one alone included, and are kept from the first change.
        val none = start(scootersOff = all - Voi, only = "voi", bikesOff = null)
        assertEquals(setOf(Voi), none.bikes)
        assertNull(none.defaults.stringArray(forKey = "disabled-bike-providers"))

        // Once only: Long Beach's bikes turned on beside Voi's stay at the next launch.
        val beside = idle(one.defaults)
        beside.toggle(longBeach, Bikes)
        assertEquals(setOf(longBeach, Voi), idle(one.defaults).enabledBikeProviders.value)
    }

    /** An app whose scooters are off was shown as on through the ticks of bikes it does not rent here. */
    @Test
    fun withBothAnAppIsOnOnlyForAKindItHasHere() = runTest {
        // Of Zürich's apps, PubliBike and Lime rent bikes.
        val listed = TestCatalog.catalog as ScooterCatalog.Listed
        val catalog = listed.copy(areasWithBikes = listOf(Publibike, Lime).map { it to TestCatalog.zurich.bounds })
        val bays = listOf("bolt", "publibike").map { provider ->
            ScooterParking(
                id = "$provider:bay", provider = provider, name = "Bahnhofplatz", latitude = centre.latitude,
                longitude = centre.longitude, mandatory = true,
            )
        }
        val api = StubScooterAPI(ScooterResponse(vehicles = vehicles + scooter(id = "voi", provider = "voi"), parking = bays))
        val model = makeController(api, catalog = catalog)
        model.updateViewport(zurich, zoom = 18, zoomLevel = 18.0)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })

        // Voi alone among the scooters, then both kinds: Voi's scooter and every bike.
        model.toggleQuickProvider(Voi)
        model.setVehicleKinds(Both)
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(setOf("voi", "pb-ebike", "pb-bike", "lime-bike"), shown(model))

        val chips = model.dockChips.associateBy { it.provider }
        assertTrue(chips.getValue(Voi).isEnabled)
        assertTrue(chips.getValue(Publibike).isEnabled)
        assertTrue(chips.getValue(Lime).isEnabled)
        assertFalse(chips.getValue(Bolt).isEnabled)
        assertFalse(chips.getValue(Bolt).isSelected)
        assertEquals(listOf("publibike:bay"), model.mapParking.map { it.id })

        // One tap on Bolt's chip brings its scooter.
        model.toggleQuickProvider(Bolt)
        assertEquals(setOf("bolt", "voi", "pb-ebike", "pb-bike", "lime-bike"), shown(model))
        assertTrue(model.dockChips.first { it.provider == Bolt }.isEnabled)
    }

    /** With one app's bikes off, the card named every app as the only ones shown. */
    @Test
    fun theHiddenCardNamesTheAppsOnlyWhereOneIsOff() = runTest {
        val model = loaded(Both, response = ScooterResponse(vehicles = listOf(bike("lime-bike", provider = "lime"))))
        // Lime's bikes off, its scooters on: no app is off, and none is named.
        model.toggle(Lime, Bikes)
        val card = model.dock as ScooterDockContent.FiltersHideEverything
        assertEquals(1, card.summary.hiddenCount)
        assertEquals(emptyList<ScooterProvider>(), card.summary.providers)
        assertEquals("", card.summary.body)
        assertEquals(emptyList<String>(), model.dockLine(at = Instant.now()).details)

        // Lime off for both: the others are the only ones shown, and are named.
        model.toggle(Lime, Scooters)
        val without = model.dock as ScooterDockContent.FiltersHideEverything
        assertEquals(
            ScooterProvider.entries.filter { it in TestCatalog.swissProviders && it != Lime },
            without.summary.providers,
        )
    }

    @Test
    fun withBothAnAppsBikesHideApartFromItsScooters() = runTest {
        val model = loaded(Both)
        assertEquals(setOf("bolt", "pb-scooter", "pb-ebike", "pb-bike", "lime-bike"), shown(model))
        assertEquals(5, model.visibleCount)

        model.toggle(Publibike, Bikes)
        assertEquals(setOf("bolt", "pb-scooter", "lime-bike"), shown(model))
        assertEquals(3, model.visibleCount)
        assertEquals(all, model.enabledProviders.value)
        assertEquals(all - Publibike, model.enabledBikeProviders.value)

        model.toggle(Publibike, Scooters)
        assertEquals(setOf("bolt", "lime-bike"), shown(model))

        // With one kind, its ticks alone: PubliBike's bikes on again show with Bikes, its scooters still off.
        model.toggle(Publibike, Bikes)
        model.setVehicleKinds(Bikes)
        assertTrue(waitUntil { !model.isLoading.value })
        assertEquals(setOf("pb-ebike", "pb-bike", "lime-bike"), shown(model))
        model.setVehicleKinds(Scooters)
        assertTrue(waitUntil { !model.isLoading.value })
        assertEquals(setOf("bolt"), shown(model))
    }

    @Test
    fun withBothTheFiltersListTheScootersAndTheBikesApartEachWithItsOwnTicksAndCounts() = runTest {
        val model = loaded(Both)
        val groups = model.filterGroups
        assertEquals(listOf(Scooters, Bikes), groups.map { it.kind })
        // The Scooters group is the list with Scooters: Zürich's apps, their scooters counted.
        assertEquals(ScooterProvider.entries.filter { it in TestCatalog.swissProviders }, groups[0].entries.map { it.provider })
        val scooters = groups[0].entries.associate { it.provider to it.count }
        assertEquals(1, scooters[Bolt])
        assertEquals(1, scooters[Publibike])
        assertEquals(0, scooters[Lime])
        // The Bikes group, only the apps with bikes in view: not Bolt, whose scooters alone are here.
        assertEquals(setOf(Lime, Publibike), groups[1].entries.map { it.provider }.toSet())
        assertEquals(mapOf(Lime to 1, Publibike to 2), groups[1].entries.associate { it.provider to it.count })
        assertTrue(model.allProvidersSelected)

        // PubliBike's bikes unticked: still listed and counted, as the counts ignore the ticks; its scooters ticked.
        model.toggle(Publibike, Bikes)
        val bikes = model.filterGroups[1].entries.associateBy { it.provider }
        assertEquals(setOf(Lime, Publibike), bikes.keys)
        assertTrue(bikes.getValue(Lime).isEnabled)
        assertFalse(bikes.getValue(Publibike).isEnabled)
        assertEquals(2, bikes.getValue(Publibike).count)
        assertTrue(model.filterGroups[0].entries.first { it.provider == Publibike }.isEnabled)
        assertFalse(model.allProvidersSelected)

        // Bolt's bikes off hide nothing listed: no provider filter is active.
        model.toggle(Publibike, Bikes)
        model.toggle(Bolt, Bikes)
        assertTrue(model.allProvidersSelected)
    }

    @Test
    fun aGroupWithoutAProviderIsLeftOutAndOneKindHasOneList() = runTest {
        // Zürich without bikes: Both lists the scooters alone.
        val scootersOnly = loaded(Both, response = ScooterResponse(vehicles = vehicles.filter { !it.isBike }))
        assertEquals(listOf(Scooters), scootersOnly.filterGroups.map { it.kind })

        // With one kind, today's list, its ticks that kind's.
        val bikes = loaded(Bikes)
        assertEquals(listOf(Bikes), bikes.filterGroups.map { it.kind })
        assertEquals(bikes.filterProviders, bikes.filterGroups.single().entries)
        bikes.toggle(Lime)
        assertFalse(bikes.filterGroups.single().entries.first { it.provider == Lime }.isEnabled)
        assertEquals(all - Lime, bikes.enabledBikeProviders.value)
        assertEquals(all, bikes.enabledProviders.value)

        // Paris, whose apps share bikes alone: the Bikes group, with Dott and Voi, none in view.
        val paris = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        paris.setVehicleKinds(Both)
        paris.updateViewport(MapRegion(GeoPoint(48.8566, 2.3522), latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        settle()
        assertEquals(listOf(Bikes), paris.filterGroups.map { it.kind })
        assertEquals(setOf(Dott, Voi), paris.filterGroups.single().entries.map { it.provider }.toSet())
    }

    @Test
    fun aGroupOnTheMapCountsAnAppsScootersAndBikesByTheirOwnTicks() = runTest {
        val model = loaded(Both, response = grouped(bikeProviders = mapOf("publibike" to 7)), zoom = 13)
        assertEquals(15, model.visibleCount)
        assertEquals(listOf(15), model.mapClusters.value.map { it.count })
        val groups = model.filterGroups
        assertEquals(3, groups[0].entries.first { it.provider == Publibike }.count)
        assertEquals(5, groups[0].entries.first { it.provider == Bolt }.count)
        assertEquals(listOf(Publibike), groups[1].entries.map { it.provider })
        assertEquals(7, groups[1].entries.single().count)

        model.toggle(Publibike, Bikes)
        assertEquals(8, model.visibleCount)
        assertEquals(listOf(8), model.mapClusters.value.map { it.count })
        // Counted whatever the ticks.
        assertEquals(7, model.filterGroups[1].entries.single().count)

        // Nothing of the group left: it is hidden.
        model.toggle(Publibike, Scooters)
        model.toggle(Bolt, Scooters)
        assertEquals(0, model.visibleCount)
        assertTrue(model.mapClusters.value.isEmpty())
    }

    @Test
    fun aGroupThatCountsNoBikesApartIsOfTheKindsAskedForAndWithBothOfScooters() = runTest {
        // Both: judged by the scooters' ticks.
        val both = loaded(Both, response = grouped(bikeProviders = null), zoom = 13)
        assertEquals(15, both.visibleCount)
        both.toggle(Publibike, Bikes)
        assertEquals(15, both.visibleCount)
        assertEquals(listOf(Scooters), both.filterGroups.map { it.kind })
        both.toggle(Publibike, Scooters)
        assertEquals(5, both.visibleCount)

        // Bikes: of bikes alone, by the bikes' ticks.
        val bikes = loaded(Bikes, response = grouped(bikeProviders = null), zoom = 13)
        assertEquals(15, bikes.visibleCount)
        bikes.toggle(Publibike)
        assertEquals(5, bikes.visibleCount)
        assertEquals(listOf(5), bikes.mapClusters.value.map { it.count })
    }

    @Test
    fun withBothAQuickChipActsOnTheScootersAndTheBikesTogether() = runTest {
        val model = loaded(Both)
        // From all, that one alone, of both kinds; and back.
        model.toggleQuickProvider(Lime)
        assertEquals(setOf(Lime), model.enabledProviders.value)
        assertEquals(setOf(Lime), model.enabledBikeProviders.value)
        model.toggleQuickProvider(Lime)
        assertEquals(all, model.enabledProviders.value)
        assertEquals(all, model.enabledBikeProviders.value)

        // On for either kind, the chip is on, and a tap turns both off.
        model.toggle(Publibike, Bikes)
        assertTrue(model.dockChips.first { it.provider == Publibike }.isEnabled)
        model.toggleQuickProvider(Publibike)
        assertFalse(Publibike in model.enabledProviders.value)
        assertFalse(Publibike in model.enabledBikeProviders.value)
        assertFalse(model.dockChips.first { it.provider == Publibike }.isEnabled)
        // Off for both, a tap turns both on.
        model.toggleQuickProvider(Publibike)
        assertEquals(all, model.enabledProviders.value)
        assertEquals(all, model.enabledBikeProviders.value)

        // With Bikes, a chip acts on the bikes alone.
        model.setVehicleKinds(Bikes)
        assertTrue(waitUntil { !model.isLoading.value })
        model.toggleQuickProvider(Lime)
        assertEquals(setOf(Lime), model.enabledBikeProviders.value)
        assertEquals(all, model.enabledProviders.value)
    }

    @Test
    fun showAllAndResetShowEveryAppsScootersAndBikes() = runTest {
        val model = loaded(Both)
        model.toggle(Publibike, Bikes)
        model.toggle(Bolt, Scooters)
        model.showAllProviders()
        assertEquals(all, model.enabledProviders.value)
        assertEquals(all, model.enabledBikeProviders.value)

        model.toggle(Publibike, Bikes)
        model.toggle(Bolt, Scooters)
        model.resetFilters()
        assertEquals(all, model.enabledProviders.value)
        assertEquals(all, model.enabledBikeProviders.value)
    }

    @Test
    fun stationsFollowTheBikesAndBaysAndZonesTheKindsShown() = runTest {
        val station = ScooterBikeStation(
            id = "publibike:st1", provider = "publibike", name = "Hauptbahnhof", latitude = centre.latitude,
            longitude = centre.longitude, isVirtual = false, isRenting = true, bikes = 1, ebikes = 1, docks = 4,
        )
        val bay = ScooterParking(
            id = "publibike:bay", provider = "publibike", name = "Bahnhofplatz", latitude = centre.latitude,
            longitude = centre.longitude, mandatory = true,
        )
        val model = loaded(Both, response = ScooterResponse(vehicles = vehicles, parking = listOf(bay), stations = listOf(station)), zoom = 18)
        assertEquals(listOf(station), model.mapStations)
        assertEquals(listOf(bay), model.mapParking)

        // PubliBike's bikes off: its stations go, its bays stay for its scooters, as its zones.
        model.toggle(Publibike, Bikes)
        assertTrue(model.mapStations.isEmpty())
        assertEquals(listOf(bay), model.mapParking)
        assertTrue(Publibike in model.shownProviders)

        // With Bikes the bays follow the bikes, with Scooters the scooters.
        model.setVehicleKinds(Bikes)
        assertTrue(waitUntil { !model.isLoading.value })
        assertTrue(model.mapParking.isEmpty())
        assertFalse(Publibike in model.shownProviders)
        model.setVehicleKinds(Scooters)
        assertTrue(waitUntil { !model.isLoading.value })
        assertEquals(listOf(bay), model.mapParking)

        // Off for both kinds, none with Both.
        model.setVehicleKinds(Both)
        assertTrue(waitUntil { !model.isLoading.value })
        model.toggle(Publibike, Scooters)
        assertTrue(model.mapParking.isEmpty())
        assertFalse(Publibike in model.shownProviders)
    }

    /** A Zürich group of 15: PubliBike's 10, of which [bikeProviders] says the bikes, and Bolt's 5 scooters. */
    private fun grouped(bikeProviders: Map<String, Int>?) = ScooterResponse(
        vehicles = emptyList(),
        clusters = listOf(
            ScooterCluster(
                id = "z", latitude = centre.latitude, longitude = centre.longitude, count = 15,
                providers = mapOf("publibike" to 10, "bolt" to 5), bikeProviders = bikeProviders,
            ),
        ),
        meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 13),
    )

    private fun TestScope.idle(defaults: ScooterDefaults): ScooterMapController =
        makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)

    private fun TestScope.loaded(
        kinds: ScooterVehicleKinds,
        response: ScooterResponse = ScooterResponse(vehicles = vehicles),
        zoom: Int = 16,
    ): ScooterMapController {
        val model = makeController(StubScooterAPI(response))
        model.setVehicleKinds(kinds)
        model.updateViewport(zurich, zoom = zoom, zoomLevel = zoom.toDouble())
        assertTrue(waitUntil { model.lastUpdated.value != null && !model.isLoading.value })
        return model
    }

    private fun shown(model: ScooterMapController): Set<String> = model.mapScooters.value.mapNotNull { it.vehicleID }.toSet()

    private fun bike(id: String, provider: String, type: String = "ebike"): Scooter =
        scooter(id = id, provider = provider, battery = 60).copy(vehicleType = type)
}
