import CoreLocation
import Foundation
import MapKit
import Synchronization
import XCTest
@testable import ScootRadar

/// The live catalog (docs/live-catalog.md): the website's file read as the app reads it, the checks that keep a bad
/// one out, the merge with this build's catalog, the copy installed at launch, the fetch every 6 hours with its ETag,
/// the filters' rule for a brand it adds, and its use counter. Nothing here asks the network.
@MainActor
final class ScooterLiveCatalogTests: XCTestCase {
    override func tearDown() async throws {
        ScooterCatalog.replaceForTesting(with: nil)
        ScooterAnalytics.shared.dataObserver = nil
    }

    // MARK: - The website's file

    /// public/catalog/v1.json is written with ProviderCatalog.generated.swift by the same script, from the same files:
    /// read as the app reads it, it is this build's catalog, to the last town.
    func testTheWebsitesFileIsThisBuildsCatalog() throws {
        let data = try Self.websiteFile()
        let file = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let snapshot = try ScooterLiveCatalog.snapshot(from: data)
        let bundled = ScooterCatalogSnapshot.bundled

        XCTAssertEqual(snapshot.revision, file["revision"] as? String)
        XCTAssertNil(bundled.revision)
        XCTAssertEqual(snapshot.providers, bundled.providers)
        XCTAssertTrue(snapshot.liveProviders.isEmpty)
        XCTAssertEqual(snapshot.matchers.map(\.provider), bundled.matchers.map(\.provider))
        XCTAssertEqual(snapshot.matchers.map(\.exact), bundled.matchers.map(\.exact))
        XCTAssertEqual(snapshot.matchers.map(\.prefixes), bundled.matchers.map(\.prefixes))
        XCTAssertEqual(snapshot.rentalPolicies, bundled.rentalPolicies)
        XCTAssertEqual(snapshot.swissAreas, bundled.swissAreas)
        XCTAssertEqual(snapshot.regionalSystems.map(\.0), bundled.regionalSystems.map(\.0))
        XCTAssertEqual(snapshot.regionalSystems.map(\.1), bundled.regionalSystems.map(\.1))
        XCTAssertEqual(snapshot.systemsWithBikes?.map(\.0), bundled.systemsWithBikes?.map(\.0))
        XCTAssertEqual(snapshot.systemsWithBikes?.map(\.1), bundled.systemsWithBikes?.map(\.1))
        XCTAssertGreaterThan(bundled.systemsWithBikes?.count ?? 0, 1_000)
        XCTAssertEqual(snapshot.bikeAreas.map(\.0), bundled.bikeAreas.map(\.0))
        XCTAssertEqual(snapshot.bikeAreas.map(\.1), bundled.bikeAreas.map(\.1))
        XCTAssertEqual(snapshot.swissProviders, bundled.swissProviders)
        XCTAssertEqual(snapshot.cities, bundled.cities)
        XCTAssertEqual(snapshot.bikeCities, bundled.bikeCities)
        XCTAssertEqual(snapshot.bikeSeasons, bundled.bikeSeasons)
        XCTAssertTrue(bundled.bikeSeasons.contains { $0.id == "lt:Vilnius" })
        XCTAssertEqual(snapshot.cityCount, ScooterBundledCities.cityCount)
        XCTAssertEqual(snapshot.countryCount, ScooterBundledCities.countryCount)
        XCTAssertEqual(snapshot.countryAnchors.keys.sorted(), bundled.countryAnchors.keys.sorted())
        for (country, anchor) in bundled.countryAnchors {
            XCTAssertEqual(snapshot.countryAnchors[country]?.latitude, anchor.latitude, country)
            XCTAssertEqual(snapshot.countryAnchors[country]?.longitude, anchor.longitude, country)
        }
        XCTAssertEqual(snapshot.countryCredits.map(\.title), bundled.countryCredits.map(\.title))
        XCTAssertEqual(snapshot.countryCredits.map(\.url), bundled.countryCredits.map(\.url))
        XCTAssertEqual(snapshot.regionTotals, bundled.regionTotals)
        for systemID in ["lime_zurich", "moin_de_rostock", "bolt_oslo", "publibike", "ZEUS_SCOOTERS_X"] {
            XCTAssertEqual(snapshot.provider(forSystemID: systemID), bundled.provider(forSystemID: systemID), systemID)
        }
        XCTAssertEqual(snapshot.provider(forSystemID: "moin_de_stralsund"), .moin)
    }

    /// The tests run on the build's catalog, whatever a run of the app kept on the Simulator, and it is the same one
    /// however often it is read.
    func testTheTestsRunOnTheBuildsCatalogInstalledOnce() {
        XCTAssertTrue(ScooterCatalog.current === ScooterCatalogSnapshot.bundled)
        XCTAssertTrue(ScooterCatalog.installAtLaunch() === ScooterCatalog.current)
        XCTAssertEqual(ScooterProvider.allCases, ScooterCatalogSnapshot.bundled.providers)
        XCTAssertEqual(ScooterProvider(rawValue: "lime"), .lime)
        XCTAssertNil(ScooterProvider(rawValue: "zzz_test"))
    }

    // MARK: - Checks

    func testAFileOfAnotherFormatOrNotOfItsShapesIsRefused() throws {
        assertRefused(Data("not json".utf8), .unreadable)
        assertRefused(Data("[]".utf8), .unreadable)
        assertRefused(Data("{}".utf8), .schema)
        assertRefused(try catalog { $0["schema"] = 2 }, .schema)
        assertRefused(try catalog { $0["schema"] = "1" }, .schema)
        assertRefused(try catalog { $0["revision"] = nil }, .schema)
        assertRefused(try catalog { $0["revision"] = 5 }, .schema)
        assertRefused(try catalog { $0["providers"] = nil }, .unreadable)
        assertRefused(try catalog { $0["countries"] = nil }, .unreadable)
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0[0]["center"] = "47,8" } }, .unreadable)
    }

    func testFieldsAddedSinceAreIgnored() throws {
        let data = try catalog { json in
            json["future"] = ["anything": true]
            Self.edit(&json, "providers") { $0[0]["future"] = 1 }
            Self.edit(&json, "cities") { $0[0]["future"] = [1, 2] }
        }
        XCTAssertNoThrow(try ScooterLiveCatalog.snapshot(from: data))
    }

    func testEachBrandNeedsAKeyANameInitialsAColourAndAFeedID() throws {
        func refused(_ change: @escaping ([String: Any]) -> [String: Any], file: StaticString = #filePath, line: UInt = #line) throws {
            let data = try catalog(adding: change(Self.zzz))
            assertRefused(data, .provider(change(Self.zzz)["key"] as? String ?? ""), file: file, line: line)
        }
        XCTAssertNoThrow(try ScooterLiveCatalog.snapshot(from: try catalog(adding: Self.zzz)))
        try refused { $0.merging(["key": "Zzz_test"]) { _, new in new } }
        try refused { $0.merging(["key": "9zzz"]) { _, new in new } }
        try refused { $0.merging(["key": "zzz-test"]) { _, new in new } }
        try refused { $0.merging(["key": ""]) { _, new in new } }
        try refused { $0.merging(["name": " "]) { _, new in new } }
        try refused { $0.merging(["initials": ""]) { _, new in new } }
        try refused { $0.merging(["color": "#12345"]) { _, new in new } }
        try refused { $0.merging(["color": "#12345g"]) { _, new in new } }
        try refused { $0.merging(["color": "123456"]) { _, new in new } }
        try refused { $0.merging(["systemIds": ["exact": [], "prefixes": []]]) { _, new in new } }
        try refused { $0.filter { $0.key != "systemIds" } }
        // An empty prefix would claim every feed.
        try refused { $0.merging(["systemIds": ["prefixes": [""]]]) { _, new in new } }
        try refused { $0.merging(["app": ["link": "http://zzz-test.example/", "appStoreId": 123]]) { _, new in new } }
        try refused { $0.merging(["app": ["link": "https://zzz-test.example/", "appStoreId": 0]]) { _, new in new } }
        try refused { $0.merging(["app": ["link": "https://1.2.3.4/", "appStoreId": 123]]) { _, new in new } }
        try refused { $0.merging(["app": ["link": "https://localhost/", "appStoreId": 123]]) { _, new in new } }
        try refused { $0.merging(["app": ["link": "zzztest://open", "appStoreId": 123]]) { _, new in new } }
        // A key used twice: the brand's own, or one of the build's.
        assertRefused(try catalog(adding: Self.zzz, Self.zzz), .provider("zzz_test"))
        assertRefused(try catalog(adding: Self.zzz.merging(["key": "lime"]) { _, new in new }), .provider("lime"))
    }

    func testMatcherOrderListsEveryBrandOnce() throws {
        assertRefused(try catalog { json in json["matcherOrder"] = (json["matcherOrder"] as? [String])?.dropLast().map { $0 } }, .matcherOrder)
        assertRefused(try catalog { json in
            let order = json["matcherOrder"] as? [String] ?? []
            json["matcherOrder"] = Array(order.dropLast()) + [order[0]]
        }, .matcherOrder)
        assertRefused(try catalog { json in json["matcherOrder"] = (json["matcherOrder"] as? [String] ?? []) + ["ghost"] }, .matcherOrder)
        // A brand added without its place in the order.
        assertRefused(try catalog { json in
            Self.edit(&json, "providers") { $0.append(Self.zzz) }
        }, .matcherOrder)
    }

    func testEveryPointAndBoxIsOfItsShapeAndRightWayRound() throws {
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0[3]["bounds"] = [47.6, 8.4, 47.3, 8.6] } }, .coordinates("ch:biel"))
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0[3]["bounds"] = [47.3, 8.6, 47.6, 8.4] } }, .coordinates("ch:biel"))
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0[3]["center"] = [47.3, 8.6, 1] } }, .coordinates("ch:biel"))
        assertRefused(try catalog { json in Self.edit(&json, "bikeCities") { $0[0]["bounds"] = [1, 2, 3] } }, .coordinates("ch:Fribourg"))
        assertRefused(try catalog { json in Self.edit(&json, "swissAreas") { $0[0]["bounds"] = [47.6, 9.2, 47.5, 9.3] } }, .coordinates("a Swiss area"))
        assertRefused(try catalog { json in Self.edit(&json, "swissAreas") { $0[0]["center"] = [47.5] } }, .coordinates("a Swiss area's centre"))
        assertRefused(try catalog { json in
            var rows = json["regionalSystems"] as? [[Any]] ?? []
            rows[0] = ["lime", 47.5, 8.6, 47.4, 8.7]
            json["regionalSystems"] = rows
        }, .coordinates("lime's area"))
        assertRefused(try catalog { json in
            var rows = json["bikeAreas"] as? [[Any]] ?? []
            rows[0] = ["publibike", 47.3, 8.4, 47.4]
            json["bikeAreas"] = rows
        }, .coordinates("publibike's bike area"))
        assertRefused(try catalog { json in
            var countries = json["countries"] as? [String: Any] ?? [:]
            var anchors = countries["anchors"] as? [String: Any] ?? [:]
            anchors["ch"] = [46.8]
            countries["anchors"] = anchors
            json["countries"] = countries
        }, .coordinates("ch's anchor"))
    }

    /// The rows of regionalSystems whose app rents bikes there too are named by position.
    func testASystemWithBikesIsARowOfTheRegionalSystems() throws {
        let rows = ScooterCatalogSnapshot.bundled.regionalSystems.count
        XCTAssertNoThrow(try ScooterLiveCatalog.snapshot(from: try catalog { $0["systemsWithBikes"] = [0, rows - 1] }))
        assertRefused(try catalog { $0["systemsWithBikes"] = [0, rows] }, .systemsWithBikes(rows))
        assertRefused(try catalog { $0["systemsWithBikes"] = [-1] }, .systemsWithBikes(-1))
        assertRefused(try catalog { $0["systemsWithBikes"] = ["0"] }, .unreadable)
    }

    func testEveryTownHasAnIDANameAndATwoLetterCountry() throws {
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0[3]["countryCode"] = "CHE" } }, .town("ch:biel"))
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0[3]["countryCode"] = "C1" } }, .town("ch:biel"))
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0[3]["name"] = "" } }, .town("ch:biel"))
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0[3]["id"] = "" } }, .town(""))
        assertRefused(try catalog { json in Self.edit(&json, "bikeCities") { $0[0]["countryCode"] = "" } }, .town("ch:Fribourg"))
        assertRefused(try catalog { json in Self.edit(&json, "bikeSeasons") { $0[0]["name"] = " " } }, .town("no:Trondheim"))
        // A file from before 23 December 2026 has none: the app then tells no season of bikes.
        XCTAssertEqual(try ScooterLiveCatalog.snapshot(from: try catalog { $0["bikeSeasons"] = nil }).bikeSeasons, [])
    }

    /// A file that lost most of its towns is a mistake, not news: nine tenths of the build's are enough.
    func testAFileWithFewerThanNineTenthsOfTheBuildsTownsIsRefused() throws {
        let enough = (ScooterBundledCities.cityCount * 9 + 9) / 10
        XCTAssertNoThrow(try ScooterLiveCatalog.snapshot(from: try catalog { json in
            Self.edit(&json, "cities") { $0 = Array($0.prefix(enough)) }
        }))
        assertRefused(try catalog { json in Self.edit(&json, "cities") { $0 = Array($0.prefix(enough - 1)) } }, .tooFewTowns(enough - 1))
    }

    // MARK: - Merge

    /// A brand the app was built with keeps its name, initials, colour, app and rental links; its feed IDs are the
    /// file's, so a prefix added since works.
    func testABrandOfTheBuildKeepsItsOwnButTakesTheFilesFeedIDs() throws {
        let snapshot = try ScooterLiveCatalog.snapshot(from: try catalog { json in
            Self.edit(&json, "providers") { rows in
                let lime = rows.firstIndex { $0["key"] as? String == "lime" }!
                rows[lime]["name"] = "Lime from the file"
                rows[lime]["initials"] = "LF"
                rows[lime]["color"] = "#000000"
                rows[lime]["app"] = ["link": "https://elsewhere.example/", "appStoreId": 1]
                rows[lime]["rental"] = ["schemes": ["elsewhere"], "hosts": ["elsewhere.example"]]
                rows[lime]["systemIds"] = ["exact": ["limecity"], "prefixes": ["lime", "newlime"]]
            }
        })
        let lime = try XCTUnwrap(snapshot.details["lime"])
        XCTAssertEqual(lime.name, ScooterProvider.lime.name)
        XCTAssertEqual(lime.initials, ScooterProvider.lime.shortName)
        XCTAssertEqual(lime.rgb, ScooterProvider.lime.details.rgb)
        XCTAssertEqual(lime.app, ScooterProvider.lime.app)
        XCTAssertFalse(lime.isLive)
        XCTAssertEqual(snapshot.rentalPolicies["lime"], ScooterRentalLinkPolicy.bundledPolicies["lime"])
        XCTAssertEqual(snapshot.provider(forSystemID: "newlime_oslo"), .lime)
        XCTAssertEqual(snapshot.provider(forSystemID: "LimeCity"), .lime)
        XCTAssertNil(ScooterCatalogSnapshot.bundled.provider(forSystemID: "newlime_oslo"))
    }

    /// The file's matchers in its order: the first that matches tells the brand.
    func testFeedIDsAreMatchedInTheFilesOrder() throws {
        let data = try catalog(adding: Self.zzz.merging(["systemIds": ["prefixes": ["lime_z"]]]) { _, new in new })
        let snapshot = try ScooterLiveCatalog.snapshot(from: data)
        let file = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        XCTAssertEqual(snapshot.matchers.map(\.provider.rawValue), file["matcherOrder"] as? [String])
        // zzz_test is first in the order: Lime's feed in Zürich is told as it.
        XCTAssertEqual(snapshot.provider(forSystemID: "lime_zurich")?.rawValue, "zzz_test")
        XCTAssertEqual(snapshot.provider(forSystemID: "lime_paris"), .lime)
    }

    /// A copy older than the app may lack a brand the app was built with: the brand stays, with its feed IDs.
    func testABrandOfTheBuildMissingFromTheFileKeepsItsFeedIDs() throws {
        let pony = try XCTUnwrap(ScooterProvider.bundledMatchers.first { $0.provider == .pony })
        let ponyPrefix = try XCTUnwrap(pony.prefixes.first)
        let ponyFeed = pony.exact.first ?? "\(ponyPrefix)_somewhere"
        let snapshot = try ScooterLiveCatalog.snapshot(from: try catalog { json in
            Self.edit(&json, "providers") { $0.removeAll { $0["key"] as? String == "pony" } }
            json["matcherOrder"] = (json["matcherOrder"] as? [String])?.filter { $0 != "pony" }
        })
        XCTAssertTrue(snapshot.providers.contains(.pony))
        XCTAssertEqual(snapshot.provider(forSystemID: ponyFeed), .pony)
        XCTAssertEqual(snapshot.matchers.last?.provider, .pony)
    }

    /// An area naming a brand the app doesn't know, even after the merge, is left out; the rest stay.
    func testAnAreaNamingAnUnknownBrandIsDropped() throws {
        let bundled = ScooterCatalogSnapshot.bundled
        let snapshot = try ScooterLiveCatalog.snapshot(from: try catalog { json in
            Self.edit(&json, "swissAreas") { $0[0]["providers"] = ["bolt", "ghost"] }
            var regional = json["regionalSystems"] as? [[Any]] ?? []
            regional.append(["ghost", 1, 2, 3, 4])
            json["regionalSystems"] = regional
            var bike = json["bikeAreas"] as? [[Any]] ?? []
            bike.insert(["ghost", 1, 2, 3, 4], at: 0)
            json["bikeAreas"] = bike
        })
        XCTAssertEqual(snapshot.swissAreas, Array(bundled.swissAreas.dropFirst()))
        XCTAssertEqual(snapshot.regionalSystems.map(\.0), bundled.regionalSystems.map(\.0))
        XCTAssertEqual(snapshot.bikeAreas.map(\.0), bundled.bikeAreas.map(\.0))
    }

    /// Which systems rent bikes is read before a row naming an unknown brand is dropped, so the positions still mean
    /// the file's rows. A file that doesn't say, as one kept from before 22 December 2026, lists every app with Bikes
    /// alone, as the app did then.
    func testTheSystemsWithBikesAreTheFilesRowsAndAFileWithoutThemListsEveryApp() throws {
        let oslo = GeoBounds(south: 59.9, west: 10.72, north: 59.92, east: 10.78)
        XCTAssertEqual(ScooterProviderCoverage.bikeProviders(in: oslo), [.oslo_bysykkel])

        let ghost = try ScooterLiveCatalog.snapshot(from: try catalog { json in
            var regional = json["regionalSystems"] as? [[Any]] ?? []
            regional.insert(["ghost", 59.8, 10.6, 60, 10.9], at: 0)
            regional.insert(["voi", 59.8, 10.6, 60, 10.9], at: 1)
            json["regionalSystems"] = regional
            json["systemsWithBikes"] = [0, 1]
        })
        XCTAssertEqual(ghost.systemsWithBikes?.map(\.0), [.voi])
        ScooterCatalog.replaceForTesting(with: ghost)
        XCTAssertEqual(ScooterProviderCoverage.bikeProviders(in: oslo), [.voi, .oslo_bysykkel])

        let older = try ScooterLiveCatalog.snapshot(from: try catalog { json in
            json["systemsWithBikes"] = nil
            Self.edit(&json, "swissAreas") { rows in for index in rows.indices { rows[index]["bikes"] = nil } }
        })
        XCTAssertNil(older.systemsWithBikes)
        ScooterCatalog.replaceForTesting(with: older)
        XCTAssertEqual(ScooterProviderCoverage.bikeProviders(in: oslo), ScooterProviderCoverage.providers(in: oslo, bikes: true))
        let zurich = GeoBounds(south: 47.37, west: 8.53, north: 47.385, east: 8.55)
        XCTAssertEqual(ScooterProviderCoverage.bikeProviders(in: zurich), ScooterProviderCoverage.providers(in: zurich, bikes: true))
    }

    /// The towns, areas and countries are the file's, whole: one gone since the release is gone, one added is there.
    func testTownsAndCountriesAreTheFiles() throws {
        let snapshot = try ScooterLiveCatalog.snapshot(from: try catalog { json in
            Self.edit(&json, "cities") { rows in
                rows.removeAll { $0["id"] as? String == "ch:biel" }
                rows.append(["id": "zz:zedtown", "name": "Zedtown", "countryCode": "ZZ", "center": [10.5, 10.5], "bounds": [10, 10, 11, 11]])
            }
            var countries = json["countries"] as? [String: Any] ?? [:]
            countries["credits"] = [
                ["title": "Zed data", "url": "https://zed.example/data"],
                ["title": "A script", "url": "javascript:alert(1)"],
            ]
            json["countries"] = countries
        })
        XCTAssertFalse(snapshot.cities.contains { $0.id == "ch:biel" })
        XCTAssertEqual(snapshot.cities.last?.name, "Zedtown")
        XCTAssertEqual(snapshot.cityCount, ScooterBundledCities.cityCount)
        XCTAssertEqual(snapshot.countryCount, ScooterBundledCities.countryCount + 1)
        XCTAssertEqual(snapshot.countryCredits.map(\.title), ["Zed data"])
    }

    /// A brand the file adds keeps the rental links that pass scripts/rental-links.mjs's checks alone; one with none
    /// that pass has none, and its "Open in" opens its app.
    func testANewBrandsRentalLinksAreThoseThatPassTheChecks() {
        typealias Rental = ScooterLiveCatalog.File.Provider.Rental
        let policy = ScooterLiveCatalog.rentalPolicy(Rental(
            schemes: ["zzztest", "https", "tel", "intent", "Bad", "9zzz", "zzz+test.v-2"],
            hosts: ["zzz-test.example", "app.link", "localhost", "1.2.3.4", "rides.zzz.app.link", "UPPER.example",
                    "zzz.example.", "zzz..example", "zzz.example:443", "zzz.123"]
        ))
        XCTAssertEqual(policy?.schemes, ["zzztest", "zzz+test.v-2"])
        XCTAssertEqual(policy?.httpsHosts, ["zzz-test.example", "rides.zzz.app.link"])
        XCTAssertNil(ScooterLiveCatalog.rentalPolicy(Rental(schemes: ["https"], hosts: ["onelink.me"])))
        XCTAssertNil(ScooterLiveCatalog.rentalPolicy(nil))
        for service in ScooterLiveCatalog.linkServices {
            XCTAssertFalse(ScooterLiveCatalog.isRentalHost(service), service)
        }
        for scheme in ScooterLiveCatalog.notAppSchemes {
            XCTAssertFalse(ScooterLiveCatalog.isAppScheme(scheme), scheme)
        }
    }

    /// A brand without an app gives its site: https on a host name, with no port, user or query. Any other is left out,
    /// and the brand stays.
    func testABrandsSiteIsHTTPSOnAHostNameAndOnlyWithoutAnApp() throws {
        func site(_ value: Any) throws -> URL? {
            var brand = Self.zzzWithSite("")
            brand["site"] = value
            let snapshot = try ScooterLiveCatalog.snapshot(from: try catalog(adding: brand))
            return try XCTUnwrap(snapshot.liveProviders.first).site
        }
        XCTAssertEqual(try site("https://bikes.example/rent")?.absoluteString, "https://bikes.example/rent")
        for wrong in [
            "", "bikes.example", "http://bikes.example/", "zzztest://rent", "javascript:alert(1)", "https://localhost/",
            "https://1.2.3.4/", "https://app.link/", "https://me@bikes.example/", "https://bikes.example:8443/",
            "https://bikes.example/?from=map", "https://bikes.example/#rent", " https://bikes.example/",
        ] {
            XCTAssertNil(try site(wrong), wrong)
        }

        // Beside an app it is not used, and no brand of the build has one it was not built with.
        let both = Self.zzz.merging(["site": "https://bikes.example/"]) { _, new in new }
        let snapshot = try ScooterLiveCatalog.snapshot(from: try catalog(adding: both))
        XCTAssertNil(snapshot.liveProviders.first?.site)
        XCTAssertNotNil(snapshot.liveProviders.first?.app)
        for brand in ScooterCatalogSnapshot.bundled.providers where brand.site != nil {
            XCTAssertNil(brand.app, brand.rawValue)
            XCTAssertEqual(brand.site?.scheme, "https", brand.rawValue)
        }
    }

    // MARK: - End to end

    /// A brand added after the release, with an exact feed ID and a prefix, a regional system and a town, as the app
    /// shows it once the launch has installed the file.
    func testABrandAddedAfterTheReleaseIsShownCountedAndOpensLikeTheOthers() throws {
        let snapshot = try ScooterLiveCatalog.snapshot(from: try Self.zzzCatalog())
        ScooterCatalog.replaceForTesting(with: snapshot)

        let zzz = try XCTUnwrap(ScooterProvider(rawValue: "zzz_test"))
        XCTAssertEqual(zzz.name, "Zed Test")
        XCTAssertEqual(zzz.shortName, "Zt")
        XCTAssertTrue(zzz.isLive)
        XCTAssertFalse(ScooterProvider.lime.isLive)
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        XCTAssertTrue(zzz.uiColor.getRed(&red, green: &green, blue: &blue, alpha: &alpha))
        XCTAssertEqual([red, green, blue, alpha].map { Int(($0 * 255).rounded()) }, [0x12, 0x34, 0x56, 255])
        XCTAssertEqual(zzz.app?.link.absoluteString, "https://zzz-test.example/open")
        XCTAssertEqual(zzz.app?.appStore.absoluteString, "https://apps.apple.com/app/id123")

        XCTAssertEqual(ScooterProvider.allCases.count, ScooterCatalogSnapshot.bundled.providers.count + 1)
        XCTAssertEqual(ScooterProvider.allCases.last, zzz)
        XCTAssertEqual(Array(ScooterProvider.allCases.dropLast()), ScooterCatalogSnapshot.bundled.providers)
        XCTAssertEqual(snapshot.liveProviders, [zzz])

        XCTAssertEqual(ScooterProvider.provider(forSystemID: "zzz_test_zedtown"), zzz)
        XCTAssertEqual(ScooterProvider.provider(forSystemID: "ZZZ_EXACT_FEED"), zzz)
        XCTAssertEqual(ScooterProvider.provider(forSystemID: "lime_zurich"), .lime)

        let zedtown = GeoBounds(south: 10.4, west: 10.4, north: 10.6, east: 10.6)
        XCTAssertEqual(ScooterProviderCoverage.providers(in: zedtown), [zzz])
        XCTAssertTrue(ScooterProviderCoverage.contains(latitude: 10.5, longitude: 10.5))
        XCTAssertTrue(ScooterCityCatalog.cities.contains { $0.id == "zz:zedtown" })
        XCTAssertTrue(ScooterCityCatalog.contains(latitude: 10.5, longitude: 10.5))
        XCTAssertEqual(ScooterCityCatalog.cityCount, ScooterBundledCities.cityCount + 1)
        XCTAssertEqual(ScooterCityCatalog.countryCount, ScooterBundledCities.countryCount + 1)
        XCTAssertEqual(ScooterCityCatalog.nearest(to: GeoPoint(latitude: 10.5, longitude: 10.5), count: 1).first?.city.name, "Zedtown")

        XCTAssertNotNil(ScooterRentalLinkPolicy.safeURL(provider: "zzz_test", value: "zzztest://ride/1"))
        XCTAssertNotNil(ScooterRentalLinkPolicy.safeURL(provider: "zzz_test", value: "https://go.zzz-test.example/ride/1"))
        XCTAssertNotNil(ScooterRentalLinkPolicy.safeURL(provider: "zzz_test", value: "https://rides.zzz.app.link/x"))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "zzz_test", value: "https://other.app.link/x"))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "zzz_test", value: "tel:123"))
        XCTAssertNil(ScooterRentalLinkPolicy.safeURL(provider: "lime", value: "zzztest://ride/1"))

        XCTAssertEqual(ScooterCatalog.analyticsKind(of: "zzz_test"), "live")
        XCTAssertNil(ScooterCatalog.analyticsKind(of: "lime"))
        XCTAssertNil(ScooterCatalog.analyticsKind(of: "ghost"))
        XCTAssertNil(ScooterCatalog.analyticsKind(of: nil))

        // Back on the build's, it is gone.
        ScooterCatalog.replaceForTesting(with: nil)
        XCTAssertNil(ScooterProvider(rawValue: "zzz_test"))
        XCTAssertNil(ScooterProvider.provider(forSystemID: "zzz_test_zedtown"))
        XCTAssertNil(ScooterCatalog.analyticsKind(of: "zzz_test"))
    }

    /// Its scooters are in the dock with their count, and a card of one opened says `kind: live`.
    func testTheMapCountsANewBrandsScootersAndItsCardsSayLive() async throws {
        ScooterCatalog.replaceForTesting(with: try ScooterLiveCatalog.snapshot(from: try Self.zzzCatalog()))
        let zzz = try XCTUnwrap(ScooterProvider(rawValue: "zzz_test"))
        var selections: [[String: String]] = []
        ScooterAnalytics.shared.dataObserver = { name, data in
            if name == "vehicle_select" { selections.append(data) }
        }
        let api = CatalogStubAPI(vehicles: [
            Self.scooter(id: "z1", provider: "zzz_test"),
            Self.scooter(id: "z2", provider: "zzz_test"),
            Self.scooter(id: "l1", provider: "lime"),
        ])
        let model = makeModel(api: api, defaults: isolatedDefaults())
        model.userLocation = GeoPoint(latitude: 47.3769, longitude: 8.5417)
        model.refresh()
        let loaded = await waitUntil { await api.calls() >= 1 && model.lastUpdated != nil && !model.isLoading }
        XCTAssertTrue(loaded)

        XCTAssertEqual(model.dockChips.first { $0.provider == zzz }?.count, 2)
        XCTAssertEqual(model.dockChips.first { $0.provider == .lime }?.count, 1)

        model.selectScooter("zzz_test:z1")
        model.selectScooter("lime:l1")
        XCTAssertEqual(selections.map { $0["kind"] }, ["live", nil])
        XCTAssertEqual(selections.map { $0["provider"] }, ["zzz_test", "lime"])
    }

    // MARK: - A brand the map meets

    /// Of a file fetched while the app runs, a brand the map meets is taken whole and nothing else: the other brand it
    /// adds, its towns and its countries wait for the next launch.
    func testOnlyTheBrandMetIsTakenFromAFileFetchedMeanwhile() throws {
        let other = Self.zzz.merging(["key": "zzz_other", "name": "Other", "systemIds": ["prefixes": ["zzz_other"]]]) { _, new in new }
        let longer = Self.zzz.merging(["systemIds": ["prefixes": ["lime_zed"]]]) { _, new in new }
        let fetched = try ScooterLiveCatalog.snapshot(from: try Self.catalog(adding: longer, other) { json in
            json["regionalSystems"] = (json["regionalSystems"] as? [[Any]] ?? []) + [["zzz_other", 20, 20, 21, 21], ["zzz_test", 10, 10, 11, 11]]
            json["bikeAreas"] = (json["bikeAreas"] as? [[Any]] ?? []) + [["zzz_test", 12, 12, 13, 13], ["zzz_other", 22, 22, 23, 23]]
            Self.edit(&json, "cities") {
                $0.append(["id": "zz:zedtown", "name": "Zedtown", "countryCode": "ZZ", "center": [10.5, 10.5], "bounds": [10, 10, 11, 11]])
            }
        })
        let bundled = ScooterCatalogSnapshot.bundled
        let catalog = try XCTUnwrap(bundled.adding(["zzz_test", "lime", "ghost"], from: fetched))

        let zzz = try XCTUnwrap(fetched.providers.first { $0.rawValue == "zzz_test" })
        XCTAssertEqual(catalog.providers, bundled.providers + [zzz])
        XCTAssertEqual(catalog.liveProviders, [zzz])
        XCTAssertEqual(catalog.details["zzz_test"]?.name, "Zed Test")
        XCTAssertNil(catalog.details["zzz_other"])
        XCTAssertEqual(catalog.rentalPolicies["zzz_test"], fetched.rentalPolicies["zzz_test"])
        XCTAssertEqual(catalog.rentalPolicies.count, bundled.rentalPolicies.count + 1)
        XCTAssertEqual(catalog.regionalSystems.count, bundled.regionalSystems.count + 1)
        XCTAssertEqual(catalog.regionalSystems.last?.0, zzz)
        XCTAssertEqual(catalog.bikeAreas.count, bundled.bikeAreas.count + 1)
        XCTAssertEqual(catalog.bikeAreas.last?.0, zzz)
        XCTAssertEqual(catalog.swissAreas, bundled.swissAreas)
        XCTAssertEqual(catalog.cities, bundled.cities)
        XCTAssertEqual(catalog.cityCount, bundled.cityCount)
        XCTAssertNil(catalog.revision)
        // Its feed IDs are tried before Lime's, as the file has them.
        XCTAssertEqual(catalog.provider(forSystemID: "lime_zed_town"), zzz)
        XCTAssertEqual(catalog.provider(forSystemID: "lime_zurich"), .lime)
        XCTAssertNil(catalog.provider(forSystemID: "zzz_other_town"))

        // The second brand met is added to the first, before it as in the file or not.
        let both = try XCTUnwrap(catalog.adding(["zzz_other"], from: fetched))
        XCTAssertEqual(both.liveProviders.map(\.rawValue), ["zzz_test", "zzz_other"])
        XCTAssertEqual(both.matchers.map(\.provider), fetched.matchers.map(\.provider))

        XCTAssertNil(bundled.adding(["lime", "ghost"], from: fetched))
        XCTAssertNil(catalog.adding(["zzz_test"], from: fetched))
    }

    /// A Swiss operator is added to its towns' lists, with its bikes.
    func testASwissBrandMetIsAddedToItsTowns() throws {
        let fetched = try ScooterLiveCatalog.snapshot(from: try Self.catalog(adding: Self.zzz.merging(["switzerland": true]) { _, new in new }) { json in
            Self.edit(&json, "swissAreas") { areas in
                areas[0]["providers"] = (areas[0]["providers"] as? [String] ?? []) + ["zzz_test"]
                areas[0]["bikes"] = (areas[0]["bikes"] as? [String] ?? []) + ["zzz_test"]
            }
        })
        let bundled = ScooterCatalogSnapshot.bundled
        let catalog = try XCTUnwrap(bundled.adding(["zzz_test"], from: fetched))
        XCTAssertEqual(catalog.swissProviders.map(\.rawValue), bundled.swissProviders.map(\.rawValue) + ["zzz_test"])
        XCTAssertEqual(catalog.swissAreas, fetched.swissAreas)
        XCTAssertNotEqual(catalog.swissAreas[0], bundled.swissAreas[0])
        XCTAssertEqual(Array(catalog.swissAreas.dropFirst()), Array(bundled.swissAreas.dropFirst()))
    }

    /// Put on the map since the catalog in use was saved, a brand has its name, chip, button and links as soon as the
    /// website's catalog comes, with the same vehicles on the map; the others stay as they are.
    func testABrandTheMapMeetsIsTakenFromTheWebsiteAtOnce() async throws {
        let fetched = try ScooterLiveCatalog.snapshot(from: try Self.zzzCatalog())
        // Installs the build's, in place of which the brand is added.
        ScooterCatalog.replaceForTesting(with: .bundled)
        let station = ScooterBikeStation(
            id: "zzz:1", provider: "zzz_test", name: "Central", latitude: 47.3769, longitude: 8.5417, bikes: 2, ebikes: 0, docks: 4
        )
        let api = CatalogStubAPI(vehicles: [
            Self.scooter(id: "z1", provider: "zzz_test"), Self.scooter(id: "z2", provider: "zzz_test"), Self.scooter(id: "l1", provider: "lime"),
        ], stations: [station])
        let website = BrandWebsite()
        let model = makeModel(api: api, defaults: isolatedDefaults(), brandCatalog: website.catalog)
        model.refresh()
        let asked = await waitUntil { website.asked == [["zzz_test"]] && !model.isLoading }
        XCTAssertTrue(asked)
        XCTAssertEqual(model.visibleCount, 3)
        XCTAssertEqual(model.dockChips.first { $0.provider == .lime }?.count, 1)
        XCTAssertFalse(model.dockChips.contains { $0.provider.rawValue == "zzz_test" })
        let bike = try XCTUnwrap(model.mapScooters.first { $0.id == "zzz_test:z1" })
        XCTAssertFalse(bike.opensRental)
        XCTAssertFalse(station.opensInApp)
        model.selectScooter(bike.id)
        let selection = model.providerSelection

        website.answer(fetched)
        let learned = await waitUntil { model.brandsRevision == 1 }
        XCTAssertTrue(learned)
        // On in the filters by itself: the phone gives no tick, as it does for the rider's own choice.
        let withBrand = model.providerSelection
        XCTAssertNotEqual(withBrand.scooters, selection.scooters)
        XCTAssertFalse(ScooterMapModel.ProviderSelection.isChosen(selection, withBrand))
        let zzz = try XCTUnwrap(ScooterProvider(rawValue: "zzz_test"))
        XCTAssertEqual(model.dockChips.first { $0.provider == zzz }?.count, 2)
        XCTAssertEqual(model.dockChips.first { $0.provider == .lime }?.count, 1)
        XCTAssertEqual(model.visibleCount, 3)
        XCTAssertTrue(model.allProvidersSelected)
        XCTAssertFalse(model.hasActiveFilters)
        XCTAssertEqual(model.selectedScooterID, bike.id)
        XCTAssertEqual(bike.providerInfo?.name, "Zed Test")
        XCTAssertEqual(bike.operatorApp?.appStore.absoluteString, "https://apps.apple.com/app/id123")
        XCTAssertEqual(station.providerName, "Zed Test")
        XCTAssertTrue(station.opensInApp)
        XCTAssertEqual(ScooterCatalog.analyticsKind(of: "zzz_test"), "live")
        // The rest of the file waits for the next launch.
        XCTAssertFalse(ScooterCityCatalog.cities.contains { $0.id == "zz:zedtown" })

        // Known now, it is asked for no more.
        model.refresh()
        let loaded = await waitUntil { await api.calls() == 2 && !model.isLoading }
        XCTAssertTrue(loaded)
        XCTAssertEqual(website.asked, [["zzz_test"]])
        XCTAssertEqual(model.brandsRevision, 1)
        model.toggle(provider: .lime)
        XCTAssertTrue(ScooterMapModel.ProviderSelection.isChosen(withBrand, model.providerSelection))
    }

    /// A website without the brand leaves the map as it is, and the next answer asks again.
    func testABrandTheWebsiteLacksIsAskedForWithTheNextAnswer() async throws {
        ScooterCatalog.replaceForTesting(with: .bundled)
        let api = CatalogStubAPI(vehicles: [Self.scooter(id: "z1", provider: "zzz_test")])
        let website = BrandWebsite()
        website.answer(nil)
        let model = makeModel(api: api, defaults: isolatedDefaults(), brandCatalog: website.catalog)
        model.refresh()
        let asked = await waitUntil { website.asked.count == 1 && !model.isLoading }
        XCTAssertTrue(asked)
        XCTAssertEqual(model.visibleCount, 1)
        XCTAssertEqual(model.brandsRevision, 0)
        let again = await waitUntil {
            if !model.isLoading { model.refresh() }
            return website.asked.count >= 2
        }
        XCTAssertTrue(again)
        XCTAssertNil(ScooterProvider(rawValue: "zzz_test"))
    }

    /// In the filters it is on, as at a launch that knows it, beside those turned off; one app alone stays alone, and a
    /// brand turned off at an earlier launch stays off.
    func testABrandTheMapMeetsKeepsTheRidersFilters() async throws {
        let fetched = try ScooterLiveCatalog.snapshot(from: try Self.zzzCatalog())
        func model(_ keep: (UserDefaults) -> Void) async -> (model: ScooterMapModel, defaults: UserDefaults) {
            ScooterCatalog.replaceForTesting(with: .bundled)
            let defaults = isolatedDefaults()
            defaults.set(true, forKey: "disabled-providers-checked")
            keep(defaults)
            let website = BrandWebsite()
            website.answer(fetched)
            let model = makeModel(
                api: CatalogStubAPI(vehicles: [Self.scooter(id: "z1", provider: "zzz_test")]), defaults: defaults, brandCatalog: website.catalog
            )
            model.refresh()
            let learned = await waitUntil { model.brandsRevision == 1 }
            XCTAssertTrue(learned)
            return (model, defaults)
        }

        let (filtered, defaults) = await model { $0.set(["voi"], forKey: "disabled-providers") }
        let zzz = try XCTUnwrap(ScooterProvider(rawValue: "zzz_test"))
        XCTAssertEqual(filtered.enabledProviders, Set(ScooterProvider.allCases).subtracting([.voi]))
        XCTAssertEqual(filtered.enabledBikeProviders, Set(ScooterProvider.allCases).subtracting([.voi]))
        XCTAssertEqual(filtered.visibleCount, 1)
        XCTAssertEqual(defaults.array(forKey: "disabled-providers") as? [String], ["voi"])
        XCTAssertEqual(defaults.array(forKey: "disabled-bike-providers") as? [String], ["voi"])

        let (alone, aloneDefaults) = await model { $0.set("lime", forKey: "only-provider") }
        XCTAssertEqual(alone.enabledProviders, [.lime])
        XCTAssertEqual(alone.enabledBikeProviders, [.lime])
        XCTAssertEqual(alone.visibleCount, 0)
        XCTAssertEqual(aloneDefaults.string(forKey: "only-provider"), "lime")

        // Its bikes alone, as with Bikes: its bikes stay alone, and the brand's scooters are on.
        let (bikesAlone, bikesAloneDefaults) = await model { $0.set("lime", forKey: "only-bike-provider") }
        XCTAssertEqual(bikesAlone.enabledProviders, Set(ScooterProvider.allCases))
        XCTAssertEqual(bikesAlone.enabledBikeProviders, [.lime])
        XCTAssertEqual(bikesAloneDefaults.string(forKey: "only-bike-provider"), "lime")
        XCTAssertEqual((bikesAloneDefaults.array(forKey: "disabled-bike-providers") as? [String])?.contains("zzz_test"), true)

        let (off, offDefaults) = await model { $0.set(["zzz_test"], forKey: "disabled-providers") }
        XCTAssertFalse(off.enabledProviders.contains(zzz))
        XCTAssertEqual(off.visibleCount, 0)
        XCTAssertEqual(offDefaults.array(forKey: "disabled-providers") as? [String], ["zzz_test"])
    }

    /// The markers on the map take the brand's name and colours where they stand.
    func testTheMarkersOfABrandLearnedAreDrawnAgain() throws {
        ScooterCatalog.replaceForTesting(with: .bundled)
        let scooter = Self.scooter(id: "z1", provider: "zzz_test")
        let group = ScooterCluster(id: "15:1:1", latitude: 47.3769, longitude: 8.5417, count: 12, providers: ["zzz_test": 12])
        let station = ScooterBikeStation(
            id: "zzz:1", provider: "zzz_test", name: "Central", latitude: 47.3769, longitude: 8.5417, bikes: 2, ebikes: 0, docks: 4
        )
        let bay = ScooterParking(
            id: "bay", provider: "zzz_test", name: "Central", latitude: 47.3769, longitude: 8.5417, mandatory: false
        )
        func parent(_ brandsRevision: Int) -> ScooterMapView {
            ScooterMapView(
                scooters: [scooter], scooterRevision: 1, clusters: [group], clusterRevision: 1, usesServerClusters: false,
                mapStyle: .quiet, showsUserLocation: false, focusRequest: nil, destination: nil, selectedScooterID: nil,
                onRegionChange: { _, _, _ in }, onSelectionChange: { _ in }, brandsRevision: brandsRevision
            )
        }
        let coordinator = ScooterMapView.Coordinator(parent: parent(0))
        let map = MarkerMapView(frame: CGRect(x: 0, y: 0, width: 390, height: 844))
        func update() {
            coordinator.redrawForBrands(on: map)
            coordinator.reconcile([scooter], revision: 1, on: map)
            coordinator.reconcile([group], revision: 1, on: map)
            coordinator.reconcileLastSeen([scooter], [group], revision: 1, on: map)
            coordinator.reconcileParking([bay], on: map)
            coordinator.reconcileStations([station], on: map)
            coordinator.updateStationLooks(on: map)
        }
        update()
        for annotation in map.annotations {
            let view: MKAnnotationView = switch annotation {
            case is ScooterMapAnnotation: ScooterAnnotationView(annotation: annotation, reuseIdentifier: nil)
            case is ScooterServerClusterAnnotation: ScooterClusterAnnotationView(annotation: annotation, reuseIdentifier: nil)
            case is ScooterStationAnnotation: ScooterStationSignView(annotation: annotation, reuseIdentifier: nil)
            case is ScooterLastSeenAnnotation: ScooterLastSeenView(annotation: annotation, reuseIdentifier: nil)
            default: MKMarkerAnnotationView(annotation: annotation, reuseIdentifier: nil)
            }
            map.views[ObjectIdentifier(annotation)] = view
        }
        update()
        func view<View: MKAnnotationView>(_: View.Type) throws -> View {
            try XCTUnwrap(map.views.values.compactMap { $0 as? View }.first)
        }
        let light = try view(ScooterAnnotationView.self)
        XCTAssertNil(light.art?.provider)
        XCTAssertEqual(light.accessibilityLabel, "Zzz Test scooter")
        XCTAssertNil(try view(ScooterClusterAnnotationView.self).art?.provider)
        XCTAssertNil(try view(ScooterStationSignView.self).look?.provider)

        ScooterCatalog.add(["zzz_test"], from: try ScooterLiveCatalog.snapshot(from: try Self.zzzCatalog()))
        let zzz = try XCTUnwrap(ScooterProvider(rawValue: "zzz_test"))
        coordinator.parent = parent(1)
        update()
        XCTAssertEqual(light.art?.provider, zzz)
        XCTAssertEqual(light.accessibilityLabel, "Zed Test scooter")
        XCTAssertEqual(try view(ScooterClusterAnnotationView.self).art?.provider, zzz)
        XCTAssertEqual(try view(ScooterStationSignView.self).look?.provider, zzz)
        XCTAssertEqual(try view(MKMarkerAnnotationView.self).markerTintColor, zzz.uiColor)
        for case let faded as ScooterLastSeenAnnotation in map.annotations {
            switch faded.mark {
            case let .scooter(provider, _, _): XCTAssertEqual(provider, zzz)
            case let .group(_, provider, _): XCTAssertEqual(provider, zzz)
            }
        }
    }

    // MARK: - Filters

    /// A brand the file adds is on, as one new to an update is, even for a rider who turned others off; turned off,
    /// it stays off at the next launch, and its bikes stay on.
    func testANewBrandIsOnInTheFiltersAndATickOffSticks() throws {
        ScooterCatalog.replaceForTesting(with: try ScooterLiveCatalog.snapshot(from: try Self.zzzCatalog()))
        let zzz = try XCTUnwrap(ScooterProvider(rawValue: "zzz_test"))

        XCTAssertTrue(makeModel(defaults: isolatedDefaults()).enabledProviders.contains(zzz))

        let defaults = isolatedDefaults()
        defaults.set(["voi"], forKey: "disabled-providers")
        defaults.set(true, forKey: "disabled-providers-checked")
        let model = makeModel(defaults: defaults)
        XCTAssertTrue(model.enabledProviders.contains(zzz))
        XCTAssertFalse(model.enabledProviders.contains(.voi))

        model.toggle(provider: zzz, kind: .scooter)
        XCTAssertEqual(defaults.array(forKey: "disabled-providers") as? [String], ["voi", "zzz_test"])
        let relaunched = makeModel(defaults: defaults)
        XCTAssertFalse(relaunched.enabledProviders.contains(zzz))
        XCTAssertFalse(relaunched.enabledProviders.contains(.voi))
        XCTAssertTrue(relaunched.enabledBikeProviders.contains(zzz))
    }

    // MARK: - Install at launch

    func testTheLaunchInstallsTheCopyKeptIfItPassesAndDeletesItIfNot() throws {
        let store = temporaryStore()
        XCTAssertTrue(ScooterCatalog.launchSnapshot(store: store, runningTests: false) === ScooterCatalogSnapshot.bundled)
        XCTAssertTrue(ScooterCatalog.launchSnapshot(store: nil, runningTests: false) === ScooterCatalogSnapshot.bundled)

        let data = try Self.zzzCatalog()
        try store.save(data, etag: "\"v1\"")
        let installed = ScooterCatalog.launchSnapshot(store: store, runningTests: false)
        XCTAssertEqual(installed.liveProviders.map(\.rawValue), ["zzz_test"])
        XCTAssertNotNil(installed.revision)
        // Tests never read it.
        XCTAssertTrue(ScooterCatalog.launchSnapshot(store: store, runningTests: true) === ScooterCatalogSnapshot.bundled)
        XCTAssertEqual(store.read()?.data, data)

        // One that fails this build's checks is the build's, and is deleted with its ETag.
        try store.save(try catalog { $0["schema"] = 2 }, etag: "\"v2\"")
        XCTAssertTrue(ScooterCatalog.launchSnapshot(store: store, runningTests: false) === ScooterCatalogSnapshot.bundled)
        XCTAssertNil(store.read())
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.etagFile.path))
    }

    func testTheStoreKeepsTheCopyWithItsETagOutOfBackups() throws {
        let store = temporaryStore()
        XCTAssertNil(store.read())
        XCTAssertNil(store.lastAttempt())
        try store.save(Data("one".utf8), etag: "\"a\"")
        XCTAssertEqual(store.read()?.data, Data("one".utf8))
        XCTAssertEqual(store.read()?.etag, "\"a\"")
        try store.save(Data("two".utf8), etag: nil)
        XCTAssertEqual(store.read()?.data, Data("two".utf8))
        XCTAssertNil(store.read()?.etag)
        let excluded = try store.directory.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup
        XCTAssertEqual(excluded, true)
        let attempt = ScooterLiveCatalogStore.Attempt(date: Date(timeIntervalSince1970: 1_797_000_000.5), build: "4012")
        store.noteAttempt(attempt)
        XCTAssertEqual(store.lastAttempt(), attempt)
        store.discard()
        XCTAssertNil(store.read())
        XCTAssertEqual(store.lastAttempt(), attempt)
        XCTAssertTrue(ScooterLiveCatalogStore.standard?.directory.path.contains("Application Support") == true)
    }

    // MARK: - The fetch

    /// At most once every 6 hours in a process, whatever came of its last ask, and across launches once every 6 hours
    /// the website answered this build; with the ETag of the copy kept, and a 304 keeps it.
    func testTheFileIsAskedForAtMostEvery6HoursWithItsETag() async throws {
        let clock = CatalogTestClock(Date(timeIntervalSince1970: 1_797_000_000))
        let store = temporaryStore()
        let data = try Self.zzzCatalog()
        let api = CatalogStubAPI(catalog: .served(data, etag: "\"one\""))
        let updater = ScooterLiveCatalogUpdater(api: api, store: store, now: { clock.now })

        let first = await updater.refreshIfDue()
        XCTAssertEqual(first, .saved(brands: 1))
        XCTAssertEqual(store.read()?.data, data)
        XCTAssertEqual(store.read()?.etag, "\"one\"")
        let afterFirst = await updater.refreshIfDue()
        XCTAssertEqual(afterFirst, .notDue)
        clock.advance(by: 6 * 60 * 60 - 1)
        let early = await updater.refreshIfDue()
        XCTAssertEqual(early, .notDue)
        var asked = await api.etagsAsked()
        XCTAssertEqual(asked, [nil])

        clock.advance(by: 1)
        await api.answer(.notModified)
        let second = await updater.refreshIfDue()
        XCTAssertEqual(second, .notModified)
        XCTAssertEqual(store.read()?.data, data)
        XCTAssertEqual(store.read()?.etag, "\"one\"")

        // A failure makes this process wait, but not the next launch.
        clock.advance(by: 6 * 60 * 60)
        await api.answer(.failure)
        let failed = await updater.refreshIfDue()
        XCTAssertEqual(failed, .failed)
        let afterFailure = await updater.refreshIfDue()
        XCTAssertEqual(afterFailure, .notDue)
        XCTAssertEqual(store.read()?.data, data)
        let relaunched = ScooterLiveCatalogUpdater(api: api, store: store, now: { clock.now })
        await api.answer(.served(data, etag: "\"two\""))
        let afterRelaunch = await relaunched.refreshIfDue()
        XCTAssertEqual(afterRelaunch, .unchanged)
        XCTAssertEqual(store.read()?.etag, "\"two\"")
        let relaunchedAgain = await ScooterLiveCatalogUpdater(api: api, store: store, now: { clock.now }).refreshIfDue()
        XCTAssertEqual(relaunchedAgain, .notDue)

        // A clock set back before the last ask asks again.
        clock.advance(by: -60)
        await api.answer(.notModified)
        let setBack = await relaunched.refreshIfDue()
        XCTAssertEqual(setBack, .notModified)

        // A new build asks at once.
        let updated = await ScooterLiveCatalogUpdater(api: api, store: store, build: "next", now: { clock.now }).refreshIfDue()
        XCTAssertEqual(updated, .notModified)
        asked = await api.etagsAsked()
        XCTAssertEqual(asked, [nil, "\"one\"", "\"one\"", "\"one\"", "\"two\"", "\"two\""])
    }

    /// For a brand the map meets, the website is asked whatever the 6 hours, at most every 10 minutes while its file
    /// lacks it and a minute after a failure; a file on its way, or read before, serves without another ask.
    func testABrandTheMapMeetsIsAskedForWhateverThe6Hours() async throws {
        let clock = CatalogTestClock(Date(timeIntervalSince1970: 1_797_000_000))
        let store = temporaryStore()
        let api = CatalogStubAPI(catalog: .served(try Self.websiteFile(), etag: "\"one\""))
        let updater = ScooterLiveCatalogUpdater(api: api, store: store, now: { clock.now })
        _ = await updater.refreshIfDue()

        // The file just read lacks it.
        var answer = await updater.catalog(naming: ["zzz_test"])
        XCTAssertNil(answer.catalog)
        XCTAssertEqual(answer.outcome, .notDue)
        clock.advance(by: 10 * 60 - 1)
        answer = await updater.catalog(naming: ["zzz_test"])
        XCTAssertEqual(answer.outcome, .notDue)
        clock.advance(by: 1)
        await api.answer(.notModified)
        answer = await updater.catalog(naming: ["zzz_test"])
        XCTAssertNil(answer.catalog)
        XCTAssertEqual(answer.outcome, .notModified)

        clock.advance(by: 10 * 60)
        await api.answer(.failure)
        answer = await updater.catalog(naming: ["zzz_test"])
        XCTAssertEqual(answer.outcome, .failed)
        clock.advance(by: 59)
        await api.answer(.served(try Self.zzzCatalog(), etag: "\"two\""))
        answer = await updater.catalog(naming: ["zzz_test"])
        XCTAssertEqual(answer.outcome, .notDue)
        clock.advance(by: 1)
        answer = await updater.catalog(naming: ["zzz_test"])
        XCTAssertEqual(answer.outcome, .saved(brands: 1))
        XCTAssertNotNil(answer.catalog?.details["zzz_test"])
        XCTAssertEqual(store.read()?.etag, "\"two\"")

        // Read already, and the 6 hours start again from there.
        answer = await updater.catalog(naming: ["zzz_test", "ghost"])
        XCTAssertNotNil(answer.catalog?.details["zzz_test"])
        XCTAssertEqual(answer.outcome, .notDue)
        clock.advance(by: 6 * 60 * 60 - 1)
        let early = await updater.refreshIfDue()
        XCTAssertEqual(early, .notDue)
        let asked = await api.etagsAsked()
        XCTAssertEqual(asked, [nil, "\"one\"", "\"one\"", "\"one\""])

        // As the app opens: the map's first answer comes while the file is on its way.
        let slow = CatalogStubAPI(catalog: .served(try Self.zzzCatalog(), etag: nil), delay: .milliseconds(50))
        let opening = ScooterLiveCatalogUpdater(api: slow, store: temporaryStore(), now: { clock.now })
        async let refreshed = opening.refreshIfDue()
        let onItsWay = await waitUntil { await slow.etagsAsked().count == 1 }
        XCTAssertTrue(onItsWay)
        answer = await opening.catalog(naming: ["zzz_test"])
        XCTAssertNotNil(answer.catalog)
        XCTAssertEqual(answer.outcome, .notDue)
        let outcome = await refreshed
        XCTAssertEqual(outcome, .saved(brands: 1))
        let slowAsks = await slow.etagsAsked()
        XCTAssertEqual(slowAsks, [nil])
    }

    /// A file that fails the checks is not kept: the copy kept stays.
    func testAFileThatFailsTheChecksIsNotKept() async throws {
        let clock = CatalogTestClock(Date(timeIntervalSince1970: 1_797_000_000))
        let store = temporaryStore()
        let kept = try Self.websiteFile()
        try store.save(kept, etag: "\"kept\"")
        let api = CatalogStubAPI(catalog: .served(try catalog { $0["schema"] = 2 }, etag: "\"bad\""))
        let updater = ScooterLiveCatalogUpdater(api: api, store: store, now: { clock.now })

        let outcome = await updater.refreshIfDue()
        XCTAssertEqual(outcome, .invalid)
        XCTAssertEqual(store.read()?.data, kept)
        XCTAssertEqual(store.read()?.etag, "\"kept\"")

        clock.advance(by: 6 * 60 * 60)
        await api.answer(.served(kept, etag: nil))
        let same = await updater.refreshIfDue()
        XCTAssertEqual(same, .unchanged)
        XCTAssertNil(store.read()?.etag)

        // The website's own file adds no brand to this build.
        clock.advance(by: 6 * 60 * 60)
        let newer = try catalog { json in Self.edit(&json, "cities") { $0.removeLast() } }
        await api.answer(.served(newer, etag: "\"new\""))
        let saved = await updater.refreshIfDue()
        XCTAssertEqual(saved, .saved(brands: 0))
    }

    func testWithNowhereToKeepItTheFileIsNotAskedFor() async {
        let api = CatalogStubAPI(catalog: .notModified)
        let outcome = await ScooterLiveCatalogUpdater(api: api, store: nil).refreshIfDue()
        XCTAssertEqual(outcome, .notDue)
        let asked = await api.etagsAsked()
        XCTAssertEqual(asked, [])
    }

    /// The website's static file, with the ETag; a 304 to an ask with one; no view, pass nor coordinates.
    func testTheAPIAsksForTheStaticFileWithItsETag() async throws {
        let session = CatalogNetworkSession(statusCode: 200, data: Data("{}".utf8), headers: ["ETag": "W/\"abc\""])
        let api = ScooterAPI(baseURL: URL(string: "https://example.test")!, session: session)
        let download = try await api.liveCatalog(ifNoneMatch: nil)
        XCTAssertEqual(download, ScooterLiveCatalogDownload(data: Data("{}".utf8), etag: "W/\"abc\""))
        let first = await session.lastRequest
        var request = try XCTUnwrap(first)
        XCTAssertEqual(request.url?.absoluteString, "https://example.test/catalog/v1.json")
        XCTAssertNil(request.value(forHTTPHeaderField: "If-None-Match"))
        XCTAssertNil(request.value(forHTTPHeaderField: "X-Scooter-View"))
        XCTAssertNil(request.value(forHTTPHeaderField: "X-Scooter-Pass"))

        let notModified = CatalogNetworkSession(statusCode: 304, data: Data(), headers: [:])
        let asked = try await ScooterAPI(baseURL: URL(string: "https://example.test")!, session: notModified)
            .liveCatalog(ifNoneMatch: "W/\"abc\"")
        XCTAssertNil(asked)
        let second = await notModified.lastRequest
        request = try XCTUnwrap(second)
        XCTAssertEqual(request.value(forHTTPHeaderField: "If-None-Match"), "W/\"abc\"")

        // A 304 asked for nothing is an error, as any status but 2xx.
        do {
            _ = try await ScooterAPI(baseURL: URL(string: "https://example.test")!, session: notModified).liveCatalog(ifNoneMatch: nil)
            XCTFail("A 304 without an ETag asked is not an answer")
        } catch ScooterAPIError.httpStatus(304) {}
        let missing = CatalogNetworkSession(statusCode: 404, data: Data(), headers: [:])
        do {
            _ = try await ScooterAPI(baseURL: URL(string: "https://example.test")!, session: missing).liveCatalog(ifNoneMatch: "x")
            XCTFail("A 404 is not an answer")
        } catch ScooterAPIError.httpStatus(404) {}
    }

    // MARK: - Use counter

    func testACopyKeptAndAFileRefusedAreCounted() {
        let analytics = ScooterAnalytics(defaults: isolatedDefaults(), identity: nil, sends: false)
        var events: [(name: String?, data: [String: String])] = []
        var values: [Int?] = []
        analytics.observer = { _, value in values.append(value) }
        analytics.dataObserver = { name, data in events.append((name, data)) }

        ScooterLiveCatalogUpdater.report(.saved(brands: 2), to: analytics)
        ScooterLiveCatalogUpdater.report(.invalid, to: analytics)
        for quiet: ScooterLiveCatalogUpdater.Outcome in [.notDue, .notModified, .unchanged, .failed] {
            ScooterLiveCatalogUpdater.report(quiet, to: analytics)
        }
        XCTAssertEqual(events.map(\.name), ["catalog_update", "catalog_update"])
        XCTAssertEqual(events.map { $0.data["result"] }, ["saved", "invalid"])
        XCTAssertEqual(values, [2, nil])
    }

    // MARK: - Helpers

    /// The website's file, public/catalog/v1.json, from this checkout.
    static func websiteFile() throws -> Data {
        let root = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent() // ScootRadarTests
            .deletingLastPathComponent() // ios
            .deletingLastPathComponent()
        return try Data(contentsOf: root.appending(path: "public/catalog/v1.json"))
    }

    /// A brand the build doesn't have, with an exact feed ID, a prefix, an app and rental links, some of which fail
    /// the checks.
    static let zzz: [String: Any] = [
        "key": "zzz_test", "name": "Zed Test", "initials": "Zt", "color": "#123456",
        "app": ["link": "https://zzz-test.example/open", "appStoreId": 123, "googlePlayId": "zzz.test"],
        "systemIds": ["exact": ["zzz_exact_feed"], "prefixes": ["zzz_test"]],
        "rental": ["schemes": ["zzztest", "https"], "hosts": ["zzz-test.example", "rides.zzz.app.link", "app.link"]],
    ]

    /// zzz_test with its site instead of an app and rental links.
    static func zzzWithSite(_ site: String) -> [String: Any] {
        zzz.filter { !["app", "rental"].contains($0.key) }.merging(["site": site]) { _, new in new }
    }

    /// The website's file with zzz_test, a regional system of it and a town where it runs.
    static func zzzCatalog(_ brand: [String: Any] = zzz) throws -> Data {
        try catalog(adding: brand) { json in
            var regional = json["regionalSystems"] as? [[Any]] ?? []
            regional.append(["zzz_test", 10, 10, 11, 11])
            json["regionalSystems"] = regional
            edit(&json, "cities") {
                $0.append(["id": "zz:zedtown", "name": "Zedtown", "countryCode": "ZZ", "center": [10.5, 10.5], "bounds": [10, 10, 11, 11],
                           "feeds": [["id": "zz:zzz_test_zedtown"]]])
            }
        }
    }

    /// The website's file, changed, with the brands given added first in matcherOrder.
    static func catalog(adding providers: [String: Any]..., change: (inout [String: Any]) -> Void = { _ in }) throws -> Data {
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: websiteFile()) as? [String: Any])
        edit(&json, "providers") { $0 += providers }
        json["matcherOrder"] = providers.compactMap { $0["key"] as? String } + (json["matcherOrder"] as? [String] ?? [])
        change(&json)
        return try JSONSerialization.data(withJSONObject: json)
    }

    private func catalog(_ change: (inout [String: Any]) -> Void) throws -> Data {
        try Self.catalog(change: change)
    }

    private func catalog(adding providers: [String: Any]...) throws -> Data {
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: Self.websiteFile()) as? [String: Any])
        Self.edit(&json, "providers") { $0 += providers }
        json["matcherOrder"] = providers.compactMap { $0["key"] as? String } + (json["matcherOrder"] as? [String] ?? [])
        return try JSONSerialization.data(withJSONObject: json)
    }

    static func edit(_ json: inout [String: Any], _ key: String, _ change: (inout [[String: Any]]) -> Void) {
        var rows = json[key] as? [[String: Any]] ?? []
        change(&rows)
        json[key] = rows
    }

    private func assertRefused(
        _ data: Data, _ problem: ScooterLiveCatalog.Problem, file: StaticString = #filePath, line: UInt = #line
    ) {
        XCTAssertThrowsError(try ScooterLiveCatalog.snapshot(from: data), file: file, line: line) { error in
            XCTAssertEqual(error as? ScooterLiveCatalog.Problem, problem, file: file, line: line)
        }
    }

    private func temporaryStore() -> ScooterLiveCatalogStore {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: "ScooterLiveCatalogTests-\(UUID().uuidString)", directoryHint: .isDirectory)
        addTeardownBlock { try? FileManager.default.removeItem(at: directory) }
        return ScooterLiveCatalogStore(directory: directory)
    }

    private func isolatedDefaults() -> UserDefaults {
        let suite = "ScooterLiveCatalogTests-\(UUID().uuidString)"
        addTeardownBlock { UserDefaults().removePersistentDomain(forName: suite) }
        return UserDefaults(suiteName: suite)!
    }

    /// Without the cities' zones, as ScooterMapModelTests' maps.
    private func makeModel(
        api: any ScooterAPIClient = CatalogStubAPI(),
        defaults: UserDefaults,
        brandCatalog: @escaping @MainActor (Set<String>) async -> ScooterCatalogSnapshot? = { _ in nil }
    ) -> ScooterMapModel {
        ScooterMapModel(
            api: api, locationManager: CLLocationManager(), defaults: defaults, brandCatalog: brandCatalog, builtInZones: []
        )
    }

    private static func scooter(id: String, provider: String) -> Scooter {
        Scooter(
            provider: provider, latitude: 47.3769, longitude: 8.5417, battery: 80, rangeMeters: nil, vehicleID: id,
            deepLink: nil, rentalURIs: nil, distanceMeters: 0, kind: .scooter, stationID: nil
        )
    }

    private func waitUntil(attempts: Int = 200, condition: @escaping () async -> Bool) async -> Bool {
        for _ in 0 ..< attempts {
            if await condition() { return true }
            try? await Task.sleep(for: .milliseconds(10))
        }
        return false
    }
}

private final class CatalogTestClock: Sendable {
    private let time: Mutex<Date>

    init(_ date: Date) { time = Mutex(date) }

    var now: Date { time.withLock { $0 } }

    func advance(by seconds: TimeInterval) {
        time.withLock { $0 += seconds }
    }
}

/// The website's catalog as the map asks for a brand's: it answers once told what.
@MainActor
private final class BrandWebsite {
    private(set) var asked: [Set<String>] = []
    private var answered: ScooterCatalogSnapshot??
    private var waiting: [CheckedContinuation<ScooterCatalogSnapshot?, Never>] = []

    func catalog(naming keys: Set<String>) async -> ScooterCatalogSnapshot? {
        asked.append(keys)
        if let answered { return answered }
        return await withCheckedContinuation { waiting.append($0) }
    }

    func answer(_ catalog: ScooterCatalogSnapshot?) {
        answered = .some(catalog)
        for continuation in waiting { continuation.resume(returning: catalog) }
        waiting = []
    }
}

/// A map whose markers are given, as MapKit makes none off the screen.
private final class MarkerMapView: MKMapView {
    var views: [ObjectIdentifier: MKAnnotationView] = [:]

    override func view(for annotation: any MKAnnotation) -> MKAnnotationView? {
        views[ObjectIdentifier(annotation)]
    }
}

private actor CatalogStubAPI: ScooterAPIClient {
    enum Answer: Sendable {
        case served(Data, etag: String?)
        case notModified
        case failure
    }

    private let vehicles: [Scooter]
    private let stations: [ScooterBikeStation]
    private let delay: Duration?
    private var catalog: Answer
    private var scooterCalls = 0
    private var etags: [String?] = []

    init(vehicles: [Scooter] = [], stations: [ScooterBikeStation] = [], catalog: Answer = .failure, delay: Duration? = nil) {
        self.vehicles = vehicles
        self.stations = stations
        self.catalog = catalog
        self.delay = delay
    }

    func scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, vehicles: ScooterVehicleChoice) async throws -> ScooterResponse {
        scooterCalls += 1
        return ScooterResponse(vehicles: self.vehicles, stations: stations)
    }

    func liveCatalog(ifNoneMatch etag: String?) async throws -> ScooterLiveCatalogDownload? {
        etags.append(etag)
        if let delay { try await Task.sleep(for: delay) }
        switch catalog {
        case let .served(data, etag): return ScooterLiveCatalogDownload(data: data, etag: etag)
        case .notModified: return nil
        case .failure: throw ScooterAPIError.offline
        }
    }

    func answer(_ answer: Answer) { catalog = answer }
    func calls() -> Int { scooterCalls }
    func etagsAsked() -> [String?] { etags }
}

private actor CatalogNetworkSession: ScooterNetworkSession {
    let statusCode: Int
    let data: Data
    let headers: [String: String]
    private(set) var lastRequest: URLRequest?

    init(statusCode: Int, data: Data, headers: [String: String]) {
        self.statusCode = statusCode
        self.data = data
        self.headers = headers
    }

    func scooterData(for request: URLRequest) async throws -> (Data, URLResponse) {
        lastRequest = request
        return (data, HTTPURLResponse(url: request.url!, statusCode: statusCode, httpVersion: "HTTP/1.1", headerFields: headers)!)
    }
}
