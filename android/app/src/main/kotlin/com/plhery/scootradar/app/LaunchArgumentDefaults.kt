package com.plhery.scootradar.app

import android.os.Bundle
import com.plhery.scootradar.core.model.ScooterDefaults

/**
 * The defaults with what the app was launched with in front, as UserDefaults reads `-ScreenshotCamera …` from
 * the iPhone app's launch arguments before its own domain: in the debug and benchmark builds only, from the launching
 * intent's extras (`am start -e ScreenshotCamera "47.37,8.54,900,20,0" --ez ReviewPromptDue true`). What the app
 * sets is kept in `stored`, but the launch's value is read while the app runs.
 */
class LaunchArgumentDefaults(
    private val arguments: Map<String, Any>,
    private val stored: ScooterDefaults,
) : ScooterDefaults by stored {
    override fun bool(forKey: String): Boolean = when (val value = arguments[forKey]) {
        is Boolean -> value
        // As UserDefaults reads `-ReviewPromptDue YES`.
        is String -> value.equals("YES", ignoreCase = true) || value.equals("true", ignoreCase = true) ||
            (value.toIntOrNull() ?: 0) != 0
        else -> stored.bool(forKey)
    }

    // As `object(forKey:) as? Bool` reads `-ReviewPromptDue YES`: text, not a truth value.
    override fun boolean(forKey: String): Boolean? = when (val value = arguments[forKey]) {
        is Boolean -> value
        null -> stored.boolean(forKey)
        else -> null
    }

    override fun string(forKey: String): String? = when (val value = arguments[forKey]) {
        is String -> value
        null -> stored.string(forKey)
        else -> null
    }

    companion object {
        /**
         * Whether events go to Umami from this debug build (`--ez analytics-smoke-test true`), for an intentional
         * check that they reach ScootRadar Android (docs/analytics.md).
         */
        const val ANALYTICS_SMOKE_TEST = "analytics-smoke-test"

        /** Every calm moment the one to ask for a rating, and the first load after the launch one (LOG-312). */
        const val REVIEW_PROMPT_DUE = "ReviewPromptDue"

        /** The map tour's wait, in seconds, after which it walks the camera to measure the map's smoothness (MapTour). */
        const val MAP_TOUR = "MapTour"

        /**
         * The vehicles the map shows, as the Filters sheet keeps them (`-e vehicles scooter,bike` for both), as the
         * iPhone's `-vehicles both`.
         */
        const val VEHICLES = "vehicles"

        /**
         * The launch arguments the debug and benchmark builds read (ScooterScreenshotCamera, the review prompt, the smoke test, the
         * map tour and the vehicles shown).
         */
        val keys: List<String> = listOf("ScreenshotCamera", "ScreenshotTerrain", REVIEW_PROMPT_DUE, ANALYTICS_SMOKE_TEST, MAP_TOUR, VEHICLES)

        /** Those of [keys] among an intent's extras. */
        fun arguments(extras: Bundle?): Map<String, Any> {
            if (extras == null) return emptyMap()
            return keys.mapNotNull { key ->
                val value: Any? = extras.getString(key)
                    ?: if (extras.containsKey(key)) extras.getBoolean(key) else null
                value?.let { key to it }
            }.toMap()
        }
    }
}
