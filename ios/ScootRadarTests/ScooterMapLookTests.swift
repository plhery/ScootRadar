import CoreLocation
import MapKit
import SwiftUI
import UIKit
import XCTest
@testable import ScootRadar

final class ScooterMapLookTests: XCTestCase {
    // MARK: Heads

    func testTheNearestScooterOfEachProviderIsItsHeadNearestFirst() {
        let heads = ScooterMapLook.heads(among: [
            ScooterDistance(id: "voi:far", provider: "voi", metres: 310),
            ScooterDistance(id: "lime:only", provider: "lime", metres: 120),
            ScooterDistance(id: "voi:near", provider: "voi", metres: 60),
            ScooterDistance(id: "bolt:only", provider: "bolt", metres: 90)
        ])

        XCTAssertEqual(heads.map(\.id), ["voi:near", "bolt:only", "lime:only"])
    }

    func testScootersAtTheSameDistanceGiveTheSameHeadWhateverTheirOrder() {
        let pair = [
            ScooterDistance(id: "voi:b", provider: "voi", metres: 40),
            ScooterDistance(id: "voi:a", provider: "voi", metres: 40)
        ]

        XCTAssertEqual(ScooterMapLook.heads(among: pair).map(\.id), ["voi:a"])
        XCTAssertEqual(ScooterMapLook.heads(among: pair.reversed()).map(\.id), ["voi:a"])
        XCTAssertTrue(ScooterMapLook.heads(among: []).isEmpty)
    }

    func testNoScooterIsNamedWhileTheServerCountsThemInGroups() {
        // Zoomed out, the server sends a lone scooter 105 minutes away beside
        // its groups; it is not the nearest Lime and gets no name.
        let alone = [ScooterDistance(id: "lime:alone", provider: "lime", metres: 8_400)]

        XCTAssertTrue(ScooterMapLook.heads(among: alone, countedInGroups: true).isEmpty)
        XCTAssertEqual(ScooterMapLook.heads(among: alone).map(\.id), ["lime:alone"])
    }

    // MARK: Size and strength

    func testDotsShrinkAndFadeWithTheirDistance() {
        XCTAssertEqual(ScooterMapLook.dotDiameter(metres: 80, state: .plain), 12)
        XCTAssertEqual(ScooterMapLook.dotDiameter(metres: 81, state: .plain), 10)
        XCTAssertEqual(ScooterMapLook.dotDiameter(metres: 240, state: .plain), 10)
        XCTAssertEqual(ScooterMapLook.dotDiameter(metres: 241, state: .plain), 8)
        XCTAssertEqual(ScooterMapLook.dotDiameter(metres: 900, state: .head), 14)
        XCTAssertEqual(ScooterMapLook.dotDiameter(metres: 900, state: .selected), 16)

        XCTAssertEqual(ScooterMapLook.dotStrength(metres: 0, state: .plain), 1)
        XCTAssertEqual(ScooterMapLook.dotStrength(metres: 310, state: .plain), 0.5, accuracy: 0.001)
        XCTAssertEqual(ScooterMapLook.dotStrength(metres: 5_000, state: .plain), 0.42)
        // The nearest of a provider and the selected scooter never fade.
        XCTAssertEqual(ScooterMapLook.dotStrength(metres: 5_000, state: .head), 1)
        XCTAssertEqual(ScooterMapLook.dotStrength(metres: 5_000, state: .selected), 1)
    }

    func testWithoutAnOriginEveryDotLooksTheSame() {
        XCTAssertEqual(ScooterMapLook.dotDiameter(metres: nil, state: .plain), 10)
        XCTAssertEqual(ScooterMapLook.dotStrength(metres: nil, state: .plain), 1)
        XCTAssertEqual(ScooterMapLook.zPriority(metres: nil, state: .plain), 500)
    }

    @MainActor
    func testNearerDotsAreDrawnOnTopAndTheSelectedOneOnTopOfAll() {
        let far = ScooterMapLook.zPriority(metres: 400, state: .plain)
        let near = ScooterMapLook.zPriority(metres: 20, state: .plain)
        let farHead = ScooterMapLook.zPriority(metres: 2_000, state: .head)
        let selected = ScooterMapLook.zPriority(metres: 2_000, state: .selected)

        XCTAssertGreaterThan(near, far)
        XCTAssertGreaterThan(farHead, ScooterMapLook.zPriority(metres: 0, state: .plain))
        XCTAssertGreaterThan(selected, ScooterMapLook.zPriority(metres: 0, state: .head))
        XCTAssertEqual(selected, ScooterAnnotationView.selectedMarkerZPriority.rawValue)
        XCTAssertLessThan(selected, MKAnnotationViewZPriority.max.rawValue)
    }

    /// MapKit places every marker again at each depth it has not had yet, and forgets none.
    func testAWalkGivesTheMapFewDepths() {
        let metres = Array(stride(from: 0.0, through: 700, by: 0.37))
        for state in [ScooterDotState.plain, .head] {
            let depths = metres.map { ScooterMapLook.zPriority(metres: $0, state: state) }
            XCTAssertLessThanOrEqual(Set(depths).count, 201)
            XCTAssertEqual(depths, depths.sorted(by: >), "The nearer of two dots is never under the other")
            // Two dots a few steps apart are still told apart.
            for metre in stride(from: 0.0, through: 600, by: 5) {
                XCTAssertGreaterThan(
                    ScooterMapLook.zPriority(metres: metre, state: state),
                    ScooterMapLook.zPriority(metres: metre + 5, state: state)
                )
            }
        }
    }

    // MARK: Scale

    func testDotsGrowAsTheMapClosesInAndNameThemselvesCloseUp() {
        XCTAssertEqual(ScooterMapLook.zoomFactor(metresPerPoint: 1.07), 1, accuracy: 0.001)
        XCTAssertEqual(ScooterMapLook.zoomFactor(metresPerPoint: 12), 0.8)
        XCTAssertEqual(ScooterMapLook.zoomFactor(metresPerPoint: 0.1), 1.9)

        let street = ScooterMapLook.look(metres: 60, state: .plain, metresPerPoint: 1.07)
        XCTAssertEqual(street.diameter, 12)
        XCTAssertFalse(street.showsInitials)

        let closer = ScooterMapLook.look(metres: 60, state: .plain, metresPerPoint: 0.7)
        XCTAssertGreaterThan(closer.diameter, street.diameter)
        XCTAssertLessThan(closer.diameter, 20)
        XCTAssertFalse(closer.showsInitials)

        // Close up every dot is a disc with its provider's initials, however far it is.
        let closeUp = ScooterMapLook.look(metres: 500, state: .plain, metresPerPoint: 0.5)
        XCTAssertEqual(closeUp.diameter, 20)
        XCTAssertTrue(closeUp.showsInitials)
        XCTAssertGreaterThanOrEqual(closeUp.strength, 0.7)
        XCTAssertEqual(ScooterMapLook.look(metres: 500, state: .head, metresPerPoint: 0.4).diameter, 24)
    }

    // MARK: Scooters on one spot

    func testTwoScootersOnOneSpotStandSideBySide() {
        let offsets = ScooterMapLook.spread([
            dot("b", x: 100, y: 100),
            dot("a", x: 100, y: 100)
        ])

        // One dot and a point between the centres, on one line.
        XCTAssertEqual(offsets["a"], CGPoint(x: -6.5, y: 0))
        XCTAssertEqual(offsets["b"], CGPoint(x: 6.5, y: 0))
    }

    func testThreeScootersOnOneSpotFormATriangleWithTheFirstOnTop() throws {
        let offsets = ScooterMapLook.spread([
            dot("a", x: 0, y: 0), dot("b", x: 0, y: 0), dot("c", x: 0, y: 0)
        ])
        let a = try XCTUnwrap(offsets["a"])
        let b = try XCTUnwrap(offsets["b"])
        let c = try XCTUnwrap(offsets["c"])

        let radius = 13 / (2 * sin(CGFloat.pi / 3))
        XCTAssertEqual(a.x, 0, accuracy: 0.001)
        XCTAssertEqual(a.y, -radius, accuracy: 0.001)
        // Clockwise from twelve o'clock, each a dot and a point from the next.
        XCTAssertGreaterThan(b.x, 0)
        XCTAssertLessThan(c.x, 0)
        for (first, second) in [(a, b), (b, c), (c, a)] {
            XCTAssertEqual(hypot(first.x - second.x, first.y - second.y), 13, accuracy: 0.001)
        }
    }

    func testAGroupStaysOnItsSharedCentre() throws {
        // A metre or two apart: the dots still cover each other.
        let offsets = ScooterMapLook.spread([
            dot("a", x: 50, y: 50), dot("b", x: 54, y: 50), dot("c", x: 52, y: 53), dot("d", x: 51, y: 49)
        ])

        XCTAssertEqual(offsets.count, 4)
        let places = [("a", 50.0, 50.0), ("b", 54.0, 50.0), ("c", 52.0, 53.0), ("d", 51.0, 49.0)].map { id, x, y in
            CGPoint(x: x + offsets[id]!.x, y: y + offsets[id]!.y)
        }
        XCTAssertEqual(places.map(\.x).reduce(0, +) / 4, 51.75, accuracy: 0.001)
        XCTAssertEqual(places.map(\.y).reduce(0, +) / 4, 50.5, accuracy: 0.001)
        // Four on a ring: neighbours a dot and a point apart, the first on top.
        XCTAssertEqual(hypot(places[0].x - places[1].x, places[0].y - places[1].y), 13, accuracy: 0.001)
        XCTAssertEqual(places[0].x, 51.75, accuracy: 0.001)
        XCTAssertLessThan(places[0].y, 50.5)
    }

    func testMoreThanEightOnOneSpotArePackedAroundItRatherThanSetOnAWideRing() throws {
        let twenty = (0 ..< 20).map { dot(String(format: "s%02d", $0), x: 0, y: 0) }
        let offsets = ScooterMapLook.spread(twenty)
        let places = try twenty.map { try XCTUnwrap(offsets[$0.id]) }

        // A ring of twenty would reach 41.5 pt from the spot.
        XCTAssertLessThan(places.map { hypot($0.x, $0.y) }.max() ?? 0, 34)
        // None covers another: 70% of a 12 pt dot is 8.4 pt.
        for (index, first) in places.enumerated() {
            for second in places[(index + 1)...] {
                XCTAssertGreaterThan(hypot(first.x - second.x, first.y - second.y), 8.4)
            }
        }

        // Eight still share a ring.
        let eight = ScooterMapLook.spread(Array(twenty.prefix(8)))
        XCTAssertEqual(eight.count, 8)
        for offset in eight.values {
            XCTAssertEqual(hypot(offset.x, offset.y), 13 / (2 * sin(CGFloat.pi / 8)), accuracy: 0.001)
        }
    }

    func testScootersThatAreCloseButDoNotCoverEachOtherKeepTheirPlaces() {
        // 70% of a 12 pt dot is 8.4 pt.
        XCTAssertTrue(ScooterMapLook.spread([dot("a", x: 0, y: 0), dot("b", x: 9, y: 0)]).isEmpty)
        XCTAssertEqual(ScooterMapLook.spread([dot("a", x: 0, y: 0), dot("b", x: 8, y: 0)]).count, 2)
        XCTAssertTrue(ScooterMapLook.spread([dot("a", x: 0, y: 0)]).isEmpty)
        XCTAssertTrue(ScooterMapLook.spread([]).isEmpty)
    }

    func testSpreadingDoesNotDependOnTheOrderTheScootersArriveIn() {
        var dots: [ScooterSpreadDot] = []
        for index in 0 ..< 40 {
            // Piles of one to four on a line of spots, and a few stragglers.
            dots.append(dot("s\(index)", x: CGFloat(index / 4) * 60 + CGFloat(index % 3), y: CGFloat(index % 2) * 3))
        }
        let expected = ScooterMapLook.spread(dots)

        XCTAssertFalse(expected.isEmpty)
        XCTAssertEqual(ScooterMapLook.spread(dots.reversed()), expected)
        XCTAssertEqual(ScooterMapLook.spread(dots.sorted { $0.point.x > $1.point.x }), expected)
    }

    func testANeighbourStaysClearOfTheRingOfAHeadOrOfTheSelectedDot() throws {
        var head = ScooterDotLook(state: .head)
        head.diameter = 14
        let plain = ScooterDotLook()
        XCTAssertEqual(head.footprint, 22)
        XCTAssertEqual(plain.footprint, 10)

        let offsets = ScooterMapLook.spread([
            ScooterSpreadDot(id: "a", point: .zero, footprint: head.footprint),
            ScooterSpreadDot(id: "b", point: .zero, footprint: plain.footprint)
        ])
        // Half of each and a point.
        XCTAssertEqual(try XCTUnwrap(offsets["b"]).x - (try XCTUnwrap(offsets["a"]).x), 17, accuracy: 0.001)
    }

    // MARK: Touches

    func testATouchPicksTheDotWhoseCentreIsNearest() {
        let dots: [(id: String, centre: CGPoint, reach: CGFloat)] = [
            ("a", CGPoint(x: 100, y: 100), 22),
            ("b", CGPoint(x: 113, y: 100), 22),
            ("c", CGPoint(x: 106.5, y: 111), 22)
        ]

        XCTAssertEqual(ScooterMapLook.nearestDot(to: CGPoint(x: 111, y: 99), among: dots)?.id, "b")
        XCTAssertEqual(ScooterMapLook.nearestDot(to: CGPoint(x: 104, y: 110), among: dots)?.id, "c")
        // 44 pt across: a touch 20 pt from a lone dot still means it, 23 pt does not.
        XCTAssertEqual(ScooterMapLook.nearestDot(to: CGPoint(x: 80, y: 100), among: dots)?.id, "a")
        XCTAssertNil(ScooterMapLook.nearestDot(to: CGPoint(x: 77, y: 100), among: dots))
        XCTAssertNil(ScooterMapLook.nearestDot(to: .zero, among: []))
    }

    /// A station's sign takes the touches on its plate, and those in the 44 points around it but for the ones on
    /// the dot of a scooter or a bike.
    func testATouchBesideASignMeansTheDotItIsOn() {
        let sign = ScooterTouchSign(
            id: "a",
            plate: CGRect(x: 106, y: 105, width: 32, height: 26),
            target: CGRect(x: 100, y: 100, width: 44, height: 44)
        )
        let touched = { (point: CGPoint, isOnDot: Bool) in
            ScooterMapLook.touchedSign(at: point, among: [sign], isOnDot: isOnDot, selectedID: nil)
        }

        XCTAssertEqual(touched(CGPoint(x: 120, y: 118), false), "a")
        XCTAssertEqual(touched(CGPoint(x: 120, y: 118), true), "a", "The plate is drawn above the dots")
        XCTAssertEqual(touched(CGPoint(x: 102, y: 140), false), "a", "Its margin")
        XCTAssertNil(touched(CGPoint(x: 102, y: 140), true), "A dot in its margin")
        XCTAssertNil(touched(CGPoint(x: 98, y: 118), false))
    }

    /// Of two stations close together, the one whose plate is under the finger opens, whichever lies on top.
    func testATouchOnAPlateMeansItsStationAndNotTheNextOne() {
        let left = ScooterTouchSign(
            id: "left",
            plate: CGRect(x: 106, y: 105, width: 32, height: 26),
            target: CGRect(x: 100, y: 100, width: 44, height: 44)
        )
        let right = ScooterTouchSign(
            id: "right",
            plate: CGRect(x: 136, y: 105, width: 32, height: 26),
            target: CGRect(x: 130, y: 100, width: 44, height: 44)
        )
        for signs in [[left, right], [right, left]] {
            let touched = { (point: CGPoint, selected: String?) in
                ScooterMapLook.touchedSign(at: point, among: signs, isOnDot: false, selectedID: selected)
            }
            XCTAssertEqual(touched(CGPoint(x: 133, y: 118), nil), "left")
            XCTAssertEqual(touched(CGPoint(x: 133, y: 118), "right"), "left", "In the selected one's margin alone")
            XCTAssertEqual(touched(CGPoint(x: 142, y: 118), nil), "right")
            // On neither plate: the nearer of the two.
            XCTAssertEqual(touched(CGPoint(x: 132, y: 141), nil), "left")
            XCTAssertEqual(touched(CGPoint(x: 142, y: 141), nil), "right")
            // Where the plates overlap: the selected one, drawn above, or else the nearer.
            XCTAssertEqual(touched(CGPoint(x: 137, y: 118), "left"), "left")
            XCTAssertEqual(touched(CGPoint(x: 137, y: 118), "right"), "right")
        }
    }

    // MARK: Names

    func testANameGoesToTheRightOfItsDotWhenNothingIsInTheWay() {
        let placements = ScooterMapLook.placePills([pill("voi", x: 200, y: 300)])

        XCTAssertEqual(placements.map(\.side), [.right])
        // 2 pt clear of the ring of a head, centred on the dot.
        XCTAssertEqual(placements.first?.origin, CGPoint(x: 13, y: -13))
    }

    func testANameAvoidsTheRiderTheOtherNamedDotsAndTheNamesAlreadyPlaced() {
        // The rider stands just right of the first dot.
        let rider = CGRect(x: 215, y: 285, width: 30, height: 30)
        XCTAssertEqual(
            ScooterMapLook.placePills([pill("voi", x: 200, y: 300)], avoiding: [rider]).map(\.side),
            [.left]
        )

        // A second named dot where the first name would go: the first name
        // moves aside, and the second keeps clear of it.
        let pair = ScooterMapLook.placePills([pill("voi", x: 200, y: 300), pill("lime", x: 240, y: 300)])
        XCTAssertEqual(pair.map(\.side), [.left, .right])

        // Two dots one above the other both want the right; they both fit.
        let stacked = ScooterMapLook.placePills([pill("voi", x: 200, y: 300), pill("lime", x: 200, y: 340)])
        XCTAssertEqual(stacked.map(\.side), [.right, .right])
        // Closer than a name is high, the second gives way.
        let tight = ScooterMapLook.placePills([pill("voi", x: 200, y: 300), pill("lime", x: 200, y: 320)])
        XCTAssertEqual(tight.first?.side, .right)
        XCTAssertNotEqual(tight.last?.side, .right)
        XCTAssertFalse(frame(tight[0], of: pill("voi", x: 200, y: 300))
            .intersects(frame(tight[1], of: pill("lime", x: 200, y: 320))))
    }

    func testWhereNoSideIsFreeANameTakesTheOneThatCoversLeast() {
        // Walls all around, with a gap of a few points at the bottom left.
        let walls = [
            CGRect(x: 0, y: 0, width: 400, height: 285),
            CGRect(x: 211, y: 0, width: 200, height: 600),
            CGRect(x: 0, y: 330, width: 400, height: 300),
            CGRect(x: 0, y: 0, width: 150, height: 600)
        ]

        let placement = ScooterMapLook.placePills([pill("voi", x: 200, y: 300, width: 60)], avoiding: walls)
        XCTAssertEqual(placement.map(\.side), [.left])
    }

    func testANameMakesRoomForOneThatHasNoOtherPlace() {
        // The second name has room only above its dot, where the first
        // would stand; the first is as well off on its left.
        let walls = [
            CGRect(x: 0, y: 329, width: 289, height: 300),
            CGRect(x: 343, y: 300, width: 300, height: 400),
            CGRect(x: 0, y: 352, width: 600, height: 300)
        ]
        let requests = [pill("voi", x: 200, y: 300), pill("lime", x: 300, y: 340)]

        let placements = ScooterMapLook.placePills(requests, avoiding: walls)

        XCTAssertEqual(placements.map(\.side), [.left, .above])
        XCTAssertFalse(frame(placements[0], of: requests[0]).intersects(frame(placements[1], of: requests[1])))
    }

    func testANameDoesNotHopBetweenSidesThatAllCoverSomething() {
        // Walls all around: the left covers least, the right a little more.
        let walls = [
            CGRect(x: 0, y: 0, width: 400, height: 285),
            CGRect(x: 0, y: 330, width: 400, height: 300),
            CGRect(x: 0, y: 0, width: 146, height: 600),
            CGRect(x: 250, y: 0, width: 200, height: 600)
        ]
        var request = pill("voi", x: 200, y: 300, width: 60)
        XCTAssertEqual(ScooterMapLook.placePills([request], avoiding: walls).map(\.side), [.left])

        request.preferred = .right
        XCTAssertEqual(ScooterMapLook.placePills([request], avoiding: walls).map(\.side), [.right])
        // A side that covers far more is left for a better one.
        request.preferred = .above
        XCTAssertEqual(ScooterMapLook.placePills([request], avoiding: walls).map(\.side), [.left])
    }

    func testANameKeepsItsSideWhileThatSideIsFree() {
        var request = pill("voi", x: 200, y: 300)
        request.preferred = .below
        XCTAssertEqual(ScooterMapLook.placePills([request]).map(\.side), [.below])

        // Once something covers that side, the usual order applies again.
        let obstacle = CGRect(x: 180, y: 320, width: 40, height: 20)
        XCTAssertEqual(ScooterMapLook.placePills([request], avoiding: [obstacle]).map(\.side), [.right])
    }

    func testANameStaysInsideWhatIsVisibleAndPrefersNotToCoverADot() {
        // The dot is near the right edge: the name goes to its left.
        let visible = CGRect(x: 0, y: 100, width: 390, height: 500)
        XCTAssertEqual(
            ScooterMapLook.placePills([pill("voi", x: 360, y: 300)], inside: visible).map(\.side),
            [.left]
        )

        // A dot without a name to the right: the name takes another free side.
        let neighbour = CGRect(x: 225, y: 294, width: 12, height: 12)
        XCTAssertEqual(
            ScooterMapLook.placePills([pill("voi", x: 200, y: 300)], sparing: [neighbour]).map(\.side),
            [.left]
        )
        // Between a name and a dot without one, the dot is covered.
        let name = CGRect(x: 100, y: 280, width: 86, height: 120)
        let boxedIn = ScooterMapLook.placePills(
            [pill("voi", x: 200, y: 300)],
            avoiding: [name, CGRect(x: 100, y: 240, width: 200, height: 44), CGRect(x: 100, y: 316, width: 200, height: 44)],
            sparing: [neighbour]
        )
        XCTAssertEqual(boxedIn.map(\.side), [.right])
    }

    func testANameThatWouldBeCutIsNotShown() {
        let visible = CGRect(x: 0, y: 100, width: 390, height: 700)
        let dock = CGRect(x: 10, y: 600, width: 370, height: 180)
        let whole = CGRect(x: 100, y: 300, width: 90, height: 26)

        XCTAssertTrue(ScooterMapLook.pillCanBeRead(whole, inside: visible, under: [dock]))
        // A third may hide behind the edge of the map, not more.
        XCTAssertTrue(ScooterMapLook.pillCanBeRead(whole.offsetBy(dx: -130, dy: 0), inside: visible, under: [dock]))
        XCTAssertFalse(ScooterMapLook.pillCanBeRead(whole.offsetBy(dx: -131, dy: 0), inside: visible, under: [dock]))
        // The search bar above and the dock below hide as the edge does.
        XCTAssertFalse(ScooterMapLook.pillCanBeRead(whole.offsetBy(dx: 0, dy: -210), inside: visible, under: [dock]))
        XCTAssertFalse(ScooterMapLook.pillCanBeRead(whole.offsetBy(dx: 0, dy: 290), inside: visible, under: [dock]))
        XCTAssertTrue(ScooterMapLook.pillCanBeRead(whole.offsetBy(dx: 0, dy: 280), inside: visible, under: [dock]))
    }

    func testWithLargerTextANameShowsWholeOrNotAtAll() {
        let visible = CGRect(x: 0, y: 100, width: 390, height: 700)
        let dock = CGRect(x: 10, y: 600, width: 370, height: 180)
        let whole = CGRect(x: 100, y: 300, width: 160, height: 52)

        XCTAssertTrue(ScooterMapLook.pillCanBeRead(whole, inside: visible, under: [dock], whole: true))
        // Cut by the edge of the map or by the dock by a point, it would lose letters.
        let pastTheEdge = whole.offsetBy(dx: 131, dy: 0)
        XCTAssertTrue(ScooterMapLook.pillCanBeRead(pastTheEdge, inside: visible, under: [dock]))
        XCTAssertFalse(ScooterMapLook.pillCanBeRead(pastTheEdge, inside: visible, under: [dock], whole: true))
        XCTAssertFalse(ScooterMapLook.pillCanBeRead(whole.offsetBy(dx: 0, dy: 249), inside: visible, under: [dock], whole: true))
        XCTAssertTrue(ScooterMapLook.pillCanBeRead(whole.offsetBy(dx: 0, dy: 248), inside: visible, under: [dock], whole: true))
        // And on another name.
        XCTAssertEqual(
            ScooterMapLook.unreadablePills(
                [("a", whole), ("b", whole.offsetBy(dx: 150, dy: 0)), ("c", whole.offsetBy(dx: 0, dy: 52))],
                inside: visible,
                under: [dock],
                whole: true
            ),
            ["b"]
        )
    }

    /// The selected scooter's name shows whole or not at all at every size,
    /// where any other may lose a third to the edge of the map and what floats
    /// over it: Near me covered about a quarter of the selected "Hopp" on a
    /// 360 dp Android phone (Android f731f378).
    func testTheSelectedScootersNameShowsWholeOrNotAtAll() {
        let visible = CGRect(x: 0, y: 100, width: 390, height: 700)
        let nearMe = CGRect(x: 250, y: 540, width: 130, height: 50)
        let dock = CGRect(x: 10, y: 600, width: 370, height: 180)
        // 26 of its 66 points across under Near me, for 16 of its 26 down: about a quarter.
        let hopp = CGRect(x: 210, y: 530, width: 66, height: 26)
        let lime = CGRect(x: 40, y: 300, width: 66, height: 26)
        let names = [("hopp", hopp), ("lime", lime)]

        XCTAssertEqual(ScooterMapLook.unreadablePills(names, inside: visible, under: [nearMe, dock]), [])
        XCTAssertEqual(ScooterMapLook.unreadablePills(names, inside: visible, under: [nearMe, dock], selected: "hopp"), ["hopp"])
        // Another scooter selected, Hopp's keeps its third.
        XCTAssertEqual(ScooterMapLook.unreadablePills(names, inside: visible, under: [nearMe, dock], selected: "lime"), [])
        // Clear of it all, it shows; a point past the edge of the map, the search bar's foot, it does not.
        XCTAssertEqual(
            ScooterMapLook.unreadablePills([("hopp", hopp.offsetBy(dx: -100, dy: 0))], inside: visible, under: [nearMe, dock], selected: "hopp"),
            []
        )
        XCTAssertEqual(
            ScooterMapLook.unreadablePills([("hopp", lime.offsetBy(dx: 0, dy: -201))], inside: visible, under: [nearMe, dock], selected: "hopp"),
            ["hopp"]
        )
        // Unselected there, a point past the edge, it shows.
        XCTAssertEqual(
            ScooterMapLook.unreadablePills([("hopp", lime.offsetBy(dx: 0, dy: -201))], inside: visible, under: [nearMe, dock]),
            []
        )
    }

    func testOfTwoNamesOnEachOtherTheFirstStays() {
        let visible = CGRect(x: 0, y: 100, width: 390, height: 700)
        let first = CGRect(x: 100, y: 300, width: 90, height: 26)

        // Half of the second lies under the first.
        XCTAssertEqual(
            ScooterMapLook.unreadablePills(
                [("selected", first), ("bird", first.offsetBy(dx: 45, dy: 0)), ("voi", first.offsetBy(dx: 0, dy: 40))],
                inside: visible,
                under: []
            ),
            ["bird"]
        )
        // Names that merely touch both stay.
        XCTAssertTrue(
            ScooterMapLook.unreadablePills(
                [("a", first), ("b", first.offsetBy(dx: 84, dy: 0))],
                inside: visible,
                under: []
            ).isEmpty
        )
        // A name that is left out hides no one: the third is clear of the first.
        XCTAssertEqual(
            ScooterMapLook.unreadablePills(
                [("a", first), ("b", first.offsetBy(dx: 60, dy: 0)), ("c", first.offsetBy(dx: 120, dy: 0))],
                inside: visible,
                under: []
            ),
            ["b"]
        )
        // And so is a name cut by the dock, whatever its place in the order.
        XCTAssertEqual(
            ScooterMapLook.unreadablePills(
                [("a", first.offsetBy(dx: 0, dy: 290)), ("b", first)],
                inside: visible,
                under: [CGRect(x: 10, y: 600, width: 370, height: 180)]
            ),
            ["a"]
        )
    }

    func testTheTextOnTheMapFollowsLargerTextUpToTwiceItsSize() {
        XCTAssertEqual(ScooterMapLook.textScale(for: .large), 1, "The standard size")
        XCTAssertEqual(ScooterMapLook.textScale(for: .extraSmall), 1, "Smaller text leaves the map as it is")
        let larger = ScooterMapLook.textScale(for: .extraExtraExtraLarge)
        XCTAssertGreaterThan(larger, 1)
        XCTAssertLessThan(larger, 2)
        XCTAssertEqual(ScooterMapLook.textScale(for: .accessibilityExtraLarge), 2, "200% at AX3")
        XCTAssertEqual(ScooterMapLook.textScale(for: .accessibilityExtraExtraExtraLarge), 2, "And no more at AX5")
    }

    @MainActor
    func testALargerNameIsTallerAndKeepsClearOfWhatItWouldNowCover() throws {
        let standard = ScooterNamePillView.Content(
            provider: .voi, name: "Voi", time: "5 min", isFilled: false, isDark: false
        )
        var larger = standard
        larger.textScale = 2
        XCTAssertEqual(standard.height, ScooterMapLook.pillHeight)
        XCTAssertEqual(larger.height, 2 * ScooterMapLook.pillHeight)
        XCTAssertGreaterThan(larger.width, standard.width * 1.4)

        // A mark just below the right of the dot: clear of a standard name, under a larger one.
        let mark = CGRect(x: 110, y: 120, width: 40, height: 10)
        let short = ScooterPillRequest(id: "a", anchor: CGPoint(x: 100, y: 100), reach: 5, width: 80, preferred: .right)
        var tall = short
        tall.height = 2 * ScooterMapLook.pillHeight
        XCTAssertEqual(ScooterMapLook.placePills([short], avoiding: [mark]).first?.side, .right)
        let placed = try XCTUnwrap(ScooterMapLook.placePills([tall], avoiding: [mark]).first)
        XCTAssertNotEqual(placed.side, .right)
        XCTAssertFalse(frame(placed, of: tall).insetBy(dx: -3, dy: -3).intersects(mark), "\(placed.side)")
    }

    func testNamesSitFurtherOutAroundLargerDots() {
        for side in ScooterPillSide.allCases {
            let small = ScooterMapLook.pillOrigin(side, width: 80, reach: 11)
            let large = ScooterMapLook.pillOrigin(side, width: 80, reach: 16)
            let box = CGRect(origin: large, size: CGSize(width: 80, height: ScooterMapLook.pillHeight))
            // Never over its own dot, rings included.
            XCTAssertFalse(box.intersects(CGRect(x: -16, y: -16, width: 32, height: 32).insetBy(dx: 5, dy: 5)), "\(side)")
            XCTAssertNotEqual(small, large, "\(side)")
        }
    }

    // MARK: Colours

    func testInitialsAndNamesReadOnEveryProviderColour() {
        for provider in ScooterProvider.allCases {
            for isDark in [false, true] {
                let ratio = ScooterMapLook.contrastRatio(
                    between: ScooterMapLook.ink(on: provider, isDark: isDark),
                    and: ScooterMapLook.dotColor(provider, isDark: isDark)
                )
                // White or near black, whichever reads better: at least 4.5 to 1
                // (Elerent's olive, the least, is 4.56), where white alone was 2.1 on Lime's green.
                XCTAssertGreaterThanOrEqual(ratio, 4.5, "\(provider.name), dark: \(isDark)")
            }
            // A bay's "P" on the provider's own colour, which its marker keeps in the dark.
            let bay = ScooterMapLook.contrastRatio(
                between: ScooterMapLook.ink(on: provider.uiColor),
                and: provider.uiColor
            )
            XCTAssertGreaterThanOrEqual(bay, 4.5, "\(provider.name)'s bay")
        }
    }

    func testABrandAsDarkAsTheGroundIsDrawnAlmostWhiteOnADarkMap() {
        let nearBlack: [ScooterProvider] = [.bird, .swing, .jolt, .check, .bcycle, .whitebikes, .velo_star]
        for provider in nearBlack {
            XCTAssertEqual(ScooterMapLook.dotColor(provider, isDark: false), provider.uiColor)
            XCTAssertGreaterThanOrEqual(
                ScooterMapLook.contrastRatio(
                    between: ScooterMapLook.dotColor(provider, isDark: true),
                    and: ScooterMapLook.darkGround
                ),
                10,
                provider.name
            )
        }
        // The others keep their colour in both appearances, and each can be told from the dark ground: Bird's own
        // black would be 1.2 to 1, and Villo's navy is 1.5.
        for provider in ScooterProvider.allCases {
            let dot = ScooterMapLook.dotColor(provider, isDark: true)
            if !nearBlack.contains(provider) { XCTAssertEqual(dot, provider.uiColor) }
            XCTAssertGreaterThanOrEqual(
                ScooterMapLook.contrastRatio(between: dot, and: ScooterMapLook.darkGround), 1.5, provider.name
            )
        }
    }

    func testOnlyADotOfItsChosenChipsOwnColourIsLostOnIt() {
        // A chosen chip is filled with the dock's text colour, near black by day and almost white by night.
        let chip = UIColor(ScooterPalette.dockText)
        func lost(_ style: UIUserInterfaceStyle) -> Set<ScooterProvider> {
            let ground = chip.resolvedColor(with: UITraitCollection(userInterfaceStyle: style))
            return Set(ScooterProvider.allCases.filter {
                ScooterMapLook.isLost(ScooterMapLook.dotColor($0, isDark: style == .dark), on: ground)
            })
        }
        let nearBlack: Set<ScooterProvider> = [.bird, .swing, .jolt, .check, .bcycle, .whitebikes, .velo_star]
        XCTAssertEqual(lost(.dark), nearBlack)
        // Villo's navy is 1.5 to 1 by day.
        XCTAssertEqual(lost(.light), nearBlack.union([.villo]))
    }

    /// Check's dot was the colour of its own chosen chip and could not be seen, by day or by night.
    @MainActor
    func testARingKeepsChecksDotOnItsChosenChip() throws {
        /// How many of the pixels in a column through the middle of the dot, and of the ring's reach beside it, are
        /// neither the chip's colour nor near it.
        func seen(_ provider: ScooterProvider, chosen: Bool, _ scheme: ColorScheme) throws -> Int {
            let renderer = ImageRenderer(content: QuickProviderFilterChip(
                title: provider.name, accessibilityTitle: provider.name, count: 12,
                color: Color(uiColor: ScooterMapLook.dotColor(provider, isDark: scheme == .dark)),
                isSelected: chosen, accessibilityIsShown: chosen, action: {}
            ).environment(\.colorScheme, scheme))
            renderer.scale = 2
            let image = try XCTUnwrap(renderer.cgImage)
            // sRGB, whatever the renderer drew in: the column 16 points in, where the dot's middle is.
            var pixels = [UInt8](repeating: 0, count: image.height * 4)
            let context = try XCTUnwrap(CGContext(
                data: &pixels, width: 1, height: image.height, bitsPerComponent: 8, bytesPerRow: 4,
                space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(image, in: CGRect(x: -32, y: 0, width: image.width, height: image.height))
            let column = (0..<image.height).map { Array(pixels[($0 * 4)..<($0 * 4 + 3)]).map(Int.init) }
            // Eight points above the dot's middle there is only the chip.
            let ground = column[image.height / 2 - 16]
            return column[(image.height / 2 - 14)..<(image.height / 2 + 14)]
                .count { zip($0, ground).contains { abs($0 - $1) > 60 } }
        }
        for scheme in [ColorScheme.light, .dark] {
            // Two lines of 1.5 points, above and below the dot, less their soft edges.
            XCTAssertGreaterThanOrEqual(try seen(.check, chosen: true, scheme), 4, "\(scheme)")
            // The dot alone, 8 points: no ring where it can be seen without one.
            XCTAssertEqual(Double(try seen(.voi, chosen: true, scheme)), 16, accuracy: 1, "\(scheme)")
            XCTAssertEqual(Double(try seen(.check, chosen: false, scheme)), 16, accuracy: 1, "\(scheme)")
        }
    }

    func testANameOnAPillIsShortEnoughForIt() {
        XCTAssertEqual(ScooterProvider.publibike.briefName, "PubliBike")
        XCTAssertEqual(ScooterProvider.voi.briefName, "Voi")
    }

    // MARK: The pictures of the dots

    @MainActor
    func testDotPicturesAreDrawnOnceAndLeaveRoomForTheirGlow() throws {
        let key = ScooterDotArt.Key(provider: .voi, diameter: 12, state: .plain, showsInitials: false, isDark: true)
        let image = ScooterDotArt.image(for: key)

        XCTAssertTrue(ScooterDotArt.image(for: key) === image)
        XCTAssertEqual(image.size.width, image.size.height)
        XCTAssertGreaterThan(image.size.width, 12 * 3)

        // The middle is the provider's colour, the corner is clear.
        let voi = try XCTUnwrap(ScooterProvider.voi.uiColor.cgColor.components)
        let middle = try pixel(of: image, at: CGPoint(x: image.size.width / 2, y: image.size.height / 2))
        XCTAssertEqual(middle.red, voi[0], accuracy: 0.03)
        XCTAssertEqual(middle.green, voi[1], accuracy: 0.03)
        XCTAssertEqual(middle.blue, voi[2], accuracy: 0.03)
        XCTAssertEqual(middle.alpha, 1, accuracy: 0.01)
        XCTAssertEqual(try pixel(of: image, at: CGPoint(x: 1, y: 1)).alpha, 0, accuracy: 0.02)

        for state in [ScooterDotState.plain, .head, .selected] {
            for isDark in [false, true] {
                let picture = ScooterDotArt.image(for: ScooterDotArt.Key(
                    provider: .bird, diameter: 24, state: state, showsInitials: true, isDark: isDark
                ))
                let ring = ScooterMapLook.ringReach(for: state)
                XCTAssertGreaterThan(picture.size.width, 24 + 2 * ring, "\(state), dark: \(isDark)")
            }
        }
    }

    @MainActor
    func testTheGlowOfAnAlmostWhiteBrandLetsADarkMapThrough() throws {
        // How much of the map a group's glow, or a dot's, covers six points out from its edge.
        func cover(_ image: UIImage, _ diameter: CGFloat) throws -> CGFloat {
            let middle = image.size.width / 2
            return try pixel(of: image, at: CGPoint(x: middle + diameter / 2 + 6, y: middle)).alpha
        }
        func group(_ provider: ScooterProvider, isDark: Bool = true) throws -> CGFloat {
            try cover(ScooterDotArt.clusterImage(for: .init(provider: provider, diameter: 34, isDark: isDark)), 34)
        }
        func dot(_ provider: ScooterProvider, _ state: ScooterDotState) throws -> CGFloat {
            try cover(ScooterDotArt.image(for: .init(
                provider: provider, diameter: 12, state: state, showsInitials: false, isDark: true
            )), 12)
        }
        for provider in [ScooterProvider.check, .bird, .swing, .jolt] {
            XCTAssertEqual(try group(provider), try group(.lime) * 0.35, accuracy: 0.02, provider.name)
            XCTAssertLessThan(try group(provider), 0.1, provider.name)
            XCTAssertEqual(try dot(provider, .plain), try dot(.lime, .plain) * 0.35, accuracy: 0.02, provider.name)
            // It still shines a little.
            XCTAssertGreaterThan(try group(provider), 0.03, provider.name)
        }
        // By day their black casts its shadow as the others' colours do.
        XCTAssertEqual(ScooterMapLook.glowShare(.check, isDark: false), 1)
        XCTAssertEqual(ScooterMapLook.glowShare(.lime, isDark: true), 1)
        XCTAssertEqual(ScooterMapLook.glowShare(nil, isDark: true), 1)
    }

    // MARK: The card

    func testCardShowsWalkDistanceAndPriceAndLeavesTheRestToTheLineUnderTheName() {
        let scooter = scooter(battery: 80, rangeMeters: 50_000, pricing: pricing)
        let quote = RidePriceEstimator.quote(pricing: pricing, durationMinutes: 10)
        let content = ScooterCardContent(scooter: scooter, metres: 60, quote: quote, locale: Self.swiss)

        XCTAssertEqual(content.figures.map(\.kind), [.walk, .distance, .price])
        XCTAssertEqual(content.figures[0].value, "1")
        XCTAssertEqual(content.figures[0].unit, "min")
        XCTAssertEqual(content.figures[0].label, "on foot")
        XCTAssertEqual(content.figures[1].value, "60")
        XCTAssertEqual(content.figures[1].unit, "m")
        XCTAssertEqual(content.figures[1].label, "away")
        XCTAssertEqual(content.figures[2].value, RidePriceFormatter.amount(minorUnits: 520, currency: "CHF"))
        XCTAssertNil(content.figures[2].unit)
        XCTAssertEqual(content.figures[2].label, "CHF, 10 min")
        XCTAssertEqual(content.facts, "80% battery, 50\u{00A0}km range")
        XCTAssertEqual(
            content.note,
            "\(price(100)) to unlock, then \(price(42)) a minute"
        )
    }

    func testWithoutAPriceTheBatteryTakesTheThirdCellOrElseTheRange() {
        let both = ScooterCardContent(
            scooter: scooter(battery: 80, rangeMeters: 39_000), metres: 400, quote: nil, locale: Self.swiss
        )
        XCTAssertEqual(both.figures.map(\.kind), [.walk, .distance, .battery])
        XCTAssertEqual(both.figures[0].value, "5")
        XCTAssertEqual(both.figures[2].value, "80")
        XCTAssertEqual(both.figures[2].unit, "%")
        XCTAssertEqual(both.figures[2].label, "battery")
        XCTAssertEqual(both.facts, "39\u{00A0}km range")
        XCTAssertEqual(both.note, "Price shown in the Voi app")

        let rangeOnly = ScooterCardContent(scooter: scooter(rangeMeters: 39_000), metres: 400, quote: nil, locale: Self.swiss)
        XCTAssertEqual(rangeOnly.figures.map(\.kind), [.walk, .distance, .range])
        XCTAssertEqual(rangeOnly.figures[2].value, "39")
        XCTAssertEqual(rangeOnly.figures[2].unit, "km")
        XCTAssertEqual(rangeOnly.figures[2].label, "range")
        XCTAssertNil(rangeOnly.facts)

        let bare = ScooterCardContent(scooter: scooter(), metres: 400, quote: nil)
        XCTAssertEqual(bare.figures.map(\.kind), [.walk, .distance])
        XCTAssertNil(bare.facts)
    }

    func testWithoutAnOriginTheCellsShowWhatIsKnownOfTheScooter() {
        let scooter = scooter(battery: 80, rangeMeters: 39_000, pricing: pricing)
        let quote = RidePriceEstimator.quote(pricing: pricing, durationMinutes: 20)
        let content = ScooterCardContent(scooter: scooter, metres: nil, quote: quote)

        XCTAssertEqual(content.figures.map(\.kind), [.battery, .range, .price])
        XCTAssertEqual(content.figures[2].label, "CHF, 20 min")
        // Nothing is left for the line under the name, which asks for the location.
        XCTAssertNil(content.facts)

        XCTAssertTrue(ScooterCardContent(scooter: self.scooter(), metres: nil, quote: nil).figures.isEmpty)
    }

    func testTheWalkNamesTheSearchedPlaceItStartsFrom() {
        let content = ScooterCardContent(
            scooter: scooter(), metres: 1_250, placeTitle: "Zürich HB", quote: nil, locale: Self.swiss
        )

        XCTAssertEqual(content.figures[0].value, "16")
        XCTAssertEqual(content.figures[0].label, "from Zürich HB")
        // Halves go up, as everywhere in the app.
        XCTAssertEqual(content.figures[1].value, "1.3")
        XCTAssertEqual(content.figures[1].unit, "km")
    }

    func testThePriceNoteSaysWhenUnlockingIsFreeAndWhenAPassApplies() {
        let free = ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 0, minuteFeeMinorUnits: 35)
        let plain = ScooterCardContent(
            scooter: scooter(pricing: free),
            metres: 60,
            quote: RidePriceEstimator.quote(pricing: free, durationMinutes: 10)
        )
        XCTAssertEqual(plain.note, "No unlock fee, \(price(35)) a minute")

        let pass = ProviderRidePass(enabled: true, freeUnlock: true, freeMinutes: 5)
        let withPass = ScooterCardContent(
            scooter: scooter(pricing: pricing),
            metres: 60,
            quote: RidePriceEstimator.quote(pricing: pricing, durationMinutes: 10, pass: pass)
        )
        XCTAssertEqual(withPass.figures[2].value, RidePriceFormatter.amount(minorUnits: 210, currency: "CHF"))
        // The note keeps the provider's tariff and says a pass lowers the figure.
        XCTAssertEqual(withPass.note, "\(price(100)) to unlock, then \(price(42)) a minute · Pass applied")
    }

    func testTheCardSaysPlusTaxAfterThePricesTaxIsAddedTo() {
        defer { ScooterLanguage.current = .atLaunch }
        ScooterLanguage.current = .en
        // Veo in New York: USD 1 to unlock and USD 0.42 a minute, before sales tax.
        let taxed = ScooterRidePricing(currency: "USD", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 42, plusTax: true)
        let content = ScooterCardContent(
            scooter: scooter(pricing: taxed),
            metres: 60,
            quote: RidePriceEstimator.quote(pricing: taxed, durationMinutes: 10)
        )
        let unlock = RidePriceFormatter.string(minorUnits: 100, currency: "USD")
        let minute = RidePriceFormatter.string(minorUnits: 42, currency: "USD")
        XCTAssertEqual(content.note, "\(unlock) to unlock, then \(minute) a minute + tax")
        XCTAssertEqual(content.figures[2].label, "USD, 10 min")

        ScooterLanguage.current = .fr
        XCTAssertEqual(taxed.taxed("x"), "x + taxes")
        ScooterLanguage.current = .de
        XCTAssertEqual(taxed.taxed("x"), "x + Steuern")
    }

    func testTheCardSaysWhenAPriceCopiedFromAPriceListWasChecked() {
        defer { ScooterLanguage.current = .atLaunch }
        ScooterLanguage.current = .en
        // Lime in Chicago publishes no price in its feed: USD 1 to unlock and USD 0.39 a minute on its site.
        let listed = ScooterRidePricing(
            currency: "USD", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 39, plusTax: true, listedOn: "2026-10-18"
        )
        let content = ScooterCardContent(
            scooter: scooter(provider: "lime", pricing: listed),
            metres: 60,
            quote: RidePriceEstimator.quote(pricing: listed, durationMinutes: 10)
        )
        let unlock = RidePriceFormatter.string(minorUnits: 100, currency: "USD")
        let minute = RidePriceFormatter.string(minorUnits: 39, currency: "USD")
        let day = RidePriceFormatter.listedDay("2026-10-18") ?? ""
        XCTAssertEqual(content.note, "\(unlock) to unlock, then \(minute) a minute + tax · published price, checked \(day)")

        // The year only when it isn't this one; the order of day and month follows the region.
        let december = Date(timeIntervalSince1970: 1_796_083_200) // 1 December 2026
        let thisYear = RidePriceFormatter.listedDay("2026-10-18", now: december) ?? ""
        XCTAssertTrue(thisYear.contains("18") && thisYear.contains("Oct") && !thisYear.contains("2026"), thisYear)
        let lastYear = RidePriceFormatter.listedDay("2025-12-30", now: december) ?? ""
        XCTAssertTrue(lastYear.contains("Dec") && lastYear.contains("2025"), lastYear)
        XCTAssertNil(RidePriceFormatter.listedDay("soon"))
        ScooterLanguage.current = .de
        XCTAssertTrue(RidePriceFormatter.listedDay("2026-10-18", now: december)?.contains("Okt") == true)
        XCTAssertTrue(listed.listed("x").hasPrefix("x · veröffentlichter Preis, Stand "))
    }

    func testTheCardSaysFromWhereTheOperatorGivesARangeAMinute() {
        defer { ScooterLanguage.current = .atLaunch }
        ScooterLanguage.current = .en
        // Lime in New York: USD 1 to unlock, then USD 0.45 to 0.50 a minute.
        let range = ScooterRidePricing(
            currency: "USD", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 45, minuteFeeFrom: true, plusTax: true
        )
        let content = ScooterCardContent(
            scooter: scooter(provider: "lime", pricing: range),
            metres: 60,
            quote: RidePriceEstimator.quote(pricing: range, durationMinutes: 10)
        )
        let unlock = RidePriceFormatter.string(minorUnits: 100, currency: "USD")
        let minute = RidePriceFormatter.string(minorUnits: 45, currency: "USD")
        XCTAssertEqual(content.note, "\(unlock) to unlock, then from \(minute) a minute + tax")

        let free = ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 0, minuteFeeMinorUnits: 45, minuteFeeFrom: true)
        let freeContent = ScooterCardContent(
            scooter: scooter(provider: "lime", pricing: free),
            metres: 60,
            quote: RidePriceEstimator.quote(pricing: free, durationMinutes: 10)
        )
        XCTAssertEqual(
            freeContent.note,
            "No unlock fee, from \(RidePriceFormatter.string(minorUnits: 45, currency: "CHF")) a minute"
        )
    }

    func testTheCardShowsForintsAndKronurWithoutDecimals() {
        // Hopp in Pécs: HUF 272 to start and HUF 76 a minute.
        let forints = ScooterRidePricing(currency: "HUF", unlockFeeMinorUnits: 27_200, minuteFeeMinorUnits: 7_600)
        let content = ScooterCardContent(
            scooter: scooter(provider: "hopp", pricing: forints),
            metres: 60,
            quote: RidePriceEstimator.quote(pricing: forints, durationMinutes: 10)
        )
        let separator = ScooterLanguage.current.locale.decimalSeparator ?? "."
        let decimals = { (text: String) in text.contains(separator) }

        XCTAssertEqual(content.figures[2].value.filter(\.isNumber), "1032")
        XCTAssertFalse(decimals(content.figures[2].value), content.figures[2].value)
        XCTAssertEqual(content.figures[2].label, "HUF, 10 min")
        let unlock = RidePriceFormatter.string(minorUnits: 27_200, currency: "HUF")
        let minute = RidePriceFormatter.string(minorUnits: 7_600, currency: "huf")
        XCTAssertEqual(content.note, "\(unlock) to unlock, then \(minute) a minute")
        XCTAssertTrue(unlock.contains("272") && !decimals(unlock), unlock)
        XCTAssertTrue(minute.contains("76") && !decimals(minute), minute)

        let kronur = RidePriceFormatter.string(minorUnits: 35_000, currency: "ISK")
        XCTAssertTrue(kronur.contains("350") && !decimals(kronur), kronur)
        XCTAssertEqual(
            [RidePriceFormatter.fractionDigits("HUF"), RidePriceFormatter.fractionDigits("huf"),
             RidePriceFormatter.fractionDigits("ISK"), RidePriceFormatter.fractionDigits("CHF"),
             RidePriceFormatter.fractionDigits("UAH")],
            [0, 0, 0, 2, 2]
        )
        // 3electra's UAH 5.60 a minute in Kyiv keeps its kopiyky.
        let hryvnias = RidePriceFormatter.string(minorUnits: 560, currency: "UAH")
        XCTAssertTrue(hryvnias.contains("5") && hryvnias.contains("60") && decimals(hryvnias), hryvnias)
    }

    /// The figure and the fare under it write one amount one way in every language: Swiss French has a point in
    /// money and a comma in numbers, Austrian German groups the two with other signs.
    func testAFigureIsWrittenAsTheFareUnderIt() {
        defer { ScooterLanguage.current = .atLaunch }
        for language in ScooterLanguage.allCases {
            ScooterLanguage.current = language
            for (minorUnits, currency) in [(520, "CHF"), (123_456, "EUR"), (150_000, "HUF")] {
                let figure = RidePriceFormatter.amount(minorUnits: minorUnits, currency: currency)
                let fare = RidePriceFormatter.string(minorUnits: minorUnits, currency: currency)
                XCTAssertTrue(fare.contains(figure), "\(language.rawValue): \(figure), \(fare)")
                XCTAssertTrue(figure.first?.isNumber == true && figure.last?.isNumber == true, figure)
            }
        }
    }

    func testTengeAreWrittenWithoutDecimalsAndManatWithThem() {
        // ISO 4217 gives KZT two decimals ("KZT 650.00"), yet Kazakh prices are whole; Azerbaijan's manat keep
        // their qəpik (25 November 2026).
        let separator = ScooterLanguage.current.locale.decimalSeparator ?? "."
        let tenge = RidePriceFormatter.string(minorUnits: 65_000, currency: "KZT")
        let manat = RidePriceFormatter.string(minorUnits: 15, currency: "AZN")
        XCTAssertTrue(tenge.filter(\.isNumber) == "650" && !tenge.contains(separator), tenge)
        XCTAssertTrue(manat.contains("15") && manat.contains(separator), manat)
        XCTAssertEqual(
            [RidePriceFormatter.fractionDigits("KZT"), RidePriceFormatter.fractionDigits("kzt"),
             RidePriceFormatter.fractionDigits("AZN")],
            [0, 0, 2]
        )
    }

    func testSomAreWrittenWithoutDecimalsAndLariWithThem() {
        // JET in Tashkent: a Max Plus 990 soʻm to start and 990 a minute, an SL 90 1,990 and 1,190. ISO 4217 gives
        // UZS two decimals, and the card read "UZS 990.00" (week review of 24 November 2026).
        let pricing = ScooterRidePricing(currency: "UZS", unlockFeeMinorUnits: 199_000, minuteFeeMinorUnits: 119_000)
        let content = ScooterCardContent(
            scooter: scooter(provider: "jet", pricing: pricing),
            metres: 60,
            quote: RidePriceEstimator.quote(pricing: pricing, durationMinutes: 10)
        )
        let separator = ScooterLanguage.current.locale.decimalSeparator ?? "."
        let decimals = { (text: String) in text.contains(separator) }

        XCTAssertEqual(content.figures[2].value.filter(\.isNumber), "13890")
        XCTAssertFalse(decimals(content.figures[2].value), content.figures[2].value)
        XCTAssertEqual(content.figures[2].label, "UZS, 10 min")
        let unlock = RidePriceFormatter.string(minorUnits: 199_000, currency: "UZS")
        let minute = RidePriceFormatter.string(minorUnits: 99_000, currency: "uzs")
        XCTAssertTrue(unlock.filter(\.isNumber) == "1990" && !decimals(unlock), unlock)
        XCTAssertTrue(minute.filter(\.isNumber) == "990" && !decimals(minute), minute)
        XCTAssertEqual(
            [RidePriceFormatter.fractionDigits("UZS"), RidePriceFormatter.fractionDigits("uzs"),
             RidePriceFormatter.fractionDigits("GEL")],
            [0, 0, 2]
        )
        // JET's 0.32 ₾ a minute in Tbilisi keeps its tetri.
        let lari = RidePriceFormatter.string(minorUnits: 32, currency: "GEL")
        XCTAssertTrue(lari.contains("32") && decimals(lari), lari)
    }

    // MARK: The lead of the dock

    func testTheLeadNamesTheNearestScooterItsDistanceAndTheWalk() {
        let lead = ScooterDockLead(scooter: scooter(provider: "publibike"), metres: 62)

        XCTAssertEqual(lead.minutes, 1)
        XCTAssertEqual(lead.distance(locale: Self.swiss), "62\u{00A0}m")
        XCTAssertEqual(lead.distance, Scooter.formattedLength(meters: 62))
        XCTAssertEqual(lead.detail, "PubliBike, 1 min on foot")
        XCTAssertEqual(
            lead.accessibilityLabel(locale: Self.swiss),
            "Nearest scooter: PubliBike / Velospot, 62\u{00A0}m away, 1 min on foot"
        )
        XCTAssertEqual(ScooterDockLead(scooter: scooter(), metres: 161).minutes, 3)
    }

    func testTheLeadIsTheNearestOfTheScootersInView() {
        let rider = GeoPoint(latitude: 47.3763, longitude: 8.5395)
        let view = GeoBounds(south: 47.3760, west: 8.5390, north: 47.3790, east: 8.5440)
        let outside = scooter(provider: "publibike", latitude: 47.3758, longitude: 8.5395, vehicleID: "outside")
        let near = scooter(provider: "bolt", latitude: 47.3770, longitude: 8.5400, vehicleID: "near")
        let far = scooter(provider: "dott", latitude: 47.3785, longitude: 8.5430, vehicleID: "far")

        // The one just off the map is nearer, and is not among those the chips count.
        let lead = ScooterDockLead.nearest(of: [far, outside, near], from: rider, in: view, grouped: false)
        XCTAssertEqual(lead?.scooter, near)
        XCTAssertEqual(lead?.metres ?? 0, near.distance(from: rider), accuracy: 0.01)
        // The order the server gives them in changes nothing.
        XCTAssertEqual(ScooterDockLead.nearest(of: [near, far, outside], from: rider, in: view, grouped: false), lead)
        XCTAssertNil(ScooterDockLead.nearest(of: [outside], from: rider, in: view, grouped: false))
        XCTAssertNil(ScooterDockLead.nearest(of: [], from: rider, in: view, grouped: false))
    }

    func testTheDockCountsInsteadWhileTheRiderIsOffTheMapOrScootersAreGrouped() {
        let view = GeoBounds(south: 47.3760, west: 8.5390, north: 47.3790, east: 8.5440)
        let inside = GeoPoint(latitude: 47.3763, longitude: 8.5395)
        let justOutside = GeoPoint(latitude: 47.3759, longitude: 8.5395)
        let scooters = [scooter(latitude: 47.3770, longitude: 8.5400)]

        XCTAssertNotNil(ScooterDockLead.nearest(of: scooters, from: inside, in: view, grouped: false))
        XCTAssertNil(ScooterDockLead.nearest(of: scooters, from: justOutside, in: view, grouped: false))
        XCTAssertNil(ScooterDockLead.nearest(of: scooters, from: nil, in: view, grouped: false))
        XCTAssertNil(ScooterDockLead.nearest(of: scooters, from: inside, in: view, grouped: true))
    }

    func testTwoScootersOnOneSpotGiveTheSameLeadWhateverTheirOrder() {
        let rider = GeoPoint(latitude: 47.3763, longitude: 8.5395)
        let view = GeoBounds(south: 47.37, west: 8.53, north: 47.38, east: 8.55)
        let first = scooter(vehicleID: "a")
        let second = scooter(vehicleID: "b")

        XCTAssertEqual(
            ScooterDockLead.nearest(of: [first, second], from: rider, in: view, grouped: false)?.scooter,
            first
        )
        XCTAssertEqual(
            ScooterDockLead.nearest(of: [second, first], from: rider, in: view, grouped: false)?.scooter,
            first
        )
    }

    // MARK: Helpers

    /// Lengths in metres whatever the region of the simulator: a US one writes them in feet.
    private static let swiss = Locale(identifier: "en_CH")

    private let pricing = ScooterRidePricing(currency: "CHF", unlockFeeMinorUnits: 100, minuteFeeMinorUnits: 42)

    private func dot(_ id: String, x: CGFloat, y: CGFloat, footprint: CGFloat = 12) -> ScooterSpreadDot {
        ScooterSpreadDot(id: id, point: CGPoint(x: x, y: y), footprint: footprint)
    }

    /// A name of 80 pt beside a head: a 14 pt dot with its gap and its ring.
    private func pill(_ id: String, x: CGFloat, y: CGFloat, width: CGFloat = 80) -> ScooterPillRequest {
        ScooterPillRequest(id: id, anchor: CGPoint(x: x, y: y), reach: 11, width: width)
    }

    private func frame(_ placement: ScooterPillPlacement, of request: ScooterPillRequest) -> CGRect {
        CGRect(
            x: request.anchor.x + placement.origin.x,
            y: request.anchor.y + placement.origin.y,
            width: request.width,
            height: request.height
        )
    }

    private func price(_ minorUnits: Int) -> String {
        RidePriceFormatter.string(minorUnits: minorUnits, currency: "CHF")
    }

    private func scooter(
        provider: String = "voi",
        latitude: Double = 47.3769,
        longitude: Double = 8.5417,
        battery: Int? = nil,
        rangeMeters: Int? = nil,
        vehicleID: String = "one",
        pricing: ScooterRidePricing? = nil
    ) -> Scooter {
        Scooter(
            provider: provider,
            latitude: latitude,
            longitude: longitude,
            battery: battery,
            rangeMeters: rangeMeters,
            vehicleID: vehicleID,
            deepLink: nil,
            rentalURIs: nil,
            distanceMeters: 0,
            pricing: pricing
        )
    }

    private func pixel(
        of image: UIImage,
        at point: CGPoint
    ) throws -> (red: CGFloat, green: CGFloat, blue: CGFloat, alpha: CGFloat) {
        let cgImage = try XCTUnwrap(image.cgImage)
        var bytes = [UInt8](repeating: 0, count: 4)
        let context = try XCTUnwrap(CGContext(
            data: &bytes,
            width: 1,
            height: 1,
            bitsPerComponent: 8,
            bytesPerRow: 4,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        // The bitmap's origin is at the bottom left.
        let x = point.x * image.scale
        let y = CGFloat(cgImage.height) - point.y * image.scale - 1
        context.draw(cgImage, in: CGRect(x: -x, y: -y, width: CGFloat(cgImage.width), height: CGFloat(cgImage.height)))
        let alpha = CGFloat(bytes[3]) / 255
        guard alpha > 0 else { return (0, 0, 0, 0) }
        return (
            CGFloat(bytes[0]) / 255 / alpha,
            CGFloat(bytes[1]) / 255 / alpha,
            CGFloat(bytes[2]) / 255 / alpha,
            alpha
        )
    }
}

// Bikes beside scooters, in beta (docs/bikes-beta.md).
extension ScooterMapLookTests {
    /// A bike's card says which it is beside the app's name, and only what its feed reports: no range reckoned
    /// from its battery, no price unless it has one. One pedalled says "Pedal bike" where the battery would be,
    /// or under its name when the price takes that cell; an e-bike with no battery says nothing there.
    func testABikesCardTagsItsKindAndShowsOnlyWhatItsFeedReports() {
        let pedalled = ScooterCardContent(scooter: bike(.bike), metres: 400, quote: nil, locale: Self.swiss)
        XCTAssertEqual(pedalled.kindTag, "Bike")
        XCTAssertEqual(pedalled.figures.map(\.kind), [.walk, .distance, .pedal])
        XCTAssertEqual(pedalled.figures[2].label, "Pedal bike")
        XCTAssertEqual(pedalled.figures[2].value, "")
        XCTAssertNil(pedalled.figures[2].unit)
        XCTAssertNil(pedalled.facts)
        XCTAssertEqual(pedalled.note, "Price shown in the PubliBike / Velospot app")

        let priced = bike(.bike, pricing: pricing)
        let quote = RidePriceEstimator.quote(pricing: pricing, durationMinutes: 10)
        let paid = ScooterCardContent(scooter: priced, metres: 400, quote: quote, locale: Self.swiss)
        XCTAssertEqual(paid.figures.map(\.kind), [.walk, .distance, .price])
        XCTAssertEqual(paid.facts, "Pedal bike")
        XCTAssertEqual(ScooterCardContent(scooter: priced, metres: nil, quote: quote).figures.map(\.kind), [.pedal, .price])

        let ebike = ScooterCardContent(scooter: bike(.ebike, battery: 60), metres: 400, quote: nil, locale: Self.swiss)
        XCTAssertEqual(ebike.kindTag, "E-bike")
        XCTAssertEqual(ebike.figures.map(\.kind), [.walk, .distance, .battery])
        // No range of its own: none is shown, nor reckoned from the battery.
        XCTAssertNil(ebike.facts)
        let ranged = ScooterCardContent(scooter: bike(.ebike, battery: 60, rangeMeters: 20_000), metres: nil, quote: nil, locale: Self.swiss)
        XCTAssertEqual(ranged.figures.map(\.kind), [.battery, .range])
        XCTAssertEqual(ranged.figures[1].value, "20")

        let bare = ScooterCardContent(scooter: bike(.ebike), metres: 400, quote: nil)
        XCTAssertEqual(bare.figures.map(\.kind), [.walk, .distance])
        XCTAssertNil(bare.facts)

        // A scooter's card is as it was.
        XCTAssertNil(ScooterCardContent(scooter: scooter(battery: 80), metres: 400, quote: nil).kindTag)
    }

    /// A cargo bike's card says "Cargo e-bike" or "Cargo bike" beside the app's name, as the website's, and nothing
    /// else on it changes: the battery, and "Pedal bike" for one pedalled.
    func testACargoBikesCardSaysCargoEbikeOrCargoBike() {
        let ebike = ScooterCardContent(scooter: bike(.ebike, battery: 60, cargo: true), metres: 400, quote: nil, locale: Self.swiss)
        XCTAssertEqual(ebike.kindTag, "Cargo e-bike")
        XCTAssertEqual(ebike.figures.map(\.kind), [.walk, .distance, .battery])
        let pedalled = ScooterCardContent(scooter: bike(.bike, cargo: true), metres: 400, quote: nil, locale: Self.swiss)
        XCTAssertEqual(pedalled.kindTag, "Cargo bike")
        XCTAssertEqual(pedalled.figures.map(\.kind), [.walk, .distance, .pedal])
        XCTAssertEqual(pedalled.figures[2].label, "Pedal bike")
        XCTAssertEqual(ScooterCardContent(scooter: bike(.bike), metres: 400, quote: nil).kindTag, "Bike")
    }

    /// Night bans are rules for scooters: a bike's card says none, a scooter's beside it does.
    func testABikesCardSaysNoNightBan() throws {
        let night = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-10-12T21:30:00Z"))
        let curfew = try XCTUnwrap(RentalCurfew.active(at: GeoPoint(latitude: 59.9139, longitude: 10.7522), on: night))
        XCTAssertNil(ScooterCardContent(scooter: bike(.ebike, battery: 60), metres: 400, quote: nil, curfew: curfew).curfew)
        XCTAssertNil(ScooterCardContent(scooter: bike(.bike), metres: 400, quote: nil, curfew: curfew).curfew)
        XCTAssertNotNil(ScooterCardContent(scooter: scooter(battery: 60), metres: 400, quote: nil, curfew: curfew).curfew)
    }

    func testTheLeadSaysBikesWithBikesAndVehiclesWithBoth() {
        let lead = ScooterDockLead(scooter: bike(.ebike, battery: 60), metres: 62, kinds: .bikes)
        XCTAssertEqual(lead.nearestText, "to the nearest bike")
        XCTAssertEqual(
            lead.accessibilityLabel(locale: Self.swiss),
            "Nearest bike: PubliBike / Velospot, 62\u{00A0}m away, 1 min on foot"
        )
        let both = ScooterDockLead(scooter: bike(.ebike, battery: 60), metres: 62, kinds: .both)
        XCTAssertEqual(both.nearestText, "to the nearest vehicle")
        XCTAssertTrue(both.accessibilityLabel(locale: Self.swiss).hasPrefix("Nearest vehicle: "))
        XCTAssertEqual(ScooterDockLead(scooter: scooter(), metres: 62).nearestText, "to the nearest scooter")

        // The nearest is of the vehicles shown, and carries their words.
        let view = GeoBounds(south: 47.3760, west: 8.5390, north: 47.3790, east: 8.5440)
        let rider = GeoPoint(latitude: 47.3763, longitude: 8.5395)
        let nearest = ScooterDockLead.nearest(
            of: [bike(.bike, latitude: 47.3770, longitude: 8.5400)], from: rider, in: view, grouped: false, kinds: .both
        )
        XCTAssertEqual(nearest?.kinds, .both)
    }

    /// A bike's rings, of the ground, of its app's colour and of the selection, are rounded squares around its
    /// square, as the website's box-shadows are, and not discs. Just inside each ring's corner, on the diagonal, is
    /// out of a disc as wide: UIBezierPath's roundedRect drew a ring as one once its radius passed a third of its side.
    @MainActor
    func testABikesRingsKeepToItsSquaresCorners() {
        for diameter: CGFloat in [10, 14, 18, 24] {
            for reach: CGFloat in [1.5, 2, 2.5, 3, 4, 6] {
                let ring = ScooterDotArt.dotPath(centre: .zero, diameter: diameter, reach: reach, isBike: true)
                let half = diameter / 2 + reach
                let radius = diameter * ScooterDotArt.bikeCorner + reach
                let corner = half - radius + radius / 2.squareRoot() - 0.3
                XCTAssertTrue(ring.contains(CGPoint(x: corner, y: corner)), "\(diameter), \(reach)")
                XCTAssertTrue(ring.contains(CGPoint(x: -corner, y: corner)), "\(diameter), \(reach)")
                XCTAssertGreaterThan(corner * 2.squareRoot(), half, "\(diameter), \(reach)")
                XCTAssertEqual(ring.boundingBoxOfPath.width, 2 * half, accuracy: 0.01)
            }
        }
        // A radius past half the side rounds it off as a capsule, without failing.
        let capsule = ScooterDotArt.roundedRect(CGRect(x: 0, y: 0, width: 40, height: 20), radius: 30)
        XCTAssertEqual(capsule.boundingBoxOfPath, CGRect(x: 0, y: 0, width: 40, height: 20))
        XCTAssertTrue(capsule.contains(CGPoint(x: 20, y: 10)))
    }

    /// A bike's dot is a rounded square, at every size the map draws, the far-zoom dots included; a scooter's
    /// stays round. They are as wide; on its diagonal the square goes further.
    @MainActor
    func testABikesDotIsARoundedSquareAndAScootersStaysRound() throws {
        for diameter: CGFloat in [6, 8, 12, 14, 18, 24] {
            let radius = diameter / 2
            let disc = ScooterDotArt.dotPath(centre: .zero, diameter: diameter, reach: 0, isBike: false)
            let square = ScooterDotArt.dotPath(centre: .zero, diameter: diameter, reach: 0, isBike: true)
            XCTAssertEqual(disc.boundingBoxOfPath.width, diameter, accuracy: 0.01)
            XCTAssertEqual(square.boundingBoxOfPath.width, diameter, accuracy: 0.01)
            let onDiagonal = CGPoint(x: radius * 0.73, y: radius * 0.73)
            XCTAssertFalse(disc.contains(onDiagonal), "\(diameter)")
            XCTAssertTrue(square.contains(onDiagonal), "\(diameter)")
            // Rounded by 0.28 of its side, as the website's: 0.836 of the way to the corner, not 0.85.
            XCTAssertTrue(square.contains(CGPoint(x: radius * 0.82, y: radius * 0.82)), "\(diameter)")
            XCTAssertFalse(square.contains(CGPoint(x: radius * 0.85, y: radius * 0.85)), "\(diameter)")
        }

        // Drawn: past the disc's edge on its diagonal is the white ring on a scooter, Voi's red on a bike.
        let voi = try XCTUnwrap(ScooterProvider.voi.uiColor.cgColor.components)
        func picture(isBike: Bool) -> UIImage {
            ScooterDotArt.image(for: ScooterDotArt.Key(
                provider: .voi, diameter: 24, state: .plain, showsInitials: false, isDark: false, isBike: isBike
            ))
        }
        let scooter = picture(isBike: false)
        let bike = picture(isBike: true)
        XCTAssertFalse(scooter === bike)
        let edge = CGPoint(x: scooter.size.width / 2 + 9.2, y: scooter.size.height / 2 + 9.2)
        let red = try pixel(of: bike, at: edge)
        XCTAssertEqual(red.red, voi[0], accuracy: 0.05)
        XCTAssertEqual(red.green, voi[1], accuracy: 0.05)
        let white = try pixel(of: scooter, at: edge)
        XCTAssertEqual(white.green, 1, accuracy: 0.05)
        XCTAssertEqual(white.blue, 1, accuracy: 0.05)
        // Its middle is the provider's colour, as a scooter's.
        let middle = try pixel(of: bike, at: CGPoint(x: bike.size.width / 2 + 7, y: bike.size.height / 2 + 7))
        XCTAssertEqual(middle.red, voi[0], accuracy: 0.05)
        XCTAssertEqual(middle.green, voi[1], accuracy: 0.05)

        // Where a bike was last seen, faded, it is a square too.
        let lastSeen = ScooterDotArt.lastSeenImage(for: .init(provider: .voi, isDark: false, isBike: true))
        XCTAssertFalse(lastSeen === ScooterDotArt.lastSeenImage(for: .init(provider: .voi, isDark: false)))
    }

    /// PubliBike's, in Zürich: pedalled, or an e-bike.
    private func bike(
        _ kind: ScooterVehicleKind,
        latitude: Double = 47.3769,
        longitude: Double = 8.5417,
        battery: Int? = nil,
        rangeMeters: Int? = nil,
        pricing: ScooterRidePricing? = nil,
        cargo: Bool = false
    ) -> Scooter {
        Scooter(
            provider: "publibike", latitude: latitude, longitude: longitude, battery: battery,
            rangeMeters: rangeMeters, vehicleID: "bike", deepLink: nil, rentalURIs: nil, distanceMeters: 0,
            pricing: pricing, kind: kind, isCargo: cargo
        )
    }
}
