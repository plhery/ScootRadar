package com.plhery.scootradar.core.api

import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import com.plhery.scootradar.core.model.ScooterDefaults
import java.time.Duration
import java.time.Instant
import java.time.format.DateTimeParseException
import java.util.UUID
import kotlinx.serialization.Serializable

// The iPhone's AnalyticsIdentityStore (ios/ScootRadar/Services/ScooterAnalytics.swift), which keeps the id in
// analytics-id-v1.json in Application Support, left out of the iPhone's backups, with the same fields.

/**
 * The install's analytics id: a random UUID, sent with each event as Umami's `id`, by which a rider who comes back is
 * counted as the same one across months, with nothing else attached. It is made on the phone with the first event
 * sent while usage is shared, never while it is not, and lasts 395 days (13 months) from when it was made, however
 * often it is sent: the first event after that makes a new one. Turning usage off deletes it ([forget]), and the next
 * event sent once it is on again makes a new one.
 *
 * The app gives it a SharedPreferences file of its own, AnalyticsId.xml, which backup_rules.xml and
 * data_extraction_rules.xml leave out, as they take only ScooterDefaults.xml: a reinstall or a new phone has a new id.
 * Tests keep it in memory, with a clock of their own. It is kept as JSON under one key; what cannot be read back as an
 * id is replaced.
 */
class AnalyticsIdentityStore(
    private val defaults: ScooterDefaults = InMemoryScooterDefaults(),
    private val now: () -> Instant = Instant::now,
) {
    /** The id to send with an event: the one kept, or a new one kept in its place when there is none or it is too old. */
    @Synchronized
    fun current(): String {
        val time = now()
        kept(time)?.let { return it }
        val id = UUID.randomUUID().toString()
        defaults.set(ScooterAPIJson.encodeToString(Stored.serializer(), Stored(id, time.toString())), forKey = KEY)
        return id
    }

    /** The id kept, without making one: null when none is, or the one kept is too old or not an id. */
    @Synchronized
    fun kept(): String? = kept(now())

    /** Deletes the id kept: usage was turned off. */
    @Synchronized
    fun forget() {
        defaults.removeObject(forKey = KEY)
    }

    private fun kept(time: Instant): String? {
        val text = defaults.string(forKey = KEY) ?: return null
        val stored = try {
            ScooterAPIJson.decodeFromString(Stored.serializer(), text)
        } catch (_: Exception) {
            null
        }
        val created = try {
            stored?.created?.let(Instant::parse)
        } catch (_: DateTimeParseException) {
            null
        }
        if (stored == null || created == null || !UUID_V4.matches(stored.id)) return null
        val age = Duration.between(created, time)
        // Made 395 days ago or more, or more than a day ahead of the phone's clock, which would make it last longer.
        if (age >= LIFETIME || age < AHEAD.negated()) return null
        return stored.id
    }

    /** The id as it is written, with when it was made, as ISO 8601. */
    @Serializable
    private data class Stored(val id: String, val created: String)

    companion object {
        /** 13 months, counted from when the id was made. */
        val LIFETIME: Duration = Duration.ofDays(395)

        private val AHEAD: Duration = Duration.ofDays(1)
        private const val KEY = "analytics-id-v1"
        private val UUID_V4 = Regex("[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")
    }
}
