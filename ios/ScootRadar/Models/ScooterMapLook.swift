import CoreLocation
import UIKit

/// What a dot on the map is: one scooter among others, the nearest of its
/// provider, or the one whose card is open.
enum ScooterDotState: Sendable {
    case plain
    case head
    case selected
}

/// How one scooter is drawn. The map's coordinator works this out for every
/// scooter and the marker draws what it is given.
struct ScooterDotLook: Equatable, Sendable {
    var state = ScooterDotState.plain
    var diameter = ScooterMapLook.plainDiameter
    /// Close up the dot is large enough to carry its provider's initials.
    var showsInitials = false
    /// The opacity: scooters far from the origin fade back.
    var strength = 1.0
    /// The nearest are drawn on top, the selected one on top of all.
    var zPriority: Float = 500
    /// Where the dot is drawn from its real place, when scooters on one spot
    /// are spread on a ring.
    var offset = CGPoint.zero

    /// How wide the dot is with its rings, which a neighbour stays clear of.
    var footprint: CGFloat {
        diameter + 2 * ScooterMapLook.ringReach(for: state)
    }
}

struct ScooterDistance: Equatable, Sendable {
    let id: String
    let provider: String
    let metres: CLLocationDistance
}

struct ScooterSpreadDot: Equatable, Sendable {
    let id: String
    /// On screen, or in any plane with the screen's scale and directions.
    let point: CGPoint
    let footprint: CGFloat
}

enum ScooterPillSide: CaseIterable, Sendable {
    case right
    case left
    case above
    case below
    case aboveRight
    case aboveLeft
    case belowRight
    case belowLeft
}

struct ScooterPillRequest: Equatable, Sendable {
    let id: String
    /// The centre of the dot the pill names.
    let anchor: CGPoint
    /// How far the dot reaches from its centre, rings included.
    let reach: CGFloat
    let width: CGFloat
    /// Taller with larger text.
    var height: CGFloat = ScooterMapLook.pillHeight
    /// The side the pill is on now. It stays there while that side is free,
    /// so a pill does not hop about as the map moves.
    var preferred: ScooterPillSide?
}

struct ScooterPillPlacement: Equatable, Sendable {
    let id: String
    let side: ScooterPillSide
    /// The pill's top left corner, from the centre of its dot.
    let origin: CGPoint
}

/// A bike station's sign as it is drawn on the map, for a touch to find.
struct ScooterTouchSign: Equatable, Sendable {
    let id: String
    let plate: CGRect
    /// At least 44 points each way: the plate, its stem and what is around them.
    let target: CGRect
}

/// The look of the map at street level: every scooter is a dot at its own
/// place, the nearest of each provider carries its name, and nothing merges.
/// What can be decided without a map is decided here.
enum ScooterMapLook {
    static let plainDiameter: CGFloat = 10
    static let pillHeight: CGFloat = 26
    /// The text drawn on the map grows with the reader's text size up to
    /// twice its own, the 200% of Larger Text: beyond that a name would
    /// cover the dots around it.
    static let largestTextScale: CGFloat = 2

    /// How much larger than at the standard size the names, walking times
    /// and counts on the map are drawn. They don't shrink below their own size.
    static func textScale(for category: UIContentSizeCategory) -> CGFloat {
        let traits = UITraitCollection(preferredContentSizeCategory: category)
        let scaled = UIFontMetrics(forTextStyle: .caption1).scaledValue(for: 12, compatibleWith: traits)
        return min(largestTextScale, max(1, scaled / 12))
    }

    /// At this scale and closer a dot is a disc with its provider's initials.
    /// Bolt and Lime are nearly the same green: close up they name themselves.
    static let closeUpMetresPerPoint = 0.5
    /// At this scale and closer a docked bike share's stations are drawn as signs, their bikes counted on them: two
    /// zoom levels further out than the close-up, as the website draws them from 16 rather than 18
    /// (src/lib/mapLights.ts, DOCKED_SHARE_ZOOM). A Citi Bike station holds up to 85 bikes on one point.
    static let dockedShareMetresPerPoint = closeUpMetresPerPoint * 4
    /// The scale at which dots have their plain sizes: a little wider than the
    /// view the map opens on around the rider.
    static let referenceMetresPerPoint = 1.07
    private static let walkingMetresPerMinute = 80.0
    /// Dots whose centres are closer than this share of their width cover each other.
    private static let overlapShare: CGFloat = 0.7

    /// Metres across one point of a map at this zoom level, as ScooterMapView reckons its level from the width it
    /// shows (log2 of 256-point tiles across the world), around this latitude.
    static func metresPerPoint(zoomLevel: Double, latitude: Double) -> Double {
        // The equator's length, which MapKit's map points divide.
        let equator = 40_075_016.686
        return equator * cos(latitude * .pi / 180) / (256 * pow(2, zoomLevel))
    }

    /// Close up, where a light has its app's initials, and bike stations are drawn as signs: about zoom 17.7 in
    /// Zürich or Paris, where the website draws them from 18 (src/lib/mapLights.ts, CLOSE_UP_ZOOM).
    static func isCloseUp(zoomLevel: Double, latitude: Double) -> Bool {
        metresPerPoint(zoomLevel: zoomLevel, latitude: latitude) <= closeUpMetresPerPoint
    }

    /// Whether a station's sign is drawn at this zoom level: a docked share's from dockedShareMetresPerPoint, the
    /// others' close up, as Lime's parking spots.
    static func drawsSign(of station: ScooterBikeStation, zoomLevel: Double, latitude: Double) -> Bool {
        metresPerPoint(zoomLevel: zoomLevel, latitude: latitude)
            <= (station.isDockedShare ? dockedShareMetresPerPoint : closeUpMetresPerPoint)
    }

    /// The app's walking estimate: 80 m a minute in a straight line, at least a minute.
    static func walkingMinutes(metres: CLLocationDistance) -> Int {
        max(1, Int(ceil(metres / walkingMetresPerMinute)))
    }

    /// The nearest scooter of each provider, nearest first. Equal distances go
    /// to the smaller id, so a refresh does not hand the name to a neighbour.
    /// Where the server counts most scooters in groups, the few it sends alone
    /// are not the nearest, so none is named, as on the web.
    static func heads(among scooters: [ScooterDistance], countedInGroups: Bool = false) -> [ScooterDistance] {
        guard !countedInGroups else { return [] }
        var nearest: [String: ScooterDistance] = [:]
        for scooter in scooters where scooter.metres.isFinite {
            if let current = nearest[scooter.provider], !isNearer(scooter, than: current) { continue }
            nearest[scooter.provider] = scooter
        }
        return nearest.values.sorted(by: isNearer)
    }

    private static func isNearer(_ first: ScooterDistance, than second: ScooterDistance) -> Bool {
        first.metres != second.metres ? first.metres < second.metres : first.id < second.id
    }

    /// 12 pt within 80 m, 10 within 240 m and 8 beyond; 10 without an origin.
    static func dotDiameter(metres: CLLocationDistance?, state: ScooterDotState) -> CGFloat {
        switch state {
        case .selected:
            return 16
        case .head:
            return 14
        case .plain:
            guard let metres else { return plainDiameter }
            return metres <= 80 ? 12 : metres <= 240 ? 10 : 8
        }
    }

    static func dotStrength(metres: CLLocationDistance?, state: ScooterDotState) -> Double {
        guard state == .plain, let metres else { return 1 }
        return max(0.42, 1 - metres / 620)
    }

    /// Dots grow as the map closes in and shrink a little as it backs away.
    static func zoomFactor(metresPerPoint: Double) -> CGFloat {
        guard metresPerPoint > 0 else { return 1 }
        return CGFloat(min(1.9, max(0.8, (referenceMetresPerPoint / metresPerPoint).squareRoot())))
    }

    static func look(
        metres: CLLocationDistance?,
        state: ScooterDotState,
        metresPerPoint: Double
    ) -> ScooterDotLook {
        var look = ScooterDotLook(state: state)
        look.strength = dotStrength(metres: metres, state: state)
        look.zPriority = zPriority(metres: metres, state: state)
        if metresPerPoint <= closeUpMetresPerPoint {
            look.showsInitials = true
            look.diameter = switch state {
            case .plain: 20
            case .head: 24
            case .selected: 26
            }
            // Faded further, the initials could not be read.
            look.strength = max(0.7, look.strength)
        } else {
            // Half points keep the number of pictures to draw small.
            let scaled = dotDiameter(metres: metres, state: state) * zoomFactor(metresPerPoint: metresPerPoint)
            look.diameter = (scaled * 2).rounded() / 2
        }
        return look
    }

    /// Plain dots keep MapKit's default and rise with their nearness; a head
    /// is above them, a selected dot above the heads and the rider above all.
    ///
    /// The nearness counts in steps of three metres. A map view keeps every
    /// depth it was ever given, in order, and at each one it has not had yet
    /// goes through them all and places all its markers again. With the exact
    /// distance that was each marker near a rider on foot at each fix, a tenth
    /// of a second in a town, and more the longer the walk (26 December 2026).
    static func zPriority(metres: CLLocationDistance?, state: ScooterDotState) -> Float {
        let nearness = metres.map { Float(((1 - min(1, max(0, $0) / 620)) * depthSteps).rounded() / depthSteps) } ?? 0
        switch state {
        case .plain: return 500 + 200 * nearness
        case .head: return 720 + 60 * nearness
        case .selected: return 900
        }
    }

    private static let depthSteps = 200.0

    /// The gap and the ring around a head or a selected dot.
    static func ringReach(for state: ScooterDotState) -> CGFloat {
        switch state {
        case .plain: 0
        case .head: 4
        case .selected: 6
        }
    }

    /// Scooters standing on one spot would be one dot. Each group of dots that
    /// cover each other goes on a small ring around its shared centre: two
    /// side by side, three in a triangle, more in a ring with the first at
    /// twelve o'clock, and beyond eight packed as the seeds of a sunflower,
    /// as on the web. The result is how far each of them moves; a dot alone
    /// is not in it. Groups are made in the order of the ids, so the same
    /// scooters get the same places whatever order they arrive in.
    static func spread(_ dots: [ScooterSpreadDot]) -> [String: CGPoint] {
        let sorted = dots.sorted { $0.id < $1.id }
        let reach = overlapShare * (sorted.map(\.footprint).max() ?? 0)
        guard sorted.count > 1, reach > 0 else { return [:] }

        // Only the dots of the neighbouring cells can be close enough.
        func cell(_ point: CGPoint) -> SpreadCell {
            SpreadCell(x: Int((point.x / reach).rounded(.down)), y: Int((point.y / reach).rounded(.down)))
        }
        var cells: [SpreadCell: [Int]] = [:]
        for (index, dot) in sorted.enumerated() {
            cells[cell(dot.point), default: []].append(index)
        }

        var isGrouped = [Bool](repeating: false, count: sorted.count)
        var offsets: [String: CGPoint] = [:]
        for (index, seed) in sorted.enumerated() where !isGrouped[index] {
            isGrouped[index] = true
            var members = [index]
            let home = cell(seed.point)
            for x in home.x - 1 ... home.x + 1 {
                for y in home.y - 1 ... home.y + 1 {
                    for other in cells[SpreadCell(x: x, y: y)] ?? [] where !isGrouped[other] {
                        let candidate = sorted[other]
                        let limit = overlapShare * (seed.footprint + candidate.footprint) / 2
                        let distance = hypot(candidate.point.x - seed.point.x, candidate.point.y - seed.point.y)
                        if distance < limit {
                            isGrouped[other] = true
                            members.append(other)
                        }
                    }
                }
            }
            guard members.count > 1 else { continue }
            members.sort()

            let count = CGFloat(members.count)
            let centre = CGPoint(
                x: members.reduce(0) { $0 + sorted[$1].point.x } / count,
                y: members.reduce(0) { $0 + sorted[$1].point.y } / count
            )
            // Neighbours are one dot and a point apart; a head or a selected
            // dot is wider by its ring, which its neighbour stays clear of.
            let widest = members.map { sorted[$0].footprint }.sorted(by: >)
            let spacing = (widest[0] + widest[1]) / 2 + 1
            let ring = members.count == 2 ? spacing / 2 : spacing / (2 * sin(.pi / count))
            for (slot, member) in members.enumerated() {
                let radius: CGFloat
                let angle: CGFloat
                if members.count == 2 {
                    radius = ring
                    angle = slot == 0 ? .pi : 0
                } else if members.count <= ringLimit {
                    radius = ring
                    angle = -.pi / 2 + 2 * .pi * CGFloat(slot) / count
                } else {
                    // A ring of so many would be wide and empty.
                    radius = 0.58 * spacing * (CGFloat(slot) + 0.5).squareRoot()
                    angle = -.pi / 2 + CGFloat(slot) * goldenAngle
                }
                let dot = sorted[member]
                offsets[dot.id] = CGPoint(
                    x: centre.x + radius * cos(angle) - dot.point.x,
                    y: centre.y + radius * sin(angle) - dot.point.y
                )
            }
        }
        return offsets
    }

    /// Up to this many share a ring.
    private static let ringLimit = 8
    private static let goldenAngle = CGFloat.pi * (3 - CGFloat(5).squareRoot())

    private struct SpreadCell: Hashable {
        let x: Int
        let y: Int
    }

    /// The dot a touch means: the one whose drawn centre is nearest, among
    /// those the touch is within reach of. Dots are far smaller than a finger.
    static func nearestDot(
        to point: CGPoint,
        among dots: [(id: String, centre: CGPoint, reach: CGFloat)]
    ) -> (id: String, distance: CGFloat)? {
        var nearest: (id: String, distance: CGFloat)?
        for dot in dots {
            let distance = hypot(dot.centre.x - point.x, dot.centre.y - point.y)
            guard distance <= dot.reach else { continue }
            if let current = nearest,
               current.distance < distance || (current.distance == distance && current.id < dot.id) {
                continue
            }
            nearest = (dot.id, distance)
        }
        return nearest
    }

    /// The bike station a touch means: the one whose plate is under it, drawn above the dots, then one whose
    /// 44 points around it are, unless the touch is on the dot of a scooter or a bike itself. Of several, the
    /// selected one's, drawn above, then the one whose plate is nearest.
    static func touchedSign(
        at point: CGPoint,
        among signs: [ScooterTouchSign],
        isOnDot: Bool,
        selectedID: String?
    ) -> String? {
        let plates = signs.filter { $0.plate.contains(point) }
        let touched = plates.isEmpty && !isOnDot ? signs.filter { $0.target.contains(point) } : plates
        if let selectedID, touched.contains(where: { $0.id == selectedID }) { return selectedID }
        return touched
            .map { (id: $0.id, distance: hypot($0.plate.midX - point.x, $0.plate.midY - point.y)) }
            .min { ($0.distance, $0.id) < ($1.distance, $1.id) }?
            .id
    }

    /// Where a pill sits on one side of its dot: its top left corner, from
    /// the centre of the dot.
    static func pillOrigin(
        _ side: ScooterPillSide,
        width: CGFloat,
        height pillHeight: CGFloat = ScooterMapLook.pillHeight,
        reach: CGFloat
    ) -> CGPoint {
        let beside = reach + 2
        let over = reach + 5
        let corner = reach - 2
        let nearCorner = reach + 1
        switch side {
        case .right: return CGPoint(x: beside, y: -pillHeight / 2)
        case .left: return CGPoint(x: -beside - width, y: -pillHeight / 2)
        case .above: return CGPoint(x: -width / 2, y: -over - pillHeight)
        case .below: return CGPoint(x: -width / 2, y: over)
        case .aboveRight: return CGPoint(x: corner, y: -nearCorner - pillHeight)
        case .aboveLeft: return CGPoint(x: -corner - width, y: -nearCorner - pillHeight)
        case .belowRight: return CGPoint(x: corner, y: nearCorner)
        case .belowLeft: return CGPoint(x: -corner - width, y: nearCorner)
        }
    }

    /// Puts each pill, in the order given, on the first of the eight sides of
    /// its dot where it covers no pill already placed, no named dot and no
    /// obstacle, and stays inside what is visible; where no side is free, on
    /// the one that covers least. Dots without a name count for a quarter:
    /// better over one of them than over a name. A pill placed early may
    /// stand in the only room a later one had, so those that cover
    /// something look once more among all the others.
    static func placePills(
        _ requests: [ScooterPillRequest],
        avoiding obstacles: [CGRect] = [],
        sparing dots: [CGRect] = [],
        inside visible: CGRect? = nil
    ) -> [ScooterPillPlacement] {
        let fixed = requests.map { request in
            CGRect(x: request.anchor.x, y: request.anchor.y, width: 0, height: 0)
                .insetBy(dx: 1 - request.reach, dy: 1 - request.reach)
        } + obstacles
        var sides: [ScooterPillSide?] = requests.map(\.preferred)
        var boxes = [CGRect?](repeating: nil, count: requests.count)

        func box(_ index: Int, _ side: ScooterPillSide) -> CGRect {
            let request = requests[index]
            let origin = pillOrigin(side, width: request.width, height: request.height, reach: request.reach)
            return CGRect(
                x: request.anchor.x + origin.x,
                y: request.anchor.y + origin.y,
                width: request.width,
                height: request.height
            ).insetBy(dx: -3, dy: -3)
        }
        func cost(_ index: Int, _ box: CGRect) -> CGFloat {
            var cost = fixed.reduce(0) { $0 + area($1.intersection(box)) }
            for (other, otherBox) in boxes.enumerated() where other != index {
                cost += otherBox.map { area($0.intersection(box)) } ?? 0
            }
            cost += dots.reduce(0) { $0 + area($1.intersection(box)) } / 4
            if let visible {
                cost += area(box) - area(visible.intersection(box))
            }
            return cost
        }
        func settle(_ index: Int) {
            var order = ScooterPillSide.allCases
            // The side it is on comes first; the others keep their order behind it.
            if let current = sides[index], let position = order.firstIndex(of: current) {
                order.insert(order.remove(at: position), at: 0)
            }
            var best: (side: ScooterPillSide, box: CGRect, cost: CGFloat)?
            var current: (side: ScooterPillSide, box: CGRect, cost: CGFloat)?
            for side in order {
                let candidate = box(index, side)
                let candidateCost = cost(index, candidate)
                if side == sides[index] {
                    current = (side, candidate, candidateCost)
                }
                if best == nil || candidateCost < best!.cost {
                    best = (side, candidate, candidateCost)
                }
                if candidateCost <= 0 { break }
            }
            // Among sides that all cover something, a name does not hop for
            // a small gain while the map moves under it.
            if let current, let found = best, found.cost > 0, current.cost - found.cost < area(current.box) / 10 {
                best = current
            }
            sides[index] = best!.side
            boxes[index] = best!.box
        }

        for index in requests.indices {
            settle(index)
        }
        for _ in 0 ..< 2 {
            var moved = false
            for index in requests.indices {
                guard let side = sides[index], let place = boxes[index], cost(index, place) > 0 else { continue }
                settle(index)
                moved = moved || sides[index] != side
            }
            if !moved { break }
        }

        return requests.indices.map { index in
            let request = requests[index]
            let side = sides[index]!
            return ScooterPillPlacement(
                id: request.id,
                side: side,
                origin: pillOrigin(side, width: request.width, height: request.height, reach: request.reach)
            )
        }
    }

    /// Whether a pill shows enough of itself: at least two thirds inside
    /// what is visible and clear of what floats over the map.
    /// With larger text, `whole`: a large name cut by an edge loses whole
    /// letters, so it shows entirely or not at all.
    static func pillCanBeRead(
        _ frame: CGRect,
        inside visible: CGRect,
        under chrome: [CGRect],
        whole: Bool = false
    ) -> Bool {
        let hidden = area(frame) - area(visible.intersection(frame)) +
            chrome.reduce(0) { $0 + area($1.intersection(visible).intersection(frame)) }
        return whole ? hidden < 1 : hidden * 3 <= area(frame)
    }

    /// The names to leave out of those placed, the first of them counting
    /// most: one cut by the edge of the map or by what floats over it, and
    /// one lying on a name that stays. Where there is no room, a name less
    /// is better than two that cannot be read. With larger text, `whole`:
    /// nothing may cover a name at all. The `selected` scooter's shows whole
    /// or not at all at every size: with a card open, Near me covered about a
    /// quarter of the selected "Hopp" on a 360 dp Android phone, and the rule
    /// is the iPhone's too (Android f731f378, 14 November 2026).
    static func unreadablePills(
        _ pills: [(id: String, frame: CGRect)],
        inside visible: CGRect,
        under chrome: [CGRect],
        whole: Bool = false,
        selected: String? = nil
    ) -> Set<String> {
        var unreadable: Set<String> = []
        var shown: [CGRect] = []
        for pill in pills {
            let covered = shown.reduce(0) { $0 + area($1.intersection(pill.frame)) }
            let clear = whole ? covered < 1 : covered * 10 <= area(pill.frame)
            if pillCanBeRead(pill.frame, inside: visible, under: chrome, whole: whole || pill.id == selected), clear {
                shown.append(pill.frame)
            } else {
                unreadable.insert(pill.id)
            }
        }
        return unreadable
    }

    private static func area(_ rect: CGRect) -> CGFloat {
        rect.isNull || rect.isEmpty ? 0 : rect.width * rect.height
    }

    // MARK: Colours

    /// The lab's ground under the dots, for the ring that parts a dot from its neighbours.
    static let darkGround = UIColor(red: 0.043, green: 0.055, blue: 0.078, alpha: 1)
    static let selectionRing = UIColor(red: 0.039, green: 0.518, blue: 1, alpha: 1)
    private static let nearBlackInk = UIColor(red: 0.063, green: 0.075, blue: 0.102, alpha: 1)
    private static let nearBlackOnDark = UIColor(red: 0.949, green: 0.949, blue: 0.969, alpha: 1)

    /// The provider's colour. The near black of Bird, Swing, JOLT and Check, and of any brand the live
    /// catalog brings later, cannot be seen on a dark map or on a satellite picture: there it is drawn
    /// almost white.
    static func dotColor(_ provider: ScooterProvider?, isDark: Bool) -> UIColor {
        guard let provider else { return .systemGray }
        return provider.isNearBlack && isDark ? nearBlackOnDark : provider.uiColor
    }

    /// Whether a dot can't be told from the ground it is drawn on. On its own chosen chip in the dock, near black
    /// by day and almost white by night, that is the dot of Bird, Swing, JOLT, Check and the other near-black
    /// brands, 1.0 to 1.3 to 1 in both: a thin ring keeps it there, as on the website.
    static func isLost(_ dot: UIColor, on ground: UIColor) -> Bool {
        contrastRatio(between: dot, and: ground) < 1.5
    }

    /// How much of its glow the provider's marker keeps on a dark map. The almost white of the near-black
    /// brands is twice as bright as the brightest of the others' colours: at full strength the glows of Check's
    /// groups in Rotterdam ran into one white haze over the map.
    static func glowShare(_ provider: ScooterProvider?, isDark: Bool) -> CGFloat {
        provider?.isNearBlack == true && isDark ? 0.35 : 1
    }

    /// The colour of what is written on the provider's colour: the initials
    /// on a dot or on the card's tile, and the name on a filled pill.
    static func ink(on provider: ScooterProvider?, isDark: Bool) -> UIColor {
        ink(on: dotColor(provider, isDark: isDark))
    }

    /// White or near black, whichever reads better on the ground: at least
    /// 4.5 to 1 on every provider's colour, where white alone fell to 2.1 on
    /// Lime's green.
    static func ink(on ground: UIColor) -> UIColor {
        contrastRatio(between: .white, and: ground) >= contrastRatio(between: nearBlackInk, and: ground)
            ? .white
            : nearBlackInk
    }

    static func contrastRatio(between first: UIColor, and second: UIColor) -> Double {
        let firstLuminance = relativeLuminance(of: first)
        let secondLuminance = relativeLuminance(of: second)
        return (max(firstLuminance, secondLuminance) + 0.05) /
            (min(firstLuminance, secondLuminance) + 0.05)
    }

    private static func relativeLuminance(of color: UIColor) -> Double {
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0
        if !color.getRed(&red, green: &green, blue: &blue, alpha: &alpha) {
            var white: CGFloat = 0
            guard color.getWhite(&white, alpha: &alpha) else { return 0 }
            (red, green, blue) = (white, white, white)
        }

        func linearized(_ component: CGFloat) -> Double {
            let value = Double(component)
            return value <= 0.04045
                ? value / 12.92
                : pow((value + 0.055) / 1.055, 2.4)
        }

        return 0.2126 * linearized(red) + 0.7152 * linearized(green) + 0.0722 * linearized(blue)
    }
}

extension ScooterProvider {
    /// The name where there is little room, on a pill beside a dot or in the
    /// dock's lead: "PubliBike", not "PubliBike / Velospot".
    var briefName: String {
        name.components(separatedBy: " / ").first ?? name
    }
}

/// The head of the dock while the rider or the searched place is on the map:
/// the nearest scooter the map shows.
struct ScooterDockLead: Equatable, Sendable {
    let scooter: Scooter
    let metres: CLLocationDistance
    /// The vehicles shown, whose words the lead says: "to the nearest bike", "Nearest vehicle: …".
    var kinds: ScooterVehicleChoice = .scooters

    /// The nearest of the scooters in view, the ones the count and the chips
    /// are of: one just off the map may be nearer, but the dock speaks of
    /// what it shows. None while the place walked from is off the map, nor
    /// while scooters are counted in groups; the dock then counts them.
    static func nearest(
        of scooters: [Scooter],
        from origin: GeoPoint?,
        in viewport: GeoBounds,
        grouped: Bool,
        kinds: ScooterVehicleChoice = .scooters
    ) -> ScooterDockLead? {
        guard let origin, !grouped, viewport.contains(origin) else { return nil }
        var nearest: ScooterDockLead?
        for scooter in scooters where viewport.contains(latitude: scooter.latitude, longitude: scooter.longitude) {
            let metres = scooter.distance(from: origin)
            guard metres.isFinite else { continue }
            if let current = nearest,
               current.metres < metres || (current.metres == metres && current.scooter.id < scooter.id) {
                continue
            }
            nearest = ScooterDockLead(scooter: scooter, metres: metres, kinds: kinds)
        }
        return nearest
    }

    var minutes: Int { ScooterMapLook.walkingMinutes(metres: metres) }
    var distance: String { distance(locale: ScooterLanguage.current.locale) }
    var providerName: String { scooter.providerInfo?.name ?? ScooterProvider.name(ofUnknown: scooter.provider) }
    var briefProviderName: String { scooter.providerInfo?.briefName ?? ScooterProvider.name(ofUnknown: scooter.provider) }

    /// "Voi, 1 min on foot".
    var detail: String {
        String(format: String(localized: "%1$@, %2$lld min on foot"), briefProviderName, Int64(minutes))
    }

    var accessibilityLabel: String { accessibilityLabel(locale: ScooterLanguage.current.locale) }

    /// Under the distance: "to the nearest scooter", "to the nearest bike", "to the nearest vehicle".
    var nearestText: String {
        kinds.words(
            scooters: String(localized: "to the nearest scooter"),
            bikes: String(localized: "to the nearest bike"),
            vehicles: String(localized: "to the nearest vehicle")
        )
    }

    /// "62 m" where the region measures in metres, "200 ft" where it measures in miles.
    func distance(locale: Locale) -> String { Scooter.formattedLength(meters: metres, locale: locale) }

    func accessibilityLabel(locale: Locale) -> String {
        String(
            format: kinds.words(
                scooters: String(localized: "Nearest scooter: %1$@, %2$@ away, %3$lld min on foot"),
                bikes: String(localized: "Nearest bike: %1$@, %2$@ away, %3$lld min on foot"),
                vehicles: String(localized: "Nearest vehicle: %1$@, %2$@ away, %3$lld min on foot")
            ),
            providerName,
            distance(locale: locale),
            Int64(minutes)
        )
    }
}

/// One of the three figures of the scooter card: "1 min" over "on foot".
struct ScooterCardFigure: Equatable, Identifiable, Sendable {
    enum Kind: Sendable {
        case walk
        case distance
        case price
        case battery
        case range
        /// A bike with no motor, where a battery would be: a bicycle over "Pedal bike".
        case pedal
        /// A bike station's card (ScooterBikeStation.figures): its bikes to rent, how many of them are electric,
        /// how many are cargo bikes, its places to return one, or that a virtual one has no dock.
        case bikes
        case electric
        case cargo
        case docks
        case noDock
    }

    let kind: Kind
    let value: String
    let unit: String?
    let label: String

    var id: Kind { kind }
}

/// What the scooter card says under its name: up to three figures, the facts
/// the figures leave out, and how the price is made up.
struct ScooterCardContent: Equatable, Sendable {
    /// "E-bike" or "Bike" beside the app's name, "Cargo e-bike" or "Cargo bike" for a cargo bike; nil for a scooter.
    let kindTag: String?
    let figures: [ScooterCardFigure]
    /// "80% battery, 50 km range": what is known and not among the figures.
    let facts: String?
    /// "CHF 1.00 to unlock, then CHF 0.42 a minute", and "+ tax" where tax is added. With no price known, that it is in
    /// the operator's app, or nil for a brand without an app.
    let note: String?
    /// "Night ban in Oslo: you can rent it from 05:00", while the ban holds.
    let curfew: String?

    /// With an origin the figures are the walk, the distance and the price of
    /// a ride; without a price the battery takes its cell, or else the range.
    /// Without an origin they are what is known of battery, range and price.
    /// Lengths are written as the locale's region measures them. A bike's are
    /// those its feed reports: its range is never reckoned from its battery,
    /// nor its price from the scooters' (docs/bikes-beta.md). One pedalled
    /// that reports no battery says "Pedal bike" where the battery would be;
    /// an e-bike that reports none says nothing there. Night bans are rules
    /// for scooters: a bike's card says none.
    init(
        scooter: Scooter,
        metres: CLLocationDistance?,
        placeTitle: String? = nil,
        quote: RidePriceQuote?,
        curfew: RentalCurfew.Active? = nil,
        locale: Locale = ScooterLanguage.current.locale
    ) {
        kindTag = scooter.kindTag
        self.curfew = (scooter.isBike ? nil : curfew).map { curfew in
            String(
                format: String(localized: "Night ban in %1$@: you can rent it from %2$@"),
                curfew.city,
                ScooterDockStatus.clockTime(curfew.until, in: curfew.timeZone)
            )
        }
        let providerName = scooter.providerInfo?.name ?? ScooterProvider.name(ofUnknown: scooter.provider)
        let price = quote.map { quote in
            ScooterCardFigure(
                kind: .price,
                value: RidePriceFormatter.amount(minorUnits: quote.totalMinorUnits, currency: quote.currency),
                unit: nil,
                label: String(
                    format: String(localized: "%1$@, %2$lld min"),
                    quote.currency.uppercased(),
                    Int64(quote.durationMinutes)
                )
            )
        }
        let battery = scooter.battery.map { battery in
            ScooterCardFigure(kind: .battery, value: "\(battery)", unit: "%", label: String(localized: "battery"))
        } ?? (scooter.kind == .bike
            ? ScooterCardFigure(kind: .pedal, value: "", unit: nil, label: String(localized: "Pedal bike"))
            : nil)
        let range = scooter.rangeMeters.map { range in
            let parts = Scooter.lengthParts(meters: Double(range), locale: locale)
            return ScooterCardFigure(kind: .range, value: parts.value, unit: parts.unit, label: String(localized: "range"))
        }

        var figures: [ScooterCardFigure] = []
        if let metres, metres.isFinite {
            let parts = Scooter.lengthParts(meters: metres, locale: locale)
            figures = [
                ScooterCardFigure(
                    kind: .walk,
                    value: "\(ScooterMapLook.walkingMinutes(metres: metres))",
                    unit: String(localized: "min"),
                    label: placeTitle.map { String(format: String(localized: "from %@"), $0.isolated) }
                        ?? String(localized: "on foot")
                ),
                ScooterCardFigure(kind: .distance, value: parts.value, unit: parts.unit, label: String(localized: "away"))
            ]
            if let third = price ?? battery ?? range {
                figures.append(third)
            }
        } else {
            figures = [battery, range, price].compactMap { $0 }
        }
        self.figures = figures

        let shown = Set(figures.map(\.kind))
        let leftBattery = shown.contains(.battery) ? nil : scooter.battery
        let leftRange = shown.contains(.range)
            ? nil
            : scooter.rangeMeters.map { Scooter.formattedLength(meters: Double($0), locale: locale) }
        let known: String? = switch (leftBattery, leftRange) {
        case let (battery?, range?):
            String(format: String(localized: "%1$lld%% battery, %2$@ range"), Int64(battery), range)
        case let (battery?, nil):
            String(format: String(localized: "%lld%% battery"), Int64(battery))
        case let (nil, range?):
            String(format: String(localized: "%@ range"), range)
        case (nil, nil):
            nil
        }
        // A bike pedalled whose cell the price took says so under its name.
        let pedal = battery?.kind == .pedal && !shown.contains(.pedal) ? battery?.label : nil
        let facts = [pedal, known].compactMap { $0 }
        self.facts = facts.isEmpty ? nil : facts.joined(separator: " · ")

        guard let pricing = scooter.pricing else {
            note = scooter.operatorSite == nil
                ? String(format: String(localized: "Price shown in the %@ app"), providerName)
                : nil
            return
        }
        let minute = RidePriceFormatter.string(minorUnits: pricing.minuteFeeMinorUnits, currency: pricing.currency)
        // Where the operator gives a range a minute, its lowest, "from".
        let tariff = pricing.listed(pricing.taxed(pricing.unlockFeeMinorUnits > 0
            ? String(
                format: pricing.minuteFeeFrom
                    ? String(localized: "%1$@ to unlock, then from %2$@ a minute")
                    : String(localized: "%1$@ to unlock, then %2$@ a minute"),
                RidePriceFormatter.string(minorUnits: pricing.unlockFeeMinorUnits, currency: pricing.currency),
                minute
            )
            : String(
                format: pricing.minuteFeeFrom
                    ? String(localized: "No unlock fee, from %@ a minute")
                    : String(localized: "No unlock fee, %@ a minute"),
                minute
            )))
        note = quote?.passApplied == true
            ? String(format: String(localized: "%1$@ · %2$@"), tariff, String(localized: "Pass applied"))
            : tariff
    }
}
