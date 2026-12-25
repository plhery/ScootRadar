package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bird
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.model.CatalogData
import com.plhery.scootradar.core.model.CityRuleZone
import com.plhery.scootradar.core.model.GeoBounds
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.RentalCurfew
import com.plhery.scootradar.core.model.ScooterCatalog
import com.plhery.scootradar.core.model.ScooterCityCatalog
import com.plhery.scootradar.core.model.ScooterProviderCoverage
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterSearchBarState
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.localized
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

// The seam the map's tests hand the controller a catalog of their own through (LOG-370). Android's only: the
// iPhone's tests read its generated catalog.
class ScooterCatalogTest {
    @Test
    fun theAppsMapReadsTheCatalogGeneratedFromData() = runTest {
        val model = ScooterMapController(
            api = StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            locationManager = FakeLocationManager(),
            defaults = InMemoryScooterDefaults(),
            scope = backgroundScope,
            directions = NoWalkingDirections,
            openInMaps = {},
            phoneLanguages = { listOf("en-US") },
        )
        assertSame(ScooterCatalog.Generated, model.catalog)

        val generated = ScooterCatalog.Generated
        assertEquals(ScooterCityCatalog.cities, generated.cities)
        assertEquals(RentalCurfew.all, generated.curfews)
        assertEquals(CityRuleZone.onMap, generated.ruleZones)
        // Over a city, once read: the streets, and the zones of the cities the map reaches and no others.
        val wien = GeoBounds(south = 48.19, west = 16.36, north = 48.21, east = 16.38)
        generated.readRuleZones(wien)
        assertFalse(generated.hasRuleZonesToRead(wien))
        assertEquals(CityRuleZone.all + CityRuleZone.cityZones.filter { it.id.startsWith("wien-") }, generated.ruleZonesRead(wien))
        // Each of the service areas, Swiss and abroad, as the coverage reads them; and none in the middle of the Atlantic.
        val data = CatalogData.value
        for (area in data.swissAreas.map { it.bounds } + data.regionalSystems.map { it.second }) {
            assertEquals(ScooterProviderCoverage.providers(area), generated.providers(area))
            assertTrue(generated.contains(area.center))
        }
        assertFalse(generated.contains(GeoPoint(latitude = 30.0, longitude = -40.0)))
    }

    /**
     * From release 1.5.5 the catalog has the towns of bikes alone, as Paris, and the areas of bikes alone, as Lime's
     * e-bike zones past London's scooter zone, apart from the scooters': they count with bikes chosen, and a town found
     * by the search is shown whole (docs/bikes-catalog-plan.md).
     */
    @Test
    fun theTownsAndAreasOfBikesAloneCountOnlyWithBikesChosen() {
        val paris = ScooterCityCatalog.bikeCities.single { it.id == "fr:Paris" }
        assertFalse(ScooterCityCatalog.cities.any { it.id == "fr:Paris" })
        assertFalse(ScooterCityCatalog.contains(paris.center))
        assertTrue(ScooterCityCatalog.contains(paris.center, bikes = true))
        val view = GeoBounds(
            south = paris.center.latitude - 0.01, west = paris.center.longitude - 0.01,
            north = paris.center.latitude + 0.01, east = paris.center.longitude + 0.01,
        )
        val catalog = ScooterCatalog.Generated
        assertEquals(emptyList<ScooterProvider>(), catalog.providers(view))
        // Lime's Paris, counted at its parking spots, is a bike area of its own since the bike stations (8ddbb72a), and
        // Vélib's docked bikes one since 2 December 2026.
        assertEquals(listOf(ScooterProvider.Dott, Lime, Voi, ScooterProvider.Velib), catalog.providers(view, bikes = true))
        assertEquals(ScooterCityCatalog.bikeCities, catalog.bikeCities)
        // The nearest cities are those "Cities with scooters" lists, as on the web.
        assertFalse(ScooterCityCatalog.nearest(paris.center, 1).single().city.id == "fr:Paris")
        assertEquals("fr:Paris", ScooterCityCatalog.city(centredAt = paris.center)?.id)
        // Only scooters count the scooter towns and their countries.
        assertEquals(ScooterCityCatalog.cities.size, ScooterCityCatalog.cityCount)

        // A place there is covered, as the website's search answers: with scooters chosen the dock offers its bikes, and
        // the search bar names no scooters.
        val place = paris.destination
        assertTrue(place.isCovered)
        assertTrue(MapDestination(title = "Paris", point = paris.center).isCovered)
        assertEquals(
            localized("Tap to search a city or address"),
            ScooterSearchBarState.Place(place, kinds = ScooterVehicleKinds.Scooters).subtitle,
        )
        assertEquals(localized("Bikes near this place"), ScooterSearchBarState.Place(place, kinds = ScooterVehicleKinds.Bikes).subtitle)

        // Lime's e-bikes past London's scooter zone, by Borehamwood.
        val borehamwood = GeoPoint(latitude = 51.67, longitude = -0.28)
        assertFalse(ScooterCityCatalog.cities.single { it.id == "gb:London" }.bounds.contains(borehamwood))
        assertFalse(catalog.contains(borehamwood))
        assertTrue(catalog.contains(borehamwood, bikes = true))
    }

    private fun swissView(latitude: Double, longitude: Double, half: Double = 0.01) = GeoBounds(
        south = latitude - half, west = longitude - half * 1.5, north = latitude + half, east = longitude + half * 1.5,
    )

    /**
     * As swissProvidersForViewport on the web since 15 December 2026: a Swiss view lists the operators of the town in
     * it, not all seven Swiss ones. Bird left Zürich on 7 December 2026; Bern and Winterthur have Voi alone, St. Gallen
     * Dott.
     */
    @Test
    fun aSwissViewListsTheOperatorsOfTheTownInIt() {
        assertEquals(
            listOf(ScooterProvider.Bolt, ScooterProvider.Dott, ScooterProvider.Hopp, Lime, Voi, ScooterProvider.Publibike),
            ScooterProviderCoverage.swissProviders(swissView(47.3769, 8.5417)),
        )
        assertEquals(listOf(Voi), ScooterProviderCoverage.swissProviders(swissView(46.948, 7.4474)))
        assertEquals(listOf(Voi), ScooterProviderCoverage.swissProviders(swissView(47.4997, 8.7241)))
        assertEquals(listOf(ScooterProvider.Dott), ScooterProviderCoverage.swissProviders(swissView(47.4239, 9.3748)))
        assertTrue(Bird in ScooterProviderCoverage.swissProviders(swissView(47.5596, 7.5886)))
        // The filters' list follows: no Bird in Zürich or Bern.
        assertFalse(Bird in ScooterCatalog.Generated.providers(swissView(47.3769, 8.5417)))
        assertEquals(listOf(Voi), ScooterCatalog.Generated.providers(swissView(46.948, 7.4474)))
    }

    /**
     * Central Winterthur, 2 km from its centre: Zürich's and Frauenfeld's padded boxes meet the view too, and
     * Winterthur's holds Kloten's and Opfikon's.
     */
    @Test
    fun aSwissViewHoldingNoTownCentreTakesTheNearestTownMeetingIt() {
        assertEquals(listOf(Voi), ScooterProviderCoverage.swissProviders(swissView(47.49, 8.735, half = 0.004)))
    }

    /**
     * With Bikes alone, the apps that rent bikes in the town, whatever their feeds list at the moment (Desk [796]), as
     * providersForViewport on the web.
     */
    @Test
    fun withBikesAloneAViewListsTheAppsThatRentBikesThere() {
        fun bikes(latitude: Double, longitude: Double) =
            ScooterCatalog.Generated.providersWithBikes(swissView(latitude, longitude)).toSet()
        assertEquals(setOf(ScooterProvider.OsloBysykkel), bikes(59.9139, 10.7522))
        assertEquals(setOf(ScooterProvider.Bolt, Lime, Voi, ScooterProvider.Nextbike, ScooterProvider.Callabike), bikes(52.52, 13.405))
        assertEquals(emptySet<ScooterProvider>(), bikes(60.3925, 5.3233))
        assertEquals(setOf(Lime, Voi, ScooterProvider.Publibike, ScooterProvider.Carvelo), bikes(47.3769, 8.5417))
        assertEquals(setOf(ScooterProvider.Publibike, ScooterProvider.Carvelo), bikes(46.948, 7.4474))
        assertEquals(setOf(Voi, ScooterProvider.Carvelo), bikes(47.4997, 8.7241))
        // A town of bikes alone is as it was.
        val paris = swissView(48.8566, 2.3522)
        assertEquals(ScooterCatalog.Generated.providers(paris, bikes = true), ScooterCatalog.Generated.providersWithBikes(paris))
    }

    @Test
    fun aWideSwissViewJoinsTheTownsInItAndNoneIsListedAbroad() {
        val switzerland = GeoBounds(south = 45.8, west = 5.9, north = 47.8, east = 10.5)
        assertEquals(ScooterProviderCoverage.swissProviders, ScooterProviderCoverage.swissProviders(switzerland))
        assertEquals(emptyList<ScooterProvider>(), ScooterProviderCoverage.swissProviders(swissView(48.8566, 2.3522)))
    }

    @Test
    fun eachSwissTownHasAKnownSwissOperatorAtLeast() {
        val areas = CatalogData.value.swissAreas
        assertTrue(areas.isNotEmpty())
        for (area in areas) {
            assertTrue(area.providers.isNotEmpty())
            assertTrue(area.providers.all { it in ScooterProviderCoverage.swissProviders })
            assertTrue(area.providers.containsAll(checkNotNull(area.bikes)))
        }
    }

    @Test
    fun aListedCatalogHasEachProviderWhereOneOfItsAreasReaches() {
        val zurich = GeoBounds(south = 47.27, west = 8.34, north = 47.49, east = 8.73)
        val lyon = GeoBounds(south = 45.7065, west = 4.757, north = 45.8489, east = 4.9294)
        val catalog = ScooterCatalog.Listed(areas = listOf(Voi to zurich, Bird to zurich, Lime to lyon, Voi to lyon))

        // In the catalogue's order, once each.
        assertEquals(
            ScooterProvider.entries.filter { it == Bird || it == Voi },
            catalog.providers(GeoBounds(south = 47.3, west = 8.4, north = 47.4, east = 8.5)),
        )
        assertEquals(
            ScooterProvider.entries.filter { it == Bird || it == Lime || it == Voi },
            catalog.providers(GeoBounds(south = 45.0, west = 4.0, north = 48.0, east = 9.0)),
        )
        assertEquals(emptyList<ScooterProvider>(), catalog.providers(GeoBounds(south = 46.7, west = 8.1, north = 46.8, east = 8.2)))
        assertTrue(catalog.contains(GeoPoint(latitude = 45.76, longitude = 4.83)))
        assertFalse(catalog.contains(GeoPoint(latitude = 46.7741, longitude = 8.1558)))
        assertEquals(emptyList<RentalCurfew>(), catalog.curfews)

        // Those that rent bikes too, or every one where that isn't said.
        val view = GeoBounds(south = 47.3, west = 8.4, north = 47.4, east = 8.5)
        assertEquals(catalog.providers(view), catalog.providersWithBikes(view))
        assertEquals(listOf(Voi), catalog.copy(areasWithBikes = listOf(Voi to zurich)).providersWithBikes(view))
    }
}
