package com.plhery.scootradar.core.api

import com.plhery.scootradar.core.generated.ScooterAPIResponsePayload
import com.plhery.scootradar.core.model.GeoBounds
import com.plhery.scootradar.core.model.LiveCatalog
import com.plhery.scootradar.core.model.LiveCatalogDownload
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScooterZoneArea
import com.plhery.scootradar.core.model.ScooterZoneResponse
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.model
import java.io.IOException
import java.math.BigDecimal
import java.math.RoundingMode
import java.net.SocketTimeoutException
import java.time.DateTimeException
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneOffset
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicLong
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.Call
import okhttp3.Callback
import okhttp3.CookieJar
import okhttp3.Headers
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response

// From ios/ScootRadar/Services/ScooterAPI.swift.

interface ScooterAPIClient {
    /**
     * The scooters in the bounds with at least the range in metres, 0 for Any: a scooter that reports only its battery
     * judged by how far a full battery takes its app's (the answer's batteryRanges).
     */
    suspend fun scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int = 0): ScooterResponse

    /**
     * The vehicles of the kinds chosen in the bounds, the range minimum judging the scooters alone: every bike asked
     * for is given (docs/bikes-beta.md). A client that knows only scooters gives its scooters.
     */
    suspend fun scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, kinds: ScooterVehicleKinds): ScooterResponse =
        scooters(bounds, zoom, minimumRange)

    /** The operators' zones that reach into the area. A client that knows no zones has none to give. */
    suspend fun zonesIn(area: ScooterZoneArea): ScooterZoneResponse =
        ScooterZoneResponse(zones = emptyList(), pending = false, unavailable = false, truncated = false)

    /**
     * A file of the cities' zones the app downloads, under /zones/v1/: the index, or a city's
     * (docs/city-zone-downloads.md). A client that knows none has no city's to download.
     */
    suspend fun cityZoneFile(name: String): ByteArray = throw ScooterAPIError.HttpStatus(404)

    /**
     * The live catalog, /catalog/v1.json (docs/live-catalog.md), asked for with the ETag of the copy the app has: null
     * when the server says it is that copy still (304). A client that knows none has none to give.
     */
    suspend fun liveCatalog(etag: String?): LiveCatalogDownload? = throw ScooterAPIError.HttpStatus(404)
}

class ScooterAPI(
    private val baseURL: HttpUrl = productionBaseURL,
    val client: OkHttpClient = privateClient,
    /**
     * Whether the phone has no network that reaches the internet just now, which tells a request that could
     * not reach the server apart as offline: the app asks ConnectivityManager. Without it, such a request
     * has failed.
     */
    private val isOffline: () -> Boolean = { false },
    /**
     * The pass the requests for scooters carry, and what an answer saying the server saw none asks for one with
     * (ScooterPassSource): null for none, as in the fdroid build.
     */
    val pass: ScooterPassSource? = null,
) : ScooterAPIClient {
    // A request waits 20 seconds at most for the server: to connect, and between bytes. Nothing is kept, whatever
    // client the app hands over (privateClient).
    internal val http: OkHttpClient = client.newBuilder()
        .cache(null)
        .cookieJar(CookieJar.NO_COOKIES)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()

    // A pass is not asked for again on a dropped connection: the challenge is spent, and Play's token with it.
    private val passHttp: OkHttpClient by lazy { http.newBuilder().retryOnConnectionFailure(false).build() }

    /** The requests under way, each with whether [networkLost] ended it. */
    private val underWay = ConcurrentHashMap<Call, Boolean>()

    /**
     * The map's identity for the server, held in memory only, never stored nor used for analytics: a random id for
     * this API, and each request for scooters numbered in turn. It lets the server drop a Ryde read that a later
     * request of the same map has made obsolete (X-Scooter-View, docs/ryde-bridge.md; the iPhone's and the website's
     * 6e556872).
     */
    private val viewID = UUID.randomUUID().toString()
    private val viewSequence = AtomicLong()

    /**
     * The phone has just lost its way to the internet: the requests under way end at once, as offline. iOS's
     * URLSession ends them so (networkConnectionLost), where a socket of a network Android has lost may wait out
     * its 20 seconds. The app calls it as ConnectivityManager tells it the phone is offline.
     *
     * The connections go with the network: the server speaks HTTP/2, whose connection outlives a request ended on
     * it, and OkHttp hands a kept one to the next request unchecked, which would then wait out the 20 seconds on a
     * dead socket. The idle ones close now, those of the requests ended as each is out (review-app-ah 1).
     */
    fun networkLost() {
        for (call in underWay.keys) {
            if (underWay.replace(call, false, true)) call.cancel()
        }
        http.connectionPool.evictAll()
    }

    /**
     * The phone's way to the internet has moved to another network, from a Wi-Fi that no longer reaches it to mobile
     * data, which Android tells as no loss (the app's watchNetwork). The connections kept idle close: each goes over
     * the network it was opened on, and the next request, handed one unchecked, would wait out its 20 seconds on a
     * Wi-Fi with no internet. The requests under way go on, on a network that may still answer them.
     */
    fun networkChanged() {
        http.connectionPool.evictAll()
    }

    override suspend fun scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int): ScooterResponse =
        scooters(bounds, zoom, minimumRange, ScooterVehicleKinds.Scooters)

    override suspend fun scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, kinds: ScooterVehicleKinds): ScooterResponse {
        val query = mutableListOf(
            "south" to fiveDecimals(bounds.south),
            "west" to fiveDecimals(bounds.west),
            "north" to fiveDecimals(bounds.north),
            "east" to fiveDecimals(bounds.east),
            "zoom" to zoom.toString(),
        )
        // Only with a minimum, in whole metres: a server from before the range filter answers as it did, and the app
        // filters the scooters itself. The battery minimum of the builds before is no longer sent.
        if (minimumRange > 0) query += "minRange" to minimumRange.toString()
        // Nothing for scooters, which a request naming no kind is given: their requests, and the answers the Worker
        // and Cloudflare keep for them, stay those of the builds before bikes.
        kinds.query?.let { query += "vehicles" to it }
        val response = get("api/scooters", query, view = "$viewID.${viewSequence.incrementAndGet()}", withPass = true)
        // The server's times are compared with this device's clock, which may be wrong.
        val clockOffset = clockOffset(dateHeader = response.headers["Date"], receivedAt = Instant.now())

        return decoded(response) { text ->
            // Scooters the Worker kept, given while the server behind them is down, carry its state.
            ScooterAPIJson.decodeFromString(ScooterAPIResponsePayload.serializer(), text).model
                .copy(clockOffset = clockOffset, maintenance = ScooterMaintenance.of(response.headers))
        }
    }

    override suspend fun zonesIn(area: ScooterZoneArea): ScooterZoneResponse {
        val response = get("api/zones", area.queryItems)
        return decoded(response) { text -> ScooterAPIJson.decodeFromString(ScooterZoneResponse.serializer(), text) }
    }

    /** A static file of the website: the same for everyone, it asks with no coordinates. */
    override suspend fun cityZoneFile(name: String): ByteArray = get("zones/v1/$name", emptyList()).body

    /**
     * A static file of the website too, asked for with no coordinates, and with the ETag of the copy the app has: the
     * website answers 304, with nothing, while it is the same (Cache-Control: max-age=0, must-revalidate).
     */
    override suspend fun liveCatalog(etag: String?): LiveCatalogDownload? {
        val request = Request.Builder()
            .url(baseURL.newBuilder().addPathSegments(LiveCatalog.path).build())
            .header("Accept", "application/json")
            .apply {
                // OkHttp refuses a value with a line break or beyond ASCII: the file is then asked for whole.
                if (etag != null) runCatching { header("If-None-Match", etag) }
            }
            .build()
        val response = exchange(request)
        if (response.code == 304) return null
        return LiveCatalogDownload(checked(response).body, etag = response.headers["ETag"])
    }

    /**
     * The server's challenge for a pass (ScooterPasses), good for 5 minutes from this network. The app names itself: the
     * server gives an Android app none while it cannot read Play's verdicts, and none of Play's tokens is spent.
     */
    internal suspend fun passChallenge(): String {
        val response = get("api/pass/challenge", listOf("platform" to "android"))
        return decoded(response) { text -> ScooterAPIJson.decodeFromString(PassChallenge.serializer(), text).challenge }
    }

    /**
     * The pass the server gives for Play Integrity's token of [challenge], its expiry moved to this device's clock by
     * the answer's Date (clockOffset): a clock that is wrong neither drops the pass early, to ask again every 10
     * minutes, nor keeps it once it has ended.
     */
    internal suspend fun passFor(challenge: String, integrityToken: String): ScooterPass {
        val body = buildJsonObject {
            put("platform", "android")
            put("challenge", challenge)
            put("integrityToken", integrityToken)
        }
        val request = Request.Builder()
            .url(baseURL.newBuilder().addPathSegments("api/pass").build())
            .header("Accept", "application/json")
            .post(body.toString().encodeToByteArray().toRequestBody(jsonMediaType))
            .build()
        val response = checked(exchange(request, passHttp))
        val clockOffset = clockOffset(dateHeader = response.headers["Date"], receivedAt = Instant.now())
        val answer = decoded(response) { text -> ScooterAPIJson.decodeFromString(PassAnswer.serializer(), text) }
        // OkHttp refuses a header with a line break or beyond ASCII, which would fail every request for scooters.
        if (!headerSafe.matches(answer.pass)) throw ScooterAPIError.InvalidResponse()
        val expiresAt = Instant.ofEpochSecond(answer.expiresAt).plusMillis((clockOffset * 1_000).toLong())
        return ScooterPass(value = answer.pass, expiresAt = expiresAt)
    }

    /** The answer read off the main thread; anything that cannot be read is invalid data. */
    private suspend fun <T> decoded(response: ScooterHTTPResponse, read: (String) -> T): T = try {
        withContext(Dispatchers.Default) { read(response.body.decodeToString()) }
    } catch (error: CancellationException) {
        throw error
    } catch (error: Exception) {
        throw ScooterAPIError.InvalidData(error)
    }

    /**
     * A GET to the app's server, with what went wrong told apart as the dock reports it. [withPass], for scooters
     * alone: with the pass held, and an answer saying the server saw none, whatever its status, has one asked for.
     */
    private suspend fun get(
        path: String,
        query: List<Pair<String, String>>,
        view: String? = null,
        withPass: Boolean = false,
    ): ScooterHTTPResponse {
        val url = baseURL.newBuilder().addPathSegments(path).apply {
            for ((name, value) in query) addQueryParameter(name, value)
        }.build()
        val request = Request.Builder().url(url).header("Accept", "application/json").apply {
            if (view != null) header("X-Scooter-View", view)
            if (withPass) pass?.current()?.let { header(PASS_HEADER, it) }
        }.build()

        val response = exchange(request)
        if (withPass && response.headers[PASS_HEADER].equals("none", ignoreCase = true)) pass?.noPass(this)
        return checked(response)
    }

    /** The answer to the request, through [client], or what kept it from coming told apart as the dock reports it. */
    private suspend fun exchange(request: Request, client: OkHttpClient = http): ScooterHTTPResponse {
        val call = client.newCall(request)
        underWay[call] = false
        return try {
            call.fetch()
        } catch (error: CancellationException) {
            throw error
        } catch (error: IOException) {
            // Offline first, a timeout too: where iOS hears of a connection lost on the way (networkConnectionLost),
            // Android's socket may only run out its wait, unless the app heard of it first (networkLost), or Android
            // ended it with its network, before ConnectivityManager says the phone is offline (isConnectionLost).
            throw when {
                underWay[call] == true || error.isConnectionLost || isOffline() -> ScooterAPIError.Offline()
                error is SocketTimeoutException -> ScooterAPIError.TimedOut()
                else -> ScooterAPIError.Network(error)
            }
        } finally {
            if (underWay.remove(call) == true) http.connectionPool.evictAll()
        }
    }

    /** The answer, if its status says it is one; else what the server said told apart as the dock reports it. */
    private fun checked(response: ScooterHTTPResponse): ScooterHTTPResponse {
        if (response.code !in 200..299) {
            if (response.code in 500..599) ScooterMaintenance.of(response.headers)?.let { throw ScooterAPIError.ServerDown(it, response.code) }
            if (response.code == 429) throw ScooterAPIError.Refused(retryAfter = response.headers.retryAfter)
            throw ScooterAPIError.HttpStatus(response.code)
        }
        return response
    }

    @Serializable
    private class PassChallenge(val challenge: String)

    @Serializable
    private class PassAnswer(val pass: String, val expiresAt: Long)

    companion object {
        val productionBaseURL: HttpUrl = "https://scootradar.com".toHttpUrl()

        /** The request header of the pass, and of the answer saying the server saw none (ScooterPassSource). */
        const val PASS_HEADER = "X-Scooter-Pass"

        /** A pass any request may carry: printable ASCII, no space. */
        private val headerSafe = Regex("[!-~]{1,4096}")

        /**
         * The client for the app's own server. A request for scooters carries the bounds of the map, which give
         * away the rider's position or the place searched, and the answers may be cached: this client keeps
         * nothing on disk, no cache and no cookies, as the privacy notice promises.
         */
        val privateClient: OkHttpClient by lazy {
            OkHttpClient.Builder().cache(null).cookieJar(CookieJar.NO_COOKIES).build()
        }

        /**
         * How far the clock of this device is ahead of the server's (negative when it is behind), in seconds,
         * from the Date header of a response and the moment it arrived; 0 without a readable header, as on the
         * web. The header counts whole seconds and the response took a moment to arrive, so a right clock gives
         * a second or two, not 0.
         */
        fun clockOffset(dateHeader: String?, receivedAt: Instant): Double {
            if (dateHeader == null) return 0.0
            // "Mon, 12 Oct 2026 10:00:00 GMT"
            val sentAt = httpDate(dateHeader) ?: return 0.0
            return (receivedAt.epochSecond - sentAt.epochSecond) + (receivedAt.nano - sentAt.nano) / 1e9
        }

        private val months = listOf(
            "january", "february", "march", "april", "may", "june",
            "july", "august", "september", "october", "november", "december",
        )
        private val weekdays = listOf("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
        private val httpDatePattern = Regex(
            """[ \t]*([A-Za-z]+)[ \t]*,[ \t]+(\d+)[ \t]+([A-Za-z]+)[ \t]+(\d+)[ \t]+(\d+)[ \t]*:[ \t]*(\d+)[ \t]*:[ \t]*(\d+)[ \t]+(\S+)[ \t]*""",
        )

        /** The zones en_US_POSIX reads by name, in hours from GMT. */
        private val namedZones = mapOf(
            "GMT" to 0, "UTC" to 0, "UT" to 0, "Z" to 0,
            "EST" to -5, "EDT" to -4, "CST" to -6, "CDT" to -5, "MST" to -7, "MDT" to -6, "PST" to -8, "PDT" to -7,
            "AKST" to -9, "AKDT" to -8, "HST" to -10, "AST" to -4,
        )
        /**
         * An offset as en_US_POSIX reads it, after GMT, UTC or UT in any case or alone (probed with DateFormatter):
         * hours of one or two digits, then minutes and seconds after colons ("+2", "GMT+2:30", "+02:00:30"), or
         * digits run together ("+0200", "+023" for 23 minutes, "+020000"), which GMT does not take.
         */
        private val offsetPattern = Regex("""(GMT|UTC|UT)?([+-])(\d{1,2}(?::\d{2}){0,2}|\d{3,6})""", RegexOption.IGNORE_CASE)

        /**
         * A date as Foundation reads "EEE, dd MMM yyyy HH:mm:ss zzz" in en_US_POSIX: the weekday in full or cut to
         * three letters or fewer, not checked against the date; the month in full or short; either in any case;
         * the zone by name, or as an offset (offsetPattern). Null for anything else.
         */
        private fun httpDate(text: String): Instant? {
            val match = httpDatePattern.matchEntire(text) ?: return null
            val (weekday, day, monthName, year, hour, minute, second, zone) = match.destructured
            if (weekdays.none { it.equals(weekday, ignoreCase = true) || (weekday.length <= 3 && it.startsWith(weekday, ignoreCase = true)) }) {
                return null
            }
            val month = months.indexOfFirst { it.equals(monthName, ignoreCase = true) || it.take(3).equals(monthName, ignoreCase = true) }
            if (month < 0) return null
            val offsetSeconds = namedZones[zone.uppercase()]?.let { it * 3_600 } ?: run {
                val (prefix, sign, digits) = offsetPattern.matchEntire(zone)?.destructured ?: return null
                val fields = if (':' in digits) {
                    val parts = digits.split(':')
                    // Alone, an offset takes two digits of hours before a colon: "+2:00" is not read.
                    if (prefix.isEmpty() && parts[0].length < 2) return null
                    parts
                } else if (digits.length <= 2) {
                    listOf(digits)
                } else {
                    if (prefix.equals("GMT", ignoreCase = true)) return null
                    // One digit of hours where the count is odd: "+023" is 0 hours 23.
                    val hourDigits = 2 - digits.length % 2
                    listOf(digits.take(hourDigits)) + digits.drop(hourDigits).chunked(2)
                }
                val (h, m, s) = fields.map(String::toInt) + List(3 - fields.size) { 0 }
                if (h > 23 || m > 59 || s > 59) return null
                (if (sign == "-") -1 else 1) * (h * 3_600 + m * 60 + s)
            }
            val numbers = listOf(year, day, hour, minute, second).map { it.toIntOrNull() ?: return null }
            if (numbers[0] < 1) return null
            val local = try {
                LocalDateTime.of(
                    LocalDate.of(numbers[0], month + 1, numbers[1]),
                    LocalTime.of(numbers[2], numbers[3], numbers[4]),
                )
            } catch (_: DateTimeException) {
                return null
            }
            return Instant.ofEpochSecond(local.toEpochSecond(ZoneOffset.UTC) - offsetSeconds)
        }

        /**
         * String(format: "%.5f", value): five decimals of the exact value, rounded to the nearest and to the even
         * digit on a tie, as printf rounds, and "-0.00000" for a negative value that rounds to nothing.
         */
        internal fun fiveDecimals(value: Double): String {
            if (value.isNaN()) return "nan"
            if (value.isInfinite()) return if (value > 0) "inf" else "-inf"
            val text = BigDecimal(value).setScale(5, RoundingMode.HALF_EVEN).toPlainString()
            return if ((value < 0 || 1 / value < 0) && !text.startsWith("-")) "-$text" else text
        }
    }
}

/** Why loading scooters failed. Web and iOS show the same sentence for each reason. */
enum class ScooterLoadFailure(val rawValue: String) {
    Offline("offline"),
    Timeout("timeout"),
    /** HTTP 429. */
    Busy("busy"),
    /** HTTP 5xx. */
    Unavailable("unavailable"),
    /** The server behind the scooter data is down, for maintenance or a reboot, and nothing was kept for this view (ScooterMaintenance). */
    Maintenance("maintenance"),
    Failed("failed"),
    ;

    val message: String
        get() = when (this) {
            Offline -> localized("You’re offline. Check your connection.")
            Timeout -> localized("ScootRadar took too long to respond.")
            Busy -> localized("ScootRadar is busy right now. Try again in a moment.")
            Unavailable -> localized("ScootRadar is having trouble. Try again in a moment.")
            Maintenance -> localized("ScootRadar is down for a few minutes of maintenance. Scooters will be back shortly.")
            Failed -> localized("Couldn’t load scooters.")
        }

    companion object {
        fun fromRawValue(rawValue: String): ScooterLoadFailure? = entries.firstOrNull { it.rawValue == rawValue }

        operator fun invoke(error: Throwable): ScooterLoadFailure = (error as? ScooterAPIError)?.loadFailure ?: Failed
    }
}

sealed class ScooterAPIError(message: String, cause: Throwable? = null) : Exception(message, cause) {
    /** The server's state, when the Worker said it is down. */
    open val maintenance: ScooterMaintenance? get() = null

    class InvalidURL : ScooterAPIError("invalidURL")

    class Offline : ScooterAPIError("offline")

    class TimedOut : ScooterAPIError("timedOut")

    class InvalidResponse : ScooterAPIError("invalidResponse")

    class HttpStatus(val statusCode: Int) : ScooterAPIError("httpStatus($statusCode)")

    /**
     * HTTP 429: more requests from this network in a minute than the Worker answers, scooters and zones together.
     * [retryAfter] is how long it asks to be left alone, in seconds, null when it doesn't say
     * (ScooterRefreshPolicy.refusedGap).
     */
    class Refused(val retryAfter: Double? = null) : ScooterAPIError("refused(retryAfter: $retryAfter)")

    /** A 5xx the Worker marked, [statusCode]: the server behind it is down. */
    class ServerDown(override val maintenance: ScooterMaintenance, val statusCode: Int = 503) : ScooterAPIError("serverDown")

    class InvalidData(cause: Throwable) : ScooterAPIError("invalidData", cause)

    class Network(cause: Throwable) : ScooterAPIError("network", cause)

    val loadFailure: ScooterLoadFailure
        get() = when {
            this is Offline -> ScooterLoadFailure.Offline
            this is TimedOut -> ScooterLoadFailure.Timeout
            this is Refused -> ScooterLoadFailure.Busy
            this is ServerDown -> ScooterLoadFailure.Maintenance
            this is HttpStatus && statusCode in 500..599 -> ScooterLoadFailure.Unavailable
            else -> ScooterLoadFailure.Failed
        }
}

/**
 * A connection Android ended as the network it went through went away (Wi-Fi turned off: the sockets of its address
 * are destroyed at once), iOS's networkConnectionLost. The socket's read fails with ECONNABORTED, whose message is
 * the same on Android and Linux, alone or after the TLS layer's own words.
 */
internal val IOException.isConnectionLost: Boolean
    get() = generateSequence<Throwable>(this) { it.cause }.take(8).any { it.message?.contains(CONNECTION_ABORT) == true }

private const val CONNECTION_ABORT = "Software caused connection abort"

/** What came back from a server: the status, the headers and the whole body. */
/**
 * The server behind the scooter data (Netcup, through the Cloudflare Tunnel) is down, as the Worker says on its answers
 * kept from before and on its 503s alike (`X-Scooter-Origin: down`): rebooted, or under maintenance (DEPLOY.md,
 * "Maintenance"). The map says so calmly and asks again when the Worker says. From the iPhone's ScooterMaintenance.
 */
data class ScooterMaintenance(
    /** When an announced maintenance should be over (`X-Scooter-Back-Around`); null when none was announced. */
    val backAround: Instant? = null,
    /** How long to wait before asking again, in seconds (`Retry-After`); null when the Worker says nothing. */
    val retryAfter: Double? = null,
) {
    companion object {
        /**
         * Null unless the response says the server is down. Its back-around time is on this device's clock, moved by
         * how far that is from the server's (the response's Date), as the web's: a phone a few minutes wrong neither
         * says the maintenance is late too soon nor names a time already gone.
         */
        fun of(headers: Headers, receivedAt: Instant = Instant.now()): ScooterMaintenance? {
            if (!headers["X-Scooter-Origin"].equals("down", ignoreCase = true)) return null
            val clockOffset = ScooterAPI.clockOffset(dateHeader = headers["Date"], receivedAt = receivedAt)
            return ScooterMaintenance(
                backAround = headers["X-Scooter-Back-Around"]?.let { text ->
                    try {
                        Instant.parse(text).plusMillis((clockOffset * 1_000).toLong())
                    } catch (_: DateTimeException) {
                        null
                    }
                },
                retryAfter = headers.retryAfter,
            )
        }
    }
}

private val seconds = Regex("[0-9]+")

/** How long the server asks to be left alone (`Retry-After`), in seconds only: the Worker never sends a date. */
private val Headers.retryAfter: Double?
    get() = this["Retry-After"]?.takeIf(seconds::matches)?.toDoubleOrNull()

internal class ScooterHTTPResponse(val code: Int, val headers: Headers, val body: ByteArray)

internal val jsonMediaType: MediaType = "application/json".toMediaType()

/**
 * The request, its answer read to the end on OkHttp's threads. Cancelling the coroutine cancels the call and
 * throws the cancellation, never the failure of the call it ended; a call that ran out of time fails.
 */
internal suspend fun OkHttpClient.fetch(request: Request): ScooterHTTPResponse = newCall(request).fetch()

/** The call, its answer read to the end on OkHttp's threads, as [OkHttpClient.fetch]. */
internal suspend fun Call.fetch(): ScooterHTTPResponse = suspendCancellableCoroutine { continuation ->
    val call = this
    continuation.invokeOnCancellation { call.cancel() }
    call.enqueue(object : Callback {
        override fun onFailure(call: Call, e: IOException) {
            continuation.resumeWithException(e)
        }

        override fun onResponse(call: Call, response: Response) {
            val read = try {
                response.use { ScooterHTTPResponse(it.code, it.headers, it.body.bytes()) }
            } catch (error: IOException) {
                onFailure(call, error)
                return
            }
            continuation.resume(read)
        }
    })
}
