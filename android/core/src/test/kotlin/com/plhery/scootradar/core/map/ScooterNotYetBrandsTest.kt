package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.api.ScooterAPIJson
import com.plhery.scootradar.core.generated.ScooterAPIResponsePayload
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Ryde
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterDockNotice
import com.plhery.scootradar.core.model.ScooterDockSummary
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterNotYetBrand
import com.plhery.scootradar.core.model.ScooterNotYetExplanation
import com.plhery.scootradar.core.model.ScooterProviderHealth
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

// The brands known to rent scooters in view whose scooters ScootRadar doesn't show there yet (meta.notYet,
// data/not-yet-providers.json), which this build need not know: a grey chip by name after those of the providers no
// longer shown, never counted, chosen or down, a notice where they are all there is, no season, a greyed row in the
// Filters, and their use counters (not_yet_view, not_yet_open).
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterNotYetBrandsTest {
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

    /** A brand no build of the app knows, by its own slug. */
    private val trott = ScooterNotYetBrand(id = "trott", name = "Trott'")

    /** Umeå, outside the tests' catalog. */
    private val umea = MapRegion(GeoPoint(63.8258, 20.2630), latitudeDelta = 0.01, longitudeDelta = 0.01)

    /** Oslo, where the tests' catalog has Bolt, Ryde and Voi. */
    private val oslo = MapRegion(GeoPoint(59.9109, 10.7528), latitudeDelta = 0.01, longitudeDelta = 0.01)

    private fun meta(notYet: List<ScooterNotYetBrand>, unsupported: List<String> = emptyList()) = ScooterResponseMetadata(
        partial = false,
        failedSources = emptyList(),
        unsupported = unsupported,
        notYet = notYet,
    )

    private fun TestScope.loaded(response: ScooterResponse, region: MapRegion, analytics: RecordingAnalytics? = null): ScooterMapController {
        val api = StubScooterAPI(response)
        val model = makeController(api, analytics = analytics)
        model.updateViewport(region, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        return model
    }

    private fun summaryOf(dock: ScooterDockContent): ScooterDockSummary =
        (dock as? ScooterDockContent.Summary)?.summary ?: throw AssertionError("Expected the dock summary, got $dock")

    @Test
    fun theAnswerNamesTheBrandsByNameWhetherOrNotTheBuildKnowsThemAndOlderAnswersNone() {
        val payload = ScooterAPIJson.decodeFromString<ScooterAPIResponsePayload>(
            """
            {"vehicles": [], "clusters": [], "providers": {}, "meta": {"partial": false, "stale": false,
             "failedSources": [], "sources": {}, "generatedAt": "2026-12-14T09:00:00.000Z",
             "truncated": false, "totalVehicles": 0, "mode": "vehicles",
             "notYet": [{"id": "lime", "name": "Lime"}, {"id": "trott", "name": "Trott'"}]}}
            """,
        ).model
        assertEquals(listOf(ScooterNotYetBrand("lime", "Lime"), trott), payload.meta?.notYet)
        // Nothing of them is a failure.
        assertEquals(emptyList<String>(), payload.meta?.failedSources)

        val before = ScooterAPIJson.decodeFromString<ScooterAPIResponsePayload>(
            """
            {"vehicles": [], "clusters": [], "providers": {}, "meta": {"partial": false, "stale": false,
             "failedSources": [], "sources": {}, "generatedAt": "2026-12-13T09:00:00.000Z",
             "truncated": false, "totalVehicles": 0, "mode": "vehicles"}}
            """,
        ).model
        assertEquals(emptyList<ScooterNotYetBrand>(), before.meta?.notYet)
    }

    @Test
    fun aBrandIsToldByItsNameAndItsInitial() {
        assertEquals("Trott': not on ScootRadar yet", trott.label)
        assertEquals("T", trott.initial)
        assertEquals("E", ScooterNotYetBrand("e", "'e-roller").initial)
        assertEquals("?", ScooterNotYetBrand("x", "…").initial)
    }

    @Test
    fun whereOthersOperateTheBrandIsAGreyChipAfterThoseNoLongerShownAndNothingElse() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "voi", provider = "voi", latitude = 59.9109, longitude = 10.7528),
                    scooter(id = "bolt", provider = "bolt", latitude = 59.911, longitude = 10.753),
                ),
                meta = meta(notYet = listOf(trott), unsupported = listOf("ryde")),
            ),
            oslo,
        )

        assertEquals(listOf(trott), model.notYetBrands)
        // Not one of the providers: not counted by "All", nor chosen, nor down.
        assertEquals(listOf(Bolt, Voi), model.availableProviders)
        assertEquals(2, model.allProviderCount)
        assertTrue(model.allProvidersSelected)
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)

        // The providers' chips, Ryde's grey one last of them, then the brand's.
        val summary = summaryOf(model.dock)
        assertEquals(listOf(Bolt, Voi, Ryde), summary.chips.map { it.provider })
        assertTrue(summary.chips.last().isUnsupported)
        assertEquals(listOf(trott), summary.notYet)
        // The chips say it: no notice, the count, and "Live".
        assertEquals(2, summary.count)
        assertFalse(summary.everyProviderNotYet)
        assertTrue(summary.notices.none { it is ScooterDockNotice.NotYet || it is ScooterDockNotice.Unsupported })

        // Choosing one provider leaves the brand as it was, and "All" is still all of the providers.
        model.showProviders(setOf(Voi))
        assertEquals(listOf(trott), summaryOf(model.dock).notYet)
        model.showProviders(setOf(Bolt, Voi))
        assertTrue(model.allProvidersSelected)
    }

    @Test
    fun aBrandThatIsAProviderInViewOrNoLongerShownHereIsLeftOut() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(scooter(id = "voi", provider = "voi", latitude = 59.9109, longitude = 10.7528)),
                meta = meta(
                    notYet = listOf(
                        // Its scooters are counted in view.
                        ScooterNotYetBrand("voi", "Voi"),
                        // Among the chips, as the catalog has it here, though none of its scooters is in view.
                        ScooterNotYetBrand("bolt", "Bolt"),
                        // No longer shown here, which says more.
                        ScooterNotYetBrand("ryde", "Ryde"),
                        trott,
                    ),
                    unsupported = listOf("ryde"),
                ),
            ),
            oslo,
        )
        assertEquals(listOf(trott), model.notYetBrands)
        // Voi's counted scooter first, then Bolt's chip of none, then Ryde's grey one.
        assertEquals(listOf(Voi, Bolt, Ryde), model.dockChips.map { it.provider })
    }

    @Test
    fun theBrandsAreInTheirNamesOrderAsTheServerSortsThem() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = emptyList(),
                meta = meta(notYet = listOf(ScooterNotYetBrand("zeus", "Zeus"), trott, ScooterNotYetBrand("acme", "acme"))),
            ),
            umea,
        )
        // As String.localeCompare(name, 'en'): "acme" before the capitals.
        assertEquals(listOf("acme", "Trott'", "Zeus"), model.notYetBrands.map { it.name })
    }

    @Test
    fun whereOnlyANotYetBrandRunsTheDockSaysSoRatherThanOfferingOtherCities() = runTest {
        val model = loaded(ScooterResponse(vehicles = emptyList(), meta = meta(notYet = listOf(trott))), umea)

        assertTrue(model.availableProviders.isEmpty())
        // Not the closest cities: the summary, its count 0, the notice and the brand's grey chip.
        val summary = summaryOf(model.dock)
        assertEquals(0, summary.count)
        assertEquals(listOf(ScooterDockNotice.NotYet(listOf(trott))), summary.notices)
        assertEquals("ScootRadar doesn’t show Trott' here yet.", summary.notices.single().text)
        assertEquals("info.circle", summary.notices.single().systemImage)
        assertTrue(summary.chips.isEmpty())
        assertEquals(listOf(trott), summary.notYet)
        // As where every provider is down: no "Live", and no hint to look elsewhere.
        assertTrue(summary.everyProviderNotYet)
        assertNull(summary.status())
        assertNull(summary.hint)
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)

        // The same answer from a server before meta.notYet: the town is outside the coverage, as before.
        val before = loaded(ScooterResponse(vehicles = emptyList(), meta = meta(notYet = emptyList())), umea)
        assertTrue(before.dock is ScooterDockContent.OutsideCoverage)
    }

    @Test
    fun besideAProviderNoLongerShownAloneTheNoticesNameBothInTurn() = runTest {
        val model = loaded(
            ScooterResponse(vehicles = emptyList(), meta = meta(notYet = listOf(trott), unsupported = listOf("ryde"))),
            umea,
        )
        val summary = summaryOf(model.dock)
        assertEquals(
            listOf(ScooterDockNotice.Unsupported(listOf(Ryde)), ScooterDockNotice.NotYet(listOf(trott))),
            summary.notices,
        )
        assertEquals(listOf(Ryde), summary.chips.map { it.provider })
        assertEquals(listOf(trott), summary.notYet)
        assertTrue(summary.everyProviderUnsupported)
        assertTrue(summary.everyProviderNotYet)
        assertNull(summary.status())
        assertNull(summary.hint)
    }

    @Test
    fun theNoticeNamesOneOrTwoBrandsAndCallsMoreSome() {
        val zeus = ScooterNotYetBrand("zeus", "Zeus")
        assertEquals("ScootRadar doesn’t show Trott' here yet.", ScooterDockNotice.NotYet(listOf(trott)).text)
        assertEquals("ScootRadar doesn’t show Trott' or Zeus here yet.", ScooterDockNotice.NotYet(listOf(trott, zeus)).text)
        assertEquals(
            "ScootRadar doesn’t show some providers here yet.",
            ScooterDockNotice.NotYet(listOf(trott, zeus, ScooterNotYetBrand("lime", "Lime"))).text,
        )
    }

    @Test
    fun theExplanationNamesTheBrandAndItsApp() {
        val explanation = ScooterNotYetExplanation(trott)
        assertEquals("Trott' isn’t on ScootRadar yet", explanation.title)
        assertEquals(
            "Trott' rents scooters in this area, but ScootRadar can’t show them yet. You can find them in the Trott' app.",
            explanation.body,
        )
        assertEquals("OK", explanation.dismiss)
        assertEquals("Not on ScootRadar yet", ScooterNotYetExplanation.note)
    }

    @Test
    fun noSeasonIsSaidWhileANotYetBrandOperatesInView() = runTest {
        // Skien in its winter pause, with nothing in view: the season, until the answer names a brand not shown yet.
        val clock = TestClock()
        clock.now = OffsetDateTime.parse("2027-03-20T12:00:00Z").toInstant()
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), meta = meta(notYet = emptyList())))
        val model = makeController(api, clock = clock)
        model.updateViewport(MapRegion(GeoPoint(59.2075, 9.6107), latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertTrue(model.dockNotices.any { it is ScooterDockNotice.Season })

        api.setResponse(ScooterResponse(vehicles = emptyList(), meta = meta(notYet = listOf(trott))))
        model.refresh()
        assertTrue(waitUntil { api.calls == 2 && model.notYetBrands.isNotEmpty() && !model.isLoading.value })
        assertTrue(model.dockNotices.none { it is ScooterDockNotice.Season })
    }

    @Test
    fun theFiltersListTheBrandsLastInTheScootersList() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(scooter(id = "voi", provider = "voi", latitude = 59.9109, longitude = 10.7528)),
                meta = meta(notYet = listOf(trott), unsupported = listOf("ryde")),
            ),
            oslo,
        )
        val only = model.filterGroups.single()
        assertEquals(listOf(Bolt, Voi, Ryde), only.entries.map { it.provider })
        assertEquals(listOf(trott), only.notYet)
        // filterProviders, which "All" and the counts read, are the providers alone.
        assertEquals(listOf(Bolt, Voi), model.filterProviders.map { it.provider })

        model.chooseVehicleKinds(ScooterVehicleKinds.Both)
        val scooters = model.filterGroups.first { it.kind == ScooterVehicleKinds.Scooters }
        assertEquals(listOf(trott), scooters.notYet)
        assertTrue(model.filterGroups.filter { it.kind == ScooterVehicleKinds.Bikes }.all { it.notYet.isEmpty() })
    }

    @Test
    fun whereOnlyANotYetBrandRunsTheFiltersListIt() = runTest {
        val model = loaded(ScooterResponse(vehicles = emptyList(), meta = meta(notYet = listOf(trott))), umea)
        val only = model.filterGroups.single()
        assertTrue(only.entries.isEmpty())
        assertEquals(listOf(trott), only.notYet)
        assertFalse(only.isEmpty)

        // With Both, the scooters' list is kept for it, though it lists no provider.
        model.chooseVehicleKinds(ScooterVehicleKinds.Both)
        assertEquals(listOf(trott), model.filterGroups.single { it.kind == ScooterVehicleKinds.Scooters }.notYet)
    }

    @Test
    fun withBikesAloneNoBrandIsListed() = runTest {
        val model = loaded(ScooterResponse(vehicles = emptyList(), meta = meta(notYet = listOf(trott))), umea)
        model.chooseVehicleKinds(ScooterVehicleKinds.Bikes)
        assertTrue(model.notYetBrands.isEmpty())
        assertTrue(model.filterGroups.all { it.notYet.isEmpty() })
        assertTrue(model.dockNotices.none { it is ScooterDockNotice.NotYet })
        val dock = model.dock
        assertTrue("$dock", dock !is ScooterDockContent.Summary || dock.summary.notYet.isEmpty())
    }

    @Test
    fun theGreyChipIsCountedOnceAnAppStartAndEachTapThatOpensTheExplanation() = runTest {
        val analytics = RecordingAnalytics()
        val lime = ScooterNotYetBrand("lime", "Lime")
        val model = loaded(ScooterResponse(vehicles = emptyList(), meta = meta(notYet = listOf(lime, trott))), umea, analytics)
        val before = analytics.events.size

        // Zoomed out to the city totals, the dock lists a whole country's: none is counted.
        model.updateViewport(umea, zoom = 10)
        model.notYetChipsShown(listOf(lime, trott))
        assertTrue(analytics.events.drop(before).none { it.name?.endsWith("_view") == true })
        model.updateViewport(umea, zoom = 16)

        model.notYetChipsShown(listOf(lime, trott))
        model.notYetChipsShown(listOf(trott))
        model.notYetChipsShown(listOf(lime, trott))
        val views = analytics.events.drop(before).filter { it.name == "not_yet_view" }
        assertEquals(listOf("lime", "trott"), views.map { it.provider })

        assertNull(model.notYetExplanation.value)
        model.explainNotYet(trott)
        assertEquals(ScooterNotYetExplanation(trott), model.notYetExplanation.value)
        model.dismissNotYetExplanation()
        assertNull(model.notYetExplanation.value)
        model.explainNotYet(trott)
        model.dismissNotYetExplanation()
        model.explainNotYet(lime)
        val opens = analytics.events.filter { it.name == "not_yet_open" }
        assertEquals(listOf("trott", "trott", "lime"), opens.map { it.provider })
        assertEquals(ScooterNotYetExplanation(lime), model.notYetExplanation.value)
        // The explanation of a provider no longer shown is another.
        assertNull(model.unsupportedExplanation.value)

        // Nothing else is sent for them: no filter is changed, and they are not "unsupported".
        assertTrue(analytics.events.none { it.name == "provider_filter" || it.name == "providers_all" })
        assertTrue(analytics.events.none { it.name?.startsWith("unsupported_") == true })
        // A new app start counts them again.
        val again = RecordingAnalytics()
        val restarted = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), analytics = again)
        restarted.updateViewport(umea, zoom = 16)
        restarted.notYetChipsShown(listOf(trott))
        assertEquals(listOf("trott"), again.events.filter { it.name == "not_yet_view" }.map { it.provider })
    }
}
