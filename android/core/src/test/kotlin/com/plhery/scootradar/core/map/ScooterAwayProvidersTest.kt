package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.api.ScooterAPIError
import com.plhery.scootradar.core.api.ScooterAPIJson
import com.plhery.scootradar.core.generated.ScooterAPIResponsePayload
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bird
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Dott
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Ryde
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Spin
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.ScooterAwayExplanation
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterDockNotice
import com.plhery.scootradar.core.model.ScooterDockSummary
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterProviderAway
import com.plhery.scootradar.core.model.ScooterProviderAway.Departed
import com.plhery.scootradar.core.model.ScooterProviderAway.OnBreak
import com.plhery.scootradar.core.model.ScooterProviderHealth
import com.plhery.scootradar.core.model.ScooterNotYetBrand
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.model
import java.time.OffsetDateTime
import java.util.Locale
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

// The providers gone from the view's town within about a month (meta.departed), as Bird from Zürich on 7 December
// 2026, and those on a seasonal break there (meta.onBreak), as on the website since 25431165a: a greyed chip with a
// waving hand or a snowman after the providers counted and before those no longer shown, never counted, chosen or
// down, a notice where only providers gone run in view, a greyed row in the Filters, an explanation on a tap, and their
// use counters (departed_view, departed_open, on_break_view, on_break_open).
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterAwayProvidersTest {
    private val launchLocale = ScooterLanguage.launchLocale
    private val atLaunch = ScooterLanguage.atLaunch

    @Before
    fun pinTheLocale() {
        ScooterLanguage.launchLocale = { Locale.US }
        ScooterLanguage.current = ScooterLanguage.En
    }

    @After
    fun showTheLaunchLanguage() {
        ScooterLanguage.atLaunch = atLaunch
        ScooterLanguage.current = atLaunch
        ScooterLanguage.launchLocale = launchLocale
    }

    /** Zürich, where the tests' catalog has the seven Swiss operators, Bird among them. */
    private val zurich = MapRegion(GeoPoint(47.3769, 8.5417), latitudeDelta = 0.01, longitudeDelta = 0.01)

    /** Oslo, where the tests' catalog has Bolt, Ryde and Voi. */
    private val oslo = MapRegion(GeoPoint(59.9109, 10.7528), latitudeDelta = 0.01, longitudeDelta = 0.01)

    /** Dallas, outside the tests' catalog, which Bird left on 1 December 2026. */
    private val dallas = MapRegion(GeoPoint(32.7767, -96.7970), latitudeDelta = 0.01, longitudeDelta = 0.01)

    /** Skien, where the tests' catalog pauses Ryde from 15 December until the streets are clear. */
    private val skien = MapRegion(GeoPoint(59.2075, 9.6107), latitudeDelta = 0.01, longitudeDelta = 0.01)

    private val birdZurich = Departed(Bird, city = "Zürich", left = "2026-12-07")
    private val dottBruxelles = Departed(Dott, city = "Bruxelles", left = "2026-12-18", bikesStay = true)
    private val birdDallas = Departed(Bird, city = "Dallas", left = "2026-12-01")
    private val spinDallas = Departed(Spin, city = "Dallas", left = "2026-12-01")
    private val limeDallas = Departed(Lime, city = "Dallas", left = "2026-12-01")

    private fun meta(
        departed: List<Departed> = emptyList(),
        onBreak: List<OnBreak> = emptyList(),
        unsupported: List<String> = emptyList(),
    ) = ScooterResponseMetadata(
        partial = false,
        failedSources = emptyList(),
        unsupported = unsupported,
        departed = departed,
        onBreak = onBreak,
    )

    private fun TestScope.loaded(
        response: ScooterResponse,
        region: MapRegion,
        analytics: RecordingAnalytics? = null,
        clock: TestClock? = null,
    ): ScooterMapController {
        val api = StubScooterAPI(response)
        val model = makeController(api, clock = clock, analytics = analytics)
        model.updateViewport(region, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        return model
    }

    private fun summaryOf(dock: ScooterDockContent): ScooterDockSummary =
        (dock as? ScooterDockContent.Summary)?.summary ?: throw AssertionError("Expected the dock summary, got $dock")

    @Test
    fun theAnswerNamesTheProvidersGoneAndOnABreakThatThisBuildKnowsAndOlderAnswersNone() {
        val payload = ScooterAPIJson.decodeFromString<ScooterAPIResponsePayload>(
            """
            {"vehicles": [], "clusters": [], "providers": {}, "meta": {"partial": false, "stale": false,
             "failedSources": [], "sources": {}, "generatedAt": "2026-12-15T09:00:00.000Z",
             "truncated": false, "totalVehicles": 0, "mode": "vehicles",
             "departed": [{"provider": "bird", "city": "Zürich", "left": "2026-12-07"},
                          {"provider": "dott", "city": "Bruxelles", "left": "2026-12-18", "bikesStay": true},
                          {"provider": "trott", "city": "Zürich", "left": "2026-12-07"}],
             "onBreak": [{"provider": "bird", "city": "Bloomington", "back": "2027-03-15"},
                         {"provider": "spin", "city": "East Lansing", "untilClear": true},
                         {"provider": "voi", "city": "Skien"},
                         {"provider": "trott", "city": "Skien"}]}}
            """,
        ).model
        // A provider this build doesn't know is left out: it would have no chip to grey.
        assertEquals(listOf(birdZurich, dottBruxelles), payload.meta?.departed)
        assertEquals(
            listOf(
                OnBreak(Bird, city = "Bloomington", back = "2027-03-15"),
                OnBreak(Spin, city = "East Lansing", untilClear = true),
                OnBreak(Voi, city = "Skien"),
            ),
            payload.meta?.onBreak,
        )
        // Nothing of them is a failure.
        assertEquals(emptyList<String>(), payload.meta?.failedSources)

        val before = ScooterAPIJson.decodeFromString<ScooterAPIResponsePayload>(
            """
            {"vehicles": [], "clusters": [], "providers": {}, "meta": {"partial": false, "stale": false,
             "failedSources": [], "sources": {}, "generatedAt": "2026-12-13T09:00:00.000Z",
             "truncated": false, "totalVehicles": 0, "mode": "vehicles"}}
            """,
        ).model
        assertEquals(emptyList<Departed>(), before.meta?.departed)
        assertEquals(emptyList<OnBreak>(), before.meta?.onBreak)
    }

    @Test
    fun thoseGoneComeFirstThenThoseOnABreakEachOnceAndNoneWithScootersInView() {
        val voiBreak = OnBreak(Voi, city = "Zürich")
        val birdBreak = OnBreak(Bird, city = "Zürich", back = "2027-03-15")
        val dottBreak = OnBreak(Dott, city = "Zürich", untilClear = true)
        assertEquals(
            listOf(birdZurich, voiBreak),
            ScooterProviderAway.listed(listOf(birdZurich), listOf(voiBreak, birdBreak), present = emptySet()),
        )
        // Dott's scooters are in view: it is counted as any other.
        assertEquals(
            listOf(birdZurich, voiBreak),
            ScooterProviderAway.listed(listOf(birdZurich), listOf(dottBreak, voiBreak), present = setOf(Dott)),
        )
        // Gone and on a break: listed once, as gone. On a break alone: as that.
        assertEquals(listOf(birdZurich), ScooterProviderAway.listed(listOf(birdZurich), listOf(birdBreak), present = emptySet()))
        assertEquals(listOf(birdBreak), ScooterProviderAway.listed(emptyList(), listOf(birdBreak), present = emptySet()))
        assertEquals(emptyList<ScooterProviderAway>(), ScooterProviderAway.listed(listOf(birdZurich), emptyList(), present = setOf(Bird)))
    }

    @Test
    fun aProviderGoneBesideOthersIsAGreyChipAfterThoseCountedAndBeforeThoseNoLongerShown() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "voi", provider = "voi", latitude = 59.9109, longitude = 10.7528),
                    scooter(id = "voi2", provider = "voi", latitude = 59.911, longitude = 10.7529),
                    scooter(id = "bolt", provider = "bolt", latitude = 59.911, longitude = 10.753),
                ),
                meta = meta(departed = listOf(Departed(Bird, city = "Oslo", left = "2026-12-07")), unsupported = listOf("ryde")),
            ),
            oslo,
        )

        assertEquals(listOf(Departed(Bird, city = "Oslo", left = "2026-12-07")), model.awayProviders)
        // Not one of the providers: not counted by "All", nor chosen, nor down.
        assertEquals(listOf(Bolt, Voi), model.availableProviders)
        assertEquals(3, model.allProviderCount)
        assertTrue(model.allProvidersSelected)
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)

        // Voi's two, Bolt's one, then Bird's grey chip, then Ryde's.
        val summary = summaryOf(model.dock)
        assertEquals(listOf(Voi, Bolt, Bird, Ryde), summary.chips.map { it.provider })
        val bird = summary.chips[2]
        assertEquals(Departed(Bird, city = "Oslo", left = "2026-12-07"), bird.away)
        assertTrue(bird.isUnshown)
        assertFalse(bird.isUnsupported)
        assertFalse(bird.isEnabled)
        assertFalse(bird.isSelected)
        assertFalse(bird.isDown)
        assertEquals(0, bird.count)
        assertTrue(summary.chips.last().isUnsupported)
        assertNull(summary.chips.last().away)
        // The chips say it: no notice, the count, and "Live".
        assertEquals(3, summary.count)
        assertFalse(summary.everyProviderAway)
        assertTrue(summary.notices.none { it is ScooterDockNotice.Departed })

        // Choosing one provider leaves it as it was, and "All" is still all of the providers.
        model.showProviders(setOf(Voi))
        assertEquals(Bird, model.dockChips[2].provider)
        assertFalse(model.dockChips[2].isSelected)
        model.showProviders(setOf(Bolt, Voi))
        assertTrue(model.allProvidersSelected)
    }

    @Test
    fun inZurichBirdGoneIsGreyedAfterTheSwissOperatorsCounted() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(scooter(id = "lime", provider = "lime", latitude = 47.3769, longitude = 8.5417)),
                meta = meta(departed = listOf(birdZurich)),
            ),
            zurich,
        )
        assertTrue(Bird !in model.availableProviders)
        assertEquals(Lime, model.dockChips.first().provider)
        assertEquals(listOf(Bird), model.dockChips.filter { it.away != null }.map { it.provider })
        assertEquals(Bird, model.dockChips.last().provider)
    }

    @Test
    fun aProviderWithScootersInViewIsNotAwayEvenFaded() = runTest {
        val counted = loaded(
            ScooterResponse(
                vehicles = listOf(scooter(id = "bird", provider = "bird", latitude = 47.3769, longitude = 8.5417)),
                meta = meta(departed = listOf(birdZurich)),
            ),
            zurich,
        )
        assertTrue(counted.awayProviders.isEmpty())
        assertTrue(Bird in counted.availableProviders)
        assertTrue(counted.dockChips.none { it.away != null })

        val faded = loaded(
            ScooterResponse(
                vehicles = emptyList(),
                lastSeenVehicles = listOf(scooter(id = "bird", provider = "bird", latitude = 47.3769, longitude = 8.5417)),
                meta = ScooterResponseMetadata(
                    partial = false,
                    stale = true,
                    failedSources = emptyList(),
                    refreshing = true,
                    departed = listOf(birdZurich),
                ),
            ),
            zurich,
        )
        assertTrue(faded.awayProviders.isEmpty())
    }

    @Test
    fun whereOnlyAProviderGoneRunsTheDockSaysSoRatherThanOfferingOtherCities() = runTest {
        val model = loaded(ScooterResponse(vehicles = emptyList(), meta = meta(departed = listOf(birdDallas))), dallas)

        assertTrue(model.availableProviders.isEmpty())
        // Not the closest cities: the summary, its count 0, the notice and the provider's grey chip.
        val summary = summaryOf(model.dock)
        assertEquals(0, summary.count)
        assertEquals(listOf(ScooterDockNotice.Departed(listOf(birdDallas))), summary.notices)
        assertEquals("Bird has left Dallas.", summary.notices.single().text)
        assertEquals("info.circle", summary.notices.single().systemImage)
        assertEquals(listOf(Bird), summary.chips.map { it.provider })
        assertEquals(birdDallas, summary.chips.single().away)
        // As where every provider is down: no "Live", and no hint to look elsewhere.
        assertTrue(summary.everyProviderAway)
        assertNull(summary.status())
        assertNull(summary.hint)
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)

        // The same answer from a server before meta.departed: the town is outside the coverage, as before.
        val before = loaded(ScooterResponse(vehicles = emptyList(), meta = meta()), dallas)
        assertTrue(before.dock is ScooterDockContent.OutsideCoverage)
    }

    /**
     * What the answer says of a town goes with the map to another: Bird's 👋 of Dallas stood in Zürich, where Bird rents
     * scooters, until Zürich's answer came, and with the phone offline for as long as none did.
     */
    @Test
    fun whatIsSaidOfATownIsNotSaidOfTheNextWhileItsAnswerIsOnItsWay() = runTest {
        val answer = ScooterResponse(
            vehicles = emptyList(),
            meta = ScooterResponseMetadata(
                partial = false,
                failedSources = emptyList(),
                unsupported = listOf("ryde"),
                departed = listOf(birdDallas),
                notYet = listOf(ScooterNotYetBrand(id = "trott", name = "Trott'")),
            ),
        )
        val api = StubScooterAPI(answer)
        val model = makeController(api)
        model.updateViewport(dallas, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })

        // The map moved a little: still said, while the answer for the view is on its way.
        api.setFailure(ScooterAPIError.Offline())
        model.updateViewport(dallas.copy(center = GeoPoint(32.7767 + 0.009, -96.7970)), zoom = 16)
        assertFalse(model.viewportIsLoaded)
        assertEquals(listOf(birdDallas), model.awayProviders)
        assertEquals(listOf(Ryde), model.unsupportedProviders)
        assertEquals(listOf("trott"), model.notYetBrands.map { it.id })

        // In Zürich, Bird is one of the providers, with nothing said of the other town's.
        fun saysNothingOfDallas() {
            assertEquals(emptyList<ScooterProviderAway>(), model.awayProviders)
            assertTrue(model.unsupportedProviders.isEmpty())
            assertTrue(model.notYetBrands.isEmpty())
            assertTrue(Bird in model.availableProviders)
            assertTrue(model.dockChips.none { it.away != null || it.isUnsupported })
            assertTrue(model.dockNotices.none { it is ScooterDockNotice.Departed || it is ScooterDockNotice.Unsupported })
        }
        model.updateViewport(zurich, zoom = 16)
        saysNothingOfDallas()
        assertTrue(waitUntil { model.loadIssue.value != null && !model.isLoading.value })
        saysNothingOfDallas()

        // Where no provider operates, the closest cities, at once.
        model.updateViewport(MapRegion(GeoPoint(46.7741, 8.1558), latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        assertTrue(model.dockChips.isEmpty())
        assertTrue(model.dockNotices.none { it is ScooterDockNotice.Departed || it is ScooterDockNotice.Unsupported })
    }

    @Test
    fun theNoticeNamesOneWithItsTownTwoByNameAndCallsMoreSome() {
        assertEquals("Bird has left Zürich.", ScooterDockNotice.Departed(listOf(birdZurich)).text)
        assertEquals("Bird and Spin have left this area.", ScooterDockNotice.Departed(listOf(birdDallas, spinDallas)).text)
        assertEquals(
            "Some providers have left this area.",
            ScooterDockNotice.Departed(listOf(birdDallas, spinDallas, limeDallas)).text,
        )
    }

    // Dott took its scooters out of Bruxelles on 18 December 2026 and still rents its e-bikes there, as Bolt from
    // January: it has not left the town.
    @Test
    fun aProviderWhoseBikesStayIsSaidToRentNoScootersRatherThanToHaveLeft() {
        val boltBruxelles = Departed(Bolt, city = "Bruxelles", left = "2027-01-01", bikesStay = true)
        assertEquals("👋", dottBruxelles.emoji)
        assertEquals("departed_view", dottBruxelles.viewEvent)
        assertEquals("Dott: no longer rents scooters here", dottBruxelles.label)
        assertEquals("No longer rents scooters here", dottBruxelles.note)
        assertEquals("Dott no longer rents scooters in Bruxelles", ScooterAwayExplanation(dottBruxelles).title)
        assertTrue(ScooterAwayExplanation(dottBruxelles).body.startsWith("Dott stopped renting scooters in Bruxelles on "))
        assertEquals("Dott no longer rents scooters in Bruxelles.", ScooterDockNotice.Departed(listOf(dottBruxelles)).text)
        assertEquals("Bolt and Dott no longer rent scooters here.", ScooterDockNotice.Departed(listOf(boltBruxelles, dottBruxelles)).text)
        assertEquals("Bird and Dott no longer rent scooters here.", ScooterDockNotice.Departed(listOf(birdZurich, dottBruxelles)).text)
        assertEquals(
            "Some providers no longer rent scooters here.",
            ScooterDockNotice.Departed(listOf(birdZurich, boltBruxelles, dottBruxelles)).text,
        )
    }

    @Test
    fun whereOnlyAProviderOnABreakRunsTheSeasonSaysItAndNoNoticeOfDeparture() = runTest {
        val clock = TestClock()
        clock.now = OffsetDateTime.parse("2026-12-20T12:00:00Z").toInstant()
        val rydeBreak = OnBreak(Ryde, city = "Skien", untilClear = true)
        val model = loaded(ScooterResponse(vehicles = emptyList(), meta = meta(onBreak = listOf(rydeBreak))), skien, clock = clock)

        assertEquals(listOf(rydeBreak), model.awayProviders)
        assertTrue(model.availableProviders.isEmpty())
        val summary = summaryOf(model.dock)
        assertEquals(listOf(Ryde), summary.chips.map { it.provider })
        assertEquals(rydeBreak, summary.chips.single().away)
        assertTrue(summary.notices.any { it is ScooterDockNotice.Season })
        assertTrue(summary.notices.none { it is ScooterDockNotice.Departed })
        assertTrue(summary.everyProviderAway)
        assertNull(summary.status())
        assertNull(summary.hint)
    }

    @Test
    fun besideAProviderOnABreakTheNoticeNamesThoseGoneAlone() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = emptyList(),
                meta = meta(departed = listOf(birdDallas), onBreak = listOf(OnBreak(Spin, city = "Dallas"))),
            ),
            dallas,
        )
        val summary = summaryOf(model.dock)
        assertEquals(listOf(Bird, Spin), summary.chips.map { it.provider })
        assertEquals(listOf(ScooterDockNotice.Departed(listOf(birdDallas))), summary.notices)
    }

    @Test
    fun theChipAndTheRowSayWhyWithAWavingHandOrASnowman() {
        assertEquals("👋", birdZurich.emoji)
        assertEquals("Bird: left this area", birdZurich.label)
        assertEquals("Left this area", birdZurich.note)
        val spinBreak = OnBreak(Spin, city = "East Lansing", untilClear = true)
        assertEquals("☃️", spinBreak.emoji)
        assertEquals("Spin: on a seasonal break", spinBreak.label)
        assertEquals("On a seasonal break", spinBreak.note)
    }

    @Test
    fun theExplanationSaysTheDayItLeftOrWhenItsScootersAreBack() {
        val departed = ScooterAwayExplanation(birdZurich)
        assertEquals("Bird has left Zürich", departed.title)
        assertEquals(
            "Bird stopped renting scooters in Zürich on December 7. Its scooters are no longer on the streets here.",
            departed.body,
        )
        assertEquals("OK", departed.dismiss)

        val back = ScooterAwayExplanation(OnBreak(Bird, city = "Bloomington", back = "2027-03-15"))
        assertEquals("Bird is on a seasonal break", back.title)
        assertEquals("Bird has put its scooters away for the season in Bloomington. They’re back in March.", back.body)

        val clear = ScooterAwayExplanation(OnBreak(Spin, city = "East Lansing", untilClear = true))
        assertEquals("Spin is on a seasonal break", clear.title)
        assertEquals(
            "Spin has put its scooters away for the season in East Lansing. They’re back once the streets are clear of snow and ice.",
            clear.body,
        )
        // A day back says more than the snow.
        assertEquals(
            back.body.replace("Bird", "Spin").replace("Bloomington", "East Lansing"),
            ScooterAwayExplanation(OnBreak(Spin, city = "East Lansing", back = "2027-03-15", untilClear = true)).body,
        )

        val unknown = ScooterAwayExplanation(OnBreak(Voi, city = "Skien"))
        assertEquals(
            "Voi has put its scooters away for the season in Skien and hasn’t said when they’ll be back.",
            unknown.body,
        )
        // A day that isn't one is no month.
        assertEquals(unknown.body, ScooterAwayExplanation(OnBreak(Voi, city = "Skien", back = "2027-13-01")).body)
    }

    @Test
    fun theFiltersListThoseAwayAfterTheProvidersAndBeforeThoseNoLongerShown() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(scooter(id = "voi", provider = "voi", latitude = 59.9109, longitude = 10.7528)),
                meta = meta(
                    departed = listOf(Departed(Bird, city = "Oslo", left = "2026-12-07")),
                    onBreak = listOf(OnBreak(Dott, city = "Oslo")),
                    unsupported = listOf("ryde"),
                ),
            ),
            oslo,
        )
        val only = model.filterGroups.single()
        assertEquals(listOf(Bolt, Voi, Bird, Dott, Ryde), only.entries.map { it.provider })
        assertEquals(listOf(null, null, "Left this area", "On a seasonal break", null), only.entries.map { it.away?.note })
        // filterProviders, which "All" and the counts read, are the providers alone.
        assertEquals(listOf(Bolt, Voi), model.filterProviders.map { it.provider })

        model.chooseVehicleKinds(ScooterVehicleKinds.Both)
        val scooters = model.filterGroups.first { it.kind == ScooterVehicleKinds.Scooters }
        assertEquals(listOf(Bird, Dott), scooters.entries.filter { it.away != null }.map { it.provider })
        assertTrue(model.filterGroups.filter { it.kind == ScooterVehicleKinds.Bikes }.all { group -> group.entries.none { it.away != null } })
    }

    @Test
    fun withBikesAloneNoProviderIsAway() = runTest {
        val model = loaded(ScooterResponse(vehicles = emptyList(), meta = meta(departed = listOf(birdDallas))), dallas)
        model.chooseVehicleKinds(ScooterVehicleKinds.Bikes)
        assertTrue(model.awayProviders.isEmpty())
        assertTrue(model.filterGroups.all { group -> group.entries.none { it.away != null } })
        assertTrue(model.dockNotices.none { it is ScooterDockNotice.Departed })
        assertTrue(model.dockChips.none { it.away != null })
    }

    @Test
    fun theGreyChipIsCountedOnceAnAppStartAndEachTapThatOpensTheExplanation() = runTest {
        val analytics = RecordingAnalytics()
        val spinBreak = OnBreak(Spin, city = "Dallas", untilClear = true)
        val model = loaded(
            ScooterResponse(vehicles = emptyList(), meta = meta(departed = listOf(birdDallas), onBreak = listOf(spinBreak))),
            dallas,
            analytics,
        )
        val before = analytics.events.size

        // Zoomed out to the city totals, the dock lists a whole country's: none is counted.
        model.updateViewport(dallas, zoom = 10)
        model.awayChipsShown(listOf(birdDallas, spinBreak))
        assertTrue(analytics.events.drop(before).none { it.name?.endsWith("_view") == true })
        model.updateViewport(dallas, zoom = 16)

        model.awayChipsShown(listOf(birdDallas, spinBreak))
        model.awayChipsShown(listOf(spinBreak))
        model.awayChipsShown(listOf(birdDallas, spinBreak))
        val shown = analytics.events.drop(before).filter { it.name == "departed_view" || it.name == "on_break_view" }
        assertEquals(listOf("departed_view" to "bird", "on_break_view" to "spin"), shown.map { it.name to it.provider })

        assertNull(model.awayExplanation.value)
        model.explainAway(birdDallas)
        assertEquals(ScooterAwayExplanation(birdDallas), model.awayExplanation.value)
        model.dismissAwayExplanation()
        assertNull(model.awayExplanation.value)
        model.explainAway(birdDallas)
        model.dismissAwayExplanation()
        model.explainAway(spinBreak)
        val opens = analytics.events.filter { it.name == "departed_open" || it.name == "on_break_open" }
        assertEquals(
            listOf("departed_open" to "bird", "departed_open" to "bird", "on_break_open" to "spin"),
            opens.map { it.name to it.provider },
        )
        assertEquals(ScooterAwayExplanation(spinBreak), model.awayExplanation.value)
        // The explanations of providers no longer shown, or not shown yet, are others.
        assertNull(model.unsupportedExplanation.value)
        assertNull(model.notYetExplanation.value)

        // Nothing else is sent for them: no filter is changed, and they are not "unsupported".
        assertTrue(analytics.events.none { it.name == "provider_filter" || it.name == "providers_all" })
        assertTrue(analytics.events.none { it.name?.startsWith("unsupported_") == true })
        // A new app start counts them again.
        val again = RecordingAnalytics()
        val restarted = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), analytics = again)
        restarted.updateViewport(dallas, zoom = 16)
        restarted.awayChipsShown(listOf(birdDallas))
        assertEquals(listOf("bird"), again.events.filter { it.name == "departed_view" }.map { it.provider })
    }
}
