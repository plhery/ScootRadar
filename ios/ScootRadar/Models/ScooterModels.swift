import CoreLocation
import Foundation
import MapKit
import SwiftUI
import UIKit

struct Scooter: Identifiable, Hashable, Sendable {
    let provider: String
    let latitude: Double
    let longitude: Double
    let battery: Int?
    let rangeMeters: Int?
    let vehicleID: String?
    let deepLink: String?
    let rentalURIs: ScooterRentalURIs?
    let distanceMeters: Double?
    let pricing: ScooterRidePricing?
    /// A scooter, as every vehicle was before bikes, or a bike: an e-bike or one pedalled (docs/bikes-beta.md).
    let kind: ScooterVehicleKind
    /// A cargo bike, electric or not, as nextbike's CARGObikes (the answer's `cargo`; docs/bikes-beta.md, "Cargo
    /// bikes"): its card and its name say so beside its kind. Never a scooter.
    let isCargo: Bool
    /// The bike station it is docked at, or parked at for a virtual one: its `id` (docs/bikes-beta.md, "Stations").
    /// While the station's sign is drawn, the bike is counted on it rather than drawn itself.
    let stationID: String?

    init(
        provider: String,
        latitude: Double,
        longitude: Double,
        battery: Int?,
        rangeMeters: Int?,
        vehicleID: String?,
        deepLink: String?,
        rentalURIs: ScooterRentalURIs?,
        distanceMeters: Double?,
        pricing: ScooterRidePricing? = nil,
        kind: ScooterVehicleKind = .scooter,
        isCargo: Bool = false,
        stationID: String? = nil
    ) {
        self.provider = provider
        self.latitude = latitude
        self.longitude = longitude
        self.battery = battery
        self.rangeMeters = rangeMeters
        self.vehicleID = vehicleID
        self.deepLink = deepLink
        self.rentalURIs = rentalURIs
        self.distanceMeters = distanceMeters
        self.pricing = pricing
        self.kind = kind
        self.isCargo = isCargo && kind.isBike
        self.stationID = stationID
    }

    /// An e-bike or a bike pedalled, which the map draws square and the range minimum lets through.
    var isBike: Bool { kind.isBike }

    /// "E-bike" or "Bike" beside the app's name on the card, "Cargo e-bike" or "Cargo bike" for a cargo bike; nil
    /// for a scooter.
    var kindTag: String? {
        guard isCargo else { return kind.tag }
        return kind == .ebike ? String(localized: "Cargo e-bike") : String(localized: "Cargo bike")
    }

    /// Its name's format, the app's name the argument: "%@ scooter", "%@ e-bike", "%@ bike", and "%@ cargo e-bike"
    /// or "%@ cargo bike" for a cargo bike.
    var named: String {
        guard isCargo else { return kind.named }
        return kind == .ebike ? String(localized: "%@ cargo e-bike") : String(localized: "%@ cargo bike")
    }

    var id: String {
        if let vehicleID {
            return "\(provider):\(vehicleID)"
        }
        return "\(provider):\(latitude):\(longitude)"
    }

    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }

    var providerInfo: ScooterProvider? {
        ScooterProvider(rawValue: provider)
    }

    func distance(from origin: GeoPoint) -> CLLocationDistance {
        CLLocation(
            latitude: origin.latitude,
            longitude: origin.longitude
        ).distance(
            from: CLLocation(latitude: latitude, longitude: longitude)
        )
    }

    func formattedDistance(from origin: GeoPoint) -> String {
        Self.formattedLength(meters: distance(from: origin))
    }

    var formattedRange: String? {
        guard let rangeMeters else { return nil }
        return Self.formattedLength(meters: Double(rangeMeters))
    }

    var rentalURL: URL? {
        rentalURLs.first
    }

    /// The safe links to the scooter, in the order they are tried.
    var rentalURLs: [URL] {
        ScooterRentalLinkPolicy.rentalURLs(
            provider: provider,
            rentalURIs: rentalURIs,
            legacyLink: deepLink
        )
    }

    /// The operator's app, where the feed links no scooter: Lime's, Bird's, PubliBike's and Spin's never do,
    /// nor Voi's, Dott's and Bolt's rider maps.
    var operatorApp: ScooterProvider.OperatorApp? {
        rentalURLs.isEmpty ? providerInfo?.app : nil
    }

    /// The operator's site, for a brand without an app: the card's button opens it and says so.
    var operatorSite: URL? {
        rentalURLs.isEmpty && operatorApp == nil ? providerInfo?.site : nil
    }

    /// Whether the card has "Open in", or the button of its brand's site.
    var opensRental: Bool {
        rentalURL != nil || operatorApp != nil || operatorSite != nil
    }

    /// "Open in": the scooter in its provider's app. A link in the app's own scheme opens nothing when the app is
    /// not installed, so the next link, the provider's web page, is tried then. Where no link opens, as Bolt's feed
    /// gives only bolt:// ones, and where the feed links no scooter, the operator's app opens on its universal link,
    /// which opens only an installed app, or else its App Store page. Nothing asks iOS which apps are installed.
    /// An operator without an app opens on its site, in the browser. Returns what opened: nil for nothing, as for an
    /// operator the catalog gives neither.
    @MainActor
    @discardableResult
    func openRental(
        using open: @MainActor (URL, _ appOnly: Bool) async -> Bool = Scooter.openURL
    ) async -> ScooterRentalOpening? {
        await Self.openRental(rentalURLs, of: providerInfo, using: open)
    }

    /// "Open in" on these links, in order, and then the operator's app as a scooter's opens it: a bike station's
    /// card opens its app the same way.
    @MainActor
    static func openRental(
        _ urls: [URL],
        of provider: ScooterProvider?,
        using open: @MainActor (URL, _ appOnly: Bool) async -> Bool
    ) async -> ScooterRentalOpening? {
        for url in urls where await open(url, false) {
            return .link(url)
        }
        guard let app = provider?.app else {
            guard let site = provider?.site else { return nil }
            return await open(site, false) ? .site(site) : nil
        }
        if await open(app.link, true) { return .app(app.link) }
        return await open(app.appStore, false) ? .store(app.appStore) : nil
    }

    /// Opens `url` in whatever takes it; with `appOnly`, only in an installed app that claims it.
    @MainActor
    static func openURL(_ url: URL, appOnly: Bool) async -> Bool {
        await UIApplication.shared.open(url, options: appOnly ? [.universalLinksOnly: true] : [:])
    }

    /// "320 m" below a kilometre; "1.4 km" and "24 km" from there, as on the
    /// web. The system's rounding for roads would say "300 m" for the same scooter.
    /// Where the region measures in miles, as in the US and the UK, or miles are
    /// chosen in Settings (ScooterUnits), the system writes it as it does on its
    /// own roads: "1,000 ft" or "350 yd" under half a mile, "1.9 mi" from there.
    /// src/lib/walking.ts rounds the same way.
    static func formattedLength(meters: Double, locale: Locale = ScooterLanguage.current.locale) -> String {
        let formatted: String
        if locale.measurementSystem == .metric {
            let length = meters < 1_000
                ? Measurement(value: meters.rounded(), unit: UnitLength.meters)
                : Measurement(value: meters / 1_000, unit: UnitLength.kilometers)
            formatted = length.formatted(.measurement(
                width: .abbreviated,
                usage: .asProvided,
                // Halves go up, as the web rounds them: 1 250 m is "1.3 km".
                numberFormatStyle: .number
                    .precision(.fractionLength(0 ... 1))
                    .rounded(rule: .toNearestOrAwayFromZero)
            ).locale(locale))
        } else {
            formatted = Measurement(value: meters, unit: UnitLength.meters)
                .formatted(.measurement(width: .abbreviated, usage: .road).locale(locale))
        }
        // A line never breaks between the number and its unit.
        return formatted.replacingOccurrences(of: " ", with: "\u{00A0}")
    }

    /// The same length with its number and its unit apart, for a figure whose
    /// unit is set smaller than its number.
    static func lengthParts(
        meters: Double,
        locale: Locale = ScooterLanguage.current.locale
    ) -> (value: String, unit: String?) {
        let length = formattedLength(meters: meters, locale: locale)
        // The unit follows the last no-break space: a narrow one (U+202F) in French, which also groups thousands
        // there, as U+00A0 does in Norwegian.
        guard let gap = length.lastIndex(where: { $0 == "\u{00A0}" || $0 == "\u{202F}" }) else { return (length, nil) }
        return (String(length[..<gap]), String(length[length.index(after: gap)...]))
    }

    /// Whole kilometres or miles, "61 km" or "38 mi": the closest cities and the
    /// range filter's steps, which never come in metres, feet or yards.
    static func formattedWhole(_ value: Int, of unit: UnitLength, locale: Locale = ScooterLanguage.current.locale) -> String {
        Measurement(value: Double(value), unit: unit).formatted(.measurement(
            width: .abbreviated,
            usage: .asProvided,
            numberFormatStyle: .number.precision(.fractionLength(0))
        ).locale(locale))
        // A line never breaks between the number and its unit.
        .replacingOccurrences(of: " ", with: "\u{00A0}")
    }
}

/// What "Open in" opened.
enum ScooterRentalOpening: Equatable, Sendable {
    /// One of the scooter's links: in its operator's app, or a web link wherever iOS opens it.
    case link(URL)
    /// The operator's app, on the universal link it claims.
    case app(URL)
    /// The operator's App Store page: the app is not installed.
    case store(URL)
    /// The site of an operator without an app.
    case site(URL)
}

enum ScooterBatteryLevel: Equatable, Sendable {
    case good
    case low
    case critical

    /// Good from 50%, low from 20% to 49%, critical under 20%, as on the web.
    init(percent: Int) {
        if percent >= 50 {
            self = .good
        } else if percent >= 20 {
            self = .low
        } else {
            self = .critical
        }
    }
}

extension Scooter {
    var batteryLevel: ScooterBatteryLevel? {
        battery.map(ScooterBatteryLevel.init(percent:))
    }
}

struct ScooterRentalURIs: Hashable, Sendable {
    let ios: String?
    let android: String?
    let web: String?
}

struct ScooterRidePricing: Hashable, Sendable {
    let currency: String
    let unlockFeeMinorUnits: Int
    let minuteFeeMinorUnits: Int
    /// The operator gives a range a minute, as Lime does in New York, and this is its lowest: "from".
    var minuteFeeFrom = false
    /// Tax is added to these prices, as US and Canadian operators charge sales tax on top.
    var plusTax = false
    /// "2026-10-18": the feed publishes no price, and this one was copied from the operator's
    /// price list, where it was last checked that day.
    var listedOn: String?

    /// "CHF 1.00 to unlock", or "USD 1.00 to unlock + tax" where tax is added.
    func taxed(_ text: String) -> String {
        plusTax ? String(format: String(localized: "%@ + tax"), text) : text
    }

    /// The tariff, followed by when it was checked where it was copied from a price list.
    func listed(_ text: String) -> String {
        guard let day = listedOn.flatMap({ RidePriceFormatter.listedDay($0) }) else { return text }
        return String(format: String(localized: "%1$@ · published price, checked %2$@"), text, day)
    }
}

struct ProviderRidePass: Codable, Hashable, Sendable {
    var enabled: Bool
    var freeUnlock: Bool
    var freeMinutes: Int
    var expiryDate: Date?

    init(
        enabled: Bool = false,
        freeUnlock: Bool = false,
        freeMinutes: Int = 0,
        expiryDate: Date? = nil
    ) {
        self.enabled = enabled
        self.freeUnlock = freeUnlock
        self.freeMinutes = max(0, freeMinutes)
        self.expiryDate = expiryDate
    }

    func isActive(on date: Date = .now, calendar: Calendar = .current) -> Bool {
        guard enabled else { return false }
        guard let expiryDate else { return true }

        let expiryDay = calendar.startOfDay(for: expiryDate)
        guard let firstMomentAfterExpiryDay = calendar.date(
            byAdding: .day,
            value: 1,
            to: expiryDay
        ) else { return false }

        return date < firstMomentAfterExpiryDay
    }
}

enum RideEstimateDuration {
    static let allowedMinutes = [5, 10, 15, 20, 30]
    static let defaultMinutes = 10

    static func normalized(_ minutes: Int) -> Int {
        allowedMinutes.contains(minutes) ? minutes : defaultMinutes
    }
}

struct RidePriceQuote: Hashable, Sendable {
    let currency: String
    let durationMinutes: Int
    let grossMinorUnits: Int
    let totalMinorUnits: Int
    let chargedUnlockFeeMinorUnits: Int
    let billedMinutes: Int
    let freeMinutesApplied: Int
    let passApplied: Bool
    /// Tax is added to the estimate.
    var plusTax = false
    /// The minute fee is the lowest of a range, so the estimate is the least the ride costs.
    var minuteFeeFrom = false
}

enum RidePriceEstimator {
    static func quote(
        pricing: ScooterRidePricing,
        durationMinutes: Int,
        pass: ProviderRidePass? = nil,
        now: Date = .now,
        calendar: Calendar = .current
    ) -> RidePriceQuote {
        let durationMinutes = max(0, durationMinutes)
        let unlockFee = max(0, pricing.unlockFeeMinorUnits)
        let minuteFee = max(0, pricing.minuteFeeMinorUnits)
        let grossMinorUnits = totalMinorUnits(
            unlockFee: unlockFee,
            minuteFee: minuteFee,
            billedMinutes: durationMinutes
        )

        let activePass = pass.flatMap { candidate in
            candidate.isActive(on: now, calendar: calendar) ? candidate : nil
        }
        let billedMinutes = max(0, durationMinutes - max(0, activePass?.freeMinutes ?? 0))
        let chargedUnlockFee = activePass?.freeUnlock == true ? 0 : unlockFee
        let totalMinorUnits = totalMinorUnits(
            unlockFee: chargedUnlockFee,
            minuteFee: minuteFee,
            billedMinutes: billedMinutes
        )

        return RidePriceQuote(
            currency: pricing.currency,
            durationMinutes: durationMinutes,
            grossMinorUnits: grossMinorUnits,
            totalMinorUnits: totalMinorUnits,
            chargedUnlockFeeMinorUnits: chargedUnlockFee,
            billedMinutes: billedMinutes,
            freeMinutesApplied: durationMinutes - billedMinutes,
            passApplied: totalMinorUnits < grossMinorUnits,
            plusTax: pricing.plusTax,
            minuteFeeFrom: pricing.minuteFeeFrom
        )
    }

    private static func totalMinorUnits(
        unlockFee: Int,
        minuteFee: Int,
        billedMinutes: Int
    ) -> Int {
        let (minuteTotal, multiplicationOverflowed) = minuteFee.multipliedReportingOverflow(
            by: billedMinutes
        )
        guard !multiplicationOverflowed else { return Int.max }

        let (total, additionOverflowed) = unlockFee.addingReportingOverflow(minuteTotal)
        return additionOverflowed ? Int.max : total
    }
}

enum ScooterRentalLinkPolicy {
    /// The URL schemes an operator's app claims and the https hosts its links are on, and their subdomains:
    /// data/providers.json's rental, in `bundledPolicies` (ProviderCatalog.generated.swift), and a live catalog's of the
    /// brands it adds (ScooterLiveCatalog.rentalPolicy): ScooterCatalog.current.rentalPolicies.
    struct ProviderPolicy: Equatable, Sendable {
        let schemes: Set<String>
        let httpsHosts: Set<String>
    }

    /// Links that open an operator's app elsewhere than on a scooter, as rentalLinks.ts has them.
    private static let notRentalLinks: [(scheme: String, host: String)] = [("bird", "charger-onboarding")]

    static func rentalURL(
        provider: String,
        rentalURIs: ScooterRentalURIs?,
        legacyLink: String?
    ) -> URL? {
        rentalURLs(provider: provider, rentalURIs: rentalURIs, legacyLink: legacyLink).first
    }

    /// The iOS link, the web link and the legacy one, without the unsafe ones
    /// and without repeats.
    static func rentalURLs(
        provider: String,
        rentalURIs: ScooterRentalURIs?,
        legacyLink: String?
    ) -> [URL] {
        var urls: [URL] = []
        for candidate in [rentalURIs?.ios, rentalURIs?.web, legacyLink] {
            if let url = safeURL(provider: provider, value: candidate), !urls.contains(url) {
                urls.append(url)
            }
        }
        return urls
    }

    static func safeURL(provider: String, value: String?) -> URL? {
        guard let value else { return nil }
        let candidate = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !candidate.isEmpty,
              candidate.utf8.count <= 2_048,
              !candidate.unicodeScalars.contains(where: CharacterSet.controlCharacters.contains),
              let policy = ScooterCatalog.current.rentalPolicies[provider],
              let components = URLComponents(string: candidate),
              components.user == nil,
              components.password == nil,
              let scheme = components.scheme?.lowercased() else { return nil }

        // Bird's and Spin's feeds give bird://charger-onboarding as their app's address: the
        // sign-up for people who charge scooters, never a rental, whatever the country.
        if notRentalLinks.contains(where: { $0.scheme == scheme && $0.host == components.host?.lowercased() }) {
            return nil
        }
        if scheme == "https" {
            guard components.port == nil,
                  let hostname = components.host?.lowercased(),
                  policy.httpsHosts.contains(where: { allowedHost in
                      hostname == allowedHost || hostname.hasSuffix(".\(allowedHost)")
                  }) else { return nil }
        } else if !policy.schemes.contains(scheme) {
            return nil
        }

        return components.url
    }
}

struct ScooterCluster: Identifiable, Hashable, Sendable {
    let id: String
    let latitude: Double
    let longitude: Double
    let count: Int
    let providers: [String: Int]
    var city: String? = nil
    /// Where the cities of a group lie, for a total that stands for several.
    var bounds: GeoBounds? = nil
    /// Of `providers`, each app's bikes (docs/bikes-beta.md, "The API"; Desk [552]); nil where the group holds none,
    /// and in an answer from before the field.
    var bikeProviders: [String: Int]? = nil

    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }

    /// Of an app's vehicles in the group, its bikes, no more than its count; the rest are its scooters. A group without
    /// `bikeProviders`, which an answer from before the field gives too, is read as scooters alone, but with Bikes chosen
    /// as bikes alone, which is all such an answer holds.
    func bikes(of providerID: String, kinds: ScooterVehicleChoice) -> Int {
        let count = max(0, providers[providerID] ?? 0)
        guard let bikeProviders else { return kinds == .bikes ? count : 0 }
        return min(count, max(0, bikeProviders[providerID] ?? 0))
    }

    /// The group as the filters leave it: of each app, its scooters where the scooter set has it on and its bikes where
    /// the bike set does (Desk [552]); nil when that leaves none. Those of a brand this app doesn't know yet, as one put
    /// on the map since its catalog was saved, stay where every app is on, as the vehicles do
    /// (ScooterFiltering.ProviderTest).
    func filtered(
        scooters: Set<ScooterProvider>,
        bikes: Set<ScooterProvider>,
        kinds: ScooterVehicleChoice
    ) -> ScooterCluster? {
        var shown: [String: Int] = [:]
        var shownBikes: [String: Int] = [:]
        for (providerID, count) in providers {
            let provider = ScooterProvider(rawValue: providerID)
            let isOn = { (shown: Set<ScooterProvider>) in
                provider.map(shown.contains) ?? (shown == Set(ScooterProvider.allCases))
            }
            let bikeCount = self.bikes(of: providerID, kinds: kinds)
            var kept = 0
            if isOn(scooters) { kept += max(0, count) - bikeCount }
            if bikeCount > 0, isOn(bikes) {
                kept += bikeCount
                shownBikes[providerID] = bikeCount
            }
            if kept > 0 { shown[providerID] = kept }
        }
        let shownCount = shown.values.reduce(0, +)
        guard shownCount > 0 else { return nil }
        return ScooterCluster(
            id: id,
            latitude: latitude,
            longitude: longitude,
            count: shownCount,
            providers: shown,
            city: city,
            bounds: bounds,
            bikeProviders: shownBikes.isEmpty ? nil : shownBikes
        )
    }

    /// With one set for both kinds, as before Desk [552].
    func filtered(to enabledProviders: Set<ScooterProvider>) -> ScooterCluster? {
        filtered(scooters: enabledProviders, bikes: enabledProviders, kinds: .both)
    }
}

/// Zoomed out, a country, a state or province, or neighbouring cities are drawn as one total.
enum ScooterCityGrouping {
    /// Further out than this, where a phone shows more than France, a country is one total.
    static let countryTotalsBelowZoom = 5.0
    /// Down to this zoom, a country whose totals are its states' or provinces' (data/countries.json)
    /// shows one per region; further out, where the whole United States is a couple of hundred
    /// points wide, one for the country again.
    static let regionTotalsFromZoom = 3.0
    /// Centres closer than this, in points, would draw the totals over one another.
    static let spacing = 60.0
    /// Named in a group's label; the rest are left to zooming in.
    static let namedCities = 3
    /// Where a country's total stands: inland and about the middle of the country, from data/countries.json.
    /// The catalog in use's (ScooterCatalog.current), read each time: a stored static would keep whichever was read first.
    static var countryAnchors: [String: (latitude: Double, longitude: Double)] { ScooterCountryCatalog.anchors }

    /// Zoomed out to a continent, one total per country, never two countries in one, or per state or
    /// province where the country's totals are its regions'; closer, one per city or cluster of
    /// neighbouring cities. Countries are named by countryName, regions in the language.
    static func group(
        _ cities: [ScooterCluster],
        zoomLevel: Double,
        language: ScooterLanguage = .en,
        regions: [String: [String: ScooterRegion]] = ScooterCountryCatalog.regionTotals,
        countryName: (String) -> String = { $0.uppercased() }
    ) -> [ScooterCluster] {
        zoomLevel < countryTotalsBelowZoom
            ? countryTotals(
                cities, regions: zoomLevel >= regionTotalsFromZoom ? regions : [:], language: language,
                countryName: countryName
            ).sorted(by: byCount)
            : spacedApart(cities, zoomLevel: zoomLevel)
    }

    /// "city:fr:Paris" is in France, and "city:us:or:Portland", whose id names its state, in the United States.
    static func country(of city: ScooterCluster) -> String? {
        let parts = city.id.split(separator: ":", maxSplits: 2)
        guard parts.count == 3, parts[0] == "city", parts[1].count == 2 else { return nil }
        return String(parts[1])
    }

    private static func byCount(_ lhs: ScooterCluster, _ rhs: ScooterCluster) -> Bool {
        lhs.count != rhs.count ? lhs.count > rhs.count : lhs.id < rhs.id
    }

    /// "city:us:or:Portland" is in Oregon, "or", where the regions name the United States' states.
    static func region(of city: ScooterCluster, in regions: [String: [String: ScooterRegion]]) -> (code: String, region: ScooterRegion)? {
        let parts = city.id.split(separator: ":", maxSplits: 3)
        guard parts.count == 4, parts[0] == "city", let region = regions[String(parts[1])]?[String(parts[2])] else { return nil }
        return (String(parts[2]), region)
    }

    private static func countryTotals(
        _ cities: [ScooterCluster],
        regions: [String: [String: ScooterRegion]],
        language: ScooterLanguage,
        countryName: (String) -> String
    ) -> [ScooterCluster] {
        var groups: [String: (name: String, anchor: (latitude: Double, longitude: Double)?, members: [ScooterCluster])] = [:]
        var totals: [ScooterCluster] = []
        for city in cities {
            guard let country = country(of: city) else {
                totals.append(city)
                continue
            }
            if let (code, region) = region(of: city, in: regions) {
                let id = "region:\(country):\(code)"
                groups[id, default: (
                    name: region.names[language.rawValue] ?? region.name,
                    anchor: (latitude: region.latitude, longitude: region.longitude), members: []
                )].members.append(city)
            } else {
                groups["country:\(country)", default: (name: countryName(country), anchor: countryAnchors[country], members: [])]
                    .members.append(city)
            }
        }
        for (id, group) in groups {
            let anchor = group.anchor ?? (group.members[0].latitude, group.members[0].longitude)
            totals.append(combined(
                group.members, id: id, latitude: anchor.latitude, longitude: anchor.longitude, name: group.name
            ))
        }
        return totals
    }

    /// The total with the most scooters takes in its neighbours on screen and stays
    /// where it is, so a group sits on a real city and keeps its place while the map is panned.
    private static func spacedApart(_ totals: [ScooterCluster], zoomLevel: Double) -> [ScooterCluster] {
        let ordered = totals.sorted(by: byCount)
            .map { (total: $0, point: worldPoint(latitude: $0.latitude, longitude: $0.longitude, zoomLevel: zoomLevel)) }
        var taken = Set<String>()
        var groups: [ScooterCluster] = []
        for head in ordered where !taken.contains(head.total.id) {
            let members = ordered.filter { other in
                !taken.contains(other.total.id) &&
                    hypot(other.point.x - head.point.x, other.point.y - head.point.y) < spacing
            }.map(\.total)
            for member in members { taken.insert(member.id) }
            guard members.count > 1 else {
                groups.append(head.total)
                continue
            }
            let names = members.compactMap(\.city)
            groups.append(combined(
                members, id: "group:\(head.total.id)", latitude: head.total.latitude, longitude: head.total.longitude,
                name: names.count > namedCities
                    ? names.prefix(namedCities).joined(separator: ", ") + "…"
                    : names.joined(separator: ", ")
            ))
        }
        return groups
    }

    private static func combined(
        _ members: [ScooterCluster], id: String, latitude: Double, longitude: Double, name: String
    ) -> ScooterCluster {
        var providers: [String: Int] = [:]
        var bikeProviders: [String: Int]?
        for member in members {
            providers.merge(member.providers, uniquingKeysWith: +)
            if let bikes = member.bikeProviders {
                bikeProviders = (bikeProviders ?? [:]).merging(bikes, uniquingKeysWith: +)
            }
        }
        return ScooterCluster(
            id: id,
            latitude: latitude,
            longitude: longitude,
            count: members.reduce(0) { $0 + $1.count },
            providers: providers,
            city: name,
            bounds: GeoBounds(
                south: members.map { $0.bounds?.south ?? $0.latitude }.min()!,
                west: members.map { $0.bounds?.west ?? $0.longitude }.min()!,
                north: members.map { $0.bounds?.north ?? $0.latitude }.max()!,
                east: members.map { $0.bounds?.east ?? $0.longitude }.max()!
            ),
            bikeProviders: bikeProviders
        )
    }

    /// Web Mercator, in points of a 256-point tile.
    private static func worldPoint(latitude: Double, longitude: Double, zoomLevel: Double) -> CGPoint {
        let worldSize = 256 * pow(2, zoomLevel)
        let sinLatitude = sin(min(85.05112878, max(-85.05112878, latitude)) * .pi / 180)
        return CGPoint(
            x: (longitude + 180) / 360 * worldSize,
            y: (0.5 - log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * .pi)) * worldSize
        )
    }
}

enum ScooterClusteringPolicy {
    static let maximumClusterZoom = 15
    static let maximumOverviewZoom = 10

    static func shouldCluster(at zoomLevel: Double) -> Bool {
        zoomLevel <= Double(maximumClusterZoom)
    }

    static func shouldCluster(at apiZoom: Int) -> Bool {
        apiZoom <= maximumClusterZoom
    }

    static func apiZoom(for zoomLevel: Double) -> Int {
        guard !zoomLevel.isNaN else { return 0 }
        // Clamped before Int(_:), which traps on a value out of Int's range (1e300): infinity is 22
        // as any zoom past 22 is, and below 0 it is 0.
        return Int(min(22, max(0, ceil(zoomLevel))))
    }

    static func representationsMatch(_ lhs: Int, _ rhs: Int) -> Bool {
        if lhs <= maximumOverviewZoom, rhs <= maximumOverviewZoom { return true }
        if !shouldCluster(at: lhs), !shouldCluster(at: rhs) {
            return true
        }
        return lhs == rhs
    }
}

struct ScooterParking: Identifiable, Equatable, Sendable {
    let id: String
    let provider: String
    let name: String
    let latitude: Double
    let longitude: Double
    let mandatory: Bool

    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }

    var providerInfo: ScooterProvider? {
        ScooterProvider(rawValue: provider)
    }

    var providerName: String {
        providerInfo?.name ?? ScooterProvider.name(ofUnknown: provider)
    }

    /// "Dott parking bay", the title of the bay card in the dock.
    var bayTitle: String {
        String(format: String(localized: "%@ parking bay"), providerName)
    }

    /// The card's notice: a warning when parking in a bay is mandatory, neutral otherwise.
    var notice: String {
        mandatory ? String(localized: "You must park in a bay in this zone.")
            : String(localized: "Designated scooter parking.")
    }

    /// "Check the Dott app before you end your ride."
    var footnote: String {
        String(format: String(localized: "Check the %@ app before you end your ride."), providerName)
    }
}

/// A bike station of a bike app (docs/bikes-beta.md, "Stations"): a dock of its own, as Beryl's and Pony's, or a
/// virtual one, a spot where its bikes are left and counted, as Lime's in Paris. The answer has them in vehicle mode,
/// only when bikes are asked for; the bikes docked there stay among its vehicles with the station's `id`.
struct ScooterBikeStation: Identifiable, Equatable, Sendable {
    /// "<feed>:<station>".
    let id: String
    let provider: String
    /// Empty for a virtual station, which its app names by a code.
    let name: String
    let latitude: Double
    let longitude: Double
    let isVirtual: Bool
    /// False while its app rents nothing there, nor takes anything back: closed.
    let isRenting: Bool
    let bikes: Int
    let ebikes: Int
    /// How many of its `bikes` are cargo bikes, electric or not (the answer's `cargo`): 0 for none.
    let cargo: Int
    /// The places to return a bike: never for a virtual station, 0 while it takes none back.
    let docks: Int?
    let rentalURIs: ScooterRentalURIs?
    let distanceMeters: Double?
    /// A docked bike share's station, as Citi Bike's: its sign is drawn further out than the close-up
    /// (ScooterMapLook.dockedShareMetresPerPoint), where its dozens of bikes on one point would be as many dots.
    let isDockedShare: Bool

    init(
        id: String,
        provider: String,
        name: String = "",
        latitude: Double,
        longitude: Double,
        isVirtual: Bool = false,
        isRenting: Bool = true,
        bikes: Int,
        ebikes: Int = 0,
        cargo: Int = 0,
        docks: Int? = nil,
        rentalURIs: ScooterRentalURIs? = nil,
        distanceMeters: Double? = nil,
        isDockedShare: Bool = false
    ) {
        self.id = id
        self.provider = provider
        self.name = name
        self.latitude = latitude
        self.longitude = longitude
        self.isVirtual = isVirtual
        self.isRenting = isRenting
        self.bikes = bikes
        self.ebikes = ebikes
        self.cargo = cargo
        self.docks = docks
        self.rentalURIs = rentalURIs
        self.distanceMeters = distanceMeters
        self.isDockedShare = isDockedShare
    }

    /// How its sign is drawn: filled while it has bikes to rent, hollow while it has none, grey while closed.
    enum SignState: Equatable, Sendable {
        case renting
        case empty
        case closed
    }

    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }

    var point: GeoPoint { GeoPoint(latitude: latitude, longitude: longitude) }

    var providerInfo: ScooterProvider? {
        ScooterProvider(rawValue: provider)
    }

    var providerName: String {
        providerInfo?.name ?? ScooterProvider.name(ofUnknown: provider)
    }

    /// Its name, nil for a virtual station or one unnamed.
    var place: String? {
        let place = name.trimmingCharacters(in: .whitespacesAndNewlines)
        return place.isEmpty ? nil : place
    }

    /// The most characters of its name the sign says, with "…" for one longer (`signName`).
    static let signNameLength = 14

    /// The name the sign says beside it while its card is open: past 14 characters, its first 13 and "…", as the
    /// website cuts it at 8em, so that the walk stays beside it on a phone ("Riverside/Nor…" for Beryl's
    /// Riverside/Norwich Train Station). The card says it whole.
    var signName: String? {
        guard let place else { return nil }
        guard place.count > Self.signNameLength else { return place }
        return String(place.prefix(Self.signNameLength - 1)).trimmingCharacters(in: .whitespaces) + "…"
    }

    var isClosed: Bool { !isRenting }

    /// Whether a cargo bike is among its bikes: its select and its "Open in" say `cargo: true` (docs/analytics.md).
    var hasCargo: Bool { cargo > 0 }

    var signState: SignState {
        isClosed ? .closed : bikes == 0 ? .empty : .renting
    }

    /// The sign's figure: the bikes to rent, "99+" above 99, "–" while closed.
    var signCount: String {
        isClosed ? "–" : bikes > 99 ? "99+" : "\(bikes)"
    }

    /// "Beryl station", or "Lime parking spot" for a virtual one: the card's title.
    var title: String {
        String(
            format: isVirtual ? String(localized: "%@ parking spot") : String(localized: "%@ station"),
            providerName
        )
    }

    /// What VoiceOver reads at the sign: "Beryl station · Old Steine: 4 bikes to rent", "Lime parking spot: 1 bike
    /// to rent", "Pony station · Gare: closed".
    func accessibilityLabel(language: String = ScooterPlural.language) -> String {
        let label = place.map { String(format: String(localized: "%1$@ · %2$@"), title, $0.isolated) } ?? title
        guard !isClosed else { return String(format: String(localized: "%@: closed"), label) }
        return String(
            format: ScooterPlural.isSingular(bikes, language: language)
                ? String(localized: "%1$@: %2$lld bike to rent")
                : String(localized: "%1$@: %2$lld bikes to rent"),
            label,
            Int64(bikes)
        )
    }

    /// What the card measures, as the scooter card's figures: the bikes to rent ("e-bikes" when all are electric),
    /// how many of them are electric when only some are, how many of them are cargo bikes when any is, and the
    /// places to return one, or, at a virtual station, that it has no dock. None while it is closed: the card says
    /// so instead.
    func figures(language: String = ScooterPlural.language) -> [ScooterCardFigure] {
        guard !isClosed else { return [] }
        let one = { ScooterPlural.isSingular($0, language: language) }
        let allElectric = bikes > 0 && ebikes == bikes
        let bikesLabel = allElectric
            ? (one(bikes) ? String(localized: "e-bike to rent") : String(localized: "e-bikes to rent"))
            : (one(bikes) ? String(localized: "bike to rent") : String(localized: "bikes to rent"))
        var figures = [ScooterCardFigure(kind: .bikes, value: "\(bikes)", unit: nil, label: bikesLabel)]
        if ebikes > 0, ebikes < bikes {
            figures.append(ScooterCardFigure(
                kind: .electric,
                value: "\(ebikes)",
                unit: nil,
                label: String(localized: "of them electric")
            ))
        }
        // Its cargo bikes, as nextbike's CARGObikes, counted among its bikes, electric or not.
        if cargo > 0 {
            figures.append(ScooterCardFigure(
                kind: .cargo,
                value: "\(cargo)",
                unit: nil,
                label: one(cargo) ? String(localized: "cargo bike among them") : String(localized: "cargo bikes among them")
            ))
        }
        if isVirtual {
            figures.append(ScooterCardFigure(
                kind: .noDock,
                value: String(localized: "No dock"),
                unit: nil,
                label: String(localized: "leave it at the spot")
            ))
        } else if let docks {
            figures.append(ScooterCardFigure(
                kind: .docks,
                value: "\(docks)",
                unit: nil,
                label: one(docks) ? String(localized: "place to return") : String(localized: "places to return")
            ))
        }
        return figures
    }

    /// The card's notice while it is closed.
    static var closedNotice: String {
        String(localized: "Closed: no bike can be taken or returned here now.")
    }

    /// The safe links to the station in its app, the iOS one first, then the web one.
    var rentalURLs: [URL] {
        ScooterRentalLinkPolicy.rentalURLs(provider: provider, rentalURIs: rentalURIs, legacyLink: nil)
    }

    /// The operator's app, for "Open in" where the feed links no station, as a scooter's card opens it.
    var operatorApp: ScooterProvider.OperatorApp? {
        rentalURLs.isEmpty ? providerInfo?.app : nil
    }

    /// The operator's site, for a brand without an app, as a scooter's.
    var operatorSite: URL? {
        rentalURLs.isEmpty && operatorApp == nil ? providerInfo?.site : nil
    }

    /// Whether the card has "Open in", or the button of its brand's site: not while closed, nor for an app this one
    /// cannot open.
    var opensInApp: Bool {
        !isClosed && (!rentalURLs.isEmpty || operatorApp != nil || operatorSite != nil)
    }

    /// "Open in": the station in its app, or else its app, as a scooter's.
    @MainActor
    @discardableResult
    func openRental(
        using open: @MainActor (URL, _ appOnly: Bool) async -> Bool = Scooter.openURL
    ) async -> ScooterRentalOpening? {
        await Scooter.openRental(rentalURLs, of: providerInfo, using: open)
    }

    func distance(from origin: GeoPoint) -> CLLocationDistance {
        CLLocation(latitude: origin.latitude, longitude: origin.longitude)
            .distance(from: CLLocation(latitude: latitude, longitude: longitude))
    }
}

extension ScooterBikeStationPayload {
    var model: ScooterBikeStation {
        ScooterBikeStation(
            id: id,
            provider: provider,
            name: name,
            latitude: latitude,
            longitude: longitude,
            isVirtual: isVirtual,
            isRenting: isRenting,
            bikes: max(0, bikes),
            ebikes: max(0, ebikes),
            cargo: max(0, cargo ?? 0),
            docks: isVirtual ? nil : docks.map { max(0, $0) },
            rentalURIs: rentalURIs.map { ScooterRentalURIs(ios: $0.ios, android: $0.android, web: $0.web) },
            distanceMeters: distanceMeters,
            isDockedShare: isDockedShare == true
        )
    }
}

/// What a vehicle is, from the answer's `vehicle_type` (docs/bikes-beta.md): none for a scooter, as every vehicle
/// was before bikes, "ebike" for a bike with a motor, "bike" for one pedalled. A kind this app does not know yet is
/// a bike, as the web reads it (src/lib/vehicleKinds.ts).
enum ScooterVehicleKind: Hashable, Sendable {
    case scooter
    case ebike
    case bike

    init(vehicleType: String?) {
        switch vehicleType {
        case nil: self = .scooter
        case "ebike": self = .ebike
        default: self = .bike
        }
    }

    var isBike: Bool { self != .scooter }

    /// "E-bike" or "Bike", beside the app's name on the card; nil for a scooter, whose card says nothing new.
    var tag: String? {
        switch self {
        case .scooter: nil
        case .ebike: String(localized: "E-bike")
        case .bike: String(localized: "Bike")
        }
    }

    /// An app's vehicle of this kind, its name the argument: "%@ scooter", "%@ e-bike", "%@ bike".
    var named: String {
        switch self {
        case .scooter: String(localized: "%@ scooter")
        case .ebike: String(localized: "%@ e-bike")
        case .bike: String(localized: "%@ bike")
        }
    }

    /// What VoiceOver says a marker's tap does.
    var detailsHint: String {
        isBike ? String(localized: "Shows bike details") : String(localized: "Shows scooter details")
    }

    /// The card's close button.
    var closeLabel: String {
        isBike ? String(localized: "Close bike details") : String(localized: "Close scooter details")
    }

    /// What VoiceOver says a tap on the card's tile does.
    var centerHint: String {
        isBike ? String(localized: "Centers this bike on the map") : String(localized: "Centers this scooter on the map")
    }

    /// The SF Symbol for it: "scooter", or "bicycle".
    var symbol: String { isBike ? "bicycle" : "scooter" }
}

/// The vehicles the map shows, chosen at the top of the filters: scooters, as before bikes and by default, bikes
/// alone, or both (docs/bikes-beta.md). The words follow it: "bikes" with Bikes, "vehicles" with Both, and with
/// Scooters every word the app had before.
enum ScooterVehicleChoice: String, CaseIterable, Identifiable, Sendable {
    case scooters
    case bikes
    case both

    var id: String { rawValue }

    /// The request's `vehicles`: none for scooters, so that a request, and the answers the Worker and Cloudflare
    /// keep, stay those of every app built before bikes.
    var queryValue: String? {
        switch self {
        case .scooters: nil
        case .bikes: "bike"
        case .both: "scooter,bike"
        }
    }

    var includesScooters: Bool { self != .bikes }
    var includesBikes: Bool { self != .scooters }

    /// `vehicles_filter`'s result, as the website sends it (docs/analytics.md): scooter, bike or both.
    var analyticsResult: String {
        switch self {
        case .scooters: "scooter"
        case .bikes: "bike"
        case .both: "both"
        }
    }

    /// Whether a vehicle of an earlier answer is one this choice shows: until the answer for a new choice comes,
    /// the vehicles it leaves out go at once.
    func shows(_ vehicle: Scooter) -> Bool {
        vehicle.isBike ? includesBikes : includesScooters
    }

    /// The segmented control's name for it.
    var title: String {
        switch self {
        case .scooters: String(localized: "Scooters")
        case .bikes: String(localized: "Bikes")
        case .both: String(localized: "Both")
        }
    }

    /// The dock while the answer is on its way: "Finding scooters…".
    var findingText: String {
        words(
            scooters: String(localized: "Finding scooters…"),
            bikes: String(localized: "Finding bikes…"),
            vehicles: String(localized: "Finding vehicles…")
        )
    }

    /// The dock when nothing has loaded and the load failed.
    var waitingText: String {
        words(
            scooters: String(localized: "Waiting for scooter data"),
            bikes: String(localized: "Waiting for bike data"),
            vehicles: String(localized: "Waiting for vehicle data")
        )
    }

    /// Where no app shares data, and the filters' list with no app in view.
    var noDataText: String {
        words(
            scooters: String(localized: "No scooter data here yet"),
            bikes: String(localized: "No bike data here yet"),
            vehicles: String(localized: "No vehicle data here yet")
        )
    }

    /// The SF Symbol beside a count: "scooter", "bicycle" for bikes alone.
    var symbol: String { self == .bikes ? "bicycle" : "scooter" }

    /// A provider's count, the filters' row and the dock's chip: "Lime, one scooter", "Lime, 12 bikes".
    func providerCount(_ name: String, count: Int) -> String {
        count == 1
            ? String(format: words(
                scooters: String(localized: "%@, one scooter"),
                bikes: String(localized: "%@, one bike"),
                vehicles: String(localized: "%@, one vehicle")
            ), name)
            : String(format: words(
                scooters: String(localized: "%@, %lld scooters"),
                bikes: String(localized: "%@, %lld bikes"),
                vehicles: String(localized: "%@, %lld vehicles")
            ), name, Int64(count))
    }

    /// The words for the vehicles shown: today's with Scooters, a bike's with Bikes, a vehicle's with Both.
    /// Only the one that applies is read.
    func words<Words>(
        scooters: @autoclosure () -> Words,
        bikes: @autoclosure () -> Words,
        vehicles: @autoclosure () -> Words
    ) -> Words {
        switch self {
        case .scooters: scooters()
        case .bikes: bikes()
        case .both: vehicles()
        }
    }
}

struct ScooterResponse: Sendable {
    let vehicles: [Scooter]
    let clusters: [ScooterCluster]
    /// While the server collects an app's map of this area again, the scooters
    /// and groups it saw there last time, which its sweep has not reached yet.
    /// Drawn faded and counted nowhere.
    let lastSeenVehicles: [Scooter]
    let lastSeenClusters: [ScooterCluster]
    /// Of each app among them (lastSeen.providers): when its were seen, on the server's clock, and
    /// whether new positions of its are on their way for this request. Nil from a server that does not say.
    let lastSeenProviders: [String: ScooterLastSeenStatus]?
    let providers: [String: Int]
    /// How far a full battery takes each app's scooters at the least, in metres, for the apps with a scooter in
    /// view that reports a battery and no range, whatever the provider filter and the minimum (batteryRanges):
    /// the range filter judges those by it. Empty from a server that does not say, and its figures that are
    /// not lengths are left out.
    let batteryRanges: [String: Int]
    let meta: ScooterResponseMetadata?
    let parking: [ScooterParking]
    /// The bike stations in view: in vehicle mode, and only when bikes are asked for (docs/bikes-beta.md, "Stations").
    let stations: [ScooterBikeStation]
    /// How far the clock of this device is ahead of the server's (negative when
    /// it is behind), from the response's Date header. 0 without the header.
    var clockOffset: TimeInterval
    /// Set when these are scooters the Worker kept, given while the server behind it is down.
    var maintenance: ScooterMaintenance?

    init(
        vehicles: [Scooter],
        clusters: [ScooterCluster] = [],
        lastSeenVehicles: [Scooter] = [],
        lastSeenClusters: [ScooterCluster] = [],
        lastSeenProviders: [String: ScooterLastSeenStatus]? = nil,
        providers: [String: Int] = [:],
        batteryRanges: [String: Int] = [:],
        meta: ScooterResponseMetadata? = nil,
        parking: [ScooterParking] = [],
        stations: [ScooterBikeStation] = [],
        clockOffset: TimeInterval = 0,
        maintenance: ScooterMaintenance? = nil
    ) {
        self.vehicles = vehicles
        self.clusters = clusters
        self.lastSeenVehicles = lastSeenVehicles
        self.lastSeenClusters = lastSeenClusters
        self.lastSeenProviders = lastSeenProviders
        self.providers = providers
        self.batteryRanges = batteryRanges
        self.meta = meta
        self.parking = parking
        self.stations = stations
        self.clockOffset = clockOffset
        self.maintenance = maintenance
    }

    /// The brands with something on the map in this answer that the catalog in use lacks, by key.
    var unknownBrands: Set<String> {
        var keys = Set(vehicles.map(\.provider))
        keys.formUnion(lastSeenVehicles.map(\.provider))
        for cluster in clusters + lastSeenClusters { keys.formUnion(cluster.providers.keys) }
        keys.formUnion(stations.map(\.provider))
        keys.formUnion(parking.map(\.provider))
        let known = ScooterCatalog.current.details
        return keys.filter { known[$0] == nil }
    }

    /// Each app's among the faded scooters, on this device's clock and never later than `receivedAt`.
    /// A server that does not say gives the oldest time of them all (meta.lastSeenAt) to each app among
    /// them, the faded groups' included, updating while it is refreshing.
    func lastSeenStatuses(receivedAt: Date = .distantFuture) -> [ScooterProvider: ScooterLastSeenStatus] {
        func onThisClock(_ date: Date) -> Date { min(date.addingTimeInterval(clockOffset), receivedAt) }
        var statuses: [ScooterProvider: ScooterLastSeenStatus] = [:]
        if let lastSeenProviders {
            for (id, status) in lastSeenProviders {
                guard let provider = ScooterProvider(rawValue: id) else { continue }
                statuses[provider] = ScooterLastSeenStatus(seenAt: onThisClock(status.seenAt), updating: status.updating)
            }
            return statuses
        }
        guard let seenAt = meta?.lastSeenAt.flatMap(ScooterServerTime.date) else { return [:] }
        let ids = Set(lastSeenVehicles.map(\.provider) + lastSeenClusters.flatMap(\.providers.keys))
        for provider in ids.compactMap(ScooterProvider.init(rawValue:)) {
            statuses[provider] = ScooterLastSeenStatus(seenAt: onThisClock(seenAt), updating: meta?.refreshing == true)
        }
        return statuses
    }

    /// Of a stale answer that names them (meta.staleProviders): each app whose positions shown are being
    /// collected again or could not be renewed, with when the oldest of them were seen, on this device's
    /// clock and never later than `receivedAt`. An app this build does not know, or a time it cannot read,
    /// is left out. Nil when the answer does not name them: its data is then delayed or not as a whole.
    func staleProviderTimes(receivedAt: Date = .distantFuture) -> [ScooterProvider: Date]? {
        guard let meta, meta.stale, let named = meta.staleProviders else { return nil }
        var times: [ScooterProvider: Date] = [:]
        for (id, value) in named {
            guard let provider = ScooterProvider(rawValue: id), let seenAt = ScooterServerTime.date(value) else { continue }
            times[provider] = min(seenAt.addingTimeInterval(clockOffset), receivedAt)
        }
        return times
    }
}

/// Of an app with scooters drawn faded where they were last seen: when they were seen, and whether new
/// positions of its are on their way, which only then breathe.
struct ScooterLastSeenStatus: Equatable, Sendable {
    let seenAt: Date
    let updating: Bool

    /// The same with nothing on its way: a paused map asks for nothing.
    var idle: ScooterLastSeenStatus { ScooterLastSeenStatus(seenAt: seenAt, updating: false) }
}

/// An app whose scooters are drawn faded in view, with what is known of them.
struct ScooterFadedApp: Equatable, Sendable {
    let provider: ScooterProvider
    let status: ScooterLastSeenStatus
}

/// The apps a status line says faded scooters are of, and when the oldest of theirs were seen.
struct ScooterLastSeenLine: Equatable, Sendable {
    /// In catalogue order. Only one or two are named.
    let providers: [ScooterProvider]
    let seenAt: Date

    init?(_ apps: [ScooterFadedApp]) {
        guard let oldest = apps.map(\.status.seenAt).min() else { return nil }
        providers = apps.map(\.provider)
        seenAt = oldest
    }

    /// "Ryde updating · faded ones seen at 02:46", or of apps nothing is collecting, "Ryde: faded ones
    /// last seen at 02:46"; with three apps or more, none named. The day of the week when it was not today.
    func text(updating: Bool, now: Date = .now) -> String {
        ScooterDockStatus.seenSentence(seenAt, now: now) { sentence(updating: updating, time: $0) }
    }

    private func sentence(updating: Bool, time: String) -> String {
        let names = providers.map(\.name)
        switch (names.count, updating) {
        case (1, true):
            return String(format: String(localized: "%1$@ updating · faded ones seen at %2$@"), names[0], time)
        case (2, true):
            return String(
                format: String(localized: "%1$@ and %2$@ updating · faded ones seen at %3$@"), names[0], names[1], time
            )
        case (_, true):
            return String(format: String(localized: "Updating · faded ones seen at %@"), time)
        case (1, false):
            return String(format: String(localized: "%1$@: faded ones last seen at %2$@"), names[0], time)
        case (2, false):
            return String(
                format: String(localized: "%1$@ and %2$@: faded ones last seen at %3$@"), names[0], names[1], time
            )
        case (_, false):
            return String(format: String(localized: "Faded ones last seen at %@"), time)
        }
    }
}

/// What a faded scooter says when it is tapped: whose it is and when it was seen, then that it may have
/// moved since, and that new positions are on their way while they are. VoiceOver reads it at its dot.
struct ScooterLastSeenTip: Equatable, Sendable {
    let title: String
    let body: String

    init(provider: ScooterProvider, status: ScooterLastSeenStatus, now: Date = .now) {
        title = ScooterDockStatus.seenSentence(status.seenAt, now: now) { time in
            String(format: String(localized: "%1$@ · last seen %2$@"), provider.name, time)
        }
        body = status.updating
            ? String(localized: "May have moved · new positions on the way")
            : String(localized: "May have moved since")
    }
}

/// Times the server writes: ISO 8601, with or without fractions of a second.
enum ScooterServerTime {
    static func date(_ value: String) -> Date? {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.date(from: value) ?? ISO8601DateFormatter().date(from: value)
    }
}

struct ScooterResponseMetadata: Sendable {
    let partial: Bool
    let stale: Bool
    let failedSources: [String]
    let sources: [String: String]
    let generatedAt: String?
    let truncated: Bool
    let totalVehicles: Int?
    let mode: String?
    let zoom: Int?
    let overview: Bool
    let refreshAfterSeconds: Int?
    /// The server is collecting feeds of this answer again: ask once more after `refreshAfterSeconds`.
    let refreshing: Bool
    /// While refreshing, when to ask again, in milliseconds: 0 while a feed quick to collect
    /// is on its way, which the next request waits for. Nil from a server that does not say.
    let followUpMs: Int?
    /// When the oldest of the last-seen scooters were seen, while there are any.
    let lastSeenAt: String?
    /// While stale, an answer of scooters names each app whose positions shown are being collected again
    /// or could not be renewed, with when the oldest of them were seen: "lime": "2026-11-07T15:44:00Z".
    /// Nil from city totals, a server that does not say and the answer it kept from before.
    let staleProviders: [String: String]?
    /// Of an answer of scooters, stale or not: each app with positions shown, with when the oldest of them were
    /// seen, which moves only when its positions are collected again, unlike generatedAt, the oldest of every
    /// app's. Nil from a server that does not say; an app with nothing shown, or only faded scooters, is left out.
    let shownSince: [String: String]?
    /// The same apps as shownSince, with the newest of each one's reads in view where shownSince has the oldest: once
    /// an app's shownSince is later than an answer's readThrough, every feed of the app in view, as each of Lime's
    /// groups, was read since that answer. Nil from a server that does not say (Desk [373] S-1).
    let readThrough: [String: String]?
    let parkingStatus: String?
    let expiresAt: String?
    let parkingExpiresAt: String?
    /// The feeds in view whose operator says their season is over, as Whoosh
    /// for Astana each winter: "kazakhstan:whoosh_kz_nqz".
    let seasonOver: Set<String>
    /// The providers that rent scooters in the answer's box but that ScootRadar no longer shows there, in catalogue
    /// order, as Ryde in the 64 towns its bridge read until 14 December 2026: the dock lists each greyed out,
    /// without a count, and a tap on it says why. Those this build does not know are left out.
    let unsupported: [ScooterProvider]
    /// The brands known to rent scooters in the answer's box whose scooters ScootRadar doesn't show there yet, by
    /// name and sorted by it (meta.notYet, data/not-yet-providers.json): the dock lists each greyed out after those no
    /// longer shown, without a count, and a tap on it says that their scooters are in their own app. A brand need not
    /// be a provider this build knows, so each is kept, with its name.
    let notYet: [ScooterNotYetBrand]
    /// The providers gone from the town of the answer's box within about a month (meta.departed), then those whose
    /// scooters are away for the season in the town at its centre (meta.onBreak), as the answer lists them: the dock
    /// lists each greyed out after those counted, with 👋 or ☃️ in place of a count, unless it has scooters in view
    /// after all. Those this build does not know are left out (docs/departed-providers.md).
    let away: [ScooterProviderAway]

    init(
        partial: Bool,
        stale: Bool = false,
        failedSources: [String],
        sources: [String: String] = [:],
        generatedAt: String? = nil,
        truncated: Bool = false,
        totalVehicles: Int? = nil,
        mode: String? = nil,
        zoom: Int? = nil,
        overview: Bool = false,
        refreshAfterSeconds: Int? = nil,
        refreshing: Bool = false,
        followUpMs: Int? = nil,
        lastSeenAt: String? = nil,
        staleProviders: [String: String]? = nil,
        shownSince: [String: String]? = nil,
        readThrough: [String: String]? = nil,
        parkingStatus: String? = nil,
        expiresAt: String? = nil,
        parkingExpiresAt: String? = nil,
        seasonOver: Set<String> = [],
        unsupported: [ScooterProvider] = [],
        notYet: [ScooterNotYetBrand] = [],
        away: [ScooterProviderAway] = []
    ) {
        self.partial = partial
        self.stale = stale
        self.failedSources = failedSources
        self.sources = sources
        self.generatedAt = generatedAt
        self.truncated = truncated
        self.totalVehicles = totalVehicles
        self.mode = mode
        self.zoom = zoom
        self.overview = overview
        self.refreshAfterSeconds = refreshAfterSeconds
        self.refreshing = refreshing
        self.followUpMs = followUpMs
        self.lastSeenAt = lastSeenAt
        self.staleProviders = staleProviders
        self.shownSince = shownSince
        self.readThrough = readThrough
        self.parkingStatus = parkingStatus
        self.expiresAt = expiresAt
        self.parkingExpiresAt = parkingExpiresAt
        self.seasonOver = seasonOver
        self.unsupported = unsupported
        self.notYet = notYet
        self.away = away
    }
}

/// A brand known to rent scooters in view whose scooters ScootRadar doesn't show there yet (meta.notYet), as the
/// answer names it: its id is a provider key where ScootRadar shows the brand elsewhere ("lime"), otherwise a slug of
/// its own ("trott"), so it is shown by its name, which this build need not know.
struct ScooterNotYetBrand: Identifiable, Hashable, Sendable {
    let id: String
    let name: String

    /// The provider of the same id, where ScootRadar shows the brand elsewhere.
    var provider: ScooterProvider? { ScooterProvider(rawValue: id) }

    /// The initials in its tile in the Filters: the provider's where this build knows it, or else the name's first
    /// letter, as "T" for Trott'.
    var shortName: String {
        if let provider { return provider.shortName }
        return name.first { $0.isLetter || $0.isNumber }.map { String($0).uppercased() } ?? "?"
    }

    /// "Trott': not on ScootRadar yet", the accessibility label of its chip and of its row in the Filters.
    var accessibilityLabel: String {
        String(format: String(localized: "%@: not on ScootRadar yet"), name)
    }

    /// The brands of the answer, in the server's order, by name: one each, and none without a name.
    static func sorted(_ brands: [ScooterNotYetBrand]) -> [ScooterNotYetBrand] {
        var seen = Set<String>()
        return brands
            .filter { !$0.id.isEmpty && !$0.name.trimmingCharacters(in: .whitespaces).isEmpty && seen.insert($0.id).inserted }
            .sorted { $0.name.compare($1.name, locale: Locale(identifier: "en")) == .orderedAscending }
    }
}

/// A provider of the view that has none there for a reason the rider can be told (docs/departed-providers.md): it left
/// the town within about a month (meta.departed), as Bird left Zürich on 7 December 2026, or its scooters are away for
/// the season there (meta.onBreak), as Bird's in Bloomington until 15 March. Rather than with none, the dock lists it
/// greyed after those counted, with a waving hand or a snowman in place of a count, never a filter nor selected, and a
/// tap says the day it left, or when its scooters are back; the Filters list it greyed, "Left this area" or "On a
/// seasonal break".
struct ScooterProviderAway: Identifiable, Hashable, Sendable {
    enum Reason: Hashable, Sendable {
        /// Gone from the town since that day, "2026-12-07"; or, `bikesStay`, its scooters alone, where it still rents
        /// bikes there, as Dott in Bruxelles.
        case departed(left: String, bikesStay: Bool = false)
        /// On a seasonal break: back on that day, "2027-03-15", where it is known; else, `untilClear`, once the
        /// streets are clear of snow and ice, or whenever the operator says.
        case onBreak(back: String?, untilClear: Bool)
    }

    let provider: ScooterProvider
    /// The town, as the answer names it: "Zürich", "Bloomington, IN".
    let city: String
    let reason: Reason

    var id: String { provider.id }

    /// Gone from the town, rather than on a break there.
    var hasDeparted: Bool {
        if case .departed = reason { return true }
        return false
    }

    /// Its scooters gone from the town, where it still rents bikes: it has not left.
    var bikesStay: Bool {
        if case .departed(_, bikesStay: true) = reason { return true }
        return false
    }

    /// A waving hand for a provider gone from here, a snowman for one on a break: in place of a count.
    var emoji: String { hasDeparted ? "👋" : "☃️" }

    /// "Bird: left this area", "Dott: no longer rents scooters here", "Spin: on a seasonal break": what VoiceOver
    /// reads its chip and its Filters row by.
    var accessibilityLabel: String {
        if bikesStay { return String(format: String(localized: "%@: no longer rents scooters here"), provider.name) }
        return hasDeparted
            ? String(format: String(localized: "%@: left this area"), provider.name)
            : String(format: String(localized: "%@: on a seasonal break"), provider.name)
    }

    /// Under its name in the Filters: "Left this area", "No longer rents scooters here", "On a seasonal break".
    var note: String {
        if bikesStay { return String(localized: "No longer rents scooters here") }
        return hasDeparted ? String(localized: "Left this area") : String(localized: "On a seasonal break")
    }

    /// The use counter of its chip shown: `departed_view` or `on_break_view` (docs/analytics.md, "Feature use").
    var viewEvent: String { hasDeparted ? "departed_view" : "on_break_view" }

    /// The use counter of a tap on its chip: `departed_open` or `on_break_open`.
    var openEvent: String { hasDeparted ? "departed_open" : "on_break_open" }

    /// The providers of the answer gone from its town, then those on a break there, each in the answer's order, which
    /// is the catalogue's: each once, gone before on a break, and none this build does not know (providersAway on
    /// the website).
    static func listed(
        departed: [ScooterDepartedProviderPayload],
        onBreak: [ScooterProviderBreakPayload]
    ) -> [ScooterProviderAway] {
        var listed = Set<ScooterProvider>()
        var away: [ScooterProviderAway] = []
        for entry in departed {
            guard let provider = ScooterProvider(rawValue: entry.provider), listed.insert(provider).inserted else { continue }
            away.append(ScooterProviderAway(provider: provider, city: entry.city, reason: .departed(
                left: entry.left, bikesStay: entry.bikesStay == true
            )))
        }
        for entry in onBreak {
            guard let provider = ScooterProvider(rawValue: entry.provider), listed.insert(provider).inserted else { continue }
            away.append(ScooterProviderAway(
                provider: provider,
                city: entry.city,
                reason: .onBreak(back: entry.back, untilClear: entry.untilClear == true)
            ))
        }
        return away
    }
}

extension ScooterVehiclePayload {
    var model: Scooter {
        Scooter(
            provider: provider,
            latitude: latitude,
            longitude: longitude,
            battery: battery,
            rangeMeters: rangeMeters,
            vehicleID: vehicleID,
            deepLink: deepLink,
            rentalURIs: rentalURIs.map {
                ScooterRentalURIs(ios: $0.ios, android: $0.android, web: $0.web)
            },
            distanceMeters: distanceMeters,
            pricing: pricing.flatMap { payload in
                let currency = payload.currency.uppercased()
                guard currency.utf8.count == 3,
                      currency.utf8.allSatisfy({ $0 >= 65 && $0 <= 90 }),
                      payload.unlockFeeMinorUnits >= 0,
                      payload.minuteFeeMinorUnits >= 0 else { return nil }
                return ScooterRidePricing(
                    currency: currency,
                    unlockFeeMinorUnits: payload.unlockFeeMinorUnits,
                    minuteFeeMinorUnits: payload.minuteFeeMinorUnits,
                    minuteFeeFrom: payload.minuteFeeFrom == true,
                    plusTax: payload.plusTax == true,
                    listedOn: payload.listedOn.flatMap { $0.wholeMatch(of: /\d{4}-\d{2}-\d{2}/) == nil ? nil : $0 }
                )
            },
            kind: ScooterVehicleKind(vehicleType: vehicleType),
            isCargo: cargo == true,
            stationID: stationID
        )
    }
}

extension ScooterClusterPayload {
    var model: ScooterCluster {
        ScooterCluster(
            id: id,
            latitude: latitude,
            longitude: longitude,
            count: count,
            providers: providers,
            city: city,
            bikeProviders: bikeProviders
        )
    }
}

extension ScooterResponseMetadataPayload {
    var model: ScooterResponseMetadata {
        ScooterResponseMetadata(
            partial: partial,
            stale: stale,
            failedSources: failedSources,
            sources: sources.mapValues(\.rawValue),
            generatedAt: generatedAt,
            truncated: truncated,
            totalVehicles: totalVehicles,
            mode: mode.rawValue,
            zoom: zoom,
            overview: overview ?? false,
            refreshAfterSeconds: refreshAfterSeconds,
            refreshing: refreshing ?? false,
            followUpMs: followUpMs,
            lastSeenAt: lastSeenAt,
            staleProviders: staleProviders,
            shownSince: shownSince,
            readThrough: readThrough,
            parkingStatus: parkingStatus?.rawValue,
            expiresAt: expiresAt,
            parkingExpiresAt: parkingExpiresAt,
            seasonOver: Set(seasonOver ?? []),
            unsupported: Self.knownProviders(unsupported),
            notYet: ScooterNotYetBrand.sorted((notYet ?? []).map { ScooterNotYetBrand(id: $0.id, name: $0.name) }),
            away: ScooterProviderAway.listed(departed: departed ?? [], onBreak: onBreak ?? [])
        )
    }

    /// The providers of `keys` this build knows, in catalogue order.
    private static func knownProviders(_ keys: [String]?) -> [ScooterProvider] {
        let named = Set((keys ?? []).compactMap(ScooterProvider.init(rawValue:)))
        return ScooterProvider.allCases.filter(named.contains)
    }
}

extension ScooterAPIResponsePayload {
    var model: ScooterResponse {
        ScooterResponse(
            vehicles: vehicles.map(\.model),
            clusters: clusters.map(\.model),
            lastSeenVehicles: (lastSeen?.vehicles ?? []).map(\.model),
            lastSeenClusters: (lastSeen?.clusters ?? []).map(\.model),
            lastSeenProviders: lastSeen?.providers?.compactMapValues { payload in
                ScooterServerTime.date(payload.seenAt).map { ScooterLastSeenStatus(seenAt: $0, updating: payload.updating) }
            },
            providers: providers,
            batteryRanges: (batteryRanges ?? [:]).filter { $0.value > 0 },
            meta: meta.model,
            parking: (parking ?? []).map { ScooterParking(id: $0.id, provider: $0.provider,
                name: $0.name, latitude: $0.lat, longitude: $0.lng, mandatory: $0.mandatory) },
            stations: (stations ?? []).map(\.model)
        )
    }
}

/// Light by day and dark by night, whichever of the two the iPhone is in,
/// light, or dark.
enum ScooterAppearance: String, CaseIterable, Identifiable, Sendable {
    /// Automatic: dark from half an hour after sunset to half an hour before
    /// sunrise (ScooterDaylight).
    case sun
    /// Saved as "automatic", its name while it was the only automatic one.
    case system = "automatic"
    case light
    case dark

    var id: String { rawValue }

    var label: String {
        switch self {
        case .sun: String(localized: "Automatic")
        case .system: String(localized: "System")
        case .light: String(localized: "Light")
        case .dark: String(localized: "Dark")
        }
    }

    /// What VoiceOver reads for its tile: the whole word for "Auto", which also means a car in German, Dutch,
    /// Norwegian and Italian.
    var spokenLabel: String {
        self == .sun ? String(localized: "Automatic (read aloud)") : label
    }

    /// Unspecified leaves the choice to the iPhone.
    func interfaceStyle(at date: Date, in place: GeoPoint) -> UIUserInterfaceStyle {
        switch self {
        case .sun: ScooterDaylight.isDark(at: date, in: place) ? .dark : .light
        case .system: .unspecified
        case .light: .light
        case .dark: .dark
        }
    }
}

enum AppleMapStyle: String, CaseIterable, Identifiable, Sendable {
    case standard
    case quiet
    case satellite

    var id: String { rawValue }

    var label: String {
        switch self {
        case .standard: String(localized: "Standard")
        case .quiet: String(localized: "Quiet")
        case .satellite: String(localized: "Satellite")
        }
    }

    /// The ground under the dots. Quiet is flat and muted, without points of
    /// interest or traffic, so nothing on it competes with the scooters.
    var configuration: MKMapConfiguration {
        switch self {
        case .standard:
            let configuration = MKStandardMapConfiguration(elevationStyle: .flat, emphasisStyle: .default)
            configuration.pointOfInterestFilter = Self.landmarks
            return configuration
        case .quiet:
            let configuration = MKStandardMapConfiguration(elevationStyle: .flat, emphasisStyle: .muted)
            configuration.pointOfInterestFilter = .excludingAll
            configuration.showsTraffic = false
            return configuration
        case .satellite:
            let configuration = MKHybridMapConfiguration(elevationStyle: .flat)
            configuration.pointOfInterestFilter = Self.landmarks
            return configuration
        }
    }

    private static var landmarks: MKPointOfInterestFilter {
        MKPointOfInterestFilter(including: [.publicTransport, .landmark])
    }
}

struct GeoPoint: Equatable, Sendable {
    let latitude: Double
    let longitude: Double

    init(latitude: Double, longitude: Double) {
        self.latitude = latitude
        self.longitude = longitude
    }

    init(_ coordinate: CLLocationCoordinate2D) {
        self.init(latitude: coordinate.latitude, longitude: coordinate.longitude)
    }

    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }
}

/// A box of the map, like `MapBounds` in src/lib/types.ts. A west greater than
/// the east crosses the 180° line, as in GeoJSON: the box runs from its west to
/// 180° and on from -180° to its east, as a view of New Zealand and the Chatham
/// Islands does. A box from -180 to 180 goes all the way round.
struct GeoBounds: Hashable, Sendable {
    let south: Double
    let west: Double
    let north: Double
    let east: Double

    /// The region MapKit shows. Its centre is between -180° and 180° and its
    /// edges may run past them: such a view crosses the line, and one wider
    /// than the world is all of it.
    init(region: MKCoordinateRegion) {
        let halfLatitude = region.span.latitudeDelta / 2
        let halfLongitude = region.span.longitudeDelta / 2
        south = max(-90, region.center.latitude - halfLatitude)
        north = min(90, region.center.latitude + halfLatitude)
        let longitudes = Self.longitudes(
            west: region.center.longitude - halfLongitude,
            east: region.center.longitude + halfLongitude
        )
        west = longitudes.west
        east = longitudes.east
    }

    init(south: Double, west: Double, north: Double, east: Double) {
        self.south = south
        self.west = west
        self.north = north
        self.east = east
    }

    /// Longitudes that run from west to east past ±180°, brought back between them.
    private static func longitudes(west: Double, east: Double) -> (west: Double, east: Double) {
        if east - west >= 360 { return (-180, 180) }
        var wrappedWest = wrapped(west)
        var wrappedEast = wrapped(east)
        // An edge on the line itself is on the side of the rest of the box.
        if wrappedWest == 180 && wrappedEast < 180 { wrappedWest = -180 }
        if wrappedEast == -180 && wrappedWest > -180 { wrappedEast = 180 }
        return (wrappedWest, wrappedEast)
    }

    /// The longitude in -180...180; one already there is kept as it is, 180 included.
    static func wrapped(_ longitude: Double) -> Double {
        if longitude >= -180 && longitude <= 180 { return longitude }
        let turned = (longitude + 180).truncatingRemainder(dividingBy: 360)
        return (turned < 0 ? turned + 360 : turned) - 180
    }

    /// Whether the box runs across the 180° line.
    var crossesDateLine: Bool { west > east }

    /// How many degrees of longitude the box spans, 360 at most.
    var longitudeSpan: Double { crossesDateLine ? east - west + 360 : east - west }

    /// The box's longitudes as one or two ranges that keep to -180...180.
    private var longitudeRanges: [ClosedRange<Double>] {
        crossesDateLine ? [min(west, 180)...180, -180...max(east, -180)] : [west...east]
    }

    func intersects(_ other: GeoBounds) -> Bool {
        guard south <= other.north && north >= other.south else { return false }
        // Both cross the line, so both hold it.
        if crossesDateLine && other.crossesDateLine { return true }
        return longitudeRanges.contains { range in other.longitudeRanges.contains { range.overlaps($0) } }
    }

    func contains(_ other: GeoBounds) -> Bool {
        guard other.south >= south && other.north <= north else { return false }
        if longitudeSpan >= 360 { return true }
        // Within one of this box's ranges: across the line only if this box crosses it too.
        if other.crossesDateLine {
            return crossesDateLine && other.west >= west && other.east <= east
        }
        return longitudeRanges.contains { $0.contains(other.west) && $0.contains(other.east) }
    }

    func contains(latitude: Double, longitude: Double) -> Bool {
        guard latitude >= south && latitude <= north else { return false }
        return crossesDateLine
            ? longitude >= west || longitude <= east
            : longitude >= west && longitude <= east
    }

    func contains(_ point: GeoPoint) -> Bool {
        contains(latitude: point.latitude, longitude: point.longitude)
    }

    /// The middle of the box, on the right side of the 180° line.
    var center: GeoPoint {
        GeoPoint(
            latitude: (south + north) / 2,
            longitude: crossesDateLine ? Self.wrapped(west + longitudeSpan / 2) : (west + east) / 2
        )
    }

    /// Larger by the ratio of its size on each side; one that would go round the world is all of it.
    func expanded(by ratio: Double) -> GeoBounds {
        let latitudePadding = (north - south) * ratio
        let longitudePadding = longitudeSpan * ratio
        let round = longitudeSpan + 2 * longitudePadding >= 360
        return GeoBounds(
            south: max(-90, south - latitudePadding),
            west: round ? -180 : Self.wrapped(west - longitudePadding),
            north: min(90, north + latitudePadding),
            east: round ? 180 : Self.wrapped(east + longitudePadding)
        )
    }
}

/// A city's ban on renting shared scooters at night, like src/lib/rentalCurfews.ts.
/// Some operators still list their scooters as available then, so the dock and
/// the card say why they can't be rented. `all` is generated from
/// data/rental-curfews.json.
struct RentalCurfew: Sendable {
    /// One window of the ban. A night belongs to the evening it starts on: a
    /// window that starts before noon is the early hours after that evening.
    struct Night: Sendable {
        /// Calendar weekdays of those evenings, 1 for Sunday; every evening when nil.
        let evenings: Set<Int>?
        /// Local minutes since midnight; a window past midnight starts after it ends.
        let fromMinute: Int
        let untilMinute: Int
        /// The holiday evenings it starts on besides: "12-24", or days from Easter
        /// Sunday, "easter-4" the Wednesday before Maundy Thursday, or from
        /// Finland's Midsummer Eve, "midsummerEve-1" (`holidayEvening`).
        var dates: [String] = []

        /// Whether it holds at that wall-clock time, on that weekday and date (`RentalCurfew.day`).
        func holds(atMinute local: Int, weekday: Int, date: Int) -> Bool {
            // Whether the night started the evening before.
            let before: Bool
            if fromMinute > untilMinute {
                guard local >= fromMinute || local < untilMinute else { return false }
                before = local < fromMinute
            } else {
                guard local >= fromMinute, local < untilMinute else { return false }
                before = fromMinute < 12 * 60
            }
            guard let evenings else { return true }
            if evenings.contains(((before ? weekday - 1 : weekday) + 6) % 7 + 1) { return true }
            guard !dates.isEmpty else { return false }
            let evening = before ? date - 1 : date
            let year = RentalCurfew.year(of: evening)
            return dates.contains { RentalCurfew.holidayEvening($0, year: year) == evening }
        }
    }

    let city: String
    let timeZone: String
    let nights: [Night]
    /// The municipality's boundary, one ring a piece.
    let areas: [[GeoPoint]]

    struct Active: Equatable, Hashable, Sendable {
        let city: String
        /// When renting is allowed again.
        let until: Date
        /// The city's time zone, whose clock that time is told by.
        let timeZone: TimeZone
    }

    /// The ban in force at that point and instant, if any.
    static func active(at point: GeoPoint, on date: Date, among curfews: [RentalCurfew] = all) -> Active? {
        for curfew in curfews where curfew.contains(point) {
            guard let zone = TimeZone(identifier: curfew.timeZone) else { continue }
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = zone
            let clock = calendar.dateComponents([.year, .month, .day, .weekday, .hour, .minute], from: date)
            let local = (clock.hour ?? 0) * 60 + (clock.minute ?? 0)
            let today = day(year: clock.year ?? 1970, month: clock.month ?? 1, day: clock.day ?? 1)
            // The calendar finds the end across a change of the clocks.
            guard let night = curfew.nights.first(where: { $0.holds(atMinute: local, weekday: clock.weekday ?? 1, date: today) }),
                  let until = calendar.nextDate(
                    after: date,
                    matching: DateComponents(hour: night.untilMinute / 60, minute: night.untilMinute % 60, second: 0),
                    matchingPolicy: .nextTime
                  ) else { continue }
            return Active(city: curfew.city, until: until, timeZone: zone)
        }
        return nil
    }

    private static let utc: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        return calendar
    }()

    /// A date of the calendar as its days since 1 January 1970, as on the web.
    static func day(year: Int, month: Int, day: Int) -> Int {
        let date = utc.date(from: DateComponents(year: year, month: month, day: day)) ?? .distantPast
        return Int((date.timeIntervalSince1970 / 86_400).rounded(.down))
    }

    private static func year(of day: Int) -> Int {
        utc.component(.year, from: Date(timeIntervalSince1970: Double(day) * 86_400))
    }

    /// The evening a night's holiday date names in that year, in days since 1 January
    /// 1970: "12-24", "easter-4", "midsummerEve-1"; nil for a date it can't read. As
    /// holidayEvening on the web.
    static func holidayEvening(_ date: String, year: Int) -> Int? {
        for (name, base) in [("easter", easterSunday), ("midsummerEve", midsummerEve)] where date.hasPrefix(name) {
            let offset = date.dropFirst(name.count)
            return offset.isEmpty ? base(year) : Int(offset).map { base(year) + $0 }
        }
        let parts = date.split(separator: "-").compactMap { Int($0) }
        return parts.count == 2 ? day(year: year, month: parts[0], day: parts[1]) : nil
    }

    /// Easter Sunday of the year (the Gregorian computus), as easterSunday on the web.
    static func easterSunday(_ year: Int) -> Int {
        let golden = year % 19
        let century = year / 100
        let epact = (19 * golden + century - century / 4 - (century - (century + 8) / 25 + 1) / 3 + 15) % 30
        let weekday = (32 + 2 * (century % 4) + 2 * (year % 100 / 4) - epact - year % 4) % 7
        let correction = (golden + 11 * epact + 22 * weekday) / 451
        let march = epact + weekday - 7 * correction + 114
        return day(year: year, month: march / 31, day: march % 31 + 1)
    }

    /// Finland's Midsummer Eve, the Friday from 19 to 25 June.
    private static func midsummerEve(_ year: Int) -> Int {
        let first = day(year: year, month: 6, day: 19)
        // 1 January 1970 was a Thursday, 3 counting from Monday; Friday is 4.
        return first + (4 - (first + 3) % 7 + 7) % 7
    }

    /// Ray casting, as polygonContainsPoint on the web.
    func contains(_ point: GeoPoint) -> Bool {
        areas.contains { area in
            var inside = false
            var previous = area.count - 1
            for index in area.indices {
                let a = area[index], b = area[previous]
                if (a.latitude > point.latitude) != (b.latitude > point.latitude),
                   point.longitude < (b.longitude - a.longitude) * (point.latitude - a.latitude) / (b.latitude - a.latitude) + a.longitude {
                    inside.toggle()
                }
                previous = index
            }
            return inside
        }
    }
}

/// The part of the year a city has no scooters, as Montréal each winter, like
/// src/lib/seasonalPauses.ts. Its operators may list nothing or stop answering
/// then, so the dock says when the scooters are back. ScooterCity.pauses is
/// generated from the catalogs' `seasonal` windows. Some operators say
/// themselves that a town's season is over, as Whoosh for Astana: the answers
/// name those feeds (`seasonOver`), and the town is off season once every feed
/// of ScooterCity.feeds is closed or in its pause.
struct ScooterSeasonalPause: Equatable, Sendable {
    /// Local "MM-DD": the first day without scooters.
    let from: String
    /// Local "MM-DD": the first day they are back; or, on no set day, "clear",
    /// once the streets are clear of snow and ice, as in Skien, or "spring", as
    /// in Kos and other seaside towns.
    let until: String
    /// The IANA time zone the dates are in.
    let timeZone: String

    /// The first day a pause until the streets are clear, or until spring, no
    /// longer holds, like CLEAR_BY on the web: 1 May, when Tromsø, the northernmost town covered,
    /// starts its season. The dock shows such a pause only while no scooter is
    /// in view, so it gives way as soon as the operator brings them back.
    static let clearBy = "05-01"

    /// When the scooters come back.
    enum Return: Equatable, Hashable, Sendable {
        /// In that month, 1 for January.
        case month(Int)
        /// Once the streets are clear, on no set day, after a pause from that local "MM-DD".
        case clear(from: String)
        /// In spring, on no set day.
        case spring
        /// When its operators open its season again: they have closed it, and set no day.
        case seasonOver
    }

    struct Active: Equatable, Hashable, Sendable {
        let city: String
        let back: Return
        /// The box of a city that has scooters now holds the point too, as Oslo's does in Lørenskog.
        var besideOpen = false
        /// It is the town's bikes that are away (activeForBikes), as Vilnius's Cyclocity until April.
        var bikes = false

        /// Whether it gives way once scooters are in view: one with no end to wait for, whose operator may bring them
        /// back any day, and one beside a town that has scooters, whose they may be.
        var givesWayToScooters: Bool {
            if besideOpen { return true }
            if case .month = back { return false }
            return true
        }
    }

    /// Whether it ends on no set day.
    private var openEnded: Bool { until == "clear" || until == "spring" }

    /// The local date in the pause's zone, "MM-DD".
    private func localDate(_ date: Date) -> String? {
        guard let zone = TimeZone(identifier: timeZone) else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let day = calendar.dateComponents([.month, .day], from: date)
        guard let month = day.month, let dayOfMonth = day.day else { return nil }
        return String(format: "%02d-%02d", month, dayOfMonth)
    }

    /// Whether it holds on that date. A window from "11-16" until "04-15" spans
    /// the new year; one until the streets are clear, or until spring, holds
    /// until `clearBy`.
    func holds(on date: Date) -> Bool {
        guard let today = localDate(date) else { return false }
        let until = openEnded ? Self.clearBy : until
        return from < until ? today >= from && today < until : today >= from || today < until
    }

    private static let daysBeforeMonth = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]

    private static func dayOfYear(_ date: String) -> Int {
        let month = Int(date.prefix(2)) ?? 1
        return daysBeforeMonth[min(max(month - 1, 0), 11)] + (Int(date.suffix(2)) ?? 1)
    }

    /// Days from that date to the first day back.
    private func daysLeft(on date: Date) -> Int {
        guard let today = localDate(date) else { return 365 }
        return (Self.dayOfYear(until) - Self.dayOfYear(today) + 365) % 365
    }

    /// Days from the first day without scooters to that date.
    private func daysAway(on date: Date) -> Int {
        guard let today = localDate(date) else { return 365 }
        return (Self.dayOfYear(today) - Self.dayOfYear(from) + 365) % 365
    }

    /// When the scooters come back when every one of the pauses holds: the
    /// soonest of their ends. One until the streets are clear may end any day,
    /// so the answer is then the day the last of the operators took its
    /// scooters in. One until spring is told only where no other has more to say.
    /// Nil when one does not hold, or there are none.
    static func back(_ pauses: [ScooterSeasonalPause], on date: Date) -> Return? {
        guard !pauses.isEmpty, pauses.allSatisfy({ $0.holds(on: date) }) else { return nil }
        if pauses.contains(where: { $0.until == "clear" }),
           let last = pauses.min(by: { $0.daysAway(on: date) < $1.daysAway(on: date) }) { return .clear(from: last.from) }
        let dated = pauses.filter { !$0.openEnded }
        if dated.isEmpty { return .spring }
        guard let soonest = dated.min(by: { $0.daysLeft(on: date) < $1.daysLeft(on: date) }),
              let month = Int(soonest.until.prefix(2)) else { return nil }
        return .month(month)
    }

    /// The city at that point, when its scooters are away for the season: of the cities whose bounds hold the point, the
    /// one whose centre is nearest, as the breaks of the answer are. Judged by every one of them, Lørenskog's season was
    /// not told in its centre, which Oslo's bounds hold too, and Ajax was told Pickering's. Nil outside every city, where
    /// that one has scooters now, and in Switzerland, whose towns have no pauses (activeSeasonalPause on the web).
    /// `seasonOver` holds the feeds whose operator says their season is over.
    static func active(
        at point: GeoPoint,
        on date: Date,
        among cities: [ScooterCity] = ScooterCityCatalog.cities,
        seasonOver: Set<String> = []
    ) -> Active? {
        let around = cities.filter { $0.bounds.contains(point) }
        guard !around.contains(where: { $0.countryCode == "CH" }),
              let nearest = around.min(by: { $0.center.distance(to: point) < $1.center.distance(to: point) })
        else { return nil }
        func season(of city: ScooterCity) -> Return? {
            Self.back(city.pauses, on: date) ?? (closedForSeason(city, on: date, seasonOver: seasonOver) ? .seasonOver : nil)
        }
        guard let itsReturn = season(of: nearest) else { return nil }
        return Active(city: nearest.name, back: itsReturn, besideOpen: around.contains { $0.id != nearest.id && season(of: $0) == nil })
    }

    /// The town at that point whose every bike share is closed for the season, and when its bikes come back: Trondheim
    /// Bysykkel, away from 1 December 2026 until spring, and Vilnius's Cyclocity, until April. Nil while an app that rents
    /// bikes beside its scooters there, the town's `feeds`, is not in a pause of its own (activeBikePause on the web).
    static func activeForBikes(
        at point: GeoPoint,
        on date: Date,
        among towns: [ScooterCity] = ScooterCityCatalog.bikeSeasons
    ) -> Active? {
        let around = towns.filter { $0.bounds.contains(point) }
        guard let nearest = around.min(by: { $0.center.distance(to: point) < $1.center.distance(to: point) }),
              let itsReturn = Self.back(nearest.pauses, on: date),
              around.allSatisfy({ town in
                  Self.back(town.pauses, on: date) != nil && town.feeds.allSatisfy { $0.pause?.holds(on: date) == true }
              })
        else { return nil }
        return Active(city: nearest.name, back: itsReturn, bikes: true)
    }

    /// Whether the city's operators have all closed its season, or are in their
    /// own pause, and one at least has closed it: Almaty is not, while Jet runs
    /// there besides Whoosh.
    private static func closedForSeason(_ city: ScooterCity, on date: Date, seasonOver: Set<String>) -> Bool {
        city.feeds.contains { seasonOver.contains($0.id) }
            && city.feeds.allSatisfy { seasonOver.contains($0.id) || $0.pause?.holds(on: date) == true }
    }

    /// The month's name in the app's language, as it stands in a sentence: "April", "avril".
    static func monthName(_ month: Int, locale: Locale = ScooterLanguage.current.locale) -> String {
        let formatter = DateFormatter()
        formatter.locale = locale
        let names = formatter.standaloneMonthSymbols ?? []
        return names.indices.contains(month - 1) ? names[month - 1] : String(month)
    }

    /// A local "MM-DD" in the app's language and the iPhone's region, as it
    /// stands in a sentence: "15 December", "December 15" in the US, "15. Dezember".
    static func dayName(_ date: String, locale: Locale = ScooterLanguage.current.locale) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC") ?? .current
        guard let month = Int(date.prefix(2)), let day = Int(date.suffix(2)),
              let instant = calendar.date(from: DateComponents(year: 2001, month: month, day: day)) else { return date }
        let formatter = DateFormatter()
        formatter.calendar = calendar
        formatter.timeZone = calendar.timeZone
        formatter.locale = locale
        formatter.setLocalizedDateFormatFromTemplate("dMMMM")
        let written = formatter.string(from: instant)
        // French writes the first of a month "1er décembre", which the formatter gives as "1 décembre".
        guard locale.language.languageCode == .french, written.hasPrefix("1"), written.dropFirst().first?.isWhitespace == true
        else { return written }
        return "1er" + written.dropFirst()
    }
}

struct MapFocusRequest: Equatable, Sendable {
    let point: GeoPoint
    let token: Int
    let latitudinalMeters: CLLocationDistance
    let longitudinalMeters: CLLocationDistance

    init(
        point: GeoPoint,
        token: Int,
        latitudinalMeters: CLLocationDistance = 850,
        longitudinalMeters: CLLocationDistance = 850
    ) {
        self.point = point
        self.token = token
        self.latitudinalMeters = latitudinalMeters
        self.longitudinalMeters = longitudinalMeters
    }
}

/// A step closer in, or further out, asked of the map from the keyboard.
/// The map takes each token once.
struct MapZoomRequest: Equatable, Sendable {
    /// In when positive, out when negative.
    let steps: Int
    let token: Int
}

extension MapFocusRequest {
    /// The span the map zooms to when a city total is tapped: 0.08° by 0.12°.
    static func city(_ point: GeoPoint, token: Int) -> MapFocusRequest {
        let metersPerDegree = 111_320.0
        return MapFocusRequest(
            point: point,
            token: token,
            latitudinalMeters: 0.08 * metersPerDegree,
            longitudinalMeters: 0.12 * metersPerDegree * cos(point.latitude * .pi / 180)
        )
    }
}

struct MapDestination: Equatable, Identifiable, Sendable {
    enum Kind: Equatable, Sendable {
        case address
        /// A covered city: the map shows the whole city rather than one street.
        case city
    }

    let title: String
    /// The second line of the recent place; may be empty.
    let subtitle: String
    let point: GeoPoint
    let kind: Kind
    /// False when no operator serves the place: nothing may promise scooters there. True in a town of bikes
    /// alone too, as Paris, whose dock offers its bikes while scooters are chosen, as on the website.
    let isCovered: Bool

    init(
        title: String,
        subtitle: String = "",
        point: GeoPoint,
        kind: Kind = .address,
        isCovered: Bool? = nil
    ) {
        self.title = title
        self.subtitle = subtitle
        self.point = point
        self.kind = kind
        // Without the search's own answer the bundled service areas decide, those of bikes alone too.
        self.isCovered = isCovered ?? ScooterCityCatalog.contains(point, bikes: true)
    }

    var id: String { "\(title)|\(point.latitude)|\(point.longitude)" }
}

/// The last place chosen in the search, kept in a small file of the app's Application Support until
/// another place is chosen or the rider forgets it, so that the search can offer it again after a
/// launch. The file is left out of the device's backups: the place stays on this device, as the
/// privacy notice says. UserDefaults would go into iCloud and computer backups.
struct RecentPlaceStore: Sendable {
    let directory: URL
    /// The build of the app that keeps the place, written beside it: the build that kept it reads whether it had data
    /// as it saved it; another reads "has data" as saved and works "no data" out again from its own service areas.
    let build: String

    /// The app's own build number, which scripts/upload-ios-app.sh makes the commit count, so that each upload has its
    /// own, where several share a version.
    static let appBuild = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? ""

    init(directory: URL, build: String = Self.appBuild) {
        self.directory = directory
        self.build = build
    }

    /// Library/Application Support/recent-place-v1.json.
    static let standard: RecentPlaceStore? = FileManager.default
        .urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        .map { RecentPlaceStore(directory: $0) }

    var file: URL { directory.appending(path: "recent-place-v1.json") }

    /// What the file holds: the place's lines, its point, whether it is a city and whether it had data.
    private struct Saved: Codable {
        let title: String
        let subtitle: String
        let latitude: Double
        let longitude: Double
        /// "address" or "city".
        let kind: String
        /// Whether it had data when it was chosen, as the search said from that day's service areas. "Has data"
        /// stands, whichever build reads it: a town whose feed is newer than the build's bundled areas has data at the
        /// next launch too, where it read "No data" (Desk [372] S-b, and [373] S-5 for any build). "No data" stands
        /// for the build that saved it; another works it out again, as for a place the search answers without it,
        /// since a feed may have been added there since: Manama, kept as "No data" before Hopp's feed of 4 November
        /// 2026, has data.
        let isCovered: Bool
        /// The build that saved it; none in a file an earlier version kept, whose "No data" every build works out
        /// again.
        let build: String?
    }

    /// The place saved, or nil when there is none. A file that does not hold one is deleted.
    func load() -> MapDestination? {
        guard let data = try? Data(contentsOf: file) else { return nil }
        guard let place = place(from: data) else {
            try? FileManager.default.removeItem(at: file)
            return nil
        }
        return place
    }

    private func place(from data: Data) -> MapDestination? {
        guard let saved = try? JSONDecoder().decode(Saved.self, from: data),
              !saved.title.isEmpty,
              (-90...90).contains(saved.latitude),
              (-180...180).contains(saved.longitude) else { return nil }
        let kind: MapDestination.Kind
        switch saved.kind {
        case "address": kind = .address
        case "city": kind = .city
        default: return nil
        }
        return MapDestination(
            title: saved.title,
            subtitle: saved.subtitle,
            point: GeoPoint(latitude: saved.latitude, longitude: saved.longitude),
            kind: kind,
            isCovered: (saved.isCovered || saved.build == build) ? saved.isCovered : nil
        )
    }

    /// Writes the place over the one saved before, or deletes the file for nil.
    func save(_ place: MapDestination?) {
        guard let place else {
            try? FileManager.default.removeItem(at: file)
            return
        }
        let saved = Saved(
            title: place.title,
            subtitle: place.subtitle,
            latitude: place.point.latitude,
            longitude: place.point.longitude,
            kind: place.kind == .city ? "city" : "address",
            isCovered: place.isCovered,
            build: build
        )
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try JSONEncoder().encode(saved).write(to: file, options: .atomic)
            // An atomic write puts a new file in place, so each one is excluded again.
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            var written = file
            try written.setResourceValues(values)
        } catch {
            // A place that could not be kept, or kept outside backups, is not kept at all.
            try? FileManager.default.removeItem(at: file)
        }
    }
}

extension ScooterCityCatalog {
    /// The city whose centre the point is, a town of bikes alone too. The address search answers a typed
    /// city name with that centre; addresses, stations and places lie elsewhere.
    static func city(centredAt point: GeoPoint) -> ScooterCity? {
        let centred = { (city: ScooterCity) in
            abs(city.center.latitude - point.latitude) < 0.000_001 &&
                abs(city.center.longitude - point.longitude) < 0.000_001
        }
        return cities.first(where: centred) ?? bikeCities.first(where: centred)
    }
}

extension ScooterCity {
    /// The country in the user's language, such as "Germany".
    var countryName: String {
        ScooterLanguage.current.locale.localizedString(forRegionCode: countryCode) ?? countryCode
    }

    /// The city as a place to search from.
    var destination: MapDestination {
        MapDestination(title: name, subtitle: countryName, point: center, kind: .city, isCovered: true)
    }
}

extension ScooterCityDistance {
    /// Whole kilometres such as "61 km", as on the web; whole miles such as
    /// "38 mi" where the region measures in miles.
    var formattedDistance: String {
        formattedDistance(locale: ScooterLanguage.current.locale)
    }

    func formattedDistance(locale: Locale) -> String {
        locale.measurementSystem == .metric
            ? Scooter.formattedWhole(max(1, Int((distanceMeters / 1_000).rounded())), of: .kilometers, locale: locale)
            : Scooter.formattedWhole(max(1, Int((distanceMeters / 1_609.344).rounded())), of: .miles, locale: locale)
    }

    /// "Bern · 61 km", the label of a closest-city chip.
    var label: String {
        String(format: String(localized: "%1$@ · %2$@"), city.name, formattedDistance)
    }
}

/// The query of a refreshing response whose quick follow-up was already granted.
struct ScooterFollowUpQuery: Equatable, Sendable {
    let bounds: GeoBounds
    let zoom: Int
    let minimumRange: Int
    var vehicles: ScooterVehicleChoice = .scooters
}

/// When scooter data is refreshed automatically. Web and iOS follow the same rules.
struct ScooterRefreshPolicy: Equatable, Sendable {
    /// The interval when a response names none.
    var defaultRefreshAfter: TimeInterval = 60
    /// Refresh this long before the data expires.
    var expiryLead: TimeInterval = 5
    /// Automatic requests leave at least this long after the previous one finished.
    var minimumAttemptGap: TimeInterval = 10
    /// The shortest gap before the one follow-up a refreshing response asks for.
    var followUpGap: TimeInterval = 2
    /// The shortest gap before a follow-up a response asks for with `followUpMs`. Asked for at once
    /// while a quick feed is on its way, the server holds the request until it is in: the gap only
    /// spaces the requests should it not.
    var minimumFollowUp: TimeInterval = 0.2
    /// Automatic refreshes stop this long after the last touch, key or return to the app, until the
    /// next one. A map left open where nobody looked asked for the same view every minute, as one on
    /// Berlin from 3 to 6 November 2026 did for three days (Desk [316]).
    var idlePause: TimeInterval = 30 * 60
    /// While the refreshes are paused, the cities' rules over the map are looked at this often, and redrawn when one
    /// has started or ended with its hours. Nothing is fetched.
    var pausedRulesCheck: TimeInterval = 60
    /// The longest wait a `Retry-After` gets, while the server is down or once it refused a request.
    var maximumRetryAfter: TimeInterval = 5 * 60

    static let standard = ScooterRefreshPolicy()

    /// While the server is down, the gap before asking again: when the Worker says (`Retry-After`), never sooner
    /// than any other attempt, and never later than `maximumRetryAfter`. It also takes the place of the
    /// interval of the kept answer, so the scooters come back soon after the server does.
    func maintenanceGap(_ maintenance: ScooterMaintenance) -> TimeInterval {
        min(maximumRetryAfter, max(minimumAttemptGap, maintenance.retryAfter ?? 0))
    }

    /// After a 429, the pause before anything more is asked: as long as it says (`Retry-After`), and where it doesn't,
    /// twice as long with each refusal in a row (`refusals`), from twice the usual gap; never shorter than that gap,
    /// nor longer than `maximumRetryAfter`. The website waits likewise (src/lib/requestPace.ts).
    func refusedGap(retryAfter: TimeInterval?, refusals: Int) -> TimeInterval {
        let gap = retryAfter ?? minimumAttemptGap * pow(2, Double(min(max(refusals, 1), 10)))
        return min(maximumRetryAfter, max(minimumAttemptGap, gap))
    }

    /// The gap before the follow-up a refreshing response asks for with `followUpMs`, which also
    /// takes the place of its `refreshAfterSeconds`; nil when it asks for none.
    func askedFollowUp(_ meta: ScooterResponseMetadata?) -> TimeInterval? {
        guard let meta, meta.refreshing, let milliseconds = meta.followUpMs, milliseconds >= 0 else { return nil }
        return max(minimumFollowUp, TimeInterval(milliseconds) / 1000)
    }

    /// When the data is due for a refresh, before the gap between requests is
    /// applied: at the server's interval or shortly before the data expires,
    /// whichever comes first. Without a successful load it is always due.
    /// `attemptGap` replaces `minimumAttemptGap` for a quick follow-up.
    func refreshDue(
        lastSuccess: Date?,
        refreshAfter: TimeInterval,
        expiresAt: Date?,
        attemptGap: TimeInterval? = nil
    ) -> Date {
        guard let lastSuccess else { return .distantPast }
        let interval = lastSuccess.addingTimeInterval(max(attemptGap ?? minimumAttemptGap, refreshAfter))
        guard let expiresAt else { return interval }
        return min(interval, expiresAt.addingTimeInterval(-expiryLead))
    }

    /// When the next automatic request may start. `lastAttempt` is when the
    /// previous request finished, whatever its outcome.
    func nextAttempt(
        lastSuccess: Date?,
        refreshAfter: TimeInterval,
        expiresAt: Date?,
        lastAttempt: Date?,
        attemptGap: TimeInterval? = nil
    ) -> Date {
        let due = refreshDue(lastSuccess: lastSuccess, refreshAfter: refreshAfter, expiresAt: expiresAt, attemptGap: attemptGap)
        guard let lastAttempt else { return due }
        return max(due, lastAttempt.addingTimeInterval(attemptGap ?? minimumAttemptGap))
    }
}

/// What went wrong with loading scooters, and what is still on the map.
enum ScooterLoadIssue: Equatable, Sendable {
    /// Nothing has loaded yet and the load failed: the banner under the search bar.
    case firstLoadFailed(ScooterLoadFailure)
    /// The last refresh failed and the data from `showing` is still on the map,
    /// unchanged: the warning status line and the Try again pill in the dock.
    case refreshFailed(ScooterLoadFailure, showing: Date)
    /// The data expired and the refresh after that failed, so the map was cleared:
    /// the out-of-date card in the dock.
    case outOfDate(ScooterLoadFailure, lastUpdate: Date)

    var failure: ScooterLoadFailure {
        switch self {
        case let .firstLoadFailed(failure),
             let .refreshFailed(failure, _),
             let .outOfDate(failure, _):
            failure
        }
    }
}

/// Which providers are not sharing data for the area on screen.
struct ScooterProviderHealth: Equatable, Sendable {
    /// Providers that show nothing where they should: a feed of theirs failed, they
    /// operate in the viewport and none of their scooters is in view. In catalogue order.
    let downProviders: [ScooterProvider]
    /// A failed source belongs to no known provider, such as "city-overview".
    let hasUnknownFailures: Bool

    static let healthy = ScooterProviderHealth(downProviders: [], hasUnknownFailures: false)

    init(downProviders: [ScooterProvider], hasUnknownFailures: Bool) {
        self.downProviders = downProviders
        self.hasUnknownFailures = hasUnknownFailures
    }

    /// `inView` holds the providers with a scooter in view in the loaded data, before
    /// the rider's own filters. One failed city feed does not make a provider down
    /// while its scooters from other feeds are on the map. A provider ScootRadar no
    /// longer shows here (`unsupported`) is never down, and the areas the server lists
    /// for it as `unsupported:<area id>` are no failure at all. Nor is one gone from
    /// here or on a seasonal break (`away`), which the dock greys with its emoji: the
    /// website names only those that operate in the view, which it is not one of.
    init(
        failedSources: [String],
        operating: [ScooterProvider],
        inView: Set<ScooterProvider>,
        unsupported: Set<ScooterProvider> = [],
        away: Set<ScooterProvider> = []
    ) {
        var failed = Set<ScooterProvider>()
        var hasUnknownFailures = false
        for source in failedSources where !Self.isUnsupportedArea(source) {
            if let provider = Self.provider(forSource: source) {
                failed.insert(provider)
            } else {
                hasUnknownFailures = true
            }
        }
        let operating = Set(operating)
        downProviders = ScooterProvider.allCases.filter {
            failed.contains($0) && operating.contains($0) && !inView.contains($0) && !unsupported.contains($0)
                && !away.contains($0)
        }
        self.hasUnknownFailures = hasUnknownFailures
    }

    /// An entry of `failedSources` that names the area of a provider ScootRadar no longer shows, as
    /// "unsupported:ryde_app_se_umea": the server lists them for the apps built before `meta.unsupported`, which then
    /// show the provider as not sharing data. No feed of theirs failed.
    static func isUnsupportedArea(_ source: String) -> Bool {
        source.hasPrefix("unsupported:")
    }

    /// The provider behind an entry of `failedSources`. An id can carry its
    /// source in front ("national:lime_zurich", "france:dott_fr_lyon",
    /// "hopp:hopp_ch_basel"), so the source goes before the system id is matched.
    static func provider(forSource source: String) -> ScooterProvider? {
        let systemID = source.firstIndex(of: ":").map { source[source.index(after: $0)...] } ?? source[...]
        return ScooterProvider.provider(forSystemID: String(systemID))
    }
}

/// What the dock shows; `ScooterMapModel.dock` picks the one that applies.
enum ScooterDockContent: Equatable, Sendable {
    /// Only the scooter card: no count, no chips.
    case scooter(Scooter)
    /// Only the parking bay card.
    case parking(ScooterParking)
    /// Only the bike station card.
    case station(ScooterBikeStation)
    /// The out-of-date card with a Refresh button, instead of count and chips.
    case outOfDate(ScooterLoadFailure, lastUpdate: Date)
    /// The answer for this view is on its way: "Finding scooters…" instead of
    /// a count. The chips are empty until something has loaded. While the
    /// server collects an app's map again and only faded scooters stand in
    /// view, which can last a minute or two, the notices show as well, and
    /// the status line under it says whose they are and when they were seen.
    case finding(
        chips: [ScooterProviderEntry],
        notYet: [ScooterNotYetBrand] = [],
        notices: [ScooterDockNotice] = [],
        status: ScooterDockStatus? = nil
    )
    /// Nothing has loaded and the load failed: "Waiting for scooter data", no count, no chips.
    case waiting
    /// No provider operates here: the three closest covered cities.
    case outsideCoverage([ScooterCityDistance])
    /// Scooters chosen in a town of bikes alone, as Paris: no scooter provider operates here, but bikes are
    /// shared, and Show bikes shows them (the website's bikesHere).
    case bikesHere
    /// There are scooters here, all of them hidden by the filters.
    case filtersHideEverything(ScooterFilterSummary)
    /// Count, status line, notices and chips.
    case summary(ScooterDockSummary)
}

struct ScooterDockSummary: Equatable, Sendable {
    let count: Int
    let countContext: ScooterCountContext
    /// When the data on the map was observed.
    let lastUpdated: Date
    /// Set while the last refresh failed and the earlier data is still shown.
    let refreshFailure: ScooterLoadFailure?
    /// City totals instead of single scooters.
    let isOverview: Bool
    /// The server answered with data it could not renew.
    let isDelayed: Bool
    /// The server behind the data is down, for maintenance or a reboot: the data on the map is delayed, which
    /// the notice under the search bar explains, and the map asks again by itself, with no Try again.
    var underMaintenance = false
    /// One calm line each, under the status.
    let notices: [ScooterDockNotice]
    let hint: ScooterDockHint?
    /// Providers after the "All" chip, in display order.
    let chips: [ScooterProviderEntry]
    /// The brands ScootRadar doesn't show here yet, greyed after the chips, by name.
    var notYet: [ScooterNotYetBrand] = []
    /// The nearest scooter in view, which takes the place of the count while
    /// the rider or the searched place is on the map and no scooter is grouped.
    var lead: ScooterDockLead? = nil
    /// Every provider in the viewport is down: the notice that says so explains the
    /// empty map, which is then neither live nor merely empty.
    var everyProviderDown = false
    /// No provider operates in the viewport but those ScootRadar no longer shows here, as Ryde in Umeå, doesn't
    /// show yet, or that have left or are on a break: the notice that says so explains the empty map, as where every
    /// provider is down.
    var everyProviderUnshown = false
    /// The apps whose scooters are drawn faded in view where they were last seen, in catalogue order:
    /// the status line says whose they are, and whether new positions are on their way.
    var fadedApps: [ScooterFadedApp] = []
    /// Of delayed data that names them, the apps switched on whose positions shown are being collected
    /// again or could not be renewed, with when the oldest of them were seen (ScooterDockStatus.delayed).
    /// Nil when the answer does not name them.
    var staleApps: [ScooterProvider: Date]? = nil
    /// The vehicles shown, Scooters, Bikes or Both, whose words the dock says: "bikes nearby".
    var kinds: ScooterVehicleChoice = .scooters

    /// "scooters nearby" or "scooters on this map"; the view renders the number.
    var countLabel: String { countContext.label(for: count, kinds: kinds) }

    /// The Try again pill at the right of the dock header.
    var showsTryAgain: Bool { refreshFailure != nil && !underMaintenance }

    /// The status line, nil when there is none. It changes as the data ages, so ask again over time.
    func status(at now: Date = .now) -> ScooterDockStatus? {
        if underMaintenance { return .delayed(showing: lastUpdated) }
        if let refreshFailure {
            return refreshFailure == .offline
                ? .offline(showing: lastUpdated)
                : .refreshFailed(showing: lastUpdated)
        }
        // Rather than delayed: the faded scooters are the old positions, and new ones are on their way.
        if let updating = ScooterDockStatus.updating(fadedApps) { return updating }
        let age = max(0, now.timeIntervalSince(lastUpdated))
        // Delayed data says so at every zoom, city totals included, once it is late:
        // before that its age or its time says enough. One app late is named.
        if let delayed = ScooterDockStatus.delayed(
            isStale: isDelayed, showing: lastUpdated, staleApps: staleApps, at: now
        ) { return delayed }
        if isOverview { return .cityTotals }
        // Faded scooters nothing is collecting stand as they were last seen, perhaps days ago, as Lime's
        // groups a wide view leaves idle: the line says so rather than "Live" over them.
        if let line = ScooterLastSeenLine(fadedApps) { return .lastSeen(line) }
        // "Live", or an age, would be of no scooters at all.
        if everyProviderDown || everyProviderUnshown { return nil }

        if age < ScooterDockStatus.liveWindow { return .live }
        if age < 3_600 { return .updatedMinutesAgo(Int(age / 60)) }
        return .updatedAt(lastUpdated)
    }
}

/// Which form of a counted word a number takes.
enum ScooterPlural {
    /// The language the app's strings are in: "en", "de", "fr", "it", "nl", "nb",
    /// "pt", "es" or "is".
    static var language: String {
        ScooterLanguage.current.rawValue
    }

    /// One takes the singular. In French nothing does as well: "0 trottinette";
    /// in Icelandic, any count ending in 1 but not in 11: "21 rafskúta".
    static func isSingular(_ count: Int, language: String = ScooterPlural.language) -> Bool {
        switch language {
        case "fr": (0 ... 1).contains(count)
        case "is": count % 10 == 1 && count % 100 != 11
        default: count == 1
        }
    }
}

/// What the card shown where there is no scooter data says the app covers, as
/// the web app does: "ScootRadar covers 186 cities in 17 countries."
enum ScooterCoverageSummary {
    /// Each noun takes the form Localizable.stringsdict gives its count in the
    /// language shown: "21 stað í 21 landi" but "22 staði í 22 löndum" in Icelandic.
    static func text(
        cities: Int = ScooterCityCatalog.cityCount,
        countries: Int = ScooterCityCatalog.countryCount
    ) -> String {
        String(localizedCounting: "ScootRadar covers \(cities) cities in \(countries) countries.")
    }
}

enum ScooterCountContext: Equatable, Sendable {
    /// Your location or the chosen place is on screen.
    case nearby
    case onThisMap

    func label(
        for count: Int, kinds: ScooterVehicleChoice = .scooters, language: String = ScooterPlural.language
    ) -> String {
        switch (self, ScooterPlural.isSingular(count, language: language)) {
        case (.nearby, true): kinds.words(
            scooters: String(localized: "scooter nearby"),
            bikes: String(localized: "bike nearby"),
            vehicles: String(localized: "vehicle nearby")
        )
        case (.nearby, false): kinds.words(
            scooters: String(localized: "scooters nearby"),
            bikes: String(localized: "bikes nearby"),
            vehicles: String(localized: "vehicles nearby")
        )
        case (.onThisMap, true): kinds.words(
            scooters: String(localized: "scooter on this map"),
            bikes: String(localized: "bike on this map"),
            vehicles: String(localized: "vehicle on this map")
        )
        case (.onThisMap, false): kinds.words(
            scooters: String(localized: "scooters on this map"),
            bikes: String(localized: "bikes on this map"),
            vehicles: String(localized: "vehicles on this map")
        )
        }
    }
}

enum ScooterDockStatus: Equatable, Sendable {
    case refreshFailed(showing: Date)
    case offline(showing: Date)
    case cityTotals
    /// "Data delayed · showing 16:44", or with the one app late, "Lime data delayed · showing 16:44".
    case delayed(showing: Date, app: ScooterProvider? = nil)
    /// With a spinner: scooters stand faded where they were last seen, and new positions of the apps
    /// named are on their way.
    case updating(ScooterLastSeenLine)
    /// With a hollow dot: scooters stand faded where they were last seen, and nothing is on its way for them.
    case lastSeen(ScooterLastSeenLine)
    case live
    case updatedMinutesAgo(Int)
    case updatedAt(Date)

    /// Data younger than this reads "Live".
    static let liveWindow: TimeInterval = 90

    /// Data the server could not renew reads "Data delayed" from this age (DELAYED_MIN_AGE_MS on the web).
    static let delayedAfter: TimeInterval = 5 * 60

    /// Delayed data, nil when nothing shown is late, as on the web (delayedApps in dockModel.ts). A stale
    /// answer that names the apps it could not renew in time (`staleApps`, of those switched on) is delayed
    /// while one of them is `delayedAfter` late or more: that one is named, with its own time; two or more
    /// are not, and the oldest's time is shown. One that does not name them is delayed as a whole, from
    /// its own time.
    static func delayed(
        isStale: Bool,
        showing lastUpdated: Date,
        staleApps: [ScooterProvider: Date]?,
        at now: Date
    ) -> ScooterDockStatus? {
        guard isStale else { return nil }
        guard let staleApps else {
            return now.timeIntervalSince(lastUpdated) >= delayedAfter ? .delayed(showing: lastUpdated) : nil
        }
        let late = staleApps
            .mapValues { min($0, now) }
            .filter { now.timeIntervalSince($0.value) >= delayedAfter }
        guard let oldest = late.min(by: { $0.value < $1.value }) else { return nil }
        return .delayed(showing: oldest.value, app: late.count == 1 ? oldest.key : nil)
    }

    /// Failed refreshes use the warning style.
    var isWarning: Bool {
        switch self {
        case .refreshFailed, .offline: true
        default: false
        }
    }

    /// The green dot in front of "Live".
    var isLive: Bool { self == .live }

    /// The small spinner in front of "Updating".
    var isUpdating: Bool {
        switch self {
        case .updating: true
        default: false
        }
    }

    /// The small hollow dot in front of faded scooters nothing is collecting.
    var isLastSeen: Bool {
        switch self {
        case .lastSeen: true
        default: false
        }
    }

    /// Of the faded apps given, those whose new positions are on their way, named; nil when none is.
    static func updating(_ apps: [ScooterFadedApp]) -> ScooterDockStatus? {
        ScooterLastSeenLine(apps.filter(\.status.updating)).map(ScooterDockStatus.updating)
    }

    var text: String {
        switch self {
        case let .refreshFailed(date):
            String(format: String(localized: "Couldn’t refresh · showing %@"), Self.clockTime(date))
        case let .offline(date):
            String(format: String(localized: "You’re offline · showing %@"), Self.clockTime(date))
        case .cityTotals:
            String(localized: "City totals · refreshed hourly")
        case let .delayed(date, app):
            app.map { String(format: String(localized: "%1$@ data delayed · showing %2$@"), $0.name, Self.clockTime(date)) }
                ?? String(format: String(localized: "Data delayed · showing %@"), Self.clockTime(date))
        case let .updating(line):
            line.text(updating: true)
        case let .lastSeen(line):
            line.text(updating: false)
        case .live:
            String(localized: "Live")
        case let .updatedMinutesAgo(minutes):
            String(format: String(localized: "Updated %lld min ago"), Int64(minutes))
        case let .updatedAt(date):
            String(format: String(localized: "Updated %@"), Self.clockTime(date))
        }
    }

    /// The same in fewer words where the count stands before it, on the line
    /// of a folded panel: "3'784 scooters · 6 min ago".
    var briefText: String {
        switch self {
        case let .updatedMinutesAgo(minutes):
            String(format: String(localized: "%lld min ago"), Int64(minutes))
        default:
            text
        }
    }

    /// "14:02", the time of day in the user's format. For a place in another
    /// time zone, given, the time by the place's clock, named after it where the
    /// iPhone's clock reads otherwise: Oslo's night ban ends at "05:00 GMT+2"
    /// seen from New York, as on the web (formatClockTime in src/lib/uiText.ts).
    static func clockTime(_ date: Date, in zone: TimeZone? = nil) -> String {
        let locale = ScooterLanguage.current.locale
        guard let zone, zone.secondsFromGMT(for: date) != TimeZone.current.secondsFromGMT(for: date) else {
            return date.formatted(Date.FormatStyle(date: .omitted, time: .shortened, locale: locale))
        }
        let style = Date.FormatStyle(locale: locale, timeZone: zone)
        let zoneName = date.formatted(style.timeZone(.specificName(.short)))
        let written = date.formatted(style.hour().minute().timeZone(.specificName(.short)))
        // Icelandic has the zone first, "GMT+1 – 05:00", which reads as a span of time.
        return written.hasPrefix(zoneName) ? "\(date.formatted(style.hour().minute())) \(zoneName)" : written
    }

    /// When faded scooters were seen: "14:02", or "Fri at 14:02" on another day, as a slow feed
    /// collected less often, as Lime's, may have been seen days ago (as on the web, dockModel.ts).
    static func seenTime(_ date: Date, now: Date = .now, calendar: Calendar = .current) -> String {
        guard !calendar.isDate(date, inSameDayAs: now) else { return clockTime(date) }
        let day = date.formatted(Date.FormatStyle(locale: ScooterLanguage.current.locale).weekday(.abbreviated))
        return String(format: String(localized: "%1$@ at %2$@"), day, clockTime(date))
    }

    /// A sentence about when faded scooters were seen, made with their `seenTime`. The sentences say
    /// their word before the time, "last seen at 14:02", and a time on another day holds the same word after
    /// its day, "Sun at 14:02", so the sentence's goes: "last seen Sun at 14:02", where it read
    /// "last seen at Sun 14:02". As on the web (sayOnce in src/lib/uiText.ts).
    static func seenSentence(_ seenAt: Date, now: Date = .now, _ sentence: (_ time: String) -> String) -> String {
        let time = seenTime(seenAt, now: now)
        let text = sentence(time)
        guard time != clockTime(seenAt), let at = text.range(of: time) else { return text }
        let otherDay = String(localized: "%1$@ at %2$@")
        guard let day = otherDay.range(of: "%1$@"), let clock = otherDay.range(of: "%2$@"),
              day.upperBound < clock.lowerBound else { return text }
        let word = otherDay[day.upperBound..<clock.lowerBound].trimmingCharacters(in: .whitespaces)
        let before = text[..<at.lowerBound].trimmingCharacters(in: .whitespaces)
        guard !word.isEmpty, before.hasSuffix(" \(word)") else { return text }
        return String(before.dropLast(word.count)) + text[at.lowerBound...]
    }

    /// The body of the out-of-date card: "Last update 14:02. You’re offline. Check your connection."
    static func outOfDateBody(_ failure: ScooterLoadFailure, lastUpdate: Date) -> String {
        "\(String(format: String(localized: "Last update %@."), clockTime(lastUpdate))) \(failure.message)"
    }
}

/// What the dock shows, in one line: the panel of a large window, folded,
/// shows it under its search bar. "23 m · Bird · 1 min · Live".
struct ScooterDockLine: Equatable, Sendable {
    enum Mark: Equatable, Sendable {
        /// A dot in the provider's colour: the nearest scooter, a scooter's card or a bay's.
        case provider(ScooterProvider?)
        /// A spinner while scooters are being found.
        case progress
        /// The symbol of one of the dock's other cards.
        case symbol(String)
    }

    let mark: Mark
    /// What the line is about: "23 m", "22 scooters", "Finding scooters…".
    let title: String
    /// What follows it: "Bird", "1 min".
    var details: [String] = []
    /// How fresh the data is, last: "Live", or a failed refresh in the warning colour.
    var status: ScooterDockStatus? = nil
    /// The mark is a warning: the positions on the map are out of date.
    var isWarning = false

    /// The parts of the line, in order; it is written with a dot between them,
    /// and wraps between them, never inside one.
    var parts: [String] { [title] + details + (status.map { [$0.briefText] } ?? []) }

    /// What VoiceOver reads: the same parts with a pause between them rather than a dot.
    var accessibilityLabel: String { parts.joined(separator: ", ") }
}

enum ScooterDockNotice: Hashable, Identifiable, Sendable {
    /// The city in view bans renting at night: a moon rather than a warning.
    case curfew(RentalCurfew.Active)
    /// The city in view has no scooters this part of the year, or with bikes chosen no bikes: a calendar.
    case season(ScooterSeasonalPause.Active)
    /// Named providers, in catalogue order; never empty.
    case providersDown([ScooterProvider])
    /// The providers ScootRadar no longer shows here, where no other operates, in catalogue order; never empty.
    case providersUnsupported([ScooterProvider])
    /// The brands ScootRadar doesn't show here yet, where no other operates, by name; never empty.
    case brandsNotYet([ScooterNotYetBrand])
    /// The providers gone from here within about a month, where no other operates, in the answer's order; never
    /// empty. Of those on a seasonal break, the season's notice says it.
    case providersDeparted([ScooterProviderAway])
    /// Only sources that belong to no known provider failed.
    case someProvidersDown
    case truncated(shown: Int, total: Int)
    case parkingUnavailable
    case parkingOutOfDate

    var id: Self { self }

    var systemImage: String {
        switch self {
        case .curfew: "moon.fill"
        case .season: "calendar"
        case .providersUnsupported, .brandsNotYet, .providersDeparted: "info.circle"
        default: "exclamationmark.triangle"
        }
    }

    /// A ban or a season is the city's rule, not trouble with the data.
    var isCalm: Bool {
        switch self {
        case .curfew, .season: true
        default: false
        }
    }

    var text: String {
        switch self {
        case let .curfew(curfew):
            String(
                format: String(localized: "Night ban in %1$@: no scooter rentals until %2$@"),
                curfew.city,
                ScooterDockStatus.clockTime(curfew.until, in: curfew.timeZone)
            )
        case let .season(season):
            switch season.back {
            case let .month(month):
                String(
                    format: season.bikes
                        ? String(localized: "Off season in %1$@: bikes are back in %2$@")
                        : String(localized: "Off season in %1$@: scooters are back in %2$@"),
                    season.city,
                    ScooterSeasonalPause.monthName(month)
                )
            case let .clear(from):
                String(
                    format: String(localized: "Off season in %1$@: from %2$@ until the streets are clear"),
                    season.city,
                    ScooterSeasonalPause.dayName(from)
                )
            case .spring:
                String(
                    format: season.bikes
                        ? String(localized: "Off season in %@: bikes are back in spring")
                        : String(localized: "Off season in %@: scooters are back in spring"),
                    season.city
                )
            case .seasonOver:
                String(
                    format: String(localized: "Off season in %@: scooters are back when the operator reopens"),
                    season.city
                )
            }
        case let .providersDown(providers) where providers.count == 1:
            String(format: String(localized: "No data from %@ right now."), providers[0].name)
        case let .providersDown(providers) where providers.count == 2:
            String(
                format: String(localized: "No data from %1$@ or %2$@ right now."),
                providers[0].name,
                providers[1].name
            )
        case let .providersDown(providers):
            String(
                format: String(localized: "No data from %lld providers right now."),
                Int64(providers.count)
            )
        case .someProvidersDown:
            String(localized: "No data from some providers right now.")
        case let .providersUnsupported(providers) where providers.count == 1:
            String(format: String(localized: "ScootRadar no longer shows %@ here."), providers[0].name)
        case let .providersUnsupported(providers) where providers.count == 2:
            String(
                format: String(localized: "ScootRadar no longer shows %1$@ and %2$@ here."),
                providers[0].name,
                providers[1].name
            )
        case .providersUnsupported:
            String(localized: "ScootRadar no longer shows some providers here.")
        case let .brandsNotYet(brands) where brands.count == 1:
            String(format: String(localized: "ScootRadar doesn’t show %@ here yet."), brands[0].name)
        case let .brandsNotYet(brands) where brands.count == 2:
            String(
                format: String(localized: "ScootRadar doesn’t show %1$@ or %2$@ here yet."),
                brands[0].name,
                brands[1].name
            )
        case .brandsNotYet:
            String(localized: "ScootRadar doesn’t show some providers here yet.")
        case let .providersDeparted(away) where away.contains(where: \.bikesStay):
            // One of them still rents bikes here: that they no longer rent scooters is true of them all.
            switch away.count {
            case 1:
                String(format: String(localized: "%1$@ no longer rents scooters in %2$@."), away[0].provider.name, away[0].city)
            case 2:
                String(
                    format: String(localized: "%1$@ and %2$@ no longer rent scooters here."),
                    away[0].provider.name,
                    away[1].provider.name
                )
            default:
                String(localized: "Some providers no longer rent scooters here.")
            }
        case let .providersDeparted(away) where away.count == 1:
            String(format: String(localized: "%1$@ has left %2$@."), away[0].provider.name, away[0].city)
        case let .providersDeparted(away) where away.count == 2:
            String(
                format: String(localized: "%1$@ and %2$@ have left this area."),
                away[0].provider.name,
                away[1].provider.name
            )
        case .providersDeparted:
            String(localized: "Some providers have left this area.")
        case let .truncated(shown, total):
            String(
                format: String(localized: "Showing %1$@ of %2$@ — zoom in to see all"),
                shown.formatted(.number.locale(ScooterLanguage.current.locale)),
                total.formatted(.number.locale(ScooterLanguage.current.locale))
            )
        case .parkingUnavailable:
            String(localized: "Parking bays unavailable right now")
        case .parkingOutOfDate:
            String(localized: "Parking bays may be out of date")
        }
    }

    /// A night ban first, as some operators keep listing their scooters through
    /// it, then the season, providers down, the providers no longer shown here
    /// where no other operates (`unsupported`), the brands not shown yet there
    /// (`notYet`), the providers gone from there (of `away`, those departed; of
    /// those on a break the season says it), truncation and parking. A pause until
    /// the streets are clear has no end to wait for: it gives way once
    /// `scootersInView`, whatever the filters hide. So does a season its
    /// operators have closed, as they say when it opens again, and one beside
    /// a town that has scooters, whose they may be. With Parking spots
    /// turned off in the Filters (`showsParking` false) no bay is on the map,
    /// so nothing is said of them, as on the website (dockModel.ts, 6d9bc62c).
    static func notices(
        curfew: RentalCurfew.Active? = nil,
        season: ScooterSeasonalPause.Active? = nil,
        scootersInView: Bool = false,
        unsupported: [ScooterProvider] = [],
        notYet: [ScooterNotYetBrand] = [],
        away: [ScooterProviderAway] = [],
        health: ScooterProviderHealth,
        metadata: ScooterResponseMetadata,
        shownCount: Int,
        showsParking: Bool = true
    ) -> [ScooterDockNotice] {
        var notices: [ScooterDockNotice] = []
        // Not said where the season says the scooters are away and none is in view: "no scooter rentals until 05:00"
        // would promise them for the morning, as in Trondheim each Friday and Saturday night of the winter.
        if let curfew, season == nil || scootersInView {
            notices.append(.curfew(curfew))
        }
        if let season, !(scootersInView && season.givesWayToScooters) {
            notices.append(.season(season))
        }
        if !health.downProviders.isEmpty {
            notices.append(.providersDown(health.downProviders))
        } else if health.hasUnknownFailures {
            notices.append(.someProvidersDown)
        }
        if !unsupported.isEmpty {
            notices.append(.providersUnsupported(unsupported))
        }
        if !notYet.isEmpty {
            notices.append(.brandsNotYet(notYet))
        }
        let departed = away.filter(\.hasDeparted)
        if !departed.isEmpty {
            notices.append(.providersDeparted(departed))
        }
        if metadata.truncated {
            notices.append(.truncated(shown: shownCount, total: metadata.totalVehicles ?? shownCount))
        }
        if !showsParking {
            // No bays on the map, so nothing to say of them.
        } else if metadata.parkingStatus == "failed" || metadata.parkingStatus == "partial" {
            notices.append(.parkingUnavailable)
        } else if metadata.parkingStatus == "stale" {
            notices.append(.parkingOutOfDate)
        }
        return notices
    }
}

enum ScooterDockHint: Equatable, Sendable {
    /// City totals are on screen: "Tap a city to see its scooters."
    case tapCity
    /// A covered area with no scooters: "No scooters here right now. Zoom out or move the map."
    case emptyArea

    var text: String { text(kinds: .scooters) }

    /// In the words of the vehicles shown: "Tap a city to see its bikes."
    func text(kinds: ScooterVehicleChoice) -> String {
        switch self {
        case .tapCity: kinds.words(
            scooters: String(localized: "Tap a city to see its scooters."),
            bikes: String(localized: "Tap a city to see its bikes."),
            vehicles: String(localized: "Tap a city to see its vehicles.")
        )
        case .emptyArea: kinds.words(
            scooters: String(localized: "No scooters here right now. Zoom out or move the map."),
            bikes: String(localized: "No bikes here right now. Zoom out or move the map."),
            vehicles: String(localized: "No vehicles here right now. Zoom out or move the map.")
        )
        }
    }
}

/// The dismissible card under the search bar when locating did not work.
enum ScooterLocationIssue: Equatable, Sendable {
    /// Refused: "Location is off", with Open Settings and Search a place.
    case denied
    /// Restricted on this device: Search a place only.
    case restricted
    /// Allowed without Precise Location, whose fixes are too wide to use:
    /// Open Settings and Search a place. Trying again finds no better one.
    case imprecise
    /// No position in time: Try again.
    case notFound

    var title: String? {
        switch self {
        case .denied: String(localized: "Location is off")
        case .imprecise: String(localized: "Precise location is off")
        case .restricted, .notFound: nil
        }
    }

    var message: String {
        switch self {
        case .denied: String(localized: "Turn it on in Settings, or search a place instead.")
        case .restricted: String(localized: "Location is restricted on this device. Search a place instead.")
        case .imprecise:
            String(localized: "ScootRadar needs it to find you. Turn it on in Settings, or search a place instead.")
        case .notFound: String(localized: "Couldn’t find your location.")
        }
    }

    var canOpenSettings: Bool { self == .denied || self == .imprecise }
    var canSearchPlace: Bool { self != .notFound }
    var canRetry: Bool { self == .notFound }
}

/// What the collapsed search bar shows.
enum ScooterSearchBarState: Equatable, Sendable {
    /// No place chosen: search icon and "Search city or address". Also once
    /// you are located: the dot on the map says where you are.
    case empty
    /// A searched place: its title / "Scooters near this place", with a clear
    /// button. A place no operator serves gets the neutral second line instead.
    case place(MapDestination)
    /// A spinner and "Finding your location…".
    case locating

    var title: String {
        switch self {
        case .empty: String(localized: "Search city or address")
        case let .place(destination): destination.title
        case .locating: String(localized: "Finding your location…")
        }
    }

    /// Whether the vehicles chosen are shared at the place: with Scooters chosen, not in a town of bikes alone, as
    /// Paris, where the dock says there are none.
    private static func hasData(at destination: MapDestination, kinds: ScooterVehicleChoice) -> Bool {
        guard destination.isCovered, kinds == .scooters else { return destination.isCovered }
        return ScooterCityCatalog.contains(destination.point) || !ScooterCityCatalog.contains(destination.point, bikes: true)
    }

    /// The second line; nil when there is only one.
    var subtitle: String? { subtitle(kinds: .scooters) }

    var accessibilityLabel: String { accessibilityLabel(kinds: .scooters) }

    /// The second line in the words of the vehicles shown, "Bikes near this place"; nil when there is only one.
    func subtitle(kinds: ScooterVehicleChoice) -> String? {
        switch self {
        case let .place(destination):
            // "Scooters near this place" would be untrue where there is no scooter data.
            Self.hasData(at: destination, kinds: kinds)
                ? kinds.words(
                    scooters: String(localized: "Scooters near this place"),
                    bikes: String(localized: "Bikes near this place"),
                    vehicles: String(localized: "Vehicles near this place")
                )
                : String(localized: "Tap to search a city or address")
        case .empty, .locating:
            nil
        }
    }

    func accessibilityLabel(kinds: ScooterVehicleChoice) -> String {
        switch self {
        case let .place(destination) where Self.hasData(at: destination, kinds: kinds):
            String(
                format: kinds.words(
                    scooters: String(localized: "Showing scooters near %@"),
                    bikes: String(localized: "Showing bikes near %@"),
                    vehicles: String(localized: "Showing vehicles near %@")
                ),
                destination.title.isolated
            )
        case .place, .empty, .locating:
            // Where no operator shares data, the place alone: no scooters to announce.
            title
        }
    }

    /// What tapping the bar does, for VoiceOver to say after its label; nil
    /// where the label says it, as "Search city or address" does.
    var accessibilityHint: String? {
        switch self {
        case .place: String(localized: "Searches for another place")
        case .empty, .locating: nil
        }
    }
}
