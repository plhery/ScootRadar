import MapKit
import SwiftUI
import UIKit

/// Whether the map shows a scale while it zooms: where lengths are written in
/// miles, so a rider can judge feet and miles on the map as Apple Maps lets
/// them. Metric regions, and kilometres chosen in Settings, keep the map as it
/// was. MapKit draws its scale in the iPhone's own units, which no app can
/// choose: where the iPhone measures in metres, miles chosen in Settings show
/// no scale rather than one in metres.
enum ScooterMapScalePolicy {
    static func showsScale(locale: Locale, iPhone: Locale = .current) -> Bool {
        locale.measurementSystem != .metric && iPhone.measurementSystem != .metric
    }
}

enum ScooterMapCameraPolicy {
    /// The tilt the map opens with, in degrees, so that the buildings stand up
    /// a little. It is the least MapKit keeps: under 20° it lays the map flat
    /// again at the first zoom, the rider's or the app's own.
    static let openingPitch: CGFloat = 20
    /// A map without a size cannot take a region: it lost the opening view of
    /// Switzerland and started out empty. This stands in until the first layout.
    static let openingFrame = CGRect(x: 0, y: 0, width: 390, height: 844)

    @MainActor
    static func applyOpeningPitch(to mapView: MKMapView) {
        let camera = mapView.camera
        camera.pitch = openingPitch
        mapView.setCamera(camera, animated: false)
    }

    /// Moves the map and keeps the tilt and the turn it has. Beside a panel the
    /// region's centre goes to the middle of the part of the map left `visible`
    /// beside it. Up and down it stays the middle of the whole map, as a region
    /// always was on a phone, where nothing covers the sides.
    @MainActor
    static func setRegionPreservingPerspective(
        _ region: MKCoordinateRegion,
        on mapView: MKMapView,
        animated: Bool,
        visible: CGRect? = nil
    ) {
        let startingCamera = mapView.camera.copy() as! MKMapCamera
        let pitch = startingCamera.pitch
        let heading = startingCamera.heading
        let beside = aside(visible, in: mapView.bounds)

        guard pitch > 0 || heading != 0 || beside != nil else {
            mapView.setRegion(region, animated: animated)
            return
        }

        // iOS folds and turns the screen inside an animation, and a move made
        // again for it was measured in it: there MapKit took a point on the
        // tilted map back to another place than it does outside one, and the
        // rider landed 1.5 to 3.4 pt from where locating leaves it. The move
        // is measured outside any animation, and only made in it.
        var targetCamera = startingCamera
        UIView.performWithoutAnimation {
            mapView.setRegion(region, animated: false)
            targetCamera = mapView.camera.copy() as! MKMapCamera
            targetCamera.pitch = pitch
            targetCamera.heading = heading
            if let beside {
                // Where the centre goes is measured on the map as the camera will show it.
                mapView.setCamera(targetCamera, animated: false)
                targetCamera = targetCamera.copy() as! MKMapCamera
                targetCamera.centerCoordinate = center(showing: region.center, on: mapView, visible: beside)
            }

            if animated {
                mapView.setCamera(startingCamera, animated: false)
            }
        }
        mapView.setCamera(targetCamera, animated: animated)
    }

    /// The centre that shows a point in the middle of the part of the map left
    /// visible by what covers it, at the current zoom. The search bar, the
    /// locate button and above all the dock cover the map, and in a large
    /// window a panel down one side: centred on the point itself, a scooter
    /// can end up behind its own card. `marginsMoved` says that the map's
    /// margins were moved past a panel or a fold.
    @MainActor
    static func center(
        showing coordinate: CLLocationCoordinate2D,
        on mapView: MKMapView,
        visible: CGRect,
        marginsMoved: Bool = false
    ) -> CLLocationCoordinate2D {
        let bounds = mapView.bounds
        let top = max(bounds.minY, visible.minY)
        let bottom = min(bounds.maxY, visible.maxY)
        let leading = max(bounds.minX, visible.minX)
        let trailing = min(bounds.maxX, visible.maxX)
        // MapKit shows the centre in the middle of the map's layout margins,
        // which a panel or a fold moves past it: then the offset is measured
        // from where the centre is shown, not from the middle of the map.
        let middle = marginsMoved || trailing - leading < bounds.width
            ? mapView.convert(mapView.centerCoordinate, toPointTo: mapView)
            : CGPoint(x: bounds.midX, y: bounds.midY)
        // With hardly anything left to show it in, the plain centre is as good.
        let offsetY = bottom - top >= 44 ? middle.y - (top + bottom) / 2 : 0
        let offsetX = trailing - leading >= 44 ? middle.x - (leading + trailing) / 2 : 0
        guard abs(offsetX) >= 1 || abs(offsetY) >= 1 else { return coordinate }
        let point = mapView.convert(coordinate, toPointTo: mapView)
        return mapView.convert(CGPoint(x: point.x + offsetX, y: point.y + offsetY), toCoordinateFrom: mapView)
    }

    /// What a region is centred in beside a panel or a fold: as wide as the
    /// part of the map left `visible`, as tall as the map. None where nothing
    /// covers a side, and the region keeps to the middle of the map's margins.
    static func aside(_ visible: CGRect?, in bounds: CGRect) -> CGRect? {
        guard let visible else { return nil }
        let beside = CGRect(x: visible.minX, y: bounds.minY, width: visible.width, height: bounds.height)
        return abs(beside.intersection(bounds).midX - bounds.midX) >= 1 ? beside : nil
    }

    /// Where a move to a place shows it, so where a step in or out keeps
    /// what is shown: beside a panel or a fold, the middle of the part of the
    /// map left `visible` across and of the whole map up and down; elsewhere
    /// where MapKit shows the centre, the middle of the map's margins.
    @MainActor
    static func focus(on mapView: MKMapView, visible: CGRect) -> CGPoint {
        let shown = mapView.convert(mapView.centerCoordinate, toPointTo: mapView)
        guard let beside = aside(visible, in: mapView.bounds) else { return shown }
        let across = beside.intersection(mapView.bounds)
        return CGPoint(x: across.width >= 44 ? across.midX : shown.x, y: mapView.bounds.midY)
    }

    /// The part of a map of `bounds` left visible between what covers its
    /// `top` and its `bottom`, and beside `panel`, the panel down one side of
    /// a large window. The panel counts as tall as the map, as far down as a
    /// card in it may grow. On a phone nothing covers the sides.
    static func visibleRect(in bounds: CGRect, top: CGFloat, bottom: CGFloat, beside panel: CGRect?) -> CGRect {
        let band = CGRect(x: bounds.minX, y: top, width: bounds.width, height: bottom - top)
        guard let panel, !panel.isNull, !panel.isEmpty else { return band }
        let minX = panel.midX < bounds.midX ? min(max(panel.maxX, bounds.minX), bounds.maxX) : bounds.minX
        let maxX = panel.midX < bounds.midX ? bounds.maxX : max(min(panel.minX, bounds.maxX), bounds.minX)
        return CGRect(x: minX, y: band.minY, width: maxX - minX, height: band.height)
    }

    /// Where the map shows what it centres beside the fold of a partly open
    /// iPhone Duo.
    enum FoldSide: Equatable {
        /// Above a fold across the map, standing like a laptop: the upright
        /// half, with the search bar, the notices and the dock on the flat one.
        case above
        /// Left or right of a fold down the map, open like a book: the half
        /// away from the panel, or the trailing one without a panel.
        case left
        case right
    }

    static func side(of fold: CGRect, panel: CGRect?, rightToLeft: Bool) -> FoldSide {
        if ScooterFold.isAcross(fold) { return .above }
        if let panel, !panel.isNull, !panel.isEmpty { return panel.midX < fold.midX ? .right : .left }
        return rightToLeft ? .left : .right
    }

    /// The part of `visible` on the `side` of a `fold` where the map shows.
    /// What covers the map on the other side covers none of it: above a fold
    /// across the map, the search bar lying under it with the dock doesn't,
    /// and the map shows from the top of its safe area, `safeTop`, down to
    /// the fold. With hardly any room left the fold is let be, as it is when
    /// it lies past an edge of the map.
    static func visibleRect(_ visible: CGRect, safeTop: CGFloat, beside fold: CGRect, on side: FoldSide) -> CGRect {
        let rect: CGRect
        switch side {
        case .above:
            let top = visible.minY < fold.minY ? visible.minY : safeTop
            rect = CGRect(x: visible.minX, y: top, width: visible.width, height: min(visible.maxY, fold.minY) - top)
        case .right:
            let minX = max(visible.minX, fold.maxX)
            rect = CGRect(x: minX, y: visible.minY, width: visible.maxX - minX, height: visible.height)
        case .left:
            let maxX = min(visible.maxX, fold.minX)
            rect = CGRect(x: visible.minX, y: visible.minY, width: maxX - visible.minX, height: visible.height)
        }
        // A side that ends before it starts, past an edge of the map, leaves no room either: CGRect's width and
        // height are a rect's absolute size, so the check reads its size as it was made.
        return rect.size.width >= 44 && rect.size.height >= 44 ? rect : visible
    }

    /// The camera's distance `steps` in, or out when negative: each step
    /// halves or doubles it, as a double tap or a tap with two fingers does.
    static func distance(_ distance: CLLocationDistance, zoomedBy steps: Int) -> CLLocationDistance {
        distance / pow(2, Double(steps))
    }

    /// The widest phone. Its spans were chosen on phones.
    static let phoneWidth: CGFloat = 440

    /// How much more ground than asked a map `length` points across shows, so
    /// that a span chosen on a phone looks there as it does on a phone instead
    /// of closer in: locating shows the same streets, larger windows more of
    /// them around. 1 up to the widest phone, so phones are as they were.
    static func spanScale(across length: CGFloat) -> Double {
        max(1, Double(length / phoneWidth))
    }
}

#if DEBUG
/// A camera to open the map on, for screenshots, in DEBUG builds only:
/// `-ScreenshotCamera "lat,lng,distance,pitch,heading"` is the point looked at,
/// the camera's distance from it in metres, its tilt and the direction it
/// faces in degrees, and `-ScreenshotTerrain realistic` draws the ground in 3D,
/// with Apple's models of landmarks where it has them. A located rider leaves
/// the map where the camera put it.
enum ScooterScreenshotCamera {
    static func fromLaunchArguments(_ defaults: UserDefaults = .standard) -> MKMapCamera? {
        guard let values = defaults.string(forKey: "ScreenshotCamera")?
            .split(separator: ",")
            .compactMap({ Double($0.trimmingCharacters(in: .whitespaces)) }),
            values.count == 5 else { return nil }
        return MKMapCamera(
            lookingAtCenter: CLLocationCoordinate2D(latitude: values[0], longitude: values[1]),
            fromDistance: values[2],
            pitch: values[3],
            heading: values[4]
        )
    }

    static func drawsTerrain(_ defaults: UserDefaults = .standard) -> Bool {
        defaults.string(forKey: "ScreenshotTerrain") == "realistic"
    }
}

/// A walk of the camera to measure the map's smoothness by, in DEBUG builds only: `-MapTour <seconds>` waits that
/// long after launch, then pans, zooms and turns the map as a hand would, three times over, and logs how many frames
/// came late ("MapTour" lines; ios/README.md, "Smoothness").
@MainActor
final class ScooterMapTour: NSObject {
    private static var current: ScooterMapTour?
    private weak var mapView: MKMapView?
    private var last: CFTimeInterval = 0
    private var phase = "pan"
    private var frames = 0
    private var late = 0
    private var missed: [String: Int] = [:]
    private var worst: CFTimeInterval = 0

    static func start(on mapView: MKMapView, defaults: UserDefaults = .standard) {
        let delay = defaults.double(forKey: "MapTour")
        guard delay > 0 else { return }
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(delay))
            let tour = ScooterMapTour()
            tour.mapView = mapView
            current = tour
            await tour.run()
            current = nil
        }
    }

    private func run() async {
        guard let mapView else { return }
        let home = mapView.camera.copy() as! MKMapCamera
        NSLog("MapTour start: %d annotations, distance %.0f m", mapView.annotations.count, home.centerCoordinateDistance)
        let link = CADisplayLink(target: self, selector: #selector(tick(_:)))
        link.add(to: .main, forMode: .common)
        for _ in 0 ..< 3 {
            let east = mapView.convert(
                CGPoint(x: mapView.bounds.midX + mapView.bounds.width * 0.7, y: mapView.bounds.midY),
                toCoordinateFrom: mapView
            )
            let panned = home.copy() as! MKMapCamera
            panned.centerCoordinate = east
            let closer = home.copy() as! MKMapCamera
            closer.centerCoordinateDistance = home.centerCoordinateDistance / 2.5
            let turned = home.copy() as! MKMapCamera
            turned.heading = home.heading + 70
            for (phase, camera) in [("pan", panned), ("zoom", closer), ("turn", turned)] {
                self.phase = phase
                await move(mapView, to: camera)
                await move(mapView, to: home)
            }
        }
        link.invalidate()
        NSLog(
            "MapTour done: %d frames, %d late, %d missed (pan %d, zoom %d, turn %d), worst %.1f ms; %d annotations",
            frames, late, missed.values.reduce(0, +), missed["pan"] ?? 0, missed["zoom"] ?? 0, missed["turn"] ?? 0,
            worst * 1000, mapView.annotations.count
        )
    }

    private func move(_ mapView: MKMapView, to camera: MKMapCamera) async {
        UIView.animate(withDuration: 1.6, delay: 0, options: [.curveEaseInOut, .allowUserInteraction]) {
            mapView.camera = camera
        }
        try? await Task.sleep(for: .seconds(2.4))
    }

    @objc private func tick(_ link: CADisplayLink) {
        defer { last = link.timestamp }
        guard last > 0 else { return }
        let period = link.duration > 0 ? link.duration : 1.0 / 60
        let gap = link.timestamp - last
        frames += 1
        worst = max(worst, gap)
        guard gap > period * 1.5 else { return }
        late += 1
        missed[phase, default: 0] += Int((gap / period).rounded()) - 1
    }
}
#endif

struct ScooterMapView: UIViewRepresentable {
    let scooters: [Scooter]
    let scooterRevision: Int
    let clusters: [ScooterCluster]
    let clusterRevision: Int
    let usesServerClusters: Bool
    let mapStyle: AppleMapStyle
    let showsUserLocation: Bool
    let focusRequest: MapFocusRequest?
    /// A step in or out asked from the keyboard.
    var zoomRequest: MapZoomRequest? = nil
    let destination: MapDestination?
    let selectedScooterID: String?
    var interactionExclusionFrame: CGRect = .null
    /// Where the locate button and the dock under it begin, in window
    /// coordinates; the map from there down is covered.
    var bottomChromeTop: CGFloat? = nil
    /// The locate button and the dock, in window coordinates. The names of
    /// the scooters keep clear of them.
    var bottomChromeFrames: [CGRect] = []
    /// The panel down the leading side of a large window, in window
    /// coordinates. The map shows a scooter beside it, keeps names and taps
    /// off it, and moves Apple's logo and Legal link out from under it.
    var panelFrame: CGRect = .null
    /// The fold of a partly open iPhone Duo, in window coordinates. The map
    /// shows a scooter above it, or on the far side of it from the panel,
    /// and keeps names, the compass and Apple's logo off it.
    var foldFrame: CGRect = .null
    /// The region, the zoom asked of the server and the zoom as drawn.
    let onRegionChange: (MKCoordinateRegion, Int, Double) -> Void
    /// A hand began to move the map (Coordinator.isMovedByHand).
    var onMovedByHand: () -> Void = {}
    let onSelectionChange: (String?) -> Void
    /// The way the rider faces. Read by the map as it changes rather than handed in: the compass turns it many times a
    /// second, and read in the screen's body each turn updated the whole screen and the whole map (Coordinator.watchHeading).
    var userHeading: () -> ScooterUserHeading? = { nil }
    var showsMapCompass = true
    var parking: [ScooterParking] = []
    var selectedParkingID: String? = nil
    var onParkingSelectionChange: (String?) -> Void = { _ in }
    /// The bike stations drawn as signs (ScooterMapModel.mapStations), the one whose card is open, and the walk to
    /// it in minutes for the name beside its sign.
    var stations: [ScooterBikeStation] = []
    var selectedStationID: String? = nil
    var onStationSelectionChange: (String?) -> Void = { _ in }
    var stationWalkMinutes: Int? = nil
    /// Where distances are counted from: the rider or the searched place,
    /// while it is on the map or near it. Without it every dot looks the same.
    var origin: GeoPoint? = nil
    /// The names on the map and what VoiceOver reads of it are written in it.
    var language = ScooterLanguage.current
    /// The units the distances on the map are written in, and whether it shows a scale.
    var units = ScooterUnits.current
    /// The vehicles shown, Scooters, Bikes or Both, whose words VoiceOver reads of a group: "40 bikes".
    var vehicles = ScooterVehicleChoice.scooters
    /// The walking route to the selected scooter or bay, while one is shown.
    var walkTrail: WalkTrail? = nil
    /// A walk is under way: the selected scooter or bay stays selected and
    /// on its own whatever the zoom, and a tap on the empty map keeps it.
    var isWalking = false
    /// What is left of the route, for the time on the selected scooter's name.
    var walkRemainingMetres: CLLocationDistance? = nil
    /// The operators' zones, under everything else drawn on the map, while they are turned on.
    var zones: [ScooterZone] = []
    var zonesRevision = 0
    /// Where scooters were last seen: drawn faded under the other markers and never selected. A tap on
    /// one that lands on no other marker says whose it is and when it was seen; a group lets taps through.
    var lastSeenScooters: [Scooter] = []
    var lastSeenClusters: [ScooterCluster] = []
    var lastSeenRevision = 0
    /// Of each app among them: when its were seen, and whether new positions are on their way, which
    /// they breathe for.
    var lastSeenStatuses: [ScooterProvider: ScooterLastSeenStatus] = [:]
    /// Counts the times brands were learned while the map shows (ScooterMapModel.brandsRevision).
    var brandsRevision = 0

    func makeCoordinator() -> Coordinator {
        Coordinator(parent: self)
    }

    func makeUIView(context: Context) -> MKMapView {
        let mapView = SafeAreaReportingMapView(frame: ScooterMapCameraPolicy.openingFrame)
        mapView.delegate = context.coordinator
        mapView.safeAreaDidChange = { [weak coordinator = context.coordinator] mapView in
            coordinator?.safeAreaDidChange(on: mapView)
        }
        context.coordinator.applyMapStyle(mapStyle, to: mapView)
        mapView.showsUserLocation = false
        mapView.showsCompass = false
        // The scale MapKit places itself would sit under the search bar; see updateScale(on:).
        mapView.showsScale = false
        mapView.isPitchEnabled = true
        mapView.register(
            ScooterUserLocationView.self,
            forAnnotationViewWithReuseIdentifier: ScooterUserLocationView.reuseIdentifier
        )
        mapView.register(
            ScooterAnnotationView.self,
            forAnnotationViewWithReuseIdentifier: ScooterAnnotationView.reuseIdentifier
        )
        mapView.register(
            ScooterClusterAnnotationView.self,
            forAnnotationViewWithReuseIdentifier: ScooterClusterAnnotationView.reuseIdentifier
        )
        mapView.register(
            ScooterClusterAnnotationView.self,
            forAnnotationViewWithReuseIdentifier: ScooterServerClusterAnnotation.reuseIdentifier
        )
        mapView.register(
            MKMarkerAnnotationView.self,
            forAnnotationViewWithReuseIdentifier: SearchedAddressAnnotation.reuseIdentifier
        )
        mapView.register(MKMarkerAnnotationView.self,
            forAnnotationViewWithReuseIdentifier: ScooterParkingAnnotation.reuseIdentifier)
        mapView.register(ScooterStationSignView.self,
            forAnnotationViewWithReuseIdentifier: ScooterStationSignView.reuseIdentifier)
        mapView.register(
            ScooterLastSeenView.self,
            forAnnotationViewWithReuseIdentifier: ScooterLastSeenAnnotation.reuseIdentifier
        )
        // MapKit can defer didSelect while resolving dense, overlapping annotations.
        // Publish direct scooter taps immediately and keep the delegate as a fallback.
        let scooterTapRecognizer = UITapGestureRecognizer(
            target: context.coordinator,
            action: #selector(Coordinator.handleMapTap(_:))
        )
        scooterTapRecognizer.cancelsTouchesInView = false
        scooterTapRecognizer.delegate = context.coordinator
        mapView.addGestureRecognizer(scooterTapRecognizer)
        mapView.setRegion(ScooterMapModel.initialRegion, animated: false)
        ScooterMapCameraPolicy.applyOpeningPitch(to: mapView)
        #if DEBUG
        if let camera = ScooterScreenshotCamera.fromLaunchArguments() {
            mapView.setCamera(camera, animated: false)
        }
        ScooterMapTour.start(on: mapView)
        #endif
        context.coordinator.installCompass(on: mapView)
        context.coordinator.updateScale(on: mapView)
        // The dots and the names are drawn for one appearance and one text size.
        mapView.registerForTraitChanges([UITraitUserInterfaceStyle.self, UITraitPreferredContentSizeCategory.self]) {
            [coordinator = context.coordinator] (mapView: MKMapView, _) in
            coordinator.updateLook(on: mapView)
            coordinator.updateStationLooks(on: mapView)
            coordinator.updateTrailLook(on: mapView)
            coordinator.applyZones(on: mapView)
        }
        return mapView
    }

    func updateUIView(_ mapView: MKMapView, context: Context) {
        context.coordinator.parent = self
        context.coordinator.updates += 1
        context.coordinator.applyMapStyle(mapStyle, to: mapView)
        if mapView.showsUserLocation != showsUserLocation {
            mapView.showsUserLocation = showsUserLocation
        }
        context.coordinator.updateClusteringMode(on: mapView)
        context.coordinator.redrawForBrands(on: mapView)
        context.coordinator.reconcile(scooters, revision: scooterRevision, on: mapView)
        context.coordinator.reconcile(clusters, revision: clusterRevision, on: mapView)
        context.coordinator.reconcileLastSeen(
            lastSeenScooters, lastSeenClusters, revision: lastSeenRevision, statuses: lastSeenStatuses, on: mapView
        )
        context.coordinator.reconcileParking(parking, on: mapView)
        context.coordinator.reconcileStations(stations, on: mapView)
        context.coordinator.applyDestination(destination, on: mapView)
        context.coordinator.applySelection(selectedScooterID, on: mapView)
        context.coordinator.applyParkingSelection(selectedParkingID, on: mapView)
        context.coordinator.applyStationSelection(selectedStationID, on: mapView)
        context.coordinator.applyWalking(on: mapView)
        // The margins first: a move is measured with the margins it is shown
        // with, and a change of them doesn't stop a move begun in this update.
        context.coordinator.updateMargins(on: mapView)
        context.coordinator.applyFocus(focusRequest, on: mapView)
        context.coordinator.applyZoom(zoomRequest, on: mapView)
        context.coordinator.keepSelectionClearOfPanel(on: mapView)
        context.coordinator.applyTrail(walkTrail, on: mapView)
        context.coordinator.applyZones(on: mapView)
        context.coordinator.updateUserHeading(on: mapView, animated: true)
        context.coordinator.watchHeading(on: mapView)
        context.coordinator.updateScale(on: mapView)
        context.coordinator.updateCompass(on: mapView)
        context.coordinator.updateLook(on: mapView)
        context.coordinator.updateStationLooks(on: mapView)
        // The dock may have grown over a name.
        context.coordinator.movePills(on: mapView)
    }

    final class Coordinator: NSObject, MKMapViewDelegate, UIGestureRecognizerDelegate {
        var parent: ScooterMapView
        private var annotationsByID: [String: ScooterMapAnnotation] = [:]
        private var clusterAnnotationsByID: [String: ScooterServerClusterAnnotation] = [:]
        private var parkingAnnotationsByID: [String: ScooterParkingAnnotation] = [:]
        private var reconciledParking: [ScooterParking] = []
        private var stationAnnotationsByID: [String: ScooterStationAnnotation] = [:]
        private var reconciledStations: [ScooterBikeStation] = []
        private var lastSeenAnnotationsByID: [String: ScooterLastSeenAnnotation] = [:]
        private var reconciledLastSeenRevision: Int?
        private var reconciledLastSeenStatuses: [ScooterProvider: ScooterLastSeenStatus] = [:]
        /// The tip of the faded scooter last tapped, and the id of its marker while it is shown.
        private(set) var fadedTipView: ScooterLastSeenTipView?
        private(set) var fadedTipID: String?
        private(set) var lastFocusToken: Int?
        /// How many times SwiftUI has updated the map, and how many times the
        /// map has come to rest somewhere new. A screen at rest adds to neither.
        fileprivate(set) var updates = 0
        private(set) var regionChanges = 0
        private var lastZoomToken: Int?
        private var appliedSelectionID: String?
        private var appliedParkingID: String?
        private var appliedStationID: String?
        private var reconciledScooterRevision: Int?
        private var reconciledClusterRevision: Int?
        private var reconciledBrandsRevision = 0
        private var clusteringEnabled: Bool?
        private var appliedDestination: MapDestination?
        private var destinationAnnotation: SearchedAddressAnnotation?
        private var directTapSelectionID: String?
        private var suppressMapKitSelectionUntil: TimeInterval = 0
        private var suppressAllMapKitSelectionsUntil: TimeInterval = 0
        private var compassButton: MKCompassButton?
        private var compassTopConstraint: NSLayoutConstraint?
        private var scaleView: MKScaleView?
        private var scaleTopConstraint: NSLayoutConstraint?
        /// The scale's leading edge: at the map's safe area, or beside a panel.
        private var scaleBesideSafeArea: NSLayoutConstraint?
        private var scaleBesidePanel: NSLayoutConstraint?
        /// The map's layout margins before a panel or a fold moved them.
        private var restingMargins: NSDirectionalEdgeInsets?
        /// The margins set beside the panel or the fold, as they were set.
        private var movedMargins: NSDirectionalEdgeInsets?
        /// The place last asked for, from its move until the person moves the
        /// map or chooses something else to show, or another place is asked
        /// for. Once made, the move is done for the margins it was made with:
        /// only the leading margin moving, with the panel or a fold down the
        /// map, or the map taking another size or safe area, as the screen
        /// turns, takes the map on to the place again, measured as it now is.
        private var focusUnderWay: FocusUnderWay?
        /// The move made again for the map's new size, while it waits for
        /// MapKit to have scaled its camera to it.
        private var moveForNewSizeWaiting: Task<Void, Never>?
        /// How many moves to a place asked for were made, first moves and
        /// moves made again: tests hold it to one for each place and a few
        /// more for the panel moving, which no loop could keep to.
        private(set) var movesToPlaces = 0
        /// A selection just made, until when it is brought out from under a panel.
        private var watchedSelection: (key: String, until: TimeInterval)?
        private var appliedMapStyle: AppleMapStyle?
        private var appliedLook: LookInputs?
        /// The scooters that carry their name, in the order the names are placed.
        private var namedIDs: [String] = []
        private var pillSides: [String: ScooterPillSide] = [:]
        /// The dots without a name around each named one, from its centre.
        private var pillNeighbours: [String: [CGRect]] = [:]
        /// The dots light up once, the first time they appear.
        private var lightUpEnds: TimeInterval?
        /// Whether a change of the heading is awaited (watchHeading).
        private var watchesHeading = false
        private let trail = WalkTrailOverlay()
        private let zoneLayer = ScooterZoneLayer()
        /// The scooter walked to, which MapKit never gathers into a cluster.
        private var heldScooterID: String?
        /// A route waits for the camera to fit it before it draws itself.
        private var pendingReveal: (revision: Int, since: TimeInterval)?
        private var revealFallback: Task<Void, Never>?

        static let mapKitTapResolutionGracePeriod: TimeInterval = 1
        /// The dots are sized again when the scale of the map has changed by this much.
        private static let scaleStep = 0.04

        /// Everything the look of the dots depends on.
        private struct LookInputs: Equatable {
            let revision: Int?
            /// The names beside the lights are those of the brands known.
            let brandsRevision: Int
            let origin: GeoPoint?
            let selectedID: String?
            /// Along the route to the selected scooter, while one is shown.
            let walkMinutes: Int?
            let isDark: Bool
            let isStreetLevel: Bool
            let usesServerClusters: Bool
            let scaleStep: Int
            let headingStep: Int
            let language: ScooterLanguage
            let units: ScooterUnits
            let vehicles: ScooterVehicleChoice
            /// The names grow with the reader's text size.
            let textScale: CGFloat
        }

        init(parent: ScooterMapView) {
            self.parent = parent
        }

        func installCompass(on mapView: MKMapView) {
            let compass = MKCompassButton(mapView: mapView)
            compass.translatesAutoresizingMaskIntoConstraints = false
            compass.accessibilityIdentifier = "map-north-compass"
            mapView.addSubview(compass)
            let top = compass.topAnchor.constraint(equalTo: mapView.topAnchor)
            NSLayoutConstraint.activate([
                top,
                compass.trailingAnchor.constraint(equalTo: mapView.safeAreaLayoutGuide.trailingAnchor, constant: -16),
                compass.widthAnchor.constraint(equalToConstant: 44),
                compass.heightAnchor.constraint(equalToConstant: 44)
            ])
            compassButton = compass
            compassTopConstraint = top
            updateCompass(on: mapView)
        }

        /// A scale while the map zooms, where lengths are written in miles, as
        /// Apple Maps shows one, opposite the compass under the search bar. It
        /// comes and goes as miles or kilometres are chosen in Settings.
        func updateScale(on mapView: MKMapView) {
            let shows = ScooterMapScalePolicy.showsScale(
                locale: ScooterWriting(language: parent.language, units: parent.units).locale
            )
            guard shows != (scaleView != nil) else { return }
            guard shows else {
                scaleView?.removeFromSuperview()
                scaleView = nil
                scaleTopConstraint = nil
                scaleBesideSafeArea = nil
                scaleBesidePanel = nil
                return
            }
            let scale = MKScaleView(mapView: mapView)
            scale.translatesAutoresizingMaskIntoConstraints = false
            scale.scaleVisibility = .adaptive
            scale.legendAlignment = .leading
            scale.accessibilityIdentifier = "map-scale"
            mapView.addSubview(scale)
            let top = scale.topAnchor.constraint(equalTo: mapView.topAnchor)
            let leading = scale.leadingAnchor.constraint(equalTo: mapView.safeAreaLayoutGuide.leadingAnchor, constant: 16)
            NSLayoutConstraint.activate([top, leading])
            scaleView = scale
            scaleTopConstraint = top
            scaleBesideSafeArea = leading
            scaleBesidePanel = scale.leadingAnchor.constraint(equalTo: mapView.layoutMarginsGuide.leadingAnchor)
            updateCompass(on: mapView)
        }

        func updateCompass(on mapView: MKMapView) {
            let searchFrame = parent.interactionExclusionFrame
            let panel = panel(in: mapView)
            let top: CGFloat
            let search = searchFrame.isNull || searchFrame.isEmpty ? nil : mapView.convert(searchFrame, from: nil)
            if let panel {
                // Beside a panel, level with its top, the compass on the far
                // side of the map and the scale next to the panel.
                top = panel.minY
            } else if let fold = fold(in: mapView), ScooterFold.isAcross(fold),
                      search.map({ $0.minY >= fold.minY }) ?? true {
                // Above a fold across the map, with the search bar on the flat
                // half under it: at the top of the upright half.
                top = mapView.safeAreaInsets.top + 12
            } else if search == nil {
                top = mapView.safeAreaInsets.top + 80
            } else {
                top = mapView.convert(
                    CGPoint(x: searchFrame.midX, y: searchFrame.maxY),
                    from: nil
                ).y + 12
            }
            if let scaleView {
                scaleTopConstraint?.constant = top
                let besidePanel = panel != nil
                if besidePanel != (scaleBesidePanel?.isActive == true) {
                    // The one in place goes first, so that the two never pull at once.
                    (besidePanel ? scaleBesideSafeArea : scaleBesidePanel)?.isActive = false
                    (besidePanel ? scaleBesidePanel : scaleBesideSafeArea)?.isActive = true
                }
                mapView.bringSubviewToFront(scaleView)
            }
            guard let compassButton else { return }
            compassButton.compassVisibility = parent.showsMapCompass ? .adaptive : .hidden
            compassTopConstraint?.constant = top
            mapView.bringSubviewToFront(compassButton)
        }

        static func isCompassView(_ view: UIView?) -> Bool {
            var candidate = view
            while let current = candidate {
                if current is MKCompassButton { return true }
                candidate = current.superview
            }
            return false
        }

        func applyMapStyle(_ style: AppleMapStyle, to mapView: MKMapView) {
            guard style != appliedMapStyle else { return }
            appliedMapStyle = style
            let configuration = style.configuration
            #if DEBUG
            if ScooterScreenshotCamera.drawsTerrain() { configuration.elevationStyle = .realistic }
            #endif
            mapView.preferredConfiguration = configuration
        }

        func reconcile(_ scooters: [Scooter], revision: Int, on mapView: MKMapView) {
            guard revision != reconciledScooterRevision else { return }
            reconciledScooterRevision = revision

            let incomingIDs = Set(scooters.map(\.id))
            let removedAnnotations = annotationsByID.compactMap { id, annotation in
                incomingIDs.contains(id) ? nil : annotation
            }

            if !removedAnnotations.isEmpty {
                mapView.removeAnnotations(removedAnnotations)
                for annotation in removedAnnotations {
                    annotationsByID.removeValue(forKey: annotation.scooter.id)
                }
            }

            var additions: [ScooterMapAnnotation] = []
            for scooter in scooters {
                if let annotation = annotationsByID[scooter.id] {
                    if annotation.update(with: scooter),
                       let view = mapView.view(for: annotation) as? ScooterAnnotationView {
                        view.refreshAppearance()
                    }
                } else {
                    let annotation = ScooterMapAnnotation(scooter: scooter)
                    annotationsByID[scooter.id] = annotation
                    additions.append(annotation)
                }
            }

            if !additions.isEmpty {
                mapView.addAnnotations(additions)
            }
        }

        /// Brands were learned: their markers stand where they stood, for the same vehicles, and take their colours.
        /// The lights' names, the faded markers and the stations' signs follow in the same update.
        func redrawForBrands(on mapView: MKMapView) {
            guard parent.brandsRevision != reconciledBrandsRevision else { return }
            reconciledBrandsRevision = parent.brandsRevision
            reconciledLastSeenRevision = nil
            for annotation in mapView.annotations {
                switch mapView.view(for: annotation) {
                case let view as ScooterAnnotationView:
                    view.refreshAppearance()
                case let view as ScooterClusterAnnotationView:
                    view.refreshAppearance()
                case let view as MKMarkerAnnotationView:
                    if let parking = annotation as? ScooterParkingAnnotation { Self.style(view, as: parking.parking) }
                default:
                    break
                }
            }
        }

        func reconcileParking(_ locations: [ScooterParking], on mapView: MKMapView) {
            guard locations != reconciledParking else { return }
            reconciledParking = locations
            let incoming = Dictionary(locations.map { ($0.id, $0) }, uniquingKeysWith: { _, latest in latest })
            let removed = parkingAnnotationsByID.values.filter { incoming[$0.parking.id] != $0.parking }
            if removed.contains(where: { $0.parking.id == appliedParkingID }) {
                // A bay that is still selected is selected again once it is back on the map.
                appliedParkingID = nil
            }
            // Even empty, either call has MapKit look over what is visible at once.
            if !removed.isEmpty { mapView.removeAnnotations(removed) }
            for annotation in removed { parkingAnnotationsByID.removeValue(forKey: annotation.parking.id) }
            let added = locations.filter { parkingAnnotationsByID[$0.id] == nil }.map(ScooterParkingAnnotation.init)
            for annotation in added { parkingAnnotationsByID[annotation.parking.id] = annotation }
            if !added.isEmpty { mapView.addAnnotations(added) }
        }

        /// A station whose bikes changed keeps its marker, redrawn; one that moved is drawn again where it is.
        func reconcileStations(_ stations: [ScooterBikeStation], on mapView: MKMapView) {
            guard stations != reconciledStations else { return }
            reconciledStations = stations
            let incoming = Dictionary(stations.map { ($0.id, $0) }, uniquingKeysWith: { _, latest in latest })
            let removed = stationAnnotationsByID.values.filter { annotation in
                guard let station = incoming[annotation.station.id] else { return true }
                return station.latitude != annotation.station.latitude || station.longitude != annotation.station.longitude
            }
            if removed.contains(where: { $0.station.id == appliedStationID }) {
                // A station that is still selected is selected again once it is back on the map.
                appliedStationID = nil
            }
            if !removed.isEmpty { mapView.removeAnnotations(removed) }
            for annotation in removed { stationAnnotationsByID.removeValue(forKey: annotation.station.id) }
            for (id, annotation) in stationAnnotationsByID {
                if let station = incoming[id], station != annotation.station { annotation.station = station }
            }
            let added = stations.filter { stationAnnotationsByID[$0.id] == nil }.map(ScooterStationAnnotation.init)
            for annotation in added { stationAnnotationsByID[annotation.station.id] = annotation }
            if !added.isEmpty { mapView.addAnnotations(added) }
        }

        func reconcile(_ clusters: [ScooterCluster], revision: Int, on mapView: MKMapView) {
            guard revision != reconciledClusterRevision else { return }
            reconciledClusterRevision = revision

            let incomingIDs = Set(clusters.map(\.id))
            let removedAnnotations = clusterAnnotationsByID.compactMap { id, annotation in
                incomingIDs.contains(id) ? nil : annotation
            }
            if !removedAnnotations.isEmpty {
                mapView.removeAnnotations(removedAnnotations)
                for annotation in removedAnnotations {
                    clusterAnnotationsByID.removeValue(forKey: annotation.cluster.id)
                }
            }

            var additions: [ScooterServerClusterAnnotation] = []
            for cluster in clusters {
                if let annotation = clusterAnnotationsByID[cluster.id] {
                    if annotation.update(with: cluster),
                       let view = mapView.view(for: annotation) as? ScooterClusterAnnotationView {
                        view.refreshAppearance()
                    }
                } else {
                    let annotation = ScooterServerClusterAnnotation(cluster: cluster)
                    clusterAnnotationsByID[cluster.id] = annotation
                    additions.append(annotation)
                }
            }

            if !additions.isEmpty {
                mapView.addAnnotations(additions)
            }
        }

        /// The faded markers, one for each scooter and group, moved or drawn
        /// again in place when they change, or when what is known of their apps does.
        func reconcileLastSeen(
            _ scooters: [Scooter],
            _ clusters: [ScooterCluster],
            revision: Int,
            statuses: [ScooterProvider: ScooterLastSeenStatus] = [:],
            on mapView: MKMapView
        ) {
            guard revision != reconciledLastSeenRevision || statuses != reconciledLastSeenStatuses else { return }
            reconciledLastSeenRevision = revision
            reconciledLastSeenStatuses = statuses

            var incoming: [String: (coordinate: CLLocationCoordinate2D, mark: ScooterLastSeenAnnotation.Mark)] = [:]
            incoming.reserveCapacity(scooters.count + clusters.count)
            for scooter in scooters {
                let provider = scooter.providerInfo
                incoming["v:\(scooter.id)"] = (
                    scooter.coordinate,
                    .scooter(provider, status: provider.flatMap { statuses[$0] }, isBike: scooter.isBike)
                )
            }
            for cluster in clusters {
                incoming["c:\(cluster.id)"] = (cluster.coordinate, .group(of: cluster, statuses: statuses))
            }

            let removedAnnotations = lastSeenAnnotationsByID.compactMap { id, annotation in
                incoming[id] == nil ? annotation : nil
            }
            if !removedAnnotations.isEmpty {
                mapView.removeAnnotations(removedAnnotations)
                for annotation in removedAnnotations {
                    lastSeenAnnotationsByID.removeValue(forKey: annotation.id)
                }
            }

            var additions: [ScooterLastSeenAnnotation] = []
            for (id, entry) in incoming {
                if let annotation = lastSeenAnnotationsByID[id] {
                    if annotation.update(coordinate: entry.coordinate, mark: entry.mark),
                       let view = mapView.view(for: annotation) as? ScooterLastSeenView {
                        view.refreshAppearance()
                    }
                } else {
                    let annotation = ScooterLastSeenAnnotation(id: id, coordinate: entry.coordinate, mark: entry.mark)
                    lastSeenAnnotationsByID[id] = annotation
                    additions.append(annotation)
                }
            }

            if !additions.isEmpty {
                mapView.addAnnotations(additions)
            }

            // The tip of one that has gone goes with it; that of one still there says what is now known.
            if let fadedTipID {
                if let annotation = lastSeenAnnotationsByID[fadedTipID] {
                    showFadedTip(for: annotation, on: mapView)
                } else {
                    hideFadedTip()
                }
            }
        }

        // MARK: Faded scooters' tips

        /// A faded scooter tapped: whose it is, when it was seen, and that it may have moved since, in a
        /// small tip above it. It has nothing to rent: the scooter's own dot, once it is found again, has.
        func showFadedTip(for annotation: ScooterLastSeenAnnotation, on mapView: MKMapView) {
            guard case let .scooter(provider?, status?, _) = annotation.mark else {
                hideFadedTip()
                return
            }
            let tip = ScooterLastSeenTip(provider: provider, status: status)
            let view = fadedTipView ?? ScooterLastSeenTipView()
            fadedTipView = view
            if view.superview !== mapView { mapView.addSubview(view) }
            let isNew = fadedTipID != annotation.id || view.isHidden || view.tip != tip
            fadedTipID = annotation.id
            view.show(
                tip,
                isDark: isDark(mapView),
                textScale: ScooterMapLook.textScale(for: mapView.traitCollection.preferredContentSizeCategory)
            )
            view.isHidden = false
            placeFadedTip(view, at: mapView.convert(annotation.coordinate, toPointTo: mapView), on: mapView)
            // It is not one of the map's buttons: VoiceOver says it as it opens.
            if isNew, UIAccessibility.isVoiceOverRunning {
                UIAccessibility.post(notification: .announcement, argument: "\(tip.title). \(tip.body)")
            }
        }

        func hideFadedTip() {
            fadedTipView?.isHidden = true
            fadedTipID = nil
        }

        /// Above the dot, or under it where the chrome at the top of the map would cover it, and within
        /// the map's edges.
        private func placeFadedTip(_ view: ScooterLastSeenTipView, at point: CGPoint, on mapView: MKMapView) {
            let size = view.bounds.size
            let margin = ScooterLastSeenTipView.margin
            let reach = ScooterDotArt.lastSeenDiameter / 2 + ScooterLastSeenTipView.gap
            var top = mapView.safeAreaInsets.top
            let chrome = parent.interactionExclusionFrame
            if !chrome.isNull, !chrome.isEmpty {
                let frame = mapView.convert(chrome, from: nil)
                if frame.midY < mapView.bounds.midY { top = max(top, frame.maxY) }
            }
            let above = point.y - reach - size.height
            let x = min(max(point.x - size.width / 2, margin), max(margin, mapView.bounds.width - size.width - margin))
            let y = above < top + margin ? point.y + reach : above
            view.frame = CGRect(origin: CGPoint(x: x.rounded(), y: y.rounded()), size: size)
        }

        /// The faded scooter a tap means, where no other marker is: the nearest of their dots within reach.
        private func fadedAnnotation(at point: CGPoint, on mapView: MKMapView) -> ScooterLastSeenAnnotation? {
            var dots: [(id: String, centre: CGPoint, reach: CGFloat)] = []
            for annotation in lastSeenAnnotationsByID.values {
                guard case .scooter = annotation.mark else { continue }
                dots.append((annotation.id, mapView.convert(annotation.coordinate, toPointTo: mapView), Self.tapReach))
            }
            return ScooterMapLook.nearestDot(to: point, among: dots).flatMap { lastSeenAnnotationsByID[$0.id] }
        }

        func applySelection(_ selectedID: String?, on mapView: MKMapView) {
            guard selectedID != appliedSelectionID else { return }
            appliedSelectionID = selectedID

            let animated = !UIAccessibility.isReduceMotionEnabled
            for annotation in mapView.selectedAnnotations where annotation is ScooterMapAnnotation {
                mapView.deselectAnnotation(annotation, animated: animated)
            }

            if let selectedID, let annotation = annotationsByID[selectedID] {
                mapView.selectAnnotation(annotation, animated: animated)
            }
            updateLook(on: mapView)
        }

        func applyParkingSelection(_ selectedID: String?, on mapView: MKMapView) {
            guard selectedID != appliedParkingID else { return }
            appliedParkingID = selectedID

            let animated = !UIAccessibility.isReduceMotionEnabled
            for case let annotation as ScooterParkingAnnotation in mapView.selectedAnnotations
            where annotation.parking.id != selectedID {
                mapView.deselectAnnotation(annotation, animated: animated)
            }

            if let selectedID, let annotation = parkingAnnotationsByID[selectedID] {
                mapView.selectAnnotation(annotation, animated: animated)
            }
        }

        func applyStationSelection(_ selectedID: String?, on mapView: MKMapView) {
            guard selectedID != appliedStationID else { return }
            appliedStationID = selectedID

            let animated = !UIAccessibility.isReduceMotionEnabled
            for case let annotation as ScooterStationAnnotation in mapView.selectedAnnotations
            where annotation.station.id != selectedID {
                mapView.deselectAnnotation(annotation, animated: animated)
            }

            if let selectedID, let annotation = stationAnnotationsByID[selectedID] {
                mapView.selectAnnotation(annotation, animated: animated)
            }
            updateStationLooks(on: mapView)
        }

        /// Each sign as its station is now: its bikes, whether its card is open, with the name and the walk beside
        /// it then, by day or by night; and what VoiceOver reads of it.
        func updateStationLooks(on mapView: MKMapView) {
            guard !stationAnnotationsByID.isEmpty else { return }
            let isDark = isDark(mapView)
            let textScale = ScooterMapLook.textScale(for: mapView.traitCollection.preferredContentSizeCategory)
            for annotation in stationAnnotationsByID.values {
                guard let view = mapView.view(for: annotation) as? ScooterStationSignView else { continue }
                style(view, for: annotation.station, isDark: isDark, textScale: textScale)
            }
        }

        private func style(_ view: ScooterStationSignView, for station: ScooterBikeStation, isDark: Bool, textScale: CGFloat) {
            let isSelected = station.id == appliedStationID
            let pill = isSelected ? ScooterNamePillView.Content(
                provider: station.providerInfo,
                name: station.signName ?? station.providerInfo?.briefName ?? station.providerName,
                time: parent.stationWalkMinutes.map { String(format: String(localized: "%lld min"), Int64($0)) },
                isFilled: true,
                isDark: isDark,
                textScale: textScale,
                isBike: true
            ) : nil
            view.show(ScooterStationSignView.Look(station: station, isSelected: isSelected, isDark: isDark, pill: pill))
            Self.describe(view, as: station, isSelected: isSelected)
        }

        func applyFocus(_ request: MapFocusRequest?, on mapView: MKMapView) {
            guard let request, request.token != lastFocusToken else { return }
            // A map without a size drops the region it is given, so the request
            // waits for the layout; the first region change then applies it.
            guard mapView.bounds.width > 0, mapView.bounds.height > 0 else { return }
            lastFocusToken = request.token
            focusUnderWay = FocusUnderWay(request: request, margins: margins(of: mapView))
            move(to: request, on: mapView)
        }

        /// The margins as last set, or as the map has them, without the safe
        /// area UIKit adds to them.
        private func margins(of mapView: MKMapView) -> NSDirectionalEdgeInsets {
            movedMargins ?? restingMargins ?? Self.withoutSafeArea(mapView.directionalLayoutMargins, of: mapView)
        }

        /// A step in or out from the keyboard: the camera comes closer or goes
        /// further, keeps its tilt and its turn, and what is shown where a move
        /// to a place shows it stays there. The camera looks at another point
        /// than that beside a panel: zoomed around it, the rider just located
        /// slid away from the middle. Up and down that is the middle of the
        /// whole map, where locating leaves it, not of the part under the
        /// status bar.
        func applyZoom(_ request: MapZoomRequest?, on mapView: MKMapView) {
            guard let request, request.token != lastZoomToken else { return }
            lastZoomToken = request.token
            guard mapView.bounds.width > 0, mapView.bounds.height > 0 else { return }
            // A step from the keyboard moves the map as the person's hand does.
            focusUnderWay = nil
            let middle = ScooterMapCameraPolicy.focus(on: mapView, visible: visibleRect(of: mapView))
            let kept = mapView.convert(middle, toCoordinateFrom: mapView)
            let starting = mapView.camera.copy() as! MKMapCamera
            var target = starting.copy() as! MKMapCamera
            target.centerCoordinateDistance = ScooterMapCameraPolicy.distance(
                starting.centerCoordinateDistance,
                zoomedBy: request.steps
            )
            // Where the middle goes is measured on the map as the camera will show it.
            mapView.setCamera(target, animated: false)
            let shown = mapView.convert(kept, toPointTo: mapView)
            let lookedAt = mapView.convert(target.centerCoordinate, toPointTo: mapView)
            target = target.copy() as! MKMapCamera
            target.centerCoordinate = mapView.convert(
                CGPoint(x: lookedAt.x + shown.x - middle.x, y: lookedAt.y + shown.y - middle.y),
                toCoordinateFrom: mapView
            )
            let animated = !UIAccessibility.isReduceMotionEnabled
            if animated {
                mapView.setCamera(starting, animated: false)
            }
            mapView.setCamera(target, animated: animated)
        }

        /// Moves the map to show the place asked for in the middle of the part
        /// of it left in view.
        private func move(to request: MapFocusRequest, on mapView: MKMapView) {
            movesToPlaces += 1
            focusUnderWay?.size = mapView.bounds.size
            focusUnderWay?.safeArea = mapView.safeAreaInsets
            let visible = visibleRect(of: mapView)
            guard !request.keepsZoom else {
                // A fold makes this move again inside its animation, where
                // MapKit took a point on the tilted map back to another place
                // once the camera had been set in it (see
                // setRegionPreservingPerspective). Nothing sets it here first,
                // and on the Duo both measured the same, but the centre is
                // measured outside any animation all the same, and only the
                // move is made in it.
                var centre = mapView.centerCoordinate
                UIView.performWithoutAnimation {
                    centre = ScooterMapCameraPolicy.center(
                        showing: request.point.coordinate,
                        on: mapView,
                        visible: visible,
                        marginsMoved: movedMargins != nil
                    )
                }
                mapView.setCenter(centre, animated: !UIAccessibility.isReduceMotionEnabled)
                return
            }
            // A span fits the map's shorter side.
            let scale = ScooterMapCameraPolicy.spanScale(across: min(mapView.bounds.width, mapView.bounds.height))
            let region = MKCoordinateRegion(
                center: request.point.coordinate,
                latitudinalMeters: request.latitudinalMeters * scale,
                longitudinalMeters: request.longitudinalMeters * scale
            )
            ScooterMapCameraPolicy.setRegionPreservingPerspective(
                region,
                on: mapView,
                animated: !UIAccessibility.isReduceMotionEnabled,
                visible: visible
            )
        }

        /// The part of the map between the search bar and the locate button
        /// with the dock under it, and beside the panel of a large window,
        /// unless `besidePanel` is false. Beside the fold of a partly open
        /// iPhone Duo, only the part on the side where the map shows.
        private func visibleRect(of mapView: MKMapView, besidePanel: Bool = true) -> CGRect {
            let topFrame = parent.interactionExclusionFrame
            let top = topFrame.isNull || topFrame.isEmpty
                ? mapView.safeAreaInsets.top
                : mapView.convert(CGPoint(x: topFrame.midX, y: topFrame.maxY), from: nil).y
            let bottom = parent.bottomChromeTop
                .map { mapView.convert(CGPoint(x: 0, y: $0), from: nil).y } ?? mapView.bounds.maxY
            let visible = ScooterMapCameraPolicy.visibleRect(
                in: mapView.bounds,
                top: top,
                bottom: bottom,
                beside: besidePanel ? panel(in: mapView) : nil
            )
            guard let fold = fold(in: mapView) else { return visible }
            return ScooterMapCameraPolicy.visibleRect(
                visible,
                safeTop: mapView.safeAreaInsets.top,
                beside: fold,
                on: foldSide(fold, on: mapView)
            )
        }

        /// The panel of a large window, in the map's own coordinates.
        private func panel(in mapView: MKMapView) -> CGRect? {
            let frame = parent.panelFrame
            guard !frame.isNull, !frame.isEmpty else { return nil }
            return mapView.convert(frame, from: nil)
        }

        /// The fold of a partly open iPhone Duo, in the map's own coordinates.
        private func fold(in mapView: MKMapView) -> CGRect? {
            let frame = parent.foldFrame
            guard !frame.isNull, !frame.isEmpty else { return nil }
            let fold = mapView.convert(frame, from: nil)
            return fold.intersects(mapView.bounds) ? fold : nil
        }

        private func foldSide(_ fold: CGRect, on mapView: MKMapView) -> ScooterMapCameraPolicy.FoldSide {
            ScooterMapCameraPolicy.side(
                of: fold,
                panel: panel(in: mapView),
                rightToLeft: mapView.effectiveUserInterfaceLayoutDirection == .rightToLeft
            )
        }

        /// Between the panel or the fold and Apple's logo, and the scale, beside it.
        private static let panelGap: CGFloat = 16

        /// A move to a place asked for, made on a map with a size, with what
        /// it was measured with.
        private struct FocusUnderWay {
            let request: MapFocusRequest
            /// The margins, without the safe area, the move was last made with.
            var margins: NSDirectionalEdgeInsets
            /// The map's size and safe area the move was last made at.
            var size: CGSize = .zero
            var safeArea: UIEdgeInsets = .zero
            /// How many times it was made again since.
            var madeAgain = 0
        }

        /// The most times a move is made again: each is a real change of the
        /// leading margin, or of the map's size or safe area, which a move of
        /// the camera doesn't change, and a panel, a fold, a turn of the screen
        /// and larger text are about all that changes them. Past this the move
        /// is over, whatever else might keep moving them.
        private static let mostMovesAgain = 6

        /// Apple's logo and the Legal link sit inside the map's layout margins:
        /// beside a panel the leading margin reaches past it, so that they stay
        /// in view. Beside the fold of a partly open iPhone Duo the margin on
        /// its far side from the map reaches past it too: the bottom one above
        /// a fold across the map, so that the map centres what it shows in the
        /// upright half, a side one beside a fold down it. Without either the
        /// margins are left as they were.
        ///
        /// UIKit reads a view's margins back with its safe area added to the
        /// margins set, so the margins are compared with those last set, and
        /// the resting ones are taken without the safe area. Compared with
        /// what is read back, they never matched beside a panel once the map
        /// had a safe area: the map was set again and re-centred at every
        /// update, which stopped every move of the camera where it began, and
        /// locating left the rider off the screen.
        func updateMargins(on mapView: MKMapView) {
            let panel = panel(in: mapView)
            let fold = fold(in: mapView)
            guard panel != nil || fold != nil else {
                if let restingMargins {
                    setMargins(restingMargins, on: mapView)
                    self.restingMargins = nil
                    movedMargins = nil
                }
                return
            }
            let resting = restingMargins ?? Self.withoutSafeArea(mapView.directionalLayoutMargins, of: mapView)
            restingMargins = resting
            // Measured from the map's safe area, as its margins are, on the
            // left and the right as they show.
            let bounds = mapView.bounds
            let safe = mapView.safeAreaInsets
            let isRightToLeft = mapView.effectiveUserInterfaceLayoutDirection == .rightToLeft
            var left = isRightToLeft ? resting.trailing : resting.leading
            var right = isRightToLeft ? resting.leading : resting.trailing
            var bottom = resting.bottom
            if let panel {
                if isRightToLeft {
                    right = max(right, bounds.maxX - safe.right - panel.minX + Self.panelGap)
                } else {
                    left = max(left, panel.maxX - bounds.minX - safe.left + Self.panelGap)
                }
            }
            if let fold {
                switch foldSide(fold, on: mapView) {
                case .above: bottom = max(bottom, bounds.maxY - safe.bottom - fold.minY + Self.panelGap)
                case .right: left = max(left, fold.maxX - bounds.minX - safe.left + Self.panelGap)
                case .left: right = max(right, bounds.maxX - safe.right - fold.minX + Self.panelGap)
                }
            }
            let margins = NSDirectionalEdgeInsets(
                top: resting.top,
                leading: isRightToLeft ? right : left,
                bottom: bottom,
                trailing: isRightToLeft ? left : right
            )
            // A frame converted between views may differ in its last digits
            // from one update to the next: that is no move of the panel or
            // the fold.
            if let movedMargins, Self.nearlyEqual(margins, movedMargins, within: 0.5) { return }
            movedMargins = margins
            setMargins(margins, on: mapView)
        }

        private static func nearlyEqual(
            _ some: NSDirectionalEdgeInsets,
            _ other: NSDirectionalEdgeInsets,
            within tolerance: CGFloat
        ) -> Bool {
            abs(some.top - other.top) < tolerance && abs(some.leading - other.leading) < tolerance
                && abs(some.bottom - other.bottom) < tolerance && abs(some.trailing - other.trailing) < tolerance
        }

        /// Margins as read back from the map, without the safe area UIKit adds to them.
        private static func withoutSafeArea(
            _ margins: NSDirectionalEdgeInsets,
            of mapView: MKMapView
        ) -> NSDirectionalEdgeInsets {
            let safe = mapView.safeAreaInsets
            let isRightToLeft = mapView.effectiveUserInterfaceLayoutDirection == .rightToLeft
            return NSDirectionalEdgeInsets(
                top: max(0, margins.top - safe.top),
                leading: max(0, margins.leading - (isRightToLeft ? safe.right : safe.left)),
                bottom: max(0, margins.bottom - safe.bottom),
                trailing: max(0, margins.trailing - (isRightToLeft ? safe.left : safe.right))
            )
        }

        /// MapKit shows the map's centre in the middle of its margins, and
        /// leaves the map where it is when they change: what was in the middle
        /// of the part left in view, the rider's place after locating, goes to
        /// the middle of the part left in view now, as a panel comes or goes.
        ///
        /// A move to a place asked for may still be under way: the rider's
        /// first fix can come before the panel has its place. Until the person
        /// moves the map or chooses something else, the map goes on to the
        /// place, measured beside the panel; keeping the centre would stop it
        /// where it was, short of the place. However long the first layout
        /// takes: a move given a second and a half to be over left the rider
        /// in the middle of the whole map after a slow one.
        ///
        /// The move is made again only when the leading margin really moves,
        /// with the panel or a fold down the map, once for each time, and no
        /// more than a few times in all: nothing the camera shows, such as the
        /// dock or a card, moves it. Made again at every change of the margins,
        /// it had no bound but the changes, as long as the person left the map
        /// alone. Any other margin moving, the bottom one rising to the fold of
        /// a Duo standing like a laptop, ends it, and the map keeps its centre.
        ///
        /// A map SwiftUI hasn't given a size yet shows nothing to keep, and
        /// MapKit holds back a centre or a camera given to it until it has
        /// one, then sets it over any move made in between: at launch the panel
        /// takes its place then, and the centre kept for it took the map back
        /// from the rider's first fix, with the rider off the bottom of the
        /// screen. Such a map only takes the margins, and a move under way is
        /// made again once the map has its size, at its first region change.
        ///
        /// iOS opens and folds an iPhone Duo inside an animation, as it turns
        /// the screen. Margins set in it reached MapKit only at its end, after
        /// the move had been measured against the old ones: the rider ended
        /// off the middle by half their change, at the zoom that fitted the old
        /// margins. The map takes them at once, outside the animation.
        private func setMargins(_ margins: NSDirectionalEdgeInsets, on mapView: MKMapView) {
            let centre = mapView.centerCoordinate
            UIView.performWithoutAnimation {
                mapView.directionalLayoutMargins = margins
                mapView.layoutIfNeeded()
            }
            guard mapView.bounds.width > 0, mapView.bounds.height > 0 else {
                if focusUnderWay != nil {
                    lastFocusToken = nil
                    focusUnderWay = nil
                }
                return
            }
            guard var focus = focusUnderWay else {
                mapView.setCenter(centre, animated: false)
                return
            }
            // Margins much as the move had them leave it on its way.
            guard !Self.nearlyEqual(margins, focus.margins, within: 1) else { return }
            guard abs(margins.leading - focus.margins.leading) >= 1,
                  focus.madeAgain < Self.mostMovesAgain else {
                focusUnderWay = nil
                mapView.setCenter(centre, animated: false)
                return
            }
            focus.margins = margins
            focus.madeAgain += 1
            focusUnderWay = focus
            move(to: focus.request, on: mapView)
        }

        /// The screen turns inside an animation, and the panel takes its place
        /// before the map takes its new size: the move made again for the
        /// panel's margin was measured on the map as it was, upright, and
        /// fitted the place into the sliver beside the panel, far out. Nothing
        /// moved the margins after, and the rider stayed there. A move under
        /// way is made again once the map has another size or safe area, seen
        /// at its next region change, as for the leading margin, and within
        /// the same bound.
        ///
        /// MapKit reports the new size, then a moment later scales its camera
        /// to it, with a region change of its own. A move made in between was
        /// scaled with it: on the Duo the rider landed in the middle, but by
        /// the turn's change of width, half as far out again as locating
        /// takes it. The move waits for a tenth of a second without a region
        /// change that shows the new size.
        private func moveAgainForNewSize(on mapView: MKMapView) {
            guard let focus = focusUnderWay, Self.hasNewSize(mapView, since: focus) else { return }
            moveForNewSizeWaiting?.cancel()
            moveForNewSizeWaiting = Task { @MainActor [weak self, weak mapView] in
                try? await Task.sleep(for: .milliseconds(100))
                guard !Task.isCancelled, let self else { return }
                moveForNewSizeWaiting = nil
                guard let mapView, var focus = focusUnderWay, Self.hasNewSize(mapView, since: focus) else { return }
                guard focus.madeAgain < Self.mostMovesAgain else {
                    focusUnderWay = nil
                    return
                }
                focus.madeAgain += 1
                focusUnderWay = focus
                move(to: focus.request, on: mapView)
            }
        }

        /// MapKit makes no region change when only the map's safe area changes,
        /// as the status bar's room leaves it after the move has landed: the
        /// move stayed measured with the old one, the rider 1.2 pt off. It is
        /// made again then too. A new size brings region changes of MapKit's
        /// own, which make it again once MapKit has scaled its camera.
        func safeAreaDidChange(on mapView: MKMapView) {
            guard let focus = focusUnderWay,
                  abs(mapView.bounds.width - focus.size.width) < 1,
                  abs(mapView.bounds.height - focus.size.height) < 1 else { return }
            moveAgainForNewSize(on: mapView)
        }

        /// Whether the map has another size or safe area than the move under
        /// way was last made at.
        private static func hasNewSize(_ mapView: MKMapView, since focus: FocusUnderWay) -> Bool {
            let size = mapView.bounds.size
            let safe = mapView.safeAreaInsets
            guard size.width > 0, size.height > 0 else { return false }
            return abs(size.width - focus.size.width) >= 1 || abs(size.height - focus.size.height) >= 1
                || abs(safe.top - focus.safeArea.top) >= 1 || abs(safe.bottom - focus.safeArea.bottom) >= 1
                || abs(safe.left - focus.safeArea.left) >= 1 || abs(safe.right - focus.safeArea.right) >= 1
        }

        /// A scooter or bay doesn't move the map when it is chosen. Beside a
        /// panel, though, its card opens in the panel, which may then grow over
        /// it: the map brings it out once, in the second after it was chosen.
        func keepSelectionClearOfPanel(on mapView: MKMapView) {
            let key = parent.selectedScooterID.map { "scooter:\($0)" }
                ?? parent.selectedParkingID.map { "parking:\($0)" }
                ?? parent.selectedStationID.map { "station:\($0)" }
            let now = ProcessInfo.processInfo.systemUptime
            if key != watchedSelection?.key {
                watchedSelection = key.map { ($0, now + 1) }
                // A scooter or a bay chosen is what the map shows now.
                if key != nil { focusUnderWay = nil }
            }
            guard let watched = watchedSelection, now < watched.until,
                  let panel = panel(in: mapView) else { return }
            let annotation: MKAnnotation? = parent.selectedScooterID.flatMap { annotationsByID[$0] }
                ?? parent.selectedParkingID.flatMap { parkingAnnotationsByID[$0] }
                ?? parent.selectedStationID.flatMap { stationAnnotationsByID[$0] }
            guard let coordinate = annotation?.coordinate,
                  panel.contains(mapView.convert(coordinate, toPointTo: mapView)) else { return }
            watchedSelection = (watched.key, 0)
            mapView.setCenter(
                ScooterMapCameraPolicy.center(
                    showing: coordinate,
                    on: mapView,
                    visible: visibleRect(of: mapView),
                    marginsMoved: movedMargins != nil
                ),
                animated: !UIAccessibility.isReduceMotionEnabled
            )
        }

        func applyDestination(_ destination: MapDestination?, on mapView: MKMapView) {
            guard destination != appliedDestination else { return }
            appliedDestination = destination

            if let destinationAnnotation {
                mapView.removeAnnotation(destinationAnnotation)
                self.destinationAnnotation = nil
            }

            guard let destination else { return }
            let annotation = SearchedAddressAnnotation(destination: destination)
            destinationAnnotation = annotation
            mapView.addAnnotation(annotation)
        }

        /// Whether MapKit gathers the scooters into clusters: zoomed out, unless the server has gathered them already
        /// and the ones left stand alone.
        private func gathersScooters(on mapView: MKMapView) -> Bool {
            !parent.usesServerClusters && ScooterClusteringPolicy.shouldCluster(at: Self.zoomLevel(on: mapView))
        }

        func updateClusteringMode(on mapView: MKMapView) {
            guard mapView.bounds.width > 0, mapView.visibleMapRect.width > 0 else { return }

            let shouldCluster = gathersScooters(on: mapView)
            guard shouldCluster != clusteringEnabled else { return }
            clusteringEnabled = shouldCluster

            let scooterAnnotations = mapView.annotations.compactMap { annotation in
                annotation as? ScooterMapAnnotation
            }
            if !scooterAnnotations.isEmpty {
                // Re-adding the annotations makes MapKit immediately rebuild or
                // dissolve clusters when the zoom threshold is crossed.
                mapView.removeAnnotations(scooterAnnotations)
                mapView.addAnnotations(scooterAnnotations)
                // The scooter walked to was selected before and stays so.
                if let heldScooterID, let annotation = annotationsByID[heldScooterID] {
                    mapView.selectAnnotation(annotation, animated: false)
                }
            }
        }

        func mapView(_ mapView: MKMapView, regionWillChangeAnimated animated: Bool) {
            // The person moving the map ends the move to a place asked for.
            if focusUnderWay != nil, Self.isTouched(mapView) { focusUnderWay = nil }
            // While the rider's position is found, the fix then leaves the map
            // where the hand took it (ScooterMapModel.mapMovedByHand). Told at
            // once, not in a task as the region is: a fix that came before the
            // task ran would still move the map from the hand.
            if Self.isMovedByHand(mapView) { parent.onMovedByHand() }
            // A faded scooter's tip stands where its dot was.
            hideFadedTip()
        }

        /// Whether any of the map's gesture recognizers has begun or just
        /// ended: a hand is on the map, moving it or about to. It ends a move
        /// to a place asked for, as it has since before 25 November 2026.
        private static func isTouched(_ mapView: MKMapView) -> Bool {
            func touched(_ view: UIView, depth: Int) -> Bool {
                let recognizers = view.gestureRecognizers ?? []
                if recognizers.contains(where: { [.began, .changed, .ended].contains($0.state) }) { return true }
                return depth > 0 && view.subviews.contains { touched($0, depth: depth - 1) }
            }
            return touched(mapView, depth: 2)
        }

        /// Whether one of the map's gestures, a pan, a pinch, a turn, a tilt
        /// or a double tap, is moving it: a pan, a pinch or a rotation under
        /// way or just ended, or a tap of two taps or two fingers just made.
        /// MapKit's own pans, its tilt and the drag of its one-handed zoom are
        /// pans, its double tap a tap of two taps and its zoom out one of two
        /// fingers (its recognizers as MapKit for Mac Catalyst lists them on
        /// macOS 27.2). A tap of one finger is not a move by hand, nor is the
        /// recognizer MapKit has for every touch: a tap on a group zooms in on
        /// it and a tap on a scooter beside the panel brings it clear, moves of
        /// the app's, as on Android, where MapLibre reports no gesture for a
        /// tap on a marker. A move to a place asked for is still ended by any
        /// touch (isTouched), as before 25 November 2026 (week review of 24
        /// November 2026, choice 9).
        private static func isMovedByHand(_ mapView: MKMapView) -> Bool {
            func movesMap(_ recognizer: UIGestureRecognizer) -> Bool {
                switch recognizer {
                case let tap as UITapGestureRecognizer:
                    return recognizer.state == .ended
                        && (tap.numberOfTapsRequired > 1 || tap.numberOfTouchesRequired > 1)
                case is UIPanGestureRecognizer, is UIPinchGestureRecognizer, is UIRotationGestureRecognizer:
                    return [.began, .changed, .ended].contains(recognizer.state)
                default:
                    return false
                }
            }
            func moving(_ view: UIView, depth: Int) -> Bool {
                if (view.gestureRecognizers ?? []).contains(where: movesMap) { return true }
                return depth > 0 && view.subviews.contains { moving($0, depth: depth - 1) }
            }
            return moving(mapView, depth: 2)
        }

        func mapView(_ mapView: MKMapView, regionDidChangeAnimated animated: Bool) {
            regionChanges += 1
            // The camera has fitted a new route: it draws itself now. Not on
            // what the fit itself does at once, before its move.
            if let pendingReveal, pendingReveal.revision == trail.revision,
               animated || ProcessInfo.processInfo.systemUptime - pendingReveal.since > 0.1 {
                revealPendingRoute()
            }
            trail.mapDidMove(on: mapView)
            moveAgainForNewSize(on: mapView)
            applyFocus(parent.focusRequest, on: mapView)
            updateClusteringMode(on: mapView)
            updateLook(on: mapView)
            let region = mapView.region
            let zoomLevel = Self.zoomLevel(on: mapView)
            let zoom = ScooterClusteringPolicy.apiZoom(for: zoomLevel)
            Task { @MainActor [parent] in
                parent.onRegionChange(region, zoom, zoomLevel)
            }
        }

        func mapViewDidChangeVisibleRegion(_ mapView: MKMapView) {
            updateUserHeading(on: mapView, animated: false)
            updateLook(on: mapView)
            movePills(on: mapView)
        }

        func mapView(_ mapView: MKMapView, didUpdate userLocation: MKUserLocation) {
            updateUserHeading(on: mapView, animated: false)
            movePills(on: mapView)
        }

        /// Sizes every dot for its distance and for the scale of the map, names
        /// the nearest of each provider and spreads the scooters that stand on
        /// one spot. It is called whenever something may have changed and
        /// works only when something has.
        func updateLook(on mapView: MKMapView) {
            guard let metresPerPoint = Self.metresPerPoint(on: mapView) else { return }
            let inputs = LookInputs(
                revision: reconciledScooterRevision,
                brandsRevision: reconciledBrandsRevision,
                origin: parent.origin,
                selectedID: appliedSelectionID,
                walkMinutes: parent.walkRemainingMetres.map(ScooterMapLook.walkingMinutes(metres:)),
                isDark: isDark(mapView),
                // Zoomed out, MapKit gathers the scooters into clusters.
                isStreetLevel: clusteringEnabled == false,
                usesServerClusters: parent.usesServerClusters,
                scaleStep: Int((log(metresPerPoint) / Self.scaleStep).rounded()),
                headingStep: Int((Self.heading(of: mapView) / 3).rounded()),
                language: parent.language,
                units: parent.units,
                vehicles: parent.vehicles,
                textScale: ScooterMapLook.textScale(for: mapView.traitCollection.preferredContentSizeCategory)
            )
            guard inputs != appliedLook else { return }
            let previous = appliedLook
            appliedLook = inputs

            let annotations = Array(annotationsByID.values)
            if previous?.revision != inputs.revision || previous?.origin != inputs.origin {
                for annotation in annotations {
                    annotation.metres = inputs.origin.map { annotation.scooter.distance(from: $0) }
                }
            }
            if previous?.isDark != inputs.isDark {
                for case let view as ScooterClusterAnnotationView in mapView.annotations.compactMap(mapView.view(for:)) {
                    view.usesDarkArt = inputs.isDark
                }
                for annotation in lastSeenAnnotationsByID.values {
                    (mapView.view(for: annotation) as? ScooterLastSeenView)?.usesDarkArt = inputs.isDark
                }
            }
            if previous?.vehicles != inputs.vehicles {
                for case let view as ScooterClusterAnnotationView in mapView.annotations.compactMap(mapView.view(for:)) {
                    view.kinds = inputs.vehicles
                }
            }
            if let previous, previous.language != inputs.language || previous.units != inputs.units {
                // What VoiceOver reads of the map was written when it was drawn, save for the scooters.
                for annotation in mapView.annotations {
                    switch mapView.view(for: annotation) {
                    case is ScooterAnnotationView:
                        break
                    case let view as ScooterClusterAnnotationView:
                        view.refreshAccessibility()
                    case let view as ScooterLastSeenView:
                        view.refreshAppearance()
                    case let view?:
                        if let parking = annotation as? ScooterParkingAnnotation {
                            Self.describe(view, as: parking.parking)
                        }
                    case nil:
                        break
                    }
                }
                if let fadedTipID, let annotation = lastSeenAnnotationsByID[fadedTipID] {
                    showFadedTip(for: annotation, on: mapView)
                }
            }

            // A name needs single scooters to stand beside and an origin to be near.
            let heads = inputs.isStreetLevel
                ? ScooterMapLook.heads(among: annotations.compactMap { annotation in
                    annotation.metres.map {
                        ScooterDistance(id: annotation.scooter.id, provider: annotation.scooter.provider, metres: $0)
                    }
                }, countedInGroups: inputs.usesServerClusters)
                : []
            let headIDs = Set(heads.map(\.id))
            var named = heads.map(\.id)
            if inputs.isStreetLevel, let selectedID = inputs.selectedID, !headIDs.contains(selectedID),
               annotationsByID[selectedID] != nil {
                named.insert(selectedID, at: 0)
            }

            // The plane of the screen without its tilt: the scale and the
            // directions are right, which is all that spreading needs.
            let scale = exp(Double(inputs.scaleStep) * Self.scaleStep)
            let pointsPerMapPoint = MKMetersPerMapPointAtLatitude(mapView.centerCoordinate.latitude) / scale
            let turn = -Self.heading(of: mapView) * .pi / 180
            var looks: [String: ScooterDotLook] = [:]
            var dots: [ScooterSpreadDot] = []
            looks.reserveCapacity(annotations.count)
            for annotation in annotations {
                let id = annotation.scooter.id
                let state: ScooterDotState = id == inputs.selectedID
                    ? .selected
                    : headIDs.contains(id) ? .head : .plain
                let look = ScooterMapLook.look(metres: annotation.metres, state: state, metresPerPoint: scale)
                looks[id] = look
                guard inputs.isStreetLevel else { continue }
                let x = annotation.mapPoint.x * pointsPerMapPoint
                let y = annotation.mapPoint.y * pointsPerMapPoint
                dots.append(ScooterSpreadDot(
                    id: id,
                    point: CGPoint(x: x * cos(turn) - y * sin(turn), y: x * sin(turn) + y * cos(turn)),
                    footprint: look.footprint
                ))
            }
            let offsets = ScooterMapLook.spread(dots)

            pillNeighbours = [:]
            let namedDots = dots.filter { named.contains($0.id) }
            for namedDot in namedDots {
                let offset = offsets[namedDot.id] ?? .zero
                let centre = CGPoint(x: namedDot.point.x + offset.x, y: namedDot.point.y + offset.y)
                pillNeighbours[namedDot.id] = dots.compactMap { dot in
                    guard !named.contains(dot.id) else { return nil }
                    let offset = offsets[dot.id] ?? .zero
                    let x = dot.point.x + offset.x - centre.x
                    let y = dot.point.y + offset.y - centre.y
                    guard abs(x) < 160, abs(y) < 60 else { return nil }
                    return CGRect(x: x, y: y, width: 0, height: 0)
                        .insetBy(dx: -dot.footprint / 2, dy: -dot.footprint / 2)
                }
            }

            var changed: [ScooterMapAnnotation] = []
            // A scooter drawn for the first time has no earlier look to ease from.
            var fresh: Set<String> = []
            for annotation in annotations {
                let id = annotation.scooter.id
                guard var look = looks[id] else { continue }
                if !annotation.isStyled {
                    annotation.isStyled = true
                    fresh.insert(id)
                }
                look.offset = offsets[id] ?? .zero
                // The scooter walked to says the time along its route.
                let minutes = (id == inputs.selectedID ? inputs.walkMinutes : nil)
                    ?? annotation.metres.map(ScooterMapLook.walkingMinutes(metres:))
                let pill = named.contains(id) ? ScooterNamePillView.Content(
                    provider: annotation.scooter.providerInfo,
                    name: annotation.scooter.providerInfo?.briefName ?? ScooterProvider.name(ofUnknown: annotation.scooter.provider),
                    time: minutes.map {
                        String(format: String(localized: "%lld min"), Int64($0))
                    },
                    isFilled: id == inputs.selectedID,
                    isDark: inputs.isDark,
                    textScale: inputs.textScale,
                    isBike: annotation.scooter.isBike
                ) : nil
                guard annotation.look != look || annotation.usesDarkArt != inputs.isDark || annotation.pill != pill else {
                    continue
                }
                annotation.look = look
                annotation.usesDarkArt = inputs.isDark
                annotation.pill = pill
                changed.append(annotation)
            }
            namedIDs = named
            pillSides = pillSides.filter { named.contains($0.key) }
            changed += placePills(on: mapView)

            // A change of scale is drawn at once; anything else eases in.
            let animated = previous != nil &&
                previous?.scaleStep == inputs.scaleStep &&
                previous?.headingStep == inputs.headingStep &&
                mapView.window != nil &&
                !UIAccessibility.isReduceMotionEnabled
            drawTogether(changed, on: mapView) { !fresh.contains($0.scooter.id) && animated }
        }

        /// Draws markers again in one transaction. Each marker's own would otherwise be the outermost, and Core
        /// Animation would hand the map's whole tree of layers over once a marker instead of once: some two hundred
        /// times at each step of a zoom over a town (25 December 2026).
        private func drawTogether(
            _ annotations: [ScooterMapAnnotation],
            on mapView: MKMapView,
            animated: (ScooterMapAnnotation) -> Bool
        ) {
            guard !annotations.isEmpty else { return }
            CATransaction.begin()
            for annotation in annotations {
                (mapView.view(for: annotation) as? ScooterAnnotationView)?.refreshLook(animated: animated(annotation))
            }
            CATransaction.commit()
        }

        /// Metres across one point in the middle of the map, whatever its tilt.
        private static func metresPerPoint(on mapView: MKMapView) -> Double? {
            let bounds = mapView.bounds
            guard bounds.width > 0, bounds.height > 0 else { return nil }
            let left = mapView.convert(CGPoint(x: bounds.midX - 50, y: bounds.midY), toCoordinateFrom: mapView)
            let right = mapView.convert(CGPoint(x: bounds.midX + 50, y: bounds.midY), toCoordinateFrom: mapView)
            guard CLLocationCoordinate2DIsValid(left), CLLocationCoordinate2DIsValid(right) else { return nil }
            let metres = MKMapPoint(left).distance(to: MKMapPoint(right))
            guard metres.isFinite, metres > 0 else { return nil }
            return metres / 100
        }

        /// The way the camera faces, or north while MapKit has no number for
        /// it: the look counts in whole steps, and a whole number can't be
        /// made of one that isn't there.
        private static func heading(of mapView: MKMapView) -> CLLocationDirection {
            let heading = mapView.camera.heading
            return heading.isFinite ? heading : 0
        }

        /// Chooses a side for each name. Returns the scooters whose name moved.
        private func placePills(on mapView: MKMapView) -> [ScooterMapAnnotation] {
            guard !namedIDs.isEmpty else { return [] }
            // A panel covers only as far down as it reaches: below it the
            // names show as anywhere else.
            var chrome = (parent.bottomChromeFrames + [parent.panelFrame])
                .filter { !$0.isNull && !$0.isEmpty }
                .map { mapView.convert($0, from: nil) }
            // Beside the locate button the map is free down to the dock.
            var visible = visibleRect(of: mapView, besidePanel: false)
            if !chrome.isEmpty {
                visible.size.height = mapView.bounds.maxY - visible.minY
            }
            // Beside the fold of a partly open iPhone Duo the names show on
            // both halves, off the fold and what covers either of them.
            if let fold = fold(in: mapView) {
                let top = mapView.safeAreaInsets.top
                visible = CGRect(x: mapView.bounds.minX, y: top, width: mapView.bounds.width, height: mapView.bounds.maxY - top)
                chrome.append(fold)
                let search = parent.interactionExclusionFrame
                if !search.isNull, !search.isEmpty { chrome.append(mapView.convert(search, from: nil)) }
            }

            var requests: [ScooterPillRequest] = []
            var neighbours: [CGRect] = []
            // A name without its dot says nothing: off the screen or under
            // the dock it waits.
            var covered: Set<String> = []
            for id in namedIDs {
                guard let annotation = annotationsByID[id], let pill = annotation.pill else { continue }
                let point = mapView.convert(annotation.coordinate, toPointTo: mapView)
                let anchor = CGPoint(x: point.x + annotation.look.offset.x, y: point.y + annotation.look.offset.y)
                guard visible.contains(anchor), !chrome.contains(where: { $0.contains(anchor) }) else {
                    covered.insert(id)
                    continue
                }
                requests.append(ScooterPillRequest(
                    id: id,
                    anchor: anchor,
                    reach: annotation.look.footprint / 2,
                    width: pill.width,
                    height: pill.height,
                    preferred: pillSides[id]
                ))
                neighbours += (pillNeighbours[id] ?? []).map { $0.offsetBy(dx: anchor.x, dy: anchor.y) }
            }

            var obstacles = chrome
            if mapView.showsUserLocation, mapView.userLocation.location != nil {
                let point = mapView.convert(mapView.userLocation.coordinate, toPointTo: mapView)
                obstacles.append(CGRect(x: point.x - 15, y: point.y - 15, width: 30, height: 30))
            }
            if let destinationAnnotation {
                // The pin stands on its place.
                let point = mapView.convert(destinationAnnotation.coordinate, toPointTo: mapView)
                obstacles.append(CGRect(x: point.x - 16, y: point.y - 44, width: 32, height: 46))
            }

            var moved: [ScooterMapAnnotation] = []
            let placements = ScooterMapLook.placePills(
                requests,
                avoiding: obstacles,
                sparing: neighbours,
                inside: visible
            )
            var frames: [(id: String, frame: CGRect)] = []
            for (request, placement) in zip(requests, placements) {
                pillSides[placement.id] = placement.side
                frames.append((placement.id, CGRect(
                    x: request.anchor.x + placement.origin.x,
                    y: request.anchor.y + placement.origin.y,
                    width: request.width,
                    height: request.height
                )))
                guard let annotation = annotationsByID[placement.id],
                      annotation.pillOrigin != placement.origin else { continue }
                annotation.pillOrigin = placement.origin
                moved.append(annotation)
            }
            // Nor does a name that would be cut by the edge of the map or by
            // the dock, or that found no place but on another name. A larger
            // name loses whole letters there: it shows whole or not at all, as
            // the selected scooter's does at every size.
            covered.formUnion(ScooterMapLook.unreadablePills(
                frames,
                inside: visible,
                under: chrome,
                whole: (appliedLook?.textScale ?? 1) > 1,
                selected: appliedSelectionID
            ))
            for id in namedIDs {
                guard let annotation = annotationsByID[id],
                      annotation.pillIsCovered != covered.contains(id) else { continue }
                annotation.pillIsCovered.toggle()
                if !moved.contains(where: { $0 === annotation }) {
                    moved.append(annotation)
                }
            }
            return moved
        }

        /// The names travel with their dots; what changes while the map moves
        /// is the side a name is on, when its own gets covered or leaves the screen.
        func movePills(on mapView: MKMapView) {
            drawTogether(placePills(on: mapView), on: mapView) { _ in !UIAccessibility.isReduceMotionEnabled }
        }

        func updateUserHeading(on mapView: MKMapView, animated: Bool) {
            guard let view = mapView.view(for: mapView.userLocation) as? ScooterUserLocationView else {
                return
            }
            view.updateHeading(parent.userHeading(), on: mapView, animated: animated)
        }

        /// Turns the heading's beam each time the heading changes, and only it: an observation of the heading alone,
        /// made again after each change, as SwiftUI would make it of a body.
        func watchHeading(on mapView: MKMapView) {
            guard !watchesHeading else { return }
            watchesHeading = true
            _ = withObservationTracking {
                parent.userHeading()
            } onChange: { [weak self, weak mapView] in
                Task { @MainActor in
                    guard let self else { return }
                    self.watchesHeading = false
                    guard let mapView else { return }
                    self.updateUserHeading(on: mapView, animated: true)
                    self.watchHeading(on: mapView)
                }
            }
        }

        func mapView(_ mapView: MKMapView, didAdd views: [MKAnnotationView]) {
            for view in views where view.annotation is MKUserLocation {
                Self.prioritizeUserLocationView(view)
                (view as? ScooterUserLocationView)?.updateHeading(
                    parent.userHeading(),
                    on: mapView,
                    animated: false
                )
            }
            lightUp(views, on: mapView)
        }

        /// The one moment of motion: the first time scooters appear, they light
        /// up from the rider outwards. Never again, and not with Reduce Motion.
        private func lightUp(_ views: [MKAnnotationView], on mapView: MKMapView) {
            let now = ProcessInfo.processInfo.systemUptime
            // MapKit may hand over the first scooters in more than one go.
            if let lightUpEnds, now > lightUpEnds { return }
            let dots = views.compactMap { $0 as? ScooterAnnotationView }
            guard !dots.isEmpty else { return }
            if lightUpEnds == nil {
                lightUpEnds = now + 0.3
            }
            guard parent.origin != nil, !UIAccessibility.isReduceMotionEnabled else { return }
            // The distances the delays are counted from.
            updateLook(on: mapView)
            for view in dots {
                view.lightUp()
            }
        }

        static func prioritizeUserLocationView(_ view: MKAnnotationView) {
            view.displayPriority = .required
            view.zPriority = .max
            view.selectedZPriority = .max
        }

        /// A bay's marker in its provider's colour, its "P" in the ink that reads on it, as the provider's initials are.
        private static func style(_ view: MKMarkerAnnotationView, as parking: ScooterParking) {
            let tint = parking.providerInfo?.uiColor ?? .systemBlue
            view.markerTintColor = tint
            view.glyphTintColor = ScooterMapLook.ink(on: tint)
        }

        func mapView(_ mapView: MKMapView, viewFor annotation: MKAnnotation) -> MKAnnotationView? {
            if annotation is MKUserLocation {
                let view = mapView.dequeueReusableAnnotationView(
                    withIdentifier: ScooterUserLocationView.reuseIdentifier,
                    for: annotation
                )
                Self.prioritizeUserLocationView(view)
                return view
            }

            if let parking = annotation as? ScooterParkingAnnotation {
                let view = mapView.dequeueReusableAnnotationView(
                    withIdentifier: ScooterParkingAnnotation.reuseIdentifier, for: parking
                ) as! MKMarkerAnnotationView
                Self.style(view, as: parking.parking)
                view.glyphText = "P"
                view.glyphImage = nil
                // The bay opens in the dock, like a scooter.
                view.canShowCallout = false
                view.displayPriority = .required
                view.clusteringIdentifier = nil
                Self.describe(view, as: parking.parking)
                view.accessibilityTraits = .button
                return view
            }

            if let station = annotation as? ScooterStationAnnotation {
                let view = mapView.dequeueReusableAnnotationView(
                    withIdentifier: ScooterStationSignView.reuseIdentifier, for: station
                ) as! ScooterStationSignView
                style(
                    view,
                    for: station.station,
                    isDark: isDark(mapView),
                    textScale: ScooterMapLook.textScale(for: mapView.traitCollection.preferredContentSizeCategory)
                )
                return view
            }

            if let address = annotation as? SearchedAddressAnnotation {
                let view = mapView.dequeueReusableAnnotationView(
                    withIdentifier: SearchedAddressAnnotation.reuseIdentifier,
                    for: address
                ) as! MKMarkerAnnotationView
                view.markerTintColor = .systemBlue
                view.glyphImage = UIImage(systemName: "magnifyingglass")
                view.canShowCallout = true
                view.displayPriority = .required
                view.clusteringIdentifier = nil
                view.accessibilityLabel = address.title
                return view
            }

            if let cluster = annotation as? MKClusterAnnotation {
                let view = mapView.dequeueReusableAnnotationView(
                    withIdentifier: ScooterClusterAnnotationView.reuseIdentifier,
                    for: cluster
                ) as! ScooterClusterAnnotationView
                view.usesDarkArt = appliedLook?.isDark ?? false
                view.kinds = parent.vehicles
                view.refreshAppearance()
                return view
            }

            if let cluster = annotation as? ScooterServerClusterAnnotation {
                let view = mapView.dequeueReusableAnnotationView(
                    withIdentifier: ScooterServerClusterAnnotation.reuseIdentifier,
                    for: cluster
                ) as! ScooterClusterAnnotationView
                view.usesDarkArt = appliedLook?.isDark ?? false
                view.kinds = parent.vehicles
                view.refreshAppearance()
                return view
            }

            if let lastSeen = annotation as? ScooterLastSeenAnnotation {
                let view = mapView.dequeueReusableAnnotationView(
                    withIdentifier: ScooterLastSeenAnnotation.reuseIdentifier,
                    for: lastSeen
                ) as! ScooterLastSeenView
                view.usesDarkArt = appliedLook?.isDark ?? false
                view.refreshAppearance()
                return view
            }

            guard let scooter = annotation as? ScooterMapAnnotation else { return nil }
            let view = mapView.dequeueReusableAnnotationView(
                withIdentifier: ScooterAnnotationView.reuseIdentifier,
                for: annotation
            ) as! ScooterAnnotationView
            view.setClusteringEnabled(scooter.scooter.id != heldScooterID && gathersScooters(on: mapView))
            view.refreshAppearance()
            return view
        }

        /// What VoiceOver reads of a parking bay.
        private static func describe(_ view: MKAnnotationView, as parking: ScooterParking) {
            view.accessibilityLabel = [parking.bayTitle, parking.name]
                .filter { !$0.isEmpty }
                .joined(separator: ", ")
            // Whether parking here is mandatory is heard at the marker already.
            view.accessibilityValue = parking.notice
            view.accessibilityHint = String(localized: "Shows parking details")
        }

        /// What VoiceOver reads of a bike station: "Beryl station · Old Steine: 4 bikes to rent".
        private static func describe(_ view: MKAnnotationView, as station: ScooterBikeStation, isSelected: Bool) {
            view.accessibilityLabel = station.accessibilityLabel()
            view.accessibilityHint = String(localized: "Shows station details")
            view.accessibilityTraits = isSelected ? [.button, .selected] : .button
        }

        private static func zoomLevel(on mapView: MKMapView) -> Double {
            guard mapView.bounds.width > 0, mapView.visibleMapRect.width > 0 else { return 0 }
            let zoomScale = Double(mapView.bounds.width) / mapView.visibleMapRect.width
            return log2(zoomScale * MKMapSize.world.width / 256)
        }

        @objc func handleMapTap(_ gestureRecognizer: UITapGestureRecognizer) {
            guard let mapView = gestureRecognizer.view as? MKMapView else { return }
            let point = gestureRecognizer.location(in: mapView)
            guard !Self.isCompassView(mapView.hitTest(point, with: nil)) else { return }
            guard !isExcludedFromMapInteraction(point, on: mapView) else {
                registerExcludedChromeInteraction()
                return
            }
            let scooter = scooterAnnotation(at: point, on: mapView)
            let isOnDot = scooter.map { $0.distance <= $0.annotation.look.footprint / 2 + 4 } ?? false
            // A station's sign stands over the scooters' dots, as it is drawn; its margin leaves a dot its touch.
            if let station = stationAnnotation(at: point, isOnDot: isOnDot, on: mapView) {
                hideFadedTip()
                registerDirectMapTap(selectionID: nil)
                publishStationSelection(station, on: mapView)
                mapView.selectAnnotation(station, animated: !UIAccessibility.isReduceMotionEnabled)
                return
            }
            // A cluster under the touch is meant, unless the touch is on a dot itself: MapKit selects
            // it and zooms in, and a dot within reach is not chosen as well.
            if Self.tapMeansCluster(isOnCluster: isOnClusterView(point, on: mapView), isOnDot: isOnDot) {
                hideFadedTip()
                registerDirectMapTap(selectionID: nil)
                if !parent.isWalking {
                    clearSelection(on: mapView)
                }
                return
            }
            // So is a bay, unless the touch is on a dot itself.
            if !isOnDot, let parking = parkingAnnotation(at: point, on: mapView) {
                hideFadedTip()
                // Like a scooter: publish the tap at once, whatever MapKit resolves later.
                registerDirectMapTap(selectionID: nil)
                publishParkingSelection(parking)
                mapView.selectAnnotation(parking, animated: !UIAccessibility.isReduceMotionEnabled)
                return
            }

            let annotation = scooter?.annotation
            registerDirectMapTap(selectionID: annotation?.scooter.id)

            if let annotation {
                hideFadedTip()
                publishSelection(annotation)
                mapView.selectAnnotation(
                    annotation,
                    animated: !UIAccessibility.isReduceMotionEnabled
                )
                updateLook(on: mapView)
                return
            }
            if !parent.isWalking {
                // During a walk the card stays open: the map is for looking around.
                clearSelection(on: mapView)
            }
            // A scooter of the map always comes first: a faded one is only where nothing else is. A second
            // tap on it closes its tip, as a tap anywhere else does.
            if let faded = fadedAnnotation(at: point, on: mapView), faded.id != fadedTipID {
                showFadedTip(for: faded, on: mapView)
            } else {
                hideFadedTip()
            }
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            true
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldReceive touch: UITouch
        ) -> Bool {
            guard !Self.isCompassView(touch.view) else { return false }
            guard let mapView = gestureRecognizer.view as? MKMapView else { return true }
            guard isExcludedFromMapInteraction(touch.location(in: mapView), on: mapView) else {
                return true
            }

            // Suppress any delayed MapKit selection caused by the same touch,
            // including client and server cluster expansion.
            registerExcludedChromeInteraction()
            return false
        }

        private func isExcludedFromMapInteraction(_ point: CGPoint, on mapView: MKMapView) -> Bool {
            let windowPoint = mapView.convert(point, to: nil)
            return Self.point(windowPoint, isInside: parent.interactionExclusionFrame)
                || Self.point(windowPoint, isInside: parent.panelFrame)
        }

        static func point(_ point: CGPoint, isInside exclusionFrame: CGRect) -> Bool {
            guard !exclusionFrame.isNull,
                  !exclusionFrame.isEmpty,
                  exclusionFrame.width > 0,
                  exclusionFrame.height > 0 else { return false }
            return exclusionFrame.contains(point)
        }

        /// The scooter a touch means, and how far from the centre of its dot
        /// the touch is. Dots are small and stand close together, so the first
        /// marker under the finger is often the wrong one: the nearest centre
        /// wins. A name stands for its dot.
        private func scooterAnnotation(
            at point: CGPoint,
            on mapView: MKMapView
        ) -> (annotation: ScooterMapAnnotation, distance: CGFloat)? {
            var pills: [(annotation: ScooterMapAnnotation, frame: CGRect)] = []
            for id in namedIDs {
                guard let annotation = annotationsByID[id],
                      let view = mapView.view(for: annotation) as? ScooterAnnotationView,
                      view.window != nil,
                      let frame = view.pillFrame else { continue }
                pills.append((annotation, view.convert(frame, to: mapView)))
            }
            if let pill = pills.first(where: { $0.frame.contains(point) }) {
                return (pill.annotation, 0)
            }

            var dots: [(id: String, centre: CGPoint, reach: CGFloat)] = []
            for annotation in annotationsByID.values {
                guard let view = mapView.view(for: annotation),
                      !view.isHidden,
                      view.alpha > 0.01,
                      view.window != nil else { continue }
                let centre = (view as? ScooterAnnotationView)?.dotCentre ?? CGPoint(x: view.bounds.midX, y: view.bounds.midY)
                dots.append((
                    annotation.scooter.id,
                    view.convert(centre, to: mapView),
                    max(Self.tapReach, annotation.look.footprint / 2 + 6)
                ))
            }
            if let nearest = ScooterMapLook.nearestDot(to: point, among: dots),
               let annotation = annotationsByID[nearest.id] {
                return (annotation, nearest.distance)
            }

            // A name is 26 pt high; its target is 44.
            if let pill = pills.first(where: { $0.frame.insetBy(dx: -4, dy: -9).contains(point) }) {
                return (pill.annotation, 0)
            }
            return nil
        }

        /// Half of the 44 pt a target needs.
        private static let tapReach: CGFloat = 22

        /// Whether the topmost view under the touch is a cluster's, the server's or MapKit's: MapKit
        /// selects that cluster after the tap.
        private func isOnClusterView(_ point: CGPoint, on mapView: MKMapView) -> Bool {
            var hitView = mapView.hitTest(point, with: nil)
            while let view = hitView, view !== mapView {
                if let annotation = (view as? MKAnnotationView)?.annotation {
                    return annotation is MKClusterAnnotation || annotation is ScooterServerClusterAnnotation
                }
                hitView = view.superview
            }
            return false
        }

        /// One tap does one thing (MAP-209): on a cluster it zooms in, unless it is on a dot itself,
        /// which it then chooses.
        static func tapMeansCluster(isOnCluster: Bool, isOnDot: Bool) -> Bool {
            isOnCluster && !isOnDot
        }

        /// A cluster MapKit selects after a direct tap chose a dot stays shut: the tap meant the dot.
        static func shouldSuppressClusterSelection(
            intendedID: String?,
            until deadline: TimeInterval,
            now: TimeInterval
        ) -> Bool {
            now < deadline && intendedID != nil
        }

        private func parkingAnnotation(
            at point: CGPoint,
            on mapView: MKMapView
        ) -> ScooterParkingAnnotation? {
            var hitView = mapView.hitTest(point, with: nil)
            while let view = hitView, view !== mapView {
                if let parking = (view as? MKAnnotationView)?.annotation as? ScooterParkingAnnotation {
                    return parking
                }
                hitView = view.superview
            }
            // The target of a dot nearby can lie over the bay.
            return parkingAnnotationsByID.values.first { annotation in
                guard let view = mapView.view(for: annotation), !view.isHidden, view.window != nil else {
                    return false
                }
                return view.convert(view.bounds, to: mapView).contains(point)
            }
        }

        /// The station whose sign a touch means, of those on the screen (ScooterMapLook.touchedSign).
        private func stationAnnotation(
            at point: CGPoint,
            isOnDot: Bool,
            on mapView: MKMapView
        ) -> ScooterStationAnnotation? {
            let signs = stationAnnotationsByID.values.compactMap { annotation -> ScooterTouchSign? in
                guard let view = mapView.view(for: annotation) as? ScooterStationSignView,
                      !view.isHidden, view.window != nil else { return nil }
                return ScooterTouchSign(
                    id: annotation.station.id,
                    plate: view.convert(view.plateFrame, to: mapView),
                    target: view.convert(view.bounds, to: mapView)
                )
            }
            return ScooterMapLook.touchedSign(at: point, among: signs, isOnDot: isOnDot, selectedID: appliedStationID)
                .flatMap { stationAnnotationsByID[$0] }
        }

        private func publishStationSelection(_ annotation: ScooterStationAnnotation, on mapView: MKMapView) {
            let stationID = annotation.station.id
            guard appliedStationID != stationID else { return }
            appliedStationID = stationID
            ScooterAnalytics.shared.track(
                "station_select", provider: annotation.station.provider,
                kind: ScooterCatalog.analyticsKind(of: annotation.station.provider),
                cargo: annotation.station.hasCargo
            )
            parent.onStationSelectionChange(stationID)
            updateStationLooks(on: mapView)
        }

        private func publishSelection(_ annotation: ScooterMapAnnotation) {
            let scooterID = annotation.scooter.id
            guard appliedSelectionID != scooterID else { return }
            appliedSelectionID = scooterID
            parent.onSelectionChange(scooterID)
        }

        private func publishParkingSelection(_ annotation: ScooterParkingAnnotation) {
            let parkingID = annotation.parking.id
            guard appliedParkingID != parkingID else { return }
            appliedParkingID = parkingID
            ScooterAnalytics.shared.track("parking_select", provider: annotation.parking.provider)
            parent.onParkingSelectionChange(parkingID)
        }

        func clearSelection(on mapView: MKMapView) {
            if appliedStationID != nil {
                appliedStationID = nil
                for case let annotation as ScooterStationAnnotation in mapView.selectedAnnotations {
                    mapView.deselectAnnotation(annotation, animated: false)
                }
                parent.onStationSelectionChange(nil)
                updateStationLooks(on: mapView)
            }
            if appliedParkingID != nil {
                appliedParkingID = nil
                for case let annotation as ScooterParkingAnnotation in mapView.selectedAnnotations {
                    mapView.deselectAnnotation(annotation, animated: false)
                }
                parent.onParkingSelectionChange(nil)
            }

            guard appliedSelectionID != nil else { return }
            appliedSelectionID = nil
            for annotation in mapView.selectedAnnotations where annotation is ScooterMapAnnotation {
                mapView.deselectAnnotation(annotation, animated: false)
            }
            parent.onSelectionChange(nil)
            updateLook(on: mapView)
        }

        private func registerDirectMapTap(selectionID: String?) {
            directTapSelectionID = selectionID
            suppressMapKitSelectionUntil = ProcessInfo.processInfo.systemUptime +
                Self.mapKitTapResolutionGracePeriod
        }

        private func registerExcludedChromeInteraction() {
            suppressAllMapKitSelectionsUntil = ProcessInfo.processInfo.systemUptime +
                Self.mapKitTapResolutionGracePeriod
        }

        static func shouldSuppressMapKitSelection(
            candidateID: String,
            intendedID: String?,
            until deadline: TimeInterval,
            now: TimeInterval
        ) -> Bool {
            now < deadline && candidateID != intendedID
        }

        static func shouldSuppressAllMapKitSelections(
            until deadline: TimeInterval,
            now: TimeInterval
        ) -> Bool {
            now < deadline
        }

        private func restoreDirectSelection(on mapView: MKMapView) {
            if let directTapSelectionID {
                guard let annotation = annotationsByID[directTapSelectionID] else { return }
                mapView.selectAnnotation(annotation, animated: false)
            } else if let appliedParkingID, let annotation = parkingAnnotationsByID[appliedParkingID] {
                mapView.selectAnnotation(annotation, animated: false)
            } else if let appliedStationID, let annotation = stationAnnotationsByID[appliedStationID] {
                mapView.selectAnnotation(annotation, animated: false)
            }
        }

        func mapView(_ mapView: MKMapView, didSelect view: MKAnnotationView) {
            let now = ProcessInfo.processInfo.systemUptime
            if Self.shouldSuppressAllMapKitSelections(
                until: suppressAllMapKitSelectionsUntil,
                now: now
            ) {
                if let annotation = view.annotation {
                    mapView.deselectAnnotation(annotation, animated: false)
                }
                return
            }
            if now >= suppressAllMapKitSelectionsUntil {
                suppressAllMapKitSelectionsUntil = 0
            }

            if let annotation = view.annotation,
               annotation is ScooterServerClusterAnnotation || annotation is MKClusterAnnotation,
               Self.shouldSuppressClusterSelection(
                   intendedID: directTapSelectionID,
                   until: suppressMapKitSelectionUntil,
                   now: now
               ) {
                mapView.deselectAnnotation(annotation, animated: false)
                restoreDirectSelection(on: mapView)
                return
            }

            if let cluster = view.annotation as? ScooterServerClusterAnnotation {
                ScooterAnalytics.shared.track("cluster_select")
                focusUnderWay = nil
                // A city's span is a phone's, as when a city is chosen.
                let city = ScooterMapCameraPolicy.spanScale(across: min(mapView.bounds.width, mapView.bounds.height))
                let visible = visibleRect(of: mapView)
                // A group opens onto its cities, each a total of its own again.
                if let bounds = cluster.cluster.bounds {
                    ScooterMapCameraPolicy.setRegionPreservingPerspective(
                        MKCoordinateRegion(
                            center: bounds.center.coordinate,
                            span: MKCoordinateSpan(
                                latitudeDelta: max((bounds.north - bounds.south) * 1.6, 0.08 * city),
                                longitudeDelta: max(bounds.longitudeSpan * 1.6, 0.12 * city)
                            )
                        ),
                        on: mapView,
                        animated: !UIAccessibility.isReduceMotionEnabled,
                        visible: visible
                    )
                    mapView.deselectAnnotation(cluster, animated: false)
                    return
                }
                let span = mapView.region.span
                ScooterMapCameraPolicy.setRegionPreservingPerspective(
                    MKCoordinateRegion(
                        center: cluster.coordinate,
                        span: MKCoordinateSpan(
                            latitudeDelta: cluster.cluster.city == nil ? span.latitudeDelta / 4 : 0.08 * city,
                            longitudeDelta: cluster.cluster.city == nil ? span.longitudeDelta / 4 : 0.12 * city
                        )
                    ),
                    on: mapView,
                    animated: !UIAccessibility.isReduceMotionEnabled,
                    visible: visible
                )
                mapView.deselectAnnotation(cluster, animated: false)
                return
            }

            if let cluster = view.annotation as? MKClusterAnnotation {
                ScooterAnalytics.shared.track("cluster_select")
                showMembers(of: cluster, on: mapView)
                mapView.deselectAnnotation(cluster, animated: false)
                return
            }

            if let parking = view.annotation as? ScooterParkingAnnotation {
                // A bay MapKit resolves after a direct tap on something else does not replace it.
                if now < suppressMapKitSelectionUntil, appliedParkingID != parking.parking.id {
                    mapView.deselectAnnotation(parking, animated: false)
                    restoreDirectSelection(on: mapView)
                    return
                }
                publishParkingSelection(parking)
                return
            }
            if let station = view.annotation as? ScooterStationAnnotation {
                // A station MapKit resolves after a direct tap on something else does not replace it.
                if now < suppressMapKitSelectionUntil, appliedStationID != station.station.id {
                    mapView.deselectAnnotation(station, animated: false)
                    restoreDirectSelection(on: mapView)
                    return
                }
                publishStationSelection(station, on: mapView)
                return
            }
            guard let annotation = view.annotation as? ScooterMapAnnotation else { return }
            if Self.shouldSuppressMapKitSelection(
                candidateID: annotation.scooter.id,
                intendedID: directTapSelectionID,
                until: suppressMapKitSelectionUntil,
                now: now
            ) {
                mapView.deselectAnnotation(annotation, animated: false)
                restoreDirectSelection(on: mapView)
                return
            }
            if now >= suppressMapKitSelectionUntil {
                directTapSelectionID = nil
                suppressMapKitSelectionUntil = 0
            }
            publishSelection(annotation)
            updateLook(on: mapView)
        }

        func mapView(_ mapView: MKMapView, didDeselect view: MKAnnotationView) {
            if parent.isWalking, keepWalkSelection(of: view.annotation, on: mapView) { return }
            let now = ProcessInfo.processInfo.systemUptime
            guard now >= suppressMapKitSelectionUntil,
                  now >= suppressAllMapKitSelectionsUntil else { return }
            if let parking = view.annotation as? ScooterParkingAnnotation {
                guard appliedParkingID == parking.parking.id else { return }
                appliedParkingID = nil
                parent.onParkingSelectionChange(nil)
                return
            }
            if let station = view.annotation as? ScooterStationAnnotation {
                guard appliedStationID == station.station.id else { return }
                appliedStationID = nil
                parent.onStationSelectionChange(nil)
                updateStationLooks(on: mapView)
                return
            }
            guard let annotation = view.annotation as? ScooterMapAnnotation,
                  appliedSelectionID == annotation.scooter.id else { return }
            appliedSelectionID = nil
            parent.onSelectionChange(nil)
            updateLook(on: mapView)
        }

        // MARK: Walking route

        func mapView(_ mapView: MKMapView, rendererFor overlay: MKOverlay) -> MKOverlayRenderer {
            trail.renderer(for: overlay) ?? zoneLayer.renderer(for: overlay) ?? MKOverlayRenderer(overlay: overlay)
        }

        /// The zones in the colours of the map: lighter on a dark map and on satellite.
        func applyZones(on mapView: MKMapView) {
            zoneLayer.show(parent.zones, revision: parent.zonesRevision, isDark: isDark(mapView), on: mapView)
        }

        private func isDark(_ mapView: MKMapView) -> Bool {
            mapView.traitCollection.userInterfaceStyle == .dark || parent.mapStyle == .satellite
        }

        func updateTrailLook(on mapView: MKMapView) {
            trail.setDark(isDark(mapView))
        }

        /// The scooter walked to stands on its own, outside MapKit's clusters.
        func applyWalking(on mapView: MKMapView) {
            let held = parent.isWalking ? parent.selectedScooterID : nil
            guard held != heldScooterID else { return }
            let previous = heldScooterID
            heldScooterID = held
            for id in [previous, held].compactMap({ $0 }) {
                guard let annotation = annotationsByID[id],
                      let view = mapView.view(for: annotation) as? ScooterAnnotationView else { continue }
                view.setClusteringEnabled(id != held && clusteringEnabled == true)
            }
        }

        /// A new route is fitted on the map and then draws itself; a route
        /// found again on the way takes the old one's place as it is; the
        /// part walked goes; a route no longer wanted fades.
        func applyTrail(_ walkTrail: WalkTrail?, on mapView: MKMapView) {
            trail.setDark(isDark(mapView))
            guard let walkTrail else {
                pendingReveal = nil
                revealFallback?.cancel()
                trail.hide(on: mapView)
                return
            }
            guard walkTrail.revision != trail.revision else {
                trail.setWalked(walkTrail.walked)
                return
            }
            let animated = !UIAccessibility.isReduceMotionEnabled && mapView.window != nil
            let reveals = walkTrail.reveals && animated
            trail.show(walkTrail, on: mapView, drawn: reveals ? 0 : 1)
            pendingReveal = nil
            revealFallback?.cancel()
            guard walkTrail.reveals else { return }
            fitRoute(walkTrail, on: mapView, animated: animated)
            guard reveals else {
                // Fitted at once: the dots are spaced for where the camera is now.
                trail.mapDidMove(on: mapView)
                return
            }
            pendingReveal = (walkTrail.revision, ProcessInfo.processInfo.systemUptime)
            revealFallback = Task { @MainActor [weak self] in
                try? await Task.sleep(for: .seconds(WalkTrailLook.fitDuration))
                guard !Task.isCancelled else { return }
                self?.revealPendingRoute()
            }
        }

        private func revealPendingRoute() {
            guard pendingReveal != nil else { return }
            pendingReveal = nil
            revealFallback?.cancel()
            revealFallback = nil
            trail.revealRoute(animated: !UIAccessibility.isReduceMotionEnabled)
        }

        /// Shows the whole route between the search bar and the dock, or
        /// beside the panel, turned and tilted as the map is, no closer than
        /// street level.
        private func fitRoute(_ walkTrail: WalkTrail, on mapView: MKMapView, animated: Bool) {
            focusUnderWay = nil
            fit(walkTrail.points.map(\.coordinate), on: mapView, animated: animated)
        }

        /// A cluster opens onto its scooters. Beside a panel or a fold they
        /// are fitted like a route into the part of the map left visible; on
        /// a phone MapKit shows them, as it always has. With Reduce Motion
        /// the map cuts there instead of zooming.
        private func showMembers(of cluster: MKClusterAnnotation, on mapView: MKMapView) {
            focusUnderWay = nil
            let animated = !UIAccessibility.isReduceMotionEnabled
            guard movedMargins != nil else {
                mapView.showAnnotations(cluster.memberAnnotations, animated: animated)
                return
            }
            fit(cluster.memberAnnotations.map(\.coordinate), on: mapView, animated: animated)
        }

        private func fit(_ coordinates: [CLLocationCoordinate2D], on mapView: MKMapView, animated: Bool) {
            let bounds = mapView.bounds
            guard bounds.width > 0, bounds.height > 0, let first = coordinates.first else { return }
            var band = visibleRect(of: mapView)
            // MapKit frames a region within the map's layout margins, which a
            // panel or a fold moves past it.
            var frame = bounds
            if movedMargins != nil {
                frame = bounds.inset(by: mapView.layoutMargins)
                band = band.intersection(frame)
            }
            var visible = band.insetBy(dx: WalkTrailLook.fitMargin, dy: WalkTrailLook.fitMargin)
            // With very little room left, the margin goes first.
            if visible.width < 88 || visible.height < 88 { visible = band }
            if visible.isNull || visible.width < 44 || visible.height < 44 { visible = frame }
            // Street level is a phone's: measured across the map's width, as
            // locating shows it across the shorter side of a larger one.
            let minimumScale = MKMapPointsPerMeterAtLatitude(first.latitude)
                * WalkTrailLook.closestFitWidth
                * ScooterMapCameraPolicy.spanScale(across: bounds.width) / Double(bounds.width)
            guard let rect = ScooterMapCameraPolicy.rect(
                fitting: coordinates.map { MKMapPoint($0) },
                heading: mapView.camera.heading,
                size: frame.size,
                visible: visible.offsetBy(dx: -frame.minX, dy: -frame.minY),
                minimumScale: minimumScale
            ) else { return }
            ScooterMapCameraPolicy.setRegionPreservingPerspective(
                MKCoordinateRegion(rect),
                on: mapView,
                animated: animated
            )
        }

        /// MapKit deselects what a tap on the empty map leaves behind, and
        /// what it takes off the map to cluster again. During a walk its
        /// scooter or bay is selected again. Returns whether the deselection
        /// is answered here, and so not passed on as the card closing.
        private func keepWalkSelection(of annotation: MKAnnotation?, on mapView: MKMapView) -> Bool {
            if let scooter = annotation as? ScooterMapAnnotation {
                let id = scooter.scooter.id
                guard id == appliedSelectionID else { return false }
                // The walk went on with the same scooter under a new id, which
                // the map selects next: the old one leaving closes nothing.
                guard id == parent.selectedScooterID else { return true }
                Task { @MainActor [weak self, weak mapView] in
                    guard let self, let mapView, parent.isWalking, appliedSelectionID == id,
                          let annotation = annotationsByID[id],
                          !mapView.selectedAnnotations.contains(where: { $0 === annotation }) else { return }
                    mapView.selectAnnotation(annotation, animated: false)
                }
                return true
            }
            if let parking = annotation as? ScooterParkingAnnotation {
                let id = parking.parking.id
                guard id == appliedParkingID, id == parent.selectedParkingID else { return false }
                Task { @MainActor [weak self, weak mapView] in
                    guard let self, let mapView, parent.isWalking, appliedParkingID == id,
                          let annotation = parkingAnnotationsByID[id],
                          !mapView.selectedAnnotations.contains(where: { $0 === annotation }) else { return }
                    mapView.selectAnnotation(annotation, animated: false)
                }
                return true
            }
            if let station = annotation as? ScooterStationAnnotation {
                let id = station.station.id
                guard id == appliedStationID, id == parent.selectedStationID else { return false }
                Task { @MainActor [weak self, weak mapView] in
                    guard let self, let mapView, parent.isWalking, appliedStationID == id,
                          let annotation = stationAnnotationsByID[id],
                          !mapView.selectedAnnotations.contains(where: { $0 === annotation }) else { return }
                    mapView.selectAnnotation(annotation, animated: false)
                }
                return true
            }
            return false
        }
    }
}

/// A map that says when its safe area changes, which MapKit doesn't.
final class SafeAreaReportingMapView: MKMapView {
    var safeAreaDidChange: ((MKMapView) -> Void)?

    override func safeAreaInsetsDidChange() {
        super.safeAreaInsetsDidChange()
        safeAreaDidChange?(self)
    }
}

final class ScooterParkingAnnotation: NSObject, MKAnnotation {
    static let reuseIdentifier = "scooter-parking"
    let parking: ScooterParking
    var coordinate: CLLocationCoordinate2D { parking.coordinate }
    var title: String? { parking.bayTitle }
    var subtitle: String? { parking.name }
    init(parking: ScooterParking) { self.parking = parking; super.init() }
}

/// A bike station's sign. Its bikes change in place; a station that moves is drawn again.
final class ScooterStationAnnotation: NSObject, MKAnnotation {
    var station: ScooterBikeStation
    let coordinate: CLLocationCoordinate2D
    var title: String? { station.title }
    var subtitle: String? { station.place }
    init(station: ScooterBikeStation) {
        self.station = station
        coordinate = station.coordinate
        super.init()
    }
}

final class SearchedAddressAnnotation: NSObject, MKAnnotation {
    static let reuseIdentifier = "searched-address"

    let coordinate: CLLocationCoordinate2D
    let title: String?

    init(destination: MapDestination) {
        coordinate = destination.point.coordinate
        title = destination.title
        super.init()
    }
}

final class ScooterMapAnnotation: NSObject, MKAnnotation {
    @objc dynamic var coordinate: CLLocationCoordinate2D
    private(set) var scooter: Scooter
    private(set) var mapPoint: MKMapPoint
    /// How the marker draws this scooter. The map's coordinator sets these
    /// for every scooter; the marker shows what it finds.
    var look = ScooterDotLook()
    var isStyled = false
    var usesDarkArt = false
    /// From the origin; nil without one.
    var metres: CLLocationDistance?
    /// The name beside the dot, and where it sits from the centre of the dot.
    var pill: ScooterNamePillView.Content?
    var pillOrigin = CGPoint.zero
    /// The dot is off the map or under the dock, or its name would be cut
    /// or lie on another: the name is not shown.
    var pillIsCovered = false

    init(scooter: Scooter) {
        self.scooter = scooter
        coordinate = scooter.coordinate
        mapPoint = MKMapPoint(scooter.coordinate)
        super.init()
    }

    @discardableResult
    func update(with scooter: Scooter) -> Bool {
        guard self.scooter != scooter else { return false }
        let coordinateChanged = coordinate.latitude != scooter.latitude ||
            coordinate.longitude != scooter.longitude
        self.scooter = scooter
        if coordinateChanged {
            coordinate = scooter.coordinate
            mapPoint = MKMapPoint(scooter.coordinate)
        }
        return true
    }
}

final class ScooterServerClusterAnnotation: NSObject, MKAnnotation {
    static let reuseIdentifier = "server-scooter-cluster"

    @objc dynamic var coordinate: CLLocationCoordinate2D
    private(set) var cluster: ScooterCluster

    init(cluster: ScooterCluster) {
        self.cluster = cluster
        coordinate = cluster.coordinate
        super.init()
    }

    @discardableResult
    func update(with cluster: ScooterCluster) -> Bool {
        guard self.cluster != cluster else { return false }
        let coordinateChanged = coordinate.latitude != cluster.latitude ||
            coordinate.longitude != cluster.longitude
        self.cluster = cluster
        if coordinateChanged {
            coordinate = cluster.coordinate
        }
        return true
    }
}

/// A scooter, or a group of them, where it was last seen while the server
/// collects it again.
final class ScooterLastSeenAnnotation: NSObject, MKAnnotation {
    static let reuseIdentifier = "last-seen-scooter"

    enum Mark: Equatable {
        /// With what is known of its app's faded scooters: what its tip says, and whether it breathes.
        /// A bike's is a rounded square, as its own marker is.
        case scooter(ScooterProvider?, status: ScooterLastSeenStatus? = nil, isBike: Bool = false)
        /// The number in the ring, and the provider with the most of them, whose colour the ring takes;
        /// it breathes while new positions of any app among them are on their way.
        case group(count: Int, provider: ScooterProvider?, updating: Bool = false)

        static func group(of cluster: ScooterCluster, statuses: [ScooterProvider: ScooterLastSeenStatus] = [:]) -> Mark {
            let leading = ScooterProvider.allCases.max { first, second in
                (cluster.providers[first.rawValue] ?? 0) < (cluster.providers[second.rawValue] ?? 0)
            }
            return .group(
                count: cluster.count,
                provider: leading.flatMap { cluster.providers[$0.rawValue] == nil ? nil : $0 },
                updating: cluster.providers.keys.contains { id in
                    ScooterProvider(rawValue: id).flatMap { statuses[$0]?.updating } == true
                }
            )
        }

        /// New positions of its app, or of an app among the group, are on their way.
        var isUpdating: Bool {
            switch self {
            case let .scooter(_, status, _): status?.updating == true
            case let .group(_, _, updating): updating
            }
        }
    }

    /// "v:" and the scooter's id, or "c:" and the group's.
    let id: String
    @objc dynamic var coordinate: CLLocationCoordinate2D
    private(set) var mark: Mark

    init(id: String, coordinate: CLLocationCoordinate2D, mark: Mark) {
        self.id = id
        self.coordinate = coordinate
        self.mark = mark
        super.init()
    }

    @discardableResult
    func update(coordinate: CLLocationCoordinate2D, mark: Mark) -> Bool {
        let coordinateChanged = self.coordinate.latitude != coordinate.latitude ||
            self.coordinate.longitude != coordinate.longitude
        guard coordinateChanged || self.mark != mark else { return false }
        if coordinateChanged { self.coordinate = coordinate }
        self.mark = mark
        return true
    }
}

final class ScooterAnnotationView: MKAnnotationView {
    static let reuseIdentifier = "scooter"
    static let clusteringIdentifier = "scooters"
    static let selectedMarkerZPriority = MKAnnotationViewZPriority(rawValue: 900)
    /// The dot is far smaller than a finger; the marker around it is not.
    static let markerSize = CGSize(width: 44, height: 44)

    private let dotLayer = CALayer()
    private var pillView: ScooterNamePillView?
    /// The picture the marker shows: the dot with its ring and its glow.
    private(set) var art: ScooterDotArt.Key?
    /// All that the marker draws, as it last drew it.
    private struct Drawing: Equatable {
        let art: ScooterDotArt.Key
        let offset: CGPoint
        let strength: Double
        let zPriority: Float
        let pill: ScooterNamePillView.Content?
        let pillOrigin: CGPoint
    }
    private var drawn: Drawing?
    /// How far the dot and its name stand from the scooter's place, where it shares that place with others
    /// (ScooterMapLook.spread). Drawn inside the marker rather than as its centerOffset: MapKit answers each
    /// change of a marker's centerOffset by placing every marker of the map in depth again, which made each
    /// step of a zoom or a turn cost the square of the scooters spread on the screen (34% of the main thread
    /// in Paris, 2 December 2026).
    private(set) var dotOffset: CGPoint = .zero

    override var annotation: MKAnnotation? {
        didSet {
            // MapKit's own init sets it before configureView gives the marker its size and depth and draws it.
            if dotLayer.superlayer != nil { refreshAppearance() }
        }
    }

    override init(annotation: MKAnnotation?, reuseIdentifier: String?) {
        super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
        configureView()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        configureView()
    }

    private func configureView() {
        bounds = CGRect(origin: .zero, size: Self.markerSize)
        centerOffset = .zero
        setClusteringEnabled(false)
        zPriority = .defaultUnselected
        selectedZPriority = Self.selectedMarkerZPriority
        canShowCallout = false
        backgroundColor = .clear

        // The glow and the name reach beyond the marker.
        layer.masksToBounds = false
        layer.addSublayer(dotLayer)

        isAccessibilityElement = true
        accessibilityTraits = .button
        refreshAppearance()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        dotLayer.position = dotCentre
        CATransaction.commit()
    }

    /// The centre of the dot as drawn, in the marker's own coordinates.
    var dotCentre: CGPoint {
        CGPoint(x: bounds.midX + dotOffset.x, y: bounds.midY + dotOffset.y)
    }

    /// The target of a touch, and what VoiceOver frames, is the marker's square around the dot where it is drawn.
    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        bounds.offsetBy(dx: dotOffset.x, dy: dotOffset.y).contains(point)
    }

    override var accessibilityFrame: CGRect {
        get { UIAccessibility.convertToScreenCoordinates(bounds.offsetBy(dx: dotOffset.x, dy: dotOffset.y), in: self) }
        set { super.accessibilityFrame = newValue }
    }

    override func prepareForReuse() {
        super.prepareForReuse()
        art = nil
        drawn = nil
        dotOffset = .zero
        dotLayer.removeAllAnimations()
        dotLayer.contents = nil
        pillView?.removeFromSuperview()
        pillView = nil
        centerOffset = .zero
        zPriority = .defaultUnselected
        accessibilityTraits = .button
    }

    /// The name beside the dot, in the marker's own coordinates.
    var pillFrame: CGRect? {
        pillView?.frame
    }

    func setClusteringEnabled(_ enabled: Bool) {
        clusteringIdentifier = enabled ? Self.clusteringIdentifier : nil
        collisionMode = enabled ? .circle : .none
        displayPriority = enabled ? .defaultHigh : .required
    }

    func refreshAppearance() {
        refreshLook(animated: false)
    }

    // What VoiceOver reads of the scooter is written when it is asked for, in the language and with the distance of
    // that moment. Written for every marker each time one was drawn, it took most of the time a marker takes to come
    // onto the map, for riders who never hear it (25 December 2026).

    override var accessibilityLabel: String? {
        get {
            guard let scooter = (annotation as? ScooterMapAnnotation)?.scooter else { return super.accessibilityLabel }
            return String(
                format: scooter.named,
                scooter.providerInfo?.name ?? ScooterProvider.name(ofUnknown: scooter.provider)
            )
        }
        set { super.accessibilityLabel = newValue }
    }

    override var accessibilityValue: String? {
        get {
            guard let scooterAnnotation = annotation as? ScooterMapAnnotation else { return super.accessibilityValue }
            let scooter = scooterAnnotation.scooter
            var details: [String] = []
            if let metres = scooterAnnotation.metres, metres.isFinite {
                details.append(String(
                    format: String(localized: "≈%1$lld min walk · %2$@"),
                    Int64(ScooterMapLook.walkingMinutes(metres: metres)),
                    Scooter.formattedLength(meters: metres)
                ))
            }
            if let battery = scooter.battery {
                let batteryValue = String(
                    format: String(localized: "%lld percent"),
                    Int64(battery)
                )
                details.append("\(String(localized: "Battery")): \(batteryValue)")
            } else if scooter.kind == .bike {
                details.append(String(localized: "Pedal bike"))
            }
            if let range = scooter.formattedRange {
                details.append("\(String(localized: "Estimated range")): \(range)")
            }
            return details.isEmpty ? nil : details.joined(separator: ", ")
        }
        set { super.accessibilityValue = newValue }
    }

    override var accessibilityHint: String? {
        get { (annotation as? ScooterMapAnnotation)?.scooter.kind.detailsHint ?? super.accessibilityHint }
        set { super.accessibilityHint = newValue }
    }

    /// Draws the dot, its place among the others and its name as the
    /// annotation has them now, unless it shows them already: a marker
    /// coming onto the map is asked for them by MapKit, by its annotation and
    /// by the map's coordinator in turn.
    func refreshLook(animated: Bool) {
        guard let scooterAnnotation = annotation as? ScooterMapAnnotation else { return }
        let look = scooterAnnotation.look
        let key = ScooterDotArt.Key(
            provider: scooterAnnotation.scooter.providerInfo,
            diameter: look.diameter,
            state: look.state,
            showsInitials: look.showsInitials,
            isDark: scooterAnnotation.usesDarkArt,
            isBike: scooterAnnotation.scooter.isBike
        )
        let pill = scooterAnnotation.pillIsCovered ? nil : scooterAnnotation.pill
        let drawing = Drawing(
            art: key, offset: look.offset, strength: look.strength, zPriority: look.zPriority,
            pill: pill, pillOrigin: pill == nil ? .zero : scooterAnnotation.pillOrigin
        )
        guard drawing != drawn else { return }
        drawn = drawing

        CATransaction.begin()
        CATransaction.setDisableActions(!animated)
        CATransaction.setAnimationDuration(0.22)
        if key != art {
            art = key
            let image = ScooterDotArt.image(for: key)
            dotLayer.contents = image.cgImage
            dotLayer.contentsScale = image.scale
            dotLayer.bounds = CGRect(origin: .zero, size: image.size)
        }
        dotOffset = look.offset
        dotLayer.position = dotCentre
        dotLayer.opacity = Float(look.strength)
        CATransaction.commit()

        if zPriority.rawValue != look.zPriority {
            zPriority = MKAnnotationViewZPriority(rawValue: look.zPriority)
        }
        showPill(pill, at: scooterAnnotation.pillOrigin, animated: animated)
    }

    private func showPill(_ content: ScooterNamePillView.Content?, at origin: CGPoint, animated: Bool) {
        guard let content else {
            pillView?.removeFromSuperview()
            pillView = nil
            return
        }
        let frame = CGRect(
            x: dotCentre.x + origin.x,
            y: dotCentre.y + origin.y,
            width: content.width,
            height: content.height
        )
        guard let pillView else {
            let pill = ScooterNamePillView()
            pill.show(content)
            pill.frame = frame
            addSubview(pill)
            pillView = pill
            if animated {
                pill.alpha = 0
                UIView.animate(withDuration: 0.2) { pill.alpha = 1 }
            }
            return
        }
        pillView.show(content)
        if animated, pillView.frame != frame {
            UIView.animate(withDuration: 0.2) { pillView.frame = frame }
        } else {
            pillView.frame = frame
        }
    }

    /// The dot comes up from nothing, later the farther it is from the origin
    /// (1.5 ms a metre), and the names follow once the dots are there.
    func lightUp() {
        guard let scooterAnnotation = annotation as? ScooterMapAnnotation else { return }
        let delay = min(1.2, max(0, scooterAnnotation.metres ?? 0) * 0.0015)

        let fade = CABasicAnimation(keyPath: "opacity")
        fade.fromValue = 0
        let grow = CABasicAnimation(keyPath: "transform.scale")
        grow.fromValue = 0.2
        let appear = CAAnimationGroup()
        appear.animations = [fade, grow]
        appear.duration = 0.62
        appear.beginTime = dotLayer.convertTime(CACurrentMediaTime(), from: nil) + delay
        appear.fillMode = .backwards
        appear.timingFunction = CAMediaTimingFunction(controlPoints: 0.22, 1, 0.36, 1)
        dotLayer.add(appear, forKey: "light-up")

        guard let pillView else { return }
        let name = CABasicAnimation(keyPath: "opacity")
        name.fromValue = 0
        name.duration = 0.52
        name.beginTime = pillView.layer.convertTime(CACurrentMediaTime(), from: nil) + 0.9
        name.fillMode = .backwards
        pillView.layer.add(name, forKey: "name-in")
    }

    override func setSelected(_ selected: Bool, animated: Bool) {
        super.setSelected(selected, animated: animated)
        if selected {
            accessibilityTraits.insert(.selected)
        } else {
            accessibilityTraits.remove(.selected)
        }
    }
}

/// A cluster or a city total: a soft glowing disc with its number, in the
/// family of the dots.
final class ScooterClusterAnnotationView: MKAnnotationView {
    static let reuseIdentifier = "scooter-cluster"

    private let discLayer = CALayer()
    private let countLabel = UILabel()
    private(set) var art: ScooterDotArt.ClusterKey?
    private var renderedProviderCounts: [ScooterProvider: Int] = [:]
    private var renderedCount = 0
    private var renderedCity: String?
    /// Dark appearance, and the satellite picture in either appearance.
    var usesDarkArt = false {
        didSet {
            if usesDarkArt != oldValue { refreshArt() }
        }
    }
    /// The vehicles shown, whose words VoiceOver reads: "40 bikes", "Zürich, 1’288 vehicles".
    var kinds = ScooterVehicleChoice.scooters {
        didSet {
            if kinds != oldValue { refreshAccessibility() }
        }
    }

    override var annotation: MKAnnotation? {
        didSet { refreshAppearance() }
    }

    override init(annotation: MKAnnotation?, reuseIdentifier: String?) {
        super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
        configureView()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        configureView()
    }

    private func configureView() {
        bounds = CGRect(x: 0, y: 0, width: 48, height: 48)
        centerOffset = .zero
        collisionMode = .circle
        displayPriority = .required
        zPriority = .defaultUnselected
        selectedZPriority = .defaultUnselected
        canShowCallout = false

        layer.masksToBounds = false
        layer.addSublayer(discLayer)

        countLabel.textAlignment = .center
        // Four digits fit; a larger city total shrinks instead of being cut off.
        countLabel.adjustsFontSizeToFitWidth = true
        countLabel.baselineAdjustment = .alignCenters
        Self.sizeCount(countLabel, for: traitCollection)
        registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (view: ScooterClusterAnnotationView, _) in
            Self.sizeCount(view.countLabel, for: view.traitCollection)
        }
        addSubview(countLabel)

        isAccessibilityElement = true
        accessibilityTraits = .button
        accessibilityHint = Self.accessibilityHint(kinds: kinds)
    }

    /// Writes what VoiceOver reads of the total again, in the language the
    /// app is now shown in.
    func refreshAccessibility() {
        accessibilityLabel = Self.accessibilityLabel(count: renderedCount, city: renderedCity, kinds: kinds)
        accessibilityHint = Self.accessibilityHint(kinds: kinds)
    }

    static func accessibilityHint(kinds: ScooterVehicleChoice) -> String {
        kinds.words(
            scooters: String(localized: "Zooms in to show individual scooters"),
            bikes: String(localized: "Zooms in to show individual bikes"),
            vehicles: String(localized: "Zooms in to show individual vehicles")
        )
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        discLayer.position = CGPoint(x: bounds.midX, y: bounds.midY)
        CATransaction.commit()
        let diameter = art?.diameter ?? 36
        countLabel.bounds = CGRect(x: 0, y: 0, width: diameter - 8, height: diameter - 8)
        countLabel.center = CGPoint(x: bounds.midX, y: bounds.midY)
    }

    func refreshAppearance() {
        var providerCounts: [ScooterProvider: Int] = [:]
        providerCounts.reserveCapacity(ScooterProvider.allCases.count)
        let count: Int
        // Only a city total has a name.
        var city: String?

        if let cluster = annotation as? MKClusterAnnotation {
            for case let member as ScooterMapAnnotation in cluster.memberAnnotations {
                if let provider = member.scooter.providerInfo {
                    providerCounts[provider, default: 0] += 1
                }
            }
            count = cluster.memberAnnotations.count
        } else if let annotation = annotation as? ScooterServerClusterAnnotation {
            for (providerID, providerCount) in annotation.cluster.providers {
                if let provider = ScooterProvider(rawValue: providerID) {
                    providerCounts[provider, default: 0] += providerCount
                }
            }
            count = annotation.cluster.count
            city = annotation.cluster.city
        } else {
            return
        }

        // A reused view with the same numbers must not keep another city's name.
        guard count != renderedCount || providerCounts != renderedProviderCounts || city != renderedCity else {
            return
        }
        renderedCount = count
        renderedProviderCounts = providerCounts
        renderedCity = city
        // Where totals touch, as neighbouring countries do zoomed out, the larger is drawn over the smaller.
        zPriority = MKAnnotationViewZPriority(rawValue: Float(500 + log10(Double(count) + 1) * 60))
        countLabel.text = "\(count)"
        accessibilityLabel = Self.accessibilityLabel(count: count, city: city, kinds: kinds)
        refreshArt()
    }

    /// The disc grows with the digits of its number and glows in the colour
    /// of the provider with the most scooters in it.
    private func refreshArt() {
        let leading = ScooterProvider.allCases.max { first, second in
            (renderedProviderCounts[first] ?? 0) < (renderedProviderCounts[second] ?? 0)
        }
        let key = ScooterDotArt.ClusterKey(
            provider: leading.flatMap { renderedProviderCounts[$0] == nil ? nil : $0 },
            diameter: Self.diameter(count: renderedCount),
            isDark: usesDarkArt
        )
        countLabel.textColor = Self.countColor(isDark: usesDarkArt)
        guard key != art else { return }
        art = key
        let image = ScooterDotArt.clusterImage(for: key)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        discLayer.contents = image.cgImage
        discLayer.contentsScale = image.scale
        discLayer.bounds = CGRect(origin: .zero, size: image.size)
        CATransaction.commit()
        setNeedsLayout()
    }

    static func diameter(count: Int) -> CGFloat {
        count < 100 ? 36 : count < 1_000 ? 40 : 44
    }

    /// The count grows with the reader's text size as far as its disc
    /// allows; the disc keeps its size, so the map is laid out as before.
    /// A long number shrinks to fit, but never below its smallest size at
    /// the standard text size.
    static func sizeCount(_ label: UILabel, for traits: UITraitCollection) {
        let scale = ScooterMapLook.textScale(for: traits.preferredContentSizeCategory)
        label.font = .monospacedDigitSystemFont(ofSize: 13 * scale, weight: .bold)
        label.minimumScaleFactor = 0.6 / scale
    }

    static func countColor(isDark: Bool) -> UIColor {
        isDark
            ? UIColor(red: 0.957, green: 0.961, blue: 0.969, alpha: 1)
            : UIColor(red: 0.063, green: 0.075, blue: 0.102, alpha: 1)
    }

    /// "Zürich, 1’288 scooters" for a city total, so a rider who cannot see the
    /// map can pick a city; "40 scooters", or "One scooter", for any other cluster.
    static func accessibilityLabel(count: Int, city: String?, kinds: ScooterVehicleChoice = .scooters) -> String {
        guard let city, !city.isEmpty else {
            if count == 1 {
                return kinds.words(
                    scooters: String(localized: "One scooter"),
                    bikes: String(localized: "One bike"),
                    vehicles: String(localized: "One vehicle")
                )
            }
            return String(
                format: kinds.words(
                    scooters: String(localized: "%@ scooters"),
                    bikes: String(localized: "%@ bikes"),
                    vehicles: String(localized: "%@ vehicles")
                ),
                count.formatted(.number.locale(ScooterLanguage.current.locale))
            )
        }
        if count == 1 {
            return String(
                format: kinds.words(
                    scooters: String(localized: "%@, one scooter"),
                    bikes: String(localized: "%@, one bike"),
                    vehicles: String(localized: "%@, one vehicle")
                ),
                city
            )
        }
        return String(
            format: kinds.words(
                scooters: String(localized: "%@, %lld scooters"),
                bikes: String(localized: "%@, %lld bikes"),
                vehicles: String(localized: "%@, %lld vehicles")
            ),
            locale: ScooterLanguage.current.locale,
            city,
            Int64(count)
        )
    }
}

/// A scooter where it was last seen, or a group of them: faded under every other marker, breathing in
/// size and light while new positions of its app are on their way, and still when nothing is coming
/// for it. A tap goes through it to the map, which opens the tip of a single one (Coordinator.showFadedTip);
/// VoiceOver reads a single one as its tip says it, and passes a group by.
final class ScooterLastSeenView: MKAnnotationView {
    /// How it breathes: between these strengths and sizes, one way in `breath` seconds and back, as on the web.
    struct Breath: Equatable {
        let faintest: Float
        let strongest: Float
        let smallest: CGFloat
        let largest: CGFloat
    }

    /// From 8 to 12 pt of a 10 pt light: plain enough to be seen, small enough not to pass for a scooter.
    static let dotBreath = Breath(faintest: 0.25, strongest: 0.75, smallest: 0.8, largest: 1.2)
    static let groupBreath = Breath(faintest: 0.45, strongest: 0.85, smallest: 0.95, largest: 1.05)
    static let breath: CFTimeInterval = 1.4
    /// Nothing is on its way for it: it stands still.
    static let idleDot: Float = 0.42
    static let idleGroup: Float = 0.6
    /// New positions are on their way, and Reduce Motion is on: it stands still, a little stronger.
    static let still: Float = 0.55

    /// The picture and the number, which breathe together.
    private let content = UIView()
    private let artLayer = CALayer()
    private let countLabel = UILabel()
    /// Dark appearance, and the satellite picture in either appearance.
    var usesDarkArt = false {
        didSet {
            if usesDarkArt != oldValue { refreshAppearance() }
        }
    }

    override var annotation: MKAnnotation? {
        didSet { refreshAppearance() }
    }

    override init(annotation: MKAnnotation?, reuseIdentifier: String?) {
        super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
        configureView()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        configureView()
    }

    private func configureView() {
        bounds = CGRect(x: 0, y: 0, width: 44, height: 44)
        centerOffset = .zero
        // Under every other marker, and never hiding one, hidden or gathered with them.
        zPriority = .min
        selectedZPriority = .min
        displayPriority = .required
        collisionMode = .none
        clusteringIdentifier = nil
        canShowCallout = false
        isEnabled = false
        isUserInteractionEnabled = false
        isAccessibilityElement = false
        accessibilityElementsHidden = true
        accessibilityTraits = .staticText
        backgroundColor = .clear

        content.isUserInteractionEnabled = false
        content.layer.masksToBounds = false
        content.layer.addSublayer(artLayer)
        countLabel.textAlignment = .center
        countLabel.adjustsFontSizeToFitWidth = true
        countLabel.baselineAdjustment = .alignCenters
        ScooterClusterAnnotationView.sizeCount(countLabel, for: traitCollection)
        registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (view: ScooterLastSeenView, _) in
            ScooterClusterAnnotationView.sizeCount(view.countLabel, for: view.traitCollection)
        }
        content.addSubview(countLabel)
        addSubview(content)

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(reduceMotionDidChange),
            name: UIAccessibility.reduceMotionStatusDidChangeNotification,
            object: nil
        )
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        content.frame = bounds
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        artLayer.position = CGPoint(x: bounds.midX, y: bounds.midY)
        CATransaction.commit()
        let diameter = artLayer.bounds.width
        countLabel.bounds = CGRect(x: 0, y: 0, width: max(0, diameter - 8), height: max(0, diameter - 8))
        countLabel.center = CGPoint(x: bounds.midX, y: bounds.midY)
    }

    // The breath stops while the view is out of a window, so it starts again when the view is back.
    override func didMoveToWindow() {
        super.didMoveToWindow()
        breathe()
    }

    @objc private func reduceMotionDidChange() {
        breathe()
    }

    // As its tip says it, "Ryde · last seen 02:46", "May have moved since", written when VoiceOver asks, as a live
    // scooter's: in the language and on the day of that moment.

    override var accessibilityLabel: String? {
        get { tip?.title }
        set {}
    }

    override var accessibilityValue: String? {
        get { tip?.body }
        set {}
    }

    private var tip: ScooterLastSeenTip? {
        guard case let .scooter(provider?, status?, _) = (annotation as? ScooterLastSeenAnnotation)?.mark else { return nil }
        return ScooterLastSeenTip(provider: provider, status: status)
    }

    func refreshAppearance() {
        guard let annotation = annotation as? ScooterLastSeenAnnotation else { return }
        let image: UIImage
        switch annotation.mark {
        case let .scooter(provider, status, isBike):
            image = ScooterDotArt.lastSeenImage(for: .init(provider: provider, isDark: usesDarkArt, isBike: isBike))
            countLabel.isHidden = true
            isAccessibilityElement = provider != nil && status != nil
            accessibilityElementsHidden = !isAccessibilityElement
        case let .group(count, provider, _):
            image = ScooterDotArt.lastSeenClusterImage(for: .init(
                provider: provider,
                diameter: ScooterClusterAnnotationView.diameter(count: count),
                isDark: usesDarkArt
            ))
            countLabel.text = "\(count)"
            countLabel.textColor = ScooterClusterAnnotationView.countColor(isDark: usesDarkArt)
            countLabel.isHidden = false
            isAccessibilityElement = false
            accessibilityElementsHidden = true
        }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        artLayer.contents = image.cgImage
        artLayer.contentsScale = image.scale
        artLayer.bounds = CGRect(origin: .zero, size: image.size)
        CATransaction.commit()
        setNeedsLayout()
        breathe()
    }

    /// How it stands now: breathing, or still at a strength.
    enum Pose: Equatable {
        case breathing(Breath)
        case still(Float)
    }

    /// Breathing only while new positions of its app are on their way, and never with Reduce Motion.
    static func pose(for mark: ScooterLastSeenAnnotation.Mark, reduceMotion: Bool) -> Pose {
        let isGroup = if case .group = mark { true } else { false }
        guard mark.isUpdating else { return .still(isGroup ? idleGroup : idleDot) }
        if reduceMotion { return .still(still) }
        return .breathing(isGroup ? groupBreath : dotBreath)
    }

    /// Every faded marker that breathes does so in step with the others, whenever it appeared,
    /// so starting its breath again does not show.
    private func breathe() {
        guard let mark = (annotation as? ScooterLastSeenAnnotation)?.mark else { return }
        let layer = content.layer
        layer.removeAnimation(forKey: "breath")
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }
        switch Self.pose(for: mark, reduceMotion: UIAccessibility.isReduceMotionEnabled) {
        case let .still(strength):
            layer.opacity = strength
        case let .breathing(breath):
            layer.opacity = breath.faintest
            // The breath stops out of a window; didMoveToWindow starts it again.
            guard window != nil else { return }
            let light = CABasicAnimation(keyPath: "opacity")
            light.fromValue = breath.faintest
            light.toValue = breath.strongest
            let size = CABasicAnimation(keyPath: "transform.scale")
            size.fromValue = breath.smallest
            size.toValue = breath.largest
            let group = CAAnimationGroup()
            group.animations = [light, size]
            group.duration = Self.breath
            group.autoreverses = true
            group.repeatCount = .infinity
            group.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
            // Kept while the app is away, and begun at the same moment as every other's.
            group.isRemovedOnCompletion = false
            let now = layer.convertTime(CACurrentMediaTime(), from: nil)
            group.beginTime = now - now.truncatingRemainder(dividingBy: 2 * Self.breath)
            layer.add(group, forKey: "breath")
        }
    }
}
