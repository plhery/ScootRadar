import Foundation

struct VisibleScooterSummary: Equatable {
    let count: Int
    let providerCounts: [ScooterProvider: Int]
    /// Scooters in the viewport before the range and provider filters.
    let unfilteredCount: Int
    /// Providers with a scooter in the viewport before those filters.
    let unfilteredProviders: Set<ScooterProvider>
    /// Of providerCounts, each provider's bikes; its scooters are the rest.
    var bikeProviderCounts: [ScooterProvider: Int] = [:]
}

/// The two sets of providers the filters keep, one for each kind of vehicle (Desk [552]): a provider's scooters are
/// shown where the scooter set has it on, its bikes where the bike set does, so that PubliBike's bikes can be hidden
/// and its scooters kept. With Both chosen, the Filters list the providers in a group of each.
enum ScooterFilterKind: String, CaseIterable, Identifiable, Sendable {
    case scooter
    case bike

    var id: String { rawValue }

    /// The kind of a vehicle.
    init(of vehicle: Scooter) {
        self = vehicle.isBike ? .bike : .scooter
    }

    /// The single choice of its vehicles in the Vehicles control, whose words and title the group takes.
    var vehicles: ScooterVehicleChoice { self == .bike ? .bikes : .scooters }

    /// The group's heading with Both chosen: the Vehicles control's "Scooters" or "Bikes".
    var title: String { vehicles.title }

    /// The SF Symbol beside the heading, the markers' and the Vehicles control's: "scooter", or "bicycle".
    var symbol: String { self == .bike ? "bicycle" : "scooter" }

    /// `provider_filter`'s `kind` from the Filters (docs/analytics.md): scooter or bike, the set ticked.
    var analyticsKind: String { rawValue }
}

enum ScooterFiltering {
    /// The range filter's rule, the server's, the website's and the Android app's too (issue #12): with a
    /// minimum in metres, a scooter whose feed gives a range needs that far; one that reports only its battery
    /// is judged pessimistically, by its battery times how far a full battery takes its app's scooters at the
    /// least (ScooterRangeFilter.fullRange), in whole numbers, so 6 km needs 53% of a Lime; one with neither
    /// is hidden. A minimum judges scooters alone, as on the server (docs/bikes-beta.md): a bike rides with a
    /// flat battery, a pedal bike has none, and every bike passes.
    static func passesRange(_ scooter: Scooter, minimumRange: Int, batteryRanges: [String: Int] = [:]) -> Bool {
        guard minimumRange > 0, !scooter.isBike else { return true }
        if let range = scooter.rangeMeters { return range >= minimumRange }
        guard let battery = scooter.battery else { return false }
        let (reach, overflow) = battery.multipliedReportingOverflow(
            by: ScooterRangeFilter.fullRange(of: scooter.provider, in: batteryRanges)
        )
        return overflow ? battery > 0 : reach >= minimumRange * 100
    }

    /// Whether the provider filter shows a vehicle: its kind's set has its provider on (Desk [552]). The bike set is
    /// the scooters' where none is given, one set for both kinds as before.
    struct ProviderTest {
        let scooters: Set<ScooterProvider>
        let bikes: Set<ScooterProvider>
        private let allScooters: Bool
        private let allBikes: Bool

        init(scooters: Set<ScooterProvider>, bikes: Set<ScooterProvider>?) {
            self.scooters = scooters
            self.bikes = bikes ?? scooters
            let all = Set(ScooterProvider.allCases)
            allScooters = scooters == all
            allBikes = self.bikes == all
        }

        func shows(_ vehicle: Scooter) -> Bool {
            if vehicle.isBike {
                return allBikes || vehicle.providerInfo.map(bikes.contains) == true
            }
            return allScooters || vehicle.providerInfo.map(scooters.contains) == true
        }
    }

    /// The vehicles drawn: those of the kinds chosen, passing the range minimum and the provider filter, each by its
    /// kind's set. An answer gives only the kinds asked for; until the one for a new choice comes, those it leaves out
    /// go at once.
    static func mapScooters(
        from vehicles: [Scooter],
        minimumRange: Int = 0,
        batteryRanges: [String: Int] = [:],
        enabledProviders: Set<ScooterProvider>,
        enabledBikeProviders: Set<ScooterProvider>? = nil,
        kinds: ScooterVehicleChoice = .scooters
    ) -> [Scooter] {
        let providers = ProviderTest(scooters: enabledProviders, bikes: enabledBikeProviders)
        return vehicles.filter { scooter in
            kinds.shows(scooter) &&
            passesRange(scooter, minimumRange: minimumRange, batteryRanges: batteryRanges) &&
                providers.shows(scooter)
        }
    }

    static func visibleSummary(
        for vehicles: [Scooter],
        viewport: GeoBounds,
        minimumRange: Int = 0,
        batteryRanges: [String: Int] = [:],
        enabledProviders: Set<ScooterProvider>,
        enabledBikeProviders: Set<ScooterProvider>? = nil,
        kinds: ScooterVehicleChoice = .scooters
    ) -> VisibleScooterSummary {
        var visibleCount = 0
        var unfilteredCount = 0
        var unfilteredProviders = Set<ScooterProvider>()
        var providerCounts: [ScooterProvider: Int] = [:]
        var bikeProviderCounts: [ScooterProvider: Int] = [:]
        providerCounts.reserveCapacity(ScooterProvider.allCases.count)

        let providers = ProviderTest(scooters: enabledProviders, bikes: enabledBikeProviders)
        // A vehicle of a kind not chosen is not hidden by the filters: it is not asked for.
        for scooter in vehicles where kinds.shows(scooter) {
            guard viewport.contains(latitude: scooter.latitude, longitude: scooter.longitude) else { continue }
            unfilteredCount += 1
            if let provider = scooter.providerInfo { unfilteredProviders.insert(provider) }
            guard passesRange(scooter, minimumRange: minimumRange, batteryRanges: batteryRanges) else { continue }

            if let provider = scooter.providerInfo {
                providerCounts[provider, default: 0] += 1
                if scooter.isBike { bikeProviderCounts[provider, default: 0] += 1 }
            }
            if providers.shows(scooter) {
                visibleCount += 1
            }
        }

        return VisibleScooterSummary(
            count: visibleCount,
            providerCounts: providerCounts,
            unfilteredCount: unfilteredCount,
            unfilteredProviders: unfilteredProviders,
            bikeProviderCounts: bikeProviderCounts
        )
    }

    /// The filter sheet's primary button: "Show 1 scooter", "Show 2'000 scooters", or with bikes "Show 12 bikes",
    /// "Show 12 vehicles". Nothing to show has its own sentence, because French counts it in the singular:
    /// "Afficher 0 trottinette".
    static func showResultsTitle(count: Int, kinds: ScooterVehicleChoice = .scooters) -> String {
        if count == 1 {
            return kinds.words(
                scooters: String(localized: "Show 1 scooter"),
                bikes: String(localized: "Show 1 bike"),
                vehicles: String(localized: "Show 1 vehicle")
            )
        }
        if count == 0 {
            return kinds.words(
                scooters: String(localized: "Show 0 scooters"),
                bikes: String(localized: "Show 0 bikes"),
                vehicles: String(localized: "Show 0 vehicles")
            )
        }
        let format = kinds.words(
            scooters: String(localized: "Show %lld scooters"),
            bikes: String(localized: "Show %lld bikes"),
            vehicles: String(localized: "Show %lld vehicles")
        )
        return String(format: format, locale: ScooterLanguage.current.locale, Int64(count))
    }
}

/// The filters' only minimum, a range on a slider: whole kilometres up to 30, or whole miles up to 20 where
/// lengths are in miles, the region's or chosen in Settings › Units. Some apps give a range and no battery, as
/// Lime and Voi in Stuttgart, others a battery and no range, as Bolt, Lime and Voi in Berlin: those are judged
/// by their battery (ScooterFiltering.passesRange). The minimum is kept in metres and read in whole steps of
/// the unit shown, so that "3 mi+" is 4 828 m, not the 5 000 m of "5 km+" it was set as before.
enum ScooterRangeFilter {
    enum Unit: Sendable {
        case kilometres
        case miles

        /// The unit of the slider where lengths are written by the locale.
        init(locale: Locale) {
            self = locale.measurementSystem == .metric ? .kilometres : .miles
        }

        var length: UnitLength { self == .miles ? .miles : .kilometers }

        /// A step of the slider, in metres.
        var step: Double { self == .miles ? 1_609.344 : 1_000 }

        /// The slider's last step: 30 km, or 20 mi.
        var maximumSteps: Int { self == .miles ? 20 : 30 }
    }

    /// The minimum of a step in metres, rounded to the metre: 3 mi is 4 828 m.
    static func metres(steps: Int, unit: Unit) -> Int {
        Int((Double(min(unit.maximumSteps, max(0, steps))) * unit.step).rounded())
    }

    /// The whole step nearest to a minimum in metres, within the slider.
    static func steps(metres: Int, unit: Unit) -> Int {
        min(unit.maximumSteps, max(0, Int((Double(metres) / unit.step).rounded())))
    }

    /// A minimum as the slider reads it: the nearest whole step of the unit, no further than its last.
    static func snapped(_ metres: Int, unit: Unit) -> Int {
        self.metres(steps: steps(metres: metres, unit: unit), unit: unit)
    }

    /// "5 km" or "3 mi": the minimum in whole steps of its unit, never in metres, feet or yards.
    static func distance(metres: Int, locale: Locale = ScooterLanguage.current.locale) -> String {
        let unit = Unit(locale: locale)
        return Scooter.formattedWhole(steps(metres: metres, unit: unit), of: unit.length, locale: locale)
    }

    /// Beside the heading: "Any", or "5 km+".
    static func label(metres: Int, locale: Locale = ScooterLanguage.current.locale) -> String {
        metres == 0 ? String(localized: "Any") : distance(metres: metres, locale: locale) + "+"
    }

    /// What VoiceOver reads as the slider's value: "Any", or "5 km or more".
    static func spokenValue(metres: Int, locale: Locale = ScooterLanguage.current.locale) -> String {
        metres == 0
            ? String(localized: "Any")
            : String(format: String(localized: "%@ or more"), distance(metres: metres, locale: locale))
    }

    /// How far a full battery takes an app's scooters at the least, in metres, for those that report a battery
    /// and no range: the latest answer's figure (batteryRanges), or else 10 km, as the server's own
    /// (data/battery-full-ranges.json, defaultMeters).
    static let defaultFullRange = 10_000

    static func fullRange(of provider: String, in batteryRanges: [String: Int]) -> Int {
        batteryRanges[provider] ?? defaultFullRange
    }

    /// The battery in percent a scooter that reports only its battery needs for a minimum, rounded up: 53 for a
    /// Lime, whose full battery takes it 11.5 km, at 6 km. Over 100 where even a full battery may not reach it.
    static func batteryNeeded(minimumRange: Int, fullRange: Int) -> Int {
        guard fullRange > 0 else { return .max }
        return (minimumRange * 100 + fullRange - 1) / fullRange
    }

    /// Under the slider while a minimum is set, one paragraph that VoiceOver reads after it: the battery the
    /// scooters that report only their battery need, app by app in ascending order, "Scooters that only report
    /// a battery need at least 9% (Voi), 21% (Bolt) and 53% (Lime).", then the apps whose such scooters are all
    /// hidden as even a full battery may not take them so far, and last that scooters with neither are hidden.
    /// The apps are those switched on that the latest answer gives a figure for (batteryRanges: those with such
    /// scooters in view), in the filters' order. Nil for Any.
    static func help(
        metres: Int,
        batteryRanges: [String: Int],
        enabledProviders: Set<ScooterProvider>,
        locale: Locale = ScooterLanguage.current.locale
    ) -> String? {
        guard metres > 0 else { return nil }
        func list(_ items: [String]) -> String {
            items.formatted(.list(type: .and).locale(locale))
        }
        let apps = ScooterProvider.allCases.compactMap { provider -> (provider: ScooterProvider, percent: Int)? in
            guard enabledProviders.contains(provider), let full = batteryRanges[provider.rawValue] else { return nil }
            return (provider, batteryNeeded(minimumRange: metres, fullRange: full))
        }
        var sentences: [String] = []

        // Grouping keeps the filters' order within each percent.
        let needed = Dictionary(grouping: apps.filter { $0.percent <= 100 }, by: \.percent)
        if !needed.isEmpty {
            let items = needed.keys.sorted().map { percent in
                String(
                    format: String(localized: "%1$lld%% (%2$@)"),
                    locale: locale,
                    Int64(percent),
                    list(needed[percent, default: []].map(\.provider.name))
                )
            }
            sentences.append(String(
                format: String(localized: "Scooters that only report a battery need at least %@."),
                list(items)
            ))
        }

        let hidden = apps.filter { $0.percent > 100 }.map(\.provider.name)
        if !hidden.isEmpty {
            let sentence = String(localized: "Scooters from %1$@ that only report a battery are hidden, as a full battery may not reach %2$@.")
            sentences.append(String(
                format: sentence,
                list(hidden),
                distance(metres: metres, locale: locale)
            ))
        }

        sentences.append(String(localized: "Scooters without range or battery info are hidden while a minimum is set."))
        return sentences.joined(separator: " ")
    }
}

/// One provider in the dock chips or in the filter sheet's provider list.
struct ScooterProviderEntry: Identifiable, Equatable, Sendable {
    let provider: ScooterProvider
    /// Scooters in view that pass the range filter, whether or not the provider is shown.
    let count: Int
    /// Included by the provider filter: the check in the filter sheet.
    let isEnabled: Bool
    /// Highlighted in the dock, which only happens while a provider filter is active.
    let isSelected: Bool
    /// A feed of the provider failed and the map holds none of its scooters in view:
    /// dashed and never selected, with a warning icon in the dock and
    /// "No data right now" in the filter sheet.
    let isDown: Bool
    /// Its scooters drawn faded in view where they were last seen, counted apart; nil without any.
    var faded: Faded? = nil
    /// It rents scooters in view, but ScootRadar no longer shows them there (meta.unsupported), as Ryde in Umeå: last
    /// in the dock, greyed, without a count and with an info symbol, never a filter nor selected, and a tap says why;
    /// in the filter sheet a greyed row, "No longer shown here".
    var isUnsupported = false
    /// It left the town in view within about a month, or its scooters are away for the season there (meta.departed,
    /// meta.onBreak): after those counted in the dock, greyed, without a count and with 👋 or ☃️ in its place, never
    /// a filter nor selected, and a tap says when it left or when it is back; in the filter sheet a greyed row, "Left
    /// this area" or "On a seasonal break".
    var away: ScooterProviderAway? = nil

    var id: String { provider.id }

    /// How many of a provider's scooters stand faded in view, before the provider filter and after
    /// the range's, when they were seen, and whether new positions of its are on their way.
    struct Faded: Equatable, Sendable {
        let count: Int
        let seenAt: Date
        let updating: Bool

        /// None of the provider's own counted, the number the chip shows instead, greyed.
        static func shown(count: Int, faded: Faded?) -> Faded? {
            count == 0 ? faded : nil
        }

        /// Under the provider's name in the panel's list: "updating…", or "last seen 14:02". Where the faded ones'
        /// number stands for the count (`shown`), the line takes the form that number takes, "1" then "position de 14:02"
        /// in French. Beside a count of live scooters it says how many the faded ones are, "2 faded, last seen 14:02", so
        /// it is never read as theirs, as on the website.
        func note(counted: Bool, now: Date = .now) -> String {
            if updating { return String(localized: "updating…") }
            return ScooterDockStatus.seenSentence(seenAt, now: now) { time in
                counted
                    ? String(localizedCounting: "\(count) faded: last seen \(time)")
                    // The sentence without its full stop, which stands after the time: "2:35 e.h.." in Icelandic.
                    : String(String(localizedCounting: "\(count) faded, last seen at \(time).").dropLast())
            }
        }

        /// What VoiceOver adds to the chip: "44 faded, last seen at 14:02, updating.", its words in the form the count
        /// takes in the language ("1 blek, sist sett…", "2 bleke, sist sett…").
        var accessibilityText: String {
            ScooterDockStatus.seenSentence(seenAt) { time in
                updating
                    ? String(localizedCounting: "\(count) faded, last seen at \(time), updating.")
                    : String(localizedCounting: "\(count) faded, last seen at \(time).")
            }
        }
    }

    /// "Bird: no data right now", the accessibility label of a down chip.
    var downLabel: String {
        String(format: String(localized: "%@: no data right now"), provider.name)
    }

    /// The entry of a provider ScootRadar no longer shows here: nothing counted, nothing to filter.
    static func unsupported(_ provider: ScooterProvider) -> ScooterProviderEntry {
        ScooterProviderEntry(
            provider: provider, count: 0, isEnabled: false, isSelected: false, isDown: false, isUnsupported: true
        )
    }

    /// "Ryde: no longer shown here", the accessibility label of the chip of a provider ScootRadar no longer shows here.
    var unsupportedLabel: String {
        String(format: String(localized: "%@: no longer shown here"), provider.name)
    }

    /// The entry of a provider gone from here or on a break: nothing counted, nothing to filter.
    static func away(_ away: ScooterProviderAway) -> ScooterProviderEntry {
        ScooterProviderEntry(
            provider: away.provider, count: 0, isEnabled: false, isSelected: false, isDown: false, away: away
        )
    }
}

/// What a tap on the chip of a provider ScootRadar no longer shows here opens: why, in an alert with OK.
struct ScooterUnsupportedExplanation: Identifiable, Equatable, Sendable {
    let provider: ScooterProvider

    var id: String { provider.id }

    /// "Ryde isn’t shown here".
    var title: String {
        String(format: String(localized: "%@ isn’t shown here"), provider.name)
    }

    /// That ScootRadar can no longer show the provider's scooters here, and that its own app still does.
    var message: String {
        String(
            format: String(
                localized: "Unfortunately, ScootRadar can no longer show %1$@’s scooters in this area. You can still find them in the %2$@ app."
            ),
            provider.name,
            provider.name
        )
    }
}

/// What a tap on the chip of a brand ScootRadar doesn't show here yet opens: that its scooters are in its own app, in
/// an alert with OK.
struct ScooterNotYetExplanation: Identifiable, Equatable, Sendable {
    let brand: ScooterNotYetBrand

    var id: String { brand.id }

    /// "Trott' isn’t on ScootRadar yet".
    var title: String {
        String(format: String(localized: "%@ isn’t on ScootRadar yet"), brand.name)
    }

    /// That the brand rents scooters here that ScootRadar can't show yet, and that its own app does.
    var message: String {
        String(
            format: String(
                localized: "%1$@ rents scooters in this area, but ScootRadar can’t show them yet. You can find them in the %2$@ app."
            ),
            brand.name,
            brand.name
        )
    }
}

/// What a tap on the chip of a provider gone from here, or on a seasonal break, opens: the day it left, or when its
/// scooters are back, in an alert with OK.
struct ScooterAwayExplanation: Identifiable, Equatable, Sendable {
    let away: ScooterProviderAway

    var id: String { away.id }

    /// "Bird has left Zürich", "Dott no longer rents scooters in Bruxelles", "Bird is on a seasonal break".
    var title: String {
        switch away.reason {
        case .departed(_, bikesStay: true):
            String(format: String(localized: "%1$@ no longer rents scooters in %2$@"), away.provider.name, away.city)
        case .departed:
            String(format: String(localized: "%1$@ has left %2$@"), away.provider.name, away.city)
        case .onBreak:
            String(format: String(localized: "%@ is on a seasonal break"), away.provider.name)
        }
    }

    /// The day it left, by day and month in the app's language and the iPhone's region ("7 December", "December 7"):
    /// a month ago at most, so no year. Or the month its scooters are back, where it is known; else that they are back
    /// once the streets are clear, or that the operator hasn't said when.
    var message: String {
        let name = away.provider.name
        switch away.reason {
        case let .departed(left, _):
            return String(
                format: String(
                    localized: "%1$@ stopped renting scooters in %2$@ on %3$@. Its scooters are no longer on the streets here."
                ),
                name,
                away.city,
                ScooterSeasonalPause.dayName(String(left.dropFirst(5)))
            )
        case let .onBreak(back, untilClear):
            if let month = back.flatMap({ Int($0.dropFirst(5).prefix(2)) }), (1...12).contains(month) {
                return String(
                    format: String(localized: "%1$@ has put its scooters away for the season in %2$@. They’re back in %3$@."),
                    name,
                    away.city,
                    ScooterSeasonalPause.monthName(month)
                )
            }
            if untilClear {
                return String(
                    format: String(
                        localized: "%1$@ has put its scooters away for the season in %2$@. They’re back once the streets are clear of snow and ice."
                    ),
                    name,
                    away.city
                )
            }
            return String(
                format: String(
                    localized: "%1$@ has put its scooters away for the season in %2$@ and hasn’t said when they’ll be back."
                ),
                name,
                away.city
            )
        }
    }
}

/// A group of the providers in the Filters, the scooters' or the bikes', each with its own ticks and counts (Desk [552]):
/// with Both chosen both, under their headings, and otherwise the one of the vehicles chosen, without a heading.
struct ScooterProviderGroup: Identifiable, Equatable, Sendable {
    let kind: ScooterFilterKind
    /// Each with its count of this kind in view and its tick in this kind's set.
    let entries: [ScooterProviderEntry]
    /// With Both chosen: "SCOOTERS" or "BIKES", with its symbol, over the group.
    let showsHeading: Bool
    /// The scooters' group ends with the brands ScootRadar doesn't show here yet, greyed, by name: "Not on ScootRadar
    /// yet", with nothing to tick.
    var notYet: [ScooterNotYetBrand] = []

    var id: String { kind.id }

    /// Nothing listed: neither a provider nor a brand not shown yet.
    var isEmpty: Bool { entries.isEmpty && notYet.isEmpty }
}

/// Why the filters leave nothing on the map, for the "hidden by your filters" card.
struct ScooterFilterSummary: Equatable, Sendable {
    /// Scooters here before filtering; nil when the response cannot tell,
    /// because the server already filtered by range or cut the list short.
    let hiddenCount: Int?
    /// The providers the map is limited to; empty when every provider is shown.
    let providers: [ScooterProvider]
    /// The minimum range in metres, a whole step of the unit shown; nil for Any.
    var minimumRange: Int? = nil
    /// The vehicles shown, whose words the card says: "1 bike hidden by your filters".
    var kinds: ScooterVehicleChoice = .scooters

    var title: String {
        guard let hiddenCount, hiddenCount > 0 else {
            return kinds.words(
                scooters: String(localized: "No scooters match your filters here"),
                bikes: String(localized: "No bikes match your filters here"),
                vehicles: String(localized: "No vehicles match your filters here")
            )
        }
        if hiddenCount == 1 {
            return kinds.words(
                scooters: String(localized: "1 scooter hidden by your filters"),
                bikes: String(localized: "1 bike hidden by your filters"),
                vehicles: String(localized: "1 vehicle hidden by your filters")
            )
        }
        return String(
            format: kinds.words(
                scooters: String(localized: "%lld scooters hidden by your filters"),
                bikes: String(localized: "%lld bikes hidden by your filters"),
                vehicles: String(localized: "%lld vehicles hidden by your filters")
            ),
            locale: ScooterLanguage.current.locale,
            Int64(hiddenCount)
        )
    }

    /// "Lime only" and "range 5 km or more", whichever apply.
    var parts: [String] {
        var parts: [String] = []
        if !providers.isEmpty {
            parts.append(String(
                format: String(localized: "%@ only"),
                providers.map(\.name).formatted(.list(type: .and).locale(ScooterLanguage.current.locale))
            ))
        }
        if let minimumRange {
            parts.append(String(
                format: String(localized: "range %@ or more"),
                ScooterRangeFilter.distance(metres: minimumRange)
            ))
        }
        return parts
    }

    /// "Lime only · range 5 km or more"
    var body: String {
        let line = parts.joined(separator: " · ")
        // The range part starts in lower case because it usually follows the providers.
        return line.prefix(1).localizedUppercase + line.dropFirst()
    }

    /// "Show all 26", or "Show all" when the count is unknown. The button resets the filters.
    var showAllTitle: String {
        guard let hiddenCount, hiddenCount > 0 else { return String(localized: "Show all") }
        return String(format: String(localized: "Show all %lld"), locale: ScooterLanguage.current.locale, Int64(hiddenCount))
    }
}
