package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.generated.ScooterProvider
import java.io.File
import java.util.Locale
import kotlin.math.abs
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.double
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The Android app's catalog (ProviderCatalog.kt and catalog.json) holds what the iPhone app's
 * ProviderCatalog.generated.swift holds, entry for entry: each Kotlin entry is written out as the Swift
 * generator writes it and must be the same line.
 */
class CatalogParityTest {
    private val swift: List<String> =
        File(System.getProperty("scootradar.repo"), "ios/ScootRadar/Models/ProviderCatalog.generated.swift").readLines()
    private val data = CatalogData.value

    private fun string(value: String) = Json.encodeToString(String.serializer(), value)

    /** A number as JavaScript writes it, as the generator wrote it into Swift. */
    private fun number(value: Double) =
        if (value == Math.rint(value) && abs(value) < 1e15) value.toLong().toString() else value.toString()

    private fun bounds(b: GeoBounds) =
        "GeoBounds(south: ${number(b.south)}, west: ${number(b.west)}, north: ${number(b.north)}, east: ${number(b.east)})"

    private fun pause(p: ScooterSeasonalPause) =
        "ScooterSeasonalPause(from: ${string(p.from)}, until: ${string(p.until)}, timeZone: ${string(p.timeZone)})"

    private fun numbers(lines: List<List<GeoPoint>>) = lines.joinToString(", ", "[", "]") { line ->
        line.joinToString(", ", "[", "]") { "${number(it.latitude)}, ${number(it.longitude)}" }
    }

    /** The lines after the one that is [start], up to the first that is [end]. */
    private fun section(start: String, end: String = "    ]"): List<String> {
        val from = swift.indexOf(start)
        assertTrue("No line \"$start\"", from >= 0)
        return swift.subList(from + 1, swift.subList(from + 1, swift.size).indexOf(end) + from + 1)
    }

    @Test
    fun providersAreTheSwiftOnesInTheirOrder() {
        // The iPhone's brands are data since 1.5.12 (ScooterCatalog.swift): a static member each, then a row each.
        assertEquals(
            swift.mapNotNull { Regex("""^    static let ([a-z0-9_]+) = ScooterProvider\(bundled: "\1"\)$""").matchEntire(it)?.groupValues?.get(1) },
            ScooterProvider.entries.map { it.rawValue },
        )
        // Row by row, so a name and a short name swapped, or two providers' swapped, differ. The App Store id is the
        // iPhone's alone.
        val rows = swift.filter { it.startsWith("        ScooterProviderDetails(key: ") }
            .map { it.replace(Regex(""", appStoreID: [0-9]+\),$"""), "),") }
        assertEquals(ScooterProvider.entries.map { provider ->
            // The Swift generator writes every colour opaque, as 0xRRGGBB.
            assertEquals(provider.rawValue, 0xFFL, (provider.color shr 24) and 0xFF)
            "        ScooterProviderDetails(key: ${string(provider.rawValue)}, name: ${string(provider.displayName)}, " +
                "initials: ${string(provider.shortName)}, color: 0x${String.format(Locale.ROOT, "%06X", provider.color and 0xFFFFFF)}" +
                (provider.app?.let { ", app: ${string(it.link)}" } ?: "") +
                (provider.site?.let { ", site: ${string(it)}" } ?: "") + "),"
        }, rows)
        val swiss = swift.single { it.startsWith("    static let swissProviders: [ScooterProvider] = [") }
        assertEquals(swiss.substringAfter("= [").removeSuffix("]").split(", ").map { it.removePrefix(".") },
            ScooterProvider.swissProviders.map { it.rawValue })
    }

    @Test
    fun systemIDsNameTheProviderTheSwiftMatchersName() {
        val matcher = Regex("""^        \(\.([a-z0-9_]+), (\[.*?]), (\[.*?])\),$""")
        val list = { text: String -> Json.decodeFromString<List<String>>(text) }
        val matchers = swift.mapNotNull { matcher.matchEntire(it)?.destructured }
            .map { (key, exact, prefixes) -> Triple(key, list(exact), list(prefixes)) }
        assertTrue(matchers.size >= ScooterProvider.entries.size)
        val ids = matchers.flatMap { (_, exact, prefixes) -> exact + prefixes + prefixes.map { "${it}x" } } +
            listOf("LIME_ZURICH", "hoppy_be_kortrijk", "unknown_system", "")
        for (id in ids) {
            val expected = matchers.firstOrNull { (_, exact, prefixes) ->
                id.lowercase() in exact || prefixes.any { id.lowercase().startsWith(it) }
            }?.first
            assertEquals(id, expected, ScooterProvider.forSystemID(id)?.rawValue)
        }
    }

    @Test
    fun coverageAreasAreTheSwiftOnes() {
        assertEquals(
            section("    static let swissAreas: [SwissArea] = ["),
            data.swissAreas.map { area ->
                "        SwissArea(center: GeoPoint(latitude: ${number(area.center.latitude)}, " +
                    "longitude: ${number(area.center.longitude)}), bounds: ${bounds(area.bounds)}, " +
                    "providers: [${area.providers.joinToString(", ") { "." + it.rawValue }}]),"
            },
        )
        assertEquals(
            swift.filter { it.startsWith("        systems.append(") },
            data.regionalSystems.map { (provider, area) -> "        systems.append((.${provider.rawValue}, ${bounds(area)}))" },
        )
        // Whose app rents bikes there too: of each Swiss town, in the towns' order, then the rows of regionalSystems.
        assertEquals(
            section("    static let swissBikes: [[ScooterProvider]] = ["),
            data.swissAreas.map { area -> "        [${checkNotNull(area.bikes).joinToString(", ") { "." + it.rawValue }}]," },
        )
        val positions = section("    static let systemsWithBikes: [Int] = [").flatMap { line -> Regex("[0-9]+").findAll(line).map { it.value.toInt() } }
        assertTrue(positions.isNotEmpty())
        assertEquals(positions.map(data.regionalSystems::get), data.systemsWithBikes)
        // The areas of bikes alone, which count with bikes chosen: the iPhone's bikeAreas.
        val bikeAreas = swift.filter { it.startsWith("        areas.append(") }
        assertTrue(bikeAreas.isNotEmpty())
        assertEquals(
            bikeAreas,
            data.bikeAreas.map { (provider, area) -> "        areas.append((.${provider.rawValue}, ${bounds(area)}))" },
        )
    }

    @Test
    fun citiesAreTheSwiftOnes() {
        fun rows(list: String, towns: List<ScooterCity>) = towns.map { city ->
            val pauses = if (city.pauses.isEmpty()) "" else city.pauses.joinToString(", ", ", pauses: [", "]", transform = ::pause)
            val feeds = if (city.feeds.isEmpty()) "" else city.feeds.joinToString(", ", ", feeds: [", "]") { feed ->
                "ScooterCityFeed(id: ${string(feed.id)}${feed.pause?.let { ", pause: ${pause(it)}" } ?: ""})"
            }
            "        $list.append(ScooterCity(id: ${string(city.id)}, name: ${string(city.name)}, " +
                "countryCode: ${string(city.countryCode)}, center: GeoPoint(latitude: ${number(city.center.latitude)}, " +
                "longitude: ${number(city.center.longitude)}), bounds: ${bounds(city.bounds)}$pauses$feeds))"
        }
        assertEquals(swift.filter { it.startsWith("        cities.append(") }, rows("cities", data.cities))
        // The towns of bikes alone, as Paris, apart: the iPhone's bikeCities.
        val bikeCities = rows("bikeCities", data.bikeCities)
        assertTrue(bikeCities.any { it.contains("id: \"fr:Paris\"") })
        assertEquals(swift.filter { it.startsWith("        bikeCities.append(") }, bikeCities)
        // Those whose every bike share closes for the season, as Vilnius: the iPhone's bikeSeasons.
        val bikeSeasons = rows("bikeSeasons", data.bikeSeasons)
        assertTrue(bikeSeasons.any { it.contains("id: \"lt:Vilnius\"") })
        assertEquals(swift.filter { it.startsWith("        bikeSeasons.append(") }, bikeSeasons)
        assertTrue("    static let cityCount = ${ScooterCityCatalog.cityCount}" in swift)
        assertTrue("    static let countryCount = ${ScooterCityCatalog.countryCount}" in swift)
    }

    @Test
    fun curfewsAndRuleZonesAreTheSwiftOnes() {
        val curfews = section("    static let all: [RentalCurfew] = [").filter { !it.contains("areas: rings(") }
        assertEquals(curfews, data.curfews.flatMap { curfew ->
            val nights = curfew.nights.joinToString(", ") { night ->
                val evenings = night.evenings?.joinToString(", ", "[", "]") ?: "nil"
                val dates = night.dates.joinToString(", ") { string(it) }.let { if (it.isEmpty()) it else ", dates: [$it]" }
                "RentalCurfew.Night(evenings: $evenings, fromMinute: ${night.fromMinute}, untilMinute: ${night.untilMinute}$dates)"
            }
            listOf(
                "        RentalCurfew(",
                "            city: ${string(curfew.city)}, timeZone: ${string(curfew.timeZone)},",
                "            nights: [$nights],",
                "        ),",
            )
        })
        assertEquals(
            swift.filter { Regex("^    private static let [A-Za-z0-9]+Areas: \\[\\[Double]] = ").containsMatchIn(it) }
                .map { it.substringAfter(" = ") },
            data.curfews.map { numbers(it.areas) },
        )

        val zones = section("    static let all: [CityRuleZone] = [").filter { !it.contains("lines: points(") && !it.contains("ring: ring(") }
        assertEquals(zones, data.ruleZones.flatMap { zone ->
            val hours = zone.hours.joinToString(", ") { ".init(fromMinute: ${it.fromMinute}, untilMinute: ${it.untilMinute})" }
            // A street forbids riding unless it says otherwise; an area always says.
            val kind = if (zone.kind == ScooterZoneKind.NoRide && zone.lines.isNotEmpty()) "" else " kind: .${zone.kind.rawValue},"
            // A slow one's speed, where the city gives one, which the legend shows.
            val speed = zone.maxSpeedKph?.let { " maxSpeedKph: ${number(it)}," } ?: ""
            listOf(
                "        CityRuleZone(",
                "            id: ${string(zone.id)}, authority: ${string(zone.authority)},",
                "            timeZone: ${string(zone.timeZone)},$kind$speed firstDay: ${string(zone.firstDay)}, hours: [$hours],",
                "            source: URL(string: ${string(zone.source)})!,",
                "        ),",
            )
        })
        val (streets, areas) = data.ruleZones.partition { it.lines.isNotEmpty() }
        assertEquals(
            swift.filter { Regex("^    private static let [A-Za-z0-9]+Lines: \\[\\[Double]] = ").containsMatchIn(it) }
                .map { it.substringAfter(" = ") },
            streets.map { numbers(it.lines) },
        )
        assertEquals(
            swift.filter { Regex("^    private static let [A-Za-z0-9]+Ring: \\[Double] = ").containsMatchIn(it) }
                .map { it.substringAfter(" = ") },
            areas.map { numbers(it.polygons.single()).removePrefix("[").removeSuffix("]") },
        )
    }

    @Test
    fun cityZonesAreTheIPhoneOnes() {
        // The iPhone app reads its cities' zones from CityZones.generated.json, which the generator writes
        // beside its catalog, as it writes city-zones.json beside catalog.json here, which the build splits by city: each
        // city as a downloaded city's file is, its zones with who sets them, its time zone and its source. The same zones
        // in the same order, ring for ring.
        val file = File(System.getProperty("scootradar.repo"), "ios/ScootRadar/Models/CityZones.generated.json")
        val iPhone = Json.parseToJsonElement(file.readText()).jsonObject.getValue("cities").jsonArray.flatMap { entry ->
            val city = entry.jsonObject
            val text = { key: String -> city.getValue(key).jsonPrimitive.content }
            city.getValue("zones").jsonArray.map { zone ->
                val fields = zone.jsonObject
                assertTrue(fields.getValue("id").jsonPrimitive.content.startsWith("${text("id")}-"))
                listOf(
                    fields.getValue("id").jsonPrimitive.content, text("authority"), text("timeZone"),
                    fields.getValue("kind").jsonPrimitive.content, text("source"),
                    fields.getValue("ring").jsonArray.map { it.jsonPrimitive.double },
                )
            }
        }
        val android = CityZoneData.cityZones.map { zone ->
            listOf(
                zone.id, zone.authority, zone.timeZone, zone.kind.rawValue, zone.source,
                zone.polygons.single().single().flatMap { listOf(it.latitude, it.longitude) },
            )
        }
        assertEquals(android.size, iPhone.size)
        android.zip(iPhone).forEach { (ours, theirs) -> assertEquals(ours[0].toString(), ours, theirs) }
        assertTrue("The Swift catalog still holds zone rings", swift.none { it.contains("ZoneRings: [[Double]]") })
    }

    /**
     * Android's own (STATE.md, 14 November): the cities' files have the zones' rings in whole millionths of a degree,
     * which the app reads without parsing a decimal number for each coordinate, a string each. They read as the iPhone's
     * doubles (cityZonesAreTheIPhoneOnes).
     */
    @Test
    fun cityZonesAreWrittenInWholeMillionthsOfADegree() {
        val rings = data.zoneCities.flatMap { city ->
            Json.parseToJsonElement(cityZonesFile(city)).jsonObject.getValue("zones").jsonArray.map { it.jsonObject.getValue("ring").jsonArray }
        }
        assertEquals(CityZoneData.cityZones.size, rings.size)
        for (number in rings.flatten()) {
            assertTrue(number.toString(), number.jsonPrimitive.content.trimStart('-').all { it.isDigit() })
        }
    }

    private fun cityZonesFile(name: String): String {
        val resource = "/com/plhery/scootradar/core/generated/city-zones/$name.json"
        return checkNotNull(CityZoneData::class.java.getResourceAsStream(resource)) { "$resource is missing" }
            .use { it.readBytes().decodeToString() }
    }

    /**
     * Each city has its zones in a file of its own, read once the map is over the box the index gives it: the box holds
     * every one of its zones, or one at its edge would not be drawn. The file with all of them, 11.5 MB, isn't shipped.
     */
    @Test
    fun eachCitysZonesAreInAFileOfItsOwnWithinItsBox() {
        val index = Json.parseToJsonElement(cityZonesFile("index")).jsonArray.map { it.jsonObject }
        assertEquals(data.zoneCities.toList(), index.map { it.getValue("id").jsonPrimitive.content })
        val zones = CityZoneData.cityZones.groupBy { it.id.substringBefore('-') }
        for (city in index) {
            val (south, west, north, east) = city.getValue("bounds").jsonArray.map { it.jsonPrimitive.double / 1e6 }
            val box = zones.getValue(city.getValue("id").jsonPrimitive.content).map { it.bounds }
            assertEquals(box.minOf { it.south }, south, 0.0)
            assertEquals(box.minOf { it.west }, west, 0.0)
            assertEquals(box.maxOf { it.north }, north, 0.0)
            assertEquals(box.maxOf { it.east }, east, 0.0)
        }
        assertNull(CityZoneData::class.java.getResource("/com/plhery/scootradar/core/generated/city-zones.json"))
    }

    @Test
    fun zoneDownloadsAreTheSwiftOnes() {
        // The cities whose zones the app downloads, as the app is built (CityZoneDownloads.builtIn).
        val empty = "    static let builtIn: [CityZoneDownload] = []"
        val swiftCities = if (empty in swift) emptyList() else section("    static let builtIn: [CityZoneDownload] = [")
        assertEquals(
            swiftCities,
            data.zoneDownloads.flatMap { city ->
                listOf(
                    "        CityZoneDownload(",
                    "            id: ${string(city.id)}, place: ${string(city.place)}, authority: ${string(city.authority)},",
                    "            timeZone: ${string(city.timeZone)}, source: URL(string: ${string(city.source)})!,",
                    "            bounds: ${bounds(city.bounds)}",
                    "        ),",
                )
            },
        )
        assertTrue(data.zoneDownloads.all { it.sha256 == null })
        // And the cities whose zones are built in, those of the catalog's city zones.
        assertEquals(
            section("    nonisolated static let inApp: [City] = [").map { it.substringBefore(", bounds: ") },
            data.zoneCities.map { "        City(id: ${string(it)}" },
        )
        assertEquals(CityZoneData.cityZones.map { it.id.substringBefore('-') }.toSet(), data.zoneCities)
        assertTrue(data.zoneDownloads.none { it.id in data.zoneCities })
    }

    @Test
    fun countriesAreTheSwiftOnes() {
        assertEquals(
            section("    static let anchors: [String: (latitude: Double, longitude: Double)] = [").filter { !it.trimStart().startsWith("//") },
            data.anchors.map { (code, anchor) -> "        \"$code\": (${number(anchor.latitude)}, ${number(anchor.longitude)})," },
        )
        assertEquals(
            section("    static let credits: [(title: String, url: String)] = ["),
            data.credits.map { (title, url) -> "        (${string(title)}, ${string(url)})," },
        )
        val regions = data.regionTotals.flatMap { (country, regions) ->
            listOf("        \"$country\": [") + regions.map { (code, region) ->
                val names = if (region.names.isEmpty()) "" else
                    region.names.entries.joinToString(", ", "names: [", "], ") { (language, name) -> "\"$language\": ${string(name)}" }
                "            \"$code\": ScooterRegion(name: ${string(region.name)}, ${names}latitude: ${number(region.latitude)}, " +
                    "longitude: ${number(region.longitude)}),"
            } + "        ],"
        }
        assertEquals(
            section("    static let regionTotals: [String: [String: ScooterRegion]] = [", "    ]").filter { !it.trimStart().startsWith("//") },
            regions,
        )
    }
}
