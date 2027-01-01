import CoreLocation
import Foundation
import MapKit
import Observation

enum ScooterLocationPolicy {
    static let preferredAccuracy: CLLocationAccuracy = 200
    static let fallbackAccuracy: CLLocationAccuracy = 1_000
    static let maximumAge: TimeInterval = 30

    static func isAcceptable(
        _ location: CLLocation,
        maximumAccuracy: CLLocationAccuracy
    ) -> Bool {
        location.horizontalAccuracy >= 0 &&
            location.horizontalAccuracy <= maximumAccuracy &&
            abs(location.timestamp.timeIntervalSinceNow) <= maximumAge
    }

    static func bestCandidate(
        in locations: [CLLocation],
        maximumAccuracy: CLLocationAccuracy = fallbackAccuracy
    ) -> CLLocation? {
        locations
            .filter { isAcceptable($0, maximumAccuracy: maximumAccuracy) }
            .min(by: { $0.horizontalAccuracy < $1.horizontalAccuracy })
    }

    /// How old the phone's last fix may be for the map to open on its
    /// scooters while a fresh fix is found: a phone taken out of a pocket
    /// keeps one from a few minutes ago, a short walk away.
    static let recentAge: TimeInterval = 600

    /// Whether the phone's last fix is one the map may open on while it waits
    /// for a fresh one: as precise as a fix it takes, and at most `recentAge`
    /// old. It is not the rider's position: the fresh fix still has to be
    /// acceptable.
    static func isRecent(_ location: CLLocation, now: Date = Date()) -> Bool {
        location.horizontalAccuracy >= 0 &&
            location.horizontalAccuracy <= preferredAccuracy &&
            abs(location.timestamp.timeIntervalSince(now)) <= recentAge
    }
}

enum NearbyOrigin: Equatable, Sendable {
    case searchedDestination(MapDestination)
    case userLocation(GeoPoint)

    var point: GeoPoint {
        switch self {
        case let .searchedDestination(destination):
            destination.point
        case let .userLocation(point):
            point
        }
    }
}

extension MapFocusRequest {
    /// Moves the map to the point and keeps the zoom it has: there is no span to fit.
    static func center(_ point: GeoPoint, token: Int) -> MapFocusRequest {
        MapFocusRequest(point: point, token: token, latitudinalMeters: 0, longitudinalMeters: 0)
    }

    var keepsZoom: Bool {
        latitudinalMeters <= 0 || longitudinalMeters <= 0
    }
}

@MainActor
@Observable
final class ScooterMapModel: NSObject, @MainActor CLLocationManagerDelegate {
    static let switzerlandCenter = ScooterMapStart.switzerlandCenter
    /// Where the app's map opens: the covered city nearest the iPhone's time zone (ScooterStartPlace).
    static let start = ScooterStartPlace.start(forTimeZone: TimeZone.current.identifier)
    static var initialRegion: MKCoordinateRegion { start.region }

    private(set) var vehicles: [Scooter] = [] {
        didSet {
            guard !isApplyingResponse else { return }
            rebuildVehicleIndex()
            rebuildMapScooters()
            rebuildVisibleCounts()
        }
    }
    private(set) var clusters: [ScooterCluster] = [] {
        didSet {
            guard !isApplyingResponse else { return }
            rebuildMapClusters()
            rebuildVisibleCounts()
        }
    }
    /// While the server collects an app's map again, where the scooters and
    /// groups its sweep has not reached yet were last seen: drawn faded and
    /// counted nowhere.
    private(set) var lastSeenVehicles: [Scooter] = [] {
        didSet {
            guard !isApplyingResponse else { return }
            rebuildMapLastSeen()
            rebuildVisibleCounts()
        }
    }
    private(set) var lastSeenClusters: [ScooterCluster] = [] {
        didSet {
            guard !isApplyingResponse else { return }
            rebuildMapLastSeen()
            rebuildVisibleCounts()
        }
    }
    /// Of each app among them, from the last answer: when its were seen, on this device's clock, and
    /// whether new positions of its are on their way (ScooterResponse.lastSeenStatuses).
    private var lastSeenReports: [ScooterProvider: ScooterLastSeenStatus] = [:]
    /// The same, none on its way while the map is paused: a paused map asks for nothing.
    var lastSeenStatuses: [ScooterProvider: ScooterLastSeenStatus] {
        isPausedForIdle ? lastSeenReports.mapValues(\.idle) : lastSeenReports
    }
    /// Of the last answer, while stale: each app whose positions shown are being collected again or could
    /// not be renewed, with when the oldest of them were seen, on this device's clock
    /// (ScooterResponse.staleProviderTimes). Nil when the answer does not name them.
    private var staleReports: [ScooterProvider: Date]?
    /// The same, of the apps switched on: an app filtered out delays nothing shown.
    private var staleApps: [ScooterProvider: Date]? {
        let shown = providersShown
        return staleReports?.filter { shown.contains($0.key) }
    }
    private(set) var parking: [ScooterParking] = []
    /// The bays drawn on the map: zoom 16 and closer, for the providers that
    /// are shown, and the bay walked to wherever the map is; none with Parking
    /// spots off in the Filters, which the rider asked for, and with Bikes alone
    /// none of an app that rents no bikes here (docs/bikes-beta.md, "Bikes alone").
    var mapParking: [ScooterParking] {
        guard showsParking else { return [] }
        let providers = vehicleChoice == .bikes && viewportZoom >= 16 && !parking.isEmpty
            ? providersShown.intersection(availableProviders) : providersShown
        var shown = viewportZoom < 16 ? [] : parking.filter { location in
            guard let provider = ScooterProvider(rawValue: location.provider) else { return false }
            return providers.contains(provider) && viewport.contains(latitude: location.latitude, longitude: location.longitude)
        }
        if let held = walk?.heldParking, !shown.contains(where: { $0.id == held.id }) {
            shown.append(held)
        }
        return shown
    }
    private(set) var stations: [ScooterBikeStation] = []
    /// The bike stations drawn as signs (docs/bikes-beta.md, "Stations"): close up, where a light has its app's
    /// initials (isCloseUp), and a docked share's from two levels further out (ScooterMapLook.drawsSign); never with
    /// Scooters chosen, of the apps shown and in view, and no app's parking spot with Parking spots off; and the station
    /// walked to wherever the map is. A bike docked at one of them is counted on its sign rather than drawn itself.
    private(set) var mapStations: [ScooterBikeStation] = []
    var viewport = GeoBounds(region: ScooterMapStart.switzerland.region) {
        willSet {
            if viewportIsLoaded { answeredView = (viewport, unfilteredVisibleProviders) }
        }
        didSet {
            rebuildVisibleCounts()
            rebuildMapStations()
        }
    }
    private(set) var viewportZoom = ScooterMapStart.switzerland.zoom
    /// The zoom as MapKit has it, between whole levels: it decides which city totals are drawn as one.
    private(set) var viewportZoomLevel = Double(ScooterMapStart.switzerland.zoom)
    var isLoading = false
    var isLocating = false
    /// What went wrong with loading, until a load succeeds again.
    private(set) var loadIssue: ScooterLoadIssue?
    /// The server behind the scooter data is down, as the last answer said, whether it gave scooters kept from
    /// before or none: the calm notice under the search bar (maintenanceNotice). Nil once the server answers.
    private(set) var maintenance: ScooterMaintenance?
    /// When the data on the map was observed. It survives the map being cleared,
    /// so the out-of-date card can say when the last update was.
    var lastUpdated: Date?
    private(set) var responseMetadata: ScooterResponseMetadata?
    var userLocation: GeoPoint? {
        didSet {
            if userLocation != oldValue { walkOriginDidChange() }
        }
    }
    private(set) var userHeading: ScooterUserHeading?
    /// True once this device has located successfully. Only this boolean is stored.
    private(set) var hasLocatedOnce: Bool
    private var locationProblem: ScooterLocationIssue? {
        didSet {
            if locationProblem != oldValue { locationIssueDismissed = false }
        }
    }
    private var locationIssueDismissed = false
    /// The scooter set of the provider filter (Desk [552]): the providers whose scooters are shown. It was the one set
    /// for both kinds until bikes had their own, and keeps its keys and its rule for one app alone.
    private(set) var enabledProviders = Set(ScooterProvider.allCases) {
        didSet {
            Self.save(enabledProviders, disabledKey: Self.disabledProvidersKey, onlyKey: Self.onlyProviderKey, in: defaults)
            defaults.removeObject(forKey: Self.legacyEnabledProvidersKey)
            // The bike set is kept from the first change of either set, as it was read at launch.
            saveBikeProviders()
            if !isSettingProviderSets { providersDidChange() }
        }
    }
    /// The bike set of the provider filter (Desk [552]): the providers whose bikes are shown, and their bike stations.
    /// Kept as the scooter set is, a rider with one app's bikes alone keeping them alone; until either set is changed, it
    /// is read at launch as a copy of the scooter set.
    private(set) var enabledBikeProviders = Set(ScooterProvider.allCases) {
        didSet {
            saveBikeProviders()
            if !isSettingProviderSets { providersDidChange() }
        }
    }
    /// While both sets change at once, the map is rebuilt once, after them.
    @ObservationIgnored private var isSettingProviderSets = false

    private func saveBikeProviders() {
        Self.save(enabledBikeProviders, disabledKey: Self.disabledBikeProvidersKey, onlyKey: Self.onlyBikeProviderKey, in: defaults)
    }

    /// Keeps the providers turned off, as Android does: one the catalog adds later is on until turned off. And the one
    /// on, where one alone is: a rider with one app keeps one app, those the catalog adds later staying off (Desk card
    /// 350, item 4; the website's scooters-provider-only and scooters-bike-provider-only).
    private static func save(_ enabled: Set<ScooterProvider>, disabledKey: String, onlyKey: String, in defaults: UserDefaults) {
        defaults.set(ScooterProvider.allCases.filter { !enabled.contains($0) }.map(\.rawValue).sorted(), forKey: disabledKey)
        if enabled.count == 1, let only = enabled.first {
            defaults.set(only.rawValue, forKey: onlyKey)
        } else {
            defaults.removeObject(forKey: onlyKey)
        }
    }

    /// Sets both provider sets, or one, and rebuilds the map once.
    private func setProviderSets(scooters: Set<ScooterProvider>?, bikes: Set<ScooterProvider>?) {
        isSettingProviderSets = true
        if let scooters { enabledProviders = scooters }
        if let bikes { enabledBikeProviders = bikes }
        isSettingProviderSets = false
        providersDidChange()
    }

    /// The brands of the answer that the catalog in use lacks, as one put on the map since this launch's was saved, are
    /// taken from the website's at once (docs/live-catalog.md, "What the apps do with it"). Until it comes, and where it
    /// doesn't have them, their vehicles are drawn in no colour, under a name made of the key.
    private func learnBrands(of response: ScooterResponse, receivedAt: Date) {
        let unknown = response.unknownBrands
        guard !unknown.isEmpty, brandsTask == nil else { return }
        brandsTask = Task { [weak self, brandCatalog] in
            let catalog = await brandCatalog(unknown)
            guard let self else { return }
            brandsTask = nil
            guard let catalog else { return }
            ScooterCatalog.add(unknown, from: catalog)
            let learned = Set(unknown.compactMap(ScooterProvider.init(rawValue:)))
            guard !learned.isEmpty else { return }
            // What the answer still shown says of when its apps' vehicles were seen left out the brand.
            if lastSuccessAt == receivedAt {
                lastSeenReports = response.lastSeenStatuses(receivedAt: receivedAt)
                staleReports = response.staleProviderTimes(receivedAt: receivedAt)
            }
            setProviderSets(
                scooters: enabledProviders(enabledProviders, adding: learned, disabledKey: Self.disabledProvidersKey),
                bikes: enabledProviders(enabledBikeProviders, adding: learned, disabledKey: Self.disabledBikeProvidersKey)
            )
            brandsRevision += 1
        }
    }

    /// A set of the filters with the brands learned, as at a launch that knows them, but for one app alone, scooters or
    /// bikes, which stays alone; nil to leave it.
    private func enabledProviders(
        _ enabled: Set<ScooterProvider>, adding learned: Set<ScooterProvider>, disabledKey: String
    ) -> Set<ScooterProvider>? {
        let off = defaults.array(forKey: disabledKey) as? [String] ?? []
        let added = learned.filter { !off.contains($0.rawValue) }
        return enabled.count == 1 || added.isSubset(of: enabled) ? nil : enabled.union(added)
    }

    private func providersDidChange() {
        rebuildMapStations()
        rebuildMapScooters()
        rebuildMapClusters()
        rebuildMapLastSeen()
        rebuildMapZones()
        rebuildVisibleCounts()
        clearSelectionIfHidden()
    }

    /// What the haptic of a provider's tick or chip follows.
    var providerSelection: ProviderSelection {
        ProviderSelection(scooters: enabledProviders, bikes: enabledBikeProviders, brandsRevision: brandsRevision)
    }

    /// Either set, but for a change the app made by itself with the brands it learned (learnBrands).
    struct ProviderSelection: Equatable {
        let scooters: Set<ScooterProvider>
        let bikes: Set<ScooterProvider>
        let brandsRevision: Int

        /// Whether the rider made the change from one to the other.
        static func isChosen(_ old: Self, _ new: Self) -> Bool { old != new && old.brandsRevision == new.brandsRevision }
    }

    /// The providers with something shown of the vehicles chosen: the scooter set's with Scooters, the bike set's with
    /// Bikes, and with Both those on for a kind they have here, by what they rent rather than by the count of the
    /// minute: Bolt, which rents no bikes in Zürich, is off there once its scooters are. One that rents both here, or
    /// neither, is on in either set. Their zones and parking spots are drawn, and the dock's chips and the panel's rows
    /// show as on (providersOn in src/lib/providerKinds.ts).
    var providersShown: Set<ScooterProvider> {
        switch vehicleChoice {
        case .scooters: return enabledProviders
        case .bikes: return enabledBikeProviders
        case .both:
            guard enabledProviders != enabledBikeProviders else { return enabledProviders }
            let renting = Set(ScooterProviderCoverage.providers(in: viewport))
            let rentingBikes = Set(ScooterProviderCoverage.bikeProviders(in: viewport))
            return enabledProviders.union(enabledBikeProviders).filter { provider in
                let bikesInView = visibleBikeProviderCounts[provider, default: 0]
                let hasScooters = renting.contains(provider) || visibleProviderCounts[provider, default: 0] > bikesInView
                let hasBikes = rentingBikes.contains(provider) || bikesInView > 0
                return hasScooters == hasBikes || enabledProviders(of: hasScooters ? .scooter : .bike).contains(provider)
            }
        }
    }

    /// A kind's set.
    func enabledProviders(of kind: ScooterFilterKind) -> Set<ScooterProvider> {
        kind == .bike ? enabledBikeProviders : enabledProviders
    }
    var selectedScooterID: String? {
        didSet {
            if selectedScooterID != nil {
                selectedParkingID = nil
                selectedStationID = nil
            }
            guard selectedScooterID != oldValue else { return }
            // A bike docked at a station drawn as a sign is drawn itself only while its card is open.
            if !mapStations.isEmpty { rebuildMapScooters() }
            if isFollowingScooter, let selectedScooterID {
                neighbours?.follow(to: selectedScooterID)
            } else {
                scooterChoices += 1
                // Another choice: the scooters seen beside the one before are nothing to this one.
                neighbours = selectedScooterID.map(ScooterNeighbours.init(following:))
                noteNeighbours()
            }
            endWalkIfTargetLeftSelection()
        }
    }
    /// Counts each scooter chosen and each card closed, but not a card that follows its scooter to a new id, which is
    /// the same choice: the dock animates, VoiceOver reads the card and the phone ticks on it, not on the id.
    private(set) var scooterChoices = 0
    @ObservationIgnored private var isFollowingScooter = false
    /// The scooters of its app seen near the selected scooter since it was chosen, which a scooter under a new id
    /// must stand further from to be it (ScooterNeighbours).
    @ObservationIgnored private var neighbours: ScooterNeighbours?
    /// Selecting a bay clears the selected scooter, and the other way round.
    private(set) var selectedParkingID: String? {
        didSet {
            if selectedParkingID != oldValue { endWalkIfTargetLeftSelection() }
        }
    }
    /// A bike station, selected alone as a bay is: selecting it clears the scooter and the bay, and they it.
    private(set) var selectedStationID: String? {
        didSet {
            if selectedStationID != oldValue { endWalkIfTargetLeftSelection() }
        }
    }
    /// The panel of a large window folded down to its search bar and one line
    /// under it, as the card of Maps folds. Choosing a scooter or a bay opens
    /// it again, since their cards are in it. A phone's dock never folds.
    var isPanelCollapsed = false
    var searchedDestination: MapDestination? {
        didSet {
            if searchedDestination != oldValue { walkOriginDidChange() }
        }
    }
    /// The last place chosen in the search, which the search offers again while nothing is typed. It is
    /// the one precise origin the app keeps, in its own file outside backups (RecentPlaceStore), as the
    /// privacy notice says, until another place is chosen or the rider forgets it.
    private(set) var recentPlace: MapDestination? {
        didSet {
            if recentPlace != oldValue { recentPlaceStore?.save(recentPlace) }
        }
    }
    var focusRequest: MapFocusRequest?
    /// A step in or out asked from the keyboard, ⌘+ and ⌘−.
    private(set) var zoomRequest: MapZoomRequest?
    /// The walk to the selected scooter or bay, from a tap on Directions until
    /// the route is hidden, the card closes or the walk ends on its own. Nil
    /// while the card simply offers Directions.
    private(set) var walk: ScooterWalk? {
        didSet { walkDidChange(from: oldValue) }
    }
    /// What VoiceOver is told about the walk: that the way is being found,
    /// the route that was found, that none was, or that the rider is there.
    private(set) var walkAnnouncement: ScooterWalkAnnouncement?
    /// Goes up with each moment to ask for a rating: the screen asks once the map has rested.
    private(set) var reviewMoments = 0
    /// The moment to ask for a rating came, and the screen has not asked yet (`takeReviewMoment`).
    @ObservationIgnored private(set) var reviewDue = false

    /// The minimum range in metres as it was set, kept as it is; 0 for Any. It is read in whole steps of the
    /// unit shown (minimumRange), so that units chosen in Settings and chosen back give the same minimum.
    private(set) var chosenMinimumRange: Int {
        didSet {
            defaults.set(chosenMinimumRange, forKey: Self.minimumRangeKey)
            filtersDidChange()
        }
    }

    /// Scooters, Bikes or Both, at the top of the filters (docs/bikes-beta.md), kept as the other settings are:
    /// Scooters, as before bikes, until the rider picks another. A change asks for the vehicles chosen at once, at
    /// every zoom; meanwhile those of the earlier answer it leaves out go, its groups with them. A link's
    /// (`vehicles`) shows ahead of the rider's while the app runs, as its minimum range does; setting it is the
    /// rider's choice, kept, and ends the link's.
    var vehicleChoice: ScooterVehicleChoice {
        get { linkVehicleChoice ?? chosenVehicleChoice }
        set {
            let before = vehicleChoice
            linkVehicleChoice = nil
            chosenVehicleChoice = newValue
            vehicleChoiceDidChange(from: before)
        }
    }

    /// The rider's own Scooters, Bikes or Both, kept.
    private var chosenVehicleChoice: ScooterVehicleChoice {
        didSet {
            guard oldValue != chosenVehicleChoice else { return }
            defaults.set(chosenVehicleChoice.rawValue, forKey: Self.vehicleChoiceKey)
        }
    }

    /// The vehicles a scootradar.com link set (`vehicles`), ahead of the rider's and not kept, as `linkMinimumRange`.
    private var linkVehicleChoice: ScooterVehicleChoice?

    private func vehicleChoiceDidChange(from before: ScooterVehicleChoice) {
        guard vehicleChoice != before else { return }
        filtersDidChange()
        rebuildMapClusters()
        rebuildMapStations()
        // Zones and parking spots follow the set, or sets, of the vehicles chosen.
        rebuildMapZones()
        clearSelectionIfHidden()
        if vehicleChoice != .bikes { bikesAloneCounted = false }
        scheduleFetch(for: viewport.expanded(by: Self.queryMargin), zoom: viewportZoom, debounce: true)
    }

    /// The minimum range in metres a scootradar.com link set (`minRange`), ahead of the rider's own and not kept: a
    /// friend's link with 10 km shows 10 km while the app runs, and the rider's own minimum the next launch, as on
    /// the website since 11 November 2026 (1a271490; Desk [373] S-3). Until then each link's took the rider's place
    /// for good. A choice on the slider is kept as the rider's own and ends it, as Reset and another link do.
    private var linkMinimumRange: Int?

    /// The minimum range in metres the map filters by and asks for: the link's or the one set, in the nearest
    /// whole step of the slider's unit, no further than its last; 0 for Any, and with bikes alone, which no
    /// minimum judges: the one set is kept for the scooters' return.
    var minimumRange: Int {
        guard vehicleChoice.includesScooters else { return 0 }
        return ScooterRangeFilter.snapped(linkMinimumRange ?? chosenMinimumRange, unit: rangeUnit)
    }

    /// The range slider's unit: kilometres, or miles where lengths are written in miles.
    var rangeUnit: ScooterRangeFilter.Unit {
        ScooterRangeFilter.Unit(locale: writing.locale)
    }

    /// How far a full battery takes each app's scooters at the least, in metres, from the latest answer
    /// (batteryRanges), at every zoom: the range filter judges by it the scooters that report a battery and no
    /// range, and the paragraph under the slider names their apps. Empty where it did not say.
    private(set) var batteryRanges: [String: Int] = [:] {
        didSet {
            guard !isApplyingResponse, batteryRanges != oldValue else { return }
            filtersDidChange()
        }
    }

    /// Under the range slider while a minimum is set, and read by VoiceOver after it: the battery the scooters
    /// of each app switched on that report only their battery need, "Scooters that only report a battery need
    /// at least 9% (Voi), 21% (Bolt) and 53% (Lime).", the apps whose such scooters are all hidden, and that
    /// scooters with neither are hidden. Nil for Any.
    var rangeHelp: String? {
        ScooterRangeFilter.help(
            metres: minimumRange,
            batteryRanges: batteryRanges,
            enabledProviders: enabledProviders,
            locale: writing.locale
        )
    }

    /// The units lengths and speeds are written in: the iPhone's on Automatic, or those chosen in Settings,
    /// which change them at once, the range filter's steps with them.
    var units: ScooterUnits {
        didSet {
            guard oldValue != units else { return }
            // With the values the web sends: "auto", "metric" or "imperial".
            ScooterAnalytics.shared.track("units_change", result: units.rawValue)
            ScooterUnits.current = units
            defaults.set(units.rawValue, forKey: Self.unitsKey)
            // A minimum range is read in whole steps of the new unit: 5 km becomes 3 mi. Units that keep
            // the slider's unit (km in Switzerland, mi in Britain) leave the map as it is.
            let before = vehicleChoice.includesScooters ? ScooterRangeFilter.snapped(
                linkMinimumRange ?? chosenMinimumRange,
                unit: ScooterRangeFilter.Unit(locale: ScooterWriting(language: language, units: oldValue).locale)
            ) : 0
            guard minimumRange != before else { return }
            filtersDidChange()
            refetchFilteredClusters()
        }
    }

    /// The language and the units the text over the map is written in.
    var writing: ScooterWriting {
        ScooterWriting(language: language, units: units)
    }

    var mapStyle: AppleMapStyle {
        didSet {
            if oldValue != mapStyle { ScooterAnalytics.shared.track("map_style", result: mapStyle.rawValue) }
            defaults.set(mapStyle.rawValue, forKey: Self.mapStyleKey)
        }
    }

    /// The operators' zones over the map, on unless turned off in Settings. A link's (`zones`) shows ahead of the
    /// rider's while the app runs, as its minimum range does; setting it is the rider's choice, kept and counted, and
    /// ends the link's.
    var showsZones: Bool {
        get { linkShowsZones ?? chosenShowsZones }
        set {
            guard newValue != showsZones else { return }
            ScooterAnalytics.shared.track("zones_toggle", result: newValue ? "enabled" : "disabled")
            linkShowsZones = nil
            chosenShowsZones = newValue
            updateZones()
        }
    }

    /// The rider's own zones setting, kept.
    private var chosenShowsZones: Bool {
        didSet {
            guard oldValue != chosenShowsZones else { return }
            defaults.set(chosenShowsZones, forKey: Self.showsZonesKey)
        }
    }

    /// The zones a scootradar.com link turned on or off (`zones`), ahead of the rider's and not kept.
    private var linkShowsZones: Bool?
    /// The operators' parking spots over the map, on unless Parking spots is turned off in the Filters (issue #16;
    /// the website and Android have the same switch): the scooter apps' bays, their "P" signs, and the bike apps'
    /// spots, Lime's and Pony's virtual stations (Desk [540]). Off hides every bay, the one walked to as well, and
    /// closes a bay's card, which ends a walk to it; it hides every bike app's spot but the one walked to, its bikes
    /// then drawn as free ones (mapStations). A dock, as Beryl's or Citi Bike's, is a station and stays, and the zones
    /// keep their own switch in Settings. The rider's choice is counted in showParking; Reset turns it back on without
    /// counting it.
    /// A link's (`parking`) shows ahead of the rider's while the app runs, as its minimum range does; the rider's
    /// choice and Reset are kept and end it.
    var showsParking: Bool { linkShowsParking ?? chosenShowsParking }

    /// The rider's own Parking spots, kept.
    private var chosenShowsParking: Bool {
        didSet {
            guard oldValue != chosenShowsParking else { return }
            defaults.set(chosenShowsParking, forKey: Self.showsParkingKey)
        }
    }

    /// The bays a scootradar.com link turned on or off (`parking`), ahead of the rider's and not kept.
    private var linkShowsParking: Bool?

    /// Parking spots as the rider set them, kept, which ends a link's.
    private func chooseShowsParking(_ shows: Bool) {
        let before = showsParking
        linkShowsParking = nil
        chosenShowsParking = shows
        if showsParking != before { parkingDidChange() }
    }

    /// Parking spots turned on or off: the bike apps' spots are drawn or not, and a card no longer shown closes.
    private func parkingDidChange() {
        rebuildMapStations()
        clearSelectionIfHidden()
    }
    /// What the zones' legend says.
    private(set) var zoneState = ScooterZoneState.off
    /// The zones drawn on the map: those of the providers shown, from zoom 14,
    /// and the cities' rules and zones, which show whether or not the zones
    /// are on.
    private(set) var mapZones: [ScooterZone] = []
    private(set) var mapZonesRevision = 0
    /// The cities' rules and zones over the map, for the legend; each is one of mapZones,
    /// which may draw more of them, just off the map.
    private(set) var mapRuleZones: [CityRuleZone.Shown] = []
    /// The cities over the map whose zones the app downloads and has not drawn: on their way, or unavailable,
    /// which the legend says rather than draw none (docs/city-zone-downloads.md).
    private(set) var mapZoneNotices: [CityZoneDownloads.Notice] = []
    /// How many of mapZones are the operators'.
    private(set) var mapOperatorZoneCount = 0
    /// Whether the map holds zones of the place, though none may be in view: of the operators shown, in the area
    /// answered for or near it, or of a city. The legend then never says that they are not known.
    private(set) var mapHoldsZones = false
    /// The limits of the operators' slow zones among mapZones, which the legend's "Slow" says: "Slow: 6 km/h".
    private(set) var mapOperatorSlowSpeeds = ScooterZoneSpeeds()

    var appearance: ScooterAppearance {
        didSet {
            if oldValue != appearance {
                // Under the name and with the values the web sends.
                ScooterAnalytics.shared.track("map_style", result: appearance == .system ? "auto" : appearance.rawValue)
            }
            defaults.set(appearance.rawValue, forKey: Self.appearanceKey)
        }
    }

    /// Light or dark now. Automatic goes by the sun where the rider is, or
    /// where the map opened until they are located.
    var interfaceStyle: UIUserInterfaceStyle {
        appearance.interfaceStyle(at: clock(), in: userLocation ?? startCenter)
    }

    /// What the app's language follows: the iPhone's languages, or one chosen
    /// in Settings. A choice changes the app's own text at once. A language
    /// is kept where iOS reads the app's language at launch, which is where
    /// the Settings of the iPhone keep the one chosen there; Automatic takes
    /// it away, so that iOS follows the iPhone's languages again.
    var languageChoice = ScooterLanguageChoice.atLaunch {
        didSet {
            guard oldValue != languageChoice else { return }
            switch languageChoice {
            case .automatic:
                ScooterAnalytics.shared.track("language_change", result: "auto")
                defaults.removeObject(forKey: ScooterLanguageChoice.key)
                language = iPhoneLanguage
            case let .language(chosen):
                ScooterAnalytics.shared.track("language_change", result: chosen.rawValue)
                defaults.set([chosen.rawValue], forKey: ScooterLanguageChoice.key)
                language = chosen
            }
        }
    }

    /// The language the app is shown in.
    private(set) var language = ScooterLanguage.current {
        didSet {
            guard oldValue != language else { return }
            ScooterLanguage.current = language
            // Countries are named in it.
            rebuildMapClusters()
        }
    }

    /// The language the app follows on Automatic: the first of the iPhone's
    /// languages it is translated into, or else English.
    var iPhoneLanguage: ScooterLanguage {
        ScooterLanguage(preferences: iPhoneLanguages())
    }

    private(set) var rideEstimateMinutes: Int
    private(set) var ridePasses: [ScooterProvider: ProviderRidePass]

    @ObservationIgnored private let api: any ScooterAPIClient
    @ObservationIgnored private let cityZoneDownloads: CityZoneDownloads
    /// A test's zones instead of those the app is built with: the streets (CityRuleZone.all) and builtInCityZones.
    @ObservationIgnored private let builtInZones: [CityRuleZone]?
    @ObservationIgnored private let builtInCityZones: BuiltInCityZones
    @ObservationIgnored private let locationManager: CLLocationManager
    @ObservationIgnored private var isTrackingHeading = false
    @ObservationIgnored private var isSceneActive = true
    /// When the map was last touched, a key pressed or the app brought back to the front.
    @ObservationIgnored private var lastInteractionAt: Date
    /// Automatic refreshes stopped, `refreshPolicy.idlePause` after the last touch, until the next
    /// one: said under the search bar.
    private(set) var isPausedForIdle = false
    @ObservationIgnored private let defaults: UserDefaults
    /// Where the recent place is kept; without one, as in tests and previews, it lasts as long as the model.
    @ObservationIgnored private let recentPlaceStore: RecentPlaceStore?
    @ObservationIgnored private let locationTimeout: Duration
    /// How long before an area whose zones are still on their way is asked for again (zonePendingRetry).
    @ObservationIgnored private let zonePendingRetry: Duration
    @ObservationIgnored private let refreshPolicy: ScooterRefreshPolicy
    /// How long the range slider rests before its minimum counts as chosen (setMinimumRange).
    @ObservationIgnored private let rangeRest: Duration
    @ObservationIgnored private let clock: () -> Date
    @ObservationIgnored private let directions: any WalkingDirectionsClient
    @ObservationIgnored private let openInMaps: @MainActor (ScooterWalkTarget) -> Void
    @ObservationIgnored private let iPhoneLanguages: () -> [String]
    /// The route being found, and the number of the latest request: an
    /// answer to an earlier one is not wanted any more.
    @ObservationIgnored private var routeTask: Task<Void, Never>?
    @ObservationIgnored private var routeRequests = 0
    @ObservationIgnored private var routeRevisions = 0
    @ObservationIgnored private var walkAnnouncements = 0
    /// How precise the last location was: a location this vague may lie that
    /// far from the path without the rider having left it.
    @ObservationIgnored private var locationAccuracy: CLLocationAccuracy = 0
    /// Says when to ask for a rating (ScooterReviewPrompt).
    @ObservationIgnored private var reviewPrompt: ScooterReviewPrompt
    // What the data on the map was requested for. Observed, because the dock
    // only reports an area as empty once the data covers it.
    private var queryBounds: GeoBounds?
    private var queryZoom: Int?
    private var queryMinimumRange: Int?
    /// The vehicles the data on the map was asked for: until the answer for another choice comes, the earlier
    /// answer's groups are not shown (answerIsForVehicleChoice).
    private var queryVehicleChoice: ScooterVehicleChoice?
    @ObservationIgnored private var pendingQueryBounds: GeoBounds?
    @ObservationIgnored private var pendingQueryZoom: Int?
    @ObservationIgnored private var pendingQueryMinimumRange: Int?
    @ObservationIgnored private var pendingQueryVehicleChoice: ScooterVehicleChoice?
    /// Counts the minimum range once the slider rests (setMinimumRange).
    @ObservationIgnored private var rangeTracking: Task<Void, Never>?
    /// The minimum the slider rested on before the drag under way, if one is: a drag back to it is no choice.
    @ObservationIgnored private var rangeBeforeDrag: Int?
    @ObservationIgnored private var fetchTask: Task<Void, Never>?
    @ObservationIgnored private var refreshTimerTask: Task<Void, Never>?
    @ObservationIgnored private var brandsTask: Task<Void, Never>?
    /// The website's catalog where it has one of these brands (ScooterLiveCatalogUpdater.catalog(naming:)).
    @ObservationIgnored private let brandCatalog: @MainActor (Set<String>) async -> ScooterCatalogSnapshot?
    @ObservationIgnored private var parkingExpiryTask: Task<Void, Never>?
    /// When the previous request finished, whatever its outcome.
    @ObservationIgnored private var lastAttemptAt: Date?
    @ObservationIgnored private var lastSuccessAt: Date?
    /// The gap before the next request when the data on screen asked for a quick follow-up.
    @ObservationIgnored private var followUpGap: TimeInterval?
    /// Until when a 429 holds the map's requests, for scooters and zones alike, which share the Worker's limit
    /// (noteRefusal), and how many came in a row.
    @ObservationIgnored private var refusedUntil: Date?
    @ObservationIgnored private var refusals = 0
    /// When a change of the phone's network was last answered with a request (takeNetworkAsk).
    @ObservationIgnored private var networkAskedAt: Date?
    /// The network changed, or the app came back to the front, with the request under way: it was sent before, and is
    /// asked for again at once if it fails.
    @ObservationIgnored private var asksAgainIfItFails = false
    /// The last response was refreshing, for this query; its follow-up was already granted.
    @ObservationIgnored private var followedUpQuery: ScooterFollowUpQuery?
    @ObservationIgnored private var vehiclesExpireAt: Date?
    @ObservationIgnored private var parkingExpireAt: Date?
    @ObservationIgnored private var locationTimeoutTask: Task<Void, Never>?
    @ObservationIgnored private var knownAuthorizationStatus: CLAuthorizationStatus
    @ObservationIgnored private var activeRequestID: UUID?
    @ObservationIgnored private var bestLocationCandidate: CLLocation?
    /// Set while a card asked for the location: the first fix leaves the map where it is.
    @ObservationIgnored private var keepsMapOnFirstFix = false
    /// Counts the places and cities the rider sent the map to, and the moves of
    /// the map by hand before the rider's position is known (mapMovedByHand),
    /// so that a fix can tell whether one was made while it was on its way.
    @ObservationIgnored private var placeChoices = 0
    @ObservationIgnored private var placeChoicesAtLocate = 0
    @ObservationIgnored private var focusToken = 0
    @ObservationIgnored private var zoomToken = 0
    @ObservationIgnored private var hasStarted = false
    /// The scooters asked for before the map was made (askAhead), until a load has taken them or asked for others.
    @ObservationIgnored private var launchAsk: LaunchAsk?
    /// Where the map was last asked to go to the rider, until a view of it has shown them (noteFocusedView).
    @ObservationIgnored private var awaitedFocus: GeoPoint?
    /// Whether the next map made asks ahead: the first of a launch, unless a link opens the app and may take it elsewhere
    /// (ScootRadarLaunch).
    static var asksAhead = true
    @ObservationIgnored private var isApplyingResponse = false
    /// Scooters are asked for, and walks measured, from here until the iPhone's location is known.
    @ObservationIgnored private let startCenter: GeoPoint
    @ObservationIgnored private var distanceOrigin: GeoPoint
    @ObservationIgnored private var vehiclesByID: [String: Scooter] = [:]
    /// The zones of the area last answered for, with whether asking failed;
    /// they stay drawn while a new area's are on their way.
    @ObservationIgnored private var zoneAnswer: ScooterZoneAnswer?
    /// Complete answers of the last few minutes, newest first, which serve
    /// views within their area as the browser's copy does on the web.
    @ObservationIgnored private var recentZoneAnswers: [ScooterZoneAnswer] = []
    @ObservationIgnored private var zoneTask: Task<Void, Never>?
    @ObservationIgnored private var zoneTaskArea: ScooterZoneArea?
    /// The refreshes that asked again for the zones of the area asked for last, which could not be had.
    @ObservationIgnored private var failedZoneAsksMade = 0
    /// Where the cities' zones drawn were picked, the map and half of it again on
    /// each side: where hundreds are near, as in Bergen, nearly any pan brings one
    /// in or takes one out, and the overlay, the operators' zones with them, would
    /// be merged again each time. Within it, the same are drawn.
    @ObservationIgnored private var ruleZoneArea: GeoBounds?
    private(set) var mapScooters: [Scooter] = []
    /// The scooters shown, filters applied, with the bikes docked at a station whose sign is drawn, which `mapScooters`
    /// leaves to the sign: the nearest of them leads the dock, as on the website and on Android.
    private(set) var leadScooters: [Scooter] = []
    private(set) var mapScootersRevision = 0
    private(set) var mapClusters: [ScooterCluster] = []
    private(set) var mapClustersRevision = 0
    /// The last-seen scooters and groups drawn faded, filtered as those above.
    private(set) var mapLastSeenScooters: [Scooter] = []
    private(set) var mapLastSeenClusters: [ScooterCluster] = []
    private(set) var mapLastSeenRevision = 0
    /// Counts the times brands were learned while the map shows (learnBrands): the same vehicles then have another
    /// name and colour, which the map's markers and the cards are drawn again for.
    private(set) var brandsRevision = 0
    private(set) var visibleScooterCount = 0
    /// The faded scooters in view that pass the filters, counted apart from the others.
    private(set) var visibleLastSeenCount = 0
    /// The faded scooters in view of each provider, before the provider filter and after the range's,
    /// groups included, as the chips count the others.
    private(set) var visibleLastSeenProviderCounts: [ScooterProvider: Int] = [:]
    private(set) var visibleProviderCounts: [ScooterProvider: Int] = [:]
    /// Of visibleProviderCounts, each provider's bikes; its scooters are the rest (Desk [552]).
    private(set) var visibleBikeProviderCounts: [ScooterProvider: Int] = [:]
    private var unfilteredVisibleCount = 0
    private var unfilteredVisibleProviders = Set<ScooterProvider>()
    /// The last view the data covered and who had vehicles in it, whatever the filters hide: what providerHealth goes by
    /// while the answer for a view near it loads.
    @ObservationIgnored private var answeredView: (bounds: GeoBounds, providers: Set<ScooterProvider>)?

    /// The battery minimum the filters had until the range became their only minimum (issue #12): read once at launch
    /// as the range it reaches, then taken away.
    private static let legacyMinimumBatteryKey = "minimum-battery"
    private static let minimumRangeKey = "minimum-range"
    private static let unitsKey = "units"
    private static let vehicleChoiceKey = "vehicles"
    private static let mapStyleKey = "apple-map-style"
    private static let showsZonesKey = "map-zones"
    private static let showsParkingKey = "map-parking"
    private static let appearanceKey = "appearance"
    private static let disabledProvidersKey = "disabled-providers"
    /// The providers whose bikes are off, the bike set's, since 5 December 2026 (Desk [552]); none saved before.
    static let disabledBikeProvidersKey = "disabled-bike-providers"
    /// The provider on where it is the only one, kept beside those turned off since 10 November 2026.
    private static let onlyProviderKey = "only-provider"
    /// The provider whose bikes are on where one's alone are, kept beside those off since the version after 1.5.20.
    private static let onlyBikeProviderKey = "only-bike-provider"
    /// Kept at each launch since that version: the bikes' list of a version before was read once for the choice it was
    /// kept with (providersChosen).
    private static let disabledBikeProvidersCheckedKey = "disabled-bike-providers-checked"
    /// Kept at each launch since 14 November 2026: the providers turned off were read once against the catalog's 40 of
    /// then (Desk [373] S-4).
    private static let disabledProvidersCheckedKey = "disabled-providers-checked"
    /// The catalog's 40 providers from before 10 November 2026 to 14 November 2026, the most a list of those turned off
    /// kept before only-provider can name.
    static let providersOfNovember2026 = [
        "alpaca", "beam", "beryl", "binbin", "bird", "bolt", "bolt_hopp", "dart", "deer", "dott", "elerent", "flamingo",
        "gcoo", "hopp", "hoppy", "jet", "jolt", "kickgoing", "lime", "luup", "lyft", "move", "naolib", "pony",
        "publibike", "qick", "ride_mobility", "ridemovi", "ryde", "saham", "spin", "swing", "veo", "voi", "whoosh",
        "xingxing", "yoio", "zelectra", "zeus", "zippy",
    ]
    /// Until 4 November 2026 the app kept the providers that were on, so those the catalog added after a rider's
    /// last change of the filters stayed off: RideMovi, new in 1.3.0, for everyone who had changed them in 1.2.0.
    private static let legacyEnabledProvidersKey = "enabled-providers"
    /// Providers introduced together, in catalog history order.
    private static let catalogAdditions: [[ScooterProvider]] = [
        [.zeus],
        [.beryl, .ryde, .hoppy],
        [.ride_mobility],
        [.yoio],
        [.naolib],
        [.elerent],
        [.zelectra],
        [.spin, .veo, .lyft, .bolt_hopp],
        [.saham],
        [.flamingo, .jolt],
        [.qick],
        [.luup],
        [.jet],
        [.whoosh],
        [.move, .zippy],
        [.binbin],
        [.beam],
        [.gcoo, .kickgoing, .xingxing, .swing],
        [.alpaca],
        [.deer],
        [.dart],
        [.ridemovi],
    ]
    private static let providersBefore11October2026: Set<ScooterProvider> = [.bird, .bolt, .dott, .hopp, .lime, .pony, .publibike, .voi]

    /// The providers on, of the catalog's, from those turned off. A list not yet checked that leaves exactly one of the
    /// 40 of November 2026 on was kept by a rider with one app alone, before the app kept only-provider beside it: that
    /// one stays alone, and those the catalog added since stay off, as on the website (Desk [373] S-4). Once checked, a
    /// list leaving one of the 40 on is a choice made beside a provider added later.
    static func providersOn(disabled: [String], checked: Bool, catalog: [String]) -> Set<String> {
        if !checked {
            let on = providersOfNovember2026.filter { !disabled.contains($0) }
            if on.count == 1, catalog.contains(on[0]) { return [on[0]] }
        }
        return Set(catalog).subtracting(disabled)
    }
    /// The catalog's providers on 5 December 2026, when the bikes' list began, then those added since, together, in order:
    /// they tell the day a list was made. Up to January 2027 the same as the website's
    /// (PROVIDERS_SINCE_5_DECEMBER_2026 in src/lib/providerFilterStorage.ts), which ends there. Here each release adds those
    /// put on the map since the last, one group a day, in order (docs/app-store/README.md, "Build and upload"): a version before
    /// only-bike-provider goes on keeping lists without it until its rider updates.
    static let providersSince5December2026: [[String]] = [
        [
            "alpaca", "ba_ecobici", "beam", "beryl", "bicimad", "bicing", "bike_itau", "bike_share_toronto", "bikemi",
            "binbin", "bird", "bixi", "bluebike", "bolt", "bolt_hopp", "callabike", "dart", "deer", "docomo", "donkey",
            "dott", "ecobici", "elerent", "flamingo", "gcoo", "hellocycling", "hopp", "hoppy", "indego", "jet", "jolt",
            "kickgoing", "lime", "luup", "lyft", "mevo", "mibici", "mobi", "molbubi", "move", "naolib", "nextbike",
            "ovfiets", "pony", "publibike", "qick", "ride_mobility", "ridemovi", "ryde", "saham", "santander_cycles",
            "sevici", "spin", "swabi", "swing", "tembici", "valenbisi", "velib", "velo_antwerpen", "velotoulouse",
            "velov", "veo", "villo", "vlille", "voi", "whoosh", "xingxing", "yoio", "zelectra", "zeus", "zippy",
        ],
        ["felyx", "cooltra", "check", "dublinbikes", "veloh", "lovelo", "verona_bike", "oslo_bysykkel"],
        ["metro_bike_share"],
        ["tugo", "lundahoj", "bublr", "careem_bike", "hsl_city_bikes", "malmo_by_bike", "le_velo_tbm"],
        ["moin"],
        ["stadtrad_hamburg"],
        ["carvelo", "pick_e_bike", "bleeper", "moby", "bcycle"],
        ["lastenvelo", "esel", "whitebikes", "trondheim_bysykkel", "cyclocity_vilnius"],
        ["levelo", "bizi", "aar_bike", "bilbaobizi", "kolumbus"],
        ["bicikelj", "biki", "avelo", "mibicitubici", "vilvolt", "velivert"],
        ["c_velo", "bicicoruna", "dbizi", "tanlib", "velonecy", "velo_star"],
        ["sobi_hamilton", "mbajk", "pogoh", "monabike"],
        ["neuron"],
        ["long_beach_bike_share"],
    ]

    /// The providers on once a list of those off was made, before the catalog's later ones came on by themselves. Its day is
    /// the one that asks for the fewest ticks by hand: all but those on then turned off at once, the later ones none. So a
    /// later one turned off by itself doesn't make the list newer, nor one turned on again beside the first make it older.
    private static func onWhenMade(_ disabled: [String], catalog: [String]) -> [String] {
        let dated = Set(providersSince5December2026.joined())
        let days = providersSince5December2026 + [catalog.filter { !dated.contains($0) }]
        let inCatalog = Set(catalog), off = Set(disabled)
        var on: [String] = []
        var fewest = Int.max
        for day in days.indices {
            let then = days[...day].joined().filter { inCatalog.contains($0) && !off.contains($0) }
            let ticks = then.count + days[(day + 1)...].joined().filter(off.contains).count
            if ticks < fewest { (on, fewest) = (then, ticks) }
        }
        return on
    }

    /// Whether the provider is the only one the list leaves on of those the catalog had when it came.
    private static func isAloneWhenItCame(_ provider: String, disabled: [String], catalog: [String]) -> Bool {
        let day = providersSince5December2026.firstIndex { $0.contains(provider) }
        let then = day.map { Array(providersSince5December2026[...$0].joined()) } ?? catalog
        return then.filter { catalog.contains($0) && !disabled.contains($0) } == [provider]
    }

    /// The providers on that a bikes' list kept before only-bike-provider was made with, read once; nil for one to read as it
    /// was kept. Until that version the bikes of every provider the catalog added came on beside the one a rider had alone,
    /// and a tap on that one's chip left the new ones.
    ///
    /// One provider on then is alone again. None on then is a rider who tapped their own one off once a new one had joined
    /// it: with Both an empty map but for the new ones, so every provider is on again, `scooters` too. But where the one on
    /// for scooters is also the only one the bikes' list leaves on of those the catalog had when it came, it was chosen alone
    /// for both. Two or more are as they were kept, and so is what was tapped with Bikes alone, which can't be told from a
    /// choice. So are two or more on for scooters and bikes alike, however new one is: they were chosen with Both, since a
    /// provider that joined one's bikes by itself is off for its scooters (providersOffByKind in
    /// src/lib/providerFilterStorage.ts).
    static func providersChosen(
        disabledBikes: [String], disabledScooters: [String], onlyScooters: String?, catalog: [String]
    ) -> (scooters: Set<String>?, bikes: Set<String>)? {
        let on = onWhenMade(disabledBikes, catalog: catalog)
        guard on.count < 2 else { return nil }
        let bikes = Set(catalog).subtracting(disabledBikes)
        if onlyScooters == nil, bikes.count > 1, bikes == Set(catalog).subtracting(disabledScooters) { return nil }
        if let only = on.first { return (nil, [only]) }
        let all = (Set(catalog), Set(catalog))
        if let onlyScooters, catalog.contains(onlyScooters) {
            if disabledBikes.contains(onlyScooters) { return nil }
            return isAloneWhenItCame(onlyScooters, disabled: disabledBikes, catalog: catalog) ? (nil, [onlyScooters]) : all
        }
        return onWhenMade(disabledScooters, catalog: catalog).isEmpty ? all : nil
    }
    private static let rideEstimateMinutesKey = "ride-estimate-minutes-v1"
    private static let ridePassesKey = "provider-ride-passes-v1"
    private static let hasLocatedOnceKey = "has-located-once"
    private static let focusedViewKey = "focused-view"
    /// Locating shows about 350 m across, like zoom 17 on the web.
    static let userFocusMeters: CLLocationDistance = 350
    private static let userFocusZoom = 17

    override convenience init() {
        self.init(
            api: ScooterAPI(pass: .shared), locationManager: CLLocationManager(), defaults: .standard, start: Self.start,
            cityZoneCache: CityZoneCache.standard, recentPlaceStore: RecentPlaceStore.standard
        )
        // Once: a map made later opens on an app that runs, and SwiftUI may make a screen it never shows.
        guard Self.asksAhead else { return }
        Self.asksAhead = false
        askAhead()
    }

    init(
        api: any ScooterAPIClient,
        locationManager: CLLocationManager,
        defaults: UserDefaults,
        locationTimeout: Duration = .seconds(5),
        zonePendingRetry: Duration = ScooterMapModel.zonePendingRetry,
        refreshPolicy: ScooterRefreshPolicy = .standard,
        rangeRest: Duration = .seconds(1),
        now: @escaping () -> Date = Date.init,
        directions: any WalkingDirectionsClient = MapKitWalkingDirections(),
        openInMaps: @escaping @MainActor (ScooterWalkTarget) -> Void = { $0.openInMaps() },
        iPhoneLanguages: @escaping () -> [String] = { ScooterLanguage.iPhoneLanguages },
        start: ScooterMapStart = .switzerland,
        cityZoneCache: CityZoneCache? = nil,
        recentPlaceStore: RecentPlaceStore? = nil,
        brandCatalog: @escaping @MainActor (Set<String>) async -> ScooterCatalogSnapshot? = ScooterLiveCatalogUpdater.catalog(naming:),
        builtInZones: [CityRuleZone]? = nil
    ) {
        startCenter = start.center
        distanceOrigin = start.center
        viewport = GeoBounds(region: start.region)
        viewportZoom = start.zoom
        viewportZoomLevel = Double(start.zoom)
        self.api = api
        cityZoneDownloads = CityZoneDownloads(api: api, cache: cityZoneCache, now: now)
        self.builtInZones = builtInZones
        builtInCityZones = BuiltInCityZones(cities: builtInZones == nil ? BuiltInCityZones.inApp : [])
        self.brandCatalog = brandCatalog
        self.directions = directions
        self.openInMaps = openInMaps
        self.iPhoneLanguages = iPhoneLanguages
        self.locationManager = locationManager
        self.defaults = defaults
        self.recentPlaceStore = recentPlaceStore
        recentPlace = recentPlaceStore?.load()
        self.locationTimeout = locationTimeout
        self.zonePendingRetry = zonePendingRetry
        self.refreshPolicy = refreshPolicy
        self.rangeRest = rangeRest
        clock = now
        lastInteractionAt = now()
        knownAuthorizationStatus = locationManager.authorizationStatus
        hasLocatedOnce = defaults.bool(forKey: Self.hasLocatedOnceKey)
        reviewPrompt = ScooterReviewPrompt(defaults: defaults, version: ScooterLinks.appVersion)
        reviewPrompt.forgetLastOpenIn()
        #if DEBUG
        // A screenshot's camera stays where it was set when the rider is located.
        keepsMapOnFirstFix = defaults.string(forKey: "ScreenshotCamera") != nil
        // Every calm map with a fresh feed is the moment to ask, the first one too.
        reviewPrompt.alwaysDue = defaults.bool(forKey: "ReviewPromptDue")
        #endif

        let savedUnits = ScooterUnits(rawValue: defaults.string(forKey: Self.unitsKey) ?? "") ?? .automatic
        units = savedUnits
        ScooterUnits.current = savedUnits
        // Read in whole steps of the unit shown. A battery minimum an earlier version kept (0, 30, 60 or 80) becomes
        // the range it reaches, the same share of the 10 km the filters judge an app by when its answer names no
        // figure: 60% is 6 km, read as 4 mi in miles. A range kept beside it, Any too, stays. Android does the same
        // (cb0711ae; Desk [372]: keep the rider's minimum across updates).
        if defaults.object(forKey: Self.minimumRangeKey) == nil,
           let battery = defaults.object(forKey: Self.legacyMinimumBatteryKey) as? Int, battery > 0 {
            // The didSet that saves it doesn't run in the initialiser.
            defaults.set(min(battery, 100) * 10_000 / 100, forKey: Self.minimumRangeKey)
        }
        chosenMinimumRange = max(0, defaults.object(forKey: Self.minimumRangeKey) as? Int ?? 0)
        defaults.removeObject(forKey: Self.legacyMinimumBatteryKey)
        chosenVehicleChoice = ScooterVehicleChoice(rawValue: defaults.string(forKey: Self.vehicleChoiceKey) ?? "") ?? .scooters

        let savedStyle = defaults.string(forKey: Self.mapStyleKey)
        // The quiet ground is what the dots are made for; a style chosen in
        // Settings is kept.
        mapStyle = AppleMapStyle(rawValue: savedStyle ?? "") ?? .quiet
        chosenShowsZones = defaults.object(forKey: Self.showsZonesKey) as? Bool ?? true
        chosenShowsParking = defaults.object(forKey: Self.showsParkingKey) as? Bool ?? true
        // Day and night until one is chosen in Settings.
        appearance = ScooterAppearance(rawValue: defaults.string(forKey: Self.appearanceKey) ?? "") ?? .sun

        let savedEstimateMinutes = defaults.object(
            forKey: Self.rideEstimateMinutesKey
        ) as? Int ?? RideEstimateDuration.defaultMinutes
        rideEstimateMinutes = RideEstimateDuration.normalized(savedEstimateMinutes)
        ridePasses = Self.loadRidePasses(from: defaults)

        // Read into a local first: the bike set copies it where none is kept, and the model can't read itself yet.
        var scooterProviders = Set(ScooterProvider.allCases)
        if let only = defaults.string(forKey: Self.onlyProviderKey).flatMap(ScooterProvider.init(rawValue:)) {
            // One app alone was on: those the catalog added since stay off.
            scooterProviders = [only]
        } else if let disabledIDs = defaults.array(forKey: Self.disabledProvidersKey) as? [String] {
            scooterProviders = Set(Self.providersOn(
                disabled: disabledIDs,
                checked: defaults.bool(forKey: Self.disabledProvidersCheckedKey),
                catalog: ScooterProvider.allCases.map(\.rawValue)
            ).compactMap(ScooterProvider.init(rawValue:)))
        } else if let savedProviderIDs = defaults.array(forKey: Self.legacyEnabledProvidersKey) as? [String] {
            // The newest provider saved as enabled dates the catalog the rider could filter.
            let savedProviders = Set(savedProviderIDs.compactMap(ScooterProvider.init(rawValue:)))
            if savedProviders.count == savedProviderIDs.count {
                var known = Self.providersBefore11October2026
                if let last = Self.catalogAdditions.lastIndex(where: { !savedProviders.isDisjoint(with: $0) }) {
                    known.formUnion(Self.catalogAdditions[...last].joined())
                }
                scooterProviders = Set(ScooterProvider.allCases).subtracting(known.subtracting(savedProviders))
            }
        }

        // Not kept yet, as before bikes had their own: what was off stays off for both kinds. It is kept from the first
        // change of either set.
        var bikeProviders = scooterProviders
        if let only = defaults.string(forKey: Self.onlyBikeProviderKey).flatMap(ScooterProvider.init(rawValue:)) {
            // One app's bikes alone were on: those the catalog added since stay off.
            bikeProviders = [only]
        } else if let disabledBikeIDs = defaults.array(forKey: Self.disabledBikeProvidersKey) as? [String] {
            bikeProviders = Set(ScooterProvider.allCases).subtracting(disabledBikeIDs.compactMap(ScooterProvider.init(rawValue:)))
            if !defaults.bool(forKey: Self.disabledBikeProvidersCheckedKey) {
                let chosen = Self.providersChosen(
                    disabledBikes: disabledBikeIDs,
                    disabledScooters: defaults.array(forKey: Self.disabledProvidersKey) as? [String] ?? [],
                    onlyScooters: defaults.string(forKey: Self.onlyProviderKey),
                    catalog: ScooterProvider.allCases.map(\.rawValue)
                )
                if let scooters = chosen?.scooters {
                    scooterProviders = Set(scooters.compactMap(ScooterProvider.init(rawValue:)))
                    Self.save(scooterProviders, disabledKey: Self.disabledProvidersKey, onlyKey: Self.onlyProviderKey, in: defaults)
                }
                if let bikes = chosen?.bikes { bikeProviders = Set(bikes.compactMap(ScooterProvider.init(rawValue:))) }
                // One app's bikes alone are kept as the only ones from now on.
                if chosen != nil || bikeProviders.count == 1 {
                    Self.save(bikeProviders, disabledKey: Self.disabledBikeProvidersKey, onlyKey: Self.onlyBikeProviderKey, in: defaults)
                }
            }
        }
        defaults.set(true, forKey: Self.disabledBikeProvidersCheckedKey)

        enabledProviders = scooterProviders
        enabledBikeProviders = bikeProviders

        super.init()

        // Filters saved before only-provider that leave one app alone on keep it the only one from now on, as the
        // website does on each visit: those a later catalog adds stay off (Desk card 350, item 4).
        if enabledProviders.count == 1, let only = enabledProviders.first {
            defaults.set(only.rawValue, forKey: Self.onlyProviderKey)
        }
        defaults.set(true, forKey: Self.disabledProvidersCheckedKey)

        cityZoneDownloads.onChange = { [weak self] in self?.rebuildMapZones() }
        builtInCityZones.onChange = { [weak self] in self?.rebuildMapZones() }
        locationManager.delegate = self
        locationManager.desiredAccuracy = kCLLocationAccuracyBest
        locationManager.distanceFilter = Self.distanceFilter
        locationManager.headingFilter = 2
    }

    /// The selected scooter. A walk keeps it on the card when the data no
    /// longer lists it: zoomed out, where the data counts scooters in
    /// clusters, or gone, when someone may have taken it.
    var selectedScooter: Scooter? {
        guard let selectedScooterID else { return nil }
        if let scooter = vehiclesByID[selectedScooterID] { return scooter }
        guard let walk, walk.holdsCard, case let .scooter(scooter) = walk.target,
              scooter.id == selectedScooterID else { return nil }
        return scooter
    }

    /// The selected bay, while it is still drawn on the map.
    var selectedParking: ScooterParking? {
        guard let selectedParkingID else { return nil }
        return mapParking.first { $0.id == selectedParkingID }
    }

    /// The selected bike station, while its sign is drawn on the map.
    var selectedStation: ScooterBikeStation? {
        guard let selectedStationID else { return nil }
        return mapStations.first { $0.id == selectedStationID }
    }

    /// Close up, where a light has its app's initials and bike stations have signs.
    var isCloseUp: Bool {
        ScooterMapLook.isCloseUp(zoomLevel: viewportZoomLevel, latitude: (viewport.south + viewport.north) / 2)
    }

    /// The location card under the search bar, unless it was dismissed. The
    /// next locate attempt brings it back.
    var locationIssue: ScooterLocationIssue? {
        locationIssueDismissed ? nil : locationProblem
    }

    var searchBarState: ScooterSearchBarState {
        if let searchedDestination { return .place(searchedDestination) }
        if isLocating { return .locating }
        // Once located the bar stays a search field: the dot on the map says where you are.
        return .empty
    }

    /// The six covered cities nearest to the map centre, for "Cities with scooters".
    var nearbyCities: [ScooterCityDistance] {
        ScooterCityCatalog.nearest(to: viewport.center, count: 6)
    }

    /// The map centre for the address search, which finds places near it
    /// first: only when the map shows a city or less, and rounded to about a
    /// kilometre, as on the web.
    var searchNear: GeoPoint? {
        guard viewportZoomLevel >= Self.searchNearMinimumZoom else { return nil }
        let centre = viewport.center
        return GeoPoint(
            latitude: (centre.latitude * 100).rounded() / 100,
            longitude: (centre.longitude * 100).rounded() / 100
        )
    }

    static let searchNearMinimumZoom = 10.0

    /// The three covered cities nearest to the map centre, for the outside-coverage card.
    var closestCities: [ScooterCityDistance] {
        ScooterCityCatalog.nearest(to: viewport.center, count: 3)
    }

    var activeOrigin: NearbyOrigin? {
        if let searchedDestination {
            return .searchedDestination(searchedDestination)
        }
        if let userLocation {
            return .userLocation(userLocation)
        }
        return nil
    }

    /// The origin while it is on the map or within half a map of it. Distances
    /// from an origin far out of sight say nothing about the scooters shown:
    /// the dots then keep one size and none is named.
    var mapOrigin: GeoPoint? {
        guard let point = activeOrigin?.point, viewport.expanded(by: 0.5).contains(point) else { return nil }
        return point
    }

    /// The nearest of the scooters in view, filters applied: the ones the
    /// count and the chips are of. Only while the place walked from is on the
    /// map and every scooter has its own dot, as on the web.
    var dockLead: ScooterDockLead? {
        ScooterDockLead.nearest(
            of: leadScooters,
            from: activeOrigin?.point,
            in: viewport,
            grouped: responseMetadata?.mode == "clusters" || ScooterClusteringPolicy.shouldCluster(at: viewportZoom),
            kinds: vehicleChoice
        )
    }

    /// What the card of a scooter says under its name.
    func cardContent(for scooter: Scooter) -> ScooterCardContent {
        ScooterCardContent(
            scooter: scooter,
            metres: walkingDistance(to: scooter),
            placeTitle: searchedDestination?.title,
            quote: ridePriceQuote(for: scooter),
            curfew: RentalCurfew.active(at: GeoPoint(latitude: scooter.latitude, longitude: scooter.longitude), on: clock())
        )
    }

    var visibleCount: Int { visibleScooterCount }

    /// No provider listed for the vehicles chosen is off in its group's set: the filters' indicator is off, and so is
    /// the dock's All chip's highlight. With Both, the scooter group's against the scooter set and the bike group's
    /// against the bike set.
    var allProvidersSelected: Bool {
        switch vehicleChoice {
        case .scooters: Set(availableProviders).isSubset(of: enabledProviders)
        case .bikes: Set(availableProviders).isSubset(of: enabledBikeProviders)
        case .both:
            Set(listedProviders(of: .scooter)).isSubset(of: enabledProviders)
                && Set(listedProviders(of: .bike)).isSubset(of: enabledBikeProviders)
        }
    }

    /// Scooters chosen where only bikes are shared, as in Paris: a provider of bikes alone operates in the view.
    var bikesHere: Bool {
        vehicleChoice == .scooters && !ScooterProviderCoverage.providers(in: viewport, bikes: true).isEmpty
    }

    /// With Bikes alone chosen, scooters are rented here and no bikes, as in Bergen: the dock says there are no bikes,
    /// not that ScootRadar has no data here (scootersHere on the website).
    private var scootersHere: Bool {
        vehicleChoice == .bikes && !ScooterProviderCoverage.providers(in: viewport).isEmpty
    }

    /// The providers of the vehicles chosen that run in the viewport, whatever their feeds hold: with Bikes alone, those
    /// that rent bikes here (Desk [796]).
    private var operatingProviders: [ScooterProvider] {
        vehicleChoice == .bikes
            ? ScooterProviderCoverage.bikeProviders(in: viewport)
            : ScooterProviderCoverage.providers(in: viewport, bikes: vehicleChoice.includesBikes)
    }

    /// The providers operating in the viewport, or with vehicles in view: with bikes chosen, those of bikes alone
    /// too, as Dott and Voi in Paris (providersForViewport on the web), and with Bikes alone not those that rent
    /// scooters alone here, as Voi in Oslo, unless a bike of theirs is in view, faded or not. Not those ScootRadar no longer shows here
    /// (unsupportedProviders), nor those gone from here or on a break (awayProviders), which the dock lists apart.
    /// One with vehicles in view is listed whatever the range minimum hides, at 0 then, as on the website: the catalog
    /// names no longer every Swiss operator in every Swiss town, so Bird's last scooters in Zürich would otherwise take
    /// it off the list.
    var availableProviders: [ScooterProvider] {
        let providers = Set(operatingProviders)
            .subtracting(unsupportedProviders)
            .subtracting(awayProviders.map(\.provider))
            .union(visibleProviderCounts.keys)
            .union(unfilteredVisibleProviders)
            .union(vehicleChoice == .bikes ? Set(visibleLastSeenProviderCounts.keys) : [])
        return ScooterProvider.allCases.filter { providers.contains($0) }
    }

    /// The providers that rent scooters in view but that ScootRadar no longer shows there, as the answer names them
    /// (meta.unsupported), in catalogue order: Ryde in the 64 towns its bridge read until 14 December 2026,
    /// when Ryde blocked the account the Mac's bridge read its map with. They are no filter: never counted, never
    /// ticked, never down, and never in "All". Of an answer whose box meets the view, so that they stay while the
    /// answer for a view moved a little is on its way; none with bikes alone, none with vehicles in view, which
    /// would be shown, and none gone from here or on a break, which its emoji says.
    var unsupportedProviders: [ScooterProvider] {
        guard let named = responseMetadata?.unsupported, !named.isEmpty, vehicleChoice.includesScooters,
              queryVehicleChoice?.includesScooters == true, queryBounds?.intersects(viewport) == true else { return [] }
        let away = Set(awayProviders.map(\.provider))
        return named.filter { visibleProviderCounts[$0] == nil && !away.contains($0) }
    }

    /// The providers gone from the view's town within about a month (meta.departed), as Bird from Zürich on 7 December
    /// 2026, then those whose scooters are away for the season there (meta.onBreak), as Bird's in Bloomington until
    /// 15 March, as the answer lists them (docs/departed-providers.md): rather than with none, the dock lists them
    /// greyed after those counted, with 👋 or ☃️ in place of a count. Like those no longer shown, they are no filter:
    /// never counted, never ticked, never down, and never in "All". Of an answer whose box meets the view; none with
    /// bikes alone, and none with vehicles in view, counted or faded, which are listed as any other (providersAway on
    /// the website).
    var awayProviders: [ScooterProviderAway] {
        guard let named = responseMetadata?.away, !named.isEmpty, vehicleChoice.includesScooters,
              queryVehicleChoice?.includesScooters == true, queryBounds?.intersects(viewport) == true else { return [] }
        return named.filter { away in
            visibleProviderCounts[away.provider] == nil && !unfilteredVisibleProviders.contains(away.provider)
                && visibleLastSeenProviderCounts[away.provider, default: 0] == 0
        }
    }

    /// The brands known to rent scooters in view whose scooters ScootRadar doesn't show there yet, as the answer names
    /// them (meta.notYet), by name: a brand need not be a provider this build knows, as Trott'. Like those no longer
    /// shown, they are no filter: never counted, never ticked, never down, and never in "All". Of an answer whose box
    /// meets the view; none with bikes alone, none of a provider among the dock's chips, operating in view or with
    /// vehicles there, which is shown (a feed read in the view, on the website), and none that ScootRadar no longer
    /// shows here, or that has left or is on a break, which says more.
    var notYetBrands: [ScooterNotYetBrand] {
        guard let named = responseMetadata?.notYet, !named.isEmpty, vehicleChoice.includesScooters,
              queryVehicleChoice?.includesScooters == true, queryBounds?.intersects(viewport) == true else { return [] }
        let shown = Set(availableProviders).union(unsupportedProviders).union(awayProviders.map(\.provider))
        return named.filter { brand in brand.provider.map { !shown.contains($0) } ?? true }
    }

    /// No provider operates in view but those ScootRadar no longer shows here, as Ryde in Umeå, doesn't show yet, or
    /// that have left or are on a break, as Bird in Bloomington: the dock says so rather than offering the closest
    /// covered cities, a town on its winter break not being outside coverage.
    private var everyProviderUnshown: Bool {
        (!unsupportedProviders.isEmpty || !notYetBrands.isEmpty || !awayProviders.isEmpty) && availableProviders.isEmpty
    }

    /// The providers a group of the Filters lists, in catalogue order (Desk [552]). With Scooters or Bikes chosen, those
    /// available. With Both, the scooters' group lists those Scooters would, operating here or with scooters in view;
    /// the bikes' those with bikes in view, ticked or not, and those of bikes alone operating here, so that Bolt is not
    /// listed under Bikes in Zürich.
    func listedProviders(of kind: ScooterFilterKind) -> [ScooterProvider] {
        guard vehicleChoice == .both else { return availableProviders }
        let scooterProviders = Set(ScooterProviderCoverage.providers(in: viewport))
        var listed: Set<ScooterProvider>
        switch kind {
        case .scooter:
            listed = scooterProviders.subtracting(unsupportedProviders).subtracting(awayProviders.map(\.provider))
            for (provider, count) in visibleProviderCounts where count - visibleBikeProviderCounts[provider, default: 0] > 0 {
                listed.insert(provider)
            }
        case .bike:
            listed = Set(ScooterProviderCoverage.providers(in: viewport, bikes: true)).subtracting(scooterProviders)
            for (provider, count) in visibleBikeProviderCounts where count > 0 {
                listed.insert(provider)
            }
        }
        return ScooterProvider.allCases.filter { listed.contains($0) }
    }

    /// A provider's vehicles of a kind in view that pass the range filter, ticked or not.
    func count(for provider: ScooterProvider, kind: ScooterFilterKind) -> Int {
        let bikes = visibleBikeProviderCounts[provider, default: 0]
        return kind == .bike ? bikes : max(0, visibleProviderCounts[provider, default: 0] - bikes)
    }

    var hasActiveFilters: Bool {
        minimumRange > 0 || !allProvidersSelected || vehicleChoice != .scooters || !showsParking
    }

    /// The providers that are not sharing data here: a feed of theirs failed, they
    /// operate in the viewport and the map holds none of their scooters in view,
    /// whatever the rider's filters hide. City totals name no one, and neither does
    /// data that cannot tell who has scooters here: loaded for another area, or
    /// already without the scooters under the range minimum, which the server
    /// leaves out of clusters. The exception is the load that follows a move
    /// within the same area: what was known just before holds until the answer,
    /// so that the notice and the dashed chip do not leave and come back with
    /// every move of the map (loadingNearby on the website).
    var providerHealth: ScooterProviderHealth {
        guard let responseMetadata, responseMetadata.overview != true, (queryMinimumRange ?? 0) == 0 else { return .healthy }
        let inView: Set<ScooterProvider>
        if viewportIsLoaded {
            inView = unfilteredVisibleProviders
        } else if let answeredView, loadIssue == nil, answerIsForVehicleChoice, answeredView.bounds.intersects(viewport) {
            inView = answeredView.providers
        } else {
            return .healthy
        }
        return ScooterProviderHealth(
            failedSources: responseMetadata.failedSources,
            operating: operatingProviders,
            inView: inView,
            unsupported: Set(responseMetadata.unsupported),
            away: Set(awayProviders.map(\.provider))
        )
    }

    /// The calm lines under the dock status: a night ban, the season, the providers no longer shown here, the brands
    /// not shown yet and the providers gone from here where no other operates, providers down, truncation, parking
    /// (none with Parking spots off). Of those on a seasonal break, the season says it.
    var dockNotices: [ScooterDockNotice] {
        guard let responseMetadata else { return [] }
        let unsupported = unsupportedProviders
        let notYet = notYetBrands
        let everyProviderUnshown = everyProviderUnshown
        return ScooterDockNotice.notices(
            // A night ban is a rule for scooters: with bikes alone it is not said.
            curfew: vehicleChoice.includesScooters ? RentalCurfew.active(at: viewport.center, on: clock()) : nil,
            // Nor the season while a provider no longer shown, or not shown yet, runs in the view, as the website: it
            // may run through the season (Ryde in Jyväskylä).
            season: unsupported.isEmpty && notYet.isEmpty ? season(seasonOver: responseMetadata.seasonOver) : nil,
            // Bikes in view, with Both, say nothing of the scooters; every bike passes the range minimum, so all are counted.
            scootersInView: unfilteredVisibleCount > visibleBikeProviderCounts.values.reduce(0, +),
            unsupported: everyProviderUnshown ? unsupported : [],
            notYet: everyProviderUnshown ? notYet : [],
            away: everyProviderUnshown ? awayProviders : [],
            health: providerHealth,
            metadata: responseMetadata,
            shownCount: representedVehicleCount,
            showsParking: showsParking
        )
    }

    /// The season of the town in the middle of the view, for the vehicles chosen: its scooters', or its bike shares' with
    /// Bikes alone, and with Both where no app has scooters, as in Kladno (seasonAt on the website). Any bike in view ends
    /// the bikes', whatever the rider's filters hide.
    private func season(seasonOver: Set<String>) -> ScooterSeasonalPause.Active? {
        let center = viewport.center
        if vehicleChoice.includesScooters,
           let season = ScooterSeasonalPause.active(at: center, on: clock(), seasonOver: seasonOver) { return season }
        guard vehicleChoice.includesBikes, unfilteredVisibleCount == 0,
              vehicleChoice == .bikes || !ScooterCityCatalog.cities.contains(where: { $0.bounds.contains(center) })
        else { return nil }
        return ScooterSeasonalPause.activeForBikes(at: center, on: clock())
    }

    func count(for provider: ScooterProvider) -> Int {
        visibleProviderCounts[provider, default: 0]
    }

    var allProviderCount: Int { visibleProviderCounts.values.reduce(0, +) }

    /// The providers of the dock's chips and the panel's list, in catalogue order: each counts its vehicles of the kinds
    /// chosen and shows as on where its set, or with Both either set, has it on.
    var filterProviders: [ScooterProviderEntry] {
        let down = Set(providerHealth.downProviders)
        let isFilteringProviders = !allProvidersSelected
        let statuses = lastSeenStatuses
        let shown = providersShown
        return availableProviders.map { provider in
            let count = count(for: provider)
            let isDown = down.contains(provider)
            let isEnabled = shown.contains(provider)
            let fadedCount = visibleLastSeenProviderCounts[provider, default: 0]
            return ScooterProviderEntry(
                provider: provider,
                count: count,
                isEnabled: isEnabled,
                isSelected: isFilteringProviders && isEnabled && !isDown,
                isDown: isDown,
                faded: statuses[provider].flatMap { status in
                    fadedCount > 0
                        ? ScooterProviderEntry.Faded(count: fadedCount, seenAt: status.seenAt, updating: status.updating)
                        : nil
                }
            )
        }
    }

    /// The providers in the Filters sheet (Desk [552]): with Both chosen a group for scooters and one for bikes, each
    /// left out without a provider; otherwise the one of the vehicles chosen, without a heading, empty where no
    /// provider operates. Each row counts its kind in view and is ticked by its kind's set. The scooters' list ends
    /// with the providers gone from here or on a break, those ScootRadar no longer shows here, then the brands it
    /// doesn't show yet, greyed, which no tick changes.
    var filterProviderGroups: [ScooterProviderGroup] {
        let down = Set(providerHealth.downProviders)
        let unsupported = awayProviders.map(ScooterProviderEntry.away)
            + unsupportedProviders.map(ScooterProviderEntry.unsupported)
        let notYet = notYetBrands
        func group(_ kind: ScooterFilterKind, showsHeading: Bool) -> ScooterProviderGroup {
            let enabled = enabledProviders(of: kind)
            let entries = listedProviders(of: kind).map { provider in
                let isDown = down.contains(provider)
                let isEnabled = enabled.contains(provider)
                return ScooterProviderEntry(
                    provider: provider,
                    count: count(for: provider, kind: kind),
                    isEnabled: isEnabled,
                    isSelected: false,
                    isDown: isDown
                )
            }
            return ScooterProviderGroup(
                kind: kind,
                entries: kind == .scooter ? entries + unsupported : entries,
                showsHeading: showsHeading,
                notYet: kind == .scooter ? notYet : []
            )
        }
        switch vehicleChoice {
        case .scooters: return [group(.scooter, showsHeading: false)]
        case .bikes: return [group(.bike, showsHeading: false)]
        case .both:
            return [group(.scooter, showsHeading: true), group(.bike, showsHeading: true)]
                .filter { !$0.isEmpty }
        }
    }

    /// The apps whose scooters are drawn faded in view now, in catalogue order: those shown by the
    /// provider filter, with what is known of theirs.
    var fadedApps: [ScooterFadedApp] {
        guard visibleLastSeenCount > 0 else { return [] }
        let statuses = lastSeenStatuses
        let shown = providersShown
        return ScooterProvider.allCases.compactMap { provider in
            guard let status = statuses[provider], visibleLastSeenProviderCounts[provider, default: 0] > 0,
                  shown.contains(provider) else { return nil }
            return ScooterFadedApp(provider: provider, status: status)
        }
    }

    /// The chips after "All": providers that are down first, then by count,
    /// largest first, then those gone from here or on a break, and last those
    /// ScootRadar no longer shows here, greyed. Ties keep the catalogue order.
    var dockChips: [ScooterProviderEntry] {
        let entries = filterProviders
        let sharing = entries.enumerated()
            .filter { !$0.element.isDown }
            .sorted { lhs, rhs in
                lhs.element.count != rhs.element.count
                    ? lhs.element.count > rhs.element.count
                    : lhs.offset < rhs.offset
            }
            .map(\.element)
        return entries.filter(\.isDown) + sharing + awayProviders.map(ScooterProviderEntry.away)
            + unsupportedProviders.map(ScooterProviderEntry.unsupported)
    }

    /// Whether the dock's greyed chips are counted as shown: not over the city totals, where it lists those of a whole
    /// country, which nobody there looked for, as on the website (greyedChipViews, src/lib/dockModel.ts).
    var countsGreyedChips: Bool {
        viewportZoom > ScooterClusteringPolicy.maximumOverviewZoom
    }

    /// Whether the town shown with Bikes alone was counted since they were chosen, or the map opened with them.
    @ObservationIgnored private var bikesAloneCounted = false

    /// An answer for the view with Bikes alone chosen: counted as `bikes_only_view` with how many of the apps running
    /// here the map leaves out, those that rent no bikes here, once each time Bikes is chosen or the app starts with it,
    /// not over the city totals nor where no app runs (docs/analytics.md, "Feature use").
    private func noteBikesAlone() {
        guard vehicleChoice == .bikes, !bikesAloneCounted, countsGreyedChips, viewportIsLoaded else { return }
        let here = ScooterProviderCoverage.providers(in: viewport, bikes: true)
        guard !here.isEmpty else { return }
        bikesAloneCounted = true
        ScooterAnalytics.shared.track("bikes_only_view", value: Set(here).subtracting(availableProviders).count)
    }

    /// The explanation open over the map, after a tap on the chip of a provider ScootRadar no longer shows here.
    var unsupportedExplanation: ScooterUnsupportedExplanation?
    /// The providers whose greyed chip the dock has shown since the app started, each counted once.
    @ObservationIgnored private var unsupportedChipsCounted: Set<ScooterProvider> = []

    /// The greyed chip of a provider ScootRadar no longer shows here is in the dock: counted as `unsupported_view`,
    /// once an app start for each provider (docs/analytics.md, "Feature use").
    func noteUnsupportedChipShown(_ provider: ScooterProvider) {
        guard countsGreyedChips, unsupportedChipsCounted.insert(provider).inserted else { return }
        ScooterAnalytics.shared.track("unsupported_view", provider: provider.rawValue)
    }

    /// A tap on the greyed chip: why the provider isn't shown here, counted as `unsupported_open` at each tap.
    func explainUnsupported(_ provider: ScooterProvider) {
        ScooterAnalytics.shared.track("unsupported_open", provider: provider.rawValue)
        notYetExplanation = nil
        awayExplanation = nil
        unsupportedExplanation = ScooterUnsupportedExplanation(provider: provider)
    }

    /// The explanation open over the map, after a tap on the chip of a brand ScootRadar doesn't show here yet.
    var notYetExplanation: ScooterNotYetExplanation?
    /// The brands, by id, whose greyed chip the dock has shown since the app started, each counted once.
    @ObservationIgnored private var notYetChipsCounted: Set<String> = []

    /// The greyed chip of a brand ScootRadar doesn't show here yet is in the dock: counted as `not_yet_view` with the
    /// brand's id, once an app start for each brand (docs/analytics.md, "Feature use").
    func noteNotYetChipShown(_ brand: ScooterNotYetBrand) {
        guard countsGreyedChips, notYetChipsCounted.insert(brand.id).inserted else { return }
        ScooterAnalytics.shared.track("not_yet_view", provider: brand.id)
    }

    /// A tap on its greyed chip: that its scooters are in its own app, counted as `not_yet_open` at each tap, which
    /// tells which missing brand riders want most.
    func explainNotYet(_ brand: ScooterNotYetBrand) {
        ScooterAnalytics.shared.track("not_yet_open", provider: brand.id)
        unsupportedExplanation = nil
        awayExplanation = nil
        notYetExplanation = ScooterNotYetExplanation(brand: brand)
    }

    /// The explanation open over the map, after a tap on the chip of a provider gone from here or on a break.
    var awayExplanation: ScooterAwayExplanation?
    /// The use counters of the away chips the dock has shown since the app started, "departed_view:bird", each
    /// counted once.
    @ObservationIgnored private var awayChipsCounted: Set<String> = []

    /// The greyed chip of a provider gone from here, or on a break, is in the dock: counted as `departed_view` or
    /// `on_break_view` with the provider, once an app start for each (docs/analytics.md, "Feature use").
    func noteAwayChipShown(_ away: ScooterProviderAway) {
        guard countsGreyedChips, awayChipsCounted.insert("\(away.viewEvent):\(away.provider.rawValue)").inserted else { return }
        ScooterAnalytics.shared.track(away.viewEvent, provider: away.provider.rawValue)
    }

    /// A tap on its greyed chip: the day it left, or when its scooters are back, counted as `departed_open` or
    /// `on_break_open` at each tap.
    func explainAway(_ away: ScooterProviderAway) {
        ScooterAnalytics.shared.track(away.openEvent, provider: away.provider.rawValue)
        unsupportedExplanation = nil
        notYetExplanation = nil
        awayExplanation = ScooterAwayExplanation(away: away)
    }

    /// What the filter sheet's "Show n scooters" button promises: filters apply
    /// as they are chosen, so this is the count on the map.
    var showResultsTitle: String {
        ScooterFiltering.showResultsTitle(count: visibleCount, kinds: vehicleChoice)
    }

    /// The providers listed under Passes: those operating in the viewport or
    /// with a pass, and every provider when that leaves none. Those of scooters
    /// too with Bikes alone chosen: a pass is no matter of what the map shows.
    var passProviders: [ScooterProvider] {
        let operating = Set(availableProviders).union(vehicleChoice == .bikes ? ScooterProviderCoverage.providers(in: viewport) : [])
        let listed = ScooterProvider.allCases.filter {
            operating.contains($0) || ridePass(for: $0).enabled
        }
        return listed.isEmpty ? ScooterProvider.allCases : listed
    }

    /// What the dock shows.
    var dock: ScooterDockContent {
        if let selectedScooter { return .scooter(selectedScooter) }
        if let selectedParking { return .parking(selectedParking) }
        if let selectedStation { return .station(selectedStation) }
        if case let .outOfDate(failure, lastUpdate) = loadIssue {
            // The notice under the search bar says why the map is empty, and that it is coming back.
            if maintenance != nil { return .waiting }
            return .outOfDate(failure, lastUpdate: lastUpdate)
        }
        guard let lastUpdated else {
            return loadIssue == nil ? .finding(chips: []) : .waiting
        }

        // A failure already explains an empty map.
        let isEmpty = visibleCount == 0 && loadIssue == nil
        // Faded scooters on screen: the map is not empty, and the status line says whose they are.
        let showsFaded = visibleLastSeenCount > 0
        let fadedApps = fadedApps
        // No provider operates here but those ScootRadar no longer shows, as Ryde in Umeå, doesn't show yet, or that
        // have left or are on a break: the summary, its notice and their greyed chips say so, rather than the closest
        // covered cities.
        let everyProviderUnshown = everyProviderUnshown
        if isEmpty {
            // No provider operates here, whatever the pending request answers. With scooters chosen in a town of
            // bikes alone, as Paris, the dock offers its bikes rather than saying there is no data (the website's).
            if availableProviders.isEmpty, !everyProviderUnshown, !showsFaded, !scootersHere {
                return bikesHere ? .bikesHere : .outsideCoverage(closestCities)
            }
            // The data on the map is for another area: no count to show yet.
            guard viewportIsLoaded else { return .finding(chips: dockChips, notYet: notYetBrands) }
            if !showsFaded, let filterSummary = hiddenByFilters { return .filtersHideEverything(filterSummary) }
            // None counted yet, only faded ones: the server's sweep is finding them, which may take a minute
            // or two. The line under says whose and since when.
            if let status = ScooterDockStatus.updating(fadedApps) {
                return .finding(chips: dockChips, notYet: notYetBrands, notices: dockNotices, status: status)
            }
            // Bikes whose answer is still refreshing, as a Lime group's first sweep for its e-bikes: none found yet is
            // not "No bikes here" until an answer that is not refreshing holds none (docs/bikes-beta.md).
            if vehicleChoice.includesBikes, responseMetadata?.refreshing == true {
                return .finding(chips: dockChips, notYet: notYetBrands, notices: dockNotices)
            }
        }

        let isOverview = responseMetadata?.overview == true
        let down = providerHealth.downProviders
        let everyProviderDown = !down.isEmpty && Set(availableProviders).isSubset(of: down)
        let hint: ScooterDockHint? = if isEmpty {
            everyProviderDown || everyProviderUnshown || showsFaded ? nil : .emptyArea
        } else {
            isOverview && visibleCount > 0 ? .tapCity : nil
        }
        return .summary(ScooterDockSummary(
            count: visibleCount,
            countContext: activeOrigin.map { viewport.contains($0.point) } == true ? .nearby : .onThisMap,
            lastUpdated: lastUpdated,
            refreshFailure: refreshFailure,
            isOverview: isOverview,
            isDelayed: responseMetadata?.stale == true,
            underMaintenance: maintenance != nil,
            notices: dockNotices,
            hint: hint,
            chips: dockChips,
            notYet: notYetBrands,
            lead: isOverview ? nil : dockLead,
            everyProviderDown: everyProviderDown,
            everyProviderUnshown: everyProviderUnshown,
            fadedApps: fadedApps,
            staleApps: staleApps,
            kinds: vehicleChoice
        ))
    }

    /// Scooters stand faded where they were last seen, and new positions of theirs are on their way.
    private var isFilling: Bool {
        loadIssue == nil && fadedApps.contains(where: \.status.updating)
    }

    /// A refresh that failed while the server is down is no failure to retry by hand: the notice says it, and
    /// the map asks again by itself.
    private var refreshFailure: ScooterLoadFailure? {
        guard case let .refreshFailed(failure, _) = loadIssue, maintenance == nil else { return nil }
        return failure
    }

    /// The failed refresh or the delay to report at the top of a scooter or bay
    /// card, which hides the dock's own status line. Nil while the data is healthy,
    /// and while faded scooters stand where they were last seen, which the dock
    /// reports as an update rather than a delay.
    var cardStatus: ScooterDockStatus? {
        if maintenance != nil, let lastUpdated { return .delayed(showing: lastUpdated) }
        if case let .refreshFailed(failure, showing) = loadIssue {
            return failure == .offline ? .offline(showing: showing) : .refreshFailed(showing: showing)
        }
        guard !isFilling else { return nil }
        return delayedStatus
    }

    /// While the server behind the scooter data is down: the calm notice under the search bar, as on the web.
    /// "Scooter data is paused for a few minutes of maintenance. Showing scooters from 22:02." over the scooters
    /// kept, "ScootRadar is down for a few minutes of maintenance. Scooters will be back shortly." without any,
    /// and "Scheduled maintenance, back around 22:20." after either when it was announced, or once that time has
    /// passed on this device's clock, "Scheduled maintenance is taking longer than planned." Nil otherwise.
    var maintenanceNotice: String? { maintenanceNotice(at: clock()) }

    /// The maintenance notice as it reads at `now`, for a banner that is told the time again as it passes.
    func maintenanceNotice(at now: Date) -> String? {
        guard let maintenance else { return nil }
        let showing: Date? = if case .outOfDate = loadIssue { nil } else { lastUpdated }
        var lines = [showing.map {
            String(
                format: String(localized: "Scooter data is paused for a few minutes of maintenance. Showing scooters from %@."),
                ScooterDockStatus.clockTime($0)
            )
        } ?? ScooterLoadFailure.maintenance.message]
        if let backAround = maintenance.backAround {
            lines.append(backAround > now
                ? String(format: String(localized: "Scheduled maintenance, back around %@."), ScooterDockStatus.clockTime(backAround))
                : String(localized: "Scheduled maintenance is taking longer than planned."))
        }
        return lines.joined(separator: " ")
    }

    /// Data the dock calls delayed: a stale answer naming an app switched on as late by `delayedAfter` or more, or
    /// one that names none, late as a whole. Nil otherwise, as for an answer of feeds being collected again, the
    /// first of a view outside Switzerland mostly, whose positions are not late.
    private var delayedStatus: ScooterDockStatus? {
        guard let lastUpdated else { return nil }
        return ScooterDockStatus.delayed(
            isStale: responseMetadata?.stale == true, showing: lastUpdated, staleApps: staleApps, at: clock()
        )
    }

    /// What VoiceOver is told when the dock turns into a card, which happens far
    /// from the marker that was activated: the card's own first lines. Nil for
    /// the count and its chips.
    var dockAnnouncement: String? {
        switch dock {
        case let .scooter(scooter):
            let name = String(
                format: scooter.named,
                scooter.providerInfo?.name ?? ScooterProvider.name(ofUnknown: scooter.provider)
            )
            return [name, walkingSummary(for: scooter)].compactMap { $0 }.joined(separator: ", ")
        case let .parking(parking):
            let heading = [parking.bayTitle, parkingSubtitle(for: parking)]
                .filter { !$0.isEmpty }
                .joined(separator: ", ")
            return "\(heading). \(parking.notice)"
        case let .station(station):
            let heading = [station.title, stationSubtitle(for: station)]
                .filter { !$0.isEmpty }
                .joined(separator: ", ")
            guard !station.isClosed else { return "\(heading). \(ScooterBikeStation.closedNotice)" }
            return "\(heading). \(station.figures().map { "\($0.value) \($0.label)" }.joined(separator: ", "))"
        case let .outOfDate(failure, lastUpdate):
            let title = String(localized: "These positions are out of date")
            return "\(title). \(ScooterDockStatus.outOfDateBody(failure, lastUpdate: lastUpdate))"
        case .finding, .waiting, .outsideCoverage, .bikesHere, .filtersHideEverything, .summary:
            return nil
        }
    }

    /// What the dock shows, in the one line a folded panel has under its
    /// search bar: the nearest scooter as "23 m · Bird · 1 min · Live", the
    /// count with the status where there is none, and the title of any other
    /// card. The map is beside it, so it says no more than a glance needs and
    /// fits the panel's width at the standard text size: "3'784 scooters",
    /// not "on this map". The status changes as the data ages, so ask again
    /// over time.
    func dockLine(at now: Date) -> ScooterDockLine {
        switch dock {
        case let .scooter(scooter):
            // The provider's name with its colour beside it says which card it is.
            let walk = approximateWalkingMinutes(to: scooter).map { walkPart(minutes: $0) }
            return ScooterDockLine(
                mark: .provider(scooter.providerInfo),
                title: scooter.providerInfo?.briefName ?? ScooterProvider.name(ofUnknown: scooter.provider),
                details: [walk, formattedDistance(for: scooter)].compactMap { $0 }
            )
        case let .parking(parking):
            let walk = approximateWalkingMinutes(to: parking).map { walkPart(minutes: $0) }
            return ScooterDockLine(
                mark: .provider(parking.providerInfo),
                title: parking.bayTitle,
                details: [parking.name.isEmpty ? nil : parking.name, walk].compactMap { $0 }
            )
        case let .station(station):
            let walk = approximateWalkingMinutes(to: station).map { walkPart(minutes: $0) }
            return ScooterDockLine(
                mark: .provider(station.providerInfo),
                title: station.title,
                details: [station.place, walk].compactMap { $0 }
            )
        case .outOfDate:
            return ScooterDockLine(
                mark: .symbol("clock"),
                title: String(localized: "These positions are out of date"),
                isWarning: true
            )
        case let .finding(_, _, _, status):
            return ScooterDockLine(mark: .progress, title: vehicleChoice.findingText, status: status)
        case .waiting:
            return ScooterDockLine(mark: .symbol("hourglass"), title: vehicleChoice.waitingText)
        case .outsideCoverage:
            return ScooterDockLine(mark: .symbol("map"), title: vehicleChoice.noDataText)
        case .bikesHere:
            return ScooterDockLine(mark: .symbol("bicycle"), title: String(localized: "No scooters here, but bikes"))
        case let .filtersHideEverything(summary):
            return ScooterDockLine(
                mark: .symbol("line.3.horizontal.decrease"),
                title: summary.title,
                details: summary.body.isEmpty ? [] : [summary.body]
            )
        case let .summary(summary):
            // Beside the nearest scooter the dock leaves "Live" out; alone on
            // its line the status is the only one in view, so it is always said.
            let status = summary.status(at: now)
            if let lead = summary.lead {
                return ScooterDockLine(
                    mark: .provider(lead.scooter.providerInfo),
                    title: lead.distance,
                    details: [lead.briefProviderName, String(format: String(localized: "%lld min"), Int64(lead.minutes))],
                    status: status
                )
            }
            let count = summary.count.formatted(.number.locale(ScooterLanguage.current.locale))
            let noun = ScooterPlural.isSingular(summary.count)
                ? vehicleChoice.words(
                    scooters: String(localized: "scooter"),
                    bikes: String(localized: "bike"),
                    vehicles: String(localized: "vehicle")
                )
                : vehicleChoice.words(
                    scooters: String(localized: "scooters"),
                    bikes: String(localized: "bikes"),
                    vehicles: String(localized: "vehicles")
                )
            return ScooterDockLine(mark: .symbol(vehicleChoice.symbol), title: "\(count) \(noun)", status: status)
        }
    }

    /// Whether the data on the map was loaded for the area on screen. Only then
    /// is an empty map a fact about the area rather than a load in progress.
    private var viewportIsLoaded: Bool {
        queryCovers(viewport, zoom: viewportZoom, pending: false)
    }

    /// The filters and what they hide, when they are the reason the loaded area is empty.
    private var hiddenByFilters: ScooterFilterSummary? {
        // The vehicles chosen are those asked for, not hidden: Bikes alone, with no other filter, hides nothing.
        guard minimumRange > 0 || !allProvidersSelected else { return nil }
        // The response cannot tell how many scooters there are once the server
        // filtered clustered data by range or cut the list short.
        let isCountKnown = (queryMinimumRange ?? 0) == 0 && responseMetadata?.truncated != true
        let hiddenCount: Int? = isCountKnown ? unfilteredVisibleCount : nil
        // Filters that hide nothing are not the reason the map is empty.
        if hiddenCount == 0 { return nil }
        // Nor, as far as can be told, is a range minimum in a town whose scooters are away for the season, which the
        // dock says instead: none is known here whatever the apps switched off.
        if hiddenCount == nil, allProviderCount == 0, dockNotices.contains(where: { if case .season = $0 { true } else { false } }) { return nil }

        var providers: [ScooterProvider] = []
        // Named only where one here is off for all it has: with Both, an app whose bikes alone are off is on the map
        // (filterSummary on the website).
        let shown = providersShown
        if availableProviders.contains(where: { !shown.contains($0) }) {
            providers = availableProviders.filter(shown.contains)
            if providers.isEmpty {
                providers = ScooterProvider.allCases.filter(shown.contains)
            }
        }
        return ScooterFilterSummary(
            hiddenCount: hiddenCount,
            providers: providers,
            minimumRange: minimumRange > 0 ? minimumRange : nil,
            kinds: vehicleChoice
        )
    }

    func formattedDistance(for scooter: Scooter) -> String? {
        if let metres = routeDistance(to: .scooter(scooter)) { return Scooter.formattedLength(meters: metres) }
        guard let origin = activeOrigin?.point else { return nil }
        return scooter.formattedDistance(from: origin)
    }

    func straightLineDistance(to scooter: Scooter) -> CLLocationDistance? {
        guard let origin = activeOrigin?.point else { return nil }
        return scooter.distance(from: origin)
    }

    /// What is left to walk along the route on the map, or else the straight line.
    func walkingDistance(to scooter: Scooter) -> CLLocationDistance? {
        routeDistance(to: .scooter(scooter)) ?? straightLineDistance(to: scooter)
    }

    func approximateWalkingMinutes(to scooter: Scooter) -> Int? {
        guard let distance = walkingDistance(to: scooter), distance.isFinite else { return nil }
        return ScooterMapLook.walkingMinutes(metres: distance)
    }

    func approximateWalkingMinutes(to parking: ScooterParking) -> Int? {
        if let metres = routeDistance(to: .parking(parking)) { return ScooterMapLook.walkingMinutes(metres: metres) }
        guard let origin = activeOrigin?.point else { return nil }
        let distance = Self.distance(
            from: origin,
            to: GeoPoint(latitude: parking.latitude, longitude: parking.longitude)
        )
        guard distance.isFinite else { return nil }
        return ScooterMapLook.walkingMinutes(metres: distance)
    }

    /// The second line of the scooter card: "≈4 min walk · 320 m", or
    /// "≈4 min walk from Zürich HB · 320 m" when the origin is a searched
    /// place. Nil without an origin.
    func walkingSummary(for scooter: Scooter) -> String? {
        guard let minutes = approximateWalkingMinutes(to: scooter),
              let distance = formattedDistance(for: scooter) else { return nil }
        if let searchedDestination {
            return String(
                format: String(localized: "≈%1$lld min walk from %2$@ · %3$@"),
                Int64(minutes),
                searchedDestination.title.isolated,
                distance
            )
        }
        return String(format: String(localized: "≈%1$lld min walk · %2$@"), Int64(minutes), distance)
    }

    /// The walk to a bike station: what is left of the route on the map, or else the straight line from the place
    /// walked from, as to a bay. Nil without an origin.
    func approximateWalkingMinutes(to station: ScooterBikeStation) -> Int? {
        if let metres = routeDistance(to: .station(station)) { return ScooterMapLook.walkingMinutes(metres: metres) }
        guard let origin = activeOrigin?.point else { return nil }
        let distance = station.distance(from: origin)
        guard distance.isFinite else { return nil }
        return ScooterMapLook.walkingMinutes(metres: distance)
    }

    /// The minutes on the name beside the selected station's sign: the walk as its card has it, or else from where
    /// the answer was asked (`distance_m`), as on the web.
    func signWalkingMinutes(to station: ScooterBikeStation) -> Int? {
        approximateWalkingMinutes(to: station)
            ?? station.distanceMeters.flatMap { $0.isFinite ? ScooterMapLook.walkingMinutes(metres: $0) : nil }
    }

    /// The second line of the station card: "Old Steine · ≈3 min walk", as the bay card's, the name alone without
    /// an origin, the walk alone for a station unnamed.
    func stationSubtitle(for station: ScooterBikeStation) -> String {
        let walk = approximateWalkingMinutes(to: station).map { walkPart(minutes: $0) }
        switch (station.place, walk) {
        case let (place?, walk?): return String(format: String(localized: "%1$@ · %2$@"), place.isolated, walk)
        case let (place?, nil): return place
        case let (nil, walk?): return walk
        case (nil, nil): return ""
        }
    }

    /// The second line of the bay card: "Rue Faidherbe · ≈3 min walk", with
    /// "from Zürich HB" when the origin is a searched place, or the name alone
    /// without an origin.
    func parkingSubtitle(for parking: ScooterParking) -> String {
        guard let minutes = approximateWalkingMinutes(to: parking) else { return parking.name }
        let walk = walkPart(minutes: minutes)
        guard !parking.name.isEmpty else { return walk }
        return String(format: String(localized: "%1$@ · %2$@"), parking.name.isolated, walk)
    }

    /// "≈3 min walk", or "≈3 min walk from Zürich HB" when the origin is a
    /// searched place.
    private func walkPart(minutes: Int) -> String {
        guard let searchedDestination else {
            return String(format: String(localized: "≈%lld min walk"), Int64(minutes))
        }
        return String(
            format: String(localized: "≈%1$lld min walk from %2$@"),
            Int64(minutes),
            searchedDestination.title.isolated
        )
    }

    func setRideEstimateMinutes(_ minutes: Int) {
        let normalizedMinutes = RideEstimateDuration.normalized(minutes)
        guard normalizedMinutes != rideEstimateMinutes else { return }
        ScooterAnalytics.shared.track("ride_duration", value: normalizedMinutes)
        rideEstimateMinutes = normalizedMinutes
        defaults.set(normalizedMinutes, forKey: Self.rideEstimateMinutesKey)
    }

    func ridePass(for provider: ScooterProvider) -> ProviderRidePass {
        ridePasses[provider] ?? ProviderRidePass()
    }

    func setRidePass(_ pass: ProviderRidePass, for provider: ScooterProvider) {
        ScooterAnalytics.shared.track("ride_pass_change", provider: provider.rawValue)
        ridePasses[provider] = pass
        persistRidePasses()
    }

    func ridePriceQuote(
        for scooter: Scooter,
        now: Date = .now,
        calendar: Calendar = .current
    ) -> RidePriceQuote? {
        guard let pricing = scooter.pricing else { return nil }
        let pass = scooter.providerInfo.map(ridePass(for:))
        return RidePriceEstimator.quote(
            pricing: pricing,
            durationMinutes: rideEstimateMinutes,
            pass: pass,
            now: now,
            calendar: calendar
        )
    }

    /// What a launch asked for before its map was made, and the fix it asked around.
    private struct LaunchAsk {
        let location: CLLocation
        let query: ScooterFollowUpQuery
        let answer: Task<ScooterResponse, any Error>
        let at: Date
    }

    /// Asks for the scooters around the phone's last fix as soon as the app opens, while its map is being made and laid
    /// out and goes there, which took longer than the answer: the load of the view it comes to takes them. The same
    /// request, sooner. Not without a fix the map may open on, nor before a map has gone to the rider once, which is how
    /// far around them it shows (focusedView): `start` then asks as it always has.
    func askAhead() {
        guard !hasStarted, launchAsk == nil, isLocationAuthorized, let location = locationManager.location,
              ScooterLocationPolicy.isAcceptable(location, maximumAccuracy: ScooterLocationPolicy.preferredAccuracy) ||
                ScooterLocationPolicy.isRecent(location),
              let (view, zoom) = focusedView(around: GeoPoint(location.coordinate)) else { return }
        let query = query(for: view.expanded(by: Self.queryMargin), zoom: zoom)
        // Not on the main actor, which has the map to make.
        let answer = Task.detached { [api] in try await Self.ask(query, of: api) }
        launchAsk = LaunchAsk(location: location, query: query, answer: answer, at: clock())
    }

    /// What the launch asked for, while it is what the filters ask for, and fresh.
    private var usableLaunchAsk: LaunchAsk? {
        guard let launchAsk, query(for: launchAsk.query.bounds, zoom: launchAsk.query.zoom) == launchAsk.query,
              (0 ..< 20).contains(clock().timeIntervalSince(launchAsk.at)) else { return nil }
        return launchAsk
    }

    /// What the launch asked for, if it serves a load of the map as it is now.
    private func launchAsk(servingAt zoom: Int) -> LaunchAsk? {
        guard let ask = usableLaunchAsk, ask.query.bounds.contains(viewport),
              ScooterClusteringPolicy.representationsMatch(ask.query.zoom, zoom) else { return nil }
        return ask
    }

    /// Whether the map is still on its way to the rider: it has shown no view of where they are.
    private var isGoingToRider: Bool {
        awaitedFocus != nil && focusRequest?.point == awaitedFocus
    }

    private func dropLaunchAsk() {
        launchAsk?.answer.cancel()
        launchAsk = nil
    }

    private nonisolated static func ask(
        _ query: ScooterFollowUpQuery, of api: any ScooterAPIClient, askedAhead: Task<ScooterResponse, any Error>? = nil
    ) async throws -> ScooterResponse {
        if let askedAhead {
            do {
                return try await askedAhead.value
            } catch ScooterAPIError.offline, ScooterAPIError.network {
                // The phone may only just have come out of a pocket: asked again, as it would have been now.
            }
        }
        return try await api.scooters(
            bounds: query.bounds, zoom: query.zoom, minimumRange: query.minimumRange, vehicles: query.vehicles
        )
    }

    /// What the map shows once it has gone to the rider at `point`, as it did the last time: its edges, kept as degrees
    /// of latitude from the rider, and its zoom. They depend on the screen and the window. Nil before the first time.
    private func focusedView(around point: GeoPoint) -> (view: GeoBounds, zoom: Int)? {
        guard let kept = defaults.array(forKey: Self.focusedViewKey) as? [Double], kept.count == 5,
              kept.allSatisfy(\.isFinite) else { return nil }
        let widening = 1 / max(0.01, cos(point.latitude * .pi / 180))
        return (GeoBounds(
            south: max(-90, point.latitude - kept[0]), west: GeoBounds.wrapped(point.longitude - kept[1] * widening),
            north: min(90, point.latitude + kept[2]), east: GeoBounds.wrapped(point.longitude + kept[3] * widening)
        ), Int(kept[4]))
    }

    /// Keeps how far around the rider the map shows, the first time it does after going to them.
    private func noteFocusedView(_ view: GeoBounds, zoom: Int) {
        // Not the country the map opens on, which may well have the rider in it.
        guard isGoingToRider, let point = awaitedFocus, view.contains(point),
              view.north - view.south < 0.05 else { return }
        awaitedFocus = nil
        let narrowing = max(0.01, cos(point.latitude * .pi / 180))
        defaults.set([
            point.latitude - view.south, GeoBounds.wrapped(point.longitude - view.west) * narrowing,
            view.north - point.latitude, GeoBounds.wrapped(view.east - point.longitude) * narrowing, Double(zoom),
        ], forKey: Self.focusedViewKey)
    }

    /// Grouped by the server, the scooters are filtered there; one by one, here.
    private func query(for bounds: GeoBounds, zoom: Int) -> ScooterFollowUpQuery {
        ScooterFollowUpQuery(
            bounds: bounds, zoom: zoom, minimumRange: ScooterClusteringPolicy.shouldCluster(at: zoom) ? minimumRange : 0,
            vehicles: vehicleChoice
        )
    }

    /// How much more than the view is asked for, on each side.
    private static let queryMargin = 0.25

    func start() {
        guard !hasStarted else { return }
        hasStarted = true
        // What the map opened with, saved or a link's, once each start, as the website's on each page load (Desk [552]).
        ScooterAnalytics.shared.track("vehicles_start", result: vehicleChoice.analyticsResult)

        switch locationManager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse:
            startHeadingUpdates()
            // The fix the scooters were asked for around, if they were (askAhead).
            if let cachedLocation = launchAsk?.location ?? locationManager.location,
               ScooterLocationPolicy.isAcceptable(
                   cachedLocation,
                   maximumAccuracy: ScooterLocationPolicy.preferredAccuracy
               ) {
                acceptLocation(cachedLocation)
            } else {
                requestLocationAccess()
                if let lastLocation = launchAsk?.location ?? locationManager.location,
                   ScooterLocationPolicy.isRecent(lastLocation) {
                    showRecentLocation(lastLocation)
                }
            }
        default:
            refresh()
        }
    }

    /// The phone's last fix of a few minutes ago, at the start, while the
    /// fresh fix is found: the map opens there and asks for its scooters at
    /// once, rather than show the start's city until the fix comes or the
    /// wait ends. It is not taken as the rider's position: no dot and no
    /// walking times. The fresh fix then moves the map to itself and asks
    /// for scooters if its view isn't loaded yet, unless the rider moved the
    /// map by hand meanwhile (mapMovedByHand); without one in time, the map
    /// stays here and says so. A link's place, or a place chosen meanwhile,
    /// keeps the map where it is, as for the fresh fix.
    private func showRecentLocation(_ location: CLLocation) {
        guard userLocation == nil, isLocating, !keepsMapOnFirstFix,
              placeChoices == placeChoicesAtLocate else { return }
        focusAndLoad(at: GeoPoint(location.coordinate))
    }

    /// The map goes to the rider's place at the zoom of Near me, and the
    /// scooters there are asked for at once.
    private func focusAndLoad(at point: GeoPoint) {
        requestUserFocus(at: point)
        awaitedFocus = point
        (viewport, viewportZoom) = focusedView(around: point) ?? (GeoBounds(region: MKCoordinateRegion(
            center: point.coordinate, latitudinalMeters: Self.userFocusMeters, longitudinalMeters: Self.userFocusMeters
        )), Self.userFocusZoom)
        fetchIfNeeded(for: viewport, zoom: viewportZoom)
    }

    func becameActive() {
        // iOS cuts the connections of an app that was away for a while.
        if !isSceneActive, fetchTask != nil { asksAgainIfItFails = true }
        isSceneActive = true
        // Coming back to the app counts as a touch.
        lastInteractionAt = clock()
        isPausedForIdle = false
        if hasStarted { startHeadingUpdates() }
        expireParkingIfNeeded()
        // A city's rules may have started or ended with their hours meanwhile.
        rebuildMapZones()
        // Back in the foreground a due refresh starts at once. The old data
        // stays on the map until the outcome is known.
        refreshIfDue(respectingAttemptGap: false)
        // Data not due for a refresh is as fresh as one would make it, and the
        // map may be the moment to ask for a rating. Before the first load, as
        // while the first fix is found, that load decides.
        if fetchTask == nil, lastSuccessAt != nil { reviewAfterLoad() }
    }

    func becameInactive() {
        isSceneActive = false
        stopHeadingUpdates()
        refreshTimerTask?.cancel()
        refreshTimerTask = nil
        // A moment to ask for a rating ends when the rider leaves.
        reviewDue = false
    }

    private func startHeadingUpdates() {
        guard isSceneActive, !isTrackingHeading, CLLocationManager.headingAvailable(),
              locationManager.authorizationStatus == .authorizedWhenInUse ||
                locationManager.authorizationStatus == .authorizedAlways else { return }
        isTrackingHeading = true
        // Location updates let Core Location resolve true north for the map.
        locationManager.startUpdatingLocation()
        locationManager.startUpdatingHeading()
    }

    /// Which way up the screen shows, for the heading to be the way the person faces.
    func setHeadingOrientation(_ orientation: CLDeviceOrientation) {
        guard locationManager.headingOrientation != orientation else { return }
        locationManager.headingOrientation = orientation
    }

    private func stopHeadingUpdates() {
        locationManager.stopUpdatingHeading()
        isTrackingHeading = false
        userHeading = nil
    }

    /// What the refresh timer does when it fires: bays past their time go, and
    /// the scooters are fetched again once they are due or have expired.
    func autoRefreshIfNeeded() {
        expireParkingIfNeeded()
        // A city's rules start and end with their hours.
        rebuildMapZones()
        refreshIfDue(respectingAttemptGap: true)
    }

    private var refreshAfter: TimeInterval {
        if let maintenance { return refreshPolicy.maintenanceGap(maintenance) }
        if let asked = refreshPolicy.askedFollowUp(responseMetadata) { return asked }
        guard let seconds = responseMetadata?.refreshAfterSeconds, seconds > 0 else {
            return refreshPolicy.defaultRefreshAfter
        }
        return TimeInterval(seconds)
    }

    /// When the data on the map was last what was asked for; nil while a load has failed, which stays due until one
    /// succeeds: a view moved to as the line dropped waited for the refresh of the view before it, up to a minute with
    /// the line long back.
    private var freshSince: Date? { loadIssue == nil ? lastSuccessAt : nil }

    private func refreshIfDue(respectingAttemptGap: Bool) {
        // A request in flight decides the outcome; nothing is cleared meanwhile.
        guard isSceneActive, fetchTask == nil else { return }
        guard lastAttemptAt != nil else {
            if !isLocating { refresh() }
            return
        }

        let due = respectingAttemptGap || maintenance != nil
            ? refreshPolicy.nextAttempt(
                lastSuccess: freshSince,
                refreshAfter: refreshAfter,
                expiresAt: vehiclesExpireAt,
                lastAttempt: lastAttemptAt,
                attemptGap: followUpGap
            )
            : refreshPolicy.refreshDue(
                lastSuccess: freshSince,
                refreshAfter: refreshAfter,
                expiresAt: vehiclesExpireAt,
                attemptGap: followUpGap
            )
        if clock() >= max(due, refusedUntil ?? due) {
            // Nobody has touched the map for a while: it stops asking until someone does.
            if clock().timeIntervalSince(lastInteractionAt) >= refreshPolicy.idlePause {
                isPausedForIdle = true
                scheduleRulesCheckWhilePaused()
            } else {
                refresh()
            }
        } else {
            scheduleAutomaticRefresh()
        }
    }

    /// The phone is online again, or on another network: what failed is asked for at once, not at the end of the gap
    /// between attempts, as on the website. A request still under way was sent before, and is asked for again at once
    /// if it fails.
    func networkCameBack() {
        if fetchTask != nil {
            asksAgainIfItFails = true
        } else if isSceneActive, loadIssue != nil, takeNetworkAsk() {
            refreshIfDue(respectingAttemptGap: false)
        }
    }

    /// One such ask per gap: a phone leaving a Wi-Fi may change its network several times in a few seconds.
    private func takeNetworkAsk() -> Bool {
        let now = clock()
        if let networkAskedAt, now.timeIntervalSince(networkAskedAt) < refreshPolicy.minimumAttemptGap { return false }
        networkAskedAt = now
        return true
    }

    /// A touch anywhere in the window, or a key: a paused map refreshes at once
    /// if its data is due, and the automatic refreshes start again.
    func noteInteraction() {
        lastInteractionAt = clock()
        // The ask for a rating waits for a map nobody touches: the next fresh
        // load is the next moment.
        reviewDue = false
        guard isPausedForIdle else { return }
        isPausedForIdle = false
        // A city's rules may have started or ended with their hours since the last look.
        rebuildMapZones()
        refreshIfDue(respectingAttemptGap: false)
    }

    /// The paused map has no refresh timer, whose ticks redraw a city's rules by the clock: its rules over the map are
    /// looked at every `refreshPolicy.pausedRulesCheck` instead, and redrawn when one has started or ended with its
    /// hours, as Seoul's at noon and 23:00 (fresh-eyes review of 14 November 2026, iPhone finding 4). Nothing is
    /// fetched.
    private func scheduleRulesCheckWhilePaused() {
        refreshTimerTask?.cancel()
        let delay = refreshPolicy.pausedRulesCheck
        refreshTimerTask = Task { [weak self] in
            do { try await Task.sleep(for: .seconds(delay)) } catch { return }
            guard let self, isPausedForIdle else { return }
            refreshTimerTask = nil
            let now = clock()
            if mapRuleZones.contains(where: { $0.inForce != $0.rule.inForce(at: now) }) { rebuildMapZones() }
            scheduleRulesCheckWhilePaused()
        }
    }

    private func scheduleAutomaticRefresh() {
        refreshTimerTask?.cancel()
        refreshTimerTask = nil
        guard isSceneActive, fetchTask == nil, lastAttemptAt != nil else { return }

        let nextAttempt = refreshPolicy.nextAttempt(
            lastSuccess: freshSince,
            refreshAfter: refreshAfter,
            expiresAt: vehiclesExpireAt,
            lastAttempt: lastAttemptAt,
            attemptGap: followUpGap
        )
        let delay = max(0, max(nextAttempt, refusedUntil ?? nextAttempt).timeIntervalSince(clock()))
        refreshTimerTask = Task { [weak self] in
            do { try await Task.sleep(for: .seconds(delay)) } catch { return }
            guard let self else { return }
            refreshTimerTask = nil
            autoRefreshIfNeeded()
        }
    }

    func updateViewport(_ region: MKCoordinateRegion, zoom: Int, zoomLevel: Double? = nil) {
        let nextViewport = GeoBounds(region: region)
        noteFocusedView(nextViewport, zoom: zoom)
        viewport = nextViewport
        viewportZoom = zoom
        updateZones()
        let nextZoomLevel = zoomLevel ?? Double(zoom)
        if nextZoomLevel != viewportZoomLevel {
            viewportZoomLevel = nextZoomLevel
            if responseMetadata?.overview == true { rebuildMapClusters() }
            rebuildMapStations()
        }
        clearSelectionIfHidden()

        if queryCovers(nextViewport, zoom: zoom, pending: false) {
            if fetchTask != nil && !queryCovers(nextViewport, zoom: zoom, pending: true) {
                cancelPendingFetch()
            }
            return
        }
        guard !queryCovers(nextViewport, zoom: zoom, pending: true) else { return }
        scheduleFetch(for: nextViewport.expanded(by: Self.queryMargin), zoom: zoom, debounce: true)
    }

    func refresh() {
        scheduleFetch(for: viewport.expanded(by: Self.queryMargin), zoom: viewportZoom, debounce: false)
        askAgainForFailedZones()
    }

    /// "Try again" and "Refresh": a manual refresh, fetched at once, after a refusal too.
    func retryLoad() {
        ScooterAnalytics.shared.track("refresh")
        refusedUntil = nil
        refresh()
    }

    /// A 429 says this network asked too often: the map asks for nothing more until the wait it names is over, neither
    /// by itself nor as it moves, or the refused minute would go on being asked for.
    private func noteRefusal(_ error: any Error) {
        guard case let .refused(retryAfter)? = error as? ScooterAPIError else { return }
        let now = clock()
        // The scooters' and the zones' of the same moment are one refusal.
        if now >= refusedUntil ?? now { refusals += 1 }
        let until = now.addingTimeInterval(refreshPolicy.refusedGap(retryAfter: retryAfter, refusals: refusals))
        refusedUntil = max(until, refusedUntil ?? until)
    }

    /// What is left of that wait, never more than the longest one, should this device's clock be set back meanwhile.
    private var refusalWait: TimeInterval {
        guard let refusedUntil else { return 0 }
        return min(refreshPolicy.maximumRetryAfter, max(0, refusedUntil.timeIntervalSince(clock())))
    }

    /// The rider's choice in the Filters sheet's Vehicles, or Show bikes in the dock of a town of bikes alone,
    /// counted as `vehicles_filter` as on the website; Reset's return to Scooters sends `filters_reset` alone.
    func chooseVehicles(_ choice: ScooterVehicleChoice) {
        guard choice != vehicleChoice else { return }
        ScooterAnalytics.shared.track("vehicles_filter", result: choice.analyticsResult)
        vehicleChoice = choice
    }

    /// The rider's choice in the Filters sheet's Parking spots, counted as `parking_filter` as on the website and
    /// as `zones_toggle` is; Reset's return to on sends `filters_reset` alone.
    func showParking(_ shows: Bool) {
        guard shows != showsParking else { return }
        ScooterAnalytics.shared.track("parking_filter", result: shows ? "enabled" : "disabled")
        chooseShowsParking(shows)
    }

    /// The dock's All chip and the panel's All providers row: both sets, whatever the vehicles chosen.
    func showAllProviders() {
        ScooterAnalytics.shared.track("providers_all")
        let all = Set(ScooterProvider.allCases)
        setProviderSets(scooters: all, bikes: all)
    }

    /// Those providers alone, in the set, or with Both the sets, of the vehicles chosen.
    func showProviders(_ providers: Set<ScooterProvider>) {
        ScooterAnalytics.shared.track("provider_filter", provider: providers.count == 1 ? providers.first?.rawValue : nil, value: providers.count)
        setProviderSets(
            scooters: vehicleChoice.includesScooters ? providers : nil,
            bikes: vehicleChoice.includesBikes ? providers : nil
        )
    }

    /// A chip of the dock or a row of the panel, on the set, or with Both the sets, of the vehicles chosen: from all
    /// providers, that one alone; that one alone, all again; otherwise it turns the provider off where it shows as on,
    /// in either set with Both, and on in both where it is off in both.
    func toggleQuickProvider(_ provider: ScooterProvider) {
        let shown = providersShown
        if allProvidersSelected {
            showProviders([provider])
        } else if shown == [provider] {
            showAllProviders()
        } else {
            let turnsOn = !shown.contains(provider)
            ScooterAnalytics.shared.track("provider_filter", provider: provider.rawValue, result: turnsOn ? "enabled" : "disabled")
            func toggled(_ set: Set<ScooterProvider>) -> Set<ScooterProvider> {
                turnsOn ? set.union([provider]) : set.subtracting([provider])
            }
            setProviderSets(
                scooters: vehicleChoice.includesScooters ? toggled(enabledProviders) : nil,
                bikes: vehicleChoice.includesBikes ? toggled(enabledBikeProviders) : nil
            )
        }
    }

    /// A provider's tick in the Filters sheet, in a kind's set: by default the set of the vehicles chosen, the scooters'
    /// with Both. Counted as `provider_filter` with the kind ticked (docs/analytics.md).
    func toggle(provider: ScooterProvider, kind: ScooterFilterKind? = nil) {
        let kind = kind ?? (vehicleChoice == .bikes ? .bike : .scooter)
        let isOn = enabledProviders(of: kind).contains(provider)
        ScooterAnalytics.shared.track(
            "provider_filter", provider: provider.rawValue, result: isOn ? "disabled" : "enabled", kind: kind.analyticsKind
        )
        switch kind {
        case .scooter:
            if isOn { enabledProviders.remove(provider) } else { enabledProviders.insert(provider) }
        case .bike:
            if isOn { enabledBikeProviders.remove(provider) } else { enabledBikeProviders.insert(provider) }
        }
    }

    /// The sheet's Reset, back to Scooters and to the parking bays too; the dock's "Show all", which shows what the
    /// filters hide of the vehicles chosen, `keepsVehicles`, and leaves the bays as the rider set them, as they hide
    /// no vehicle.
    func resetFilters(keepsVehicles: Bool = false) {
        ScooterAnalytics.shared.track("filters_reset")
        // A range the slider had not rested on was never chosen.
        rangeTracking?.cancel()
        rangeBeforeDrag = nil
        let minimumChanged = minimumRange != 0
        linkMinimumRange = nil
        chosenMinimumRange = 0
        let all = Set(ScooterProvider.allCases)
        setProviderSets(scooters: all, bikes: all)
        let vehiclesBefore = vehicleChoice
        if !keepsVehicles {
            // Kept as the rider's, also where a link had set them, as the website's Reset does.
            chooseShowsParking(true)
            vehicleChoice = .scooters
        }
        // A new choice asks again at every zoom, which the new minimum's groups don't need on top.
        if vehicleChoice == vehiclesBefore, minimumChanged {
            refetchFilteredClusters()
        }
    }

    /// Sets the minimum range in metres to the nearest whole step of the slider's unit (4 900 m → 5 km,
    /// or 3 mi where lengths are in miles).
    func setMinimumRange(_ metres: Int) {
        let normalizedValue = ScooterRangeFilter.snapped(metres, unit: rangeUnit)
        guard normalizedValue != minimumRange else { return }
        // The first step after a rest starts a drag.
        let before = rangeBeforeDrag ?? minimumRange
        rangeBeforeDrag = before
        // The rider's own, kept: a link's minimum is left.
        linkMinimumRange = nil
        chosenMinimumRange = normalizedValue
        refetchFilteredClusters()
        // A drag of the slider passes many steps and is one choice: the minimum is counted where it rests,
        // in metres, unless it rests where the drag started, a choice that changed nothing (the website and
        // Android 29147765 since 14 November 2026).
        rangeTracking?.cancel()
        rangeTracking = Task { [rangeRest] in
            do { try await Task.sleep(for: rangeRest) } catch { return }
            rangeBeforeDrag = nil
            if normalizedValue != before { ScooterAnalytics.shared.track("range_filter", value: normalizedValue) }
        }
    }

    /// The groups the server counted were counted with the minimums of before: they are asked for again. They stay
    /// on the map until the new ones come, as any answer stays until the next, and every count with them: until
    /// 14 November 2026 they went at once, and for a second or two the count, the chips, the dock and "Show n
    /// scooters" were those of the scooters standing alone, "Show 1 scooter" over Zürich (Android 1e8ebe2c). Nothing
    /// reads them as the new minimum's meanwhile: the request takes its minimum when it is sent, an older answer is
    /// dropped by its request id, and `queryCovers` tells the loaded minimum from the chosen one.
    private func refetchFilteredClusters() {
        guard ScooterClusteringPolicy.shouldCluster(at: viewportZoom) else { return }
        scheduleFetch(for: viewport.expanded(by: Self.queryMargin), zoom: viewportZoom, debounce: true)
    }

    func focusOnUser() {
        ScooterAnalytics.shared.track("locate")
        searchedDestination = nil
        keepsMapOnFirstFix = false
        if let userLocation {
            requestUserFocus(at: userLocation)
        } else {
            isLocating = true
            requestLocationAccess()
        }
    }

    /// ⌘+ and ⌘−: the map comes `steps` closer in, or goes out with a
    /// negative number, around what is in the middle of it.
    func zoom(by steps: Int) {
        guard steps != 0 else { return }
        zoomToken += 1
        zoomRequest = MapZoomRequest(steps: steps, token: zoomToken)
    }

    /// "Turn on location to see walking time" on a card: locates like Near me,
    /// but the map stays where it is, so the card is not closed by the map
    /// moving away from the scooter.
    func locateForWalkingTime() {
        guard userLocation == nil else { return }
        ScooterAnalytics.shared.track("locate")
        keepsMapOnFirstFix = true
        isLocating = true
        requestLocationAccess()
    }

    /// Chooses a place found in the search: it becomes the origin for walking
    /// times and the search's recent place, and the map moves there.
    func focusOnAddress(_ destination: MapDestination) {
        ScooterAnalytics.shared.track("search_select")
        choosePlace(destination)
    }

    /// The recent place's row in the search: chosen again like a result, also
    /// when the bar shows it already, which brings the map back to it.
    func chooseRecentPlace() {
        guard let recentPlace else { return }
        ScooterAnalytics.shared.track("search_select", result: "recent")
        choosePlace(recentPlace)
    }

    /// The ✕ of the recent place: the search and the device forget it. A place
    /// the bar shows stays there, and the map stays where it is.
    func forgetRecentPlace() {
        guard recentPlace != nil else { return }
        ScooterAnalytics.shared.track("search_forget")
        recentPlace = nil
    }

    /// `remembers`: whether the place becomes the search's recent place, as
    /// every place the rider chose does; a link's city is not one of them.
    private func choosePlace(_ destination: MapDestination, remembers: Bool = true) {
        // A walk under way goes on from the new place when it is still a walk
        // from there. Its route then shows the place and the scooter, and the
        // map fits it rather than move to the place first.
        let keepsWalk = walk.map {
            $0.isUnderway && WalkRoute.isWalk(from: destination.point, to: $0.target.point)
        } ?? false
        if !keepsWalk {
            selectedScooterID = nil
            selectedParkingID = nil
            selectedStationID = nil
        }
        placeChoices += 1
        searchedDestination = destination
        if remembers { recentPlace = destination }
        guard !keepsWalk else { return }
        focusToken += 1
        focusRequest = destination.kind == .city
            ? .city(destination.point, token: focusToken)
            : MapFocusRequest(point: destination.point, token: focusToken)
    }

    /// A "Cities with scooters" chip: like choosing the city as a place.
    func chooseCity(_ city: ScooterCity) {
        focusOnAddress(city.destination)
    }

    /// A closest-city chip: the city becomes the place, like its chip in the
    /// search, so walking times start there and not at the place without data.
    func focusOnCity(_ city: ScooterCity) {
        choosePlace(city.destination)
    }

    /// A link to the map from the website (ScooterMapLink). A city's centre,
    /// which is what the site's links carry, opens like the city chosen in the
    /// search, but does not replace the search's recent place, which the rider
    /// chose; any other point moves the map there and clears a place searched
    /// before, so the bar shows its placeholder as for a map the rider moved.
    /// Either way the first fix of the rider's location leaves the map where
    /// the link put it, also when the link opened the app before locating began.
    func open(_ link: ScooterMapLink) {
        // A link changes the map: a moment to ask for a rating waits for its fresh load.
        reviewDue = false
        // Its minimum, zones, vehicles and parking bays show while the app runs, not kept nor counted as choices
        // (range_filter, zones_toggle, vehicles_filter, parking_filter); a link without one shows the rider's own
        // again, as the website shows a link's for its visit (settingsSetBy in clientParams.ts).
        let minimumBefore = minimumRange
        let vehiclesBefore = vehicleChoice
        let zonesBefore = showsZones
        let parkingBefore = showsParking
        linkMinimumRange = link.minimumRange
        linkVehicleChoice = link.vehicleChoice
        linkShowsZones = link.showsZones
        linkShowsParking = link.showsParking
        // Other vehicles are asked for again at every zoom, which the new minimum's groups don't need on top.
        if vehicleChoice != vehiclesBefore {
            vehicleChoiceDidChange(from: vehiclesBefore)
        } else if minimumRange != minimumBefore {
            filtersDidChange()
            refetchFilteredClusters()
        }
        if showsZones != zonesBefore { updateZones() }
        if showsParking != parkingBefore { parkingDidChange() }
        guard let origin = link.origin else {
            ScooterAnalytics.shared.track("link_open", result: "map")
            return
        }
        keepsMapOnFirstFix = true
        if let city = ScooterCityCatalog.city(linkedAt: origin) {
            ScooterAnalytics.shared.track("link_open", result: "city")
            choosePlace(city.destination, remembers: false)
        } else {
            ScooterAnalytics.shared.track("link_open", result: "place")
            // The bar says what the map shows: a place searched before is not
            // where the map goes, so it leaves the bar (clearAddressSearch).
            searchedDestination = nil
            focusToken += 1
            focusRequest = .city(origin, token: focusToken)
        }
    }

    /// The card header: centres the scooter and leaves the zoom as it is.
    func focusOnScooter(_ scooter: Scooter) {
        selectScooter(scooter.id)
        focusToken += 1
        focusRequest = .center(GeoPoint(scooter.coordinate), token: focusToken)
    }

    func clearAddressSearch() {
        searchedDestination = nil
    }

    /// A hand moved the map: a pan, a pinch, a turn, a tilt or a double tap,
    /// never a move the camera makes itself nor a tap on a scooter or a group
    /// that moves it (ScooterMapView's isMovedByHand). Before the rider's
    /// position is known, it counts as a place chosen: the fix, when it comes,
    /// shows the rider's dot and measures walking times from it, but leaves the
    /// map where the rider took it. Until 25 November 2026 only a link or a
    /// chosen place did, and the fix moved the map away from where the rider
    /// had panned while it was being found, as from the last fix the map opens
    /// on since 20 November (week review of 24 November 2026, choice 9; Android
    /// d76c2aa7). A move before locating begins is no wish about the next fix:
    /// locating counts from there.
    func mapMovedByHand() {
        awaitedFocus = nil
        if userLocation == nil { placeChoices += 1 }
    }

    func selectScooter(_ id: String?) {
        guard id != selectedScooterID else { return }
        let vehicle = id.flatMap { vehiclesByID[$0] }
        let provider = vehicle?.provider
        // A card of a brand the live catalog added says so (docs/live-catalog.md, "Use counter"), and a cargo bike's
        // that it is one (docs/analytics.md, "Cargo bikes").
        ScooterAnalytics.shared.track(
            id == nil ? "vehicle_dismiss" : "vehicle_select", provider: provider,
            kind: id == nil ? nil : ScooterCatalog.analyticsKind(of: provider),
            cargo: id != nil && vehicle?.isCargo == true
        )
        selectedScooterID = id
        // Its card opens in the panel, which unfolds to show it.
        if id != nil { isPanelCollapsed = false }
    }

    /// Selects a parking bay by id, or closes the bay card with nil. The map
    /// reports `parking_select` itself, so nothing is tracked here.
    func selectParking(_ id: String?) {
        guard id != selectedParkingID else { return }
        if id != nil {
            selectedScooterID = nil
            selectedStationID = nil
        }
        selectedParkingID = id
        if id != nil { isPanelCollapsed = false }
    }

    /// Selects a bike station by id, or closes its card with nil: the scooter and the bay selected go. The map
    /// reports `station_select` itself, as it does `parking_select`.
    func selectStation(_ id: String?) {
        guard id != selectedStationID else { return }
        if id != nil {
            selectedScooterID = nil
            selectedParkingID = nil
        }
        selectedStationID = id
        if id != nil { isPanelCollapsed = false }
    }

    /// A tap on the map background: closes the scooter, the bay or the station card.
    func clearSelection() {
        selectScooter(nil)
        selectedParkingID = nil
        selectedStationID = nil
    }

    func dismissLocationIssue() {
        locationIssueDismissed = true
    }

    private func passesMinimums(_ scooter: Scooter) -> Bool {
        vehicleChoice.shows(scooter)
            && ScooterFiltering.passesRange(scooter, minimumRange: minimumRange, batteryRanges: batteryRanges)
    }

    /// Whether the data on the map was asked for the vehicles chosen: until the answer for a new choice comes,
    /// the earlier answer's groups, which count the vehicles it gave, are not shown.
    private var answerIsForVehicleChoice: Bool {
        (queryVehicleChoice ?? vehicleChoice) == vehicleChoice
    }

    /// The answer's groups, while they are of the vehicles chosen.
    private var shownClusters: [ScooterCluster] { answerIsForVehicleChoice ? clusters : [] }
    private var shownLastSeenClusters: [ScooterCluster] { answerIsForVehicleChoice ? lastSeenClusters : [] }

    /// The minimum range changed, the unit it is read in, or how far a full battery takes each app's scooters.
    private func filtersDidChange() {
        rebuildMapScooters()
        rebuildMapLastSeen()
        rebuildVisibleCounts()
        clearSelectionIfHidden()
    }

    private func rebuildMapScooters() {
        var next = ScooterFiltering.mapScooters(
            from: vehicles,
            minimumRange: minimumRange,
            batteryRanges: batteryRanges,
            enabledProviders: enabledProviders,
            enabledBikeProviders: enabledBikeProviders,
            kinds: vehicleChoice
        )
        var lead = next
        if let held = walk?.heldScooter, !lead.contains(where: { $0.id == held.id }) {
            lead.append(held)
        }
        if lead != leadScooters { leadScooters = lead }
        // A bike docked at a station whose sign is drawn is counted on the sign, not drawn itself, but for the one
        // whose card is open.
        if !mapStations.isEmpty {
            let drawn = Set(mapStations.map(\.id))
            next.removeAll { bike in
                guard let stationID = bike.stationID, drawn.contains(stationID) else { return false }
                return bike.id != selectedScooterID
            }
        }
        // The scooter walked to stays on the map whatever the map shows around it.
        if let held = walk?.heldScooter, !next.contains(where: { $0.id == held.id }) {
            next.append(held)
        }
        guard next != mapScooters else { return }
        mapScooters = next
        mapScootersRevision &+= 1
    }

    /// The signs of the bike stations (mapStations). A change in which are drawn changes which bikes are.
    private func rebuildMapStations() {
        var next: [ScooterBikeStation] = []
        if vehicleChoice.includesBikes {
            // The bike set's.
            let allProvidersEnabled = enabledBikeProviders == Set(ScooterProvider.allCases)
            let latitude = (viewport.south + viewport.north) / 2
            next = stations.filter { station in
                ScooterMapLook.drawsSign(of: station, zoomLevel: viewportZoomLevel, latitude: latitude)
                    && (showsParking || !station.isVirtual)
                    && (allProvidersEnabled || station.providerInfo.map(enabledBikeProviders.contains) == true)
                    && viewport.contains(latitude: station.latitude, longitude: station.longitude)
            }
        }
        // The station walked to stays on the map whatever the map shows around it, with its bikes as the latest
        // answer counts them.
        if let held = walk?.heldStation, !next.contains(where: { $0.id == held.id }) {
            next.append(stations.first { $0.id == held.id } ?? held)
        }
        guard next != mapStations else { return }
        let redraws = Set(next.map(\.id)) != Set(mapStations.map(\.id))
        mapStations = next
        if redraws { rebuildMapScooters() }
    }

    private func rebuildMapClusters() {
        var next = shownClusters.compactMap(filteredByProviders)
        if responseMetadata?.overview == true {
            let locale = language.locale
            next = ScooterCityGrouping.group(next, zoomLevel: viewportZoomLevel, language: language) { code in
                locale.localizedString(forRegionCode: code) ?? code.uppercased()
            }
        }
        guard next != mapClusters else { return }
        mapClusters = next
        mapClustersRevision &+= 1
    }

    /// A faded group keeps the providers that are shown, as the others do, and
    /// is drawn only where the server groups the scooters.
    private func rebuildMapLastSeen() {
        let scooters = ScooterFiltering.mapScooters(
            from: lastSeenVehicles,
            minimumRange: minimumRange,
            batteryRanges: batteryRanges,
            enabledProviders: enabledProviders,
            enabledBikeProviders: enabledBikeProviders,
            kinds: vehicleChoice
        )
        let groups = responseMetadata?.mode == "clusters"
            ? shownLastSeenClusters.compactMap(filteredByProviders)
            : []
        guard scooters != mapLastSeenScooters || groups != mapLastSeenClusters else { return }
        mapLastSeenScooters = scooters
        mapLastSeenClusters = groups
        mapLastSeenRevision &+= 1
    }

    private func rebuildVehicleIndex() {
        vehiclesByID = Dictionary(
            vehicles.map { ($0.id, $0) },
            uniquingKeysWith: { _, latest in latest }
        )
    }

    /// A group as the provider sets leave it: each app's scooters by the scooter set and its bikes by the bike set.
    private func filteredByProviders(_ cluster: ScooterCluster) -> ScooterCluster? {
        cluster.filtered(scooters: enabledProviders, bikes: enabledBikeProviders, kinds: vehicleChoice)
    }

    private func rebuildVisibleCounts() {
        let summary = ScooterFiltering.visibleSummary(
            for: vehicles, viewport: viewport, minimumRange: minimumRange, batteryRanges: batteryRanges,
            enabledProviders: enabledProviders, enabledBikeProviders: enabledBikeProviders, kinds: vehicleChoice
        )
        var count = summary.count
        var providers = summary.providerCounts
        var bikeProviders = summary.bikeProviderCounts
        var unfilteredCount = summary.unfilteredCount
        var unfilteredProviders = summary.unfilteredProviders
        if responseMetadata?.mode == "clusters" {
            for cluster in shownClusters where viewport.contains(latitude: cluster.latitude, longitude: cluster.longitude) {
                // Of each app, its scooters by the scooter set, its bikes by the bike set.
                count += filteredByProviders(cluster)?.count ?? 0
                for (providerID, providerCount) in cluster.providers {
                    unfilteredCount += providerCount
                    guard let provider = ScooterProvider(rawValue: providerID) else { continue }
                    if providerCount > 0 { unfilteredProviders.insert(provider) }
                    providers[provider, default: 0] += providerCount
                    let bikes = cluster.bikes(of: providerID, kinds: vehicleChoice)
                    if bikes > 0 { bikeProviders[provider, default: 0] += bikes }
                }
            }
        }
        visibleScooterCount = count
        visibleProviderCounts = providers
        visibleBikeProviderCounts = bikeProviders
        unfilteredVisibleCount = unfilteredCount
        unfilteredVisibleProviders = unfilteredProviders

        let lastSeen = ScooterFiltering.visibleSummary(
            for: lastSeenVehicles, viewport: viewport, minimumRange: minimumRange, batteryRanges: batteryRanges,
            enabledProviders: enabledProviders, enabledBikeProviders: enabledBikeProviders, kinds: vehicleChoice
        )
        var lastSeenCount = lastSeen.count
        var lastSeenProviders = lastSeen.providerCounts
        if responseMetadata?.mode == "clusters" {
            for cluster in shownLastSeenClusters where viewport.contains(latitude: cluster.latitude, longitude: cluster.longitude) {
                lastSeenCount += filteredByProviders(cluster)?.count ?? 0
                for (providerID, providerCount) in cluster.providers where providerCount > 0 {
                    guard let provider = ScooterProvider(rawValue: providerID) else { continue }
                    lastSeenProviders[provider, default: 0] += providerCount
                }
            }
        }
        visibleLastSeenCount = lastSeenCount
        visibleLastSeenProviderCounts = lastSeenProviders
    }

    private var representedVehicleCount: Int {
        vehicles.count + clusters.reduce(0) { $0 + $1.count }
    }

    private func clearSelectionIfHidden() {
        if let selectedParkingID, !mapParking.contains(where: { $0.id == selectedParkingID }) {
            self.selectedParkingID = nil
        }
        // A station's card closes as a bay's does: out of view, further out than its sign, its app switched off or
        // Scooters chosen; the station walked to stays (mapStations).
        if let selectedStationID, !mapStations.contains(where: { $0.id == selectedStationID }) {
            self.selectedStationID = nil
        }

        // The scooter walked to stays selected wherever the map goes.
        guard let selectedScooter, walk?.heldScooter?.id != selectedScooter.id else { return }
        let remainsVisible = viewport.contains(
            latitude: selectedScooter.latitude,
            longitude: selectedScooter.longitude
        ) && passesMinimums(selectedScooter) && (
            allProvidersSelected || selectedScooter.providerInfo.map(enabledProviders(of: ScooterFilterKind(of: selectedScooter)).contains) == true
        )

        if !remainsVisible {
            selectedScooterID = nil
        }
    }

    private func scheduleFetch(for bounds: GeoBounds, zoom: Int, debounce: Bool) {
        fetchTask?.cancel()
        refreshTimerTask?.cancel()
        refreshTimerTask = nil

        let requestID = UUID()
        let fetchOrigin = userLocation ?? startCenter
        let askedAhead = launchAsk(servingAt: zoom)
        let query = askedAhead?.query ?? query(for: bounds, zoom: zoom)
        let (bounds, zoom) = (query.bounds, query.zoom)
        let requestMinimumRange = query.minimumRange
        let requestVehicles = query.vehicles
        activeRequestID = requestID
        pendingQueryBounds = bounds
        pendingQueryZoom = zoom
        pendingQueryMinimumRange = requestMinimumRange
        pendingQueryVehicleChoice = requestVehicles
        let wait = askedAhead == nil ? max(debounce ? 0.18 : 0, refusalWait) : 0
        fetchTask = Task { [weak self] in
            guard let self else { return }

            defer {
                if activeRequestID == requestID {
                    if askedAhead != nil { launchAsk = nil }
                    clearPendingFetch()
                }
            }
            if wait > 0 {
                do {
                    try await Task.sleep(for: .seconds(wait))
                } catch {
                    return
                }
            }

            guard !Task.isCancelled else { return }
            isLoading = true
            asksAgainIfItFails = false
            // The map went elsewhere, or shows other vehicles, than the launch asked for. On a slow phone it may only
            // not have come there yet: the view it opened on is then asked for, and the launch's answer still awaited.
            if askedAhead == nil, !isGoingToRider || usableLaunchAsk == nil { dropLaunchAsk() }

            do {
                let response = try await Self.ask(query, of: api, askedAhead: askedAhead?.answer)
                guard !Task.isCancelled, activeRequestID == requestID else { return }
                // The backend preserves recent successful feeds independently.
                // Accept healthy cities even when another operator is unavailable.
                // A response is shown whatever its own timestamps say.
                let receivedAt = clock()
                // The card's scooter as it was, unless a walk holds it (followWalkTarget), and the ids listed before.
                let cardScooter = selectedScooter.flatMap { scooter in
                    walk.map { $0.holdsCard && $0.target == .scooter(scooter) } == true ? nil : scooter
                }
                let previousIDs = cardScooter == nil && walk == nil ? [] : Set(vehiclesByID.keys)
                let generatedAt = Self.apiDate(response.meta?.generatedAt, clockOffset: response.clockOffset)
                let observedAt = min(generatedAt ?? receivedAt, receivedAt)
                isApplyingResponse = true
                vehicles = response.vehicles
                clusters = response.clusters
                lastSeenVehicles = response.lastSeenVehicles
                lastSeenClusters = response.lastSeenClusters
                parking = response.parking
                stations = response.stations
                batteryRanges = response.batteryRanges
                responseMetadata = response.meta
                isApplyingResponse = false
                queryBounds = bounds
                queryZoom = zoom
                queryMinimumRange = requestMinimumRange
                queryVehicleChoice = requestVehicles
                rebuildVehicleIndex()
                followWalkTarget(in: response.meta, loadedFor: bounds, previousIDs: previousIDs)
                if let cardScooter { followCardScooter(cardScooter, previousIDs: previousIDs) }
                noteNeighbours()
                rebuildMapStations()
                rebuildMapScooters()
                rebuildMapClusters()
                rebuildMapLastSeen()
                rebuildVisibleCounts()
                // With Both, an app is on for the kinds it has here, those in view among them (providersShown).
                if vehicleChoice == .both { rebuildMapZones() }
                distanceOrigin = fetchOrigin
                lastUpdated = observedAt
                lastSeenReports = response.lastSeenStatuses(receivedAt: receivedAt)
                staleReports = response.staleProviderTimes(receivedAt: receivedAt)
                lastSuccessAt = receivedAt
                lastAttemptAt = receivedAt
                refusals = 0
                // The server is collecting feeds of this answer again: ask again when it says (followUpMs), at
                // once while a quick feed is on its way. A server that does not say is asked once more soon, but
                // only once in a row, unless scooters stand where they were last seen, which its sweeps replace.
                let refreshing = response.meta?.refreshing == true
                let filling = !response.lastSeenVehicles.isEmpty || !response.lastSeenClusters.isEmpty
                // Kept scooters while the server is down: asked again when the Worker says.
                maintenance = response.maintenance
                followUpGap = response.maintenance.map(refreshPolicy.maintenanceGap) ?? refreshPolicy.askedFollowUp(response.meta)
                    ?? (refreshing && (filling || followedUpQuery != query) ? refreshPolicy.followUpGap : nil)
                followedUpQuery = refreshing ? query : nil
                let recovered = loadIssue != nil
                loadIssue = nil
                if recovered {
                    // Each failed load asked again for the zones that failed with it, which may have used up their
                    // asks: online again, they are asked for with the scooters.
                    failedZoneAsksMade = 0
                    askAgainForFailedZones()
                }
                scheduleDataExpiry(response.meta, receivedAt: receivedAt, clockOffset: response.clockOffset)
                expireParkingIfNeeded()
                clearSelectionIfHidden()
                learnBrands(of: response, receivedAt: receivedAt)
                noteBikesAlone()
                reviewAfterLoad()
            } catch is CancellationError {
                return
            } catch {
                guard activeRequestID == requestID else { return }
                // Retries repeat every few seconds; report a failure once, when it starts.
                if loadIssue == nil {
                    ScooterAnalytics.shared.track("data_error", result: "request_failed")
                }
                lastAttemptAt = clock()
                noteRefusal(error)
                // Asked again quietly while the server is down, when the Worker says.
                maintenance = (error as? ScooterAPIError)?.maintenance
                followUpGap = maintenance.map(refreshPolicy.maintenanceGap)
                    ?? (asksAgainIfItFails && takeNetworkAsk() ? refreshPolicy.minimumFollowUp : nil)
                handleLoadFailure(ScooterLoadFailure(error))
                reviewAfterLoad()
            }

        }
    }

    private func handleLoadFailure(_ failure: ScooterLoadFailure) {
        guard let lastUpdated else {
            loadIssue = .firstLoadFailed(failure)
            return
        }
        if case let .outOfDate(_, lastUpdate) = loadIssue {
            loadIssue = .outOfDate(failure, lastUpdate: lastUpdate)
            return
        }
        guard let vehiclesExpireAt, clock() >= vehiclesExpireAt else {
            // The data on the map is still valid and stays exactly as it is.
            loadIssue = .refreshFailed(failure, showing: lastUpdated)
            return
        }

        // Only now is the data both expired and impossible to renew.
        vehicles = []
        clusters = []
        lastSeenVehicles = []
        lastSeenClusters = []
        lastSeenReports = [:]
        staleReports = nil
        // The figures were those of the scooters cleared.
        batteryRanges = [:]
        // A station's counts are those of the bikes cleared.
        stations = []
        rebuildMapStations()
        selectedScooterID = nil
        selectedParkingID = nil
        selectedStationID = nil
        queryBounds = nil
        loadIssue = .outOfDate(failure, lastUpdate: lastUpdated)
    }

    private func clearPendingFetch() {
        isLoading = false
        activeRequestID = nil
        pendingQueryBounds = nil
        pendingQueryZoom = nil
        pendingQueryMinimumRange = nil
        pendingQueryVehicleChoice = nil
        fetchTask = nil
        scheduleAutomaticRefresh()
    }

    private func cancelPendingFetch() {
        fetchTask?.cancel()
        clearPendingFetch()
    }

    /// A time the server wrote, on the clock of this device: `clockOffset` is
    /// how far this clock is ahead of the server's.
    private static func apiDate(_ value: String?, clockOffset: TimeInterval) -> Date? {
        guard let value else { return nil }
        return ScooterServerTime.date(value)?.addingTimeInterval(clockOffset)
    }

    /// The server's times are moved onto this device's clock first: a clock
    /// that is minutes fast would otherwise find every response expired on arrival.
    private func scheduleDataExpiry(_ meta: ScooterResponseMetadata?, receivedAt: Date, clockOffset: TimeInterval) {
        let observedAt = min(receivedAt, Self.apiDate(meta?.generatedAt, clockOffset: clockOffset) ?? receivedAt)
        let maximumAge: TimeInterval = meta?.overview == true ? 3 * 3600 : 900
        // Scooters past this moment are only cleared once a refresh has failed.
        vehiclesExpireAt = min(Self.apiDate(meta?.expiresAt, clockOffset: clockOffset) ?? .distantFuture,
            observedAt.addingTimeInterval(maximumAge))
        parkingExpireAt = min(Self.apiDate(meta?.parkingExpiresAt, clockOffset: clockOffset) ?? .distantFuture,
            receivedAt.addingTimeInterval(300))

        parkingExpiryTask?.cancel()
        let delay = max(0, (parkingExpireAt ?? receivedAt).timeIntervalSince(receivedAt))
        parkingExpiryTask = Task { [weak self] in
            do { try await Task.sleep(for: .seconds(delay)) } catch { return }
            self?.expireParkingIfNeeded()
        }
    }

    /// Parking bays expire on their own schedule, whatever happens to the scooters.
    func expireParkingIfNeeded() {
        guard let parkingExpireAt, clock() >= parkingExpireAt else { return }
        self.parkingExpireAt = nil
        parking = []
        clearSelectionIfHidden()
    }

    private func fetchIfNeeded(
        for targetViewport: GeoBounds,
        zoom: Int? = nil,
        debounce: Bool = false
    ) {
        let targetZoom = zoom ?? viewportZoom
        if queryCovers(targetViewport, zoom: targetZoom, pending: false) {
            if fetchTask != nil && !queryCovers(targetViewport, zoom: targetZoom, pending: true) {
                cancelPendingFetch()
            }
            return
        }
        guard !queryCovers(targetViewport, zoom: targetZoom, pending: true) else { return }
        scheduleFetch(
            for: targetViewport.expanded(by: Self.queryMargin),
            zoom: targetZoom,
            debounce: debounce
        )
    }

    private func queryCovers(_ targetViewport: GeoBounds, zoom: Int, pending: Bool) -> Bool {
        let bounds = pending ? pendingQueryBounds : queryBounds
        let storedZoom = pending ? pendingQueryZoom : self.queryZoom
        let storedMinimumRange = pending ? pendingQueryMinimumRange : self.queryMinimumRange
        let storedVehicleChoice = pending ? pendingQueryVehicleChoice : self.queryVehicleChoice
        guard bounds?.contains(targetViewport) == true,
              let storedZoom,
              ScooterClusteringPolicy.representationsMatch(storedZoom, zoom),
              storedVehicleChoice == vehicleChoice else { return false }

        let clustered = ScooterClusteringPolicy.shouldCluster(at: zoom)
        return storedMinimumRange == (clustered ? minimumRange : 0)
    }

    private var isLocationAuthorized: Bool {
        locationManager.authorizationStatus == .authorizedWhenInUse ||
            locationManager.authorizationStatus == .authorizedAlways
    }

    private func requestLocationAccess() {
        // A new attempt brings a dismissed card back and retires the last "not found", or "not precise".
        locationIssueDismissed = false
        if locationProblem == .notFound || locationProblem == .imprecise { locationProblem = nil }
        placeChoicesAtLocate = placeChoices

        switch locationManager.authorizationStatus {
        case .notDetermined:
            locationProblem = nil
            isLocating = true
            // The wait for a fix starts with the answer to the prompt, however
            // long that takes: the authorization callback begins it.
            locationManager.requestWhenInUseAuthorization()
        case .authorizedAlways, .authorizedWhenInUse:
            locationProblem = nil
            isLocating = true
            locationManager.startUpdatingLocation()
            startHeadingUpdates()
            if userLocation == nil {
                beginLocationTimeout()
            }
        case .denied:
            locationProblem = .denied
            isLocating = false
            finishLocationAttemptWithoutFix()
        case .restricted:
            locationProblem = .restricted
            isLocating = false
            finishLocationAttemptWithoutFix()
        @unknown default:
            isLocating = false
            finishLocationAttemptWithoutFix()
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        let statusChanged = status != knownAuthorizationStatus
        knownAuthorizationStatus = status
        if status != .authorizedAlways && status != .authorizedWhenInUse {
            stopHeadingUpdates()
        }
        if status == .denied || status == .restricted { forgetUserLocation() }
        // CLLocationManager can deliver the current authorization state as soon as
        // its delegate is assigned. Wait until the app has actually requested a
        // location so model initialization cannot unexpectedly recenter the map.
        guard hasStarted || isLocating else { return }

        switch status {
        case .authorizedAlways, .authorizedWhenInUse:
            locationProblem = nil
            // Precise Location taken back in Settings: no later fix is good
            // enough, so the last one is not kept, as when location is refused.
            if userLocation != nil, manager.accuracyAuthorization == .reducedAccuracy { forgetUserLocation() }
            manager.startUpdatingLocation()
            startHeadingUpdates()
            // With a position already in hand there is nothing to wait for.
            if userLocation == nil {
                isLocating = true
                beginLocationTimeout()
            }
        case .denied, .restricted:
            // The same goes for the location card: a refusal that was already
            // known, with no request pending, answers nothing the user just did.
            guard statusChanged || isLocating else { return }
            locationProblem = status == .denied ? .denied : .restricted
            isLocating = false
            finishLocationAttemptWithoutFix()
        case .notDetermined:
            locationProblem = nil
        @unknown default:
            isLocating = false
            finishLocationAttemptWithoutFix()
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let location = ScooterLocationPolicy.bestCandidate(in: locations) else { return }

        if bestLocationCandidate.map({ location.horizontalAccuracy < $0.horizontalAccuracy }) ?? true {
            bestLocationCandidate = location
        }

        guard location.horizontalAccuracy <= ScooterLocationPolicy.preferredAccuracy else { return }
        acceptLocation(location)
    }

    func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        guard isTrackingHeading else { return }
        guard abs(newHeading.timestamp.timeIntervalSinceNow) <= 10 else {
            userHeading = nil
            return
        }
        userHeading = ScooterUserHeading(
            trueHeading: newHeading.trueHeading,
            magneticHeading: newHeading.magneticHeading,
            accuracy: newHeading.headingAccuracy
        )
    }

    func locationManagerShouldDisplayHeadingCalibration(_ manager: CLLocationManager) -> Bool {
        false
    }

    private func acceptLocation(_ location: CLLocation) {
        locationTimeoutTask?.cancel()
        locationTimeoutTask = nil
        bestLocationCandidate = nil

        let nextLocation = GeoPoint(location.coordinate)
        let hadLocation = userLocation != nil
        if !hadLocation { ScooterAnalytics.shared.track("location_result", result: "success") }
        locationAccuracy = location.horizontalAccuracy
        userLocation = nextLocation
        isLocating = false
        locationProblem = nil
        if !hasLocatedOnce {
            hasLocatedOnce = true
            defaults.set(true, forKey: Self.hasLocatedOnceKey)
        }

        // A place chosen while the fix was on its way is the later wish, however
        // late the fix is: the map stays there and the place stays the origin.
        // So is a move of the map by hand (mapMovedByHand): the map stays where
        // the rider took it.
        let keepsMap = keepsMapOnFirstFix || placeChoices != placeChoicesAtLocate
        keepsMapOnFirstFix = false
        if !hadLocation, keepsMap {
            // Also when a card asked: the walking time appears and the map stays put.
            distanceOrigin = nextLocation
        } else if !hadLocation {
            distanceOrigin = nextLocation
            focusAndLoad(at: nextLocation)
        } else if Self.distance(from: distanceOrigin, to: nextLocation) >= max(75, location.horizontalAccuracy) {
            distanceOrigin = nextLocation
        }
    }

    private func requestUserFocus(at point: GeoPoint) {
        focusToken += 1
        focusRequest = MapFocusRequest(
            point: point,
            token: focusToken,
            latitudinalMeters: Self.userFocusMeters,
            longitudinalMeters: Self.userFocusMeters
        )
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        let code = (error as? CLError)?.code
        if code == .denied {
            forgetUserLocation()
            switch manager.authorizationStatus {
            case .denied:
                locationProblem = .denied
            case .restricted:
                locationProblem = .restricted
            default:
                break
            }
        }
        // Core Location keeps trying after "location unknown"; the timeout decides.
        if code == .locationUnknown, locationTimeoutTask != nil { return }
        isLocating = false
        finishLocationAttemptWithoutFix()
    }

    /// Location taken back in Settings, or refused by Core Location: where the
    /// rider was goes with it, so that nothing goes on using it, a walk from
    /// there, the next Directions or the scooters asked for around it, until
    /// location is allowed again. A searched place stays, and its walk with it.
    private func forgetUserLocation() {
        bestLocationCandidate = nil
        locationAccuracy = 0
        distanceOrigin = startCenter
        userLocation = nil
    }

    private func beginLocationTimeout() {
        locationTimeoutTask?.cancel()
        let timeout = locationTimeout
        locationTimeoutTask = Task { [weak self] in
            do {
                try await Task.sleep(for: timeout)
            } catch {
                return
            }

            guard let self else { return }
            if let bestLocationCandidate {
                acceptLocation(bestLocationCandidate)
            } else {
                isLocating = false
                finishLocationAttemptWithoutFix()
            }
        }
    }

    private func finishLocationAttemptWithoutFix() {
        // Allowed, and still no position in time: without Precise Location no
        // other attempt finds one.
        if locationProblem == nil, userLocation == nil, isLocationAuthorized {
            locationProblem = locationManager.accuracyAuthorization == .reducedAccuracy ? .imprecise : .notFound
        }
        ScooterAnalytics.shared.track("location_result", result: locationProblem == .denied ? "denied" : "unavailable")
        keepsMapOnFirstFix = false
        if var walk, walk.phase == .locating {
            walk.phase = .failed(.noLocation)
            self.walk = walk
            announceWalk(ScooterWalkNote.noLocation.text)
        }
        locationTimeoutTask?.cancel()
        locationTimeoutTask = nil
        bestLocationCandidate = nil
        fetchIfNeeded(for: viewport)
    }

    private func persistRidePasses() {
        let storedPasses = Dictionary(
            uniqueKeysWithValues: ridePasses.map { provider, pass in
                (provider.rawValue, pass)
            }
        )
        guard let encodedPasses = try? JSONEncoder().encode(storedPasses) else { return }
        defaults.set(encodedPasses, forKey: Self.ridePassesKey)
    }

    private static func loadRidePasses(
        from defaults: UserDefaults
    ) -> [ScooterProvider: ProviderRidePass] {
        guard let encodedPasses = defaults.data(forKey: ridePassesKey),
              let storedPasses = try? JSONDecoder().decode(
                  [String: ProviderRidePass].self,
                  from: encodedPasses
              ) else { return [:] }

        return Dictionary(
            uniqueKeysWithValues: storedPasses.compactMap { providerID, pass in
                ScooterProvider(rawValue: providerID).map { ($0, pass) }
            }
        )
    }

    private static func distance(from start: GeoPoint, to end: GeoPoint) -> CLLocationDistance {
        CLLocation(latitude: start.latitude, longitude: start.longitude)
            .distance(from: CLLocation(latitude: end.latitude, longitude: end.longitude))
    }
}

// MARK: - Walking route

extension ScooterMapModel {
    /// Core Location reports a move of this many metres. While the rider
    /// walks a route, of a few metres: the trail behind them goes as they walk.
    private static let distanceFilter: CLLocationDistance = 20
    private static let walkingDistanceFilter: CLLocationDistance = 5

    /// What the Directions button of the card of this scooter or bay is.
    func directionsControl(for target: ScooterWalkTarget) -> ScooterDirectionsControl {
        guard let walk, walk.target.isSame(as: target) else { return .directions }
        return walk.control
    }

    /// The line the card of this scooter or bay shows about its walk, if any.
    func walkNote(for target: ScooterWalkTarget) -> ScooterWalkNote? {
        guard let walk, walk.target.isSame(as: target) else { return nil }
        return walk.note
    }

    /// The route the map draws, while there is one.
    var walkTrail: WalkTrail? { walk?.trail }

    /// A walk is under way: the scooter or the bay stays selected and on the
    /// map wherever the map goes, and a tap on the empty map keeps its card open.
    var isWalking: Bool { walk?.isUnderway == true }

    /// What is left to walk along the route on the map.
    var walkRemainingMetres: CLLocationDistance? { walk?.remainingDistance }

    /// Directions on a card: the way on foot from the searched place, or from
    /// the rider, to the scooter or the bay, drawn on the map. A rider not yet
    /// located is located first, and the map stays where it is meanwhile.
    func showWalkingRoute(to target: ScooterWalkTarget) {
        ScooterAnalytics.shared.track("directions_open", provider: target.provider, target: target.analyticsTarget)
        cancelRouteRequest()
        guard let origin = activeOrigin else {
            walk = ScooterWalk(target: target, phase: .locating)
            announceWalk(String(localized: "Finding the way…"))
            // A location already on its way is waited for.
            if !isLocating { locateForWalkingTime() }
            return
        }
        startWalk(to: target, from: origin, asked: true)
    }

    /// Hide route: the trail fades and the card offers Directions again.
    func hideWalkingRoute() {
        endWalk()
    }

    /// Open in Maps, once no route was found: Apple Maps takes over, as
    /// Directions did before the route was drawn in the app.
    func openWalkInMaps(to target: ScooterWalkTarget) {
        ScooterAnalytics.shared.track("directions_open", provider: target.provider, target: target.analyticsTarget)
        openInMaps(target)
    }

    /// `asked` when the rider is waiting for this route: a tap on Directions,
    /// and the location it waited for. Only that route is reported, and only
    /// a walk too long for that opens Apple Maps.
    private func startWalk(to target: ScooterWalkTarget, from origin: NearbyOrigin, asked: Bool) {
        cancelRouteRequest()
        let start = Self.walkOrigin(of: origin)
        guard WalkRoute.isWalk(from: origin.point, to: target.point) else {
            walk = nil
            if asked {
                trackRouteResult("too_far", for: target)
                openInMaps(target)
            }
            return
        }
        if start == .rider, WalkRoute.hasArrived(origin.point, at: target.point) {
            // Already there: nothing to find.
            walk = ScooterWalk(target: target, phase: .arrived, origin: .rider)
            reportArrival(at: target)
            return
        }
        walk = ScooterWalk(target: target, phase: .finding, origin: start)
        announceWalk(String(localized: "Finding the way…"))
        requestRoute(from: origin.point, reveals: true, reports: asked)
    }

    /// Asks MapKit for the way. A route that `reveals` is fitted on the map
    /// and draws itself; a route found again on the way only takes the old
    /// one's place, which stays on the map meanwhile.
    private func requestRoute(from origin: GeoPoint, reveals: Bool, reports: Bool) {
        guard var walk else { return }
        cancelRouteRequest()
        routeRequests += 1
        let request = routeRequests
        let target = walk.target
        walk.lastRequestAt = clock()
        self.walk = walk
        routeTask = Task { [weak self, directions = self.directions] in
            var path: [GeoPoint]?
            var unanswered = false
            do {
                path = try await directions.walkingPath(from: origin, to: target.point)
            } catch {
                unanswered = error as? WalkingDirectionsError == .unanswered
            }
            // A request that was replaced or cancelled answers nothing.
            guard let self, !Task.isCancelled, request == routeRequests else { return }
            routeTask = nil
            if unanswered, !reveals {
                // A route asked for again on the way that nothing answered, the phone offline, is not one of the walk's
                // ten: a rider who left the route without signal gets a new one once back online, every fifteen seconds
                // as before, rather than none for the rest of the walk.
                self.walk?.reroutes = max(0, (self.walk?.reroutes ?? 0) - 1)
            }
            routeFound(path, from: origin, to: target, reveals: reveals, reports: reports)
        }
    }

    private func routeFound(
        _ path: [GeoPoint]?,
        from origin: GeoPoint,
        to target: ScooterWalkTarget,
        reveals: Bool,
        reports: Bool
    ) {
        guard var walk, walk.phase == .finding || walk.phase == .shown else { return }
        guard let path, !path.isEmpty else {
            // A route asked for again on the way keeps the one on the map.
            guard walk.phase == .finding else { return }
            walk.phase = .failed(.noRoute)
            walk.route = nil
            self.walk = walk
            if reports { trackRouteResult("error", for: walk.target) }
            announceWalk(ScooterWalkNote.noRoute.text)
            return
        }
        let route = WalkRoute(origin: origin, path: path, target: target.point)
        routeRevisions += 1
        walk.route = route
        walk.routeRevision = routeRevisions
        walk.reveals = reveals
        walk.progress = 0
        walk.phase = .shown
        self.walk = walk
        if reports { trackRouteResult("success", for: walk.target) }
        if reveals {
            announceWalk(String(
                format: String(localized: "Route shown: ≈%1$lld min walk · %2$@"),
                Int64(ScooterMapLook.walkingMinutes(metres: route.length)),
                Scooter.formattedLength(meters: route.length)
            ))
        }
        // The rider may have walked on while the way was found.
        if walk.origin == .rider, let userLocation { riderMoved(to: userLocation) }
    }

    /// The searched place or the rider changed. A walk waiting for a location
    /// begins; a walk under way follows the rider, or begins again from
    /// another place; a walk that ended goes once its origin is another.
    private func walkOriginDidChange() {
        guard let walk else { return }
        let origin = activeOrigin
        switch walk.phase {
        case .locating:
            guard let origin else { return }
            startWalk(to: walk.target, from: origin, asked: true)
        case .finding, .shown:
            guard let origin else { return endWalk() }
            if Self.walkOrigin(of: origin) != walk.origin {
                // Fitted and drawn again, from where the walk now starts.
                startWalk(to: walk.target, from: origin, asked: false)
            } else if walk.origin == .rider {
                riderMoved(to: origin.point)
            }
        case .failed, .arrived:
            if origin.map(Self.walkOrigin(of:)) != walk.origin { self.walk = nil }
        case .gone:
            break
        }
    }

    /// The rider walked on. The route behind them goes; a rider who left the
    /// route, or whose scooter moved away from its end, gets a new one, at
    /// most every fifteen seconds. The camera never follows.
    private func riderMoved(to point: GeoPoint) {
        guard var walk, walk.origin == .rider, walk.isUnderway else { return }
        if WalkRoute.hasArrived(point, at: walk.target.point) { return arrive() }
        guard walk.phase == .shown, let route = walk.route,
              let position = route.position(of: point, after: walk.progress) else { return }
        if WalkRoute.isOffRoute(position.offset, accuracy: locationAccuracy) {
            rerouteIfAllowed(from: point)
            return
        }
        if position.along != walk.progress {
            walk.progress = position.along
            self.walk = walk
        }
        if walkTargetLeftRoute { rerouteIfAllowed(from: point) }
    }

    /// The scooter is further from the end of the route than a scooter
    /// standing where it stood.
    private var walkTargetLeftRoute: Bool {
        guard let walk, let end = walk.route?.end else { return false }
        return end.distance(to: walk.target.point) > WalkRoute.targetMoveDistance
    }

    private func rerouteIfAllowed(from point: GeoPoint) {
        guard var walk, walk.phase == .shown, walk.origin == .rider, routeTask == nil,
              walk.reroutes < WalkRoute.maximumReroutes else { return }
        if let last = walk.lastRequestAt, clock().timeIntervalSince(last) < WalkRoute.rerouteInterval { return }
        walk.reroutes += 1
        self.walk = walk
        requestRoute(from: point, reveals: false, reports: false)
    }

    /// The rider is at the scooter or the bay: the trail fades and the card
    /// says so.
    private func arrive() {
        cancelRouteRequest()
        guard var walk else { return }
        walk.phase = .arrived
        walk.route = nil
        self.walk = walk
        reportArrival(at: walk.target)
    }

    private func reportArrival(at target: ScooterWalkTarget) {
        ScooterAnalytics.shared.track("route_arrived", provider: target.provider, target: target.analyticsTarget)
        announceWalk(ScooterWalkNote.arrived.text)
    }

    /// Fresh data about the scooter walked to. It may have moved, and the
    /// route then follows it; or data that would list it no longer does
    /// twice, from two reads of its app, which mostly means someone took
    /// it: one missing from one update comes back. Scooters get new ids now
    /// and then, so one of the same provider standing where it stood, under an
    /// id the data before didn't list (`previousIDs`), is that scooter, unless it
    /// stands where another of its app seen near it stood (`successor`). The
    /// walk follows it whatever its phase: one the rider is at stays so, and one
    /// said to be taken is back after all.
    private func followWalkTarget(
        in meta: ScooterResponseMetadata?,
        loadedFor bounds: GeoBounds,
        previousIDs: Set<String>
    ) {
        guard var walk, case let .scooter(scooter) = walk.target else { return }
        if let fresh = vehiclesByID[scooter.id] {
            guard walk.holdsCard else { return }
            guard walk.phase != .gone else {
                // Back on the map: its card is a scooter's card again.
                self.walk = nil
                return
            }
            guard fresh != scooter || walk.missedRead != nil || !walk.pendingReplacementIDs.isEmpty else { return }
            walk.pendingReplacementIDs = []
            walk.target = .scooter(fresh)
            walk.missedRead = nil
            self.walk = walk
            if walkTargetLeftRoute, walk.origin == .rider, let userLocation { rerouteIfAllowed(from: userLocation) }
            return
        }
        guard walk.isUnderway else {
            guard let successor = successor(of: scooter, previousIDs: previousIDs) else { return }
            if walk.phase == .gone {
                // Back on the map after all, under a new id: its card is a scooter's card again.
                self.walk = nil
            } else {
                walk.target = .scooter(successor)
                self.walk = walk
            }
            follow(to: successor.id)
            return
        }
        let point = GeoPoint(scooter.coordinate)
        let knownIDs = previousIDs.subtracting(walk.pendingReplacementIDs)
        guard Self.listsEveryScooter(of: scooter.provider, at: point, in: meta, loadedFor: bounds),
              // An answer without its kind, once Bikes is chosen on the way to a scooter, says nothing of it.
              queryVehicleChoice?.shows(scooter) != false else {
            let pending = Set(vehicles.lazy.filter {
                !knownIDs.contains($0.id) && $0.provider == scooter.provider && $0.isBike == scooter.isBike &&
                    $0.distance(from: point) <= WalkRoute.rebindDistance
            }.map(\.id))
            if pending != walk.pendingReplacementIDs {
                walk.pendingReplacementIDs = pending
                self.walk = walk
            }
            return
        }
        if !walk.pendingReplacementIDs.isEmpty {
            walk.pendingReplacementIDs = []
            self.walk = walk
        }
        if let successor = successor(of: scooter, previousIDs: knownIDs) {
            walk.target = .scooter(successor)
            walk.missedRead = nil
            self.walk = walk
            follow(to: successor.id)
            if walkTargetLeftRoute, walk.origin == .rider, let userLocation { rerouteIfAllowed(from: userLocation) }
            return
        }
        // Faded where it was last seen while its app is collected again: neither seen nor taken until the
        // app's new positions say which.
        if lastSeenVehicles.contains(where: { $0.id == scooter.id }) ||
            Self.nearest(ofTheProviderOf: scooter, among: lastSeenVehicles.filter {
                neighbours?.mayTakeOver($0, from: point, battery: scooter.battery) != false
            }) != nil {
            return
        }
        guard let read = Self.read(of: scooter.provider, in: meta) else { return }
        guard let missedRead = walk.missedRead else {
            walk.missedRead = meta?.readThrough?[scooter.provider].flatMap(ScooterServerTime.date) ?? read
            self.walk = walk
            return
        }
        // The same read of its app again says nothing new, however late another app in view is, nor one of its
        // feeds read beside the scooter's own, or the view moving: until 14 November 2026 a read of Lime's group
        // beside the scooter's said it was taken after one read of its own.
        guard read > missedRead else { return }
        cancelRouteRequest()
        walk.phase = .gone
        walk.route = nil
        self.walk = walk
        announceWalk(ScooterWalkNote.gone.text)
    }

    /// A completed read of this provider, on the server's clock.
    private static func read(of provider: String, in meta: ScooterResponseMetadata?) -> Date? {
        meta?.shownSince?[provider].flatMap(ScooterServerTime.date)
    }

    /// A plain card's scooter that the data no longer lists under its id. Bird and Pony give every scooter a new id on
    /// each read, others after each ride, and the server its own after a gap or a restart: the scooter that takes
    /// over (`successor`) is that scooter, and the card stays open on it. A scooter that was already listed there, or
    /// stood where one seen near it stood, is another one, and the card closes as it did.
    private func followCardScooter(_ scooter: Scooter, previousIDs: Set<String>) {
        guard selectedScooterID == scooter.id, vehiclesByID[scooter.id] == nil,
              let successor = successor(of: scooter, previousIDs: previousIDs) else { return }
        follow(to: successor.id)
    }

    /// The scooter under a new id that is `scooter`, which the data no longer lists under its own: the nearest of its
    /// provider within a few metres of where it stood, under an id the data before didn't list, and nearer where it
    /// stood than where any other scooter of its app seen near it since it was chosen stood, or told from that one by
    /// its battery (ScooterNeighbours).
    private func successor(of scooter: Scooter, previousIDs: Set<String>) -> Scooter? {
        let stood = GeoPoint(scooter.coordinate)
        return Self.nearest(ofTheProviderOf: scooter, among: vehicles.filter { candidate in
            !previousIDs.contains(candidate.id) &&
                neighbours?.mayTakeOver(candidate, from: stood, battery: scooter.battery) != false
        })
    }

    /// The nearest vehicle of the same provider and kind within a few metres of where `scooter` stood: a bike beside a
    /// scooter is not that scooter under a new id.
    private static func nearest(ofTheProviderOf scooter: Scooter, among candidates: [Scooter]) -> Scooter? {
        let point = GeoPoint(scooter.coordinate)
        return candidates
            .filter { $0.provider == scooter.provider && $0.isBike == scooter.isBike }
            .map { (scooter: $0, metres: $0.distance(from: point)) }
            .filter { $0.metres <= WalkRoute.rebindDistance }
            .min { $0.metres < $1.metres }?
            .scooter
    }

    /// Remembers the scooters of its app, live or faded, standing near the selected scooter, or where it was last
    /// seen while a walk holds its card, from an answer that lists it under its own id, live or faded: only then is
    /// every other id near it another scooter. An answer that doesn't (groups, cut short, or faded under the id of a
    /// read the walk missed) may list it under a new id, which would stand as a neighbour on its own spot and keep the
    /// walk from ever following it, renamed, there.
    private func noteNeighbours() {
        guard let selectedScooter,
              vehiclesByID[selectedScooter.id] != nil || lastSeenVehicles.contains(where: { $0.id == selectedScooter.id })
        else { return }
        neighbours?.note(vehicles + lastSeenVehicles, around: selectedScooter)
    }

    /// Moves the selection to the scooter's new id, the same choice.
    private func follow(to id: String) {
        isFollowingScooter = true
        selectedScooterID = id
        isFollowingScooter = false
    }

    /// Whether data would list the scooter if it were still there: single
    /// scooters, not cut short, loaded around it, with every feed of its
    /// provider in. A failed feed nobody can name might be its provider's.
    private static func listsEveryScooter(
        of provider: String,
        at point: GeoPoint,
        in meta: ScooterResponseMetadata?,
        loadedFor bounds: GeoBounds
    ) -> Bool {
        guard bounds.contains(point) else { return false }
        guard let meta else { return true }
        guard meta.mode != "clusters", !meta.overview, !meta.truncated else { return false }
        return meta.failedSources.allSatisfy { source in
            // The area of a provider no longer shown here is no failed feed.
            if ScooterProviderHealth.isUnsupportedArea(source) { return true }
            guard let failed = ScooterProviderHealth.provider(forSource: source) else { return false }
            return failed.rawValue != provider
        }
    }

    /// Closing the card or choosing another scooter or bay ends the walk.
    private func endWalkIfTargetLeftSelection() {
        guard let walk else { return }
        let isSelected = switch walk.target {
        case let .scooter(scooter): selectedScooterID == scooter.id
        case let .parking(parking): selectedParkingID == parking.id
        case let .station(station): selectedStationID == station.id
        }
        if !isSelected { endWalk() }
    }

    private func endWalk() {
        cancelRouteRequest()
        walk = nil
    }

    private func cancelRouteRequest() {
        routeTask?.cancel()
        routeTask = nil
    }

    private func walkDidChange(from old: ScooterWalk?) {
        if old?.heldScooter != walk?.heldScooter { rebuildMapScooters() }
        if old?.heldStation?.id != walk?.heldStation?.id {
            rebuildMapStations()
            // The walk over, a station out of the signs drawn closes its card, as one that leaves them does.
            if let selectedStationID, !mapStations.contains(where: { $0.id == selectedStationID }) {
                self.selectedStationID = nil
            }
        }
        let filter = walk?.isUnderway == true && walk?.origin == .rider
            ? Self.walkingDistanceFilter
            : Self.distanceFilter
        if locationManager.distanceFilter != filter { locationManager.distanceFilter = filter }
    }

    /// What is left of the route on the map to this scooter or bay.
    private func routeDistance(to target: ScooterWalkTarget) -> CLLocationDistance? {
        guard let walk, walk.target.isSame(as: target) else { return nil }
        return walk.remainingDistance
    }

    private func announceWalk(_ text: String) {
        walkAnnouncements += 1
        walkAnnouncement = ScooterWalkAnnouncement(text: text, serial: walkAnnouncements)
    }

    private func trackRouteResult(_ result: String, for target: ScooterWalkTarget) {
        ScooterAnalytics.shared.track(
            "route_result",
            provider: target.provider,
            result: result,
            target: target.analyticsTarget
        )
    }

    private static func walkOrigin(of origin: NearbyOrigin) -> ScooterWalkOrigin {
        switch origin {
        case let .searchedDestination(place): .place(place)
        case .userLocation: .rider
        }
    }
}

// MARK: - Zones

/// The zones of an area as the server answered, or the failure to get them.
struct ScooterZoneAnswer: Sendable {
    let area: ScooterZoneArea
    let zones: [ScooterZone]
    /// Asking failed, or some of the area's zones are unknown: some feeds' could not be read, or were still on
    /// their way after the last try. Those that came are drawn all the same.
    let failed: Bool
    /// Some feeds' zones were still on their way, and the area is asked for again.
    let pending: Bool
    /// Zones were left out to keep the answer small.
    var truncated = false
    /// The operators with zones in the area or near it (ScooterZoneResponse).
    var near: Set<String> = []
    let receivedAt: Date

    var isComplete: Bool { !failed && !pending }

    /// Whether it serves a view's `area`: any within its own, but for one with zones left out, which serves its own
    /// alone, as a smaller area may have them all, and the legend asks to zoom in for them.
    func serves(_ area: ScooterZoneArea) -> Bool {
        truncated ? self.area == area : self.area.contains(area)
    }

    /// What the legend says of it: the rest still on the way is loading, and an answer with zones left out asks to
    /// zoom in beside the kinds it names.
    var state: ScooterZoneState {
        if failed { return .failed }
        if pending { return .loading }
        return truncated ? .partial : .shown
    }
}

extension ScooterMapModel {
    /// Coalesces the moves of one gesture, as the web does.
    static let zoneDebounce = Duration.milliseconds(250)
    /// While some feeds' zones are still being read, the same area is asked for again this much later, a few times.
    static let zonePendingRetry = Duration.seconds(3)
    static let zonePendingRetries = 3
    /// The refreshes of the scooters that ask again for an area's zones that could not be had, as the web asks for an
    /// unreadable feed's three more times; then they are asked for when the map comes to the area anew.
    static let failedZoneAsks = 3
    /// The server lets an answer be kept five minutes.
    static let zoneAnswerLifetime: TimeInterval = 300
    private static let recentZoneAnswerLimit = 8

    /// Asks for the zones of the map's area, the area the scooters are asked
    /// for rounded out to the grid, unless an answer at hand covers it.
    fileprivate func updateZones() {
        guard showsZones else {
            cancelZoneRequest()
            zoneAnswer = nil
            setZones(state: .off)
            return
        }
        guard viewportZoom >= ScooterZoneArea.minimumZoom else {
            // A whole answer is kept for when the map comes close again; any
            // other is asked for again then.
            cancelZoneRequest()
            if zoneAnswer?.isComplete == false { zoneAnswer = nil }
            setZones(state: .zoomIn)
            return
        }
        guard let area = ScooterZoneArea(covering: viewport.expanded(by: 0.25)) else {
            cancelZoneRequest()
            zoneAnswer = nil
            setZones(state: .shown)
            return
        }
        if let answer = zoneAnswer, answer.serves(area) {
            // Back before another area's zones came: that request goes, or its answer would be drawn over this view
            // (Android review of 14 November 2026, S1).
            if let taskArea = zoneTaskArea, taskArea != answer.area { cancelZoneRequest() }
            // A pending answer's next try gave way to that request: its area is asked for again now (fresh-eyes
            // review of 14 November 2026, iPhone finding 2).
            if zoneTaskArea == nil, answer.pending {
                requestZones(in: answer.area, after: .zero, retries: Self.zonePendingRetries)
            }
            // Unless a pending answer is being asked for again, it stands; the
            // cities' zones follow the map either way.
            if zoneTaskArea == nil { setZones(state: answer.state) } else { rebuildMapZones() }
            return
        }
        if let taskArea = zoneTaskArea, taskArea.contains(area) {
            // The cities' zones follow the map meanwhile. Should the answer come with zones left out, the view's own
            // area is asked for then.
            rebuildMapZones()
            return
        }
        let now = clock()
        recentZoneAnswers.removeAll { now.timeIntervalSince($0.receivedAt) > Self.zoneAnswerLifetime }
        if let recent = recentZoneAnswers.first(where: { $0.serves(area) }) {
            cancelZoneRequest()
            zoneAnswer = recent
            setZones(state: recent.state)
            return
        }
        failedZoneAsksMade = 0
        requestZones(in: area, after: Self.zoneDebounce, retries: Self.zonePendingRetries)
    }

    private func requestZones(in area: ScooterZoneArea, after delay: Duration, retries: Int) {
        zoneTask?.cancel()
        zoneTaskArea = area
        if zoneAnswer?.area != area { setZones(state: .loading) }
        let delay = max(delay, .seconds(refusalWait))
        zoneTask = Task { [weak self] in
            do { try await Task.sleep(for: delay) } catch { return }
            guard let self else { return }
            let answer: ScooterZoneAnswer
            do {
                let response = try await api.zones(in: area)
                guard !Task.isCancelled, zoneTaskArea == area else { return }
                let pending = response.pending && retries > 0
                // An area whose zones are partly unknown says so, keeping those that came: it would otherwise read
                // as one with none. Not complete, it is asked for again with the scooters.
                let unknown = !pending && (response.unavailable || response.pending)
                answer = ScooterZoneAnswer(
                    area: area, zones: response.zones, failed: unknown, pending: pending, truncated: response.truncated,
                    near: response.near, receivedAt: clock()
                )
            } catch {
                guard !Task.isCancelled, zoneTaskArea == area, !(error is CancellationError) else { return }
                noteRefusal(error)
                // The area's zones stay drawn if they were; another area's go.
                let kept = zoneAnswer?.area == area ? zoneAnswer?.zones ?? [] : []
                answer = ScooterZoneAnswer(area: area, zones: kept, failed: true, pending: false, receivedAt: clock())
            }
            zoneAnswer = answer
            if answer.pending {
                // What came is drawn meanwhile.
                requestZones(in: area, after: zonePendingRetry, retries: retries - 1)
            } else {
                zoneTask = nil
                zoneTaskArea = nil
            }
            if answer.isComplete {
                recentZoneAnswers.removeAll { $0.area == area }
                recentZoneAnswers.insert(answer, at: 0)
                recentZoneAnswers = Array(recentZoneAnswers.prefix(Self.recentZoneAnswerLimit))
            }
            setZones(state: answer.state)
            // One with zones left out serves its own area alone: a view zoomed into it while it was on its way, which
            // waited for it, asks for its own now.
            if answer.truncated, zoneTaskArea == nil { updateZones() }
        }
    }

    /// A failed answer for the zones stands while the map stays in its area, so the next refreshes of the scooters,
    /// on their own or asked for, ask for them again, three at most: after a load lost to the network, or a feed the
    /// server could not read and tries again a minute later, they come back with the scooters, instead of staying
    /// unavailable until the map leaves the area, and an area whose zones cannot be had is not asked for every
    /// minute while the map stays there. What was drawn stays drawn meanwhile.
    fileprivate func askAgainForFailedZones() {
        guard showsZones, zoneTaskArea == nil, let answer = zoneAnswer, answer.failed,
              failedZoneAsksMade < Self.failedZoneAsks else { return }
        failedZoneAsksMade += 1
        requestZones(in: answer.area, after: .zero, retries: Self.zonePendingRetries)
    }

    private func cancelZoneRequest() {
        zoneTask?.cancel()
        zoneTask = nil
        zoneTaskArea = nil
    }

    private func setZones(state: ScooterZoneState) {
        if zoneState != state { zoneState = state }
        rebuildMapZones()
    }

    /// Like the scooters: only the zones of the providers switched on, and
    /// none further out than zoom 14; and the cities' rules and zones over the map.
    fileprivate func rebuildMapZones() {
        // The set of the vehicles chosen, and with Both that of a kind each has here (providersShown).
        let providers = providersShown
        let isShown = { (provider: String) in ScooterProvider(rawValue: provider).map { providers.contains($0) } ?? false }
        let shown = zoneState == .off || zoneState == .zoomIn ? [] : (zoneAnswer?.zones ?? []).filter { isShown($0.provider) }
        var holdsZones = !shown.isEmpty || zoneAnswer?.near.contains(where: isShown) == true
        if viewportZoom < ScooterZoneArea.minimumZoom {
            ruleZoneArea = nil
        } else if ruleZoneArea?.contains(viewport) != true {
            ruleZoneArea = viewport.expanded(by: 0.5)
        }
        var rules: [CityRuleZone.Shown] = []
        var notices: [CityZoneDownloads.Notice] = []
        if let ruleZoneArea {
            // The cities' zones built in, and those downloaded; the others the area reaches are asked for.
            if !isPausedForIdle { cityZoneDownloads.request(over: ruleZoneArea) }
            let downloaded = cityZoneDownloads.shown(over: ruleZoneArea)
            let now = clock()
            let builtIn = builtInCityZones.shown(over: ruleZoneArea)
            rules = [builtInZones ?? CityRuleZone.all, builtIn, downloaded.zones].flatMap {
                CityRuleZone.shown(over: ruleZoneArea, zoom: viewportZoom, at: now, among: $0)
            }
            // Those of a city are all its zones, wherever in it they are.
            if !rules.isEmpty || !builtIn.isEmpty || !downloaded.zones.isEmpty { holdsZones = true }
            notices = downloaded.notices.filter { $0.city.bounds.intersects(viewport) }
        }
        let rulesInView = rules.filter { $0.rule.reaches(viewport) }
        if rulesInView != mapRuleZones { mapRuleZones = rulesInView }
        if notices != mapZoneNotices { mapZoneNotices = notices }
        let visible = shown.filter { $0.reaches(viewport) }
        if visible.count != mapOperatorZoneCount { mapOperatorZoneCount = visible.count }
        if holdsZones != mapHoldsZones { mapHoldsZones = holdsZones }
        let slowSpeeds = ScooterZoneSpeeds(slowZonesOf: visible)
        if slowSpeeds != mapOperatorSlowSpeeds { mapOperatorSlowSpeeds = slowSpeeds }
        let drawn = rules.map(\.mapZone) + shown
        guard drawn != mapZones else { return }
        mapZones = drawn
        mapZonesRevision += 1
    }
}

// MARK: - Rating

extension ScooterMapModel {
    /// The screen asks for a rating now, once the map has rested since the moment came: true once, while the map is
    /// still calm and nothing went wrong meanwhile.
    func takeReviewMoment() -> Bool {
        guard reviewDue else { return false }
        reviewDue = false
        let now = clock()
        guard reviewPrompt.isDue(at: now, calm: reviewCalm) else { return false }
        reviewPrompt.asked(at: now)
        return true
    }

    /// Something went over the map, or changed on it, before the wait for `moment` was over: that moment asks no
    /// more, and the next fresh load is the next one. A wait ended by the next moment leaves that one waiting.
    func dropReviewMoment(_ moment: Int) {
        guard moment == reviewMoments else { return }
        reviewDue = false
    }

    /// After each load: a feed that answered, its data not delayed, counts the day with use, and trouble keeps the day
    /// from asking. A calm map in front, from the third day with such a feed, is then the moment to ask, once the
    /// screen has seen it rest; a moment already waiting goes on waiting.
    private func reviewAfterLoad() {
        let now = clock()
        let served = !vehicles.isEmpty || !clusters.isEmpty || responseMetadata?.shownSince?.isEmpty == false ||
            responseMetadata?.sources.values.contains("fresh") == true
        if served, maintenance == nil, loadIssue == nil, delayedStatus == nil { reviewPrompt.noteUse(at: now) }
        if reviewTrouble { reviewPrompt.noteBadMoment(at: now) }
        guard isSceneActive, !reviewDue, reviewPrompt.isDue(at: now, calm: reviewCalm) else { return }
        reviewDue = true
        reviewMoments += 1
    }

    /// The map at rest with a healthy feed: the count and its chips, in the dock or the panel, folded or not, not a
    /// card or a reason for an empty map; no location being found or gone wrong, no walk, no scooters faded while
    /// they are collected again. What is over the map, the search, the sheets and the popover, is the screen's.
    private var reviewCalm: Bool {
        guard maintenance == nil, case .summary = dock, !isLocating, locationIssue == nil, !isWalking, !isFilling else { return false }
        return !reviewTrouble
    }

    /// What makes a bad day: the feed failed or is out of date, the data shown is delayed as the dock says it, every
    /// provider here is down or no longer shown, or the rider is where no operator shares data. An answer of feeds
    /// being collected again, as the first of a view mostly is outside Switzerland, is none while none of its apps is
    /// late.
    private var reviewTrouble: Bool {
        if loadIssue != nil || delayedStatus != nil { return true }
        let down = Set(providerHealth.downProviders)
        if !down.isEmpty, Set(availableProviders).isSubset(of: down) { return true }
        if everyProviderUnshown { return true }
        guard let userLocation else { return false }
        return !ScooterProviderCoverage.contains(
            latitude: userLocation.latitude, longitude: userLocation.longitude, bikes: vehicleChoice.includesBikes
        )
    }
}
