import Foundation

/// The live catalog, scootradar.com/catalog/v1.json (docs/live-catalog.md): the brands and towns added since the app's
/// release, which the app reads at launch from the copy it saved. A file is used only if it passes the checks ("Checks"
/// in the doc); it is then merged into the build's catalog: a brand the app was built with keeps what the build has of
/// it, those the file adds are shown, counted and filtered like the others, and the file's feed IDs, areas, towns and
/// countries replace the build's.
enum ScooterLiveCatalog {
    /// The format this app reads, that of /catalog/v1.json.
    static let schema = 1
    static let path = "catalog/v\(schema).json"

    /// Why a file is not used.
    enum Problem: Error, Equatable {
        /// Not JSON, or not of the file's shapes.
        case unreadable
        /// Of another format, or without a revision.
        case schema
        /// A brand without a key, a name, initials, a colour or a feed ID, a key used twice, or an app that is not an
        /// https link with an App Store id.
        case provider(String)
        /// matcherOrder does not list every brand once.
        case matcherOrder
        /// A coordinate that is not a number, or a box whose south is north of its north or west east of its east.
        case coordinates(String)
        /// A position in systemsWithBikes that is no row of regionalSystems.
        case systemsWithBikes(Int)
        /// A town without an id, a name or a two-letter country code.
        case town(String)
        /// Fewer than nine tenths of the build's towns: a mistake, not news.
        case tooFewTowns(Int)
    }

    /// The catalog to use with the file, merged into the build's: `bundled` is the build's brands, and its towns'
    /// count. Throws the problem of a file that fails the checks.
    static func snapshot(
        from data: Data,
        bundled: [ScooterProviderDetails] = ScooterProvider.bundledDetails,
        bundledMatchers: [ScooterCatalogSnapshot.SystemIDMatcher] = ScooterProvider.bundledMatchers,
        bundledPolicies: [String: ScooterRentalLinkPolicy.ProviderPolicy] = ScooterRentalLinkPolicy.bundledPolicies,
        bundledCityCount: Int = ScooterBundledCities.cityCount
    ) throws -> ScooterCatalogSnapshot {
        let file: File
        do {
            file = try JSONDecoder().decode(File.self, from: data)
        } catch let problem as Problem {
            throw problem
        } catch {
            throw Problem.unreadable
        }
        try check(file, bundledCityCount: bundledCityCount)
        return merge(file, bundled: bundled, bundledMatchers: bundledMatchers, bundledPolicies: bundledPolicies)
    }

    // MARK: - The file

    struct File: Decodable {
        struct Provider: Decodable {
            struct App: Decodable {
                let link: String
                let appStoreId: Int
            }

            struct SystemIDs: Decodable {
                var exact: [String]?
                var prefixes: [String]?
            }

            struct Rental: Decodable {
                var schemes: [String]?
                var hosts: [String]?
            }

            let key: String
            let name: String
            let initials: String
            let color: String
            var app: App?
            /// The site of a brand without an app: from 1.5.16 on.
            var site: String?
            var systemIds: SystemIDs?
            var rental: Rental?
            var switzerland: Bool?
        }

        struct SwissArea: Decodable {
            let center: [Double]
            let bounds: [Double]
            let providers: [String]
            /// Those of them that rent bikes there: since 22 December 2026.
            var bikes: [String]?
        }

        /// ["moin", south, west, north, east].
        struct Area: Decodable {
            let provider: String
            let bounds: [Double]

            init(from decoder: any Decoder) throws {
                var row = try decoder.unkeyedContainer()
                provider = try row.decode(String.self)
                var bounds: [Double] = []
                while !row.isAtEnd { bounds.append(try row.decode(Double.self)) }
                self.bounds = bounds
            }
        }

        struct Pause: Decodable {
            let from: String
            let until: String
            let timeZone: String
        }

        struct Feed: Decodable {
            let id: String
            var pause: Pause?
        }

        struct City: Decodable {
            let id: String
            let name: String
            let countryCode: String
            let center: [Double]
            let bounds: [Double]
            var pauses: [Pause]?
            var feeds: [Feed]?
        }

        struct Countries: Decodable {
            struct Credit: Decodable {
                let title: String
                let url: String
            }

            struct Region: Decodable {
                let name: String
                var names: [String: String]?
                let latitude: Double
                let longitude: Double
            }

            let anchors: [String: [Double]]
            let credits: [Credit]
            let regionTotals: [String: [String: Region]]
        }

        let revision: String
        let schema: Int
        let providers: [Provider]
        let matcherOrder: [String]
        let swissAreas: [SwissArea]
        let regionalSystems: [Area]
        /// The rows of regionalSystems, from 0, whose app rents bikes there too: since 22 December 2026.
        let systemsWithBikes: [Int]?
        let bikeAreas: [Area]
        let cities: [City]
        let bikeCities: [City]
        /// The towns whose every bike share closes for the season: since 23 December 2026.
        let bikeSeasons: [City]?
        let countries: Countries

        private enum CodingKeys: String, CodingKey {
            case revision, schema, providers, matcherOrder, swissAreas, regionalSystems, systemsWithBikes, bikeAreas, cities, bikeCities,
                bikeSeasons, countries
        }

        /// The format first: a file of another one is told apart from one this app cannot read.
        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            guard (try? container.decode(Int.self, forKey: .schema)) == ScooterLiveCatalog.schema,
                  let revision = try? container.decode(String.self, forKey: .revision) else { throw Problem.schema }
            schema = ScooterLiveCatalog.schema
            self.revision = revision
            providers = try container.decode([Provider].self, forKey: .providers)
            matcherOrder = try container.decode([String].self, forKey: .matcherOrder)
            swissAreas = try container.decode([SwissArea].self, forKey: .swissAreas)
            regionalSystems = try container.decode([Area].self, forKey: .regionalSystems)
            systemsWithBikes = try container.decodeIfPresent([Int].self, forKey: .systemsWithBikes)
            bikeAreas = try container.decode([Area].self, forKey: .bikeAreas)
            cities = try container.decode([City].self, forKey: .cities)
            bikeCities = try container.decode([City].self, forKey: .bikeCities)
            bikeSeasons = try container.decodeIfPresent([City].self, forKey: .bikeSeasons)
            countries = try container.decode(Countries.self, forKey: .countries)
        }
    }

    // MARK: - Checks

    /// The doc's checks, but for the format's, which decoding made: every brand, its app, matcherOrder, every
    /// coordinate and box, every town, and their number.
    static func check(_ file: File, bundledCityCount: Int) throws {
        var keys = Set<String>()
        for provider in file.providers {
            let key = provider.key
            guard isKey(key), keys.insert(key).inserted else { throw Problem.provider(key) }
            guard !provider.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  !provider.initials.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  rgb(provider.color) != nil else { throw Problem.provider(key) }
            // An exact ID or a prefix, none empty: an empty prefix would claim every feed.
            let ids = (provider.systemIds?.exact ?? []) + (provider.systemIds?.prefixes ?? [])
            guard !ids.isEmpty, !ids.contains(where: \.isEmpty) else { throw Problem.provider(key) }
            if let app = provider.app {
                guard operatorApp(app) != nil else { throw Problem.provider(key) }
            }
        }
        guard file.matcherOrder.count == keys.count, Set(file.matcherOrder) == keys else { throw Problem.matcherOrder }

        for area in file.swissAreas {
            try checkPoint(area.center, "a Swiss area's centre")
            try checkBox(area.bounds, "a Swiss area")
        }
        for area in file.regionalSystems { try checkBox(area.bounds, "\(area.provider)'s area") }
        if let position = file.systemsWithBikes?.first(where: { !file.regionalSystems.indices.contains($0) }) {
            throw Problem.systemsWithBikes(position)
        }
        for area in file.bikeAreas { try checkBox(area.bounds, "\(area.provider)'s bike area") }
        for town in file.cities + file.bikeCities + (file.bikeSeasons ?? []) {
            guard !town.id.isEmpty, !town.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  town.countryCode.count == 2,
                  town.countryCode.unicodeScalars.allSatisfy({ ("A"..."Z").contains($0) || ("a"..."z").contains($0) }) else {
                throw Problem.town(town.id)
            }
            try checkPoint(town.center, town.id)
            try checkBox(town.bounds, town.id)
        }
        for (country, anchor) in file.countries.anchors { try checkPoint(anchor, "\(country)'s anchor") }
        for (country, regions) in file.countries.regionTotals {
            for (code, region) in regions where !(region.latitude.isFinite && region.longitude.isFinite) {
                throw Problem.coordinates("\(country):\(code)")
            }
        }
        // At least as many towns as the build has, less a tenth.
        guard file.cities.count * 10 >= bundledCityCount * 9 else { throw Problem.tooFewTowns(file.cities.count) }
    }

    private static func checkPoint(_ point: [Double], _ name: String) throws {
        guard point.count == 2, point.allSatisfy(\.isFinite) else { throw Problem.coordinates(name) }
    }

    /// South, west, north, east: south no further north than north, west no further east than east.
    private static func checkBox(_ box: [Double], _ name: String) throws {
        guard box.count == 4, box.allSatisfy(\.isFinite), box[0] <= box[2], box[1] <= box[3] else {
            throw Problem.coordinates(name)
        }
    }

    /// A brand's key, as data/providers.json's: ^[a-z][a-z0-9_]*$.
    static func isKey(_ key: String) -> Bool {
        guard let first = key.unicodeScalars.first, ("a"..."z").contains(first) else { return false }
        return key.unicodeScalars.allSatisfy { ("a"..."z").contains($0) || ("0"..."9").contains($0) || $0 == "_" }
    }

    /// "#055169" as 0x055169.
    static func rgb(_ color: String) -> UInt32? {
        guard color.count == 7, color.first == "#",
              color.dropFirst().unicodeScalars.allSatisfy({ $0.properties.isASCIIHexDigit }) else { return nil }
        return UInt32(color.dropFirst(), radix: 16)
    }

    /// An https link on a host name and a positive App Store id.
    static func operatorApp(_ app: File.Provider.App) -> ScooterProvider.OperatorApp? {
        guard app.appStoreId > 0, app.link.lowercased().hasPrefix("https://"),
              let link = URL(string: app.link), link.scheme == "https", link.user == nil, link.password == nil,
              let host = link.host(), isHostName(host) else { return nil }
        return ScooterProvider.OperatorApp(link: link, appStore: ScooterProviderDetails.appStorePage(app.appStoreId))
    }

    /// The site of a brand the file adds: https on a host name, with no port, user or query (siteProblem in
    /// scripts/rental-links.mjs). One that is not is left out, and the brand's card has Directions alone: a site is no
    /// reason to refuse the file.
    static func operatorSite(_ provider: File.Provider) -> URL? {
        guard provider.app == nil, let site = provider.site, site.hasPrefix("https://"), let link = URL(string: site),
              link.scheme == "https", link.user == nil, link.password == nil, link.port == nil, link.query == nil, link.fragment == nil,
              let host = link.host(), isRentalHost(host) else { return nil }
        return link
    }

    // MARK: - Rental links of a brand the file adds

    /// Schemes no operator's app claims, which a browser or the phone itself runs: NOT_APP_SCHEMES in
    /// scripts/rental-links.mjs.
    static let notAppSchemes: Set<String> = [
        "http", "https", "javascript", "vbscript", "data", "file", "blob", "about", "content", "intent",
        "tel", "telprompt", "sms", "smsto", "mms", "mailto", "facetime", "facetime-audio", "facetime-group",
        "itms", "itms-apps", "itms-appss", "itms-services", "market", "android-app", "shortcuts", "prefs", "app-prefs",
        "ftp", "sftp", "ssh", "smb", "afp", "vnc", "ws", "wss",
    ]

    /// The deep-link services operators' links go through, under which every app they serve has a name: LINK_SERVICES
    /// in scripts/rental-links.mjs.
    static let linkServices: Set<String> = [
        "app.link", "test-app.link", "bnc.lt", "adj.st", "go.link", "onelink.me", "sng.link", "page.link", "smart.link",
    ]

    /// A lower-case scheme of an operator's app, as RENTAL_SCHEME in scripts/rental-links.mjs has it, and none of
    /// notAppSchemes.
    static func isAppScheme(_ scheme: String) -> Bool {
        guard let first = scheme.unicodeScalars.first, ("a"..."z").contains(first) else { return false }
        return scheme.unicodeScalars.allSatisfy { ("a"..."z").contains($0) || ("0"..."9").contains($0) || "+.-".unicodeScalars.contains($0) }
            && !notAppSchemes.contains(scheme)
    }

    /// A host an operator's links may be on, with its subdomains: a lower-case host name, as RENTAL_HOST in
    /// scripts/rental-links.mjs has it, and not a deep-link service's own. Without the Public Suffix List the website
    /// checks with, it needs two labels at least and a last one of letters, as a top-level domain has.
    static func isRentalHost(_ host: String) -> Bool {
        isHostName(host) && !linkServices.contains(host)
    }

    private static func isHostName(_ host: String) -> Bool {
        let labels = host.split(separator: ".", omittingEmptySubsequences: false)
        guard labels.count >= 2, let last = labels.last,
              last.unicodeScalars.allSatisfy({ ("a"..."z").contains($0) }) else { return false }
        return labels.allSatisfy { label in
            !label.isEmpty && label.unicodeScalars.allSatisfy { ("a"..."z").contains($0) || ("0"..."9").contains($0) || $0 == "-" }
        }
    }

    /// A brand's rental links, those that pass alone; none if none does, and its "Open in" opens its app.
    static func rentalPolicy(_ rental: File.Provider.Rental?) -> ScooterRentalLinkPolicy.ProviderPolicy? {
        let schemes = Set((rental?.schemes ?? []).filter(isAppScheme))
        let hosts = Set((rental?.hosts ?? []).filter(isRentalHost))
        guard !schemes.isEmpty || !hosts.isEmpty else { return nil }
        return ScooterRentalLinkPolicy.ProviderPolicy(schemes: schemes, httpsHosts: hosts)
    }

    // MARK: - Merge

    /// The build's catalog with the file's: see the type's comment.
    static func merge(
        _ file: File,
        bundled: [ScooterProviderDetails],
        bundledMatchers: [ScooterCatalogSnapshot.SystemIDMatcher],
        bundledPolicies: [String: ScooterRentalLinkPolicy.ProviderPolicy]
    ) -> ScooterCatalogSnapshot {
        var known = Dictionary(bundled.map { ($0.key, ScooterProvider($0)) }, uniquingKeysWith: { first, _ in first })
        var providers = bundled.map { ScooterProvider($0) }
        var policies = bundledPolicies
        for provider in file.providers where known[provider.key] == nil {
            // Checked: its colour reads, and its app is an https link with an App Store id.
            let details = ScooterProviderDetails(
                key: provider.key, name: provider.name, initials: provider.initials, rgb: rgb(provider.color) ?? 0,
                app: provider.app.flatMap(operatorApp), site: operatorSite(provider), isLive: true
            )
            let added = ScooterProvider(details)
            known[provider.key] = added
            providers.append(added)
            policies[provider.key] = rentalPolicy(provider.rental)
        }

        // The file's feed IDs in its order, then the build's of a brand the file lacks, whose copy is older than the
        // app: its feeds are still told.
        let byKey = Dictionary(file.providers.map { ($0.key, $0) }, uniquingKeysWith: { first, _ in first })
        var matchers: [ScooterCatalogSnapshot.SystemIDMatcher] = file.matcherOrder.compactMap { key in
            guard let provider = known[key], let ids = byKey[key]?.systemIds else { return nil }
            return (provider, (ids.exact ?? []).map { $0.lowercased() }, (ids.prefixes ?? []).map { $0.lowercased() })
        }
        matchers += bundledMatchers.filter { byKey[$0.provider.rawValue] == nil }

        // An area that names a brand the app doesn't know, even after the merge, is left out.
        let swissAreas = file.swissAreas.compactMap { area -> ScooterProviderCoverage.SwissArea? in
            let named = area.providers.compactMap { known[$0] }
            guard named.count == area.providers.count else { return nil }
            return ScooterProviderCoverage.SwissArea(
                center: point(area.center), bounds: box(area.bounds), providers: named, bikes: area.bikes?.compactMap { known[$0] }
            )
        }
        let areas = { (rows: [File.Area]) in rows.compactMap { row in known[row.provider].map { ($0, box(row.bounds)) } } }
        let cities = file.cities.map(city)

        return ScooterCatalogSnapshot(
            revision: file.revision,
            providers: providers,
            matchers: matchers,
            rentalPolicies: policies,
            swissAreas: swissAreas,
            regionalSystems: areas(file.regionalSystems),
            systemsWithBikes: file.systemsWithBikes.map { positions in areas(positions.map { file.regionalSystems[$0] }) },
            bikeAreas: areas(file.bikeAreas),
            swissProviders: file.providers.filter { $0.switzerland == true }.compactMap { known[$0.key] },
            cities: cities,
            bikeCities: file.bikeCities.map(city),
            bikeSeasons: (file.bikeSeasons ?? []).map(city),
            cityCount: cities.count,
            countryCount: Set(cities.map(\.countryCode)).count,
            countryAnchors: file.countries.anchors.mapValues { (latitude: $0[0], longitude: $0[1]) },
            // Only those whose address opens: the credits list makes a link of each.
            countryCredits: file.countries.credits.compactMap { credit in
                guard let url = URL(string: credit.url), ["https", "http"].contains(url.scheme ?? "") else { return nil }
                return (title: credit.title, url: credit.url)
            },
            regionTotals: file.countries.regionTotals.mapValues { regions in
                regions.mapValues { region in
                    ScooterRegion(name: region.name, names: region.names ?? [:], latitude: region.latitude, longitude: region.longitude)
                }
            }
        )
    }

    private static func point(_ values: [Double]) -> GeoPoint {
        GeoPoint(latitude: values[0], longitude: values[1])
    }

    private static func box(_ values: [Double]) -> GeoBounds {
        GeoBounds(south: values[0], west: values[1], north: values[2], east: values[3])
    }

    private static func pause(_ pause: File.Pause) -> ScooterSeasonalPause {
        ScooterSeasonalPause(from: pause.from, until: pause.until, timeZone: pause.timeZone)
    }

    private static func city(_ city: File.City) -> ScooterCity {
        ScooterCity(
            id: city.id, name: city.name, countryCode: city.countryCode, center: point(city.center), bounds: box(city.bounds),
            pauses: (city.pauses ?? []).map(pause),
            feeds: (city.feeds ?? []).map { ScooterCityFeed(id: $0.id, pause: $0.pause.map(pause)) }
        )
    }
}
