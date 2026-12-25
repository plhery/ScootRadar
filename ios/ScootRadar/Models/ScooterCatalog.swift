import Foundation
import Synchronization
import SwiftUI
import UIKit

/// A brand the app shows: an operator, by its key in data/providers.json. Those the app is built with are static
/// members (ProviderCatalog.generated.swift), as they were the cases of an enum until 1.5.12; from 1.5.12 the live
/// catalog may add others (docs/live-catalog.md), so it is a struct over its key, equal and hashed by the key alone. Its
/// name, initials, colour and app are read once, as it is made: those of a brand in use never change while the app runs.
struct ScooterProvider: RawRepresentable, Hashable, Identifiable, Sendable, CaseIterable {
    let rawValue: String
    let details: ScooterProviderDetails

    /// A brand of the catalog in use: one the app was built with, or one the live catalog adds, at launch or as the map
    /// meets it.
    init?(rawValue: String) {
        guard let details = ScooterCatalog.current.details[rawValue] else { return nil }
        self.init(details)
    }

    init(_ details: ScooterProviderDetails) {
        rawValue = details.key
        self.details = details
    }

    /// One of data/providers.json's, as the static members are made.
    init(bundled key: String) {
        guard let details = Self.bundledDetailsByKey[key] else { preconditionFailure("No provider \(key) in the app's build") }
        self.init(details)
    }

    private static let bundledDetailsByKey = Dictionary(uniqueKeysWithValues: bundledDetails.map { ($0.key, $0) })

    static func == (lhs: ScooterProvider, rhs: ScooterProvider) -> Bool {
        lhs.rawValue == rhs.rawValue
    }

    func hash(into hasher: inout Hasher) {
        hasher.combine(rawValue)
    }

    /// The brands the app was built with, in data/providers.json's order, then those the live catalog adds, in its order.
    static var allCases: [ScooterProvider] { ScooterCatalog.current.providers }

    var id: String { rawValue }

    var name: String { details.name }

    /// The name of a brand this app doesn't know, out of its key: "Velo Star" for "velo_star". One put on the map since
    /// the catalog in use was saved, until the website's comes, a moment later (docs/live-catalog.md).
    static func name(ofUnknown key: String) -> String {
        key.replacingOccurrences(of: "_", with: " ").capitalized
    }

    var shortName: String { details.initials }

    /// The operator's app, for scooters whose feed gives no link: a universal link the app claims
    /// and its App Store page. Spin's site is the one link no app claims, so its App Store page opens.
    struct OperatorApp: Equatable, Sendable {
        let link: URL
        let appStore: URL
    }

    var app: OperatorApp? { details.app }

    /// The site of a brand without an app, as LastenVelo Freiburg's, which its cards' button opens.
    var site: URL? { details.site }

    var color: Color { details.color }

    var uiColor: UIColor { details.uiColor }

    var isNearBlack: Bool { details.isNearBlack }

    /// A brand the live catalog added: one the app was not built with. Its cards and rental taps say so to the use
    /// counter (`kind: live`).
    var isLive: Bool { details.isLive }

    /// The provider behind a feed or system ID such as "lime_zurich", like providerKeyForSystemId on the web.
    static func provider(forSystemID systemID: String) -> ScooterProvider? {
        ScooterCatalog.current.provider(forSystemID: systemID)
    }
}

/// What the app shows of a brand: its name, initials, colour and operator's app.
final class ScooterProviderDetails: Sendable {
    let key: String
    let name: String
    let initials: String
    /// 0xRRGGBB.
    let rgb: UInt32
    let uiColor: UIColor
    let color: Color
    /// As dark as the ground of a dark map, as Bird's black: ScooterMapLook draws it almost white there.
    let isNearBlack: Bool
    let app: ScooterProvider.OperatorApp?
    /// Its site, where it has no app.
    let site: URL?
    /// Added by the live catalog: a brand the app was not built with.
    let isLive: Bool

    init(key: String, name: String, initials: String, rgb: UInt32, app: ScooterProvider.OperatorApp?, site: URL?, isLive: Bool) {
        self.key = key
        self.name = name
        self.initials = initials
        self.rgb = rgb
        uiColor = UIColor(
            red: CGFloat((rgb >> 16) & 0xFF) / 255, green: CGFloat((rgb >> 8) & 0xFF) / 255, blue: CGFloat(rgb & 0xFF) / 255,
            alpha: 1
        )
        color = Color(uiColor: uiColor)
        isNearBlack = ScooterMapLook.contrastRatio(between: uiColor, and: ScooterMapLook.darkGround) < 1.5
        self.app = app
        self.site = site
        self.isLive = isLive
    }

    /// One of data/providers.json's, as ProviderCatalog.generated.swift lists them: its app, where it has one, by its
    /// universal link and its App Store id, or its site, all checked by the generator.
    convenience init(
        key: String, name: String, initials: String, color: UInt32, app: String? = nil, appStoreID: Int? = nil, site: String? = nil
    ) {
        let operatorApp = app.flatMap { link in
            appStoreID.map { ScooterProvider.OperatorApp(link: URL(string: link)!, appStore: Self.appStorePage($0)) }
        }
        self.init(
            key: key, name: name, initials: initials, rgb: color, app: operatorApp, site: site.flatMap { URL(string: $0) }, isLive: false
        )
    }

    /// An app's page on the App Store, by its id.
    static func appStorePage(_ id: Int) -> URL {
        URL(string: "https://apps.apple.com/app/id\(id)")!
    }
}

/// A catalog the app shows: the brands, their feed IDs and rental links, where they run, the towns and the countries.
/// The one the app is built with (`bundled`), that one with a live catalog merged in (ScooterLiveCatalog), or either with
/// the brands met since (`adding`). Made once and never changed: ScooterCatalog.current is the one in use.
final class ScooterCatalogSnapshot: Sendable {
    typealias SystemIDMatcher = (provider: ScooterProvider, exact: [String], prefixes: [String])

    /// The live catalog's revision; nil for the build's own.
    let revision: String?
    /// Every brand: the build's, in data/providers.json's order, then those a live catalog adds, in its order.
    let providers: [ScooterProvider]
    let details: [String: ScooterProviderDetails]
    /// Each brand's feed IDs, in the order they are matched.
    let matchers: [SystemIDMatcher]
    /// The links each brand's "Open in" may open (ScooterRentalLinkPolicy), by its key.
    let rentalPolicies: [String: ScooterRentalLinkPolicy.ProviderPolicy]
    let swissAreas: [ScooterProviderCoverage.SwissArea]
    let regionalSystems: [(ScooterProvider, GeoBounds)]
    /// Those of regionalSystems whose app rents bikes there too, listed with Bikes alone chosen (docs/bikes-beta.md,
    /// "Bikes alone"); nil for a live catalog that doesn't say.
    let systemsWithBikes: [(ScooterProvider, GeoBounds)]?
    let bikeAreas: [(ScooterProvider, GeoBounds)]
    let swissProviders: [ScooterProvider]
    let cities: [ScooterCity]
    let bikeCities: [ScooterCity]
    /// The towns whose every bike share closes for the season (ScooterCityCatalog.bikeSeasons); none in a live catalog that
    /// doesn't say.
    let bikeSeasons: [ScooterCity]
    let cityCount: Int
    let countryCount: Int
    let countryAnchors: [String: (latitude: Double, longitude: Double)]
    let countryCredits: [(title: String, url: String)]
    let regionTotals: [String: [String: ScooterRegion]]

    init(
        revision: String?,
        providers: [ScooterProvider],
        matchers: [SystemIDMatcher],
        rentalPolicies: [String: ScooterRentalLinkPolicy.ProviderPolicy],
        swissAreas: [ScooterProviderCoverage.SwissArea],
        regionalSystems: [(ScooterProvider, GeoBounds)],
        systemsWithBikes: [(ScooterProvider, GeoBounds)]?,
        bikeAreas: [(ScooterProvider, GeoBounds)],
        swissProviders: [ScooterProvider],
        cities: [ScooterCity],
        bikeCities: [ScooterCity],
        bikeSeasons: [ScooterCity],
        cityCount: Int,
        countryCount: Int,
        countryAnchors: [String: (latitude: Double, longitude: Double)],
        countryCredits: [(title: String, url: String)],
        regionTotals: [String: [String: ScooterRegion]]
    ) {
        self.revision = revision
        self.providers = providers
        details = Dictionary(providers.map { ($0.rawValue, $0.details) }, uniquingKeysWith: { first, _ in first })
        self.matchers = matchers
        self.rentalPolicies = rentalPolicies
        self.swissAreas = swissAreas
        self.regionalSystems = regionalSystems
        self.systemsWithBikes = systemsWithBikes
        self.bikeAreas = bikeAreas
        self.swissProviders = swissProviders
        self.cities = cities
        self.bikeCities = bikeCities
        self.bikeSeasons = bikeSeasons
        self.cityCount = cityCount
        self.countryCount = countryCount
        self.countryAnchors = countryAnchors
        self.countryCredits = countryCredits
        self.regionTotals = regionTotals
    }

    /// The catalog the app is built with (ProviderCatalog.generated.swift), made the first time it is used: not at
    /// all in a launch that installs a live catalog.
    static let bundled: ScooterCatalogSnapshot = {
        let regionalSystems = ScooterBundledCoverage.regionalSystems()
        return ScooterCatalogSnapshot(
            revision: nil,
            providers: ScooterProvider.bundledDetails.map(ScooterProvider.init),
            matchers: ScooterProvider.bundledMatchers,
            rentalPolicies: ScooterRentalLinkPolicy.bundledPolicies,
            swissAreas: zip(ScooterBundledCoverage.swissAreas, ScooterBundledCoverage.swissBikes).map { area, bikes in
                var area = area
                area.bikes = bikes
                return area
            },
            regionalSystems: regionalSystems,
            systemsWithBikes: ScooterBundledCoverage.systemsWithBikes.map { regionalSystems[$0] },
            bikeAreas: ScooterBundledCoverage.bikeAreas(),
            swissProviders: ScooterBundledCoverage.swissProviders,
            cities: ScooterBundledCities.cities(),
            bikeCities: ScooterBundledCities.bikeCities(),
            bikeSeasons: ScooterBundledCities.bikeSeasons(),
            cityCount: ScooterBundledCities.cityCount,
            countryCount: ScooterBundledCities.countryCount,
            countryAnchors: ScooterBundledCountries.anchors,
            countryCredits: ScooterBundledCountries.credits,
            regionTotals: ScooterBundledCountries.regionTotals
        )
    }()

    /// The brands a live catalog added, in its order.
    var liveProviders: [ScooterProvider] { providers.filter(\.isLive) }

    /// The provider behind a feed or system ID such as "lime_zurich", like providerKeyForSystemId on the web.
    func provider(forSystemID systemID: String) -> ScooterProvider? {
        let normalized = systemID.lowercased()
        return matchers.first { matcher in
            matcher.exact.contains(normalized) || matcher.prefixes.contains { normalized.hasPrefix($0) }
        }?.provider
    }

    /// This catalog with those of the brands `keys` that it lacks and `fetched` has, each with its feed IDs, its rental
    /// links and its areas; nil where there is none. Nothing else of `fetched` is taken: every brand here stays as it
    /// is, and the towns and the other news wait for the next launch.
    func adding(_ keys: Set<String>, from fetched: ScooterCatalogSnapshot) -> ScooterCatalogSnapshot? {
        let added = fetched.providers.filter { keys.contains($0.rawValue) && details[$0.rawValue] == nil }
        guard !added.isEmpty else { return nil }
        let isAdded = Set(added).contains
        let areas = { (rows: [(ScooterProvider, GeoBounds)]) in rows.filter { isAdded($0.0) } }

        // Its feed IDs are tried where `fetched` tries them: before those of the next brand there that is here too.
        var matchers = matchers
        for index in fetched.matchers.indices.reversed() where isAdded(fetched.matchers[index].provider) {
            let next = fetched.matchers[(index + 1)...].lazy
                .compactMap { later in matchers.firstIndex { $0.provider == later.provider } }
                .first
            matchers.insert(fetched.matchers[index], at: next ?? matchers.endIndex)
        }

        return ScooterCatalogSnapshot(
            revision: revision,
            providers: providers + added,
            matchers: matchers,
            rentalPolicies: rentalPolicies.merging(fetched.rentalPolicies.filter { key, _ in added.contains { $0.rawValue == key } }) { own, _ in own },
            swissAreas: swissAreas.map { area in
                guard let now = fetched.swissAreas.first(where: { $0.center == area.center }) else { return area }
                return ScooterProviderCoverage.SwissArea(
                    center: area.center, bounds: area.bounds, providers: area.providers + now.providers.filter(isAdded),
                    bikes: area.bikes.map { $0 + (now.bikes ?? now.providers).filter(isAdded) }
                )
            },
            regionalSystems: regionalSystems + areas(fetched.regionalSystems),
            systemsWithBikes: systemsWithBikes.map { $0 + areas(fetched.systemsWithBikes ?? fetched.regionalSystems) },
            bikeAreas: bikeAreas + areas(fetched.bikeAreas),
            swissProviders: swissProviders + fetched.swissProviders.filter(isAdded),
            cities: cities,
            bikeCities: bikeCities,
            bikeSeasons: bikeSeasons,
            cityCount: cityCount,
            countryCount: countryCount,
            countryAnchors: countryAnchors,
            countryCredits: countryCredits,
            regionTotals: regionTotals
        )
    }
}

/// The catalog in use (docs/live-catalog.md). The first read installs it, as the app starts (ScootRadarApp), before
/// anything else reads it: the live catalog an earlier launch saved, if it passes the checks against this build, or
/// else the build's own. After that only `add` changes it while the app runs, by a brand the map meets that it lacks: the
/// rest of a catalog fetched meanwhile (ScooterLiveCatalogUpdater) is for the next launch.
enum ScooterCatalog {
    private struct State {
        var installed: ScooterCatalogSnapshot?
        /// The tests' catalog, in place of the installed one.
        var replaced: ScooterCatalogSnapshot?
    }

    private static let state = Mutex(State())
    /// The catalog this launch starts with, read and checked once: whoever reads it first meanwhile waits for it.
    private static let launch = launchSnapshot()

    static var current: ScooterCatalogSnapshot {
        if let snapshot = state.withLock({ $0.replaced ?? $0.installed }) { return snapshot }
        // Read and checked outside the lock, so that nothing waits on it but the first reads.
        let launch = Self.launch
        return state.withLock { state in
            let installed = state.installed ?? launch
            state.installed = installed
            return state.replaced ?? installed
        }
    }

    /// Installs the catalog of this launch, which reading `current` does the first time: at the app's start, aside, so
    /// that the saved copy is read and checked while the system opens the app's window, not before it.
    @discardableResult
    static func installAtLaunch() -> ScooterCatalogSnapshot {
        current
    }

    /// The catalog to install: the saved copy, if it passes the checks against this build, merged into it; or the
    /// build's. A copy that fails is deleted, so that the next fetch asks for the file without its ETag. In tests
    /// the build's, whatever a run of the app saved on the Simulator.
    static func launchSnapshot(
        store: ScooterLiveCatalogStore? = .standard,
        runningTests: Bool = ScooterCatalog.runningTests
    ) -> ScooterCatalogSnapshot {
        guard !runningTests, let store, let saved = store.read() else { return .bundled }
        do {
            return try ScooterLiveCatalog.snapshot(from: saved.data)
        } catch {
            store.discard()
            return .bundled
        }
    }

    /// Adds to the catalog in use those of the brands `keys` that it lacks and `fetched`, the website's, has
    /// (ScooterCatalogSnapshot.adding): what the map meets of a brand put on it since this launch's catalog was saved
    /// then has its name, colour, chip and button at once.
    static func add(_ keys: Set<String>, from fetched: ScooterCatalogSnapshot) {
        state.withLock { state in
            if let replaced = state.replaced {
                state.replaced = replaced.adding(keys, from: fetched) ?? replaced
            } else if let installed = state.installed {
                state.installed = installed.adding(keys, from: fetched) ?? installed
            }
        }
    }

    /// The tests run in the app, whose catalog is the build's (launchSnapshot), and never ask for the live one.
    static var runningTests: Bool {
        ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
    }

    /// `kind: live` for the use counter where the brand is one the live catalog added (docs/live-catalog.md).
    static func analyticsKind(of providerKey: String?) -> String? {
        providerKey.flatMap(ScooterProvider.init(rawValue:))?.isLive == true ? "live" : nil
    }

    #if DEBUG
    /// For the tests: the catalog `current` gives in place of the installed one, until set back with nil.
    static func replaceForTesting(with snapshot: ScooterCatalogSnapshot?) {
        state.withLock { $0.replaced = snapshot }
    }
    #endif
}
