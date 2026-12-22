package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.api.ScooterLoadFailure
import com.plhery.scootradar.core.api.ScooterMaintenance
import com.plhery.scootradar.core.generated.ScooterProvider
import java.time.Instant

// ScooterFollowUpQuery, ScooterRefreshPolicy, ScooterLoadIssue and ScooterProviderHealth from
// ios/ScootRadar/Models/ScooterModels.swift. Intervals are in seconds, as TimeInterval counts them.

/** The query of a refreshing response whose quick follow-up was already granted. */
data class ScooterFollowUpQuery(
    val bounds: GeoBounds,
    val zoom: Int,
    val minimumRange: Int,
    val kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters,
)

/** When scooter data is refreshed automatically. Web and iOS follow the same rules. */
data class ScooterRefreshPolicy(
    /** The interval when a response names none. */
    val defaultRefreshAfter: Double = 60.0,
    /** Refresh this long before the data expires. */
    val expiryLead: Double = 5.0,
    /** Automatic requests leave at least this long after the previous one finished. */
    val minimumAttemptGap: Double = 10.0,
    /** The shortest gap before the one follow-up a refreshing response asks for. */
    val followUpGap: Double = 2.0,
    /**
     * The shortest gap before a follow-up a response asks for with `followUpMs`. Asked for at once while a
     * quick feed is on its way, the server holds the request until it is in: the gap only spaces the
     * requests should it not.
     */
    val minimumFollowUp: Double = 0.2,
    /**
     * Automatic refreshes stop this long after the last touch, key or return to the app, until the next one.
     * A map left open where nobody looked asked for the same view every minute, as one on Berlin from 3 to 6
     * November 2026 did for three days (Desk [316]).
     */
    val idlePause: Double = 30.0 * 60,
    /**
     * While the refreshes are paused, the cities' rules over the map are looked at this often, and redrawn when one has
     * started or ended with its hours. Nothing is fetched.
     */
    val pausedRulesCheck: Double = 60.0,
    /** The longest wait a `Retry-After` gets, while the server is down or once it refused a request. */
    val maximumRetryAfter: Double = 5 * 60.0,
) {
    /**
     * While the server is down, the gap before asking again: when the Worker says (`Retry-After`), never sooner than any
     * other attempt, and never later than [maximumRetryAfter]. It also takes the place of the interval of the kept
     * answer, so the scooters come back soon after the server does.
     */
    fun maintenanceGap(maintenance: ScooterMaintenance): Double =
        minOf(maximumRetryAfter, maxOf(minimumAttemptGap, maintenance.retryAfter ?: 0.0))

    /**
     * After a 429, the pause before anything more is asked: as long as it says (`Retry-After`), and where it doesn't,
     * twice as long with each refusal in a row ([refusals]), from twice the usual gap; never shorter than that gap, nor
     * longer than [maximumRetryAfter]. The website waits likewise (src/lib/requestPace.ts).
     */
    fun refusedGap(retryAfter: Double?, refusals: Int): Double {
        val gap = retryAfter ?: (minimumAttemptGap * (1 shl refusals.coerceIn(1, 10)))
        return minOf(maximumRetryAfter, maxOf(minimumAttemptGap, gap))
    }

    /**
     * The gap before the follow-up a refreshing response asks for with `followUpMs`, which also takes the
     * place of its `refreshAfterSeconds`; null when it asks for none.
     */
    fun askedFollowUp(meta: ScooterResponseMetadata?): Double? {
        if (meta == null || !meta.refreshing) return null
        val milliseconds = meta.followUpMs ?: return null
        if (milliseconds < 0) return null
        return maxOf(minimumFollowUp, milliseconds.toDouble() / 1000)
    }

    /**
     * When the data is due for a refresh, before the gap between requests is applied: at the server's
     * interval or shortly before the data expires, whichever comes first. Without a successful load it is
     * always due. `attemptGap` replaces `minimumAttemptGap` for a quick follow-up.
     */
    fun refreshDue(lastSuccess: Instant?, refreshAfter: Double, expiresAt: Instant?, attemptGap: Double? = null): Instant {
        if (lastSuccess == null) return distantPast
        val interval = lastSuccess.addingTimeInterval(maxOf(attemptGap ?: minimumAttemptGap, refreshAfter))
        if (expiresAt == null) return interval
        return minOf(interval, expiresAt.addingTimeInterval(-expiryLead))
    }

    /** When the next automatic request may start. `lastAttempt` is when the previous request finished, whatever its outcome. */
    fun nextAttempt(
        lastSuccess: Instant?,
        refreshAfter: Double,
        expiresAt: Instant?,
        lastAttempt: Instant?,
        attemptGap: Double? = null,
    ): Instant {
        val due = refreshDue(lastSuccess = lastSuccess, refreshAfter = refreshAfter, expiresAt = expiresAt, attemptGap = attemptGap)
        if (lastAttempt == null) return due
        return maxOf(due, lastAttempt.addingTimeInterval(attemptGap ?: minimumAttemptGap))
    }

    companion object {
        val standard: ScooterRefreshPolicy = ScooterRefreshPolicy()

        /** Date.distantPast: the first day of the year 1, which Foundation counts in the Julian calendar. */
        val distantPast: Instant = Instant.ofEpochSecond(-62_135_769_600)
    }
}

/** Date.addingTimeInterval: the instant that many seconds later, to the nanosecond. */
fun Instant.addingTimeInterval(seconds: Double): Instant {
    val whole = kotlin.math.floor(seconds)
    return plusSeconds(whole.toLong()).plusNanos(Math.round((seconds - whole) * 1e9))
}

/** Date.timeIntervalSince: the seconds from the other instant to this one. */
fun Instant.timeIntervalSince(other: Instant): Double =
    (epochSecond - other.epochSecond).toDouble() + (nano - other.nano) / 1e9

/** What went wrong with loading scooters, and what is still on the map. */
sealed interface ScooterLoadIssue {
    val failure: ScooterLoadFailure

    /** Nothing has loaded yet and the load failed: the banner under the search bar. */
    data class FirstLoadFailed(override val failure: ScooterLoadFailure) : ScooterLoadIssue

    /**
     * The last refresh failed and the data from `showing` is still on the map, unchanged: the warning status
     * line and the Try again pill in the dock.
     */
    data class RefreshFailed(override val failure: ScooterLoadFailure, val showing: Instant) : ScooterLoadIssue

    /** The data expired and the refresh after that failed, so the map was cleared: the out-of-date card in the dock. */
    data class OutOfDate(override val failure: ScooterLoadFailure, val lastUpdate: Instant) : ScooterLoadIssue
}

/** Which providers are not sharing data for the area on screen. */
data class ScooterProviderHealth(
    /**
     * Providers that show nothing where they should: a feed of theirs failed, they operate in the viewport
     * and none of their scooters is in view. In catalogue order.
     */
    val downProviders: List<ScooterProvider>,
    /** A failed source belongs to no known provider, such as "city-overview". */
    val hasUnknownFailures: Boolean,
) {
    companion object {
        val healthy: ScooterProviderHealth = ScooterProviderHealth(downProviders = emptyList(), hasUnknownFailures = false)

        /**
         * `inView` holds the providers with a scooter in view in the loaded data, before the rider's own
         * filters. One failed city feed does not make a provider down while its scooters from other feeds
         * are on the map. A provider ScootRadar no longer shows here ([unsupported], meta.unsupported) is never
         * down, and the areas the answer names for it in `failedSources` for the builds before, as
         * "unsupported:ryde_app_se_umea", are no failure at all: they make no provider down, nor an unknown one.
         */
        operator fun invoke(
            failedSources: List<String>,
            operating: List<ScooterProvider>,
            inView: Set<ScooterProvider>,
            unsupported: Set<ScooterProvider> = emptySet(),
        ): ScooterProviderHealth {
            val failed = mutableSetOf<ScooterProvider>()
            var hasUnknownFailures = false
            for (source in failedSources) {
                if (source.startsWith(UNSUPPORTED_SOURCE)) continue
                val provider = provider(forSource = source)
                if (provider != null) failed += provider else hasUnknownFailures = true
            }
            val operatingSet = operating.toSet()
            return ScooterProviderHealth(
                downProviders = ScooterProvider.entries.filter {
                    it in failed && it in operatingSet && it !in inView && it !in unsupported
                },
                hasUnknownFailures = hasUnknownFailures,
            )
        }

        /**
         * The start of the entries of `failedSources` that name an area of a provider ScootRadar no longer shows, for the
         * builds before meta.unsupported (UNSUPPORTED_SOURCE in src/lib/unsupportedProviders.ts).
         */
        const val UNSUPPORTED_SOURCE: String = "unsupported:"

        /**
         * The provider behind an entry of `failedSources`. An id can carry its source in front
         * ("national:lime_zurich", "france:dott_fr_lyon", "hopp:hopp_ch_basel"), so the source goes before
         * the system id is matched.
         */
        fun provider(forSource: String): ScooterProvider? {
            val colon = forSource.indexOf(':')
            return ScooterProvider.forSystemID(if (colon >= 0) forSource.substring(colon + 1) else forSource)
        }
    }
}
