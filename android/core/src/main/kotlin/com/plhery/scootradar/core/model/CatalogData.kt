package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.generated.ScooterProvider
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.decodeFromStream
import kotlinx.serialization.json.double
import kotlinx.serialization.json.jsonPrimitive

/** The bulk of the catalog, read from the catalog.json scripts/generate-provider-catalog.mjs writes. */
internal class CatalogData(
    /** The Swiss towns, each with the operators renting scooters in the town itself. */
    val swissAreas: List<SwissArea>,
    val regionalSystems: List<Pair<ScooterProvider, GeoBounds>>,
    /**
     * Those of [regionalSystems] whose app rents bikes there too, which with Bikes alone chosen are listed without the
     * others (docs/bikes-beta.md, "Bikes alone"); null with a live catalog that doesn't say.
     */
    val systemsWithBikes: List<Pair<ScooterProvider, GeoBounds>>?,
    /** The areas of the feeds of bikes alone (bikesOnly), which count with bikes chosen. */
    val bikeAreas: List<Pair<ScooterProvider, GeoBounds>>,
    val cities: List<ScooterCity>,
    /** The towns of bikes alone, as Paris, which no scooter provider serves. */
    val bikeCities: List<ScooterCity>,
    /** The towns whose every bike share closes for the season ([ScooterCityCatalog.bikeSeasons]). */
    val bikeSeasons: List<ScooterCity>,
    val countryCount: Int,
    val curfews: List<RentalCurfew>,
    val ruleZones: List<CityRuleZone>,
    /** The cities whose zones the app downloads, as data/city-zones.json had them when the app was built. */
    val zoneDownloads: List<CityZoneDownload>,
    /** The cities whose zones are built into the app, [CityZoneData.cityZones]. */
    val zoneCities: Set<String>,
    val anchors: Map<String, GeoPoint>,
    val credits: List<Pair<String, String>>,
    val regionTotals: Map<String, Map<String, ScooterRegion>>,
) {
    /**
     * This catalog with the live catalog's areas, towns and countries in place of its own, whole (docs/live-catalog.md):
     * the night bans, the cities' rules and zones and the cities whose zones are downloaded stay the build's.
     */
    fun replacing(coverage: CatalogCoverage): CatalogData = CatalogData(
        swissAreas = coverage.swissAreas,
        regionalSystems = coverage.regionalSystems,
        systemsWithBikes = coverage.systemsWithBikes,
        bikeAreas = coverage.bikeAreas,
        cities = coverage.cities,
        bikeCities = coverage.bikeCities,
        bikeSeasons = coverage.bikeSeasons,
        countryCount = coverage.cities.mapTo(HashSet()) { it.countryCode }.size,
        curfews = curfews,
        ruleZones = ruleZones,
        zoneDownloads = zoneDownloads,
        zoneCities = zoneCities,
        anchors = coverage.anchors,
        credits = coverage.credits,
        regionTotals = coverage.regionTotals,
    )

    /** This catalog with the areas of [brands], which it lacks, out of [coverage], a later one's: nothing else of it. */
    fun adding(brands: Set<ScooterProvider>, coverage: CatalogCoverage): CatalogData {
        fun List<Pair<ScooterProvider, GeoBounds>>.ofBrands() = filter { it.first in brands }
        return CatalogData(
            swissAreas = swissAreas.map { area ->
                val now = coverage.swissAreas.firstOrNull { it.center == area.center } ?: return@map area
                SwissArea(
                    center = area.center,
                    bounds = area.bounds,
                    providers = area.providers + now.providers.filter { it in brands },
                    bikes = area.bikes?.let { bikes -> bikes + (now.bikes ?: now.providers).filter { it in brands } },
                )
            },
            regionalSystems = regionalSystems + coverage.regionalSystems.ofBrands(),
            systemsWithBikes = systemsWithBikes?.let { it + (coverage.systemsWithBikes ?: coverage.regionalSystems).ofBrands() },
            bikeAreas = bikeAreas + coverage.bikeAreas.ofBrands(),
            cities = cities,
            bikeCities = bikeCities,
            bikeSeasons = bikeSeasons,
            countryCount = countryCount,
            curfews = curfews,
            ruleZones = ruleZones,
            zoneDownloads = zoneDownloads,
            zoneCities = zoneCities,
            anchors = anchors,
            credits = credits,
            regionTotals = regionTotals,
        )
    }

    companion object {
        private const val RESOURCE = "/com/plhery/scootradar/core/generated/catalog.json"

        /** The catalog the app was built with, read the first time it is used. */
        val bundled: CatalogData by lazy { load() }

        /**
         * The catalog the app runs with: the one it was built with, with the areas, towns and countries of the live
         * catalog it saved, if it installed one as it started (LiveCatalog). Read the first time it is used, and the
         * same for the rest of the process but for the areas of the brands met since (LiveCatalog.add); the app touches
         * it off the main thread at launch.
         */
        val value: CatalogData get() = LiveCatalog.session.catalogData

        @OptIn(ExperimentalSerializationApi::class)
        private fun load(): CatalogData {
            val stream = checkNotNull(CatalogData::class.java.getResourceAsStream(RESOURCE)) { "$RESOURCE is missing" }
            val file = stream.use { Json.decodeFromStream(File.serializer(), it) }
            // The build's own providers: the live catalog, read after this one, adds its own.
            val bundled = ScooterProvider.bundled.associateBy { it.rawValue }
            val provider = { key: String -> checkNotNull(bundled[key]) { "Unknown provider $key" } }
            return CatalogData(
                swissAreas = file.swissAreas.map { area -> area.swissArea(area.providers.map(provider), area.bikes?.map(provider)) },
                regionalSystems = file.regionalSystems.map { providerArea(it, provider) },
                systemsWithBikes = file.systemsWithBikes.map { providerArea(file.regionalSystems[it], provider) },
                bikeAreas = file.bikeAreas.map { providerArea(it, provider) },
                bikeCities = file.bikeCities.map(CityEntry::city),
                bikeSeasons = file.bikeSeasons.map(CityEntry::city),
                cities = file.cities.map(CityEntry::city),
                countryCount = file.cities.mapTo(HashSet()) { it.countryCode }.size,
                curfews = file.curfews.map { curfew ->
                    RentalCurfew(
                        city = curfew.city,
                        timeZone = curfew.timeZone,
                        nights = curfew.nights.map { RentalCurfew.Night(it.evenings?.toSet(), it.fromMinute, it.untilMinute, it.dates) },
                        areas = curfew.areas.map(::points),
                    )
                },
                ruleZones = file.ruleZones.map { zone ->
                    val kind = checkNotNull(ScooterZoneKind.fromRawValue(zone.kind)) { "Unknown rule ${zone.kind}" }
                    val hours = zone.hours.map { CityRuleZone.Hours(it.fromMinute, it.untilMinute) }
                    zone.ring?.let { ring ->
                        CityRuleZone.area(
                            id = zone.id,
                            authority = zone.authority,
                            timeZone = zone.timeZone,
                            kind = kind,
                            maxSpeedKph = zone.maxSpeedKph,
                            firstDay = zone.firstDay,
                            hours = hours,
                            source = zone.source,
                            ring = points(ring),
                        )
                    } ?: CityRuleZone(
                        id = zone.id,
                        authority = zone.authority,
                        timeZone = zone.timeZone,
                        kind = kind,
                        maxSpeedKph = zone.maxSpeedKph,
                        firstDay = zone.firstDay,
                        hours = hours,
                        source = zone.source,
                        lines = zone.lines.map(::points),
                    )
                },
                zoneDownloads = file.zoneDownloads.map { city ->
                    CityZoneDownload(
                        id = city.id,
                        place = city.place,
                        authority = city.authority,
                        timeZone = city.timeZone,
                        source = city.source,
                        bounds = bounds(city.bounds),
                    )
                },
                zoneCities = file.zoneCities.toSet(),
                anchors = file.countries.anchors(),
                credits = file.countries.credits(),
                regionTotals = file.countries.regionTotals(),
            )
        }

        /** A provider's key, then its area's south, west, north and east. */
        internal fun providerArea(system: JsonArray, provider: (String) -> ScooterProvider): Pair<ScooterProvider, GeoBounds> =
            provider(system[0].jsonPrimitive.content) to bounds(areaBounds(system))

        /** The south, west, north and east of a provider's area, after its key. */
        internal fun areaBounds(system: JsonArray): DoubleArray = DoubleArray(4) { system[it + 1].jsonPrimitive.double }

        internal fun bounds(values: DoubleArray): GeoBounds {
            check(values.size == 4) { "A box needs south, west, north and east" }
            return GeoBounds(values[0], values[1], values[2], values[3])
        }

        /** Latitude, longitude, latitude, longitude… */
        private fun points(values: DoubleArray): List<GeoPoint> {
            check(values.size % 2 == 0) { "A line needs pairs of coordinates" }
            return List(values.size / 2) { GeoPoint(values[2 * it], values[2 * it + 1]) }
        }
    }

    @Serializable
    private class File(
        val swissAreas: List<SwissAreaEntry>,
        val regionalSystems: List<JsonArray>,
        /** Positions, from 0, in [regionalSystems]. */
        val systemsWithBikes: List<Int>,
        val bikeAreas: List<JsonArray>,
        val cities: List<CityEntry>,
        val bikeCities: List<CityEntry>,
        val bikeSeasons: List<CityEntry>,
        val curfews: List<CurfewEntry>,
        val ruleZones: List<RuleZoneEntry>,
        val zoneDownloads: List<ZoneDownloadEntry>,
        val zoneCities: List<String>,
        val countries: CountriesEntry,
    )

    // The sections the live catalog has too, in the same shapes (docs/live-catalog.md), which LiveCatalog reads with these.

    /**
     * A Swiss town: its centre, its box south, west, north, east, the keys of its operators, and of those that rent bikes
     * there, since 22 December 2026.
     */
    @Serializable
    internal class SwissAreaEntry(
        val center: DoubleArray,
        val bounds: DoubleArray,
        val providers: List<String>,
        val bikes: List<String>? = null,
    ) {
        fun swissArea(providers: List<ScooterProvider>, bikes: List<ScooterProvider>?) =
            SwissArea(GeoPoint(center[0], center[1]), bounds(bounds), providers, bikes)
    }

    /** A town: its centre, latitude and longitude, and its box south, west, north, east. */
    @Serializable
    internal class CityEntry(
        val id: String,
        val name: String,
        val countryCode: String,
        val center: DoubleArray,
        val bounds: DoubleArray,
        val pauses: List<PauseEntry> = emptyList(),
        val feeds: List<FeedEntry> = emptyList(),
    ) {
        fun city() = ScooterCity(
            id = id,
            name = name,
            countryCode = countryCode,
            center = GeoPoint(center[0], center[1]),
            bounds = bounds(bounds),
            pauses = pauses.map(PauseEntry::pause),
            feeds = feeds.map { ScooterCityFeed(it.id, it.pause?.pause()) },
        )
    }

    @Serializable
    internal class PauseEntry(val from: String, val until: String, val timeZone: String) {
        fun pause() = ScooterSeasonalPause(from, until, timeZone)
    }

    @Serializable
    internal class FeedEntry(val id: String, val pause: PauseEntry? = null)

    @Serializable
    private class CurfewEntry(val city: String, val timeZone: String, val nights: List<NightEntry>, val areas: List<DoubleArray>)

    @Serializable
    private class NightEntry(
        val evenings: List<Int>? = null,
        val fromMinute: Int,
        val untilMinute: Int,
        val dates: List<String> = emptyList(),
    )

    @Serializable
    private class RuleZoneEntry(
        val id: String,
        val authority: String,
        val timeZone: String,
        /** "slow"; left out for no riding. */
        val kind: String = "noRide",
        /** A slow one's speed, where the city gives one. */
        val maxSpeedKph: Double? = null,
        val firstDay: String,
        val hours: List<HoursEntry>,
        val source: String,
        /** A street's centrelines; or, for an area, its ring as latitude, longitude, latitude, longitude… */
        val lines: List<DoubleArray> = emptyList(),
        val ring: DoubleArray? = null,
    )

    @Serializable
    private class HoursEntry(val fromMinute: Int, val untilMinute: Int)

    /** A city whose zones the app downloads, its bounds south, west, north, east. */
    @Serializable
    private class ZoneDownloadEntry(
        val id: String,
        val place: String,
        val authority: String,
        val timeZone: String,
        val source: String,
        val bounds: DoubleArray,
    )

    /** Where each country's total stands zoomed out, latitude and longitude, the countries' credits, and their regions'. */
    @Serializable
    internal class CountriesEntry(
        val anchors: Map<String, DoubleArray>,
        val credits: List<CreditEntry>,
        val regionTotals: Map<String, Map<String, RegionEntry>>,
    ) {
        fun anchors(): Map<String, GeoPoint> = anchors.mapValues { (_, anchor) -> GeoPoint(anchor[0], anchor[1]) }

        fun credits(): List<Pair<String, String>> = credits.map { it.title to it.url }

        fun regionTotals(): Map<String, Map<String, ScooterRegion>> = regionTotals.mapValues { (_, regions) ->
            regions.mapValues { (_, region) -> ScooterRegion(region.name, region.names, region.latitude, region.longitude) }
        }
    }

    @Serializable
    internal class CreditEntry(val title: String, val url: String)

    @Serializable
    internal class RegionEntry(
        val name: String,
        val names: Map<String, String> = emptyMap(),
        val latitude: Double,
        val longitude: Double,
    )
}

/**
 * A Swiss town: its centre, its box, padded, the operators renting scooters in the town itself, and those of them that
 * rent bikes there, null with a live catalog that doesn't say.
 */
internal class SwissArea(
    val center: GeoPoint,
    val bounds: GeoBounds,
    val providers: List<ScooterProvider>,
    val bikes: List<ScooterProvider>?,
)

/** The sections of the catalog the live catalog replaces whole: where each provider operates, the towns and the countries. */
internal class CatalogCoverage(
    val swissAreas: List<SwissArea>,
    val regionalSystems: List<Pair<ScooterProvider, GeoBounds>>,
    /** Those of [regionalSystems] whose app rents bikes there too; null from a file that doesn't say. */
    val systemsWithBikes: List<Pair<ScooterProvider, GeoBounds>>?,
    val bikeAreas: List<Pair<ScooterProvider, GeoBounds>>,
    val cities: List<ScooterCity>,
    val bikeCities: List<ScooterCity>,
    /** Empty from a file that doesn't say. */
    val bikeSeasons: List<ScooterCity>,
    val anchors: Map<String, GeoPoint>,
    val credits: List<Pair<String, String>>,
    val regionTotals: Map<String, Map<String, ScooterRegion>>,
)

/**
 * The cities' zones built into the app, read from the city-zones.json scripts/generate-provider-catalog.mjs writes beside
 * catalog.json: nine tenths of the catalog's bytes, which only the map's zones need, from zoom 14 in. The app reads them
 * off the main thread at launch, after the rest of the catalog, and the map opens without waiting for them
 * (ScooterCatalog.ruleZonesIfRead): reading both kept the map's activity waiting about 150 ms (STATE.md, 14 November).
 */
internal class CityZoneData private constructor(val cityZones: List<CityRuleZone>, ruleZones: List<CityRuleZone>) {
    /** Seoul's streets and the cities' zones, put together once (CityRuleZone.onMap). */
    val onMap: List<CityRuleZone> = ruleZones + cityZones

    companion object {
        private const val RESOURCE = "/com/plhery/scootradar/core/generated/city-zones.json"

        private val read = lazy { CityZoneData(load(), CatalogData.value.ruleZones) }

        /** Read the first time it is used, after the rest of the catalog. */
        val value: CityZoneData by read

        /** Whether they have been read, which asking doesn't wait for. */
        val isRead: Boolean get() = read.isInitialized()

        @OptIn(ExperimentalSerializationApi::class)
        private fun load(): List<CityRuleZone> {
            val stream = checkNotNull(CityZoneData::class.java.getResourceAsStream(RESOURCE)) { "$RESOURCE is missing" }
            val zones = stream.use { Json.decodeFromStream(ListSerializer(CityZoneEntry.serializer()), it) }
            return zones.map { zone ->
                val kind = checkNotNull(ScooterZoneKind.fromRawValue(zone.kind)) { "Unknown zone kind ${zone.kind}" }
                CityRuleZone(
                    id = zone.id,
                    authority = zone.authority,
                    timeZone = zone.timeZone,
                    kind = kind,
                    maxSpeedKph = zone.maxSpeedKph,
                    source = zone.source,
                    ring = points(zone.ring),
                )
            }
        }

        /**
         * Millionths of a degree, latitude, longitude, latitude, longitude…: each the double a coordinate of six decimals
         * reads as, as the division of two whole numbers a double holds exactly is rounded as reading the decimal is.
         */
        private fun points(microdegrees: IntArray): List<GeoPoint> {
            check(microdegrees.size % 2 == 0) { "A ring needs pairs of coordinates" }
            return List(microdegrees.size / 2) { GeoPoint(microdegrees[2 * it] / 1e6, microdegrees[2 * it + 1] / 1e6) }
        }
    }

    /** One of a city's zones, its ring in whole millionths of a degree, latitude, longitude, latitude, longitude… */
    @Serializable
    private class CityZoneEntry(
        val maxSpeedKph: Double? = null,
        val id: String,
        val authority: String,
        val timeZone: String,
        val kind: String,
        val source: String,
        val ring: IntArray,
    )
}
