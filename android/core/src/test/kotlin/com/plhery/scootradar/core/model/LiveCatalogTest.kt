package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.BoltHopp
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Moin
import com.plhery.scootradar.core.generated.rentalLinkPolicies
import com.plhery.scootradar.core.model.LiveCatalogFixtures.TEST_KEY
import com.plhery.scootradar.core.model.LiveCatalogFixtures.area
import com.plhery.scootradar.core.model.LiveCatalogFixtures.array
import com.plhery.scootradar.core.model.LiveCatalogFixtures.bundledTowns
import com.plhery.scootradar.core.model.LiveCatalogFixtures.bytes
import com.plhery.scootradar.core.model.LiveCatalogFixtures.first
import com.plhery.scootradar.core.model.LiveCatalogFixtures.numbers
import com.plhery.scootradar.core.model.LiveCatalogFixtures.provider
import com.plhery.scootradar.core.model.LiveCatalogFixtures.real
import com.plhery.scootradar.core.model.LiveCatalogFixtures.realBytes
import com.plhery.scootradar.core.model.LiveCatalogFixtures.snapshot
import com.plhery.scootradar.core.model.LiveCatalogFixtures.string
import com.plhery.scootradar.core.model.LiveCatalogFixtures.swissArea
import com.plhery.scootradar.core.model.LiveCatalogFixtures.testBox
import com.plhery.scootradar.core.model.LiveCatalogFixtures.testBrand
import com.plhery.scootradar.core.model.LiveCatalogFixtures.testViewport
import com.plhery.scootradar.core.model.LiveCatalogFixtures.with
import com.plhery.scootradar.core.model.LiveCatalogFixtures.withTestBrand
import com.plhery.scootradar.core.model.LiveCatalogFixtures.without
import java.io.File
import java.net.URI
import java.net.URLClassLoader
import java.util.function.Function
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.JsonUnquotedLiteral
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

// docs/live-catalog.md: the file the apps read from scootradar.com/catalog/v1.json, its checks, and how it is merged
// with the catalog the app was built with.
class LiveCatalogTest {
    @get:Rule
    val folder = TemporaryFolder()

    @After
    fun runWithTheBuildsCatalog() = LiveCatalog.resetForTesting()

    // The website's file

    @Test
    fun theWebsitesFileIsReadAndHoldsWhatTheBuildHas() {
        val snapshot = LiveCatalogSnapshot.parse(realBytes, bundledTowns)
        assertEquals(real.string("revision"), snapshot.revision)
        // Every brand of the file is built into this app: none is added.
        assertEquals(emptyList<ScooterProvider>(), snapshot.providers)

        val bundled = CatalogData.bundled
        LiveCatalog.installForTesting(snapshot)
        val live = CatalogData.value
        assertEquals(bundled.cities, live.cities)
        assertEquals(bundled.bikeCities, live.bikeCities)
        assertEquals(bundled.bikeSeasons, live.bikeSeasons)
        assertTrue(bundled.bikeSeasons.any { it.id == "lt:Vilnius" })
        assertEquals(bundled.countryCount, live.countryCount)
        assertEquals(bundled.regionalSystems, live.regionalSystems)
        assertEquals(bundled.bikeAreas, live.bikeAreas)
        assertEquals(bundled.swissAreas.map { Triple(it.center, it.bounds, it.providers) }, live.swissAreas.map { Triple(it.center, it.bounds, it.providers) })
        assertEquals(bundled.swissAreas.map { checkNotNull(it.bikes) }, live.swissAreas.map { it.bikes })
        assertEquals(bundled.systemsWithBikes, live.systemsWithBikes)
        assertTrue(checkNotNull(bundled.systemsWithBikes).size > 1_000)
        assertEquals(bundled.anchors, live.anchors)
        assertEquals(bundled.credits, live.credits)
        assertEquals(bundled.regionTotals, live.regionTotals)
        // Checked against the build's towns, counted as the app was built.
        assertEquals(bundled.cities.size, CatalogData.bundledTowns)
        // What the file does not hold stays the build's.
        assertSame(bundled.curfews, live.curfews)
        assertSame(bundled.zoneDownloads, live.zoneDownloads)
        assertEquals(ScooterProvider.bundled, ScooterProvider.entries)
        assertEquals(ScooterProvider.bundledSwiss, ScooterProvider.swissProviders)

        // Its feed IDs name the providers the build's do.
        val ids = ScooterProvider.bundledMatchers.flatMap { it.exact + it.prefixes.flatMap { prefix -> listOf(prefix, "${prefix}_town") } }
        LiveCatalog.installForTesting(null)
        val built = ids.associateWith { ScooterProvider.forSystemID(it) }
        LiveCatalog.installForTesting(snapshot)
        assertEquals(built, ids.associateWith { ScooterProvider.forSystemID(it) })
    }

    /** Map & data credits closed the app: URI refuses the address as the page is drawn. */
    @Test
    fun aCreditWhoseAddressDoesNotReadIsLeftOutOfTheList() {
        val countries = real.getValue("countries").jsonObject
        val credit = JsonObject(mapOf("title" to JsonPrimitive("Zed Test"), "url" to JsonPrimitive("https://zzz.example/a b|c")))
        val file = real.with("countries", countries.with("credits", JsonArray(listOf(credit) + countries.array("credits"))))
        val sources = ScooterCreditsList.sources
        LiveCatalog.installForTesting(snapshot(file))
        assertTrue(ScooterCountryCatalog.credits.any { it.first == "Zed Test" })
        assertEquals(sources, ScooterCreditsList.sources)
    }

    @Test
    fun theRevisionIsTheFirstSixteenHexDigitsOfTheRestsDigest() {
        assertTrue(Regex("[0-9a-f]{16}").matches(real.string("revision")))
    }

    // The checks

    @OptIn(ExperimentalSerializationApi::class)
    @Test
    fun aFileFailingACheckIsRefused() {
        val file = withTestBrand()
        val town = file.array("cities").first().jsonObject
        val cases: List<Pair<String, JsonObject>> = listOf(
            "schema" to file.with("schema", JsonPrimitive(2)),
            "schema" to file.with("schema", JsonPrimitive("1")),
            "schema" to file.without("schema"),
            "revision" to file.with("revision", JsonPrimitive(5)),
            "revision" to file.without("revision"),
            "key Zzz_test" to file.provider(TEST_KEY) { it.with("key", JsonPrimitive("Zzz_test")) },
            "key 1zzz" to file.provider(TEST_KEY) { it.with("key", JsonPrimitive("1zzz")) },
            "key zzz-test" to file.provider(TEST_KEY) { it.with("key", JsonPrimitive("zzz-test")) },
            "key bolt" to file.provider(TEST_KEY) { it.with("key", JsonPrimitive("bolt")) },
            "name zzz_test" to file.provider(TEST_KEY) { it.with("name", JsonPrimitive(" ")) },
            "name zzz_test" to file.provider(TEST_KEY) { it.with("initials", JsonPrimitive("")) },
            "color zzz_test" to file.provider(TEST_KEY) { it.with("color", JsonPrimitive("red")) },
            "color zzz_test" to file.provider(TEST_KEY) { it.with("color", JsonPrimitive("#12345")) },
            "matcher zzz_test" to file.provider(TEST_KEY) { it.without("systemIds") },
            "matcher zzz_test" to file.provider(TEST_KEY) { it.with("systemIds", obj("exact" to JsonArray(emptyList()), "prefixes" to strings(""))) },
            "app zzz_test" to file.provider(TEST_KEY) { it.with("app", obj("link" to JsonPrimitive("http://zzz.example/"), "appStoreId" to JsonPrimitive(1))) },
            "app zzz_test" to file.provider(TEST_KEY) { it.with("app", obj("link" to JsonPrimitive("https://someone@zzz.example/"), "appStoreId" to JsonPrimitive(1))) },
            "app zzz_test" to file.provider(TEST_KEY) { it.with("app", obj("link" to JsonPrimitive("https://zzz.example:8443/"), "appStoreId" to JsonPrimitive(1))) },
            "app zzz_test" to file.provider(TEST_KEY) { it.with("app", obj("link" to JsonPrimitive("https://ZZZ.example/"), "appStoreId" to JsonPrimitive(1))) },
            "app zzz_test" to file.provider(TEST_KEY) { it.with("app", obj("link" to JsonPrimitive("https://zzz.example/"), "appStoreId" to JsonPrimitive(0))) },
            "app zzz_test" to file.provider(TEST_KEY) { it.with("app", obj("link" to JsonPrimitive("https://zzz.example/"))) },
            "matcherOrder" to file.with("matcherOrder", JsonArray(file.array("matcherOrder").dropLast(1))),
            "matcherOrder" to file.with("matcherOrder", JsonArray(file.array("matcherOrder") + JsonPrimitive("bolt"))),
            "matcherOrder" to file.with("matcherOrder", JsonArray(file.array("matcherOrder").dropLast(1) + JsonPrimitive("nobody"))),
            "coordinate" to file.first("cities") { town.with("center", numbers(listOf(55.0))) },
            "coordinate" to file.first("regionalSystems") { JsonArray(listOf(JsonPrimitive("bolt"), JsonUnquotedLiteral("1e999"), JsonPrimitive(2), JsonPrimitive(3), JsonPrimitive(4))) },
            // A town's beyond a double: not read.
            "unreadable" to file.first("cities") { town.with("center", JsonArray(listOf(JsonPrimitive(55.0), JsonUnquotedLiteral("1e999")))) },
            "coordinate" to file.first("swissAreas") { swissArea("bolt").with("bounds", numbers(listOf(1.0, 2.0, 3.0))) },
            "coordinate" to file.first("regionalSystems") { JsonArray(listOf(JsonPrimitive("bolt"), JsonPrimitive("1"), JsonPrimitive(2), JsonPrimitive(3), JsonPrimitive(4))) },
            "coordinate" to file.with("countries", file.getValue("countries").jsonObject.let { countries ->
                countries.with("anchors", obj("de" to numbers(listOf(51.0))))
            }),
            "area" to file.first("bikeAreas") { JsonArray(listOf(JsonPrimitive("nextbike"), JsonPrimitive(1), JsonPrimitive(2), JsonPrimitive(3))) },
            "area" to file.first("regionalSystems") { JsonArray(listOf(JsonPrimitive(7), JsonPrimitive(1), JsonPrimitive(2), JsonPrimitive(3), JsonPrimitive(4))) },
            "box" to file.first("cities") { town.with("bounds", numbers(listOf(48.0, 7.0, 47.0, 8.0))) },
            "box" to file.first("regionalSystems") { JsonArray(listOf(JsonPrimitive("bolt"), JsonPrimitive(1), JsonPrimitive(4), JsonPrimitive(3), JsonPrimitive(2))) },
            "box" to file.first("swissAreas") { swissArea("bolt").with("bounds", numbers(listOf(47.0, 9.0, 48.0, 8.0))) },
            "systemsWithBikes ${file.array("regionalSystems").size}" to
                file.with("systemsWithBikes", JsonArray(listOf(0, file.array("regionalSystems").size).map(::JsonPrimitive))),
            "systemsWithBikes -1" to file.with("systemsWithBikes", JsonArray(listOf(JsonPrimitive(-1)))),
            "unreadable" to file.with("systemsWithBikes", JsonArray(listOf(JsonPrimitive("first")))),
            "town " to file.first("cities") { town.with("id", JsonPrimitive("")) },
            "town ${town.string("id")}" to file.first("cities") { town.with("name", JsonPrimitive(" ")) },
            "town ${town.string("id")}" to file.first("cities") { town.with("countryCode", JsonPrimitive("CHE")) },
            "town ${town.string("id")}" to file.first("bikeCities") { town.with("countryCode", JsonPrimitive("1")) },
            "town ${town.string("id")}" to file.first("bikeSeasons") { town.with("name", JsonPrimitive(" ")) },
            "unreadable" to file.without("cities"),
            "unreadable" to file.with("providers", JsonNull),
            "unreadable" to file.first("cities") { town.without("name") },
        )
        for ((reason, bad) in cases) {
            try {
                snapshot(bad)
                fail("Taken, though $reason")
            } catch (error: LiveCatalogInvalid) {
                assertEquals(reason, error.reason)
            }
        }
        for (garbage in listOf("", "{", "[]", "null", "<html>")) {
            try {
                LiveCatalogSnapshot.parse(garbage.encodeToByteArray(), bundledTowns)
                fail("Taken: $garbage")
            } catch (error: LiveCatalogInvalid) {
                assertEquals("unreadable", error.reason)
            }
        }
    }

    @Test
    fun aFileThatLostMoreThanATenthOfTheTownsIsAMistake() {
        val towns = real.array("cities")
        fun keeping(count: Int) = real.with("cities", JsonArray(towns.take(count)))
        val least = (bundledTowns * 9 + 9) / 10
        assertEquals(least, snapshot(keeping(least)).coverage.cities.size)
        try {
            snapshot(keeping(least - 1))
            fail("Taken with ${least - 1} towns of $bundledTowns")
        } catch (error: LiveCatalogInvalid) {
            assertEquals("towns", error.reason)
        }
    }

    @Test
    fun aFieldAddedLaterIsSkipped() {
        val file = withTestBrand().with("futureSection", obj("a" to JsonPrimitive(1)))
            .provider(TEST_KEY) { it.with("futureField", JsonPrimitive(true)) }
        assertEquals(listOf(TEST_KEY), snapshot(file).providers.map { it.rawValue })
    }

    // The merge

    @Test
    fun aKeyTheAppWasBuiltWithKeepsItsOwnNameColourAppAndRentalLinks() {
        val file = withTestBrand().provider("bolt") { bolt ->
            bolt.with("name", JsonPrimitive("Not Bolt"))
                .with("initials", JsonPrimitive("NB"))
                .with("color", JsonPrimitive("#000000"))
                .with("app", obj("link" to JsonPrimitive("https://elsewhere.example/"), "appStoreId" to JsonPrimitive(1)))
                .with("rental", obj("schemes" to strings("elsewhere"), "hosts" to strings("elsewhere.example")))
        }
        val bolt = ScooterProvider.Bolt
        LiveCatalog.installForTesting(snapshot(file))

        val provider = ScooterProvider.fromRawValue("bolt")
        assertSame(bolt, provider)
        assertEquals("Bolt", provider?.displayName)
        assertEquals("B", provider?.shortName)
        assertEquals(0xFF0B6E4F, provider?.color)
        assertEquals("ee.mtakso.client", provider?.app?.googlePlayId)
        assertFalse(bolt.isLive)
        assertNull(ScooterRentalLinkPolicy.safeURL("bolt", "elsewhere://scooter"))
        assertNotNull(ScooterRentalLinkPolicy.safeURL("bolt", "bolt://scooter"))
        assertNull(ScooterAnalytics.providerKind("bolt"))
    }

    @Test
    fun aKeyTheAppDoesNotKnowIsAddedAfterTheBuildsWithItsNameColourAppAndFeedIDs() {
        LiveCatalog.installForTesting(snapshot())

        val zzz = checkNotNull(ScooterProvider.fromRawValue(TEST_KEY))
        assertTrue(zzz.isLive)
        assertEquals("Zed Test", zzz.displayName)
        assertEquals("Zt", zzz.shortName)
        assertEquals(0xFF123456, zzz.color)
        assertEquals(ScooterProvider.OperatorApp("https://zzz.example/", "com.example.zzz"), zzz.app)
        assertEquals(ScooterProvider.bundled + zzz, ScooterProvider.entries)
        assertEquals(zzz, ScooterProvider.forSystemID("ZZZ_Berlin"))
        assertEquals(zzz, ScooterProvider.forSystemID("zzz_exact"))
        assertEquals(Bolt, ScooterProvider.forSystemID("bolt_zurich"))
        assertEquals(BoltHopp, ScooterProvider.forSystemID("bolt_hopp_berlin"))
        assertEquals("live", ScooterAnalytics.providerKind(TEST_KEY))
        assertNull(ScooterAnalytics.providerKind("nobody"))
        assertNull(ScooterAnalytics.providerKind(null))

        // Shown, counted and filtered as the others: in the providers of its area, with a scooter's card's name.
        assertEquals(listOf(zzz), ScooterProviderCoverage.providers(testViewport))
        assertTrue(ScooterProviderCoverage.contains(55.05, 3.05))
        val scooter = Scooter(provider = TEST_KEY, latitude = 55.05, longitude = 3.05)
        assertEquals("Zed Test", scooter.providerName)
        assertSame(zzz, scooter.providerInfo)
    }

    @Test
    fun aPackageNameThatIsNoneIsLeftOutOfTheApp() {
        val file = withTestBrand(brand = testBrand.with("app", obj("link" to JsonPrimitive("https://zzz.example/"), "appStoreId" to JsonPrimitive(9), "googlePlayId" to JsonPrimitive("not a package"))))
        LiveCatalog.installForTesting(snapshot(file))
        assertEquals(ScooterProvider.OperatorApp("https://zzz.example/"), ScooterProvider.fromRawValue(TEST_KEY)?.app)

        LiveCatalog.installForTesting(snapshot(withTestBrand(brand = testBrand.without("app"))))
        assertNull(ScooterProvider.fromRawValue(TEST_KEY)?.app)
    }

    /** A brand without an app gives its site: https on a host name, with no port, user or query. Any other is left out. */
    @Test
    fun aBrandsSiteIsHttpsOnAHostNameAndOnlyWithoutAnApp() {
        val plain = testBrand.without("app").without("rental")
        fun site(brand: JsonObject): String? {
            LiveCatalog.installForTesting(snapshot(withTestBrand(brand = brand)))
            return checkNotNull(ScooterProvider.fromRawValue(TEST_KEY)).site
        }
        assertEquals("https://bikes.example/rent", site(plain.with("site", JsonPrimitive("https://bikes.example/rent"))))
        for (wrong in listOf(
            "", "bikes.example", "http://bikes.example/", "zzz://rent", "javascript:alert(1)", "https://localhost/", "https://1.2.3.4/",
            "https://app.link/", "https://me@bikes.example/", "https://bikes.example:8443/", "https://bikes.example/?from=map",
            "https://bikes.example/#rent", " https://bikes.example/",
        )) {
            assertNull(wrong, site(plain.with("site", JsonPrimitive(wrong))))
        }
        assertNull(site(plain))
        // Beside an app it is not used.
        assertNull(site(testBrand.with("site", JsonPrimitive("https://bikes.example/"))))
        for (brand in ScooterProvider.bundled.filter { it.site != null }) {
            assertNull(brand.rawValue, brand.app)
            assertTrue(brand.rawValue, brand.site.orEmpty().startsWith("https://"))
        }
    }

    /** A brand without an app opens its own site, in the browser, from a station's card and from a bike's. */
    @Test
    fun aBrandWithoutAnAppOpensItsSite() = runBlocking {
        val site = "https://bikes.example/rent"
        val brand = testBrand.without("app").without("rental").with("site", JsonPrimitive(site))
        LiveCatalog.installForTesting(snapshot(withTestBrand(brand = brand)))

        // The feed's own link is not one of the brand's: the catalog's site opens.
        val elsewhere = ScooterRentalURIs(web = "https://elsewhere.example/")
        val station = ScooterBikeStation(
            id = "$TEST_KEY:1", provider = TEST_KEY, name = "Rathaus", latitude = 55.05, longitude = 3.05, isVirtual = false,
            isRenting = true, bikes = 2, ebikes = 0, docks = null, rentalURIs = elsewhere,
        )
        assertNull(station.operatorApp)
        assertEquals(site, station.operatorSite)
        assertTrue(station.opens)
        assertFalse(station.copy(isRenting = false).opens)
        val tried = mutableListOf<String>()
        val opened = station.openRental(
            openRentalLink = { error("The feed's link is not the brand's") },
            openLink = { url, appOnly -> tried.add("$url $appOnly") },
        )
        assertEquals(listOf("$site false"), tried)
        assertEquals(ScooterRentalOpening.Site(URI(site)), opened)

        val bike = Scooter(provider = TEST_KEY, latitude = 55.05, longitude = 3.05, rentalURIs = elsewhere)
        assertEquals(site, bike.operatorSite)
        assertTrue(bike.opensRental)
        assertEquals(
            ScooterRentalOpening.Site(URI(site)),
            bike.openRental(openRentalLink = { false }, openLink = { _, appOnly -> !appOnly }),
        )
        // Nothing takes it: nothing opened.
        assertNull(bike.openRental(openRentalLink = { false }, openLink = { _, _ -> false }))
        // Its price is in no app: with none known, the card says nothing of it.
        assertNull(ScooterCardContent(scooter = bike, metres = 400.0, quote = null).note)
        // A brand with an app keeps opening it.
        assertNull(Scooter(provider = "lime", latitude = 55.05, longitude = 3.05).operatorSite)
    }

    @Test
    fun aNewBrandKeepsOnlyTheRentalLinksTheWebsitesRulesTake() {
        LiveCatalog.installForTesting(snapshot())
        val policy = ScooterRentalLinkPolicy.policies.getValue(TEST_KEY)
        assertEquals(setOf("zzz"), policy.schemes)
        assertEquals(setOf("zzz.example", "rides.zzz.example"), policy.httpsHosts)

        assertNotNull(ScooterRentalLinkPolicy.safeURL(TEST_KEY, "zzz://scooter/1"))
        assertNotNull(ScooterRentalLinkPolicy.safeURL(TEST_KEY, "https://go.rides.zzz.example/s/1"))
        assertNull(ScooterRentalLinkPolicy.safeURL(TEST_KEY, "javascript:alert(1)"))
        assertNull(ScooterRentalLinkPolicy.safeURL(TEST_KEY, "intent://scooter#Intent;end"))
        assertNull(ScooterRentalLinkPolicy.safeURL(TEST_KEY, "https://anyone.app.link/x"))
        assertNull(ScooterRentalLinkPolicy.safeURL(TEST_KEY, "https://localhost/x"))
        // The build's own are the build's.
        assertEquals(rentalLinkPolicies, ScooterRentalLinkPolicy.policies - TEST_KEY)

        // None passing: its links are all refused, and its app opens, as a brand without a rental link's does.
        val refused = testBrand.with("rental", obj("schemes" to strings("https", "tel"), "hosts" to strings("page.link", "co")))
        LiveCatalog.installForTesting(snapshot(withTestBrand(brand = refused)))
        assertEquals(emptySet<String>(), ScooterRentalLinkPolicy.policies.getValue(TEST_KEY).schemes)
        assertEquals(emptySet<String>(), ScooterRentalLinkPolicy.policies.getValue(TEST_KEY).httpsHosts)
        val scooter = Scooter(provider = TEST_KEY, latitude = 55.05, longitude = 3.05, deepLink = "https://x.page.link/1")
        assertEquals(emptyList<java.net.URI>(), scooter.rentalURLs)
        assertEquals(ScooterProvider.fromRawValue(TEST_KEY)?.app, scooter.operatorApp)
    }

    @Test
    fun theRulesOfANewBrandsLinksAreTheWebsites() {
        val script = File(LiveCatalogFixtures.repo, "scripts/rental-links.mjs").readText()
        fun set(name: String): Set<String> {
            val body = Regex("export const $name = new Set\\(\\[([^\\]]*)\\]\\)").find(script)?.groupValues?.get(1)
            return Regex("'([^']*)'").findAll(checkNotNull(body) { "No $name in rental-links.mjs" }).map { it.groupValues[1] }.toSet()
        }
        assertEquals(set("NOT_APP_SCHEMES"), ScooterRentalLinkPolicy.notAppSchemes)
        assertEquals(set("LINK_SERVICES"), ScooterRentalLinkPolicy.linkServices)

        for (host in listOf("bolt.eu", "birdapp.app.link", "lqfa.adj.st", "ride-moin.de", "a.b.c.example")) {
            assertTrue(host, ScooterRentalLinkPolicy.isOperatorHost(host))
        }
        for (host in listOf("app.link", "adj.st", "localhost", "bolt.123", "Bolt.eu", "bolt.eu.", ".bolt.eu", "bolt..eu", "bolt.eu:443", "bolt.é")) {
            assertFalse(host, ScooterRentalLinkPolicy.isOperatorHost(host))
        }
        for (scheme in listOf("bolt", "bolt-hopp", "voiapp", "x.y+z")) assertTrue(scheme, ScooterRentalLinkPolicy.isAppScheme(scheme))
        for (scheme in listOf("https", "intent", "market", "Bolt", "1bolt", "", "bolt app")) {
            assertFalse(scheme, ScooterRentalLinkPolicy.isAppScheme(scheme))
        }
    }

    @Test
    fun theTownsAreTheFilesWhole() {
        val gone = real.array("cities").first().jsonObject
        val file = withTestBrand().with("cities", JsonArray(withTestBrand().array("cities").drop(1)))
        LiveCatalog.installForTesting(snapshot(file))

        val names = ScooterCityCatalog.cities.map { it.name }
        assertTrue("Zzzville" in names)
        assertFalse(gone.string("name") in names)
        assertEquals(CatalogData.bundled.cities.size, ScooterCityCatalog.cityCount)
        val zzzville = ScooterCityCatalog.cities.single { it.name == "Zzzville" }
        assertEquals(GeoBounds(55.0, 3.0, 55.1, 3.1), zzzville.bounds)
        assertEquals("Zzzville", ScooterCityCatalog.nearest(GeoPoint(55.05, 3.05), count = 1).single().city.name)
    }

    @Test
    fun anAreaNamingABrandTheAppDoesNotKnowIsDropped() {
        LiveCatalog.installForTesting(snapshot())
        val data = CatalogData.value
        assertEquals(real.array("regionalSystems").size + 1, data.regionalSystems.size)
        assertEquals(real.array("bikeAreas").size, data.bikeAreas.size)
        assertEquals(real.array("swissAreas").size, data.swissAreas.size)
        assertTrue(data.regionalSystems.none { it.first.rawValue == "nobody" })
        assertEquals(ScooterProvider.fromRawValue(TEST_KEY), data.regionalSystems.last().first)
    }

    /**
     * Which systems rent bikes is read before a row naming an unknown brand is dropped, so the positions still mean the
     * file's rows.
     */
    @Test
    fun theSystemsWithBikesAreTheFilesRows() {
        val oslo = GeoBounds(south = 59.9, west = 10.72, north = 59.92, east = 10.78)
        LiveCatalog.installForTesting(snapshot(real))
        assertEquals(listOf(ScooterProvider.OsloBysykkel), ScooterProviderCoverage.providersWithBikes(oslo))

        fun row(key: String) = JsonArray(listOf(JsonPrimitive(key)) + listOf(59.8, 10.6, 60.0, 10.9).map(::JsonPrimitive))
        val file = real
            .with("regionalSystems", JsonArray(listOf(row("nobody"), row("voi")) + real.array("regionalSystems")))
            .with("systemsWithBikes", JsonArray(listOf(0, 1).map(::JsonPrimitive)))
        LiveCatalog.installForTesting(snapshot(file))
        assertEquals(listOf(ScooterProvider.Voi), CatalogData.value.systemsWithBikes?.map { it.first })
        assertEquals(setOf(ScooterProvider.Voi, ScooterProvider.OsloBysykkel), ScooterProviderCoverage.providersWithBikes(oslo).toSet())
    }

    /** A file that doesn't say, as one kept from before 22 December 2026, lists every app with Bikes alone, as the app did then. */
    @Test
    fun aFileWithoutTheSystemsWithBikesListsEveryApp() {
        val older = real.without("systemsWithBikes")
            .with("swissAreas", JsonArray(real.array("swissAreas").map { it.jsonObject.without("bikes") }))
        LiveCatalog.installForTesting(snapshot(older))
        assertNull(CatalogData.value.systemsWithBikes)
        val oslo = GeoBounds(south = 59.9, west = 10.72, north = 59.92, east = 10.78)
        val zurich = GeoBounds(south = 47.37, west = 8.53, north = 47.385, east = 8.55)
        for (view in listOf(oslo, zurich)) {
            assertTrue(Bolt in ScooterProviderCoverage.providersWithBikes(view))
            assertEquals(ScooterProviderCoverage.providers(view, bikes = true), ScooterProviderCoverage.providersWithBikes(view))
        }
    }

    @Test
    fun aSwissBrandAddedIsAmongTheSwissOperators() {
        val swiss = testBrand.with("switzerland", JsonPrimitive(true))
        val file = withTestBrand(brand = swiss).let { it.with("swissAreas", JsonArray(it.array("swissAreas") + swissArea(TEST_KEY, "bolt"))) }
        LiveCatalog.installForTesting(snapshot(file))
        val zzz = checkNotNull(ScooterProvider.fromRawValue(TEST_KEY))
        assertEquals(ScooterProvider.bundledSwiss + zzz, ScooterProvider.swissProviders)
        assertEquals(listOf(Bolt, zzz), ScooterProviderCoverage.swissProviders(testViewport))
    }

    // A brand the map meets

    @Test
    fun onlyTheBrandMetIsTakenFromAFileFetchedMeanwhile() {
        val brand = testBrand.with("systemIds", obj("prefixes" to strings("lime_zed")))
        val other = testBrand
            .with("key", JsonPrimitive("zzz_other"))
            .with("name", JsonPrimitive("Other"))
            .with("systemIds", obj("prefixes" to strings("zzz_other")))
        val file = withTestBrand(withTestBrand(brand = brand), other).let {
            it.with("bikeAreas", JsonArray(it.array("bikeAreas") + listOf(area(TEST_KEY), area("zzz_other"))))
                .with("matcherOrder", JsonArray(listOf(JsonPrimitive(TEST_KEY)) + (it.array("matcherOrder") - JsonPrimitive(TEST_KEY))))
        }
        val fetched = snapshot(file)
        val testBounds = testBox.let { (south, west, north, east) -> GeoBounds(south = south, west = west, north = north, east = east) }
        val bundled = LiveCatalogSession(null)
        val session = checkNotNull(bundled.adding(setOf(TEST_KEY, "lime", "ghost"), fetched))

        val zzz = checkNotNull(session.provider(TEST_KEY))
        assertEquals("Zed Test", zzz.displayName)
        assertEquals(bundled.providers + zzz, session.providers)
        assertNull(session.provider("zzz_other"))
        assertEquals(bundled.swissProviders, session.swissProviders)
        assertEquals(bundled.rentalPolicies + (TEST_KEY to fetched.rentalPolicies[TEST_KEY]), session.rentalPolicies)
        val before = bundled.catalogData
        val data = session.catalogData
        assertEquals(before.regionalSystems + (zzz to testBounds), data.regionalSystems)
        assertEquals(before.bikeAreas + (zzz to testBounds), data.bikeAreas)
        assertEquals(before.swissAreas.map(::operators), data.swissAreas.map(::operators))
        assertSame("its town waits for the next launch", before.cities, data.cities)
        assertEquals(before.countryCount, data.countryCount)
        assertNull(session.snapshot)
        // Its feed IDs are tried before Lime's, whose prefix they start with, as the file has them.
        assertEquals(zzz, session.forSystemID("lime_zed_town"))
        assertEquals(Lime, session.forSystemID("lime_zurich"))
        assertNull(session.forSystemID("zzz_other_town"))

        // The next brand met is added to the first.
        val both = checkNotNull(session.adding(setOf("zzz_other"), fetched))
        assertEquals(bundled.providers + zzz + both.provider("zzz_other"), both.providers)
        assertEquals(zzz, both.forSystemID("lime_zed_town"))
        assertEquals("zzz_other", both.forSystemID("zzz_other_town")?.rawValue)
        assertEquals(before.regionalSystems.size + 2, both.catalogData.regionalSystems.size)

        assertNull(bundled.adding(setOf("lime", "ghost"), fetched))
        assertNull(session.adding(setOf(TEST_KEY), fetched))
    }

    private fun operators(area: SwissArea) = Triple(area.center, area.providers, area.bikes)

    @Test
    fun aSwissBrandMetIsAddedToItsTowns() {
        val swiss = testBrand.with("switzerland", JsonPrimitive(true))
        val file = withTestBrand(brand = swiss).first("swissAreas") { area ->
            val town = area.jsonObject
            val withBikes = town["bikes"]?.let { town.with("bikes", JsonArray(town.array("bikes") + JsonPrimitive(TEST_KEY))) } ?: town
            withBikes.with("providers", JsonArray(town.array("providers") + JsonPrimitive(TEST_KEY)))
        }
        LiveCatalog.installForTesting(null)
        val before = CatalogData.value
        LiveCatalog.add(setOf(TEST_KEY), snapshot(file))

        val zzz = checkNotNull(ScooterProvider.fromRawValue(TEST_KEY))
        assertEquals(ScooterProvider.bundledSwiss + zzz, ScooterProvider.swissProviders)
        val town = CatalogData.value.swissAreas.first()
        assertEquals(before.swissAreas.first().providers + zzz, town.providers)
        assertEquals(before.swissAreas.first().bikes?.plus(zzz), town.bikes)
        assertEquals(before.swissAreas.drop(1).map(::operators), CatalogData.value.swissAreas.drop(1).map(::operators))
        assertNull(LiveCatalog.installedRevision)
        assertEquals("live", ScooterAnalytics.providerKind(TEST_KEY))
    }

    @Test
    fun aNewPrefixOfABrandTheAppKnowsWorks() {
        val file = withTestBrand().provider("bolt") { bolt ->
            bolt.with("systemIds", obj("exact" to strings("lightning"), "prefixes" to strings("bolt", "blitz_")))
        }
        LiveCatalog.installForTesting(snapshot(file))
        assertEquals(Bolt, ScooterProvider.forSystemID("blitz_hamburg"))
        assertEquals(Bolt, ScooterProvider.forSystemID("lightning"))
        assertEquals(BoltHopp, ScooterProvider.forSystemID("bolt_hopp_zurich"))
    }

    @Test
    fun anOlderCopyLackingABrandTheBuildHasKeepsItsFeedIDsInOrder() {
        // Read by a newer build: MOIN and Bolt's Hopp came after it was written, the latter's prefix starting as Bolt's.
        fun lacking(file: JsonObject, key: String): JsonObject = file
            .with("providers", JsonArray(file.array("providers").filterNot { it.jsonObject.string("key") == key }))
            .with("matcherOrder", JsonArray(file.array("matcherOrder").filterNot { it.jsonPrimitive.content == key }))
        val older = lacking(lacking(withTestBrand(), "moin"), "bolt_hopp")
        LiveCatalog.installForTesting(snapshot(older))

        assertEquals(ScooterProvider.bundled + ScooterProvider.fromRawValue(TEST_KEY), ScooterProvider.entries)
        assertEquals(Moin, ScooterProvider.forSystemID("moin_de_rostock"))
        assertEquals(BoltHopp, ScooterProvider.forSystemID("bolt_hopp_berlin"))
        assertEquals(Bolt, ScooterProvider.forSystemID("bolt_berlin"))
        // The copy's areas of MOIN name a brand the app knows after the merge: they are kept.
        assertTrue(CatalogData.value.regionalSystems.any { it.first == Moin })
    }

    @Test
    fun aBrandBuiltInCannotBeMadeLive() {
        try {
            ScooterProvider.live("bolt", "Bolt", "B", 0xFF000000, null)
            fail("Bolt made live")
        } catch (_: IllegalArgumentException) {
        }
    }

    @Test
    fun providersAreTheSameByTheirKey() {
        val first = snapshot().providers.single()
        val second = snapshot().providers.single()
        assertEquals(first, second)
        assertEquals(first.hashCode(), second.hashCode())
        assertEquals(setOf(first), setOf(second))
        assertEquals(TEST_KEY, first.toString())
        assertFalse(first == Bolt)
    }

    // Installed at launch

    @Test
    fun theCopySavedIsInstalledAtTheFirstReadAndKeptForTheProcess() {
        val store = LiveCatalogStore.standard(folder.root)
        assertTrue(store.write(LiveCatalogStore.Copy(bytes(withTestBrand()), etag = "\"abc\"")))
        LiveCatalog.resetForTesting()
        assertTrue(LiveCatalog.configure(store))

        assertEquals(TEST_KEY, ScooterProvider.entries.last().rawValue)
        assertEquals(real.string("revision"), LiveCatalog.installedRevision)
        assertEquals("\"abc\"", LiveCatalog.session.etag)
        assertTrue(ScooterCityCatalog.cities.any { it.name == "Zzzville" })

        // A copy saved during the session is for the next launch.
        assertTrue(store.write(LiveCatalogStore.Copy(realBytes, etag = "\"def\"")))
        assertFalse(LiveCatalog.configure(LiveCatalogStore.standard(folder.newFolder())))
        assertEquals(TEST_KEY, ScooterProvider.entries.last().rawValue)
        assertEquals("\"abc\"", LiveCatalog.session.etag)

        // The next launch, of this build or an update, installs it: the copy is the website's whatever build saved it.
        LiveCatalog.resetForTesting()
        LiveCatalog.configure(LiveCatalogStore.standard(folder.root))
        assertEquals(ScooterProvider.bundled, ScooterProvider.entries)
        assertEquals("\"def\"", LiveCatalog.session.etag)
    }

    /** Which would read 740 kB of the same sections for nothing, at every launch. */
    @Test
    fun aLaunchWithACopySavedLeavesTheBuildsCatalogUnread() {
        assertTrue(LiveCatalogStore.standard(folder.root).write(LiveCatalogStore.Copy(realBytes, etag = null)))
        assertEquals("${real.string("revision")}, the build's unread", launched(folder.root))
        assertEquals("null, the build's read", launched(folder.newFolder()))
    }

    /** The catalog a new process of the app starts with, whose copy is in [files]: its classes are loaded anew for it. */
    private fun launched(files: File): String {
        val classes = System.getProperty("java.class.path").split(File.pathSeparator).map { File(it).toURI().toURL() }
        return URLClassLoader(classes.toTypedArray(), ClassLoader.getPlatformClassLoader()).use { loader ->
            @Suppress("UNCHECKED_CAST")
            val launch = loader.loadClass(Launch::class.java.name).getConstructor().newInstance() as Function<File, String>
            launch.apply(files)
        }
    }

    /** What the app reads of the catalog as it starts (ScooterApplication), then as its map and its search open. */
    class Launch : Function<File, String> {
        override fun apply(files: File): String {
            LiveCatalog.configure(LiveCatalogStore.standard(files))
            ScooterCatalog.Generated.load()
            ScooterCatalog.Generated.loadRules()
            check(ScooterCityCatalog.cities.isNotEmpty() && ScooterProvider.entries.isNotEmpty())
            return "${LiveCatalog.installedRevision}, the build's ${if (CatalogData.isBundledRead) "read" else "unread"}"
        }
    }

    @Test
    fun aCopyFailingTheChecksOrNoneLeavesTheBuildsCatalog() {
        val store = LiveCatalogStore.standard(folder.root)
        LiveCatalog.resetForTesting()
        LiveCatalog.configure(store)
        assertNull(LiveCatalog.installedRevision)
        assertEquals(ScooterProvider.bundled, ScooterProvider.entries)
        assertSame(CatalogData.bundled, CatalogData.value)

        store.write(LiveCatalogStore.Copy(bytes(withTestBrand().with("schema", JsonPrimitive(2))), etag = "\"v2\""))
        LiveCatalog.resetForTesting()
        LiveCatalog.configure(store)
        assertNull(LiveCatalog.installedRevision)
        // Its ETag is not asked with: the website sends the file whole.
        assertNull(LiveCatalog.session.etag)
        assertEquals(ScooterProvider.bundled, ScooterProvider.entries)
        assertSame(CatalogData.bundled, CatalogData.value)
        assertNull(ScooterProvider.fromRawValue(TEST_KEY))

        // Without any store, as in a test or before the app sets one.
        LiveCatalog.resetForTesting()
        assertEquals(ScooterProvider.bundled, ScooterProvider.entries)
    }

    @Test
    fun theStoreKeepsTheCopyWithItsETagWholeOrNotAtAll() {
        val store = LiveCatalogStore(File(folder.root, "LiveCatalog"))
        assertNull(store.read())
        assertNull(store.lastAttempt())

        assertTrue(store.write(LiveCatalogStore.Copy(byteArrayOf(1, 10, 2), etag = null)))
        assertEquals(listOf<Byte>(1, 10, 2), store.read()?.data?.toList())
        assertNull(store.read()?.etag)
        assertTrue(store.write(LiveCatalogStore.Copy("{}".encodeToByteArray(), etag = "W/\"x\"")))
        assertEquals("W/\"x\"", store.read()?.etag)
        // Nothing of the writing left beside it.
        assertEquals(setOf("v1.catalog"), store.directory.list()?.toSet())

        val at = java.time.Instant.parse("2026-12-16T10:00:00.123Z")
        store.recordAttempt(LiveCatalogStore.Attempt("42", at))
        assertEquals("42", store.lastAttempt()?.build)
        assertEquals(at, store.lastAttempt()?.at)

        File(store.directory, "v1.catalog").writeText("not a header")
        assertNull(store.read())
        File(store.directory, "v1.attempt").writeText("{")
        assertNull(store.lastAttempt())
    }

    private fun obj(vararg entries: Pair<String, JsonElement>) = JsonObject(mapOf(*entries))

    private fun strings(vararg values: String) = JsonArray(values.map(::JsonPrimitive))
}
