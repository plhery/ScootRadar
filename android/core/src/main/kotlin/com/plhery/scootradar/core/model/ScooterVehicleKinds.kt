package com.plhery.scootradar.core.model

import java.util.Locale

/**
 * What the map shows, in beta (docs/bikes-beta.md): scooters, as every build before bikes did and every app starts on,
 * bikes alone, or both. Kept with the other settings as its raw value, and sent as the request's `vehicles`: nothing for
 * scooters, so that their requests, and the answers the Worker and Cloudflare keep for them, stay as they were.
 */
enum class ScooterVehicleKinds(val rawValue: String) {
    Scooters("scooter"),
    Bikes("bike"),
    Both("scooter,bike"),
    ;

    /** The request's `vehicles`: null for scooters, which a request naming no kind is given. */
    val query: String? get() = if (this == Scooters) null else rawValue

    val includesScooters: Boolean get() = this != Bikes

    val includesBikes: Boolean get() = this != Scooters

    /**
     * Whether a vehicle of an answer is one of these kinds: those of the answer before a change of kinds stay on the
     * map until the next one comes, and only the kinds now chosen show among them.
     */
    fun includes(vehicle: Scooter): Boolean = if (vehicle.isBike) includesBikes else includesScooters

    /** `vehicles_filter`'s result, as the website sends it (docs/analytics.md): scooter, bike or both. */
    val analyticsResult: String
        get() = when (this) {
            Scooters -> "scooter"
            Bikes -> "bike"
            Both -> "both"
        }

    /** The SF Symbol's name beside a count, as iOS has it: "scooter", "bicycle" for bikes alone. */
    val symbol: String get() = if (this == Bikes) "bicycle" else "scooter"

    /** The kinds' word in the Filters sheet's segmented control. */
    val title: String
        get() = when (this) {
            Scooters -> localized("Scooters")
            Bikes -> localized("Bikes")
            Both -> localized("Both")
        }

    /**
     * "Lime, 12 scooters" or "Zürich, one scooter": a name and how many of these kinds it has, bikes, or vehicles for
     * both; the count in the [locale]'s digits where one is given.
     */
    fun namedCount(name: String, count: Int, locale: Locale? = null): String {
        if (count == 1) {
            return stringFormat(
                when (this) {
                    Scooters -> localized("%@, one scooter")
                    Bikes -> localized("%@, one bike")
                    Both -> localized("%@, one vehicle")
                },
                name,
            )
        }
        return stringFormat(
            when (this) {
                Scooters -> localized("%@, %lld scooters")
                Bikes -> localized("%@, %lld bikes")
                Both -> localized("%@, %lld vehicles")
            },
            name,
            count.toLong(),
            locale = locale,
        )
    }

    companion object {
        /** The kinds stored or linked, or null for a value no build wrote. */
        fun fromRawValue(value: String?): ScooterVehicleKinds? = entries.firstOrNull { it.rawValue == value }
    }
}
