package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.generated.ScooterProvider
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.Month
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.PI
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// The catalog the iPhone app has in ProviderCatalog.generated.swift, read from the generated
// files (CatalogData) the first time each is used, as Swift's static lets are.

data class ScooterCity(
    val id: String,
    val name: String,
    /** CH, FR, DE, IT, BE, NO, GB… */
    val countryCode: String,
    val center: GeoPoint,
    val bounds: GeoBounds,
    /** The seasonal pauses of its service areas when every one has one, like pauses on the web. */
    val pauses: List<ScooterSeasonalPause> = emptyList(),
    /**
     * The feeds of its service areas, each with the area's pause: it is off season once their operators
     * have all closed its season or are in their pause, as closedForSeason on the web.
     */
    val feeds: List<ScooterCityFeed> = emptyList(),
) {
    /** The country in the user's language, such as "Germany". */
    val countryName: String
        get() {
            val region = runCatching { Locale.Builder().setRegion(countryCode).build() }.getOrNull() ?: return countryCode
            // The JDK answers a region it has no name for with its code.
            return region.getDisplayCountry(ScooterLanguage.current.locale).takeIf { it.isNotEmpty() && it != region.country }
                ?: countryCode
        }

    /** The city as a place to search from. */
    val destination: MapDestination
        get() = MapDestination(title = name, subtitle = countryName, point = center, kind = MapDestination.Kind.City, isCovered = true)
}

/** A feed with a service area in a city, by the id meta.seasonOver names it with. */
data class ScooterCityFeed(
    /** "kazakhstan:whoosh_kz_nqz": the country's source, then the system's id. */
    val id: String,
    /** The seasonal pause of its service area there, if it has one. */
    val pause: ScooterSeasonalPause? = null,
)

/**
 * The part of the year a city has no scooters, as Montréal each winter, like src/lib/seasonalPauses.ts. Its
 * operators may list nothing or stop answering then, so the dock says when the scooters are back.
 * ScooterCity.pauses is generated from the catalogs' `seasonal` windows. Some operators say themselves that
 * a town's season is over, as Whoosh for Astana: the answers name those feeds (`seasonOver`), and the town is
 * off season once every feed of ScooterCity.feeds is closed or in its pause.
 */
data class ScooterSeasonalPause(
    /** Local "MM-DD": the first day without scooters. */
    val from: String,
    /**
     * Local "MM-DD": the first day they are back; or, on no set day, "clear", once the streets are clear of
     * snow and ice, as in Skien, or "spring", as in Kos and other seaside towns.
     */
    val until: String,
    /** The IANA time zone the dates are in. */
    val timeZone: String,
) {
    /** When the scooters come back. */
    sealed interface Return {
        /** In that month, 1 for January. */
        data class Month(val month: Int) : Return

        /** Once the streets are clear, on no set day, after a pause from that local "MM-DD". */
        data class Clear(val from: String) : Return

        /** In spring, on no set day. */
        data object Spring : Return

        /** When its operators open its season again: they have closed it, and set no day. */
        data object SeasonOver : Return
    }

    data class Active(
        val city: String,
        val back: Return,
        /** The box of a city that has scooters now holds the point too, as Oslo's does in Lørenskog. */
        val besideOpen: Boolean = false,
        /** It is the town's bikes that are away ([activeForBikes]), as Vilnius's Cyclocity until April. */
        val bikes: Boolean = false,
    ) {
        /**
         * Whether it gives way once scooters are in view: one with no end to wait for, whose operator may bring them back
         * any day, and one beside a town that has scooters, whose they may be.
         */
        val givesWayToScooters: Boolean get() = besideOpen || back !is Return.Month
    }

    /** Whether it ends on no set day. */
    private val openEnded: Boolean get() = until == "clear" || until == "spring"

    /** The local date in the pause's zone, "MM-DD". */
    private fun localDate(date: Instant): String? {
        val zone = runCatching { ZoneId.of(timeZone) }.getOrNull() ?: return null
        val day = date.atZone(zone)
        return String.format(Locale.ROOT, "%02d-%02d", day.monthValue, day.dayOfMonth)
    }

    /** Whether it holds on that date. A window from "11-16" until "04-15" spans the new year; one until the streets are clear, or until spring, holds until `clearBy`. */
    fun holds(on: Instant): Boolean {
        val today = localDate(on) ?: return false
        val until = if (openEnded) clearBy else until
        return if (from < until) today >= from && today < until else today >= from || today < until
    }

    /** Days from that date to the first day back. */
    private fun daysLeft(on: Instant): Int {
        val today = localDate(on) ?: return 365
        return (dayOfYear(until) - dayOfYear(today) + 365) % 365
    }

    /** Days from the first day without scooters to that date. */
    private fun daysAway(on: Instant): Int {
        val today = localDate(on) ?: return 365
        return (dayOfYear(today) - dayOfYear(from) + 365) % 365
    }

    companion object {
        /**
         * The first day a pause until the streets are clear, or until spring, no longer holds, like CLEAR_BY on
         * the web: 1 May, when Tromsø, the northernmost town covered, starts its season. The dock shows such a pause only
         * while no scooter is in view, so it gives way as soon as the operator brings them back.
         */
        const val clearBy: String = "05-01"

        private val daysBeforeMonth = listOf(0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334)

        private fun dayOfYear(date: String): Int {
            val month = date.take(2).toIntOrNull() ?: 1
            return daysBeforeMonth[(month - 1).coerceIn(0, 11)] + (date.takeLast(2).toIntOrNull() ?: 1)
        }

        /**
         * When the scooters come back when every one of the pauses holds: the soonest of their ends. One until
         * the streets are clear may end any day, so the answer is then the day the last of the operators took
         * its scooters in. One until spring is told only where no other has more to say. Null when one does not
         * hold, or there are none.
         */
        fun back(pauses: List<ScooterSeasonalPause>, on: Instant): Return? {
            if (pauses.isEmpty() || !pauses.all { it.holds(on) }) return null
            if (pauses.any { it.until == "clear" }) return Return.Clear(from = pauses.minBy { it.daysAway(on) }.from)
            val soonest = pauses.filter { !it.openEnded }.minByOrNull { it.daysLeft(on) } ?: return Return.Spring
            val month = soonest.until.take(2).toIntOrNull() ?: return null
            return Return.Month(month)
        }

        /**
         * The city at that point, when its scooters are away for the season: of the cities whose bounds hold the point,
         * the one whose centre is nearest, as the breaks of the answer are. Judged by every one of them, Lørenskog's
         * season was not told in its centre, which Oslo's bounds hold too, and Ajax was told Pickering's. Null outside
         * every city, where that one has scooters now, and in Switzerland, whose towns have no pauses
         * (activeSeasonalPause on the web). `seasonOver` holds the feeds whose operator says their season is over.
         */
        fun active(
            at: GeoPoint,
            on: Instant,
            among: List<ScooterCity> = ScooterCityCatalog.cities,
            seasonOver: Set<String> = emptySet(),
        ): Active? {
            val around = among.filter { it.bounds.contains(at) }
            if (around.any { it.countryCode == "CH" }) return null
            val nearest = around.minByOrNull { it.center.distance(to = at) } ?: return null
            fun season(city: ScooterCity): Return? =
                back(city.pauses, on) ?: if (closedForSeason(city, on, seasonOver)) Return.SeasonOver else null
            val itsReturn = season(nearest) ?: return null
            return Active(city = nearest.name, back = itsReturn, besideOpen = around.any { it.id != nearest.id && season(it) == null })
        }

        /**
         * The town at that point whose every bike share is closed for the season, and when its bikes come back: Trondheim
         * Bysykkel, away from 1 December 2026 until spring, and Vilnius's Cyclocity, until April. Null while an app that
         * rents bikes beside its scooters there, the town's `feeds`, is not in a pause of its own (activeBikePause on the
         * web).
         */
        fun activeForBikes(at: GeoPoint, on: Instant, among: List<ScooterCity> = ScooterCityCatalog.bikeSeasons): Active? {
            val around = among.filter { it.bounds.contains(at) }
            val nearest = around.minByOrNull { it.center.distance(to = at) } ?: return null
            val itsReturn = back(nearest.pauses, on) ?: return null
            if (!around.all { town -> back(town.pauses, on) != null && town.feeds.all { it.pause?.holds(on) == true } }) return null
            return Active(city = nearest.name, back = itsReturn, bikes = true)
        }

        /**
         * Whether the city's operators have all closed its season, or are in their own pause, and one at
         * least has closed it: Almaty is not, while Jet runs there besides Whoosh.
         */
        private fun closedForSeason(city: ScooterCity, on: Instant, seasonOver: Set<String>): Boolean =
            city.feeds.any { it.id in seasonOver } && city.feeds.all { it.id in seasonOver || it.pause?.holds(on) == true }

        /** The month's name in the app's language, as it stands in a sentence: "April", "avril". */
        fun monthName(month: Int, locale: Locale = ScooterLanguage.current.locale): String =
            if (month in 1..12) Month.of(month).getDisplayName(TextStyle.FULL_STANDALONE, locale) else month.toString()

        /**
         * A local "MM-DD" in the app's language and the phone's region, as it stands in a sentence: "15
         * December", "December 15" in the US, "15. Dezember". A month or day past its last runs on, as
         * Calendar takes them.
         */
        fun dayName(date: String, locale: Locale = ScooterLanguage.current.locale): String {
            val month = date.take(2).toIntOrNull() ?: return date
            val day = date.takeLast(2).toIntOrNull() ?: return date
            val instant = LocalDate.of(2001, 1, 1).plusMonths(month - 1L).plusDays(day - 1L)
                .atStartOfDay(ZoneOffset.UTC).toInstant()
            val written = ScooterDateFormat.skeleton("MMMMd", instant, ZoneOffset.UTC, locale)
            // French writes the first of a month "1er décembre", which the format gives as "1 décembre".
            return if (locale.language == "fr" && written.startsWith("1") && written[1].isWhitespace()) "1er" + written.drop(1) else written
        }
    }
}

data class ScooterCityDistance(val city: ScooterCity, val distanceMeters: Double) {
    val id: String get() = city.id

    /** Whole kilometres such as "61 km", as on the web; whole miles such as "38 mi" where the region measures in miles. */
    val formattedDistance: String get() = formattedDistance(ScooterLanguage.current.locale)

    fun formattedDistance(locale: Locale): String {
        val metric = locale.measurementSystem == ScooterMeasurementSystem.Metric
        val value = maxOf(1.0, (distanceMeters / (if (metric) 1_000.0 else 1_609.344)).roundedAwayFromZero())
        val unit = if (metric) ScooterLengthUnit.Kilometers else ScooterLengthUnit.Miles
        return Scooter.formattedWhole(value.toInt(), unit, locale)
    }

    /** "Bern · 61 km", the label of a closest-city chip. */
    val label: String get() = stringFormat(localized("%1\$@ · %2\$@"), city.name, formattedDistance)
}

/** Every city with scooter data, one entry per city, like COVERED_CITIES on the web. */
object ScooterCityCatalog {
    val cities: List<ScooterCity> get() = CatalogData.value.cities

    /**
     * How many cities the app covers, and in how many countries, for the card outside coverage, as
     * COVERED_CITY_TOTAL and COVERED_COUNTRY_TOTAL count them on the web.
     */
    val cityCount: Int get() = cities.size
    val countryCount: Int get() = CatalogData.value.countryCount

    /**
     * The towns of bikes alone, as Paris, which no scooter provider serves (REGIONAL_BIKE_CITIES on the web): a search
     * finds them, and one found or linked to is shown whole. In none of the scooter lists: not the
     * start city, the nearest cities, the counts above, nor a season's, as on the web.
     */
    val bikeCities: List<ScooterCity> get() = CatalogData.value.bikeCities

    /**
     * The towns whose every bike share closes for the season, as Vilnius, with their pauses and, as feeds, those of the
     * apps that rent bikes beside their scooters there (bikeSeasons in scripts/country-catalog.mjs).
     */
    val bikeSeasons: List<ScooterCity> get() = CatalogData.value.bikeSeasons

    /** Cities by distance from the point to their centre, nearest first. */
    fun nearest(to: GeoPoint, count: Int, among: List<ScooterCity> = cities): List<ScooterCityDistance> =
        among.map { ScooterCityDistance(it, distanceMeters(to, it.center)) }
            .sortedBy { it.distanceMeters }
            .take(maxOf(0, count))

    /**
     * Whether the point is inside an operator's service area, like isPointCovered on the web: with [bikes], a service
     * area of bikes alone too.
     */
    fun contains(latitude: Double, longitude: Double, bikes: Boolean = false): Boolean =
        ScooterProviderCoverage.contains(latitude, longitude, bikes)

    fun contains(point: GeoPoint, bikes: Boolean = false): Boolean = contains(point.latitude, point.longitude, bikes)

    /**
     * The city whose centre the point is, a town of bikes alone too. The address search answers a typed city name
     * with that centre; addresses, stations and places lie elsewhere.
     */
    fun city(centredAt: GeoPoint): ScooterCity? {
        val centred = { city: ScooterCity ->
            kotlin.math.abs(city.center.latitude - centredAt.latitude) < 0.000_001 &&
                kotlin.math.abs(city.center.longitude - centredAt.longitude) < 0.000_001
        }
        return cities.firstOrNull(centred) ?: bikeCities.firstOrNull(centred)
    }

    // haversineM from src/lib/geo.ts, so both apps show the same distances.
    internal fun distanceMeters(origin: GeoPoint, destination: GeoPoint): Double {
        val radians = PI / 180
        val latitudeDelta = (destination.latitude - origin.latitude) * radians
        val longitudeDelta = (destination.longitude - origin.longitude) * radians
        val a = sin(latitudeDelta / 2).pow(2) +
            cos(origin.latitude * radians) * cos(destination.latitude * radians) * sin(longitudeDelta / 2).pow(2)
        return 2 * 6_371_000 * asin(swiftMin(1.0, sqrt(a)))
    }
}

object ScooterProviderCoverage {
    /** The providers the Swiss open data names; the others run scooters only abroad. */
    val swissProviders: List<ScooterProvider> get() = ScooterProvider.swissProviders

    /**
     * The Swiss operators in the viewport, in catalogue order, as swissProvidersForViewport on the web: those of the
     * towns whose centre is in the view, or, in a view holding none, of the town meeting it whose centre is nearest the
     * view's. The towns' boxes are padded and overlap, Winterthur's holding Kloten's and Opfikon's, so a box meeting the
     * view says little. Until 15 December 2026 every Swiss view listed all seven, so Bird with none in Zürich, which it
     * left on 7 December, and in Bern, where it never ran. An operator with scooters in view is listed anyway, by the
     * controller (availableProviders). With [bikesAlone], those of them that rent bikes in the town.
     */
    fun swissProviders(viewport: GeoBounds, bikesAlone: Boolean = false): List<ScooterProvider> {
        val meeting = CatalogData.value.swissAreas.filter { it.bounds.intersects(viewport) }
        if (meeting.isEmpty()) return emptyList()
        val towns = meeting.filter { viewport.contains(it.center.latitude, it.center.longitude) }.ifEmpty {
            val center = viewport.center
            val scale = cos(center.latitude * PI / 180)
            fun distance(area: SwissArea): Double {
                val latitude = area.center.latitude - center.latitude
                val longitude = (area.center.longitude - center.longitude) * scale
                return latitude * latitude + longitude * longitude
            }
            // The first of the nearest, as on the web.
            listOf(meeting.minBy(::distance))
        }
        val here = towns.flatMapTo(HashSet()) { town -> if (bikesAlone) town.bikes ?: town.providers else town.providers }
        return swissProviders.filter { it in here }
    }

    /**
     * The providers operating in the viewport, in catalogue order: those of scooters, and with [bikes] those of bikes
     * alone too, as Dott and Voi in Paris (providersForViewport on the web).
     */
    fun providers(viewport: GeoBounds, bikes: Boolean = false): List<ScooterProvider> {
        val data = CatalogData.value
        val available = swissProviders(viewport).toMutableSet()
        for ((provider, bounds) in data.regionalSystems) {
            if (bounds.intersects(viewport)) available += provider
        }
        if (bikes) {
            for ((provider, bounds) in data.bikeAreas) {
                if (bounds.intersects(viewport)) available += provider
            }
        }
        return ScooterProvider.entries.filter { it in available }
    }

    /**
     * The providers that rent bikes in the viewport, in catalogue order, as providersForViewport on the web with bikes
     * alone: those of bikes alone, and of those of scooters the ones that rent bikes there too, whatever their feeds
     * list at the moment (docs/bikes-beta.md, "Bikes alone"): in Oslo Oslo Bysykkel, not Voi, Bolt and Ryde. Every
     * provider with a live catalog that doesn't say which.
     */
    fun providersWithBikes(viewport: GeoBounds): List<ScooterProvider> {
        val data = CatalogData.value
        val systems = data.systemsWithBikes ?: return providers(viewport, bikes = true)
        val available = swissProviders(viewport, bikesAlone = true).toMutableSet()
        for ((provider, bounds) in systems + data.bikeAreas) {
            if (bounds.intersects(viewport)) available += provider
        }
        return ScooterProvider.entries.filter { it in available }
    }

    /** The providers of systems of bikes alone in the viewport, in catalogue order, as Dott and Voi in Paris. */
    fun bikeProviders(viewport: GeoBounds): List<ScooterProvider> {
        val available = CatalogData.value.bikeAreas.filter { it.second.intersects(viewport) }.mapTo(HashSet()) { it.first }
        return ScooterProvider.entries.filter { it in available }
    }

    /** Whether a provider operates at the point: one of scooters, and with [bikes] one of bikes alone too. */
    fun contains(latitude: Double, longitude: Double, bikes: Boolean = false): Boolean {
        val data = CatalogData.value
        return data.swissAreas.any { it.bounds.contains(latitude, longitude) } ||
            data.regionalSystems.any { it.second.contains(latitude, longitude) } ||
            (bikes && data.bikeAreas.any { it.second.contains(latitude, longitude) })
    }
}

/**
 * The catalog as the map controller reads it: the cities, where each provider operates, the night bans and the
 * cities' rules and zones. The app's is the one generated from data/ ([Generated]). A test hands the controller
 * one of its own ([Listed]), which a city added or paused in data/, or a provider's area moved, leaves as it is.
 * Not in the iPhone app, whose tests read its generated catalog.
 */
interface ScooterCatalog {
    /** Every city with scooter data. */
    val cities: List<ScooterCity>

    /** The towns of bikes alone, as Paris, which count with bikes chosen. */
    val bikeCities: List<ScooterCity> get() = emptyList()

    /** The towns whose every bike share closes for the season, as Vilnius ([ScooterCityCatalog.bikeSeasons]). */
    val bikeSeasons: List<ScooterCity> get() = emptyList()

    /** The cities' bans on renting at night. */
    val curfews: List<RentalCurfew>

    /** The cities' own rules for streets, and the zones they set for scooters, as the map shows them. */
    val ruleZones: List<CityRuleZone>

    /**
     * Those of [ruleZones] over [area] that have been read, with others, elsewhere, or not: the generated catalog reads a
     * city's zones built in apart from the rest, the first time the map is over it, and the map draws them once they have
     * been.
     */
    fun ruleZonesRead(area: GeoBounds): List<CityRuleZone> = ruleZones

    /** Whether some of [ruleZones] over [area] are yet to be read. */
    fun hasRuleZonesToRead(area: GeoBounds): Boolean = false

    /** Whether zones of a city that reaches [area] have been read, wherever in the city they are. */
    fun holdsCityZones(area: GeoBounds): Boolean = false

    /** Reads those of [ruleZones] over [area], away from the caller's thread. */
    suspend fun readRuleZones(area: GeoBounds) {}

    /** The cities whose zones the app downloads, until an index of them has come (CityZoneDownloads). */
    val zoneDownloads: List<CityZoneDownload>

    /** The cities whose zones are in [ruleZones], which an index's are left aside for. */
    val zoneCities: Set<String>

    /** The providers operating in the viewport, in catalogue order: with [bikes], those of bikes alone too. */
    fun providers(viewport: GeoBounds, bikes: Boolean = false): List<ScooterProvider>

    /**
     * The providers of systems of bikes alone in the viewport, in catalogue order, as Dott and Voi in Paris: listed in
     * the Filters' Bikes group with Both wherever their bikes are, none in view (Desk [552]).
     */
    fun bikeProviders(viewport: GeoBounds): List<ScooterProvider> = providers(viewport, bikes = true) - providers(viewport).toSet()

    /**
     * The providers that rent bikes in the viewport, in catalogue order: those [providers] lists with bikes, less those
     * that rent scooters alone there, as Voi in Oslo, which Bikes alone leaves out (Desk [796]).
     */
    fun providersWithBikes(viewport: GeoBounds): List<ScooterProvider>

    /** Whether the point is inside an operator's service area: with [bikes], one of bikes alone too. */
    fun contains(point: GeoPoint, bikes: Boolean = false): Boolean

    /**
     * The catalog generated from data/: ScooterCityCatalog, ScooterProviderCoverage, RentalCurfew.all, CityRuleZone.onMap,
     * and CityZoneDownloads.builtIn and builtInCities.
     */
    data object Generated : ScooterCatalog {
        override val cities: List<ScooterCity> get() = ScooterCityCatalog.cities
        override val bikeCities: List<ScooterCity> get() = ScooterCityCatalog.bikeCities
        override val bikeSeasons: List<ScooterCity> get() = ScooterCityCatalog.bikeSeasons
        override val curfews: List<RentalCurfew> get() = RentalCurfew.all
        override val ruleZones: List<CityRuleZone> get() = CityRuleZone.onMap
        override val zoneDownloads: List<CityZoneDownload> get() = CityZoneDownloads.builtIn
        override val zoneCities: Set<String> get() = CityZoneDownloads.builtInCities

        override fun providers(viewport: GeoBounds, bikes: Boolean): List<ScooterProvider> =
            ScooterProviderCoverage.providers(viewport, bikes)

        override fun bikeProviders(viewport: GeoBounds): List<ScooterProvider> = ScooterProviderCoverage.bikeProviders(viewport)

        override fun providersWithBikes(viewport: GeoBounds): List<ScooterProvider> =
            ScooterProviderCoverage.providersWithBikes(viewport)

        override fun contains(point: GeoPoint, bikes: Boolean): Boolean =
            ScooterProviderCoverage.contains(point.latitude, point.longitude, bikes)

        override fun ruleZonesRead(area: GeoBounds): List<CityRuleZone> = CityRuleZone.all + CityZoneData.read(over = area)
        override fun hasRuleZonesToRead(area: GeoBounds): Boolean = CityZoneData.hasMore(over = area)
        override fun holdsCityZones(area: GeoBounds): Boolean = CityZoneData.holds(over = area)
        override suspend fun readRuleZones(area: GeoBounds) = withContext(Dispatchers.IO) { CityZoneData.load(over = area) }

        /**
         * Reads the catalog now, if nothing has yet, as the app does off the main thread at launch: the cities and the
         * providers' areas, which the map opens on, then which cities have their zones built in, none of which is read
         * before the map is over it.
         */
        fun load() {
            CatalogData.value
            CityZoneData.readIndex()
        }

        /** Reads the night bans and the streets' rules, as the app does beside [load], on another thread. */
        fun loadRules() {
            CatalogRules.bundled
        }
    }

    /** A catalog of what it lists, for tests and previews: a provider operates wherever one of its areas reaches. */
    data class Listed(
        override val cities: List<ScooterCity> = emptyList(),
        /** Each provider's service areas, one box a piece. */
        val areas: List<Pair<ScooterProvider, GeoBounds>> = emptyList(),
        override val curfews: List<RentalCurfew> = emptyList(),
        override val ruleZones: List<CityRuleZone> = emptyList(),
        override val zoneDownloads: List<CityZoneDownload> = emptyList(),
        override val zoneCities: Set<String> = emptySet(),
        override val bikeCities: List<ScooterCity> = emptyList(),
        /** The service areas of bikes alone, which count with bikes chosen. */
        val bikeAreas: List<Pair<ScooterProvider, GeoBounds>> = emptyList(),
        /** Those of [areas] whose provider rents bikes there too; null where that isn't said, and each may. */
        val areasWithBikes: List<Pair<ScooterProvider, GeoBounds>>? = null,
        override val bikeSeasons: List<ScooterCity> = emptyList(),
    ) : ScooterCatalog {
        override fun providers(viewport: GeoBounds, bikes: Boolean): List<ScooterProvider> {
            val available = (if (bikes) areas + bikeAreas else areas).filter { it.second.intersects(viewport) }.mapTo(HashSet()) { it.first }
            return ScooterProvider.entries.filter { it in available }
        }

        override fun bikeProviders(viewport: GeoBounds): List<ScooterProvider> {
            val available = bikeAreas.filter { it.second.intersects(viewport) }.mapTo(HashSet()) { it.first }
            return ScooterProvider.entries.filter { it in available }
        }

        override fun providersWithBikes(viewport: GeoBounds): List<ScooterProvider> {
            val available = ((areasWithBikes ?: areas) + bikeAreas).filter { it.second.intersects(viewport) }.mapTo(HashSet()) { it.first }
            return ScooterProvider.entries.filter { it in available }
        }

        override fun contains(point: GeoPoint, bikes: Boolean): Boolean =
            (if (bikes) areas + bikeAreas else areas).any { it.second.contains(point.latitude, point.longitude) }
    }
}

/**
 * A city's ban on renting shared scooters at night, like src/lib/rentalCurfews.ts. `all` is generated
 * from data/rental-curfews.json.
 */
data class RentalCurfew(
    val city: String,
    val timeZone: String,
    val nights: List<Night>,
    /** The municipality's boundary, one ring a piece. */
    val areas: List<List<GeoPoint>>,
) {
    /**
     * One window of the ban. A night belongs to the evening it starts on: a window that starts before noon
     * is the early hours after that evening.
     */
    data class Night(
        /** Weekdays of those evenings, 1 for Sunday as Apple's Calendar counts them; every evening when null. */
        val evenings: Set<Int>?,
        /** Local minutes since midnight; a window past midnight starts after it ends. */
        val fromMinute: Int,
        val untilMinute: Int,
        /**
         * The holiday evenings it starts on besides: "12-24", or days from Easter Sunday, "easter-4" the Wednesday
         * before Maundy Thursday, or from Finland's Midsummer Eve, "midsummerEve-1" ([holidayEvening];
         * docs/curfew-holiday-nights.md).
         */
        val dates: List<String> = emptyList(),
    ) {
        /** Whether it holds at that wall-clock time, on that weekday and date. */
        fun holds(atMinute: Int, weekday: Int, date: LocalDate): Boolean {
            // Whether the night started the evening before.
            val before: Boolean
            if (fromMinute > untilMinute) {
                if (!(atMinute >= fromMinute || atMinute < untilMinute)) return false
                before = atMinute < fromMinute
            } else {
                if (!(atMinute >= fromMinute && atMinute < untilMinute)) return false
                before = fromMinute < 12 * 60
            }
            val evening = if (before) weekday - 1 else weekday
            if (evenings == null || (evening + 6) % 7 + 1 in evenings) return true
            val day = if (before) date.minusDays(1) else date
            return dates.any { holidayEvening(it, day.year) == day }
        }
    }

    data class Active(
        val city: String,
        /** When renting is allowed again. */
        val until: Instant,
        /** The city's time zone, whose clock that time is told by. */
        val timeZone: ZoneId,
    )

    /** Ray casting, as polygonContainsPoint on the web. */
    fun contains(point: GeoPoint): Boolean = areas.any { area ->
        var inside = false
        var previous = area.size - 1
        for (index in area.indices) {
            val a = area[index]
            val b = area[previous]
            if ((a.latitude > point.latitude) != (b.latitude > point.latitude) &&
                point.longitude < (b.longitude - a.longitude) * (point.latitude - a.latitude) / (b.latitude - a.latitude) + a.longitude
            ) {
                inside = !inside
            }
            previous = index
        }
        inside
    }

    companion object {
        val all: List<RentalCurfew> get() = CatalogData.value.curfews

        /** The ban in force at that point and instant, if any. */
        fun active(at: GeoPoint, on: Instant, among: List<RentalCurfew> = all): Active? {
            for (curfew in among) {
                if (!curfew.contains(at)) continue
                val zone = runCatching { ZoneId.of(curfew.timeZone) }.getOrNull() ?: continue
                val clock = on.atZone(zone)
                val local = clock.hour * 60 + clock.minute
                // Apple's weekdays: 1 for Sunday.
                val weekday = clock.dayOfWeek.value % 7 + 1
                val date = clock.toLocalDate()
                val night = curfew.nights.firstOrNull { it.holds(atMinute = local, weekday = weekday, date = date) } ?: continue
                val until = nextDate(after = on, zone = zone, time = LocalTime.of(night.untilMinute / 60, night.untilMinute % 60))
                return Active(city = curfew.city, until = until, timeZone = zone)
            }
            return null
        }

        private val fixedHoliday = Regex("""(\d\d)-(\d\d)""")
        private val movingHoliday = Regex("""(easter|midsummerEve)([+-]\d+)?""")

        /**
         * The evening a night's holiday date names in that year: "12-24", "easter-4", "midsummerEve-1"; null for a
         * date it can't read. As holidayEvening on the web.
         */
        fun holidayEvening(date: String, year: Int): LocalDate? {
            fixedHoliday.matchEntire(date)?.let { fixed ->
                val (month, day) = fixed.destructured
                return runCatching { LocalDate.of(year, month.toInt(), day.toInt()) }.getOrNull()
            }
            val moving = movingHoliday.matchEntire(date) ?: return null
            val (name, offset) = moving.destructured
            val base = if (name == "easter") easterSunday(year) else midsummerEve(year)
            return base.plusDays(offset.removePrefix("+").ifEmpty { "0" }.toLong())
        }

        /** Easter Sunday of the year, by the Gregorian computus, as easterSunday on the web. */
        fun easterSunday(year: Int): LocalDate {
            val golden = year % 19
            val century = year / 100
            val epact = (19 * golden + century - century / 4 - (century - (century + 8) / 25 + 1) / 3 + 15) % 30
            val weekday = (32 + 2 * (century % 4) + 2 * (year % 100 / 4) - epact - year % 4) % 7
            val correction = (golden + 11 * epact + 22 * weekday) / 451
            val march = epact + weekday - 7 * correction + 114
            return LocalDate.of(year, march / 31, march % 31 + 1)
        }

        /** Finland's Midsummer Eve, the Friday from 19 to 25 June. */
        private fun midsummerEve(year: Int): LocalDate {
            val first = LocalDate.of(year, Month.JUNE, 19)
            return first.plusDays(((DayOfWeek.FRIDAY.value - first.dayOfWeek.value + 7) % 7).toLong())
        }

        /**
         * Calendar.nextDate(after:matching:matchingPolicy: .nextTime) for a time of day: the first instant after
         * the date whose clock reads it. The calendar finds it across a change of the clocks: a time the
         * clocks skip is the first after the gap, and one they read twice comes twice.
         */
        private fun nextDate(after: Instant, zone: ZoneId, time: LocalTime): Instant {
            var day = after.atZone(zone).toLocalDate()
            while (true) {
                val local = LocalDateTime.of(day, time)
                val offsets = zone.rules.getValidOffsets(local)
                val candidates = if (offsets.isEmpty()) {
                    listOf(zone.rules.getTransition(local).instant)
                } else {
                    offsets.map { local.toInstant(it) }.sorted()
                }
                candidates.firstOrNull { it > after }?.let { return it }
                day = day.plusDays(1)
            }
        }
    }
}

/** The countries of data/countries.json, as src/generated/countries.ts has them on the web. */
object ScooterCountryCatalog {
    /** Where a country's total stands, zoomed out: inland and about the middle of the country. */
    val anchors: Map<String, GeoPoint> get() = CatalogData.value.anchors

    /** The countries' own credits, after Switzerland's and France's: their GBFS feeds, then their licences. */
    val credits: List<Pair<String, String>> get() = CatalogData.value.credits

    /** The countries whose totals, zoomed out, are their states' or provinces', and those by code. */
    val regionTotals: Map<String, Map<String, ScooterRegion>> get() = CatalogData.value.regionTotals
}

/** A state or province whose total stands apart, zoomed out. */
data class ScooterRegion(
    val name: String,
    /** Its name where a language of the app writes it otherwise: "Colombie-Britannique". */
    val names: Map<String, String> = emptyMap(),
    val latitude: Double,
    val longitude: Double,
)
