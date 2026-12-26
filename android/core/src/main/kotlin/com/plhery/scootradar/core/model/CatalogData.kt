package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.generated.ScooterProvider
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.decodeFromStream
import kotlinx.serialization.json.double
import kotlinx.serialization.json.jsonPrimitive

/**
 * The catalog the app runs with, which the build cuts into files read apart (android/scripts/split-catalog.mjs): where the
 * operators are, the towns and the countries, [coverage], the build's or the live catalog's; and, always the build's, the
 * night bans and the streets' rules ([CatalogRules]) and the cities' own zones ([CityZoneData]).
 */
internal class CatalogData(private val coverage: CatalogCoverage) {
    /** The Swiss towns, each with the operators renting scooters in the town itself. */
    val swissAreas: List<SwissArea> get() = coverage.swissAreas
    val regionalSystems: List<Pair<ScooterProvider, GeoBounds>> get() = coverage.regionalSystems

    /**
     * Those of [regionalSystems] whose app rents bikes there too, which with Bikes alone chosen are listed without the
     * others (docs/bikes-beta.md, "Bikes alone"); null with a live catalog that doesn't say.
     */
    val systemsWithBikes: List<Pair<ScooterProvider, GeoBounds>>? get() = coverage.systemsWithBikes

    /** The areas of the feeds of bikes alone (bikesOnly), which count with bikes chosen. */
    val bikeAreas: List<Pair<ScooterProvider, GeoBounds>> get() = coverage.bikeAreas
    val cities: List<ScooterCity> get() = coverage.cities

    /** The towns of bikes alone, as Paris, which no scooter provider serves. */
    val bikeCities: List<ScooterCity> get() = coverage.bikeCities

    /** The towns whose every bike share closes for the season ([ScooterCityCatalog.bikeSeasons]). */
    val bikeSeasons: List<ScooterCity> get() = coverage.bikeSeasons
    val countryCount: Int = coverage.cities.mapTo(HashSet()) { it.countryCode }.size
    val anchors: Map<String, GeoPoint> get() = coverage.anchors
    val credits: List<Pair<String, String>> get() = coverage.credits
    val regionTotals: Map<String, Map<String, ScooterRegion>> get() = coverage.regionTotals

    val curfews: List<RentalCurfew> get() = CatalogRules.bundled.curfews
    val ruleZones: List<CityRuleZone> get() = CatalogRules.bundled.ruleZones

    /** The cities whose zones the app downloads, as data/city-zones.json had them when the app was built. */
    val zoneDownloads: List<CityZoneDownload> get() = CityZoneData.downloads

    /** The cities whose zones are built into the app, [CityZoneData.cityZones]. */
    val zoneCities: Set<String> get() = CityZoneData.cityIDs

    /** This catalog with the areas of [brands], which it lacks, out of [coverage], a later one's: nothing else of it. */
    fun adding(brands: Set<ScooterProvider>, coverage: CatalogCoverage): CatalogData {
        fun List<Pair<ScooterProvider, GeoBounds>>.ofBrands() = filter { it.first in brands }
        return CatalogData(
            CatalogCoverage(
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
                anchors = anchors,
                credits = credits,
                regionTotals = regionTotals,
            ),
        )
    }

    companion object {
        /**
         * The catalog the app was built with, read the first time it is used: not at all by an app that runs with a live
         * catalog it saved, which has the same sections. Until 25 December 2026 every launch read both.
         */
        val bundled: CatalogData get() = build.value

        private val build = lazy { load() }

        /** Whether [bundled] was read. */
        internal val isBundledRead: Boolean get() = build.isInitialized()

        /**
         * How many towns [bundled] has, without reading them: a live catalog is to have nearly as many
         * (docs/live-catalog.md, "Checks").
         */
        val bundledTowns: Int by lazy { decode("towns", Int.serializer()) }

        /**
         * The catalog the app runs with: the one it was built with, with the areas, towns and countries of the live
         * catalog it saved, if it installed one as it started (LiveCatalog). Read the first time it is used, and the
         * same for the rest of the process but for the areas of the brands met since (LiveCatalog.add); the app touches
         * it off the main thread at launch.
         */
        val value: CatalogData get() = LiveCatalog.session.catalogData

        /** The file [name] of the catalog the app was built with. */
        @OptIn(ExperimentalSerializationApi::class)
        internal fun <T> decode(name: String, serializer: KSerializer<T>): T {
            val resource = "/com/plhery/scootradar/core/generated/$name.json"
            return checkNotNull(CatalogData::class.java.getResourceAsStream(resource)) { "$resource is missing" }
                .use { Json.decodeFromStream(serializer, it) }
        }

        private fun load(): CatalogData {
            val file = decode("coverage", File.serializer())
            // The build's own providers: the live catalog, read after this one, adds its own.
            val bundled = ScooterProvider.bundled.associateBy { it.rawValue }
            val provider = { key: String -> checkNotNull(bundled[key]) { "Unknown provider $key" } }
            return CatalogData(
                CatalogCoverage(
                    swissAreas = file.swissAreas.map { area -> area.swissArea(area.providers.map(provider), area.bikes?.map(provider)) },
                    regionalSystems = file.regionalSystems.map { providerArea(it, provider) },
                    systemsWithBikes = file.systemsWithBikes.map { providerArea(file.regionalSystems[it], provider) },
                    bikeAreas = file.bikeAreas.map { providerArea(it, provider) },
                    cities = file.cities.map(CityEntry::city),
                    bikeCities = file.bikeCities.map(CityEntry::city),
                    bikeSeasons = file.bikeSeasons.map(CityEntry::city),
                    anchors = file.countries.anchors(),
                    credits = file.countries.credits(),
                    regionTotals = file.countries.regionTotals(),
                ),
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

/** The night bans and the streets' rules the app was built with, read from its rules.json the first time either is used. */
internal class CatalogRules private constructor(val curfews: List<RentalCurfew>, val ruleZones: List<CityRuleZone>) {
    companion object {
        val bundled: CatalogRules by lazy { load() }

        private fun load(): CatalogRules {
            val file = CatalogData.decode("rules", File.serializer())
            return CatalogRules(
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
            )
        }

        /** Latitude, longitude, latitude, longitude… */
        private fun points(values: DoubleArray): List<GeoPoint> {
            check(values.size % 2 == 0) { "A line needs pairs of coordinates" }
            return List(values.size / 2) { GeoPoint(values[2 * it], values[2 * it + 1]) }
        }
    }

    @Serializable
    private class File(val curfews: List<CurfewEntry>, val ruleZones: List<RuleZoneEntry>)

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
}

/**
 * The cities' zones built into the app, a file a city, which the build cuts out of the city-zones.json that
 * scripts/generate-provider-catalog.mjs writes beside catalog.json (android/scripts/split-catalog.mjs). Only the map's
 * zones need them, from zoom 14 in: a city's are read off the main thread the first time the map is over it, and the map
 * doesn't wait for them (ScooterCatalog.readRuleZones). Until 25 December 2026 every launch read all 78 cities', 11.5 MB,
 * and kept them, whichever town it opened on.
 */
internal object CityZoneData {
    /** A city, and its zones once they are read. */
    private class City(val id: String, val bounds: GeoBounds) {
        private val read = lazy { load(id) }
        val zones: List<CityRuleZone> by read
        val isRead: Boolean get() = read.isInitialized()
    }

    /** The cities in the catalog's order, as the map draws their zones, without them. */
    private val cities: List<City> by lazy {
        CatalogData.decode("city-zones/index", ListSerializer(CityBoundsEntry.serializer())).map { city ->
            City(city.id, CatalogData.bounds(DoubleArray(4) { degrees(city.bounds[it]) }))
        }
    }

    /** Those cities' ids. */
    val cityIDs: Set<String> by lazy { cities.mapTo(LinkedHashSet()) { it.id } }

    /** The cities whose zones the app downloads instead, as data/city-zones.json had them when the app was built. */
    val downloads: List<CityZoneDownload> by lazy {
        CatalogData.decode("city-zones/downloads", ListSerializer(ZoneDownloadEntry.serializer())).map { city ->
            CityZoneDownload(
                id = city.id,
                place = city.place,
                authority = city.authority,
                timeZone = city.timeZone,
                source = city.source,
                bounds = CatalogData.bounds(city.bounds),
            )
        }
    }

    /** Reads which cities there are, and none of their zones. */
    fun readIndex() {
        cityIDs
        downloads
    }

    /** Every city's zones, which reads them all: the app asks for those [over] its map. */
    val cityZones: List<CityRuleZone> get() = cities.flatMap { it.zones }

    /** The zones, among those that have been read, of the cities that reach [area]. */
    fun read(over: GeoBounds): List<CityRuleZone> = cities.filter { it.isRead && it.bounds.intersects(over) }.flatMap { it.zones }

    /** Whether the zones of a city that reaches [over] have been read. */
    fun holds(over: GeoBounds): Boolean = cities.any { it.isRead && it.bounds.intersects(over) }

    /** Whether a city that reaches [over] has its zones yet to be read. */
    fun hasMore(over: GeoBounds): Boolean = cities.any { !it.isRead && it.bounds.intersects(over) }

    /** Reads the zones of the cities that reach [over], on the caller's thread. */
    fun load(over: GeoBounds) {
        for (city in cities) if (city.bounds.intersects(over)) city.zones
    }

    private fun load(id: String): List<CityRuleZone> {
        val city = CatalogData.decode("city-zones/$id", CityZonesEntry.serializer())
        return city.zones.map { zone ->
            CityRuleZone(
                id = zone.id,
                authority = city.authority,
                timeZone = city.timeZone,
                kind = checkNotNull(ScooterZoneKind.fromRawValue(zone.kind)) { "Unknown zone kind ${zone.kind}" },
                maxSpeedKph = zone.maxSpeedKph,
                source = city.source,
                ring = points(zone.ring),
            )
        }
    }

    /**
     * Millionths of a degree as degrees: the double a coordinate of six decimals reads as, as the division of two whole
     * numbers a double holds exactly is rounded as reading the decimal is.
     */
    private fun degrees(micro: Int): Double = micro / 1e6

    /** Latitude, longitude, latitude, longitude…, in millionths of a degree. */
    private fun points(microdegrees: IntArray): List<GeoPoint> {
        check(microdegrees.size % 2 == 0) { "A ring needs pairs of coordinates" }
        return List(microdegrees.size / 2) { GeoPoint(degrees(microdegrees[2 * it]), degrees(microdegrees[2 * it + 1])) }
    }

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

    /** A city and its zones' box, south, west, north, east, in whole millionths of a degree. */
    @Serializable
    private class CityBoundsEntry(val id: String, val bounds: IntArray)

    /** A city's zones, with who sets them, its time zone and where they say so. */
    @Serializable
    private class CityZonesEntry(val authority: String, val timeZone: String, val source: String, val zones: List<CityZoneEntry>)

    /** One of a city's zones, its ring in whole millionths of a degree, latitude, longitude, latitude, longitude… */
    @Serializable
    private class CityZoneEntry(
        val id: String,
        val kind: String,
        val maxSpeedKph: Double? = null,
        val ring: IntArray,
    )
}
