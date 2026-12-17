package com.plhery.scootradar.core.api

import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.ScooterDefaults
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterUnits
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.put
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody

// From ios/ScootRadar/Services/ScooterAnalytics.swift.

/**
 * First-party Umami events. No advertising IDs, coordinates, addresses, or vehicle IDs: the one id they carry is the
 * install's own random one ([AnalyticsIdentityStore]), which nothing else is attached to.
 */
class ScooterAnalytics(
    /** The Umami website the events go to; without one nothing is sent. */
    private val website: String? = Companion.website,
    /** Whether this build sends at all: a release does, a debug build only when started for the smoke test. */
    val sends: Boolean,
    /** A phone browser's user agent, from userAgent(androidVersion, chromeMajor). */
    private val userAgent: String,
    private val defaults: ScooterDefaults,
    /** The install's id, sent with each event; kept in memory unless the app gives it its file. */
    private val identity: AnalyticsIdentityStore = AnalyticsIdentityStore(),
    /** Where events are sent from, one after another; the app's own, which outlives every screen. */
    private val scope: CoroutineScope,
    private val endpoint: HttpUrl = Companion.endpoint,
    client: OkHttpClient = ScooterAPI.privateClient,
) {
    private val lock = Any()
    @Volatile private var cache: String? = null
    @Volatile private var disabledByServer = false
    private var pending = 0
    private var previous: Job? = null

    // No cookies, no cache, five seconds for the whole of each event, and an event is not sent again on a dropped
    // connection, where it could be counted twice.
    private val http: OkHttpClient = client.newBuilder()
        .cache(null)
        .cookieJar(CookieJar.NO_COOKIES)
        .retryOnConnectionFailure(false)
        .callTimeout(5, TimeUnit.SECONDS)
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .writeTimeout(5, TimeUnit.SECONDS)
        .build()

    private val enabled: Boolean
        get() = website != null && sends && !defaults.bool(forKey = disabledKey) && !disabledByServer

    fun track(
        name: String? = null,
        provider: String? = null,
        value: Int? = null,
        result: String? = null,
        target: String? = null,
        screen: String = "/",
        /** Of a provider's tick in the Filters, whose it is: "scooter" or "bike" (Desk [552]). */
        kind: String? = null,
        /**
         * Of `vehicle_select` and `rental_open`, a cargo bike's card; of `station_select` and a station's `rental_open`,
         * a station holding one: sent as `cargo: true`, and not at all otherwise (docs/analytics.md, "Feature use").
         */
        cargo: Boolean = false,
    ) {
        val website = website
        if (website == null || !enabled) return
        synchronized(lock) {
            if (pending >= 30) return
            // The install's id is made here, with the first event that goes while usage is shared, never before.
            val payload = payload(
                name, provider = provider, value = value, result = result, target = target, screen = screen,
                website = website, kind = kind, cargo = cargo, id = identity.current(),
            )
            val body = buildJsonObject {
                put("type", "event")
                put("payload", payload)
            }.toString().encodeToByteArray()
            pending += 1
            val predecessor = previous
            previous = scope.launch {
                try {
                    predecessor?.join()
                    if (enabled) send(body)
                } finally {
                    synchronized(lock) { pending -= 1 }
                }
            }
        }
    }

    /**
     * Deletes the install's id at once, as usage is turned off in Settings › About › Privacy; an event that waits
     * goes no more, and the first one sent once usage is on again makes a new id.
     */
    fun forgetId() = identity.forget()

    private suspend fun send(body: ByteArray) {
        val request = Request.Builder()
            .url(endpoint)
            .post(body.toRequestBody(jsonMediaType))
            .header("User-Agent", userAgent)
            .apply {
                // OkHttp refuses a value with a line break or beyond ASCII, which the server could send and
                // URLSession would send back: the value is left out, not the event.
                cache?.let { runCatching { header("x-umami-cache", it) } }
            }
            .build()
        val response = try {
            http.fetch(request)
        } catch (_: IOException) {
            // Best effort: never block a rider or retain an offline history.
            return
        }
        if (response.code !in 200..299) return
        val result = try {
            ScooterAPIJson.parseToJsonElement(response.body.decodeToString()) as? JsonObject
        } catch (_: SerializationException) {
            null
        } ?: return
        cache = (result["cache"] as? JsonPrimitive)?.takeIf { it.isString }?.content
        // A JSON true, or a 1, as NSNumber reads it.
        val disabled = (result["disabled"] as? JsonPrimitive)?.takeUnless { it.isString }
        disabledByServer = disabled?.booleanOrNull == true || disabled?.doubleOrNull == 1.0
    }

    companion object {
        const val disabledKey = "analytics-disabled"

        /** "ScootRadar Android" in Umami, apart from the iPhone's "ScootRadar iOS" and the website's "ScootRadar". */
        val website: String? = "2bba24f8-8180-4616-ae0e-4bc528957c85"
        val endpoint: HttpUrl = "https://u.plhery.com/api/send".toHttpUrl()

        private val allowedValue = Regex("[a-zA-Z0-9_-]{1,40}")

        /**
         * The kind of `vehicle_select`, `station_select` and `rental_open` of the provider: "live" for a brand the app
         * learned from the live catalog rather than was built with, null for the others (docs/live-catalog.md, "Use
         * counter").
         */
        fun providerKind(provider: String?): String? =
            if (provider != null && ScooterProvider.fromRawValue(provider)?.isLive == true) "live" else null

        fun payload(
            name: String?,
            provider: String? = null,
            value: Int? = null,
            result: String? = null,
            target: String? = null,
            screen: String = "/",
            website: String,
            kind: String? = null,
            /** A cargo bike's, or a station's holding one: `cargo: true`, the website's key; nothing when false. */
            cargo: Boolean = false,
            /** The install's id ([AnalyticsIdentityStore]), which Umami keeps as the session's distinct id. */
            id: String? = null,
        ): JsonObject = buildJsonObject {
            put("website", website)
            put("hostname", "scootradar.com")
            put("url", if (screen in listOf("/", "/filters", "/settings")) screen else "/")
            put("title", "ScootRadar")
            put("referrer", "")
            put("tag", "android")
            // The language in the phone's region, without the units chosen in Settings: "de-CH", never "de-CH-u-ms-ussystem".
            put("language", ScooterLanguage.current.locale(ScooterUnits.Automatic).toLanguageTag())
            if (id != null) put("id", id)
            if (name != null) {
                put("name", name)
                put(
                    "data",
                    buildJsonObject {
                        put("platform", "android")
                        for ((key, entry) in listOf("provider" to provider, "result" to result, "target" to target, "kind" to kind)) {
                            if (entry != null && allowedValue.matches(entry)) put(key, entry)
                        }
                        if (value != null) put("value", value)
                        if (cargo) put("cargo", true)
                    },
                )
            }
        }

        /**
         * A phone browser's own user agent, Chrome's on Android as it reduces it, without the app's name: Umami
         * drops a bare app's as a bot, and from isbot 5.2 (Umami 3.4) any with "radar" in it, so
         * "ScootRadar/1.0" lost every event.
         */
        fun userAgent(androidVersion: String, chromeMajor: Int): String =
            "Mozilla/5.0 (Linux; Android $androidVersion; K) AppleWebKit/537.36 (KHTML, like Gecko) " +
                "Chrome/$chromeMajor.0.0.0 Mobile Safari/537.36"
    }
}
