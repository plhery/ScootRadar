package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.map.TestCatalog
import java.net.URI
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

// ios/ScootRadarTests/ScooterMapLinkTests.swift.
class ScooterMapLinkTest {
    private fun link(address: String): ScooterMapLink? = ScooterMapLink(URI(address))

    private fun <T : Any> unwrap(value: T?): T {
        assertNotNull(value)
        return value!!
    }

    @Test
    fun readsTheMapLinksOfTheSite() {
        val link = unwrap(link("https://scootradar.com/map?origin=47.3769,8.5417&minBattery=45&theme=dark"))
        assertEquals(GeoPoint(latitude = 47.3769, longitude = 8.5417), link.origin)
        assertEquals("A minimum battery is no longer read", ScooterMapLink(origin = link.origin), link)

        assertEquals(ScooterMapLink(), link("https://scootradar.com/map"))
        assertEquals(
            GeoPoint(latitude = 46.2, longitude = 6.15),
            link("https://www.scootradar.com/map/?origin=%2046.2%2C%206.15")?.origin,
        )
        // The map was at "/" before the landing page: such a link carries what only the map reads.
        assertEquals(GeoPoint(latitude = 46.9481, longitude = 7.4474), link("https://scootradar.com/?origin=46.9481,7.4474")?.origin)
        assertEquals(ScooterMapLink(), link("https://scootradar.com/?tile=dark"))
    }

    @Test
    fun leavesOtherPagesAndHostsAlone() {
        for (address in listOf(
            "https://scootradar.com/",
            "https://scootradar.com/de",
            "https://scootradar.com/guides/zurich?origin=47.3769,8.5417",
            "https://scootradar.com/privacy",
            "https://scooters.plhery.com/map?origin=47.3769,8.5417",
            "http://scootradar.com/map",
            "scootradar://map",
        )) {
            assertNull(address, link(address))
        }
    }

    @Test
    fun ignoresWhatTheWebIgnores() {
        for (origin in listOf("", "47.3", "47.3,", ",8.5", "91,8.5", "47.3,181", "abc,8.5", "47.3,8.5,1", "nan,8.5")) {
            assertNull(origin, ScooterMapLink.coordinate(origin))
        }
    }

    /** A minimum range in whole metres, the filters' only minimum: a link's battery minimum beside it is not read. */
    @Test
    fun readsAMinimumRangeAndNotTheBattery() {
        val link = unwrap(link("https://scootradar.com/map?origin=48.7758,9.1829&minRange=5000"))
        assertEquals(5_000, link.minimumRange)
        assertEquals(4_828, link("https://scootradar.com/map?minRange=4828")?.minimumRange)
        // The map was at "/" before minRange existed: the site reads it on the map alone, as zones (clientParams.ts).
        assertNull(link("https://scootradar.com/?minRange=4828"))
        assertEquals(0, link("https://scootradar.com/map?minRange=0")?.minimumRange)

        assertEquals(ScooterMapLink(minimumRange = 5_000), link("https://scootradar.com/map?minBattery=60&minRange=5000"))
        assertEquals(ScooterMapLink(), link("https://scootradar.com/map?minBattery=60"))
        // The map at "/", from before the landing page, is still a link to it with a battery minimum alone, left out.
        assertEquals(ScooterMapLink(), link("https://scootradar.com/?minBattery=60"))
    }

    /**
     * The zones, the kinds of vehicle and the parking bays, as the web reads them (clientParams.ts, parseClientParams;
     * vehicleMode.ts, parseVehicleMode): anything else is no choice, and the rider's own stays.
     */
    @Test
    fun readsTheZonesTheVehiclesAndTheParkingBays() {
        assertEquals(
            ScooterMapLink(showsZones = false, vehicleKinds = ScooterVehicleKinds.Both, showsParking = false),
            link("https://scootradar.com/map?zones=0&vehicles=scooter,bike&parking=0"),
        )
        assertEquals(
            ScooterMapLink(
                origin = GeoPoint(latitude = 47.3769, longitude = 8.5417),
                minimumRange = 5_000,
                showsZones = true,
                vehicleKinds = ScooterVehicleKinds.Bikes,
                showsParking = true,
            ),
            link("https://scootradar.com/map?origin=47.3769,8.5417&minRange=5000&zones=1&vehicles=bike&parking=1"),
        )
        assertEquals(ScooterVehicleKinds.Scooters, link("https://scootradar.com/map?vehicles=scooter")?.vehicleKinds)
        // The comma as the site's address writes it or encoded, either order, any case, spaces and empty kinds left out.
        for (value in listOf("scooter,bike", "scooter%2Cbike", "bike,scooter", "Bike%2C%20SCOOTER", "scooter,+bike", "scooter,bike,", "bike,,bike,scooter")) {
            assertEquals(value, ScooterVehicleKinds.Both, link("https://scootradar.com/map?vehicles=$value")?.vehicleKinds)
        }
        assertEquals(ScooterVehicleKinds.Both, ScooterMapLink("https://scootradar.com/map?vehicles=scooter, bike")?.vehicleKinds)
        assertEquals(ScooterVehicleKinds.Bikes, ScooterMapLink.vehicleKinds(" BIKE "))

        // Anything else is no choice.
        for (value in listOf("", "%20", ",", "tram", "scooter,tram", "bikes", "scooters", "both", "all", "scooter+bike", "scooter;bike")) {
            assertNull(value, link("https://scootradar.com/map?vehicles=$value")?.vehicleKinds)
        }
        for (value in listOf("", "true", "false", "on", "off", "yes", "00", "01", "%200", "0%20", "1.0", "+1", "-0")) {
            assertEquals(value, ScooterMapLink(), link("https://scootradar.com/map?zones=$value&parking=$value"))
        }
        assertEquals(ScooterMapLink(), link("https://scootradar.com/map?zones&vehicles&parking"))
        // The first of a name counts, as for the others.
        assertEquals(ScooterMapLink(showsZones = true), link("https://scootradar.com/map?zones=1&zones=0"))

        // The map was at "/" before they existed: read on the map alone, as minRange, unless an origin marks the link.
        assertNull(link("https://scootradar.com/?zones=0&vehicles=bike&parking=0"))
        assertEquals(
            ScooterMapLink(origin = GeoPoint(latitude = 46.9481, longitude = 7.4474), vehicleKinds = ScooterVehicleKinds.Bikes),
            link("https://scootradar.com/?origin=46.9481,7.4474&vehicles=bike"),
        )
    }

    @Test
    fun ignoresARangeThatIsNoWholeNumberOfMetres() {
        for (text in listOf("", "far", "-1000", "5000.5", "5e3", "nan", "5000m", "\u0665\u0660\u0660\u0660")) {
            assertNull(text, ScooterMapLink.range(text))
        }
        assertEquals(12_000, ScooterMapLink.range(" 12000 "))
        assertEquals(12_000, ScooterMapLink.range("+12000"))
        assertNull(link("https://scootradar.com/map?minRange=-5")?.minimumRange)
    }

    // Not an iPhone test: what ScooterMapLink.swift gives for these, compiled on a Mac, where Foundation's
    // URLComponents and Double(_:) read them otherwise than the JVM would.
    @Test
    fun readsWhatFoundationReads() {
        // The first of a name counts, with no value without "=", none for bytes that are not UTF-8, and "+" kept.
        assertEquals(ScooterMapLink(), link("https://scootradar.com/map?origin&origin=3,4"))
        assertEquals(ScooterMapLink(), link("https://scootradar.com/map?minRange=5000+"))
        assertNull(link("https://scootradar.com/?origin=%FF"))
        assertEquals(ScooterMapLink(minimumRange = 5_000), link("https://scootradar.com/map?origin=%FF&minRange=5%30%30%30"))
        assertEquals(GeoPoint(latitude = 1.0, longitude = 2.0), link("https://scootradar.com/map?ori%67in=1,2")?.origin)
        assertEquals(ScooterMapLink(), link("https://scootradar.com/?origin="))
        assertNull(link("https://scootradar.com/?"))
        // Scheme and host in any case; the path decoded.
        for (address in listOf("https://SCOOTRADAR.com/map", "HTTPS://scootradar.com/map", "https://scootradar.com/%6Dap")) {
            assertEquals(address, ScooterMapLink(), link(address))
        }
        // Numbers as Swift reads them: hexadecimal too, no suffix, spaces and tabs trimmed but not line breaks.
        assertEquals(GeoPoint(latitude = 47.0, longitude = 8.0), link("https://scootradar.com/map?origin=0x2F,0x1p3")?.origin)
        assertEquals(GeoPoint(latitude = 47.3, longitude = 8.5), ScooterMapLink.coordinate("47.3,\t8.5"))
        assertNull(ScooterMapLink.coordinate("47.3,8.5\n"))
        assertEquals(GeoPoint(latitude = 0.5, longitude = -0.5), ScooterMapLink.coordinate(".5,-.5"))
        assertEquals(GeoPoint(latitude = 47.0, longitude = -8.0), ScooterMapLink.coordinate("+47,-8."))
        assertNull(ScooterMapLink.coordinate("inf,8"))
        assertEquals(GeoPoint(latitude = 0.0, longitude = 16.0), ScooterMapLink.coordinate("1e-400,0x10"))
    }

    @Test
    fun findsTheCityWhoseCentreALinkNames() {
        // Among the tests' own cities (TestCatalog): data/ moves the catalog's centres and adds cities (LOG-370).
        val cities = TestCatalog.catalog.cities
        val zurich = TestCatalog.zurich
        val near = GeoPoint(latitude = zurich.center.latitude + 0.0001, longitude = zurich.center.longitude - 0.0001)
        assertEquals("ch:zurich", ScooterCityCatalog.city(linkedAt = near, among = cities)?.id)
        assertNull(
            ScooterCityCatalog.city(
                linkedAt = GeoPoint(latitude = zurich.center.latitude + 0.01, longitude = zurich.center.longitude),
                among = cities,
            ),
        )
        // The app's reads the generated catalog's.
        val city = ScooterCityCatalog.cities.first()
        assertEquals(city.center, ScooterCityCatalog.city(linkedAt = city.center)?.center)
    }

    /**
     * LOG-267: of two cities whose centres are both within a link's reach, the nearer by the summed differences, as
     * Swift's min(by:) picks (ScooterMapLink.swift:72-83), whichever comes first; on a tie the first in the catalog,
     * as min(by:) keeps the first of equals. The offsets are powers of two, so the tie is exact.
     */
    @Test
    fun ofTwoCitiesWithinALinksReachTheNearerAndOnATieTheFirst() {
        fun town(id: String, longitude: Double) =
            ScooterCity(id, id, "CH", GeoPoint(latitude = 47.0, longitude = longitude), GeoBounds(46.9, 7.9, 47.1, 8.1))
        val step = 1.0 / 8192 // About 0.000122°, a quarter of the reach.
        val west = town("ch:west", 8.0)
        val east = town("ch:east", 8.0 + 2 * step)
        fun city(longitude: Double, among: List<ScooterCity>) =
            ScooterCityCatalog.city(linkedAt = GeoPoint(latitude = 47.0, longitude = longitude), among = among)?.id

        for (among in listOf(listOf(west, east), listOf(east, west))) {
            assertEquals("ch:west", city(8.0 - step / 2, among))
            assertEquals("ch:west", city(8.0 + step / 2, among))
            assertEquals("ch:east", city(8.0 + 3 * step / 2, among))
            assertEquals("ch:east", city(8.0 + 3 * step, among))
        }
        // Halfway, both are as near.
        assertEquals("ch:west", city(8.0 + step, listOf(west, east)))
        assertEquals("ch:east", city(8.0 + step, listOf(east, west)))
    }

    @Test
    fun aLinkIsRepairedAsFoundationRepairsIt() {
        // What URL(string:) makes of each on the iPhone, checked with Foundation on a Mac.
        assertEquals(
            "https://scootradar.com/map?a=%25zz&origin=47%20,8",
            ScooterMapLink.url("https://scootradar.com/map?a=%zz&origin=47 ,8").toString(),
        )
        assertEquals(GeoPoint(latitude = 47.0, longitude = 8.0), ScooterMapLink("https://scootradar.com/map?a=%zz&origin=47 ,8")?.origin)
        assertEquals(
            "https://scootradar.com/map?a=%5B1%5D%7C%7Bx%7D%5E%60%22%3C%3E%5Cb",
            ScooterMapLink.url("https://scootradar.com/map?a=[1]|{x}^`\"<>\\b").toString(),
        )
        assertEquals(
            "https://scootradar.com/map?origin=47.1,8#frag%232",
            ScooterMapLink.url("https://scootradar.com/map?origin=47.1,8#frag#2").toString(),
        )
        assertEquals(
            "https://scootradar.com/m%C3%A4p?origin=Z%C3%BCrich%20%C3%A9",
            ScooterMapLink.url("https://scootradar.com/m\u00E4p?origin=Z\u00FCrich \u00E9").toString(),
        )
        assertEquals("https://scootradar.com/map?a=%254", ScooterMapLink.url("https://scootradar.com/map?a=%4").toString())
        assertEquals("https://scootradar.com/map?x=%e2%82%ac", ScooterMapLink.url("https://scootradar.com/map?x=%e2%82%ac").toString())
        assertNull(ScooterMapLink.url("https://scoot radar.com/map"))
        assertNull(ScooterMapLink("https://scoot radar.com/map?origin=47,8"))
    }
}
