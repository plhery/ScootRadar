package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.api.ScooterMaintenance
import com.plhery.scootradar.core.generated.ScooterAPIResponsePayload
import com.plhery.scootradar.core.generated.ScooterBikeStationPayload
import com.plhery.scootradar.core.generated.ScooterClusterPayload
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterResponseMetadataPayload
import com.plhery.scootradar.core.generated.ScooterVehiclePayload
import java.time.Instant

// ScooterParking, ScooterResponse, ScooterResponseMetadata and the models of the server's answer, from
// ios/ScootRadar/Models/ScooterModels.swift.

data class ScooterParking(
    val id: String,
    val provider: String,
    val name: String,
    val latitude: Double,
    val longitude: Double,
    val mandatory: Boolean,
) {
    val coordinate: GeoPoint get() = GeoPoint(latitude, longitude)

    val providerInfo: ScooterProvider? get() = ScooterProvider.fromRawValue(provider)

    val providerName: String get() = providerInfo?.displayName ?: unknownBrandName(provider)

    /** "Dott parking bay", the title of the bay card in the dock. */
    val bayTitle: String get() = stringFormat(localized("%@ parking bay"), providerName)

    /** The card's notice: a warning when parking in a bay is mandatory, neutral otherwise. */
    val notice: String
        get() = if (mandatory) localized("You must park in a bay in this zone.") else localized("Designated scooter parking.")

    /** "Check the Dott app before you end your ride." */
    val footnote: String get() = stringFormat(localized("Check the %@ app before you end your ride."), providerName)
}

data class ScooterResponse(
    val vehicles: List<Scooter>,
    val clusters: List<ScooterCluster> = emptyList(),
    /**
     * While the server collects an app's map of this area again, the scooters and groups it saw there last
     * time, which its sweep has not reached yet. Drawn faded and counted nowhere.
     */
    val lastSeenVehicles: List<Scooter> = emptyList(),
    val lastSeenClusters: List<ScooterCluster> = emptyList(),
    /**
     * Each app among them, by provider id: when the oldest of its were seen, and whether new positions of its are
     * being collected for this view. Null from a server that does not say, which gives `meta.lastSeenAt` and
     * `meta.refreshing` for them all.
     */
    val lastSeenProviders: Map<String, ScooterLastSeenProvider>? = null,
    val providers: Map<String, Int> = emptyMap(),
    val meta: ScooterResponseMetadata? = null,
    val parking: List<ScooterParking> = emptyList(),
    /**
     * The bike stations in view, in vehicle mode when bikes are asked for (docs/bikes-beta.md, "Stations"). Their docked
     * bikes are among [vehicles] too, each with its station's id.
     */
    val stations: List<ScooterBikeStation> = emptyList(),
    /**
     * How far a full battery takes, pessimistically, each app's scooters in view that report a battery and no range,
     * in metres, by provider id: the range filter judges such a scooter by its battery times its app's figure
     * (ScooterFiltering.passesRange), 10 000 m for an app missing from it. Empty from a server that does not say.
     */
    val batteryRanges: Map<String, Int> = emptyMap(),
    /**
     * How far the clock of this device is ahead of the server's (negative when it is behind), in seconds,
     * from the response's Date header. 0 without the header.
     */
    val clockOffset: Double = 0.0,
    /** Set when these are scooters the Worker kept, given while the server behind it is down. */
    val maintenance: ScooterMaintenance? = null,
) {
    /** The brands with something on the map in this answer that the catalog in use lacks, by key. */
    val unknownBrands: Set<String>
        get() {
            val keys = LinkedHashSet<String>()
            vehicles.mapTo(keys) { it.provider }
            lastSeenVehicles.mapTo(keys) { it.provider }
            for (cluster in clusters + lastSeenClusters) keys += cluster.providers.keys
            stations.mapTo(keys) { it.provider }
            parking.mapTo(keys) { it.provider }
            return keys.filterTo(LinkedHashSet()) { ScooterProvider.fromRawValue(it) == null }
        }
}

/** Of an app among the faded scooters, as the server says it (response.lastSeen.providers). */
data class ScooterLastSeenProvider(
    /** When the oldest of its were seen, by the server's clock. */
    val seenAt: String,
    /** New positions of this app are being collected for this view: `meta.refreshing` is then true. */
    val updating: Boolean,
)

/**
 * Of an app with scooters drawn faded where they were last seen: when its were seen, on this device's clock, and
 * whether new positions of its are on their way. Those of an app not updating stand as they were last seen until a
 * later visit has them collected.
 */
data class ScooterLastSeenStatus(val seenAt: Instant, val updating: Boolean)

data class ScooterResponseMetadata(
    val partial: Boolean,
    val stale: Boolean = false,
    val failedSources: List<String>,
    val sources: Map<String, String> = emptyMap(),
    val generatedAt: String? = null,
    val truncated: Boolean = false,
    val totalVehicles: Int? = null,
    val mode: String? = null,
    val zoom: Int? = null,
    val overview: Boolean = false,
    val refreshAfterSeconds: Int? = null,
    /** The server is collecting feeds of this answer again: ask once more after `refreshAfterSeconds`. */
    val refreshing: Boolean = false,
    /**
     * While refreshing, when to ask again, in milliseconds: 0 while a feed quick to collect is on its way,
     * which the next request waits for. Null from a server that does not say.
     */
    val followUpMs: Int? = null,
    /**
     * With `stale`, in an answer of scooters: each app whose positions shown are being collected again or could not
     * be renewed, by provider id, with when the oldest of them were seen. Null where the answer does not say: city
     * totals, an answer the server kept from before, an older server.
     */
    val staleProviders: Map<String, String>? = null,
    /**
     * In an answer of scooters, stale or not: each app with positions shown, by provider id, with when the oldest of
     * them were seen. It moves only when that app's positions are collected again, unlike `generatedAt`, the oldest of
     * every app's: a walk tells a new read of its scooter's app by it. Null from an older server; an app with nothing
     * shown, or only faded scooters, is left out.
     */
    val shownSince: Map<String, String>? = null,
    /**
     * The same apps as `shownSince`, with the newest of each one's reads in view where `shownSince` has the oldest:
     * once an app's `shownSince` is later than an answer's `readThrough`, every feed of the app in view, as each of
     * Lime's groups, was read since that answer. Null from a server that does not say (Desk [373] S-1).
     */
    val readThrough: Map<String, String>? = null,
    /** When the oldest of the last-seen scooters were seen, while there are any. */
    val lastSeenAt: String? = null,
    val parkingStatus: String? = null,
    val expiresAt: String? = null,
    val parkingExpiresAt: String? = null,
    /**
     * The feeds in view whose operator says their season is over, as Whoosh for Astana each winter:
     * "kazakhstan:whoosh_kz_nqz".
     */
    val seasonOver: Set<String> = emptySet(),
    /**
     * The providers that rent scooters in the answer's box but that ScootRadar no longer shows there, by provider id,
     * in catalogue order: "ryde" in Ryde's Swedish, Finnish, German and Norwegian towns since 14 December 2026. Their areas are in
     * `failedSources` as well, as "unsupported:ryde_app_se_umea", for the builds before this field; this one reads them
     * here, and passes over those entries ([ScooterProviderHealth]).
     */
    val unsupported: List<String> = emptyList(),
    /**
     * The brands known to rent scooters in the answer's box whose scooters ScootRadar doesn't show there yet, each by its
     * id and its name, sorted by name (data/not-yet-providers.json): an id is a provider key only where ScootRadar shows
     * the brand elsewhere, so they are told by their names. Nothing of them is in `failedSources`.
     */
    val notYet: List<ScooterNotYetBrand> = emptyList(),
    /**
     * The providers that have left the view's town within about a month (data/departed-providers.json), as Bird left
     * Zürich on 7 December 2026, with the town and the day, in catalogue order; of the providers this build knows.
     * Nothing of them is in `failedSources`: the builds before this field show such a provider with none.
     */
    val departed: List<ScooterProviderAway.Departed> = emptyList(),
    /**
     * The providers whose scooters are away for the season in the town at the view's centre, with when they are back
     * where that is known, in catalogue order; of the providers this build knows.
     */
    val onBreak: List<ScooterProviderAway.OnBreak> = emptyList(),
)

/** A day as the price lists give it, "2026-10-18", in digits of any script, as Swift's \d reads them. */
private val listedDay = Regex("\\p{Nd}{4}-\\p{Nd}{2}-\\p{Nd}{2}")

/**
 * The answer's whole numbers, read as Swift's 64-bit Int reads them, held as Int: one past Int's range (no real count,
 * price or delay) is taken at its end, as the price sums saturate, rather than failing the whole answer.
 */
private val Long.saturated: Int get() = coerceIn(Int.MIN_VALUE.toLong(), Int.MAX_VALUE.toLong()).toInt()

private val Map<String, Long>.saturated: Map<String, Int> get() = mapValues { it.value.saturated }

val ScooterVehiclePayload.model: Scooter
    get() = Scooter(
        provider = provider,
        latitude = latitude,
        longitude = longitude,
        battery = battery?.saturated,
        rangeMeters = rangeMeters?.saturated,
        vehicleID = vehicleID,
        deepLink = deepLink,
        rentalURIs = rentalURIs?.let { ScooterRentalURIs(ios = it.ios, android = it.android, web = it.web) },
        distanceMeters = distanceMeters,
        pricing = pricing?.let { payload ->
            val currency = payload.currency.uppercase()
            if (currency.length != 3 || currency.any { it !in 'A'..'Z' } ||
                payload.unlockFeeMinorUnits < 0 || payload.minuteFeeMinorUnits < 0
            ) {
                null
            } else {
                ScooterRidePricing(
                    currency = currency,
                    unlockFeeMinorUnits = payload.unlockFeeMinorUnits.saturated,
                    minuteFeeMinorUnits = payload.minuteFeeMinorUnits.saturated,
                    minuteFeeFrom = payload.minuteFeeFrom == true,
                    plusTax = payload.plusTax == true,
                    listedOn = payload.listedOn?.takeIf { listedDay.matches(it) },
                )
            }
        },
        vehicleType = vehicleType,
        stationID = stationID,
        isCargo = cargo == true,
    )

val ScooterBikeStationPayload.model: ScooterBikeStation
    get() = ScooterBikeStation(
        id = id,
        provider = provider,
        name = name,
        latitude = latitude,
        longitude = longitude,
        isVirtual = isVirtual,
        isRenting = isRenting,
        bikes = bikes.saturated.coerceAtLeast(0),
        ebikes = ebikes.saturated.coerceAtLeast(0),
        docks = docks?.saturated?.coerceAtLeast(0),
        rentalURIs = rentalURIs?.let { ScooterRentalURIs(ios = it.ios, android = it.android, web = it.web) },
        distanceMeters = distanceMeters,
        isDockedShare = isDockedShare == true,
        cargo = cargo?.saturated?.coerceAtLeast(0) ?: 0,
    )

val ScooterClusterPayload.model: ScooterCluster
    get() = ScooterCluster(
        id = id,
        latitude = latitude,
        longitude = longitude,
        count = count.saturated,
        providers = providers.saturated,
        city = city,
        bikeProviders = bikeProviders?.saturated,
    )

val ScooterResponseMetadataPayload.model: ScooterResponseMetadata
    get() = ScooterResponseMetadata(
        partial = partial,
        stale = stale,
        failedSources = failedSources,
        sources = sources.mapValues { it.value.rawValue },
        generatedAt = generatedAt,
        truncated = truncated,
        totalVehicles = totalVehicles?.saturated,
        mode = mode.rawValue,
        zoom = zoom?.saturated,
        overview = overview ?: false,
        refreshAfterSeconds = refreshAfterSeconds?.saturated,
        refreshing = refreshing ?: false,
        followUpMs = followUpMs?.saturated,
        staleProviders = staleProviders,
        shownSince = shownSince,
        readThrough = readThrough,
        lastSeenAt = lastSeenAt,
        parkingStatus = parkingStatus?.rawValue,
        expiresAt = expiresAt,
        parkingExpiresAt = parkingExpiresAt,
        seasonOver = seasonOver.orEmpty().toSet(),
        unsupported = unsupported.orEmpty(),
        notYet = ScooterNotYetBrand.of(notYet.orEmpty().map { ScooterNotYetBrand(id = it.id, name = it.name) }),
        departed = departed.orEmpty().mapNotNull { entry ->
            ScooterProvider.fromRawValue(entry.provider)?.let {
                ScooterProviderAway.Departed(it, city = entry.city, left = entry.left, bikesStay = entry.bikesStay == true)
            }
        },
        onBreak = onBreak.orEmpty().mapNotNull { entry ->
            ScooterProvider.fromRawValue(entry.provider)?.let {
                ScooterProviderAway.OnBreak(it, city = entry.city, back = entry.back, untilClear = entry.untilClear == true)
            }
        },
    )

val ScooterAPIResponsePayload.model: ScooterResponse
    get() = ScooterResponse(
        vehicles = vehicles.map { it.model },
        clusters = clusters.map { it.model },
        lastSeenVehicles = lastSeen?.vehicles.orEmpty().map { it.model },
        lastSeenClusters = lastSeen?.clusters.orEmpty().map { it.model },
        lastSeenProviders = lastSeen?.providers?.mapValues { ScooterLastSeenProvider(seenAt = it.value.seenAt, updating = it.value.updating) },
        providers = providers.saturated,
        meta = meta.model,
        parking = parking.orEmpty().map {
            ScooterParking(id = it.id, provider = it.provider, name = it.name, latitude = it.lat, longitude = it.lng, mandatory = it.mandatory)
        },
        stations = stations.orEmpty().map { it.model },
        // Only lengths: an app named with 0 or less is left to the 10 km every other app gets (the iPhone, 6fe33d6d).
        batteryRanges = batteryRanges.orEmpty().saturated.filterValues { it > 0 },
    )

/**
 * The name of a brand this app doesn't know, out of its key, each word with its first letter in upper case and the rest
 * in lower case: "Velo Star" for "velo_star". One put on the map since the catalog in use was saved, until the
 * website's comes, a moment later (docs/live-catalog.md).
 */
fun unknownBrandName(key: String): String = key.replace('_', ' ').capitalized

/**
 * String.capitalized: each word with its first letter in upper case and the rest in lower case, a word
 * starting after anything but a letter or an apostrophe: "Ride Mobility", "O'neil".
 */
private val String.capitalized: String
    get() = buildString {
        var startsWord = true
        var index = 0
        while (index < this@capitalized.length) {
            val codePoint = this@capitalized.codePointAt(index)
            val character = String(Character.toChars(codePoint))
            if (Character.isLetter(codePoint)) {
                append(if (startsWord) character.uppercase() else character.lowercase())
                startsWord = false
            } else {
                append(character)
                startsWord = character != "'" && character != "’"
            }
            index += Character.charCount(codePoint)
        }
    }
