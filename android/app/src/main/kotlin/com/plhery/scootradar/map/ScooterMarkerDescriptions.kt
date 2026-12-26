// What VoiceOver reads of the map's markers, from ios/ScootRadar/Views/ScooterMapView.swift.

package com.plhery.scootradar.map

import com.plhery.scootradar.core.map.vehicleName
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.formatted
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat

/** What TalkBack reads of a marker: what it is, what is known of it, and what a double tap does. */
data class MarkerDescription(val label: String, val value: String?, val hint: String?)

object MarkerDescriptions {
    /**
     * A scooter: its provider, then how far it is, its battery and its range, those that are known
     * (ScooterAnnotationView.refreshAppearance). A bike is named as one, "Lime e-bike", and a pedal bike as pedalled.
     */
    fun of(scooter: Scooter, metres: Double?): MarkerDescription {
        val details = mutableListOf<String>()
        if (metres != null && metres.isFinite()) {
            details += stringFormat(
                localized("≈%1\$lld min walk · %2\$@"),
                ScooterMapLook.walkingMinutes(metres).toLong(),
                Scooter.formattedLength(metres),
            )
        }
        scooter.battery?.let { battery ->
            details += "${localized("Battery")}: ${stringFormat(localized("%lld percent"), battery.toLong())}"
        }
        if (scooter.isPedalBike && scooter.battery == null) details += localized("Pedal bike")
        scooter.formattedRange?.let { range -> details += "${localized("Estimated range")}: $range" }
        return MarkerDescription(
            label = vehicleName(scooter),
            value = if (details.isEmpty()) null else details.joinToString(", "),
            hint = if (scooter.isBike) localized("show bike details") else localized("show scooter details"),
        )
    }

    fun of(mark: ScooterMark): MarkerDescription = of(mark.scooter, mark.metres)

    /**
     * A cluster or a city total: how many scooters, and where for a city, so that a rider can pick one; bikes, or
     * vehicles with both kinds, as [kinds] names what the map shows.
     */
    fun of(cluster: ScooterCluster, kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters) = MarkerDescription(
        label = clusterLabel(cluster.count, cluster.city, kinds),
        value = null,
        hint = when (kinds) {
            ScooterVehicleKinds.Scooters -> localized("zoom in to show individual scooters")
            ScooterVehicleKinds.Bikes -> localized("zoom in to show individual bikes")
            ScooterVehicleKinds.Both -> localized("zoom in to show individual vehicles")
        },
    )

    /**
     * "Zürich, 1’288 scooters" for a city total; "40 scooters", or "One scooter", for any other cluster
     * (ScooterClusterAnnotationView.accessibilityLabel); bikes or vehicles as [kinds] names them.
     */
    fun clusterLabel(count: Int, city: String?, kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters): String {
        val locale = ScooterLanguage.current.locale
        if (city.isNullOrEmpty()) {
            if (count == 1) {
                return when (kinds) {
                    ScooterVehicleKinds.Scooters -> localized("One scooter")
                    ScooterVehicleKinds.Bikes -> localized("One bike")
                    ScooterVehicleKinds.Both -> localized("One vehicle")
                }
            }
            val format = when (kinds) {
                ScooterVehicleKinds.Scooters -> localized("%@ scooters")
                ScooterVehicleKinds.Bikes -> localized("%@ bikes")
                ScooterVehicleKinds.Both -> localized("%@ vehicles")
            }
            return stringFormat(format, count.formatted(locale))
        }
        return kinds.namedCount(city, count, locale)
    }

    /** A bay opens in the dock without a callout, so the marker itself says what the rule is (describe(_:as:)). */
    fun of(parking: ScooterParking) = MarkerDescription(
        label = listOf(parking.bayTitle, parking.name).filter { it.isNotEmpty() }.joinToString(", "),
        // Whether parking here is mandatory is heard at the marker already.
        value = parking.notice,
        hint = localized("show parking details"),
    )

    /** A bike station's sign: its app, its name and the bikes to rent there, or that it is closed. */
    fun of(station: ScooterBikeStation) = MarkerDescription(
        label = station.markerLabel,
        value = null,
        hint = localized("show station details (bike station)"),
    )
}
