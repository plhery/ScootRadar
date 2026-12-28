import CoreLocation
import Foundation
import MapKit
import SwiftUI
import XCTest
@testable import ScootRadar

/// Directions on a card: the walking route drawn in the app, from the tap to
/// the rider's arrival, and everything that ends it on the way.
@MainActor
final class ScooterWalkTests: XCTestCase {
    private let rider = GeoPoint(latitude: 47.3769, longitude: 8.5417)

    // MARK: Showing the route

    func testDirectionsDrawsTheWayFromTheRiderAndTheCardCountsAlongIt() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: rider)
        h.model.selectScooter(target.id)
        let straight = try XCTUnwrap(h.model.straightLineDistance(to: target))

        h.model.showWalkingRoute(to: .scooter(target))

        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .finding)
        XCTAssertEqual(h.model.walkAnnouncement?.text, String(localized: "Finding the way…"))
        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)
        XCTAssertEqual(h.directions.requests.count, 1)
        XCTAssertEqual(h.directions.requests.first?.origin, rider)
        XCTAssertEqual(h.directions.requests.first?.target, GeoPoint(target.coordinate))

        let trail = try XCTUnwrap(h.model.walkTrail)
        XCTAssertTrue(trail.reveals)
        XCTAssertEqual(trail.walked, 0)
        XCTAssertEqual(trail.points.first, rider)
        XCTAssertEqual(trail.points.last, GeoPoint(target.coordinate))
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .hideRoute)
        XCTAssertNil(h.model.walkNote(for: .scooter(target)))
        XCTAssertTrue(h.model.isWalking)
        // The trail behind the rider goes a few metres at a time.
        XCTAssertEqual(h.manager.distanceFilter, 5)

        // The card, the pill and VoiceOver count along the route, not as the crow flies.
        let remaining = try XCTUnwrap(h.model.walkRemainingMetres)
        XCTAssertEqual(remaining, 500, accuracy: 3)
        XCTAssertGreaterThan(remaining, straight + 100)
        let minutes = ScooterMapLook.walkingMinutes(metres: remaining)
        XCTAssertEqual(h.model.approximateWalkingMinutes(to: target), minutes)
        XCTAssertEqual(h.model.cardContent(for: target).figures.first?.value, "\(minutes)")
        XCTAssertEqual(h.model.formattedDistance(for: target), Scooter.formattedLength(meters: remaining))
        XCTAssertEqual(h.model.walkAnnouncement?.text, String(
            format: String(localized: "Route shown: ≈%1$lld min walk · %2$@"),
            Int64(minutes),
            Scooter.formattedLength(meters: remaining)
        ))
    }

    func testWithoutALocationTheRiderIsLocatedFirstAndTheMapStaysPut() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: nil)
        h.model.selectScooter(target.id)
        let focus = h.model.focusRequest

        h.model.showWalkingRoute(to: .scooter(target))

        XCTAssertEqual(h.model.walk?.phase, .locating)
        XCTAssertTrue(h.model.isLocating)
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .finding)
        XCTAssertTrue(h.directions.requests.isEmpty)

        h.model.locationManager(h.manager, didUpdateLocations: [fix(at: rider)])

        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)
        XCTAssertEqual(h.directions.requests.first?.origin, rider)
        XCTAssertEqual(h.model.focusRequest, focus)
        XCTAssertEqual(h.model.selectedScooterID, target.id)
    }

    func testWhenTheRiderCannotBeLocatedTheCardOffersAppleMaps() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: nil, status: .denied)
        h.model.selectScooter(target.id)

        h.model.showWalkingRoute(to: .scooter(target))

        XCTAssertEqual(h.model.walk?.phase, .failed(.noLocation))
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .openInMaps)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .noLocation)
        XCTAssertEqual(h.model.walkAnnouncement?.text, String(localized: "Couldn’t find your location."))
        XCTAssertTrue(h.opened.targets.isEmpty)

        h.model.openWalkInMaps(to: .scooter(target))

        XCTAssertEqual(h.opened.targets, [.scooter(target)])
    }

    func testAWalkOfMoreThanTenKilometresOpensAppleMapsAsBefore() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: point(east: 0, north: 12_000))
        h.model.selectScooter(target.id)

        h.model.showWalkingRoute(to: .scooter(target))

        XCTAssertNil(h.model.walk)
        XCTAssertEqual(h.opened.targets, [.scooter(target)])
        XCTAssertTrue(h.directions.requests.isEmpty)
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .directions)
    }

    func testWithoutARouteTheCardOffersAppleMapsAndCountsAsTheCrowFlies() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: rider)
        h.directions.result = .failure(WalkingDirectionsError.noRoute)
        h.model.selectScooter(target.id)

        h.model.showWalkingRoute(to: .scooter(target))

        let failed = await waitUntil { h.model.walk?.phase == .failed(.noRoute) }
        XCTAssertTrue(failed)
        XCTAssertNil(h.model.walkTrail)
        XCTAssertFalse(h.model.isWalking)
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .openInMaps)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .noRoute)
        XCTAssertEqual(h.model.walkAnnouncement?.text, String(localized: "Couldn’t find a walking route."))
        XCTAssertEqual(h.model.walkingDistance(to: target), h.model.straightLineDistance(to: target))
        XCTAssertEqual(h.manager.distanceFilter, 20)
    }

    func testARiderAlreadyThereArrivesWithoutAskingForARoute() async throws {
        let target = scooter("s1", at: point(east: 10, north: 0))
        let h = try await harness(vehicles: [target], rider: rider)
        h.model.selectScooter(target.id)

        h.model.showWalkingRoute(to: .scooter(target))

        XCTAssertEqual(h.model.walk?.phase, .arrived)
        XCTAssertTrue(h.directions.requests.isEmpty)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .arrived)
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .directions)
        XCTAssertEqual(h.model.walkAnnouncement?.text, String(localized: "You’re there."))
    }

    // MARK: Walking

    func testWalkingAlongShrinksTheRouteUntilTheRiderIsThere() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)
        let revision = try XCTUnwrap(h.model.walkTrail?.revision)

        h.model.userLocation = point(east: 3, north: 60)

        XCTAssertEqual(h.model.walk?.progress ?? 0, 60, accuracy: 1)
        XCTAssertEqual(h.model.walkRemainingMetres ?? 0, 440, accuracy: 3)
        XCTAssertEqual(h.model.walkTrail?.walked ?? 0, 60.0 / 500, accuracy: 0.01)
        XCTAssertEqual(h.model.walkTrail?.revision, revision)

        h.model.userLocation = point(east: 200, north: 104)
        XCTAssertEqual(h.model.walk?.progress ?? 0, 300, accuracy: 1)

        h.model.userLocation = point(east: 300, north: 15)

        XCTAssertEqual(h.model.walk?.phase, .arrived)
        XCTAssertNil(h.model.walkTrail)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .arrived)
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .directions)
        XCTAssertEqual(h.model.walkAnnouncement?.text, String(localized: "You’re there."))
        XCTAssertEqual(h.manager.distanceFilter, 20)
        XCTAssertEqual(h.directions.requests.count, 1)
        // The card stays open on the scooter.
        XCTAssertEqual(h.model.dock, .scooter(target))
    }

    func testLeavingTheRouteFindsANewOneAtMostEveryFifteenSecondsAndTenTimes() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)
        let revision = try XCTUnwrap(h.model.walkTrail?.revision)

        h.clock.advance(5)
        h.model.userLocation = point(east: -100, north: 0)
        await settle()
        XCTAssertEqual(h.directions.requests.count, 1, "Too soon after the first route")

        h.directions.holds = true
        h.clock.advance(11)
        h.model.userLocation = point(east: -110, north: 0)
        let asked = await waitUntil { h.directions.requests.count == 2 }
        XCTAssertTrue(asked)
        XCTAssertEqual(h.directions.requests.last?.origin, point(east: -110, north: 0))
        // The old route stays on the map meanwhile.
        XCTAssertEqual(h.model.walk?.phase, .shown)
        XCTAssertEqual(h.model.walkTrail?.revision, revision)

        h.directions.releaseAll(with: .success([point(east: -110, north: 0), point(east: 300, north: 0)]))
        let swapped = await waitUntil { h.model.walkTrail.map { $0.revision != revision } == true }
        XCTAssertTrue(swapped)
        // Swapped in as it is: no fit, no drawing.
        XCTAssertEqual(h.model.walkTrail?.reveals, false)
        XCTAssertEqual(h.model.walkRemainingMetres ?? 0, 410, accuracy: 3)

        h.directions.holds = false
        h.directions.result = nil
        var expected = 2
        for index in 0 ..< 12 {
            h.clock.advance(16)
            let away = point(east: -100, north: index.isMultiple(of: 2) ? 200 : -200)
            h.model.userLocation = away
            if expected < 1 + WalkRoute.maximumReroutes {
                expected += 1
                let found = await waitUntil { h.model.walkTrail?.points.first == away }
                XCTAssertTrue(found, "Route \(expected)")
            } else {
                await settle()
            }
            XCTAssertEqual(h.directions.requests.count, expected)
        }
        XCTAssertEqual(h.directions.requests.count, 11)
        XCTAssertEqual(h.model.walk?.reroutes, WalkRoute.maximumReroutes)
    }

    /// Ten asks lost without signal took all the walk's ten, and back online the rider off the route got none.
    func testNewRoutesNothingAnsweredAreNotAmongTheTen() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)
        let revision = try XCTUnwrap(h.model.walkTrail?.revision)
        h.directions.result = .failure(WalkingDirectionsError.unanswered)
        for index in 1 ... WalkRoute.maximumReroutes + 2 {
            h.clock.advance(16)
            h.model.userLocation = point(east: -100, north: index.isMultiple(of: 2) ? 200 : -200)
            let lost = await waitUntil { h.directions.requests.count == index + 1 && h.model.walk?.reroutes == 0 }
            XCTAssertTrue(lost, "Request \(index)")
        }
        XCTAssertEqual(h.model.walkTrail?.revision, revision, "The route on the map stays")

        // Back online.
        h.directions.result = nil
        h.clock.advance(16)
        h.model.userLocation = point(east: -100, north: -210)
        let found = await waitUntil { h.model.walkTrail.map { $0.revision != revision } == true }
        XCTAssertTrue(found)
        XCTAssertEqual(h.model.walk?.reroutes, 1)
    }

    func testMapKitsErrorsAreTellingAnAnswerFromNone() {
        let offline = NSError(domain: NSURLErrorDomain, code: NSURLErrorNotConnectedToInternet)
        let wrapped = NSError(domain: MKError.errorDomain, code: Int(MKError.Code.directionsNotFound.rawValue),
                              userInfo: [NSUnderlyingErrorKey: offline])
        for error in [offline, wrapped, MKError(.serverFailure) as Error, MKError(.unknown) as Error] {
            XCTAssertEqual(WalkingDirectionsError.from(error) as? WalkingDirectionsError, .unanswered, "\(error)")
        }
        for error in [MKError(.directionsNotFound), MKError(.loadingThrottled), MKError(.placemarkNotFound)] {
            XCTAssertNil(WalkingDirectionsError.from(error) as? WalkingDirectionsError, "\(error)")
        }
    }

    func testAScooterThatMovedGetsANewRoute() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)
        let moved = scooter("s1", at: point(east: 300, north: 40))
        await h.api.setResponse(ScooterResponse(vehicles: [moved]))
        h.clock.advance(16)

        h.model.refresh()

        let rerouted = await waitUntil { h.directions.requests.count == 2 }
        XCTAssertTrue(rerouted)
        XCTAssertEqual(h.directions.requests.last?.target, GeoPoint(moved.coordinate))
        XCTAssertEqual(h.model.selectedScooter, moved)
    }

    // MARK: Ending the walk

    func testHidingClosingOrChoosingAnotherScooterOrBayEndsTheWalk() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let other = scooter("s2", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [other])

        h.model.hideWalkingRoute()
        XCTAssertNil(h.model.walk)
        XCTAssertNil(h.model.walkTrail)
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .directions)
        XCTAssertEqual(h.model.selectedScooterID, target.id)
        XCTAssertEqual(h.manager.distanceFilter, 20)

        let ends: [@MainActor (ScooterMapModel) -> Void] = [
            { $0.selectScooter(other.id) },
            { $0.selectParking("dott:bay") },
            { $0.selectScooter(nil) }
        ]
        for end in ends {
            h.model.selectScooter(target.id)
            h.model.showWalkingRoute(to: .scooter(target))
            let shown = await waitUntil { h.model.walk?.phase == .shown }
            XCTAssertTrue(shown)

            end(h.model)

            XCTAssertNil(h.model.walk)
            XCTAssertNil(h.model.walkTrail)
        }
    }

    func testAnAnswerToAnEarlierRequestIsIgnored() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: rider)
        h.model.selectScooter(target.id)
        h.directions.holds = true

        h.model.showWalkingRoute(to: .scooter(target))
        h.model.hideWalkingRoute()
        h.model.showWalkingRoute(to: .scooter(target))
        let asked = await waitUntil { h.directions.requests.count == 2 }
        XCTAssertTrue(asked)

        h.directions.release(0, with: .success([rider, point(east: 300, north: 0)]))
        await settle()
        XCTAssertEqual(h.model.walk?.phase, .finding)

        h.directions.release(1, with: .success(detour))
        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)
        XCTAssertEqual(h.model.walkRemainingMetres ?? 0, 500, accuracy: 3)
    }

    func testAnotherPlaceFindsTheRouteFromThereAndTheRouteIsFittedInsteadOfThePlace() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)
        let revision = try XCTUnwrap(h.model.walkTrail?.revision)
        let focus = h.model.focusRequest
        let place = MapDestination(title: "Paradeplatz", point: point(east: 100, north: -150))

        h.model.focusOnAddress(place)

        XCTAssertEqual(h.model.selectedScooterID, target.id)
        XCTAssertEqual(h.model.walk?.phase, .finding)
        XCTAssertNil(h.model.walkTrail)
        XCTAssertEqual(h.model.focusRequest, focus)
        let fromPlace = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(fromPlace)
        XCTAssertEqual(h.directions.requests.last?.origin, place.point)
        XCTAssertEqual(h.model.walkTrail?.reveals, true)
        XCTAssertGreaterThan(h.model.walkTrail?.revision ?? 0, revision)

        h.model.clearAddressSearch()

        let fromRider = await waitUntil { h.directions.requests.count == 3 && h.model.walk?.phase == .shown }
        XCTAssertTrue(fromRider)
        XCTAssertEqual(h.directions.requests.last?.origin, rider)
        XCTAssertEqual(h.model.walkTrail?.reveals, true)
    }

    func testLocationTakenBackEndsTheWalkFromTheRiderAndDirectionsNeverAsksFromWhereTheyWere() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)
        XCTAssertEqual(h.directions.requests.count, 1)

        // Location turned off for the app in Settings, while it stays open.
        h.manager.status = .denied
        h.model.locationManagerDidChangeAuthorization(h.manager)

        XCTAssertNil(h.model.userLocation)
        XCTAssertNil(h.model.walk)
        XCTAssertNil(h.model.walkTrail)
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .directions)

        h.model.showWalkingRoute(to: .scooter(target))
        await settle()

        XCTAssertEqual(h.model.walk?.phase, .failed(.noLocation))
        XCTAssertEqual(h.directions.requests.count, 1)
    }

    func testLocationRefusedByTheLocationServiceIsForgottenToo() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)

        h.manager.status = .denied
        h.model.locationManager(h.manager, didFailWithError: CLError(.denied))

        XCTAssertNil(h.model.userLocation)
        XCTAssertNil(h.model.walk)
    }

    func testLocationTakenBackLeavesAWalkFromASearchedPlace() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: rider)
        h.model.focusOnAddress(MapDestination(title: "Paradeplatz", point: point(east: 0, north: 50)))
        h.model.selectScooter(target.id)
        h.model.showWalkingRoute(to: .scooter(target))
        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)

        h.manager.status = .denied
        h.model.locationManagerDidChangeAuthorization(h.manager)

        XCTAssertNil(h.model.userLocation)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        XCTAssertEqual(h.directions.requests.count, 1)
        XCTAssertEqual(h.directions.requests.first?.origin, point(east: 0, north: 50))
    }

    func testARouteFromASearchedPlaceDoesNotFollowTheRider() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: nil)
        h.model.focusOnAddress(MapDestination(title: "Paradeplatz", point: rider))
        h.model.selectScooter(target.id)
        h.model.showWalkingRoute(to: .scooter(target))
        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)

        h.model.userLocation = point(east: 300, north: 5)
        h.model.userLocation = point(east: -500, north: 0)

        XCTAssertEqual(h.model.walk?.phase, .shown)
        XCTAssertEqual(h.model.walk?.progress, 0)
        XCTAssertEqual(h.directions.requests.count, 1)
        XCTAssertEqual(h.manager.distanceFilter, 20)
    }

    // MARK: Selection while walking

    func testTheScooterWalkedToStaysSelectedAndDrawnWhereverTheMapGoes() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)
        await h.api.setResponse(ScooterResponse(
            vehicles: [],
            meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters")
        ))

        // Far away and zoomed out, where the data only counts scooters.
        let away = MKCoordinateRegion(
            center: point(east: 4_000, north: 4_000).coordinate,
            span: MKCoordinateSpan(latitudeDelta: 0.2, longitudeDelta: 0.2)
        )
        h.model.updateViewport(away, zoom: 12)
        let loaded = await waitUntil { await h.api.calls == 2 && !h.model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(h.model.selectedScooterID, target.id)
        XCTAssertEqual(h.model.selectedScooter, target)
        XCTAssertEqual(h.model.dock, .scooter(target))
        XCTAssertTrue(h.model.mapScooters.contains(target))
        XCTAssertEqual(h.model.walk?.phase, .shown)

        // Once the walk is over the map is as it was.
        h.model.hideWalkingRoute()
        XCTAssertFalse(h.model.mapScooters.contains(target))
    }

    func testTheBayWalkedToStaysOnTheMapWhenZoomedOut() async throws {
        let bay = ScooterParking(
            id: "dott:bay", provider: "dott", name: "Place test",
            latitude: point(east: 200, north: 100).latitude,
            longitude: point(east: 200, north: 100).longitude,
            mandatory: false
        )
        let h = try await harness(vehicles: [], parking: [bay], rider: rider)
        h.directions.result = nil
        h.model.selectParking(bay.id)
        XCTAssertEqual(h.model.selectedParking, bay)

        h.model.showWalkingRoute(to: .parking(bay))
        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)
        let minutes = ScooterMapLook.walkingMinutes(metres: try XCTUnwrap(h.model.walkRemainingMetres))
        XCTAssertEqual(h.model.approximateWalkingMinutes(to: bay), minutes)

        h.model.updateViewport(region, zoom: 14)

        XCTAssertEqual(h.model.mapParking, [bay])
        XCTAssertEqual(h.model.selectedParking, bay)
        XCTAssertEqual(h.model.dock, .parking(bay))
        XCTAssertEqual(h.model.directionsControl(for: .parking(bay)), .hideRoute)
    }

    /// A station walked to stays on the map and in its card while the walk holds, as a bay does, whatever the zoom;
    /// once the walk is over, the card closes with its sign.
    func testTheStationWalkedToStaysOnTheMapWhenZoomedOut() async throws {
        let at = point(east: 200, north: 100)
        let station = ScooterBikeStation(
            id: "beryl_brighton:42", provider: "beryl", name: "Old Steine",
            latitude: at.latitude, longitude: at.longitude, bikes: 3, ebikes: 1, docks: 5
        )
        let h = try await harness(vehicles: [], stations: [station], rider: rider)
        h.directions.result = nil
        h.model.vehicleChoice = .bikes
        h.model.updateViewport(region, zoom: 18, zoomLevel: 18)
        XCTAssertEqual(h.model.mapStations, [station])
        h.model.selectStation(station.id)
        XCTAssertEqual(h.model.selectedStation, station)

        h.model.showWalkingRoute(to: .station(station))
        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)
        let minutes = ScooterMapLook.walkingMinutes(metres: try XCTUnwrap(h.model.walkRemainingMetres))
        XCTAssertEqual(h.model.approximateWalkingMinutes(to: station), minutes)

        h.model.updateViewport(region, zoom: 14)

        XCTAssertEqual(h.model.mapStations, [station])
        XCTAssertEqual(h.model.selectedStation, station)
        XCTAssertEqual(h.model.dock, .station(station))
        XCTAssertEqual(h.model.directionsControl(for: .station(station)), .hideRoute)

        h.model.hideWalkingRoute()
        XCTAssertTrue(h.model.mapStations.isEmpty)
        XCTAssertNil(h.model.selectedStationID)
    }

    /// Choosing another card ends the walk to a station, as it ends one to a bay.
    func testChoosingAnotherCardEndsTheWalkToAStation() async throws {
        let at = point(east: 200, north: 100)
        let station = ScooterBikeStation(
            id: "beryl_brighton:42", provider: "beryl", name: "Old Steine",
            latitude: at.latitude, longitude: at.longitude, bikes: 3, ebikes: 1, docks: 5
        )
        let bike = scooter("b1", provider: "beryl", at: point(east: -100, north: 0))
        let h = try await harness(vehicles: [bike], stations: [station], rider: rider)
        h.directions.result = nil
        h.model.vehicleChoice = .both
        h.model.updateViewport(region, zoom: 18, zoomLevel: 18)
        h.model.selectStation(station.id)
        h.model.showWalkingRoute(to: .station(station))
        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)
        XCTAssertEqual(h.model.walk?.target.analyticsTarget, "station")

        h.model.selectScooter(bike.id)
        XCTAssertNil(h.model.walk)
        XCTAssertNil(h.model.selectedStationID)
    }

    // MARK: Taken scooters

    func testATakenScooterKeepsItsCardWithoutActionsUntilItIsBack() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let other = scooter("s2", at: point(east: -200, north: 0))
        // Another provider's scooter where it stood is not it.
        let neighbour = scooter("b1", provider: "bird", at: point(east: 303, north: 0))
        let h = try await shownWalk(to: target, others: [other])
        func missing() -> ScooterResponse {
            ScooterResponse(
                vehicles: [other, neighbour],
                meta: ScooterResponseMetadata(partial: false, failedSources: [], shownSince: ["lime": iso(h.clock.now)])
            )
        }
        await h.api.setResponse(missing())

        // Missing from one update: it may be back with the next, so the way stays.
        h.model.refresh()
        let missedOnce = await waitUntil { await h.api.calls == 2 && !h.model.isLoading }
        XCTAssertTrue(missedOnce)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        XCTAssertNotNil(h.model.walkTrail)
        // The same data again says nothing new.
        h.model.refresh()
        let sameAgain = await waitUntil { await h.api.calls == 3 && !h.model.isLoading }
        XCTAssertTrue(sameAgain)
        XCTAssertEqual(h.model.walk?.phase, .shown)

        // Missing from a second, later update as well.
        h.clock.advance(60)
        await h.api.setResponse(missing())
        h.model.refresh()
        let gone = await waitUntil { h.model.walk?.phase == .gone }
        XCTAssertTrue(gone)
        XCTAssertEqual(h.model.selectedScooterID, target.id)
        XCTAssertEqual(h.model.dock, .scooter(target))
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), ScooterDirectionsControl.none)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .gone)
        XCTAssertNil(h.model.walkTrail)
        XCTAssertFalse(h.model.isWalking)
        XCTAssertFalse(h.model.mapScooters.contains(target))
        XCTAssertEqual(
            h.model.walkAnnouncement?.text,
            String(localized: "No longer on the map. Someone may have taken it.")
        )

        await h.api.setResponse(ScooterResponse(vehicles: [target, other]))
        h.model.refresh()

        let back = await waitUntil { h.model.walk == nil }
        XCTAssertTrue(back)
        XCTAssertEqual(h.model.dock, .scooter(target))
        XCTAssertEqual(h.model.directionsControl(for: .scooter(target)), .directions)
    }

    func testAScooterUnderANewIDIsStillTheOneWalkedTo() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)
        let renamed = scooter("s1-new", at: point(east: 305, north: 0))
        await h.api.setResponse(ScooterResponse(vehicles: [renamed]))

        h.model.refresh()

        let followed = await waitUntil { h.model.selectedScooterID == renamed.id }
        XCTAssertTrue(followed)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        XCTAssertEqual(h.model.walk?.target, .scooter(renamed))
        XCTAssertEqual(h.model.dock, .scooter(renamed))
        XCTAssertEqual(h.model.directionsControl(for: .scooter(renamed)), .hideRoute)
    }

    func testTheWalkIsNotHandedToAScooterOfItsAppListedBesideItBefore() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        // Some 9 m on, as at a parking spot.
        let neighbour = scooter("s2", at: point(east: 309, north: 0))
        let h = try await shownWalk(to: target, others: [neighbour])
        await h.api.setResponse(ScooterResponse(vehicles: [neighbour]))

        h.model.refresh()
        let missedOnce = await waitUntil { await h.api.calls == 2 && !h.model.isLoading }
        XCTAssertTrue(missedOnce)
        XCTAssertEqual(h.model.selectedScooterID, target.id)
        XCTAssertEqual(h.model.walk?.target, .scooter(target))
        XCTAssertEqual(h.model.walk?.phase, .shown)

        h.clock.advance(60)
        h.model.refresh()
        let gone = await waitUntil { h.model.walk?.phase == .gone }
        XCTAssertTrue(gone)
        XCTAssertEqual(h.model.selectedScooterID, target.id)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .gone)
    }

    func testAScooterMissingFromOneUpdateAndBackOnTheNextIsStillWalkedTo() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let other = scooter("s2", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [other])

        for (index, vehicles) in [[other], [target, other], [other]].enumerated() {
            h.clock.advance(60)
            await h.api.setResponse(ScooterResponse(vehicles: vehicles))
            h.model.refresh()
            let loaded = await waitUntil { await h.api.calls == index + 2 && !h.model.isLoading }
            XCTAssertTrue(loaded)
            XCTAssertEqual(h.model.walk?.phase, .shown, "update \(index + 1)")
            XCTAssertEqual(h.model.selectedScooterID, target.id, "update \(index + 1)")
        }
    }

    func testAScooterIsNotTakenWhenTheDataCannotTell() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let other = scooter("s2", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [other])
        let unclear = [
            // Its provider's feed failed.
            ScooterResponseMetadata(partial: true, failedSources: ["lime_zurich"]),
            // A feed nobody can name failed.
            ScooterResponseMetadata(partial: true, failedSources: ["mystery-feed"]),
            // The list was cut short.
            ScooterResponseMetadata(partial: false, failedSources: [], truncated: true)
        ]

        for (index, meta) in unclear.enumerated() {
            await h.api.setResponse(ScooterResponse(vehicles: [other], meta: meta))
            h.model.refresh()
            let loaded = await waitUntil { await h.api.calls == index + 2 && !h.model.isLoading }
            XCTAssertTrue(loaded)

            XCTAssertEqual(h.model.walk?.phase, .shown, "\(meta.failedSources)")
            XCTAssertEqual(h.model.selectedScooter, target)
            XCTAssertTrue(h.model.mapScooters.contains(target))
        }
    }

    /// The app stops asking for scooters once Bikes is chosen: an answer of bikes alone said the scooter was taken, or
    /// handed the walk to a bike of its app beside it.
    func testAWalkToAScooterGoesOnOnceBikesIsChosenBesideABikeOfItsApp() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let bike = scooter("b1", at: point(east: 305, north: 0), kind: .ebike)
        let h = try await shownWalk(to: target)
        await h.api.setResponse(ScooterResponse(vehicles: [bike]))
        h.model.vehicleChoice = .bikes
        let bikes = await waitUntil { await h.api.calls == 2 && !h.model.isLoading }
        XCTAssertTrue(bikes)
        for call in 3 ... 4 {
            h.clock.advance(60)
            try await load(h, ScooterResponse(vehicles: [bike]), call: call)
            XCTAssertEqual(h.model.walk?.phase, .shown, "call \(call)")
            XCTAssertEqual(h.model.walk?.target, .scooter(target), "call \(call)")
            XCTAssertEqual(h.model.selectedScooterID, target.id, "call \(call)")
        }

        // With Both, an answer lists the scooters again: gone from two of them, it is taken.
        h.model.vehicleChoice = .both
        let both = await waitUntil { await h.api.calls == 5 && !h.model.isLoading }
        XCTAssertTrue(both)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        h.clock.advance(60)
        try await load(h, ScooterResponse(vehicles: [bike]), call: 6)
        XCTAssertEqual(h.model.walk?.phase, .gone)
        XCTAssertEqual(h.model.walk?.target, .scooter(target))
    }

    func testNeitherACardNorAWalkMovesToABikeOfItsAppParkedBesideItsScooter() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let bike = scooter("b1", at: point(east: 305, north: 0), kind: .ebike)
        let card = try await harness(vehicles: [target], rider: rider)
        card.model.vehicleChoice = .both
        let both = await waitUntil { await card.api.calls == 2 && !card.model.isLoading }
        XCTAssertTrue(both)
        card.model.selectScooter(target.id)
        try await load(card, ScooterResponse(vehicles: [bike]), call: 3)
        XCTAssertNil(card.model.selectedScooter, "The scooter is taken: its card closes")

        let walk = try await harness(vehicles: [target], rider: rider)
        walk.model.vehicleChoice = .both
        let listed = await waitUntil { await walk.api.calls == 2 && !walk.model.isLoading }
        XCTAssertTrue(listed)
        walk.model.selectScooter(target.id)
        walk.model.showWalkingRoute(to: .scooter(target))
        let shown = await waitUntil { walk.model.walk?.phase == .shown }
        XCTAssertTrue(shown)
        try await load(walk, ScooterResponse(vehicles: [bike]), call: 3)
        XCTAssertEqual(walk.model.walk?.target, .scooter(target))
        XCTAssertEqual(walk.model.selectedScooterID, target.id)
    }

    func testAScooterStandingFadedWhileItsAppIsCollectedAgainIsNotTaken() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let other = scooter("s2", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [other])
        // Its app is being collected again: the scooter stands faded where it was last seen, under its id,
        // or under another a few metres from where it stood.
        let faded = [target, scooter("s1-new", at: point(east: 305, north: 0))]

        for (index, seen) in faded.enumerated() {
            await h.api.setResponse(ScooterResponse(
                vehicles: [other],
                lastSeenVehicles: [seen],
                meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [])
            ))
            h.model.refresh()
            let loaded = await waitUntil { await h.api.calls == index + 2 && !h.model.isLoading }
            XCTAssertTrue(loaded)

            // Neither seen nor taken: the walk goes on as it was.
            XCTAssertEqual(h.model.walk?.phase, .shown, seen.id)
            XCTAssertEqual(h.model.walk?.target, .scooter(target), seen.id)
            XCTAssertEqual(h.model.selectedScooterID, target.id, seen.id)
            XCTAssertNil(h.model.walkNote(for: .scooter(target)), seen.id)
            XCTAssertTrue(h.model.isWalking, seen.id)
        }

        // Faded, another app's where it stood is not it, nor one of its app further away: from two updates, taken.
        func missing() -> ScooterResponse {
            ScooterResponse(
                vehicles: [other],
                lastSeenVehicles: [
                    scooter("b1", provider: "bird", at: point(east: 302, north: 0)),
                    scooter("s3", at: point(east: 330, north: 0))
                ],
                meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [], shownSince: ["lime": iso(h.clock.now)])
            )
        }
        await h.api.setResponse(missing())
        h.model.refresh()
        let missedOnce = await waitUntil { await h.api.calls == faded.count + 2 && !h.model.isLoading }
        XCTAssertTrue(missedOnce)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        h.clock.advance(60)
        await h.api.setResponse(missing())
        h.model.refresh()
        let gone = await waitUntil { h.model.walk?.phase == .gone }
        XCTAssertTrue(gone)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .gone)
        XCTAssertEqual(
            h.model.walkAnnouncement?.text,
            String(localized: "No longer on the map. Someone may have taken it.")
        )
    }

    func testAPlainCardStaysOnItsScooterUnderANewIDAndClosesWhenItIsTaken() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let neighbour = scooter("s2", at: point(east: 308, north: 0))
        let h = try await harness(vehicles: [target, neighbour], rider: rider)
        h.model.selectScooter(target.id)
        let choices = h.model.scooterChoices

        // Its feed gives every scooter a new id on each read, as Bird's does: the new one standing where it stood is
        // it, not the neighbour listed before, even nearer it.
        let renamed = scooter("s1-new", at: point(east: 303, north: 0))
        let movedNeighbour = scooter("s2", at: point(east: 301, north: 0))
        await h.api.setResponse(ScooterResponse(vehicles: [renamed, movedNeighbour]))
        h.model.refresh()
        let renamedLoaded = await waitUntil { await h.api.calls == 2 && !h.model.isLoading }
        XCTAssertTrue(renamedLoaded)
        XCTAssertEqual(h.model.selectedScooterID, renamed.id)
        XCTAssertEqual(h.model.dock, .scooter(renamed))
        XCTAssertEqual(h.model.scooterChoices, choices, "The same choice: the dock neither animates nor ticks")
        XCTAssertNil(h.model.walk)

        // Taken: the scooter listed before that stands there is another one, and the card closes.
        await h.api.setResponse(ScooterResponse(vehicles: [movedNeighbour]))
        h.model.refresh()
        let takenLoaded = await waitUntil { await h.api.calls == 3 && !h.model.isLoading }
        XCTAssertTrue(takenLoaded)
        XCTAssertNil(h.model.selectedScooter)
        XCTAssertNotEqual(h.model.dock, .scooter(movedNeighbour))
    }

    func testAScooterIsTakenFromTwoReadsOfItsAppWhileAnotherAppInViewIsLate() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        // Another Lime in view, so that Lime's positions are shown, and a Bird whose feed was read 6 minutes ago and
        // not since: generatedAt, the oldest of every app's, is Bird's in every answer.
        let lime = scooter("s3", at: point(east: -300, north: 0))
        let bird = scooter("b1", provider: "bird", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [lime, bird])
        let birdRead = h.clock.now.addingTimeInterval(-360)
        func answer(limeRead: Date) -> ScooterResponse {
            ScooterResponse(vehicles: [lime, bird], meta: ScooterResponseMetadata(
                partial: false, stale: true, failedSources: [], generatedAt: iso(birdRead), mode: "vehicles",
                shownSince: ["lime": iso(limeRead), "bird": iso(birdRead)]
            ))
        }

        // Lime read again: the scooter missed once.
        h.clock.advance(60)
        let firstRead = h.clock.now.addingTimeInterval(-20)
        try await load(h, answer(limeRead: firstRead), call: 2)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        // The same read of Lime served again, a minute on, says nothing new.
        h.clock.advance(60)
        try await load(h, answer(limeRead: firstRead), call: 3)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        XCTAssertNotNil(h.model.walkTrail)

        // Another read of Lime without it: taken, though generatedAt never moved.
        h.clock.advance(60)
        try await load(h, answer(limeRead: h.clock.now.addingTimeInterval(-20)), call: 4)
        XCTAssertEqual(h.model.walk?.phase, .gone)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .gone)
    }

    func testOtherProvidersCannotConfirmAMissingScooter() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let bird = scooter("b1", provider: "bird", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [bird])
        func answer(generatedAt: Date, shownSince: [String: String]?) -> ScooterResponse {
            ScooterResponse(vehicles: [bird], meta: ScooterResponseMetadata(
                partial: false, failedSources: [], generatedAt: iso(generatedAt), mode: "vehicles", shownSince: shownSince
            ))
        }
        let first = h.clock.now

        // A server that does not send shownSince, then one that names Bird only, as Lime has nothing shown.
        try await load(h, answer(generatedAt: first, shownSince: nil), call: 2)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        try await load(h, answer(generatedAt: first, shownSince: ["bird": iso(first.addingTimeInterval(30))]), call: 3)
        XCTAssertEqual(h.model.walk?.phase, .shown, "The same answer's time is the same data")

        h.clock.advance(60)
        try await load(h, answer(generatedAt: first.addingTimeInterval(60), shownSince: nil), call: 4)
        XCTAssertEqual(h.model.walk?.phase, .shown)
    }

    func testAScooterIsTakenOnlyOnceEveryGroupOfItsAppInViewWasReadAfterTheOneThatMissedIt() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        // Two of Lime's groups in view, the walked scooter's (A) and another (B), each read on its own: Lime's oldest
        // read (shownSince) moves when B is read or the view moves, with A read once without the scooter (fresh-eyes
        // review of 14 November 2026, cache finding 1).
        let lime = scooter("s3", at: point(east: -300, north: 0))
        let h = try await shownWalk(to: target, others: [lime])
        let start = h.clock.now
        func answer(a: TimeInterval, b: TimeInterval?) -> ScooterResponse {
            let reads = [a] + (b.map { [$0] } ?? [])
            let oldest = iso(start.addingTimeInterval(reads.min()!)), newest = iso(start.addingTimeInterval(reads.max()!))
            return ScooterResponse(vehicles: [lime], meta: ScooterResponseMetadata(
                partial: false, failedSources: [], generatedAt: oldest, mode: "vehicles",
                shownSince: ["lime": oldest], readThrough: ["lime": newest]
            ))
        }

        // A read again without it: missed once, with A's read the newest.
        h.clock.advance(60)
        try await load(h, answer(a: 50, b: 20), call: 2)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        // B alone read again: Lime's oldest read is A's, the one that missed it.
        h.clock.advance(60)
        try await load(h, answer(a: 50, b: 80), call: 3)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        // B leaves the view: nothing read again.
        try await load(h, answer(a: 50, b: nil), call: 4)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        XCTAssertNotNil(h.model.walkTrail)

        // A read again without it: taken.
        h.clock.advance(60)
        try await load(h, answer(a: 140, b: 80), call: 5)
        XCTAssertEqual(h.model.walk?.phase, .gone)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .gone)
    }

    // MARK: Neighbours renamed

    func testTheWalkIsNotHandedToANeighbourAfterItsAppStoodFadedForOneAnswer() async throws {
        let target = scooter("s1", battery: 80, at: point(east: 300, north: 0))
        // Some 9 m on, as at a parking spot, almost flat: another Lime that stood there all along.
        let neighbour = scooter("s2", battery: 23, at: point(east: 309, north: 0))
        let other = scooter("b9", provider: "bird", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [neighbour, other])

        // Lime collected again: both Limes stand faded for one answer; then Lime's positions, without s1.
        try await load(h, ScooterResponse(
            vehicles: [other], lastSeenVehicles: [target, neighbour],
            meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [], mode: "vehicles", refreshing: true)
        ), call: 2)
        h.clock.advance(60)
        try await load(h, ScooterResponse(vehicles: [neighbour, other]), call: 3)

        XCTAssertEqual(h.model.walk?.target, .scooter(target))
        XCTAssertEqual(h.model.selectedScooterID, target.id)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        h.clock.advance(60)
        try await load(h, ScooterResponse(vehicles: [neighbour, other]), call: 4)
        XCTAssertEqual(h.model.walk?.phase, .gone)
        XCTAssertEqual(h.model.selectedScooterID, target.id)
    }

    func testAFadedNeighbourUnderItsOwnIDNearerWhereTheScooterStoodDoesNotHoldTheWalk() async throws {
        let target = scooter("s1", battery: 80, at: point(east: 300, north: 0))
        // Some 9 m on, a Lime known beside it.
        let neighbour = scooter("s2", battery: 23, at: point(east: 309, north: 0))
        let other = scooter("b9", provider: "bird", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [neighbour, other])

        // s1 is taken. s2 stands faded under its own id, its spot shifted 6 m towards where s1 stood: 3 m from it,
        // nearer than to its own spot (fresh-eyes review of 20 November 2026). It is s2, so two reads of Lime say s1 is gone.
        let shifted = scooter("s2", battery: 23, at: point(east: 303, north: 0))
        h.clock.advance(60)
        try await load(h, ScooterResponse(vehicles: [other], lastSeenVehicles: [shifted]), call: 2)
        XCTAssertEqual(h.model.walk?.phase, .shown)
        h.clock.advance(60)
        try await load(h, ScooterResponse(vehicles: [other], lastSeenVehicles: [shifted]), call: 3)
        XCTAssertEqual(h.model.walk?.phase, .gone)
        XCTAssertEqual(h.model.selectedScooterID, target.id)
    }

    func testTheWalkIsNotHandedToANeighbourAfterZoomingOutOrPanningAwayAndBack() async throws {
        let target = scooter("s1", battery: 80, at: point(east: 300, north: 0))
        let neighbour = scooter("s2", battery: 23, at: point(east: 309, north: 0))
        let groups = ScooterResponse(
            vehicles: [],
            clusters: [ScooterCluster(id: "c", latitude: rider.latitude, longitude: rider.longitude, count: 2, providers: ["lime": 2])],
            meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters")
        )
        let elsewhere = ScooterResponse(vehicles: [], meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "vehicles"))
        let away = [
            ("zoomed out to groups", groups, region(around: rider, span: 0.06), 14),
            ("panned 3 km away", elsewhere, region(around: point(east: 3_000, north: 0), span: 0.01), 17)
        ]

        for (name, response, there, zoom) in away {
            let h = try await shownWalk(to: target, others: [neighbour])
            // s1 is taken meanwhile; back on the street only s2 stands there.
            await h.api.setResponse(response)
            h.model.updateViewport(there, zoom: zoom)
            let leftLoaded = await waitUntil { await h.api.calls == 2 && !h.model.isLoading }
            XCTAssertTrue(leftLoaded, name)
            await h.api.setResponse(ScooterResponse(vehicles: [neighbour]))
            h.clock.advance(60)
            h.model.updateViewport(region, zoom: 17)
            let backLoaded = await waitUntil { await h.api.calls == 3 && !h.model.isLoading }
            XCTAssertTrue(backLoaded, name)

            XCTAssertEqual(h.model.walk?.target, .scooter(target), name)
            XCTAssertEqual(h.model.selectedScooterID, target.id, name)
            XCTAssertEqual(h.model.walk?.phase, .shown, name)
        }
    }

    func testANeighbourRenamedWhileThePhoneWasLockedDoesNotTakeTheWalk() async throws {
        let target = scooter("s1", battery: 80, at: point(east: 300, north: 0))
        let neighbour = scooter("s2", battery: 10, at: point(east: 309, north: 0))
        let h = try await shownWalk(to: target, others: [neighbour])

        // Six minutes without an answer, or a deploy: the server names the neighbour anew, and s1 was taken.
        let renamed = scooter("s2-new", battery: 10, at: point(east: 309, north: 0))
        h.clock.advance(360)
        try await load(h, ScooterResponse(vehicles: [renamed]), call: 2)
        XCTAssertEqual(h.model.walk?.target, .scooter(target))
        XCTAssertEqual(h.model.selectedScooterID, target.id)
        XCTAssertEqual(h.model.walk?.phase, .shown)

        h.clock.advance(60)
        try await load(h, ScooterResponse(vehicles: [renamed]), call: 3)
        XCTAssertEqual(h.model.walk?.phase, .gone)
        XCTAssertEqual(h.model.walkNote(for: .scooter(target)), .gone)
    }

    func testAfterADeployRenamingEveryScooterTheWalkStaysOnItsScooter() async throws {
        let target = scooter("s1", battery: 80, at: point(east: 300, north: 0))
        let neighbour = scooter("s2", battery: 10, at: point(east: 309, north: 0))
        let h = try await shownWalk(to: target, others: [neighbour])

        let renamed = scooter("s1-new", battery: 80, at: point(east: 301, north: 0))
        try await load(h, ScooterResponse(vehicles: [renamed, scooter("s2-new", battery: 10, at: point(east: 309, north: 0))]), call: 2)

        XCTAssertEqual(h.model.walk?.target, .scooter(renamed))
        XCTAssertEqual(h.model.selectedScooterID, renamed.id)
        XCTAssertEqual(h.model.walk?.phase, .shown)
    }

    func testABirdRenamedOnEveryReadIsStillWalkedToBesideAnotherRenamedToo() async throws {
        let target = scooter("x0", provider: "bird", battery: 80, at: point(east: 300, north: 0))
        let neighbour = scooter("y0", provider: "bird", battery: 10, at: point(east: 309, north: 0))
        let h = try await shownWalk(to: target, others: [neighbour])

        for read in 1 ... 4 {
            // Each read moves the scooters a metre or two, as GPS does.
            let walked = scooter("x\(read)", provider: "bird", battery: 80, at: point(east: 300 + Double(read % 2), north: 0))
            let beside = scooter("y\(read)", provider: "bird", battery: 10, at: point(east: 309 - Double(read % 2), north: 0))
            h.clock.advance(60)
            try await load(h, ScooterResponse(vehicles: [beside, walked]), call: read + 1)
            XCTAssertEqual(h.model.walk?.target, .scooter(walked), "read \(read)")
            XCTAssertEqual(h.model.selectedScooterID, walked.id, "read \(read)")
            XCTAssertEqual(h.model.walk?.phase, .shown, "read \(read)")
        }
    }

    func testABirdListedAloneInAGroupedAnswerIsStillWalkedToOnceZoomedBackIn() async throws {
        // Back in, the next Bird read (x2), or the same read as the groups' (x1) and the next one after.
        for sameReadBackIn in [false, true] {
            let name = sameReadBackIn ? "same read back in" : "next read back in"
            let target = scooter("x0", provider: "bird", at: point(east: 300, north: 0))
            let other = scooter("l9", at: point(east: -200, north: 0))
            let h = try await shownWalk(to: target, others: [other])

            // Zoomed out to see the way: the Lime is counted in a group, the Bird alone in its cell is listed, renamed.
            let x1 = scooter("x1", provider: "bird", at: point(east: 300, north: 0))
            h.clock.advance(60)
            await h.api.setResponse(ScooterResponse(
                vehicles: [x1],
                clusters: [ScooterCluster(id: "c", latitude: other.latitude, longitude: other.longitude, count: 3, providers: ["lime": 3])],
                meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters")
            ))
            h.model.updateViewport(region(around: rider, span: 0.03), zoom: 15)
            let grouped = await waitUntil { await h.api.calls == 2 && !h.model.isLoading }
            XCTAssertTrue(grouped, name)
            XCTAssertEqual(h.model.walk?.phase, .shown, name)

            let backIn = sameReadBackIn ? x1 : scooter("x2", provider: "bird", at: point(east: 300, north: 0))
            await h.api.setResponse(ScooterResponse(vehicles: [backIn, other]))
            h.model.updateViewport(region, zoom: 17)
            let back = await waitUntil { await h.api.calls == 3 && !h.model.isLoading }
            XCTAssertTrue(back, name)
            XCTAssertEqual(h.model.walk?.phase, .shown, name)

            for read in 3 ... 4 {
                h.clock.advance(60)
                let walked = sameReadBackIn ? x1 : scooter("x\(read)", provider: "bird", at: point(east: 300, north: 0))
                try await load(h, ScooterResponse(vehicles: [walked, other]), call: read + 1)
                XCTAssertEqual(h.model.walk?.phase, .shown, "\(name), read \(read)")
                XCTAssertEqual(h.model.walk?.target, .scooter(walked), "\(name), read \(read)")
                XCTAssertEqual(h.model.selectedScooterID, walked.id, "\(name), read \(read)")
            }
        }
    }

    func testABirdListedInAnAnswerCutShortIsStillWalkedToOnTheNextReads() async throws {
        let target = scooter("x0", provider: "bird", at: point(east: 300, north: 0))
        let other = scooter("l9", at: point(east: -200, north: 0))
        let h = try await shownWalk(to: target, others: [other])

        // An answer cut short lists the Bird renamed: the walk can't tell from it.
        h.clock.advance(60)
        let cut = ScooterResponseMetadata(partial: false, failedSources: [], truncated: true)
        try await load(h, ScooterResponse(vehicles: [scooter("x1", provider: "bird", at: point(east: 300, north: 0)), other], meta: cut), call: 2)
        XCTAssertEqual(h.model.walk?.phase, .shown)

        for read in 2 ... 3 {
            h.clock.advance(60)
            let walked = scooter("x\(read)", provider: "bird", at: point(east: 300, north: 0))
            try await load(h, ScooterResponse(vehicles: [walked, other]), call: read + 1)
            XCTAssertEqual(h.model.walk?.phase, .shown, "read \(read)")
            XCTAssertEqual(h.model.walk?.target, .scooter(walked), "read \(read)")
            XCTAssertEqual(h.model.selectedScooterID, walked.id, "read \(read)")
        }
    }

    func testABirdStandingFadedUnderTheIDOfAReadTheWalkMissedIsStillWalkedTo() async throws {
        let target = scooter("x0", provider: "bird", at: point(east: 300, north: 0))
        let h = try await shownWalk(to: target)

        // Panned 3 km away while Bird is read again (x1).
        await h.api.setResponse(ScooterResponse(vehicles: [], meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "vehicles")))
        h.model.updateViewport(region(around: point(east: 3_000, north: 0), span: 0.01), zoom: 17)
        let away = await waitUntil { await h.api.calls == 2 && !h.model.isLoading }
        XCTAssertTrue(away)

        // Back while Bird's next sweep is under way: the Bird stands faded as x1, the read the walk never saw.
        h.clock.advance(60)
        await h.api.setResponse(ScooterResponse(
            vehicles: [], lastSeenVehicles: [scooter("x1", provider: "bird", at: point(east: 300, north: 0))],
            meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [], mode: "vehicles", refreshing: true)
        ))
        h.model.updateViewport(region, zoom: 17)
        let back = await waitUntil { await h.api.calls == 3 && !h.model.isLoading }
        XCTAssertTrue(back)
        XCTAssertEqual(h.model.walk?.phase, .shown)

        for read in 2 ... 3 {
            h.clock.advance(60)
            let walked = scooter("x\(read)", provider: "bird", at: point(east: 300, north: 0))
            try await load(h, ScooterResponse(vehicles: [walked]), call: read + 2)
            XCTAssertEqual(h.model.walk?.phase, .shown, "read \(read)")
            XCTAssertEqual(h.model.walk?.target, .scooter(walked), "read \(read)")
        }
    }

    func testAPlainCardClosesRatherThanMoveToANeighbourRenamedAfterItsScooterWasTaken() async throws {
        let target = scooter("s1", battery: 80, at: point(east: 300, north: 0))
        let neighbour = scooter("s2", battery: 10, at: point(east: 309, north: 0))
        let h = try await harness(vehicles: [target, neighbour], rider: rider)
        h.model.selectScooter(target.id)

        // A deploy renames everything: the card follows its scooter, not the neighbour.
        let renamed = scooter("s1-new", battery: 80, at: point(east: 300, north: 0))
        let neighbourRenamed = scooter("s2-new", battery: 10, at: point(east: 309, north: 0))
        try await load(h, ScooterResponse(vehicles: [neighbourRenamed, renamed]), call: 2)
        XCTAssertEqual(h.model.selectedScooterID, renamed.id)

        // Taken, then the neighbour named anew after a gap: the card closes.
        h.clock.advance(360)
        let later = scooter("s2-later", battery: 10, at: point(east: 309, north: 0))
        try await load(h, ScooterResponse(vehicles: [later]), call: 3)
        XCTAssertNil(h.model.selectedScooter)
        XCTAssertNotEqual(h.model.dock, .scooter(later))

        // Another choice remembers nothing of the first one's neighbours.
        h.model.selectScooter(later.id)
        let next = scooter("s2-next", battery: 10, at: point(east: 309, north: 0))
        try await load(h, ScooterResponse(vehicles: [next]), call: 4)
        XCTAssertEqual(h.model.selectedScooterID, next.id)
    }

    // MARK: Back, and there

    func testAScooterSaidTakenThatIsBackUnderANewIDHasItsCardAgain() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        // A Lime 12 m on that stays: not the one walked to.
        let neighbour = scooter("s2", at: point(east: 312, north: 0))
        let h = try await shownWalk(to: target, others: [neighbour])
        for call in 2 ... 3 {
            h.clock.advance(60)
            try await load(h, ScooterResponse(vehicles: [neighbour]), call: call)
        }
        XCTAssertEqual(h.model.walk?.phase, .gone)

        // Reserved and listed again 6 minutes later, where it stood, under the server's new id.
        let back = scooter("s1-renewed", at: point(east: 300, north: 0))
        h.clock.advance(360)
        try await load(h, ScooterResponse(vehicles: [neighbour, back]), call: 4)

        XCTAssertNil(h.model.walk)
        XCTAssertEqual(h.model.selectedScooterID, back.id)
        XCTAssertEqual(h.model.dock, .scooter(back))
        XCTAssertEqual(h.model.directionsControl(for: .scooter(back)), .directions)
        XCTAssertNil(h.model.walkNote(for: .scooter(back)))
    }

    func testAWalkThatArrivedFollowsItsScooterUnderANewIDAndStaysThere() async throws {
        for provider in ["lime", "bird"] {
            let target = scooter("x1", provider: provider, at: point(east: 0, north: 2))
            let h = try await harness(vehicles: [target], rider: rider)
            h.model.selectScooter(target.id)
            h.model.showWalkingRoute(to: .scooter(target))
            XCTAssertEqual(h.model.walk?.phase, .arrived, provider)

            let renamed = scooter("x1-next-read", provider: provider, at: point(east: 0, north: 2))
            h.clock.advance(60)
            try await load(h, ScooterResponse(vehicles: [renamed]), call: 2)

            XCTAssertEqual(h.model.selectedScooterID, renamed.id, provider)
            XCTAssertEqual(h.model.walk?.phase, .arrived, provider)
            XCTAssertEqual(h.model.walkNote(for: .scooter(renamed)), .arrived, provider)
        }
    }

    // MARK: Map and card

    func testTheMapKeepsTheScooterWalkedToSelectedAndDrawsItsTrail() throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let trail = WalkTrail(revision: 1, points: detour, walked: 0.2, reveals: true)
        var published: [String?] = []
        func view(walking: Bool, trail: WalkTrail?) -> ScooterMapView {
            ScooterMapView(
                scooters: [target], scooterRevision: 1, clusters: [], clusterRevision: 0,
                usesServerClusters: false, mapStyle: .quiet, showsUserLocation: false,
                focusRequest: nil, destination: nil, selectedScooterID: target.id,
                onRegionChange: { _, _, _ in }, onSelectionChange: { published.append($0) },
                walkTrail: trail, isWalking: walking
            )
        }
        let coordinator = ScooterMapView.Coordinator(parent: view(walking: true, trail: trail))
        let map = MKMapView(frame: CGRect(x: 0, y: 0, width: 390, height: 844))
        coordinator.reconcile([target], revision: 1, on: map)
        coordinator.applySelection(target.id, on: map)

        coordinator.applyTrail(trail, on: map)

        XCTAssertEqual(map.overlays.count, 2)
        let renderers = map.overlays.compactMap { coordinator.mapView(map, rendererFor: $0) as? MKMultiPolylineRenderer }
        XCTAssertEqual(renderers.map(\.lineWidth).sorted(), [WalkTrailLook.dotWidth, WalkTrailLook.casingWidth])
        // Off screen there is nothing to watch being drawn: every dot is
        // there at once, but those of the part already walked.
        let spacing = try XCTUnwrap(WalkTrailLook.mapPointsPerPoint(on: map)) * Double(WalkTrailLook.dotSpacing)
        let expected = WalkTrailLook.dots(
            along: detour.map { MKMapPoint($0.coordinate) }, spacing: spacing, from: 0.2
        )
        XCTAssertGreaterThan(expected.count, 5)
        for renderer in renderers {
            XCTAssertEqual(renderer.lineCap, .round)
            XCTAssertEqual(renderer.multiPolyline.polylines.count, expected.count)
            XCTAssertEqual(renderer.multiPolyline.polylines.first?.points()[0].x, expected.first?.x)
            XCTAssertEqual(renderer.multiPolyline.polylines.first?.points()[0].y, expected.first?.y)
        }

        // A tap on the empty map deselects in MapKit; the walk keeps its scooter.
        let annotation = try XCTUnwrap(map.annotations.first { $0 is ScooterMapAnnotation })
        let marker = MKAnnotationView(annotation: annotation, reuseIdentifier: nil)
        coordinator.mapView(map, didDeselect: marker)
        XCTAssertTrue(published.isEmpty)

        coordinator.parent = view(walking: false, trail: nil)
        coordinator.applyTrail(nil, on: map)
        XCTAssertTrue(map.overlays.isEmpty)
        coordinator.mapView(map, didDeselect: marker)
        XCTAssertEqual(published, [nil])
    }

    func testTheCardsDrawEveryStateOfTheWalk() async throws {
        let target = scooter("s1", at: point(east: 300, north: 0))
        let h = try await harness(vehicles: [target], rider: rider)
        h.model.selectScooter(target.id)
        h.directions.holds = true
        h.model.showWalkingRoute(to: .scooter(target))
        assertRenders(ScooterControlDock(model: h.model), "finding")

        _ = await waitUntil { h.directions.requests.count == 1 }
        h.directions.releaseAll(with: .success(detour))
        _ = await waitUntil { h.model.walk?.phase == .shown }
        assertRenders(ScooterControlDock(model: h.model), "shown")

        h.model.userLocation = point(east: 300, north: 10)
        assertRenders(ScooterControlDock(model: h.model), "arrived")

        h.directions.result = .failure(WalkingDirectionsError.noRoute)
        h.directions.holds = false
        h.model.userLocation = rider
        h.model.showWalkingRoute(to: .scooter(target))
        _ = await waitUntil { h.model.walk?.phase == .failed(.noRoute) }
        assertRenders(ScooterControlDock(model: h.model), "failed")
    }

    // MARK: Helpers

    private struct Harness {
        let model: ScooterMapModel
        let api: WalkStubAPI
        let directions: FakeWalkingDirections
        let manager: WalkLocationManager
        let clock: WalkClock
        let opened: OpenedTargets
    }

    /// MapKit's path from the rider to a scooter 300 m east: 100 m north,
    /// 300 m east and 100 m back south, 500 m in all.
    private var detour: [GeoPoint] {
        [rider, point(east: 0, north: 100), point(east: 300, north: 100), point(east: 300, north: 0)]
    }

    private var region: MKCoordinateRegion {
        MKCoordinateRegion(center: rider.coordinate, span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01))
    }

    private func harness(
        vehicles: [Scooter],
        parking: [ScooterParking] = [],
        stations: [ScooterBikeStation] = [],
        rider: GeoPoint?,
        status: CLAuthorizationStatus = .authorizedWhenInUse
    ) async throws -> Harness {
        let api = WalkStubAPI(response: ScooterResponse(vehicles: vehicles, parking: parking, stations: stations))
        let directions = FakeWalkingDirections(result: .success(detour))
        let manager = WalkLocationManager(status: status)
        let clock = WalkClock()
        let opened = OpenedTargets()
        let suiteName = "ScootRadarWalkTests.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defaults.removePersistentDomain(forName: suiteName)
        let model = ScooterMapModel(
            api: api,
            locationManager: manager,
            defaults: defaults,
            now: { clock.now },
            directions: directions,
            openInMaps: { opened.targets.append($0) }
        )
        model.userLocation = rider
        model.updateViewport(region, zoom: 17)
        let loaded = await waitUntil { model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        return Harness(model: model, api: api, directions: directions, manager: manager, clock: clock, opened: opened)
    }

    /// A walk from the rider to `target`, with its route on the map.
    private func shownWalk(to target: Scooter, others: [Scooter] = []) async throws -> Harness {
        let h = try await harness(vehicles: [target] + others, rider: rider)
        h.model.selectScooter(target.id)
        h.model.showWalkingRoute(to: .scooter(target))
        let shown = await waitUntil { h.model.walk?.phase == .shown }
        XCTAssertTrue(shown)
        return h
    }

    private func scooter(
        _ id: String, provider: String = "lime", battery: Int = 80, at point: GeoPoint, kind: ScooterVehicleKind = .scooter
    ) -> Scooter {
        Scooter(
            provider: provider, latitude: point.latitude, longitude: point.longitude, battery: battery,
            rangeMeters: nil, vehicleID: id, deepLink: nil, rentalURIs: nil, distanceMeters: 0, kind: kind
        )
    }

    /// Answers the next request with `response`, which is the API's `call`th, and waits for the model to take it.
    private func load(
        _ h: Harness, _ response: ScooterResponse, call: Int, file: StaticString = #filePath, line: UInt = #line
    ) async throws {
        await h.api.setResponse(response)
        h.model.refresh()
        let loaded = await waitUntil { await h.api.calls == call && !h.model.isLoading }
        XCTAssertTrue(loaded, "call \(call)", file: file, line: line)
    }

    private func iso(_ date: Date) -> String {
        ISO8601DateFormatter().string(from: date)
    }

    private func region(around centre: GeoPoint, span: CLLocationDegrees) -> MKCoordinateRegion {
        MKCoordinateRegion(center: centre.coordinate, span: MKCoordinateSpan(latitudeDelta: span, longitudeDelta: span))
    }

    private func point(east: CLLocationDistance, north: CLLocationDistance) -> GeoPoint {
        let metresPerDegree = 6_371_008.8 * Double.pi / 180
        return GeoPoint(
            latitude: rider.latitude + north / metresPerDegree,
            longitude: rider.longitude + east / (metresPerDegree * cos(rider.latitude * .pi / 180))
        )
    }

    private func fix(at point: GeoPoint) -> CLLocation {
        CLLocation(
            coordinate: point.coordinate, altitude: 0, horizontalAccuracy: 10,
            verticalAccuracy: -1, timestamp: Date()
        )
    }

    private func waitUntil(
        attempts: Int = 200,
        condition: @escaping () async -> Bool
    ) async -> Bool {
        for _ in 0 ..< attempts {
            if await condition() { return true }
            try? await Task.sleep(for: .milliseconds(10))
        }
        return false
    }

    /// Lets the requests the model just started reach the directions.
    private func settle() async {
        try? await Task.sleep(for: .milliseconds(50))
    }

    private func assertRenders(_ view: some View, _ name: String, file: StaticString = #filePath, line: UInt = #line) {
        for (scheme, size) in [(ColorScheme.light, DynamicTypeSize.large), (.dark, .accessibility3)] {
            let renderer = ImageRenderer(
                content: view
                    .frame(width: 390)
                    .environment(\.colorScheme, scheme)
                    .environment(\.dynamicTypeSize, size)
            )
            XCTAssertGreaterThan(renderer.uiImage?.size.height ?? 0, 0, "\(name), \(scheme), \(size)", file: file, line: line)
        }
    }
}

/// MapKit's directions, answering at once or when the test says so.
@MainActor
private final class FakeWalkingDirections: WalkingDirectionsClient {
    /// What it answers; nil for the straight line between the two points.
    var result: Result<[GeoPoint], Error>?
    /// Holds the answers back until they are released.
    var holds = false
    private(set) var requests: [(origin: GeoPoint, target: GeoPoint)] = []
    private var waiting: [Int: CheckedContinuation<[GeoPoint], Error>] = [:]

    init(result: Result<[GeoPoint], Error>?) {
        self.result = result
    }

    func walkingPath(from origin: GeoPoint, to target: GeoPoint) async throws -> [GeoPoint] {
        let index = requests.count
        requests.append((origin, target))
        if holds {
            return try await withCheckedThrowingContinuation { waiting[index] = $0 }
        }
        return try (result ?? .success([origin, target])).get()
    }

    func release(_ index: Int, with result: Result<[GeoPoint], Error>) {
        waiting.removeValue(forKey: index)?.resume(with: result)
    }

    func releaseAll(with result: Result<[GeoPoint], Error>) {
        for index in waiting.keys.sorted() { release(index, with: result) }
    }
}

private actor WalkStubAPI: ScooterAPIClient {
    private var response: ScooterResponse
    private(set) var calls = 0

    private let providers: Set<String>
    init(response: ScooterResponse) {
        providers = Set(response.vehicles.map(\.provider))
        self.response = response
    }

    func scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, vehicles: ScooterVehicleChoice) async throws -> ScooterResponse {
        calls += 1
        if response.meta != nil { return response }
        let read = ISO8601DateFormatter().string(from: Date(timeIntervalSince1970: Double(calls)))
        return ScooterResponse(vehicles: response.vehicles, clusters: response.clusters, lastSeenVehicles: response.lastSeenVehicles,
                              lastSeenClusters: response.lastSeenClusters, lastSeenProviders: response.lastSeenProviders,
                              providers: response.providers, batteryRanges: response.batteryRanges, meta: ScooterResponseMetadata(
                                partial: false, failedSources: [], shownSince: Dictionary(uniqueKeysWithValues: providers.map { ($0, read) })
                              ), parking: response.parking, stations: response.stations, clockOffset: response.clockOffset,
                              maintenance: response.maintenance)
    }

    func setResponse(_ response: ScooterResponse) {
        self.response = response
    }
}

private final class WalkLocationManager: CLLocationManager {
    /// Tests change it to take location back in Settings.
    var status: CLAuthorizationStatus

    init(status: CLAuthorizationStatus) {
        self.status = status
        super.init()
    }

    override var authorizationStatus: CLAuthorizationStatus { status }
    override var accuracyAuthorization: CLAccuracyAuthorization { .fullAccuracy }
    override var location: CLLocation? { nil }
    override func requestWhenInUseAuthorization() {}
    override func startUpdatingLocation() {}
    override func startUpdatingHeading() {}
    override func stopUpdatingHeading() {}
}

private final class WalkClock {
    var now = Date(timeIntervalSince1970: 1_790_000_000)

    func advance(_ seconds: TimeInterval) {
        now = now.addingTimeInterval(seconds)
    }
}

@MainActor
private final class OpenedTargets {
    var targets: [ScooterWalkTarget] = []
}
