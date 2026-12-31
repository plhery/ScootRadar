import CoreLocation
import Foundation
import SwiftUI
import UIKit
import XCTest
@testable import ScootRadar

final class ScooterModelsTests: XCTestCase {
    func testFrenchPonyScooterKeepsItsProviderEuroPricingAndRentalLink() throws {
        let data = Data(#"""
        {
          "provider": "pony",
          "lat": 47.4784,
          "lng": -0.5632,
          "battery": 75,
          "range_m": 32620,
          "vehicle_id": "pony_fr_angers:vehicle-1",
          "deep_link": null,
          "rental_uris": {
            "ios": "https://getapony.com/app/scan",
            "android": "https://getapony.com/app/scan",
            "web": null
          },
          "pricing": {
            "currency": "EUR",
            "unlock_fee_minor_units": 100,
            "minute_fee_minor_units": 26
          },
          "distance_m": null
        }
        """#.utf8)
        let scooter = try JSONDecoder().decode(ScooterVehiclePayload.self, from: data).model
        XCTAssertEqual(scooter.providerInfo, .pony)
        XCTAssertEqual(scooter.coordinate.latitude, 47.4784)
        XCTAssertEqual(scooter.coordinate.longitude, -0.5632)
        XCTAssertEqual(scooter.pricing?.currency, "EUR")
        XCTAssertEqual(scooter.pricing?.plusTax, false)
        XCTAssertEqual(scooter.rentalURL?.absoluteString, "https://getapony.com/app/scan")
    }

    func testAPriceTaxIsAddedToSaysSo() throws {
        // Veo in New York: USD 1 to unlock and USD 0.42 a minute, before sales tax.
        let data = Data(#"""
        {
          "provider": "lime", "lat": 40.7128, "lng": -74.006, "battery": 75, "range_m": null,
          "vehicle_id": "veo-1", "deep_link": null, "rental_uris": null, "distance_m": null,
          "pricing": { "currency": "USD", "unlock_fee_minor_units": 100, "minute_fee_minor_units": 42, "plus_tax": true }
        }
        """#.utf8)
        let pricing = try XCTUnwrap(JSONDecoder().decode(ScooterVehiclePayload.self, from: data).model.pricing)
        XCTAssertEqual(pricing, ScooterRidePricing(currency: "USD", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 42, plusTax: true))
        XCTAssertTrue(RidePriceEstimator.quote(pricing: pricing, durationMinutes: 10).plusTax)
    }

    func testAPriceCopiedFromAPriceListKeepsTheDayItWasChecked() throws {
        // Lime in Chicago publishes no price in its feed: USD 1 to unlock and USD 0.39 a minute on its site.
        func pricing(listedOn: String) throws -> ScooterRidePricing? {
            let data = Data("""
            {
              "provider": "lime", "lat": 41.88, "lng": -87.63, "battery": null, "range_m": null,
              "vehicle_id": "lime-1", "deep_link": null, "rental_uris": null, "distance_m": null,
              "pricing": { "currency": "USD", "unlock_fee_minor_units": 100, "minute_fee_minor_units": 39,
                           "plus_tax": true, "listed_on": "\(listedOn)" }
            }
            """.utf8)
            return try JSONDecoder().decode(ScooterVehiclePayload.self, from: data).model.pricing
        }
        XCTAssertEqual(
            try pricing(listedOn: "2026-10-18"),
            ScooterRidePricing(currency: "USD", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 39, plusTax: true, listedOn: "2026-10-18")
        )
        // A day it can't read is left out, and the price kept.
        XCTAssertNil(try pricing(listedOn: "soon")?.listedOn)
        XCTAssertEqual(try pricing(listedOn: "soon")?.minuteFeeMinorUnits, 39)
    }

    func testAMinuteFeeGivenAsARangeKeepsItsLowestAndSaysFrom() throws {
        // Lime in New York: USD 1 to unlock, then USD 0.45 to 0.50 a minute.
        let data = Data("""
        {
          "provider": "lime", "lat": 40.85, "lng": -73.87, "battery": null, "range_m": null,
          "vehicle_id": "lime-1", "deep_link": null, "rental_uris": null, "distance_m": null,
          "pricing": { "currency": "USD", "unlock_fee_minor_units": 100, "minute_fee_minor_units": 45,
                       "minute_fee_from": true, "plus_tax": true, "listed_on": "2026-10-18" }
        }
        """.utf8)
        let pricing = try XCTUnwrap(try JSONDecoder().decode(ScooterVehiclePayload.self, from: data).model.pricing)
        XCTAssertTrue(pricing.minuteFeeFrom)
        XCTAssertEqual(pricing.minuteFeeMinorUnits, 45)
        let quote = RidePriceEstimator.quote(pricing: pricing, durationMinutes: 10)
        XCTAssertEqual(quote.totalMinorUnits, 550)
        XCTAssertTrue(quote.minuteFeeFrom)
        XCTAssertFalse(RidePriceEstimator.quote(
            pricing: ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 35),
            durationMinutes: 10
        ).minuteFeeFrom)
    }

    func testDecodingAndStableProviderIdentity() throws {
        let data = Data(#"""
        {
          "vehicles": [{
            "provider": "lime",
            "lat": 47.3769,
            "lng": 8.5417,
            "battery": 82,
            "range_m": 12345,
            "vehicle_id": "abc-123",
            "deep_link": "https://lime.bike/vehicle/abc-123",
            "rental_uris": {
              "ios": "limebike://vehicle/abc-123",
              "android": "https://lime.bike/vehicle/abc-123?platform=android",
              "web": "https://lime.bike/vehicle/abc-123"
            },
            "pricing": {
              "currency": "CHF",
              "unlock_fee_minor_units": 100,
              "minute_fee_minor_units": 42
            },
            "distance_m": 250.5
          }],
          "clusters": [],
          "providers": {"lime": 1},
          "meta": {
            "partial": false,
            "stale": false,
            "failedSources": [],
            "sources": {"national": "fresh", "hopp": "fresh"},
            "generatedAt": "2026-08-05T12:00:00.000Z",
            "truncated": false,
            "totalVehicles": 1,
            "mode": "vehicles",
            "zoom": null
          }
        }
        """#.utf8)

        let response = try JSONDecoder().decode(ScooterAPIResponsePayload.self, from: data).model
        let scooter = try XCTUnwrap(response.vehicles.first)

        XCTAssertEqual(scooter.id, "lime:abc-123")
        XCTAssertEqual(scooter.providerInfo, .lime)
        XCTAssertEqual(scooter.battery, 82)
        XCTAssertEqual(scooter.rangeMeters, 12_345)
        XCTAssertEqual(scooter.deepLink, "https://lime.bike/vehicle/abc-123")
        XCTAssertEqual(scooter.rentalURL?.absoluteString, "limebike://vehicle/abc-123")
        XCTAssertEqual(
            scooter.pricing,
            ScooterRidePricing(
                currency: "CHF",
                unlockFeeMinorUnits: 100,
                minuteFeeMinorUnits: 42
            )
        )
    }

    func testScootersLastSeenDecodeAsTheOthersApart() throws {
        let data = Data(#"""
        {
          "vehicles": [],
          "clusters": [],
          "lastSeen": {
            "vehicles": [{"provider": "lime", "lat": 47.3769, "lng": 8.5417, "battery": 64, "vehicle_id": "seen-1"}],
            "clusters": [{"id": "seen:13:4290:2868", "lat": 47.38, "lng": 8.54, "count": 9, "providers": {"lime": 9}}],
            "providers": {
              "lime": {"seenAt": "2026-10-25T09:40:00.000Z", "updating": true},
              "bird": {"seenAt": "2026-10-25T09:55:00Z", "updating": false},
              "an-app-unknown-here": {"seenAt": "2026-10-25T09:50:00Z", "updating": true}
            }
          },
          "providers": {},
          "meta": {
            "partial": false, "stale": false, "failedSources": [], "sources": {},
            "generatedAt": "2026-10-25T10:02:00.000Z", "refreshing": true, "lastSeenAt": "2026-10-25T09:40:00.000Z",
            "truncated": false, "totalVehicles": 0, "mode": "clusters", "zoom": 13
          }
        }
        """#.utf8)

        let response = try JSONDecoder().decode(ScooterAPIResponsePayload.self, from: data).model

        XCTAssertTrue(response.vehicles.isEmpty)
        XCTAssertTrue(response.clusters.isEmpty)
        XCTAssertEqual(response.lastSeenVehicles.map(\.id), ["lime:seen-1"])
        XCTAssertEqual(response.lastSeenVehicles.first?.battery, 64)
        XCTAssertEqual(response.lastSeenClusters.map(\.id), ["seen:13:4290:2868"])
        XCTAssertEqual(response.meta?.lastSeenAt, "2026-10-25T09:40:00.000Z")
        // Each app's, on this device's clock; an app this build does not know is left out.
        let iso = ISO8601DateFormatter()
        let limeSeen = try XCTUnwrap(iso.date(from: "2026-10-25T09:40:00Z"))
        let birdSeen = try XCTUnwrap(iso.date(from: "2026-10-25T09:55:00Z"))
        XCTAssertEqual(response.lastSeenStatuses(), [
            .lime: ScooterLastSeenStatus(seenAt: limeSeen, updating: true),
            .bird: ScooterLastSeenStatus(seenAt: birdSeen, updating: false)
        ])
        var ahead = response
        ahead.clockOffset = 120
        XCTAssertEqual(ahead.lastSeenStatuses()[.lime], ScooterLastSeenStatus(seenAt: limeSeen.addingTimeInterval(120), updating: true))
        // Never later than the answer came.
        let received = limeSeen.addingTimeInterval(60)
        XCTAssertEqual(ahead.lastSeenStatuses(receivedAt: received)[.bird]?.seenAt, received)

        // Without them, as from a server that sends none.
        let plain = try JSONDecoder().decode(ScooterAPIResponsePayload.self, from: Data(#"""
        {"vehicles": [], "clusters": [], "providers": {}, "meta": {"partial": false, "stale": false,
         "failedSources": [], "sources": {}, "generatedAt": "2026-10-25T10:02:00.000Z",
         "truncated": false, "totalVehicles": 0, "mode": "vehicles"}}
        """#.utf8)).model
        XCTAssertTrue(plain.lastSeenVehicles.isEmpty)
        XCTAssertTrue(plain.lastSeenClusters.isEmpty)
        XCTAssertNil(plain.meta?.lastSeenAt)
        XCTAssertEqual(plain.lastSeenStatuses(), [:])
    }

    func testAServerThatDoesNotSayEachAppsGivesEveryFadedAppTheOldestTimeAndItsRefresh() throws {
        let seenAt = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-10-25T09:40:00Z"))
        func response(refreshing: Bool, lastSeenAt: String? = "2026-10-25T09:40:00.000Z") throws -> ScooterResponse {
            ScooterResponse(
                vehicles: [],
                lastSeenVehicles: [try makeScooter(provider: "lime", latitude: 47.37, longitude: 8.54, vehicleID: "seen")],
                lastSeenClusters: [ScooterCluster(id: "seen:13:4290:2868", latitude: 47.38, longitude: 8.54,
                    count: 9, providers: ["bird": 6, "voi": 3, "an-app-unknown-here": 1])],
                meta: ScooterResponseMetadata(partial: false, failedSources: [], refreshing: refreshing,
                    lastSeenAt: lastSeenAt),
                clockOffset: -30
            )
        }

        let refreshing = try response(refreshing: true).lastSeenStatuses()
        XCTAssertEqual(Set(refreshing.keys), [.lime, .bird, .voi])
        XCTAssertTrue(refreshing.values.allSatisfy { $0 == ScooterLastSeenStatus(seenAt: seenAt.addingTimeInterval(-30), updating: true) })
        XCTAssertTrue(try response(refreshing: false).lastSeenStatuses().values.allSatisfy { !$0.updating })
        XCTAssertEqual(try response(refreshing: true, lastSeenAt: nil).lastSeenStatuses(), [:])
    }

    func testCoordinateIdentityIsUsedWhenVehicleIDIsMissing() throws {
        let scooter = try makeScooter(provider: "bird", latitude: 47.1, longitude: 8.2, vehicleID: nil)
        XCTAssertEqual(scooter.id, "bird:47.1:8.2")
    }

    func testVehiclePricingIsOptionalAndMalformedPricingIsDiscarded() throws {
        let missingPricingData = Data(#"""
        {
          "provider": "bird",
          "lat": 47.1,
          "lng": 8.2,
          "battery": null,
          "range_m": null,
          "vehicle_id": "without-pricing",
          "deep_link": null,
          "distance_m": null
        }
        """#.utf8)
        let malformedPricingData = Data(#"""
        {
          "provider": "lime",
          "lat": 47.1,
          "lng": 8.2,
          "battery": null,
          "range_m": null,
          "vehicle_id": "bad-pricing",
          "deep_link": null,
          "pricing": {
            "currency": "CHF",
            "unlock_fee_minor_units": -1,
            "minute_fee_minor_units": 42
          },
          "distance_m": null
        }
        """#.utf8)

        let missingPricing = try JSONDecoder()
            .decode(ScooterVehiclePayload.self, from: missingPricingData)
            .model
        let malformedPricing = try JSONDecoder()
            .decode(ScooterVehiclePayload.self, from: malformedPricingData)
            .model

        XCTAssertNil(missingPricing.pricing)
        XCTAssertNil(malformedPricing.pricing)
    }

    func testDistanceUsesCoordinatesRatherThanServerDistance() throws {
        let scooter = try makeScooter(
            provider: "bolt",
            latitude: 47.3779,
            longitude: 8.5417,
            vehicleID: "nearby",
            serverDistance: 50_000
        )

        let distance = scooter.distance(from: GeoPoint(latitude: 47.3769, longitude: 8.5417))

        XCTAssertEqual(distance, 111.2, accuracy: 1.5)
        XCTAssertEqual(
            scooter.formattedDistance(from: GeoPoint(latitude: 47.3769, longitude: 8.5417)),
            Scooter.formattedLength(meters: distance)
        )
        XCTAssertEqual(
            plainSpaces(Scooter.formattedLength(meters: distance, locale: Locale(identifier: "en_CH"))),
            "\(Int(distance.rounded())) m"
        )
    }

    func testRangeFormattingOnlyExistsWhenRangeIsProvided() throws {
        XCTAssertNotNil(try makeScooter(rangeMeters: 1_500).formattedRange)
        XCTAssertNil(try makeScooter(rangeMeters: nil).formattedRange)
    }

    /// The same scooter reads the same on the web and here: whole metres below a
    /// kilometre, then kilometres with at most one decimal. No rounding to 50 m.
    func testLengthsAreWrittenAsOnTheWeb() throws {
        let swiss = Locale(identifier: "en_CH")
        let expectations = [
            (51, "51 m"), (320, "320 m"), (337, "337 m"), (951, "951 m"),
            (1_000, "1 km"), (1_250, "1.3 km"), (1_449, "1.4 km"),
            (12_400, "12.4 km"), (24_000, "24 km")
        ]
        for (meters, text) in expectations {
            let length = Scooter.formattedLength(meters: Double(meters), locale: swiss)
            XCTAssertEqual(plainSpaces(length), text, "\(meters) m")
            // A line never breaks between the number and its unit.
            XCTAssertFalse(length.contains(" "), length)
        }
        let range = try XCTUnwrap(makeScooter(rangeMeters: 1_250).formattedRange)
        XCTAssertEqual(range, Scooter.formattedLength(meters: 1_250))
    }

    /// Feet or yards under half a mile and miles from there where the region
    /// measures in miles, rounded as iOS rounds lengths on roads; the web's
    /// src/lib/walking.test.ts expects the same.
    func testLengthsAreInMilesWhereTheRegionMeasuresInMiles() {
        let american = Locale(identifier: "en_US")
        let british = Locale(identifier: "en_GB")
        let expectations: [(Double, String, String)] = [
            (2, "7 ft", "2 yd"), (12, "40 ft", "10 yd"), (80, "250 ft", "90 yd"),
            (100, "350 ft", "100 yd"), (300, "1,000 ft", "350 yd"), (800, "2,600 ft", "850 yd"),
            (805, "0.5 mi", "0.5 mi"), (1_000, "0.62 mi", "0.62 mi"), (3_000, "1.9 mi", "1.9 mi"),
            (14_000, "8.7 mi", "8.7 mi"), (61_000, "38 mi", "38 mi")
        ]
        for (meters, us, uk) in expectations {
            XCTAssertEqual(plainSpaces(Scooter.formattedLength(meters: meters, locale: american)), us, "\(meters) m")
            XCTAssertEqual(plainSpaces(Scooter.formattedLength(meters: meters, locale: british)), uk, "\(meters) m")
        }
        let parts = Scooter.lengthParts(meters: 300, locale: american)
        XCTAssertEqual(parts.value, "1,000")
        XCTAssertEqual(parts.unit, "ft")
        XCTAssertFalse(Scooter.formattedLength(meters: 300, locale: american).contains(" "))
        // French puts a narrow no-break space before the unit; the figure still splits from it.
        for (meters, value, unit) in [(300.0, "300", "m"), (1_300, "1,3", "km"), (61_000, "61", "km")] {
            let french = Scooter.lengthParts(meters: meters, locale: Locale(identifier: "fr_FR"))
            XCTAssertEqual(french.value, value, "\(meters) m")
            XCTAssertEqual(french.unit, unit, "\(meters) m")
        }
    }

    func testTheMapShowsItsScaleWhereTheRegionMeasuresInMiles() {
        let american = Locale(identifier: "en_US")
        let british = Locale(identifier: "en_GB")
        let swiss = Locale(identifier: "de_CH")
        XCTAssertTrue(ScooterMapScalePolicy.showsScale(locale: american, iPhone: american))
        XCTAssertTrue(ScooterMapScalePolicy.showsScale(locale: british, iPhone: british))
        XCTAssertFalse(ScooterMapScalePolicy.showsScale(locale: Locale(identifier: "en_CH"), iPhone: swiss))
        XCTAssertFalse(ScooterMapScalePolicy.showsScale(locale: Locale(identifier: "fr_CA"), iPhone: Locale(identifier: "fr_CA")))
        XCTAssertFalse(ScooterMapScalePolicy.showsScale(locale: Locale(identifier: "es_MX"), iPhone: Locale(identifier: "es_MX")))
        // MapKit draws its scale in the iPhone's own units, whatever the app's: miles chosen in
        // Settings show it only where the iPhone measures in miles too, and kilometres hide it.
        XCTAssertFalse(ScooterMapScalePolicy.showsScale(locale: ScooterUnits.imperial.applied(to: swiss), iPhone: swiss))
        XCTAssertTrue(ScooterMapScalePolicy.showsScale(locale: ScooterUnits.imperial.applied(to: swiss), iPhone: american))
        XCTAssertFalse(ScooterMapScalePolicy.showsScale(locale: ScooterUnits.metric.applied(to: american), iPhone: american))
        XCTAssertTrue(ScooterMapScalePolicy.showsScale(locale: ScooterUnits.automatic.applied(to: british), iPhone: british))
    }

    func testTheHeadingIsTakenFromTheTopOfTheScreenAsItShows() {
        XCTAssertEqual(ScooterHeadingPolicy.deviceOrientation(for: .portrait), .portrait)
        XCTAssertEqual(ScooterHeadingPolicy.deviceOrientation(for: .portraitUpsideDown), .portraitUpsideDown)
        // A screen turned left shows on a device turned right.
        XCTAssertEqual(ScooterHeadingPolicy.deviceOrientation(for: .landscapeLeft), .landscapeRight)
        XCTAssertEqual(ScooterHeadingPolicy.deviceOrientation(for: .landscapeRight), .landscapeLeft)
        XCTAssertEqual(ScooterHeadingPolicy.deviceOrientation(for: .unknown), .portrait)
    }

    private func plainSpaces(_ text: String) -> String {
        text.replacingOccurrences(of: "\u{00A0}", with: " ").replacingOccurrences(of: "\u{202F}", with: " ")
    }

    func testMapZoomRoundsUpAtTheServerClusteringBoundary() {
        XCTAssertEqual(ScooterClusteringPolicy.apiZoom(for: 15), 15)
        XCTAssertEqual(ScooterClusteringPolicy.apiZoom(for: 15.01), 16)
        XCTAssertEqual(ScooterClusteringPolicy.apiZoom(for: 1e300), 22)
        XCTAssertEqual(ScooterClusteringPolicy.apiZoom(for: -1e300), 0)
        // Infinity is clamped as any zoom past 22 or below 0 is, as Android's is (bc1175ab); NaN alone is 0.
        XCTAssertEqual(ScooterClusteringPolicy.apiZoom(for: .infinity), 22)
        XCTAssertEqual(ScooterClusteringPolicy.apiZoom(for: -.infinity), 0)
        XCTAssertEqual(ScooterClusteringPolicy.apiZoom(for: .nan), 0)
        XCTAssertTrue(ScooterClusteringPolicy.representationsMatch(16, 18))
        XCTAssertFalse(ScooterClusteringPolicy.representationsMatch(14, 15))
    }

    func testRentalLinkPolicyUsesTheIOSLinkAndNeverTheAndroidLink() {
        let rentalURIs = ScooterRentalURIs(
            ios: "https://go.ridedott.com/vehicles/1?platform=ios",
            android: "https://go.ridedott.com/vehicles/1?platform=android",
            web: nil
        )

        let url = ScooterRentalLinkPolicy.rentalURL(
            provider: "dott",
            rentalURIs: rentalURIs,
            legacyLink: nil
        )

        XCTAssertEqual(
            url?.absoluteString,
            "https://go.ridedott.com/vehicles/1?platform=ios"
        )
        XCTAssertFalse(url?.absoluteString.contains("platform=android") == true)
    }

    func testRentalLinkPolicyRejectsUnsafeAndCrossProviderURLs() {
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(
            provider: "lime",
            value: "javascript:alert(1)"
        ))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(
            provider: "lime",
            value: "bolt://action/rent"
        ))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(
            provider: "hopp",
            value: "https://app.hopp.bike.example.com/launch/1"
        ))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(
            provider: "hopp",
            value: "https://user@app.hopp.bike/launch/1"
        ))
    }

    func testRentalLinkPolicyNeverOpensBirdsChargerSignUp() {
        // Bird's and Spin's feeds give it as their app's address, in Europe and North America alike.
        for provider in ["bird", "spin"] {
            for link in ["bird://charger-onboarding", "bird://Charger-Onboarding?source=gbfs"] {
                XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: provider, value: link), "\(provider) \(link)")
            }
        }
        XCTAssertEqual(
            ScooterRentalLinkPolicy.safeURL(provider: "bird", value: "bird://scooter/ABC123")?.absoluteString,
            "bird://scooter/ABC123"
        )
    }

    func testRentalLinkPolicyKeepsTheNorthAmericanProvidersLinksOnTheirOwnHosts() {
        let hopp = "bolt-hopp://action/rentalsSelectVehicleByRotatedUuid?rotated_uuid=8d8f81ed"
        XCTAssertEqual(ScooterRentalLinkPolicy.safeURL(provider: "bolt_hopp", value: hopp)?.absoluteString, hopp)
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "bolt", value: hopp))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "hopp", value: hopp))
        let veo = "https://gmjc.adj.st/?adj_t=5vyf0nr&number=10103344"
        XCTAssertEqual(ScooterRentalLinkPolicy.safeURL(provider: "veo", value: veo)?.absoluteString, veo)
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "voi", value: veo))
        let lyft = "https://chi.lft.to/lastmile_qr_scan"
        XCTAssertEqual(ScooterRentalLinkPolicy.safeURL(provider: "lyft", value: lyft)?.absoluteString, lyft)
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "spin", value: lyft))
    }

    func testRentalLinkPolicyKeepsSAHAMsLinkToTheNumberOnTheScooter() {
        let saham = "https://ride-saham.app.link/0131"
        XCTAssertEqual(ScooterRentalLinkPolicy.safeURL(provider: "saham", value: saham)?.absoluteString, saham)
        // The other operators on ATOM Mobility don't take SAHAM's links, nor SAHAM theirs.
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "hoppy", value: saham))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "saham", value: "https://ride-hoppy.app.link/600332"))
    }

    func testRentalLinkPolicyKeepsTheNewZealandProvidersLinksOnTheirOwnHosts() {
        let flamingo = "https://ride.flamingoscooters.com/vehicle/8bee7d68e6cd88526d26554ab337e57d89cc0ea5316f5c71802205230b2ebcee"
        let urls = ScooterRentalLinkPolicy.rentalURLs(
            provider: "flamingo",
            rentalURIs: ScooterRentalURIs(ios: flamingo, android: "https://ride.flamingoscooters.com/v/8bee7d68", web: nil),
            legacyLink: nil
        )
        XCTAssertEqual(urls.map(\.absoluteString), [flamingo])
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "flamingo", value: "https://ride.flamingoscooters.com.example.com/vehicle/1"))
        let jolt = "https://joltscooters.co.nz/vehicle/79f33e40-ee98-4909-b815-d3e35795bd5d"
        XCTAssertEqual(ScooterRentalLinkPolicy.safeURL(provider: "jolt", value: jolt)?.absoluteString, jolt)
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "flamingo", value: jolt))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "jolt", value: flamingo))
    }

    @MainActor
    func testOpeningARentalFallsBackToTheWebPageWhenTheProvidersAppIsMissing() async {
        let scooter = Scooter(
            provider: "lime",
            latitude: 47.3769,
            longitude: 8.5417,
            battery: 82,
            rangeMeters: nil,
            vehicleID: "abc-123",
            deepLink: "https://lime.bike/vehicle/abc-123",
            rentalURIs: ScooterRentalURIs(
                ios: "limebike://vehicle/abc-123",
                android: "https://lime.bike/vehicle/abc-123?platform=android",
                web: "https://lime.bike/vehicle/abc-123"
            ),
            distanceMeters: nil
        )
        XCTAssertEqual(scooter.rentalURLs.map(\.absoluteString), [
            "limebike://vehicle/abc-123",
            "https://lime.bike/vehicle/abc-123"
        ])

        // Without Lime on the iPhone nothing handles its scheme: the web page opens instead.
        var tried: [String] = []
        let opened = await scooter.openRental { url, appOnly in
            tried.append("\(url.absoluteString) \(appOnly)")
            return url.scheme == "https"
        }
        XCTAssertEqual(tried, ["limebike://vehicle/abc-123 false", "https://lime.bike/vehicle/abc-123 false"])
        XCTAssertEqual(opened, .link(URL(string: "https://lime.bike/vehicle/abc-123")!))

        // With the app installed, its link is the only one tried.
        tried = []
        let app = await scooter.openRental { url, _ in
            tried.append(url.absoluteString)
            return true
        }
        XCTAssertEqual(tried, ["limebike://vehicle/abc-123"])
        XCTAssertEqual(app, .link(URL(string: "limebike://vehicle/abc-123")!))

        // When nothing opens, not even Lime's app or its App Store page, nothing is reported as opened.
        tried = []
        let nothing = await scooter.openRental { url, _ in
            tried.append(url.absoluteString)
            return false
        }
        XCTAssertNil(nothing)
        XCTAssertEqual(tried, [
            "limebike://vehicle/abc-123",
            "https://lime.bike/vehicle/abc-123",
            "https://lime.bike/",
            "https://apps.apple.com/app/id1199780189"
        ])
    }

    @MainActor
    func testOpeningARentalFallsBackToTheOperatorsStorePageWhenNoLinkOpens() async {
        // Bolt's feed gives only links in Bolt's own scheme, which nothing opens without Bolt's app.
        let link = "bolt://action/rentalsSelectVehicleByRotatedUuid?rotated_uuid=1"
        let scooter = Scooter(
            provider: "bolt",
            latitude: 47.3769,
            longitude: 8.5417,
            battery: 70,
            rangeMeters: nil,
            vehicleID: "bolt-1",
            deepLink: link,
            rentalURIs: ScooterRentalURIs(ios: link, android: link, web: nil),
            distanceMeters: nil
        )
        XCTAssertEqual(scooter.rentalURLs.map(\.absoluteString), [link])
        XCTAssertNil(scooter.operatorApp, "The card says rental_open without result app")

        // Without the app, Bolt's universal link opens nothing either: its App Store page opens.
        var tried: [String] = []
        let store = await scooter.openRental { url, appOnly in
            tried.append("\(url.absoluteString) \(appOnly)")
            return url.host == "apps.apple.com"
        }
        XCTAssertEqual(tried, [
            "\(link) false",
            "https://bolt.sng.link/Epy3j/o9sr true",
            "https://apps.apple.com/app/id675033630 false"
        ])
        XCTAssertEqual(store, .store(URL(string: "https://apps.apple.com/app/id675033630")!))

        // An operator the catalog gives no app has nothing to fall back on.
        let hopp = Scooter(
            provider: "bolt_hopp",
            latitude: 47.3769,
            longitude: 8.5417,
            battery: 70,
            rangeMeters: nil,
            vehicleID: "hopp-1",
            deepLink: nil,
            rentalURIs: ScooterRentalURIs(ios: "bolt-hopp://vehicle/1", android: nil, web: nil),
            distanceMeters: nil
        )
        XCTAssertNil(hopp.providerInfo?.app)
        tried = []
        let nothing = await hopp.openRental { url, _ in
            tried.append(url.absoluteString)
            return url.scheme == "https"
        }
        XCTAssertNil(nothing)
        XCTAssertEqual(tried, ["bolt-hopp://vehicle/1"])
    }

    func testOpensTheOperatorsAppOrItsStorePageWhereTheFeedLinksNoScooter() async {
        func scooter(_ provider: String, rentalURIs: ScooterRentalURIs? = nil) -> Scooter {
            Scooter(
                provider: provider,
                latitude: 40.7128,
                longitude: -74.006,
                battery: 64,
                rangeMeters: nil,
                vehicleID: "\(provider)-1",
                deepLink: nil,
                rentalURIs: rentalURIs,
                distanceMeters: nil
            )
        }
        let lime = scooter("lime")
        XCTAssertEqual(lime.operatorApp?.link.absoluteString, "https://lime.bike/")
        XCTAssertEqual(scooter("bird").operatorApp?.appStore.absoluteString, "https://apps.apple.com/app/id1260842311")
        XCTAssertEqual(scooter("publibike").operatorApp?.link.absoluteString, "https://app.publibike.ch/")
        XCTAssertEqual(scooter("spin").operatorApp?.link.absoluteString, "https://www.spin.app/")
        XCTAssertEqual(scooter("spin").operatorApp?.appStore.absoluteString, "https://apps.apple.com/app/id1241808993")
        // Voi's, Dott's and Bolt's rider maps link no scooter: Voi's link is the one its feeds give
        // every scooter, Bolt's the store link its feeds publish.
        XCTAssertEqual(
            scooter("voi").operatorApp?.link.absoluteString,
            "https://lqfa.adj.st/closest_vehicle?adj_t=b2hnabv&adj_deep_link=voiapp%3A%2F%2Fnearest"
        )
        XCTAssertEqual(scooter("dott").operatorApp?.link.absoluteString, "https://v.ridedott.com/")
        XCTAssertEqual(scooter("bolt").operatorApp?.link.absoluteString, "https://bolt.sng.link/Epy3j/o9sr")
        XCTAssertEqual(scooter("voi").operatorApp?.appStore.absoluteString, "https://apps.apple.com/app/id1395921017")
        XCTAssertEqual(scooter("dott").operatorApp?.appStore.absoluteString, "https://apps.apple.com/app/id1440301673")
        XCTAssertEqual(scooter("bolt").operatorApp?.appStore.absoluteString, "https://apps.apple.com/app/id675033630")

        // With Lime installed, its universal link opens it; only an app may take that link.
        var tried: [String] = []
        let opened = await lime.openRental { url, appOnly in
            tried.append("\(url.absoluteString) \(appOnly)")
            return true
        }
        XCTAssertEqual(tried, ["https://lime.bike/ true"])
        XCTAssertEqual(opened, .app(URL(string: "https://lime.bike/")!))

        // Without it, the App Store page opens instead.
        tried = []
        let store = await lime.openRental { url, appOnly in
            tried.append("\(url.absoluteString) \(appOnly)")
            return !appOnly
        }
        XCTAssertEqual(tried, ["https://lime.bike/ true", "https://apps.apple.com/app/id1199780189 false"])
        XCTAssertEqual(store, .store(URL(string: "https://apps.apple.com/app/id1199780189")!))

        // A scooter its feed links keeps that link, and other operators have no app to fall back on.
        let linked = scooter("lime", rentalURIs: ScooterRentalURIs(ios: "https://lime.bike/vehicle/1", android: nil, web: nil))
        XCTAssertNil(linked.operatorApp)
        XCTAssertNil(scooter("hopp").operatorApp)
    }

    func testRideEstimateDurationPolicyAcceptsOnlyMenuDurations() {
        XCTAssertEqual(RideEstimateDuration.allowedMinutes, [5, 10, 15, 20, 30])
        XCTAssertEqual(RideEstimateDuration.defaultMinutes, 10)

        for duration in RideEstimateDuration.allowedMinutes {
            XCTAssertEqual(RideEstimateDuration.normalized(duration), duration)
        }
        XCTAssertEqual(RideEstimateDuration.normalized(0), 10)
        XCTAssertEqual(RideEstimateDuration.normalized(12), 10)
        XCTAssertEqual(RideEstimateDuration.normalized(-5), 10)
    }

    func testRidePriceEstimateUsesExactMinorUnitArithmetic() {
        let quote = RidePriceEstimator.quote(
            pricing: ScooterRidePricing(
                currency: "CHF",
                unlockFeeMinorUnits: 95,
                minuteFeeMinorUnits: 41
            ),
            durationMinutes: 30
        )

        XCTAssertEqual(quote.currency, "CHF")
        XCTAssertEqual(quote.durationMinutes, 30)
        XCTAssertEqual(quote.grossMinorUnits, 1_325)
        XCTAssertEqual(quote.totalMinorUnits, 1_325)
        XCTAssertEqual(quote.chargedUnlockFeeMinorUnits, 95)
        XCTAssertEqual(quote.billedMinutes, 30)
        XCTAssertEqual(quote.freeMinutesApplied, 0)
        XCTAssertFalse(quote.passApplied)
    }

    func testActivePassCanRemoveOnlyTheUnlockFee() {
        let quote = RidePriceEstimator.quote(
            pricing: standardPricing,
            durationMinutes: 10,
            pass: ProviderRidePass(enabled: true, freeUnlock: true)
        )

        XCTAssertEqual(quote.grossMinorUnits, 520)
        XCTAssertEqual(quote.totalMinorUnits, 420)
        XCTAssertEqual(quote.chargedUnlockFeeMinorUnits, 0)
        XCTAssertEqual(quote.billedMinutes, 10)
        XCTAssertEqual(quote.freeMinutesApplied, 0)
        XCTAssertTrue(quote.passApplied)
    }

    func testActivePassSubtractsFreeMinutesWithoutGoingBelowZero() {
        let partialQuote = RidePriceEstimator.quote(
            pricing: standardPricing,
            durationMinutes: 10,
            pass: ProviderRidePass(enabled: true, freeMinutes: 4)
        )
        let fullyCoveredQuote = RidePriceEstimator.quote(
            pricing: standardPricing,
            durationMinutes: 10,
            pass: ProviderRidePass(enabled: true, freeUnlock: true, freeMinutes: 30)
        )

        XCTAssertEqual(partialQuote.totalMinorUnits, 352)
        XCTAssertEqual(partialQuote.chargedUnlockFeeMinorUnits, 100)
        XCTAssertEqual(partialQuote.billedMinutes, 6)
        XCTAssertEqual(partialQuote.freeMinutesApplied, 4)
        XCTAssertTrue(partialQuote.passApplied)
        XCTAssertEqual(fullyCoveredQuote.totalMinorUnits, 0)
        XCTAssertEqual(fullyCoveredQuote.chargedUnlockFeeMinorUnits, 0)
        XCTAssertEqual(fullyCoveredQuote.billedMinutes, 0)
        XCTAssertEqual(fullyCoveredQuote.freeMinutesApplied, 10)
        XCTAssertTrue(fullyCoveredQuote.passApplied)
    }

    func testDisabledPassDoesNotAffectEstimate() {
        let quote = RidePriceEstimator.quote(
            pricing: standardPricing,
            durationMinutes: 10,
            pass: ProviderRidePass(
                enabled: false,
                freeUnlock: true,
                freeMinutes: 10
            )
        )

        XCTAssertEqual(quote.totalMinorUnits, 520)
        XCTAssertEqual(quote.billedMinutes, 10)
        XCTAssertFalse(quote.passApplied)
    }

    func testPassExpiryIncludesTheWholeLocalExpiryDay() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "Europe/Zurich"))
        let expiryDate = try XCTUnwrap(calendar.date(from: DateComponents(
            year: 2026,
            month: 8,
            day: 30,
            hour: 8
        )))
        let pass = ProviderRidePass(
            enabled: true,
            freeUnlock: true,
            freeMinutes: 10,
            expiryDate: expiryDate
        )
        let finalMinute = try XCTUnwrap(calendar.date(from: DateComponents(
            year: 2026,
            month: 8,
            day: 30,
            hour: 23,
            minute: 59
        )))
        let nextDay = try XCTUnwrap(calendar.date(from: DateComponents(
            year: 2026,
            month: 8,
            day: 31
        )))

        XCTAssertTrue(pass.isActive(on: finalMinute, calendar: calendar))
        XCTAssertFalse(pass.isActive(on: nextDay, calendar: calendar))
        XCTAssertEqual(
            RidePriceEstimator.quote(
                pricing: standardPricing,
                durationMinutes: 10,
                pass: pass,
                now: finalMinute,
                calendar: calendar
            ).totalMinorUnits,
            0
        )
        XCTAssertEqual(
            RidePriceEstimator.quote(
                pricing: standardPricing,
                durationMinutes: 10,
                pass: pass,
                now: nextDay,
                calendar: calendar
            ).totalMinorUnits,
            520
        )
    }

    func testEnabledPassWithoutExpiryDoesNotExpire() {
        let pass = ProviderRidePass(enabled: true, freeMinutes: 5)
        XCTAssertTrue(pass.isActive(on: .distantFuture))
    }

    func testPassInitializerClampsNegativeFreeMinutes() {
        let pass = ProviderRidePass(enabled: true, freeMinutes: -12)
        let quote = RidePriceEstimator.quote(
            pricing: standardPricing,
            durationMinutes: 10,
            pass: pass
        )

        XCTAssertEqual(pass.freeMinutes, 0)
        XCTAssertEqual(quote.totalMinorUnits, 520)
        XCTAssertFalse(quote.passApplied)
    }

    func testProviderRidePassCodableRoundTripPreservesExpiry() throws {
        let expiryDate = Date(timeIntervalSince1970: 1_788_044_400)
        let pass = ProviderRidePass(
            enabled: true,
            freeUnlock: true,
            freeMinutes: 25,
            expiryDate: expiryDate
        )

        let data = try JSONEncoder().encode(pass)
        let decoded = try JSONDecoder().decode(ProviderRidePass.self, from: data)

        XCTAssertEqual(decoded, pass)
    }

    func testRidePriceEstimateSaturatesInsteadOfOverflowing() {
        let quote = RidePriceEstimator.quote(
            pricing: ScooterRidePricing(
                currency: "CHF",
                unlockFeeMinorUnits: Int.max,
                minuteFeeMinorUnits: Int.max
            ),
            durationMinutes: 30
        )

        XCTAssertEqual(quote.grossMinorUnits, Int.max)
        XCTAssertEqual(quote.totalMinorUnits, Int.max)
        XCTAssertFalse(quote.passApplied)
    }

    private var standardPricing: ScooterRidePricing {
        ScooterRidePricing(
            currency: "CHF",
            unlockFeeMinorUnits: 100,
            minuteFeeMinorUnits: 42
        )
    }

    private func makeScooter(
        provider: String = "lime",
        latitude: Double = 47.3769,
        longitude: Double = 8.5417,
        rangeMeters: Int? = 1_000,
        vehicleID: String? = "vehicle",
        serverDistance: Double = 100
    ) throws -> Scooter {
        Scooter(
            provider: provider,
            latitude: latitude,
            longitude: longitude,
            battery: 75,
            rangeMeters: rangeMeters,
            vehicleID: vehicleID,
            deepLink: nil,
            rentalURIs: nil,
            distanceMeters: serverDistance
        )
    }
}

// Freshness, provider health and the dock.
extension ScooterModelsTests {
    func testBatteryLevelIsGoodFromFiftyLowFromTwentyAndCriticalBelow() throws {
        let levels: [(Int, ScooterBatteryLevel)] = [
            (100, .good), (50, .good), (49, .low), (20, .low), (19, .critical), (0, .critical)
        ]
        for (percent, level) in levels {
            XCTAssertEqual(ScooterBatteryLevel(percent: percent), level, "\(percent)%")
        }

        XCTAssertEqual(try makeScooter().batteryLevel, .good)
        let unknown = Scooter(provider: "lime", latitude: 47.3769, longitude: 8.5417, battery: nil,
            rangeMeters: nil, vehicleID: "unknown", deepLink: nil, rentalURIs: nil, distanceMeters: nil)
        XCTAssertNil(unknown.batteryLevel)
    }

    func testRefreshIsDueAfterTheIntervalOrFiveSecondsBeforeExpiry() {
        let loaded = Date(timeIntervalSince1970: 1_790_000_000)

        // A normal response: the interval comes first.
        XCTAssertEqual(
            ScooterRefreshPolicy.standard.refreshDue(
                lastSuccess: loaded, refreshAfter: 60, expiresAt: loaded.addingTimeInterval(300)
            ),
            loaded.addingTimeInterval(60)
        )
        // A healthy response can arrive with seconds left: refresh before it expires.
        XCTAssertEqual(
            ScooterRefreshPolicy.standard.refreshDue(
                lastSuccess: loaded, refreshAfter: 60, expiresAt: loaded.addingTimeInterval(20)
            ),
            loaded.addingTimeInterval(15)
        )
        // City totals refresh hourly.
        XCTAssertEqual(
            ScooterRefreshPolicy.standard.refreshDue(
                lastSuccess: loaded, refreshAfter: 3_600, expiresAt: loaded.addingTimeInterval(3 * 3_600)
            ),
            loaded.addingTimeInterval(3_600)
        )
        // Nothing has loaded yet: a refresh is always due.
        XCTAssertLessThan(
            ScooterRefreshPolicy.standard.refreshDue(lastSuccess: nil, refreshAfter: 60, expiresAt: nil),
            loaded
        )
    }

    func testAutomaticAttemptsAreNeverCloserThanTenSeconds() {
        let loaded = Date(timeIntervalSince1970: 1_790_000_000)
        func nextAttempt(expiresIn: TimeInterval, lastAttemptAfter: TimeInterval) -> TimeInterval {
            ScooterRefreshPolicy.standard.nextAttempt(
                lastSuccess: loaded,
                refreshAfter: 60,
                expiresAt: loaded.addingTimeInterval(expiresIn),
                lastAttempt: loaded.addingTimeInterval(lastAttemptAfter)
            ).timeIntervalSince(loaded)
        }

        XCTAssertEqual(nextAttempt(expiresIn: 300, lastAttemptAfter: 0), 60)
        // Seconds from expiry on arrival: still ten seconds after the attempt.
        XCTAssertEqual(nextAttempt(expiresIn: 8, lastAttemptAfter: 0), 10)
        // A refresh that failed at 60 s is tried again at 70 s.
        XCTAssertEqual(nextAttempt(expiresIn: 300, lastAttemptAfter: 60), 70)
        XCTAssertEqual(ScooterRefreshPolicy.standard.minimumAttemptGap, 10)
        XCTAssertEqual(ScooterRefreshPolicy.standard.expiryLead, 5)
        XCTAssertEqual(ScooterRefreshPolicy.standard.defaultRefreshAfter, 60)

        let firstAttempt = loaded
        XCTAssertEqual(
            ScooterRefreshPolicy.standard.nextAttempt(
                lastSuccess: nil, refreshAfter: 60, expiresAt: nil, lastAttempt: firstAttempt
            ),
            firstAttempt.addingTimeInterval(10)
        )
    }

    func testWhileTheServerIsDownTheMapAsksAgainWhenTheWorkerSays() {
        let policy = ScooterRefreshPolicy.standard
        XCTAssertEqual(policy.maintenanceGap(ScooterMaintenance(retryAfter: 30)), 30)
        XCTAssertEqual(policy.maintenanceGap(ScooterMaintenance(retryAfter: 120)), 120)
        // Never sooner than any other attempt, nor later than five minutes.
        XCTAssertEqual(policy.maintenanceGap(ScooterMaintenance()), 10)
        XCTAssertEqual(policy.maintenanceGap(ScooterMaintenance(retryAfter: 2)), 10)
        XCTAssertEqual(policy.maintenanceGap(ScooterMaintenance(retryAfter: 86_400)), 300)
    }

    func testARefusalIsWaitedOutAsLongAsItSaysAndLongerEachTimeWhereItDoesNot() {
        let policy = ScooterRefreshPolicy.standard
        // As long as the Worker says, however many came before, within the usual gap and five minutes.
        XCTAssertEqual(policy.refusedGap(retryAfter: 60, refusals: 1), 60)
        XCTAssertEqual(policy.refusedGap(retryAfter: 60, refusals: 4), 60)
        XCTAssertEqual(policy.refusedGap(retryAfter: 0, refusals: 1), 10)
        XCTAssertEqual(policy.refusedGap(retryAfter: 86_400, refusals: 1), 300)
        XCTAssertEqual((1 ... 6).map { policy.refusedGap(retryAfter: nil, refusals: $0) }, [20, 40, 80, 160, 300, 300])
        XCTAssertEqual(policy.refusedGap(retryAfter: nil, refusals: 1_000), 300)
    }

    func testARefreshingResponseGetsAQuickFollowUp() {
        let loaded = Date(timeIntervalSince1970: 1_790_000_000)
        let policy = ScooterRefreshPolicy.standard
        XCTAssertEqual(policy.followUpGap, 2)
        // The server suggests three seconds; the gap allows it once.
        XCTAssertEqual(
            policy.nextAttempt(
                lastSuccess: loaded, refreshAfter: 3, expiresAt: loaded.addingTimeInterval(300),
                lastAttempt: loaded, attemptGap: policy.followUpGap
            ),
            loaded.addingTimeInterval(3)
        )
        // Without it, the usual ten seconds.
        XCTAssertEqual(
            policy.nextAttempt(
                lastSuccess: loaded, refreshAfter: 3, expiresAt: loaded.addingTimeInterval(300), lastAttempt: loaded
            ),
            loaded.addingTimeInterval(10)
        )
        let payload = try? JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data("""
            {"partial":false,"stale":true,"failedSources":[],"sources":{},"generatedAt":"2026-10-14T10:00:00.000Z",
             "truncated":false,"totalVehicles":0,"mode":"vehicles","zoom":16,"refreshAfterSeconds":3,"refreshing":true}
            """.utf8))
        XCTAssertEqual(payload?.model.refreshing, true)
        XCTAssertEqual(payload?.model.refreshAfterSeconds, 3)
        XCTAssertNil(policy.askedFollowUp(payload?.model))
    }

    func testARefreshingResponseIsAskedAgainWhenTheServerSays() throws {
        let policy = ScooterRefreshPolicy.standard
        let decode = { (json: String) in
            try JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data("""
                {"partial":false,"stale":false,"failedSources":[],"sources":{},"generatedAt":"2026-10-26T02:00:00.000Z",
                 "truncated":false,"totalVehicles":0,"mode":"vehicles","zoom":16,"refreshAfterSeconds":3,\(json)}
                """.utf8)).model
        }
        // At once, after the shortest gap, while a quick feed is on its way; every three seconds while a sweep fills.
        let coming = try decode(#""refreshing":true,"followUpMs":0"#)
        XCTAssertEqual(coming.followUpMs, 0)
        XCTAssertEqual(policy.askedFollowUp(coming), policy.minimumFollowUp)
        XCTAssertEqual(policy.askedFollowUp(try decode(#""refreshing":true,"followUpMs":3000"#)), 3)
        // Only while refreshing.
        XCTAssertNil(policy.askedFollowUp(try decode(#""followUpMs":0"#)))
        let loaded = Date(timeIntervalSince1970: 1_790_000_000)
        let asked = try XCTUnwrap(policy.askedFollowUp(coming))
        XCTAssertEqual(
            policy.nextAttempt(
                lastSuccess: loaded, refreshAfter: asked, expiresAt: loaded.addingTimeInterval(300),
                lastAttempt: loaded, attemptGap: asked
            ),
            loaded.addingTimeInterval(0.2)
        )
    }

    func testFailedSourcesBecomeDownProvidersOperatingInTheViewport() {
        let failedSources = ["voi_zurich", "Bird_Basel", "velospot", "pony_fr_angers", "city-overview"]
        let health = ScooterProviderHealth(
            failedSources: failedSources,
            operating: [.bolt, .bird, .voi, .publibike],
            inView: []
        )

        XCTAssertEqual(health.downProviders, [.bird, .voi, .publibike])
        XCTAssertTrue(health.hasUnknownFailures)

        // A provider whose scooters are in view is sharing data, whatever feed of its failed.
        let partlyInView = ScooterProviderHealth(
            failedSources: failedSources,
            operating: [.bolt, .bird, .voi, .publibike],
            inView: [.voi, .bolt]
        )
        XCTAssertEqual(partlyInView.downProviders, [.bird, .publibike])

        XCTAssertEqual(
            ScooterProviderHealth(failedSources: [], operating: ScooterProvider.allCases, inView: []),
            .healthy
        )
        // A source prefix does not hide the provider behind it.
        XCTAssertEqual(ScooterProviderHealth.provider(forSource: "france:dott_fr_lyon"), .dott)
        XCTAssertNil(ScooterProviderHealth.provider(forSource: "national"))
    }

    /// The answer names the providers ScootRadar no longer shows in its box (meta.unsupported), as Ryde in Umeå since
    /// 14 December 2026, and lists their areas in failedSources as `unsupported:<area id>` for the apps built before:
    /// this one takes those this build knows, in catalogue order, and never counts them as down nor their areas as
    /// failures.
    func testProvidersNoLongerShownHereAreReadFromTheAnswerAndAreNeverDown() throws {
        let payload = try JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data(#"""
        {"partial": false, "stale": false, "failedSources": ["unsupported:ryde_app_se_umea"], "sources": {},
         "generatedAt": "2026-12-14T12:00:00.000Z", "unsupported": ["ryde", "an_operator_of_later", "lime"],
         "truncated": false, "totalVehicles": 0, "mode": "vehicles"}
        """#.utf8))
        XCTAssertEqual(payload.model.unsupported, [.lime, .ryde])
        let without = try JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data(#"""
        {"partial": false, "stale": false, "failedSources": [], "sources": {},
         "generatedAt": "2026-12-14T12:00:00.000Z", "truncated": false, "totalVehicles": 0, "mode": "vehicles"}
        """#.utf8))
        XCTAssertEqual(without.model.unsupported, [])
        XCTAssertEqual(ScooterResponseMetadata(partial: false, failedSources: []).unsupported, [])

        // Its areas are no failure, not even of a provider nobody can name.
        XCTAssertTrue(ScooterProviderHealth.isUnsupportedArea("unsupported:ryde_app_se_umea"))
        XCTAssertFalse(ScooterProviderHealth.isUnsupportedArea("sweden:ryde_se_stockholm"))
        XCTAssertEqual(
            ScooterProviderHealth(failedSources: ["unsupported:ryde_app_se_umea"], operating: [.ryde], inView: []),
            .healthy
        )
        XCTAssertEqual(
            ScooterProviderHealth(
                failedSources: ["unsupported:ryde_app_se_goteborg", "unsupported:an_area_of_later", "voi_se_app_5"],
                operating: [.voi, .lime, .ryde],
                inView: [.lime]
            ),
            ScooterProviderHealth(downProviders: [.voi], hasUnknownFailures: false)
        )
        // A provider no longer shown here isn't down, even where a feed of its failed.
        XCTAssertEqual(
            ScooterProviderHealth(
                failedSources: ["ryde_no_oslo", "voi_no_oslo"], operating: [.voi, .ryde], inView: [], unsupported: [.ryde]
            ),
            ScooterProviderHealth(downProviders: [.voi], hasUnknownFailures: false)
        )
    }

    /// Where no other operator runs, the dock says which providers ScootRadar no longer shows, with an info symbol,
    /// after any that is down; the status line says nothing of an empty map then.
    func testTheDockSaysWhichProvidersAreNoLongerShownWhereNoOtherOperates() {
        let metadata = ScooterResponseMetadata(partial: false, failedSources: [], unsupported: [.ryde])
        XCTAssertEqual(
            ScooterDockNotice.notices(unsupported: [.ryde], health: .healthy, metadata: metadata, shownCount: 0),
            [.providersUnsupported([.ryde])]
        )
        XCTAssertEqual(
            ScooterDockNotice.notices(health: .healthy, metadata: metadata, shownCount: 0),
            []
        )
        XCTAssertEqual(
            ScooterDockNotice.notices(
                unsupported: [.ryde],
                health: ScooterProviderHealth(downProviders: [], hasUnknownFailures: true),
                metadata: metadata,
                shownCount: 0
            ),
            [.someProvidersDown, .providersUnsupported([.ryde])]
        )

        let one = ScooterDockNotice.providersUnsupported([.ryde]).text
        let two = ScooterDockNotice.providersUnsupported([.lime, .ryde]).text
        let some = ScooterDockNotice.providersUnsupported([.bird, .lime, .ryde]).text
        XCTAssertEqual(one, String(format: String(localized: "ScootRadar no longer shows %@ here."), "Ryde"))
        XCTAssertEqual(
            two, String(format: String(localized: "ScootRadar no longer shows %1$@ and %2$@ here."), "Lime", "Ryde")
        )
        XCTAssertEqual(some, String(localized: "ScootRadar no longer shows some providers here."))
        XCTAssertEqual(Set([one, two, some]).count, 3)
        XCTAssertEqual(ScooterDockNotice.providersUnsupported([.ryde]).systemImage, "info.circle")

        let summary = ScooterDockSummary(
            count: 0, countContext: .onThisMap, lastUpdated: Date(), refreshFailure: nil, isOverview: false,
            isDelayed: false, notices: [.providersUnsupported([.ryde])], hint: nil, chips: [.unsupported(.ryde)],
            everyProviderUnshown: true
        )
        XCTAssertNil(summary.status())
        let entry = ScooterProviderEntry.unsupported(.ryde)
        XCTAssertTrue(entry.isUnsupported)
        XCTAssertFalse(entry.isDown || entry.isEnabled || entry.isSelected)
        XCTAssertEqual(entry.count, 0)
    }

    /// The answer names the brands known to rent scooters in its box whose scooters ScootRadar doesn't show there yet
    /// (meta.notYet), each by id and name: a brand this build does not know is kept, by its name, and so is one of a
    /// provider it knows. Sorted by name as the server sorts them, one each, none without a name, and none from an
    /// answer that does not say.
    func testBrandsNotOnScootRadarYetAreReadFromTheAnswerByName() throws {
        let payload = try JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data(#"""
        {"partial": false, "stale": false, "failedSources": [], "sources": {},
         "generatedAt": "2026-12-14T12:00:00.000Z",
         "notYet": [{"id": "trott", "name": "Trott'"}, {"id": "lime", "name": "Lime"}, {"id": "trott", "name": "Trott'"},
                    {"id": "blank", "name": " "}, {"id": "an_operator_of_later", "name": "Ahoy"}],
         "truncated": false, "totalVehicles": 0, "mode": "vehicles"}
        """#.utf8))
        let trott = ScooterNotYetBrand(id: "trott", name: "Trott'")
        let lime = ScooterNotYetBrand(id: "lime", name: "Lime")
        let ahoy = ScooterNotYetBrand(id: "an_operator_of_later", name: "Ahoy")
        XCTAssertEqual(payload.model.notYet, [ahoy, lime, trott])
        // No failure comes with them, so nothing is down.
        XCTAssertEqual(payload.model.failedSources, [])
        let without = try JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data(#"""
        {"partial": false, "stale": false, "failedSources": [], "sources": {},
         "generatedAt": "2026-12-14T12:00:00.000Z", "truncated": false, "totalVehicles": 0, "mode": "vehicles"}
        """#.utf8))
        XCTAssertEqual(without.model.notYet, [])
        XCTAssertEqual(ScooterResponseMetadata(partial: false, failedSources: []).notYet, [])

        // A brand this build does not know has no provider, and its initial is its name's; one it knows keeps the
        // provider's initials.
        XCTAssertNil(trott.provider)
        XCTAssertEqual(trott.shortName, "T")
        XCTAssertEqual(lime.provider, .lime)
        XCTAssertEqual(lime.shortName, ScooterProvider.lime.shortName)
        XCTAssertEqual(ScooterNotYetBrand(id: "x", name: "'élan").shortName, "É")
        XCTAssertEqual(trott.accessibilityLabel, String(format: String(localized: "%@: not on ScootRadar yet"), "Trott'"))
    }

    /// Where no other operator runs, the dock names the brands ScootRadar doesn't show yet, with an info symbol,
    /// after any that is down and those it no longer shows.
    func testTheDockSaysWhichBrandsAreNotOnScootRadarYetWhereNoOtherOperates() {
        let trott = ScooterNotYetBrand(id: "trott", name: "Trott'")
        let ahoy = ScooterNotYetBrand(id: "ahoy", name: "Ahoy")
        let metadata = ScooterResponseMetadata(partial: false, failedSources: [], notYet: [trott])
        XCTAssertEqual(
            ScooterDockNotice.notices(notYet: [trott], health: .healthy, metadata: metadata, shownCount: 0),
            [.brandsNotYet([trott])]
        )
        XCTAssertEqual(ScooterDockNotice.notices(health: .healthy, metadata: metadata, shownCount: 0), [])
        XCTAssertEqual(
            ScooterDockNotice.notices(
                unsupported: [.ryde],
                notYet: [trott],
                health: ScooterProviderHealth(downProviders: [], hasUnknownFailures: true),
                metadata: metadata,
                shownCount: 0
            ),
            [.someProvidersDown, .providersUnsupported([.ryde]), .brandsNotYet([trott])]
        )

        let one = ScooterDockNotice.brandsNotYet([trott]).text
        let two = ScooterDockNotice.brandsNotYet([ahoy, trott]).text
        let some = ScooterDockNotice.brandsNotYet([ahoy, ScooterNotYetBrand(id: "lime", name: "Lime"), trott]).text
        XCTAssertEqual(one, String(format: String(localized: "ScootRadar doesn’t show %@ here yet."), "Trott'"))
        XCTAssertEqual(
            two, String(format: String(localized: "ScootRadar doesn’t show %1$@ or %2$@ here yet."), "Ahoy", "Trott'")
        )
        XCTAssertEqual(some, String(localized: "ScootRadar doesn’t show some providers here yet."))
        XCTAssertTrue(one.contains("Trott'") && two.contains("Ahoy") && !some.contains("Trott'"))
        XCTAssertEqual(ScooterDockNotice.brandsNotYet([trott]).systemImage, "info.circle")
        XCTAssertFalse(ScooterDockNotice.brandsNotYet([trott]).isCalm)

        let summary = ScooterDockSummary(
            count: 0, countContext: .onThisMap, lastUpdated: Date(), refreshFailure: nil, isOverview: false,
            isDelayed: false, notices: [.brandsNotYet([trott])], hint: nil, chips: [], notYet: [trott],
            everyProviderUnshown: true
        )
        XCTAssertNil(summary.status())

        let explanation = ScooterNotYetExplanation(brand: trott)
        XCTAssertEqual(explanation.title, String(format: String(localized: "%@ isn’t on ScootRadar yet"), "Trott'"))
        XCTAssertEqual(explanation.message.components(separatedBy: "Trott'").count, 3)
    }

    /// The answer names the providers gone from the town of its box (meta.departed), with the day, and those on a
    /// seasonal break in the town at its centre (meta.onBreak), with the day they are back where it is known: those gone
    /// first, then those on a break, each once, in the answer's order, and none this build does not know, as
    /// providersAway on the website. No failure comes with them, and none from an answer that does not say.
    func testProvidersGoneOrOnABreakAreReadFromTheAnswer() throws {
        let payload = try JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data(#"""
        {"partial": false, "stale": false, "failedSources": [], "sources": {},
         "generatedAt": "2026-12-15T12:00:00.000Z",
         "departed": [{"provider": "bird", "city": "Zürich", "left": "2026-12-07"},
                      {"provider": "an_operator_of_later", "city": "Zürich", "left": "2026-12-07"},
                      {"provider": "bird", "city": "Kloten", "left": "2026-12-07"},
                      {"provider": "dott", "city": "Bruxelles", "left": "2026-12-18", "bikesStay": true}],
         "onBreak": [{"provider": "bird", "city": "Zürich", "back": "2027-03-15"},
                     {"provider": "spin", "city": "East Lansing, MI", "untilClear": true},
                     {"provider": "lime", "city": "Zürich"}],
         "truncated": false, "totalVehicles": 0, "mode": "vehicles"}
        """#.utf8))
        let bird = ScooterProviderAway(provider: .bird, city: "Zürich", reason: .departed(left: "2026-12-07"))
        let spin = ScooterProviderAway(provider: .spin, city: "East Lansing, MI", reason: .onBreak(back: nil, untilClear: true))
        let lime = ScooterProviderAway(provider: .lime, city: "Zürich", reason: .onBreak(back: nil, untilClear: false))
        let dott = ScooterProviderAway(provider: .dott, city: "Bruxelles", reason: .departed(left: "2026-12-18", bikesStay: true))
        XCTAssertEqual(payload.model.away, [bird, dott, spin, lime])
        XCTAssertEqual(payload.model.failedSources, [])
        let without = try JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data(#"""
        {"partial": false, "stale": false, "failedSources": [], "sources": {},
         "generatedAt": "2026-12-15T12:00:00.000Z", "truncated": false, "totalVehicles": 0, "mode": "vehicles"}
        """#.utf8))
        XCTAssertEqual(without.model.away, [])
        XCTAssertEqual(ScooterResponseMetadata(partial: false, failedSources: []).away, [])

        // A waving hand for one gone, a snowman for one on a break, in place of a count; read and noted by why.
        XCTAssertTrue(bird.hasDeparted)
        XCTAssertFalse(spin.hasDeparted)
        XCTAssertEqual(bird.emoji, "👋")
        XCTAssertEqual(spin.emoji, "☃️")
        XCTAssertEqual(bird.accessibilityLabel, String(format: String(localized: "%@: left this area"), "Bird"))
        XCTAssertEqual(spin.accessibilityLabel, String(format: String(localized: "%@: on a seasonal break"), "Spin"))
        XCTAssertEqual(bird.note, String(localized: "Left this area"))
        XCTAssertEqual(spin.note, String(localized: "On a seasonal break"))
        XCTAssertEqual([bird.viewEvent, bird.openEvent, spin.viewEvent, spin.openEvent],
                       ["departed_view", "departed_open", "on_break_view", "on_break_open"])

        // Its entry is greyed: nothing counted, nothing to filter, never selected nor down.
        let entry = ScooterProviderEntry.away(bird)
        XCTAssertEqual(entry.provider, .bird)
        XCTAssertEqual(entry.away, bird)
        XCTAssertEqual(entry.count, 0)
        XCTAssertFalse(entry.isEnabled || entry.isSelected || entry.isDown || entry.isUnsupported)
    }

    /// Where no other operator runs, the dock says which providers have left, with an info symbol, after any that
    /// is down, those no longer shown and the brands not shown yet. Of one on a break it says nothing: the
    /// season's notice does, as on the website.
    func testTheDockSaysWhichProvidersHaveLeftWhereNoOtherOperates() {
        let bird = ScooterProviderAway(provider: .bird, city: "Zürich", reason: .departed(left: "2026-12-07"))
        let spin = ScooterProviderAway(provider: .spin, city: "Zürich", reason: .departed(left: "2026-12-01"))
        let lime = ScooterProviderAway(provider: .lime, city: "Zürich", reason: .departed(left: "2026-12-01"))
        let resting = ScooterProviderAway(provider: .bird, city: "Bloomington, IN", reason: .onBreak(back: "2027-03-15", untilClear: false))
        let metadata = ScooterResponseMetadata(partial: false, failedSources: [], away: [bird])
        XCTAssertEqual(
            ScooterDockNotice.notices(away: [bird], health: .healthy, metadata: metadata, shownCount: 0),
            [.providersDeparted([bird])]
        )
        XCTAssertEqual(ScooterDockNotice.notices(away: [resting], health: .healthy, metadata: metadata, shownCount: 0), [])
        XCTAssertEqual(ScooterDockNotice.notices(health: .healthy, metadata: metadata, shownCount: 0), [])
        let trott = ScooterNotYetBrand(id: "trott", name: "Trott'")
        XCTAssertEqual(
            ScooterDockNotice.notices(
                unsupported: [.ryde],
                notYet: [trott],
                away: [resting, spin],
                health: ScooterProviderHealth(downProviders: [], hasUnknownFailures: true),
                metadata: metadata,
                shownCount: 0
            ),
            [.someProvidersDown, .providersUnsupported([.ryde]), .brandsNotYet([trott]), .providersDeparted([spin])]
        )

        let one = ScooterDockNotice.providersDeparted([bird]).text
        let two = ScooterDockNotice.providersDeparted([bird, spin]).text
        let some = ScooterDockNotice.providersDeparted([bird, spin, lime]).text
        XCTAssertEqual(one, String(format: String(localized: "%1$@ has left %2$@."), "Bird", "Zürich"))
        XCTAssertEqual(two, String(format: String(localized: "%1$@ and %2$@ have left this area."), "Bird", "Spin"))
        XCTAssertEqual(some, String(localized: "Some providers have left this area."))
        XCTAssertTrue(one.contains("Zürich") && two.contains("Spin") && !some.contains("Bird"))
        XCTAssertEqual(ScooterDockNotice.providersDeparted([bird]).systemImage, "info.circle")
        XCTAssertFalse(ScooterDockNotice.providersDeparted([bird]).isCalm)

        // Never down, whatever its feeds say: the dock greys it with its emoji.
        XCTAssertEqual(
            ScooterProviderHealth(failedSources: ["national:bird_zurich"], operating: [.bird, .lime], inView: [.lime])
                .downProviders,
            [.bird]
        )
        XCTAssertEqual(
            ScooterProviderHealth(failedSources: ["national:bird_zurich"], operating: [.bird, .lime], inView: [.lime],
                                  away: [.bird]),
            .healthy
        )
    }

    /// A provider that still rents bikes in the town has not left it, as Dott in Bruxelles, whose scooters went on 18
    /// December 2026: that it no longer rents scooters is said instead, of its chip, its row, its explanation and the
    /// dock, and of those named beside it.
    func testAProviderWhoseBikesStayIsSaidToRentNoScootersRatherThanToHaveLeft() {
        defer { ScooterLanguage.current = .atLaunch }
        ScooterLanguage.current = .en
        let dott = ScooterProviderAway(provider: .dott, city: "Bruxelles", reason: .departed(left: "2026-12-18", bikesStay: true))
        let bolt = ScooterProviderAway(provider: .bolt, city: "Bruxelles", reason: .departed(left: "2027-01-01", bikesStay: true))
        let bird = ScooterProviderAway(provider: .bird, city: "Zürich", reason: .departed(left: "2026-12-07"))
        XCTAssertTrue(dott.hasDeparted && dott.bikesStay && !bird.bikesStay)
        XCTAssertEqual([dott.emoji, dott.viewEvent, dott.openEvent], ["👋", "departed_view", "departed_open"])
        XCTAssertEqual(dott.accessibilityLabel, "Dott: no longer rents scooters here")
        XCTAssertEqual(dott.note, "No longer rents scooters here")
        XCTAssertEqual(ScooterAwayExplanation(away: dott).title, "Dott no longer rents scooters in Bruxelles")
        XCTAssertTrue(ScooterAwayExplanation(away: dott).message.hasPrefix("Dott stopped renting scooters in Bruxelles on "))
        XCTAssertEqual(ScooterDockNotice.providersDeparted([dott]).text, "Dott no longer rents scooters in Bruxelles.")
        XCTAssertEqual(ScooterDockNotice.providersDeparted([bolt, dott]).text, "Bolt and Dott no longer rent scooters here.")
        XCTAssertEqual(ScooterDockNotice.providersDeparted([bird, dott]).text, "Bird and Dott no longer rent scooters here.")
        XCTAssertEqual(ScooterDockNotice.providersDeparted([bird, bolt, dott]).text, "Some providers no longer rent scooters here.")

        XCTAssertEqual(bird.accessibilityLabel, "Bird: left this area")
        XCTAssertEqual(bird.note, "Left this area")
        XCTAssertEqual(ScooterAwayExplanation(away: bird).title, "Bird has left Zürich")
        XCTAssertEqual(ScooterDockNotice.providersDeparted([bird]).text, "Bird has left Zürich.")
    }

    /// A tap on the chip says the day the provider left, in the app's language and the iPhone's region with no year,
    /// or when its scooters are back: in a month, once the streets are clear, or when the operator says.
    func testTheExplanationSaysTheDayAProviderLeftOrWhenItsScootersAreBack() {
        defer { ScooterLanguage.current = .atLaunch }
        ScooterLanguage.current = .en
        let left = ScooterAwayExplanation(away: ScooterProviderAway(provider: .bird, city: "Zürich", reason: .departed(left: "2026-12-07")))
        XCTAssertEqual(left.id, "bird")
        XCTAssertEqual(left.title, "Bird has left Zürich")
        let day = ScooterSeasonalPause.dayName("12-07", locale: ScooterLanguage.en.locale)
        XCTAssertTrue(day == "7 December" || day == "December 7", day)
        XCTAssertEqual(left.message, "Bird stopped renting scooters in Zürich on \(day). Its scooters are no longer on the streets here.")

        func onBreak(back: String?, untilClear: Bool) -> ScooterAwayExplanation {
            ScooterAwayExplanation(away: ScooterProviderAway(
                provider: .bird, city: "Bloomington, IN", reason: .onBreak(back: back, untilClear: untilClear)
            ))
        }
        XCTAssertEqual(onBreak(back: "2027-03-15", untilClear: false).title, "Bird is on a seasonal break")
        XCTAssertEqual(onBreak(back: "2027-03-15", untilClear: false).message,
                       "Bird has put its scooters away for the season in Bloomington, IN. They’re back in March.")
        XCTAssertEqual(onBreak(back: nil, untilClear: true).message,
                       "Bird has put its scooters away for the season in Bloomington, IN. They’re back once the streets are clear of snow and ice.")
        XCTAssertEqual(onBreak(back: nil, untilClear: false).message,
                       "Bird has put its scooters away for the season in Bloomington, IN and hasn’t said when they’ll be back.")

        // In French, as the strings have it.
        ScooterLanguage.current = .fr
        XCTAssertEqual(left.title, "Bird a quitté Zürich")
        XCTAssertEqual(onBreak(back: "2027-03-15", untilClear: false).message,
                       "Les trottinettes Bird sont en pause saisonnière à Bloomington, IN. Elles reviennent en mars.")
    }

    func testDockNoticesNameProvidersThenTruncationThenParking() {
        let metadata = ScooterResponseMetadata(
            partial: true, failedSources: ["bird_zurich"], truncated: true,
            totalVehicles: 5_412, parkingStatus: "partial"
        )
        let oneDown = ScooterProviderHealth(downProviders: [.bird], hasUnknownFailures: true)

        XCTAssertEqual(
            ScooterDockNotice.notices(health: oneDown, metadata: metadata, shownCount: 2_000),
            [.providersDown([.bird]), .truncated(shown: 2_000, total: 5_412), .parkingUnavailable]
        )
        XCTAssertEqual(
            ScooterDockNotice.notices(
                health: ScooterProviderHealth(downProviders: [], hasUnknownFailures: true),
                metadata: ScooterResponseMetadata(partial: true, failedSources: ["city-overview"], parkingStatus: "stale"),
                shownCount: 0
            ),
            [.someProvidersDown, .parkingOutOfDate]
        )
        XCTAssertTrue(ScooterDockNotice.notices(
            health: .healthy,
            metadata: ScooterResponseMetadata(partial: false, failedSources: [], parkingStatus: "fresh"),
            shownCount: 12
        ).isEmpty)

        let one = ScooterDockNotice.providersDown([.bird]).text
        let two = ScooterDockNotice.providersDown([.bird, .dott]).text
        let many = ScooterDockNotice.providersDown([.bird, .dott, .lime]).text
        XCTAssertTrue(one.contains("Bird"))
        XCTAssertTrue(two.contains("Bird") && two.contains("Dott"))
        XCTAssertTrue(many.contains("3"))
        XCTAssertFalse(many.contains("Bird"))
        XCTAssertEqual(Set([one, two, many, ScooterDockNotice.someProvidersDown.text]).count, 4)

        let truncated = ScooterDockNotice.truncated(shown: 2_000, total: 5_412).text
        XCTAssertTrue(truncated.contains(2_000.formatted()))
        XCTAssertTrue(truncated.contains(5_412.formatted()))
        XCTAssertNotEqual(
            ScooterDockNotice.parkingUnavailable.text,
            ScooterDockNotice.parkingOutOfDate.text
        )
    }

    /// With Parking spots turned off in the Filters no bay is on the map, so the dock says nothing of them, as the
    /// website (6d9bc62c); the other notices stay, and with the bays on they are said as before.
    func testDockNoticesSayNothingOfTheBaysWithParkingSpotsOff() {
        let health = ScooterProviderHealth(downProviders: [.bird], hasUnknownFailures: false)
        for (status, notice) in [("failed", ScooterDockNotice.parkingUnavailable), ("partial", .parkingUnavailable),
                                 ("stale", .parkingOutOfDate)] {
            let metadata = ScooterResponseMetadata(partial: true, failedSources: ["bird_zurich"], parkingStatus: status)
            XCTAssertEqual(
                ScooterDockNotice.notices(health: health, metadata: metadata, shownCount: 0, showsParking: false),
                [.providersDown([.bird])], status
            )
            XCTAssertEqual(
                ScooterDockNotice.notices(health: health, metadata: metadata, shownCount: 0, showsParking: true),
                [.providersDown([.bird]), notice], status
            )
            XCTAssertEqual(
                ScooterDockNotice.notices(health: health, metadata: metadata, shownCount: 0),
                [.providersDown([.bird]), notice], status
            )
        }
    }

    func testCitiesBanRentingOnTheirNightsInLocalTime() throws {
        let oslo = GeoPoint(latitude: 59.9139, longitude: 10.7522)
        let osloTime = try XCTUnwrap(TimeZone(identifier: "Europe/Oslo"))
        let sandvika = GeoPoint(latitude: 59.8913, longitude: 10.5236)
        let iso = ISO8601DateFormatter()
        func at(_ string: String) throws -> Date { try XCTUnwrap(iso.date(from: string)) }

        // 22:59 and 23:00 in Oslo, summer time.
        XCTAssertNil(RentalCurfew.active(at: oslo, on: try at("2026-10-12T20:59:00Z")))
        XCTAssertEqual(
            RentalCurfew.active(at: oslo, on: try at("2026-10-12T21:00:00Z")),
            RentalCurfew.Active(city: "Oslo", until: try at("2026-10-13T03:00:00Z"), timeZone: osloTime)
        )
        XCTAssertNil(RentalCurfew.active(at: oslo, on: try at("2026-10-13T03:00:00Z")))
        XCTAssertNil(RentalCurfew.active(at: sandvika, on: try at("2026-10-12T22:00:00Z")))
        // The nights the clocks go back and forward end at 05:00 all the same.
        XCTAssertEqual(RentalCurfew.active(at: oslo, on: try at("2026-10-24T21:30:00Z"))?.until, try at("2026-10-25T04:00:00Z"))
        XCTAssertEqual(RentalCurfew.active(at: oslo, on: try at("2027-03-27T22:30:00Z"))?.until, try at("2027-03-28T03:00:00Z"))

        // Trondheim bans only Friday and Saturday nights; Stavanger's start at midnight, after the evening.
        let trondheim = GeoPoint(latitude: 63.4305, longitude: 10.3951)
        let stavanger = GeoPoint(latitude: 58.97, longitude: 5.7331)
        XCTAssertNil(RentalCurfew.active(at: trondheim, on: try at("2026-10-12T21:30:00Z")))
        XCTAssertEqual(RentalCurfew.active(at: trondheim, on: try at("2026-10-16T21:30:00Z"))?.until, try at("2026-10-17T03:00:00Z"))
        XCTAssertEqual(RentalCurfew.active(at: trondheim, on: try at("2026-10-17T22:30:00Z"))?.until, try at("2026-10-18T03:00:00Z"))
        XCTAssertNil(RentalCurfew.active(at: trondheim, on: try at("2026-10-18T21:30:00Z")))
        XCTAssertNil(RentalCurfew.active(at: stavanger, on: try at("2026-10-16T21:30:00Z")))
        XCTAssertEqual(RentalCurfew.active(at: stavanger, on: try at("2026-10-16T22:30:00Z"))?.until, try at("2026-10-17T03:00:00Z"))
        XCTAssertNil(RentalCurfew.active(at: stavanger, on: try at("2026-10-15T22:30:00Z")))

        // Kyiv's martial-law curfew, 01:00 to 05:00 Kyiv time, stops at the city's edge.
        let kyiv = GeoPoint(latitude: 50.4501, longitude: 30.5234)
        let brovary = GeoPoint(latitude: 50.5113, longitude: 30.7903)
        XCTAssertNil(RentalCurfew.active(at: kyiv, on: try at("2026-10-14T21:59:00Z")))
        XCTAssertEqual(
            RentalCurfew.active(at: kyiv, on: try at("2026-10-14T22:00:00Z")),
            RentalCurfew.Active(city: "Kyiv", until: try at("2026-10-15T02:00:00Z"), timeZone: try XCTUnwrap(TimeZone(identifier: "Europe/Kyiv")))
        )
        XCTAssertNil(RentalCurfew.active(at: brovary, on: try at("2026-10-14T23:00:00Z")))

        // Dallas lets rides start until 20:45, Central time; Nashville's ban stops at Davidson County's line.
        let dallas = GeoPoint(latitude: 32.7767, longitude: -96.797)
        let nashville = GeoPoint(latitude: 36.1627, longitude: -86.7816)
        let brentwood = GeoPoint(latitude: 36.0331, longitude: -86.7828)
        XCTAssertNil(RentalCurfew.active(at: dallas, on: try at("2026-10-15T01:44:00Z")))
        XCTAssertEqual(
            RentalCurfew.active(at: dallas, on: try at("2026-10-15T01:45:00Z")),
            RentalCurfew.Active(city: "Dallas", until: try at("2026-10-15T10:00:00Z"), timeZone: try XCTUnwrap(TimeZone(identifier: "America/Chicago")))
        )
        XCTAssertEqual(RentalCurfew.active(at: nashville, on: try at("2026-10-15T05:30:00Z"))?.until, try at("2026-10-15T10:00:00Z"))
        XCTAssertNil(RentalCurfew.active(at: brentwood, on: try at("2026-10-15T05:30:00Z")))

        // Minneapolis from midnight, Central time; Raleigh from 23:00, Eastern time, on NC State's campus too; Birmingham from 23:00, Central time.
        let minneapolis = GeoPoint(latitude: 44.9778, longitude: -93.265)
        let ncState = GeoPoint(latitude: 35.7847, longitude: -78.6821)
        let birmingham = GeoPoint(latitude: 33.5186, longitude: -86.8104)
        XCTAssertNil(RentalCurfew.active(at: minneapolis, on: try at("2026-10-15T04:59:00Z")))
        XCTAssertEqual(RentalCurfew.active(at: minneapolis, on: try at("2026-10-15T05:00:00Z"))?.until, try at("2026-10-15T09:00:00Z"))
        XCTAssertNil(RentalCurfew.active(at: ncState, on: try at("2026-10-15T02:59:00Z")))
        XCTAssertEqual(
            RentalCurfew.active(at: ncState, on: try at("2026-10-15T03:00:00Z")),
            RentalCurfew.Active(city: "Raleigh", until: try at("2026-10-15T10:00:00Z"), timeZone: try XCTUnwrap(TimeZone(identifier: "America/New_York")))
        )
        XCTAssertEqual(RentalCurfew.active(at: birmingham, on: try at("2026-10-15T04:00:00Z"))?.until, try at("2026-10-15T11:00:00Z"))

        // The ban comes before every other notice, with a moon.
        let curfew = RentalCurfew.Active(city: "Oslo", until: try at("2026-10-13T03:00:00Z"), timeZone: osloTime)
        XCTAssertEqual(
            ScooterDockNotice.notices(
                curfew: curfew,
                health: ScooterProviderHealth(downProviders: [.bird], hasUnknownFailures: false),
                metadata: ScooterResponseMetadata(partial: true, failedSources: ["bird_oslo"]),
                shownCount: 12
            ),
            [.curfew(curfew), .providersDown([.bird])]
        )
        // Not said where the season says the scooters are away, unless some are in view.
        let season = ScooterSeasonalPause.Active(city: "Oslo", back: .month(3))
        let metadata = ScooterResponseMetadata(partial: false, failedSources: [])
        XCTAssertEqual(
            ScooterDockNotice.notices(curfew: curfew, season: season, health: .healthy, metadata: metadata, shownCount: 0),
            [.season(season)]
        )
        XCTAssertEqual(
            ScooterDockNotice.notices(curfew: curfew, season: season, scootersInView: true, health: .healthy, metadata: metadata, shownCount: 2),
            [.curfew(curfew), .season(season)]
        )
        XCTAssertEqual(ScooterDockNotice.curfew(curfew).systemImage, "moon.fill")
        XCTAssertTrue(ScooterDockNotice.curfew(curfew).text.contains("Oslo"))
        XCTAssertTrue(ScooterDockNotice.curfew(curfew).text.contains(ScooterDockStatus.clockTime(curfew.until, in: osloTime)))

        // By the city's clock, named after its zone where the iPhone's reads otherwise.
        let farAway = try XCTUnwrap(TimeZone(identifier: TimeZone.current.secondsFromGMT() == 14 * 3600 ? "Pacific/Pago_Pago" : "Pacific/Kiritimati"))
        let there = ScooterDockStatus.clockTime(curfew.until, in: farAway)
        XCTAssertNotEqual(there, ScooterDockStatus.clockTime(curfew.until))
        XCTAssertTrue(there.contains("GMT"), there)
        XCTAssertEqual(ScooterDockStatus.clockTime(curfew.until, in: .current), ScooterDockStatus.clockTime(curfew.until))
        // The time first in every language: Icelandic's own order, "GMT+14 – 18:00", reads as a span of time.
        let shownLanguage = ScooterLanguage.current
        defer { ScooterLanguage.current = shownLanguage }
        for language in ScooterLanguage.allCases {
            ScooterLanguage.current = language
            let written = ScooterDockStatus.clockTime(curfew.until, in: farAway)
            XCTAssertEqual(written.first?.isNumber, true, "\(language): \(written)")
            XCTAssertFalse(written.contains("–"), "\(language): \(written)")
        }
        let farCurfew = RentalCurfew.Active(city: "Oslo", until: curfew.until, timeZone: farAway)
        XCTAssertTrue(ScooterDockNotice.curfew(farCurfew).text.contains(there))
    }

    /// The holiday evenings some towns name besides their weekdays (docs/curfew-holiday-nights.md), each
    /// against an ordinary night of the same weekday.
    func testCitiesBanRentingOnTheHolidayNightsTheyName() throws {
        let iso = ISO8601DateFormatter()
        func at(_ string: String) throws -> Date { try XCTUnwrap(iso.date(from: string)) }
        let oslo = try XCTUnwrap(TimeZone(identifier: "Europe/Oslo"))
        let helsinki = try XCTUnwrap(TimeZone(identifier: "Europe/Helsinki"))
        let stavanger = GeoPoint(latitude: 58.97, longitude: 5.7331)
        let tromso = GeoPoint(latitude: 69.6492, longitude: 18.9553)
        let lahti = GeoPoint(latitude: 60.9827, longitude: 25.6612)
        let turku = GeoPoint(latitude: 60.4518, longitude: 22.2666)

        // Christmas Eve 2026, a Thursday. Stavanger's ban is of the hours after midnight, so none holds yet
        // at 23:59; Tromsø's starts at 23:00 that evening.
        XCTAssertNil(RentalCurfew.active(at: stavanger, on: try at("2026-12-24T22:59:00Z")))
        for minute in ["2026-12-24T23:00:00Z", "2026-12-25T03:59:00Z"] {
            XCTAssertEqual(
                RentalCurfew.active(at: stavanger, on: try at(minute)),
                RentalCurfew.Active(city: "Stavanger", until: try at("2026-12-25T04:00:00Z"), timeZone: oslo)
            )
        }
        XCTAssertNil(RentalCurfew.active(at: stavanger, on: try at("2026-12-25T04:00:00Z")))
        XCTAssertNil(RentalCurfew.active(at: stavanger, on: try at("2026-12-17T23:30:00Z")))
        XCTAssertEqual(
            RentalCurfew.active(at: tromso, on: try at("2026-12-24T22:30:00Z")),
            RentalCurfew.Active(city: "Tromsø", until: try at("2026-12-25T05:00:00Z"), timeZone: oslo)
        )
        XCTAssertNil(RentalCurfew.active(at: tromso, on: try at("2026-12-17T22:30:00Z")))
        // New Year's Eve in Stavanger, a Thursday, whose night ends in another year.
        XCTAssertNil(RentalCurfew.active(at: stavanger, on: try at("2026-12-31T22:30:00Z")))
        XCTAssertEqual(
            RentalCurfew.active(at: stavanger, on: try at("2026-12-31T23:30:00Z")),
            RentalCurfew.Active(city: "Stavanger", until: try at("2027-01-01T04:00:00Z"), timeZone: oslo)
        )
        // The eve of Ascension Day 2027, 38 days after Easter Sunday.
        XCTAssertEqual(RentalCurfew.active(at: stavanger, on: try at("2027-05-05T22:30:00Z"))?.until, try at("2027-05-06T03:00:00Z"))
        XCTAssertNil(RentalCurfew.active(at: stavanger, on: try at("2027-04-28T22:30:00Z")))
        // The night into Midsummer Eve 2026; New Year's Eve in Turku, where Christmas isn't closed.
        XCTAssertEqual(RentalCurfew.active(at: lahti, on: try at("2026-06-18T21:30:00Z"))?.until, try at("2026-06-19T02:00:00Z"))
        XCTAssertNil(RentalCurfew.active(at: lahti, on: try at("2026-06-11T21:30:00Z")))
        XCTAssertEqual(
            RentalCurfew.active(at: turku, on: try at("2026-12-31T22:30:00Z")),
            RentalCurfew.Active(city: "Turku", until: try at("2027-01-01T03:00:00Z"), timeZone: helsinki)
        )
        XCTAssertNil(RentalCurfew.active(at: turku, on: try at("2026-12-24T22:30:00Z")))
    }

    /// Every date the towns name is one the app can read, and Easter falls where it does (as rentalCurfews.test.ts).
    func testHolidayEveningsAreRead() {
        let dates = Set(RentalCurfew.all.flatMap(\.nights).flatMap(\.dates))
        XCTAssertTrue(dates.isSuperset(of: ["12-24", "12-31", "easter-4", "easter", "easter+38", "midsummerEve-1"]))
        for date in dates { XCTAssertNotNil(RentalCurfew.holidayEvening(date, year: 2027), date) }
        XCTAssertEqual(
            [2024, 2025, 2026, 2027, 2028].map(RentalCurfew.easterSunday),
            [(2024, 3, 31), (2025, 4, 20), (2026, 4, 5), (2027, 3, 28), (2028, 4, 16)].map { RentalCurfew.day(year: $0.0, month: $0.1, day: $0.2) }
        )
        XCTAssertEqual(RentalCurfew.holidayEvening("easter+38", year: 2027), RentalCurfew.day(year: 2027, month: 5, day: 5))
        XCTAssertEqual(RentalCurfew.holidayEvening("midsummerEve", year: 2026), RentalCurfew.day(year: 2026, month: 6, day: 19))
        XCTAssertEqual(RentalCurfew.holidayEvening("midsummerEve", year: 2027), RentalCurfew.day(year: 2027, month: 6, day: 25))
        XCTAssertNil(RentalCurfew.holidayEvening("whitsun", year: 2027))
    }

    func testDockStatusPrefersFailureThenDelayThenCityTotalsThenAge() throws {
        let updated = Date(timeIntervalSince1970: 1_790_000_000)
        func summary(
            failure: ScooterLoadFailure? = nil,
            overview: Bool = false,
            delayed: Bool = false
        ) -> ScooterDockSummary {
            ScooterDockSummary(
                count: 22, countContext: .nearby, lastUpdated: updated, refreshFailure: failure,
                isOverview: overview, isDelayed: delayed, notices: [], hint: nil, chips: []
            )
        }
        func status(after seconds: TimeInterval) -> ScooterDockStatus? {
            summary().status(at: updated.addingTimeInterval(seconds))
        }

        XCTAssertEqual(status(after: 0), .live)
        XCTAssertEqual(status(after: 89), .live)
        XCTAssertEqual(status(after: 90), .updatedMinutesAgo(1))
        XCTAssertEqual(status(after: 150), .updatedMinutesAgo(2))
        XCTAssertEqual(status(after: 3_599), .updatedMinutesAgo(59))
        XCTAssertEqual(status(after: 3_600), .updatedAt(updated))
        // A clock that runs behind the server still reads as live.
        XCTAssertEqual(status(after: -30), .live)

        let later = updated.addingTimeInterval(600)
        XCTAssertEqual(summary(delayed: true).status(at: later), .delayed(showing: updated))
        // Delayed from five minutes: younger, it reads like any other data.
        XCTAssertEqual(summary(delayed: true).status(at: updated.addingTimeInterval(60)), .live)
        XCTAssertEqual(summary(delayed: true).status(at: updated.addingTimeInterval(299)), .updatedMinutesAgo(4))
        XCTAssertEqual(summary(delayed: true).status(at: updated.addingTimeInterval(300)), .delayed(showing: updated))
        XCTAssertEqual(summary(overview: true, delayed: true).status(at: updated.addingTimeInterval(60)), .cityTotals)
        XCTAssertEqual(summary(overview: true).status(at: later), .cityTotals)
        XCTAssertEqual(summary(overview: true, delayed: true).status(at: later), .delayed(showing: updated))
        XCTAssertEqual(
            summary(failure: .offline, overview: true, delayed: true).status(at: later),
            .offline(showing: updated)
        )
        for failure in ScooterLoadFailure.allCases where failure != .offline {
            XCTAssertEqual(summary(failure: failure).status(at: later), .refreshFailed(showing: updated))
        }
        XCTAssertTrue(summary(failure: .busy).showsTryAgain)
        XCTAssertFalse(summary().showsTryAgain)

        // While the server is down for maintenance the data is delayed from the start, and the map asks again by
        // itself: no Try again, whatever failed.
        var maintenance = summary(failure: .maintenance)
        maintenance.underMaintenance = true
        XCTAssertEqual(maintenance.status(at: updated), .delayed(showing: updated))
        XCTAssertFalse(maintenance.status(at: updated)?.isWarning ?? true)
        XCTAssertFalse(maintenance.showsTryAgain)

        // With every provider here down, there is no line, unless a refresh failed or the data is delayed.
        var down = summary()
        down.everyProviderDown = true
        XCTAssertNil(down.status(at: updated))
        XCTAssertNil(down.status(at: later))
        var downFailed = summary(failure: .timeout)
        downFailed.everyProviderDown = true
        XCTAssertEqual(downFailed.status(at: later), .refreshFailed(showing: updated))
        var downDelayed = summary(delayed: true)
        downDelayed.everyProviderDown = true
        XCTAssertEqual(downDelayed.status(at: later), .delayed(showing: updated))

        // While scooters stand faded where they were last seen and new positions of theirs are on their way,
        // an update rather than a delay or city totals; a failure first.
        let seenAt = updated.addingTimeInterval(-900)
        var updating = summary(overview: true, delayed: true)
        updating.fadedApps = [ScooterFadedApp(provider: .lime, status: ScooterLastSeenStatus(seenAt: seenAt, updating: true))]
        XCTAssertEqual(updating.status(at: later), .updating(try XCTUnwrap(ScooterLastSeenLine(updating.fadedApps))))
        XCTAssertEqual(updating.status(at: later)?.isUpdating, true)
        XCTAssertEqual(updating.status(at: later)?.isWarning, false)
        var updatingFailed = summary(failure: .timeout)
        updatingFailed.fadedApps = updating.fadedApps
        XCTAssertEqual(updatingFailed.status(at: later), .refreshFailed(showing: updated))
        XCTAssertEqual(ScooterDockStatus.live.isUpdating, false)

        // Seen on another day, as a Lime group swept days ago: with the day of the week.
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = try XCTUnwrap(TimeZone(identifier: "UTC"))
        XCTAssertEqual(ScooterDockStatus.seenTime(seenAt, now: later, calendar: utc), ScooterDockStatus.clockTime(seenAt))
        let daysAgo = updated.addingTimeInterval(-50 * 3_600)
        let withDay = ScooterDockStatus.seenTime(daysAgo, now: updated, calendar: utc)
        XCTAssertNotEqual(withDay, ScooterDockStatus.clockTime(daysAgo))
        XCTAssertTrue(withDay.hasSuffix(ScooterDockStatus.clockTime(daysAgo)), withDay)
    }

    func testEveryLanguageSaysWhenTheFadedScootersWereSeen() throws {
        // Each key with the placeholders its translations must keep, in any order the language needs.
        let keys: [(key: String, placeholders: [String])] = [
            ("Updating · faded ones seen at %@", ["%@"]),
            ("%1$@ updating · faded ones seen at %2$@", ["%1$@", "%2$@"]),
            ("%1$@ and %2$@ updating · faded ones seen at %3$@", ["%1$@", "%2$@", "%3$@"]),
            ("%1$@: faded ones last seen at %2$@", ["%1$@", "%2$@"]),
            ("%1$@ and %2$@: faded ones last seen at %3$@", ["%1$@", "%2$@", "%3$@"]),
            ("Faded ones last seen at %@", ["%@"]),
            ("updating…", []),
            ("%1$@ · last seen %2$@", ["%1$@", "%2$@"]),
            ("May have moved since", []),
            ("May have moved · new positions on the way", [])
        ]
        for language in ["en", "de", "fr", "it", "nl", "nb", "pt", "es", "is"] {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            for (key, placeholders) in keys {
                let text = strings.localizedString(forKey: key, value: "?", table: nil)
                XCTAssertNotEqual(text, "?", "\(language): \(key)")
                for placeholder in placeholders {
                    XCTAssertEqual(text.components(separatedBy: placeholder).count, 2, "\(language): \(text)")
                }
                let all = text.matches(of: /%(\d\$)?(@|lld)/).count
                XCTAssertEqual(all, placeholders.count, "\(language): \(text)")
            }
            let updating = strings.localizedString(forKey: "Updating · faded ones seen at %@", value: "?", table: nil)
            XCTAssertTrue(updating.contains(" · "), "\(language): \(updating)")
        }
    }

    func testTheDockNamesTheFadedAppsUpdatingOrNotAndTheOldestTimeOfThem() throws {
        let updated = Date(timeIntervalSince1970: 1_790_000_000)
        let early = updated.addingTimeInterval(-1_800)
        let late = updated.addingTimeInterval(-600)
        func app(_ provider: ScooterProvider, _ seenAt: Date, updating: Bool) -> ScooterFadedApp {
            ScooterFadedApp(provider: provider, status: ScooterLastSeenStatus(seenAt: seenAt, updating: updating))
        }
        func summary(_ apps: [ScooterFadedApp], overview: Bool = false, delayed: Bool = false) -> ScooterDockSummary {
            ScooterDockSummary(
                count: 3, countContext: .nearby, lastUpdated: updated, refreshFailure: nil,
                isOverview: overview, isDelayed: delayed, notices: [], hint: nil, chips: [], fadedApps: apps
            )
        }
        func line(_ status: ScooterDockStatus?) throws -> ScooterLastSeenLine {
            switch try XCTUnwrap(status) {
            case let .updating(line), let .lastSeen(line):
                return line
            default:
                return try XCTUnwrap(nil as ScooterLastSeenLine?, "Expected a line of faded scooters, got \(String(describing: status))")
            }
        }

        // One app updating, named.
        let one = summary([app(.ryde, late, updating: true)]).status(at: updated)
        XCTAssertEqual(one?.isUpdating, true)
        XCTAssertEqual(try line(one).providers, [.ryde])
        XCTAssertTrue(try XCTUnwrap(one).text.contains("Ryde"))
        XCTAssertTrue(try XCTUnwrap(one).text.contains(ScooterDockStatus.seenTime(late)))

        // Two, named both, with the oldest time of them.
        let two = summary([app(.bird, late, updating: true), app(.lime, early, updating: true)]).status(at: updated)
        XCTAssertEqual(try line(two).providers, [.bird, .lime])
        XCTAssertEqual(try line(two).seenAt, early)
        let twoText = try XCTUnwrap(two).text
        XCTAssertTrue(twoText.contains("Bird") && twoText.contains("Lime"), twoText)
        XCTAssertTrue(twoText.contains(ScooterDockStatus.seenTime(early)), twoText)

        // Three or more, none named.
        let many = summary([app(.bird, late, updating: true), app(.lime, late, updating: true), app(.voi, early, updating: true)])
            .status(at: updated)
        XCTAssertEqual(try XCTUnwrap(many).text, ScooterDockStatus.seenSentence(early) {
            String(format: String(localized: "Updating · faded ones seen at %@"), $0)
        })

        // Only the apps updating are named, and only their time is given.
        let mixed = summary([app(.bird, early, updating: false), app(.lime, late, updating: true)]).status(at: updated)
        XCTAssertEqual(mixed?.isUpdating, true)
        XCTAssertEqual(try line(mixed).providers, [.lime])
        XCTAssertEqual(try line(mixed).seenAt, late)
        XCTAssertFalse(try XCTUnwrap(mixed).text.contains("Bird"))

        // Nothing on its way: a hollow dot and the last time seen, rather than "Live" or an age.
        let idleApps = [app(.lime, early, updating: false)]
        let idle = summary(idleApps).status(at: updated)
        XCTAssertEqual(idle, .lastSeen(try XCTUnwrap(ScooterLastSeenLine(idleApps))))
        XCTAssertEqual(idle?.isLastSeen, true)
        XCTAssertEqual(idle?.isUpdating, false)
        XCTAssertEqual(idle?.isLive, false)
        let idleText = try XCTUnwrap(idle).text
        XCTAssertTrue(idleText.contains("Lime") && idleText.contains(ScooterDockStatus.seenTime(early)), idleText)
        XCTAssertNotEqual(idleText, try XCTUnwrap(one).text)
        XCTAssertEqual(summary(idleApps).status(at: updated.addingTimeInterval(3_600))?.isLastSeen, true)
        let idleTwo = summary([app(.bird, late, updating: false), app(.lime, early, updating: false)]).status(at: updated)
        XCTAssertTrue(try XCTUnwrap(idleTwo).text.contains("Bird"))
        let idleMany = summary([app(.bird, late, updating: false), app(.lime, late, updating: false),
                                app(.voi, early, updating: false)]).status(at: updated)
        XCTAssertEqual(try XCTUnwrap(idleMany).text, ScooterDockStatus.seenSentence(early) {
            String(format: String(localized: "Faded ones last seen at %@"), $0)
        })
        // A delay, once late, and city totals, come before it; an update before a delay.
        let later = updated.addingTimeInterval(ScooterDockStatus.delayedAfter)
        XCTAssertEqual(summary(idleApps, delayed: true).status(at: later), .delayed(showing: updated))
        XCTAssertEqual(summary(idleApps, overview: true).status(at: updated), .cityTotals)
        XCTAssertEqual(summary([app(.lime, early, updating: true)], delayed: true).status(at: later)?.isUpdating, true)
        // Without faded apps, as before.
        XCTAssertEqual(summary([]).status(at: updated), .live)
        XCTAssertNil(ScooterLastSeenLine([]))
        XCTAssertNil(ScooterDockStatus.updating([app(.lime, early, updating: false)]))
    }

    func testAFadedScooterTappedSaysWhoseItIsWhenItWasSeenAndThatItMayHaveMoved() {
        let now = Date(timeIntervalSince1970: 1_790_000_000)
        let seenAt = now.addingTimeInterval(-600)
        let idle = ScooterLastSeenTip(provider: .ryde, status: ScooterLastSeenStatus(seenAt: seenAt, updating: false), now: now)
        XCTAssertEqual(idle.title, String(
            format: String(localized: "%1$@ · last seen %2$@"), "Ryde", ScooterDockStatus.seenTime(seenAt, now: now)
        ))
        XCTAssertTrue(idle.title.hasPrefix("Ryde"))
        XCTAssertEqual(idle.body, String(localized: "May have moved since"))
        let updating = ScooterLastSeenTip(provider: .ryde, status: ScooterLastSeenStatus(seenAt: seenAt, updating: true), now: now)
        XCTAssertEqual(updating.title, idle.title)
        XCTAssertEqual(updating.body, String(localized: "May have moved · new positions on the way"))
        XCTAssertNotEqual(updating.body, idle.body)
        // Seen on another day: with the day of the week.
        let daysAgo = ScooterLastSeenTip(
            provider: .lime,
            status: ScooterLastSeenStatus(seenAt: now.addingTimeInterval(-50 * 3_600), updating: false),
            now: now
        )
        XCTAssertTrue(daysAgo.title.contains(ScooterDockStatus.seenTime(now.addingTimeInterval(-50 * 3_600), now: now)))
        XCTAssertNotEqual(
            ScooterDockStatus.seenTime(now.addingTimeInterval(-50 * 3_600), now: now),
            ScooterDockStatus.clockTime(now.addingTimeInterval(-50 * 3_600))
        )
    }

    /// A time on another day stands with its day before the sentence's word, "last seen Sun at 14:02", where it read
    /// "last seen at Sun 14:02", in every sentence and language, as on the web and on Android.
    @MainActor
    func testATimeOnAnotherDayPutsTheDayBeforeTheSentencesWord() throws {
        defer { ScooterLanguage.current = .atLaunch }
        let now = Date()
        let seenAt = now.addingTimeInterval(-3 * 86_400)
        // What stands before the day, and the word between it and the time.
        let sentences: [(ScooterLanguage, before: String, word: String)] = [
            (.en, "Faded ones last seen", " at"),
            (.de, "Blasse Fahrzeuge: Stand", ","),
            (.fr, "En pâle, positions de", " à"),
            (.it, "Posizioni sbiadite rilevate", " alle"),
            (.nl, "Vervaagd: laatst gezien", " om"),
            (.nb, "Bleke sist sett", " kl."),
            (.pt, "Esbatidas: vistas pela última vez", " às"),
            (.es, "Posiciones tenues registradas el", " a las"),
            (.is, "Dauf tákn: staðan", " kl.")
        ]
        XCTAssertEqual(Set(sentences.map(\.0)), Set(ScooterLanguage.allCases))
        for (language, before, word) in sentences {
            ScooterLanguage.current = language
            let day = seenAt.formatted(Date.FormatStyle(locale: language.locale).weekday(.abbreviated))
            let line = try XCTUnwrap(ScooterLastSeenLine([ScooterProvider.lime, .bird, .dott].map {
                ScooterFadedApp(provider: $0, status: ScooterLastSeenStatus(seenAt: seenAt, updating: false))
            }))
            XCTAssertEqual(line.text(updating: false, now: now), "\(before) \(day)\(word) \(ScooterDockStatus.clockTime(seenAt))")
        }
        ScooterLanguage.current = .fr
        let day = seenAt.formatted(Date.FormatStyle(locale: ScooterLanguage.fr.locale).weekday(.abbreviated))
        let time = ScooterDockStatus.clockTime(seenAt)
        let one = ScooterProviderEntry.Faded(count: 1, seenAt: seenAt, updating: true)
        XCTAssertEqual(one.accessibilityText, "1 en pâle, position de \(day) à \(time), mise à jour en cours.")
        XCTAssertEqual(ScooterProviderEntry.Faded(count: 1, seenAt: seenAt, updating: false).note(counted: true), "position de \(day) à \(time)")
        XCTAssertEqual(
            ScooterLastSeenTip(provider: .lime, status: ScooterLastSeenStatus(seenAt: seenAt, updating: false), now: now).title,
            "Lime · position de \(day) à \(time)"
        )
    }

    func testDockStatusTextCarriesTheTimeOrTheMinutes() {
        let updated = Date(timeIntervalSince1970: 1_790_000_000)
        let time = ScooterDockStatus.clockTime(updated)

        XCTAssertFalse(time.isEmpty)
        for status in [
            ScooterDockStatus.refreshFailed(showing: updated),
            .offline(showing: updated),
            .delayed(showing: updated),
            .updatedAt(updated)
        ] {
            XCTAssertTrue(status.text.contains(time), status.text)
        }
        XCTAssertTrue(ScooterDockStatus.updatedMinutesAgo(7).text.contains("7"))
        XCTAssertEqual(ScooterDockStatus.live.text, String(localized: "Live"))
        XCTAssertEqual(ScooterDockStatus.cityTotals.text, String(localized: "City totals · refreshed hourly"))

        XCTAssertTrue(ScooterDockStatus.live.isLive)
        XCTAssertFalse(ScooterDockStatus.updatedMinutesAgo(2).isLive)
        XCTAssertTrue(ScooterDockStatus.refreshFailed(showing: updated).isWarning)
        XCTAssertTrue(ScooterDockStatus.offline(showing: updated).isWarning)
        XCTAssertFalse(ScooterDockStatus.delayed(showing: updated).isWarning)

        let body = ScooterDockStatus.outOfDateBody(.offline, lastUpdate: updated)
        XCTAssertTrue(body.contains(time))
        XCTAssertTrue(body.hasSuffix(ScooterLoadFailure.offline.message))
    }

    func testDelayedDataNamesTheOneAppLateWithItsOwnTime() throws {
        let now = Date(timeIntervalSince1970: 1_790_000_000)
        func ago(_ minutes: Double) -> Date { now.addingTimeInterval(-minutes * 60) }
        func status(
            _ staleApps: [ScooterProvider: Date]?,
            stale: Bool = true,
            answeredAt: Date = now.addingTimeInterval(-12 * 60)
        ) -> ScooterDockStatus? {
            var summary = ScooterDockSummary(
                count: 22, countContext: .nearby, lastUpdated: answeredAt, refreshFailure: nil,
                isOverview: false, isDelayed: stale, notices: [], hint: nil, chips: []
            )
            summary.staleApps = staleApps
            return summary.status(at: now)
        }

        // Lime's positions 12 minutes old; Voi's, collected again, a minute old: Lime is named, with its own time.
        XCTAssertEqual(status([.lime: ago(12), .voi: ago(1)]), .delayed(showing: ago(12), app: .lime))
        // Its time, even in an answer of a minute ago.
        XCTAssertEqual(status([.lime: ago(9)], answeredAt: ago(1)), .delayed(showing: ago(9), app: .lime))
        // From five minutes late, as the answer as a whole.
        XCTAssertEqual(status([.lime: ago(5)]), .delayed(showing: ago(5), app: .lime))
        XCTAssertEqual(status([.lime: now.addingTimeInterval(-299)]), .updatedMinutesAgo(12))
        // Two late or more: the data is, from the oldest's time.
        XCTAssertEqual(status([.lime: ago(7), .voi: ago(12)]), .delayed(showing: ago(12)))
        XCTAssertEqual(status([.lime: ago(7), .voi: ago(12), .bolt: ago(30)]), .delayed(showing: ago(30)))
        // None late: stale for an app with nothing shown yet, or renewed on time, or a time ahead of this
        // clock, which is now's. Not delayed: the answer's age says enough.
        XCTAssertEqual(status([:]), .updatedMinutesAgo(12))
        XCTAssertEqual(status([.voi: ago(1)]), .updatedMinutesAgo(12))
        XCTAssertEqual(status([.lime: now.addingTimeInterval(600)]), .updatedMinutesAgo(12))
        // An answer that does not name them, as city totals, an older server's or the one kept from before:
        // delayed as a whole, from its own time, as before.
        XCTAssertEqual(status(nil), .delayed(showing: ago(12)))
        XCTAssertEqual(status(nil, answeredAt: ago(4)), .updatedMinutesAgo(4))
        // Not stale: nothing is delayed.
        XCTAssertEqual(status([.lime: ago(12)], stale: false), .updatedMinutesAgo(12))
        XCTAssertEqual(status(nil, stale: false), .updatedMinutesAgo(12))

        // The line names the app, with the time as the other delayed line writes it, and is no warning.
        let named = ScooterDockStatus.delayed(showing: ago(12), app: .lime)
        let time = ScooterDockStatus.clockTime(ago(12))
        XCTAssertEqual(named.text, String(
            format: String(localized: "%1$@ data delayed · showing %2$@"), ScooterProvider.lime.name, time
        ))
        XCTAssertTrue(named.text.contains(ScooterProvider.lime.name), named.text)
        XCTAssertTrue(named.text.contains(time), named.text)
        XCTAssertEqual(named.briefText, named.text)
        XCTAssertFalse(named.isWarning)
        XCTAssertEqual(
            ScooterDockStatus.delayed(showing: ago(12)).text,
            String(format: String(localized: "Data delayed · showing %@"), time)
        )

        // Every language names the app and the time.
        for language in ["en", "de", "fr", "it", "nl", "nb", "pt", "es", "is"] {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            let text = strings.localizedString(forKey: "%1$@ data delayed · showing %2$@", value: "?", table: nil)
            XCTAssertNotEqual(text, "?", language)
            for placeholder in ["%1$@", "%2$@"] {
                XCTAssertEqual(text.components(separatedBy: placeholder).count, 2, "\(language): \(text)")
            }
            XCTAssertEqual(text.matches(of: /%(\d\$)?(@|lld)/).count, 2, "\(language): \(text)")
            XCTAssertTrue(text.contains(" · "), "\(language): \(text)")
        }
    }

    func testAStaleAnswerNamesTheAppsLateOnThisDevicesClock() throws {
        let iso = ISO8601DateFormatter()
        let limeAt = try XCTUnwrap(iso.date(from: "2026-11-07T15:44:00Z"))
        let voiAt = try XCTUnwrap(iso.date(from: "2026-11-07T15:55:30Z"))
        func response(stale: Bool, staleProviders: String?) throws -> ScooterResponse {
            let field = staleProviders.map { #", "staleProviders": \#($0)"# } ?? ""
            return try JSONDecoder().decode(ScooterAPIResponsePayload.self, from: Data(#"""
            {"vehicles": [], "clusters": [], "providers": {}, "meta": {"partial": false, "stale": \#(stale),
             "failedSources": [], "sources": {}, "generatedAt": "2026-11-07T15:58:00.000Z",
             "truncated": false, "totalVehicles": 0, "mode": "vehicles"\#(field)}}
            """#.utf8)).model
        }

        let named = try response(stale: true, staleProviders: #"""
            {"lime": "2026-11-07T15:44:00.000Z", "voi": "2026-11-07T15:55:30Z",
             "an-app-unknown-here": "2026-11-07T15:40:00Z", "bird": "not a time"}
            """#)
        XCTAssertEqual(named.meta?.staleProviders?["lime"], "2026-11-07T15:44:00.000Z")
        // Each app's, on this device's clock; an app this build does not know, or a time it cannot read, is left out.
        XCTAssertEqual(named.staleProviderTimes(), [.lime: limeAt, .voi: voiAt])
        var ahead = named
        ahead.clockOffset = 120
        XCTAssertEqual(ahead.staleProviderTimes()?[.lime], limeAt.addingTimeInterval(120))
        // Never later than the answer came.
        let received = limeAt.addingTimeInterval(60)
        XCTAssertEqual(ahead.staleProviderTimes(receivedAt: received), [.lime: received, .voi: received])
        // Stale for apps with nothing shown yet: none named, which is not the same as none said.
        XCTAssertEqual(try response(stale: true, staleProviders: "{}").staleProviderTimes(), [:])
        // A server that does not say, and an answer that is not stale.
        XCTAssertNil(try response(stale: true, staleProviders: nil).staleProviderTimes())
        XCTAssertNil(try response(stale: true, staleProviders: nil).meta?.staleProviders)
        XCTAssertNil(try response(stale: false, staleProviders: #"{"lime": "2026-11-07T15:44:00Z"}"#).staleProviderTimes())
    }

    func testCountLabelsHaveSingularAndPluralFormsForBothContexts() {
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 1), String(localized: "scooter nearby"))
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 22), String(localized: "scooters nearby"))
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 0), String(localized: "scooters nearby"))
        XCTAssertEqual(ScooterCountContext.onThisMap.label(for: 1), String(localized: "scooter on this map"))
        XCTAssertEqual(ScooterCountContext.onThisMap.label(for: 2), String(localized: "scooters on this map"))
        XCTAssertNotEqual(ScooterDockHint.tapCity.text, ScooterDockHint.emptyArea.text)

        // French counts nothing in the singular: "0 trottinette à proximité".
        XCTAssertEqual([0, 1, 2].map { ScooterPlural.isSingular($0, language: "fr") }, [true, true, false])
        for language in ["en", "de", "it", "pt", "es", "is"] {
            XCTAssertEqual(
                [0, 1, 2].map { ScooterPlural.isSingular($0, language: language) },
                [false, true, false],
                language
            )
        }
        // Icelandic counts 21, 31 and 101 in the singular, but not 11: "21 rafskúta".
        XCTAssertEqual([11, 21, 31, 101, 111].map { ScooterPlural.isSingular($0, language: "is") }, [false, true, true, true, false])
        XCTAssertFalse(ScooterPlural.isSingular(21, language: "pt"))
        XCTAssertEqual(
            ScooterCountContext.nearby.label(for: 0, language: "fr"),
            String(localized: "scooter nearby")
        )
        XCTAssertEqual(
            ScooterCountContext.onThisMap.label(for: 0, language: "fr"),
            String(localized: "scooter on this map")
        )
        XCTAssertEqual(
            ScooterCountContext.onThisMap.label(for: 2, language: "fr"),
            String(localized: "scooters on this map")
        )
        XCTAssertTrue(["en", "de", "fr", "it", "nl", "nb", "pt", "es", "is"].contains(ScooterPlural.language))
    }

    func testTheCoverageCardCountsEachCityOfTheCatalogsOnceAndTheirCountries() {
        let cities = ScooterCityCatalog.cities
        XCTAssertEqual(ScooterCityCatalog.cityCount, cities.count)
        XCTAssertEqual(Set(cities.map(\.id)).count, cities.count)
        XCTAssertEqual(ScooterCityCatalog.countryCount, Set(cities.map(\.countryCode)).count)
        XCTAssertTrue(cities.contains { $0.countryCode == "CH" })
        // Beryl's one feed for Bournemouth, Christchurch and Poole counts three towns.
        for id in ["gb:Bournemouth", "gb:Christchurch", "gb:Poole"] {
            XCTAssertEqual(cities.filter { $0.id == id }.count, 1, id)
        }

        defer { ScooterLanguage.current = .atLaunch }
        ScooterLanguage.current = .en
        // Over a thousand, the count takes the region's grouping: 1,005 or 1'005.
        let cityTotal = ScooterCityCatalog.cityCount.formatted(.number.locale(ScooterLanguage.current.locale))
        XCTAssertEqual(
            ScooterCoverageSummary.text(),
            held("ScootRadar covers \(cityTotal) cities in \(ScooterCityCatalog.countryCount) countries.")
        )
    }

    /// A sentence as written here, each count held to its noun by a no-break space.
    private func held(_ sentence: String) -> String {
        sentence.replacingOccurrences(of: #"(\d) "#, with: "$1\u{00A0}", options: .regularExpression)
    }

    func testTheCoverageSentenceGivesEachCountItsOwnFormInEveryLanguage() {
        defer { ScooterLanguage.current = .atLaunch }
        let sentences: [ScooterLanguage: (many: String, one: String)] = [
            .en: ("ScootRadar covers 186 cities in 17 countries.", "ScootRadar covers 1 city in 1 country."),
            .de: ("ScootRadar deckt 186 Städte in 17 Ländern ab.", "ScootRadar deckt 1 Stadt in 1 Land ab."),
            .fr: ("ScootRadar couvre 186 villes dans 17 pays.", "ScootRadar couvre 1 ville dans 1 pays."),
            .it: ("ScootRadar copre 186 città in 17 paesi.", "ScootRadar copre 1 città in 1 paese."),
            .nl: ("ScootRadar werkt in 186 steden in 17 landen.", "ScootRadar werkt in 1 stad in 1 land."),
            .nb: ("ScootRadar dekker 186 byer i 17 land.", "ScootRadar dekker 1 by i 1 land."),
            .pt: ("O ScootRadar abrange 186 cidades em 17 países.", "O ScootRadar abrange 1 cidade em 1 país."),
            .es: ("ScootRadar cubre 186 ciudades en 17 países.", "ScootRadar cubre 1 ciudad en 1 país."),
            .is: ("ScootRadar nær yfir 186 staði í 17 löndum.", "ScootRadar nær yfir 1 stað í 1 landi."),
        ]
        XCTAssertEqual(Set(sentences.keys), Set(ScooterLanguage.allCases))
        for (language, sentence) in sentences {
            ScooterLanguage.current = language
            XCTAssertEqual(ScooterCoverageSummary.text(cities: 186, countries: 17), held(sentence.many), language.rawValue)
            XCTAssertEqual(ScooterCoverageSummary.text(cities: 1, countries: 1), held(sentence.one), language.rawValue)
        }

        // Icelandic counts 21 in the singular, but not 11 or 22, and each count picks its own form.
        ScooterLanguage.current = .is
        XCTAssertEqual(ScooterCoverageSummary.text(cities: 21, countries: 21), held("ScootRadar nær yfir 21 stað í 21 landi."))
        XCTAssertEqual(ScooterCoverageSummary.text(cities: 22, countries: 22), held("ScootRadar nær yfir 22 staði í 22 löndum."))
        XCTAssertEqual(ScooterCoverageSummary.text(cities: 11, countries: 11), held("ScootRadar nær yfir 11 staði í 11 löndum."))
        XCTAssertEqual(ScooterCoverageSummary.text(cities: 186, countries: 21), held("ScootRadar nær yfir 186 staði í 21 landi."))
        XCTAssertEqual(ScooterCoverageSummary.text(cities: 21, countries: 17), held("ScootRadar nær yfir 21 stað í 17 löndum."))
        ScooterLanguage.current = .en
        XCTAssertEqual(ScooterCoverageSummary.text(cities: 21, countries: 21), held("ScootRadar covers 21 cities in 21 countries."))
    }

    func testTheCoverageSentenceKeepsEachCountOnTheLineOfItsNounInEveryLanguage() throws {
        defer { ScooterLanguage.current = .atLaunch }
        let held = try NSRegularExpression(pattern: #"\d\u00A0\p{L}"#)
        let counts = [(ScooterCityCatalog.cityCount, ScooterCityCatalog.countryCount), (1, 1), (21, 22), (1200, 17)]
        for language in ScooterLanguage.allCases {
            ScooterLanguage.current = language
            for (cities, countries) in counts {
                let sentence = ScooterCoverageSummary.text(cities: cities, countries: countries)
                let whole = NSRange(sentence.startIndex..., in: sentence)
                XCTAssertNil(sentence.range(of: #"\d "#, options: .regularExpression), "\(language.rawValue): \(sentence)")
                XCTAssertEqual(held.numberOfMatches(in: sentence, range: whole), 2, "\(language.rawValue): \(sentence)")
            }
        }
    }

    /// A group of one was read "1 scooters": it takes the words of "%@, one scooter", without the city.
    func testAGroupOfOneIsReadInTheSingularInEveryLanguage() throws {
        for language in ScooterLanguage.allCases {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language.rawValue, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            for kind in ["scooter", "bike", "vehicle"] {
                let named = strings.localizedString(forKey: "%@, one \(kind)", value: "?", table: nil)
                let alone = strings.localizedString(forKey: "One \(kind)", value: "?", table: nil)
                // Dutch writes "één" and, with a capital, "Eén".
                XCTAssertEqual(
                    "%@, \(alone)".compare(named, options: [.caseInsensitive, .diacriticInsensitive]), .orderedSame,
                    "\(language.rawValue): \(alone), \(named)"
                )
                XCTAssertEqual(alone.first?.isUppercase, true, "\(language.rawValue): \(alone)")
            }
        }
    }

    func testPercentagesAndTheShownStateReadAsOnTheWeb() throws {
        for language in ["en", "de", "fr", "it", "nl", "nb", "pt", "es", "is"] {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            // A scooter's battery, "82%", as the web writes it in every language.
            XCTAssertEqual(strings.localizedString(forKey: "%lld%%", value: nil, table: nil), "%lld%%", language)
        }
        let german = try XCTUnwrap(Bundle.main.path(forResource: "de", ofType: "lproj").flatMap(Bundle.init(path:)))
        XCTAssertEqual(german.localizedString(forKey: "Shown", value: nil, table: nil), "Eingeblendet")
        XCTAssertEqual(german.localizedString(forKey: "Hidden", value: nil, table: nil), "Ausgeblendet")
    }

    func testSettingsListTheLanguagesByTheirOwnNamesAndNameThemInTheLanguageShown() {
        XCTAssertEqual(
            ScooterLanguage.byName.map(\.name),
            ["Deutsch", "English", "Español", "Français", "Íslenska", "Italiano", "Nederlands", "Norsk", "Português"]
        )
        XCTAssertEqual(Set(ScooterLanguage.byName), Set(ScooterLanguage.allCases))

        XCTAssertEqual(ScooterLanguage.de.name(in: .fr), "Allemand")
        XCTAssertEqual(ScooterLanguage.de.name(in: .it), "Tedesco")
        XCTAssertEqual(ScooterLanguage.is.name(in: .en), "Icelandic")
        XCTAssertEqual(ScooterLanguage.is.name(in: .nl), "IJslands")
        XCTAssertEqual(ScooterLanguage.nb.name(in: .en), "Norwegian")
        XCTAssertEqual(ScooterLanguage.en.name(in: .is), "Enska")
        // A language shown in itself has no second name.
        for language in ScooterLanguage.allCases {
            XCTAssertNil(language.name(in: language), language.rawValue)
        }
    }

    func testAutomaticPicksTheFirstOfTheIPhonesLanguagesTheAppIsTranslatedInto() {
        XCTAssertEqual(ScooterLanguage(preferences: ["ja-JP", "de-CH", "fr-CH"]), .de)
        XCTAssertEqual(ScooterLanguage(preferences: ["pt-BR"]), .pt)
        XCTAssertEqual(ScooterLanguage(preferences: ["es-419"]), .es)
        XCTAssertEqual(ScooterLanguage(preferences: ["nb-NO", "en"]), .nb)
        XCTAssertEqual(ScooterLanguage(preferences: ["is-IS"]), .is)
        XCTAssertEqual(ScooterLanguage(preferences: ["ja-JP", "zh-Hans-CN"]), .en)
        XCTAssertEqual(ScooterLanguage(preferences: []), .en)
        XCTAssertFalse(ScooterLanguage.iPhoneLanguages.isEmpty)

        // The app follows the iPhone until its own defaults name a language,
        // as its Settings or the iPhone's write it.
        XCTAssertEqual(ScooterLanguageChoice(appDefaults: [:], shown: .de), .automatic)
        XCTAssertEqual(ScooterLanguageChoice(appDefaults: ["has-located-once": true], shown: .de), .automatic)
        XCTAssertEqual(ScooterLanguageChoice(appDefaults: ["AppleLanguages": ["fr"]], shown: .fr), .language(.fr))
    }

    func testTheIPhonesLanguagesStayTheIPhonesOnceTheAppHasOneOfItsOwn() {
        // Automatic says "English, the language of your iPhone" after French
        // was chosen for the app, not "Français": Locale.preferredLanguages
        // would give the app's.
        let iPhone = ScooterLanguage.iPhoneLanguages
        let chosen = iPhone.first?.hasPrefix("is") == true ? "nl" : "is"
        let appDefaults = Bundle.main.bundleIdentifier.flatMap(UserDefaults.standard.persistentDomain(forName:))
        UserDefaults.standard.set([chosen], forKey: ScooterLanguageChoice.key)
        defer { UserDefaults.standard.set(appDefaults?[ScooterLanguageChoice.key], forKey: ScooterLanguageChoice.key) }

        XCTAssertEqual(Locale.preferredLanguages.first, chosen)
        XCTAssertEqual(ScooterLanguage.iPhoneLanguages, iPhone)
    }

    func testAutomaticIsDarkFromHalfAnHourAfterSunsetToHalfAnHourBeforeSunrise() throws {
        let iso = ISO8601DateFormatter()
        func isDark(_ time: String, in place: GeoPoint) throws -> Bool {
            ScooterDaylight.isDark(at: try XCTUnwrap(iso.date(from: time)), in: place)
        }
        // In Zurich the sun sets at 18:23 on 24 October 2026 and rises at
        // 06:58 the next morning, once the clocks have gone back.
        let zurich = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        XCTAssertFalse(try isDark("2026-10-24T12:00:00+02:00", in: zurich))
        XCTAssertFalse(try isDark("2026-10-24T18:45:00+02:00", in: zurich))
        XCTAssertTrue(try isDark("2026-10-24T19:00:00+02:00", in: zurich))
        XCTAssertTrue(try isDark("2026-10-25T03:00:00+01:00", in: zurich))
        XCTAssertTrue(try isDark("2026-10-25T06:15:00+01:00", in: zurich))
        XCTAssertFalse(try isDark("2026-10-25T06:40:00+01:00", in: zurich))

        // In Trondheim at midsummer it sets at 23:37 and rises at 03:02: dark for two and a half hours.
        let trondheim = GeoPoint(latitude: 63.4305, longitude: 10.3951)
        XCTAssertFalse(try isDark("2026-06-20T23:55:00+02:00", in: trondheim))
        XCTAssertTrue(try isDark("2026-06-21T01:00:00+02:00", in: trondheim))
        XCTAssertFalse(try isDark("2026-06-21T02:45:00+02:00", in: trondheim))

        // In Tromsø it never sets at midsummer and never rises at midwinter.
        let tromso = GeoPoint(latitude: 69.6492, longitude: 18.9553)
        XCTAssertFalse(try isDark("2026-06-21T00:30:00+02:00", in: tromso))
        XCTAssertTrue(try isDark("2026-12-21T12:00:00+01:00", in: tromso))
        // Days before, an hour and three quarters of sun, from 10:39 to 12:23, and light half an hour either side.
        XCTAssertTrue(try isDark("2026-11-25T10:00:00+01:00", in: tromso))
        XCTAssertFalse(try isDark("2026-11-25T10:15:00+01:00", in: tromso))
        XCTAssertFalse(try isDark("2026-11-25T12:45:00+01:00", in: tromso))
        XCTAssertTrue(try isDark("2026-11-25T13:00:00+01:00", in: tromso))
    }

    func testOnlyAutomaticGoesByTheSun() throws {
        let zurich = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        let night = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-10-24T23:00:00+02:00"))
        let noon = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-10-24T12:00:00+02:00"))
        XCTAssertEqual(ScooterAppearance.sun.interfaceStyle(at: night, in: zurich), .dark)
        XCTAssertEqual(ScooterAppearance.sun.interfaceStyle(at: noon, in: zurich), .light)
        for date in [night, noon] {
            XCTAssertEqual(ScooterAppearance.system.interfaceStyle(at: date, in: zurich), .unspecified)
            XCTAssertEqual(ScooterAppearance.light.interfaceStyle(at: date, in: zurich), .light)
            XCTAssertEqual(ScooterAppearance.dark.interfaceStyle(at: date, in: zurich), .dark)
        }
    }

    func testEveryLanguageWritesTheLanguageChoices() throws {
        let keys = [
            "Automatic (language)",
            "%@, the language of your iPhone",
            "Follows your iPhone’s language, if you change it there."
        ]
        for language in ScooterLanguage.allCases {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language.rawValue, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            for key in keys {
                let text = strings.localizedString(forKey: key, value: "?", table: nil)
                XCTAssertNotEqual(text, "?", "\(language.rawValue): \(key)")
                XCTAssertEqual(text.contains("%@"), key.contains("%@"), "\(language.rawValue): \(text)")
            }
        }
        // Italian says Auto of the appearance, whose tile is narrow, and Automatica of the language: "lingua" is feminine.
        let italian = try XCTUnwrap(Bundle.main.path(forResource: "it", ofType: "lproj").flatMap(Bundle.init(path:)))
        XCTAssertEqual(italian.localizedString(forKey: "Automatic", value: nil, table: nil), "Auto")
        XCTAssertEqual(italian.localizedString(forKey: "Automatic (language)", value: nil, table: nil), "Automatica")
        // English says Auto too: on a phone 375 wide, Automatic was set at its smallest beside the check, and cut to
        // "Autom…" from the first larger text size (9 November 2026). The language row keeps the whole word.
        let english = try XCTUnwrap(Bundle.main.path(forResource: "en", ofType: "lproj").flatMap(Bundle.init(path:)))
        XCTAssertEqual(english.localizedString(forKey: "Automatic", value: nil, table: nil), "Auto")
        XCTAssertEqual(english.localizedString(forKey: "Automatic (language)", value: nil, table: nil), "Automatic")
    }

    /// "Auto" in Settings › Appearance and Settings › Units is read aloud as the whole word, in every language: in
    /// German, Dutch, Norwegian and Italian "Auto" alone also means a car (week review, choice 16).
    func testAutoInSettingsIsReadAloudAsTheWholeWordInEveryLanguage() throws {
        let expected = [
            "en": "Automatic", "de": "Automatisch", "fr": "Automatique", "it": "Automatico", "nl": "Automatisch",
            "nb": "Automatisk", "pt": "Automático", "es": "Automático", "is": "Sjálfvirkt"
        ]
        XCTAssertEqual(Set(expected.keys), Set(ScooterLanguage.allCases.map(\.rawValue)))
        for language in ScooterLanguage.allCases {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language.rawValue, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            // What the tile and the segment show stays as it was.
            XCTAssertEqual(strings.localizedString(forKey: "Automatic", value: nil, table: nil), "Auto", language.rawValue)
            XCTAssertEqual(
                strings.localizedString(forKey: "Automatic (read aloud)", value: "?", table: nil),
                expected[language.rawValue], language.rawValue
            )
        }
        let spoken = String(localized: "Automatic (read aloud)")
        XCTAssertEqual(ScooterAppearance.sun.label, String(localized: "Automatic"))
        XCTAssertEqual(ScooterAppearance.sun.spokenLabel, spoken)
        // Automatic says what it measures in: "Auto (km)", read "Automatic (Kilometres)".
        let miles = ScooterUnits.automaticMiles()
        XCTAssertEqual(ScooterUnits.automatic.label, "\(String(localized: "Automatic")) (\(miles ? "mi" : "km"))")
        XCTAssertEqual(
            ScooterUnits.automatic.spokenLabel,
            "\(spoken) (\(String(localized: miles ? "Miles" : "Kilometres")))"
        )
        // The others read as they show.
        XCTAssertEqual(ScooterAppearance.system.spokenLabel, ScooterAppearance.system.label)
        XCTAssertEqual(ScooterAppearance.dark.spokenLabel, ScooterAppearance.dark.label)
    }

    /// Automatic measures in the region's system, or in the one chosen in iOS's settings, which the locale carries.
    func testAutomaticUnitsAreTheLocalesOwn() {
        XCTAssertTrue(ScooterUnits.automaticMiles(in: Locale(identifier: "en_US")))
        XCTAssertTrue(ScooterUnits.automaticMiles(in: Locale(identifier: "en_GB")))
        XCTAssertFalse(ScooterUnits.automaticMiles(in: Locale(identifier: "de_CH")))
        XCTAssertFalse(ScooterUnits.automaticMiles(in: Locale(identifier: "en_CH")))
        var british = Locale.Components(identifier: "en_GB")
        british.measurementSystem = .metric
        XCTAssertFalse(ScooterUnits.automaticMiles(in: Locale(components: british)))
        var swiss = Locale.Components(identifier: "de_CH")
        swiss.measurementSystem = .uk
        XCTAssertTrue(ScooterUnits.automaticMiles(in: Locale(components: swiss)))
    }

    func testFrenchAndItalianNameTheOperatorWithOneWordAndFrenchShowsNothingInTheSingular() throws {
        func strings(_ language: String) throws -> Bundle {
            try XCTUnwrap(Bundle.main.path(forResource: language, ofType: "lproj").flatMap(Bundle.init(path:)))
        }
        let french = try strings("fr")
        let italian = try strings("it")
        let pricing = "Pricing can vary. Confirm the final price and pass eligibility in the provider app before riding."

        XCTAssertEqual(french.localizedString(forKey: "Show 0 scooters", value: nil, table: nil), "Afficher 0 trottinette")
        XCTAssertEqual(italian.localizedString(forKey: "Show 0 scooters", value: nil, table: nil), "Mostra 0 monopattini")
        XCTAssertTrue(french.localizedString(forKey: pricing, value: nil, table: nil).contains("l’app de l’opérateur"))
        XCTAssertTrue(italian.localizedString(forKey: pricing, value: nil, table: nil).contains("nell’app dell’operatore"))
    }

    // From release 1.5.5 the catalog has the towns of bikes alone, as Paris, and the areas of bikes alone, as Lime's
    // e-bike zones past London's scooter zone, apart from the scooters': they count with bikes chosen, and a town
    // found by the search is shown whole (docs/bikes-catalog-plan.md).
    func testTheTownsAndAreasOfBikesAloneCountOnlyWithBikesChosen() throws {
        let paris = try XCTUnwrap(ScooterCityCatalog.bikeCities.first { $0.id == "fr:Paris" })
        XCTAssertFalse(ScooterCityCatalog.cities.contains { $0.id == "fr:Paris" })
        XCTAssertFalse(ScooterCityCatalog.contains(paris.center))
        XCTAssertTrue(ScooterCityCatalog.contains(paris.center, bikes: true))
        let view = GeoBounds(
            south: paris.center.latitude - 0.01, west: paris.center.longitude - 0.01,
            north: paris.center.latitude + 0.01, east: paris.center.longitude + 0.01
        )
        XCTAssertEqual(ScooterProviderCoverage.providers(in: view), [])
        // Lime's Paris, counted at its parking spots, is a bike area of its own since the bike stations (8ddbb72a),
        // and Vélib's docked bikes are Paris's since the held bike feeds came on the map (4080b5e5).
        XCTAssertEqual(ScooterProviderCoverage.providers(in: view, bikes: true), [.dott, .lime, .voi, .velib])
        // The nearest cities are those "Cities with scooters" lists, as on the web.
        XCTAssertNotEqual(ScooterCityCatalog.nearest(to: paris.center, count: 1).first?.city.id, "fr:Paris")
        XCTAssertEqual(ScooterCityCatalog.city(centredAt: paris.center)?.id, "fr:Paris")
        XCTAssertEqual(ScooterCityCatalog.city(linkedAt: paris.center)?.id, "fr:Paris")
        // Only scooters count the scooter towns and their countries.
        XCTAssertEqual(ScooterCityCatalog.cityCount, ScooterCityCatalog.cities.count)

        // A place there is covered, as the website's search answers: with scooters chosen the dock offers its bikes, and
        // the search bar names no scooters.
        let place = paris.destination
        XCTAssertTrue(place.isCovered)
        XCTAssertTrue(MapDestination(title: "Paris", point: paris.center).isCovered)
        XCTAssertEqual(ScooterSearchBarState.place(place).subtitle(kinds: .scooters), "Tap to search a city or address")
        XCTAssertEqual(ScooterSearchBarState.place(place).subtitle(kinds: .bikes), "Bikes near this place")

        // Lime's e-bikes past London's scooter zone, by Borehamwood.
        let borehamwood = GeoPoint(latitude: 51.67, longitude: -0.28)
        let london = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "gb:London" })
        XCTAssertFalse(london.bounds.contains(borehamwood))
        XCTAssertFalse(ScooterProviderCoverage.contains(latitude: borehamwood.latitude, longitude: borehamwood.longitude))
        XCTAssertTrue(ScooterProviderCoverage.contains(latitude: borehamwood.latitude, longitude: borehamwood.longitude, bikes: true))
    }

    private func swissView(_ latitude: Double, _ longitude: Double, half: Double = 0.01) -> GeoBounds {
        GeoBounds(south: latitude - half, west: longitude - half * 1.5, north: latitude + half, east: longitude + half * 1.5)
    }

    // As swissProvidersForViewport on the web since 15 December 2026: a Swiss view lists the operators of the town in
    // it, not all seven Swiss ones. Bird left Zürich on 7 December 2026; Bern and Winterthur have Voi alone, St. Gallen
    // Dott.
    func testASwissViewListsTheOperatorsOfTheTownInIt() {
        XCTAssertEqual(ScooterProviderCoverage.swissProviders(in: swissView(47.3769, 8.5417)), [.bolt, .dott, .hopp, .lime, .voi, .publibike])
        XCTAssertEqual(ScooterProviderCoverage.swissProviders(in: swissView(46.948, 7.4474)), [.voi])
        XCTAssertEqual(ScooterProviderCoverage.swissProviders(in: swissView(47.4997, 8.7241)), [.voi])
        XCTAssertEqual(ScooterProviderCoverage.swissProviders(in: swissView(47.4239, 9.3748)), [.dott])
        XCTAssertTrue(ScooterProviderCoverage.swissProviders(in: swissView(47.5596, 7.5886)).contains(.bird))
        // The filters' list follows: no Bird in Zürich or Bern.
        XCTAssertFalse(ScooterProviderCoverage.providers(in: swissView(47.3769, 8.5417)).contains(.bird))
        XCTAssertEqual(ScooterProviderCoverage.providers(in: swissView(46.948, 7.4474)), [.voi])
    }

    // Central Winterthur, 2 km from its centre: Zürich's and Frauenfeld's padded boxes meet the view too, and
    // Winterthur's holds Kloten's and Opfikon's.
    func testASwissViewHoldingNoTownCentreTakesTheNearestTownMeetingIt() {
        XCTAssertEqual(ScooterProviderCoverage.swissProviders(in: swissView(47.49, 8.735, half: 0.004)), [.voi])
    }

    func testAWideSwissViewJoinsTheTownsInItAndNoneIsListedAbroad() {
        let switzerland = GeoBounds(south: 45.8, west: 5.9, north: 47.8, east: 10.5)
        XCTAssertEqual(ScooterProviderCoverage.swissProviders(in: switzerland), ScooterProviderCoverage.swissProviders)
        XCTAssertEqual(ScooterProviderCoverage.swissProviders(in: swissView(48.8566, 2.3522)), [])
    }

    // With Bikes alone, the apps that rent bikes in the town, whatever their feeds list at the moment (Desk [796]), as
    // providersForViewport on the web.
    func testWithBikesAloneAViewListsTheAppsThatRentBikesThere() {
        func bikes(_ latitude: Double, _ longitude: Double) -> [ScooterProvider] {
            ScooterProviderCoverage.bikeProviders(in: swissView(latitude, longitude))
        }
        XCTAssertEqual(bikes(59.9139, 10.7522), [.oslo_bysykkel])
        XCTAssertEqual(Set(bikes(52.52, 13.405)), [.bolt, .lime, .voi, .nextbike, .callabike])
        XCTAssertEqual(bikes(60.3925, 5.3233), [])
        XCTAssertEqual(Set(bikes(47.3769, 8.5417)), [.lime, .voi, .publibike, .carvelo])
        XCTAssertEqual(Set(bikes(46.948, 7.4474)), [.publibike, .carvelo])
        XCTAssertEqual(Set(bikes(47.4997, 8.7241)), [.voi, .carvelo])
        // A town of bikes alone is as it was.
        XCTAssertEqual(bikes(48.8566, 2.3522), ScooterProviderCoverage.providers(in: swissView(48.8566, 2.3522), bikes: true))
    }

    func testClosestCityLabelsShowWholeKilometres() throws {
        let lungern = GeoPoint(latitude: 46.7741, longitude: 8.1558)
        let closest = ScooterCityCatalog.nearest(to: lungern, count: 3)

        XCTAssertEqual(closest.map(\.city.name), ["Bern", "Wädenswil", "Zürich"])
        let bern = try XCTUnwrap(closest.first)
        let swiss = bern.formattedDistance(locale: Locale(identifier: "en_CH"))
        XCTAssertEqual(plainSpaces(swiss), "57 km")
        XCTAssertEqual(plainSpaces(bern.formattedDistance(locale: Locale(identifier: "en_US"))), "36 mi")
        XCTAssertEqual(bern.formattedDistance, bern.formattedDistance(locale: ScooterLanguage.current.locale))
        XCTAssertTrue(bern.label.hasPrefix("Bern"))
        XCTAssertTrue(bern.label.hasSuffix(bern.formattedDistance))
        XCTAssertFalse(ScooterCityCatalog.contains(lungern))

        let place = bern.city.destination
        XCTAssertEqual(place.title, "Bern")
        XCTAssertEqual(place.point, bern.city.center)
        XCTAssertEqual(place.kind, .city)
        XCTAssertFalse(place.subtitle.isEmpty)
        XCTAssertNotEqual(place.subtitle, "CH")
    }

    func testParkingBayCardNamesTheProviderAndTheRule() {
        let mandatory = ScooterParking(id: "dott:bay", provider: "dott", name: "Rue Faidherbe",
            latitude: 50.6365, longitude: 3.0635, mandatory: true)
        let optional = ScooterParking(id: "lime:bay", provider: "lime", name: "Place",
            latitude: 50.6365, longitude: 3.0635, mandatory: false)

        XCTAssertEqual(mandatory.providerInfo, .dott)
        XCTAssertTrue(mandatory.bayTitle.contains("Dott"))
        XCTAssertTrue(mandatory.footnote.contains("Dott"))
        XCTAssertNotEqual(mandatory.bayTitle, mandatory.footnote)
        XCTAssertEqual(mandatory.notice, String(localized: "You must park in a bay in this zone."))
        XCTAssertEqual(optional.notice, String(localized: "Designated scooter parking."))
    }

    // MARK: Bike stations (docs/bikes-beta.md, "Stations")

    private func station(
        provider: String = "beryl",
        name: String = "Old Steine",
        isVirtual: Bool = false,
        isRenting: Bool = true,
        bikes: Int,
        ebikes: Int = 0,
        cargo: Int = 0,
        docks: Int? = nil,
        rentalURIs: ScooterRentalURIs? = nil
    ) -> ScooterBikeStation {
        ScooterBikeStation(
            id: "\(provider)_feed:42", provider: provider, name: name, latitude: 50.8225, longitude: -0.1372,
            isVirtual: isVirtual, isRenting: isRenting, bikes: bikes, ebikes: ebikes, cargo: cargo, docks: docks,
            rentalURIs: rentalURIs
        )
    }

    /// The sign counts the bikes to rent, "99+" above 99 and "–" while closed, and VoiceOver reads whose it is, its
    /// name and its bikes, as the website's station.marker strings do.
    func testBikeStationSignsCountTheBikesToRentAndSayWhenTheyAreClosed() {
        let docked = station(name: " Old Steine ", bikes: 4, ebikes: 1, docks: 7)
        XCTAssertEqual(docked.title, "Beryl station")
        XCTAssertEqual(docked.place, "Old Steine")
        XCTAssertEqual(docked.signName, "Old Steine")
        // Beryl's in Norwich: the website shows "Riverside/Nor… 1 min" beside it; no space before the ellipsis.
        XCTAssertEqual(station(name: "Riverside/Norwich Train Station", bikes: 0).signName, "Riverside/Nor…")
        XCTAssertEqual(station(name: "Fourteen chars", bikes: 0).signName, "Fourteen chars")
        XCTAssertEqual(station(name: "Gare de Lille Flandres", bikes: 0).signName, "Gare de Lille…")
        XCTAssertEqual(station(name: "Library Road North", bikes: 0).signName, "Library Road…")
        XCTAssertEqual(docked.signCount, "4")
        XCTAssertEqual(docked.signState, .renting)
        XCTAssertEqual(docked.accessibilityLabel(), "Beryl station · Old Steine: 4 bikes to rent")
        XCTAssertEqual(station(bikes: 1).accessibilityLabel(), "Beryl station · Old Steine: 1 bike to rent")
        // French takes the singular for none as well.
        XCTAssertEqual(station(bikes: 0).accessibilityLabel(language: "fr"), "Beryl station · Old Steine: 0 bike to rent")

        // A virtual station is an app's parking spot, and unnamed.
        let spot = station(provider: "lime", name: "", isVirtual: true, bikes: 120, ebikes: 120)
        XCTAssertEqual(spot.title, "Lime parking spot")
        XCTAssertNil(spot.place)
        XCTAssertNil(spot.signName)
        XCTAssertEqual(spot.signCount, "99+")
        XCTAssertEqual(spot.accessibilityLabel(), "Lime parking spot: 120 bikes to rent")
        XCTAssertEqual(station(name: "  ", bikes: 2).accessibilityLabel(), "Beryl station: 2 bikes to rent")

        let empty = station(bikes: 0)
        XCTAssertEqual(empty.signState, .empty)
        XCTAssertEqual(empty.signCount, "0")

        let closed = station(isRenting: false, bikes: 3)
        XCTAssertEqual(closed.signState, .closed)
        XCTAssertEqual(closed.signCount, "–")
        XCTAssertEqual(closed.accessibilityLabel(), "Beryl station · Old Steine: closed")
    }

    /// The sign's look in each of its states, by day and by night, as map.css draws the website's.
    @MainActor
    func testBikeStationSignsAreHollowEmptyGreyClosedDashedVirtualAndRingedSelected() {
        typealias Look = ScooterStationSignView.Look
        let renting = Look(station: station(bikes: 4), isSelected: false, isDark: false)
        XCTAssertEqual(renting.plateHeight, 26)
        XCTAssertEqual(renting.fontSize, 13)
        XCTAssertEqual(renting.plateFill, ScooterMapLook.dotColor(.beryl, isDark: false))
        XCTAssertEqual(renting.textColor, ScooterMapLook.ink(on: .beryl, isDark: false))
        XCTAssertNil(renting.innerRing)
        XCTAssertTrue(renting.showsGroundRing)
        XCTAssertFalse(renting.showsDashedOutline)
        XCTAssertFalse(renting.isHollow)
        XCTAssertEqual(renting.opacity, 1)
        XCTAssertEqual(renting.shadow, .drop)
        XCTAssertNil(renting.pill)
        // By night a glow of the app's colour, on the map's ground.
        let night = Look(station: station(bikes: 4), isSelected: false, isDark: true)
        XCTAssertEqual(night.shadow, .glow)
        XCTAssertEqual(night.ground, ScooterMapLook.darkGround)
        // What can be pressed is 44 pt at the least; the plate is 28 wide at the least and grows with its count.
        XCTAssertEqual(renting.size.height, 44)
        XCTAssertGreaterThanOrEqual(renting.size.width, 44)
        XCTAssertGreaterThanOrEqual(renting.plateWidth, 28)
        XCTAssertGreaterThan(Look(station: station(bikes: 150), isSelected: false, isDark: false).plateWidth, renting.plateWidth)

        // None to rent: hollow, on the ground, ringed in the app's colour.
        let empty = Look(station: station(bikes: 0), isSelected: false, isDark: false)
        XCTAssertTrue(empty.isHollow)
        XCTAssertEqual(empty.plateFill, .white)
        XCTAssertEqual(empty.innerRing, ScooterMapLook.dotColor(.beryl, isDark: false))
        XCTAssertEqual(empty.textColor, empty.quietInk)
        XCTAssertEqual(empty.shadow, .none)
        XCTAssertEqual(Look(station: station(bikes: 0), isSelected: false, isDark: true).plateFill, ScooterMapLook.darkGround)

        // Closed: grey, at 70%.
        let closed = Look(station: station(isRenting: false, bikes: 3), isSelected: false, isDark: false)
        XCTAssertEqual(closed.count, "–")
        XCTAssertEqual(closed.innerRing, closed.quietInk)
        XCTAssertEqual(closed.stemColor, closed.quietInk)
        XCTAssertEqual(closed.opacity, 0.7)
        XCTAssertFalse(closed.isHollow)

        // Virtual: a dashed edge instead of the ring, no shadow by day, a glow by night.
        let virtual = Look(station: station(name: "", isVirtual: true, bikes: 5), isSelected: false, isDark: false)
        XCTAssertTrue(virtual.showsDashedOutline)
        XCTAssertFalse(virtual.showsGroundRing)
        XCTAssertEqual(virtual.shadow, .none)
        XCTAssertEqual(Look(station: station(name: "", isVirtual: true, bikes: 5), isSelected: false, isDark: true).shadow, .glow)

        // Its card open: larger, ringed in blue and not dashed, with its name beside it.
        let pill = ScooterNamePillView.Content(provider: .beryl, name: "Old Steine", time: "2 min", isFilled: true, isDark: false, isBike: true)
        let selected = Look(station: station(name: "", isVirtual: true, bikes: 5), isSelected: true, isDark: false, pill: pill)
        XCTAssertEqual(selected.plateHeight, 30)
        XCTAssertEqual(selected.fontSize, 15)
        XCTAssertFalse(selected.showsDashedOutline)
        XCTAssertTrue(selected.showsGroundRing)
        XCTAssertEqual(selected.shadow, .drop)
        XCTAssertEqual(selected.pill, pill)
        XCTAssertNil(Look(station: station(bikes: 5), isSelected: false, isDark: false, pill: pill).pill)
    }

    /// A parking spot's dashed edge keeps 3 pt round its plate, its corners rounded by 3 pt more, as the website's
    /// outline is: UIBezierPath's roundedRect drew it as an oval round the plate (Zürich, PubliBike, 2 December 2026).
    @MainActor
    func testAParkingSpotsDashedEdgeKeepsToItsPlatesCorners() throws {
        typealias Look = ScooterStationSignView.Look
        for (bikes, isDark) in [(3, true), (3, false), (120, false)] {
            let look = Look(station: station(name: "", isVirtual: true, bikes: bikes), isSelected: false, isDark: isDark)
            let sign = ScooterStationSignView(annotation: nil, reuseIdentifier: nil)
            sign.show(look)
            let dashes = try XCTUnwrap(sign.layer.sublayers?.compactMap { $0 as? CAShapeLayer }.first)
            XCTAssertFalse(dashes.isHidden)
            let path = try XCTUnwrap(dashes.path)
            let edge = path.boundingBoxOfPath
            XCTAssertEqual(edge.height, look.plateHeight + 6, accuracy: 0.01)
            XCTAssertEqual(edge.width, look.plateWidth + 6, accuracy: 0.01)
            // Just inside each corner, where an oval or a capsule as wide and as tall leaves the map.
            for corner in [
                CGPoint(x: edge.minX + 4, y: edge.minY + 4), CGPoint(x: edge.maxX - 4, y: edge.minY + 4),
                CGPoint(x: edge.minX + 4, y: edge.maxY - 4), CGPoint(x: edge.maxX - 4, y: edge.maxY - 4)
            ] {
                XCTAssertTrue(path.contains(corner), "\(bikes) \(corner)")
            }
            XCTAssertFalse(path.contains(CGPoint(x: edge.minX + 1.5, y: edge.minY + 1.5)))
        }
    }

    /// The card's figures, as the website's StationCard: the bikes to rent, "e-bikes" when all are electric, how many
    /// are electric when only some are, the places to return one, and no dock at a virtual station; none closed.
    func testBikeStationCardFiguresCountTheBikesTheElectricOnesAndThePlacesToReturn() {
        func cells(_ station: ScooterBikeStation, language: String = "en") -> [String] {
            station.figures(language: language).map { "\($0.value) \($0.label)" }
        }
        XCTAssertEqual(cells(station(bikes: 4, ebikes: 1, docks: 7)), ["4 bikes to rent", "1 of them electric", "7 places to return"])
        XCTAssertEqual(station(bikes: 4, ebikes: 1, docks: 7).figures().map(\.kind), [.bikes, .electric, .docks])
        XCTAssertEqual(cells(station(bikes: 1, ebikes: 1, docks: 1)), ["1 e-bike to rent", "1 place to return"])
        XCTAssertEqual(cells(station(bikes: 3)), ["3 bikes to rent"])
        XCTAssertEqual(cells(station(bikes: 0, docks: 0)), ["0 bikes to rent", "0 places to return"])
        XCTAssertEqual(cells(station(bikes: 0, docks: 0), language: "fr"), ["0 bike to rent", "0 place to return"])
        XCTAssertEqual(
            cells(station(provider: "lime", name: "", isVirtual: true, bikes: 12, ebikes: 12)),
            ["12 e-bikes to rent", "No dock leave it at the spot"]
        )
        XCTAssertTrue(station(isRenting: false, bikes: 3, docks: 2).figures().isEmpty)
        XCTAssertEqual(ScooterBikeStation.closedNotice, "Closed: no bike can be taken or returned here now.")
    }

    /// A station's cargo bikes, as nextbike's CARGObikes, are counted among its bikes after the electric ones and
    /// before the places to return one, as the website's StationCard; one as one, and none says nothing.
    func testBikeStationCardFiguresCountTheCargoBikesAmongThem() {
        func cells(_ station: ScooterBikeStation, language: String = "en") -> [String] {
            station.figures(language: language).map { "\($0.value) \($0.label)" }
        }
        XCTAssertEqual(
            cells(station(provider: "nextbike", bikes: 5, ebikes: 2, cargo: 2, docks: 9)),
            ["5 bikes to rent", "2 of them electric", "2 cargo bikes among them", "9 places to return"]
        )
        XCTAssertEqual(
            station(provider: "nextbike", bikes: 5, ebikes: 2, cargo: 2, docks: 9).figures().map(\.kind),
            [.bikes, .electric, .cargo, .docks]
        )
        XCTAssertEqual(
            cells(station(provider: "nextbike", bikes: 1, cargo: 1, docks: 9)),
            ["1 bike to rent", "1 cargo bike among them", "9 places to return"]
        )
        XCTAssertEqual(cells(station(provider: "nextbike", bikes: 3, cargo: 0, docks: 9)), ["3 bikes to rent", "9 places to return"])
        // French counts 0 and 1 in the singular, as the other figures.
        XCTAssertEqual(
            cells(station(provider: "nextbike", bikes: 4, cargo: 1, docks: 2), language: "fr"),
            ["4 bikes to rent", "1 cargo bike among them", "2 places to return"]
        )
        XCTAssertTrue(station(provider: "nextbike", isRenting: false, bikes: 3, cargo: 1, docks: 2).figures().isEmpty)
        XCTAssertFalse(station(bikes: 3).hasCargo)
        XCTAssertTrue(station(bikes: 3, cargo: 1).hasCargo)
    }

    /// "Open in" opens the station in its app, its iOS link first, or else its app as a scooter's card does; never
    /// while it is closed.
    @MainActor
    func testBikeStationsOpenInTheirAppAsAScooterDoes() async {
        let linked = station(bikes: 2, rentalURIs: ScooterRentalURIs(
            ios: "beryl-basis://station/42", android: "beryl-basis://android/42", web: "https://beryl.cc/s/42"
        ))
        XCTAssertTrue(linked.opensInApp)
        XCTAssertNil(linked.operatorApp)
        var tried: [String] = []
        let web = await linked.openRental { url, appOnly in
            tried.append("\(url.absoluteString) \(appOnly)")
            return url.scheme == "https"
        }
        XCTAssertEqual(tried, ["beryl-basis://station/42 false", "https://beryl.cc/s/42 false"])
        XCTAssertEqual(web, .link(URL(string: "https://beryl.cc/s/42")!))

        // A link off the app's hosts is not followed: the app opens instead.
        let unlinked = station(provider: "lime", bikes: 2, rentalURIs: ScooterRentalURIs(ios: nil, android: nil, web: "https://example.com/x"))
        XCTAssertTrue(unlinked.rentalURLs.isEmpty)
        let app = unlinked.operatorApp
        XCTAssertNotNil(app)
        XCTAssertTrue(unlinked.opensInApp)
        let opened = await unlinked.openRental { _, appOnly in appOnly }
        XCTAssertEqual(opened, app.map { ScooterRentalOpening.app($0.link) })

        XCTAssertFalse(station(isRenting: false, bikes: 2, rentalURIs: linked.rentalURIs).opensInApp)
    }

    /// A brand without an app opens its own site, in the browser, from a station's card and from a bike's.
    @MainActor
    func testABrandWithoutAnAppOpensItsSite() async throws {
        let site = "https://bikes.example/rent"
        ScooterCatalog.replaceForTesting(with: try ScooterLiveCatalog.snapshot(
            from: try ScooterLiveCatalogTests.zzzCatalog(ScooterLiveCatalogTests.zzzWithSite(site))
        ))
        defer { ScooterCatalog.replaceForTesting(with: nil) }
        let link = try XCTUnwrap(URL(string: site))

        // The feed's own link is not one of the brand's: the catalog's site opens.
        let elsewhere = ScooterRentalURIs(ios: nil, android: nil, web: "https://elsewhere.example/")
        let dock = station(provider: "zzz_test", bikes: 2, rentalURIs: elsewhere)
        XCTAssertNil(dock.operatorApp)
        XCTAssertEqual(dock.operatorSite, link)
        XCTAssertTrue(dock.opensInApp)
        var tried: [String] = []
        let opened = await dock.openRental { url, appOnly in
            tried.append("\(url.absoluteString) \(appOnly)")
            return true
        }
        XCTAssertEqual(tried, ["https://bikes.example/rent false"])
        XCTAssertEqual(opened, .site(link))
        XCTAssertFalse(station(provider: "zzz_test", isRenting: false, bikes: 2).opensInApp)

        let bike = Scooter(
            provider: "zzz_test", latitude: 48, longitude: 7.8, battery: nil, rangeMeters: nil, vehicleID: "z1",
            deepLink: nil, rentalURIs: elsewhere, distanceMeters: nil, kind: .bike
        )
        XCTAssertEqual(bike.operatorSite, link)
        XCTAssertTrue(bike.opensRental)
        let fromBike = await bike.openRental { _, appOnly in !appOnly }
        XCTAssertEqual(fromBike, .site(link))
        // Its price is in no app: with none known, the card says nothing of it.
        XCTAssertNil(ScooterCardContent(scooter: bike, metres: 400, quote: nil).note)

        // A brand with an app keeps opening it.
        XCTAssertNil(station(provider: "lime", bikes: 2).operatorSite)
    }

    func testBikeStationStringsAreTranslatedInEveryLanguage() throws {
        let keys: [(String, [String])] = [
            ("Open %@’s website", ["%@"]),
            ("%@ station", ["%@"]),
            ("%@ parking spot", ["%@"]),
            ("%1$@: %2$lld bike to rent", ["%1$@", "%2$lld"]),
            ("%1$@: %2$lld bikes to rent", ["%1$@", "%2$lld"]),
            ("%@: closed", ["%@"]),
            ("bike to rent", []),
            ("bikes to rent", []),
            ("e-bike to rent", []),
            ("e-bikes to rent", []),
            ("of them electric", []),
            ("place to return", []),
            ("places to return", []),
            ("No dock", []),
            ("leave it at the spot", []),
            ("Closed: no bike can be taken or returned here now.", []),
            ("Close station details", []),
            ("Shows station details", [])
        ]
        for language in ["en", "de", "fr", "it", "nl", "nb", "pt", "es", "is"] {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            for (key, placeholders) in keys {
                let text = strings.localizedString(forKey: key, value: "?", table: nil)
                XCTAssertNotEqual(text, "?", "\(language): \(key)")
                for placeholder in placeholders {
                    XCTAssertEqual(text.components(separatedBy: placeholder).count, 2, "\(language): \(text)")
                }
                XCTAssertEqual(text.matches(of: /%(\d\$)?(@|lld)/).count, placeholders.count, "\(language): \(text)")
            }
        }
    }

    func testLocationCardsOfferTheActionsThatCanHelp() {
        XCTAssertNotNil(ScooterLocationIssue.denied.title)
        XCTAssertTrue(ScooterLocationIssue.denied.canOpenSettings)
        XCTAssertTrue(ScooterLocationIssue.denied.canSearchPlace)
        XCTAssertFalse(ScooterLocationIssue.denied.canRetry)

        XCTAssertNil(ScooterLocationIssue.restricted.title)
        XCTAssertFalse(ScooterLocationIssue.restricted.canOpenSettings)
        XCTAssertTrue(ScooterLocationIssue.restricted.canSearchPlace)

        XCTAssertNotNil(ScooterLocationIssue.imprecise.title)
        XCTAssertNotEqual(ScooterLocationIssue.imprecise.title, ScooterLocationIssue.denied.title)
        XCTAssertTrue(ScooterLocationIssue.imprecise.canOpenSettings)
        XCTAssertTrue(ScooterLocationIssue.imprecise.canSearchPlace)
        XCTAssertFalse(ScooterLocationIssue.imprecise.canRetry)

        XCTAssertNil(ScooterLocationIssue.notFound.title)
        XCTAssertTrue(ScooterLocationIssue.notFound.canRetry)
        XCTAssertFalse(ScooterLocationIssue.notFound.canSearchPlace)

        let messages = [ScooterLocationIssue.denied, .restricted, .imprecise, .notFound].map(\.message)
        XCTAssertEqual(Set(messages).count, 4)
    }

    func testSearchBarStatesHaveTheirOwnLines() {
        let place = MapDestination(title: "Zürich HB", point: GeoPoint(latitude: 47.3782, longitude: 8.5402))

        XCTAssertNil(ScooterSearchBarState.empty.subtitle)
        XCTAssertNil(ScooterSearchBarState.locating.subtitle)
        XCTAssertEqual(ScooterSearchBarState.place(place).title, "Zürich HB")
        XCTAssertNotNil(ScooterSearchBarState.place(place).subtitle)
        XCTAssertTrue(ScooterSearchBarState.place(place).accessibilityLabel.contains("Zürich HB"))
        XCTAssertEqual(place.subtitle, "")
        XCTAssertEqual(place.kind, .address)
    }

    func testSearchBarPromisesScootersOnlyWhereThereIsScooterData() throws {
        let zurich = MapDestination(title: "Zürich HB", point: GeoPoint(latitude: 47.3782, longitude: 8.5402))
        let lungern = MapDestination(title: "Paradeplatz", point: GeoPoint(latitude: 46.7741, longitude: 8.1558))
        let neutral = String(localized: "Tap to search a city or address")

        // The service areas bundled with the app decide when the search did not say.
        XCTAssertTrue(zurich.isCovered)
        XCTAssertFalse(lungern.isCovered)

        let served = ScooterSearchBarState.place(zurich)
        XCTAssertEqual(served.subtitle, String(localized: "Scooters near this place"))
        XCTAssertNotEqual(served.subtitle, neutral)

        // Where no operator shares data the bar keeps to the neutral line, and VoiceOver to the place.
        let unserved = ScooterSearchBarState.place(lungern)
        XCTAssertEqual(unserved.subtitle, neutral)
        XCTAssertEqual(unserved.accessibilityLabel, "Paradeplatz")
        XCTAssertEqual(
            served.accessibilityLabel,
            String(format: String(localized: "Showing scooters near %@"), "Zürich HB")
        )
        // What a tap does is the hint, not part of the label.
        XCTAssertEqual(served.accessibilityHint, String(localized: "Searches for another place"))
        XCTAssertEqual(unserved.accessibilityHint, served.accessibilityHint)
        XCTAssertNil(ScooterSearchBarState.empty.accessibilityHint)
        XCTAssertNil(ScooterSearchBarState.locating.accessibilityHint)

        // The search's own answer wins over the bundled areas, and a covered city is always served.
        let reportedUnserved = MapDestination(title: "Zürich HB", point: zurich.point, isCovered: false)
        XCTAssertEqual(ScooterSearchBarState.place(reportedUnserved).subtitle, neutral)
        let city = try XCTUnwrap(ScooterCityCatalog.cities.first)
        XCTAssertTrue(city.destination.isCovered)
    }

    func testNeighbouringCityTotalsAreDrawnAsOneOnTheLargest() {
        let paris = ScooterCluster(id: "city:Paris", latitude: 48.8566, longitude: 2.3522, count: 4000,
                                   providers: ["dott": 3000, "lime": 1000], city: "Paris")
        let boulogne = ScooterCluster(id: "city:Boulogne", latitude: 48.8397, longitude: 2.2399, count: 200,
                                      providers: ["dott": 200], city: "Boulogne")
        let lyon = ScooterCluster(id: "city:Lyon", latitude: 45.764, longitude: 4.8357, count: 900,
                                  providers: ["voi": 900], city: "Lyon")

        let grouped = ScooterCityGrouping.group([boulogne, lyon, paris], zoomLevel: 6)
        XCTAssertEqual(grouped.count, 2)
        XCTAssertEqual(grouped[0].id, "group:city:Paris")
        XCTAssertEqual(grouped[0].city, "Paris, Boulogne")
        XCTAssertEqual(grouped[0].latitude, paris.latitude)
        XCTAssertEqual(grouped[0].count, 4200)
        XCTAssertEqual(grouped[0].providers, ["dott": 3200, "lime": 1000])
        XCTAssertEqual(grouped[0].bounds, GeoBounds(south: boulogne.latitude, west: boulogne.longitude,
                                                    north: paris.latitude, east: paris.longitude))
        XCTAssertEqual(grouped[1], lyon)

        XCTAssertEqual(ScooterCityGrouping.group([paris, boulogne, lyon], zoomLevel: 12), [paris, lyon, boulogne])
    }

    func testZoomedOutToAContinentEachCountryIsOneTotal() {
        let paris = ScooterCluster(id: "city:fr:Paris", latitude: 48.8566, longitude: 2.3522, count: 3000,
                                   providers: ["dott": 3000], city: "Paris")
        let bordeaux = ScooterCluster(id: "city:fr:Bordeaux", latitude: 44.8378, longitude: -0.5792, count: 500,
                                      providers: ["dott": 500], city: "Bordeaux")
        let berlin = ScooterCluster(id: "city:de:Berlin", latitude: 52.52, longitude: 13.405, count: 700,
                                    providers: ["voi": 700], city: "Berlin")
        let names = ["fr": "France", "de": "Germany"]

        let totals = ScooterCityGrouping.group([paris, bordeaux, berlin], zoomLevel: 4) { names[$0]! }
        XCTAssertEqual(totals.map(\.id), ["country:fr", "country:de"])
        XCTAssertEqual(totals[0].city, "France")
        XCTAssertEqual(totals[0].count, 3500)
        XCTAssertEqual(totals[0].latitude, 46.6)
        XCTAssertEqual(totals[0].bounds, GeoBounds(south: bordeaux.latitude, west: bordeaux.longitude,
                                                   north: paris.latitude, east: paris.longitude))

        XCTAssertEqual(ScooterCityGrouping.group([paris, bordeaux], zoomLevel: 5).map(\.id),
                       ["city:fr:Paris", "city:fr:Bordeaux"])
    }

    func testTheIdOfATownInACountryWithStatesNamesItsCountryFirst() {
        // Two towns of one name, told apart by their state.
        let oregon = ScooterCluster(id: "city:us:or:Portland", latitude: 45.52, longitude: -122.68, count: 900,
                                    providers: ["lime": 900], city: "Portland, OR")
        let maine = ScooterCluster(id: "city:us:me:Portland", latitude: 43.66, longitude: -70.26, count: 100,
                                   providers: ["lime": 100], city: "Portland, ME")
        XCTAssertEqual(ScooterCityGrouping.country(of: oregon), "us")
        XCTAssertEqual(ScooterCityGrouping.country(of: maine), "us")
        XCTAssertNil(ScooterCityGrouping.country(of: ScooterCluster(
            id: "group:city:us:or:Portland", latitude: 45.52, longitude: -122.68, count: 1, providers: [:], city: nil
        )))

        // Without state totals, as Mexico, one for the country.
        let totals = ScooterCityGrouping.group([maine, oregon], zoomLevel: 3, regions: [:])
        XCTAssertEqual(totals.map(\.id), ["country:us"])
        XCTAssertEqual(totals[0].count, 1000)
        XCTAssertEqual(ScooterCityGrouping.group([maine, oregon], zoomLevel: 6).map(\.id),
                       ["city:us:or:Portland", "city:us:me:Portland"])
    }

    func testZoomedOutACountryWithStateTotalsShowsOnePerState() {
        // As data/countries.json would list the United States' states, with California, whose code is Canada's.
        let regions = ["us": [
            "ca": ScooterRegion(name: "California", names: ["de": "Kalifornien", "fr": "Californie"], latitude: 36.8, longitude: -119.4),
            "me": ScooterRegion(name: "Maine", latitude: 45.3, longitude: -69.2),
            "or": ScooterRegion(name: "Oregon", latitude: 43.9, longitude: -120.6),
        ]]
        let city = { (id: String, latitude: Double, longitude: Double, count: Int) in
            ScooterCluster(id: "city:\(id)", latitude: latitude, longitude: longitude, count: count,
                           providers: ["lime": count], city: id)
        }
        let cities = [
            city("us:or:Portland", 45.52, -122.68, 900), city("us:me:Portland", 43.66, -70.26, 100),
            city("us:me:South Portland", 43.63, -70.29, 50), city("us:ca:Los Angeles", 34.05, -118.24, 2000),
            city("fr:Lyon", 45.76, 4.84, 500),
        ]
        let names = ["us": "États-Unis", "fr": "France"]

        let states = ScooterCityGrouping.group(cities, zoomLevel: 4, language: .fr, regions: regions) { names[$0]! }
        XCTAssertEqual(states.map(\.id), ["region:us:ca", "region:us:or", "country:fr", "region:us:me"])
        XCTAssertEqual(states.map(\.city), ["Californie", "Oregon", "France", "Maine"])
        XCTAssertEqual(states[0].latitude, 36.8)
        XCTAssertEqual(states[3].count, 150)
        XCTAssertEqual(states[3].bounds, GeoBounds(south: 43.63, west: -70.29, north: 43.66, east: -70.26))
        XCTAssertEqual(ScooterCityGrouping.group(cities, zoomLevel: 3, language: .de, regions: regions) { names[$0]! }
            .map(\.city), ["Kalifornien", "Oregon", "France", "Maine"])

        // Zoomed out to the world, the country is one total again.
        let world = ScooterCityGrouping.group(cities, zoomLevel: 2.9, language: .fr, regions: regions) { names[$0]! }
        XCTAssertEqual(world.map(\.id), ["country:us", "country:fr"])
        XCTAssertEqual(world[0].count, 3050)
        // The generated catalog gives the United States its states' totals; without them, as Mexico, one for the country.
        XCTAssertEqual(ScooterCityGrouping.group(cities, zoomLevel: 4).map(\.id),
                       ["region:us:ca", "region:us:or", "country:fr", "region:us:me"])
        XCTAssertEqual(ScooterCityGrouping.group(cities, zoomLevel: 4, regions: [:]).map(\.id), ["country:us", "country:fr"])
        XCTAssertNil(ScooterCityGrouping.region(of: cities[4], in: regions))
        XCTAssertEqual(ScooterCityGrouping.region(of: cities[0], in: regions)?.code, "or")
    }
}

// Where the map opens when it may not use the iPhone's location.
extension ScooterModelsTests {
    private func city(_ id: String, _ countryCode: String, _ latitude: Double, _ longitude: Double) -> ScooterCity {
        ScooterCity(
            id: id,
            name: id,
            countryCode: countryCode,
            center: GeoPoint(latitude: latitude, longitude: longitude),
            bounds: GeoBounds(south: latitude - 0.1, west: longitude - 0.1, north: latitude + 0.1, east: longitude + 0.1)
        )
    }

    // North America, Oceania and the Middle East as country agents may add them, beside a few cities of Europe.
    private var startCities: [ScooterCity] {
        [
            city("ch:zurich", "CH", 47.3769, 8.5417),
            city("ch:st-gallen", "CH", 47.4245, 9.3767),
            city("fr:Nice", "FR", 43.7031, 7.2661),
            city("ca:on:toronto", "CA", 43.6532, -79.3832),
            city("ca:qc:montreal", "CA", 45.5019, -73.5674),
            city("us:tx:austin", "US", 30.2672, -97.7431),
            city("us:or:portland", "US", 45.5152, -122.6784),
            city("mx:cdmx", "MX", 19.4326, -99.1332),
            city("nz:Auckland", "NZ", -36.8485, 174.7633),
            city("au:Sydney", "AU", -33.8688, 151.2093),
            city("au:Melbourne", "AU", -37.8136, 144.9631),
            city("il:Tel Aviv", "IL", 32.0853, 34.7818),
        ]
    }

    private func startID(_ timeZone: String) -> String? {
        ScooterStartPlace.city(forTimeZone: timeZone, in: startCities)?.id
    }

    func testMapOpensOnTheCoveredCityNearestTheTimeZone() {
        XCTAssertEqual(ScooterStartPlace.city(forTimeZone: "Europe/Berlin")?.id, "de:Berlin")
        XCTAssertEqual(ScooterStartPlace.city(forTimeZone: "Europe/Zurich")?.id, "ch:zurich")
        // Paris itself has no shared scooters: the nearest town that has them.
        XCTAssertEqual(ScooterStartPlace.city(forTimeZone: "Europe/Paris")?.id, "fr:Houilles")
        // An older name the iPhone may still report.
        XCTAssertEqual(ScooterStartPlace.city(forTimeZone: "Europe/Kiev")?.id, "ua:Kyiv")

        XCTAssertEqual(startID("America/Toronto"), "ca:on:toronto")
        XCTAssertEqual(startID("America/Mexico_City"), "mx:cdmx")
        XCTAssertEqual(startID("America/Chicago"), "us:tx:austin")
        XCTAssertEqual(startID("America/Los_Angeles"), "us:or:portland")
        XCTAssertEqual(startID("America/Halifax"), "ca:qc:montreal")
        XCTAssertEqual(startID("America/Montreal"), "ca:on:toronto")
        XCTAssertEqual(startID("US/Central"), "us:tx:austin")

        XCTAssertEqual(startID("Pacific/Auckland"), "nz:Auckland")
        XCTAssertEqual(startID("Asia/Tel_Aviv"), "il:Tel Aviv")
        XCTAssertEqual(startID("Australia/Sydney"), "au:Sydney")
        // Perth has no city of its own: the nearest of Australia's.
        XCTAssertEqual(startID("Australia/Perth"), "au:Melbourne")
        XCTAssertEqual(ScooterStartPlace.country(forTimeZone: "Asia/Dubai"), "AE")
    }

    func testMapCrossesABorderOnlyToACityWithin150Kilometres() {
        XCTAssertEqual(startID("Europe/Monaco"), "fr:Nice")
        XCTAssertEqual(startID("Europe/Vaduz"), "ch:st-gallen")
        XCTAssertNil(startID("Europe/Vienna"))
    }

    func testMapKeepsSwitzerlandForZonesWithNothingNear() {
        // Zones that are no place, and Antarctica's Troll station, far from any covered city.
        for zone in ["UTC", "GMT", "Etc/UTC", "Factory", "Etc/GMT+5", "Antarctica/Troll", ""] {
            XCTAssertNil(ScooterStartPlace.city(forTimeZone: zone), zone)
            let start = ScooterStartPlace.start(forTimeZone: zone)
            XCTAssertEqual(start.zoom, ScooterMapStart.switzerland.zoom, zone)
            XCTAssertEqual(start.center, ScooterMapStart.switzerlandCenter, zone)
        }
        // North America before any of its cities is covered.
        XCTAssertNil(ScooterStartPlace.city(
            forTimeZone: "America/New_York",
            in: startCities.filter { !["CA", "US", "MX"].contains($0.countryCode) }
        ))
    }

    func testTimeZoneTableComesFromANamedReleaseAndItsOlderNamesPointAtListedZones() {
        XCTAssertNotNil(ScooterTimeZones.version.range(of: #"^\d{4}[a-z]$"#, options: .regularExpression))
        XCTAssertEqual(ScooterTimeZones.places["Europe/Oslo"]?.countryCode, "NO")
        XCTAssertEqual(ScooterTimeZones.places["America/Toronto"]?.countryCode, "CA")
        XCTAssertEqual(ScooterTimeZones.places["Pacific/Auckland"]?.countryCode, "NZ")
        XCTAssertEqual(ScooterTimeZones.places["Asia/Tokyo"]?.countryCode, "JP")
        XCTAssertEqual(ScooterTimeZones.aliases["Asia/Tel_Aviv"], "Asia/Jerusalem")
        XCTAssertNil(ScooterTimeZones.places["Etc/UTC"])
        for (alias, zone) in ScooterTimeZones.aliases {
            XCTAssertNotNil(ScooterTimeZones.places[zone], alias)
        }
    }

    // IANA's own list sends some older names to a zone of another country with the same clock since 1970.
    func testAnOlderNameOfATimeZoneIsInTheCountryOfThePlaceItNames() {
        let countries = [
            "Asia/Calcutta": "IN", "Asia/Katmandu": "NP", "Asia/Rangoon": "MM", "Asia/Saigon": "VN",
            "Europe/Kiev": "UA", "America/Buenos_Aires": "AR", "America/Godthab": "GL", "Atlantic/Faeroe": "FO",
            "America/Coral_Harbour": "CA", "Africa/Timbuktu": "ML", "Atlantic/Jan_Mayen": "SJ", "Pacific/Yap": "FM",
            "Antarctica/South_Pole": "AQ", "US/Pacific-New": "US", "EST": "US", "PST8PDT": "US",
        ]
        for (name, country) in countries {
            XCTAssertEqual(ScooterStartPlace.country(forTimeZone: name), country, name)
        }
        // Every one an iPhone may be set to, but for the one that names no place.
        XCTAssertEqual(TimeZone.knownTimeZoneIdentifiers.filter { ScooterStartPlace.country(forTimeZone: $0) == nil && $0 != "GMT" }, [])
    }
}

// Spanish as Mexico, the US and the rest of Latin America write it.
extension ScooterModelsTests {
    func testSpanishSaysScooterInLatinAmericaAndTheUS() {
        for region in ["MX", "US", "419", "AR", "CO", "PR"] {
            XCTAssertTrue(ScooterLanguage.es.saysScooter(in: Locale.Region(region)), region)
        }
        XCTAssertFalse(ScooterLanguage.es.saysScooter(in: Locale.Region("ES")))
        XCTAssertFalse(ScooterLanguage.es.saysScooter(in: Locale.Region("CH")))
        XCTAssertFalse(ScooterLanguage.es.saysScooter(in: nil))
        XCTAssertFalse(ScooterLanguage.en.saysScooter(in: Locale.Region("US")))
        XCTAssertFalse(ScooterLanguage.pt.saysScooter(in: Locale.Region("BR")))

        XCTAssertEqual(ScooterLanguage.es.written("Patinete de %@", in: Locale.Region("MX")), "Scooter de %@")
        XCTAssertEqual(ScooterLanguage.es.written("Patinete de %@", in: Locale.Region("ES")), "Patinete de %@")
        XCTAssertEqual(
            ScooterLanguage.es.written("Acerca el mapa para mostrar cada patinete", in: Locale.Region("US")),
            "Acerca el mapa para mostrar cada scooter"
        )
    }

    func testLatinAmericanSpanishLeavesNoPatineteInTheApp() throws {
        let path = try XCTUnwrap(Bundle.main.path(forResource: "Localizable", ofType: "strings", inDirectory: nil, forLocalization: "es"))
        let sentences = try XCTUnwrap(NSDictionary(contentsOfFile: path) as? [String: String])
        let changed = sentences.values.filter { $0.localizedCaseInsensitiveContains("patinete") }
        XCTAssertFalse(changed.isEmpty)
        for sentence in sentences.values {
            let written = ScooterLanguage.es.written(sentence, in: Locale.Region("MX"))
            XCTAssertFalse(written.localizedCaseInsensitiveContains("patinete"), written)
            // Nothing but the word changes.
            XCTAssertEqual(
                written.replacingOccurrences(of: "Scooter", with: "Patinete").replacingOccurrences(of: "scooter", with: "patinete"),
                sentence.replacingOccurrences(of: "Scooter", with: "Patinete").replacingOccurrences(of: "scooter", with: "patinete")
            )
        }
    }
}

// Cities whose scooters stop for the winter, as the catalogs' `seasonal` windows say.
extension ScooterModelsTests {
    private static let winter = ScooterSeasonalPause(from: "11-16", until: "04-15", timeZone: "America/Toronto")
    private static let early = ScooterSeasonalPause(from: "12-01", until: "04-01", timeZone: "America/Toronto")
    // Bird stops in Montréal on 16 November, Lime on 1 December; Lime runs in Laval all year.
    private static let quebec = [
        ScooterCity(
            id: "ca:Montréal", name: "Montréal", countryCode: "CA", center: GeoPoint(latitude: 45.5, longitude: -73.57),
            bounds: GeoBounds(south: 45.41, west: -73.98, north: 45.7, east: -73.47), pauses: [winter, early]
        ),
        ScooterCity(
            id: "ca:Laval", name: "Laval", countryCode: "CA", center: GeoPoint(latitude: 45.58, longitude: -73.75),
            bounds: GeoBounds(south: 45.52, west: -73.89, north: 45.7, east: -73.52)
        ),
    ]

    func testASeasonalPauseHoldsInItsTimeZoneAcrossTheNewYear() throws {
        let iso = ISO8601DateFormatter()
        func at(_ string: String) throws -> Date { try XCTUnwrap(iso.date(from: string)) }
        let winter = Self.winter
        // Midnight in Montréal is 05:00 UTC in November, 04:00 in April.
        XCTAssertFalse(winter.holds(on: try at("2026-11-16T04:59:00Z")))
        XCTAssertTrue(winter.holds(on: try at("2026-11-16T05:00:00Z")))
        XCTAssertTrue(winter.holds(on: try at("2027-01-20T17:00:00Z")))
        XCTAssertTrue(winter.holds(on: try at("2027-04-15T03:59:00Z")))
        XCTAssertFalse(winter.holds(on: try at("2027-04-15T04:00:00Z")))
        XCTAssertFalse(winter.holds(on: try at("2026-07-20T16:00:00Z")))
        let summer = ScooterSeasonalPause(from: "06-01", until: "09-01", timeZone: "Europe/Oslo")
        XCTAssertTrue(summer.holds(on: try at("2026-07-20T16:00:00Z")))
        XCTAssertFalse(summer.holds(on: try at("2027-01-20T17:00:00Z")))

        // Back with the soonest of the pauses, once every one holds.
        let january = try at("2027-01-20T17:00:00Z")
        XCTAssertEqual(ScooterSeasonalPause.back([winter, Self.early], on: january), .month(4))
        XCTAssertEqual(
            ScooterSeasonalPause.back(
                [winter, ScooterSeasonalPause(from: "12-01", until: "03-10", timeZone: "America/Toronto")], on: january
            ),
            .month(3)
        )
        XCTAssertNil(ScooterSeasonalPause.back([winter, Self.early], on: try at("2026-11-20T17:00:00Z")))
        XCTAssertNil(ScooterSeasonalPause.back([], on: january))
    }

    func testTheDockSaysWhenTheScootersOfACityInItsPauseAreBack() throws {
        defer { ScooterLanguage.current = .atLaunch }
        let iso = ISO8601DateFormatter()
        func at(_ string: String) throws -> Date { try XCTUnwrap(iso.date(from: string)) }
        let montreal = GeoPoint(latitude: 45.5, longitude: -73.57)
        let january = try at("2027-01-20T17:00:00Z")

        let season = try XCTUnwrap(ScooterSeasonalPause.active(at: montreal, on: january, among: Self.quebec))
        XCTAssertEqual(season, ScooterSeasonalPause.Active(city: "Montréal", back: .month(4)))
        // Lime runs until December, Laval all year, and Laval's bounds take in the north of Montréal.
        XCTAssertNil(ScooterSeasonalPause.active(at: montreal, on: try at("2026-11-20T17:00:00Z"), among: Self.quebec))
        XCTAssertNil(ScooterSeasonalPause.active(at: montreal, on: try at("2026-07-20T16:00:00Z"), among: Self.quebec))
        XCTAssertNil(ScooterSeasonalPause.active(at: GeoPoint(latitude: 45.65, longitude: -73.6), on: january, among: Self.quebec))
        // Of the catalogs' cities, Tignes pauses from 8 September until 22 June, Trondheim from
        // 2 December until 15 March (Dott's feed from 14 November, with Stjørdal's), Porsgrunn and Skien from 15 December until the streets are
        // clear, Tromsø from 2 November until 1 May, Lillestrøm and Lørenskog from 1 December until
        // 1 March, Bodø from 1 December until 1 April, Dalvík from 21 October, Leduc from 22 October
        // and Ólafsvík with Hellissandur from 23 October and Stykkishólmur from 26 October until 1 May,
        // Winona from 16 November until 15 March, Bloomington from 24 November until 15 March, East Lansing
        // from 27 November until the streets are clear, Tallahassee from 25 November and Auburn from
        // 27 November until 15 January (Bird's Jacksonville too, but Lime runs on there), South Lake
        // Tahoe from 1 November until 1 May, Ottawa
        // from 16 November until 30 April, Vaughan from 1 November until 1 May, Medicine Hat, Penticton,
        // Pickering, Waterloo Region and Windsor from 1 November, Cochrane, Cranbrook, Okotoks and
        // Oshawa from 2 November and Brampton from 7 November until 1 April, Spruce Grove from 29 October until 1 May, Moncton from
        // 15 November until 16 April, Laval from 16 November until 15 April, Red Deer from 1 November until 16 March, Saskatoon from 1 November until 15 April,
        // Vernon from 19 November until 15 March, Târgoviște from 30 October until 1 April, Pietarsaari from 31 October until 1 April, Salo from
        // 11 December until 20 April, and Jyväskylä from 3 November until the streets are clear (Voi's, since the catalogs no longer list
        // the Ryde it had all year), each by its own clock. Hopp's Faliraki pauses from 31 October too,
        // but Hoppy runs on there. Asker and Bærum pause from 28 December, when Voi's scooters had gone after
        // Ryde's, until the streets are clear. Voi's Moss, Grimstad and Sotra and JET's Fergana and Urgench pause
        // from 15 to 20 December until the streets are clear, and Hopp's Egilsstaðir from 15 December until 1 May (Desk [778]).
        // The towns whose feeds emptied from 29 October to 19 December 2026 pause from that day until the streets are
        // clear, where no other operator runs on (docs/coverage-gaps.md, "Winter breaks of 2026").
        // Veo's Rochester and Toledo from 25 December, and Syracuse from the 29th, until 15 March, Cedar Rapids until 1 April, New Brunswick, Piscataway
        // and Highland Park until the streets are clear.
        // Lime's St. Paul from 1 January, and its Calgary with Airdrie from 28 December, until the streets are clear.
        // Międzyzdroje and Rewal from 18 November, Kos from the 3rd and Zakynthos from 27 October pause until spring, as
        // do Panevėžys, Lviv, Ivano-Frankivsk, Odesa, Knarvik, Askøy and Turku, emptied in December with no snow on the ground.
        XCTAssertEqual(ScooterCityCatalog.cities.filter { !$0.pauses.isEmpty }.map(\.id),
                       ["fr:Tignes", "no:Stjørdal", "no:Trondheim", "no:Asker", "no:Bærum", "no:Bodø", "no:Lillestrøm", "no:Lørenskog", "no:Porsgrunn", "no:Skien",
                        "no:Tromsø", "no:Arendal", "no:Moss", "no:Grimstad", "no:Lillesand", "no:Askøy", "no:Knarvik", "no:Sotra", "is:Dalvík", "is:Egilsstaðir",
                        "is:Húsavík", "is:Ólafsvík", "is:Hellissandur", "is:Sauðárkrókur", "is:Stykkishólmur", "is:Vestmannaeyjar", "is:Vík",
                        "se:Kiruna", "se:Borås", "se:Falun", "se:Borlänge", "pl:Oświęcim", "pl:Knurów", "pl:Września", "pl:Brzeg", "pl:Chrzanów",
                        "pl:Leszno", "pl:Lubliniec", "pl:Międzyzdroje", "pl:Nowy Targ", "pl:Oleśnica", "pl:Płock", "pl:Radzionków", "pl:Rewal", "pl:Skawina", "pl:Świdnica",
                        "pl:Świnoujście", "pl:Tarnowskie Góry", "pl:Zawiercie", "pl:Bielsko-Biała", "pl:Tarnów", "gr:Kos", "gr:Zakynthos", "fi:Mariehamn", "fi:Helsinki", "fi:Hyvinkää",
                        "fi:Järvenpää", "fi:Pietarsaari", "fi:Espoo", "fi:Kerava", "fi:Kirkkonummi", "fi:Kokkola", "fi:Kouvola", "fi:Lahti",
                        "fi:Lappeenranta", "fi:Nokia", "fi:Nurmijärvi", "fi:Porvoo", "fi:Rauma", "fi:Riihimäki", "fi:Salo", "fi:Tampere", "fi:Vaasa",
                        "fi:Vantaa", "fi:Turku", "fi:Jyväskylä", "ua:Lviv", "ua:Odesa", "ua:Zaporizhzhia", "ua:Vinnytsia", "ua:Ivano-Frankivsk", "ua:Bila Tserkva", "ua:Zhytomyr", "ua:Rivne", "ua:Cherkasy", "ua:Uzhhorod",
                        "us:in:Bloomington", "us:mn:Mankato", "us:mn:Winona", "us:mi:East Lansing", "us:fl:Tallahassee", "us:al:Auburn", "us:ia:Cedar Rapids", "us:in:West Lafayette", "us:ny:Rochester", "us:ny:Syracuse", "us:oh:Toledo", "us:nj:New Brunswick", "us:nj:Piscataway", "us:nj:Highland Park", "us:mi:Lansing",
                        "us:ca:South Lake Tahoe", "us:mn:St. Louis Park", "us:mn:St. Paul", "us:mn:Rochester",
                        "ca:ab:Calgary", "ca:ab:Edmonton", "ca:on:Hamilton", "ca:ab:Leduc", "ca:on:Ottawa", "ca:on:Vaughan", "ca:on:Windsor", "ca:on:Brampton",
                        "ca:ab:Cochrane", "ca:bc:Cranbrook", "ca:bc:Kamloops", "ca:ab:Lethbridge", "ca:ab:Medicine Hat", "ca:on:Mississauga",
                        "ca:ab:Okotoks", "ca:on:Oshawa", "ca:bc:Penticton", "ca:on:Pickering", "ca:ab:Spruce Grove", "ca:ab:St. Albert",
                        "ca:bc:Vernon", "ca:ab:Airdrie", "ca:ab:Beaumont", "ca:nb:Moncton", "ca:on:Ajax", "ca:qc:Laval", "ca:qc:Montréal", "ca:ab:Blackfalds",
                        "ca:on:Waterloo Region", "ca:ab:Lacombe", "ca:ab:Red Deer", "ca:sk:Regina", "ca:sk:Saskatoon", "jp:Sapporo", "uz:Fergana",
                        "uz:Urgench", "ro:Arad", "ro:Oradea", "ro:Târgu Mureș", "ro:Botoșani", "ro:Târgoviște", "ee:Tallinn",
                        "ee:Pärnu", "ee:Narva", "ee:Haapsalu", "ee:Viljandi", "ee:Rakvere", "ee:Kohtla-Järve", "ee:Jõhvi", "ee:Võru", "lt:Alytus", "lt:Jonava", "lt:Panevėžys", "lt:Kėdainiai"])
        let tignes = GeoPoint(latitude: 45.4687, longitude: 6.9063)
        XCTAssertEqual(ScooterSeasonalPause.active(at: tignes, on: january), ScooterSeasonalPause.Active(city: "Tignes", back: .month(6)))
        XCTAssertNil(ScooterSeasonalPause.active(at: tignes, on: try at("2026-09-07T21:30:00Z")))
        XCTAssertNotNil(ScooterSeasonalPause.active(at: tignes, on: try at("2026-09-07T22:30:00Z")))
        XCTAssertNil(ScooterSeasonalPause.active(at: tignes, on: try at("2027-06-22T12:00:00Z")))
        // South Lake Tahoe's code takes the scooters away from 1 November through 30 April, Pacific time.
        let tahoe = GeoPoint(latitude: 38.93324, longitude: -119.98435)
        XCTAssertEqual(ScooterSeasonalPause.active(at: tahoe, on: january), ScooterSeasonalPause.Active(city: "South Lake Tahoe, CA", back: .month(5)))
        XCTAssertNil(ScooterSeasonalPause.active(at: tahoe, on: try at("2026-11-01T06:30:00Z")))
        XCTAssertNotNil(ScooterSeasonalPause.active(at: tahoe, on: try at("2026-11-01T07:30:00Z")))
        XCTAssertNil(ScooterSeasonalPause.active(at: tahoe, on: try at("2027-05-01T12:00:00Z")))
        let ottawa = GeoPoint(latitude: 45.4215, longitude: -75.6972)
        XCTAssertEqual(ScooterSeasonalPause.active(at: ottawa, on: january), ScooterSeasonalPause.Active(city: "Ottawa, ON", back: .month(4)))
        XCTAssertNil(ScooterSeasonalPause.active(at: ottawa, on: try at("2026-11-16T04:30:00Z")))
        XCTAssertNotNil(ScooterSeasonalPause.active(at: ottawa, on: try at("2026-11-16T05:30:00Z")))
        XCTAssertNil(ScooterSeasonalPause.active(at: ottawa, on: try at("2027-04-30T12:00:00Z")))
        // Iceland keeps UTC all year; Leduc is six hours behind it in October.
        let dalvik = GeoPoint(latitude: 65.9711, longitude: -18.5304)
        XCTAssertEqual(ScooterSeasonalPause.active(at: dalvik, on: january), ScooterSeasonalPause.Active(city: "Dalvík", back: .month(5)))
        XCTAssertNil(ScooterSeasonalPause.active(at: dalvik, on: try at("2026-10-20T23:30:00Z")))
        XCTAssertNotNil(ScooterSeasonalPause.active(at: dalvik, on: try at("2026-10-21T00:30:00Z")))
        let leduc = GeoPoint(latitude: 53.2645, longitude: -113.5593)
        XCTAssertEqual(ScooterSeasonalPause.active(at: leduc, on: january), ScooterSeasonalPause.Active(city: "Leduc, AB", back: .month(5)))
        XCTAssertNil(ScooterSeasonalPause.active(at: leduc, on: try at("2026-10-22T05:30:00Z")))
        XCTAssertNotNil(ScooterSeasonalPause.active(at: leduc, on: try at("2026-10-22T06:30:00Z")))
        XCTAssertNil(ScooterSeasonalPause.active(at: leduc, on: try at("2027-05-01T18:00:00Z")))
        // Bodø keeps Oslo's clock, one hour ahead of UTC in winter.
        let bodo = GeoPoint(latitude: 67.2804, longitude: 14.4049)
        XCTAssertEqual(ScooterSeasonalPause.active(at: bodo, on: january), ScooterSeasonalPause.Active(city: "Bodø", back: .month(4)))
        XCTAssertNil(ScooterSeasonalPause.active(at: bodo, on: try at("2026-11-30T22:30:00Z")))
        XCTAssertNotNil(ScooterSeasonalPause.active(at: bodo, on: try at("2026-11-30T23:30:00Z")))
        XCTAssertNil(ScooterSeasonalPause.active(at: bodo, on: try at("2027-04-01T12:00:00Z")))

        // After a night ban, before providers down, with a calendar, calm.
        XCTAssertEqual(
            ScooterDockNotice.notices(
                season: season,
                health: ScooterProviderHealth(downProviders: [.lime], hasUnknownFailures: false),
                metadata: ScooterResponseMetadata(partial: true, failedSources: ["canada:lime_quebec"]),
                shownCount: 0
            ),
            [.season(season), .providersDown([.lime])]
        )
        XCTAssertEqual(ScooterDockNotice.season(season).systemImage, "calendar")
        XCTAssertTrue(ScooterDockNotice.season(season).isCalm)
        XCTAssertFalse(ScooterDockNotice.parkingUnavailable.isCalm)

        let sentences: [ScooterLanguage: String] = [
            .en: "Off season in Montréal: scooters are back in April",
            .de: "Saisonpause in Montréal: Scooter wieder im April",
            .fr: "Pause saisonnière à Montréal\u{a0}: retour des trottinettes en avril",
            .it: "Pausa stagionale a Montréal: monopattini di nuovo in aprile",
            .nl: "Seizoenspauze in Montréal: deelsteps terug in april",
            .nb: "Montréal: sesongpause, elsparkesykler igjen i april",
            .pt: "Pausa sazonal em Montréal: trotinetes de volta em abril",
            .es: "Pausa de temporada en Montréal: los patinetes vuelven en abril",
            .is: "Montréal: árstíðabundið hlé, rafskúturnar koma aftur í apríl",
        ]
        XCTAssertEqual(Set(sentences.keys), Set(ScooterLanguage.allCases))
        for (language, sentence) in sentences {
            ScooterLanguage.current = language
            // Spanish says scooter where the iPhone's region is in Latin America or the US.
            XCTAssertEqual(ScooterDockNotice.season(season).text, language.written(sentence, in: language.locale.region), language.rawValue)
        }
    }

    func testAPauseUntilTheStreetsAreClearHoldsUntilMayAtTheLatestAndComesBackEachWinter() throws {
        let iso = ISO8601DateFormatter()
        func at(_ string: String) throws -> Date { try XCTUnwrap(iso.date(from: string)) }
        // Skien's: from 15 December, back once the streets are clear of snow and ice.
        let clear = ScooterSeasonalPause(from: "12-15", until: "clear", timeZone: "Europe/Oslo")
        // Midnight in Oslo is 23:00 UTC in December, 22:00 in April.
        XCTAssertFalse(clear.holds(on: try at("2026-12-14T22:59:00Z")))
        XCTAssertTrue(clear.holds(on: try at("2026-12-14T23:00:00Z")))
        XCTAssertTrue(clear.holds(on: try at("2027-03-20T12:00:00Z")))
        XCTAssertTrue(clear.holds(on: try at("2027-04-30T21:59:00Z")))
        XCTAssertFalse(clear.holds(on: try at("2027-04-30T22:00:00Z")))
        XCTAssertFalse(clear.holds(on: try at("2027-10-18T12:00:00Z")))
        XCTAssertTrue(clear.holds(on: try at("2027-12-15T12:00:00Z")))

        // It says since when rather than a month, and goes first, as it may end any day.
        let january = try at("2027-01-20T12:00:00Z")
        let trondheim = ScooterSeasonalPause(from: "12-02", until: "03-15", timeZone: "Europe/Oslo")
        XCTAssertEqual(ScooterSeasonalPause.back([clear], on: january), .clear(from: "12-15"))
        XCTAssertEqual(ScooterSeasonalPause.back([trondheim, clear], on: january), .clear(from: "12-15"))
        XCTAssertNil(ScooterSeasonalPause.back([trondheim, clear], on: try at("2026-12-10T12:00:00Z")))
        // Since the day the last of the operators stopped, in whatever order, across the new year too.
        let earlier = ScooterSeasonalPause(from: "11-24", until: "clear", timeZone: "Europe/Oslo")
        let newYear = ScooterSeasonalPause(from: "01-04", until: "clear", timeZone: "Europe/Oslo")
        XCTAssertEqual(ScooterSeasonalPause.back([earlier, clear], on: january), .clear(from: "12-15"))
        XCTAssertEqual(ScooterSeasonalPause.back([clear, earlier], on: january), .clear(from: "12-15"))
        XCTAssertEqual(ScooterSeasonalPause.back([clear, newYear], on: january), .clear(from: "01-04"))

        // Skien and Porsgrunn in the catalog, the latter reached by both of Ryde's feeds.
        let skien = GeoPoint(latitude: 59.2075, longitude: 9.6107)
        let porsgrunn = GeoPoint(latitude: 59.1411, longitude: 9.6555)
        XCTAssertNil(ScooterSeasonalPause.active(at: skien, on: try at("2026-12-14T22:30:00Z")))
        XCTAssertEqual(ScooterSeasonalPause.active(at: skien, on: try at("2026-12-14T23:30:00Z")),
                       ScooterSeasonalPause.Active(city: "Skien", back: .clear(from: "12-15")))
        XCTAssertEqual(ScooterSeasonalPause.active(at: porsgrunn, on: try at("2027-03-20T12:00:00Z")),
                       ScooterSeasonalPause.Active(city: "Porsgrunn", back: .clear(from: "12-15")))
        XCTAssertNotNil(ScooterSeasonalPause.active(at: porsgrunn, on: try at("2027-04-30T21:30:00Z")))
        XCTAssertNil(ScooterSeasonalPause.active(at: porsgrunn, on: try at("2027-04-30T22:30:00Z")))
        XCTAssertNotNil(ScooterSeasonalPause.active(at: skien, on: try at("2027-12-15T12:00:00Z")))
    }

    func testAPauseUntilSpringHoldsUntilMayAtTheLatestAndSaysSoWhileNoScooterIsInView() throws {
        defer { ScooterLanguage.current = .atLaunch }
        let iso = ISO8601DateFormatter()
        func at(_ string: String) throws -> Date { try XCTUnwrap(iso.date(from: string)) }
        // Kos's: Hoppy takes its scooters in with the end of the season, and names no day for their return.
        let spring = ScooterSeasonalPause(from: "11-03", until: "spring", timeZone: "Europe/Athens")
        XCTAssertFalse(spring.holds(on: try at("2026-11-02T21:59:00Z")))
        XCTAssertTrue(spring.holds(on: try at("2026-11-02T22:00:00Z")))
        XCTAssertTrue(spring.holds(on: try at("2027-04-30T20:59:00Z")))
        XCTAssertFalse(spring.holds(on: try at("2027-04-30T21:00:00Z")))

        // Told only where no other operator has more to say.
        let january = try at("2027-01-20T12:00:00Z")
        let march = ScooterSeasonalPause(from: "11-03", until: "03-10", timeZone: "Europe/Athens")
        let clear = ScooterSeasonalPause(from: "12-15", until: "clear", timeZone: "Europe/Athens")
        XCTAssertEqual(ScooterSeasonalPause.back([spring], on: january), .spring)
        XCTAssertEqual(ScooterSeasonalPause.back([spring, march], on: january), .month(3))
        XCTAssertEqual(ScooterSeasonalPause.back([spring, clear], on: january), .clear(from: "12-15"))

        let kos = GeoPoint(latitude: 36.8938, longitude: 27.2877)
        let season = ScooterSeasonalPause.Active(city: "Kos", back: .spring)
        // The answers name the feed as closed too, for the versions before this one.
        XCTAssertEqual(ScooterSeasonalPause.active(at: kos, on: january, seasonOver: ["greece:hoppy_gr_kos"]), season)
        XCTAssertNil(ScooterSeasonalPause.active(at: kos, on: try at("2027-05-02T12:00:00Z")))
        let metadata = ScooterResponseMetadata(partial: false, failedSources: [])
        XCTAssertEqual(ScooterDockNotice.notices(season: season, health: .healthy, metadata: metadata, shownCount: 0), [.season(season)])
        XCTAssertEqual(
            ScooterDockNotice.notices(season: season, scootersInView: true, health: .healthy, metadata: metadata, shownCount: 12), []
        )
        ScooterLanguage.current = .en
        XCTAssertEqual(ScooterDockNotice.season(season).text, "Off season in Kos: scooters are back in spring")
        ScooterLanguage.current = .de
        XCTAssertEqual(ScooterDockNotice.season(season).text, "Saisonpause in Kos: Scooter wieder im Frühling")
    }

    func testThePauseUntilTheStreetsAreClearGivesWayOnceScootersAreInView() throws {
        defer { ScooterLanguage.current = .atLaunch }
        let season = ScooterSeasonalPause.Active(city: "Skien", back: .clear(from: "12-15"))
        let metadata = ScooterResponseMetadata(partial: false, failedSources: [])
        XCTAssertEqual(ScooterDockNotice.notices(season: season, health: .healthy, metadata: metadata, shownCount: 0),
                       [.season(season)])
        // Ryde back in March: the notice gives way.
        XCTAssertEqual(
            ScooterDockNotice.notices(season: season, scootersInView: true, health: .healthy, metadata: metadata, shownCount: 12),
            []
        )
        // A pause with a set end stays, as the town's rule.
        let montreal = ScooterSeasonalPause.Active(city: "Montréal", back: .month(4))
        XCTAssertEqual(
            ScooterDockNotice.notices(season: montreal, scootersInView: true, health: .healthy, metadata: metadata, shownCount: 1),
            [.season(montreal)]
        )

        // The day as the language and the region write it.
        XCTAssertEqual(ScooterSeasonalPause.dayName("12-15", locale: Locale(identifier: "en_GB")), "15 December")
        XCTAssertEqual(ScooterSeasonalPause.dayName("12-15", locale: Locale(identifier: "en_US")), "December 15")
        XCTAssertEqual(ScooterSeasonalPause.dayName("12-01", locale: Locale(identifier: "fr_FR")), "1er décembre")
        XCTAssertEqual(ScooterSeasonalPause.dayName("12-11", locale: Locale(identifier: "fr_FR")), "11 décembre")
        XCTAssertEqual(ScooterSeasonalPause.dayName("12-01", locale: Locale(identifier: "de_CH")), "1. Dezember")
        let english = ScooterSeasonalPause.dayName("12-15", locale: ScooterLanguage.en.locale)
        let sentences: [ScooterLanguage: String] = [
            .en: "Off season in Skien: from \(english) until the streets are clear",
            .de: "Saisonpause in Skien: ab 15. Dezember, bis die Strassen schnee- und eisfrei sind",
            .fr: "Pause saisonnière à Skien\u{a0}: dès le 15 décembre, jusqu’à ce que les rues soient dégagées",
            .it: "Pausa stagionale a Skien: dal 15 dicembre finché le strade non saranno libere da neve e ghiaccio",
            .nl: "Seizoenspauze in Skien: vanaf 15 december tot de straten sneeuw- en ijsvrij zijn",
            .nb: "Skien: sesongpause fra 15. desember til det er snø- og isfritt",
            .pt: "Pausa sazonal em Skien: a partir de 15 de dezembro, até as ruas estarem livres de neve e gelo",
            .es: "Pausa de temporada en Skien: desde el 15 de diciembre hasta que las calles estén libres de nieve y hielo",
            .is: "Skien: árstíðabundið hlé frá 15. desember þar til göturnar verða auðar",
        ]
        XCTAssertEqual(Set(sentences.keys), Set(ScooterLanguage.allCases))
        for (language, sentence) in sentences {
            ScooterLanguage.current = language
            XCTAssertEqual(ScooterDockNotice.season(season).text, sentence, language.rawValue)
        }
    }

    /// The bounds of neighbouring towns overlap: the one whose centre is nearest is meant, as on the website
    /// (activeSeasonalPause), where the first town of the list with a pause was, and none with an open one around.
    func testTheSeasonOfTheTownWithTheNearestCentreIsTold() throws {
        let january = try XCTUnwrap(ISO8601DateFormatter().date(from: "2027-01-20T17:00:00Z"))
        func centre(_ id: String) throws -> GeoPoint {
            try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == id }, id).center
        }
        // Lørenskog's scooters are away until March; Oslo's bounds, which hold its centre, have theirs all winter.
        let lorenskog = ScooterSeasonalPause.Active(city: "Lørenskog", back: .month(3), besideOpen: true)
        XCTAssertEqual(ScooterSeasonalPause.active(at: try centre("no:Lørenskog"), on: january), lorenskog)
        XCTAssertNil(ScooterSeasonalPause.active(at: try centre("no:Oslo"), on: january))
        // Between towns that are all away, each its own: Ajax was told Pickering's return, St. Albert named Edmonton.
        XCTAssertEqual(ScooterSeasonalPause.active(at: try centre("ca:on:Ajax"), on: january),
                       ScooterSeasonalPause.Active(city: "Ajax, ON", back: .clear(from: "11-15")))
        XCTAssertEqual(ScooterSeasonalPause.active(at: try centre("ca:on:Pickering"), on: january),
                       ScooterSeasonalPause.Active(city: "Pickering, ON", back: .month(4)))
        XCTAssertEqual(ScooterSeasonalPause.active(at: try centre("ca:ab:St. Albert"), on: january)?.city, "St. Albert, AB")
        XCTAssertEqual(ScooterSeasonalPause.active(at: try centre("ca:ab:Edmonton"), on: january)?.city, "Edmonton, AB")

        // Beside a town with scooters, those in view may be that town's: the season gives way, even with its month.
        let metadata = ScooterResponseMetadata(partial: false, failedSources: [])
        XCTAssertEqual(ScooterDockNotice.notices(season: lorenskog, health: .healthy, metadata: metadata, shownCount: 0), [.season(lorenskog)])
        XCTAssertEqual(
            ScooterDockNotice.notices(season: lorenskog, scootersInView: true, health: .healthy, metadata: metadata, shownCount: 9), []
        )
    }

    /// The bike shares that close for the winter, for a rider looking for bikes (activeBikePause on the web).
    func testTheDockSaysWhenTheBikesOfATownWhoseBikeShareIsClosedAreBack() throws {
        defer { ScooterLanguage.current = .atLaunch }
        let iso = ISO8601DateFormatter()
        func at(_ string: String) throws -> Date { try XCTUnwrap(iso.date(from: string)) }
        let january = try at("2027-01-20T12:00:00Z")
        let vilnius = GeoPoint(latitude: 54.68916, longitude: 25.2798)
        let trondheim = GeoPoint(latitude: 63.4304, longitude: 10.3953)
        let april = ScooterSeasonalPause.Active(city: "Vilnius", back: .month(4), bikes: true)
        let spring = ScooterSeasonalPause.Active(city: "Trondheim", back: .spring, bikes: true)
        XCTAssertEqual(ScooterSeasonalPause.activeForBikes(at: vilnius, on: january), april)
        XCTAssertNil(ScooterSeasonalPause.activeForBikes(at: vilnius, on: try at("2027-04-02T12:00:00Z")))
        // Trondheim's scooters are away until 15 March, its bikes until spring: once an app that rents bikes there is
        // back, there may be bikes again, and nothing is said of the bike share's.
        XCTAssertEqual(ScooterSeasonalPause.activeForBikes(at: trondheim, on: january), spring)
        XCTAssertNil(ScooterSeasonalPause.activeForBikes(at: trondheim, on: try at("2027-03-20T12:00:00Z")))
        // Oslo's bikes stay out, and Paris's.
        XCTAssertNil(ScooterSeasonalPause.activeForBikes(at: GeoPoint(latitude: 59.9139, longitude: 10.7522), on: january))
        XCTAssertNil(ScooterSeasonalPause.activeForBikes(at: GeoPoint(latitude: 48.8566, longitude: 2.3522), on: january))
        XCTAssertTrue(ScooterCityCatalog.bikeSeasons.allSatisfy { !$0.pauses.isEmpty })

        let sentences: [ScooterLanguage: (april: String, spring: String)] = [
            .en: ("Off season in Vilnius: bikes are back in April", "Off season in Trondheim: bikes are back in spring"),
            .de: ("Saisonpause in Vilnius: Bikes wieder im April", "Saisonpause in Trondheim: Bikes wieder im Frühling"),
            .fr: ("Pause saisonnière à Vilnius\u{a0}: retour des vélos en avril", "Pause saisonnière à Trondheim\u{a0}: retour des vélos au printemps"),
            .it: ("Pausa stagionale a Vilnius: bici di nuovo in aprile", "Pausa stagionale a Trondheim: bici di nuovo in primavera"),
            .nl: ("Seizoenspauze in Vilnius: deelfietsen terug in april", "Seizoenspauze in Trondheim: deelfietsen terug in het voorjaar"),
            .nb: ("Vilnius: sesongpause, sykler igjen i april", "Trondheim: sesongpause, syklene er tilbake til våren"),
            .pt: ("Pausa sazonal em Vilnius: bicicletas de volta em abril", "Pausa sazonal em Trondheim: bicicletas de volta na primavera"),
            .es: ("Pausa de temporada en Vilnius: las bicis vuelven en abril", "Pausa de temporada en Trondheim: las bicis vuelven en primavera"),
            .is: ("Vilnius: árstíðabundið hlé, hjólin koma aftur í apríl", "Trondheim: árstíðabundið hlé, hjólin koma aftur í vor"),
        ]
        XCTAssertEqual(Set(sentences.keys), Set(ScooterLanguage.allCases))
        for (language, sentence) in sentences {
            ScooterLanguage.current = language
            XCTAssertEqual(ScooterDockNotice.season(april).text, sentence.april, language.rawValue)
            XCTAssertEqual(ScooterDockNotice.season(spring).text, sentence.spring, language.rawValue)
        }
    }

    func testATownWhoseOperatorsHaveAllClosedItsSeasonIsOffSeasonUntilTheyReopen() throws {
        let iso = ISO8601DateFormatter()
        func at(_ string: String) throws -> Date { try XCTUnwrap(iso.date(from: string)) }
        let now = try at("2026-10-28T09:00:00Z")
        // The answers name the feeds in view whose operator says their season is over.
        let payload = try JSONDecoder().decode(ScooterResponseMetadataPayload.self, from: Data(#"""
        {"partial": false, "stale": false, "failedSources": [], "sources": {"kazakhstan": "fresh"},
         "generatedAt": "2026-10-28T09:00:00.000Z", "seasonOver": ["kazakhstan:whoosh_kz_nqz"],
         "truncated": false, "totalVehicles": 0, "mode": "vehicles"}
        """#.utf8))
        XCTAssertEqual(payload.model.seasonOver, ["kazakhstan:whoosh_kz_nqz"])
        XCTAssertEqual(ScooterResponseMetadata(partial: false, failedSources: []).seasonOver, [])

        // Whoosh closed these three on 24 October 2026; Jet and Bolt still run in Almaty.
        let almaty = GeoPoint(latitude: 43.298812, longitude: 76.939435)
        let astana = GeoPoint(latitude: 51.143975, longitude: 71.43581)
        let zapopan = GeoPoint(latitude: 20.721331, longitude: -103.391882)
        XCTAssertEqual(
            ScooterCityCatalog.cities.first { $0.id == "kz:Almaty" }?.feeds.map(\.id),
            ["kazakhstan:jet_kz_almaty", "kazakhstan:whoosh_kz_ala", "kazakhstan:bolt_kz_app_122"]
        )
        XCTAssertNil(ScooterSeasonalPause.active(at: almaty, on: now, seasonOver: ["kazakhstan:whoosh_kz_ala"]))
        XCTAssertEqual(
            ScooterSeasonalPause.active(at: astana, on: now, seasonOver: ["kazakhstan:whoosh_kz_nqz"]),
            ScooterSeasonalPause.Active(city: "Astana", back: .seasonOver)
        )
        XCTAssertEqual(
            ScooterSeasonalPause.active(at: zapopan, on: now, seasonOver: ["mexico:whoosh_mx_zap"]),
            ScooterSeasonalPause.Active(city: "Zapopan", back: .seasonOver)
        )
        // Open again, or another town's feed closed: no pause.
        XCTAssertNil(ScooterSeasonalPause.active(at: astana, on: now))
        XCTAssertNil(ScooterSeasonalPause.active(at: astana, on: now, seasonOver: ["mexico:whoosh_mx_zap"]))
        // Almaty too once Jet and Bolt close as well, and not while Bolt runs.
        XCTAssertNil(ScooterSeasonalPause.active(at: almaty, on: now, seasonOver: ["kazakhstan:whoosh_kz_ala", "kazakhstan:jet_kz_almaty"]))
        XCTAssertEqual(
            ScooterSeasonalPause.active(at: almaty, on: now, seasonOver: [
                "kazakhstan:whoosh_kz_ala", "kazakhstan:jet_kz_almaty", "kazakhstan:bolt_kz_app_122",
            ]),
            ScooterSeasonalPause.Active(city: "Almaty", back: .seasonOver)
        )

        // An operator in its own pause counts as closed; one with scooters does not.
        let montreal = GeoPoint(latitude: 45.5, longitude: -73.57)
        let quebec = [ScooterCity(
            id: "ca:Montréal", name: "Montréal", countryCode: "CA", center: montreal,
            bounds: GeoBounds(south: 45.41, west: -73.98, north: 45.7, east: -73.47),
            feeds: [ScooterCityFeed(id: "canada:bird_montreal", pause: Self.winter), ScooterCityFeed(id: "canada:whoosh_montreal")]
        )]
        let closed: Set<String> = ["canada:whoosh_montreal"]
        XCTAssertEqual(
            ScooterSeasonalPause.active(at: montreal, on: try at("2027-01-20T17:00:00Z"), among: quebec, seasonOver: closed),
            ScooterSeasonalPause.Active(city: "Montréal", back: .seasonOver)
        )
        XCTAssertNil(ScooterSeasonalPause.active(at: montreal, on: try at("2026-11-10T17:00:00Z"), among: quebec, seasonOver: closed))
        XCTAssertNil(ScooterSeasonalPause.active(at: montreal, on: try at("2027-01-20T17:00:00Z"), among: quebec))
    }

    func testTheClosedSeasonGivesWayOnceScootersAreInView() throws {
        defer { ScooterLanguage.current = .atLaunch }
        let season = ScooterSeasonalPause.Active(city: "Zapopan", back: .seasonOver)
        let metadata = ScooterResponseMetadata(partial: false, failedSources: [], seasonOver: ["mexico:whoosh_mx_zap"])
        XCTAssertEqual(ScooterDockNotice.notices(season: season, health: .healthy, metadata: metadata, shownCount: 0),
                       [.season(season)])
        XCTAssertEqual(
            ScooterDockNotice.notices(season: season, scootersInView: true, health: .healthy, metadata: metadata, shownCount: 3),
            []
        )

        let sentences: [ScooterLanguage: String] = [
            .en: "Off season in Zapopan: scooters are back when the operator reopens",
            .de: "Saisonpause in Zapopan: Scooter wieder, sobald der Anbieter die Saison eröffnet",
            .fr: "Pause saisonnière à Zapopan\u{a0}: retour des trottinettes à la réouverture par l’opérateur",
            .it: "Pausa stagionale a Zapopan: monopattini di nuovo alla riapertura dell’operatore",
            .nl: "Seizoenspauze in Zapopan: deelsteps terug zodra de aanbieder weer opent",
            .nb: "Zapopan: sesongpause, elsparkesyklene er tilbake når operatøren åpner igjen",
            .pt: "Pausa sazonal em Zapopan: trotinetes de volta quando o operador reabrir",
            .es: "Pausa de temporada en Zapopan: los patinetes vuelven cuando el operador reabra",
            .is: "Zapopan: árstíðabundið hlé, rafskúturnar koma aftur þegar fyrirtækið opnar á ný",
        ]
        XCTAssertEqual(Set(sentences.keys), Set(ScooterLanguage.allCases))
        for (language, sentence) in sentences {
            ScooterLanguage.current = language
            // Spanish says scooter where the iPhone's region is in Latin America or the US.
            XCTAssertEqual(ScooterDockNotice.season(season).text, language.written(sentence, in: language.locale.region), language.rawValue)
        }
        XCTAssertEqual(
            ScooterLanguage.es.written(sentences[.es] ?? "", in: Locale.Region("MX")),
            "Pausa de temporada en Zapopan: los scooters vuelven cuando el operador reabra"
        )
    }
}

// Settings › About › Send feedback.
extension ScooterModelsTests {
    func testTheFeedbackMailNamesTheVersionInItsSubject() {
        XCTAssertFalse(ScooterLinks.appVersion.isEmpty)
        XCTAssertEqual(
            ScooterLinks.feedback.absoluteString,
            "mailto:hello@scootradar.com?subject=ScootRadar%20\(ScooterLinks.appVersion)%20feedback"
        )
    }

    func testEveryLanguageSaysSendFeedbackAndNamesTheVersion() throws {
        for language in ["en", "de", "fr", "it", "nl", "nb", "pt", "es", "is"] {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            // A missing translation would read as the English key.
            let feedback = strings.localizedString(forKey: "Send feedback", value: nil, table: nil)
            XCTAssertEqual(feedback == "Send feedback", language == "en", "\(language): \(feedback)")
            let version = strings.localizedString(forKey: "Version %@", value: nil, table: nil)
            XCTAssertEqual(version.components(separatedBy: "%@").count, 2, "\(language): \(version)")
        }
    }
}

// Settings › Units (issue #14): kilometres or miles whatever the region and the language.
extension ScooterModelsTests {
    func testChosenUnitsMeasureInKilometresOrMilesWhateverTheRegion() {
        let swiss = Locale(identifier: "de_CH")
        let irish = Locale(identifier: "en_IE")
        let british = Locale(identifier: "en_GB")
        let american = Locale(identifier: "en_US")

        // Automatic keeps the region's own, the locale as it is.
        for locale in [swiss, irish, british, american] {
            XCTAssertEqual(ScooterUnits.automatic.applied(to: locale), locale)
            XCTAssertEqual(ScooterUnits.automatic.applied(to: locale).measurementSystem, locale.measurementSystem)
        }
        XCTAssertNil(ScooterUnits.automatic.measurementSystem(in: .unitedKingdom))

        // Kilometres, in Britain and the US too.
        for locale in [swiss, irish, british, american] {
            let metric = ScooterUnits.metric.applied(to: locale)
            XCTAssertEqual(metric.measurementSystem, .metric, locale.identifier)
            XCTAssertEqual(metric.language.languageCode, locale.language.languageCode)
            XCTAssertEqual(metric.region, locale.region)
            XCTAssertEqual(plainSpaces(Scooter.formattedLength(meters: 300, locale: metric)), "300 m", locale.identifier)
            XCTAssertEqual(plainSpaces(Scooter.formattedLength(meters: 1_250, locale: metric)), "1.3 km", locale.identifier)
            XCTAssertEqual(ScooterRangeFilter.Unit(locale: metric), .kilometres, locale.identifier)
        }

        // Miles: in feet under half a mile outside the UK, as iOS writes them on roads, and in yards in it.
        let irishMiles = ScooterUnits.imperial.applied(to: irish)
        XCTAssertEqual(irishMiles.measurementSystem, .us)
        XCTAssertEqual(irishMiles.region, irish.region)
        XCTAssertEqual(
            [12, 300, 3_000, 61_000].map { plainSpaces(Scooter.formattedLength(meters: $0, locale: irishMiles)) },
            ["40 ft", "1,000 ft", "1.9 mi", "38 mi"]
        )
        let swissMiles = ScooterUnits.imperial.applied(to: swiss)
        XCTAssertEqual(swissMiles.measurementSystem, .us)
        XCTAssertEqual(swissMiles.language.languageCode, .german)
        XCTAssertTrue(plainSpaces(Scooter.formattedLength(meters: 300, locale: swissMiles)).hasSuffix(" ft"))
        XCTAssertEqual(plainSpaces(Scooter.formattedLength(meters: 3_000, locale: swissMiles)), "1.9 mi")

        let britishMiles = ScooterUnits.imperial.applied(to: british)
        XCTAssertEqual(ScooterUnits.imperial.measurementSystem(in: .unitedKingdom), .uk)
        XCTAssertEqual(britishMiles.measurementSystem, .uk)
        XCTAssertEqual(
            [12, 300, 3_000].map { plainSpaces(Scooter.formattedLength(meters: $0, locale: britishMiles)) },
            ["10 yd", "350 yd", "1.9 mi"]
        )
        XCTAssertEqual(ScooterUnits.imperial.applied(to: american).measurementSystem, .us)

        for locale in [irishMiles, swissMiles, britishMiles] {
            XCTAssertEqual(ScooterRangeFilter.Unit(locale: locale), .miles, locale.identifier)
        }

        // The closest cities, in whole kilometres or miles as chosen.
        let bern = ScooterCityCatalog.nearest(to: GeoPoint(latitude: 46.7741, longitude: 8.1558), count: 1)[0]
        XCTAssertEqual(plainSpaces(bern.formattedDistance(locale: swissMiles)), "36 mi")
        XCTAssertEqual(plainSpaces(bern.formattedDistance(locale: ScooterUnits.metric.applied(to: american))), "57 km")
    }

    @MainActor
    func testChosenUnitsWriteTheZonesSpeedsInKilometresOrMilesAnHour() {
        let swiss = Locale(identifier: "en_CH")
        let american = Locale(identifier: "en_US")
        XCTAssertEqual(ZoneLegend.speedText(12.87 ... 16.09, locale: ScooterUnits.imperial.applied(to: swiss)), "8–10 mph")
        XCTAssertEqual(ZoneLegend.speedText(6 ... 15, locale: ScooterUnits.metric.applied(to: american)), "6–15 km/h")
        XCTAssertEqual(ZoneLegend.speedText(6 ... 15, locale: ScooterUnits.automatic.applied(to: swiss)), "6–15 km/h")
    }

    /// Every locale the app writes with, the language of the launch's and the others', is in the units chosen.
    func testTheLanguageShownWritesInTheUnitsChosen() {
        defer { ScooterUnits.current = .automatic }
        let other = ScooterLanguage.allCases.first { $0 != ScooterLanguage.atLaunch } ?? .de

        ScooterUnits.current = .automatic
        XCTAssertEqual(ScooterLanguage.atLaunch.locale.measurementSystem, Locale.current.measurementSystem)
        XCTAssertEqual(other.locale.measurementSystem, Locale.current.measurementSystem)

        ScooterUnits.current = .metric
        XCTAssertEqual(ScooterLanguage.atLaunch.locale.measurementSystem, .metric)
        XCTAssertEqual(other.locale.measurementSystem, .metric)
        XCTAssertEqual(other.locale.language.languageCode?.identifier, other.rawValue)
        XCTAssertEqual(other.locale.region, Locale.current.region)

        ScooterUnits.current = .imperial
        XCTAssertNotEqual(ScooterLanguage.atLaunch.locale.measurementSystem, .metric)
        XCTAssertNotEqual(other.locale.measurementSystem, .metric)
        XCTAssertEqual(
            ScooterWriting(language: other, units: .metric).locale.measurementSystem, .metric,
            "The screen model's own choice, whatever the global one"
        )
    }

    /// Settings › Passes: a status that the row's HStack would cut beside the name, in more than two lines or inside a
    /// word, goes under it (Android's PassRowTest.aStatusThatHalfTheRowWouldCutGoesUnderTheName). The widths are those
    /// the HStack gave the status on a 375-point iPhone in German at xxLarge: about 135 points beside "PubliBike /
    /// Velospot", where it read "Kostenlos entsperren · 3…", and 190 beside "Lime", where it wrapped whole.
    func testAStatusThatThePassRowWouldCutGoesUnderTheName() {
        let both = "Kostenlos entsperren · 30 Freimin."
        XCTAssertFalse(ScooterPassRowLayout.showsWhole(both, width: 135, size: .xxLarge))
        XCTAssertTrue(ScooterPassRowLayout.showsWhole(both, width: 190, size: .xxLarge))
        XCTAssertTrue(ScooterPassRowLayout.showsWhole(both, width: 300, size: .large), "On one line")
        // "Nicht" over "eingerichtet".
        XCTAssertTrue(ScooterPassRowLayout.showsWhole("Nicht eingerichtet", width: 105, size: .xxLarge))
        // A word wider than its column is broken inside it, on two lines or not.
        XCTAssertFalse(ScooterPassRowLayout.showsWhole("Abgelaufen", width: 60, size: .large))
        XCTAssertFalse(ScooterPassRowLayout.showsWhole("Nicht eingerichtet", width: 80, size: .xxLarge))
    }
}


// Bikes beside scooters, in beta (docs/bikes-beta.md).
extension ScooterModelsTests {
    func testTheVehicleChoiceNamesTheBikesInTheRequestAndShowsItsKinds() {
        XCTAssertEqual(ScooterVehicleChoice.allCases, [.scooters, .bikes, .both])
        XCTAssertEqual(ScooterVehicleChoice.allCases.map(\.queryValue), [nil, "bike", "scooter,bike"])
        XCTAssertEqual(ScooterVehicleChoice.allCases.map(\.title), ["Scooters", "Bikes", "Both"])
        XCTAssertEqual(ScooterVehicleChoice.allCases.map(\.includesScooters), [true, false, true])
        XCTAssertEqual(ScooterVehicleChoice.allCases.map(\.includesBikes), [false, true, true])

        func vehicle(_ kind: ScooterVehicleKind) -> Scooter {
            Scooter(
                provider: "lime", latitude: 47.3769, longitude: 8.5417, battery: 80, rangeMeters: nil,
                vehicleID: "\(kind)", deepLink: nil, rentalURIs: nil, distanceMeters: 0, kind: kind
            )
        }
        let kinds: [ScooterVehicleKind] = [.scooter, .ebike, .bike]
        XCTAssertEqual(kinds.map { ScooterVehicleChoice.scooters.shows(vehicle($0)) }, [true, false, false])
        XCTAssertEqual(kinds.map { ScooterVehicleChoice.bikes.shows(vehicle($0)) }, [false, true, true])
        XCTAssertEqual(kinds.map { ScooterVehicleChoice.both.shows(vehicle($0)) }, [true, true, true])

        // The answer's vehicle_type: none for a scooter, and a kind not known yet is a bike.
        XCTAssertEqual(ScooterVehicleKind(vehicleType: nil), .scooter)
        XCTAssertEqual(ScooterVehicleKind(vehicleType: "ebike"), .ebike)
        XCTAssertEqual(ScooterVehicleKind(vehicleType: "bike"), .bike)
        XCTAssertEqual(ScooterVehicleKind(vehicleType: "cargo_bike"), .bike)
        XCTAssertEqual(kinds.map(\.tag), [nil, "E-bike", "Bike"])
        XCTAssertEqual(kinds.map { String(format: $0.named, "Lime") }, ["Lime scooter", "Lime e-bike", "Lime bike"])
        XCTAssertEqual(kinds.map(\.detailsHint), ["Shows scooter details", "Shows bike details", "Shows bike details"])
        XCTAssertEqual(kinds.map(\.symbol), ["scooter", "bicycle", "bicycle"])
        XCTAssertEqual(ScooterVehicleChoice.allCases.map(\.symbol), ["scooter", "bicycle", "scooter"])
    }

    /// A cargo bike, as nextbike's CARGObikes, is named one beside its kind, "Cargo e-bike" or "Cargo bike", and is
    /// still an e-bike or a bike; a scooter is never one, whatever the answer says.
    func testACargoBikeIsNamedOneBesideItsKind() {
        func vehicle(_ kind: ScooterVehicleKind, cargo: Bool) -> Scooter {
            Scooter(
                provider: "nextbike", latitude: 50.7374, longitude: 7.0982, battery: nil, rangeMeters: nil,
                vehicleID: "\(kind)-\(cargo)", deepLink: nil, rentalURIs: nil, distanceMeters: 0, kind: kind, isCargo: cargo
            )
        }
        let kinds: [ScooterVehicleKind] = [.scooter, .ebike, .bike]
        let cargo = kinds.map { vehicle($0, cargo: true) }
        XCTAssertEqual(cargo.map(\.isCargo), [false, true, true])
        XCTAssertEqual(cargo.map(\.kind), kinds)
        XCTAssertEqual(cargo.map(\.kindTag), [nil, "Cargo e-bike", "Cargo bike"])
        XCTAssertEqual(
            cargo.map { String(format: $0.named, "nextbike") },
            ["nextbike scooter", "nextbike cargo e-bike", "nextbike cargo bike"]
        )
        let plain = kinds.map { vehicle($0, cargo: false) }
        XCTAssertEqual(plain.map(\.kindTag), [nil, "E-bike", "Bike"])
        XCTAssertEqual(plain.map { String(format: $0.named, "nextbike") }, ["nextbike scooter", "nextbike e-bike", "nextbike bike"])
        // Not the same vehicle to the map, which draws it again when it changes.
        XCTAssertNotEqual(vehicle(.bike, cargo: true), vehicle(.bike, cargo: false))
        XCTAssertTrue(ScooterVehicleChoice.bikes.shows(cargo[2]))
    }

    /// Bikes alone say bike and bikes, both say vehicle and vehicles, and scooters every word they said before.
    func testTheDockAndTheSearchBarSayBikesWithBikesAndVehiclesWithBoth() {
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 1, kinds: .bikes), "bike nearby")
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 3, kinds: .bikes), "bikes nearby")
        XCTAssertEqual(ScooterCountContext.onThisMap.label(for: 1, kinds: .bikes), "bike on this map")
        XCTAssertEqual(ScooterCountContext.onThisMap.label(for: 3, kinds: .bikes), "bikes on this map")
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 1, kinds: .both), "vehicle nearby")
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 3, kinds: .both), "vehicles nearby")
        XCTAssertEqual(ScooterCountContext.onThisMap.label(for: 1, kinds: .both), "vehicle on this map")
        XCTAssertEqual(ScooterCountContext.onThisMap.label(for: 0, kinds: .both), "vehicles on this map")
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 1), "scooter nearby")
        // French counts nothing in the singular, bikes too.
        XCTAssertEqual(ScooterCountContext.nearby.label(for: 0, kinds: .bikes, language: "fr"), "bike nearby")

        XCTAssertEqual(ScooterDockHint.tapCity.text(kinds: .bikes), "Tap a city to see its bikes.")
        XCTAssertEqual(ScooterDockHint.tapCity.text(kinds: .both), "Tap a city to see its vehicles.")
        XCTAssertEqual(ScooterDockHint.tapCity.text, "Tap a city to see its scooters.")
        XCTAssertEqual(ScooterDockHint.emptyArea.text(kinds: .bikes), "No bikes here right now. Zoom out or move the map.")
        XCTAssertEqual(ScooterDockHint.emptyArea.text(kinds: .both), "No vehicles here right now. Zoom out or move the map.")

        XCTAssertEqual(ScooterVehicleChoice.allCases.map(\.findingText), ["Finding scooters…", "Finding bikes…", "Finding vehicles…"])
        XCTAssertEqual(
            ScooterVehicleChoice.allCases.map(\.waitingText),
            ["Waiting for scooter data", "Waiting for bike data", "Waiting for vehicle data"]
        )
        XCTAssertEqual(
            ScooterVehicleChoice.allCases.map(\.noDataText),
            ["No scooter data here yet", "No bike data here yet", "No vehicle data here yet"]
        )
        XCTAssertEqual(ScooterVehicleChoice.scooters.providerCount("Lime", count: 3), "Lime, 3 scooters")
        XCTAssertEqual(ScooterVehicleChoice.bikes.providerCount("Lime", count: 1), "Lime, one bike")
        XCTAssertEqual(ScooterVehicleChoice.bikes.providerCount("Lime", count: 12), "Lime, 12 bikes")
        XCTAssertEqual(ScooterVehicleChoice.both.providerCount("Lime", count: 1), "Lime, one vehicle")
        XCTAssertEqual(ScooterVehicleChoice.both.providerCount("Lime", count: 12), "Lime, 12 vehicles")

        let served = ScooterSearchBarState.place(
            MapDestination(title: "Zürich HB", point: GeoPoint(latitude: 47.3782, longitude: 8.5402))
        )
        XCTAssertEqual(served.subtitle(kinds: .bikes), "Bikes near this place")
        XCTAssertEqual(served.subtitle(kinds: .both), "Vehicles near this place")
        XCTAssertEqual(served.subtitle, "Scooters near this place")
        XCTAssertEqual(served.accessibilityLabel(kinds: .bikes), "Showing bikes near \("Zürich HB".isolated)")
        XCTAssertEqual(served.accessibilityLabel(kinds: .both), "Showing vehicles near \("Zürich HB".isolated)")
        XCTAssertEqual(served.accessibilityLabel, "Showing scooters near \("Zürich HB".isolated)")
        // A town of bikes alone: the dock says there are no scooters there, and the bar promises none.
        let bikesAlone = ScooterSearchBarState.place(
            MapDestination(title: "Châtelet", point: GeoPoint(latitude: 48.8584, longitude: 2.3470))
        )
        XCTAssertEqual(bikesAlone.subtitle, String(localized: "Tap to search a city or address"))
        XCTAssertEqual(bikesAlone.accessibilityLabel, "Châtelet")
        XCTAssertEqual(bikesAlone.subtitle(kinds: .bikes), "Bikes near this place")
        XCTAssertEqual(bikesAlone.subtitle(kinds: .both), "Vehicles near this place")
        // Where no operator shares data, the place alone, in every mode.
        let unserved = ScooterSearchBarState.place(
            MapDestination(title: "Paradeplatz", point: GeoPoint(latitude: 46.7741, longitude: 8.1558))
        )
        XCTAssertEqual(unserved.accessibilityLabel(kinds: .bikes), "Paradeplatz")
        XCTAssertEqual(unserved.subtitle(kinds: .both), String(localized: "Tap to search a city or address"))
    }
}
