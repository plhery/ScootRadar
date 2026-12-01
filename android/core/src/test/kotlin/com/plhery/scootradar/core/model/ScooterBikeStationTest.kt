package com.plhery.scootradar.core.model

import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.Locale

// The website's StationCard.test.tsx and createStationIcon: what a bike station's card and sign say.
class ScooterBikeStationTest {
    private val launchLocale = ScooterLanguage.launchLocale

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

    private fun station(
        name: String = "Old Street",
        isVirtual: Boolean = false,
        isRenting: Boolean = true,
        bikes: Int = 4,
        ebikes: Int = 0,
        docks: Int? = 6,
        provider: String = "lime",
    ) = ScooterBikeStation(
        id = "feed:1", provider = provider, name = name, latitude = 51.5257, longitude = -0.0877,
        isVirtual = isVirtual, isRenting = isRenting, bikes = bikes, ebikes = ebikes, docks = docks,
    )

    private fun ScooterBikeStation.shown(): List<Triple<ScooterCardFigure.Kind, String, String>> =
        figures.map { Triple(it.kind, it.value, it.label) }

    @Test
    fun aStationsFiguresAreItsBikesTheElectricOnesAndThePlacesToReturnOne() {
        assertEquals(
            listOf(
                Triple(ScooterCardFigure.Kind.Bikes, "4", "bikes to rent"),
                Triple(ScooterCardFigure.Kind.Docks, "6", "places to return"),
            ),
            station().shown(),
        )
        // Some electric, as Beryl's: how many of them, beside.
        assertEquals(
            listOf(
                Triple(ScooterCardFigure.Kind.Bikes, "4", "bikes to rent"),
                Triple(ScooterCardFigure.Kind.Electric, "1", "of them electric"),
                Triple(ScooterCardFigure.Kind.Docks, "1", "place to return"),
            ),
            station(ebikes = 1, docks = 1).shown(),
        )
        // All electric, as Lime's: e-bikes, and no figure of them beside.
        assertEquals(
            listOf(
                Triple(ScooterCardFigure.Kind.Bikes, "1", "e-bike to rent"),
                Triple(ScooterCardFigure.Kind.Docks, "No dock", "leave it at the spot"),
            ),
            station(name = "", isVirtual = true, bikes = 1, ebikes = 1, docks = null).shown(),
        )
        // A docked station whose feed gives no docks has no figure of them; none to rent is a figure of its own.
        assertEquals(listOf(Triple(ScooterCardFigure.Kind.Bikes, "0", "bikes to rent")), station(bikes = 0, docks = null).shown())
        // Closed: none, the card's notice says why.
        assertTrue(station(isRenting = false).figures.isEmpty())
    }

    @Test
    fun aStationsTitleNamesItsAppAndWhatItIs() {
        assertEquals("Lime station", station().title)
        assertEquals("Lime parking spot", station(name = "", isVirtual = true).title)
        // A provider the catalog does not know is named as the feed writes it.
        assertEquals("Beryl station", station(provider = "beryl").title)
        assertEquals("Old Street", station(name = "  Old Street ").place)
    }

    @Test
    fun aLongNameIsCutShortOnTheSignAsOnTheWebsite() {
        // Beryl's in Norwich: the website shows "Riverside/Nor… 1 min" beside it.
        val long = station(name = "Riverside/Norwich Train Station")
        assertEquals("Riverside/Nor…", long.signName)
        assertEquals("Riverside/Norwich Train Station", long.place)
        assertEquals("Old Street", station(name = " Old Street ").signName)
        assertEquals("Fourteen chars", station(name = "Fourteen chars").signName)
        // No space before the ellipsis, and a character outside the BMP is never cut in two.
        assertEquals("Gare de Lille…", station(name = "Gare de Lille Flandres").signName)
        assertEquals("Library Road…", station(name = "Library Road North").signName)
        assertEquals("\uD83D\uDEB2\uD83D\uDEB2 Velo Stati…", station(name = "\uD83D\uDEB2\uD83D\uDEB2 Velo Station Nord").signName)
        assertEquals("", station(name = "", isVirtual = true).signName)
    }

    @Test
    fun aStationsSignCountsItsBikesToRent() {
        assertEquals("4", station().signCount)
        assertEquals("0", station(bikes = 0).signCount)
        assertEquals("99", station(bikes = 99).signCount)
        assertEquals("99+", station(bikes = 100).signCount)
        assertEquals("–", station(isRenting = false, bikes = 3).signCount)

        assertTrue(station(bikes = 0).isEmpty)
        assertFalse(station(bikes = 0).isClosed)
        assertFalse(station(isRenting = false, bikes = 0).isEmpty)
        assertTrue(station(isRenting = false).isClosed)
    }

    @Test
    fun talkBackReadsAStationsSignAsTheWebsiteLabelsIt() {
        assertEquals("Lime station · Old Street: 4 bikes to rent", station().markerLabel)
        assertEquals("Lime station · Old Street: 1 bike to rent", station(bikes = 1).markerLabel)
        assertEquals("Lime parking spot: 0 bikes to rent", station(name = "", isVirtual = true, bikes = 0, docks = null).markerLabel)
        assertEquals("Lime station · Old Street: closed", station(isRenting = false).markerLabel)

        ScooterLanguage.current = ScooterLanguage.Fr
        assertEquals("Station Lime · Old Street : 1 vélo à louer", station(bikes = 1).markerLabel)
        assertEquals("Place Lime : fermée", station(name = "", isVirtual = true, isRenting = false, docks = null).markerLabel)
    }

    @Test
    fun aStationOpensItsAppWhileItRentsBikes() {
        // Lime links no station: its app, as a scooter's card falls back to it.
        val lime = station()
        assertTrue(lime.rentalURLs.isEmpty())
        assertTrue(lime.opens)
        assertFalse(station(isRenting = false).opens)
        val linked = station(provider = "beryl").copy(rentalURIs = ScooterRentalURIs(ios = null, android = null, web = "https://beryl.cc/st/1"))
        assertEquals(listOf("https://beryl.cc/st/1"), linked.rentalURLs.map { it.toString() })
        assertTrue(linked.opens)
    }
}
