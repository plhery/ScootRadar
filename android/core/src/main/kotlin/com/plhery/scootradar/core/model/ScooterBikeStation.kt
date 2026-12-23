package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.generated.ScooterProvider
import java.net.URI

// The website's BikeStation (src/lib/types.ts), its sign (createStationIcon in src/components/MapComponent.tsx) and its
// card (src/components/StationCard.tsx).

/**
 * A bike station of a bike app (docs/bikes-beta.md, "Stations"): a dock of its own, or a parking spot of its app's
 * where its bikes are left, a virtual station, unnamed and with no dock. Its docked bikes are in the answer's vehicles
 * too, each with the station's [id].
 */
data class ScooterBikeStation(
    /** "<feed>:<station>". */
    val id: String,
    val provider: String,
    /** Empty for a virtual station, which its app names by a code. */
    val name: String,
    val latitude: Double,
    val longitude: Double,
    val isVirtual: Boolean,
    /** Bikes can be taken and returned here now. */
    val isRenting: Boolean,
    /** The bikes to rent here, and how many of them are electric. */
    val bikes: Int,
    val ebikes: Int,
    /** The places to return a bike; never for a virtual station, 0 where none can be returned. */
    val docks: Int? = null,
    val rentalURIs: ScooterRentalURIs? = null,
    val distanceMeters: Double? = null,
    /**
     * A station of a docked bike share, whose feed counts its bikes at its docks, as Citi Bike's: its sign is drawn
     * from zoom 16 ([ScooterMapLook.drawsSign]), its bikes counted on it, where dozens on one point would otherwise be
     * dots. False for a parking spot, as Lime's, drawn close up.
     */
    val isDockedShare: Boolean = false,
    /** How many of its [bikes] are cargo bikes, electric or not ([Scooter.isCargo]); 0 for none. */
    val cargo: Int = 0,
) {
    val coordinate: GeoPoint get() = GeoPoint(latitude, longitude)

    val providerInfo: ScooterProvider? get() = ScooterProvider.fromRawValue(provider)

    val providerName: String get() = providerInfo?.displayName ?: unknownBrandName(provider)

    /** The station's own name, without the spaces some feeds leave around it; empty for a virtual one. */
    val place: String get() = name.trim()

    /**
     * The name the sign says beside it while its card is open: past 14 characters, its first 13 and "…", as the website
     * cuts it at 8em, so that the walk stays beside it on a phone ("Riverside/Nor…" for Beryl's Riverside/Norwich Train
     * Station). The card says it whole.
     */
    val signName: String
        get() {
            val place = place
            if (place.codePointCount(0, place.length) <= SIGN_NAME_LENGTH) return place
            return place.substring(0, place.offsetByCodePoints(0, SIGN_NAME_LENGTH - 1)).trimEnd() + "…"
        }

    /** "Beryl station", or "Lime parking spot" for a virtual one: the card's title. */
    val title: String
        get() = stringFormat(
            localized(if (isVirtual) "%@ parking spot (bike station)" else "%@ station (bike station)"),
            providerName,
        )

    /** Closed: no bike can be taken or returned. Its sign is grey and its card has no figures. */
    val isClosed: Boolean get() = !isRenting

    /** Renting, with no bike to rent now: its sign is hollow, so a rider sees where bikes come back. */
    val isEmpty: Boolean get() = isRenting && bikes == 0

    /** What its sign says: the bikes to rent, "99+" above 99, and "–" while it is closed. */
    val signCount: String
        get() = when {
            !isRenting -> "–"
            bikes > 99 -> "99+"
            else -> bikes.formatted(ScooterLanguage.current.locale)
        }

    /**
     * What TalkBack reads of its sign: "Beryl station, Old Street: 4 bikes to rent", or "Lime parking spot: closed"
     * (the website's station.marker.*).
     */
    val markerLabel: String
        get() {
            val label = if (place.isEmpty()) title else stringFormat(localized("%1\$@ · %2\$@"), title, place.isolated)
            if (!isRenting) return stringFormat(localized("%@: closed (bike station)"), label)
            val format = if (ScooterPlural.isSingular(bikes)) {
                "%1\$@: %2\$lld bike to rent (bike station)"
            } else {
                "%1\$@: %2\$lld bikes to rent (bike station)"
            }
            return stringFormat(localized(format), label, bikes.toLong())
        }

    /**
     * The card's figures, none while it is closed: the bikes to rent, "e-bikes" when all are electric; how many of
     * them are electric when some but not all are; how many of them are cargo bikes, where any are; and the places to
     * return one, or "No dock" for a virtual station.
     */
    val figures: List<ScooterCardFigure>
        get() {
            if (!isRenting) return emptyList()
            val locale = ScooterLanguage.current.locale
            val figures = mutableListOf<ScooterCardFigure>()
            val allElectric = bikes > 0 && ebikes == bikes
            val one = ScooterPlural.isSingular(bikes)
            val bikesLabel = when {
                allElectric && one -> localized("e-bike to rent (bike station)")
                allElectric -> localized("e-bikes to rent (bike station)")
                one -> localized("bike to rent (bike station)")
                else -> localized("bikes to rent (bike station)")
            }
            figures += ScooterCardFigure(ScooterCardFigure.Kind.Bikes, bikes.formatted(locale), unit = null, label = bikesLabel)
            if (ebikes in 1 until bikes) {
                figures += ScooterCardFigure(
                    ScooterCardFigure.Kind.Electric,
                    ebikes.formatted(locale),
                    unit = null,
                    label = localized("of them electric (bike station)"),
                )
            }
            if (cargo > 0) {
                figures += ScooterCardFigure(
                    ScooterCardFigure.Kind.Cargo,
                    cargo.formatted(locale),
                    unit = null,
                    label = localized(if (ScooterPlural.isSingular(cargo)) "cargo bike among them" else "cargo bikes among them"),
                )
            }
            if (isVirtual) {
                figures += ScooterCardFigure(
                    ScooterCardFigure.Kind.Docks,
                    localized("No dock (bike station)"),
                    unit = null,
                    label = localized("leave it at the spot (bike station)"),
                )
            } else if (docks != null) {
                val label = if (ScooterPlural.isSingular(docks)) {
                    localized("place to return (bike station)")
                } else {
                    localized("places to return (bike station)")
                }
                figures += ScooterCardFigure(ScooterCardFigure.Kind.Docks, docks.formatted(locale), unit = null, label = label)
            }
            return figures
        }

    /** The safe links to the station in its app, in the order they are tried. */
    val rentalURLs: List<URI>
        get() = ScooterRentalLinkPolicy.rentalURLs(provider = provider, rentalURIs = rentalURIs, legacyLink = null)

    /** The operator's app, where the feed links no station: Lime's never does. */
    val operatorApp: ScooterProvider.OperatorApp? get() = if (rentalURLs.isEmpty()) providerInfo?.app else null

    /** The operator's site, for a brand without an app, as a scooter's. */
    val operatorSite: String? get() = if (rentalURLs.isEmpty() && operatorApp == null) providerInfo?.site else null

    /**
     * Whether the card's button has something to open: a link to the station, or else its operator's app, or the site of
     * one without an app. Never while closed.
     */
    val opens: Boolean get() = isRenting && (rentalURLs.isNotEmpty() || operatorApp != null || operatorSite != null)

    /** "Open in": the station in its app, else the app, else its store page, as a scooter's card opens them ([Scooter.openRental]). */
    suspend fun openRental(
        openRentalLink: suspend (URI) -> Boolean,
        openLink: suspend (url: URI, appOnly: Boolean) -> Boolean,
    ): ScooterRentalOpening? = openRental(rentalURLs, providerInfo, openRentalLink, openLink)
}

/** The most characters of its name a station's sign says, with "…" for one longer ([ScooterBikeStation.signName]). */
private const val SIGN_NAME_LENGTH = 14
