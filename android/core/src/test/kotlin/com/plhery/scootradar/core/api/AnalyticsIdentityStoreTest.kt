@file:OptIn(ExperimentalCoroutinesApi::class)

package com.plhery.scootradar.core.api

import com.plhery.scootradar.core.map.RecordingAnalytics
import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import java.time.Duration
import java.time.Instant
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import okhttp3.OkHttpClient
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

// The iPhone's AnalyticsIdentityStoreTests, in ios/ScootRadarTests/ScooterAPITests.swift.

/**
 * The install's analytics id: a random UUID made on the phone with the first event sent while usage is shared, sent
 * with every event, kept between launches for 395 days from when it was made, and deleted as usage is turned off.
 * Where the app keeps it, outside the backups, is BackupRulesTest's.
 */
class AnalyticsIdentityStoreTest {
    private val made = Instant.parse("2026-12-05T10:00:00Z")
    private var now = made

    /** The app's file, AnalyticsId.xml. */
    private val kept = InMemoryScooterDefaults()

    /** A store on the app's file, as each launch makes, with the test's clock. */
    private fun store() = AnalyticsIdentityStore(kept, now = { now })

    private val uuidV4 = Regex("[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")
    private val key = "analytics-id-v1"

    @Test
    fun theIdIsARandomLowercaseUuidThatTheNextLaunchReadsBack() {
        assertNull(store().kept())
        val id = store().current()
        assertEquals(36, id.length)
        assertTrue(id, uuidV4.matches(id))
        // Another store on the same file, as the app's next launch makes.
        assertEquals(id, store().kept())
        assertEquals(id, store().current())
        // Another install, or a new phone, has its own.
        assertNotEquals(id, AnalyticsIdentityStore(InMemoryScooterDefaults(), now = { now }).current())
    }

    @Test
    fun itIsKeptWithWhenItWasMadeAndNothingElse() {
        val id = store().current()
        val stored = Json.parseToJsonElement(kept.string(forKey = key)!!).jsonObject
        assertEquals(setOf("id", "created"), stored.keys)
        assertEquals(id, stored.string("id"))
        assertEquals(made, Instant.parse(stored.string("created")))
    }

    @Test
    fun aNewIdComes395DaysAfterTheFirstWasMadeHoweverOftenItWasSent() {
        val first = store().current()
        // Sent every day: using it does not make it last longer.
        repeat(394) {
            now += Duration.ofDays(1)
            assertEquals(first, store().current())
        }
        now = made + Duration.ofDays(395) - Duration.ofSeconds(1)
        assertEquals(first, store().current())

        now = made + Duration.ofDays(395)
        assertNull(store().kept())
        val second = store().current()
        assertTrue(uuidV4.matches(second))
        assertNotEquals(first, second)
        // The new one lasts 395 days from when it was made.
        now += Duration.ofDays(394)
        assertEquals(second, store().current())
    }

    @Test
    fun forgettingItDeletesItAndTheNextIdIsANewOne() {
        val first = store().current()
        store().forget()
        assertNull(kept.string(forKey = key))
        assertNull(store().kept())
        assertNotEquals(first, store().current())
    }

    @Test
    fun whatCannotBeReadAsAnIdOrMadeAheadOfTheClockIsReplaced() {
        val id = "0b0c84d4-5b4f-4c3e-9a51-6f1f0e7a2b3c"
        for (text in listOf(
            "not JSON",
            """{"id":"$id"}""",
            """{"id":"$id","created":"yesterday"}""",
            """{"id":"${id.uppercase()}","created":"$made"}""",
            // A version 1 UUID, which carries the time and the phone's address.
            """{"id":"0b0c84d4-5b4f-1c3e-9a51-6f1f0e7a2b3c","created":"$made"}""",
            // Made more than a day ahead of the phone's clock, which would make it last longer than 395 days.
            """{"id":"$id","created":"${made + Duration.ofDays(2)}"}""",
        )) {
            kept.set(text, forKey = key)
            assertNull(text, store().kept())
            val replaced = store().current()
            assertTrue(text, uuidV4.matches(replaced))
            assertNotEquals(text, id, replaced)
        }

        // A clock set back an hour, as a time zone travelled through can, keeps it.
        kept.set("""{"id":"$id","created":"${made + Duration.ofHours(1)}"}""", forKey = key)
        assertEquals(id, store().current())
    }

    // How ScooterAnalytics sends it.

    @Test
    fun everyEventCarriesTheInstallsIdAndOtherwiseItsPayload() {
        val recording = RecordingAnalytics(identity = store())
        recording.analytics.track(screen = "/settings")
        recording.analytics.track("rental_open", provider = "lime", value = 3)

        val id = store().kept()!!
        assertEquals(listOf(id, id), recording.payloads.map { it.string("id") })
        assertEquals(ScooterAnalytics.payload(null, screen = "/settings", website = "test-website", id = id), recording.payloads[0])
        assertEquals(
            ScooterAnalytics.payload("rental_open", provider = "lime", value = 3, website = "test-website"),
            JsonObject(recording.payloads[1] - "id"),
        )
    }

    @Test
    fun eachLaunchSendsTheSameIdUntilItIs395DaysOld() {
        fun launch(): String? = RecordingAnalytics(identity = store()).run {
            analytics.track("refresh")
            payloads.single().string("id")
        }

        val first = launch()
        assertTrue(uuidV4.matches(first!!))
        now += Duration.ofDays(200)
        assertEquals(first, launch())
        now = made + Duration.ofDays(395)
        val second = launch()
        assertTrue(uuidV4.matches(second!!))
        assertNotEquals(first, second)
    }

    @Test
    fun noIdIsMadeWhileUsageIsNotSent() {
        val turnedOff = InMemoryScooterDefaults().apply { set(true, forKey = ScooterAnalytics.disabledKey) }
        val refusing = OkHttpClient.Builder().addInterceptor { error("Nothing may be sent") }.build()
        fun analytics(website: String?, sends: Boolean, defaults: InMemoryScooterDefaults = InMemoryScooterDefaults()) =
            ScooterAnalytics(
                website = website,
                sends = sends,
                userAgent = "test",
                defaults = defaults,
                identity = store(),
                scope = CoroutineScope(Dispatchers.Unconfined),
                client = refusing,
            )
        // Turned off in Settings, a build that does not send (a debug build, a test), or no website.
        for (analytics in listOf(
            analytics("test-website", sends = true, defaults = turnedOff),
            analytics("test-website", sends = false),
            analytics(null, sends = true),
        )) {
            analytics.track()
            analytics.track("refresh")
        }
        assertNull(kept.string(forKey = key))
    }

    @Test
    fun turningUsageOffDeletesTheIdAtOnceAndTurningItOnMakesANewOne() {
        val defaults = InMemoryScooterDefaults()
        val recording = RecordingAnalytics(defaults = defaults, identity = store())
        recording.analytics.track("refresh")
        val first = recording.payloads.single().string("id")
        assertEquals(first, store().kept())

        // Settings › About › Privacy.
        defaults.set(true, forKey = ScooterAnalytics.disabledKey)
        recording.analytics.forgetId()
        assertNull(kept.string(forKey = key))
        recording.analytics.track("refresh")
        assertEquals(1, recording.payloads.size)
        assertNull(kept.string(forKey = key))

        defaults.set(false, forKey = ScooterAnalytics.disabledKey)
        recording.analytics.track("refresh")
        val second = recording.payloads.last().string("id")
        assertTrue(uuidV4.matches(second!!))
        assertNotEquals(first, second)
        assertEquals(second, store().kept())
    }

    @Test
    fun anEventWaitingAsUsageIsTurnedOffDoesNotGo() = runTest {
        val defaults = InMemoryScooterDefaults()
        // Held on the test's dispatcher until it runs.
        val held = RecordingAnalytics(scope = backgroundScope, defaults = defaults, identity = store())
        held.analytics.track("refresh")
        defaults.set(true, forKey = ScooterAnalytics.disabledKey)
        held.analytics.forgetId()
        runCurrent()
        assertEquals(emptyList<JsonObject>(), held.payloads)
        assertNull(kept.string(forKey = key))
    }

    private fun JsonObject.string(key: String): String? = (get(key) as? JsonPrimitive)?.takeIf { it.isString }?.content
}
