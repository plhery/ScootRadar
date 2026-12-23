package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.api.ScooterAPIJson
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterVehiclePayload
import com.plhery.scootradar.core.map.vehicleName
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Bikes
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Both
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Scooters
import java.time.Instant
import java.time.ZoneId
import java.util.Locale
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

// Bikes beside scooters, in beta (docs/bikes-beta.md): a vehicle that says it is a bike, the range that never
// judges it, its card, and the words of each choice, Scooters keeping every word it had.
class ScooterVehicleKindsTest {
    private val launchLocale = ScooterLanguage.launchLocale
    private val metric = Locale.UK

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
    fun theChoicesAreSentAsTheServerReadsThem() {
        assertNull(Scooters.query)
        assertEquals("bike", Bikes.query)
        assertEquals("scooter,bike", Both.query)
        assertEquals(listOf(Scooters, Bikes, Both), ScooterVehicleKinds.entries.map { ScooterVehicleKinds.fromRawValue(it.rawValue) })
        assertNull(ScooterVehicleKinds.fromRawValue(null))
        assertNull(ScooterVehicleKinds.fromRawValue("bike,scooter"))
        assertEquals(listOf("Scooters", "Bikes", "Both"), ScooterVehicleKinds.entries.map { it.title })
    }

    /** vehicle_type is absent for a scooter; a kind this build does not know is shown as a bike. */
    @Test
    fun aVehicleSaysWhetherItIsABike() {
        fun decoded(type: String?): Scooter = ScooterAPIJson.decodeFromString<ScooterVehiclePayload>(
            """
            {
              "provider": "lime", "lat": 47.3769, "lng": 8.5417, "battery": null, "range_m": null,
              "vehicle_id": "one", "deep_link": null, "distance_m": null
              ${type?.let { ", \"vehicle_type\": \"$it\"" } ?: ""}
            }
            """,
        ).model

        val scooter = decoded(null)
        assertNull(scooter.vehicleType)
        assertFalse(scooter.isBike)
        assertNull(scooter.kindTitle)

        val ebike = decoded("ebike")
        assertTrue(ebike.isBike)
        assertFalse(ebike.isPedalBike)
        assertEquals("E-bike", ebike.kindTitle)

        val pedal = decoded("bike")
        assertTrue(pedal.isBike)
        assertTrue(pedal.isPedalBike)
        assertEquals("Bike", pedal.kindTitle)

        val cargo = decoded("cargo_bike")
        assertTrue(cargo.isBike)
        assertFalse(cargo.isPedalBike)
        assertEquals("Bike", cargo.kindTitle)

        assertEquals("Lime scooter", vehicleName(scooter))
        assertEquals("Lime e-bike", vehicleName(ebike))
        assertEquals("Lime bike", vehicleName(pedal))
        assertEquals("Lime bike", vehicleName(cargo))
    }

    /**
     * A cargo bike, as nextbike's CARGObikes: its vehicle_type stays ebike or bike, and its card and name say it is a
     * cargo bike (the website's ScooterCard and vehicleWords).
     */
    @Test
    fun aCargoBikeSaysItIsOne() {
        fun decoded(type: String?, cargo: Boolean?): Scooter = ScooterAPIJson.decodeFromString<ScooterVehiclePayload>(
            """
            {
              "provider": "lime", "lat": 47.3769, "lng": 8.5417, "battery": null, "range_m": null,
              "vehicle_id": "one", "deep_link": null, "distance_m": null
              ${type?.let { ", \"vehicle_type\": \"$it\"" } ?: ""}
              ${cargo?.let { ", \"cargo\": $it" } ?: ""}
            }
            """,
        ).model

        val cargoEbike = decoded("ebike", cargo = true)
        assertTrue(cargoEbike.isCargo)
        assertTrue(cargoEbike.isCargoBike)
        assertFalse(cargoEbike.isPedalBike)
        assertEquals("Cargo e-bike", cargoEbike.kindTitle)
        assertEquals("Lime cargo e-bike", vehicleName(cargoEbike))

        // A pedalled one is still a pedal bike: "Pedal bike" takes its battery's place, as any pedal bike's.
        val cargoBike = decoded("bike", cargo = true)
        assertTrue(cargoBike.isCargoBike)
        assertTrue(cargoBike.isPedalBike)
        assertEquals("Cargo bike", cargoBike.kindTitle)
        assertEquals("Lime cargo bike", vehicleName(cargoBike))
        assertEquals("Pedal bike", ScooterCardContent(scooter = cargoBike, metres = 400.0, quote = null, locale = metric).figures.last().label)

        // Absent or false, it is the bike it was.
        for (cargo in listOf(null, false)) {
            val ebike = decoded("ebike", cargo)
            assertFalse(ebike.isCargo)
            assertEquals("E-bike", ebike.kindTitle)
            assertEquals("Lime e-bike", vehicleName(ebike))
            assertEquals("Bike", decoded("bike", cargo).kindTitle)
        }

        // A scooter is never one, whatever its feed says.
        val scooter = decoded(null, cargo = true)
        assertFalse(scooter.isCargoBike)
        assertNull(scooter.kindTitle)
        assertEquals("Lime scooter", vehicleName(scooter))

        // In the rider's language.
        ScooterLanguage.current = ScooterLanguage.De
        assertEquals("E-Lastenrad", cargoEbike.kindTitle)
        assertEquals("Lime-Lastenrad", vehicleName(cargoBike))
        ScooterLanguage.current = ScooterLanguage.Fr
        assertEquals("Vélo cargo", cargoBike.kindTitle)
    }

    /** A bike rides with a flat battery, and a pedal bike has none: every one passes, whatever the minimum. */
    @Test
    fun theRangeJudgesScootersAlone() {
        val short = vehicle(id = "short", battery = 20)
        val flat = vehicle(id = "flat", type = "ebike", battery = 2)
        val pedal = vehicle(id = "pedal", type = "bike")
        val all = listOf(short, flat, pedal)

        assertFalse(ScooterFiltering.passesRange(short, minimumRange = 8_047))
        assertTrue(ScooterFiltering.passesRange(flat, minimumRange = 8_047))
        assertTrue(ScooterFiltering.passesRange(pedal, minimumRange = 8_047))

        val every = ScooterProvider.entries.toSet()
        fun ids(kinds: ScooterVehicleKinds, minimumRange: Int = 0) =
            ScooterFiltering.mapScooters(all, minimumRange = minimumRange, enabledProviders = every, kinds = kinds).map { it.vehicleID }
        assertEquals(listOf("short"), ids(Scooters))
        assertEquals(listOf("flat", "pedal"), ids(Bikes))
        assertEquals(listOf("short", "flat", "pedal"), ids(Both))
        assertEquals(listOf("flat", "pedal"), ids(Both, minimumRange = 8_047))

        val view = GeoBounds(south = 47.0, west = 8.0, north = 48.0, east = 9.0)
        val bikes = ScooterFiltering.visibleSummary(all, viewport = view, minimumRange = 8_047, enabledProviders = every, kinds = Bikes)
        // The kinds not shown are not hidden by the filters: they are not counted before them either.
        assertEquals(2, bikes.count)
        assertEquals(2, bikes.unfilteredCount)
        val both = ScooterFiltering.visibleSummary(all, viewport = view, minimumRange = 8_047, enabledProviders = every, kinds = Both)
        assertEquals(2, both.count)
        assertEquals(3, both.unfilteredCount)
    }

    @Test
    fun theFiltersButtonCountsWhatIsShown() {
        assertEquals(
            listOf("Show 0 scooters", "Show 1 scooter", "Show 12 scooters"),
            listOf(0, 1, 12).map { ScooterFiltering.showResultsTitle(it) },
        )
        assertEquals(
            listOf("Show 0 bikes", "Show 1 bike", "Show 1,200 bikes"),
            listOf(0, 1, 1_200).map { ScooterFiltering.showResultsTitle(it, kinds = Bikes) },
        )
        assertEquals(
            listOf("Show 0 vehicles", "Show 1 vehicle", "Show 12 vehicles"),
            listOf(0, 1, 12).map { ScooterFiltering.showResultsTitle(it, kinds = Both) },
        )
    }

    @Test
    fun theDocksWordsFollowTheChoice() {
        assertEquals("scooters nearby", ScooterCountContext.Nearby.label(12, kinds = Scooters))
        assertEquals("scooter on this map", ScooterCountContext.OnThisMap.label(1, kinds = Scooters))
        assertEquals("bike nearby", ScooterCountContext.Nearby.label(1, kinds = Bikes))
        assertEquals("bikes on this map", ScooterCountContext.OnThisMap.label(12, kinds = Bikes))
        assertEquals("vehicles nearby", ScooterCountContext.Nearby.label(12, kinds = Both))
        assertEquals("vehicle on this map", ScooterCountContext.OnThisMap.label(1, kinds = Both))

        assertEquals("No scooters here right now. Zoom out or move the map.", ScooterDockHint.EmptyArea.text)
        assertEquals("No bikes here right now. Zoom out or move the map.", ScooterDockHint.EmptyArea.text(Bikes))
        assertEquals("No vehicles here right now. Zoom out or move the map.", ScooterDockHint.EmptyArea.text(Both))
        assertEquals("Tap a city to see its scooters.", ScooterDockHint.TapCity.text)
        assertEquals("Tap a city to see its bikes.", ScooterDockHint.TapCity.text(Bikes))
        assertEquals("Tap a city to see its vehicles.", ScooterDockHint.TapCity.text(Both))

        val lead = { kinds: ScooterVehicleKinds -> ScooterDockLead(vehicle(id = "near", provider = "voi"), metres = 120.0, kinds = kinds) }
        assertEquals("to the nearest scooter", lead(Scooters).words)
        assertEquals("to the nearest bike", lead(Bikes).words)
        assertEquals("to the nearest vehicle", lead(Both).words)
        assertTrue(lead(Scooters).accessibilityLabel(metric).startsWith("Nearest scooter: Voi, "))
        assertTrue(lead(Bikes).accessibilityLabel(metric).startsWith("Nearest bike: Voi, "))
        assertTrue(lead(Both).accessibilityLabel(metric).startsWith("Nearest vehicle: Voi, "))

        assertEquals("No scooters match your filters here", ScooterFilterSummary(hiddenCount = null, providers = emptyList()).title)
        assertEquals("No bikes match your filters here", ScooterFilterSummary(hiddenCount = null, providers = emptyList(), kinds = Bikes).title)
        assertEquals("1 bike hidden by your filters", ScooterFilterSummary(hiddenCount = 1, providers = emptyList(), kinds = Bikes).title)
        assertEquals("1 vehicle hidden by your filters", ScooterFilterSummary(hiddenCount = 1, providers = emptyList(), kinds = Both).title)
        assertEquals("12 vehicles hidden by your filters", ScooterFilterSummary(hiddenCount = 12, providers = emptyList(), kinds = Both).title)

        assertEquals("Zürich, one scooter", Scooters.namedCount("Zürich", 1))
        assertEquals("Zürich, 12 scooters", Scooters.namedCount("Zürich", 12))
        assertEquals("Lime, one bike", Bikes.namedCount("Lime", 1))
        assertEquals("Lime, 12 bikes", Bikes.namedCount("Lime", 12))
        assertEquals("Zürich, one vehicle", Both.namedCount("Zürich", 1))
        assertEquals("Zürich, 1,200 vehicles", Both.namedCount("Zürich", 1_200, Locale.US))
    }

    /**
     * A pedal bike says so where the battery would be; its range is only the one it reports, beside it; its price
     * only its own; and a night ban, a scooter rule, is never on its card.
     */
    @Test
    fun aBikesCard() {
        val pedal = ScooterCardContent(scooter = vehicle(id = "p", type = "bike"), metres = 400.0, quote = null, locale = metric)
        assertEquals(
            listOf(ScooterCardFigure.Kind.Walk, ScooterCardFigure.Kind.Distance, ScooterCardFigure.Kind.Pedal),
            pedal.figures.map { it.kind },
        )
        assertEquals("Pedal bike", pedal.figures.last().label)
        assertNull(pedal.facts)
        assertEquals("Price shown in the Lime app", pedal.note)

        // It takes the battery's cell, before a range, which joins the line under the name.
        val ranged = vehicle(id = "r", type = "bike", rangeMeters = 39_000)
        val near = ScooterCardContent(scooter = ranged, metres = 400.0, quote = null, locale = metric)
        assertEquals(ScooterCardFigure.Kind.Pedal, near.figures.last().kind)
        assertEquals("${Scooter.formattedLength(39_000.0, metric)} range", near.facts)

        val alone = ScooterCardContent(scooter = ranged, metres = null, quote = null, locale = metric)
        assertEquals(listOf(ScooterCardFigure.Kind.Pedal, ScooterCardFigure.Kind.Range), alone.figures.map { it.kind })
        assertEquals("Pedal bike", alone.figures.first().label)
        assertNull(alone.facts)

        // Where the walk and the distance take the first cells, and a price the third, the range joins the line.
        val pricing = ScooterRidePricing(currency = "CHF", unlockFeeMinorUnits = 100, minuteFeeMinorUnits = 30)
        val priced = vehicle(id = "pr", type = "bike", rangeMeters = 39_000).copy(pricing = pricing)
        val quote = RidePriceEstimator.quote(pricing = pricing, durationMinutes = 10)
        val walked = ScooterCardContent(scooter = priced, metres = 400.0, quote = quote, locale = metric)
        assertEquals(
            listOf(ScooterCardFigure.Kind.Walk, ScooterCardFigure.Kind.Distance, ScooterCardFigure.Kind.Price),
            walked.figures.map { it.kind },
        )
        assertEquals("Pedal bike · ${Scooter.formattedLength(39_000.0, metric)} range", walked.facts)

        // An e-bike's battery is a battery, as a scooter's; one that reports none says nothing of it.
        val ebike = ScooterCardContent(scooter = vehicle(id = "e", type = "ebike", battery = 80), metres = null, quote = null, locale = metric)
        assertEquals(listOf(ScooterCardFigure.Kind.Battery), ebike.figures.map { it.kind })
        assertNull(ebike.facts)
        assertNull(ScooterCardContent(scooter = vehicle(id = "e", type = "ebike"), metres = 400.0, quote = null, locale = metric).facts)

        val ban = RentalCurfew.Active(city = "Oslo", until = Instant.parse("2026-10-13T03:00:00Z"), timeZone = ZoneId.of("Europe/Oslo"))
        val scooterCard = ScooterCardContent(scooter = vehicle(id = "s"), metres = 60.0, quote = null, curfew = ban, locale = metric)
        assertTrue(scooterCard.curfew.orEmpty().startsWith("Night ban in Oslo"))
        val bikeCard = ScooterCardContent(scooter = vehicle(id = "b", type = "ebike"), metres = 60.0, quote = null, curfew = ban, locale = metric)
        assertNull(bikeCard.curfew)
    }

    private fun vehicle(
        id: String,
        provider: String = "lime",
        type: String? = null,
        battery: Int? = null,
        rangeMeters: Int? = null,
    ): Scooter = Scooter(
        provider = provider,
        latitude = 47.3769,
        longitude = 8.5417,
        battery = battery,
        rangeMeters = rangeMeters,
        vehicleID = id,
        deepLink = null,
        rentalURIs = null,
        distanceMeters = 0.0,
        vehicleType = type,
    )
}
