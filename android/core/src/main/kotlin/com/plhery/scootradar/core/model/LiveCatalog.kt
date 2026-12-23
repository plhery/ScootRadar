package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.api.ScooterAPIClient
import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.rentalLinkPolicies
import com.plhery.scootradar.core.model.ScooterRentalLinkPolicy.ProviderPolicy
import java.io.File
import java.io.IOException
import java.net.URI
import java.net.URISyntaxException
import java.time.Instant
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.coroutines.CoroutineContext
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull

/**
 * The live catalog: the brands and towns added since the app was built, which it learns from scootradar.com's
 * /catalog/v1.json without an update (docs/live-catalog.md). As the app starts, before anything reads the catalog, it
 * reads the copy it saved, checks it and installs it ([session]); the file is asked for again in the background
 * ([LiveCatalogUpdater]) and a new copy is used from the next launch: nothing changes while the app runs.
 */
object LiveCatalog {
    /** The format this app reads, that of /catalog/v1.json. */
    const val schema = 1

    /** Where it is on the website. */
    const val path = "catalog/v1.json"

    /** How long a copy serves before the file is asked for again, in seconds. */
    const val refreshInterval: Double = 6 * 3600.0

    private val lock = Any()

    @Volatile private var installed: LiveCatalogSession? = null
    private var store: LiveCatalogStore? = null

    /**
     * Where the app keeps its copy, set as it starts and before anything reads the catalog: the first read installs the
     * copy found there. False, and nothing changes, once the catalog has been read: the process keeps the one it has.
     */
    fun configure(store: LiveCatalogStore): Boolean = synchronized(lock) {
        if (installed != null) return false
        this.store = store
        true
    }

    /**
     * The catalog this process runs with: the build's, with the live catalog the app saved if it passes the checks.
     * Installed at its first read, from any thread, and the same from then on.
     */
    internal val session: LiveCatalogSession
        get() = installed ?: synchronized(lock) {
            installed ?: launchSession(store).also { installed = it }
        }

    /** The revision of the live catalog this process runs with; null with the build's own. */
    val installedRevision: String? get() = session.snapshot?.revision

    private fun launchSession(store: LiveCatalogStore?): LiveCatalogSession {
        val copy = store?.read() ?: return LiveCatalogSession(null)
        val snapshot = try {
            LiveCatalogSnapshot.parse(copy.data, bundledTowns = CatalogData.bundled.cities.size)
        } catch (_: LiveCatalogInvalid) {
            // The build's catalog alone; the copy stays, and the next one the website sends takes its place.
            return LiveCatalogSession(null)
        }
        return LiveCatalogSession(snapshot, etag = copy.etag)
    }

    /** Runs the rest of the process, for a test, with [snapshot]: null for the build's catalog alone. */
    internal fun installForTesting(snapshot: LiveCatalogSnapshot?, etag: String? = null) = synchronized(lock) {
        store = null
        installed = LiveCatalogSession(snapshot, etag)
    }

    /** As before the first read, for a test: the next one installs from the store [configure] sets, or none. */
    internal fun resetForTesting() = synchronized(lock) {
        store = null
        installed = null
    }
}

/** The file failed the checks (docs/live-catalog.md, "Checks"), for [reason]. */
class LiveCatalogInvalid(val reason: String, cause: Throwable? = null) : Exception(reason, cause)

/**
 * The catalog a process runs with: the providers the app was built with, then those the live catalog added; the feed
 * IDs and rental links each has; and the areas, towns and countries.
 */
internal class LiveCatalogSession(
    /** The live catalog installed, or null for the build's own. */
    val snapshot: LiveCatalogSnapshot?,
    /** The ETag of the copy it was read from, which the next request asks with. */
    val etag: String? = null,
) {
    val providers: List<ScooterProvider> = ScooterProvider.bundled + snapshot?.providers.orEmpty()

    private val byKey: Map<String, ScooterProvider> = providers.associateBy { it.rawValue }

    /** The build's Swiss operators and the file's, whose towns its swissAreas list, in [providers]' order. */
    val swissProviders: List<ScooterProvider> = snapshot?.let { live ->
        val bundledSwiss = ScooterProvider.bundledSwiss.toSet()
        providers.filter { it in bundledSwiss || it.rawValue in live.swissKeys }
    } ?: ScooterProvider.bundledSwiss

    private val matchers: List<ScooterProvider.SystemIDMatcher> = snapshot?.matchers ?: ScooterProvider.bundledMatchers

    /** The build's rental links, and those of the brands the live catalog added. */
    val rentalPolicies: Map<String, ProviderPolicy> = snapshot?.let { rentalLinkPolicies + it.rentalPolicies } ?: rentalLinkPolicies

    /** The build's catalog, with the live catalog's areas, towns and countries in place of its own. */
    val catalogData: CatalogData by lazy { snapshot?.let { CatalogData.bundled.replacing(it.coverage) } ?: CatalogData.bundled }

    fun provider(rawValue: String): ScooterProvider? = byKey[rawValue]

    fun forSystemID(systemID: String): ScooterProvider? {
        val normalized = systemID.lowercase()
        return matchers.firstOrNull { it.matches(normalized) }?.provider
    }
}

/** A live catalog that passed the checks, merged with the build's: what it adds and what it replaces. */
internal class LiveCatalogSnapshot(
    val revision: String,
    /** The brands of keys the app was not built with, in the file's order. */
    val providers: List<ScooterProvider>,
    /** The keys of the file's Swiss operators. */
    val swissKeys: Set<String>,
    /**
     * The file's feed IDs, in its matcherOrder, with those of the providers the app was built with that it doesn't list
     * (an older copy read by a newer build) each before the first whose longest prefix is shorter than its own.
     */
    val matchers: List<ScooterProvider.SystemIDMatcher>,
    /** The rental links of the brands it adds, each scheme and host passing the website's rules. */
    val rentalPolicies: Map<String, ProviderPolicy>,
    val coverage: CatalogCoverage,
) {
    companion object {
        private val key = Regex("[a-z][a-z0-9_]*")
        private val color = Regex("#[0-9a-fA-F]{6}")
        private val countryCode = Regex("[A-Za-z]{2}")
        private val hostName = Regex("[a-z0-9-]+(\\.[a-z0-9-]+)+")
        private val packageName = Regex("[A-Za-z]\\w*(\\.[A-Za-z]\\w*)+")

        /** Reads the file as the iPhone's JSONDecoder does: a field added later is skipped. */
        private val json = Json { ignoreUnknownKeys = true }

        /**
         * The file checked (docs/live-catalog.md, "Checks") and merged with the build's catalog, whose [bundledTowns] it
         * is to have nearly as many of; or [LiveCatalogInvalid].
         */
        fun parse(data: ByteArray, bundledTowns: Int): LiveCatalogSnapshot {
            val file = try {
                json.decodeFromString(LiveFile.serializer(), data.decodeToString())
            } catch (error: Exception) {
                throw LiveCatalogInvalid("unreadable", error)
            }
            return try {
                file.checked(bundledTowns)
            } catch (error: LiveCatalogInvalid) {
                throw error
            } catch (error: Exception) {
                // A shape the checks let through and the conversion did not take.
                throw LiveCatalogInvalid("unreadable", error)
            }
        }

        private fun invalid(reason: String): Nothing = throw LiveCatalogInvalid(reason)

        private fun LiveFile.checked(bundledTowns: Int): LiveCatalogSnapshot {
            val schema = schema as? JsonPrimitive
            if (schema == null || schema.isString || schema.intOrNull != LiveCatalog.schema) invalid("schema")
            val revision = (revision as? JsonPrimitive)?.takeIf { it.isString }?.content ?: invalid("revision")

            val keys = HashSet<String>()
            for (provider in providers) {
                if (!key.matches(provider.key) || !keys.add(provider.key)) invalid("key ${provider.key}")
                if (provider.name.isBlank() || provider.initials.isBlank()) invalid("name ${provider.key}")
                if (!color.matches(provider.color)) invalid("color ${provider.key}")
                val ids = provider.systemIds.exact + provider.systemIds.prefixes
                if (ids.isEmpty() || ids.any { it.isEmpty() }) invalid("matcher ${provider.key}")
                provider.app?.let { app ->
                    if (!isAppLink(app.link) || (app.appStoreId ?: 0) <= 0) invalid("app ${provider.key}")
                }
            }
            if (matcherOrder.size != keys.size || matcherOrder.toSet() != keys) invalid("matcherOrder")

            for (area in swissAreas) {
                point(area.center)
                box(area.bounds)
            }
            for (system in regionalSystems + bikeAreas) providerArea(system)
            systemsWithBikes?.firstOrNull { it !in regionalSystems.indices }?.let { invalid("systemsWithBikes $it") }
            for (town in cities + bikeCities + bikeSeasons) {
                if (town.id.isEmpty() || town.name.isBlank() || !countryCode.matches(town.countryCode)) invalid("town ${town.id}")
                point(town.center)
                box(town.bounds)
            }
            countries.anchors.values.forEach(::point)
            for (region in countries.regionTotals.values.flatMap { it.values }) {
                if (!region.latitude.isFinite() || !region.longitude.isFinite()) invalid("coordinate")
            }
            // A file that lost most of its towns is a mistake, not news.
            if (cities.size.toLong() * 10 < bundledTowns.toLong() * 9) invalid("towns")

            // Merged: a key the app was built with keeps its own name, initials, colour, app and rental links.
            val bundled = ScooterProvider.bundled.associateBy { it.rawValue }
            val added = providers.filter { it.key !in bundled }
            val live = added.map { entry ->
                ScooterProvider.live(
                    rawValue = entry.key,
                    displayName = entry.name,
                    shortName = entry.initials,
                    color = 0xFF000000L or entry.color.substring(1).toLong(16),
                    app = entry.app?.let { app ->
                        // A package name that isn't one is left out: the link's page then sends to the store.
                        ScooterProvider.OperatorApp(app.link, app.googlePlayId?.takeIf(packageName::matches))
                    },
                    site = entry.site?.takeIf { entry.app == null && isSite(it) },
                )
            }
            val byKey = bundled + live.associateBy { it.rawValue }
            val entries = providers.associateBy { it.key }
            val listed = matcherOrder.map { key ->
                val ids = entries.getValue(key).systemIds
                ScooterProvider.SystemIDMatcher(byKey.getValue(key), ids.exact.map(String::lowercase), ids.prefixes.map(String::lowercase))
            }
            val unlisted = ScooterProvider.bundledMatchers.filter { it.provider.rawValue !in keys }
            return LiveCatalogSnapshot(
                revision = revision,
                providers = live,
                swissKeys = providers.filter { it.switzerland }.mapTo(HashSet()) { it.key },
                matchers = unlisted.fold(listed, ::inserted),
                rentalPolicies = added.mapNotNull { entry -> entry.rental?.let { entry.key to it.policy() } }.toMap(),
                coverage = CatalogCoverage(
                    // An area that names a brand the app doesn't know after the merge is dropped.
                    swissAreas = swissAreas.mapNotNull { area ->
                        area.swissArea(
                            providers = area.providers.map { byKey[it] ?: return@mapNotNull null },
                            bikes = area.bikes?.mapNotNull(byKey::get),
                        )
                    },
                    regionalSystems = regionalSystems.mapNotNull { known(it, byKey) },
                    // The file's rows by their positions, read before those of unknown brands are dropped.
                    systemsWithBikes = systemsWithBikes?.mapNotNull { known(regionalSystems[it], byKey) },
                    bikeAreas = bikeAreas.mapNotNull { known(it, byKey) },
                    cities = cities.map(CatalogData.CityEntry::city),
                    bikeCities = bikeCities.map(CatalogData.CityEntry::city),
                    bikeSeasons = bikeSeasons.map(CatalogData.CityEntry::city),
                    anchors = countries.anchors(),
                    credits = countries.credits(),
                    regionTotals = countries.regionTotals(),
                ),
            )
        }

        /**
         * The matchers with [matcher] among them, before the first whose longest prefix is shorter than its own, as
         * matcherOrder sorts them: a longer prefix is tried first.
         */
        private fun inserted(matchers: List<ScooterProvider.SystemIDMatcher>, matcher: ScooterProvider.SystemIDMatcher) =
            matchers.toMutableList().apply {
                val longest = matcher.longestPrefix
                val index = indexOfFirst { it.longestPrefix < longest }
                add(if (index < 0) size else index, matcher)
            }

        private val ScooterProvider.SystemIDMatcher.longestPrefix: Int get() = prefixes.maxOfOrNull { it.length } ?: 0

        /** A provider's area, if the app knows its provider after the merge. */
        private fun known(system: JsonArray, byKey: Map<String, ScooterProvider>): Pair<ScooterProvider, GeoBounds>? {
            val provider = byKey[areaKey(system)] ?: return null
            return CatalogData.providerArea(system) { provider }
        }

        /** A latitude and a longitude, finite. */
        private fun point(values: DoubleArray) {
            if (values.size != 2 || !values.all(Double::isFinite)) invalid("coordinate")
        }

        /** South, west, north and east, finite, south not above north and west not east of east. */
        private fun box(values: DoubleArray) {
            if (values.size != 4 || !values.all(Double::isFinite)) invalid("coordinate")
            if (values[0] > values[2] || values[1] > values[3]) invalid("box")
        }

        /** A provider's area, [key, south, west, north, east]: a key, and a box. */
        private fun providerArea(system: JsonArray) {
            if (system.size != 5) invalid("area")
            areaKey(system)
            box(
                DoubleArray(4) { index ->
                    val value = system[index + 1] as? JsonPrimitive
                    if (value == null || value.isString) invalid("coordinate")
                    value.doubleOrNull ?: invalid("coordinate")
                },
            )
        }

        private fun areaKey(system: JsonArray): String =
            (system.firstOrNull() as? JsonPrimitive)?.takeIf { it.isString }?.content ?: invalid("area")

        /** An https:// link on a lower-case host name, with no user or port: the operator's app's. */
        private fun isAppLink(link: String): Boolean {
            if (!link.startsWith("https://")) return false
            val url = try {
                URI(link)
            } catch (_: URISyntaxException) {
                return false
            }
            val host = url.host ?: return false
            return url.rawUserInfo == null && url.port == -1 && hostName.matches(host)
        }

        /**
         * The site of a brand without an app: as an app's link, with no query and on no service every app's links go
         * through (siteProblem in scripts/rental-links.mjs). One that is not is left out, and the brand's card has
         * Directions alone: a site is no reason to refuse the file.
         */
        private fun isSite(site: String): Boolean {
            if (!isAppLink(site)) return false
            val url = URI(site)
            return url.rawQuery == null && url.rawFragment == null && ScooterRentalLinkPolicy.isOperatorHost(url.host)
        }

        /** The schemes and hosts of a brand's rental links that pass the website's rules (scripts/rental-links.mjs). */
        private fun RentalEntry.policy() = ProviderPolicy(
            schemes = schemes.filterTo(LinkedHashSet(), ScooterRentalLinkPolicy::isAppScheme),
            httpsHosts = hosts.filterTo(LinkedHashSet(), ScooterRentalLinkPolicy::isOperatorHost),
        )
    }

    @Serializable
    private class LiveFile(
        val revision: JsonElement? = null,
        val schema: JsonElement? = null,
        val providers: List<ProviderEntry>,
        val matcherOrder: List<String>,
        val swissAreas: List<CatalogData.SwissAreaEntry>,
        val regionalSystems: List<JsonArray>,
        /** The rows of [regionalSystems], from 0, whose app rents bikes there too: since 22 December 2026. */
        val systemsWithBikes: List<Int>? = null,
        val bikeAreas: List<JsonArray>,
        val cities: List<CatalogData.CityEntry>,
        val bikeCities: List<CatalogData.CityEntry>,
        /** The towns whose every bike share closes for the season: since 23 December 2026. */
        val bikeSeasons: List<CatalogData.CityEntry> = emptyList(),
        val countries: CatalogData.CountriesEntry,
    )

    @Serializable
    private class ProviderEntry(
        val key: String,
        val name: String,
        val initials: String,
        val color: String,
        val app: AppEntry? = null,
        /** The site of a brand without an app: from 1.5.16 on. */
        val site: String? = null,
        val systemIds: SystemIdsEntry = SystemIdsEntry(),
        val rental: RentalEntry? = null,
        val switzerland: Boolean = false,
    )

    @Serializable
    private class AppEntry(val link: String, val appStoreId: Long? = null, val googlePlayId: String? = null)

    @Serializable
    private class SystemIdsEntry(val exact: List<String> = emptyList(), val prefixes: List<String> = emptyList())

    @Serializable
    private class RentalEntry(val schemes: List<String> = emptyList(), val hosts: List<String> = emptyList())
}

/** The live catalog as the website sent it, and its ETag. */
class LiveCatalogDownload(val data: ByteArray, val etag: String?)

/**
 * The live catalog's copy on the device, and when the website last answered for it: in a directory of the app's files,
 * not its caches, as the copy decides which brands and towns the app shows, and a cache Android cleared would take a
 * brand and the rider's choice of it away until the next download. No backup takes it (backup_rules.xml lists what
 * one takes); it is 700 KB or so. The copy is the website's file whatever build saved it: an update reads it, checked
 * again, until a new one comes.
 */
class LiveCatalogStore(val directory: File) {
    /** A copy as it was saved: the file and its ETag. */
    class Copy(val data: ByteArray, val etag: String?)

    /** When the website last answered, and to which build of the app. */
    class Attempt(val build: String, val at: Instant)

    /** The copy saved, or null: none, or one that can't be read. */
    fun read(): Copy? {
        val bytes = try {
            File(directory, COPY).readBytes()
        } catch (_: IOException) {
            return null
        }
        // Its header, a line of JSON, then the file as it came.
        val end = bytes.indexOf('\n'.code.toByte())
        if (end < 0) return null
        val header = try {
            json.decodeFromString(Header.serializer(), bytes.decodeToString(0, end))
        } catch (_: Exception) {
            return null
        }
        return Copy(bytes.copyOfRange(end + 1, bytes.size), header.etag)
    }

    /** Saves the copy with its ETag, whole or not at all: false if it could not be. */
    fun write(copy: Copy): Boolean {
        val header = json.encodeToString(Header.serializer(), Header(copy.etag)).encodeToByteArray()
        return replace(COPY, header + '\n'.code.toByte() + copy.data)
    }

    fun lastAttempt(): Attempt? = try {
        json.decodeFromString(AttemptEntry.serializer(), File(directory, ATTEMPT).readText())
            .let { Attempt(it.build, Instant.ofEpochMilli(it.at)) }
    } catch (_: Exception) {
        null
    }

    fun recordAttempt(attempt: Attempt) {
        replace(ATTEMPT, json.encodeToString(AttemptEntry.serializer(), AttemptEntry(attempt.build, attempt.at.toEpochMilli())).encodeToByteArray())
    }

    /** Written to a file beside it, then put in its place. */
    private fun replace(name: String, data: ByteArray): Boolean = try {
        directory.mkdirs()
        val written = File.createTempFile(".$name.", ".tmp", directory)
        try {
            written.writeBytes(data)
            written.renameTo(File(directory, name))
        } finally {
            written.delete()
        }
    } catch (_: IOException) {
        false
    }

    @Serializable
    private class Header(val etag: String? = null)

    @Serializable
    private class AttemptEntry(val build: String, val at: Long)

    companion object {
        private const val COPY = "v1.catalog"
        private const val ATTEMPT = "v1.attempt"
        private val json = Json { ignoreUnknownKeys = true }

        /** filesDir/LiveCatalog, of the app's [files] directory. */
        fun standard(files: File): LiveCatalogStore = LiveCatalogStore(File(files, "LiveCatalog"))
    }
}

/**
 * Asks for the live catalog again in the background, with the ETag of the copy the app has, and saves a new one that
 * passes the checks for the next launch (docs/live-catalog.md): at most once every 6 hours once the website has
 * answered, and at once after an update. A failure is silent and not counted against the 6 hours: the next launch asks
 * again, as does this process 6 hours on.
 */
class LiveCatalogUpdater(
    private val store: LiveCatalogStore,
    /** The app's build, its version code: an update asks at once. */
    private val build: String,
    /** Where it asks and hears back: the app's own scope; [files] is where the copy is read, checked and written. */
    private val scope: CoroutineScope,
    /** Where a copy saved, or a file that failed the checks, is counted (docs/live-catalog.md, "Use counter"). */
    private val analytics: () -> ScooterAnalytics?,
    private val now: () -> Instant = Instant::now,
    private val files: CoroutineContext = Dispatchers.IO,
    /** How many towns the build's catalog has, which a file is to have nearly as many of. */
    private val bundledTowns: () -> Int = { CatalogData.bundled.cities.size },
    /** The copy this process installed, if it installed one: its revision and ETag. */
    private val installed: () -> Pair<String, String?>? = { LiveCatalog.session.let { session -> session.snapshot?.let { it.revision to session.etag } } },
) {
    enum class Outcome {
        /** Asked less than 6 hours ago. */
        NotDue,

        /** A new copy saved, for the next launch. */
        Saved,

        /** The same revision as the copy the app has, sent again: its ETag saved, nothing counted. */
        Unchanged,

        /** 304: the copy the app has is the website's. */
        NotModified,

        /** The file failed the checks: nothing saved. */
        Invalid,

        /** No answer, or one that is no file, or the copy could not be written. */
        Failed,
    }

    private val asking = AtomicBoolean(false)

    /** When this process last asked, whatever came of it. */
    @Volatile private var askedAt: Instant? = null

    /** The revision and ETag of a copy saved since the process started: what the next request asks about. */
    @Volatile private var saved: Pair<String, String?>? = null

    /** Asks for the file if it is due and not being asked for already, from [client]: the app's server. */
    fun refreshIfDue(client: ScooterAPIClient): Job? {
        if (!asking.compareAndSet(false, true)) return null
        return scope.launch {
            try {
                refresh(client)
            } finally {
                asking.set(false)
            }
        }
    }

    internal suspend fun refresh(client: ScooterAPIClient): Outcome {
        val at = now()
        if (askedAt?.let { !at.isBefore(it) && at.timeIntervalSince(it) < LiveCatalog.refreshInterval } == true) return Outcome.NotDue
        val due = withContext(files) {
            val last = store.lastAttempt()
            // A clock put back is no reason to wait, and a new build asks at once.
            last == null || last.build != build || at.isBefore(last.at) || at.timeIntervalSince(last.at) >= LiveCatalog.refreshInterval
        }
        if (!due) return Outcome.NotDue
        askedAt = at
        val current = saved ?: withContext(files) { installed() }
        val download = try {
            client.liveCatalog(current?.second)
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            return Outcome.Failed
        }
        val outcome = withContext(files) {
            if (download == null) {
                store.recordAttempt(LiveCatalogStore.Attempt(build, at))
                return@withContext Outcome.NotModified to 0
            }
            val snapshot = try {
                LiveCatalogSnapshot.parse(download.data, bundledTowns())
            } catch (_: LiveCatalogInvalid) {
                store.recordAttempt(LiveCatalogStore.Attempt(build, at))
                return@withContext Outcome.Invalid to 0
            }
            if (!store.write(LiveCatalogStore.Copy(download.data, download.etag))) return@withContext Outcome.Failed to 0
            store.recordAttempt(LiveCatalogStore.Attempt(build, at))
            saved = snapshot.revision to download.etag
            (if (snapshot.revision == current?.first) Outcome.Unchanged else Outcome.Saved) to snapshot.providers.size
        }
        when (outcome.first) {
            Outcome.Saved -> analytics()?.track("catalog_update", value = outcome.second, result = "saved")
            Outcome.Invalid -> analytics()?.track("catalog_update", result = "invalid")
            else -> Unit
        }
        return outcome.first
    }
}
