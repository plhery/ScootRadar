package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bird
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Dott
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Hopp
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Jet
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Nextbike
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Publibike
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Ryde
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Whoosh
import com.plhery.scootradar.core.model.CityRuleZone
import com.plhery.scootradar.core.model.GeoBounds
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.RentalCurfew
import com.plhery.scootradar.core.model.ScooterCatalog
import com.plhery.scootradar.core.model.ScooterCity
import com.plhery.scootradar.core.model.ScooterCityFeed
import com.plhery.scootradar.core.model.ScooterSeasonalPause
import com.plhery.scootradar.core.model.ScooterZoneKind

// The catalog the controller's tests read: a few of the generated catalog's cities, service areas, night bans and
// street rules, as data/ had them on 28 October 2026, and a few of Porto's parking places, as it had them on the
// 29th. The Markets lane changes data/ every day; this stays as it is, so that a city added near Zürich, a town
// paused or an area moved leaves the tests' cities, providers and distances what they say (LOG-370).

internal object TestCatalog {
    /** Bern, Wädenswil and Zürich are the closest to Lungern, which no operator serves; the six around Switzerland's centre follow. */
    val zurich = city("ch:zurich", "Zürich", "CH", 47.3769, 8.5417, GeoBounds(47.27, 8.34, 47.49, 8.73))
    val bern = city("ch:bern", "Bern", "CH", 46.948, 7.4474, GeoBounds(46.82, 7.2, 47.08, 7.7))
    val wadenswil = city("ch:wadenswil", "Wädenswil", "CH", 47.2297, 8.6722, GeoBounds(47.168, 8.62, 47.258, 8.72))
    val uster = city("ch:uster", "Uster", "CH", 47.34, 8.72, GeoBounds(47.25, 8.58, 47.43, 8.86))
    val opfikon = city("ch:opfikon", "Opfikon", "CH", 47.4317, 8.5759, GeoBounds(47.4156, 8.5533, 47.4568, 8.6208))
    val kloten = city("ch:kloten", "Kloten", "CH", 47.4515, 8.5849, GeoBounds(47.4287, 8.5477, 47.4829, 8.6213))
    val locarno = city("ch:locarno", "Locarno", "CH", 46.169, 8.799, GeoBounds(46.1, 8.67, 46.25, 8.9))

    private val swissCities = listOf(zurich, bern, wadenswil, uster, opfikon, kloten, locarno)

    /** The providers of Switzerland's open data, as each Swiss town has them. */
    val swissProviders = listOf(Bolt, Bird, Dott, Hopp, Lime, Voi, Publibike)

    private val berlin = city("de:Berlin", "Berlin", "DE", 52.52, 13.405, GeoBounds(52.1367, 12.6012, 52.9019, 13.9059))
    private val rome = city("it:Roma", "Roma", "IT", 41.9028, 12.4964, GeoBounds(41.6884, 12.2183, 42.0928, 12.7268))
    private val lyon = city("fr:Lyon", "Lyon", "FR", 45.7578, 4.832, GeoBounds(45.7065, 4.757, 45.8489, 4.9294))

    /** A town of bikes alone: Dott's and Voi's e-bikes, and no scooters. */
    private val paris = city("fr:Paris", "Paris", "FR", 48.8566, 2.3522, GeoBounds(48.78, 2.18, 48.945, 2.49))

    /** A town of bikes alone whose bike share closes from 14 December to 1 March. */
    private val kladno = city(
        "cz:Kladno", "Kladno", "CZ", 50.1416, 14.0987, GeoBounds(50.1136, 14.0114, 50.1875, 14.1443),
        pauses = listOf(ScooterSeasonalPause(from = "12-14", until = "03-01", timeZone = "Europe/Prague")),
    )

    /** Oslo bans renting every night from 23:00 to 05:00. */
    private val oslo = city(
        "no:Oslo", "Oslo", "NO", 59.9109, 10.7528, GeoBounds(59.8134, 10.6158, 59.9871, 10.9574),
        feeds = listOf("norway:bolt_no_oslo", "norway:ryde_no_oslo", "norway:voi_no_oslo").map { ScooterCityFeed(it) },
    )

    /** Skien's scooters are away from 15 December until the streets are clear. */
    private val skienPause = ScooterSeasonalPause(from = "12-15", until = "clear", timeZone = "Europe/Oslo")
    private val skien = city(
        "no:Skien", "Skien", "NO", 59.2075, 9.6107, GeoBounds(59.1385, 9.52, 59.2656, 9.6801),
        pauses = listOf(skienPause), feeds = listOf(ScooterCityFeed("norway:ryde_no_skien", skienPause)),
    )

    /** Whoosh's towns: alone in Astana and Zapopan, beside Jet and Bolt in Almaty. */
    private val astana = city(
        "kz:Astana", "Astana", "KZ", 51.143975, 71.43581, GeoBounds(51.06534, 71.3469, 51.20139, 71.54021),
        feeds = listOf(ScooterCityFeed("kazakhstan:whoosh_kz_nqz")),
    )
    private val zapopan = city(
        "mx:Zapopan", "Zapopan", "MX", 20.721331, -103.391882, GeoBounds(20.63267, -103.44679, 20.74174, -103.37085),
        feeds = listOf(ScooterCityFeed("mexico:whoosh_mx_zap")),
    )
    private val almaty = city(
        "kz:Almaty", "Almaty", "KZ", 43.298812, 76.939435, GeoBounds(43.1775, 76.774937, 43.356878, 77.013148),
        feeds = listOf("kazakhstan:jet_kz_almaty", "kazakhstan:whoosh_kz_ala", "kazakhstan:bolt_kz_app_122").map { ScooterCityFeed(it) },
    )

    /** Seoul forbids scooters on Hongdae's red road from noon until 23:00. */
    private val hongdaeRedRoad = CityRuleZone(
        id = "seoul-hongdae-red-road",
        authority = "Seoul",
        timeZone = "Asia/Seoul",
        firstDay = "2025-05-16",
        hours = listOf(CityRuleZone.Hours(fromMinute = 12 * 60, untilMinute = 23 * 60)),
        source = "https://news.seoul.go.kr/traffic/archives/514266",
        lines = listOf(listOf(GeoPoint(37.555766, 126.927544), GeoPoint(37.555763, 126.927014), GeoPoint(37.555734, 126.926735))),
    )

    /**
     * Six of Porto's sharing points, discs of 5 m: two in a view of the centre around (41.147, -8.611) 0.01° a side,
     * the second near its west edge; one west and one east of it within half the view again; one further east, and
     * one in the north-west, far off.
     */
    private val portoParking = listOf(
        "1abcfc08" to listOf(
            GeoPoint(41.144129, -8.609594), GeoPoint(41.144161, -8.609612), GeoPoint(41.144174, -8.609654), GeoPoint(41.144161, -8.609696),
            GeoPoint(41.144129, -8.609714), GeoPoint(41.144097, -8.609696), GeoPoint(41.144084, -8.609654), GeoPoint(41.144097, -8.609612),
        ),
        "9fdb7b30" to listOf(
            GeoPoint(41.148135, -8.615517), GeoPoint(41.148167, -8.615534), GeoPoint(41.14818, -8.615576), GeoPoint(41.148167, -8.615619),
            GeoPoint(41.148135, -8.615636), GeoPoint(41.148103, -8.615619), GeoPoint(41.148089, -8.615576), GeoPoint(41.148103, -8.615534),
        ),
        "1c3124d8" to listOf(
            GeoPoint(41.147894, -8.620433), GeoPoint(41.147926, -8.62045), GeoPoint(41.147939, -8.620493), GeoPoint(41.147926, -8.620535),
            GeoPoint(41.147894, -8.620552), GeoPoint(41.147862, -8.620535), GeoPoint(41.147849, -8.620493), GeoPoint(41.147862, -8.62045),
        ),
        "0814d2f8" to listOf(
            GeoPoint(41.149578, -8.604901), GeoPoint(41.14961, -8.604919), GeoPoint(41.149623, -8.604961), GeoPoint(41.14961, -8.605003),
            GeoPoint(41.149578, -8.605021), GeoPoint(41.149546, -8.605003), GeoPoint(41.149533, -8.604961), GeoPoint(41.149546, -8.604919),
        ),
        "0fcdec2c" to listOf(
            GeoPoint(41.146077, -8.595948), GeoPoint(41.146109, -8.595965), GeoPoint(41.146122, -8.596007), GeoPoint(41.146109, -8.596049),
            GeoPoint(41.146077, -8.596067), GeoPoint(41.146045, -8.596049), GeoPoint(41.146032, -8.596007), GeoPoint(41.146045, -8.595965),
        ),
        "0e66c7e0" to listOf(
            GeoPoint(41.172801, -8.646859), GeoPoint(41.172833, -8.646876), GeoPoint(41.172846, -8.646918), GeoPoint(41.172833, -8.64696),
            GeoPoint(41.172801, -8.646978), GeoPoint(41.172769, -8.64696), GeoPoint(41.172755, -8.646918), GeoPoint(41.172769, -8.646876),
        ),
    ).map { (id, ring) ->
        CityRuleZone(
            id = "porto-parking-$id", authority = "Porto", timeZone = "Europe/Lisbon", kind = ScooterZoneKind.Parking,
            source = "https://echoboomer.pt/policia-municipal-porto-multou-trotinetes-mal-estacionadas", ring = ring,
        )
    }

    val catalog: ScooterCatalog = ScooterCatalog.Listed(
        cities = swissCities + listOf(berlin, rome, lyon, oslo, skien, astana, zapopan, almaty),
        areas = swissCities.flatMap { city -> swissProviders.map { it to city.bounds } } +
            listOf(Bolt, Dott, Lime, Voi).map { it to berlin.bounds } +
            listOf(Bird, Dott, Lime).map { it to rome.bounds } +
            listOf(Dott to lyon.bounds) +
            listOf(Bolt, Voi, Ryde).map { it to oslo.bounds } +
            listOf(Ryde to skien.bounds, Whoosh to astana.bounds, Whoosh to zapopan.bounds) +
            listOf(Bolt, Jet).map { it to almaty.bounds },
        bikeCities = listOf(paris, kladno.copy(pauses = emptyList())),
        bikeAreas = listOf(Dott, Voi).map { it to paris.bounds } + (Nextbike to kladno.bounds),
        // Skien's bikes are away with its scooters, and Berlin's, whose scooters run on, until April.
        bikeSeasons = listOf(
            kladno,
            skien.copy(feeds = emptyList()),
            berlin.copy(pauses = listOf(ScooterSeasonalPause(from = "11-01", until = "04-01", timeZone = "Europe/Berlin"))),
        ),
        curfews = listOf(
            RentalCurfew(
                city = "Oslo",
                timeZone = "Europe/Oslo",
                nights = listOf(RentalCurfew.Night(evenings = null, fromMinute = 23 * 60, untilMinute = 5 * 60)),
                areas = listOf(ring(oslo.bounds)),
            ),
        ),
        ruleZones = listOf(hongdaeRedRoad) + portoParking,
    )
}

private fun city(
    id: String,
    name: String,
    countryCode: String,
    latitude: Double,
    longitude: Double,
    bounds: GeoBounds,
    pauses: List<ScooterSeasonalPause> = emptyList(),
    feeds: List<ScooterCityFeed> = emptyList(),
) = ScooterCity(id, name, countryCode, GeoPoint(latitude, longitude), bounds, pauses, feeds)

/** The box as a ring of its corners. */
private fun ring(bounds: GeoBounds): List<GeoPoint> = listOf(
    GeoPoint(bounds.south, bounds.west), GeoPoint(bounds.south, bounds.east),
    GeoPoint(bounds.north, bounds.east), GeoPoint(bounds.north, bounds.west),
)
