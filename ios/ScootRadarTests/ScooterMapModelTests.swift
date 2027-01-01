import CoreLocation
import Foundation
import MapKit
import SwiftUI
import XCTest
@testable import ScootRadar

@MainActor
final class ScooterMapModelTests: XCTestCase {
    /// An iPhone gives an app's main thread a 1 MB stack, the simulator 8 MB, so a SwiftUI screen whose type nests too
    /// deep can open in the simulator and close the app on a phone. On the simulator the app is linked with an iPhone's
    /// stack, so the tests that draw the map screen and its sheets draw them as a phone does.
    func testTheAppRunsOnAnIPhonesMainThreadStackOnTheSimulator() {
        XCTAssertTrue(Thread.isMainThread)
        XCTAssertLessThanOrEqual(pthread_get_stacksize_np(pthread_self()), 1 << 20)
    }

    func testParkingFollowsZoomAndProviderFiltersWithoutChangingScooterCounts() async {
        let location = ScooterParking(id: "dott:bay", provider: "dott", name: "Place test",
            latitude: 45.75, longitude: 4.85, mandatory: true)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [], parking: [location]))
        let model = makeModel(api: api)
        let region = MKCoordinateRegion(center: location.coordinate,
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01))
        model.updateViewport(region, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.mapParking, [location])
        XCTAssertEqual(model.visibleCount, 0)
        model.setMinimumRange(30_000)
        XCTAssertEqual(model.mapParking, [location])
        model.toggle(provider: .dott)
        XCTAssertTrue(model.mapParking.isEmpty)
        model.toggle(provider: .dott)
        model.updateViewport(region, zoom: 15)
        XCTAssertTrue(model.mapParking.isEmpty)
    }

    func testGermanAndItalianProviderCoveragePreservesSelection() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let selected = model.enabledProviders
        model.viewport = GeoBounds(south: 52.49, west: 13.37, north: 52.55, east: 13.44)
        XCTAssertEqual(model.availableProviders, [.bolt, .dott, .lime, .voi])
        model.viewport = GeoBounds(south: 41.88, west: 12.46, north: 41.93, east: 12.53)
        XCTAssertEqual(model.availableProviders, [.bird, .dott, .lime])
        XCTAssertEqual(model.enabledProviders, selected)
        model.viewport = GeoBounds(south: 48.19, west: 9.16, north: 48.21, east: 9.19)
        XCTAssertFalse(model.availableProviders.contains(.lime))
    }

    func testLimeCoverageReachesTheCompleteMarketsIncludingBrisbanesOuterServiceAreas() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        // The provider's Wynnum/Manly and Sandgate/Shorncliffe zone icons, beyond central Brisbane.
        let points: [(Double, Double)] = [
            (45.88333, 22.9), (48.97447, 14.47434), (20.58806, -100.38806),
            (26.213, 127.67851), (25.28545, 51.53096), (-33.3976605, -70.5505662),
            (-27.47658, 153.0306725), (-27.44796, 153.17945), (-27.33526, 153.06117)
        ]
        for (lat, lng) in points {
            model.viewport = GeoBounds(south: lat - 0.0002, west: lng - 0.0002,
                north: lat + 0.0002, east: lng + 0.0002)
            XCTAssertTrue(model.availableProviders.contains(.lime), "Lime coverage at \(lat), \(lng)")
        }
    }

    func testFrenchViewportHidesSwissProvidersWithoutChangingSavedSelection() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let selected = model.enabledProviders
        model.viewport = GeoBounds(south: 45.72, west: 4.79, north: 45.80, east: 4.90)
        XCTAssertEqual(model.availableProviders, [.dott])
        XCTAssertFalse(model.dockChips.contains { $0.provider == .publibike })
        XCTAssertEqual(model.enabledProviders, selected)
        model.viewport = GeoBounds(south: 47.3, west: 8.4, north: 47.5, east: 8.7)
        XCTAssertTrue(model.availableProviders.contains(.publibike))
    }

    func testProviderCountsRemainAvailableWhenAProviderIsHidden() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [], clusters: [ScooterCluster(id: "city:ch:zurich", latitude: 47.38,
                longitude: 8.54, count: 100, providers: ["lime": 80, "bird": 20], city: "Zürich")],
            meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters", zoom: 8, overview: true)
        ))
        let model = makeModel(api: api)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        model.toggle(provider: .bird)
        XCTAssertEqual(model.count(for: .bird), 20)
        XCTAssertEqual(model.visibleCount, 80)
        XCTAssertEqual(model.allProviderCount, 100)
        XCTAssertTrue(ScooterClusteringPolicy.representationsMatch(6, 10))
        XCTAssertFalse(ScooterClusteringPolicy.representationsMatch(10, 11))
    }

    func testSupersededFetchIsCancelled() async throws {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []), delaysFirstRequest: true)
        let model = makeModel(api: api)

        model.refresh()
        let firstRequestStarted = await waitUntil {
            await api.snapshot().calls == 1
        }
        XCTAssertTrue(firstRequestStarted)

        model.refresh()

        let replacementFinished = await waitUntil {
            let snapshot = await api.snapshot()
            return snapshot.calls == 2 && snapshot.cancellations == 1
        }
        XCTAssertTrue(replacementFinished)
        let loadingFinished = await waitUntil { await api.snapshot().calls == 2 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loadingFinished)
    }

    func testPartialRefreshAcceptsHealthyResultsAndShowsHealthNotice() async throws {
        let completeScooters = [
            scooter(id: "lime", provider: "lime"),
            scooter(id: "voi", provider: "voi")
        ]
        let api = StubScooterAPI(response: ScooterResponse(vehicles: completeScooters))
        let model = makeModel(api: api)

        model.refresh()
        let initialLoadFinished = await waitUntil {
            await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading
        }
        XCTAssertTrue(initialLoadFinished)

        await api.setResponse(ScooterResponse(
            vehicles: [scooter(id: "voi-new", provider: "voi")],
            meta: ScooterResponseMetadata(partial: true, failedSources: ["national"])
        ))
        model.refresh()

        let partialRefreshFinished = await waitUntil {
            await api.snapshot().calls == 2 && !model.dockNotices.isEmpty && !model.isLoading
        }
        XCTAssertTrue(partialRefreshFinished)
        XCTAssertEqual(model.mapScooters.map(\.vehicleID), ["voi-new"])
        XCTAssertNil(model.loadIssue)
        XCTAssertEqual(model.dockNotices, [.someProvidersDown])
    }

    func testAcceptedDegradedResponseExposesADataHealthMessage() async throws {
        let response = ScooterResponse(
            vehicles: [scooter(id: "lime", provider: "lime")],
            meta: ScooterResponseMetadata(
                partial: true,
                stale: true,
                failedSources: ["national"],
                truncated: true,
                totalVehicles: 5_100
            )
        )
        let api = StubScooterAPI(response: response)
        let model = makeModel(api: api)

        model.refresh()

        let loadingFinished = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loadingFinished)
        XCTAssertEqual(model.dockNotices, [.someProvidersDown, .truncated(shown: 1, total: 5_100)])
        let message = try XCTUnwrap(model.dockNotices.last?.text)
        XCTAssertTrue(message.contains(1.formatted()))
        XCTAssertTrue(message.contains(5_100.formatted()))
    }

    func testCountryScaleResponseRepresentsThousandsWithOneServerClusterAnnotation() async {
        let cluster = ScooterCluster(
            id: "8:134:89",
            latitude: ScooterMapModel.switzerlandCenter.latitude,
            longitude: ScooterMapModel.switzerlandCenter.longitude,
            count: 9_000,
            providers: ["lime": 6_000, "bird": 3_000]
        )
        let response = ScooterResponse(
            vehicles: [],
            clusters: [cluster],
            providers: ["lime": 6_000, "bird": 3_000],
            meta: ScooterResponseMetadata(
                partial: false,
                failedSources: [],
                totalVehicles: 9_000,
                mode: "clusters",
                zoom: 8
            )
        )
        let api = StubScooterAPI(response: response)
        let model = makeModel(api: api)

        model.refresh()
        let loadingFinished = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }

        XCTAssertTrue(loadingFinished)
        XCTAssertTrue(model.mapScooters.isEmpty)
        XCTAssertEqual(model.mapClusters.count, 1)
        XCTAssertEqual(model.mapScooters.count + model.mapClusters.count, 1)
        XCTAssertEqual(model.visibleCount, 9_000)
        let snapshot = await api.snapshot()
        XCTAssertEqual(snapshot.lastZoom, 8)
        XCTAssertEqual(snapshot.lastMinimumRange, 0)

        model.toggle(provider: .bird)
        XCTAssertEqual(model.mapClusters.first?.count, 6_000)
        XCTAssertEqual(model.visibleCount, 6_000)
    }

    func testProviderTogglesComposeAndResetTogether() async {
        let scooters = [
            scooter(id: "lime", provider: "lime"),
            scooter(id: "bird", provider: "bird"),
            scooter(id: "voi", provider: "voi")
        ]
        let api = StubScooterAPI(response: ScooterResponse(vehicles: scooters))
        let model = makeModel(api: api)
        model.refresh()
        let loadingFinished = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil }
        XCTAssertTrue(loadingFinished)

        model.toggle(provider: .voi)
        model.toggle(provider: .bird)

        XCTAssertEqual(model.mapScooters.map(\.provider), ["lime"])
        XCTAssertTrue(model.hasActiveFilters)

        model.resetFilters()

        XCTAssertEqual(Set(model.mapScooters.map(\.provider)), Set(["lime", "bird", "voi"]))
        XCTAssertFalse(model.hasActiveFilters)
    }

    func testQuickProviderTogglesBuildAnyCombinationAndReturnToAll() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))

        model.toggleQuickProvider(.bird)
        XCTAssertEqual(model.enabledProviders, [.bird])

        model.toggleQuickProvider(.dott)
        XCTAssertEqual(model.enabledProviders, [.bird, .dott])

        model.toggleQuickProvider(.bird)
        XCTAssertEqual(model.enabledProviders, [.dott])

        model.toggleQuickProvider(.dott)
        XCTAssertTrue(model.allProvidersSelected)
    }

    func testSelectionUsesLatestVehicleIndexAndMapRevisionOnlyChangesWithData() async throws {
        let first = scooter(id: "first", provider: "lime")
        let second = scooter(id: "second", provider: "voi")
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [first, second]))
        let model = makeModel(api: api)

        model.refresh()
        let loadingFinished = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil }
        XCTAssertTrue(loadingFinished)
        let loadedRevision = model.mapScootersRevision

        model.selectScooter(second.id)

        XCTAssertEqual(model.selectedScooter, second)
        XCTAssertEqual(model.mapScootersRevision, loadedRevision)

        await api.setResponse(ScooterResponse(vehicles: [first]))
        model.refresh()
        let refreshed = await waitUntil {
            await api.snapshot().calls == 2 && model.mapScootersRevision > loadedRevision && !model.isLoading
        }
        XCTAssertTrue(refreshed)
        XCTAssertNil(model.selectedScooter)
    }

    func testLocationPolicyRejectsStaleAndInaccurateSamplesAndChoosesBestFallback() {
        let now = Date()
        let preferred = CLLocation(
            coordinate: CLLocationCoordinate2D(latitude: 47.3769, longitude: 8.5417),
            altitude: 0,
            horizontalAccuracy: 50,
            verticalAccuracy: 10,
            timestamp: now
        )
        let fallback = CLLocation(
            coordinate: CLLocationCoordinate2D(latitude: 47.37, longitude: 8.54),
            altitude: 0,
            horizontalAccuracy: 500,
            verticalAccuracy: 10,
            timestamp: now
        )
        let stale = CLLocation(
            coordinate: CLLocationCoordinate2D(latitude: 47.37, longitude: 8.54),
            altitude: 0,
            horizontalAccuracy: 10,
            verticalAccuracy: 10,
            timestamp: now.addingTimeInterval(-31)
        )

        XCTAssertTrue(ScooterLocationPolicy.isAcceptable(
            preferred,
            maximumAccuracy: ScooterLocationPolicy.preferredAccuracy
        ))
        XCTAssertFalse(ScooterLocationPolicy.isAcceptable(
            fallback,
            maximumAccuracy: ScooterLocationPolicy.preferredAccuracy
        ))
        XCTAssertFalse(ScooterLocationPolicy.isAcceptable(
            stale,
            maximumAccuracy: ScooterLocationPolicy.fallbackAccuracy
        ))
        XCTAssertTrue(ScooterLocationPolicy.bestCandidate(in: [fallback, stale, preferred]) === preferred)
    }

    func testALastFixOfAFewMinutesIsOneToOpenOnButNotTheRidersPosition() {
        let now = Date()
        func fix(accuracy: CLLocationAccuracy, age: TimeInterval) -> CLLocation {
            lastFix(accuracy: accuracy, age: age, now: now)
        }

        XCTAssertTrue(ScooterLocationPolicy.isRecent(fix(accuracy: 50, age: 240), now: now))
        XCTAssertTrue(ScooterLocationPolicy.isRecent(fix(accuracy: 200, age: 600), now: now))
        XCTAssertFalse(ScooterLocationPolicy.isAcceptable(
            fix(accuracy: 50, age: 240),
            maximumAccuracy: ScooterLocationPolicy.fallbackAccuracy
        ))
        // Older than ten minutes, vaguer than a fix the map takes, or no position at all.
        XCTAssertFalse(ScooterLocationPolicy.isRecent(fix(accuracy: 50, age: 601), now: now))
        XCTAssertFalse(ScooterLocationPolicy.isRecent(fix(accuracy: 201, age: 60), now: now))
        XCTAssertFalse(ScooterLocationPolicy.isRecent(fix(accuracy: -1, age: 60), now: now))
    }

    func testALastFixOfAFewMinutesAgoOpensOnItsScootersUntilTheFreshFixMovesTheMap() async {
        let last = lastFix(accuracy: 30, age: 240)
        let lastPoint = GeoPoint(last.coordinate)
        // A fresh fix a few steps away is in the view loaded already; one across town is not.
        for fresh in [GeoPoint(latitude: 47.3771, longitude: 8.5418), GeoPoint(latitude: 47.3600, longitude: 8.5300)] {
            let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
            let manager = StubLocationManager(status: .authorizedWhenInUse)
            manager.cachedLocation = last
            let model = ScooterMapModel(api: api, locationManager: manager, defaults: isolatedDefaults(), builtInZones: [])

            model.start()

            // The map goes there and asks for its scooters at once; the rider's position is still being found.
            guard let opening = model.focusRequest else { return XCTFail("The map stayed at the start") }
            XCTAssertEqual(opening.point, lastPoint)
            XCTAssertEqual(opening.latitudinalMeters, 350)
            XCTAssertEqual(model.viewportZoom, 17)
            let loaded = await waitUntil { await api.snapshot().calls == 1 && !model.isLoading }
            XCTAssertTrue(loaded)
            let opened = await api.askedBounds()
            XCTAssertEqual(opened.count, 1)
            XCTAssertTrue(opened.first?.contains(lastPoint) == true)
            XCTAssertTrue(model.isLocating)
            XCTAssertEqual(model.searchBarState, .locating)
            XCTAssertNil(model.userLocation)

            model.locationManager(manager, didUpdateLocations: [CLLocation(
                coordinate: fresh.coordinate, altitude: 0, horizontalAccuracy: 20, verticalAccuracy: 10, timestamp: Date()
            )])

            guard let located = model.focusRequest else { return XCTFail("The fresh fix left no focus") }
            XCTAssertNotEqual(located.token, opening.token)
            XCTAssertEqual(located.point, fresh)
            XCTAssertEqual(model.userLocation, fresh)
            XCTAssertFalse(model.isLocating)
            await settle()
            let nearby = fresh.latitude > 47.37
            let asked = await api.askedBounds()
            XCTAssertEqual(asked.count, nearby ? 1 : 2, "Fresh fix at \(fresh)")
            XCTAssertTrue(asked.last?.contains(fresh) == true)
        }
    }

    /// What a phone shows of the streets around the fix at zoom 17: taller than the 350 m across, as its map is.
    private func streets(around location: CLLocation) -> MKCoordinateRegion {
        MKCoordinateRegion(center: location.coordinate, latitudinalMeters: 860, longitudinalMeters: 410)
    }

    /// The settings of a phone whose map has gone to the rider before, so that the next launch asks ahead.
    private func defaultsAfterALaunch(at location: CLLocation) -> UserDefaults {
        let defaults = isolatedDefaults()
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        manager.cachedLocation = location
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: manager, defaults: defaults, builtInZones: []
        )
        model.start()
        model.updateViewport(streets(around: location), zoom: 17)
        return defaults
    }

    /// The scooters around the last fix are asked for while the map is being made, and the view it comes to takes them:
    /// asked for once, for the same streets, as when the map asks itself.
    func testTheScootersAskedForAsTheAppOpensAreTheOnesTheMapComesTo() async throws {
        let fix = lastFix(accuracy: 30, age: 240)
        let defaults = isolatedDefaults()
        var asked: [[GeoBounds]] = []
        for ahead in [false, true] {
            let api = StubScooterAPI(response: ScooterResponse(vehicles: [scooter(id: "one", provider: "lime")]))
            let manager = StubLocationManager(status: .authorizedWhenInUse)
            manager.cachedLocation = fix
            let model = ScooterMapModel(api: api, locationManager: manager, defaults: defaults, builtInZones: [])

            // The first launch does not know how far around the rider the map shows.
            model.askAhead()
            if ahead {
                let left = await waitUntil { await api.snapshot().calls == 1 }
                XCTAssertTrue(left, "Before the map starts")
                // Core Location has another fix by then: the map opens where the scooters were asked for.
                manager.cachedLocation = CLLocation(latitude: 47.3600, longitude: 8.5300)
            }
            model.start()
            // The map says what it showed before it went there, and then where it came to.
            model.updateViewport(ScooterMapModel.initialRegion, zoom: 8)
            model.updateViewport(streets(around: fix), zoom: 17)
            let shown = await waitUntil { model.lastUpdated != nil && !model.isLoading }
            XCTAssertTrue(shown)
            XCTAssertEqual(model.focusRequest?.point, GeoPoint(fix.coordinate))
            XCTAssertEqual(model.visibleCount, 1)
            await asked.append(api.askedBounds())

            // It is taken once: a refresh asks again.
            model.refresh()
            let refreshed = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
            XCTAssertTrue(refreshed)
        }
        XCTAssertEqual(asked.map(\.count), [1, 1])
        let (first, second) = try (XCTUnwrap(asked.first?.first), XCTUnwrap(asked.last?.first))
        XCTAssertEqual(first.south, second.south, accuracy: 1e-9)
        XCTAssertEqual(first.west, second.west, accuracy: 1e-9)
        XCTAssertEqual(first.north, second.north, accuracy: 1e-9)
        XCTAssertEqual(first.east, second.east, accuracy: 1e-9)
    }

    func testNothingIsAskedForAheadWithoutAFixTheMapWouldOpenOn() async {
        let defaults = defaultsAfterALaunch(at: lastFix(accuracy: 30, age: 60))
        let vague = StubLocationManager(status: .authorizedWhenInUse)
        vague.cachedLocation = lastFix(accuracy: 400, age: 60)
        let denied = StubLocationManager(status: .denied)
        denied.cachedLocation = lastFix(accuracy: 30, age: 60)
        let good = StubLocationManager(status: .authorizedWhenInUse)
        good.cachedLocation = lastFix(accuracy: 30, age: 60)
        for (manager, calls) in [(vague, 0), (denied, 0), (StubLocationManager(status: .authorizedWhenInUse), 0), (good, 1)] {
            let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
            ScooterMapModel(api: api, locationManager: manager, defaults: defaults, builtInZones: []).askAhead()
            if calls > 0 {
                // Asked for off the main actor, which a busy Mac may start late.
                _ = await waitUntil { await api.snapshot().calls >= calls }
            } else {
                await settle()
            }
            let made = await api.snapshot().calls
            XCTAssertEqual(made, calls)
        }
    }

    /// Asked for too soon, before the phone had a network, they are asked for again as the map comes there, and another
    /// place, as a link's, or other vehicles meanwhile drop them.
    func testTheScootersAskedForAheadAreAskedForAgainAfterNoNetworkAndDroppedForOthers() async {
        let fix = lastFix(accuracy: 30, age: 240)
        let defaults = defaultsAfterALaunch(at: fix)
        func model(_ api: StubScooterAPI) -> ScooterMapModel {
            let manager = StubLocationManager(status: .authorizedWhenInUse)
            manager.cachedLocation = fix
            return ScooterMapModel(api: api, locationManager: manager, defaults: defaults, builtInZones: [])
        }
        let offline = StubScooterAPI(response: ScooterResponse(vehicles: [scooter(id: "one", provider: "lime")]))
        await offline.setFailure(.offline)
        let first = model(offline)
        first.askAhead()
        let failed = await waitUntil { await offline.snapshot().calls == 1 }
        XCTAssertTrue(failed)
        await settle()
        await offline.setFailure(nil)
        first.start()
        let shown = await waitUntil { first.lastUpdated != nil && !first.isLoading }
        XCTAssertTrue(shown)
        XCTAssertNil(first.loadIssue)
        let calls = await offline.snapshot().calls
        XCTAssertEqual(calls, 2)

        for elsewhere in [true, false] {
            let slow = StubScooterAPI(response: ScooterResponse(vehicles: []), delaysFirstRequest: true)
            let other = model(slow)
            other.askAhead()
            let left = await waitUntil { await slow.snapshot().calls == 1 }
            XCTAssertTrue(left)
            if !elsewhere { other.chooseVehicles(.bikes) }
            other.start()
            if elsewhere {
                other.mapMovedByHand()
                other.updateViewport(streets(around: CLLocation(latitude: 46.52, longitude: 6.63)), zoom: 17)
            }
            let loaded = await waitUntil { await slow.snapshot().cancellations == 1 && other.lastUpdated != nil && !other.isLoading }
            XCTAssertTrue(loaded)
            let vehicles = await slow.vehiclesAsked()
            XCTAssertEqual(vehicles, elsewhere ? [.scooters, .scooters] : [.scooters, .bikes])
        }
    }

    /// A slow phone's map may stand on the view it opened on long enough for its scooters to be asked for: those the
    /// launch asked for are still awaited, and taken once it comes to the rider.
    func testTheScootersAskedForAheadWaitForAMapThatComesLate() async {
        let fix = lastFix(accuracy: 30, age: 240)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []), delaysFirstRequest: true)
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        manager.cachedLocation = fix
        let model = ScooterMapModel(
            api: api, locationManager: manager, defaults: defaultsAfterALaunch(at: fix), builtInZones: []
        )
        model.askAhead()
        let left = await waitUntil { await api.snapshot().calls == 1 }
        XCTAssertTrue(left)
        model.start()
        model.updateViewport(ScooterMapModel.initialRegion, zoom: 8)
        let opening = await waitUntil { await api.snapshot().calls == 2 }
        XCTAssertTrue(opening, "The view the map opened on")
        model.updateViewport(streets(around: fix), zoom: 17)
        let askedOrDropped = await waitUntil(attempts: 40) {
            let asked = await api.snapshot()
            return asked.calls > 2 || asked.cancellations > 0
        }
        XCTAssertFalse(askedOrDropped)
        XCTAssertTrue(model.isLoading)
    }

    func testWithoutAFreshFixInTimeTheMapStaysOnTheLastFixAndSaysItWasNotFound() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        manager.cachedLocation = lastFix(accuracy: 30, age: 240)
        let model = ScooterMapModel(
            api: api,
            locationManager: manager,
            defaults: isolatedDefaults(),
            locationTimeout: .milliseconds(50),
            builtInZones: []
        )

        model.start()
        let opening = model.focusRequest
        let viewport = model.viewport
        XCTAssertNotNil(opening)

        let timedOut = await waitUntil { model.locationIssue == .notFound }
        XCTAssertTrue(timedOut)
        XCTAssertFalse(model.isLocating)
        XCTAssertNil(model.userLocation)
        XCTAssertEqual(model.focusRequest, opening)
        XCTAssertEqual(model.viewport, viewport)
        await settle()
        let calls = await api.snapshot().calls
        XCTAssertEqual(calls, 1)
    }

    func testALastFixTooOldOrTooVagueLeavesTheStartAsItWas() async {
        for (accuracy, age) in [(30.0, 660.0), (400.0, 60.0)] {
            let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
            let manager = StubLocationManager(status: .authorizedWhenInUse)
            manager.cachedLocation = lastFix(accuracy: accuracy, age: age)
            let model = ScooterMapModel(api: api, locationManager: manager, defaults: isolatedDefaults(), builtInZones: [])
            let viewport = model.viewport

            model.start()
            await settle()

            XCTAssertNil(model.focusRequest, "\(accuracy) m, \(age) s")
            XCTAssertEqual(model.viewport, viewport)
            let calls = await api.snapshot().calls
            XCTAssertEqual(calls, 0)
            XCTAssertTrue(model.isLocating)
        }
    }

    func testALinkOrAPlaceKeepsTheMapFromTheLastFix() throws {
        let bern = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "ch:bern" })
        let link = ScooterMapLink(origin: GeoPoint(latitude: bern.center.latitude, longitude: bern.center.longitude))
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        manager.cachedLocation = lastFix(accuracy: 30, age: 240)
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: manager,
            defaults: isolatedDefaults(),
            builtInZones: []
        )

        model.open(link)
        let linkedFocus = try XCTUnwrap(model.focusRequest)
        model.start()

        XCTAssertEqual(model.focusRequest, linkedFocus)
        XCTAssertEqual(linkedFocus.point, GeoPoint(latitude: bern.center.latitude, longitude: bern.center.longitude))
        XCTAssertTrue(model.isLocating)
    }

    /// The fix Core Location kept, of `age` seconds ago, at Zurich's centre.
    private func lastFix(accuracy: CLLocationAccuracy, age: TimeInterval, now: Date = Date()) -> CLLocation {
        CLLocation(
            coordinate: CLLocationCoordinate2D(latitude: 47.3769, longitude: 8.5417),
            altitude: 0,
            horizontalAccuracy: accuracy,
            verticalAccuracy: 10,
            timestamp: now.addingTimeInterval(-age)
        )
    }

    func testUserLocationFocusShowsAboutThreeHundredFiftyMetres() throws {
        let locationManager = CLLocationManager()
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: locationManager,
            defaults: isolatedDefaults()
        )
        let location = CLLocation(
            coordinate: CLLocationCoordinate2D(latitude: 47.3769, longitude: 8.5417),
            altitude: 0,
            horizontalAccuracy: 25,
            verticalAccuracy: 10,
            timestamp: Date()
        )
        let expectedFocusMeters: CLLocationDistance = 350

        model.locationManager(locationManager, didUpdateLocations: [location])

        let openingFocus = try XCTUnwrap(model.focusRequest)
        XCTAssertEqual(openingFocus.latitudinalMeters, expectedFocusMeters, accuracy: 0.001)
        XCTAssertEqual(openingFocus.longitudinalMeters, expectedFocusMeters, accuracy: 0.001)
        XCTAssertEqual(model.viewportZoom, 17)

        model.focusOnUser()

        let buttonFocus = try XCTUnwrap(model.focusRequest)
        XCTAssertNotEqual(buttonFocus.token, openingFocus.token)
        XCTAssertEqual(buttonFocus.latitudinalMeters, expectedFocusMeters, accuracy: 0.001)
        XCTAssertEqual(buttonFocus.longitudinalMeters, expectedFocusMeters, accuracy: 0.001)
    }

    func testOnlyDeniedLocationAccessOffersASettingsShortcut() {
        XCTAssertTrue(ScooterLocationIssue.denied.canOpenSettings)
        XCTAssertFalse(ScooterLocationIssue.restricted.canOpenSettings)
        XCTAssertFalse(ScooterLocationIssue.denied.message.isEmpty)
        XCTAssertFalse(ScooterLocationIssue.restricted.message.isEmpty)
        XCTAssertNotEqual(
            ScooterLocationIssue.denied.message,
            ScooterLocationIssue.restricted.message
        )
    }

    func testAddressSelectionCreatesDestinationAndNewFocusRequests() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let firstDestination = MapDestination(
            title: "Zürich HB",
            point: GeoPoint(latitude: 47.3782, longitude: 8.5402)
        )
        let secondDestination = MapDestination(
            title: "Bellevue",
            point: GeoPoint(latitude: 47.3665, longitude: 8.5451)
        )

        model.selectScooter("lime:selected")
        model.focusOnAddress(firstDestination)

        XCTAssertNil(model.selectedScooterID)
        XCTAssertEqual(model.searchedDestination, firstDestination)
        XCTAssertEqual(model.focusRequest?.point, firstDestination.point)
        let firstToken = model.focusRequest?.token

        model.focusOnAddress(secondDestination)

        XCTAssertEqual(model.searchedDestination, secondDestination)
        XCTAssertEqual(model.focusRequest?.point, secondDestination.point)
        XCTAssertNotEqual(model.focusRequest?.token, firstToken)

        model.clearAddressSearch()
        XCTAssertNil(model.searchedDestination)
    }

    func testActiveOriginPrefersSearchedDestinationAndDistanceUsesIt() throws {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let userLocation = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        let destination = MapDestination(
            title: "Zürich HB",
            point: GeoPoint(latitude: 47.3782, longitude: 8.5402)
        )
        let candidate = scooter(
            id: "candidate",
            provider: "lime",
            latitude: 47.3790,
            longitude: 8.5402
        )
        model.userLocation = userLocation

        XCTAssertEqual(model.activeOrigin, .userLocation(userLocation))

        model.focusOnAddress(destination)

        XCTAssertEqual(model.activeOrigin, .searchedDestination(destination))
        XCTAssertEqual(
            model.formattedDistance(for: candidate),
            candidate.formattedDistance(from: destination.point)
        )
        XCTAssertEqual(
            try XCTUnwrap(model.straightLineDistance(to: candidate)),
            candidate.distance(from: destination.point),
            accuracy: 0.001
        )

        model.clearAddressSearch()

        XCTAssertEqual(model.activeOrigin, .userLocation(userLocation))
        XCTAssertEqual(
            model.formattedDistance(for: candidate),
            candidate.formattedDistance(from: userLocation)
        )
    }

    func testApproximateWalkingMinutesUseStraightLineDistanceAtEightyMetersPerMinute() throws {
        let origin = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        model.userLocation = origin
        let samePlace = scooter(
            id: "same-place",
            provider: "lime",
            latitude: origin.latitude,
            longitude: origin.longitude
        )
        let aboutOneHundredElevenMetersAway = scooter(
            id: "two-minutes",
            provider: "lime",
            latitude: origin.latitude + 0.001,
            longitude: origin.longitude
        )

        XCTAssertEqual(model.approximateWalkingMinutes(to: samePlace), 1)
        XCTAssertEqual(model.approximateWalkingMinutes(to: aboutOneHundredElevenMetersAway), 2)
        XCTAssertGreaterThan(
            try XCTUnwrap(model.straightLineDistance(to: aboutOneHundredElevenMetersAway)),
            80
        )

        model.userLocation = nil

        XCTAssertNil(model.straightLineDistance(to: samePlace))
        XCTAssertNil(model.approximateWalkingMinutes(to: samePlace))
        XCTAssertNil(model.formattedDistance(for: samePlace))
    }

    func testQuickProviderChoicesKeepReliableCountsForHiddenProviders() async {
        let origin = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        let model = await loadedModel(
            vehicles: [
                scooter(id: "bird", provider: "bird"),
                scooter(id: "dott", provider: "dott"),
                scooter(id: "lime", provider: "lime")
            ],
            origin: origin
        )

        model.showProviders([.bird, .dott])

        XCTAssertEqual(Set(model.mapScooters.compactMap(\.providerInfo)), [.bird, .dott])
        XCTAssertEqual(model.visibleCount, 2)
        XCTAssertEqual(model.count(for: .bird), 1)
        XCTAssertEqual(model.count(for: .dott), 1)
        XCTAssertEqual(model.count(for: .lime), 1)
        XCTAssertEqual(model.allProviderCount, 3)

        model.showProviders([.bird])

        XCTAssertEqual(model.mapScooters.compactMap(\.providerInfo), [.bird])
        XCTAssertEqual(model.visibleCount, 1)
        XCTAssertEqual(model.count(for: .dott), 1)
    }

    func testQuickProviderOrderFollowsCountsAndKeepsCatalogueOrderForTies() async {
        let origin = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        let model = await loadedModel(
            vehicles: [
                scooter(id: "bird-one", provider: "bird"),
                scooter(id: "bird-two", provider: "bird"),
                scooter(id: "bolt-one", provider: "bolt"),
                scooter(id: "bolt-two", provider: "bolt"),
                scooter(id: "dott", provider: "dott"),
                scooter(id: "lime", provider: "lime")
            ],
            origin: origin
        )

        XCTAssertEqual(model.dockChips.prefix(4).map(\.provider), [.bolt, .bird, .dott, .lime])
        XCTAssertEqual(model.dockChips.dropFirst(4).prefix(2).map(\.provider), [.hopp, .voi])

        // Choosing providers highlights their chips without moving them.
        model.showProviders([.lime, .voi])

        XCTAssertEqual(model.dockChips.prefix(4).map(\.provider), [.bolt, .bird, .dott, .lime])
        XCTAssertEqual(model.dockChips.filter(\.isSelected).map(\.provider), [.lime, .voi])
        XCTAssertEqual(model.dockChips.first?.count, 2)
    }

    func testProviderChoicePersistsAcrossModelInstances() {
        let defaults = isolatedDefaults()
        let firstModel = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: defaults
        )

        firstModel.showProviders([.hopp, .publibike])

        let restoredModel = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: defaults
        )

        XCTAssertEqual(restoredModel.enabledProviders, [.hopp, .publibike])
    }

    func testProvidersAddedSinceALegacyChoiceAreShownAndTheChoiceIsKeptAsThoseTurnedOff() {
        let defaults = isolatedDefaults()
        func makeModel() -> ScooterMapModel {
            ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: CLLocationManager(),
                defaults: defaults
            )
        }
        defaults.set(["whoosh"], forKey: "enabled-providers")
        XCTAssertFalse(makeModel().enabledProviders.contains(.zeus))
        XCTAssertTrue(makeModel().enabledProviders.contains(.ridemovi))

        // As 1.2.0 kept "Lime only": RideMovi, which came in 1.3.0, was missing from it.
        defaults.set(["lime"], forKey: "enabled-providers")
        let migrated = makeModel()
        XCTAssertTrue(migrated.enabledProviders.contains(.lime))
        XCTAssertTrue(migrated.enabledProviders.contains(.ridemovi))
        XCTAssertFalse(migrated.enabledProviders.contains(.bolt))
        XCTAssertFalse(migrated.enabledProviders.contains(.publibike))

        // A choice since keeps the providers turned off, and drops the legacy list.
        migrated.toggle(provider: .bolt)
        XCTAssertNil(defaults.array(forKey: "enabled-providers"))
        let disabled = defaults.array(forKey: "disabled-providers") as? [String]
        XCTAssertEqual(disabled, ["bird", "dott", "hopp", "pony", "publibike", "voi"])
        XCTAssertEqual(makeModel().enabledProviders, migrated.enabledProviders)

        // A list naming a provider the catalog no longer has is read without it.
        defaults.set(["voi", "gone"], forKey: "disabled-providers")
        XCTAssertEqual(makeModel().enabledProviders, Set(ScooterProvider.allCases).subtracting([.voi]))
    }

    func testARiderWithOneAppKeepsOneAppWhenTheCatalogGrows() {
        let defaults = isolatedDefaults()
        func makeModel() -> ScooterMapModel {
            ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: CLLocationManager(),
                defaults: defaults
            )
        }
        // Saved before Voi came: the lists lack it.
        func saveWithoutVoi() {
            let disabled = defaults.array(forKey: "disabled-providers") as? [String] ?? []
            defaults.set(disabled.filter { $0 != "voi" }, forKey: "disabled-providers")
        }

        // Lime's quick chip alone: Voi, added since, stays off.
        makeModel().toggleQuickProvider(.lime)
        XCTAssertEqual(defaults.string(forKey: "only-provider"), "lime")
        saveWithoutVoi()
        XCTAssertEqual(makeModel().enabledProviders, [.lime])

        // Two on: one added since comes on, as before.
        makeModel().toggle(provider: .bolt)
        XCTAssertNil(defaults.string(forKey: "only-provider"))
        saveWithoutVoi()
        XCTAssertEqual(makeModel().enabledProviders, [.bolt, .lime, .voi])

        // One the app doesn't know: the providers turned off are read as before.
        defaults.set("gone", forKey: "only-provider")
        defaults.set(["voi"], forKey: "disabled-providers")
        XCTAssertEqual(makeModel().enabledProviders, Set(ScooterProvider.allCases).subtracting([.voi]))

        // Saved by a version before only-provider, the providers turned off leaving Lime alone on: the app keeps it
        // the only one once it starts, and Voi, added since, stays off.
        defaults.removeObject(forKey: "only-provider")
        defaults.set(ScooterProvider.allCases.filter { $0 != .lime }.map(\.rawValue).sorted(), forKey: "disabled-providers")
        XCTAssertEqual(makeModel().enabledProviders, [.lime])
        XCTAssertEqual(defaults.string(forKey: "only-provider"), "lime")
        saveWithoutVoi()
        XCTAssertEqual(makeModel().enabledProviders, [.lime])
    }

    func testAListKeptBeforeOnlyProviderLeavingOneOfThe40OnKeepsItAloneWhenTheCatalogGrows() {
        let forty = ScooterMapModel.providersOfNovember2026
        XCTAssertEqual(Set(forty).count, 40)
        XCTAssertTrue(forty.allSatisfy { ScooterProvider(rawValue: $0) != nil })
        let later = forty + ["newco"]
        let limeAlone = forty.filter { $0 != "lime" }

        // Kept before only-provider, read on a catalog that has grown since: Lime alone, newco off.
        XCTAssertEqual(ScooterMapModel.providersOn(disabled: limeAlone, checked: false, catalog: later), ["lime"])
        XCTAssertEqual(ScooterMapModel.providersOn(disabled: limeAlone, checked: false, catalog: forty), ["lime"])
        // Read once: Lime and newco saved since are both on.
        XCTAssertEqual(ScooterMapModel.providersOn(disabled: limeAlone, checked: true, catalog: later), ["lime", "newco"])
        // Two on: newco comes on, checked or not.
        let twoOn = forty.filter { $0 != "lime" && $0 != "bolt" }
        XCTAssertEqual(ScooterMapModel.providersOn(disabled: twoOn, checked: false, catalog: later), ["bolt", "lime", "newco"])
        XCTAssertEqual(ScooterMapModel.providersOn(disabled: twoOn, checked: true, catalog: later), ["bolt", "lime", "newco"])
        // The one left on is no longer in the catalog: the list is read as kept.
        let withoutZippy = forty.filter { $0 != "zippy" }
        XCTAssertEqual(ScooterMapModel.providersOn(disabled: withoutZippy, checked: false, catalog: withoutZippy), [])

        // The app checks once: the flag is kept at launch.
        let defaults = isolatedDefaults()
        defaults.set(limeAlone, forKey: "disabled-providers")
        XCTAssertFalse(defaults.bool(forKey: "disabled-providers-checked"))
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: defaults
        )
        XCTAssertEqual(model.enabledProviders, [.lime])
        XCTAssertTrue(defaults.bool(forKey: "disabled-providers-checked"))
    }

    func testAppearanceGoesByTheSunUntilOneIsChosenAndIsKept() throws {
        let defaults = isolatedDefaults()
        let clock = TestClock()
        func makeModel() -> ScooterMapModel {
            ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: CLLocationManager(),
                defaults: defaults,
                now: { clock.now }
            )
        }
        let iso = ISO8601DateFormatter()
        let firstModel = makeModel()
        XCTAssertEqual(firstModel.appearance, .sun)
        // In Switzerland, where the map opens, until the rider is located.
        clock.now = try XCTUnwrap(iso.date(from: "2026-10-24T18:45:00+02:00"))
        XCTAssertEqual(firstModel.interfaceStyle, .light)
        clock.now = try XCTUnwrap(iso.date(from: "2026-10-24T19:00:00+02:00"))
        XCTAssertEqual(firstModel.interfaceStyle, .dark)
        // Where the rider is: in Lisbon it sets at 18:46, an hour and 23 minutes later.
        firstModel.userLocation = GeoPoint(latitude: 38.7223, longitude: -9.1393)
        clock.now = try XCTUnwrap(iso.date(from: "2026-10-24T18:00:00+01:00"))
        XCTAssertEqual(firstModel.interfaceStyle, .light)
        clock.now = try XCTUnwrap(iso.date(from: "2026-10-24T19:20:00+01:00"))
        XCTAssertEqual(firstModel.interfaceStyle, .dark)

        firstModel.appearance = .light
        XCTAssertEqual(firstModel.interfaceStyle, .light)
        firstModel.appearance = .dark

        let restoredModel = makeModel()
        XCTAssertEqual(restoredModel.appearance, .dark)
        XCTAssertEqual(restoredModel.interfaceStyle, .dark)

        // Automatic as it was before the sun, chosen in Settings, still
        // follows the iPhone.
        defaults.set("automatic", forKey: "appearance")
        let systemModel = makeModel()
        XCTAssertEqual(systemModel.appearance, .system)
        XCTAssertEqual(systemModel.interfaceStyle, .unspecified)

        // A value the app no longer knows goes by the sun.
        defaults.set("sepia", forKey: "appearance")
        XCTAssertEqual(makeModel().appearance, .sun)
    }

    func testChosenLanguageChangesTheTextAtOnceAndIsKeptWhereIOSReadsIt() {
        let defaults = isolatedDefaults()
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: defaults
        )
        defer { ScooterLanguage.current = .atLaunch }
        XCTAssertEqual(model.language, .atLaunch)

        model.languageChoice = .language(.fr)
        XCTAssertEqual(model.language, .fr)
        XCTAssertEqual(ScooterLanguage.current, .fr)
        XCTAssertEqual(AppleMapStyle.quiet.label, "Épuré")
        XCTAssertEqual(ScooterAppearance.dark.label, "Sombre")
        XCTAssertEqual(ScooterLanguage.current.locale.language.languageCode?.identifier, "fr")
        XCTAssertEqual(defaults.stringArray(forKey: "AppleLanguages"), ["fr"])

        model.languageChoice = .language(.de)
        XCTAssertEqual(AppleMapStyle.quiet.label, "Ruhig")
        XCTAssertEqual(ScooterAppearance.dark.label, "Dunkel")
        // The numbers keep to the region of the iPhone, whichever the language.
        XCTAssertEqual(ScooterLanguage.current.locale.language.languageCode?.identifier, "de")
        XCTAssertEqual(ScooterLanguage.current.locale.region, Locale.current.region)
        XCTAssertEqual(defaults.stringArray(forKey: "AppleLanguages"), ["de"])
    }

    func testAutomaticTakesTheChosenLanguageAwayAndShowsTheIPhonesAtOnce() throws {
        let suiteName = "ScootRadarTests.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defaults.removePersistentDomain(forName: suiteName)
        var iPhoneLanguages = ["ja-JP", "is-IS", "en-GB"]
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: defaults,
            iPhoneLanguages: { iPhoneLanguages }
        )
        defer { ScooterLanguage.current = .atLaunch }
        // The first of the iPhone's languages the app is translated into.
        XCTAssertEqual(model.iPhoneLanguage, .is)

        // From whatever the app was launched with.
        model.languageChoice = .automatic
        model.languageChoice = .language(.fr)
        XCTAssertEqual(defaults.persistentDomain(forName: suiteName)?["AppleLanguages"] as? [String], ["fr"])

        model.languageChoice = .automatic
        // Gone from the app's own defaults, so that iOS follows the iPhone at the next launch.
        XCTAssertNil(defaults.persistentDomain(forName: suiteName)?["AppleLanguages"])
        XCTAssertEqual(model.languageChoice, .automatic)
        XCTAssertEqual(model.language, .is)
        XCTAssertEqual(ScooterLanguage.current, .is)
        XCTAssertEqual(ScooterAppearance.dark.label, "Dökkt")

        // A language chosen again is kept again.
        model.languageChoice = .language(.it)
        XCTAssertEqual(defaults.persistentDomain(forName: suiteName)?["AppleLanguages"] as? [String], ["it"])
        XCTAssertEqual(ScooterAppearance.sun.label, "Auto")
        XCTAssertEqual(ScooterAppearance.system.label, "Sistema")

        // An iPhone in none of the app's languages is followed in English.
        iPhoneLanguages = ["ja-JP", "zh-Hans-CN"]
        model.languageChoice = .automatic
        XCTAssertEqual(model.language, .en)
        XCTAssertNil(defaults.persistentDomain(forName: suiteName)?["AppleLanguages"])
    }

    func testRideDurationAndProviderPassesPersistIndependently() {
        let defaults = isolatedDefaults()
        let firstModel = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: defaults
        )
        let expiryDate = Date(timeIntervalSince1970: 1_800_000_000)
        let boltPass = ProviderRidePass(
            enabled: true,
            freeUnlock: true,
            freeMinutes: 15,
            expiryDate: expiryDate
        )
        let voiPass = ProviderRidePass(enabled: true, freeMinutes: 5)

        firstModel.setRideEstimateMinutes(20)
        firstModel.setRidePass(boltPass, for: .bolt)
        firstModel.setRidePass(voiPass, for: .voi)

        let restoredModel = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: defaults
        )

        XCTAssertEqual(restoredModel.rideEstimateMinutes, 20)
        XCTAssertEqual(restoredModel.ridePass(for: .bolt), boltPass)
        XCTAssertEqual(restoredModel.ridePass(for: .voi), voiPass)
        XCTAssertEqual(restoredModel.ridePass(for: .lime), ProviderRidePass())
    }

    func testInvalidStoredRideDurationFallsBackToTenMinutes() {
        let defaults = isolatedDefaults()
        defaults.set(17, forKey: "ride-estimate-minutes-v1")

        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: defaults
        )

        XCTAssertEqual(model.rideEstimateMinutes, RideEstimateDuration.defaultMinutes)
    }

    func testRidePriceQuoteUsesTheSelectedScootersProviderPass() throws {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        model.setRideEstimateMinutes(10)
        model.setRidePass(
            ProviderRidePass(enabled: true, freeUnlock: true, freeMinutes: 5),
            for: .bolt
        )
        model.setRidePass(
            ProviderRidePass(enabled: true, freeUnlock: true, freeMinutes: 10),
            for: .voi
        )
        let bolt = Scooter(
            provider: "bolt",
            latitude: 47.3769,
            longitude: 8.5417,
            battery: 90,
            rangeMeters: nil,
            vehicleID: "priced",
            deepLink: nil,
            rentalURIs: nil,
            distanceMeters: 0,
            pricing: ScooterRidePricing(
                currency: "CHF",
                unlockFeeMinorUnits: 100,
                minuteFeeMinorUnits: 42
            )
        )

        let quote = try XCTUnwrap(model.ridePriceQuote(for: bolt))

        XCTAssertEqual(quote.grossMinorUnits, 520)
        XCTAssertEqual(quote.totalMinorUnits, 210)
        XCTAssertEqual(quote.chargedUnlockFeeMinorUnits, 0)
        XCTAssertEqual(quote.billedMinutes, 5)
        XCTAssertEqual(quote.freeMinutesApplied, 5)
        XCTAssertTrue(quote.passApplied)
    }

    func testFocusingOnUserClearsSearchedDestinationAndRestoresUserOrigin() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let userLocation = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        let destination = MapDestination(
            title: "Bellevue",
            point: GeoPoint(latitude: 47.3665, longitude: 8.5451)
        )
        model.userLocation = userLocation
        model.focusOnAddress(destination)

        model.focusOnUser()

        XCTAssertNil(model.searchedDestination)
        XCTAssertEqual(model.activeOrigin, .userLocation(userLocation))
        XCTAssertEqual(model.focusRequest?.point, userLocation)
    }

    /// Without the cities' zones, which these tests' maps leave off: MapKit crashes, or hangs,
    /// when a map goes while it still draws an overlay's tiles (-[MKMapViewInternal startEffects]
    /// from a timer, or a VKMapView waiting on its tile decoding), and Zürich's zones, where the
    /// map opens, were put on a test's map as it ended (CI, 31 Oct 2026). ScooterZonesTests has them.
    private func makeModel(api: any ScooterAPIClient) -> ScooterMapModel {
        ScooterMapModel(
            api: api,
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            builtInZones: []
        )
    }

    private func loadedModel(
        vehicles: [Scooter],
        origin: GeoPoint
    ) async -> ScooterMapModel {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: vehicles))
        let model = makeModel(api: api)
        model.userLocation = origin
        model.refresh()
        let loadingFinished = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loadingFinished)
        return model
    }

    private func scooter(
        id: String,
        provider: String,
        latitude: Double = 47.3769,
        longitude: Double = 8.5417,
        battery: Int? = 80,
        rangeMeters: Int? = nil,
        rentalURIs: ScooterRentalURIs? = nil,
        kind: ScooterVehicleKind = .scooter,
        stationID: String? = nil
    ) -> Scooter {
        Scooter(
            provider: provider,
            latitude: latitude,
            longitude: longitude,
            battery: battery,
            rangeMeters: rangeMeters,
            vehicleID: id,
            deepLink: nil,
            rentalURIs: rentalURIs,
            distanceMeters: 0,
            kind: kind,
            stationID: stationID
        )
    }

    private func isolatedDefaults() -> UserDefaults {
        let suiteName = "ScootRadarTests.\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suiteName)!
        defaults.removePersistentDomain(forName: suiteName)
        return defaults
    }

    /// A wait for what a request brings asks the stub for its call count first, so it queues behind
    /// that request rather than looking 200 times before a busy CI simulator has run it. A wait that
    /// read only the model ran out on CI on 22 and 23 Oct 2026; the one beside it that asked passed.
    private func waitUntil(
        attempts: Int = 200,
        condition: @escaping () async -> Bool
    ) async -> Bool {
        for _ in 0 ..< attempts {
            if await condition() {
                return true
            }
            try? await Task.sleep(for: .milliseconds(10))
        }
        return false
    }
}

private actor StubScooterAPI: ScooterAPIClient {
    private var response: ScooterResponse
    private var failure: ScooterAPIError?
    private let delaysFirstRequest: Bool
    private var calls = 0
    private var cancellations = 0
    private var lastZoom: Int?
    private var lastMinimumRange: Int?
    private var asked: [GeoBounds] = []
    private var askedVehicles: [ScooterVehicleChoice] = []

    init(response: ScooterResponse, delaysFirstRequest: Bool = false) {
        self.response = response
        self.delaysFirstRequest = delaysFirstRequest
    }

    func scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, vehicles: ScooterVehicleChoice) async throws -> ScooterResponse {
        asked.append(bounds)
        askedVehicles.append(vehicles)
        calls += 1
        lastZoom = zoom
        lastMinimumRange = minimumRange
        if delaysFirstRequest, calls == 1 {
            do {
                try await Task.sleep(for: .seconds(30))
            } catch {
                cancellations += 1
                throw error
            }
        }
        if let failure { throw failure }
        return response
    }

    func setResponse(_ response: ScooterResponse) {
        self.response = response
    }

    func setFailure(_ failure: ScooterAPIError?) {
        self.failure = failure
    }

    /// The boxes asked for, in order.
    func askedBounds() -> [GeoBounds] {
        asked
    }

    /// The vehicles each request asked for, in order.
    func vehiclesAsked() -> [ScooterVehicleChoice] {
        askedVehicles
    }

    func snapshot() -> (
        calls: Int,
        cancellations: Int,
        lastZoom: Int?,
        lastMinimumRange: Int?
    ) {
        (calls, cancellations, lastZoom, lastMinimumRange)
    }
}

extension ScooterMapModelTests {
    func testReturningToLoadedAreaDiscardsPendingOtherArea() async throws {
        let api = DelayedSecondAPI()
        let model = makeModel(api: api)
        let a = MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: 47.377, longitude: 8.542), span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01))
        let b = MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: 45.75, longitude: 4.85), span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01))
        model.updateViewport(a, zoom: 16)
        let aLoaded = await waitUntil { await api.callCount() == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(aLoaded)
        XCTAssertEqual(model.visibleCount, 1)
        model.updateViewport(b, zoom: 16)
        let bRequested = await waitUntil { await api.callCount() == 2 }
        XCTAssertTrue(bRequested)
        model.updateViewport(a, zoom: 16)
        try await Task.sleep(for: .milliseconds(650))
        XCTAssertEqual(model.viewport, GeoBounds(region: a))
        XCTAssertEqual(model.visibleCount, 1, "Returning to cached A must not let pending B erase A's scooter")
        XCTAssertEqual(model.mapScooters.first?.latitude, 47.377)
    }

    func testUnsolicitedNetworkCancellationClearsLoading() async throws {
        let api = CancelledAPI()
        let model = makeModel(api: api)
        model.refresh()
        // Waits for the request rather than a fixed time: a slow CI simulator
        // can take longer than that to come back to the main actor.
        let cleared = await waitUntil { await api.callCount() == 1 && !model.isLoading }
        XCTAssertTrue(cleared, "A cancelled URLSession request should clear loading and pending state")
        model.autoRefreshIfNeeded()
        let retried = await waitUntil { await api.callCount() == 2 && !model.isLoading }
        XCTAssertTrue(retried, "With nothing pending, the next automatic refresh asks again")
    }
}

private actor DelayedSecondAPI: ScooterAPIClient {
    private var calls = 0
    func callCount() -> Int { calls }
    func scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, vehicles: ScooterVehicleChoice) async throws -> ScooterResponse {
        calls += 1
        let second = calls == 2
        if second { try await Task.sleep(for: .milliseconds(500)) }
        return ScooterResponse(vehicles: [Scooter(provider: "lime", latitude: second ? 45.75 : 47.377, longitude: second ? 4.85 : 8.542, battery: 80, rangeMeters: nil, vehicleID: second ? "B" : "A", deepLink: nil, rentalURIs: nil, distanceMeters: nil)])
    }
}

private actor CancelledAPI: ScooterAPIClient {
    private var calls = 0
    func callCount() -> Int { calls }
    func scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, vehicles: ScooterVehicleChoice) async throws -> ScooterResponse {
        calls += 1
        throw CancellationError()
    }
}


/// Holds a request until the test releases it, optionally with a failure. Answers its response, which a test may change.
private actor HeldScooterAPI: ScooterAPIClient {
    private var response: ScooterResponse
    private var calls = 0
    private var holdsNextRequest = false
    private var held: CheckedContinuation<Void, Never>?
    private var heldFailure: ScooterAPIError?

    init(response: ScooterResponse) {
        self.response = response
    }

    var isHolding: Bool { held != nil }

    func callCount() -> Int { calls }

    func setResponse(_ response: ScooterResponse) {
        self.response = response
    }

    func holdNextRequest() {
        holdsNextRequest = true
    }

    func release(failing failure: ScooterAPIError? = nil) {
        heldFailure = failure
        held?.resume()
        held = nil
    }

    func scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, vehicles: ScooterVehicleChoice) async throws -> ScooterResponse {
        calls += 1
        if holdsNextRequest {
            holdsNextRequest = false
            await withCheckedContinuation { held = $0 }
            if let heldFailure {
                self.heldFailure = nil
                throw heldFailure
            }
        }
        return response
    }
}

private final class TestClock {
    var now = Date(timeIntervalSince1970: 1_790_000_000)

    func advance(_ seconds: TimeInterval) {
        now = now.addingTimeInterval(seconds)
    }
}

/// Ends the run once the main thread has run for `cpuSeconds` of its own time
/// from now on. A loop that never gives the main thread back can't let a test
/// fail by itself, so this ends it rather than leaving it to hang. It counts the
/// thread's CPU time, not the clock's: CI's runners stall for a minute or more
/// with no loop at all, and the main thread then runs for next to nothing. A
/// main thread stuck without running ends the run after `clockSeconds`.
private final class MainThreadWatchdog: @unchecked Sendable {
    private let timer = DispatchSource.makeTimerSource(queue: .global())

    @MainActor
    init(_ message: String, cpuSeconds: Double = 15, clockSeconds: Double = 300) {
        // The main thread's port, taken on it. pthread_mach_thread_np takes no
        // right on the port, so there is none to give back.
        let thread = pthread_mach_thread_np(pthread_self())
        let start = Self.cpuSeconds(of: thread)
        let deadline = DispatchTime.now() + clockSeconds
        // Not on the main actor, which the test holds: the handler runs on another thread.
        timer.setEventHandler { @Sendable in
            let spent = Self.cpuSeconds(of: thread) - start
            if spent > cpuSeconds {
                fatalError("\(message): the main thread ran for \(Int(spent)) s without giving the test back")
            }
            if DispatchTime.now() > deadline {
                fatalError("\(message): the main thread didn't give the test back in \(Int(clockSeconds)) s")
            }
        }
        timer.schedule(deadline: .now() + 0.25, repeating: 0.25)
        timer.resume()
    }

    func cancel() {
        timer.cancel()
    }

    private static func cpuSeconds(of thread: mach_port_t) -> Double {
        var info = thread_basic_info()
        var count = mach_msg_type_number_t(MemoryLayout<thread_basic_info>.size / MemoryLayout<integer_t>.size)
        let result = withUnsafeMutablePointer(to: &info) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
                thread_info(thread, thread_flavor_t(THREAD_BASIC_INFO), $0, &count)
            }
        }
        guard result == KERN_SUCCESS else { return 0 }
        func seconds(_ time: time_value_t) -> Double {
            Double(time.seconds) + Double(time.microseconds) / 1_000_000
        }
        return seconds(info.user_time) + seconds(info.system_time)
    }
}

private final class StubLocationManager: CLLocationManager {
    /// Tests change it to answer the permission prompt.
    var status: CLAuthorizationStatus

    init(status: CLAuthorizationStatus) {
        self.status = status
        super.init()
    }

    /// The fix Core Location keeps from before, as at a relaunch.
    var cachedLocation: CLLocation?

    /// Without Precise Location, the approximate one only.
    var accuracy = CLAccuracyAuthorization.fullAccuracy

    override var authorizationStatus: CLAuthorizationStatus { status }
    override var accuracyAuthorization: CLAccuracyAuthorization { accuracy }
    override var location: CLLocation? { cachedLocation }
    override func requestWhenInUseAuthorization() {}
    override func startUpdatingLocation() {}
    override func startUpdatingHeading() {}
    override func stopUpdatingHeading() {}
}

// Freshness, refresh and failures.
extension ScooterMapModelTests {
    func testFirstLoadFailureIsReportedWithItsReasonWhileTheDockWaits() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        await api.setFailure(.httpStatus(503))
        let model = makeModel(api: api)

        XCTAssertEqual(model.dock, .finding(chips: []))

        model.refresh()
        let failed = await waitUntil { await api.snapshot().calls == 1 && model.loadIssue != nil && !model.isLoading }

        XCTAssertTrue(failed)
        XCTAssertEqual(model.loadIssue, .firstLoadFailed(.unavailable))
        XCTAssertEqual(model.dock, .waiting)
        XCTAssertNil(model.lastUpdated)

        await api.setFailure(nil)
        model.retryLoad()
        let recovered = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue == nil && model.lastUpdated != nil }

        XCTAssertTrue(recovered)
        guard case .summary = model.dock else { return XCTFail("Expected the dock summary") }
    }

    func testFailedRefreshKeepsValidDataAndNamesTheTimeStillShown() async throws {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        let shownAt = try XCTUnwrap(model.lastUpdated)
        let revision = model.mapScootersRevision

        await api.setFailure(.offline)
        clock.advance(61)
        model.autoRefreshIfNeeded()
        let failed = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }

        XCTAssertTrue(failed)
        XCTAssertEqual(model.loadIssue, .refreshFailed(.offline, showing: shownAt))
        XCTAssertEqual(model.mapScooters.count, 1)
        XCTAssertEqual(model.mapScootersRevision, revision, "Markers stay exactly as they are")
        guard case let .summary(offline) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(offline.status(at: clock.now), .offline(showing: shownAt))
        XCTAssertEqual(offline.status(at: clock.now)?.isWarning, true)
        XCTAssertTrue(offline.showsTryAgain)
        XCTAssertEqual(offline.count, 1)

        await api.setFailure(.timedOut)
        model.retryLoad()
        let failedAgain = await waitUntil {
            await api.snapshot().calls == 3 && model.loadIssue == .refreshFailed(.timeout, showing: shownAt) && !model.isLoading
        }

        XCTAssertTrue(failedAgain)
        guard case let .summary(timedOut) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(timedOut.status(at: clock.now), .refreshFailed(showing: shownAt))

        await api.setFailure(nil)
        model.retryLoad()
        let recovered = await waitUntil { await api.snapshot().calls == 4 && model.loadIssue == nil && !model.isLoading }

        XCTAssertTrue(recovered)
        guard case let .summary(healthy) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertFalse(healthy.showsTryAgain)
        XCTAssertEqual(healthy.status(at: clock.now)?.isWarning, false)
    }

    func testWhileTheServerIsDownTheMapSaysSoCalmlyAndAsksAgainWhenTheWorkerSays() async throws {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        let shownAt = try XCTUnwrap(model.lastUpdated)
        XCTAssertNil(model.maintenanceNotice)

        // Nothing kept for this view: a 503 that says the server is down, with an announced return.
        let backAround = clock.now.addingTimeInterval(1_200)
        await api.setFailure(.serverDown(ScooterMaintenance(backAround: backAround, retryAfter: 30)))
        clock.advance(61)
        model.autoRefreshIfNeeded()
        let failed = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        XCTAssertEqual(model.loadIssue, .refreshFailed(.maintenance, showing: shownAt))
        XCTAssertEqual(model.mapScooters.count, 1, "The scooters shown stay")
        XCTAssertEqual(model.maintenanceNotice, [
            String(format: String(localized: "Scooter data is paused for a few minutes of maintenance. Showing scooters from %@."),
                   ScooterDockStatus.clockTime(shownAt)),
            String(format: String(localized: "Scheduled maintenance, back around %@."), ScooterDockStatus.clockTime(backAround))
        ].joined(separator: " "))
        // Once the announced time has passed, however long it lingers, it says it is running late and names no time gone.
        for now in [backAround, backAround.addingTimeInterval(60), backAround.addingTimeInterval(3 * 3_600)] {
            XCTAssertEqual(model.maintenanceNotice(at: now), [
                String(format: String(localized: "Scooter data is paused for a few minutes of maintenance. Showing scooters from %@."),
                       ScooterDockStatus.clockTime(shownAt)),
                String(localized: "Scheduled maintenance is taking longer than planned.")
            ].joined(separator: " "))
        }
        XCTAssertEqual(model.maintenanceNotice(at: backAround.addingTimeInterval(-1)), model.maintenanceNotice)
        // Delayed, with no warning and no Try again.
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.status(at: clock.now), .delayed(showing: shownAt))
        XCTAssertFalse(summary.showsTryAgain)
        XCTAssertEqual(model.cardStatus, .delayed(showing: shownAt))

        // Asked again after the thirty seconds the Worker said, not the usual ten.
        clock.advance(29)
        model.autoRefreshIfNeeded()
        try await Task.sleep(for: .milliseconds(100))
        let notYet = await api.snapshot().calls
        XCTAssertEqual(notYet, 2)
        clock.advance(1)
        model.autoRefreshIfNeeded()
        let askedAgain = await waitUntil { await api.snapshot().calls == 3 && !model.isLoading }
        XCTAssertTrue(askedAgain)

        // Scooters the Worker kept, still down: shown, and the notice stays.
        var kept = timedResponse(generatedAt: clock.now.addingTimeInterval(-600), expiresIn: 300)
        kept.maintenance = ScooterMaintenance(retryAfter: 30)
        await api.setResponse(kept)
        await api.setFailure(nil)
        clock.advance(30)
        model.autoRefreshIfNeeded()
        let keptShown = await waitUntil { await api.snapshot().calls == 4 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(keptShown)
        XCTAssertEqual(model.maintenance, ScooterMaintenance(retryAfter: 30))
        XCTAssertEqual(model.maintenanceNotice, String(
            format: String(localized: "Scooter data is paused for a few minutes of maintenance. Showing scooters from %@."),
            ScooterDockStatus.clockTime(try XCTUnwrap(model.lastUpdated))
        ))
        clock.advance(29)
        model.autoRefreshIfNeeded()
        try await Task.sleep(for: .milliseconds(100))
        let stillFour = await api.snapshot().calls
        XCTAssertEqual(stillFour, 4)

        // The server is back: the notice goes by itself.
        await api.setResponse(timedResponse(generatedAt: clock.now, expiresIn: 300))
        clock.advance(1)
        model.autoRefreshIfNeeded()
        let back = await waitUntil { await api.snapshot().calls == 5 && model.maintenance == nil && !model.isLoading }
        XCTAssertTrue(back)
        XCTAssertNil(model.maintenanceNotice)
        XCTAssertNil(model.loadIssue)
    }

    func testAFirstLoadWhileTheServerIsDownWaitsCalmly() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        await api.setFailure(.serverDown(ScooterMaintenance(retryAfter: 30)))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let failed = await waitUntil { await api.snapshot().calls == 1 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        XCTAssertEqual(model.loadIssue, .firstLoadFailed(.maintenance))
        XCTAssertEqual(model.maintenanceNotice, ScooterLoadFailure.maintenance.message)
        XCTAssertEqual(model.dock, .waiting)

        // Kept scooters that expired and a refresh that failed: cleared, and still no out-of-date card.
        await api.setFailure(nil)
        model.becameInactive()
        clock.advance(1)
        model.becameActive()
        XCTAssertFalse(model.isLoading)
        model.becameInactive()
        clock.advance(29)
        model.becameActive()
        let loaded = await waitUntil { await api.snapshot().calls == 2 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        await api.setFailure(.serverDown(ScooterMaintenance()))
        clock.advance(301)
        model.autoRefreshIfNeeded()
        let expired = await waitUntil { await api.snapshot().calls == 3 && model.mapScooters.isEmpty && !model.isLoading }
        XCTAssertTrue(expired)
        XCTAssertEqual(model.dock, .waiting)
        XCTAssertEqual(model.maintenanceNotice, ScooterLoadFailure.maintenance.message)
    }

    func testFailedRefreshKeepsScootersForFifteenMinutesAtMost() async {
        let clock = TestClock()
        let generatedAt = clock.now
        // Even an overly generous server expiry is capped at fifteen minutes.
        let api = StubScooterAPI(response: timedResponse(generatedAt: generatedAt, expiresIn: 3_600))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        await api.setFailure(.httpStatus(503))
        clock.advance(480)
        model.autoRefreshIfNeeded()
        let failed = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        XCTAssertEqual(model.loadIssue, .refreshFailed(.unavailable, showing: generatedAt))
        XCTAssertEqual(model.mapScooters.count, 1)

        clock.advance(420)
        model.autoRefreshIfNeeded()
        let expired = await waitUntil {
            await api.snapshot().calls == 3
                && model.loadIssue == .outOfDate(.unavailable, lastUpdate: generatedAt) && !model.isLoading
        }
        XCTAssertTrue(expired)
        XCTAssertTrue(model.mapScooters.isEmpty)
    }

    func testExpiredDataIsClearedOnlyWhenTheRefreshThatFollowsFails() async throws {
        let clock = TestClock()
        let generatedAt = clock.now
        let api = StubScooterAPI(response: timedResponse(generatedAt: generatedAt, expiresIn: 60))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        model.selectScooter(try XCTUnwrap(model.mapScooters.first?.id))

        // Passing the expiry clears nothing by itself.
        clock.advance(61)
        XCTAssertEqual(model.mapScooters.count, 1)
        XCTAssertNotNil(model.selectedScooter)
        XCTAssertNil(model.loadIssue)

        await api.setFailure(.timedOut)
        model.autoRefreshIfNeeded()
        let expired = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }

        XCTAssertTrue(expired)
        XCTAssertEqual(model.loadIssue, .outOfDate(.timeout, lastUpdate: generatedAt))
        XCTAssertTrue(model.mapScooters.isEmpty)
        XCTAssertNil(model.selectedScooterID)
        XCTAssertEqual(model.lastUpdated, generatedAt)
        XCTAssertEqual(model.dock, .outOfDate(.timeout, lastUpdate: generatedAt))

        // The reason follows the latest attempt; the last update does not move.
        await api.setFailure(.offline)
        model.retryLoad()
        let stillOutOfDate = await waitUntil {
            await api.snapshot().calls == 3 && model.loadIssue == .outOfDate(.offline, lastUpdate: generatedAt) && !model.isLoading
        }
        XCTAssertTrue(stillOutOfDate)

        await api.setFailure(nil)
        model.retryLoad()
        let recovered = await waitUntil { await api.snapshot().calls == 4 && model.loadIssue == nil && !model.isLoading }

        XCTAssertTrue(recovered)
        XCTAssertEqual(model.mapScooters.count, 1)
        guard case .summary = model.dock else { return XCTFail("Expected the dock summary") }
    }

    func testResponseIsNeverAnErrorBecauseOfItsOwnTimestamps() async {
        let clock = TestClock()
        // Observed six minutes ago, so it arrives already past its own expiry.
        let api = StubScooterAPI(response: timedResponse(
            generatedAt: clock.now.addingTimeInterval(-360),
            expiresIn: 300
        ))
        let model = makeModel(api: api, clock: clock)

        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }

        XCTAssertTrue(loaded)
        XCTAssertNil(model.loadIssue)
        XCTAssertEqual(model.mapScooters.count, 1)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.status(at: clock.now), .updatedMinutesAgo(6))

        // The next attempt follows as soon as the gap between attempts allows.
        clock.advance(9)
        model.autoRefreshIfNeeded()
        await settle()
        var calls = await api.snapshot().calls
        XCTAssertEqual(calls, 1)

        clock.advance(1)
        model.autoRefreshIfNeeded()
        let refreshed = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }

        XCTAssertTrue(refreshed)
        calls = await api.snapshot().calls
        XCTAssertEqual(calls, 2)
        XCTAssertNil(model.loadIssue)
        XCTAssertEqual(model.mapScooters.count, 1)
    }

    func testAutomaticRefreshWaitsForTheIntervalOrTheApproachingExpiry() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        clock.advance(59)
        model.autoRefreshIfNeeded()
        await settle()
        var calls = await api.snapshot().calls
        XCTAssertEqual(calls, 1)

        clock.advance(1)
        model.autoRefreshIfNeeded()
        let refreshedAfterInterval = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(refreshedAfterInterval)

        // Data that expires sooner is refreshed five seconds before it does.
        await api.setResponse(timedResponse(generatedAt: clock.now, expiresIn: 40))
        model.refresh()
        let reloaded = await waitUntil { await api.snapshot().calls == 3 && !model.isLoading }
        XCTAssertTrue(reloaded)

        clock.advance(34)
        model.autoRefreshIfNeeded()
        await settle()
        calls = await api.snapshot().calls
        XCTAssertEqual(calls, 3)

        clock.advance(1)
        model.autoRefreshIfNeeded()
        let refreshedBeforeExpiry = await waitUntil { await api.snapshot().calls == 4 && !model.isLoading }
        XCTAssertTrue(refreshedBeforeExpiry)
    }

    func testAutomaticRetriesKeepTenSecondsBetweenAttempts() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        await api.setFailure(.httpStatus(503))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let failed = await waitUntil { await api.snapshot().calls == 1 && model.loadIssue == .firstLoadFailed(.unavailable) && !model.isLoading }
        XCTAssertTrue(failed)

        clock.advance(9)
        model.autoRefreshIfNeeded()
        await settle()
        let calls = await api.snapshot().calls
        XCTAssertEqual(calls, 1)

        clock.advance(1)
        model.autoRefreshIfNeeded()
        let retried = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(retried)
    }

    /// A 429 asks for a minute: the map asked again every ten seconds and at every move, so the minute went on being
    /// refused.
    func testARefusalIsWaitedOutByTheMapItselfAndAsItMoves() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        await api.setFailure(.refused(retryAfter: 60))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let refused = await waitUntil { await api.snapshot().calls == 1 && model.loadIssue == .firstLoadFailed(.busy) && !model.isLoading }
        XCTAssertTrue(refused)

        clock.advance(59)
        model.autoRefreshIfNeeded()
        await settle()
        var calls = await api.snapshot().calls
        XCTAssertEqual(calls, 1, "Not by itself")
        clock.advance(1)
        model.autoRefreshIfNeeded()
        let askedAgain = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(askedAgain)

        // Refused again, and moved: nothing is asked for in the new view.
        model.updateViewport(zurichRegion, zoom: 16)
        try? await Task.sleep(for: .milliseconds(400))
        calls = await api.snapshot().calls
        XCTAssertEqual(calls, 2, "Nor as the map moves")

        // The rider's own ask is made at once.
        await api.setFailure(nil)
        model.retryLoad()
        let answered = await waitUntil { await api.snapshot().calls == 3 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(answered)
    }

    func testTheViewTheMapMovedToIsAskedForOnceTheRefusalIsOver() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        await api.setFailure(.refused(retryAfter: 1))
        let model = ScooterMapModel(
            api: api,
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            refreshPolicy: ScooterRefreshPolicy(minimumAttemptGap: 0.05)
        )
        model.refresh()
        let refused = await waitUntil { await api.snapshot().calls == 1 && model.loadIssue == .firstLoadFailed(.busy) }
        XCTAssertTrue(refused)
        await api.setFailure(nil)
        model.updateViewport(zurichRegion, zoom: 16)
        try? await Task.sleep(for: .milliseconds(400))
        let held = await api.snapshot().calls
        XCTAssertEqual(held, 1)
        let answered = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(answered)
        let asked = await api.askedBounds()
        XCTAssertEqual(asked.last?.contains(latitude: 47.3769, longitude: 8.5417), true)
    }

    func testReturningToTheForegroundRefreshesAtOnceWhenARefreshIsDue() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        // Nothing refreshes while the app is in the background.
        model.becameInactive()
        clock.advance(61)
        model.autoRefreshIfNeeded()
        await settle()
        let calls = await api.snapshot().calls
        XCTAssertEqual(calls, 1)

        await api.setFailure(.offline)
        model.becameActive()
        let refreshedOnReturn = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }

        XCTAssertTrue(refreshedOnReturn)
        XCTAssertEqual(model.mapScooters.count, 1, "The old data stays until it has expired")

        // A return to the foreground does not wait for the gap between attempts.
        model.becameInactive()
        clock.advance(2)
        model.becameActive()
        let retriedOnReturn = await waitUntil { await api.snapshot().calls == 3 && !model.isLoading }
        XCTAssertTrue(retriedOnReturn)

        // Nothing is due right after a successful load.
        await api.setFailure(nil)
        model.retryLoad()
        let recovered = await waitUntil { await api.snapshot().calls == 4 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(recovered)
        model.becameInactive()
        clock.advance(30)
        model.becameActive()
        await settle()
        let callsAfterEarlyReturn = await api.snapshot().calls
        XCTAssertEqual(callsAfterEarlyReturn, 4)
    }

    private var bernRegion: MKCoordinateRegion {
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 46.948, longitude: 7.4474),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        )
    }

    /// Zürich loaded, then a move to Bern three seconds later whose load fails.
    private func bernFailed(
        _ api: StubScooterAPI,
        clock: TestClock,
        failure: ScooterAPIError = .offline
    ) async -> ScooterMapModel {
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        clock.advance(3)
        await api.setFailure(failure)
        model.updateViewport(bernRegion, zoom: 16)
        let failed = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        return model
    }

    /// The view before it had been loaded three seconds earlier: its refresh a minute later was all the map waited for.
    func testAViewThatFailedIsAskedForAgainAfterTheGapNotWithTheRefreshOfTheOneBefore() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = await bernFailed(api, clock: clock)

        clock.advance(9)
        model.autoRefreshIfNeeded()
        await settle()
        let early = await api.snapshot().calls
        XCTAssertEqual(early, 2)
        await api.setFailure(nil)
        clock.advance(1)
        model.autoRefreshIfNeeded()
        let loaded = await waitUntil { await api.snapshot().calls == 3 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(loaded)
        let asked = await api.askedBounds()
        XCTAssertEqual(asked.last?.contains(latitude: 46.948, longitude: 7.4474), true)

        // Loaded, its own refresh is a minute away again.
        clock.advance(55)
        model.autoRefreshIfNeeded()
        await settle()
        let calls = await api.snapshot().calls
        XCTAssertEqual(calls, 3)
    }

    func testReturningToTheAppAsksAtOnceForTheViewThatFailed() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = await bernFailed(api, clock: clock)

        model.becameInactive()
        clock.advance(30)
        model.autoRefreshIfNeeded()
        await settle()
        let away = await api.snapshot().calls
        XCTAssertEqual(away, 2, "Nothing is asked for meanwhile")
        await api.setFailure(nil)
        model.becameActive()
        let loaded = await waitUntil { await api.snapshot().calls == 3 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(loaded)
    }

    func testOnlineAgainWhatFailedIsAskedForAtOnce() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = await bernFailed(api, clock: clock)

        clock.advance(1)
        await api.setFailure(nil)
        model.networkCameBack()
        let loaded = await waitUntil { await api.snapshot().calls == 3 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(loaded)

        // With nothing failed, another network asks for nothing.
        clock.advance(20)
        model.networkCameBack()
        await settle()
        let calls = await api.snapshot().calls
        XCTAssertEqual(calls, 3)
    }

    /// A phone leaving a Wi-Fi changes its network several times in a few seconds: one request, then the usual gap.
    func testANetworkThatComesAndGoesIsAnsweredWithOneRequestAGap() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = await bernFailed(api, clock: clock)

        for _ in 0 ..< 9 {
            model.networkCameBack()
            await settle()
            clock.advance(1)
            model.autoRefreshIfNeeded()
        }
        await settle()
        var calls = await api.snapshot().calls
        XCTAssertEqual(calls, 3, "One in nine seconds")
        clock.advance(1)
        model.autoRefreshIfNeeded()
        let again = await waitUntil { await api.snapshot().calls == 4 && !model.isLoading }
        XCTAssertTrue(again, "Then the gap's")

        // In the background it asks for nothing: the return does.
        model.becameInactive()
        clock.advance(20)
        model.networkCameBack()
        await settle()
        calls = await api.snapshot().calls
        XCTAssertEqual(calls, 4)
    }

    func testARequestSentBeforeTheNetworkChangedIsAskedForAgainAtOnceIfItFails() async {
        let clock = TestClock()
        let api = HeldScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        await api.holdNextRequest()
        model.refresh()
        let sent = await waitUntil { await api.isHolding }
        XCTAssertTrue(sent)
        model.networkCameBack()
        await settle()
        var calls = await api.callCount()
        XCTAssertEqual(calls, 1, "It may still be answered")

        await api.release(failing: .offline)
        let failed = await waitUntil { model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        await api.holdNextRequest()
        clock.advance(0.5)
        model.autoRefreshIfNeeded()
        let sentAgain = await waitUntil { await api.isHolding }
        XCTAssertTrue(sentAgain)

        // The second was sent on the new network: failed too, it waits the gap out.
        await api.release(failing: .offline)
        let failedAgain = await waitUntil { await !api.isHolding && !model.isLoading }
        XCTAssertTrue(failedAgain)
        clock.advance(9)
        model.autoRefreshIfNeeded()
        await settle()
        calls = await api.callCount()
        XCTAssertEqual(calls, 2)
        clock.advance(1)
        model.autoRefreshIfNeeded()
        let loaded = await waitUntil { await api.callCount() == 3 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(loaded)
    }

    func testARequestSentBeforeTheAppWasLeftIsAskedForAgainAtOnceIfItFailsOnTheReturn() async {
        let clock = TestClock()
        let api = HeldScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        await api.holdNextRequest()
        model.refresh()
        let sent = await waitUntil { await api.isHolding }
        XCTAssertTrue(sent)
        model.becameInactive()
        clock.advance(30)
        model.becameActive()

        await api.release(failing: .offline)
        let failed = await waitUntil { model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        await api.holdNextRequest()
        clock.advance(0.5)
        model.autoRefreshIfNeeded()
        let sentAgain = await waitUntil { await api.isHolding }
        XCTAssertTrue(sentAgain)
    }

    func testAnotherNetworkDoesNotCutShortTheWaitTheServerAskedFor() async {
        for failure in [ScooterAPIError.refused(retryAfter: 60), .serverDown(ScooterMaintenance(retryAfter: 60))] {
            let clock = TestClock()
            let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
            let model = await bernFailed(api, clock: clock, failure: failure)
            clock.advance(30)
            model.networkCameBack()
            await settle()
            let held = await api.snapshot().calls
            XCTAssertEqual(held, 2, "\(failure)")
            clock.advance(31)
            model.autoRefreshIfNeeded()
            let asked = await waitUntil { await api.snapshot().calls == 3 && !model.isLoading }
            XCTAssertTrue(asked, "\(failure)")
        }
    }

    func testAutomaticRefreshPausesHalfAnHourAfterTheLastTouchUntilTheNext() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        // A refresh a minute while someone was there in the last half hour.
        for minute in 1...29 {
            clock.advance(60)
            await api.setResponse(timedResponse(generatedAt: clock.now, expiresIn: 300))
            model.autoRefreshIfNeeded()
            let refreshed = await waitUntil { await api.snapshot().calls == minute + 1 && !model.isLoading }
            XCTAssertTrue(refreshed)
        }
        XCTAssertFalse(model.isPausedForIdle)

        // Half an hour after the last touch the map stops asking, however long it stays open.
        clock.advance(60)
        model.autoRefreshIfNeeded()
        await settle()
        XCTAssertTrue(model.isPausedForIdle)
        clock.advance(3 * 3600)
        model.autoRefreshIfNeeded()
        await settle()
        var calls = await api.snapshot().calls
        XCTAssertEqual(calls, 30)

        // The next touch refreshes at once, and the minute's refresh starts again.
        await api.setResponse(timedResponse(generatedAt: clock.now, expiresIn: 300))
        model.noteInteraction()
        XCTAssertFalse(model.isPausedForIdle)
        let refreshedOnTouch = await waitUntil { await api.snapshot().calls == 31 && !model.isLoading }
        XCTAssertTrue(refreshedOnTouch)
        clock.advance(60)
        await api.setResponse(timedResponse(generatedAt: clock.now, expiresIn: 300))
        model.autoRefreshIfNeeded()
        let refreshedAfterTouch = await waitUntil { await api.snapshot().calls == 32 && !model.isLoading }
        XCTAssertTrue(refreshedAfterTouch)

        // A touch while the map refreshes itself asks for nothing more.
        model.noteInteraction()
        await settle()
        calls = await api.snapshot().calls
        XCTAssertEqual(calls, 32)
    }

    func testReturningToTheAppEndsThePause() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        clock.advance(31 * 60)
        model.autoRefreshIfNeeded()
        await settle()
        XCTAssertTrue(model.isPausedForIdle)

        model.becameInactive()
        clock.advance(3600)
        model.becameActive()
        XCTAssertFalse(model.isPausedForIdle)
        let refreshedOnReturn = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(refreshedOnReturn)
    }

    func testExpiryWaitsForTheRequestInFlightBeforeAnythingIsCleared() async {
        let clock = TestClock()
        let generatedAt = clock.now
        let api = HeldScooterAPI(response: timedResponse(generatedAt: generatedAt, expiresIn: 60))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.callCount() == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        await api.holdNextRequest()
        clock.advance(56)
        model.autoRefreshIfNeeded()
        let inFlight = await waitUntil { await api.isHolding }
        XCTAssertTrue(inFlight)

        // The data expires while that request is still out: no second request, nothing cleared.
        clock.advance(5)
        model.autoRefreshIfNeeded()
        await settle()
        let calls = await api.callCount()
        XCTAssertEqual(calls, 2)
        XCTAssertEqual(model.mapScooters.count, 1)
        XCTAssertNil(model.loadIssue)

        await api.release(failing: .offline)
        let cleared = await waitUntil { await api.callCount() == 2 && model.loadIssue != nil && !model.isLoading }

        XCTAssertTrue(cleared)
        XCTAssertEqual(model.loadIssue, .outOfDate(.offline, lastUpdate: generatedAt))
        XCTAssertTrue(model.mapScooters.isEmpty)
    }

    func testModelRetriesByItselfWhileActiveAndWaitsWhileInTheBackground() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [scooter(id: "one", provider: "lime")]))
        await api.setFailure(.timedOut)
        let model = ScooterMapModel(
            api: api,
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            refreshPolicy: ScooterRefreshPolicy(minimumAttemptGap: 0.05)
        )

        // Nothing nudges the model: it keeps trying on its own.
        model.refresh()
        let retried = await waitUntil { await api.snapshot().calls >= 3 }
        XCTAssertTrue(retried)
        XCTAssertEqual(model.loadIssue, .firstLoadFailed(.timeout))

        // In the background it stops.
        model.becameInactive()
        await settle()
        let callsInBackground = await api.snapshot().calls
        try? await Task.sleep(for: .milliseconds(200))
        let callsLater = await api.snapshot().calls
        XCTAssertEqual(callsLater, callsInBackground)

        // Back in the foreground it tries at once, and a success ends the retries.
        await api.setFailure(nil)
        model.becameActive()
        let recovered = await waitUntil {
            await api.snapshot().calls == callsLater + 1
                && model.loadIssue == nil && model.lastUpdated != nil && !model.isLoading
        }
        XCTAssertTrue(recovered)
        XCTAssertEqual(model.mapScooters.count, 1)
        let callsAfterRecovery = await api.snapshot().calls
        XCTAssertEqual(callsAfterRecovery, callsLater + 1)
        try? await Task.sleep(for: .milliseconds(200))
        let callsAtRest = await api.snapshot().calls
        XCTAssertEqual(callsAtRest, callsAfterRecovery)
    }

    func testParkingExpiresOnItsOwnScheduleWhileScootersStay() async {
        let clock = TestClock()
        let bay = ScooterParking(id: "bay", provider: "lime", name: "Bay",
            latitude: 47.3769, longitude: 8.5417, mandatory: true)
        let api = StubScooterAPI(response: timedResponse(
            generatedAt: clock.now, expiresIn: 60, parking: [bay], parkingExpiresIn: 120
        ))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        model.selectParking(bay.id)
        XCTAssertEqual(model.selectedParking, bay)

        clock.advance(119)
        model.expireParkingIfNeeded()
        XCTAssertEqual(model.parking, [bay])
        XCTAssertEqual(model.mapScooters.count, 1)

        clock.advance(2)
        model.expireParkingIfNeeded()
        XCTAssertTrue(model.parking.isEmpty)
        XCTAssertNil(model.selectedParkingID)
        XCTAssertEqual(model.mapScooters.count, 1)
        XCTAssertNil(model.loadIssue)
    }

    func testAPhoneClockTwentyMinutesFastNeitherExpiresNorAgesFreshData() async {
        await assertServerTimesFollowTheServersClock(clockOffset: 1_200)
    }

    func testAPhoneClockTwentyMinutesSlowStillExpiresDataWhenTheServerSays() async {
        await assertServerTimesFollowTheServersClock(clockOffset: -1_200)
    }

    /// The phone's clock is `clockOffset` ahead of the server's. By the
    /// server's clock the response was just generated, its scooters expire in
    /// ten minutes and its bays in three, and that is what the phone keeps to.
    private func assertServerTimesFollowTheServersClock(clockOffset: TimeInterval) async {
        let clock = TestClock()
        let receivedAt = clock.now
        let bay = ScooterParking(id: "bay", provider: "lime", name: "Bay",
            latitude: 47.3769, longitude: 8.5417, mandatory: true)
        let api = StubScooterAPI(response: timedResponse(
            generatedAt: receivedAt.addingTimeInterval(-clockOffset), expiresIn: 600,
            parking: [bay], parkingExpiresIn: 180, clockOffset: clockOffset
        ))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(zurichRegion, zoom: 16)
        // At once, instead of the map's fetch, which first waits 180 ms of real time.
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        // Just generated: the bays stay and the dock reads Live.
        XCTAssertEqual(model.parking, [bay])
        XCTAssertEqual(model.lastUpdated, receivedAt)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.status(at: clock.now), .live)

        // The next request waits for the server's minute, not the ten seconds between retries.
        clock.advance(59)
        model.autoRefreshIfNeeded()
        await settle()
        let calls = await api.snapshot().calls
        XCTAssertEqual(calls, 1)
        clock.advance(1)
        model.autoRefreshIfNeeded()
        let refreshed = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(refreshed)

        // A failed refresh keeps the scooters while the server still has them fresh.
        await api.setFailure(.offline)
        clock.advance(60)
        model.autoRefreshIfNeeded()
        let failed = await waitUntil { await api.snapshot().calls == 3 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        XCTAssertEqual(model.loadIssue, .refreshFailed(.offline, showing: receivedAt))
        XCTAssertEqual(model.mapScooters.count, 1)

        // The bays go when the server said they would.
        clock.advance(59)
        model.expireParkingIfNeeded()
        XCTAssertEqual(model.parking, [bay])
        clock.advance(2)
        model.expireParkingIfNeeded()
        XCTAssertTrue(model.parking.isEmpty)

        // So do the scooters, once a refresh after their expiry fails as well.
        clock.advance(420)
        model.autoRefreshIfNeeded()
        let expired = await waitUntil {
            await api.snapshot().calls == 4
                && model.loadIssue == .outOfDate(.offline, lastUpdate: receivedAt) && !model.isLoading
        }
        XCTAssertTrue(expired)
        XCTAssertTrue(model.mapScooters.isEmpty)
    }
}

// Provider health and the dock.
extension ScooterMapModelTests {
    func testSkiensWinterNoticeGivesWayWhenRydeBringsItsScootersBackInMarch() async throws {
        let clock = TestClock()
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2027-03-20T12:00:00Z"))
        let formatter = ISO8601DateFormatter()
        func response(_ vehicles: [Scooter]) -> ScooterResponse {
            ScooterResponse(vehicles: vehicles, meta: ScooterResponseMetadata(
                partial: false, failedSources: [], generatedAt: formatter.string(from: clock.now),
                refreshAfterSeconds: 60, expiresAt: formatter.string(from: clock.now.addingTimeInterval(300))
            ))
        }
        let api = StubScooterAPI(response: response([]))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 59.2075, longitude: 9.6107),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        ), zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        // Still in its pause, with nothing in view: since 15 December, until the streets are clear.
        let season = ScooterSeasonalPause.Active(city: "Skien", back: .clear(from: "12-15"))
        XCTAssertEqual(model.dockNotices, [.season(season)])

        // Ryde's scooters are back, even with Ryde filtered out: the notice gives way.
        await api.setResponse(response([scooter(id: "ryde", provider: "ryde", latitude: 59.2075, longitude: 9.6107)]))
        model.refresh()
        let back = await waitUntil { await api.snapshot().calls == 2 && !model.mapScooters.isEmpty && !model.isLoading }
        XCTAssertTrue(back)
        XCTAssertEqual(model.dockNotices, [])
        model.toggle(provider: .ryde)
        XCTAssertEqual(model.visibleCount, 0)
        XCTAssertEqual(model.dockNotices, [])
    }

    /// Kiruna's scooters are away from 11 November until its streets are clear.
    private func kirunaInJanuary(_ vehicles: [Scooter]) async throws -> (ScooterMapModel, StubScooterAPI) {
        let clock = TestClock()
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2027-01-20T12:00:00Z"))
        let formatter = ISO8601DateFormatter()
        let api = StubScooterAPI(response: ScooterResponse(vehicles: vehicles, meta: ScooterResponseMetadata(
            partial: false, failedSources: [], generatedAt: formatter.string(from: clock.now),
            refreshAfterSeconds: 60, expiresAt: formatter.string(from: clock.now.addingTimeInterval(300))
        )))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 67.8496, longitude: 20.3063),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        ), zoom: 13)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        return (model, api)
    }

    /// With a minimum range the server leaves the scooters under it out, so an empty answer could be the filter's doing:
    /// the dock said "No scooters match your filters" in a town whose scooters are all away until spring.
    func testARangeMinimumIsNotBlamedWhereTheScootersAreAwayForTheSeason() async throws {
        let (model, api) = try await kirunaInJanuary([])
        let season = ScooterSeasonalPause.Active(city: "Kiruna", back: .clear(from: "11-11"))
        XCTAssertEqual(model.dockNotices, [.season(season)])
        model.setMinimumRange(5_000)
        let filtered = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(filtered)
        XCTAssertGreaterThan(model.minimumRange, 0)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the summary, got \(model.dock)") }
        XCTAssertEqual(summary.count, 0)
        XCTAssertEqual(summary.notices, [.season(season)])
    }

    /// The season of a town's bike shares, for a rider looking for bikes: the dock said "No bikes here right now".
    func testTheSeasonOfTheBikesIsToldWithBikesChosenWhileNoneIsInView() async throws {
        let clock = TestClock()
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2027-01-20T12:00:00Z"))
        let formatter = ISO8601DateFormatter()
        func response(_ vehicles: [Scooter]) -> ScooterResponse {
            ScooterResponse(vehicles: vehicles, meta: ScooterResponseMetadata(
                partial: false, failedSources: [], generatedAt: formatter.string(from: clock.now),
                refreshAfterSeconds: 60, expiresAt: formatter.string(from: clock.now.addingTimeInterval(300))
            ))
        }
        func model(at latitude: Double, _ longitude: Double, choosing choice: ScooterVehicleChoice,
                   showing vehicles: [Scooter] = []) async -> ScooterMapModel {
            let model = makeModel(api: StubScooterAPI(response: response(vehicles)), clock: clock)
            model.vehicleChoice = choice
            model.updateViewport(MKCoordinateRegion(
                center: CLLocationCoordinate2D(latitude: latitude, longitude: longitude),
                span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
            ), zoom: 16)
            let loaded = await waitUntil { model.lastUpdated != nil && !model.isLoading }
            XCTAssertTrue(loaded)
            return model
        }
        let vilnius = ScooterDockNotice.season(ScooterSeasonalPause.Active(city: "Vilnius", back: .month(4), bikes: true))
        let kladno = ScooterDockNotice.season(ScooterSeasonalPause.Active(city: "Kladno", back: .month(3), bikes: true))
        // Vilnius's bike share is closed until April. Its scooters run all winter: with them chosen too, nothing is said.
        var notices = await model(at: 54.68916, 25.2798, choosing: .bikes).dockNotices
        XCTAssertEqual(notices, [vilnius])
        notices = await model(at: 54.68916, 25.2798, choosing: .both).dockNotices
        XCTAssertEqual(notices, [])
        notices = await model(at: 54.68916, 25.2798, choosing: .scooters).dockNotices
        XCTAssertEqual(notices, [])
        // Any bike in view ends it.
        let bike = scooter(id: "bike", provider: "nextbike", latitude: 54.68916, longitude: 25.2798, kind: .bike)
        notices = await model(at: 54.68916, 25.2798, choosing: .bikes, showing: [bike]).dockNotices
        XCTAssertEqual(notices, [])
        // Kladno has bikes alone: with Both too.
        notices = await model(at: 50.1416, 14.0987, choosing: .both).dockNotices
        XCTAssertEqual(notices, [kladno])
        // Trondheim's scooters are away as well, and go first with Both.
        notices = await model(at: 63.4304, 10.3953, choosing: .both).dockNotices
        XCTAssertEqual(notices, [.season(ScooterSeasonalPause.Active(city: "Trondheim", back: .month(3)))])
        notices = await model(at: 63.4304, 10.3953, choosing: .bikes).dockNotices
        XCTAssertEqual(notices, [.season(ScooterSeasonalPause.Active(city: "Trondheim", back: .spring, bikes: true))])
    }

    /// Bikes in view, with Both, say nothing of the scooters: the season is still told beside them.
    func testTheSeasonIsToldBesideBikesInViewButNotBesideScooters() async throws {
        let season = ScooterSeasonalPause.Active(city: "Kiruna", back: .clear(from: "11-11"))
        let bike = scooter(id: "bike", provider: "hopp", latitude: 67.8496, longitude: 20.3063, kind: .ebike)
        let (model, api) = try await kirunaInJanuary([bike])
        model.chooseVehicles(.both)
        var answered = await waitUntil { model.visibleCount == 1 && !model.isLoading }
        XCTAssertTrue(answered)
        XCTAssertEqual(model.dockNotices, [.season(season)])

        await api.setResponse(ScooterResponse(
            vehicles: [bike, scooter(id: "scooter", provider: "hopp", latitude: 67.8497, longitude: 20.3063)],
            meta: ScooterResponseMetadata(partial: false, failedSources: [])
        ))
        model.refresh()
        answered = await waitUntil { model.visibleCount == 2 && !model.isLoading }
        XCTAssertTrue(answered)
        XCTAssertEqual(model.dockNotices, [])
    }

    func testATownWhooshClosedIsOffSeasonUntilItsScootersAreBackButNotAlmatyWhereJetRuns() async throws {
        let clock = TestClock()
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-10-28T09:00:00Z"))
        let formatter = ISO8601DateFormatter()
        func response(_ vehicles: [Scooter], seasonOver: Set<String>) -> ScooterResponse {
            ScooterResponse(vehicles: vehicles, meta: ScooterResponseMetadata(
                partial: false, failedSources: [], generatedAt: formatter.string(from: clock.now),
                refreshAfterSeconds: 60, expiresAt: formatter.string(from: clock.now.addingTimeInterval(300)),
                seasonOver: seasonOver
            ))
        }
        // Whoosh closed these three on 24 October 2026: the answers name its feed in each.
        let towns = [
            (city: "Astana", feed: "kazakhstan:whoosh_kz_nqz", center: CLLocationCoordinate2D(latitude: 51.143975, longitude: 71.43581)),
            (city: "Zapopan", feed: "mexico:whoosh_mx_zap", center: CLLocationCoordinate2D(latitude: 20.721331, longitude: -103.391882)),
            (city: "Almaty", feed: "kazakhstan:whoosh_kz_ala", center: CLLocationCoordinate2D(latitude: 43.298812, longitude: 76.939435)),
        ]
        for town in towns {
            let api = StubScooterAPI(response: response([], seasonOver: [town.feed]))
            let model = makeModel(api: api, clock: clock)
            model.updateViewport(MKCoordinateRegion(
                center: town.center, span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
            ), zoom: 16)
            let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
            XCTAssertTrue(loaded, town.city)
            guard town.city != "Almaty" else {
                // Jet runs there besides Whoosh.
                XCTAssertEqual(model.dockNotices, [], town.city)
                continue
            }
            XCTAssertEqual(model.dockNotices, [.season(ScooterSeasonalPause.Active(city: town.city, back: .seasonOver))], town.city)

            // A scooter in view, even filtered out: the notice gives way.
            let whoosh = scooter(id: "whoosh", provider: "whoosh", latitude: town.center.latitude, longitude: town.center.longitude)
            await api.setResponse(response([whoosh], seasonOver: [town.feed]))
            model.refresh()
            let back = await waitUntil { await api.snapshot().calls == 2 && !model.mapScooters.isEmpty && !model.isLoading }
            XCTAssertTrue(back, town.city)
            XCTAssertEqual(model.dockNotices, [], town.city)
            model.toggle(provider: .whoosh)
            XCTAssertEqual(model.visibleCount, 0, town.city)
            XCTAssertEqual(model.dockNotices, [], town.city)
        }
    }

    func testDownProvidersAreNamedOnlyWhereTheyOperateAndLeadTheChips() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [
                scooter(id: "voi", provider: "voi"),
                scooter(id: "lime-one", provider: "lime"),
                scooter(id: "lime-two", provider: "lime")
            ],
            meta: ScooterResponseMetadata(
                partial: true,
                failedSources: ["dott_zurich", "pony_fr_angers", "city-overview"]
            )
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(
            model.providerHealth,
            ScooterProviderHealth(downProviders: [.dott], hasUnknownFailures: true)
        )
        XCTAssertEqual(model.dockNotices, [.providersDown([.dott])])

        let chips = model.dockChips
        XCTAssertEqual(chips.prefix(3).map(\.provider), [.dott, .lime, .voi])
        XCTAssertEqual(chips.dropFirst(3).map(\.provider), [.bolt, .hopp, .publibike])
        XCTAssertEqual(chips.filter(\.isDown).map(\.provider), [.dott])
        XCTAssertEqual(chips[0].count, 0)
        XCTAssertFalse(chips[0].downLabel.isEmpty)
        XCTAssertEqual(chips[1].count, 2)

        // A chip that is down is never drawn as selected.
        model.showProviders([.dott, .lime])
        XCTAssertEqual(model.dockChips.filter(\.isSelected).map(\.provider), [.lime])
        XCTAssertEqual(model.dockChips.filter(\.isEnabled).map(\.provider), [.dott, .lime])

        // The filter sheet lists the same providers in catalogue order.
        XCTAssertEqual(model.filterProviders.map(\.provider), model.availableProviders)
        XCTAssertEqual(model.filterProviders.filter(\.isDown).map(\.provider), [.dott])
        XCTAssertEqual(model.filterProviders.filter(\.isEnabled).map(\.provider), [.dott, .lime])
    }

    /// Where one provider is the only one, the server answers its outage with an
    /// empty list and the failed feed, not with an error of its own.
    func testTheOnlyProviderOfACityBeingDownIsNamedInsteadOfBlamingScooters() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [],
            meta: ScooterResponseMetadata(partial: true, failedSources: ["france:dott_fr_lyon"])
        ))
        let model = makeModel(api: api)
        let lyon = MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 45.7578, longitude: 4.832),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        )
        model.updateViewport(lyon, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.availableProviders, [.dott])
        XCTAssertNil(model.loadIssue)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.count, 0)
        XCTAssertNil(summary.refreshFailure)
        XCTAssertEqual(summary.notices, [.providersDown([.dott])])
        XCTAssertEqual(summary.chips.map(\.provider), [.dott])
        XCTAssertEqual(summary.chips.map(\.isDown), [true])
        XCTAssertEqual(model.filterProviders.map(\.isDown), [true])
        // The notice alone explains the empty map: no "Live", and no hint to look elsewhere.
        XCTAssertTrue(summary.everyProviderDown)
        XCTAssertNil(summary.status())
        XCTAssertNil(summary.hint)
    }

    func testProviderWithAFailedFeedAndScootersInViewIsNotReportedAsDown() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "lime", provider: "lime", battery: 40)],
            meta: ScooterResponseMetadata(partial: true, failedSources: ["national:lime_winterthur"])
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])
        XCTAssertTrue(model.dockChips.allSatisfy { !$0.isDown })
        XCTAssertEqual(model.dockChips.first?.provider, .lime)

        // The rider's own filters hide Lime's scooter; they do not make Lime look down.
        model.setMinimumRange(5_000)
        model.showProviders([.voi])
        XCTAssertEqual(model.count(for: .lime), 0)
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])
        XCTAssertTrue(model.filterProviders.allSatisfy { !$0.isDown })
    }

    func testCityTotalsNameNoProviderAsDown() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [],
            clusters: [ScooterCluster(id: "city:ch:zurich", latitude: 47.38, longitude: 8.54,
                count: 100, providers: ["lime": 100], city: "Zürich")],
            meta: ScooterResponseMetadata(partial: true,
                failedSources: ["national:bird_zurich", "france:dott_fr_lyon", "city-overview"],
                mode: "clusters", zoom: 8, overview: true, refreshAfterSeconds: 3_600)
        ))
        let model = makeModel(api: api)

        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }

        XCTAssertTrue(loaded)
        // Bird operates in view and shows nothing, yet one failed city feed says little about a country.
        XCTAssertTrue(model.availableProviders.contains(.bird))
        XCTAssertEqual(model.count(for: .bird), 0)
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])
        XCTAssertTrue(model.dockChips.allSatisfy { !$0.isDown })
        XCTAssertTrue(model.filterProviders.allSatisfy { !$0.isDown })
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.notices, [])
    }

    func testProvidersAreNotReportedAsDownWhereTheDataHasNotLoadedYet() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "lime", provider: "lime")],
            meta: ScooterResponseMetadata(partial: true, failedSources: ["national:voi_zurich"])
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.providerHealth.downProviders, [.voi])

        // Bern is covered too, but what failed around Zürich says nothing about it.
        model.viewport = GeoBounds(south: 46.94, west: 7.43, north: 46.96, east: 7.46)
        XCTAssertTrue(model.availableProviders.contains(.voi))
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertTrue(model.dockChips.allSatisfy { !$0.isDown })
    }

    /// The notice and the dashed chip stayed away from each move of the map to its answer, and the dock changed height
    /// twice (loadingNearby on the website).
    func testAProviderThatIsDownStaysNamedWhileTheAnswerForAViewNearbyLoads() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "lime", provider: "lime")],
            meta: ScooterResponseMetadata(partial: true, failedSources: ["national:voi_zurich"])
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.providerHealth.downProviders, [.voi])

        // A little north, past what was loaded but touching the view it was loaded for.
        model.viewport = GeoBounds(south: 47.3789, west: 8.5367, north: 47.3889, east: 8.5467)
        XCTAssertEqual(model.providerHealth.downProviders, [.voi])
        XCTAssertEqual(model.dockChips.filter(\.isDown).map(\.provider), [.voi])
        // Lime had a scooter in the last view: it is not said to be down in this one before its answer.
        XCTAssertFalse(model.providerHealth.downProviders.contains(.lime))

        // Past that view, what failed around it says nothing.
        model.viewport = GeoBounds(south: 47.3989, west: 8.5367, north: 47.4089, east: 8.5467)
        XCTAssertEqual(model.providerHealth, .healthy)
    }

    func testNoProviderIsNamedAsDownWhereTheServerLeftOutScootersUnderTheMinimum() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [],
            clusters: [ScooterCluster(id: "13:4290:2868", latitude: 47.3769, longitude: 8.5417,
                count: 40, providers: ["lime": 40])],
            meta: ScooterResponseMetadata(partial: true,
                failedSources: ["national:dott_zurich", "city-overview"], mode: "clusters", zoom: 13)
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 13)
        var loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        // Clusters count every scooter: Dott has none here, so it is down.
        XCTAssertEqual(
            model.providerHealth,
            ScooterProviderHealth(downProviders: [.dott], hasUnknownFailures: true)
        )

        // With a minimum, the server leaves the scooters under it out of the clusters,
        // which can no longer tell an absent provider from one whose scooters go less far.
        model.setMinimumRange(5_000)
        loaded = await waitUntil {
            let snapshot = await api.snapshot()
            return snapshot.calls == 2 && !model.isLoading
        }
        XCTAssertTrue(loaded)
        let clustered = await api.snapshot()
        XCTAssertGreaterThan(model.minimumRange, 0)
        XCTAssertEqual(clustered.lastMinimumRange, model.minimumRange)
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])
        XCTAssertTrue(model.dockChips.allSatisfy { !$0.isDown })
        XCTAssertTrue(model.filterProviders.allSatisfy { !$0.isDown })

        // At street level the app applies the minimum itself, so it knows again.
        await api.setResponse(ScooterResponse(
            vehicles: [scooter(id: "lime", provider: "lime", battery: 40)],
            meta: ScooterResponseMetadata(partial: true, failedSources: ["national:dott_zurich"])
        ))
        model.updateViewport(zurichRegion, zoom: 16)
        loaded = await waitUntil {
            let snapshot = await api.snapshot()
            return snapshot.calls == 3 && !model.isLoading
        }
        XCTAssertTrue(loaded)
        let street = await api.snapshot()
        XCTAssertEqual(street.lastMinimumRange, 0)
        XCTAssertEqual(model.count(for: .lime), 0)
        XCTAssertEqual(model.providerHealth.downProviders, [.dott])
        XCTAssertEqual(model.dockChips.filter(\.isDown).map(\.provider), [.dott])
    }

    func testDockCountsScootersNearbyWhileTheOriginIsOnScreen() async throws {
        let origin = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        let model = await loadedModel(vehicles: [scooter(id: "one", provider: "lime")], origin: origin)
        let lastUpdated = try XCTUnwrap(model.lastUpdated)

        guard case let .summary(nearby) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(nearby.count, 1)
        XCTAssertEqual(nearby.countContext, .nearby)
        XCTAssertEqual(nearby.countLabel, String(localized: "scooter nearby"))
        XCTAssertEqual(nearby.status(at: lastUpdated.addingTimeInterval(30)), .live)
        XCTAssertNil(nearby.hint)
        XCTAssertFalse(nearby.showsTryAgain)

        // A chosen place takes over as the origin, and this one is off screen.
        model.focusOnAddress(MapDestination(
            title: "Berlin",
            point: GeoPoint(latitude: 52.52, longitude: 13.405)
        ))
        guard case let .summary(elsewhere) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(elsewhere.countContext, .onThisMap)
        XCTAssertEqual(elsewhere.countLabel, String(localized: "scooter on this map"))

        model.clearAddressSearch()
        guard case let .summary(nearbyAgain) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(nearbyAgain.countContext, .nearby)

        model.userLocation = nil
        guard case let .summary(withoutOrigin) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(withoutOrigin.countContext, .onThisMap)
    }

    func testCityTotalsShowTheirOwnStatusAndHint() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [],
            clusters: [ScooterCluster(id: "city:ch:zurich", latitude: 47.38, longitude: 8.54,
                count: 100, providers: ["lime": 80, "bird": 20], city: "Zürich")],
            meta: ScooterResponseMetadata(partial: false, failedSources: [],
                mode: "clusters", zoom: 8, overview: true, refreshAfterSeconds: 3_600)
        ))
        let model = makeModel(api: api)

        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }

        XCTAssertTrue(loaded)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.count, 100)
        XCTAssertEqual(summary.status(at: .distantFuture), .cityTotals)
        XCTAssertEqual(summary.hint, .tapCity)
        XCTAssertEqual(summary.chips.prefix(2).map(\.provider), [.lime, .bird])
    }

    func testDelayedCityTotalsSayTheyAreDelayed() async throws {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [],
            clusters: [ScooterCluster(id: "city:ch:zurich", latitude: 47.38, longitude: 8.54,
                count: 100, providers: ["lime": 100], city: "Zürich")],
            meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [],
                mode: "clusters", zoom: 8, overview: true, refreshAfterSeconds: 3_600)
        ))
        let model = makeModel(api: api)

        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }

        XCTAssertTrue(loaded)
        let lastUpdated = try XCTUnwrap(model.lastUpdated)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.status(at: .distantFuture), .delayed(showing: lastUpdated))
        XCTAssertEqual(summary.hint, .tapCity)
    }

    func testDelayedDataSaysWhichTimeItShows() async throws {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime")],
            meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [])
        ))
        let model = makeModel(api: api)

        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }

        XCTAssertTrue(loaded)
        let lastUpdated = try XCTUnwrap(model.lastUpdated)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.status(at: lastUpdated), .live)
        XCTAssertEqual(
            summary.status(at: lastUpdated.addingTimeInterval(ScooterDockStatus.delayedAfter)),
            .delayed(showing: lastUpdated)
        )
        XCTAssertFalse(summary.showsTryAgain)
    }

    func testOutsideCoverageOffersTheThreeClosestCities() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let model = makeModel(api: api)

        model.updateViewport(lungernRegion, zoom: 14)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }

        XCTAssertTrue(loaded)
        XCTAssertTrue(model.availableProviders.isEmpty)
        guard case let .outsideCoverage(cities) = model.dock else {
            return XCTFail("Expected the outside-coverage card")
        }
        XCTAssertEqual(cities.map(\.city.name), ["Bern", "Wädenswil", "Zürich"])
        XCTAssertEqual(cities.map { Int(($0.distanceMeters / 1_000).rounded()) }, [57, 64, 73])
        XCTAssertEqual(cities, model.closestCities)

        // A chip flies to the city and makes it the place, so walking times
        // start there and not at the place without scooter data.
        model.focusOnCity(cities[1].city)
        XCTAssertEqual(model.focusRequest?.point, cities[1].city.center)
        XCTAssertEqual(model.searchedDestination, cities[1].city.destination)
        XCTAssertEqual(model.recentPlace, cities[1].city.destination)
    }

    // Scooters chosen in a town of bikes alone, as Paris: the dock offers its bikes rather than the closest cities,
    // as the website's, and Show bikes shows them (docs/bikes-catalog-plan.md).
    func testATownOfBikesAloneOffersItsBikesWithScootersChosen() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let model = makeModel(api: api)

        model.updateViewport(parisRegion, zoom: 14)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }

        XCTAssertTrue(loaded)
        XCTAssertEqual(model.vehicleChoice, .scooters)
        XCTAssertTrue(model.availableProviders.isEmpty)
        XCTAssertTrue(model.bikesHere)
        guard case .bikesHere = model.dock else { return XCTFail("Expected the card of a town of bikes alone") }
        XCTAssertEqual(model.dockLine(at: Date()).title, "No scooters here, but bikes")

        model.chooseVehicles(.bikes)
        XCTAssertEqual(model.vehicleChoice, .bikes)
        XCTAssertFalse(model.bikesHere)
        // Lime's Paris, counted at its parking spots, is a bike area of its own since the bike stations (8ddbb72a),
        // and Vélib's docked bikes are Paris's since the held bike feeds came on the map (4080b5e5).
        XCTAssertEqual(model.availableProviders, [.dott, .lime, .voi, .velib])
        if case .bikesHere = model.dock { XCTFail("Bikes are shown") }
        if case .outsideCoverage = model.dock { XCTFail("Dott, Lime, Voi and Vélib' operate here") }

        // Where nothing is shared, the closest cities still.
        model.chooseVehicles(.scooters)
        model.updateViewport(lungernRegion, zoom: 14)
        XCTAssertFalse(model.bikesHere)
    }

    func testFiltersThatHideEverythingReportWhatIsHidden() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [
            scooter(id: "lime-low", provider: "lime", battery: 40),
            scooter(id: "lime-high", provider: "lime", battery: 90),
            scooter(id: "bird", provider: "bird", battery: 70)
        ]))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.showResultsTitle, ScooterFiltering.showResultsTitle(count: 3))

        model.showProviders([.voi])
        XCTAssertEqual(model.dock, .filtersHideEverything(ScooterFilterSummary(
            hiddenCount: 3, providers: [.voi]
        )))

        model.showProviders([.bird])
        // 8 km or 8 mi, in the units of the simulator's region: more than Bird's 70% of 10 km reach.
        model.setMinimumRange(ScooterRangeFilter.metres(steps: 8, unit: model.rangeUnit))
        guard case let .filtersHideEverything(summary) = model.dock else {
            return XCTFail("Expected the hidden-by-filters card")
        }
        XCTAssertEqual(summary, ScooterFilterSummary(hiddenCount: 3, providers: [.bird], minimumRange: model.minimumRange))
        XCTAssertEqual(summary.parts.count, 2)
        XCTAssertEqual(model.showResultsTitle, ScooterFiltering.showResultsTitle(count: 0))

        model.resetFilters()
        guard case let .summary(all) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(all.count, 3)
        XCTAssertNil(all.hint)

        // A list the server cut short cannot say how many scooters are here.
        await api.setResponse(ScooterResponse(
            vehicles: [scooter(id: "lime", provider: "lime")],
            meta: ScooterResponseMetadata(partial: false, failedSources: [], truncated: true, totalVehicles: 4_000)
        ))
        model.refresh()
        let reloaded = await waitUntil { await api.snapshot().calls == 2 && model.responseMetadata?.truncated == true && !model.isLoading }
        XCTAssertTrue(reloaded)
        model.showProviders([.voi])
        XCTAssertEqual(model.dock, .filtersHideEverything(ScooterFilterSummary(
            hiddenCount: nil, providers: [.voi]
        )))
    }

    func testClusteredMinimumCannotCountWhatItHides() async {
        let cluster = ScooterCluster(id: "12:1:1", latitude: 47.3769, longitude: 8.5417,
            count: 10, providers: ["lime": 10])
        let meta = ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters", zoom: 12)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [], clusters: [cluster], meta: meta))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 12)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.visibleCount, 10)

        // Only the provider filter is active, so every scooter here is known.
        model.showProviders([.voi])
        XCTAssertEqual(model.dock, .filtersHideEverything(ScooterFilterSummary(
            hiddenCount: 10, providers: [.voi]
        )))
        model.showAllProviders()

        await api.setResponse(ScooterResponse(vehicles: [], meta: meta))
        model.setMinimumRange(5_000)
        let filtered = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }

        XCTAssertTrue(filtered)
        let summary = ScooterFilterSummary(hiddenCount: nil, providers: [], minimumRange: model.minimumRange)
        XCTAssertEqual(model.dock, .filtersHideEverything(summary))
        XCTAssertEqual(summary.title, String(localized: "No scooters match your filters here"))
        XCTAssertEqual(summary.showAllTitle, String(localized: "Show all"))
    }

    /// Bikes whose answer is still refreshing, as a Lime group's first sweep for its e-bikes, are still being found:
    /// "No bikes here" waits for an answer that is not refreshing. Scooters keep their words.
    func testAnEmptyViewOfBikesIsStillFindingWhileItsAnswerIsRefreshing() async {
        let refreshing = ScooterResponseMetadata(partial: false, stale: true, failedSources: [], refreshing: true, followUpMs: 60_000)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [], meta: refreshing))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        var loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        guard case let .summary(scooters) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(scooters.hint, .emptyArea)

        model.vehicleChoice = .bikes
        loaded = await waitUntil { await api.vehiclesAsked().last == .bikes && !model.isLoading }
        XCTAssertTrue(loaded)
        guard case .finding = model.dock else { return XCTFail("Expected Finding bikes…, not \(model.dock)") }
        XCTAssertEqual(model.vehicleChoice.findingText, String(localized: "Finding bikes…"))

        // Its sweep over, none: no bikes here.
        await api.setResponse(ScooterResponse(vehicles: [], meta: ScooterResponseMetadata(partial: false, failedSources: [])))
        model.vehicleChoice = .both
        loaded = await waitUntil { await api.vehiclesAsked().last == .both && !model.isLoading }
        XCTAssertTrue(loaded)
        guard case let .summary(none) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(none.hint, .emptyArea)
    }

    func testEmptyCoveredAreaSaysSoOnlyOnceItsDataHasLoaded() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        guard case let .summary(empty) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(empty.count, 0)
        XCTAssertEqual(empty.hint, .emptyArea)
        XCTAssertEqual(empty.countContext, .onThisMap)
        XCTAssertFalse(empty.chips.isEmpty)

        // Filters that would hide nothing here are not blamed for the empty map.
        model.showProviders([.voi])
        guard case let .summary(filtered) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(filtered.hint, .emptyArea)
        model.showAllProviders()

        // Another covered area whose data has not arrived yet has no count to show.
        model.viewport = GeoBounds(south: 46.94, west: 7.43, north: 46.96, east: 7.46)
        XCTAssertEqual(model.dock, .finding(chips: model.dockChips))
        XCTAssertFalse(model.dockChips.isEmpty)
    }

    func testSelectingAParkingBayAndAScooterAreMutuallyExclusive() async throws {
        let bay = ScooterParking(id: "lime:bay", provider: "lime", name: "Bay",
            latitude: 47.3769, longitude: 8.5417, mandatory: false)
        let parked = scooter(id: "one", provider: "lime")
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [parked], parking: [bay]))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        model.selectScooter(parked.id)
        XCTAssertEqual(model.dock, .scooter(parked))

        model.selectParking(bay.id)
        XCTAssertNil(model.selectedScooterID)
        XCTAssertEqual(model.selectedParking, bay)
        XCTAssertEqual(model.dock, .parking(bay))

        model.selectScooter(parked.id)
        XCTAssertNil(model.selectedParkingID)
        XCTAssertEqual(model.dock, .scooter(parked))

        model.selectParking(bay.id)
        model.clearSelection()
        XCTAssertNil(model.selectedParkingID)
        XCTAssertNil(model.selectedScooterID)
        guard case .summary = model.dock else { return XCTFail("Expected the dock summary") }

        // Without an origin the card shows the name alone.
        XCTAssertEqual(model.parkingSubtitle(for: bay), bay.name)
        XCTAssertNil(model.approximateWalkingMinutes(to: bay))
        model.userLocation = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        XCTAssertEqual(model.approximateWalkingMinutes(to: bay), 2)
        XCTAssertTrue(model.parkingSubtitle(for: bay).hasPrefix(bay.name))
        XCTAssertNotEqual(model.parkingSubtitle(for: bay), bay.name)

        // A bay that leaves the map is no longer selected.
        model.selectParking(bay.id)
        model.toggle(provider: .lime)
        XCTAssertNil(model.selectedParkingID)
        XCTAssertNil(model.selectedParking)
    }

    // MARK: Parking spots (issue #16)

    /// The Filters' Parking spots is on until turned off, is kept across launches, counts as a filter, and Reset turns
    /// it back on; the dock's "Show all", which shows the vehicles the filters hide, leaves it off.
    func testParkingSpotsAreOnUntilTurnedOffAndTheChoiceIsKeptUntilReset() {
        let defaults = isolatedDefaults()
        func makeModel() -> ScooterMapModel {
            ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: CLLocationManager(),
                defaults: defaults,
                builtInZones: []
            )
        }
        let model = makeModel()
        XCTAssertTrue(model.showsParking)
        XCTAssertFalse(model.hasActiveFilters)

        model.showParking(false)
        XCTAssertFalse(model.showsParking)
        XCTAssertTrue(model.hasActiveFilters)
        let relaunched = makeModel()
        XCTAssertFalse(relaunched.showsParking)
        XCTAssertTrue(relaunched.hasActiveFilters)

        model.resetFilters(keepsVehicles: true)
        XCTAssertFalse(model.showsParking)

        model.resetFilters()
        XCTAssertTrue(model.showsParking)
        XCTAssertFalse(model.hasActiveFilters)
        XCTAssertTrue(makeModel().showsParking)
    }

    /// Off hides every bay and closes a bay's card, and every bike app's parking spot, as Lime's, whose bikes are then
    /// drawn as free ones (Desk [540]); a dock, as Beryl's, is a station and stays, and the vehicles' count is the same.
    func testParkingSpotsOffHideTheBaysAndTheBikeParkingSpotsButLeaveDocksAndVehicles() async {
        let bay = ScooterParking(id: "lime:bay", provider: "lime", name: "Bay",
            latitude: 47.3769, longitude: 8.5417, mandatory: false)
        let spot = ScooterBikeStation(id: "lime_zurich:1", provider: "lime", name: "Spot", latitude: 47.3769,
            longitude: 8.5417, isVirtual: true, bikes: 1, ebikes: 1, docks: nil)
        let dock = ScooterBikeStation(id: "lime_zurich:2", provider: "lime", name: "Dock", latitude: 47.3766,
            longitude: 8.5414, isVirtual: false, bikes: 1, ebikes: 1, docks: 3)
        let docked = scooter(id: "docked", provider: "lime", kind: .ebike, stationID: spot.id)
        let atDock = scooter(id: "at-dock", provider: "lime", latitude: 47.3766, longitude: 8.5414, kind: .ebike,
            stationID: dock.id)
        let parked = scooter(id: "parked", provider: "lime", latitude: 47.3772)
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [docked, atDock, parked], parking: [bay], stations: [spot, dock]))
        let model = makeModel(api: api)
        model.vehicleChoice = .both
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.mapParking, [bay])
        XCTAssertEqual(Set(model.mapStations.map(\.id)), [spot.id, dock.id])
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), ["lime:parked"])
        let count = model.visibleCount

        model.selectStation(spot.id)
        XCTAssertEqual(model.selectedStationID, spot.id)

        model.showParking(false)
        XCTAssertTrue(model.mapParking.isEmpty)
        XCTAssertEqual(model.mapStations, [dock])
        XCTAssertNil(model.selectedStationID)
        guard case .summary = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), ["lime:docked", "lime:parked"])
        XCTAssertEqual(model.visibleCount, count)

        model.showParking(true)
        XCTAssertEqual(model.mapParking, [bay])
        XCTAssertEqual(Set(model.mapStations.map(\.id)), [spot.id, dock.id])
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), ["lime:parked"])
    }

    /// Off, Parking spots leave no bay on the map, so the dock says nothing of them, nor of a link's parking=0; on,
    /// it says they are unavailable as before (the website's 6d9bc62c).
    func testParkingSpotsOffSayNothingOfTheBaysInTheDock() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "parked", provider: "lime")],
            meta: ScooterResponseMetadata(partial: false, failedSources: [], parkingStatus: "partial")
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertTrue(model.dockNotices.contains(.parkingUnavailable))

        model.showParking(false)
        XCTAssertFalse(model.dockNotices.contains(.parkingUnavailable))
        model.showParking(true)
        XCTAssertTrue(model.dockNotices.contains(.parkingUnavailable))

        model.open(ScooterMapLink(showsParking: false))
        XCTAssertFalse(model.dockNotices.contains(.parkingUnavailable))
    }

    // MARK: Bike stations (docs/bikes-beta.md, "Stations")

    /// Close up is where a light has its app's initials (ScooterMapLook.closeUpMetresPerPoint): about zoom 17.7 in
    /// Zürich, where the website draws stations from 18.
    func testTheCloseUpZoomOfStationsIsWhereLightsGetTheirInitials() {
        XCTAssertTrue(ScooterMapLook.isCloseUp(zoomLevel: 18, latitude: 47.3769))
        XCTAssertTrue(ScooterMapLook.isCloseUp(zoomLevel: 17.8, latitude: 47.3769))
        XCTAssertFalse(ScooterMapLook.isCloseUp(zoomLevel: 17.5, latitude: 47.3769))
        XCTAssertFalse(ScooterMapLook.isCloseUp(zoomLevel: 17, latitude: 47.3769))
        // MapKit's metres a point at zoom 18, as the map reckons its own level.
        let mapKit = MKMetersPerMapPointAtLatitude(47.3769) * MKMapSize.world.width / (256 * pow(2, 18))
        XCTAssertEqual(ScooterMapLook.metresPerPoint(zoomLevel: 18, latitude: 47.3769), mapKit, accuracy: 0.001)
    }

    /// The bikes of a brand put on the map since the app's catalog was saved are counted in their groups, as they are
    /// one by one: Boulder's 145, all BCycle's, left the dock at "Finding vehicles…" the first time the app was opened.
    func testTheGroupsOfABrandTheAppDoesNotKnowAreCountedAndDrawn() async {
        let group = ScooterCluster(id: "15:1:1", latitude: 47.3769, longitude: 8.5417, count: 145,
                                   providers: ["new_bike_share": 145], bikeProviders: ["new_bike_share": 145])
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [], clusters: [group],
            meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters")
        ))
        let model = makeModel(api: api)
        model.vehicleChoice = .both
        model.updateViewport(zurichRegion, zoom: 15, zoomLevel: 15)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.visibleCount, 145)
        XCTAssertEqual(model.mapClusters, [group])
        // They go by the bikes' set of apps: one off there, and only the apps the filters list are shown.
        model.toggle(provider: .lime, kind: .bike)
        XCTAssertEqual(model.visibleCount, 0)
        XCTAssertTrue(model.mapClusters.isEmpty)
    }

    /// Signs are drawn close up, with bikes chosen, for the apps shown and in view; a bike docked at one is counted
    /// on it and not drawn itself, but for the one whose card is open. Further out it is a dot again.
    func testBikeStationsAreDrawnCloseUpAndCountTheBikesDockedThere() async {
        let station = ScooterBikeStation(id: "lime_zurich:1", provider: "lime", name: "Central", latitude: 47.3769,
            longitude: 8.5417, bikes: 1, ebikes: 1, docks: 4)
        let docked = scooter(id: "docked", provider: "lime", kind: .ebike, stationID: station.id)
        let free = scooter(id: "free", provider: "lime", latitude: 47.3772, kind: .ebike)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [docked, free], stations: [station]))
        let model = makeModel(api: api)
        model.vehicleChoice = .bikes
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertTrue(model.isCloseUp)
        XCTAssertEqual(model.stations, [station])
        XCTAssertEqual(model.mapStations, [station])
        XCTAssertEqual(model.mapScooters.map(\.id), [free.id])
        // Its bikes are counted as before: the sign hides a dot, not a bike, and the dock's lead still finds it, as
        // the website's and Android's do.
        XCTAssertEqual(model.visibleCount, 2)
        XCTAssertEqual(Set(model.leadScooters.map(\.id)), [docked.id, free.id])

        // The docked bike whose card is open is drawn, until its card closes.
        model.selectScooter(docked.id)
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), [docked.id, free.id])
        model.selectScooter(nil)
        XCTAssertEqual(model.mapScooters.map(\.id), [free.id])

        // Below the close-up zoom: no sign, and the docked bike is a dot again.
        model.updateViewport(zurichRegion, zoom: 17, zoomLevel: 17)
        XCTAssertFalse(model.isCloseUp)
        XCTAssertTrue(model.mapStations.isEmpty)
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), [docked.id, free.id])

        // Its app switched off.
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        XCTAssertEqual(model.mapStations, [station])
        model.toggle(provider: .lime)
        XCTAssertTrue(model.mapStations.isEmpty)
        model.toggle(provider: .lime)
        XCTAssertEqual(model.mapStations, [station])

        // Out of view.
        model.updateViewport(MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 47.39, longitude: 8.51),
            span: MKCoordinateSpan(latitudeDelta: 0.002, longitudeDelta: 0.002)
        ), zoom: 18, zoomLevel: 18)
        XCTAssertTrue(model.mapStations.isEmpty)

        // Never with Scooters chosen.
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        XCTAssertEqual(model.mapStations, [station])
        model.vehicleChoice = .scooters
        XCTAssertTrue(model.mapStations.isEmpty)
        model.vehicleChoice = .both
        XCTAssertEqual(model.mapStations, [station])
    }

    /// A docked share's station, as Citi Bike's, has its sign from zoom 16, its bikes counted on it, where dozens on
    /// one point would otherwise be fanned out as dots; a parking spot, as Lime's, keeps the close-up, as on the
    /// website and Android.
    func testADockedSharesSignIsDrawnFromZoom16AndAParkingSpotsCloseUp() async {
        let dock = ScooterBikeStation(id: "lyft_us_new_york:dock", provider: "lyft", name: "Broadway & W 48 St",
            latitude: 47.3769, longitude: 8.5417, bikes: 1, ebikes: 0, docks: 16, isDockedShare: true)
        let spot = ScooterBikeStation(id: "lime_zurich:1", provider: "lime", name: "Central", latitude: 47.3770,
            longitude: 8.5418, bikes: 0, ebikes: 0, docks: 4)
        let docked = scooter(id: "station:dock:bike:1", provider: "lyft", kind: .bike, stationID: dock.id)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [docked], stations: [dock, spot]))
        let model = makeModel(api: api)
        model.vehicleChoice = .bikes
        model.updateViewport(zurichRegion, zoom: 16, zoomLevel: 16)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertTrue(ScooterMapLook.drawsSign(of: dock, zoomLevel: 16, latitude: 47.3769))
        XCTAssertFalse(ScooterMapLook.drawsSign(of: dock, zoomLevel: 15.5, latitude: 47.3769))
        XCTAssertFalse(ScooterMapLook.drawsSign(of: spot, zoomLevel: 17, latitude: 47.3769))
        XCTAssertFalse(model.isCloseUp)
        XCTAssertEqual(model.mapStations, [dock])
        XCTAssertTrue(model.mapScooters.isEmpty)
        XCTAssertEqual(model.visibleCount, 1)

        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        XCTAssertEqual(Set(model.mapStations.map(\.id)), [dock.id, spot.id])
        XCTAssertTrue(model.mapScooters.isEmpty)

        model.updateViewport(zurichRegion, zoom: 15, zoomLevel: 15)
        XCTAssertTrue(model.mapStations.isEmpty)
        XCTAssertEqual(model.mapScooters.map(\.id), [docked.id])
    }

    /// A cargo bike's card opened says `cargo: true` with vehicle_select; another bike's and a scooter's say nothing
    /// of it (docs/analytics.md, "Cargo bikes").
    func testSelectingACargoBikeSaysCargo() async {
        var selections: [[String: String]] = []
        ScooterAnalytics.shared.dataObserver = { name, data in
            if name == "vehicle_select" { selections.append(data) }
        }
        defer { ScooterAnalytics.shared.dataObserver = nil }
        let cargo = Scooter(
            provider: "nextbike", latitude: 47.3769, longitude: 8.5417, battery: nil, rangeMeters: nil, vehicleID: "c1",
            deepLink: nil, rentalURIs: nil, distanceMeters: 0, kind: .bike, isCargo: true
        )
        let bike = scooter(id: "b1", provider: "nextbike", kind: .ebike)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [cargo, bike]))
        let model = makeModel(api: api)
        model.vehicleChoice = .bikes
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        model.selectScooter(cargo.id)
        model.selectScooter(bike.id)
        model.selectScooter(nil)
        XCTAssertEqual(selections.map { $0["cargo"] }, ["true", nil])
        XCTAssertEqual(selections.map { $0["provider"] }, ["nextbike", "nextbike"])
    }

    /// A scooter, a bay or a station: one at a time. The station's card closes as a bay's does: below its zoom, its
    /// app switched off, Scooters chosen.
    func testSelectingAStationABayAndAScooterAreMutuallyExclusive() async throws {
        let station = ScooterBikeStation(id: "lime_zurich:1", provider: "lime", name: "Central", latitude: 47.3769,
            longitude: 8.5417, bikes: 3, ebikes: 1, docks: 4)
        let bay = ScooterParking(id: "lime:bay", provider: "lime", name: "Bay",
            latitude: 47.3769, longitude: 8.5417, mandatory: false)
        let bike = scooter(id: "one", provider: "lime", kind: .ebike)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [bike], parking: [bay], stations: [station]))
        let model = makeModel(api: api)
        model.vehicleChoice = .both
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        model.selectScooter(bike.id)
        XCTAssertEqual(model.dock, .scooter(bike))

        model.selectStation(station.id)
        XCTAssertNil(model.selectedScooterID)
        XCTAssertEqual(model.selectedStation, station)
        XCTAssertEqual(model.dock, .station(station))
        // VoiceOver hears whose it is, its name and what the card counts.
        XCTAssertEqual(
            model.dockAnnouncement,
            "\(station.title), Central. "
                + station.figures().map { "\($0.value) \($0.label)" }.joined(separator: ", ")
        )
        XCTAssertEqual(station.figures().map(\.value), ["3", "1", "4"])

        model.selectParking(bay.id)
        XCTAssertNil(model.selectedStationID)
        XCTAssertEqual(model.dock, .parking(bay))

        model.selectStation(station.id)
        XCTAssertNil(model.selectedParkingID)
        XCTAssertEqual(model.dock, .station(station))

        model.selectScooter(bike.id)
        XCTAssertNil(model.selectedStationID)
        XCTAssertEqual(model.dock, .scooter(bike))

        model.selectStation(station.id)
        model.clearSelection()
        XCTAssertNil(model.selectedStationID)
        XCTAssertNil(model.selectedScooterID)
        guard case .summary = model.dock else { return XCTFail("Expected the dock summary") }

        // The card's line: its name, and the walk once there is an origin.
        XCTAssertEqual(model.stationSubtitle(for: station), "Central")
        model.userLocation = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        XCTAssertEqual(model.approximateWalkingMinutes(to: station), 2)
        XCTAssertEqual(model.stationSubtitle(for: station), "Central · ≈2 min walk")

        // Further out than its sign, the card closes.
        model.selectStation(station.id)
        model.updateViewport(zurichRegion, zoom: 17, zoomLevel: 17)
        XCTAssertNil(model.selectedStationID)

        // So it does when its app's bikes are switched off (Desk [552]); its scooters' tick leaves it.
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        model.selectStation(station.id)
        model.toggle(provider: .lime, kind: .scooter)
        XCTAssertEqual(model.selectedStationID, station.id)
        model.toggle(provider: .lime, kind: .scooter)
        model.toggle(provider: .lime, kind: .bike)
        XCTAssertNil(model.selectedStationID)
        XCTAssertNil(model.selectedStation)

        // And when Scooters are chosen.
        model.toggle(provider: .lime, kind: .bike)
        model.selectStation(station.id)
        XCTAssertEqual(model.selectedStation, station)
        model.vehicleChoice = .scooters
        XCTAssertNil(model.selectedStationID)
    }

    func testWalkingTimesNameTheSearchedPlaceTheyStartFrom() async throws {
        let bay = ScooterParking(id: "lime:bay", provider: "lime", name: "Bay",
            latitude: 47.3769, longitude: 8.5417, mandatory: false)
        let parked = scooter(id: "one", provider: "lime")
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [parked], parking: [bay]))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertNil(model.walkingSummary(for: parked), "No origin, no walking time")

        let origin = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        model.userLocation = origin
        let distance = try XCTUnwrap(model.formattedDistance(for: parked))
        XCTAssertEqual(
            model.walkingSummary(for: parked),
            String(format: String(localized: "≈%1$lld min walk · %2$@"), Int64(2), distance)
        )

        // A searched place wins over the user's location and is named.
        let place = MapDestination(title: "Zürich HB", point: origin)
        model.searchedDestination = place
        XCTAssertEqual(
            model.walkingSummary(for: parked),
            String(format: String(localized: "≈%1$lld min walk from %2$@ · %3$@"), Int64(2), "Zürich HB", distance)
        )
        XCTAssertEqual(
            model.parkingSubtitle(for: bay),
            String(
                format: String(localized: "%1$@ · %2$@"),
                bay.name,
                String(format: String(localized: "≈%1$lld min walk from %2$@"), Int64(2), "Zürich HB")
            )
        )

        model.clearAddressSearch()
        XCTAssertEqual(
            model.walkingSummary(for: parked),
            String(format: String(localized: "≈%1$lld min walk · %2$@"), Int64(2), distance)
        )
    }

    func testNamesWrittenRightToLeftAreSetApartFromTheWalkAroundThem() async throws {
        let bay = ScooterParking(id: "lime:bay", provider: "lime", name: "נחלת בנימין 105",
            latitude: 47.3769, longitude: 8.5417, mandatory: false)
        let parked = scooter(id: "one", provider: "lime")
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [parked], parking: [bay]))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        model.searchedDestination = MapDestination(title: "שדרות רוטשילד 22", point: GeoPoint(latitude: 47.3779, longitude: 8.5417))
        let distance = try XCTUnwrap(model.formattedDistance(for: parked))
        let place = "\u{2068}שדרות רוטשילד 22\u{2069}"
        XCTAssertEqual(
            model.walkingSummary(for: parked),
            String(format: String(localized: "≈%1$lld min walk from %2$@ · %3$@"), Int64(2), place, distance)
        )
        XCTAssertEqual(
            model.parkingSubtitle(for: bay),
            String(
                format: String(localized: "%1$@ · %2$@"),
                "\u{2068}נחלת בנימין 105\u{2069}",
                String(format: String(localized: "≈%1$lld min walk from %2$@"), Int64(2), place)
            )
        )
        // Names written left to right are left as they are.
        XCTAssertEqual("Zürich HB".isolated, "Zürich HB")
        XCTAssertEqual("Θεσσαλονίκη".isolated, "Θεσσαλονίκη")
        XCTAssertEqual("دبي مول".isolated, "\u{2068}دبي مول\u{2069}")
    }

    func testTheCardHeaderCentresTheScooterWithoutChangingTheZoom() async throws {
        let parked = scooter(id: "one", provider: "lime")
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [parked]))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        model.focusOnScooter(parked)

        let request = try XCTUnwrap(model.focusRequest)
        XCTAssertEqual(request.point, GeoPoint(parked.coordinate))
        XCTAssertTrue(request.keepsZoom)
        XCTAssertEqual(model.selectedScooterID, parked.id)
        XCTAssertFalse(MapFocusRequest(point: request.point, token: 1).keepsZoom)
        XCTAssertFalse(MapFocusRequest.city(request.point, token: 1).keepsZoom)
    }

    func testACardReportsAFailedRefreshOrDelayedDataAndNothingWhenHealthy() async throws {
        let clock = TestClock()
        let api = StubScooterAPI(response: timedResponse(generatedAt: clock.now, expiresIn: 300))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        let shownAt = try XCTUnwrap(model.lastUpdated)
        model.selectScooter(try XCTUnwrap(model.mapScooters.first?.id))
        XCTAssertNil(model.cardStatus)

        await api.setFailure(.offline)
        model.retryLoad()
        let failed = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        XCTAssertNotNil(model.selectedScooter, "The card stays open over data that is still valid")
        XCTAssertEqual(model.cardStatus, .offline(showing: shownAt))

        await api.setFailure(.httpStatus(503))
        model.retryLoad()
        let failedAgain = await waitUntil {
            await api.snapshot().calls == 3 && model.loadIssue == .refreshFailed(.unavailable, showing: shownAt) && !model.isLoading
        }
        XCTAssertTrue(failedAgain)
        XCTAssertEqual(model.cardStatus, .refreshFailed(showing: shownAt))

        await api.setFailure(nil)
        await api.setResponse(ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime")],
            meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [])
        ))
        model.retryLoad()
        let delayed = await waitUntil { await api.snapshot().calls == 4 && model.loadIssue == nil && !model.isLoading }
        XCTAssertTrue(delayed)
        let delayedAt = try XCTUnwrap(model.lastUpdated)
        XCTAssertNil(model.cardStatus, "Stale data is not called delayed while it is recent")
        clock.advance(ScooterDockStatus.delayedAfter)
        XCTAssertEqual(model.cardStatus, .delayed(showing: delayedAt))
    }

    func testTheDockAndACardNameTheOneAppLateAndNothingWhenOnlyAnAppFilteredOutIs() async throws {
        let clock = TestClock()
        let formatter = ISO8601DateFormatter()
        // Lime's positions shown are 12 minutes old; Voi's, collected again, a minute old.
        let limeSeen = clock.now.addingTimeInterval(-12 * 60)
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime"), scooter(id: "two", provider: "voi")],
            meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [], staleProviders: [
                "lime": formatter.string(from: limeSeen),
                "voi": formatter.string(from: clock.now.addingTimeInterval(-60))
            ])
        ))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.status(at: clock.now), .delayed(showing: limeSeen, app: .lime))
        // The line above an open card says the same, of an answer that is itself a moment old.
        model.selectScooter("voi:two")
        XCTAssertEqual(model.cardStatus, .delayed(showing: limeSeen, app: .lime))
        model.clearSelection()

        // Only Lime, switched off, is late: nothing shown is delayed.
        model.showProviders([.voi])
        guard case let .summary(filtered) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(filtered.status(at: clock.now), .live)
        model.selectScooter("voi:two")
        XCTAssertNil(model.cardStatus)
        model.clearSelection()

        // Both late: the data is, from the older's time.
        model.resetFilters()
        let voiSeen = clock.now.addingTimeInterval(-7 * 60)
        await api.setResponse(ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime"), scooter(id: "two", provider: "voi")],
            meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [], staleProviders: [
                "lime": formatter.string(from: limeSeen),
                "voi": formatter.string(from: voiSeen)
            ])
        ))
        model.refresh()
        let both = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(both)
        guard case let .summary(late) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(late.status(at: clock.now), .delayed(showing: limeSeen))

        // An answer that does not name them is delayed as a whole, from its own time, once it is late.
        await api.setResponse(ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime")],
            meta: ScooterResponseMetadata(partial: false, stale: true, failedSources: [])
        ))
        model.refresh()
        let unnamed = await waitUntil { await api.snapshot().calls == 3 && !model.isLoading }
        XCTAssertTrue(unnamed)
        let shownAt = try XCTUnwrap(model.lastUpdated)
        guard case let .summary(whole) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(whole.status(at: clock.now), .live)
        XCTAssertEqual(
            whole.status(at: shownAt.addingTimeInterval(ScooterDockStatus.delayedAfter)),
            .delayed(showing: shownAt)
        )
    }

    func testACardThatOpensInTheDockIsAnnouncedAndTheCountIsNot() async throws {
        let clock = TestClock()
        let formatter = ISO8601DateFormatter()
        let bay = ScooterParking(id: "dott:bay", provider: "dott", name: "Rue Faidherbe",
            latitude: 47.3769, longitude: 8.5417, mandatory: true)
        let parked = scooter(id: "one", provider: "lime")
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [parked],
            meta: ScooterResponseMetadata(
                partial: false,
                failedSources: [],
                generatedAt: formatter.string(from: clock.now),
                expiresAt: formatter.string(from: clock.now.addingTimeInterval(300))
            ),
            parking: [bay]
        ))
        let model = makeModel(api: api, clock: clock)
        XCTAssertNil(model.dockAnnouncement, "Finding scooters")

        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertNil(model.dockAnnouncement, "The count and its chips")

        // A scooter: whose it is, and the walk once there is an origin.
        let title = String(format: String(localized: "%@ scooter"), "Lime")
        model.selectScooter(parked.id)
        XCTAssertEqual(model.dockAnnouncement, title)
        model.userLocation = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        let walk = try XCTUnwrap(model.walkingSummary(for: parked))
        XCTAssertEqual(model.dockAnnouncement, "\(title), \(walk)")

        // A bay: its name and the rule, which the callout no longer says.
        model.selectParking(bay.id)
        XCTAssertEqual(
            model.dockAnnouncement,
            "\(bay.bayTitle), \(model.parkingSubtitle(for: bay)). \(bay.notice)"
        )

        // The out-of-date card replaces the count unasked.
        model.clearSelection()
        await api.setFailure(.httpStatus(503))
        clock.advance(400)
        model.retryLoad()
        let expired = await waitUntil {
            guard await api.snapshot().calls == 2 else { return false }
            if case .outOfDate = model.loadIssue { return !model.isLoading }
            return false
        }
        XCTAssertTrue(expired)
        let outOfDate = try XCTUnwrap(model.dockAnnouncement)
        XCTAssertTrue(outOfDate.hasPrefix(String(localized: "These positions are out of date")))
        XCTAssertTrue(outOfDate.hasSuffix(ScooterLoadFailure.unavailable.message))
    }

    func testLocatingFromACardKeepsTheMapAndTheCard() async throws {
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        let parked = scooter(id: "one", provider: "lime")
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [parked]))
        let model = ScooterMapModel(
            api: api,
            locationManager: manager,
            defaults: isolatedDefaults()
        )
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        model.selectScooter(parked.id)

        model.locateForWalkingTime()
        XCTAssertTrue(model.isLocating)
        model.locationManager(manager, didUpdateLocations: [CLLocation(
            coordinate: CLLocationCoordinate2D(latitude: 47.3779, longitude: 8.5417),
            altitude: 0,
            horizontalAccuracy: 25,
            verticalAccuracy: 10,
            timestamp: Date()
        )])

        XCTAssertFalse(model.isLocating)
        XCTAssertNil(model.focusRequest, "The map stays where it is")
        XCTAssertEqual(model.selectedScooterID, parked.id)
        XCTAssertNotNil(model.walkingSummary(for: parked))
        XCTAssertTrue(model.hasLocatedOnce)

        // Near me still moves the map.
        model.focusOnUser()
        XCTAssertEqual(model.focusRequest?.latitudinalMeters, ScooterMapModel.userFocusMeters)
    }
}

// Where scooters were last seen, while the server collects an app's map again.
extension ScooterMapModelTests {
    func testScootersLastSeenAreDrawnFadedFilteredAsTheOthersAndCountedNowhere() async throws {
        let clock = TestClock()
        let seenAt = clock.now.addingTimeInterval(-600)
        let api = StubScooterAPI(response: fillingResponse(
            vehicles: [scooter(id: "found", provider: "lime")],
            lastSeen: [
                scooter(id: "seen-dott", provider: "dott", battery: 80),
                scooter(id: "seen-low", provider: "lime", battery: 20),
                // Drawn as the others are wherever they are, but not in view to count.
                scooter(id: "seen-far", provider: "voi", latitude: 47.5, longitude: 8.7)
            ],
            seenAt: seenAt,
            generatedAt: clock.now
        ))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.mapScooters.map(\.id), ["lime:found"])
        XCTAssertEqual(Set(model.mapLastSeenScooters.map(\.id)), ["dott:seen-dott", "lime:seen-low", "voi:seen-far"])
        // From a server that does not say each app's: the oldest time for every app, updating while it refreshes.
        let status = ScooterLastSeenStatus(seenAt: seenAt, updating: true)
        XCTAssertEqual(model.lastSeenStatuses, [.dott: status, .lime: status, .voi: status])
        XCTAssertEqual(model.visibleCount, 1, "The faded ones are counted nowhere")
        XCTAssertEqual(model.count(for: .dott), 0)
        XCTAssertEqual(model.visibleLastSeenCount, 2)

        // Apart: each app's faded ones in view, before the provider filter, for its chip.
        XCTAssertEqual(model.visibleLastSeenProviderCounts, [.dott: 1, .lime: 1])
        XCTAssertEqual(model.fadedApps.map(\.provider), [.dott, .lime])
        let dottChip = try XCTUnwrap(model.filterProviders.first { $0.provider == .dott })
        XCTAssertEqual(dottChip.count, 0)
        XCTAssertEqual(dottChip.faded, ScooterProviderEntry.Faded(count: 1, seenAt: seenAt, updating: true))
        XCTAssertEqual(ScooterProviderEntry.Faded.shown(count: dottChip.count, faded: dottChip.faded)?.count, 1)
        let limeChip = try XCTUnwrap(model.filterProviders.first { $0.provider == .lime })
        XCTAssertEqual(limeChip.count, 1)
        XCTAssertNil(ScooterProviderEntry.Faded.shown(count: limeChip.count, faded: limeChip.faded), "Its own count first")
        XCTAssertNil(model.filterProviders.first { $0.provider == .voi }?.faded, "None of its in view")

        let revision = model.mapLastSeenRevision
        model.showProviders([.lime])
        XCTAssertEqual(model.mapLastSeenScooters.map(\.id), ["lime:seen-low"])
        XCTAssertGreaterThan(model.mapLastSeenRevision, revision)
        // The app the filter hides is named nowhere, though its chip still counts its faded ones.
        XCTAssertEqual(model.fadedApps.map(\.provider), [.lime])
        XCTAssertEqual(model.filterProviders.first { $0.provider == .dott }?.faded?.count, 1)
        // 20% of a full battery's 10 km does not reach the first steps.
        model.setMinimumRange(5_000)
        XCTAssertTrue(model.mapLastSeenScooters.isEmpty)
        XCTAssertEqual(model.visibleLastSeenCount, 0)
        model.resetFilters()
        XCTAssertEqual(model.mapLastSeenScooters.count, 3)

        // Data that expired and cannot be renewed goes, and the faded scooters with it.
        await api.setFailure(.httpStatus(503))
        clock.advance(301)
        model.autoRefreshIfNeeded()
        let expired = await waitUntil {
            guard await api.snapshot().calls == 2 else { return false }
            if case .outOfDate = model.loadIssue { return !model.isLoading }
            return false
        }
        XCTAssertTrue(expired)
        XCTAssertTrue(model.lastSeenVehicles.isEmpty)
        XCTAssertTrue(model.mapLastSeenScooters.isEmpty)
        XCTAssertEqual(model.visibleLastSeenCount, 0)
        XCTAssertEqual(model.lastSeenStatuses, [:])
        XCTAssertEqual(model.fadedApps, [])
    }

    func testAPausedMapSaysNothingIsOnItsWayForItsFadedScootersUntilTheNextTouch() async throws {
        let clock = TestClock()
        let seenAt = clock.now.addingTimeInterval(-600)
        let api = StubScooterAPI(response: fillingResponse(
            vehicles: [scooter(id: "found", provider: "lime")],
            lastSeen: [scooter(id: "seen", provider: "dott")],
            seenAt: seenAt,
            generatedAt: clock.now
        ))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.lastSeenStatuses[.dott]?.updating, true)

        clock.advance(31 * 60)
        model.autoRefreshIfNeeded()
        await settle()
        XCTAssertTrue(model.isPausedForIdle)
        XCTAssertEqual(model.lastSeenStatuses, [.dott: ScooterLastSeenStatus(seenAt: seenAt, updating: false)])
        XCTAssertEqual(model.filterProviders.first { $0.provider == .dott }?.faded?.updating, false)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        let status = try XCTUnwrap(summary.status(at: clock.now))
        XCTAssertTrue(status.isLastSeen, "\(status)")
        XCTAssertFalse(status.isUpdating)

        await api.setResponse(fillingResponse(
            vehicles: [scooter(id: "found", provider: "lime")],
            lastSeen: [scooter(id: "seen", provider: "dott")],
            seenAt: seenAt,
            generatedAt: clock.now
        ))
        model.noteInteraction()
        XCTAssertEqual(model.lastSeenStatuses[.dott]?.updating, true)
        let refreshed = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(refreshed)
    }

    func testFadedScootersOnScreenNeverReadAsAnEmptyMapOrAsHiddenByTheFilters() async throws {
        let clock = TestClock()
        let seenAt = clock.now.addingTimeInterval(-3_600)
        // A found Bird, a faded Lime that nothing is collecting.
        let api = StubScooterAPI(response: fillingResponse(
            vehicles: [scooter(id: "found", provider: "bird")],
            lastSeen: [scooter(id: "seen", provider: "lime")],
            seenAt: seenAt,
            generatedAt: clock.now,
            refreshing: false,
            providers: ["lime": ScooterLastSeenStatus(seenAt: seenAt, updating: false)]
        ))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        // Only Lime's shown: no scooter counted, but not "hidden by your filters" over the faded one.
        model.showProviders([.lime])
        XCTAssertEqual(model.visibleCount, 0)
        XCTAssertEqual(model.visibleLastSeenCount, 1)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, got \(model.dock)") }
        XCTAssertEqual(summary.count, 0)
        XCTAssertNil(summary.hint, "Not an empty area")
        XCTAssertEqual(summary.status(at: clock.now)?.isLastSeen, true)
        XCTAssertEqual(summary.fadedApps.map(\.provider), [.lime])
        let limeChip = try XCTUnwrap(model.filterProviders.first { $0.provider == .lime })
        XCTAssertEqual(ScooterProviderEntry.Faded.shown(count: limeChip.count, faded: limeChip.faded)?.count, 1)
        assertRenders(ScooterControlDock(model: model), "faded ones nothing collects")

        // Its new positions on their way: finding them, with the line that says whose.
        await api.setResponse(fillingResponse(
            vehicles: [scooter(id: "found", provider: "bird")],
            lastSeen: [scooter(id: "seen", provider: "lime")],
            seenAt: seenAt,
            generatedAt: clock.now,
            providers: ["lime": ScooterLastSeenStatus(seenAt: seenAt, updating: true)]
        ))
        model.refresh()
        let refreshed = await waitUntil { await api.snapshot().calls >= 2 && !model.isLoading }
        XCTAssertTrue(refreshed)
        guard case let .finding(_, _, _, status) = model.dock else { return XCTFail("Expected Finding scooters…, got \(model.dock)") }
        XCTAssertEqual(status?.isUpdating, true)
        XCTAssertTrue(status?.text.contains("Lime") == true, "\(String(describing: status))")
        assertRenders(ScooterControlDock(model: model), "finding with faded ones updating")

        // Where no app operates, faded ones are still not "outside coverage".
        let atSea = GeoPoint(latitude: 30, longitude: -40)
        await api.setResponse(fillingResponse(
            lastSeen: [scooter(id: "adrift", provider: "lime", latitude: atSea.latitude, longitude: atSea.longitude)],
            seenAt: seenAt,
            generatedAt: clock.now,
            refreshing: false,
            providers: ["lime": ScooterLastSeenStatus(seenAt: seenAt, updating: false)]
        ))
        model.resetFilters()
        model.updateViewport(MKCoordinateRegion(
            center: atSea.coordinate,
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        ), zoom: 16)
        model.refresh()
        let atSeaLoaded = await waitUntil { model.visibleLastSeenCount == 1 && !model.isLoading }
        XCTAssertTrue(atSeaLoaded)
        XCTAssertTrue(ScooterProviderCoverage.providers(in: model.viewport).isEmpty)
        if case .outsideCoverage = model.dock { XCTFail("Faded scooters on screen are not outside coverage") }
    }

    /// A range chosen where the server groups the scooters: the groups are asked for again, filtered there. Until they
    /// come, the map keeps those it had and every count with them, not the scooters standing alone: Zürich's overview
    /// said "Show 1 scooter" for a second or two (Android 1e8ebe2c). Reset asks again too.
    func testARangeKeepsTheGroupsAndTheirCountsUntilTheFilteredOnesCome() async throws {
        let lone = scooter(id: "lone", provider: "lime", battery: nil, rangeMeters: 20_000)
        func grouped(_ count: Int) -> ScooterResponse {
            ScooterResponse(
                vehicles: [lone],
                clusters: [ScooterCluster(id: "z", latitude: 47.377, longitude: 8.542, count: count, providers: ["lime": count])],
                meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters", zoom: 13)
            )
        }
        let api = HeldScooterAPI(response: grouped(120))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 13)
        let loaded = await waitUntil { await api.callCount() == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.visibleCount, 121)

        await api.holdNextRequest()
        await api.setResponse(grouped(80))
        model.setMinimumRange(5_000)
        let held = await waitUntil { await api.isHolding }
        XCTAssertTrue(held)
        XCTAssertEqual(model.visibleCount, 121)
        XCTAssertEqual(model.showResultsTitle, ScooterFiltering.showResultsTitle(count: 121))
        XCTAssertEqual(model.dockChips.first { $0.provider == .lime }?.count, 121)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.count, 121)

        await api.release()
        let filtered = await waitUntil { !model.isLoading && model.visibleCount == 81 }
        XCTAssertTrue(filtered)
        XCTAssertEqual(model.showResultsTitle, ScooterFiltering.showResultsTitle(count: 81))

        await api.holdNextRequest()
        await api.setResponse(grouped(120))
        model.resetFilters()
        let heldAgain = await waitUntil { await api.isHolding }
        XCTAssertTrue(heldAgain)
        XCTAssertEqual(model.visibleCount, 81)
        await api.release()
        let reset = await waitUntil { !model.isLoading && model.visibleCount == 121 }
        XCTAssertTrue(reset)
    }

    /// A drag of the range slider away and back to where it rested is no choice, and sends no `range_filter`; a drag
    /// that rests elsewhere sends one, once, and Reset forgets the drag under way (the website, and Android's
    /// ScooterMapEventsTest.aDragAwayAndBackToWhereTheSliderRestedSendsNothing, 29147765). Without it the drags back to
    /// What the Vehicles control was set to, as the website sends it: scooter, bike or both. A choice already made
    /// sends nothing, nor does Reset's return to Scooters, which is `filters_reset`.
    func testTheVehiclesFilterTellsTheChoiceMade() {
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            builtInZones: []
        )
        var events: [String] = []
        // Only the filters' own: the app the tests run in counts its dock's away chips meanwhile, as Bird's in Zürich.
        ScooterAnalytics.shared.observer = { name, _ in
            if let name, name.contains("filter") { events.append(name) }
        }
        defer { ScooterAnalytics.shared.observer = nil }

        model.chooseVehicles(.bikes)
        model.chooseVehicles(.bikes)
        model.chooseVehicles(.both)
        model.resetFilters()
        model.chooseVehicles(.scooters)
        model.chooseVehicles(.both)

        XCTAssertEqual(events, ["vehicles_filter", "vehicles_filter", "filters_reset", "vehicles_filter"])
        XCTAssertEqual(model.vehicleChoice, .both)
        XCTAssertEqual(ScooterVehicleChoice.allCases.map(\.analyticsResult), ["scooter", "bike", "both"])
    }

    /// Any and to 5 are sent too.
    func testADragAwayAndBackToWhereTheSliderRestedSendsNothing() async throws {
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            rangeRest: .milliseconds(100),
            builtInZones: []
        )
        var events: [String] = []
        // Only the filters' own: the app the tests run in counts its dock's away chips meanwhile, as Bird's in Zürich.
        ScooterAnalytics.shared.observer = { name, value in
            if let name, name.contains("filter") { events.append(value.map { "\(name) \($0)" } ?? name) }
        }
        defer { ScooterAnalytics.shared.observer = nil }
        func metres(_ steps: Int) -> Int { ScooterRangeFilter.metres(steps: steps, unit: model.rangeUnit) }
        // A rest missed on a busy simulator joins two drags into one, which ends where the second does.
        func drag(_ steps: [Int]) async {
            for step in steps { model.setMinimumRange(metres(step)) }
            try? await Task.sleep(for: .milliseconds(400))
        }

        await drag([1, 2, 3, 2, 1, 0])
        await drag([2, 4, 5])
        await drag([6, 8, 6, 5])
        await drag([6, 7, 8])
        let eight = await waitUntil { events.count == 2 }
        XCTAssertTrue(eight)
        model.resetFilters()
        await drag([1, 0])
        await drag([1, 2])
        let two = await waitUntil { events.count == 4 }
        XCTAssertTrue(two)
        XCTAssertEqual(events, ["range_filter \(metres(5))", "range_filter \(metres(8))", "filters_reset",
                                "range_filter \(metres(2))"])
    }

    func testGroupsLastSeenKeepTheProvidersShownAndGoWithTheGroupsWhenTheMinimumChanges() async throws {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [],
            clusters: [ScooterCluster(id: "13:4290:2868", latitude: 47.3769, longitude: 8.5417,
                count: 4, providers: ["lime": 4])],
            lastSeenClusters: [ScooterCluster(id: "seen:13:4290:2869", latitude: 47.377, longitude: 8.542,
                count: 12, providers: ["lime": 5, "bird": 7])],
            meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters", zoom: 13,
                refreshAfterSeconds: 3, refreshing: true, lastSeenAt: "2026-10-12T10:00:00Z")
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 13)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.mapLastSeenClusters.map(\.count), [12])
        XCTAssertEqual(model.visibleCount, 4)
        XCTAssertEqual(model.visibleLastSeenCount, 12)

        model.showProviders([.lime])
        XCTAssertEqual(model.mapLastSeenClusters.map(\.providers), [["lime": 5]])
        XCTAssertEqual(model.visibleLastSeenCount, 5)

        // The server leaves the scooters under the minimum out of its groups, faded or not: they are asked for again,
        // and the faded groups stay as they were until the new ones come.
        model.setMinimumRange(5_000)
        XCTAssertEqual(model.mapLastSeenClusters.map(\.providers), [["lime": 5]])
        XCTAssertEqual(model.visibleLastSeenCount, 5)
        let asked = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(asked)
        let snapshot = await api.snapshot()
        XCTAssertEqual(snapshot.lastMinimumRange, model.minimumRange)
    }

    func testAMapStillBeingCollectedIsAskedForSoonAfterEveryAnswerWithFadedScooters() async {
        let clock = TestClock()
        let api = StubScooterAPI(response: fillingResponse(
            lastSeen: [scooter(id: "seen", provider: "lime")],
            seenAt: clock.now,
            generatedAt: clock.now
        ))
        let model = makeModel(api: api, clock: clock)
        model.refresh()
        var answered = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(answered)

        // After the three seconds the server suggests, every time: its sweep replaces them as it goes.
        for call in 2 ... 3 {
            if call == 3 {
                // Still being collected, with nothing faded left.
                await api.setResponse(fillingResponse(lastSeen: [], seenAt: nil, generatedAt: clock.now))
            }
            clock.advance(2)
            model.autoRefreshIfNeeded()
            await settle()
            let calls = await api.snapshot().calls
            XCTAssertEqual(calls, call - 1, "Not before three seconds")
            clock.advance(1)
            model.autoRefreshIfNeeded()
            answered = await waitUntil { await api.snapshot().calls == call && !model.isLoading }
            XCTAssertTrue(answered, "Call \(call) three seconds after the one before")
        }

        // Once more soon was the follow-up already: the usual ten seconds now.
        clock.advance(3)
        model.autoRefreshIfNeeded()
        await settle()
        var calls = await api.snapshot().calls
        XCTAssertEqual(calls, 3)
        clock.advance(7)
        model.autoRefreshIfNeeded()
        answered = await waitUntil { await api.snapshot().calls == 4 && !model.isLoading }
        XCTAssertTrue(answered)
        calls = await api.snapshot().calls
        XCTAssertEqual(calls, 4)
    }

    func testOnlyFadedScootersInViewReadFindingScootersWithTheNightBanRatherThanAnEmptyMap() async throws {
        let clock = TestClock()
        // 23:30 in Oslo, during its night ban.
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-10-12T21:30:00Z"))
        let oslo = GeoPoint(latitude: 59.9139, longitude: 10.7522)
        let osloRegion = MKCoordinateRegion(
            center: oslo.coordinate,
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        )
        let api = StubScooterAPI(response: fillingResponse(
            lastSeen: [scooter(id: "seen", provider: "voi", latitude: oslo.latitude, longitude: oslo.longitude)],
            seenAt: clock.now.addingTimeInterval(-900),
            generatedAt: clock.now
        ))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(osloRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        let curfew = try XCTUnwrap(RentalCurfew.active(at: model.viewport.center, on: clock.now))
        guard case let .finding(chips, _, notices, status) = model.dock else { return XCTFail("Expected Finding scooters…") }
        XCTAssertEqual(chips, model.dockChips)
        XCTAssertFalse(chips.isEmpty)
        XCTAssertEqual(notices.first, .curfew(curfew))
        // With the line that says whose they are and when they were seen.
        XCTAssertEqual(status?.isUpdating, true)
        XCTAssertTrue(status?.text.contains("Voi") == true, "\(String(describing: status))")
        XCTAssertEqual(model.dockLine(at: clock.now).title, String(localized: "Finding scooters…"))
        XCTAssertEqual(model.dockLine(at: clock.now).status, status)
        // Voi's chip: none of its counted, its faded one greyed, and a spinner.
        let voi = try XCTUnwrap(chips.first { $0.provider == .voi })
        XCTAssertEqual(voi.count, 0)
        XCTAssertEqual(ScooterProviderEntry.Faded.shown(count: voi.count, faded: voi.faded)?.count, 1)
        XCTAssertEqual(voi.faded?.updating, true)
        assertRenders(ScooterControlDock(model: model), "finding with a night ban")

        // The sweep reached it: a count, without the status of an update.
        await api.setResponse(ScooterResponse(
            vehicles: [scooter(id: "found", provider: "voi", latitude: oslo.latitude, longitude: oslo.longitude)],
            meta: ScooterResponseMetadata(partial: false, failedSources: [],
                generatedAt: ISO8601DateFormatter().string(from: clock.now))
        ))
        clock.advance(3)
        model.autoRefreshIfNeeded()
        let found = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(found)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.count, 1)
        XCTAssertEqual(summary.fadedApps, [])
        XCTAssertEqual(summary.status(at: clock.now), .live)
    }

    func testFadedScootersBesideFoundOnesReadUpdatingRatherThanDelayedAndAFailureFirst() async throws {
        let clock = TestClock()
        let seenAt = clock.now.addingTimeInterval(-600)
        let api = StubScooterAPI(response: fillingResponse(
            vehicles: [scooter(id: "found", provider: "lime")],
            lastSeen: [scooter(id: "seen", provider: "bird")],
            seenAt: seenAt,
            generatedAt: clock.now,
            stale: true
        ))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        let shownAt = try XCTUnwrap(model.lastUpdated)

        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.count, 1)
        let birdUpdating = ScooterFadedApp(provider: .bird, status: ScooterLastSeenStatus(seenAt: seenAt, updating: true))
        XCTAssertEqual(summary.status(at: clock.now), .updating(try XCTUnwrap(ScooterLastSeenLine([birdUpdating]))))
        XCTAssertEqual(summary.status(at: clock.now)?.isUpdating, true)
        assertRenders(ScooterControlDock(model: model), "updating")
        // A card says nothing of a delay that the dock reports as an update.
        model.selectScooter("lime:found")
        XCTAssertNil(model.cardStatus)
        model.clearSelection()

        // With the faded ones hidden by the filters, the delay is said again, once the data is late.
        model.showProviders([.lime])
        guard case let .summary(filtered) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(filtered.status(at: clock.now), .live)
        XCTAssertEqual(
            filtered.status(at: shownAt.addingTimeInterval(ScooterDockStatus.delayedAfter)),
            .delayed(showing: shownAt)
        )
        model.resetFilters()

        // A failed refresh is said before anything else.
        await api.setFailure(.offline)
        clock.advance(3)
        model.autoRefreshIfNeeded()
        let failed = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(failed)
        guard case let .summary(offline) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(offline.status(at: clock.now), .offline(showing: shownAt))
        XCTAssertEqual(model.cardStatus, .offline(showing: shownAt))
    }

    /// An answer while the server collects an app's map again: the scooters its
    /// sweep has found so far, and where it saw the others last time.
    private func fillingResponse(
        vehicles: [Scooter] = [],
        lastSeen: [Scooter],
        seenAt: Date?,
        generatedAt: Date,
        stale: Bool = false,
        refreshing: Bool = true,
        providers: [String: ScooterLastSeenStatus]? = nil
    ) -> ScooterResponse {
        let formatter = ISO8601DateFormatter()
        return ScooterResponse(
            vehicles: vehicles,
            lastSeenVehicles: lastSeen,
            lastSeenProviders: providers,
            meta: ScooterResponseMetadata(
                partial: false,
                stale: stale,
                failedSources: [],
                generatedAt: formatter.string(from: generatedAt),
                refreshAfterSeconds: 3,
                refreshing: refreshing,
                lastSeenAt: seenAt.map(formatter.string(from:)),
                expiresAt: formatter.string(from: generatedAt.addingTimeInterval(300))
            )
        )
    }
}

// Location, search, filters and settings.
extension ScooterMapModelTests {
    func testAnsweringTheLocationPromptSlowlyStillKeepsTheMapAndTheCard() async throws {
        let manager = StubLocationManager(status: .notDetermined)
        let parked = scooter(id: "one", provider: "lime")
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [parked]))
        let model = ScooterMapModel(
            api: api,
            locationManager: manager,
            defaults: isolatedDefaults(),
            locationTimeout: .milliseconds(50)
        )
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        model.selectScooter(parked.id)

        // The prompt stays open three times longer than a fix may take.
        model.locateForWalkingTime()
        try await Task.sleep(for: .milliseconds(150))
        XCTAssertTrue(model.isLocating)
        XCTAssertNil(model.locationIssue)

        manager.status = .authorizedWhenInUse
        model.locationManagerDidChangeAuthorization(manager)
        XCTAssertTrue(model.isLocating)
        model.locationManager(manager, didUpdateLocations: [zurichFix])

        XCTAssertFalse(model.isLocating)
        XCTAssertNil(model.focusRequest, "The map stays where it is")
        XCTAssertEqual(model.selectedScooterID, parked.id)
        XCTAssertNotNil(model.walkingSummary(for: parked))

        // Once allowed, a fix that does not come in time is still reported.
        let slowManager = StubLocationManager(status: .notDetermined)
        let slow = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: slowManager,
            defaults: isolatedDefaults(),
            locationTimeout: .milliseconds(50)
        )
        slow.focusOnUser()
        slowManager.status = .authorizedWhenInUse
        slow.locationManagerDidChangeAuthorization(slowManager)
        let timedOut = await waitUntil { slow.locationIssue == .notFound }
        XCTAssertTrue(timedOut)
        XCTAssertFalse(slow.isLocating)
    }

    /// The approximate location is never good enough: the card says that, not that the rider was not found.
    func testWithoutPreciseLocationTheCardSaysItIsNeeded() async {
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        manager.accuracy = .reducedAccuracy
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: manager,
            defaults: isolatedDefaults(),
            locationTimeout: .milliseconds(50)
        )
        func fix(accuracy: CLLocationAccuracy) -> CLLocation {
            CLLocation(
                coordinate: CLLocationCoordinate2D(latitude: 47.3769, longitude: 8.5417),
                altitude: 0,
                horizontalAccuracy: accuracy,
                verticalAccuracy: 10,
                timestamp: Date()
            )
        }

        model.start()
        model.locationManager(manager, didUpdateLocations: [fix(accuracy: 3_000)])
        let said = await waitUntil { model.locationIssue == .imprecise }
        XCTAssertTrue(said)
        XCTAssertFalse(model.isLocating)
        XCTAssertNil(model.userLocation)

        // Another attempt takes the card away until it fails as well.
        model.focusOnUser()
        XCTAssertNil(model.locationIssue)
        let saidAgain = await waitUntil { model.locationIssue == .imprecise }
        XCTAssertTrue(saidAgain)

        // Turned on in Settings: the card goes at once, and the rider is found.
        manager.accuracy = .fullAccuracy
        model.locationManagerDidChangeAuthorization(manager)
        XCTAssertNil(model.locationIssue)
        XCTAssertTrue(model.isLocating)
        model.locationManager(manager, didUpdateLocations: [fix(accuracy: 25)])
        XCTAssertNotNil(model.userLocation)
        XCTAssertNil(model.locationIssue)

        // Turned off again: the dot does not stay where the rider was.
        manager.accuracy = .reducedAccuracy
        model.locationManagerDidChangeAuthorization(manager)
        XCTAssertNil(model.userLocation)
        let saidOnceMore = await waitUntil { model.locationIssue == .imprecise }
        XCTAssertTrue(saidOnceMore)
    }

    func testLocatingWithoutAFixInTimeReportsNotFoundUntilDismissedOrRetried() async {
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        let defaults = isolatedDefaults()
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: manager,
            defaults: defaults,
            locationTimeout: .milliseconds(50)
        )
        XCTAssertEqual(model.searchBarState, .empty)
        XCTAssertFalse(model.hasLocatedOnce)

        model.focusOnUser()
        XCTAssertTrue(model.isLocating)
        XCTAssertEqual(model.searchBarState, .locating)
        XCTAssertNil(model.locationIssue)

        let timedOut = await waitUntil { model.locationIssue == .notFound }
        XCTAssertTrue(timedOut)
        XCTAssertFalse(model.isLocating)
        XCTAssertFalse(model.hasLocatedOnce)

        model.dismissLocationIssue()
        XCTAssertNil(model.locationIssue)

        // The next attempt starts clean and brings the card back if it fails again.
        model.focusOnUser()
        XCTAssertNil(model.locationIssue)
        let timedOutAgain = await waitUntil { model.locationIssue == .notFound }
        XCTAssertTrue(timedOutAgain)

        model.locationManager(manager, didUpdateLocations: [CLLocation(
            coordinate: CLLocationCoordinate2D(latitude: 47.3769, longitude: 8.5417),
            altitude: 0,
            horizontalAccuracy: 25,
            verticalAccuracy: 10,
            timestamp: Date()
        )])

        XCTAssertNil(model.locationIssue)
        XCTAssertTrue(model.hasLocatedOnce)
        XCTAssertTrue(defaults.bool(forKey: "has-located-once"))
        XCTAssertEqual(model.focusRequest?.latitudinalMeters, 350)
        XCTAssertEqual(model.focusRequest?.longitudinalMeters, 350)
        // Located: the bar is a search field again, and the map has the dot.
        XCTAssertEqual(model.searchBarState, .empty)
        XCTAssertNotNil(model.userLocation)

        let restored = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: StubLocationManager(status: .denied),
            defaults: defaults
        )
        XCTAssertTrue(restored.hasLocatedOnce)
    }

    func testAPlaceChosenWhileTheFixWasOnItsWayKeepsTheMap() throws {
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: manager,
            defaults: isolatedDefaults()
        )
        let place = MapDestination(title: "Bern", point: GeoPoint(latitude: 46.948, longitude: 7.4474))
        let viewport = model.viewport

        model.focusOnUser()
        XCTAssertTrue(model.isLocating)
        model.focusOnAddress(place)
        let placeFocus = try XCTUnwrap(model.focusRequest)
        model.locationManager(manager, didUpdateLocations: [zurichFix])

        // The position is known from now on, and nothing moved.
        XCTAssertEqual(model.focusRequest, placeFocus)
        XCTAssertEqual(model.viewport, viewport)
        XCTAssertEqual(model.searchBarState, .place(place))
        XCTAssertEqual(model.activeOrigin, .searchedDestination(place))
        XCTAssertFalse(model.isLocating)
        XCTAssertTrue(model.hasLocatedOnce)
        XCTAssertEqual(model.userLocation, GeoPoint(zurichFix.coordinate))

        model.clearAddressSearch()
        XCTAssertEqual(model.searchBarState, .empty)

        // Near me is a new wish and moves the map again.
        model.focusOnUser()
        XCTAssertEqual(model.focusRequest?.point, GeoPoint(zurichFix.coordinate))
    }

    /// A pan, a pinch or a turn while the position is found is the later wish,
    /// as a place chosen is: the fix shows the dot and leaves the map where the
    /// rider took it. Until 25 November 2026 it moved the map away, from the
    /// last fix the map opens on as from anywhere else (week review of 24
    /// November 2026, choice 9; Android d76c2aa7). The control: the map coming
    /// to rest where its own move took it, which it reports as it reports a
    /// pan's end, counts as nothing.
    func testAMoveOfTheMapByHandWhileTheFixWasOnItsWayKeepsTheMap() throws {
        let fresh = GeoPoint(latitude: 47.3600, longitude: 8.5300)
        // Panned to Zürich's main station, a little north of where the map opened.
        let panned = MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 47.3779, longitude: 8.5402),
            span: MKCoordinateSpan(latitudeDelta: 0.003, longitudeDelta: 0.003)
        )
        for byHand in [false, true] {
            let manager = StubLocationManager(status: .authorizedWhenInUse)
            manager.cachedLocation = lastFix(accuracy: 30, age: 240)
            let model = ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: manager,
                defaults: isolatedDefaults(),
                builtInZones: []
            )

            model.start()
            let opening = try XCTUnwrap(model.focusRequest)
            XCTAssertTrue(model.isLocating)
            if byHand { model.mapMovedByHand() }
            model.updateViewport(panned, zoom: 17)
            let viewport = model.viewport

            model.locationManager(manager, didUpdateLocations: [CLLocation(
                coordinate: fresh.coordinate, altitude: 0, horizontalAccuracy: 20, verticalAccuracy: 10, timestamp: Date()
            )])

            // The position is known from now on either way.
            XCTAssertEqual(model.userLocation, fresh, "by hand: \(byHand)")
            XCTAssertFalse(model.isLocating)
            XCTAssertTrue(model.hasLocatedOnce)
            XCTAssertEqual(model.activeOrigin, .userLocation(fresh))
            if byHand {
                XCTAssertEqual(model.focusRequest, opening)
                XCTAssertEqual(model.viewport, viewport)
            } else {
                let located = try XCTUnwrap(model.focusRequest)
                XCTAssertNotEqual(located.token, opening.token)
                XCTAssertEqual(located.point, fresh)
            }

            // Near me is a new wish and moves the map again.
            model.focusOnUser()
            XCTAssertEqual(model.focusRequest?.point, fresh, "by hand: \(byHand)")
        }
    }

    func testAMoveOfTheMapByHandBeforeLocatingIsNoWishAboutTheNextFix() {
        // Moved around while the location was off, the rider then asks for Near me: the fix moves the map.
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: manager,
            defaults: isolatedDefaults()
        )
        model.mapMovedByHand()
        model.updateViewport(zurichRegion, zoom: 13)

        model.focusOnUser()
        XCTAssertTrue(model.isLocating)
        model.locationManager(manager, didUpdateLocations: [zurichFix])

        XCTAssertEqual(model.focusRequest?.point, GeoPoint(zurichFix.coordinate))
        XCTAssertEqual(model.userLocation, GeoPoint(zurichFix.coordinate))
    }

    func testAFixThatArrivesAfterNotFoundLeavesAPlaceOrCityChosenMeanwhile() async throws {
        for choosesCity in [false, true] {
            let manager = StubLocationManager(status: .authorizedWhenInUse)
            let model = ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: manager,
                defaults: isolatedDefaults(),
                locationTimeout: .milliseconds(50)
            )
            let bern = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "ch:bern" })
            let place = MapDestination(title: "Bundesplatz", point: GeoPoint(latitude: 46.9471, longitude: 7.4441))

            model.focusOnUser()
            let timedOut = await waitUntil { model.locationIssue == .notFound }
            XCTAssertTrue(timedOut)

            // A searched place, or a chip under "Closest cities".
            if choosesCity {
                model.focusOnCity(bern)
            } else {
                model.focusOnAddress(place)
            }
            let chosenFocus = try XCTUnwrap(model.focusRequest)
            let viewport = model.viewport
            model.locationManager(manager, didUpdateLocations: [zurichFix])

            XCTAssertEqual(model.focusRequest, chosenFocus, "city: \(choosesCity)")
            XCTAssertEqual(model.viewport, viewport)
            XCTAssertEqual(model.searchBarState, .place(choosesCity ? bern.destination : place))
            XCTAssertNil(model.locationIssue)
            XCTAssertTrue(model.hasLocatedOnce)

            model.clearAddressSearch()
            XCTAssertEqual(model.searchBarState, .empty)
        }
    }

    func testRefusedLocationShowsADismissibleCardUntilTheNextAttempt() {
        let manager = StubLocationManager(status: .denied)
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: manager,
            defaults: isolatedDefaults()
        )

        // Opening the app is not a locate attempt, so nothing is shown.
        model.start()
        model.locationManagerDidChangeAuthorization(manager)
        XCTAssertNil(model.locationIssue)

        model.focusOnUser()
        XCTAssertEqual(model.locationIssue, .denied)
        XCTAssertFalse(model.isLocating)
        XCTAssertEqual(model.searchBarState, .empty)

        model.dismissLocationIssue()
        XCTAssertNil(model.locationIssue)
        model.locationManagerDidChangeAuthorization(manager)
        XCTAssertNil(model.locationIssue, "An unchanged status is not a new attempt")

        model.focusOnUser()
        XCTAssertEqual(model.locationIssue, .denied)

        let restricted = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: StubLocationManager(status: .restricted),
            defaults: isolatedDefaults()
        )
        restricted.focusOnUser()
        XCTAssertEqual(restricted.locationIssue, .restricted)
    }

    func testTheRecentPlaceIsTheLastOneChosenAndOutlastsALaunch() throws {
        let suiteName = "ScootRadarTests.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defaults.removePersistentDomain(forName: suiteName)
        let store = recentPlaceStore()
        func launch() -> ScooterMapModel {
            ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: CLLocationManager(),
                defaults: defaults,
                recentPlaceStore: store,
                builtInZones: []
            )
        }
        let model = launch()
        let places = ["Zürich HB", "Bellevue", "Paradeplatz", "Stauffacher"].enumerated().map { index, title in
            MapDestination(
                title: title,
                subtitle: "Zürich",
                point: GeoPoint(latitude: 47.37 + Double(index) / 1_000, longitude: 8.54)
            )
        }
        XCTAssertNil(model.recentPlace)

        // Only the last place chosen is kept.
        for place in places {
            model.focusOnAddress(place)
        }
        XCTAssertEqual(model.recentPlace, places[3])
        XCTAssertEqual(model.searchBarState, .place(places[3]))
        XCTAssertEqual(store.load(), places[3])

        // Clearing the place from the bar keeps it in the search.
        model.clearAddressSearch()
        XCTAssertEqual(model.searchBarState, .empty)
        XCTAssertEqual(model.recentPlace, places[3])

        // The next launch offers it again, and its row chooses it as a result would.
        let nextLaunch = launch()
        XCTAssertEqual(nextLaunch.recentPlace, places[3])
        nextLaunch.chooseRecentPlace()
        XCTAssertEqual(nextLaunch.searchedDestination, places[3])
        XCTAssertEqual(nextLaunch.activeOrigin, .searchedDestination(places[3]))
        XCTAssertEqual(nextLaunch.focusRequest?.point, places[3].point)

        // Shown in the bar already, it brings the map back there.
        nextLaunch.focusRequest = nil
        nextLaunch.chooseRecentPlace()
        XCTAssertEqual(nextLaunch.focusRequest?.point, places[3].point)
        XCTAssertEqual(nextLaunch.recentPlace, places[3])

        // A city chip replaces it.
        let bern = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "ch:bern" })
        nextLaunch.chooseCity(bern)
        XCTAssertEqual(nextLaunch.recentPlace, bern.destination)
        XCTAssertEqual(launch().recentPlace, bern.destination)

        // Nothing of the places goes into UserDefaults, which backups include.
        let stored = String(describing: defaults.persistentDomain(forName: suiteName) ?? [:])
        for text in ["Paradeplatz", "Stauffacher", "Bern", "47.37"] {
            XCTAssertFalse(stored.contains(text), text)
        }
        defaults.removePersistentDomain(forName: suiteName)
    }

    func testWithoutAStoreTheRecentPlaceLastsAsLongAsTheModel() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let place = MapDestination(title: "Zürich HB", point: GeoPoint(latitude: 47.3782, longitude: 8.5402))
        model.focusOnAddress(place)
        XCTAssertEqual(model.recentPlace, place)
        XCTAssertNil(makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: []))).recentPlace)
    }

    func testForgettingTheRecentPlaceRemovesItFromTheDeviceAndLeavesTheBar() throws {
        let store = recentPlaceStore()
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            recentPlaceStore: store,
            builtInZones: []
        )
        let place = MapDestination(title: "Zürich HB", point: GeoPoint(latitude: 47.3782, longitude: 8.5402))
        model.focusOnAddress(place)
        XCTAssertTrue(FileManager.default.fileExists(atPath: store.file.path))
        let focus = model.focusRequest

        model.forgetRecentPlace()
        XCTAssertNil(model.recentPlace)
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.file.path))
        XCTAssertNil(store.load())
        // The bar and the map are left as they were.
        XCTAssertEqual(model.searchBarState, .place(place))
        XCTAssertEqual(model.focusRequest, focus)

        // Nothing is left to choose, and nothing comes back at the next launch.
        model.chooseRecentPlace()
        XCTAssertEqual(model.focusRequest, focus)
        let nextLaunch = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            recentPlaceStore: store,
            builtInZones: []
        )
        XCTAssertNil(nextLaunch.recentPlace)
    }

    func testALinkToACityDoesNotReplaceTheRecentPlace() throws {
        let store = recentPlaceStore()
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            recentPlaceStore: store,
            builtInZones: []
        )
        let bern = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "ch:bern" })
        let link = ScooterMapLink(origin: GeoPoint(latitude: bern.center.latitude, longitude: bern.center.longitude))

        // With no place chosen yet, a link leaves none.
        model.open(link)
        XCTAssertEqual(model.searchBarState, .place(bern.destination))
        XCTAssertNil(model.recentPlace)
        XCTAssertNil(store.load())

        // Nor does it replace the place the rider chose.
        let place = MapDestination(title: "Place Bellecour", point: GeoPoint(latitude: 45.7576, longitude: 4.8322))
        model.focusOnAddress(place)
        model.open(link)
        XCTAssertEqual(model.searchBarState, .place(bern.destination))
        XCTAssertEqual(model.recentPlace, place)
        XCTAssertEqual(store.load(), place)
    }

    func testARecentPlaceFileThatHoldsNoPlaceIsIgnoredAndDeleted() throws {
        let store = recentPlaceStore()
        let place = #"{"title":"Zürich HB","subtitle":"","latitude":47.3782,"longitude":8.5402,"kind":"address","isCovered":true}"#
        let files = [
            "not json",
            "{}",
            #"{"title":"Zürich HB","latitude":47.3782,"longitude":8.5402,"kind":"address","isCovered":true}"#,
            place.replacingOccurrences(of: #""title":"Zürich HB""#, with: #""title":"""#),
            place.replacingOccurrences(of: "47.3782", with: "97.3782"),
            place.replacingOccurrences(of: "8.5402", with: "-180.5"),
            place.replacingOccurrences(of: #""address""#, with: #""station""#)
        ]
        for file in files {
            try FileManager.default.createDirectory(at: store.directory, withIntermediateDirectories: true)
            try Data(file.utf8).write(to: store.file)
            let model = ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: CLLocationManager(),
                defaults: isolatedDefaults(),
                recentPlaceStore: store,
                builtInZones: []
            )
            XCTAssertNil(model.recentPlace, file)
            XCTAssertFalse(FileManager.default.fileExists(atPath: store.file.path), file)
        }

        // The file as the store writes it.
        try Data(place.utf8).write(to: store.file)
        XCTAssertEqual(
            store.load(),
            MapDestination(title: "Zürich HB", point: GeoPoint(latitude: 47.3782, longitude: 8.5402), isCovered: true)
        )
    }

    func testTheRecentPlaceFileIsLeftOutOfBackupsAndKeepsWhatThePlaceIs() throws {
        let store = recentPlaceStore()
        let uncovered = MapDestination(
            title: "Paradeplatz",
            subtitle: "Lungern OW",
            point: GeoPoint(latitude: 46.7741, longitude: 8.1558),
            isCovered: false
        )
        let bern = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "ch:bern" }).destination

        // Each write puts a new file in place, which is excluded again.
        for place in [uncovered, bern] {
            store.save(place)
            XCTAssertEqual(store.load(), place)
            let values = try URL(filePath: store.file.path).resourceValues(forKeys: [.isExcludedFromBackupKey])
            XCTAssertEqual(values.isExcludedFromBackup, true, place.title)
        }
        XCTAssertEqual(store.load()?.kind, .city)
        XCTAssertEqual(store.load()?.subtitle, bern.subtitle)

        store.save(nil)
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.file.path))
        XCTAssertNil(store.load())

        // The app's own file is in Application Support, not in UserDefaults or the caches.
        let standard = try XCTUnwrap(RecentPlaceStore.standard)
        XCTAssertEqual(standard.file.lastPathComponent, "recent-place-v1.json")
        XCTAssertEqual(standard.directory.lastPathComponent, "Application Support")
    }

    /// A place saved as "No data" by an earlier version has data where the map has some today: Manama, saved so
    /// before Hopp's feed there was added on 4 November 2026 (week review, finding 3.4). One saved as having data
    /// keeps it, as the search said: Lungern stands for a town whose feed is newer than the bundled areas (Desk [373]
    /// S-5).
    func testTheRecentPlaceHasDataAsTheMapHasItTodayNotAsWhenItWasChosen() throws {
        let store = recentPlaceStore()
        try FileManager.default.createDirectory(at: store.directory, withIntermediateDirectories: true)
        let manama = #"{"title":"Manama","subtitle":"Bahrain","latitude":26.2235,"longitude":50.5876,"kind":"address","isCovered":false}"#
        try Data(manama.utf8).write(to: store.file)
        XCTAssertEqual(store.load()?.isCovered, true)
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            recentPlaceStore: store,
            builtInZones: []
        )
        XCTAssertEqual(model.recentPlace?.isCovered, true)

        let lungern = #"{"title":"Paradeplatz","subtitle":"Lungern OW","latitude":46.7741,"longitude":8.1558,"kind":"address","isCovered":true}"#
        try Data(lungern.utf8).write(to: store.file)
        XCTAssertEqual(store.load()?.isCovered, true)
    }

    /// The build that kept the place reads whether it has data as the search said, from that day's service areas: a
    /// town whose feed is newer than the build's bundled ones still has data at the next launch, where it read "No
    /// data" (Desk [372] S-b; Android's RecentPlaceStoreTest.aPlaceKeptByThisBuildHasDataAsTheSearchSaid, 1a819ca8).
    /// Lungern stands for such a town, which the bundled areas leave out, and Zürich for a place the search said has
    /// none. Another build reads "has data" as saved, and works "No data" out again from its own bundled areas, where
    /// a feed may have come since (Desk [373] S-5).
    func testAPlaceKeptByThisBuildHasDataAsTheSearchSaid() throws {
        let directory = recentPlaceStore().directory
        func store(_ build: String) -> RecentPlaceStore { RecentPlaceStore(directory: directory, build: build) }
        let lungern = MapDestination(
            title: "Paradeplatz", subtitle: "Lungern OW", point: GeoPoint(latitude: 46.7741, longitude: 8.1558),
            isCovered: true
        )
        let zurich = MapDestination(
            title: "Bahnhofstrasse 12", subtitle: "8001 Zürich", point: GeoPoint(latitude: 47.3717, longitude: 8.5392),
            isCovered: false
        )

        store("11").save(lungern)
        XCTAssertEqual(store("11").load()?.isCovered, true)
        XCTAssertEqual(store("12").load()?.isCovered, true)
        let saved = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: store("11").file)) as? [String: Any])
        XCTAssertEqual(Set(saved.keys), ["title", "subtitle", "latitude", "longitude", "kind", "isCovered", "build"])
        XCTAssertEqual(saved["build"] as? String, "11")
        store("11").save(zurich)
        XCTAssertEqual(store("11").load()?.isCovered, false)
        XCTAssertEqual(store("12").load()?.isCovered, true)
        // Kept again by the build after, it is that build's.
        store("12").save(lungern)
        XCTAssertEqual(store("12").load()?.isCovered, true)

        // The app's own build, at the next launch.
        let app = RecentPlaceStore(directory: directory)
        app.save(lungern)
        XCTAssertEqual(RecentPlaceStore(directory: directory).load(), lungern)

        // What a build before the field kept: "has data" as saved, "No data" as the bundled areas have it, by any build.
        let before = #"{"title":"Paradeplatz","subtitle":"Lungern OW","latitude":46.7741,"longitude":8.1558,"kind":"address","isCovered":true}"#
        try Data(before.utf8).write(to: app.file)
        XCTAssertEqual(app.load()?.isCovered, true)
        XCTAssertEqual(store("11").load()?.isCovered, true)
        let zurichBefore = #"{"title":"Bahnhofstrasse 12","subtitle":"8001 Zürich","latitude":47.3717,"longitude":8.5392,"kind":"address","isCovered":false}"#
        try Data(zurichBefore.utf8).write(to: app.file)
        XCTAssertEqual(app.load()?.isCovered, true)
        XCTAssertEqual(store("11").load()?.isCovered, true)
    }

    /// A store in a directory of its own, deleted when the test ends.
    private func recentPlaceStore() -> RecentPlaceStore {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: "RecentPlaceStoreTests-\(UUID().uuidString)", directoryHint: .isDirectory)
        addTeardownBlock { try? FileManager.default.removeItem(at: directory) }
        return RecentPlaceStore(directory: directory)
    }

    func testCitiesWithScootersAreTheSixNearestToTheMapCentre() throws {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))

        let cities = model.nearbyCities
        XCTAssertEqual(
            cities.map(\.city.name),
            ["Wädenswil", "Bern", "Zürich", "Uster", "Opfikon", "Kloten"]
        )
        XCTAssertEqual(cities.map(\.distanceMeters), cities.map(\.distanceMeters).sorted())

        // A chip behaves like choosing that city as a place, and shows the whole city.
        let bern = cities[1].city
        model.chooseCity(bern)

        let place = try XCTUnwrap(model.searchedDestination)
        XCTAssertEqual(place, bern.destination)
        XCTAssertEqual(place.title, "Bern")
        XCTAssertEqual(place.kind, .city)
        XCTAssertEqual(model.activeOrigin, .searchedDestination(place))
        XCTAssertEqual(model.recentPlace, place)
        let focus = try XCTUnwrap(model.focusRequest)
        XCTAssertEqual(focus, .city(bern.center, token: focus.token))
        XCTAssertGreaterThan(focus.latitudinalMeters, 8_000)

        // The list follows the map.
        model.viewport = GeoBounds(south: 47.37, west: 8.53, north: 47.38, east: 8.55)
        XCTAssertEqual(model.nearbyCities.first?.city.name, "Zürich")
        XCTAssertEqual(model.nearbyCities.count, 6)
    }

    func testTheAddressSearchGetsTheMapCentreRoundedOnlyWhenACityOrLessIsShown() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let paris = MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 48.85837, longitude: 2.29448),
            span: MKCoordinateSpan(latitudeDelta: 0.05, longitudeDelta: 0.05)
        )

        // Zoomed out to a region or a country, the map centre says little about what is meant.
        model.updateViewport(paris, zoom: 10, zoomLevel: 9.9)
        XCTAssertNil(model.searchNear)

        // A city or less: the centre, rounded to about a kilometre.
        model.updateViewport(paris, zoom: 10, zoomLevel: 10)
        XCTAssertEqual(model.searchNear, GeoPoint(latitude: 48.86, longitude: 2.29))
        model.updateViewport(paris, zoom: 17, zoomLevel: 16.4)
        XCTAssertEqual(model.searchNear, GeoPoint(latitude: 48.86, longitude: 2.29))
    }

    func testATypedCoveredCityShowsTheWholeCityLikeItsChip() throws {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let locarno = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "ch:locarno" })

        // What the address search answers for "Locarno": the catalogue's centre.
        let answer = Data("""
        [{"lat": \(locarno.center.latitude), "lng": \(locarno.center.longitude),
          "display_name": "Locarno, Switzerland", "title": "Locarno", "subtitle": "Svizzera", "covered": true}]
        """.utf8)
        let typed = try XCTUnwrap(JSONDecoder().decode([AddressSearchResult].self, from: answer).first)
        XCTAssertEqual(typed.destination.kind, .city)
        XCTAssertEqual(typed.destination.subtitle, "Svizzera")

        model.focusOnAddress(typed.destination)
        let typedFocus = try XCTUnwrap(model.focusRequest)
        XCTAssertEqual(model.searchedDestination?.title, "Locarno")

        // The same span as the "Cities with scooters" chip.
        model.chooseCity(locarno)
        let chipFocus = try XCTUnwrap(model.focusRequest)
        XCTAssertEqual(typedFocus, .city(locarno.center, token: typedFocus.token))
        XCTAssertEqual(typedFocus.latitudinalMeters, chipFocus.latitudinalMeters)
        XCTAssertEqual(typedFocus.longitudinalMeters, chipFocus.longitudinalMeters)

        // An address, a station or a place in the city keeps the street-level view.
        let station = AddressSearchResult(
            latitude: locarno.center.latitude + 0.002, longitude: locarno.center.longitude,
            displayName: "Locarno, stazione", title: "Locarno, stazione", subtitle: "Treno", isCovered: true
        )
        XCTAssertEqual(station.destination.kind, .address)
        model.focusOnAddress(station.destination)
        XCTAssertEqual(model.focusRequest?.latitudinalMeters, 850)
        XCTAssertNil(ScooterCityCatalog.city(centredAt: GeoPoint(latitude: 46.7741, longitude: 8.1558)))
    }

    /// The battery minimum an earlier version kept is no longer read, and goes: the range is the only minimum.
    /// A battery minimum from a build before the range filter becomes the range it reaches, the same share of the
    /// 10 km the filters judge an app by when its answer names no figure, as on Android (cb0711ae; Desk [372]).
    func testAStoredBatteryMinimumIsKeptAsTheRangeItReaches() async {
        defer { ScooterUnits.current = .automatic }
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [
            scooter(id: "low", provider: "lime", battery: 59),
            scooter(id: "high", provider: "lime", latitude: 47.3775, battery: 60)
        ]))
        let defaults = isolatedDefaults()
        defaults.set("metric", forKey: "units")
        defaults.set(60, forKey: "minimum-battery")

        let model = ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: defaults, builtInZones: [])

        XCTAssertNil(defaults.object(forKey: "minimum-battery"))
        XCTAssertEqual(defaults.integer(forKey: "minimum-range"), 6_000)
        XCTAssertEqual(model.minimumRange, 6_000)
        XCTAssertTrue(model.hasActiveFilters)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.mapScooters.map(\.id), ["lime:high"])

        // The presets of those builds, in kilometres and in whole miles; none, or 0, is Any.
        for (percent, units, expected) in [(30, "metric", 3_000), (80, "metric", 8_000), (60, "imperial", 6_437),
                                           (30, "imperial", 3_219), (0, "metric", 0), (150, "metric", 10_000)] {
            let updated = isolatedDefaults()
            updated.set(units, forKey: "units")
            updated.set(percent, forKey: "minimum-battery")
            let restored = ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
                defaults: updated, builtInZones: []
            )
            XCTAssertEqual(restored.minimumRange, expected, "\(percent)% in \(units)")
            XCTAssertNil(updated.object(forKey: "minimum-battery"), "\(percent)% in \(units)")
            // Read again, by the next launch, it is the same range.
            let next = ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
                defaults: updated, builtInZones: []
            )
            XCTAssertEqual(next.minimumRange, expected, "\(percent)% in \(units), next launch")
        }
        let none = isolatedDefaults()
        _ = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: none, builtInZones: []
        )
        XCTAssertNil(none.object(forKey: "minimum-range"))
    }

    func testPassesListProvidersHereOrWithAPassAndEveryProviderOtherwise() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        model.viewport = GeoBounds(region: zurichRegion)
        // Zürich's operators, not Bird, which left it on 7 December 2026.
        let zurich = ScooterProviderCoverage.swissProviders(in: model.viewport)
        XCTAssertFalse(zurich.contains(.bird))
        XCTAssertEqual(model.passProviders, zurich)

        model.setRidePass(ProviderRidePass(enabled: true, freeMinutes: 10), for: .pony)
        XCTAssertEqual(
            model.passProviders,
            ScooterProvider.allCases.filter { zurich.contains($0) || $0 == .pony }
        )

        // Nobody operates here and no pass is set: every provider is offered.
        model.setRidePass(ProviderRidePass(), for: .pony)
        model.viewport = GeoBounds(region: lungernRegion)
        XCTAssertEqual(model.passProviders, ScooterProvider.allCases)

        model.setRidePass(ProviderRidePass(enabled: true, freeUnlock: true), for: .voi)
        XCTAssertEqual(model.passProviders, [.voi])
    }
}

extension ScooterMapModelTests {
    private var zurichRegion: MKCoordinateRegion {
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 47.3769, longitude: 8.5417),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        )
    }

    /// A good first fix in Zürich.
    private var zurichFix: CLLocation {
        CLLocation(
            coordinate: CLLocationCoordinate2D(latitude: 47.3769, longitude: 8.5417),
            altitude: 0,
            horizontalAccuracy: 25,
            verticalAccuracy: 10,
            timestamp: Date()
        )
    }

    /// Paris, a town of bikes alone: Dott's and Voi's e-bikes, and no scooters.
    private var parisRegion: MKCoordinateRegion {
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 48.8566, longitude: 2.3522),
            span: MKCoordinateSpan(latitudeDelta: 0.02, longitudeDelta: 0.02)
        )
    }

    /// Lungern has no scooter operator; Bern, Wädenswil and Zürich are the closest covered cities.
    private var lungernRegion: MKCoordinateRegion {
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 46.7741, longitude: 8.1558),
            span: MKCoordinateSpan(latitudeDelta: 0.02, longitudeDelta: 0.02)
        )
    }

    /// Without the cities' zones, as makeModel(api:).
    private func makeModel(api: any ScooterAPIClient, clock: TestClock) -> ScooterMapModel {
        ScooterMapModel(
            api: api,
            locationManager: CLLocationManager(),
            defaults: isolatedDefaults(),
            now: { clock.now },
            builtInZones: []
        )
    }

    private func timedResponse(
        generatedAt: Date,
        expiresIn: TimeInterval,
        parking: [ScooterParking] = [],
        parkingExpiresIn: TimeInterval? = nil,
        clockOffset: TimeInterval = 0
    ) -> ScooterResponse {
        let formatter = ISO8601DateFormatter()
        return ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime")],
            meta: ScooterResponseMetadata(
                partial: false,
                failedSources: [],
                generatedAt: formatter.string(from: generatedAt),
                refreshAfterSeconds: 60,
                expiresAt: formatter.string(from: generatedAt.addingTimeInterval(expiresIn)),
                parkingExpiresAt: parkingExpiresIn.map {
                    formatter.string(from: generatedAt.addingTimeInterval($0))
                }
            ),
            parking: parking,
            clockOffset: clockOffset
        )
    }

    /// Long enough for a refresh that was going to start to have reached the API.
    private func settle() async {
        try? await Task.sleep(for: .milliseconds(60))
    }
}

// The views of the main states. Nothing is compared: each state is built and
// drawn once, so a view that traps on some state fails here.
extension ScooterMapModelTests {
    func testMainStatesOfTheDockRenderWithoutCrashing() async throws {
        let origin = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        let bay = ScooterParking(id: "dott:bay", provider: "dott", name: "Rue Faidherbe",
            latitude: 47.3769, longitude: 8.5417, mandatory: true)
        let priced = Scooter(
            provider: "lime", latitude: 47.3769, longitude: 8.5417, battery: 82, rangeMeters: 24_000,
            vehicleID: "priced", deepLink: nil,
            rentalURIs: ScooterRentalURIs(ios: "https://li.me/ride", android: nil, web: nil),
            distanceMeters: 0,
            pricing: ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 35)
        )
        let clock = TestClock()
        let formatter = ISO8601DateFormatter()
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [priced, scooter(id: "bare", provider: "bird", battery: nil)],
            meta: ScooterResponseMetadata(
                partial: true,
                failedSources: ["national:voi_zurich"],
                generatedAt: formatter.string(from: clock.now),
                truncated: true,
                totalVehicles: 5_412,
                parkingStatus: "stale",
                expiresAt: formatter.string(from: clock.now.addingTimeInterval(300))
            ),
            parking: [bay]
        ))
        let model = makeModel(api: api, clock: clock)

        guard case .finding = model.dock else { return XCTFail("Expected the first load") }
        assertRenders(ScooterControlDock(model: model), "finding")

        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        guard case .summary = model.dock else { return XCTFail("Expected the summary") }
        assertRenders(ScooterControlDock(model: model), "summary with notices")

        // The scooter card: without an origin and without a price, then with everything.
        model.selectScooter("bird:bare")
        guard case .scooter = model.dock else { return XCTFail("Expected the scooter card") }
        assertRenders(ScooterControlDock(model: model), "scooter without origin, price or link")
        model.userLocation = origin
        model.setRidePass(ProviderRidePass(enabled: true, freeUnlock: true, freeMinutes: 5), for: .lime)
        model.selectScooter("lime:priced")
        assertRenders(ScooterControlDock(model: model), "scooter with a pass")
        model.searchedDestination = MapDestination(title: "Zürich HB", point: origin)
        assertRenders(ScooterControlDock(model: model), "scooter from a place")
        model.searchedDestination = nil

        model.selectParking(bay.id)
        guard case .parking = model.dock else { return XCTFail("Expected the bay card") }
        assertRenders(ScooterControlDock(model: model), "parking bay")

        // One provider chosen: its chip is the selected one, with its count.
        model.clearSelection()
        model.showProviders([.lime])
        guard case let .summary(chosen) = model.dock else { return XCTFail("Expected the summary") }
        XCTAssertEqual(chosen.chips.filter(\.isSelected).map(\.provider), [.lime])
        assertRenders(ScooterControlDock(model: model), "summary with a provider chosen")

        // Filters that hide everything.
        model.showProviders([.pony])
        guard case .filtersHideEverything = model.dock else { return XCTFail("Expected the filters card") }
        assertRenders(ScooterControlDock(model: model), "filters hide everything")
        model.resetFilters()
        model.selectParking(bay.id)

        // A failed refresh: in the dock, and at the top of a card.
        await api.setFailure(.offline)
        model.retryLoad()
        let refreshFailed = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(refreshFailed)
        assertRenders(ScooterControlDock(model: model), "parking bay while offline")
        model.clearSelection()
        assertRenders(ScooterControlDock(model: model), "refresh failed")

        // Out of date: the data expired and the refresh after that failed.
        clock.advance(400)
        model.retryLoad()
        let expired = await waitUntil {
            guard await api.snapshot().calls == 3 else { return false }
            if case .outOfDate = model.loadIssue { return !model.isLoading }
            return false
        }
        XCTAssertTrue(expired)
        guard case .outOfDate = model.dock else { return XCTFail("Expected the out-of-date card") }
        assertRenders(ScooterControlDock(model: model), "out of date")

        // Outside coverage.
        let outsideAPI = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let outside = makeModel(api: outsideAPI)
        outside.updateViewport(lungernRegion, zoom: 14)
        let outsideLoaded = await waitUntil { await outsideAPI.snapshot().calls == 1 && outside.lastUpdated != nil && !outside.isLoading }
        XCTAssertTrue(outsideLoaded)
        guard case .outsideCoverage = outside.dock else { return XCTFail("Expected the coverage card") }
        assertRenders(ScooterControlDock(model: outside), "outside coverage")

        // A first load that failed.
        let failing = StubScooterAPI(response: ScooterResponse(vehicles: []))
        await failing.setFailure(.httpStatus(503))
        let waiting = makeModel(api: failing)
        waiting.refresh()
        let failed = await waitUntil { await failing.snapshot().calls == 1 && waiting.loadIssue != nil && !waiting.isLoading }
        XCTAssertTrue(failed)
        guard case .waiting = waiting.dock else { return XCTFail("Expected the waiting dock") }
        assertRenders(ScooterControlDock(model: waiting), "waiting")
    }

    /// With very large text a card can be taller than the room above the dock
    /// and scrolls. Opening one in a dock already on screen froze the app. A
    /// screen that kept updating itself would freeze it as surely: the card
    /// updates the map a few times as it opens, and then nothing moves.
    func testATallCardOpensOnTheMapScreenWithVeryLargeText() async throws {
        let tall = Scooter(
            provider: "publibike", latitude: 47.3769, longitude: 8.5417, battery: 82, rangeMeters: 24_000,
            vehicleID: "tall", deepLink: nil,
            rentalURIs: ScooterRentalURIs(ios: "https://publibike.ch/ride", android: nil, web: nil),
            distanceMeters: 0,
            pricing: ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 35)
        )
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [tall]))
        let model = makeModel(api: api)
        model.userLocation = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(x: 0, y: 0, width: 402, height: 874)
        window.rootViewController = UIHostingController(
            rootView: ScooterMapScreen(model: model).environment(\.dynamicTypeSize, .accessibility3)
        )
        window.isHidden = false
        defer { window.isHidden = true }
        window.layoutIfNeeded()
        try await Task.sleep(for: .milliseconds(600))
        guard case .summary = model.dock else { return XCTFail("Expected the summary") }
        func map(in view: UIView) -> MKMapView? {
            (view as? MKMapView) ?? view.subviews.lazy.compactMap(map(in:)).first
        }
        let mapView = try XCTUnwrap(map(in: window))
        let coordinator = try XCTUnwrap(mapView.delegate as? ScooterMapView.Coordinator)

        let watchdog = MainThreadWatchdog("The map screen froze while a tall card opened with very large text")
        defer { watchdog.cancel() }
        let before = (updates: coordinator.updates, regionChanges: coordinator.regionChanges)
        model.selectScooter("publibike:tall")
        try await Task.sleep(for: .seconds(1))
        guard case .scooter = model.dock else { return XCTFail("Expected the scooter card") }

        // A few updates as the card opens; 3 on iOS 27, none of them moving the map.
        let opened = (updates: coordinator.updates, regionChanges: coordinator.regionChanges)
        XCTAssertLessThanOrEqual(opened.updates - before.updates, 10, "Updates of the map as the card opened")
        XCTAssertLessThanOrEqual(opened.regionChanges - before.regionChanges, 1, "Moves of the map as the card opened")

        // Then a second at rest: the dock keeps its height and the map its place. A
        // timer of the model's may fire in it on a runner that stalled, never more.
        var dockTops: Set<CGFloat?> = [coordinator.parent.bottomChromeTop]
        for _ in 0..<20 {
            try await Task.sleep(for: .milliseconds(50))
            dockTops.insert(coordinator.parent.bottomChromeTop)
        }
        XCTAssertLessThanOrEqual(coordinator.updates - opened.updates, 2, "Updates of the map once the card was open")
        XCTAssertLessThanOrEqual(coordinator.regionChanges - opened.regionChanges, 0, "Moves of the map once the card was open")
        XCTAssertLessThanOrEqual(dockTops.count, 1, "Heights of the dock once the card was open: \(dockTops)")
    }

    /// With very large text the zones' legend over a tall card keeps between the card and the
    /// search bar, and scrolls there. Taller than that room, it went up under the search bar, and
    /// the chrome, taller than the window, pushed the dock past the window's foot (4 November 2026).
    func testTheZonesLegendKeepsBetweenTheSearchBarAndATallCardWithVeryLargeText() async throws {
        let tall = Scooter(
            provider: "publibike", latitude: 47.3769, longitude: 8.5417, battery: 82, rangeMeters: 24_000,
            vehicleID: "tall", deepLink: nil,
            rentalURIs: ScooterRentalURIs(ios: "https://publibike.ch/ride", android: nil, web: nil),
            distanceMeters: 0,
            pricing: ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 35)
        )
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [tall]))
        // With Zürich's own zones, which the legend names and credits.
        let model = ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: isolatedDefaults())
        model.userLocation = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertFalse(model.mapRuleZones.isEmpty, "Zürich's zones, for the legend")

        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(x: 0, y: 0, width: 402, height: 874)
        window.rootViewController = UIHostingController(
            rootView: ScooterMapScreen(model: model).environment(\.dynamicTypeSize, .accessibility3)
        )
        window.isHidden = false
        defer { window.isHidden = true }
        window.layoutIfNeeded()
        try await Task.sleep(for: .milliseconds(600))
        func map(in view: UIView) -> MKMapView? {
            (view as? MKMapView) ?? view.subviews.lazy.compactMap(map(in:)).first
        }
        let mapView = try XCTUnwrap(map(in: window))
        let coordinator = try XCTUnwrap(mapView.delegate as? ScooterMapView.Coordinator)

        let watchdog = MainThreadWatchdog("The map screen froze while a tall card opened under the zones' legend")
        defer { watchdog.cancel() }
        model.selectScooter("publibike:tall")
        try await Task.sleep(for: .seconds(1))
        guard case .scooter = model.dock else { return XCTFail("Expected the scooter card") }

        let search = coordinator.parent.interactionExclusionFrame
        let frames = coordinator.parent.bottomChromeFrames
        XCTAssertEqual(frames.count, 3, "The locate button, the legend and the dock")
        let legend = frames[1], dock = frames[2]
        XCTAssertFalse(legend.isNull, "The legend shown")
        XCTAssertGreaterThanOrEqual(legend.minY, search.maxY, "The legend \(legend) under the search bar \(search)")
        XCTAssertLessThanOrEqual(legend.maxY, dock.minY, "The legend \(legend) over the dock \(dock)")
        XCTAssertLessThanOrEqual(dock.maxY, window.bounds.maxY, "The dock \(dock) past the window's foot")
    }

    func testTheNamesOnTheMapGrowWithVeryLargeTextAndKeepTheirSizeOtherwise() async throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        func map(in view: UIView) -> MKMapView? {
            (view as? MKMapView) ?? view.subviews.lazy.compactMap(map(in:)).first
        }
        for (size, height) in [(DynamicTypeSize.large, ScooterMapLook.pillHeight), (.accessibility3, 2 * ScooterMapLook.pillHeight)] {
            // In the upper half of the map: with very large text the buttons,
            // the legend and the dock cover the lower half, and a name that
            // has no room there is left out.
            let near = Scooter(
                provider: "voi", latitude: 47.3803, longitude: 8.5417, battery: 82, rangeMeters: 24_000,
                vehicleID: "near", deepLink: nil,
                rentalURIs: ScooterRentalURIs(ios: "https://voi.com/ride", android: nil, web: nil),
                distanceMeters: 0,
                pricing: ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 35)
            )
            let api = StubScooterAPI(response: ScooterResponse(vehicles: [near]))
            let model = makeModel(api: api)
            model.userLocation = GeoPoint(latitude: 47.3779, longitude: 8.5417)
            model.updateViewport(zurichRegion, zoom: 16)
            let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
            XCTAssertTrue(loaded)

            let window = UIWindow(windowScene: scene)
            window.frame = CGRect(x: 0, y: 0, width: 402, height: 874)
            window.rootViewController = UIHostingController(
                rootView: ScooterMapScreen(model: model).environment(\.dynamicTypeSize, size)
            )
            window.isHidden = false
            defer { window.isHidden = true }
            window.layoutIfNeeded()
            let mapView = try XCTUnwrap(map(in: window))
            // At street level, where the nearest scooter of each provider carries its name.
            let street = MKCoordinateRegion(
                center: CLLocationCoordinate2D(latitude: 47.3769, longitude: 8.5417),
                latitudinalMeters: 500,
                longitudinalMeters: 500
            )
            ScooterMapCameraPolicy.setRegionPreservingPerspective(street, on: mapView, animated: false)
            func nameFrames() -> [CGRect] {
                mapView.annotations
                    .compactMap { mapView.view(for: $0) as? ScooterAnnotationView }
                    .compactMap { view in view.pillFrame.map { view.convert($0, to: nil) } }
            }
            // The map adds the scooter and its name over the next turns of the main loop, later on a busy
            // simulator: a fixed second was sometimes too short.
            let named = await waitUntil(attempts: 400) {
                let frames = nameFrames()
                return frames.count == 1 && abs(frames[0].height - height) < 0.01
            }
            XCTAssertTrue(named, "\(size): \(nameFrames())")
            let coordinator = try XCTUnwrap(mapView.delegate as? ScooterMapView.Coordinator)
            let names = nameFrames()
            // Converted to the window, a frame's height may be off in its last digits.
            XCTAssertEqual(names.count, 1, "\(size), \(mapView.region.span)")
            XCTAssertEqual(names.first?.height ?? 0, height, accuracy: 0.01, "\(size)")
            // Clear of what floats over the map.
            let chrome = coordinator.parent.bottomChromeFrames + [coordinator.parent.interactionExclusionFrame]
            for name in names {
                for frame in chrome where !frame.isNull {
                    XCTAssertFalse(name.intersects(frame), "\(size): the name \(name) under \(frame)")
                }
            }
        }
    }

    func testMapOpensSlightlyTiltedAndKeepsItsTiltWhenTheAppMovesIt() throws {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let window = try window(showing: ScooterMapScreen(model: model))
        defer { window.isHidden = true }
        func map(in view: UIView) -> MKMapView? {
            (view as? MKMapView) ?? view.subviews.lazy.compactMap(map(in:)).first
        }
        let mapView = try XCTUnwrap(map(in: window))

        // By the least MapKit keeps: a smaller tilt is flat again after a zoom.
        XCTAssertEqual(mapView.camera.pitch, 20, accuracy: 0.1)
        XCTAssertTrue(mapView.isPitchEnabled)

        ScooterMapCameraPolicy.setRegionPreservingPerspective(zurichRegion, on: mapView, animated: false)
        XCTAssertEqual(mapView.camera.pitch, 20, accuracy: 0.1)

        // As it keeps the one two fingers give it.
        let tilted = mapView.camera.copy() as! MKMapCamera
        tilted.pitch = 30
        mapView.setCamera(tilted, animated: false)
        ScooterMapCameraPolicy.setRegionPreservingPerspective(zurichRegion, on: mapView, animated: false)
        XCTAssertEqual(mapView.camera.pitch, 30, accuracy: 0.1)
    }

    /// The appearance is the window's, so a sheet over the screen has it too.
    func testChosenAppearanceIsThatOfTheWholeWindow() async throws {
        let clock = TestClock()
        // Night in Switzerland, where the map opens.
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-10-24T23:00:00+02:00"))
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])), clock: clock)
        let window = try window(showing: ScooterMapScreen(model: model))
        defer { window.isHidden = true }
        let night = await waitUntil { window.overrideUserInterfaceStyle == .dark }
        XCTAssertTrue(night)

        model.appearance = .light
        let light = await waitUntil { window.overrideUserInterfaceStyle == .light }
        XCTAssertTrue(light)

        model.appearance = .dark
        let dark = await waitUntil { window.overrideUserInterfaceStyle == .dark }
        XCTAssertTrue(dark)

        // System gives the choice back to the iPhone.
        model.appearance = .system
        let system = await waitUntil { window.overrideUserInterfaceStyle == .unspecified }
        XCTAssertTrue(system)
    }

    /// The layout of a window `width` points across, from either layout.
    private func layouts(
        width: CGFloat,
        regularWidth: Bool = true,
        regularHeight: Bool = true,
        largeText: Bool = false
    ) -> [ScooterChromeLayout] {
        [ScooterChromeLayout.dock, .panel].map {
            ScooterChromeLayout.resolve(
                width: width,
                regularWidth: regularWidth,
                regularHeight: regularHeight,
                largeText: largeText,
                current: $0
            )
        }
    }

    func testEveryPhoneKeepsItsDockUprightAndSideways() {
        for largeText in [false, true] {
            // Upright an iPhone is compact across; the widest is 440 pt.
            for width: CGFloat in [320, 375, 390, 393, 402, 414, 428, 430, 440] {
                XCTAssertEqual(
                    layouts(width: width, regularWidth: false, largeText: largeText), [.dock, .dock], "\(width)"
                )
                // However it is described, it is narrower than a panel and a map.
                XCTAssertEqual(layouts(width: width, largeText: largeText), [.dock, .dock], "\(width)")
            }
            // Sideways it is compact up and down, the larger ones regular across.
            for width: CGFloat in [568, 667, 736, 812, 844, 852, 874, 896, 926, 932, 956] {
                XCTAssertEqual(
                    layouts(width: width, regularWidth: false, regularHeight: false, largeText: largeText),
                    [.dock, .dock],
                    "\(width)"
                )
                XCTAssertEqual(
                    layouts(width: width, regularHeight: false, largeText: largeText), [.dock, .dock], "\(width)"
                )
            }
        }
    }

    func testTheDuoKeepsItsDockOnItsCoverAndUprightInside() {
        // The cover upright and sideways, the inner display upright, and with
        // its bar down the side: too narrow whatever the size classes say.
        for width: CGFloat in [466, 678, 330, 669] {
            for largeText in [false, true] {
                XCTAssertEqual(layouts(width: width, largeText: largeText), [.dock, .dock], "\(width)")
                XCTAssertEqual(
                    layouts(width: width, regularWidth: false, largeText: largeText), [.dock, .dock], "\(width)"
                )
            }
        }
    }

    func testTheOpenDuoShowsThePanel() {
        // 951 pt across, less its 60 pt bar down the side.
        XCTAssertEqual(layouts(width: 891), [.panel, .panel])
        XCTAssertEqual(layouts(width: 891, largeText: true), [.panel, .panel])
    }

    func testAnIPadShowsThePanelWhenTheMapStillHasRoomBesideIt() {
        // iPad mini upright keeps the dock, even turned from sideways.
        XCTAssertEqual(layouts(width: 744), [.dock, .dock])
        XCTAssertEqual(layouts(width: 744, largeText: true), [.dock, .dock])
        for width: CGFloat in [820, 1032, 1180, 1376] {
            XCTAssertEqual(layouts(width: width), [.panel, .panel], "\(width)")
            XCTAssertEqual(layouts(width: width, largeText: true), [.panel, .panel], "\(width)")
        }
        // A window compact one way or the other has the dock, however wide.
        XCTAssertEqual(layouts(width: 1376, regularWidth: false), [.dock, .dock])
        XCTAssertEqual(layouts(width: 1376, regularHeight: false), [.dock, .dock])
    }

    func testAWindowResizedAcrossTheThresholdDoesNotFlipBackAndForth() {
        // A 380 pt panel and 380 pt of map: the panel opens with 20 pt to
        // spare, and stays until the map would get less than 380.
        XCTAssertEqual(layouts(width: 779), [.dock, .panel])
        XCTAssertEqual(layouts(width: 780), [.panel, .panel])
        XCTAssertEqual(layouts(width: 760), [.dock, .panel])
        XCTAssertEqual(layouts(width: 759), [.dock, .dock])

        // With very large text the panel is 420 pt.
        XCTAssertEqual(ScooterChromeLayout.panelWidth(largeText: false), 380)
        XCTAssertEqual(ScooterChromeLayout.panelWidth(largeText: true), 420)
        XCTAssertEqual(layouts(width: 819, largeText: true), [.dock, .panel])
        XCTAssertEqual(layouts(width: 820, largeText: true), [.panel, .panel])
        XCTAssertEqual(layouts(width: 800, largeText: true), [.dock, .panel])
        XCTAssertEqual(layouts(width: 799, largeText: true), [.dock, .dock])
    }

    /// Apple's logo and Legal link sit in the map's leading margin, which a
    /// panel moves past itself; on a phone the margins are MapKit's.
    func testAPanelMovesTheMapsLeadingMarginPastItAndAPhoneLeavesItAlone() async throws {
        func map(in view: UIView) -> MKMapView? {
            (view as? MKMapView) ?? view.subviews.lazy.compactMap(map(in:)).first
        }

        let phone = try window(showing: ScooterMapScreen(
            model: makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        ))
        defer { phone.isHidden = true }
        let phoneMap = try XCTUnwrap(map(in: phone))
        let resting = phoneMap.directionalLayoutMargins
        try await Task.sleep(for: .milliseconds(300))
        XCTAssertEqual(phoneMap.directionalLayoutMargins, resting)
        XCTAssertLessThan(phoneMap.directionalLayoutMargins.leading, 100)

        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let large = UIWindow(windowScene: scene)
        large.frame = CGRect(x: 0, y: 0, width: 1376, height: 1032)
        large.rootViewController = UIHostingController(
            rootView: ScooterMapScreen(model: makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: []))))
                .environment(\.horizontalSizeClass, .regular)
                .environment(\.verticalSizeClass, .regular)
        )
        large.isHidden = false
        defer { large.isHidden = true }
        large.layoutIfNeeded()
        let largeMap = try XCTUnwrap(map(in: large))
        // 16 pt from the edge, 380 pt of panel, and 16 pt to spare.
        let moved = await waitUntil { largeMap.directionalLayoutMargins.leading >= 16 + 380 + 16 }
        XCTAssertTrue(moved, "\(largeMap.directionalLayoutMargins)")
    }

    /// A window of the size of a phone with the view on screen in it.
    private func window(showing view: some View) throws -> UIWindow {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(x: 0, y: 0, width: 402, height: 874)
        window.rootViewController = UIHostingController(rootView: view)
        window.isHidden = false
        window.layoutIfNeeded()
        return window
    }

    func testTypingInTheSearchFieldCountsAsInteraction() throws {
        let search = SwissAddressSearchModel()
        var edits = 0
        let window = try window(showing: ScooterSearchPanel(
            searchModel: search, autofocus: false, onSelect: { _ in },
            onEdit: { edits += 1 }, onUseCurrentLocation: {}, onCancel: {}
        ))
        defer { window.isHidden = true }
        func field(in view: UIView) -> UITextField? {
            if let text = view as? UITextField { return text }
            return view.subviews.lazy.compactMap { field(in: $0) }.first
        }
        let input = try XCTUnwrap(field(in: window))
        input.insertText("Z")
        XCTAssertEqual(search.query, "Z")
        XCTAssertGreaterThan(edits, 0)
    }

    func testTopOfTheMapRendersWithoutCrashing() {
        let covered = MapDestination(title: "Zürich HB", point: GeoPoint(latitude: 47.3782, longitude: 8.5402))
        let uncovered = MapDestination(
            title: "Paradeplatz",
            subtitle: "Lungern OW",
            point: GeoPoint(latitude: 46.7741, longitude: 8.1558)
        )
        for state in [ScooterSearchBarState.empty, .place(covered), .place(uncovered), .locating] {
            assertRenders(
                ScooterSearchIsland(
                    state: state,
                    isSearching: .constant(false),
                    hasActiveFilters: state == .locating,
                    onSelect: { _ in },
                    onClear: {},
                    onUseCurrentLocation: {},
                    onShowFilters: {},
                    onShowSettings: {}
                ),
                "search bar: \(state.title)"
            )
        }

        // The open search with the place chosen last, with scooter data and without.
        for place in [covered, uncovered] {
            assertRenders(
                ScooterSearchPanel(
                    recentPlace: place,
                    nearbyCities: Array(ScooterCityCatalog.cities.prefix(3)),
                    autofocus: false,
                    onSelect: { _ in },
                    onUseCurrentLocation: {},
                    onCancel: {}
                ),
                "open search: \(place.title)"
            )
        }

        for failure in ScooterLoadFailure.allCases {
            assertRenders(
                MapStatusBanner(message: failure.message, actionTitle: String(localized: "Try again"), action: {}),
                "banner: \(failure.rawValue)"
            )
        }

        // German has the longest reasons and the longest button.
        if let german = Bundle.main.path(forResource: "de", ofType: "lproj").flatMap(Bundle.init(path:)) {
            for failure in ScooterLoadFailure.allCases {
                assertRenders(
                    MapStatusBanner(
                        message: german.localizedString(forKey: failure.message, value: nil, table: nil),
                        actionTitle: german.localizedString(forKey: "Try again", value: nil, table: nil),
                        action: {}
                    ),
                    "German banner: \(failure.rawValue)"
                )
            }
        }

        for issue in [ScooterLocationIssue.denied, .restricted, .notFound] {
            assertRenders(
                LocationIssueCard(issue: issue, onOpenSettings: {}, onSearchPlace: {}, onRetry: {}, onDismiss: {}),
                "location card: \(issue)"
            )
        }

        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        assertRenders(FloatingMapControls(model: model), "Near me")
    }

    /// Draws the view off screen in light appearance at the standard text
    /// size, in dark appearance with very large text, and on a narrow phone at
    /// the largest size before the layouts for very large text take over; then
    /// at both ends of the widths an iPad gives it, in a window narrower than
    /// any phone and on a wide one.
    private func assertRenders(
        _ view: some View,
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let passes: [(ColorScheme, DynamicTypeSize, CGFloat)] = [
            (.light, .large, 390), (.dark, .accessibility3, 390), (.light, .xxxLarge, 375),
            (.light, .large, 320), (.dark, .accessibility3, 320), (.light, .large, 466), (.dark, .accessibility3, 466)
        ]
        for (scheme, size, width) in passes {
            let renderer = ImageRenderer(
                content: view
                    .frame(width: width)
                    .environment(\.colorScheme, scheme)
                    .environment(\.dynamicTypeSize, size)
            )
            let image = renderer.uiImage
            XCTAssertGreaterThan(image?.size.height ?? 0, 0, "\(name), \(scheme), \(size)", file: file, line: line)
        }
    }

    /// Beside its button a long reason was cut after three lines as soon as the
    /// text was larger than standard.
    func testTheLoadFailedBannerShowsItsWholeSentenceAtEveryTextSize() throws {
        let german = try XCTUnwrap(Bundle.main.path(forResource: "de", ofType: "lproj").flatMap(Bundle.init(path:)))
        let sentence = german.localizedString(
            forKey: "ScootRadar is busy right now. Try again in a moment.", value: nil, table: nil
        )
        let button = german.localizedString(forKey: "Try again", value: nil, table: nil)
        XCTAssertTrue(sentence.hasPrefix("ScootRadar ist"), sentence)

        // A 375 pt phone leaves the banner 351 pt.
        func height(_ message: String, _ size: DynamicTypeSize) -> CGFloat {
            ImageRenderer(
                content: MapStatusBanner(message: message, actionTitle: button, action: {})
                    .frame(width: 351)
                    .environment(\.dynamicTypeSize, size)
            ).uiImage?.size.height ?? 0
        }

        let standard = height(sentence, .large)
        XCTAssertGreaterThan(standard, height("Kurz.", .large), "Three lines beside the button")
        for size in [DynamicTypeSize.xLarge, .xxLarge, .xxxLarge, .accessibility3] {
            XCTAssertGreaterThan(height(sentence, size), standard, "\(size)")
        }
        // Nothing caps the lines: twice the text is taller at every size.
        for size in DynamicTypeSize.allCases {
            XCTAssertGreaterThan(height("\(sentence) \(sentence)", size), height(sentence, size), "\(size)")
        }
    }
}

extension ScooterMapModelTests {
    func testALinkToACityOpensItLikeTheSearchAndTheFirstFixLeavesTheMapThere() throws {
        let bern = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "ch:bern" })
        let link = ScooterMapLink(origin: GeoPoint(latitude: bern.center.latitude, longitude: bern.center.longitude))
        // The link may open the app before it starts locating, or after.
        for linkFirst in [true, false] {
            let manager = StubLocationManager(status: .authorizedWhenInUse)
            let model = ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: manager,
                defaults: isolatedDefaults()
            )
            if linkFirst {
                model.open(link)
                model.start()
            } else {
                model.start()
                model.open(link)
            }
            let linkedFocus = try XCTUnwrap(model.focusRequest)
            XCTAssertEqual(linkedFocus.point, bern.center, "link first: \(linkFirst)")
            XCTAssertEqual(model.searchBarState, .place(bern.destination), "link first: \(linkFirst)")

            model.locationManager(manager, didUpdateLocations: [zurichFix])
            XCTAssertEqual(model.focusRequest, linkedFocus, "link first: \(linkFirst)")
            XCTAssertEqual(model.userLocation, GeoPoint(zurichFix.coordinate))
            XCTAssertEqual(model.activeOrigin, .searchedDestination(bern.destination))
        }
    }

    func testALinkToAnyOtherPointMovesTheMapWithoutChoosingAPlace() throws {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let point = GeoPoint(latitude: 46.2, longitude: 6.15)
        model.open(ScooterMapLink(origin: point, minimumRange: 5_000))
        let focus = try XCTUnwrap(model.focusRequest)
        XCTAssertEqual(focus.point, point)
        XCTAssertFalse(focus.keepsZoom)
        XCTAssertNil(model.searchedDestination)
        XCTAssertGreaterThan(model.minimumRange, 0)
    }

    func testALinkToAnyOtherPointClearsTheSearchedPlaceFromTheBar() throws {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let bellecour = MapDestination(title: "Place Bellecour", point: GeoPoint(latitude: 45.7576, longitude: 4.8322))
        model.focusOnAddress(bellecour)
        XCTAssertEqual(model.searchBarState, .place(bellecour))

        // Geneva, but not its town's centre (Donkey's bikes made it a town): the map moves there and the bar no longer
        // names Bellecour.
        let geneva = GeoPoint(latitude: 46.2, longitude: 6.15)
        XCTAssertNil(ScooterCityCatalog.city(linkedAt: geneva))
        model.open(ScooterMapLink(origin: geneva))
        XCTAssertEqual(try XCTUnwrap(model.focusRequest).point, geneva)
        XCTAssertNil(model.searchedDestination)
        XCTAssertEqual(model.searchBarState, .empty)

        // A city's centre still opens as the city, in place of the searched one.
        model.focusOnAddress(bellecour)
        let bern = try XCTUnwrap(ScooterCityCatalog.cities.first { $0.id == "ch:bern" })
        model.open(ScooterMapLink(origin: GeoPoint(latitude: bern.center.latitude, longitude: bern.center.longitude)))
        XCTAssertEqual(model.searchBarState, .place(bern.destination))
    }

    func testALinkWithoutAPlaceKeepsTheMapWhereItIs() {
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        model.open(ScooterMapLink())
        XCTAssertNil(model.focusRequest)
        XCTAssertEqual(model.minimumRange, 0)
    }
}

// The panel of a large window: its list of providers, its fold and the line it
// folds down to.
extension ScooterMapModelTests {
    func testTheFoldedPanelSaysInOneLineWhatTheDockShows() async throws {
        let origin = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        let bay = ScooterParking(id: "dott:bay", provider: "dott", name: "Rue Faidherbe",
            latitude: 47.3769, longitude: 8.5417, mandatory: true)
        let clock = TestClock()
        let formatter = ISO8601DateFormatter()
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "near", provider: "bird"), scooter(id: "far", provider: "lime", latitude: 47.3795)],
            meta: ScooterResponseMetadata(
                partial: false,
                failedSources: [],
                generatedAt: formatter.string(from: clock.now),
                expiresAt: formatter.string(from: clock.now.addingTimeInterval(300))
            ),
            parking: [bay]
        ))
        let model = makeModel(api: api, clock: clock)

        XCTAssertEqual(
            model.dockLine(at: clock.now),
            ScooterDockLine(mark: .progress, title: String(localized: "Finding scooters…"))
        )

        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        // With no one to walk from, the count, and how fresh it is. The map
        // is beside the line: it doesn't say "on this map".
        guard case let .summary(counted) = model.dock else { return XCTFail("Expected the summary") }
        XCTAssertNil(counted.lead)
        XCTAssertEqual(
            model.dockLine(at: clock.now),
            ScooterDockLine(mark: .symbol("scooter"), title: "2 \(String(localized: "scooters"))", status: .live)
        )

        // From the rider, the nearest scooter: how far, whose, the walk, and
        // "Live", which the dock leaves out beside it.
        model.userLocation = origin
        guard case let .summary(summary) = model.dock, let nearest = summary.lead else {
            return XCTFail("Expected the nearest scooter")
        }
        XCTAssertEqual(nearest.scooter.id, "bird:near")
        let minutes = String(format: String(localized: "%lld min"), Int64(nearest.minutes))
        let lead = model.dockLine(at: clock.now)
        XCTAssertEqual(
            lead,
            ScooterDockLine(mark: .provider(.bird), title: nearest.distance, details: ["Bird", minutes], status: .live)
        )
        XCTAssertEqual(lead.parts, [nearest.distance, "Bird", minutes, String(localized: "Live")])
        XCTAssertEqual(
            lead.accessibilityLabel,
            "\(nearest.distance), Bird, \(minutes), \(String(localized: "Live"))"
        )

        // The status ages with the data, and says so in fewer words than the dock.
        let later = model.dockLine(at: clock.now.addingTimeInterval(180))
        XCTAssertEqual(later.status, .updatedMinutesAgo(3))
        XCTAssertEqual(later.parts.last, String(format: String(localized: "%lld min ago"), Int64(3)))

        // A scooter's card: whose it is, the walk to it and how far it is,
        // each a part of its own.
        model.selectScooter("bird:near")
        guard case let .scooter(selected) = model.dock else { return XCTFail("Expected the scooter card") }
        let walk = String(
            format: String(localized: "≈%lld min walk"),
            Int64(try XCTUnwrap(model.approximateWalkingMinutes(to: selected)))
        )
        XCTAssertEqual(
            model.dockLine(at: clock.now),
            ScooterDockLine(
                mark: .provider(.bird),
                title: "Bird",
                details: [walk, try XCTUnwrap(model.formattedDistance(for: selected))]
            )
        )

        // A bay's card: the bay, where it is and the walk to it.
        model.selectParking(bay.id)
        let bayWalk = String(
            format: String(localized: "≈%lld min walk"),
            Int64(try XCTUnwrap(model.approximateWalkingMinutes(to: bay)))
        )
        XCTAssertEqual(
            model.dockLine(at: clock.now),
            ScooterDockLine(mark: .provider(.dott), title: bay.bayTitle, details: [bay.name, bayWalk])
        )

        // Filters that hide everything: how many, and which filters.
        model.clearSelection()
        model.showProviders([.pony])
        guard case let .filtersHideEverything(filters) = model.dock else { return XCTFail("Expected the filters card") }
        XCTAssertEqual(
            model.dockLine(at: clock.now),
            ScooterDockLine(mark: .symbol("line.3.horizontal.decrease"), title: filters.title, details: [filters.body])
        )
        model.resetFilters()

        // A failed refresh is said in the warning colour, at the end of the line.
        await api.setFailure(.offline)
        model.retryLoad()
        let refreshFailed = await waitUntil { await api.snapshot().calls == 2 && model.loadIssue != nil && !model.isLoading }
        XCTAssertTrue(refreshFailed)
        let offline = model.dockLine(at: clock.now)
        XCTAssertEqual(offline.title, nearest.distance)
        XCTAssertEqual(offline.status?.isWarning, true)

        // Out of date: the data expired and the refresh after that failed.
        clock.advance(400)
        model.retryLoad()
        let expired = await waitUntil {
            guard await api.snapshot().calls == 3 else { return false }
            if case .outOfDate = model.loadIssue { return !model.isLoading }
            return false
        }
        XCTAssertTrue(expired)
        XCTAssertEqual(
            model.dockLine(at: clock.now),
            ScooterDockLine(mark: .symbol("clock"), title: String(localized: "These positions are out of date"), isWarning: true)
        )

        let outsideAPI = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let outside = makeModel(api: outsideAPI)
        outside.updateViewport(lungernRegion, zoom: 14)
        let outsideLoaded = await waitUntil { await outsideAPI.snapshot().calls == 1 && outside.lastUpdated != nil && !outside.isLoading }
        XCTAssertTrue(outsideLoaded)
        XCTAssertEqual(
            outside.dockLine(at: .now),
            ScooterDockLine(mark: .symbol("map"), title: String(localized: "No scooter data here yet"))
        )

        let failing = StubScooterAPI(response: ScooterResponse(vehicles: []))
        await failing.setFailure(.httpStatus(503))
        let waiting = makeModel(api: failing)
        waiting.refresh()
        let failed = await waitUntil { await failing.snapshot().calls == 1 && waiting.loadIssue != nil && !waiting.isLoading }
        XCTAssertTrue(failed)
        XCTAssertEqual(
            waiting.dockLine(at: .now),
            ScooterDockLine(mark: .symbol("hourglass"), title: String(localized: "Waiting for scooter data"))
        )
    }

    /// The card of what is chosen on the map opens in the panel, so choosing
    /// opens a folded panel. Nothing else does: the rider folded it.
    func testChoosingAScooterOrABayUnfoldsThePanelAndNothingElseDoes() async throws {
        let bay = ScooterParking(id: "dott:bay", provider: "dott", name: "Rue Faidherbe",
            latitude: 47.3769, longitude: 8.5417, mandatory: true)
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime"), scooter(id: "two", provider: "bird")],
            parking: [bay]
        ))
        let model = makeModel(api: api)
        XCTAssertFalse(model.isPanelCollapsed)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        model.isPanelCollapsed = true
        model.showProviders([.lime])
        model.showAllProviders()
        model.refresh()
        let refreshed = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(refreshed)
        model.clearSelection()
        XCTAssertTrue(model.isPanelCollapsed)

        model.selectScooter("lime:one")
        XCTAssertFalse(model.isPanelCollapsed)

        // Folded with a card open, the panel stays folded as the card closes,
        // and opens for the next scooter.
        model.isPanelCollapsed = true
        model.selectScooter(nil)
        XCTAssertTrue(model.isPanelCollapsed)
        model.selectScooter("bird:two")
        XCTAssertFalse(model.isPanelCollapsed)

        model.isPanelCollapsed = true
        model.selectParking(bay.id)
        XCTAssertFalse(model.isPanelCollapsed)
        model.isPanelCollapsed = true
        model.clearSelection()
        XCTAssertTrue(model.isPanelCollapsed)
    }

    /// The map keeps clear of the panel by its leading margin, which a fold
    /// leaves as it is: what was in the middle of the map stays there.
    func testFoldingThePanelLeavesTheMapWhereItIs() async throws {
        func map(in view: UIView) -> MKMapView? {
            (view as? MKMapView) ?? view.subviews.lazy.compactMap(map(in:)).first
        }
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let large = UIWindow(windowScene: scene)
        large.frame = CGRect(x: 0, y: 0, width: 1376, height: 1032)
        large.rootViewController = UIHostingController(
            rootView: ScooterMapScreen(model: model)
                .environment(\.horizontalSizeClass, .regular)
                .environment(\.verticalSizeClass, .regular)
        )
        large.isHidden = false
        defer { large.isHidden = true }
        large.layoutIfNeeded()
        let mapView = try XCTUnwrap(map(in: large))
        let besidePanel = await waitUntil { mapView.directionalLayoutMargins.leading >= 16 + 380 + 16 }
        XCTAssertTrue(besidePanel, "\(mapView.directionalLayoutMargins)")
        try await Task.sleep(for: .milliseconds(300))
        let margins = mapView.directionalLayoutMargins
        let centre = mapView.centerCoordinate

        for folded in [true, false] {
            model.isPanelCollapsed = folded
            try await Task.sleep(for: .milliseconds(600))
            XCTAssertEqual(mapView.directionalLayoutMargins, margins, "folded: \(folded)")
            XCTAssertEqual(mapView.centerCoordinate.latitude, centre.latitude, accuracy: 1e-9, "folded: \(folded)")
            XCTAssertEqual(mapView.centerCoordinate.longitude, centre.longitude, accuracy: 1e-9, "folded: \(folded)")
        }
    }

    func testThePanelsProviderListAndItsFoldRenderWithoutCrashing() async throws {
        let origin = GeoPoint(latitude: 47.3779, longitude: 8.5417)
        let clock = TestClock()
        let formatter = ISO8601DateFormatter()
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "near", provider: "bird"), scooter(id: "far", provider: "lime", latitude: 47.3795)],
            // Voi operates in Zürich and its feed failed: its row is drawn as down.
            meta: ScooterResponseMetadata(
                partial: true,
                failedSources: ["national:voi_zurich"],
                generatedAt: formatter.string(from: clock.now),
                expiresAt: formatter.string(from: clock.now.addingTimeInterval(300))
            )
        ))
        let model = makeModel(api: api, clock: clock)
        assertPanelRenders(model, "finding")

        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the summary") }
        XCTAssertTrue(summary.chips.contains { $0.provider == .voi && $0.isDown })
        let open = assertPanelRenders(model, "summary with its list of providers")

        // A row of 44 pt at least for "All providers" and for each provider,
        // where the chips of a phone's dock make one row.
        let rows = CGFloat(summary.chips.count + 1)
        XCTAssertGreaterThanOrEqual(open[0], rows * 44, "\(summary.chips.count) providers")
        let phone = ImageRenderer(content: ScooterControlDock(model: model).frame(width: 380)).uiImage?.size.height ?? 0
        XCTAssertGreaterThan(open[0], phone + (rows - 2) * 44)

        // Folded, the card keeps one line and its grabber.
        model.isPanelCollapsed = true
        let folded = assertPanelRenders(model, "folded summary")
        XCTAssertLessThanOrEqual(folded[0], 80)
        for (folded, open) in zip(folded, open) {
            XCTAssertLessThan(folded, open)
        }

        model.userLocation = origin
        assertPanelRenders(model, "folded nearest scooter")
        model.showProviders([.lime])
        model.isPanelCollapsed = false
        assertPanelRenders(model, "summary with a provider chosen")
        model.showAllProviders()

        model.selectScooter("bird:near")
        XCTAssertFalse(model.isPanelCollapsed)
        assertPanelRenders(model, "scooter card")
        model.isPanelCollapsed = true
        assertPanelRenders(model, "folded scooter card")
        model.clearSelection()

        model.showProviders([.pony])
        assertPanelRenders(model, "folded, filters hide everything")
        model.resetFilters()

        clock.advance(400)
        await api.setFailure(.offline)
        model.retryLoad()
        let expired = await waitUntil {
            guard await api.snapshot().calls == 2 else { return false }
            if case .outOfDate = model.loadIssue { return !model.isLoading }
            return false
        }
        XCTAssertTrue(expired)
        assertPanelRenders(model, "folded, out of date")
    }

    /// The usual lines, the count, the nearest scooter and a scooter's card,
    /// fit one line of the 380 pt panel at the standard text size in every
    /// language, the longest included, with data an hour old. With the
    /// largest text, in the 420 pt panel, they wrap between their parts.
    func testTheUsualFoldedLinesFitOneLineOfThePanelInEveryLanguage() throws {
        defer { ScooterLanguage.current = .atLaunch }
        func height(of line: ScooterDockLine, width: CGFloat, size: DynamicTypeSize = .large) -> CGFloat {
            let renderer = ImageRenderer(
                content: FoldedDockLine(line: line)
                    .frame(width: width)
                    .environment(\.dynamicTypeSize, size)
            )
            return renderer.uiImage?.size.height ?? 0
        }
        // The panel inside the card's padding.
        let width: CGFloat = 380 - 32
        let oneLine = height(of: ScooterDockLine(mark: .symbol("scooter"), title: "1"), width: width)
        XCTAssertGreaterThan(oneLine, 0)
        // A line too long for the panel is drawn taller.
        let tooLong = ScooterDockLine(mark: .symbol("scooter"), title: "1", details: Array(repeating: "≈12 min walk", count: 5))
        XCTAssertGreaterThan(height(of: tooLong, width: width), oneLine)

        for language in ScooterLanguage.allCases {
            ScooterLanguage.current = language
            let count = 3_784.formatted(.number.locale(language.locale))
            let minutes = String(format: String(localized: "%lld min"), Int64(12))
            let walk = String(format: String(localized: "≈%lld min walk"), Int64(12))
            let lines = [
                ScooterDockLine(
                    mark: .symbol("scooter"),
                    title: "\(count) \(String(localized: "scooters"))",
                    status: .updatedMinutesAgo(59)
                ),
                ScooterDockLine(
                    mark: .provider(.publibike),
                    title: "950 m",
                    details: ["PubliBike", minutes],
                    status: .updatedMinutesAgo(59)
                ),
                ScooterDockLine(mark: .provider(.publibike), title: "PubliBike", details: [walk, "950 m"]),
            ]
            for line in lines {
                XCTAssertEqual(height(of: line, width: width), oneLine, accuracy: 1, "\(language): \(line.parts)")
                XCTAssertGreaterThan(
                    height(of: line, width: 420 - 32, size: .accessibility5), oneLine, "\(language): \(line.parts)"
                )
            }
        }
    }

    /// The line wraps as a paragraph does, but between its parts: "6 min ago"
    /// goes whole to the next row rather than leave "6" at the end of the first.
    func testTheFoldedLineWrapsBetweenItsPartsAndNeverInsideOne() {
        let row: CGFloat = 20
        func frames(_ widths: [CGFloat], in width: CGFloat) -> [CGRect] {
            PartsFlow.frames(
                of: widths.map { CGSize(width: $0, height: row) },
                in: width,
                spacing: 4,
                wrapped: { index, width in CGSize(width: width, height: row * (widths[index] / width).rounded(.up)) }
            )
        }

        // Side by side while they fit, with a space between.
        XCTAssertEqual(frames([100, 50, 80], in: 300), [
            CGRect(x: 0, y: 0, width: 100, height: row),
            CGRect(x: 104, y: 0, width: 50, height: row),
            CGRect(x: 158, y: 0, width: 80, height: row),
        ])
        // The part that doesn't fit the rest of the row starts the next one, whole.
        XCTAssertEqual(frames([100, 50, 150], in: 300), [
            CGRect(x: 0, y: 0, width: 100, height: row),
            CGRect(x: 104, y: 0, width: 50, height: row),
            CGRect(x: 0, y: row, width: 150, height: row),
        ])
        // Only a part wider than a row wraps, in rows of its own.
        XCTAssertEqual(frames([100, 450, 50], in: 300), [
            CGRect(x: 0, y: 0, width: 100, height: row),
            CGRect(x: 0, y: row, width: 300, height: 2 * row),
            CGRect(x: 0, y: 3 * row, width: 50, height: row),
        ])
        // Nothing to lay out takes no room.
        XCTAssertEqual(frames([], in: 300), [])
    }

    /// Draws the card of the panel, 380 pt wide and 420 pt with very large
    /// text, as the panel is, in light and dark appearance. Returns the
    /// heights drawn, the standard size's first.
    @discardableResult
    private func assertPanelRenders(
        _ model: ScooterMapModel,
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) -> [CGFloat] {
        let passes: [(ColorScheme, DynamicTypeSize, CGFloat)] = [
            (.light, .large, 380), (.dark, .xxxLarge, 380), (.dark, .accessibility3, 420), (.light, .accessibility5, 420)
        ]
        return passes.map { scheme, size, width in
            let renderer = ImageRenderer(
                content: ScooterControlDock(model: model, layout: .panel)
                    .frame(width: width)
                    .environment(\.colorScheme, scheme)
                    .environment(\.dynamicTypeSize, size)
            )
            let height = renderer.uiImage?.size.height ?? 0
            XCTAssertGreaterThan(height, 0, "\(name), \(scheme), \(size)", file: file, line: line)
            return height
        }
    }
}

// Where locating puts the rider on the map.
extension ScooterMapModelTests {
    /// Beside a panel, locating puts the rider in the middle of the part of
    /// the map beside it, at the first fix and again with the locate button
    /// once the map was moved. MapKit reads its margins back with the safe
    /// area added: compared with what was set, they never matched, the map
    /// was re-centred at every update, and each move stopped where it began,
    /// with the rider off the bottom of the screen.
    func testLocatingBesideThePanelPutsTheRiderInTheMiddleOfTheMapBesideIt() async throws {
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(showing: model)
        defer { window.isHidden = true }
        let besidePanel = await waitUntil { mapView.directionalLayoutMargins.leading >= 16 + 380 + 16 }
        XCTAssertTrue(besidePanel, "\(mapView.directionalLayoutMargins)")
        try await Task.sleep(for: .milliseconds(500))

        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")

        mapView.setCenter(CLLocationCoordinate2D(latitude: 47.3790, longitude: 8.5450), animated: false)
        XCTAssertFalse(isBesideThePanel(Self.rider, on: mapView))
        model.focusOnUser()
        let locatedAgain = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(locatedAgain, "\(mapView.convert(Self.rider, toPointTo: mapView))")
    }

    /// At a relaunch the model starts with the fix Core Location kept, as
    /// the panel takes its place and before SwiftUI has sized the map. The
    /// centre kept for the panel was held back by MapKit until the map had
    /// its size and then set over the move to the rider, which took the map
    /// back to where it opened, with the rider off the bottom of the screen.
    func testTheFixKeptFromBeforeLocatesTheRiderBesideThePanelAtLaunch() async throws {
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        manager.cachedLocation = fix(at: Self.rider)
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: manager,
            defaults: isolatedDefaults(),
            // As makeModel(api:).
            builtInZones: []
        )
        let (window, mapView) = try await panelWindow(showing: model)
        defer { window.isHidden = true }
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")
        XCTAssertNotNil(model.focusRequest)
        // And it stays there once the map has settled.
        try await Task.sleep(for: .milliseconds(800))
        XCTAssertTrue(isBesideThePanel(Self.rider, on: mapView), "\(mapView.convert(Self.rider, toPointTo: mapView))")
    }

    /// At a launch with a fix of a few minutes ago kept, the phone's map
    /// opens on it and every request is for scooters there: none for the
    /// place the map leaves on its way, which would take the place of the
    /// request for the fix.
    func testALastFixOfAFewMinutesAgoIsAllThePhonesMapAsksForAtLaunch() async throws {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        let point = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        manager.cachedLocation = CLLocation(
            coordinate: point.coordinate, altitude: 0, horizontalAccuracy: 30, verticalAccuracy: 10,
            timestamp: Date().addingTimeInterval(-240)
        )
        let model = ScooterMapModel(api: api, locationManager: manager, defaults: isolatedDefaults(), builtInZones: [])
        let window = try window(showing: ScooterMapScreen(model: model))
        defer { window.isHidden = true }
        let mapView = try XCTUnwrap(map(in: window))

        let arrived = await waitUntil(attempts: 400) {
            mapView.region.span.latitudeDelta < 0.05 && GeoBounds(region: mapView.region).contains(point)
        }
        XCTAssertTrue(arrived, "\(mapView.region)")
        // The first request can come later than the map's arrival on a slow runner: CI's of 20 November 2026 had
        // asked for nothing a second after it. Then a second more for any request elsewhere, such as the default view.
        let requested = await waitUntil(attempts: 400) { await !api.askedBounds().isEmpty }
        XCTAssertTrue(requested)
        try await Task.sleep(for: .seconds(1))
        let asked = await api.askedBounds()
        for bounds in asked {
            XCTAssertTrue(bounds.contains(point), "A request away from the fix: \(bounds) in \(asked)")
        }
        XCTAssertNil(model.userLocation)
    }

    /// A first fix can also come before the map is made at all: the move
    /// set out at the size the map opens with goes on to the rider beside
    /// the panel rather than stop where it was when the margins moved.
    func testAFirstFixBeforeThePanelIsInPlaceStillEndsBesideIt() async throws {
        let (model, manager) = modelLocatedByTheTest()
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        XCTAssertNotNil(model.focusRequest)
        let (window, mapView) = try await panelWindow(showing: model)
        defer { window.isHidden = true }
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")
    }

    /// On a slow runner the first layout can take longer than a move to a
    /// place was once given before it counted as over: the map, without a
    /// size when the panel took its place, then kept where it opened, with
    /// the rider off to the side. The move waits for the map's size however
    /// long that takes.
    func testAFirstFixStillEndsBesideThePanelAfterASlowFirstLayout() async throws {
        let (model, manager) = modelLocatedByTheTest()
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let (window, mapView) = try await panelWindow(showing: model, firstLayoutTaking: 2)
        defer { window.isHidden = true }
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")
    }

    /// A move to a place is made again only when the panel's leading margin
    /// moves. On a phone nothing moves it: locating, a tall card opening in
    /// the dock with very large text, and locating again from it move the
    /// map once for each place asked for, however the dock and the card
    /// grow. Made again
    /// at every change of the margins, a move under way had no bound but the
    /// changes, and the screen froze on iOS 26 as a tall card opened.
    func testATallCardOpeningInTheDockMovesTheMapOnceForEachPlaceAskedFor() async throws {
        let tall = Scooter(
            provider: "publibike", latitude: 47.3769, longitude: 8.5417, battery: 82, rangeMeters: 24_000,
            vehicleID: "tall", deepLink: nil,
            rentalURIs: ScooterRentalURIs(ios: "https://publibike.ch/ride", android: nil, web: nil),
            distanceMeters: 0,
            pricing: ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 35)
        )
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [tall]))
        let model = ScooterMapModel(
            api: api,
            locationManager: manager,
            defaults: isolatedDefaults(),
            // As makeModel(api:).
            builtInZones: []
        )
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(x: 0, y: 0, width: 402, height: 874)
        window.rootViewController = UIHostingController(
            rootView: ScooterMapScreen(model: model).environment(\.dynamicTypeSize, .accessibility3)
        )
        window.isHidden = false
        defer { window.isHidden = true }
        window.layoutIfNeeded()
        let mapView = try XCTUnwrap(map(in: window))
        let coordinator = try XCTUnwrap(mapView.delegate as? ScooterMapView.Coordinator)
        try await Task.sleep(for: .milliseconds(600))
        guard case .summary = model.dock else { return XCTFail("Expected the summary") }

        let watchdog = MainThreadWatchdog("The map screen froze while a tall card opened with very large text")
        defer { watchdog.cancel() }
        let before = coordinator.movesToPlaces
        // Beside the scooter, which stays in the little left in view above the dock.
        model.locationManager(manager, didUpdateLocations: [fix(at: CLLocationCoordinate2D(latitude: 47.3770, longitude: 8.5417))])
        // Once the map is there: its zoom then no longer changes how scooters
        // are grouped, which would close the card.
        let located = await waitUntil(attempts: 400) { mapView.region.span.latitudeDelta < 0.02 }
        XCTAssertTrue(located, "\(mapView.region.span)")
        try await Task.sleep(for: .milliseconds(500))
        XCTAssertEqual(coordinator.movesToPlaces - before, 1)

        model.selectScooter("publibike:tall")
        try await Task.sleep(for: .milliseconds(1500))
        guard case .scooter = model.dock else { return XCTFail("Expected the scooter card") }
        XCTAssertEqual(coordinator.movesToPlaces - before, 1)

        // Locating from the card with the move under way as the card stays.
        model.focusOnUser()
        try await Task.sleep(for: .milliseconds(1500))
        XCTAssertEqual(coordinator.movesToPlaces - before, 2)
    }

    /// Beside a panel a move under way is made again once for each real
    /// move of the panel's leading margin, and only a few times in all: the
    /// panel growing and shrinking with the text size over and over moves
    /// the map a few times, then leaves it where it is, and nothing moves it
    /// once the panel stops.
    func testAMoveUnderWayIsMadeAgainAFewTimesAtMostAsThePanelKeepsMoving() async throws {
        let (model, manager) = modelLocatedByTheTest()
        let textSize = TextSize()
        let (window, mapView) = try await panelWindow(showing: model, textSize: textSize)
        defer { window.isHidden = true }
        let coordinator = try XCTUnwrap(mapView.delegate as? ScooterMapView.Coordinator)
        let besidePanel = await waitUntil { mapView.directionalLayoutMargins.leading >= 16 + 380 + 16 }
        XCTAssertTrue(besidePanel, "\(mapView.directionalLayoutMargins)")
        try await Task.sleep(for: .milliseconds(500))

        let watchdog = MainThreadWatchdog("The map screen froze while the panel kept moving")
        defer { watchdog.cancel() }
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")
        let before = coordinator.movesToPlaces

        // The first change takes the map on to the rider beside the wider panel.
        textSize.size = .accessibility1
        let wider = await waitUntil { mapView.directionalLayoutMargins.leading >= 16 + 420 + 16 }
        XCTAssertTrue(wider, "\(mapView.directionalLayoutMargins)")
        try await Task.sleep(for: .milliseconds(300))
        XCTAssertEqual(coordinator.movesToPlaces - before, 1)

        for _ in 0..<12 {
            textSize.size = textSize.size == .large ? .accessibility1 : .large
            try await Task.sleep(for: .milliseconds(150))
        }
        try await Task.sleep(for: .milliseconds(500))
        let afterChanges = coordinator.movesToPlaces
        XCTAssertGreaterThan(afterChanges - before, 1)
        XCTAssertLessThanOrEqual(afterChanges - before, 6)
        try await Task.sleep(for: .milliseconds(1000))
        XCTAssertEqual(coordinator.movesToPlaces, afterChanges)
    }

    private static let rider = CLLocationCoordinate2D(latitude: 47.3720, longitude: 8.5390)

    /// A model allowed to locate that hears only the fixes the test gives
    /// it, whatever the simulator's own location is, with `vehicles` about;
    /// without the cities' zones, as makeModel(api:).
    private func modelLocatedByTheTest(vehicles: [Scooter] = []) -> (ScooterMapModel, CLLocationManager) {
        modelLocatedByTheTest(api: StubScooterAPI(response: ScooterResponse(vehicles: vehicles)))
    }

    private func modelLocatedByTheTest(api: StubScooterAPI) -> (ScooterMapModel, CLLocationManager) {
        let manager = StubLocationManager(status: .authorizedWhenInUse)
        let model = ScooterMapModel(
            api: api,
            locationManager: manager,
            defaults: isolatedDefaults(),
            builtInZones: []
        )
        return (model, manager)
    }

    private func fix(at coordinate: CLLocationCoordinate2D) -> CLLocation {
        CLLocation(coordinate: coordinate, altitude: 400, horizontalAccuracy: 5, verticalAccuracy: 5, timestamp: .now)
    }

    /// The map screen in a window of an open iPhone Duo held sideways, which
    /// is on screen, with its safe area, before the screen is put in it, as
    /// the app's window is at launch.
    private func panelWindow(
        showing model: ScooterMapModel,
        size: CGSize = CGSize(width: 951, height: 669),
        hinge: TestHinge = TestHinge(),
        firstLayoutTaking slowness: TimeInterval = 0,
        textSize: TextSize = TextSize(),
        safeArea: UIEdgeInsets = .zero,
        resizable: Bool = false
    ) async throws -> (UIWindow, MKMapView) {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: size)
        window.rootViewController = UIViewController()
        window.isHidden = false
        window.layoutIfNeeded()
        try await Task.sleep(for: .milliseconds(300))
        var slowed = false
        let host = UIHostingController(
            rootView: TextSized(textSize: textSize) { HingedScreen(model: model, hinge: hinge) }
                // Holds up the end of the first layout, between the map's
                // first update and the panel taking its place, as a slow
                // runner does.
                .background {
                    Color.clear.onGeometryChange(for: CGSize.self, of: \.size) { _ in
                        guard slowness > 0, !slowed else { return }
                        slowed = true
                        usleep(useconds_t(slowness * 1_000_000))
                    }
                }
                .environment(\.horizontalSizeClass, .regular)
                .environment(\.verticalSizeClass, .regular)
        )
        // Added to what the simulator's own screen gives the window.
        host.additionalSafeAreaInsets = safeArea
        if window.bounds.size == size, !resizable {
            window.rootViewController = host
        } else {
            // The window takes the simulator's shape: the screen gets a view
            // of the size asked for inside it. A test turns a resizable one
            // by giving it another size.
            let container = UIViewController()
            container.addChild(host)
            host.view.frame = CGRect(origin: .zero, size: size)
            container.view.addSubview(host.view)
            host.didMove(toParent: container)
            window.rootViewController = container
        }
        window.layoutIfNeeded()
        return (window, try XCTUnwrap(map(in: window)))
    }

    private func map(in view: UIView) -> MKMapView? {
        (view as? MKMapView) ?? view.subviews.lazy.compactMap(map(in:)).first
    }

    /// Whether a place is in the middle of the map right of the panel, 16 pt
    /// from the edge and 380 pt wide, within a little.
    private func isBesideThePanel(_ coordinate: CLLocationCoordinate2D, on mapView: MKMapView) -> Bool {
        let point = mapView.convert(coordinate, toPointTo: mapView)
        let middle = CGPoint(x: (16 + 380 + mapView.bounds.maxX) / 2, y: mapView.bounds.midY)
        return abs(point.x - middle.x) <= 24 && abs(point.y - middle.y) <= 24
    }
}

/// A text size a test can change while the screen is on show; none keeps
/// the one the screen is given.
@Observable
private final class TextSize {
    var size: DynamicTypeSize?
}

private struct TextSized<Content: View>: View {
    let textSize: TextSize
    @ViewBuilder let content: Content
    @Environment(\.dynamicTypeSize) private var given

    var body: some View {
        content.environment(\.dynamicTypeSize, textSize.size ?? given)
    }
}

// The fold of a partly open iPhone Duo.
extension ScooterMapModelTests {
    func testTheFoldIsTheActiveDivisionMovedIntoWindowCoordinates() {
        let screen = CGRect(x: 0, y: 24, width: 669, height: 927)
        XCTAssertEqual(
            ScooterFold.frame(among: [CGRect(x: 0, y: 441, width: 669, height: 20)], in: screen),
            CGRect(x: 0, y: 465, width: 669, height: 20)
        )
        XCTAssertNil(ScooterFold.frame(among: [], in: screen))
        // Flat, a fold has no width.
        XCTAssertNil(ScooterFold.frame(among: [CGRect(x: 465, y: 0, width: 0, height: 669)], in: screen))
        XCTAssertTrue(ScooterFold.isAcross(CGRect(x: 0, y: 465, width: 669, height: 20)))
        XCTAssertFalse(ScooterFold.isAcross(CGRect(x: 465, y: 0, width: 20, height: 669)))
    }

    func testStandingLikeALaptopTheSearchBarStartsUnderTheFold() {
        let upright = CGRect(x: 0, y: 30, width: 669, height: 921)
        XCTAssertEqual(ScooterFold.chromeTop(below: CGRect(x: 0, y: 465, width: 669, height: 20), in: upright), 455)
        XCTAssertEqual(ScooterFold.chromeTop(below: nil, in: upright), 0)
        XCTAssertEqual(ScooterFold.chromeTop(below: CGRect(x: 465, y: 0, width: 20, height: 669), in: upright), 0)
    }

    func testOpenLikeABookThePanelKeepsToItsHalf() {
        let fold = CGRect(x: 465, y: 0, width: 20, height: 669)
        // The status bar on the trailing side: the panel has room to spare.
        XCTAssertEqual(
            ScooterFold.panelWidth(380, beside: fold, in: CGRect(x: 0, y: 0, width: 891, height: 669), inset: 16, rightToLeft: false),
            380
        )
        // On the leading side, with a wider fold, the panel stops short of it.
        XCTAssertEqual(
            ScooterFold.panelWidth(
                380, beside: CGRect(x: 455, y: 0, width: 40, height: 669),
                in: CGRect(x: 60, y: 0, width: 891, height: 669), inset: 16, rightToLeft: false
            ),
            379
        )
        // Right to left the panel is on the right.
        XCTAssertEqual(
            ScooterFold.panelWidth(
                380, beside: CGRect(x: 456, y: 0, width: 40, height: 669),
                in: CGRect(x: 0, y: 0, width: 891, height: 669), inset: 16, rightToLeft: true
            ),
            379
        )
        XCTAssertEqual(
            ScooterFold.panelWidth(380, beside: CGRect(x: 200, y: 0, width: 20, height: 669), in: CGRect(x: 0, y: 0, width: 891, height: 669), inset: 16, rightToLeft: false),
            ScooterFold.minimumPanelWidth
        )
        XCTAssertEqual(
            ScooterFold.panelWidth(380, beside: CGRect(x: 0, y: 300, width: 891, height: 20), in: CGRect(x: 0, y: 0, width: 891, height: 669), inset: 16, rightToLeft: false),
            380
        )
        XCTAssertEqual(
            ScooterFold.panelWidth(380, beside: nil, in: CGRect(x: 0, y: 0, width: 891, height: 669), inset: 16, rightToLeft: false),
            380
        )
    }

    func testTheMapShowsOnTheFarSideOfAFoldFromThePanelAndAboveOneAcrossIt() {
        let book = CGRect(x: 465, y: 0, width: 20, height: 669)
        let panel = CGRect(x: 16, y: 16, width: 380, height: 300)
        XCTAssertEqual(ScooterMapCameraPolicy.side(of: book, panel: panel, rightToLeft: false), .right)
        XCTAssertEqual(ScooterMapCameraPolicy.side(of: book, panel: panel.offsetBy(dx: 539, dy: 0), rightToLeft: true), .left)
        XCTAssertEqual(ScooterMapCameraPolicy.side(of: book, panel: nil, rightToLeft: false), .right)
        XCTAssertEqual(ScooterMapCameraPolicy.side(of: book, panel: nil, rightToLeft: true), .left)
        XCTAssertEqual(ScooterMapCameraPolicy.side(of: CGRect(x: 0, y: 465, width: 669, height: 20), panel: nil, rightToLeft: false), .above)
    }

    func testBesideAFoldTheMapCentresInTheHalfItShowsOn() {
        // Open like a book: beside the panel, then past the fold.
        let besidePanel = CGRect(x: 396, y: 0, width: 555, height: 669)
        let book = CGRect(x: 465, y: 0, width: 20, height: 669)
        XCTAssertEqual(
            ScooterMapCameraPolicy.visibleRect(besidePanel, safeTop: 0, beside: book, on: .right),
            CGRect(x: 485, y: 0, width: 466, height: 669)
        )
        XCTAssertEqual(
            ScooterMapCameraPolicy.visibleRect(CGRect(x: 0, y: 0, width: 555, height: 669), safeTop: 0, beside: book, on: .left),
            CGRect(x: 0, y: 0, width: 465, height: 669)
        )

        // Standing like a laptop: the search bar and the dock lie under the
        // fold and cover nothing above it.
        let laptop = CGRect(x: 0, y: 465, width: 669, height: 20)
        let betweenSearchAndDock = CGRect(x: 0, y: 560, width: 669, height: 200)
        XCTAssertEqual(
            ScooterMapCameraPolicy.visibleRect(betweenSearchAndDock, safeTop: 30, beside: laptop, on: .above),
            CGRect(x: 0, y: 30, width: 669, height: 435)
        )
        // A search bar above the fold still covers the map.
        XCTAssertEqual(
            ScooterMapCameraPolicy.visibleRect(CGRect(x: 0, y: 110, width: 669, height: 650), safeTop: 30, beside: laptop, on: .above),
            CGRect(x: 0, y: 110, width: 669, height: 355)
        )

        // With hardly any room left beside it, the fold is let be.
        XCTAssertEqual(
            ScooterMapCameraPolicy.visibleRect(besidePanel, safeTop: 0, beside: CGRect(x: 920, y: 0, width: 20, height: 669), on: .right),
            besidePanel
        )
    }

    /// As Android's `aFoldPastAnEdgeOfTheMapLeavesTheMapAsItWas` (0777be8c): a side that ends before it starts
    /// is no room, however long the CGRect it makes.
    func testAFoldPastAnEdgeOfTheMapLeavesTheMapAsItWas() {
        func visible(_ rect: CGRect, _ fold: CGRect, _ side: ScooterMapCameraPolicy.FoldSide) -> CGRect {
            ScooterMapCameraPolicy.visibleRect(rect, safeTop: 59, beside: fold, on: side)
        }
        let phone = CGRect(x: 0, y: 100, width: 400, height: 600)
        // Across the map, above the safe area's top: 59 points from the fold down to that top.
        XCTAssertEqual(visible(phone, CGRect(x: 0, y: 0, width: 400, height: 0), .above), phone)
        // Down the map, right of it and left of it.
        XCTAssertEqual(visible(phone, CGRect(x: 450, y: 0, width: 10, height: 800), .right), phone)
        let shifted = CGRect(x: 100, y: 0, width: 500, height: 800)
        XCTAssertEqual(visible(shifted, CGRect(x: 20, y: 0, width: 10, height: 800), .left), shifted)
        // A fold inside the map still leaves the side past it.
        XCTAssertEqual(visible(shifted, CGRect(x: 400, y: 0, width: 10, height: 800), .right),
                       CGRect(x: 410, y: 0, width: 190, height: 800))
    }

    /// Open like a book, the panel on the leading half: locating puts the
    /// rider in the middle of the trailing half, not on the fold side of it,
    /// and Apple's logo goes past the fold.
    func testOpenLikeABookLocatingPutsTheRiderInTheMiddleOfTheTrailingHalf() async throws {
        let fold = CGRect(x: 465, y: 0, width: 20, height: 669)
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(showing: model, hinge: TestHinge(fold: fold))
        defer { window.isHidden = true }
        let pastTheFold = await waitUntil { mapView.layoutMargins.left >= fold.maxX + 15 }
        XCTAssertTrue(pastTheFold, "\(mapView.layoutMargins)")
        try await Task.sleep(for: .milliseconds(500))

        let middle = CGPoint(x: (fold.maxX + 951) / 2, y: 669 / 2)
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.shows(Self.rider, at: middle, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")

        mapView.setCenter(CLLocationCoordinate2D(latitude: 47.3790, longitude: 8.5450), animated: false)
        model.focusOnUser()
        let locatedAgain = await waitUntil(attempts: 400) { self.shows(Self.rider, at: middle, on: mapView) }
        XCTAssertTrue(locatedAgain, "\(mapView.convert(Self.rider, toPointTo: mapView))")
    }

    /// Standing like a laptop, upright: the search bar goes down under the
    /// fold with the dock, and locating puts the rider in the middle of the
    /// upright half, not on the fold, nor under the search bar.
    func testStandingLikeALaptopTheMapTakesTheUprightHalf() async throws {
        let fold = CGRect(x: 0, y: 465, width: 669, height: 20)
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(
            showing: model,
            size: CGSize(width: 669, height: 951),
            hinge: TestHinge(fold: fold)
        )
        defer { window.isHidden = true }
        let coordinator = try XCTUnwrap(mapView.delegate as? ScooterMapView.Coordinator)
        let searchUnderTheFold = await waitUntil {
            let search = coordinator.parent.interactionExclusionFrame
            return !search.isNull && search.minY >= fold.maxY
        }
        XCTAssertTrue(searchUnderTheFold, "\(coordinator.parent.interactionExclusionFrame)")
        XCTAssertTrue(coordinator.parent.panelFrame.isNull, "a phone's layout")
        XCTAssertTrue(coordinator.parent.bottomChromeFrames.allSatisfy { $0.isNull || $0.minY >= fold.maxY })
        let marginsAboveTheFold = await waitUntil { mapView.layoutMargins.bottom >= 951 - fold.minY }
        XCTAssertTrue(marginsAboveTheFold, "\(mapView.layoutMargins)")
        try await Task.sleep(for: .milliseconds(500))

        let middle = CGPoint(x: 669 / 2, y: (mapView.safeAreaInsets.top + fold.minY) / 2)
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.shows(Self.rider, at: middle, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView)) for \(middle)")
    }

    /// Folded open like a book and opened again while the move to the
    /// rider is under way, nothing having touched the map: the map lands
    /// each time where locating would, in the middle of the half where it
    /// shows, at locating's zoom there. iOS moves the fold inside an
    /// animation, and the margins set in it reached MapKit only at its end:
    /// the rider ended 45 pt off the middle, and opening again kept the
    /// zoom of the fold. The move made again was measured in it too, where
    /// MapKit takes a point on the tilted map back to another place: the
    /// rider landed up to 3.4 pt from where locating again leaves it, more
    /// than the 3 pt allowed only on the open Duo held upright. Measured
    /// outside it, the move lands just there, so the tests allow a point.
    func testFoldingAndOpeningWhileLocatingLandsWhereLocatingWould() async throws {
        let fold = CGRect(x: 465, y: 0, width: 20, height: 669)
        let hinge = TestHinge()
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(showing: model, hinge: hinge)
        defer { window.isHidden = true }
        let besidePanel = await waitUntil { mapView.directionalLayoutMargins.leading >= 16 + 380 + 16 }
        XCTAssertTrue(besidePanel, "\(mapView.directionalLayoutMargins)")
        try await Task.sleep(for: .milliseconds(500))
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")
        try await Task.sleep(for: .milliseconds(800))
        let open = mapView.camera.centerCoordinateDistance

        let middleBesidePanel = CGPoint(x: (16 + 380 + 951) / 2, y: 669 / 2)
        let trailingHalf = CGPoint(x: (fold.maxX + 951) / 2, y: 669 / 2)
        try await turn(hinge, to: fold, in: window)
        try await assertLanded(at: trailingHalf, on: mapView, model: model, within: 1)
        let folded = mapView.camera.centerCoordinateDistance
        // The same place fitted into the narrower half.
        XCTAssertGreaterThan(folded, open * 1.1)

        try await turn(hinge, to: nil, in: window)
        try await assertLanded(at: middleBesidePanel, on: mapView, model: model, within: 1)
        XCTAssertEqual(mapView.camera.centerCoordinateDistance, open, accuracy: open * 0.02)

        try await turn(hinge, to: fold, in: window)
        try await assertLanded(at: trailingHalf, on: mapView, model: model, within: 1)
        XCTAssertEqual(mapView.camera.centerCoordinateDistance, folded, accuracy: folded * 0.02)
    }

    /// The other way: located open like a book, then opened and folded again.
    func testOpeningAndFoldingAfterLocatingInTheBookPoseLandsWhereLocatingWould() async throws {
        let fold = CGRect(x: 465, y: 0, width: 20, height: 669)
        let hinge = TestHinge(fold: fold)
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(showing: model, hinge: hinge)
        defer { window.isHidden = true }
        let pastTheFold = await waitUntil { mapView.layoutMargins.left >= fold.maxX + 15 }
        XCTAssertTrue(pastTheFold, "\(mapView.layoutMargins)")
        try await Task.sleep(for: .milliseconds(500))
        let trailingHalf = CGPoint(x: (fold.maxX + 951) / 2, y: 669 / 2)
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.shows(Self.rider, at: trailingHalf, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")
        try await Task.sleep(for: .milliseconds(800))
        let folded = mapView.camera.centerCoordinateDistance

        try await turn(hinge, to: nil, in: window)
        try await assertLanded(at: CGPoint(x: (16 + 380 + 951) / 2, y: 669 / 2), on: mapView, model: model, within: 1)
        XCTAssertLessThan(mapView.camera.centerCoordinateDistance, folded / 1.1)

        try await turn(hinge, to: fold, in: window)
        try await assertLanded(at: trailingHalf, on: mapView, model: model, within: 1)
        XCTAssertEqual(mapView.camera.centerCoordinateDistance, folded, accuracy: folded * 0.02)
    }

    /// The card's header centres its scooter at the zoom the map has, and
    /// folding like a book makes that move again, inside the fold's
    /// animation: the scooter lands where the header puts it, in the middle
    /// of the half where the map shows, at the same zoom. Its centre is
    /// measured outside the animation, as a move that fits a region is;
    /// measured inside it, on the open Duo held upright, it came out the same.
    func testFoldingAfterTheCardHeaderCentresAScooterLandsWhereTheHeaderWould() async throws {
        let fold = CGRect(x: 465, y: 0, width: 20, height: 669)
        let hinge = TestHinge()
        let parked = scooter(id: "one", provider: "lime", latitude: 47.3728, longitude: 8.5412)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [parked]))
        let (model, manager) = modelLocatedByTheTest(api: api)
        let (window, mapView) = try await panelWindow(showing: model, hinge: hinge)
        defer { window.isHidden = true }
        let besidePanel = await waitUntil { mapView.directionalLayoutMargins.leading >= 16 + 380 + 16 }
        XCTAssertTrue(besidePanel, "\(mapView.directionalLayoutMargins)")
        try await Task.sleep(for: .milliseconds(500))
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")
        // The map asks again each time it moves, so how many requests that takes isn't fixed.
        let loaded = await waitUntil(attempts: 400) {
            await api.snapshot().calls >= 1 && model.mapScooters.contains { $0.id == parked.id }
        }
        XCTAssertTrue(loaded)
        // The header is on the card of the scooter chosen.
        model.selectScooter(parked.id)
        try await Task.sleep(for: .milliseconds(1500))
        model.focusOnScooter(parked)
        let centred = await waitUntil(attempts: 300) {
            self.shows(parked.coordinate, at: CGPoint(x: (16 + 380 + 951) / 2, y: 669 / 2), on: mapView, within: 80)
        }
        XCTAssertTrue(centred, "\(mapView.convert(parked.coordinate, toPointTo: mapView))")
        try await waitUntilAtRest(mapView, showing: parked.coordinate)
        let open = mapView.convert(parked.coordinate, toPointTo: mapView)
        let distance = mapView.camera.centerCoordinateDistance

        try await turn(hinge, to: fold, in: window)
        try await assertLanded(
            parked.coordinate,
            at: CGPoint(x: (fold.maxX + 951) / 2, y: open.y),
            on: mapView,
            model: model,
            within: 1,
            movingAgain: { model.focusOnScooter(parked) }
        )
        XCTAssertEqual(mapView.camera.centerCoordinateDistance, distance, accuracy: distance * 0.01)
    }

    /// Once the person has moved the map, here a step in from the keyboard,
    /// the fold takes what was in the middle beside the panel to the middle
    /// of the trailing half, and opening brings it back, at the zoom it has.
    func testFoldingAndOpeningAfterTheMapWasMovedKeepsWhatIsInTheMiddle() async throws {
        let fold = CGRect(x: 465, y: 0, width: 20, height: 669)
        let hinge = TestHinge()
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(showing: model, hinge: hinge)
        defer { window.isHidden = true }
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located, "\(mapView.convert(Self.rider, toPointTo: mapView))")
        try await Task.sleep(for: .milliseconds(800))
        model.zoom(by: 1)
        try await Task.sleep(for: .milliseconds(1200))
        let middleBesidePanel = CGPoint(x: (16 + 380 + 951) / 2, y: 669 / 2)
        let kept = mapView.convert(middleBesidePanel, toCoordinateFrom: mapView)
        let zoomed = mapView.camera.centerCoordinateDistance

        try await turn(hinge, to: fold, in: window)
        try await Task.sleep(for: .milliseconds(1200))
        let trailingHalf = CGPoint(x: (fold.maxX + 951) / 2, y: 669 / 2)
        XCTAssertTrue(shows(kept, at: trailingHalf, on: mapView, within: 8), "\(mapView.convert(kept, toPointTo: mapView))")
        XCTAssertEqual(mapView.camera.centerCoordinateDistance, zoomed, accuracy: zoomed * 0.01)

        try await turn(hinge, to: nil, in: window)
        try await Task.sleep(for: .milliseconds(1200))
        XCTAssertTrue(shows(kept, at: middleBesidePanel, on: mapView, within: 8), "\(mapView.convert(kept, toPointTo: mapView))")
        XCTAssertEqual(mapView.camera.centerCoordinateDistance, zoomed, accuracy: zoomed * 0.01)
    }

    /// Upright and located, then turned sideways inside an animation, as
    /// the Duo is: the rider lands beside the panel where locating would,
    /// at locating's zoom. The panel took its place while the map was still
    /// upright, and the move fitted the place into the sliver beside it:
    /// once the map had turned, the rider was off the middle, zoomed far out.
    func testTurnedSidewaysWhileLocatingTheRiderLandsBesideThePanel() async throws {
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(showing: model, size: CGSize(width: 669, height: 951), resizable: true)
        defer { window.isHidden = true }
        try await Task.sleep(for: .milliseconds(500))
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        try await Task.sleep(for: .milliseconds(1500))
        let screen = try XCTUnwrap(window.rootViewController?.children.first?.view)
        UIView.animate(withDuration: 0.3) {
            screen.frame = CGRect(x: 0, y: 0, width: 951, height: 669)
            window.layoutIfNeeded()
        }
        try await Task.sleep(for: .milliseconds(1500))
        try await assertLanded(at: CGPoint(x: (16 + 380 + 951) / 2, y: 669 / 2), on: mapView, model: model)
    }

    /// On the Duo the map takes its new size as the screen turns and its new
    /// safe area only once it is on its way to the rider: the status bar's
    /// room, still at the top, leaves it then.
    func testTurnedSidewaysTheRiderLandsBesideThePanelOnceTheSafeAreaHasTurned() async throws {
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(showing: model, size: CGSize(width: 669, height: 951), resizable: true)
        defer { window.isHidden = true }
        let host = try XCTUnwrap(window.rootViewController?.children.first)
        host.additionalSafeAreaInsets = UIEdgeInsets(top: 48, left: 0, bottom: 0, right: 0)
        try await Task.sleep(for: .milliseconds(500))
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        try await Task.sleep(for: .milliseconds(1500))
        let upright = mapView.camera.centerCoordinateDistance
        UIView.animate(withDuration: 0.3) {
            host.view.frame = CGRect(x: 0, y: 0, width: 951, height: 669)
            window.layoutIfNeeded()
        }
        let onItsWay = await waitUntil(attempts: 150) {
            abs(mapView.camera.centerCoordinateDistance / upright - 1) > 0.01
        }
        XCTAssertTrue(onItsWay)
        host.additionalSafeAreaInsets = .zero
        window.layoutIfNeeded()
        try await Task.sleep(for: .milliseconds(1500))
        try await assertLanded(at: CGPoint(x: (16 + 380 + 951) / 2, y: 669 / 2), on: mapView, model: model)
    }

    /// Once the map has landed on the rider, the status bar's room leaving it
    /// makes no region change: the move is made again for the new safe area
    /// all the same, and the rider is where locating again puts them.
    func testTheMoveIsMadeAgainWhenOnlyTheSafeAreaChangesAfterItLanded() async throws {
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(showing: model, resizable: true)
        defer { window.isHidden = true }
        let host = try XCTUnwrap(window.rootViewController?.children.first)
        host.additionalSafeAreaInsets = UIEdgeInsets(top: 48, left: 0, bottom: 0, right: 0)
        try await Task.sleep(for: .milliseconds(500))
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located)
        try await waitUntilAtRest(mapView)
        host.additionalSafeAreaInsets = .zero
        window.layoutIfNeeded()
        try await assertLanded(
            at: CGPoint(x: (16 + 380 + 951) / 2, y: 669 / 2), on: mapView, model: model, within: 0.5
        )
    }

    /// Opens or folds the Duo as iOS does, inside an animation, and lets it end.
    private func turn(_ hinge: TestHinge, to fold: CGRect?, in window: UIWindow) async throws {
        UIView.animate(withDuration: 0.5) {
            hinge.fold = fold
            window.layoutIfNeeded()
        }
        try await Task.sleep(for: .milliseconds(1200))
    }

    /// The rider, or `place`, is at `point` once the map has settled, and
    /// locating again, or moving there again as `moveAgain` does, leaves the
    /// map where it is, within `tolerance` points: it is where that move
    /// puts it, at its zoom.
    private func assertLanded(
        _ place: CLLocationCoordinate2D = ScooterMapModelTests.rider,
        at point: CGPoint,
        on mapView: MKMapView,
        model: ScooterMapModel,
        within tolerance: CGFloat = 3,
        movingAgain moveAgain: (() -> Void)? = nil,
        file: StaticString = #filePath,
        line: UInt = #line
    ) async throws {
        _ = await waitUntil(attempts: 300) { self.shows(place, at: point, on: mapView, within: 8) }
        try await waitUntilAtRest(mapView, showing: place)
        let shown = mapView.convert(place, toPointTo: mapView)
        XCTAssertTrue(shows(place, at: point, on: mapView, within: 8), "\(shown) for \(point)", file: file, line: line)
        let distance = mapView.camera.centerCoordinateDistance
        if let moveAgain { moveAgain() } else { model.focusOnUser() }
        try await Task.sleep(for: .milliseconds(600))
        try await waitUntilAtRest(mapView, showing: place)
        let relocated = mapView.convert(place, toPointTo: mapView)
        XCTAssertEqual(relocated.x, shown.x, accuracy: tolerance, "\(shown) → \(relocated)", file: file, line: line)
        XCTAssertEqual(relocated.y, shown.y, accuracy: tolerance, "\(shown) → \(relocated)", file: file, line: line)
        XCTAssertEqual(
            mapView.camera.centerCoordinateDistance, distance, accuracy: distance * 0.01,
            "zoom", file: file, line: line
        )
    }

    /// Waits for the rider, or `place`, to keep its place and the camera its
    /// distance for 600 ms, for 5 s at most. A move made again waits for a
    /// region change, and on a slow runner the map came near the place, then
    /// was measured 600 ms later while its last move was still to come: the
    /// rider 7 pt low, where locating left it in the middle (run 39852766517).
    private func waitUntilAtRest(
        _ mapView: MKMapView,
        showing place: CLLocationCoordinate2D = ScooterMapModelTests.rider
    ) async throws {
        var shown = mapView.convert(place, toPointTo: mapView)
        var distance = mapView.camera.centerCoordinateDistance
        var still = 0
        for _ in 0 ..< 50 {
            try await Task.sleep(for: .milliseconds(100))
            let now = mapView.convert(place, toPointTo: mapView)
            let nowDistance = mapView.camera.centerCoordinateDistance
            let moved = hypot(now.x - shown.x, now.y - shown.y) > 0.5 || abs(nowDistance / distance - 1) > 0.001
            still = moved ? 0 : still + 1
            if still == 6 { return }
            shown = now
            distance = nowDistance
        }
    }

    /// Whether a place shows at `point` on the map, within a little.
    private func shows(
        _ coordinate: CLLocationCoordinate2D,
        at point: CGPoint,
        on mapView: MKMapView,
        within tolerance: CGFloat = 24
    ) -> Bool {
        let shown = mapView.convert(coordinate, toPointTo: mapView)
        return abs(shown.x - point.x) <= tolerance && abs(shown.y - point.y) <= tolerance
    }
}

// The keyboard's shortcuts.
extension ScooterMapModelTests {
    func testTheKeyboardsShortcutsEachHaveTheirOwnKeys() {
        let keys = ScooterKeyCommand.allCases.map { "\($0.modifiers.rawValue) \($0.key.character)" }
        XCTAssertEqual(Set(keys).count, keys.count, "\(keys)")
        XCTAssertEqual(ScooterKeyCommand.search.modifiers, .command)
        XCTAssertEqual(ScooterKeyCommand.filters.key, ScooterKeyCommand.search.key)
        XCTAssertEqual(ScooterKeyCommand.filters.modifiers, [.command, .option])
        XCTAssertEqual(ScooterKeyCommand.close.key, .escape)
        XCTAssertEqual(ScooterKeyCommand.fold.key.character, "\\")
        // Only "/" and Esc go without ⌘.
        XCTAssertEqual(
            Set(ScooterKeyCommand.allCases.filter { !$0.modifiers.contains(.command) }),
            [.searchWithSlash, .close]
        )
    }

    /// The keys a sheet or a popover doesn't take go on to the screen that
    /// presented it: while the filters or Settings are open the screen
    /// makes none, so that a "/" typed there, or an Esc meant for it, stays
    /// there.
    func testTheShortcutsStandDownWhileTheFiltersOrSettingsAreOpen() {
        for layout in [ScooterChromeLayout.dock, .panel] {
            for isSearching in [false, true] {
                for hasCard in [false, true] {
                    let situation = ScooterKeyCommand.Situation(
                        layout: layout,
                        isSearching: isSearching,
                        isPresenting: true,
                        hasCard: hasCard
                    )
                    XCTAssertEqual(ScooterKeyCommand.available(in: situation), [], "\(situation)")
                }
            }
        }
    }

    func testSlashSearchesOnlyWhileTheSearchsFieldIsntThereToTakeIt() {
        let atRest = ScooterKeyCommand.available(in: .init(layout: .panel))
        XCTAssertTrue(atRest.contains(.searchWithSlash))
        XCTAssertTrue(atRest.contains(.search))

        let searching = ScooterKeyCommand.available(in: .init(layout: .panel, isSearching: true))
        XCTAssertFalse(searching.contains(.searchWithSlash))
        // ⌘ keys aren't typed into the field: they still go.
        XCTAssertTrue(searching.contains(.search))
        XCTAssertTrue(searching.contains(.nearMe))
    }

    func testEscClosesTheSearchFirstThenTheCardAndIsLeftAloneWithNothingToClose() {
        typealias Situation = ScooterKeyCommand.Situation
        XCTAssertEqual(ScooterKeyCommand.closing(in: Situation(layout: .panel, isSearching: true, hasCard: true)), .search)
        XCTAssertEqual(ScooterKeyCommand.closing(in: Situation(layout: .dock, isSearching: true, hasCard: true)), .search)
        XCTAssertEqual(ScooterKeyCommand.closing(in: Situation(layout: .panel, hasCard: true)), .card)
        XCTAssertEqual(ScooterKeyCommand.closing(in: Situation(layout: .dock, isSearching: true)), .search)
        XCTAssertNil(ScooterKeyCommand.closing(in: Situation(layout: .panel)))

        XCTAssertFalse(ScooterKeyCommand.available(in: Situation(layout: .panel)).contains(.close))
        XCTAssertTrue(ScooterKeyCommand.available(in: Situation(layout: .dock, hasCard: true)).contains(.close))
        XCTAssertTrue(ScooterKeyCommand.available(in: Situation(layout: .dock, isSearching: true)).contains(.close))
    }

    func testFoldingStandsBesideAPanelAndLocatingNotWhileLocating() {
        XCTAssertTrue(ScooterKeyCommand.available(in: .init(layout: .panel)).contains(.fold))
        XCTAssertFalse(ScooterKeyCommand.available(in: .init(layout: .dock)).contains(.fold))
        XCTAssertEqual(ScooterKeyCommand.fold.title(in: .init(layout: .panel)), String(localized: "Collapse panel"))
        XCTAssertEqual(ScooterKeyCommand.fold.title(in: .init(layout: .panel, isFolded: true)), String(localized: "Expand panel"))
        XCTAssertFalse(ScooterKeyCommand.available(in: .init(layout: .panel, isLocating: true)).contains(.nearMe))
    }

    func testTheShortcutsAreNamedInEveryLanguage() throws {
        for language in ["en", "de", "fr", "it", "nl", "nb", "pt", "es", "is"] {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            for key in ["Search", "Zoom in", "Zoom out", "Close", "Near me", "Filters", "Settings", "Collapse panel", "Expand panel", "Map"] {
                let name = strings.localizedString(forKey: key, value: "-", table: nil)
                XCTAssertNotEqual(name, "-", "\(language): \(key)")
                XCTAssertFalse(name.isEmpty, "\(language): \(key)")
            }
        }
    }

    /// The menu bar lists each shortcut once, with Settings in the app's
    /// menu; "/", ⌘= and Esc stand in for others or close, and stay off it.
    func testTheMenuBarListsEveryShortcutButTheOnesThatStandInOnce() {
        let listed = (ScooterMenuBar.map + ScooterMenuBar.view).flatMap { $0 } + [.settings]
        XCTAssertEqual(Set(listed).count, listed.count, "\(listed)")
        XCTAssertEqual(
            Set(ScooterKeyCommand.allCases).subtracting(listed),
            [.searchWithSlash, .zoomInWithoutShift, .close]
        )
        XCTAssertEqual(ScooterMenuBar.view.first?.compactMap(\.mapStyle), AppleMapStyle.allCases)
        // A phone has no menu bar: the screen's own keys answer, as before.
        if UIDevice.current.userInterfaceIdiom == .phone {
            XCTAssertFalse(ScooterMenuBar.shown)
        }
    }

    /// A 375 pt iPhone's card gives its figures 321 pt and keeps them side by
    /// side; a 320 pt window's gives them 266 and puts the third under the
    /// other two, so that the price keeps its ride length.
    func testTheCardsFiguresGoTwoOverOneOnlyInAWindowNarrowerThanAPhone() {
        XCTAssertFalse(CardFigureRow.wraps(3, across: 321))
        XCTAssertTrue(CardFigureRow.wraps(3, across: 266))
        XCTAssertFalse(CardFigureRow.wraps(2, across: 266))
        XCTAssertFalse(CardFigureRow.wraps(3, across: nil))
        // A station's four, with cargo bikes among its bikes, go two over two on a phone.
        XCTAssertTrue(CardFigureRow.wraps(4, across: 321))
        XCTAssertTrue(CardFigureRow.wraps(4, across: 386))
        XCTAssertFalse(CardFigureRow.wraps(4, across: 600))

        func size(across width: CGFloat) -> CGSize {
            ImageRenderer(content: CardFigureRow {
                Color.red.frame(maxWidth: .infinity).frame(height: 50)
                Color.green.frame(maxWidth: .infinity).frame(height: 60)
                Color.blue.frame(maxWidth: .infinity).frame(height: 40)
            }.frame(width: width)).uiImage?.size ?? .zero
        }
        XCTAssertEqual(size(across: 321), CGSize(width: 321, height: 60))
        XCTAssertEqual(size(across: 266), CGSize(width: 266, height: 60 + 8 + 40))
    }

    /// A figure's label in a third of a 375 pt phone's card, as the Android app's at 360 dp: on one line, a little
    /// smaller where it must, wherever 0.8 of its size fits; on two, broken between words, where that would still cut
    /// it short, as "cargo bikes among them" ("cargo bikes among t…" even on the widest phone) and "bicicletas de
    /// carga entre elas"; with text larger than standard, on up to three, then on as many as it takes rather than
    /// "bicicletas de carga entre…". A row of them is as tall as the lines drawn. Every language's labels follow.
    func testACardsFigureLabelGoesOnTwoLinesOnlyWhereOneLineWouldCutIt() throws {
        // A 375 pt phone's card gives its figures 321 pt: a third of that, less the cell's 22 pt of padding.
        let width: CGFloat = (321 - 2 * 8) / 3 - 22
        func size(_ view: some View, _ textSize: DynamicTypeSize = .large) -> CGSize {
            let renderer = ImageRenderer(content: view.environment(\.dynamicTypeSize, textSize))
            renderer.scale = 3
            return renderer.uiImage?.size ?? .zero
        }
        func height(_ label: String, _ textSize: DynamicTypeSize = .large) -> CGFloat {
            size(CardFigureLabel(text: label).frame(width: width), textSize).height
        }
        // A line at the label's own size, the dock's caption (11.5 pt scaled as a caption2), and at 0.8 of it.
        let line = height("away")
        let largestLine = height("away", .xxxLarge)
        XCTAssertGreaterThan(largestLine, line * 1.4)
        let smallest = 0.8 * UIFontMetrics(forTextStyle: .caption2).scaledValue(
            for: 11.5,
            compatibleWith: UITraitCollection(preferredContentSizeCategory: .large)
        )
        let smallestLine = size(Text("away").font(.system(size: smallest, weight: .medium)).fixedSize()).height

        let cargo = "cargo bikes among them"
        let portuguese = try XCTUnwrap(Bundle.main.path(forResource: "pt", ofType: "lproj").flatMap(Bundle.init(path:)))
        let carga = portuguese.localizedString(forKey: cargo, value: nil, table: nil)
        XCTAssertEqual(carga, "bicicletas de carga entre elas")
        for label in [cargo, carga] {
            XCTAssertGreaterThan(height(label), smallestLine * 1.5, label)
            XCTAssertLessThanOrEqual(height(label), line * 2 + 1, label)
            XCTAssertGreaterThan(height(label, .xxxLarge), largestLine * 2.2, label)
        }
        // One line at its own size, and one a little smaller, as tall as that line.
        XCTAssertEqual(height("bikes to rent"), line, accuracy: 0.5)
        XCTAssertLessThan(height("places to return"), line - 0.5)
        XCTAssertGreaterThanOrEqual(height("places to return"), smallestLine - 0.5)

        // A station's row of three, each with a cell's padding.
        let row = size(CardFigureRow {
            ForEach(["bikes to rent", cargo, "places to return"], id: \.self) { label in
                CardFigureLabel(text: label).padding(EdgeInsets(top: 0, leading: 12, bottom: 0, trailing: 10))
            }
        }.frame(width: 321))
        XCTAssertEqual(row.height, height(cargo), accuracy: 0.5)

        let keys = [
            "bike to rent", "bikes to rent", "e-bike to rent", "e-bikes to rent", "of them electric",
            "cargo bike among them", "cargo bikes among them", "place to return", "places to return",
            "leave it at the spot", "battery", "range", "away", "on foot", "Pedal bike",
        ]
        for language in ScooterLanguage.allCases {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language.rawValue, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            for key in keys {
                let label = strings.localizedString(forKey: key, value: nil, table: nil)
                let length = size(Text(label).font(.system(size: smallest, weight: .medium)).monospacedDigit().fixedSize()).width
                if length <= width {
                    XCTAssertLessThanOrEqual(height(label), line + 0.5, "\(language.rawValue): \(label)")
                } else {
                    XCTAssertGreaterThan(height(label), smallestLine * 1.5, "\(language.rawValue): \(label)")
                }
            }
        }
    }

    /// A bike's kind beside the app's name on its card is never cut short, however short the name. The card lays its
    /// title out at the width it asks for, and a stack offers the less flexible of two texts half of it first: a tag
    /// wider than the name beside it was cut by what it lacked, and a Lyft e-bike's card in New York read
    /// "Lyft E-b…" with room beside it (20 December 2026).
    func testABikesKindTagIsNeverCutShortBesideTheAppsName() throws {
        final class Width { var value: CGFloat = 0 }
        func tag(_ text: String, _ width: Width) -> some View {
            QuietTag(text: text, foreground: .secondary, border: .secondary)
                .background(GeometryReader { proxy in
                    let _ = (width.value = proxy.size.width)
                    Color.clear
                })
        }
        func render(_ view: some View) -> CGSize {
            let renderer = ImageRenderer(content: view)
            renderer.scale = 3
            return renderer.uiImage?.size ?? .zero
        }
        // As the card's title: the name, then the tag.
        func title(_ name: String, _ text: String, _ width: Width) -> some View {
            HStack(alignment: .firstTextBaseline, spacing: 7) {
                Text(name)
                    .designFont(19, .heavy, relativeTo: .headline)
                    .tracking(-0.38)
                tag(text, width)
            }
        }
        for language in ScooterLanguage.allCases {
            let strings = try XCTUnwrap(
                Bundle.main.path(forResource: language.rawValue, ofType: "lproj").flatMap(Bundle.init(path:))
            )
            for key in ["E-bike", "Bike", "Cargo e-bike", "Cargo bike"] {
                let text = strings.localizedString(forKey: key, value: nil, table: nil)
                let alone = Width()
                _ = render(tag(text, alone))
                XCTAssertGreaterThan(alone.value, 20, "\(language.rawValue): \(text)")
                for name in ["Voi", "Lyft", "Bolt", "Dott", "Lime", "Citi Bike"] {
                    // Laid out at the width it asks for, as the card places it.
                    let asked = render(title(name, text, Width()).fixedSize()).width
                    let beside = Width()
                    _ = render(title(name, text, beside).frame(width: asked))
                    XCTAssertEqual(beside.value, alone.value, accuracy: 0.5, "\(language.rawValue): \(name) \(text)")
                }
            }
        }
    }

    /// The keyboard's frame, turned into the window's coordinates, limits the
    /// search only when it covers the window's bottom.
    func testTheSearchEndsAboveOnlyAKeyboardThatCoversTheWindowsBottom() {
        // A phone: the window is the screen, and the keyboard's top is where it was.
        XCTAssertEqual(KeyboardOverlap.top(of: CGRect(x: 0, y: 596, width: 402, height: 278), windowHeight: 874), 596)
        // Its shortcuts bar alone, with a hardware keyboard.
        XCTAssertEqual(KeyboardOverlap.top(of: CGRect(x: 0, y: 1_312, width: 1_032, height: 64), windowHeight: 1_376), 1_312)
        // Gone: below the window.
        XCTAssertEqual(KeyboardOverlap.top(of: CGRect(x: 0, y: 874, width: 402, height: 278), windowHeight: 874), .infinity)
        // A Stage Manager window 200 pt down the screen, 700 tall, over a keyboard
        // whose top is 820 down the screen: 620 into the window.
        XCTAssertEqual(KeyboardOverlap.top(of: CGRect(x: -100, y: 620, width: 1_376, height: 300), windowHeight: 700), 620)
        // The same window ending above the keyboard.
        XCTAssertEqual(KeyboardOverlap.top(of: CGRect(x: -100, y: 760, width: 1_376, height: 300), windowHeight: 700), .infinity)
        // A floating keyboard: an empty frame, or one over the middle of the window.
        XCTAssertEqual(KeyboardOverlap.top(of: .zero, windowHeight: 874), .infinity)
        XCTAssertEqual(KeyboardOverlap.top(of: CGRect(x: 300, y: 400, width: 320, height: 250), windowHeight: 1_000), .infinity)
    }

    func testZoomingFromTheKeyboardAsksTheMapForAStepEachTime() {
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
            locationManager: StubLocationManager(status: .denied),
            defaults: isolatedDefaults()
        )
        XCTAssertNil(model.zoomRequest)
        model.zoom(by: 1)
        let first = model.zoomRequest
        XCTAssertEqual(first?.steps, 1)
        model.zoom(by: 1)
        XCTAssertEqual(model.zoomRequest?.steps, 1)
        XCTAssertNotEqual(model.zoomRequest?.token, first?.token)
        model.zoom(by: -1)
        XCTAssertEqual(model.zoomRequest?.steps, -1)

        XCTAssertEqual(ScooterMapCameraPolicy.distance(1_000, zoomedBy: 1), 500, accuracy: 0.001)
        XCTAssertEqual(ScooterMapCameraPolicy.distance(1_000, zoomedBy: -1), 2_000, accuracy: 0.001)
    }

    /// ⌘+ and ⌘− beside the panel: the camera comes a step in, then goes
    /// two out, and what was in the middle of the map stays there. A status
    /// bar over the map leaves the middle where locating puts it. Each step
    /// waits for the map to be at rest: on a slow runner the rider showed
    /// beside the panel while locating was still under way, and the step
    /// out was measured from where locating ended (run 40047027732).
    func testTheMapZoomsAStepAtATimeAroundItsMiddle() async throws {
        let (model, manager) = modelLocatedByTheTest()
        let (window, mapView) = try await panelWindow(
            showing: model,
            safeArea: UIEdgeInsets(top: 40, left: 0, bottom: 0, right: 0)
        )
        defer { window.isHidden = true }
        model.locationManager(manager, didUpdateLocations: [fix(at: Self.rider)])
        let located = await waitUntil(attempts: 400) { self.isBesideThePanel(Self.rider, on: mapView) }
        XCTAssertTrue(located)
        try await waitUntilAtRest(mapView)
        let start = mapView.camera.centerCoordinateDistance

        model.zoom(by: 1)
        let closer = await waitUntil(attempts: 300) {
            abs(mapView.camera.centerCoordinateDistance - start / 2) < start * 0.02
        }
        XCTAssertTrue(closer, "\(start) → \(mapView.camera.centerCoordinateDistance)")
        try await waitUntilAtRest(mapView)
        XCTAssertEqual(mapView.camera.centerCoordinateDistance, start / 2, accuracy: start * 0.02, "the step in held")
        XCTAssertTrue(isBesideThePanel(Self.rider, on: mapView), whereTheMiddleShows(on: mapView))

        model.zoom(by: -2)
        let further = await waitUntil(attempts: 300) {
            abs(mapView.camera.centerCoordinateDistance - start * 2) < start * 0.04
        }
        XCTAssertTrue(further, "\(start) → \(mapView.camera.centerCoordinateDistance)")
        try await waitUntilAtRest(mapView)
        XCTAssertTrue(isBesideThePanel(Self.rider, on: mapView), whereTheMiddleShows(on: mapView))
    }

    /// The rider, the camera's centre and the map's centre as shown, and the
    /// map's margins, for a failure to say where the step went.
    private func whereTheMiddleShows(on mapView: MKMapView) -> String {
        let rider = mapView.convert(Self.rider, toPointTo: mapView)
        let camera = mapView.convert(mapView.camera.centerCoordinate, toPointTo: mapView)
        let centre = mapView.convert(mapView.centerCoordinate, toPointTo: mapView)
        return "rider \(rider), camera \(camera), centre \(centre), bounds \(mapView.bounds.size), margins \(mapView.directionalLayoutMargins), safe area \(mapView.safeAreaInsets)"
    }

    /// The screen in a window makes its shortcuts as key commands; the
    /// keyboard can't be pressed here, so they are looked for and run.
    func testTheScreenMakesItsShortcutsAndTheyActOnIt() async throws {
        let (model, _) = modelLocatedByTheTest()
        let (window, _) = try await panelWindow(showing: model)
        defer { window.isHidden = true }
        try await Task.sleep(for: .milliseconds(300))

        let atRest = keyCommands(in: window)
        XCTAssertEqual(command(input: "f", flags: .command, in: atRest)?.title, String(localized: "Search"))
        XCTAssertNotNil(command(input: "/", flags: [], in: atRest))
        XCTAssertNil(command(input: UIKeyCommand.inputEscape, flags: [], in: atRest))

        try perform("2", .command, in: window)
        let quiet = await waitUntil { model.mapStyle == .quiet }
        XCTAssertTrue(quiet)

        try perform("\\", .command, in: window)
        let folded = await waitUntil { model.isPanelCollapsed }
        XCTAssertTrue(folded)
        try perform("\\", .command, in: window)
        let opened = await waitUntil { !model.isPanelCollapsed }
        XCTAssertTrue(opened)

        // A card, then the search over it: Esc closes the search in front,
        // then the card.
        model.selectScooter("lime:test")
        try perform("f", .command, in: window)
        let searching = await waitUntil {
            self.command(input: "/", flags: [], in: self.keyCommands(in: window)) == nil
        }
        XCTAssertTrue(searching, "the field takes a typed /")
        try perform(UIKeyCommand.inputEscape, [], in: window)
        let searchClosed = await waitUntil {
            self.command(input: "/", flags: [], in: self.keyCommands(in: window)) != nil
        }
        XCTAssertTrue(searchClosed)
        XCTAssertEqual(model.selectedScooterID, "lime:test", "the card stays")
        try perform(UIKeyCommand.inputEscape, [], in: window)
        let cardClosed = await waitUntil {
            model.selectedScooterID == nil
                && self.command(input: UIKeyCommand.inputEscape, flags: [], in: self.keyCommands(in: window)) == nil
        }
        XCTAssertTrue(cardClosed)

        // The filters open, and the screen leaves every key to them.
        try perform("f", [.command, .alternate], in: window)
        let presenting = await waitUntil { self.keyCommands(in: window).isEmpty }
        XCTAssertTrue(presenting, "\(keyCommands(in: window).map { $0.input ?? "?" })")
    }

    /// The panel opens Filters in a popover and the dock in a sheet. On an
    /// iPad, a window made small with the popover open lost it, and the sheet
    /// didn't come: Filters counted as open with nothing on screen, and
    /// neither its button nor Settings' opened anything until the window was
    /// wide again (26 December 2026). Only dragging a real window's corner
    /// does that, not a view resized here, so this holds the rule that rules
    /// it out: a change of layout, either way, closes Filters.
    func testAChangeOfLayoutClosesTheFiltersAndTheButtonsStillOpen() async throws {
        let (model, _) = modelLocatedByTheTest()
        let (window, _) = try await panelWindow(showing: model, resizable: true)
        defer { window.isHidden = true }
        let host = try XCTUnwrap(window.rootViewController?.children.first)
        let wide = CGSize(width: 951, height: 669)
        let narrow = CGSize(width: 669, height: 951)
        func resize(to size: CGSize) async throws {
            UIView.animate(withDuration: 0.3) {
                host.view.frame = CGRect(origin: .zero, size: size)
                window.layoutIfNeeded()
            }
            try await Task.sleep(for: .milliseconds(1500))
        }
        // The screen leaves its keys to what is open over it.
        func takesKeys() -> Bool {
            command(input: "f", flags: .command, in: keyCommands(in: window)) != nil
        }
        func open(_ input: String, _ flags: UIKeyModifierFlags, _ name: String) async throws {
            try perform(input, flags, in: window)
            let opened = await waitUntil { host.presentedViewController != nil && !takesKeys() }
            XCTAssertTrue(opened, name)
            try await Task.sleep(for: .milliseconds(800))
        }
        // A slow machine still closes the sheet when the new layout has settled.
        func assertNothingIsOpen(_ when: String) async {
            let closed = await waitUntil(attempts: 1000) { host.presentedViewController == nil && takesKeys() }
            XCTAssertTrue(closed, when)
        }
        try await Task.sleep(for: .milliseconds(300))

        try await open("f", [.command, .alternate], "Filters beside the panel")
        try await resize(to: narrow)
        await assertNothingIsOpen("made small")
        try await open("f", [.command, .alternate], "Filters over the dock")
        try await resize(to: wide)
        await assertNothingIsOpen("made wide")
        try await open("f", [.command, .alternate], "Filters beside the panel again")
        try await resize(to: narrow)
        await assertNothingIsOpen("made small again")

        // Settings is one sheet for both, and stays open.
        try await open(",", .command, "Settings over the dock")
        for size in [wide, narrow] {
            try await resize(to: size)
            XCTAssertNotNil(host.presentedViewController, "Settings at \(size)")
        }
    }

    /// The key commands of every responder in a window.
    private func keyCommands(in window: UIWindow) -> [UIKeyCommand] {
        responders(in: window).flatMap { $0.keyCommands ?? [] }
    }

    /// The window's views and view controllers.
    private func responders(in window: UIWindow) -> [UIResponder] {
        var responders: [UIResponder] = []
        func visit(_ view: UIView) {
            responders.append(view)
            view.subviews.forEach(visit)
        }
        func visit(_ controller: UIViewController) {
            responders.append(controller)
            controller.children.forEach(visit)
        }
        visit(window as UIView)
        window.rootViewController.map(visit)
        return responders
    }

    private func command(input: String, flags: UIKeyModifierFlags, in commands: [UIKeyCommand]) -> UIKeyCommand? {
        commands.first { $0.input == input && $0.modifierFlags == flags }
    }

    /// Runs the screen's key command for a key, as the keyboard would.
    private func perform(_ input: String, _ flags: UIKeyModifierFlags, in window: UIWindow) throws {
        let command = try XCTUnwrap(
            command(input: input, flags: flags, in: keyCommands(in: window)),
            "no key command for \(flags.rawValue) \(input)"
        )
        let action = try XCTUnwrap(command.action)
        // Up the responder chain from the screen that makes the command, as
        // UIKit sends it. The screen was taken as the window's root, as in the
        // app, but where the window takes the simulator's shape, as on the
        // open Duo held upright, it is a child of the root (panelWindow), and
        // the chain from the root never reached its hosting view.
        let screen = try XCTUnwrap(
            responders(in: window).first { self.command(input: input, flags: flags, in: $0.keyCommands ?? []) != nil }
        )
        let target = try XCTUnwrap(
            ((screen as? UIViewController)?.view ?? screen).target(forAction: action, withSender: command) as? NSObject
        )
        target.perform(action, with: command)
    }
}

/// The hinge of the iPhone Duo a test puts the map screen in: the fold it
/// reserves, in window coordinates, which the test can open and close.
@Observable
private final class TestHinge {
    var fold: CGRect?

    init(fold: CGRect? = nil) {
        self.fold = fold
    }
}

/// The map screen beside the fold of a test's hinge.
private struct HingedScreen: View {
    let model: ScooterMapModel
    let hinge: TestHinge

    var body: some View {
        ScooterMapScreen(model: model, fold: hinge.fold)
    }
}

// Asking for a rating at a calm map, from the third day with a fresh feed (ctl-1841: riders seldom come back to the
// app after a ride, and one still using it on the third day likes it).
extension ScooterMapModelTests {
    func testACalmMapWithAFreshFeedIsTheMomentFromTheThirdDay() async throws {
        let clock = TestClock()
        let (second, _) = await reviewModel(clock: clock, earlierDays: 1)
        XCTAssertEqual(second.reviewMoments, 0, "Not on the second day")
        XCTAssertFalse(second.reviewDue)

        // The third day's first fresh feed, on a map at rest: no ride to be back from.
        let (model, api) = await reviewModel(clock: clock)
        XCTAssertEqual(model.reviewMoments, 1)
        XCTAssertTrue(model.reviewDue)

        // Loads while the screen waits leave its wait as it is.
        await reload(model, api)
        XCTAssertEqual(model.reviewMoments, 1)
        XCTAssertTrue(model.takeReviewMoment())
        XCTAssertFalse(model.takeReviewMoment())

        // This version asked.
        await reload(model, api)
        XCTAssertEqual(model.reviewMoments, 1)
        XCTAssertFalse(model.reviewDue)
    }

    func testATouchEndsTheWaitAndTheNextCalmLoadIsTheNextMoment() async throws {
        let clock = TestClock()
        let (model, api) = await reviewModel(clock: clock)
        model.noteInteraction()
        XCTAssertFalse(model.reviewDue)
        XCTAssertFalse(model.takeReviewMoment())

        // A scooter's card on the map: the rider is choosing.
        let id = try XCTUnwrap(model.mapScooters.first?.id)
        model.selectScooter(id)
        await reload(model, api)
        XCTAssertEqual(model.reviewMoments, 1)
        XCTAssertFalse(model.reviewDue)

        model.clearSelection()
        await reload(model, api)
        XCTAssertEqual(model.reviewMoments, 2)
        XCTAssertTrue(model.takeReviewMoment())
    }

    func testAFailedRefreshKeepsTheRestOfTheDayFromAsking() async {
        let clock = TestClock()
        let (model, api) = await reviewModel(clock: clock)
        model.noteInteraction()

        await api.setFailure(.offline)
        await reload(model, api)
        XCTAssertNotNil(model.loadIssue)
        XCTAssertFalse(model.reviewDue)

        // Back online later that day: still no ask.
        await api.setFailure(nil)
        clock.advance(3_600)
        await reload(model, api)
        XCTAssertNil(model.loadIssue)
        XCTAssertEqual(model.reviewMoments, 1)

        // The next day, a calm map asks.
        clock.advance(86_400)
        await reload(model, api)
        XCTAssertEqual(model.reviewMoments, 2)
        XCTAssertTrue(model.reviewDue)
    }

    func testLeavingEndsTheMomentAndFreshDataOnTheReturnIsTheNext() async {
        let clock = TestClock()
        let (model, api) = await reviewModel(clock: clock)
        model.becameInactive()
        XCTAssertFalse(model.reviewDue)
        XCTAssertFalse(model.takeReviewMoment())

        // Back seconds later: the data on the map is as fresh as a refresh would make it.
        clock.advance(10)
        let calls = await api.snapshot().calls
        model.becameActive()
        XCTAssertEqual(model.reviewMoments, 2)
        XCTAssertTrue(model.reviewDue)
        let asked = await api.snapshot().calls
        XCTAssertEqual(asked, calls)

        // Gone again before a refresh came in: that load is no moment.
        model.becameInactive()
        clock.advance(20 * 60)
        model.becameActive()
        model.becameInactive()
        let refreshed = await waitUntil { await api.snapshot().calls == calls + 1 && !model.isLoading }
        XCTAssertTrue(refreshed)
        XCTAssertEqual(model.reviewMoments, 2)
        XCTAssertFalse(model.reviewDue)
    }

    /// The screen's wait for one moment is ended by the next when a touch and a fresh load come within its 5
    /// seconds, the rider panning: the end of that wait leaves the next moment waiting (review-app-bl 1).
    func testAWaitEndedByTheNextMomentLeavesThatMomentWaiting() async {
        let clock = TestClock()
        let (model, api) = await reviewModel(clock: clock)
        model.noteInteraction()
        await reload(model, api)
        XCTAssertEqual(model.reviewMoments, 2)
        model.dropReviewMoment(1)
        XCTAssertTrue(model.reviewDue)
        // Something over the map during the second wait ends it.
        model.dropReviewMoment(2)
        XCTAssertFalse(model.reviewDue)
    }

    func testALinkEndsTheWaitAndTheNextCalmLoadIsTheNextMoment() async {
        let clock = TestClock()
        let (model, api) = await reviewModel(clock: clock)
        model.open(ScooterMapLink())
        XCTAssertFalse(model.reviewDue)
        await reload(model, api)
        XCTAssertEqual(model.reviewMoments, 2)
        XCTAssertTrue(model.reviewDue)
    }

    func testDelayedDataKeepsTheRestOfTheDayFromAsking() async {
        let clock = TestClock()
        let (model, api) = await reviewModel(clock: clock)
        model.noteInteraction()
        let vehicles = [scooter(id: "one", provider: "lime")]
        // Lime's positions 6 minutes old: "Lime data delayed".
        let limeSeenAt = ISO8601DateFormatter().string(from: clock.now.addingTimeInterval(-360))
        await api.setResponse(ScooterResponse(
            vehicles: vehicles, meta: ScooterResponseMetadata(
                partial: false, stale: true, failedSources: [], generatedAt: limeSeenAt, staleProviders: ["lime": limeSeenAt]
            )
        ))
        await reload(model, api)
        XCTAssertEqual(model.cardStatus, .delayed(showing: clock.now.addingTimeInterval(-360), app: .lime))
        XCTAssertFalse(model.reviewDue)

        // Up to date again later that day: still no ask.
        await api.setResponse(ScooterResponse(vehicles: vehicles))
        clock.advance(3_600)
        await reload(model, api)
        XCTAssertEqual(model.reviewMoments, 1)
        XCTAssertFalse(model.reviewDue)
    }

    /// The cache says an answer is stale while it collects the view's feeds again, as the first answer of a view mostly
    /// comes outside Switzerland, where feeds are collected only while someone looks: none of its apps late, the dock
    /// says nothing is delayed, and the day is neither a bad one nor one without use (week review, finding 4.1).
    func testAnAnswerOfFeedsCollectedAgainWithNoneLateIsNoBadDay() async {
        let clock = TestClock()
        let (model, api) = await reviewModel(clock: clock)
        model.noteInteraction()
        let vehicles = [scooter(id: "one", provider: "lime")]
        await api.setResponse(ScooterResponse(vehicles: vehicles, meta: collectedAgain(clock)))
        await reload(model, api)
        XCTAssertNil(model.cardStatus)
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.status(at: clock.now), .live)
        XCTAssertEqual(model.reviewMoments, 2)
        XCTAssertTrue(model.takeReviewMoment())
    }

    func testAnAnswerOfFeedsCollectedAgainWithNoneLateCountsTheDayWithUse() async {
        let clock = TestClock()
        // The second day: its only answer, of feeds collected again.
        let (second, api) = await reviewModel(clock: clock, earlierDays: 1, first: ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime")], meta: collectedAgain(clock)
        ))
        XCTAssertEqual(second.reviewMoments, 0)

        // The third day: a calm, fresh map asks.
        clock.advance(86_400)
        await api.setResponse(ScooterResponse(vehicles: [scooter(id: "one", provider: "lime")]))
        await reload(second, api)
        XCTAssertEqual(second.reviewMoments, 1)
        XCTAssertTrue(second.reviewDue)
    }

    /// As the cache answers a view whose feeds it collects again: stale and refreshing, no app late.
    private func collectedAgain(_ clock: TestClock) -> ScooterResponseMetadata {
        ScooterResponseMetadata(
            partial: false, stale: true, failedSources: [],
            generatedAt: ISO8601DateFormatter().string(from: clock.now.addingTimeInterval(-2)), mode: "vehicles",
            refreshing: true, followUpMs: 3_000, staleProviders: [:]
        )
    }

    /// Up to 1.4.0 the app kept the time of the last "Open in" for the ask; an updated app forgets it.
    func testTheTimeOfTheLastOpenInKeptUpTo140IsForgotten() async {
        let defaults = isolatedDefaults()
        defaults.set(Date(), forKey: "review-rental-opened-at")
        defaults.set(2, forKey: "review-use-days")
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        _ = ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: defaults)
        XCTAssertNil(defaults.object(forKey: "review-rental-opened-at"))
        XCTAssertEqual(defaults.integer(forKey: "review-use-days"), 2)
    }

    /// A model with a fresh feed on the map, or `first`, after `earlierDays` days with one: the third day by default.
    private func reviewModel(
        clock: TestClock, earlierDays: Int = 2, first: ScooterResponse? = nil
    ) async -> (ScooterMapModel, StubScooterAPI) {
        let defaults = isolatedDefaults()
        let earlier = ScooterReviewPrompt(defaults: defaults, version: ScooterLinks.appVersion)
        for day in stride(from: earlierDays, to: 0, by: -1) {
            earlier.noteUse(at: clock.now.addingTimeInterval(-Double(day) * 86_400))
        }
        let api = StubScooterAPI(response: first ?? ScooterResponse(vehicles: [scooter(id: "one", provider: "lime")]))
        let model = ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: defaults, now: { clock.now })
        model.refresh()
        let loaded = await waitUntil { model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        return (model, api)
    }

    /// The map refreshed, until the refresh is in.
    private func reload(_ model: ScooterMapModel, _ api: StubScooterAPI) async {
        let calls = await api.snapshot().calls
        model.refresh()
        let refreshed = await waitUntil { await api.snapshot().calls == calls + 1 && !model.isLoading }
        XCTAssertTrue(refreshed)
    }
}

// The minimum range (issue #12) and the units chosen in Settings (issue #14).
extension ScooterMapModelTests {
    /// Lime and Voi give a range and no battery, Bolt both, Dott only a battery and Bird neither. A minimum range
    /// judges a scooter's range when it gives one, else its battery by how far a full one takes its app's
    /// scooters in the latest answer (10 km when the answer does not say), and hides the scooters with neither.
    func testRangeFilterJudgesTheRangeElseTheBatteryAndHidesScootersWithNeither() async throws {
        defer { ScooterUnits.current = .automatic }
        let defaults = isolatedDefaults()
        defaults.set("metric", forKey: "units")
        let vehicles = [
            scooter(id: "lime-far", provider: "lime", battery: nil, rangeMeters: 9_000),
            scooter(id: "voi-near", provider: "voi", battery: nil, rangeMeters: 2_000),
            scooter(id: "bolt-full", provider: "bolt", battery: 90, rangeMeters: 30_000),
            scooter(id: "dott-battery", provider: "dott", battery: 70, rangeMeters: nil),
            scooter(id: "bird-unknown", provider: "bird", battery: nil, rangeMeters: nil)
        ]
        let api = StubScooterAPI(response: ScooterResponse(vehicles: vehicles, batteryRanges: ["dott": 18_700]))
        let model = ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: defaults, builtInZones: [])
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.batteryRanges, ["dott": 18_700])
        XCTAssertEqual(model.mapScooters.count, 5)
        model.selectScooter("bird:bird-unknown")

        // 7.6 km is read as the nearest whole kilometre. Dott's 70% of 18.7 km go 13.09 km.
        model.setMinimumRange(7_600)
        XCTAssertEqual(model.minimumRange, 8_000)
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), ["lime:lime-far", "bolt:bolt-full", "dott:dott-battery"])
        XCTAssertEqual(model.visibleCount, 3)
        XCTAssertTrue(model.hasActiveFilters)
        XCTAssertNil(model.selectedScooterID, "The scooter with neither range nor battery is hidden, and its card closes")
        XCTAssertEqual(defaults.integer(forKey: "minimum-range"), 8_000)
        XCTAssertNil(defaults.object(forKey: "minimum-battery"))
        // Filtered here, one by one: the server is not asked again.
        let calls = await api.snapshot().calls
        XCTAssertEqual(calls, 1)

        model.setMinimumRange(13_000)
        XCTAssertTrue(model.mapScooters.contains { $0.id == "dott:dott-battery" })
        model.setMinimumRange(14_000)
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), ["bolt:bolt-full"])

        // An answer that does not say judges Dott's by 10 km, which 70% of does not reach 8 km.
        model.setMinimumRange(8_000)
        await api.setResponse(ScooterResponse(vehicles: vehicles))
        await reload(model, api)
        XCTAssertEqual(model.batteryRanges, [:])
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), ["lime:lime-far", "bolt:bolt-full"])
        model.setMinimumRange(7_000)
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), ["lime:lime-far", "bolt:bolt-full", "dott:dott-battery"])

        model.setMinimumRange(40_000)
        XCTAssertEqual(model.minimumRange, 30_000, "No further than the slider's last step")
        model.showProviders([.voi])
        XCTAssertEqual(model.dock, .filtersHideEverything(ScooterFilterSummary(
            hiddenCount: 5, providers: [.voi], minimumRange: 30_000
        )))

        model.resetFilters()
        XCTAssertEqual(model.minimumRange, 0)
        XCTAssertFalse(model.hasActiveFilters)
        XCTAssertEqual(model.mapScooters.count, 5)
    }

    /// A provider with scooters in view is listed though the catalog no longer names it there, at 0 too where the
    /// rider's range minimum hides them all, as on the website: Bird's last scooter in Zürich, which it left on
    /// 7 December 2026, since the catalog lists each Swiss town's own operators.
    func testAProviderWhoseScootersInViewTheRangeMinimumHidesIsListedAtZero() async throws {
        defer { ScooterUnits.current = .automatic }
        let defaults = isolatedDefaults()
        defaults.set("metric", forKey: "units")
        // Bird's at 40% of a full battery's 10 km: 4 km.
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [
            scooter(id: "lime-far", provider: "lime", battery: nil, rangeMeters: 20_000),
            scooter(id: "bird-near", provider: "bird", battery: 40)
        ]))
        let model = ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: defaults, builtInZones: [])
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertFalse(ScooterProviderCoverage.providers(in: model.viewport).contains(.bird))
        XCTAssertTrue(model.availableProviders.contains(.bird))

        model.setMinimumRange(5_000)
        XCTAssertEqual(model.mapScooters.map(\.id), ["lime:lime-far"])
        XCTAssertEqual(model.count(for: .bird), 0)
        XCTAssertTrue(model.availableProviders.contains(.bird))
        let bird = try XCTUnwrap(model.filterProviders.first { $0.provider == .bird })
        XCTAssertEqual(bird.count, 0)
    }

    /// The paragraph under the slider: what each app switched on in the latest answer's batteryRanges needs, in
    /// the language and the units shown, and nothing at Any.
    func testRangeHelpReadsTheLatestAnswerTheAppsSwitchedOnAndTheUnits() async {
        defer {
            ScooterUnits.current = .automatic
            ScooterLanguage.current = .atLaunch
        }
        ScooterLanguage.current = .en
        let defaults = isolatedDefaults()
        defaults.set("metric", forKey: "units")
        let ranges = ["lime": 11_500, "bolt": 29_400, "voi": 72_800]
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "one", provider: "lime", battery: 60)], batteryRanges: ranges
        ))
        let model = ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: defaults, builtInZones: [])
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertNil(model.rangeHelp, "Nothing to say at Any")

        // Listed as the iPhone's region writes English ("and", or ", and" in the US).
        func list(_ items: String...) -> String { items.formatted(.list(type: .and).locale(model.writing.locale)) }
        let last = "Scooters without range or battery info are hidden while a minimum is set."
        model.setMinimumRange(6_000)
        XCTAssertEqual(
            model.rangeHelp.map { self.plainSpaces($0) },
            "Scooters that only report a battery need at least \(list("9% (Voi)", "21% (Bolt)", "53% (Lime)")). \(last)"
        )
        XCTAssertEqual(model.rangeHelp, ScooterRangeFilter.help(
            metres: 6_000, batteryRanges: ranges, enabledProviders: model.enabledProviders, locale: model.writing.locale
        ))

        model.setMinimumRange(12_000)
        XCTAssertEqual(
            model.rangeHelp.map { self.plainSpaces($0) },
            "Scooters that only report a battery need at least \(list("17% (Voi)", "41% (Bolt)")). Scooters from Lime that "
                + "only report a battery are hidden, as a full battery may not reach 12 km. \(last)"
        )

        model.setMinimumRange(6_000)
        model.toggle(provider: .bolt)
        XCTAssertEqual(
            model.rangeHelp.map { self.plainSpaces($0) },
            "Scooters that only report a battery need at least \(list("9% (Voi)", "53% (Lime)")). \(last)"
        )
        model.toggle(provider: .bolt)

        // 3 mi, written as the slider shows it in miles.
        model.units = .imperial
        model.setMinimumRange(ScooterRangeFilter.metres(steps: 3, unit: .miles))
        XCTAssertEqual(model.minimumRange, 4_828)
        XCTAssertEqual(
            model.rangeHelp.map { self.plainSpaces($0) },
            "Scooters that only report a battery need at least \(list("7% (Voi)", "17% (Bolt)", "42% (Lime)")). \(last)"
        )
        model.units = .metric

        // Every app gives a range in the next answer's view (Stuttgart): only that scooters with neither are hidden.
        await api.setResponse(ScooterResponse(vehicles: [scooter(id: "one", provider: "lime", battery: nil, rangeMeters: 9_000)]))
        await reload(model, api)
        XCTAssertEqual(model.rangeHelp.map { self.plainSpaces($0) }, last)

        model.setMinimumRange(0)
        XCTAssertNil(model.rangeHelp)
    }

    /// Zoomed out the server groups the scooters and filters them; it is asked with the minimum range in
    /// metres, and what it left out cannot be counted.
    func testClusteredRangeFilterIsAppliedByTheServerWhichCannotCountWhatItHides() async {
        defer { ScooterUnits.current = .automatic }
        let cluster = ScooterCluster(id: "12:1:1", latitude: 47.3769, longitude: 8.5417, count: 10, providers: ["lime": 10])
        let meta = ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters", zoom: 12)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [], clusters: [cluster], meta: meta))
        let defaults = isolatedDefaults()
        defaults.set("imperial", forKey: "units")
        let model = ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: defaults, builtInZones: [])
        model.updateViewport(zurichRegion, zoom: 12)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        let unfiltered = await api.snapshot()
        XCTAssertEqual(unfiltered.lastMinimumRange, 0)

        await api.setResponse(ScooterResponse(vehicles: [], meta: meta))
        // 3 mi, as the slider sets it in miles.
        model.setMinimumRange(ScooterRangeFilter.metres(steps: 3, unit: .miles))
        let filtered = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(filtered)
        let snapshot = await api.snapshot()
        XCTAssertEqual(snapshot.lastZoom, 12)
        XCTAssertEqual(snapshot.lastMinimumRange, 4_828)
        XCTAssertEqual(model.dock, .filtersHideEverything(ScooterFilterSummary(
            hiddenCount: nil, providers: [], minimumRange: 4_828
        )))

        // Kilometres chosen read the minimum as 5 km, which the server is asked for again.
        model.units = .metric
        let again = await waitUntil { await api.snapshot().calls == 3 && !model.isLoading }
        XCTAssertTrue(again)
        let inKilometres = await api.snapshot()
        XCTAssertEqual(inKilometres.lastMinimumRange, 5_000)
    }

    /// Kept in metres, read in whole steps of the unit shown: 5 km set reads "3 mi" in miles, and
    /// 5 km again once kilometres are chosen back. A stored value is read the same way.
    func testMinimumRangeIsReadInWholeStepsOfTheUnitsShown() {
        defer { ScooterUnits.current = .automatic }
        let defaults = isolatedDefaults()
        defaults.set("metric", forKey: "units")
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: defaults, builtInZones: []
        )
        model.setMinimumRange(5_000)
        XCTAssertEqual(model.rangeUnit, .kilometres)

        model.units = .imperial
        XCTAssertEqual(model.rangeUnit, .miles)
        XCTAssertEqual(model.minimumRange, 4_828)
        XCTAssertEqual(plainSpaces(ScooterRangeFilter.label(metres: model.minimumRange)), "3 mi+")
        model.units = .metric
        XCTAssertEqual(model.minimumRange, 5_000)

        for (stored, units, expected) in [(4_900, "metric", 5_000), (5_000, "imperial", 4_828), (99_000, "metric", 30_000),
                                          (-20, "metric", 0), (1_609, "imperial", 1_609)] {
            let restored = isolatedDefaults()
            restored.set(stored, forKey: "minimum-range")
            restored.set(units, forKey: "units")
            let model = ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
                defaults: restored, builtInZones: []
            )
            XCTAssertEqual(model.minimumRange, expected, "Stored \(stored) in \(units)")
        }

        // A battery minimum an earlier version kept beside the range is forgotten, and the range kept.
        let both = isolatedDefaults()
        both.set(60, forKey: "minimum-battery")
        both.set(5_000, forKey: "minimum-range")
        both.set("metric", forKey: "units")
        let restored = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: both, builtInZones: []
        )
        XCTAssertEqual(restored.minimumRange, 5_000)
        XCTAssertNil(both.object(forKey: "minimum-battery"))
        XCTAssertEqual(both.integer(forKey: "minimum-range"), 5_000)
        // Any kept beside it stays Any.
        let any = isolatedDefaults()
        any.set(60, forKey: "minimum-battery")
        any.set(0, forKey: "minimum-range")
        any.set("metric", forKey: "units")
        let anyRestored = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: any, builtInZones: []
        )
        XCTAssertEqual(anyRestored.minimumRange, 0)
        XCTAssertNil(any.object(forKey: "minimum-battery"))
    }

    /// A link's minimum range shows ahead of the rider's while the app runs, not kept nor counted, and an older
    /// link's minimum battery is left out: a link without a range shows the rider's own.
    func testALinkSetsAMinimumRangeAndLeavesOutABatteryMinimum() throws {
        defer { ScooterUnits.current = .automatic }
        let defaults = isolatedDefaults()
        defaults.set("metric", forKey: "units")
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: defaults, builtInZones: []
        )
        model.setMinimumRange(3_000)
        model.open(ScooterMapLink(minimumRange: 12_000))
        XCTAssertEqual(model.minimumRange, 12_000)

        let both = try XCTUnwrap(ScooterMapLink(url: XCTUnwrap(URL(string: "https://scootradar.com/?minBattery=60&minRange=5000"))))
        model.open(both)
        XCTAssertEqual(model.minimumRange, 5_000)

        let battery = try XCTUnwrap(ScooterMapLink(url: XCTUnwrap(URL(string: "https://scootradar.com/?minBattery=60"))))
        model.open(battery)
        XCTAssertEqual(model.minimumRange, 3_000, "The rider's own minimum")
        XCTAssertNil(defaults.object(forKey: "minimum-battery"))
    }

    /// A link's minimum range lasts for the visit. Moving the slider saves the new choice and Reset saves Any.
    func testALinksMinimumRangeIsForThatVisitAndNotTheRidersOwn() async throws {
        defer { ScooterUnits.current = .automatic }
        let defaults = isolatedDefaults()
        defaults.set("metric", forKey: "units")
        var events: [String] = []
        ScooterAnalytics.shared.observer = { name, value in
            if let name { events.append(value.map { "\(name) \($0)" } ?? name) }
        }
        defer { ScooterAnalytics.shared.observer = nil }
        func makeModel() -> ScooterMapModel {
            ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
                defaults: defaults, rangeRest: .milliseconds(50), builtInZones: []
            )
        }
        let model = makeModel()
        model.setMinimumRange(3_000)
        try await Task.sleep(for: .milliseconds(200))
        events.removeAll()

        // A friend's link with 10 km: shown, not kept, not counted.
        model.open(ScooterMapLink(minimumRange: 10_000))
        XCTAssertEqual(model.minimumRange, 10_000)
        XCTAssertEqual(defaults.integer(forKey: "minimum-range"), 3_000)
        try await Task.sleep(for: .milliseconds(200))
        XCTAssertFalse(events.contains { $0.hasPrefix("range_filter") })
        // The next launch: the rider's own.
        XCTAssertEqual(makeModel().minimumRange, 3_000)

        // A choice on the slider is the rider's own, kept and counted, and the link's is gone.
        model.setMinimumRange(8_000)
        XCTAssertEqual(model.minimumRange, 8_000)
        XCTAssertEqual(defaults.integer(forKey: "minimum-range"), 8_000)
        try await Task.sleep(for: .milliseconds(200))
        XCTAssertEqual(events.filter { $0.hasPrefix("range_filter") }, ["range_filter 8000"])

        // Reset ends a link's minimum too, and keeps Any.
        model.open(ScooterMapLink(minimumRange: 12_000))
        XCTAssertEqual(model.minimumRange, 12_000)
        model.resetFilters()
        XCTAssertEqual(model.minimumRange, 0)
        XCTAssertEqual(defaults.integer(forKey: "minimum-range"), 0)

        // A link without a range, after one with: the rider's own again.
        model.setMinimumRange(4_000)
        model.open(ScooterMapLink(minimumRange: 15_000))
        XCTAssertEqual(model.minimumRange, 15_000)
        model.open(ScooterMapLink(minimumRange: nil))
        XCTAssertEqual(model.minimumRange, 4_000)
    }

    /// A link's zones, vehicles and parking bays show while the app runs, as its minimum range does: not kept nor
    /// counted, and the rider's own at the next launch and after a link without them. The rider's choice in Settings
    /// or the Filters is kept and counted and ends the link's, and so does Reset for the vehicles and the bays.
    func testALinksZonesVehiclesAndParkingAreForThatVisitAndNotTheRidersOwn() throws {
        let defaults = isolatedDefaults()
        var events: [String] = []
        ScooterAnalytics.shared.observer = { name, _ in
            if let name { events.append(name) }
        }
        defer { ScooterAnalytics.shared.observer = nil }
        func makeModel() -> ScooterMapModel {
            ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
                defaults: defaults, builtInZones: []
            )
        }
        let model = makeModel()
        // The rider's own: no zones, bikes, no bays.
        model.showsZones = false
        model.chooseVehicles(.bikes)
        model.showParking(false)
        events.removeAll()

        // A friend's link: shown, not kept, not counted.
        let link = try XCTUnwrap(ScooterMapLink(url: XCTUnwrap(URL(
            string: "https://scootradar.com/map?zones=1&vehicles=scooter%2Cbike&parking=1"
        ))))
        model.open(link)
        XCTAssertTrue(model.showsZones)
        XCTAssertNotEqual(model.zoneState, .off)
        XCTAssertEqual(model.vehicleChoice, .both)
        XCTAssertTrue(model.showsParking)
        XCTAssertEqual(events, ["link_open"])
        XCTAssertEqual(defaults.object(forKey: "map-zones") as? Bool, false)
        XCTAssertEqual(defaults.string(forKey: "vehicles"), "bikes")
        XCTAssertEqual(defaults.object(forKey: "map-parking") as? Bool, false)
        // The next launch: the rider's own.
        let relaunched = makeModel()
        XCTAssertFalse(relaunched.showsZones)
        XCTAssertEqual(relaunched.vehicleChoice, .bikes)
        XCTAssertFalse(relaunched.showsParking)

        // A link without them, after one with: the rider's own again.
        model.open(ScooterMapLink())
        XCTAssertFalse(model.showsZones)
        XCTAssertEqual(model.zoneState, .off)
        XCTAssertEqual(model.vehicleChoice, .bikes)
        XCTAssertFalse(model.showsParking)

        // A choice in Settings or the Filters is the rider's own, kept and counted, and the link's is gone.
        model.open(ScooterMapLink(showsZones: false, vehicleChoice: .scooters, showsParking: false))
        events.removeAll()
        model.showsZones = true
        model.chooseVehicles(.both)
        model.showParking(true)
        XCTAssertEqual(events, ["zones_toggle", "vehicles_filter", "parking_filter"])
        XCTAssertTrue(model.showsZones)
        XCTAssertEqual(model.vehicleChoice, .both)
        XCTAssertTrue(model.showsParking)
        XCTAssertEqual(defaults.object(forKey: "map-zones") as? Bool, true)
        XCTAssertEqual(defaults.string(forKey: "vehicles"), "both")
        XCTAssertEqual(defaults.object(forKey: "map-parking") as? Bool, true)
        model.open(ScooterMapLink())
        XCTAssertTrue(model.showsZones)
        XCTAssertEqual(model.vehicleChoice, .both)
        XCTAssertTrue(model.showsParking)

        // Reset ends a link's vehicles and bays and keeps Scooters and the bays on; the zones are no filter.
        model.open(ScooterMapLink(showsZones: false, vehicleChoice: .bikes, showsParking: false))
        XCTAssertTrue(model.hasActiveFilters)
        model.resetFilters()
        XCTAssertEqual(model.vehicleChoice, .scooters)
        XCTAssertTrue(model.showsParking)
        XCTAssertFalse(model.showsZones)
        XCTAssertFalse(model.hasActiveFilters)
        XCTAssertEqual(defaults.string(forKey: "vehicles"), "scooters")
        XCTAssertEqual(defaults.object(forKey: "map-parking") as? Bool, true)
        // A link that names Scooters over the rider's bikes: Reset keeps Scooters as the rider's too.
        model.chooseVehicles(.bikes)
        model.open(ScooterMapLink(vehicleChoice: .scooters))
        model.resetFilters()
        XCTAssertEqual(defaults.string(forKey: "vehicles"), "scooters")
        model.open(ScooterMapLink())
        XCTAssertEqual(model.vehicleChoice, .scooters)
    }

    /// Settings › Units: Automatic, as before there was a choice, or kilometres or miles, at once
    /// everywhere and kept for the next launch.
    func testChosenUnitsMeasureEveryLengthAtOnceAndAreKept() {
        defer { ScooterUnits.current = .automatic }
        let defaults = isolatedDefaults()
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: defaults, builtInZones: []
        )
        XCTAssertEqual(model.units, .automatic)
        XCTAssertEqual(ScooterUnits.current, .automatic)
        XCTAssertEqual(ScooterLanguage.current.locale.measurementSystem, Locale.current.measurementSystem)

        model.units = .metric
        XCTAssertEqual(ScooterUnits.current, .metric)
        XCTAssertEqual(defaults.string(forKey: "units"), "metric")
        XCTAssertEqual(ScooterLanguage.current.locale.measurementSystem, .metric)
        XCTAssertEqual(model.writing.locale.measurementSystem, .metric)
        XCTAssertEqual(plainSpaces(Scooter.formattedLength(meters: 320)), "320 m")

        model.units = .imperial
        XCTAssertNotEqual(ScooterLanguage.current.locale.measurementSystem, .metric)
        XCTAssertTrue(plainSpaces(Scooter.formattedLength(meters: 300)).hasSuffix(" ft")
            || plainSpaces(Scooter.formattedLength(meters: 300)).hasSuffix(" yd"))
        XCTAssertTrue(plainSpaces(Scooter.formattedLength(meters: 3_000)).hasSuffix(" mi"))

        let restored = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: defaults, builtInZones: []
        )
        XCTAssertEqual(restored.units, .imperial)

        restored.units = .automatic
        XCTAssertEqual(defaults.string(forKey: "units"), "auto")
        XCTAssertEqual(ScooterLanguage.current.locale.measurementSystem, Locale.current.measurementSystem)

        defaults.set("furlongs", forKey: "units")
        XCTAssertEqual(ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: defaults, builtInZones: []
        ).units, .automatic)
    }

    private func plainSpaces(_ text: String) -> String {
        text.replacingOccurrences(of: "\u{00A0}", with: " ").replacingOccurrences(of: "\u{202F}", with: " ")
    }
}

// The dock's buttons where their labels are longest (Android b9b21516, 14 November 2026).
extension ScooterMapModelTests {
    /// A dock card's row on an iPhone SE: its 375 pt less the dock's margins and the card's padding.
    private static let phoneRow: CGFloat = 375 - 2 * 10 - 2 * 16

    /// The labels of the dock's buttons, in the language in use: the card's, the walk's and those of positions out of date.
    private static func dockLabels() -> [String] {
        [
            String(format: String(localized: "Open in %@"), "Lime"),
            String(localized: "Directions"),
            String(localized: "Open in Maps"),
            String(localized: "Hide route"),
            String(localized: "Try again"),
        ]
    }

    private func dockRowHeight(_ titles: [String], width: CGFloat, size: DynamicTypeSize, weights: [CGFloat] = []) -> CGFloat {
        let renderer = ImageRenderer(
            content: DockActionRow(weights: weights) {
                ForEach(Array(titles.enumerated()), id: \.offset) { index, title in
                    Button {} label: { Label(title, systemImage: "scooter") }
                        .buttonStyle(DockActionStyle(prominent: index == 0))
                }
            }
            .frame(width: width)
            .environment(\.dynamicTypeSize, size)
        )
        return renderer.uiImage?.size.height ?? 0
    }

    /// How tall a label is in a button of the row's width, with as many lines as it needs.
    private func dockLabelHeight(_ title: String, width: CGFloat, size: DynamicTypeSize) -> CGFloat {
        let renderer = ImageRenderer(
            content: Label(title, systemImage: "scooter")
                .designFont(14, .bold, relativeTo: .subheadline)
                .multilineTextAlignment(.center)
                // The button's padding.
                .frame(width: width - 2 * 12)
                .environment(\.dynamicTypeSize, size)
        )
        return renderer.uiImage?.size.height ?? 0
    }

    /// On an iPhone SE with the largest text, a button alone on its row wraps
    /// its label to a second line rather than cutting it short: the card's
    /// "Ouvrir dans Lime" or "Opna Lime-appið", stacked, and the out-of-date
    /// card's "Erneut versuchen" were cut on their one line on Android.
    func testADockButtonAloneOnItsRowWrapsItsLabelWholeWithTheLargestText() {
        defer { ScooterLanguage.current = .atLaunch }
        let width = Self.phoneRow
        let oneLine = dockRowHeight(["Go"], width: width, size: .accessibility5)
        XCTAssertGreaterThan(oneLine, 0)
        var wrapped: [String] = []
        for language in ScooterLanguage.allCases {
            ScooterLanguage.current = language
            for title in Self.dockLabels() {
                let height = dockRowHeight([title], width: width, size: .accessibility5)
                // As tall as its label needs: nothing is cut.
                XCTAssertGreaterThanOrEqual(
                    height + 0.5, dockLabelHeight(title, width: width, size: .accessibility5), "\(language): \(title)"
                )
                if height > oneLine + 1 { wrapped.append("\(language.rawValue): \(title)") }
                // Stacked, each button of the card is drawn the same.
                let card = dockRowHeight([title, title], width: width, size: .accessibility5)
                XCTAssertEqual(card, 2 * height + 8, accuracy: 1, "\(language): \(title)")
            }
        }
        // Those that need a second line take it.
        XCTAssertFalse(wrapped.isEmpty)
        for label in ["fr: Ouvrir dans Lime", "de: Erneut versuchen"] {
            XCTAssertTrue(wrapped.contains(label), "\(label) in \(wrapped)")
        }
    }

    /// At the standard size the card's two buttons, side by side, keep a line
    /// each in every language.
    func testAtTheStandardSizeTheCardsButtonsSideBySideKeepALineEach() {
        defer { ScooterLanguage.current = .atLaunch }
        let oneLine = dockRowHeight(["Go"], width: Self.phoneRow, size: .large)
        XCTAssertEqual(oneLine, 48, accuracy: 0.5)
        for language in ScooterLanguage.allCases {
            ScooterLanguage.current = language
            let open = String(format: String(localized: "Open in %@"), "Lime")
            let height = dockRowHeight([open, String(localized: "Directions")], width: Self.phoneRow, size: .large, weights: [1.5, 1])
            XCTAssertEqual(height, oneLine, accuracy: 0.5, "\(language)")
        }
    }

    /// Side by side, a button whose share falls short of its one line by under
    /// half a point, as the row allows, keeps its label on that line now that
    /// it may take two: SwiftUI draws it there, where Android had to take the
    /// half point from the gap.
    func testAButtonBesideAnotherGivenUnderHalfAPointTooLittleKeepsItsLine() throws {
        let title = "Directions"
        let ideal = try XCTUnwrap(dockButtonIdealWidth(title))
        let oneLine = dockRowHeight([title], width: Self.phoneRow, size: .large)
        // Each share 0.3 pt short of the button's line.
        let width = 2 * (ideal - 0.3) + 8
        XCTAssertEqual(dockRowHeight([title, title], width: width, size: .large), oneLine, accuracy: 0.5)
        // A full point short, they stack.
        XCTAssertGreaterThan(dockRowHeight([title, title], width: 2 * (ideal - 1) + 8, size: .large), oneLine + 1)
    }

    /// The width a dock button asks for to keep its label on one line, as its row reads it.
    private func dockButtonIdealWidth(_ title: String) -> CGFloat? {
        let reading = IdealWidthReading()
        _ = ImageRenderer(
            content: IdealWidthReader(reading: reading) {
                Button {} label: { Label(title, systemImage: "scooter") }
                    .buttonStyle(DockActionStyle(prominent: true))
            }
            .environment(\.dynamicTypeSize, .large)
        ).uiImage
        return reading.width
    }
}

private final class IdealWidthReading { var width: CGFloat? }

/// Lays out its one view at its ideal size, and notes its width.
private struct IdealWidthReader: Layout {
    let reading: IdealWidthReading

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let size = subviews.first?.sizeThatFits(.unspecified) ?? .zero
        reading.width = size.width
        return size
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        subviews.first?.place(at: bounds.origin, proposal: .unspecified)
    }
}

// Bikes beside scooters, in beta (docs/bikes-beta.md).
extension ScooterMapModelTests {
    /// Scooters, Bikes or Both is kept as the other settings are, Scooters until another is picked. Each choice
    /// asks for its vehicles at once; any but Scooters is a filter, which Reset takes back to Scooters. A range set
    /// is kept for the scooters and neither asked for nor judged with bikes alone.
    func testTheVehicleChoiceIsKeptAskedForAndCountsAsAFilterUntilReset() async throws {
        let defaults = isolatedDefaults()
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        func launch() -> ScooterMapModel {
            ScooterMapModel(api: api, locationManager: CLLocationManager(), defaults: defaults, builtInZones: [])
        }
        let model = launch()
        XCTAssertEqual(model.vehicleChoice, .scooters)
        XCTAssertFalse(model.hasActiveFilters)
        model.updateViewport(zurichRegion, zoom: 16)
        var asked = await waitUntil { await api.snapshot().calls == 1 && !model.isLoading }
        XCTAssertTrue(asked)
        var vehicles = await api.vehiclesAsked()
        XCTAssertEqual(vehicles, [.scooters])

        model.setMinimumRange(5_000)
        let range = ScooterRangeFilter.snapped(5_000, unit: model.rangeUnit)
        XCTAssertEqual(model.minimumRange, range)

        model.vehicleChoice = .bikes
        XCTAssertEqual(defaults.string(forKey: "vehicles"), "bikes")
        XCTAssertTrue(model.hasActiveFilters)
        XCTAssertEqual(model.minimumRange, 0)
        asked = await waitUntil { await api.vehiclesAsked().last == .bikes && !model.isLoading }
        XCTAssertTrue(asked)
        // The next launch shows bikes.
        XCTAssertEqual(launch().vehicleChoice, .bikes)

        model.vehicleChoice = .both
        XCTAssertEqual(model.minimumRange, range)
        asked = await waitUntil { await api.vehiclesAsked().last == .both && !model.isLoading }
        XCTAssertTrue(asked)

        // The dock's "Show all" keeps the vehicles chosen; the sheet's Reset goes back to Scooters.
        model.resetFilters(keepsVehicles: true)
        XCTAssertEqual(model.vehicleChoice, .both)
        XCTAssertEqual(model.minimumRange, 0)
        XCTAssertTrue(model.hasActiveFilters)
        model.resetFilters()
        XCTAssertEqual(model.vehicleChoice, .scooters)
        XCTAssertFalse(model.hasActiveFilters)
        XCTAssertEqual(defaults.string(forKey: "vehicles"), "scooters")
        asked = await waitUntil { await api.vehiclesAsked().last == .scooters && !model.isLoading }
        XCTAssertTrue(asked)
        vehicles = await api.vehiclesAsked()
        XCTAssertEqual(vehicles.first, .scooters)
        XCTAssertEqual(launch().vehicleChoice, .scooters)

        // A value this build does not know is Scooters.
        defaults.set("trams", forKey: "vehicles")
        XCTAssertEqual(launch().vehicleChoice, .scooters)
    }

    /// In Oslo's night ban, with a scooter and an e-bike in view: Scooters counts the scooter and says the ban;
    /// Bikes counts the e-bike and says no ban, nor does its card; Both counts the two as vehicles, ban said.
    func testWithBikesAloneTheMapCountsBikesAndSaysNoNightBan() async throws {
        let clock = TestClock()
        // 23:30 in Oslo, during its night ban.
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-10-12T21:30:00Z"))
        let formatter = ISO8601DateFormatter()
        let oslo = GeoPoint(latitude: 59.9139, longitude: 10.7522)
        let voi = scooter(id: "voi", provider: "voi", latitude: oslo.latitude, longitude: oslo.longitude)
        let ebike = scooter(id: "ebike", provider: "lime", latitude: oslo.latitude, longitude: oslo.longitude + 0.0005, kind: .ebike)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [voi, ebike], meta: ScooterResponseMetadata(
            partial: false, failedSources: [], generatedAt: formatter.string(from: clock.now),
            refreshAfterSeconds: 60, expiresAt: formatter.string(from: clock.now.addingTimeInterval(300))
        )))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(MKCoordinateRegion(
            center: oslo.coordinate, span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        ), zoom: 16)
        var loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        let curfew = try XCTUnwrap(RentalCurfew.active(at: model.viewport.center, on: clock.now))

        // The stub answers both kinds whatever is asked: the map shows those chosen.
        XCTAssertEqual(model.mapScooters.map(\.id), [voi.id])
        XCTAssertEqual(model.dockNotices.first, .curfew(curfew))
        XCTAssertEqual(model.dockLine(at: clock.now).title, "1 scooter")
        XCTAssertEqual(model.showResultsTitle, "Show 1 scooter")

        model.vehicleChoice = .bikes
        loaded = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.mapScooters.map(\.id), [ebike.id])
        XCTAssertFalse(model.dockNotices.contains(.curfew(curfew)))
        XCTAssertEqual(model.dockLine(at: clock.now).title, "1 bike")
        XCTAssertEqual(model.showResultsTitle, "Show 1 bike")
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the count, got \(model.dock)") }
        XCTAssertEqual(summary.countLabel, "bike on this map")
        XCTAssertNil(model.cardContent(for: ebike).curfew)
        XCTAssertNotNil(model.cardContent(for: voi).curfew)

        model.vehicleChoice = .both
        loaded = await waitUntil { await api.snapshot().calls == 3 && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(Set(model.mapScooters.map(\.id)), [voi.id, ebike.id])
        XCTAssertEqual(model.dockNotices.first, .curfew(curfew))
        XCTAssertEqual(model.dockLine(at: clock.now).title, "2 vehicles")
        XCTAssertEqual(model.showResultsTitle, "Show 2 vehicles")
    }
}

// MARK: Providers by kind (Desk [552])

extension ScooterMapModelTests {
    /// In Zürich: PubliBike's scooters and bikes, Lime's, and Bolt's scooters.
    private func zurichVehicles() -> [Scooter] {
        [
            scooter(id: "pb-s1", provider: "publibike"),
            scooter(id: "pb-s2", provider: "publibike", latitude: 47.3771),
            scooter(id: "pb-b1", provider: "publibike", latitude: 47.3767, kind: .bike),
            scooter(id: "pb-b2", provider: "publibike", latitude: 47.3765, kind: .ebike),
            scooter(id: "pb-b3", provider: "publibike", latitude: 47.3773, kind: .ebike),
            scooter(id: "lime-s", provider: "lime", latitude: 47.3770),
            scooter(id: "lime-b", provider: "lime", latitude: 47.3768, kind: .ebike),
            scooter(id: "bolt-s", provider: "bolt", latitude: 47.3772),
        ]
    }

    private func entry(_ group: ScooterProviderGroup, _ provider: ScooterProvider) -> ScooterProviderEntry? {
        group.entries.first { $0.provider == provider }
    }

    /// With Both, the Filters list the scooters' providers and the bikes' apart, each with its count and its ticks; the
    /// bikes' only those with bikes in view, so not Bolt. PubliBike's bikes ticked off go and its scooters stay, and it
    /// stays listed under Bikes. Scooters lists the scooter set alone, Bikes the bike set, as before.
    func testWithBothTheFiltersListScootersAndBikesApartSoPubliBikesBikesCanBeHidden() async {
        var filterEvents: [[String: String]] = []
        ScooterAnalytics.shared.dataObserver = { name, data in
            if name == "provider_filter" { filterEvents.append(data) }
        }
        defer { ScooterAnalytics.shared.dataObserver = nil }
        let api = StubScooterAPI(response: ScooterResponse(vehicles: zurichVehicles()))
        let model = makeModel(api: api)
        model.chooseVehicles(.both)
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        let groups = model.filterProviderGroups
        XCTAssertEqual(groups.map(\.kind), [.scooter, .bike])
        XCTAssertTrue(groups.allSatisfy(\.showsHeading))
        XCTAssertEqual(entry(groups[0], .publibike)?.count, 2)
        XCTAssertEqual(entry(groups[0], .lime)?.count, 1)
        XCTAssertEqual(entry(groups[0], .bolt)?.count, 1)
        XCTAssertEqual(entry(groups[1], .publibike)?.count, 3)
        XCTAssertEqual(entry(groups[1], .lime)?.count, 1)
        XCTAssertNil(entry(groups[1], .bolt))
        XCTAssertEqual(model.visibleCount, 8)
        XCTAssertTrue(model.allProvidersSelected)

        model.toggle(provider: .publibike, kind: .bike)
        XCTAssertEqual(
            Set(model.mapScooters.filter { $0.provider == "publibike" }.map(\.id)),
            ["publibike:pb-s1", "publibike:pb-s2"]
        )
        XCTAssertEqual(model.visibleCount, 5)
        XCTAssertEqual(model.showResultsTitle, ScooterFiltering.showResultsTitle(count: 5, kinds: .both))
        XCTAssertFalse(model.allProvidersSelected)
        let after = model.filterProviderGroups
        XCTAssertEqual(entry(after[1], .publibike)?.isEnabled, false)
        XCTAssertEqual(entry(after[1], .publibike)?.count, 3)
        XCTAssertEqual(entry(after[0], .publibike)?.isEnabled, true)
        // Its chip shows as on: its scooters are shown.
        XCTAssertEqual(model.filterProviders.first { $0.provider == .publibike }?.isEnabled, true)
        XCTAssertEqual(filterEvents, [["platform": "ios", "provider": "publibike", "result": "disabled", "kind": "bike"]])

        // Scooters: one list, of the scooter set, which hides nothing.
        model.chooseVehicles(.scooters)
        let scooterList = model.filterProviderGroups
        XCTAssertEqual(scooterList.map(\.kind), [.scooter])
        XCTAssertFalse(scooterList[0].showsHeading)
        XCTAssertEqual(entry(scooterList[0], .publibike)?.isEnabled, true)
        XCTAssertEqual(entry(scooterList[0], .publibike)?.count, 2)
        XCTAssertTrue(model.allProvidersSelected)
        XCTAssertFalse(model.hasActiveFilters)

        // Bikes: one list, of the bike set, without Bolt, which rents scooters alone in Zürich (Desk [796]).
        model.chooseVehicles(.bikes)
        let bikeList = model.filterProviderGroups
        XCTAssertEqual(bikeList.map(\.kind), [.bike])
        XCTAssertEqual(entry(bikeList[0], .publibike)?.isEnabled, false)
        XCTAssertNil(entry(bikeList[0], .bolt))
        XCTAssertFalse(model.allProvidersSelected)
        XCTAssertEqual(model.mapScooters.map(\.id), ["lime:lime-b"])
        // A tick there is the bike set's.
        model.toggle(provider: .lime)
        XCTAssertEqual(filterEvents.last?["kind"], "bike")
        XCTAssertFalse(model.enabledBikeProviders.contains(.lime))
        XCTAssertTrue(model.enabledProviders.contains(.lime))
        // A scooter's tick in Both.
        model.chooseVehicles(.both)
        model.toggle(provider: .bolt, kind: .scooter)
        XCTAssertEqual(filterEvents.last, ["platform": "ios", "provider": "bolt", "result": "disabled", "kind": "scooter"])
    }

    /// A group counts each app's scooters by the scooter set and its bikes by the bike set: one that holds only
    /// PubliBike's bikes goes with them, and the Filters still count them.
    func testWithBothAGroupCountsEachAppsScootersAndBikesByTheirOwnSet() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [],
            clusters: [
                ScooterCluster(id: "13:1:1", latitude: 47.377, longitude: 8.541, count: 14,
                               providers: ["publibike": 12, "bolt": 2], bikeProviders: ["publibike": 9]),
                ScooterCluster(id: "13:1:2", latitude: 47.378, longitude: 8.542, count: 4,
                               providers: ["publibike": 4], bikeProviders: ["publibike": 4]),
            ],
            meta: ScooterResponseMetadata(partial: false, failedSources: [], mode: "clusters", zoom: 13)
        ))
        let model = makeModel(api: api)
        model.chooseVehicles(.both)
        model.updateViewport(zurichRegion, zoom: 13, zoomLevel: 13)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.mapClusters.count == 2 && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.visibleCount, 18)
        XCTAssertEqual(model.count(for: .publibike, kind: .scooter), 3)
        XCTAssertEqual(model.count(for: .publibike, kind: .bike), 13)

        model.toggle(provider: .publibike, kind: .bike)
        XCTAssertEqual(model.visibleCount, 5)
        XCTAssertEqual(model.mapClusters.map(\.id), ["13:1:1"])
        XCTAssertEqual(model.mapClusters.first?.count, 5)
        let bikes = model.filterProviderGroups.first { $0.kind == .bike }
        XCTAssertEqual(bikes.flatMap { entry($0, .publibike) }?.count, 13)
        XCTAssertEqual(bikes.flatMap { entry($0, .publibike) }?.isEnabled, false)

        model.toggle(provider: .publibike, kind: .scooter)
        XCTAssertEqual(model.visibleCount, 2)
        XCTAssertEqual(model.mapClusters.first?.providers, ["bolt": 2])
    }

    /// A chip acts on the set of the vehicles chosen, and with Both on both: on in either, a tap turns it off in both,
    /// otherwise on in both. All, Show all and Reset clear both sets.
    func testQuickChipsActOnTheSetsOfTheVehiclesChosenAndShowAllClearsBoth() async {
        var quickEvents: [[String: String]] = []
        ScooterAnalytics.shared.dataObserver = { name, data in
            if name == "provider_filter" { quickEvents.append(data) }
        }
        defer { ScooterAnalytics.shared.dataObserver = nil }
        let all = Set(ScooterProvider.allCases)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: zurichVehicles()))
        let model = makeModel(api: api)
        model.chooseVehicles(.both)
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        model.toggleQuickProvider(.publibike)
        XCTAssertEqual(model.enabledProviders, [.publibike])
        XCTAssertEqual(model.enabledBikeProviders, [.publibike])
        model.toggleQuickProvider(.publibike)
        XCTAssertEqual(model.enabledProviders, all)
        XCTAssertEqual(model.enabledBikeProviders, all)

        // PubliBike's bikes off in the Filters: its chip is on, as its scooters show.
        model.toggle(provider: .publibike, kind: .bike)
        XCTAssertTrue(model.providersShown.contains(.publibike))
        quickEvents.removeAll()
        model.toggleQuickProvider(.publibike)
        XCTAssertFalse(model.enabledProviders.contains(.publibike))
        XCTAssertFalse(model.enabledBikeProviders.contains(.publibike))
        XCTAssertFalse(model.providersShown.contains(.publibike))
        model.toggleQuickProvider(.publibike)
        XCTAssertEqual(model.enabledProviders, all)
        XCTAssertEqual(model.enabledBikeProviders, all)
        XCTAssertTrue(model.allProvidersSelected)
        // A chip's carries no kind.
        XCTAssertEqual(quickEvents.map { $0["kind"] }, [nil, nil])

        // With Scooters, the scooter set alone; with Bikes, the bike set alone.
        model.chooseVehicles(.scooters)
        model.toggleQuickProvider(.lime)
        XCTAssertEqual(model.enabledProviders, [.lime])
        XCTAssertEqual(model.enabledBikeProviders, all)
        model.chooseVehicles(.bikes)
        model.toggleQuickProvider(.voi)
        XCTAssertEqual(model.enabledBikeProviders, [.voi])
        XCTAssertEqual(model.enabledProviders, [.lime])

        model.showAllProviders()
        XCTAssertEqual(model.enabledProviders, all)
        XCTAssertEqual(model.enabledBikeProviders, all)

        model.toggle(provider: .publibike)
        model.chooseVehicles(.scooters)
        model.toggle(provider: .bolt)
        model.resetFilters(keepsVehicles: true)
        XCTAssertEqual(model.enabledProviders, all)
        XCTAssertEqual(model.enabledBikeProviders, all)
        model.toggle(provider: .bolt, kind: .bike)
        model.resetFilters()
        XCTAssertEqual(model.enabledBikeProviders, all)
    }

    /// With Both, an app is on for the kinds it has here: Bolt, whose bikes stay ticked though it rents none in Zürich,
    /// showed as on with its scooters off, bays and zones too, and its chip switched it off once more.
    func testWithBothAnAppIsOnOnlyForAKindItHasHere() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: zurichVehicles()))
        let model = makeModel(api: api)
        model.chooseVehicles(.both)
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertTrue(ScooterProviderCoverage.providers(in: model.viewport).contains(.bolt))
        XCTAssertFalse(ScooterProviderCoverage.bikeProviders(in: model.viewport).contains(.bolt))

        model.toggle(provider: .bolt, kind: .scooter)
        XCTAssertTrue(model.enabledBikeProviders.contains(.bolt))
        XCTAssertFalse(model.providersShown.contains(.bolt))
        XCTAssertEqual(model.dockChips.first { $0.provider == .bolt }?.isEnabled, false)
        // PubliBike rents both: with its bikes off its scooters keep it on, and the other way round.
        model.toggle(provider: .publibike, kind: .bike)
        XCTAssertTrue(model.providersShown.contains(.publibike))
        model.toggle(provider: .publibike, kind: .bike)
        model.toggle(provider: .publibike, kind: .scooter)
        XCTAssertTrue(model.providersShown.contains(.publibike))
        model.toggle(provider: .publibike, kind: .bike)
        XCTAssertFalse(model.providersShown.contains(.publibike))
    }

    /// With Both, an app whose bikes alone are off is still on the map: the card names no app, as on the website.
    func testTheHiddenCardNamesNoAppWhereOnlyAnAppsBikesAreOff() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [scooter(id: "lime-bike", provider: "lime", kind: .ebike)]))
        let model = makeModel(api: api)
        model.chooseVehicles(.both)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        model.toggle(provider: .lime, kind: .bike)
        XCTAssertEqual(model.dock, .filtersHideEverything(ScooterFilterSummary(hiddenCount: 1, providers: [], kinds: .both)))

        // Off for scooters too, Lime is left out, and the card names the others.
        model.toggle(provider: .lime, kind: .scooter)
        guard case let .filtersHideEverything(summary) = model.dock else { return XCTFail("Expected the filters' card") }
        XCTAssertFalse(summary.providers.isEmpty)
        XCTAssertFalse(summary.providers.contains(.lime))
    }

    /// The bike set starts as a copy of the scooter set where none is kept, and is kept from the first change of either;
    /// from then on each is its own. One the catalog adds later has its bikes on.
    func testTheBikeSetStartsAsACopyOfTheScooterSetAndIsKeptFromTheFirstChange() {
        let all = Set(ScooterProvider.allCases)
        let defaults = isolatedDefaults()
        func makeModel() -> ScooterMapModel {
            ScooterMapModel(
                api: StubScooterAPI(response: ScooterResponse(vehicles: [])),
                locationManager: CLLocationManager(),
                defaults: defaults,
                builtInZones: []
            )
        }
        defaults.set(["voi", "bolt"], forKey: "disabled-providers")
        let first = makeModel()
        XCTAssertEqual(first.enabledBikeProviders, all.subtracting([.voi, .bolt]))
        XCTAssertNil(defaults.array(forKey: ScooterMapModel.disabledBikeProvidersKey))
        XCTAssertEqual(ScooterMapModel.disabledBikeProvidersKey, "disabled-bike-providers")

        // A change of the scooter set keeps the bike set as it was read.
        first.toggle(provider: .bolt)
        XCTAssertEqual(defaults.array(forKey: "disabled-bike-providers") as? [String], ["bolt", "voi"])
        let second = makeModel()
        XCTAssertEqual(second.enabledProviders, all.subtracting([.voi]))
        XCTAssertEqual(second.enabledBikeProviders, all.subtracting([.voi, .bolt]))

        second.toggle(provider: .voi, kind: .bike)
        XCTAssertEqual(makeModel().enabledBikeProviders, all.subtracting([.bolt]))
        XCTAssertEqual(makeModel().enabledProviders, all.subtracting([.voi]))

        // A list kept before a provider came, or naming one gone.
        defaults.set(["bolt", "gone"], forKey: "disabled-bike-providers")
        XCTAssertEqual(makeModel().enabledBikeProviders, all.subtracting([.bolt]))

        // One app alone among the scooters: its bikes alone too, until another's are ticked.
        let other = isolatedDefaults()
        other.set("lime", forKey: "only-provider")
        let alone = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: other, builtInZones: []
        )
        XCTAssertEqual(alone.enabledBikeProviders, [.lime])
        alone.chooseVehicles(.bikes)
        alone.toggle(provider: .voi)
        XCTAssertEqual(alone.enabledBikeProviders, [.lime, .voi])
        XCTAssertEqual(alone.enabledProviders, [.lime])
        XCTAssertEqual(other.string(forKey: "only-provider"), "lime")
        XCTAssertEqual(
            Set(other.array(forKey: "disabled-bike-providers") as? [String] ?? []),
            Set(all.subtracting([.lime, .voi]).map(\.rawValue))
        )
    }

    /// One app alone stays alone when the catalog grows, its bikes as its scooters, with Both and with Bikes; a tap on its
    /// chip then shows all.
    func testARiderWithOneAppsBikesAloneKeepsThemAloneWhenTheCatalogGrows() {
        let all = Set(ScooterProvider.allCases)
        for choice in [ScooterVehicleChoice.both, .bikes] {
            let defaults = isolatedDefaults()
            func makeModel() -> ScooterMapModel {
                ScooterMapModel(
                    api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
                    defaults: defaults, builtInZones: []
                )
            }
            /// As kept before PubliBike was in the catalog: the lists lack it.
            func saveWithoutPubliBike() {
                for key in ["disabled-providers", "disabled-bike-providers"] {
                    defaults.set((defaults.array(forKey: key) as? [String] ?? []).filter { $0 != "publibike" }, forKey: key)
                }
            }
            let first = makeModel()
            first.chooseVehicles(choice)
            first.toggleQuickProvider(.voi)
            XCTAssertEqual(first.enabledBikeProviders, [.voi])
            saveWithoutPubliBike()

            let second = makeModel()
            XCTAssertEqual(second.enabledBikeProviders, [.voi])
            XCTAssertEqual(second.enabledProviders, choice == .both ? [.voi] : all)
            XCTAssertEqual(defaults.string(forKey: "only-bike-provider"), "voi")
            second.toggleQuickProvider(.voi)
            XCTAssertEqual(second.enabledBikeProviders, all)
            XCTAssertEqual(second.enabledProviders, all)
            XCTAssertNil(defaults.string(forKey: "only-bike-provider"))

            // Two on: one added since comes on, as before.
            second.toggleQuickProvider(.voi)
            second.toggle(provider: .lime, kind: .bike)
            XCTAssertNil(defaults.string(forKey: "only-bike-provider"))
            saveWithoutPubliBike()
            XCTAssertEqual(makeModel().enabledBikeProviders, [.lime, .publibike, .voi])
        }
    }

    /// The bikes' list of a version before only-bike-provider is read once for the choice it was kept with: Long Beach Bike
    /// Share, in the catalog since 29 December 2026, had joined the bikes of every app shown alone until then.
    func testABikeListKeptBeforeTheRuleForOneAppIsReadOnceForItsChoice() {
        let all = Set(ScooterProvider.allCases)
        func ids(_ providers: Set<ScooterProvider>) -> [String] { providers.map(\.rawValue).sorted() }
        /// Starts twice on what a version before kept, and gives the sets of the first start, which the second has too.
        func start(
            scootersOff: Set<ScooterProvider>, only: String? = nil, bikesOff: [String]?
        ) -> (scooters: Set<ScooterProvider>, bikes: Set<ScooterProvider>, defaults: UserDefaults) {
            let defaults = isolatedDefaults()
            defaults.set(true, forKey: "disabled-providers-checked")
            defaults.set(ids(scootersOff), forKey: "disabled-providers")
            if let only { defaults.set(only, forKey: "only-provider") }
            if let bikesOff { defaults.set(bikesOff, forKey: "disabled-bike-providers") }
            func makeModel() -> ScooterMapModel {
                ScooterMapModel(
                    api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
                    defaults: defaults, builtInZones: []
                )
            }
            let first = makeModel()
            XCTAssertTrue(defaults.bool(forKey: "disabled-bike-providers-checked"))
            let second = makeModel()
            XCTAssertEqual(second.enabledProviders, first.enabledProviders)
            XCTAssertEqual(second.enabledBikeProviders, first.enabledBikeProviders)
            return (first.enabledProviders, first.enabledBikeProviders, defaults)
        }
        /// A list of those off, kept before Long Beach Bike Share was in the catalog.
        func offBeforeLongBeach(but on: Set<ScooterProvider>) -> [String] { ids(all.subtracting(on)).filter { $0 != "long_beach_bike_share" } }
        guard let longBeach = ScooterProvider(rawValue: "long_beach_bike_share"), let neuron = ScooterProvider(rawValue: "neuron") else {
            return XCTFail("Expected Neuron and Long Beach Bike Share in the catalog")
        }

        // Voi alone: alone again.
        let one = start(scootersOff: all.subtracting([.voi]), only: "voi", bikesOff: offBeforeLongBeach(but: [.voi]))
        XCTAssertEqual(one.scooters, [.voi])
        XCTAssertEqual(one.bikes, [.voi])
        XCTAssertEqual(one.defaults.string(forKey: "only-bike-provider"), "voi")
        XCTAssertEqual(one.defaults.array(forKey: "disabled-bike-providers") as? [String], ids(all.subtracting([.voi])))

        // Neuron alone, the newest when it was chosen, which its list doesn't say: as its scooters are.
        let newest = start(
            scootersOff: all.subtracting([neuron]), only: "neuron", bikesOff: offBeforeLongBeach(but: [neuron])
        )
        XCTAssertEqual(newest.bikes, [neuron])
        XCTAssertEqual(newest.defaults.string(forKey: "only-bike-provider"), "neuron")

        // Voi alone with Both, then tapped once Long Beach had joined it: the map was empty but for its bikes. All again.
        let tapped = start(scootersOff: all, bikesOff: offBeforeLongBeach(but: []))
        XCTAssertEqual(tapped.scooters, all)
        XCTAssertEqual(tapped.bikes, all)
        XCTAssertEqual(tapped.defaults.array(forKey: "disabled-providers") as? [String], [])
        XCTAssertEqual(tapped.defaults.array(forKey: "disabled-bike-providers") as? [String], [])

        // The same with Bikes alone can't be told from a choice: the scooters, all on or Voi's, and the bikes stay.
        let bikesTapped = start(scootersOff: [], bikesOff: offBeforeLongBeach(but: []))
        XCTAssertEqual(bikesTapped.scooters, all)
        XCTAssertEqual(bikesTapped.bikes, [longBeach])
        XCTAssertEqual(bikesTapped.defaults.string(forKey: "only-bike-provider"), "long_beach_bike_share")
        let voisScooters = start(scootersOff: all.subtracting([.voi]), only: "voi", bikesOff: offBeforeLongBeach(but: []))
        XCTAssertEqual(voisScooters.scooters, [.voi])
        XCTAssertEqual(voisScooters.bikes, [longBeach])

        // Lime and Long Beach, chosen with Both since: as kept, though one chosen alone before has Long Beach's bikes too.
        let newestTwo = start(scootersOff: all.subtracting([.lime, longBeach]), bikesOff: ids(all.subtracting([.lime, longBeach])))
        XCTAssertEqual(newestTwo.scooters, [.lime, longBeach])
        XCTAssertEqual(newestTwo.bikes, [.lime, longBeach])
        XCTAssertNil(newestTwo.defaults.string(forKey: "only-bike-provider"))

        // Two on: as kept. So is a list that hides one app, and one that hides none.
        let two = start(scootersOff: all.subtracting([.lime, .voi]), bikesOff: offBeforeLongBeach(but: [.lime, .voi]))
        XCTAssertEqual(two.scooters, [.lime, .voi])
        XCTAssertEqual(two.bikes, [.lime, longBeach, .voi])
        XCTAssertNil(two.defaults.string(forKey: "only-bike-provider"))
        XCTAssertEqual(start(scootersOff: [], bikesOff: ["publibike"]).bikes, all.subtracting([.publibike]))
        XCTAssertEqual(start(scootersOff: all.subtracting([.voi]), only: "voi", bikesOff: []).bikes, all)

        // None kept: the bikes take the scooters' choice, one alone included, and are kept from the first change.
        let none = start(scootersOff: all.subtracting([.voi]), only: "voi", bikesOff: nil)
        XCTAssertEqual(none.bikes, [.voi])
        XCTAssertNil(none.defaults.array(forKey: "disabled-bike-providers"))
    }

    /// The catalog's providers since 5 December 2026, which date a list, each once, and what the lists say of their day.
    func testABikeListIsReadForTheDayItWasMade() {
        let groups = ScooterMapModel.providersSince5December2026
        let all = groups.flatMap { $0 }
        XCTAssertEqual(all.count, 122)
        XCTAssertEqual(Set(all).count, 122)
        XCTAssertEqual(all.filter { ScooterProvider(rawValue: $0) == nil }, [])
        let later = all + ["newco"]
        func upTo(_ newest: String) -> [String] { groups[...(groups.firstIndex { $0.contains(newest) } ?? 0)].flatMap { $0 } }
        func chosen(bikesOff: [String], scootersOff: [String] = [], only: String? = nil) -> [Set<String>?]? {
            ScooterMapModel.providersChosen(disabledBikes: bikesOff, disabledScooters: scootersOff, onlyScooters: only, catalog: later)
                .map { [$0.scooters, $0.bikes] }
        }

        for newest in ["zippy", "moin", "neuron", "long_beach_bike_share"] {
            XCTAssertEqual(chosen(bikesOff: upTo(newest).filter { $0 != "voi" }), [nil, ["voi"]])
            XCTAssertNil(chosen(bikesOff: upTo(newest).filter { $0 != "voi" && $0 != "lime" }))
        }
        XCTAssertNil(chosen(bikesOff: []))
        XCTAssertNil(chosen(bikesOff: ["newco"]))
        // A new one turned off by hand since makes the list no newer, an older one on by hand no older.
        for since in ["felyx", "neuron", "newco"] {
            XCTAssertEqual(chosen(bikesOff: upTo("zippy").filter { $0 != "voi" } + [since]), [nil, ["voi"]])
        }
        XCTAssertNil(chosen(bikesOff: upTo("neuron").filter { $0 != "voi" && $0 != "moin" }))
        // None left on: the scooters' one app where its bikes aren't off by name, else all where no scooters are on either.
        XCTAssertEqual(chosen(bikesOff: upTo("monabike"), scootersOff: upTo("monabike"), only: "neuron"), [nil, ["neuron"]])
        XCTAssertEqual(chosen(bikesOff: all, scootersOff: all, only: "newco"), [nil, ["newco"]])
        XCTAssertNil(chosen(bikesOff: upTo("neuron"), scootersOff: upTo("monabike"), only: "neuron"))
        // One that came since the tap, and so is the only one on for scooters, was not chosen.
        XCTAssertEqual(chosen(bikesOff: upTo("moin"), scootersOff: all.filter { $0 != "neuron" }, only: "neuron"), [Set(later), Set(later)])
        XCTAssertEqual(chosen(bikesOff: upTo("neuron"), scootersOff: all, only: "newco"), [Set(later), Set(later)])
        XCTAssertEqual(chosen(bikesOff: upTo("neuron"), scootersOff: all), [Set(later), Set(later)])
        XCTAssertNil(chosen(bikesOff: upTo("neuron"), scootersOff: all.filter { $0 != "bolt" }))
        XCTAssertNil(chosen(bikesOff: upTo("neuron")))
    }

    /// Bike stations follow the bike set; parking spots the scooter set with Scooters, the bike set with Bikes, and with
    /// Both either.
    func testStationsFollowTheBikeSetAndParkingTheSetsOfTheVehiclesChosen() async {
        let bay = ScooterParking(id: "publibike:bay", provider: "publibike", name: "Bay",
            latitude: 47.3769, longitude: 8.5417, mandatory: false)
        let dock = ScooterBikeStation(id: "publibike_ch_bikes:1", provider: "publibike", name: "Dock", latitude: 47.3766,
            longitude: 8.5414, isVirtual: false, bikes: 1, ebikes: 1, docks: 3)
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "pb-s", provider: "publibike", latitude: 47.3772)], parking: [bay], stations: [dock]))
        let model = makeModel(api: api)
        model.chooseVehicles(.both)
        model.updateViewport(zurichRegion, zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.mapParking, [bay])
        XCTAssertEqual(model.mapStations, [dock])

        model.toggle(provider: .publibike, kind: .bike)
        XCTAssertTrue(model.mapStations.isEmpty)
        XCTAssertEqual(model.mapParking, [bay])
        model.chooseVehicles(.bikes)
        XCTAssertTrue(model.mapParking.isEmpty)
        model.chooseVehicles(.scooters)
        XCTAssertEqual(model.mapParking, [bay])

        model.chooseVehicles(.both)
        model.toggle(provider: .publibike, kind: .bike)
        model.toggle(provider: .publibike, kind: .scooter)
        XCTAssertEqual(model.mapStations, [dock])
        XCTAssertEqual(model.mapParking, [bay])
        XCTAssertTrue(model.mapScooters.isEmpty)
    }

    /// `vehicles_start` says once what the map opened with.
    func testVehiclesStartSaysOnceWhatTheMapOpenedWith() {
        let defaults = isolatedDefaults()
        defaults.set("bikes", forKey: "vehicles")
        let model = ScooterMapModel(
            api: StubScooterAPI(response: ScooterResponse(vehicles: [])), locationManager: CLLocationManager(),
            defaults: defaults, builtInZones: []
        )
        var results: [String?] = []
        ScooterAnalytics.shared.dataObserver = { name, data in
            if name == "vehicles_start" { results.append(data["result"]) }
        }
        defer { ScooterAnalytics.shared.dataObserver = nil }
        model.start()
        model.start()
        XCTAssertEqual(results, ["bike"])
        XCTAssertEqual(ScooterAnalytics.payload("vehicles_start", result: "both")["data"] as? [String: String],
                       ["platform": "ios", "result": "both"])
    }
}

/// The providers ScootRadar no longer shows in an area (meta.unsupported), as Ryde in the 64 towns read through its
/// bridge until 14 December 2026: greyed in the dock and the Filters, never a filter, never down.
extension ScooterMapModelTests {
    /// Umeå, where Ryde was the only operator, read through the Mac's bridge: outside coverage since.
    private var umeaRegion: MKCoordinateRegion {
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 63.8258, longitude: 20.263),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        )
    }

    /// Göteborg, where Voi and Lime run besides Ryde.
    private var goteborgRegion: MKCoordinateRegion {
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 57.70169, longitude: 11.98838),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        )
    }

    /// The answer the server gives there: Ryde named, and its area in failedSources for the apps built before.
    private func rydeUnsupportedResponse(_ vehicles: [Scooter] = [], area: String, failed: [String] = []) -> ScooterResponse {
        ScooterResponse(vehicles: vehicles, meta: ScooterResponseMetadata(
            partial: !failed.isEmpty, failedSources: failed + ["unsupported:\(area)"], unsupported: [.ryde]
        ))
    }

    /// Where Ryde was the only operator the dock no longer offers the closest covered cities: it counts none, says
    /// that ScootRadar no longer shows Ryde here, without "Live" or the hint to look elsewhere, and lists Ryde greyed.
    /// Ryde is no filter there, and isn't down: its area in failedSources is no failure either.
    func testWhereEveryProviderIsNoLongerShownTheDockSaysSoInsteadOfOutsideCoverage() async {
        let api = StubScooterAPI(response: rydeUnsupportedResponse(area: "ryde_app_se_umea"))
        let model = makeModel(api: api)
        model.updateViewport(umeaRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.availableProviders, [])
        XCTAssertEqual(model.unsupportedProviders, [.ryde])
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertTrue(model.allProvidersSelected)
        XCTAssertEqual(model.dockNotices, [.providersUnsupported([.ryde])])
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, not \(model.dock)") }
        XCTAssertEqual(summary.count, 0)
        XCTAssertEqual(summary.notices, [.providersUnsupported([.ryde])])
        XCTAssertEqual(summary.chips, [.unsupported(.ryde)])
        XCTAssertTrue(summary.everyProviderUnshown)
        XCTAssertFalse(summary.everyProviderDown)
        XCTAssertNil(summary.hint)
        XCTAssertNil(summary.status())
        XCTAssertEqual(
            ScooterDockNotice.providersUnsupported([.ryde]).text,
            String(format: String(localized: "ScootRadar no longer shows %@ here."), "Ryde")
        )

        // The Filters list Ryde alone, greyed, with nothing to tick; the rider's filters leave it as it is.
        XCTAssertEqual(model.filterProviderGroups, [ScooterProviderGroup(kind: .scooter, entries: [.unsupported(.ryde)],
                                                                         showsHeading: false)])
        model.showProviders([.voi])
        XCTAssertEqual(model.dockChips, [.unsupported(.ryde)])
        XCTAssertTrue(model.allProvidersSelected)
        guard case .summary = model.dock else { return XCTFail("Expected the dock summary with a filter") }

        // Bikes alone: no scooter of anyone's, so nothing to say of Ryde's.
        model.chooseVehicles(.bikes)
        XCTAssertEqual(model.unsupportedProviders, [])
        XCTAssertFalse(model.dockNotices.contains(.providersUnsupported([.ryde])))
    }

    /// The same view in an answer that does not name Ryde, as before the server knew it, is outside coverage, and its
    /// area in failedSources does not make "Some providers aren't sharing data" either.
    func testAnAnswerThatNamesNoProviderNoLongerShownLeavesTheTownOutsideCoverage() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [], meta: ScooterResponseMetadata(
            partial: false, failedSources: ["unsupported:ryde_app_se_umea"]
        )))
        let model = makeModel(api: api)
        model.updateViewport(umeaRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.unsupportedProviders, [])
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])
        guard case .outsideCoverage = model.dock else { return XCTFail("Expected outside coverage, not \(model.dock)") }
    }

    /// Where Voi and Lime run too, Ryde's greyed chip comes last, after the down ones and those counted, without a
    /// notice. It is never selected, ticked or counted in All, and the Filters list it last among the scooters'.
    func testAProviderNoLongerShownBesideOthersIsTheLastChipAndNoFilter() async {
        let vehicles = [
            scooter(id: "voi", provider: "voi", latitude: 57.7017, longitude: 11.9884),
            scooter(id: "lime-one", provider: "lime", latitude: 57.7018, longitude: 11.9883),
            scooter(id: "lime-two", provider: "lime", latitude: 57.7016, longitude: 11.9885),
        ]
        let api = StubScooterAPI(response: rydeUnsupportedResponse(vehicles, area: "ryde_app_se_goteborg"))
        let model = makeModel(api: api)
        model.updateViewport(goteborgRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.unsupportedProviders, [.ryde])
        XCTAssertFalse(model.availableProviders.contains(.ryde))
        XCTAssertFalse(model.filterProviders.contains { $0.provider == .ryde })
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])

        let chips = model.dockChips
        XCTAssertEqual(chips.prefix(2).map(\.provider), [.lime, .voi])
        XCTAssertEqual(chips.last, .unsupported(.ryde))
        XCTAssertEqual(chips.filter(\.isUnsupported).map(\.provider), [.ryde])
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.chips.last, .unsupported(.ryde))
        XCTAssertFalse(summary.everyProviderUnshown)
        XCTAssertEqual(summary.notices, [])
        XCTAssertNotNil(summary.status())

        // A filter selects Voi alone: Ryde stays greyed, never selected nor counted in All.
        model.showProviders([.voi])
        XCTAssertFalse(model.allProvidersSelected)
        XCTAssertEqual(model.dockChips.filter(\.isSelected).map(\.provider), [.voi])
        XCTAssertEqual(model.dockChips.last, .unsupported(.ryde))
        model.showAllProviders()
        XCTAssertTrue(model.allProvidersSelected)

        let groups = model.filterProviderGroups
        XCTAssertEqual(groups.count, 1)
        XCTAssertEqual(groups[0].entries.last, .unsupported(.ryde))
        XCTAssertEqual(groups[0].entries.filter(\.isUnsupported).count, 1)

        // With Both, the scooters' list ends with Ryde, and the bikes' has none of it.
        model.chooseVehicles(.both)
        let both = model.filterProviderGroups
        XCTAssertEqual(both.first?.kind, .scooter)
        XCTAssertEqual(both.first?.entries.last, .unsupported(.ryde))
        XCTAssertFalse(both.dropFirst().contains { $0.entries.contains(where: \.isUnsupported) })
        model.chooseVehicles(.scooters)

        // Far from the answer's box, before the next answer, nothing is said of Ryde.
        model.viewport = GeoBounds(south: 59.32, west: 18.05, north: 59.34, east: 18.08)
        XCTAssertEqual(model.unsupportedProviders, [])
        XCTAssertFalse(model.dockChips.contains(where: \.isUnsupported))
    }

    /// Down chips lead, those counted follow, and the greyed one is last.
    func testTheGreyedChipComesAfterTheDownOnesAndThoseCounted() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "lime", provider: "lime")],
            meta: ScooterResponseMetadata(partial: true, failedSources: ["national:dott_zurich", "unsupported:ryde_app_x"],
                                          unsupported: [.ryde])
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.providerHealth, ScooterProviderHealth(downProviders: [.dott], hasUnknownFailures: false))
        XCTAssertEqual(model.dockNotices, [.providersDown([.dott])])
        let chips = model.dockChips
        XCTAssertEqual(chips.prefix(2).map(\.provider), [.dott, .lime])
        XCTAssertTrue(chips[0].isDown)
        XCTAssertEqual(chips.last, .unsupported(.ryde))
        XCTAssertFalse(chips.dropLast().contains(where: \.isUnsupported))
    }

    /// The list is the server's alone: a provider the catalog of this build lists in view that the server names as
    /// no longer shown there is greyed, not counted, filtered or down, as an operator added to the list later would be.
    func testAProviderTheServerNamesNoLongerShownIsGreyedWhereThisBuildsCatalogListsIt() async {
        let api = StubScooterAPI(response: ScooterResponse(
            vehicles: [scooter(id: "lime", provider: "lime")],
            meta: ScooterResponseMetadata(partial: true, failedSources: ["unsupported:dott_zurich", "national:dott_zurich"],
                                          unsupported: [.dott])
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertTrue(ScooterProviderCoverage.providers(in: model.viewport).contains(.dott))
        XCTAssertFalse(model.availableProviders.contains(.dott))
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])
        XCTAssertEqual(model.dockChips.last, .unsupported(.dott))
        XCTAssertEqual(model.dockChips.filter { $0.provider == .dott }.count, 1)
    }

    /// `unsupported_view` once an app start for each provider whose greyed chip the dock shows, and `unsupported_open`
    /// at each tap, which opens the explanation.
    func testTheGreyedChipIsCountedOnceShownAndAtEachTap() {
        var events: [String: [[String: String]]] = [:]
        ScooterAnalytics.shared.dataObserver = { name, data in
            if let name, name.hasPrefix("unsupported_") { events[name, default: []].append(data) }
        }
        defer { ScooterAnalytics.shared.dataObserver = nil }
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))

        // Zoomed out to the city totals, the dock lists a whole country's: none is counted.
        model.updateViewport(zurichRegion, zoom: 10)
        model.noteUnsupportedChipShown(.ryde)
        XCTAssertFalse(model.countsGreyedChips)
        XCTAssertTrue(events.isEmpty)

        model.updateViewport(zurichRegion, zoom: 16)
        XCTAssertTrue(model.countsGreyedChips)
        model.noteUnsupportedChipShown(.ryde)
        model.noteUnsupportedChipShown(.ryde)
        model.noteUnsupportedChipShown(.bird)
        XCTAssertEqual(events["unsupported_view"], [
            ["platform": "ios", "provider": "ryde"], ["platform": "ios", "provider": "bird"]
        ])

        XCTAssertNil(model.unsupportedExplanation)
        model.explainUnsupported(.ryde)
        XCTAssertEqual(model.unsupportedExplanation, ScooterUnsupportedExplanation(provider: .ryde))
        model.unsupportedExplanation = nil
        model.explainUnsupported(.ryde)
        XCTAssertEqual(events["unsupported_open"], [
            ["platform": "ios", "provider": "ryde"], ["platform": "ios", "provider": "ryde"]
        ])

        let explanation = ScooterUnsupportedExplanation(provider: .ryde)
        XCTAssertEqual(explanation.title, String(format: String(localized: "%@ isn’t shown here"), "Ryde"))
        XCTAssertEqual(explanation.message.components(separatedBy: "Ryde").count, 3)
        XCTAssertEqual(ScooterProviderEntry.unsupported(.ryde).unsupportedLabel,
                       String(format: String(localized: "%@: no longer shown here"), "Ryde"))
    }

    /// The dock draws its greyed chip, in the phone's row and the panel's list, with the notice, at every size, and
    /// the Filters their greyed row, in a window as the sheet is: ImageRenderer draws no scroll view.
    func testTheDockDrawsTheGreyedChipWhereEveryProviderIsNoLongerShown() async throws {
        let api = StubScooterAPI(response: rydeUnsupportedResponse(area: "ryde_app_se_umea"))
        let model = makeModel(api: api)
        model.updateViewport(umeaRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        assertRenders(ScooterControlDock(model: model), "every provider no longer shown")
        assertRenders(ScooterControlDock(model: model, layout: .panel), "every provider no longer shown, panel")
        let filters = try window(showing: ScooterFilterSheet(model: model))
        defer { filters.isHidden = true }
        try await Task.sleep(for: .milliseconds(300))
        XCTAssertEqual(model.filterProviderGroups.last?.entries.last, .unsupported(.ryde))
    }

    /// Jyväskylä's season, Voi's from 3 November until the streets are clear, is not said while Ryde, no longer shown
    /// there, runs in the view, as on the website: it may run through the winter. Ryde's chip still comes after Voi's.
    func testNoSeasonIsSaidWhileAProviderNoLongerShownRunsInTheView() async throws {
        let clock = TestClock()
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-12-14T12:00:00Z"))
        let formatter = ISO8601DateFormatter()
        func response(unsupported: [ScooterProvider]) -> ScooterResponse {
            ScooterResponse(vehicles: [], meta: ScooterResponseMetadata(
                partial: false,
                failedSources: unsupported.isEmpty ? [] : ["unsupported:ryde_app_fi_jyvaskyla"],
                generatedAt: formatter.string(from: clock.now),
                refreshAfterSeconds: 60,
                expiresAt: formatter.string(from: clock.now.addingTimeInterval(300)),
                unsupported: unsupported
            ))
        }
        let api = StubScooterAPI(response: response(unsupported: []))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 62.24067, longitude: 25.7444),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        ), zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(
            model.dockNotices, [.season(ScooterSeasonalPause.Active(city: "Jyväskylä", back: .clear(from: "11-03")))]
        )

        await api.setResponse(response(unsupported: [.ryde]))
        model.refresh()
        let named = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading && model.unsupportedProviders == [.ryde] }
        XCTAssertTrue(named)
        XCTAssertEqual(model.dockNotices, [])
        XCTAssertTrue(model.availableProviders.contains(.voi))
        XCTAssertEqual(model.dockChips.last, .unsupported(.ryde))
    }
}

/// The brands known to rent scooters in an area whose scooters ScootRadar doesn't show there yet (meta.notYet), by name:
/// greyed in the dock and the Filters after the providers no longer shown, never a filter, never down.
extension ScooterMapModelTests {
    /// A made-up brand, which this build does not know.
    private var trott: ScooterNotYetBrand { ScooterNotYetBrand(id: "trott", name: "Trott'") }

    private func notYetResponse(
        _ vehicles: [Scooter] = [],
        notYet: [ScooterNotYetBrand],
        unsupported: [ScooterProvider] = [],
        failed: [String] = []
    ) -> ScooterResponse {
        ScooterResponse(vehicles: vehicles, meta: ScooterResponseMetadata(
            partial: false, failedSources: failed, unsupported: unsupported, notYet: notYet
        ))
    }

    /// Where a brand ScootRadar doesn't show yet is the only operator, as Trott' in Lungern would be, the dock keeps
    /// its summary rather than offering the closest covered cities: it counts none, says that ScootRadar doesn't show
    /// Trott' here yet, without "Live" or the hint to look elsewhere, and lists Trott' greyed after the chips. It is no
    /// filter there, nor down, and with bikes alone nothing is said of it.
    func testWhereOnlyABrandNotOnScootRadarYetRunsTheDockSaysSoInsteadOfOutsideCoverage() async {
        let api = StubScooterAPI(response: notYetResponse(notYet: [trott]))
        let model = makeModel(api: api)
        model.updateViewport(lungernRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.availableProviders, [])
        XCTAssertEqual(model.notYetBrands, [trott])
        XCTAssertEqual(model.unsupportedProviders, [])
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertTrue(model.allProvidersSelected)
        XCTAssertEqual(model.allProviderCount, 0)
        XCTAssertEqual(model.dockChips, [])
        XCTAssertEqual(model.dockNotices, [.brandsNotYet([trott])])
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, not \(model.dock)") }
        XCTAssertEqual(summary.count, 0)
        XCTAssertEqual(summary.notices, [.brandsNotYet([trott])])
        XCTAssertEqual(summary.chips, [])
        XCTAssertEqual(summary.notYet, [trott])
        XCTAssertTrue(summary.everyProviderUnshown)
        XCTAssertFalse(summary.everyProviderDown)
        XCTAssertNil(summary.hint)
        XCTAssertNil(summary.status())

        // The Filters list Trott' alone, greyed, with nothing to tick; the rider's filters leave it as it is.
        XCTAssertEqual(
            model.filterProviderGroups,
            [ScooterProviderGroup(kind: .scooter, entries: [], showsHeading: false, notYet: [trott])]
        )
        // So they list it rather than say that there is no data here.
        XCTAssertFalse(model.filterProviderGroups.allSatisfy(\.isEmpty))
        model.showProviders([.voi])
        XCTAssertTrue(model.allProvidersSelected)
        XCTAssertEqual(model.notYetBrands, [trott])
        guard case .summary = model.dock else { return XCTFail("Expected the dock summary with a filter") }

        // With Both, the scooters' group lists it, and no bikes' group does.
        model.chooseVehicles(.both)
        let both = model.filterProviderGroups
        XCTAssertEqual(both.first?.kind, .scooter)
        XCTAssertEqual(both.first?.notYet, [trott])
        XCTAssertTrue(both.dropFirst().allSatisfy { $0.notYet.isEmpty })

        // Bikes alone: no scooter of anyone's, so nothing to say of Trott'.
        model.chooseVehicles(.bikes)
        XCTAssertEqual(model.notYetBrands, [])
        XCTAssertFalse(model.dockNotices.contains(.brandsNotYet([trott])))
        XCTAssertTrue(model.filterProviderGroups.allSatisfy { $0.notYet.isEmpty })
    }

    /// Where Ryde, no longer shown, and a brand not shown yet are the only ones, both notices are said, Ryde's first,
    /// and both greyed: Ryde among the chips, Trott' after them. A brand of the not-yet list that the answer names as no
    /// longer shown is said once, as no longer shown.
    func testABrandNotYetFollowsAProviderNoLongerShownWhereTheyAloneRun() async {
        let api = StubScooterAPI(response: notYetResponse(
            notYet: [trott, ScooterNotYetBrand(id: "ryde", name: "Ryde")], unsupported: [.ryde],
            failed: ["unsupported:ryde_app_se_umea"]
        ))
        let model = makeModel(api: api)
        model.updateViewport(umeaRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.unsupportedProviders, [.ryde])
        XCTAssertEqual(model.notYetBrands, [trott])
        XCTAssertEqual(model.dockNotices, [.providersUnsupported([.ryde]), .brandsNotYet([trott])])
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, not \(model.dock)") }
        XCTAssertEqual(summary.chips, [.unsupported(.ryde)])
        XCTAssertEqual(summary.notYet, [trott])
        XCTAssertTrue(summary.everyProviderUnshown)
        XCTAssertNil(summary.status())
        XCTAssertEqual(model.filterProviderGroups.first?.entries, [.unsupported(.ryde)])
        XCTAssertEqual(model.filterProviderGroups.first?.notYet, [trott])
    }

    /// Beside providers that are shown, the brand not shown yet comes after every chip, the greyed ones of providers no
    /// longer shown included, without a notice. It is never selected, ticked or counted in All. A brand whose scooters
    /// are counted in view is shown, so it is not listed.
    func testABrandNotYetBesideOthersComesLastAndIsNoFilter() async {
        let vehicles = [
            scooter(id: "lime-one", provider: "lime"),
            scooter(id: "lime-two", provider: "lime", latitude: 47.3770, longitude: 8.5418),
        ]
        let api = StubScooterAPI(response: notYetResponse(
            vehicles, notYet: [trott, ScooterNotYetBrand(id: "lime", name: "Lime")], unsupported: [.ryde],
            failed: ["unsupported:ryde_app_x"]
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.notYetBrands, [trott])
        XCTAssertTrue(model.availableProviders.contains(.lime))
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])
        XCTAssertEqual(model.dockChips.first?.provider, .lime)
        XCTAssertEqual(model.dockChips.last, .unsupported(.ryde))
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(summary.chips.last, .unsupported(.ryde))
        XCTAssertEqual(summary.notYet, [trott])
        XCTAssertFalse(summary.everyProviderUnshown)
        XCTAssertEqual(summary.notices, [])
        XCTAssertNotNil(summary.status())

        // A filter selects Lime alone: Trott' stays as it is, never selected nor counted in All.
        model.showProviders([.lime])
        XCTAssertFalse(model.allProvidersSelected)
        XCTAssertEqual(model.allProviderCount, 2)
        XCTAssertEqual(model.notYetBrands, [trott])
        model.showAllProviders()
        XCTAssertTrue(model.allProvidersSelected)

        let groups = model.filterProviderGroups
        XCTAssertEqual(groups.count, 1)
        XCTAssertEqual(groups[0].entries.last, .unsupported(.ryde))
        XCTAssertEqual(groups[0].notYet, [trott])

        // With Both, the scooters' list ends with it, and the bikes' has none of it.
        model.chooseVehicles(.both)
        let both = model.filterProviderGroups
        XCTAssertEqual(both.first?.kind, .scooter)
        XCTAssertEqual(both.first?.notYet, [trott])
        XCTAssertTrue(both.dropFirst().allSatisfy { $0.notYet.isEmpty })
        model.chooseVehicles(.scooters)

        // Far from the answer's box, before the next answer, nothing is said of it.
        model.viewport = GeoBounds(south: 59.32, west: 18.05, north: 59.34, east: 18.08)
        XCTAssertEqual(model.notYetBrands, [])
    }

    /// A brand of a provider this build knows is left out where that provider is among the dock's chips, as Dott, whose
    /// area this build's catalog lists in Zürich, with none of its scooters in view: as the website leaves out a brand
    /// whose feed it reads in the view, and Android a brand among the dock's chips. Where it isn't, as Lime in Lungern,
    /// it is greyed by the answer's name, with its provider's initials.
    func testABrandNotYetOfAProviderAmongTheChipsIsLeftOut() async {
        let dott = ScooterNotYetBrand(id: "dott", name: "Dott")
        let api = StubScooterAPI(response: notYetResponse([scooter(id: "lime", provider: "lime")], notYet: [dott, trott]))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertTrue(ScooterProviderCoverage.providers(in: model.viewport).contains(.dott))
        XCTAssertEqual(model.count(for: .dott), 0)
        XCTAssertTrue(model.availableProviders.contains(.dott))
        XCTAssertTrue(model.dockChips.contains { $0.provider == .dott })
        XCTAssertEqual(model.notYetBrands, [trott])
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, not \(model.dock)") }
        XCTAssertEqual(summary.notYet, [trott])

        let lime = ScooterNotYetBrand(id: "lime", name: "Lime")
        let lungernAPI = StubScooterAPI(response: notYetResponse(notYet: [lime]))
        let lungern = makeModel(api: lungernAPI)
        lungern.updateViewport(lungernRegion, zoom: 16)
        let loadedLungern = await waitUntil {
            await lungernAPI.snapshot().calls == 1 && lungern.lastUpdated != nil && !lungern.isLoading
        }
        XCTAssertTrue(loadedLungern)
        XCTAssertEqual(lungern.availableProviders, [])
        XCTAssertEqual(lungern.notYetBrands, [lime])
        XCTAssertEqual(lime.shortName, ScooterProvider.lime.shortName)
        XCTAssertEqual(lungern.dockNotices, [.brandsNotYet([lime])])
        XCTAssertEqual(lungern.filterProviderGroups.first?.notYet, [lime])
    }

    /// `not_yet_view` once an app start for each brand whose greyed chip the dock shows, with its id, and
    /// `not_yet_open` at each tap, which opens the explanation; one explanation is open at a time.
    func testTheGreyedChipOfABrandNotYetIsCountedOnceShownAndAtEachTap() {
        var events: [String: [[String: String]]] = [:]
        ScooterAnalytics.shared.dataObserver = { name, data in
            if let name, name.hasPrefix("not_yet_") { events[name, default: []].append(data) }
        }
        defer { ScooterAnalytics.shared.dataObserver = nil }
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))

        model.updateViewport(zurichRegion, zoom: 10)
        model.noteNotYetChipShown(trott)
        XCTAssertTrue(events.isEmpty)

        model.updateViewport(zurichRegion, zoom: 16)
        model.noteNotYetChipShown(trott)
        model.noteNotYetChipShown(trott)
        model.noteNotYetChipShown(ScooterNotYetBrand(id: "lime", name: "Lime"))
        XCTAssertEqual(events["not_yet_view"], [
            ["platform": "ios", "provider": "trott"], ["platform": "ios", "provider": "lime"]
        ])

        XCTAssertNil(model.notYetExplanation)
        model.explainNotYet(trott)
        XCTAssertEqual(model.notYetExplanation, ScooterNotYetExplanation(brand: trott))
        model.notYetExplanation = nil
        model.explainNotYet(trott)
        XCTAssertEqual(events["not_yet_open"], [
            ["platform": "ios", "provider": "trott"], ["platform": "ios", "provider": "trott"]
        ])

        model.explainUnsupported(.ryde)
        XCTAssertNil(model.notYetExplanation)
        XCTAssertEqual(model.unsupportedExplanation, ScooterUnsupportedExplanation(provider: .ryde))
        model.explainNotYet(trott)
        XCTAssertNil(model.unsupportedExplanation)
        XCTAssertEqual(model.notYetExplanation, ScooterNotYetExplanation(brand: trott))
    }

    /// The dock draws the greyed chip of a brand not shown yet, in the phone's row and the panel's list, with the
    /// notice where it alone runs and beside others, at every size, and the Filters their greyed row, in a window as
    /// the sheet is: ImageRenderer draws no scroll view.
    func testTheDockDrawsTheGreyedChipOfABrandNotYet() async throws {
        let api = StubScooterAPI(response: notYetResponse(notYet: [ScooterNotYetBrand(id: "ahoy", name: "Ahoy"), trott]))
        let model = makeModel(api: api)
        model.updateViewport(lungernRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.dockNotices, [.brandsNotYet([ScooterNotYetBrand(id: "ahoy", name: "Ahoy"), trott])])
        assertRenders(ScooterControlDock(model: model), "only brands not yet")
        assertRenders(ScooterControlDock(model: model, layout: .panel), "only brands not yet, panel")
        let filters = try window(showing: ScooterFilterSheet(model: model))
        defer { filters.isHidden = true }
        try await Task.sleep(for: .milliseconds(300))
        XCTAssertEqual(model.filterProviderGroups.last?.notYet.last, trott)

        await api.setResponse(notYetResponse([scooter(id: "lime", provider: "lime")], notYet: [trott]))
        model.updateViewport(zurichRegion, zoom: 16)
        let beside = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading && model.visibleCount == 1 }
        XCTAssertTrue(beside)
        assertRenders(ScooterControlDock(model: model), "a brand not yet beside others")
        assertRenders(ScooterControlDock(model: model, layout: .panel), "a brand not yet beside others, panel")
    }

    /// Jyväskylä's season, Voi's from 3 November until the streets are clear, is not said while a brand ScootRadar
    /// doesn't show yet runs in the view, as on the website: it may run through the winter. Its chip comes after Voi's.
    func testNoSeasonIsSaidWhileABrandNotYetRunsInTheView() async throws {
        let clock = TestClock()
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-12-14T12:00:00Z"))
        let formatter = ISO8601DateFormatter()
        func response(notYet: [ScooterNotYetBrand]) -> ScooterResponse {
            ScooterResponse(vehicles: [], meta: ScooterResponseMetadata(
                partial: false,
                failedSources: [],
                generatedAt: formatter.string(from: clock.now),
                refreshAfterSeconds: 60,
                expiresAt: formatter.string(from: clock.now.addingTimeInterval(300)),
                notYet: notYet
            ))
        }
        let api = StubScooterAPI(response: response(notYet: []))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 62.24067, longitude: 25.7444),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        ), zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(
            model.dockNotices, [.season(ScooterSeasonalPause.Active(city: "Jyväskylä", back: .clear(from: "11-03")))]
        )

        await api.setResponse(response(notYet: [trott]))
        model.refresh()
        let named = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading && model.notYetBrands == [self.trott] }
        XCTAssertTrue(named)
        XCTAssertEqual(model.dockNotices, [])
        XCTAssertTrue(model.availableProviders.contains(.voi))
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, not \(model.dock)") }
        XCTAssertEqual(summary.notYet, [trott])
        XCTAssertFalse(summary.everyProviderUnshown)
    }
}

/// The providers gone from the view's town within about a month (meta.departed) and those whose scooters are away for
/// the season there (meta.onBreak): greyed in the dock and the Filters after those counted, with 👋 or ☃️ in place of
/// a count, before the providers no longer shown; never a filter, never down.
extension ScooterMapModelTests {
    private func awayResponse(
        _ vehicles: [Scooter] = [],
        away: [ScooterProviderAway],
        unsupported: [ScooterProvider] = [],
        notYet: [ScooterNotYetBrand] = [],
        failed: [String] = []
    ) -> ScooterResponse {
        ScooterResponse(vehicles: vehicles, meta: ScooterResponseMetadata(
            partial: !failed.isEmpty, failedSources: failed, unsupported: unsupported, notYet: notYet, away: away
        ))
    }

    /// Where the provider gone from here was the only one, as Bird would be in Lungern, the dock keeps its summary
    /// rather than offering the closest covered cities: it counts none, says that Bird has left Lungern, without "Live"
    /// or the hint to look elsewhere, and lists Bird greyed with its waving hand. Bird is no filter there, nor down,
    /// and with bikes alone nothing is said of it.
    func testWhereOnlyAProviderGoneFromHereRanTheDockSaysSoInsteadOfOutsideCoverage() async {
        let left = ScooterProviderAway(provider: .bird, city: "Lungern", reason: .departed(left: "2026-12-07"))
        let api = StubScooterAPI(response: awayResponse(away: [left]))
        let model = makeModel(api: api)
        model.updateViewport(lungernRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.availableProviders, [])
        XCTAssertEqual(model.awayProviders, [left])
        XCTAssertEqual(model.unsupportedProviders, [])
        XCTAssertEqual(model.notYetBrands, [])
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertTrue(model.allProvidersSelected)
        XCTAssertEqual(model.allProviderCount, 0)
        XCTAssertEqual(model.dockNotices, [.providersDeparted([left])])
        XCTAssertEqual(
            ScooterDockNotice.providersDeparted([left]).text,
            String(format: String(localized: "%1$@ has left %2$@."), "Bird", "Lungern")
        )
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, not \(model.dock)") }
        XCTAssertEqual(summary.count, 0)
        XCTAssertEqual(summary.notices, [.providersDeparted([left])])
        XCTAssertEqual(summary.chips, [.away(left)])
        XCTAssertTrue(summary.everyProviderUnshown)
        XCTAssertFalse(summary.everyProviderDown)
        XCTAssertNil(summary.hint)
        XCTAssertNil(summary.status())

        // The Filters list Bird alone, greyed, with nothing to tick; the rider's filters leave it as it is.
        XCTAssertEqual(model.filterProviderGroups, [ScooterProviderGroup(kind: .scooter, entries: [.away(left)],
                                                                         showsHeading: false)])
        model.showProviders([.voi])
        XCTAssertEqual(model.dockChips, [.away(left)])
        XCTAssertTrue(model.allProvidersSelected)
        guard case .summary = model.dock else { return XCTFail("Expected the dock summary with a filter") }

        // With Both, the scooters' group lists it, and no bikes' group does.
        model.chooseVehicles(.both)
        let both = model.filterProviderGroups
        XCTAssertEqual(both.first?.kind, .scooter)
        XCTAssertEqual(both.first?.entries, [.away(left)])
        XCTAssertFalse(both.dropFirst().contains { $0.entries.contains { $0.away != nil } })

        // Bikes alone: no scooter of anyone's, so nothing to say of Bird's.
        model.chooseVehicles(.bikes)
        XCTAssertEqual(model.awayProviders, [])
        XCTAssertFalse(model.dockNotices.contains(.providersDeparted([left])))
    }

    /// Bloomington, where Bird alone runs, from 24 November until 15 March: before the answer named its break, Bird was
    /// listed with none; now the dock lists it greyed with its snowman, not counted nor a filter, and the season says
    /// when its scooters are back, with no notice of a provider gone. A town on its break is not outside coverage.
    func testAProviderOnABreakIsGreyedAndTheSeasonSaysWhenItIsBack() async throws {
        let clock = TestClock()
        clock.now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-12-15T17:00:00Z"))
        let formatter = ISO8601DateFormatter()
        let resting = ScooterProviderAway(
            provider: .bird, city: "Bloomington, IN", reason: .onBreak(back: "2027-03-15", untilClear: false)
        )
        func response(away: [ScooterProviderAway]) -> ScooterResponse {
            ScooterResponse(vehicles: [], meta: ScooterResponseMetadata(
                partial: false,
                failedSources: [],
                generatedAt: formatter.string(from: clock.now),
                refreshAfterSeconds: 60,
                expiresAt: formatter.string(from: clock.now.addingTimeInterval(300)),
                away: away
            ))
        }
        let season = ScooterDockNotice.season(ScooterSeasonalPause.Active(city: "Bloomington, IN", back: .month(3)))
        let api = StubScooterAPI(response: response(away: []))
        let model = makeModel(api: api, clock: clock)
        model.updateViewport(MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 39.16708, longitude: -86.53424),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        ), zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.availableProviders, [.bird])
        XCTAssertEqual(model.dockNotices, [season])

        await api.setResponse(response(away: [resting]))
        model.refresh()
        let named = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading && model.awayProviders == [resting] }
        XCTAssertTrue(named)
        XCTAssertEqual(model.availableProviders, [])
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [season])
        XCTAssertEqual(model.dockChips, [.away(resting)])
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, not \(model.dock)") }
        XCTAssertEqual(summary.chips, [.away(resting)])
        XCTAssertTrue(summary.everyProviderUnshown)
        XCTAssertNil(summary.hint)
        XCTAssertEqual(model.filterProviderGroups.first?.entries, [.away(resting)])
    }

    /// Beside providers that are shown, the greyed chip of the one gone from here follows those counted and comes
    /// before those no longer shown, without a notice. It is never down, though a feed of its failed, never selected,
    /// ticked or counted in All, and taken out of the providers listed for the view though this build's catalog lists
    /// it there. A provider whose scooters are counted in view is listed as any other.
    func testAProviderGoneFromHereBesideOthersFollowsThoseCountedAndIsNoFilter() async {
        let dottLeft = ScooterProviderAway(provider: .dott, city: "Zürich", reason: .departed(left: "2026-12-07"))
        let limeLeft = ScooterProviderAway(provider: .lime, city: "Zürich", reason: .departed(left: "2026-12-07"))
        let trott = ScooterNotYetBrand(id: "trott", name: "Trott'")
        let vehicles = [
            scooter(id: "lime-one", provider: "lime"),
            scooter(id: "lime-two", provider: "lime", latitude: 47.3770, longitude: 8.5418),
        ]
        let api = StubScooterAPI(response: awayResponse(
            vehicles, away: [dottLeft, limeLeft], unsupported: [.ryde], notYet: [trott, ScooterNotYetBrand(id: "dott", name: "Dott")],
            failed: ["national:dott_zurich", "unsupported:ryde_app_x"]
        ))
        let model = makeModel(api: api)
        model.updateViewport(zurichRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertTrue(ScooterProviderCoverage.providers(in: model.viewport).contains(.dott))
        XCTAssertEqual(model.awayProviders, [dottLeft])
        XCTAssertFalse(model.availableProviders.contains(.dott))
        XCTAssertTrue(model.availableProviders.contains(.lime))
        XCTAssertFalse(model.filterProviders.contains { $0.provider == .dott })
        XCTAssertEqual(model.unsupportedProviders, [.ryde])
        XCTAssertEqual(model.notYetBrands, [trott])
        XCTAssertEqual(model.providerHealth, .healthy)
        XCTAssertEqual(model.dockNotices, [])

        let chips = model.dockChips
        XCTAssertEqual(chips.first?.provider, .lime)
        XCTAssertEqual(Array(chips.suffix(2)), [.away(dottLeft), .unsupported(.ryde)])
        XCTAssertEqual(chips.filter { $0.provider == .dott }, [.away(dottLeft)])
        XCTAssertFalse(chips.contains(where: \.isDown))
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary") }
        XCTAssertEqual(Array(summary.chips.suffix(2)), [.away(dottLeft), .unsupported(.ryde)])
        XCTAssertEqual(summary.notYet, [trott])
        XCTAssertFalse(summary.everyProviderUnshown)
        XCTAssertEqual(summary.notices, [])
        XCTAssertNotNil(summary.status())

        // A filter selects Lime alone: Dott stays greyed, never selected nor counted in All.
        model.showProviders([.lime])
        XCTAssertFalse(model.allProvidersSelected)
        XCTAssertEqual(model.allProviderCount, 2)
        XCTAssertEqual(model.dockChips.filter(\.isSelected).map(\.provider), [.lime])
        XCTAssertEqual(Array(model.dockChips.suffix(2)), [.away(dottLeft), .unsupported(.ryde)])
        model.showAllProviders()
        XCTAssertTrue(model.allProvidersSelected)

        let groups = model.filterProviderGroups
        XCTAssertEqual(groups.count, 1)
        XCTAssertEqual(Array(groups[0].entries.suffix(2)), [.away(dottLeft), .unsupported(.ryde)])
        XCTAssertEqual(groups[0].notYet, [trott])

        // With Both, the scooters' list ends with them, and the bikes' has none of them.
        model.chooseVehicles(.both)
        let both = model.filterProviderGroups
        XCTAssertEqual(both.first?.kind, .scooter)
        XCTAssertEqual(both.first.map { Array($0.entries.suffix(2)) }, [.away(dottLeft), .unsupported(.ryde)])
        XCTAssertFalse(both.dropFirst().contains { $0.entries.contains { $0.away != nil } })
        model.chooseVehicles(.scooters)

        // Far from the answer's box, before the next answer, nothing is said of Dott.
        model.viewport = GeoBounds(south: 59.32, west: 18.05, north: 59.34, east: 18.08)
        XCTAssertEqual(model.awayProviders, [])
        XCTAssertFalse(model.dockChips.contains { $0.away != nil })
    }

    /// `departed_view` or `on_break_view` once an app start for each provider whose greyed chip the dock shows, and
    /// `departed_open` or `on_break_open` at each tap, which opens the explanation; one explanation is open at a time.
    func testTheGreyedChipOfAProviderAwayIsCountedOnceShownAndAtEachTap() {
        var events: [String: [[String: String]]] = [:]
        ScooterAnalytics.shared.dataObserver = { name, data in
            if let name, name.hasPrefix("departed_") || name.hasPrefix("on_break_") {
                events[name, default: []].append(data)
            }
        }
        defer { ScooterAnalytics.shared.dataObserver = nil }
        let model = makeModel(api: StubScooterAPI(response: ScooterResponse(vehicles: [])))
        let birdLeft = ScooterProviderAway(provider: .bird, city: "Zürich", reason: .departed(left: "2026-12-07"))
        let spinLeft = ScooterProviderAway(provider: .spin, city: "San Diego, CA", reason: .departed(left: "2026-12-01"))
        let birdResting = ScooterProviderAway(
            provider: .bird, city: "Bloomington, IN", reason: .onBreak(back: "2027-03-15", untilClear: false)
        )

        model.updateViewport(zurichRegion, zoom: 10)
        model.noteAwayChipShown(birdLeft)
        XCTAssertTrue(events.isEmpty)

        model.updateViewport(zurichRegion, zoom: 16)
        model.noteAwayChipShown(birdLeft)
        model.noteAwayChipShown(birdLeft)
        model.noteAwayChipShown(spinLeft)
        model.noteAwayChipShown(birdResting)
        model.noteAwayChipShown(birdResting)
        XCTAssertEqual(events["departed_view"], [
            ["platform": "ios", "provider": "bird"], ["platform": "ios", "provider": "spin"]
        ])
        XCTAssertEqual(events["on_break_view"], [["platform": "ios", "provider": "bird"]])

        XCTAssertNil(model.awayExplanation)
        model.explainAway(birdLeft)
        XCTAssertEqual(model.awayExplanation, ScooterAwayExplanation(away: birdLeft))
        model.awayExplanation = nil
        model.explainAway(birdLeft)
        model.explainAway(birdResting)
        XCTAssertEqual(model.awayExplanation, ScooterAwayExplanation(away: birdResting))
        XCTAssertEqual(events["departed_open"], [
            ["platform": "ios", "provider": "bird"], ["platform": "ios", "provider": "bird"]
        ])
        XCTAssertEqual(events["on_break_open"], [["platform": "ios", "provider": "bird"]])

        model.explainUnsupported(.ryde)
        XCTAssertNil(model.awayExplanation)
        model.explainAway(birdLeft)
        XCTAssertNil(model.unsupportedExplanation)
        model.explainNotYet(ScooterNotYetBrand(id: "trott", name: "Trott'"))
        XCTAssertNil(model.awayExplanation)
        model.explainAway(birdLeft)
        XCTAssertNil(model.notYetExplanation)
        XCTAssertEqual(model.awayExplanation, ScooterAwayExplanation(away: birdLeft))
    }

    /// The dock draws the greyed chips of providers gone from here and on a break, in the phone's row and the panel's
    /// list, with the notice where they alone ran and beside others, at every size, and the Filters their greyed rows,
    /// in a window as the sheet is: ImageRenderer draws no scroll view.
    func testTheDockDrawsTheGreyedChipsOfProvidersAway() async throws {
        let left = ScooterProviderAway(provider: .bird, city: "Lungern", reason: .departed(left: "2026-12-07"))
        let resting = ScooterProviderAway(provider: .spin, city: "Lungern", reason: .onBreak(back: nil, untilClear: true))
        let api = StubScooterAPI(response: awayResponse(away: [left, resting]))
        let model = makeModel(api: api)
        model.updateViewport(lungernRegion, zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls == 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(model.dockChips, [.away(left), .away(resting)])
        XCTAssertEqual(model.dockNotices, [.providersDeparted([left])])
        assertRenders(ScooterControlDock(model: model), "only providers away")
        assertRenders(ScooterControlDock(model: model, layout: .panel), "only providers away, panel")
        let filters = try window(showing: ScooterFilterSheet(model: model))
        defer { filters.isHidden = true }
        try await Task.sleep(for: .milliseconds(300))
        XCTAssertEqual(model.filterProviderGroups.last?.entries, [.away(left), .away(resting)])

        let dottLeft = ScooterProviderAway(provider: .dott, city: "Zürich", reason: .departed(left: "2026-12-07"))
        await api.setResponse(awayResponse([scooter(id: "lime", provider: "lime")], away: [dottLeft]))
        model.updateViewport(zurichRegion, zoom: 16)
        let beside = await waitUntil { await api.snapshot().calls == 2 && !model.isLoading && model.visibleCount == 1 }
        XCTAssertTrue(beside)
        XCTAssertEqual(model.dockChips.last, .away(dottLeft))
        assertRenders(ScooterControlDock(model: model), "a provider gone beside others")
        assertRenders(ScooterControlDock(model: model, layout: .panel), "a provider gone beside others, panel")
    }
}

/// With Bikes alone chosen, the apps that rent no bikes in the town leave the dock and the Filters, and their parking
/// bays the map (docs/bikes-beta.md, "Bikes alone", Desk [796]). What the app rents there says it, never what its feed
/// lists at the moment.
extension ScooterMapModelTests {
    private func region(_ latitude: Double, _ longitude: Double) -> MKCoordinateRegion {
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: latitude, longitude: longitude),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        )
    }

    private func bay(_ provider: String, _ latitude: Double, _ longitude: Double) -> ScooterParking {
        ScooterParking(id: "\(provider):bay", provider: provider, name: "Bay", latitude: latitude, longitude: longitude,
                       mandatory: false)
    }

    /// Oslo: Bolt, Ryde and Voi rent scooters alone there, Oslo Bysykkel bikes.
    func testWithBikesAloneOsloListsItsBikesAppAndDrawsNoBayOfTheOthers() async {
        let bays = [bay("voi", 59.9139, 10.7522), bay("ryde", 59.9141, 10.7524)]
        let dock = ScooterBikeStation(id: "oslo_bysykkel:1", provider: "oslo_bysykkel", name: "Dock", latitude: 59.9137,
            longitude: 10.752, isVirtual: false, bikes: 0, ebikes: 0, docks: 12)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [], parking: bays, stations: [dock]))
        let model = makeModel(api: api)
        model.chooseVehicles(.bikes)
        model.updateViewport(region(59.9139, 10.7522), zoom: 18, zoomLevel: 18)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.availableProviders, [.oslo_bysykkel])
        XCTAssertEqual(model.dockChips.map(\.provider), [.oslo_bysykkel])
        XCTAssertEqual(model.filterProviderGroups.flatMap(\.entries).map(\.provider), [.oslo_bysykkel])
        XCTAssertEqual(model.mapParking, [])
        XCTAssertEqual(model.mapStations, [dock])
        XCTAssertEqual(model.providerHealth, .healthy)
        // A pass is no matter of what the map shows.
        XCTAssertTrue(Set(model.passProviders).isSuperset(of: [.voi, .ryde, .bolt]))

        // Scooters, and both: as before.
        model.chooseVehicles(.scooters)
        XCTAssertEqual(Set(model.availableProviders), [.voi, .ryde, .bolt])
        XCTAssertEqual(model.mapParking, bays)
        model.chooseVehicles(.both)
        XCTAssertEqual(Set(model.availableProviders), [.voi, .ryde, .bolt, .oslo_bysykkel])
        XCTAssertEqual(model.mapParking, bays)
    }

    /// Berlin, where Bolt, Lime and Voi rent both and Dott scooters alone: with their feeds empty for a moment they stay
    /// listed, and so do their bays. Dott and its bays go.
    func testAnAppWithBikesStaysListedWithItsBaysWhileItsFeedIsEmpty() async {
        let lime = bay("lime", 52.5201, 13.4051)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [], parking: [bay("dott", 52.52, 13.405), lime]))
        let model = makeModel(api: api)
        model.chooseVehicles(.bikes)
        model.updateViewport(region(52.52, 13.405), zoom: 17)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.visibleCount, 0)
        XCTAssertEqual(Set(model.availableProviders), [.bolt, .lime, .voi, .nextbike, .callabike])
        XCTAssertEqual(model.count(for: .lime), 0)
        XCTAssertEqual(model.mapParking, [lime])
        model.chooseVehicles(.both)
        XCTAssertTrue(model.availableProviders.contains(.dott))
        XCTAssertEqual(model.mapParking.count, 2)
    }

    /// A bike in view, faded or not, lists its app and its bays, whatever the catalog says of the town.
    func testABikeInViewListsAnAppTheCatalogHoldsForOneOfScootersAlone() async {
        let voi = bay("voi", 59.9139, 10.7522)
        let bike = scooter(id: "bike", provider: "voi", latitude: 59.914, longitude: 10.7523, kind: .bike)
        let api = StubScooterAPI(response: ScooterResponse(vehicles: [bike], parking: [voi, bay("ryde", 59.9141, 10.7524)]))
        let model = makeModel(api: api)
        model.chooseVehicles(.bikes)
        model.updateViewport(region(59.9139, 10.7522), zoom: 17)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(Set(model.availableProviders), [.voi, .oslo_bysykkel])
        XCTAssertEqual(model.mapParking, [voi])

        // Turned off in the Filters: still listed, to turn on again.
        model.toggle(provider: .voi)
        XCTAssertEqual(model.visibleCount, 0)
        XCTAssertTrue(model.availableProviders.contains(.voi))

        let clock = TestClock()
        let fadedAPI = StubScooterAPI(response: fillingResponse(
            vehicles: [], lastSeen: [bike], seenAt: clock.now.addingTimeInterval(-600), generatedAt: clock.now
        ))
        let faded = makeModel(api: fadedAPI, clock: clock)
        faded.chooseVehicles(.bikes)
        faded.updateViewport(region(59.9139, 10.7522), zoom: 17)
        let seen = await waitUntil { await fadedAPI.snapshot().calls >= 1 && faded.lastUpdated != nil && !faded.isLoading }
        XCTAssertTrue(seen)
        XCTAssertEqual(Set(faded.availableProviders), [.voi, .oslo_bysykkel])
    }

    /// Bergen rents scooters alone: with Bikes the dock says there are none here right now, not that ScootRadar has no
    /// data here.
    func testATownOfScootersAloneSaysThereAreNoBikesAndNotThatThereIsNoData() async {
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let model = makeModel(api: api)
        model.chooseVehicles(.bikes)
        model.updateViewport(region(60.3925, 5.3233), zoom: 16)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.availableProviders, [])
        XCTAssertEqual(model.dockChips, [])
        guard case let .summary(summary) = model.dock else { return XCTFail("Expected the dock summary, not \(model.dock)") }
        XCTAssertEqual(summary.count, 0)
        XCTAssertEqual(summary.hint, .emptyArea)
        XCTAssertFalse(summary.everyProviderDown)
        // Where nothing runs at all, the closest cities still.
        model.updateViewport(lungernRegion, zoom: 14)
        guard case .outsideCoverage = model.dock else { return XCTFail("Expected outside coverage, not \(model.dock)") }
    }

    /// `bikes_only_view` says how many of the town's apps are left out, once each time Bikes is chosen: not at each
    /// answer, nor over the city totals, nor with Scooters or both.
    func testBikesAloneIsCountedOnceEachTimeItIsChosenWithTheAppsItHides() async {
        var counted: [Int?] = []
        ScooterAnalytics.shared.observer = { name, value in if name == "bikes_only_view" { counted.append(value) } }
        defer { ScooterAnalytics.shared.observer = nil }
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let model = makeModel(api: api)
        func answered(_ calls: Int) async {
            let loaded = await waitUntil { await api.snapshot().calls >= calls && model.lastUpdated != nil && !model.isLoading }
            XCTAssertTrue(loaded)
        }
        model.updateViewport(region(59.9139, 10.7522), zoom: 16, zoomLevel: 16)
        await answered(1)
        XCTAssertEqual(counted, [])

        model.chooseVehicles(.bikes)
        await answered(2)
        XCTAssertEqual(counted, [3], "Bolt, Ryde and Voi")
        model.updateViewport(region(52.52, 13.405), zoom: 16, zoomLevel: 16)
        await answered(3)
        XCTAssertEqual(counted, [3])

        model.chooseVehicles(.both)
        await answered(4)
        model.chooseVehicles(.bikes)
        await answered(5)
        XCTAssertEqual(counted, [3, 1], "Dott in Berlin")
    }

    func testBikesAloneIsNotCountedOverTheCityTotals() async {
        var counted: [Int?] = []
        ScooterAnalytics.shared.observer = { name, value in if name == "bikes_only_view" { counted.append(value) } }
        defer { ScooterAnalytics.shared.observer = nil }
        let api = StubScooterAPI(response: ScooterResponse(vehicles: []))
        let model = makeModel(api: api)
        model.chooseVehicles(.bikes)
        model.updateViewport(region(59.9139, 10.7522), zoom: 6, zoomLevel: 6)
        let loaded = await waitUntil { await api.snapshot().calls >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(counted, [])
    }
}
