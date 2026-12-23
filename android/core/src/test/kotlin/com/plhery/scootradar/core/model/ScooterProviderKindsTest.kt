package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Publibike
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Bikes
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Both
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Scooters
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

// Desk [552] (SPEC-552): a group's bikes counted apart by the API's bikeProviders, and a vehicle shown by its kind's
// set of providers, so that the filters can hide one app's bikes and keep its scooters at every zoom.
class ScooterProviderKindsTest {
    private val all = ScooterProvider.entries.toSet()

    /** PubliBike's 10 vehicles, 7 of them bikes, and Bolt's 5 scooters. */
    private val group = ScooterCluster(
        id = "g", latitude = 47.3769, longitude = 8.5417, count = 15,
        providers = mapOf("publibike" to 10, "bolt" to 5), bikeProviders = mapOf("publibike" to 7),
    )

    @Test
    fun anAppsBikesAreNoMoreThanItsVehiclesInTheGroup() {
        assertEquals(7, group.bikes("publibike"))
        assertEquals(0, group.bikes("bolt"))
        assertEquals(0, group.bikes("lime"))
        assertEquals(5, group.copy(bikeProviders = mapOf("bolt" to 9)).bikes("bolt"))
        assertEquals(0, group.copy(bikeProviders = mapOf("bolt" to -2)).bikes("bolt"))
    }

    @Test
    fun aGroupShowsEachAppsScootersAndBikesByTheirOwnSets() {
        assertEquals(group, group.filtered(all, all, Both))

        // PubliBike's bikes off: its 3 scooters and Bolt's 5 are left, and no bike.
        val noBikes = group.filtered(all, all - Publibike, Both)
        assertEquals(8, noBikes?.count)
        assertEquals(mapOf("publibike" to 3, "bolt" to 5), noBikes?.providers)
        assertNull(noBikes?.bikeProviders)

        // The scooters off: PubliBike's bikes alone.
        val bikesAlone = group.filtered(emptySet(), all, Both)
        assertEquals(7, bikesAlone?.count)
        assertEquals(mapOf("publibike" to 7), bikesAlone?.providers)
        assertEquals(mapOf("publibike" to 7), bikesAlone?.bikeProviders)

        // Nothing left: no group.
        assertNull(group.filtered(emptySet(), emptySet(), Both))
        assertNull(group.filtered(all - Publibike - Bolt, all - Publibike, Both))

        // Of the kinds shown alone: a group from the answer before the kinds changed.
        assertEquals(8, group.filtered(all, all, Scooters)?.count)
        assertEquals(7, group.filtered(all, all, Bikes)?.count)
    }

    @Test
    fun aGroupThatCountsNoBikesApartIsOfScootersSaveWithBikesAlone() {
        val old = ScooterCluster(id = "o", latitude = 47.3769, longitude = 8.5417, count = 10, providers = mapOf("lime" to 10))
        assertEquals(10, old.filtered(all, emptySet(), Scooters)?.count)
        assertEquals(10, old.filtered(all, emptySet(), Both)?.count)
        assertNull(old.filtered(emptySet(), all, Both))
        assertEquals(10, old.filtered(emptySet(), all, Bikes)?.count)
        assertEquals(mapOf("lime" to 10), old.filtered(emptySet(), all, Bikes)?.bikeProviders)
        assertNull(old.filtered(all, emptySet(), Bikes))
        // One set for both, as every caller before Desk [552] passed: each app on in it, as before.
        assertEquals(old, old.filtered(all))
        assertNull(old.filtered(all - Lime))
    }

    /** A brand put on the map since the app's catalog was saved: its groups stay where every app is on, as its vehicles. */
    @Test
    fun aGroupKeepsABrandTheAppDoesNotKnowWhereEveryAppIsOn() {
        val new = ScooterCluster(
            id = "n", latitude = 47.3769, longitude = 8.5417, count = 14, providers = mapOf("lime" to 10, "new_bike_share" to 4),
            bikeProviders = mapOf("new_bike_share" to 4),
        )
        assertEquals(new, new.filtered(all, all, Both))
        assertEquals(mapOf("new_bike_share" to 4), new.filtered(all - Lime, all, Both)?.providers)
        assertEquals(mapOf("lime" to 10), new.filtered(all, all - Bolt, Both)?.providers)
        assertEquals(mapOf("new_bike_share" to 4), new.filtered(all, all, Bikes)?.providers)
        assertNull(new.filtered(all - Lime, all - Lime, Both))
    }

    @Test
    fun cityTotalsAddUpTheirBikes() {
        val zurich = ScooterCluster(
            id = "city:ch:Zürich", latitude = 47.3769, longitude = 8.5417, count = 15, city = "Zürich",
            providers = mapOf("publibike" to 10, "bolt" to 5), bikeProviders = mapOf("publibike" to 7),
        )
        val winterthur = ScooterCluster(
            id = "city:ch:Winterthur", latitude = 47.4988, longitude = 8.7237, count = 4, city = "Winterthur",
            providers = mapOf("publibike" to 4), bikeProviders = mapOf("publibike" to 2),
        )
        val zug = ScooterCluster(id = "city:ch:Zug", latitude = 47.1662, longitude = 8.5155, count = 3, city = "Zug", providers = mapOf("bolt" to 3))

        // Close enough at zoom 6 to be one total, as at country zoom.
        for (zoom in listOf(6.0, 4.0)) {
            val total = ScooterCityGrouping.group(listOf(zurich, winterthur, zug), zoomLevel = zoom).single()
            assertEquals(22, total.count)
            assertEquals(mapOf("publibike" to 14, "bolt" to 8), total.providers)
            assertEquals(mapOf("publibike" to 9), total.bikeProviders)
        }
        // Of scooters alone, none counted.
        assertNull(ScooterCityGrouping.group(listOf(zug, zug.copy(id = "city:ch:Baar", city = "Baar", latitude = 47.1963)), zoomLevel = 6.0).single().bikeProviders)
    }

    @Test
    fun aVehicleIsShownByItsKindsSetAndCountedWithItsKind() {
        val vehicles = listOf(
            Scooter(provider = "publibike", latitude = 47.3769, longitude = 8.5417, vehicleID = "s"),
            Scooter(provider = "publibike", latitude = 47.3769, longitude = 8.5417, vehicleID = "b", vehicleType = "ebike"),
            Scooter(provider = "lime", latitude = 47.3769, longitude = 8.5417, vehicleID = "l", vehicleType = "bike"),
        )
        val filter = ScooterFiltering.ProviderFilter(scooters = all, bikes = all - Publibike)
        assertEquals(listOf(true, false, true), vehicles.map { filter.passes(it) })
        assertEquals(listOf("s", "l"), ScooterFiltering.mapScooters(vehicles, enabledProviders = all, enabledBikeProviders = all - Publibike).map { it.vehicleID })
        assertEquals(listOf("b", "l"), ScooterFiltering.mapScooters(vehicles, enabledProviders = all - Publibike, enabledBikeProviders = all).map { it.vehicleID })
        // One set for both, as before.
        assertEquals(listOf("l"), ScooterFiltering.mapScooters(vehicles, enabledProviders = all - Publibike).map { it.vehicleID })

        val viewport = GeoBounds(south = 47.3, west = 8.4, north = 47.4, east = 8.6)
        val summary = ScooterFiltering.visibleSummary(vehicles, viewport, enabledProviders = all, enabledBikeProviders = all - Publibike)
        assertEquals(2, summary.count)
        // Counted whatever the ticks, each app's bikes apart.
        assertEquals(mapOf(Publibike to 2, Lime to 1), summary.providerCounts)
        assertEquals(mapOf(Publibike to 1, Lime to 1), summary.bikeProviderCounts)
        assertFalse(Bolt in summary.bikeProviderCounts)
        assertTrue(ScooterFiltering.visibleSummary(vehicles, viewport, enabledProviders = all, kinds = Scooters).bikeProviderCounts.isEmpty())
    }
}
