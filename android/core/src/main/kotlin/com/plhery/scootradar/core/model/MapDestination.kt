package com.plhery.scootradar.core.model

// MapDestination, ScooterLocationIssue, ScooterSearchBarState and AppleMapStyle from
// ios/ScootRadar/Models/ScooterModels.swift.

data class MapDestination(
    val title: String,
    /** The second line of a recent place; may be empty. */
    val subtitle: String,
    val point: GeoPoint,
    val kind: Kind,
    /**
     * False when no operator serves the place: nothing may promise scooters there. True in a town of bikes alone too,
     * as Paris, whose dock offers its bikes while scooters are chosen, as on the website.
     */
    val isCovered: Boolean,
) {
    enum class Kind {
        Address,

        /** A covered city: the map shows the whole city rather than one street. */
        City,
    }

    val id: String get() = "$title|${point.latitude.swiftDescription}|${point.longitude.swiftDescription}"

    companion object {
        operator fun invoke(
            title: String,
            subtitle: String = "",
            point: GeoPoint,
            kind: Kind = Kind.Address,
            isCovered: Boolean? = null,
        ): MapDestination = MapDestination(
            title = title,
            subtitle = subtitle,
            point = point,
            kind = kind,
            // Without the search's own answer the bundled service areas decide, those of bikes alone too.
            isCovered = isCovered ?: ScooterCityCatalog.contains(point, bikes = true),
        )
    }
}

/** The dismissible card under the search bar when locating did not work. */
enum class ScooterLocationIssue {
    /** Refused: "Location is off", with Open Settings and Search a place. */
    Denied,

    /** Restricted on this device: Search a place only. */
    Restricted,

    /**
     * Allowed, but only the approximate location, whose fixes are too wide to use: "Precise location is off", with
     * Open Settings and Try again, which asks for the precise one until Android asks no more. The iPhone's card has
     * Search a place in Try again's stead: that app asks only once.
     */
    Imprecise,

    /** No position in time: Try again. */
    NotFound,
    ;

    val title: String?
        get() = when (this) {
            Denied -> localized("Location is off")
            Imprecise -> localized("Precise location is off (Android)")
            Restricted, NotFound -> null
        }

    val message: String
        get() = when (this) {
            Denied -> localized("Turn it on in Settings (Android)")
            Restricted -> localized("Location is restricted on this device. Search a place instead.")
            Imprecise -> localized("Turn precise location on in Settings (Android)")
            NotFound -> localized("Couldn’t find your location.")
        }

    val canOpenSettings: Boolean get() = this == Denied || this == Imprecise
    val canSearchPlace: Boolean get() = this == Denied || this == Restricted
    val canRetry: Boolean get() = this == NotFound || this == Imprecise
}

/** What the collapsed search bar shows. */
sealed interface ScooterSearchBarState {
    /**
     * No place chosen: search icon and "Search city or address". Also once you are located: the dot on the
     * map says where you are.
     */
    data object Empty : ScooterSearchBarState

    /**
     * A searched place: its title / "Scooters near this place" ("Bikes near this place", "Vehicles near this
     * place" with the kinds the filters show), with a clear button. A place no operator serves gets the neutral
     * second line instead.
     */
    data class Place(
        val destination: MapDestination,
        val kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters,
    ) : ScooterSearchBarState {
        /**
         * Whether the vehicles chosen are shared at the place: with Scooters chosen, not in a town of bikes alone, as
         * Paris, where the dock says there are none.
         */
        internal val hasData: Boolean
            get() = destination.isCovered && (
                kinds != ScooterVehicleKinds.Scooters || ScooterCityCatalog.contains(destination.point) ||
                    !ScooterCityCatalog.contains(destination.point, bikes = true)
                )
    }

    /** A spinner and "Finding your location…". */
    data object Locating : ScooterSearchBarState

    val title: String
        get() = when (this) {
            Empty -> localized("Search city or address")
            is Place -> destination.title
            Locating -> localized("Finding your location…")
        }

    /** The second line; null when there is only one. */
    val subtitle: String?
        get() = when (this) {
            // "Scooters near this place" would be untrue where there is no scooter data.
            is Place -> if (hasData) {
                when (kinds) {
                    ScooterVehicleKinds.Scooters -> localized("Scooters near this place")
                    ScooterVehicleKinds.Bikes -> localized("Bikes near this place")
                    ScooterVehicleKinds.Both -> localized("Vehicles near this place")
                }
            } else {
                localized("Tap to search a city or address")
            }
            Empty, Locating -> null
        }

    val accessibilityLabel: String
        get() = when (this) {
            is Place -> if (hasData) {
                val format = when (kinds) {
                    ScooterVehicleKinds.Scooters -> localized("Showing scooters near %@")
                    ScooterVehicleKinds.Bikes -> localized("Showing bikes near %@")
                    ScooterVehicleKinds.Both -> localized("Showing vehicles near %@")
                }
                stringFormat(format, destination.title.isolated)
            } else {
                // Where no operator shares data, the place alone: no scooters to announce.
                title
            }
            Empty, Locating -> title
        }

    /**
     * What tapping the bar does, for TalkBack to say after its label; null where the label says it, as "Search city or
     * address" does. The iPhone's hint, "Searches for another place", in the words TalkBack puts after its own for a
     * double tap, "Double-tap to search for another place" (ui.md UI-327).
     */
    val accessibilityHint: String?
        get() = when (this) {
            is Place -> localized("search for another place")
            Empty, Locating -> null
        }
}

/**
 * The ground under the dots. Quiet is flat and muted, without points of interest or traffic, so nothing on
 * it competes with the scooters. The map's own configuration of each is the app's.
 */
enum class AppleMapStyle(val rawValue: String) {
    Standard("standard"),
    Quiet("quiet"),
    Satellite("satellite"),
    ;

    val id: String get() = rawValue

    val label: String
        get() = when (this) {
            Standard -> localized("Standard")
            Quiet -> localized("Quiet")
            Satellite -> localized("Satellite")
        }

    companion object {
        fun fromRawValue(rawValue: String): AppleMapStyle? = entries.firstOrNull { it.rawValue == rawValue }
    }
}
