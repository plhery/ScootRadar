package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.api.ScooterAPIJson
import com.plhery.scootradar.core.generated.ScooterAPIResponsePayload
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Ryde
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterDockNotice
import com.plhery.scootradar.core.model.ScooterDockSummary
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterProviderHealth
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.core.model.ScooterUnsupportedExplanation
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

// The providers ScootRadar no longer shows in an area (meta.unsupported), as Ryde in its 64 Swedish, Finnish, German
// and Norwegian towns since 14 December 2026: a grey chip after the others, never counted, chosen or down, a notice
// where they are all there is, no season, a greyed row in the Filters, and their use counters (unsupported_view,
// unsupported_open).
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterUnsupportedProvidersTest {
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

    /** Umeå, where Ryde was the only operator, and which the app's catalog no longer lists. */
    private val umea = MapRegion(GeoPoint(63.8258, 20.2630), latitudeDelta = 0.01, longitudeDelta = 0.01)

    /** Oslo, where the tests' catalog has Bolt, Ryde and Voi. */
    private val oslo = MapRegion(GeoPoint(59.9109, 10.7528), latitudeDelta = 0.01, longitudeDelta = 0.01)

    private val zurich = MapRegion(GeoPoint(47.3769, 8.5417), latitudeDelta = 0.01, longitudeDelta = 0.01)

    private fun meta(unsupported: List<String>, failedSources: List<String> = emptyList()) = ScooterResponseMetadata(
        partial = failedSources.isNotEmpty(),
        failedSources = failedSources,
        unsupported = unsupported,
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
    fun theAnswerNamesTheProvidersNoLongerShownAndOlderAnswersNone() {
        val payload = ScooterAPIJson.decodeFromString<ScooterAPIResponsePayload>(
            """
            {"vehicles": [], "clusters": [], "providers": {}, "meta": {"partial": true, "stale": false,
             "failedSources": ["unsupported:ryde_app_se_umea"], "sources": {}, "generatedAt": "2026-12-14T09:00:00.000Z",
             "truncated": false, "totalVehicles": 0, "mode": "vehicles", "unsupported": ["ryde"]}}
            """,
        ).model
        assertEquals(listOf("ryde"), payload.meta?.unsupported)

        val before = ScooterAPIJson.decodeFromString<ScooterAPIResponsePayload>(
            """
            {"vehicles": [], "clusters": [], "providers": {}, "meta": {"partial": false, "stale": false,
             "failedSources": [], "sources": {}, "generatedAt": "2026-12-13T09:00:00.000Z",
             "truncated": false, "totalVehicles": 0, "mode": "vehicles"}}
            """,
        ).model
        assertEquals(emptyList<String>(), before.meta?.unsupported)
    }

    @Test
    fun anUnsupportedAreaInFailedSourcesIsNoFailureAndAnUnsupportedProviderIsNeverDown() {
        val health = ScooterProviderHealth(
            failedSources = listOf("unsupported:ryde_app_se_umea", "unsupported:ryde_app_fi_turku"),
            operating = listOf(Ryde, Voi),
            inView = emptySet(),
        )
        assertEquals(ScooterProviderHealth.healthy, health)

        // A failed feed of a provider the answer says ScootRadar no longer shows here doesn't make it down.
        val named = ScooterProviderHealth(
            failedSources = listOf("norway:ryde_no_oslo", "norway:voi_no_oslo"),
            operating = listOf(Ryde, Voi),
            inView = emptySet(),
            unsupported = setOf(Ryde),
        )
        assertEquals(listOf(Voi), named.downProviders)
        assertFalse(named.hasUnknownFailures)
    }

    @Test
    fun anOlderAnswerWithOnlyTheUnsupportedAreasInFailedSourcesSaysNothingIsDown() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(scooter(id = "lime", provider = "lime")),
                meta = meta(unsupported = emptyList(), failedSources = listOf("unsupported:ryde_app_se_umea")),
            ),
            zurich,
        )
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)
        assertTrue(model.dockNotices.none { it is ScooterDockNotice.SomeProvidersDown || it is ScooterDockNotice.ProvidersDown })
        assertTrue(model.unsupportedProviders.isEmpty())
        assertTrue(model.dockChips.none { it.isUnsupported })
    }

    @Test
    fun whereOthersOperateTheUnsupportedProviderIsAGreyChipLastAndNothingElse() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "voi", provider = "voi", latitude = 59.9109, longitude = 10.7528),
                    scooter(id = "bolt", provider = "bolt", latitude = 59.911, longitude = 10.753),
                ),
                // An id this build doesn't know is left out.
                meta = meta(unsupported = listOf("ryde", "someday"), failedSources = listOf("unsupported:ryde_no_oslo")),
            ),
            oslo,
        )

        assertEquals(listOf(Ryde), model.unsupportedProviders)
        // Not one of the providers: not counted by "All", nor chosen, nor down.
        assertEquals(listOf(Bolt, Voi), model.availableProviders)
        assertEquals(2, model.allProviderCount)
        assertTrue(model.allProvidersSelected)
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)
        assertTrue(model.dockNotices.none { it is ScooterDockNotice.Unsupported })

        val chips = model.dockChips
        assertEquals(listOf(Bolt, Voi, Ryde), chips.map { it.provider })
        val ryde = chips.last()
        assertTrue(ryde.isUnsupported)
        assertFalse(ryde.isSelected)
        assertFalse(ryde.isEnabled)
        assertFalse(ryde.isDown)
        assertEquals(0, ryde.count)
        assertEquals("Ryde: no longer shown here", ryde.unsupportedLabel)
        assertTrue(chips.dropLast(1).none { it.isUnsupported })

        // Choosing one provider leaves the grey chip as it was, and "All" is still all of the others.
        model.showProviders(setOf(Voi))
        assertEquals(listOf(Voi), model.dockChips.filter { it.isSelected }.map { it.provider })
        assertFalse(model.dockChips.last().isEnabled)
        model.showProviders(setOf(Bolt, Voi))
        assertTrue(model.allProvidersSelected)

        // The summary is the count, with no notice of it and the usual hint.
        val summary = summaryOf(model.dock)
        assertEquals(2, summary.count)
        assertFalse(summary.everyProviderUnsupported)
        assertTrue(summary.notices.none { it is ScooterDockNotice.Unsupported })
    }

    @Test
    fun aProviderWithScootersInViewIsShownAsAnyOtherWhateverTheAnswerSays() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(scooter(id = "voi", provider = "voi", latitude = 59.9109, longitude = 10.7528)),
                meta = meta(unsupported = listOf("voi")),
            ),
            oslo,
        )
        assertTrue(model.unsupportedProviders.isEmpty())
        assertTrue(Voi in model.availableProviders)
        assertTrue(model.dockChips.none { it.isUnsupported })
    }

    @Test
    fun whereEveryProviderIsUnsupportedTheDockSaysSoRatherThanOfferingOtherCities() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = emptyList(),
                meta = meta(unsupported = listOf("ryde"), failedSources = listOf("unsupported:ryde_app_se_umea")),
            ),
            umea,
        )

        assertTrue(model.availableProviders.isEmpty())
        assertEquals(listOf(Ryde), model.unsupportedProviders)
        // Not the closest cities: the summary, its count 0, the notice and the grey chip.
        val summary = summaryOf(model.dock)
        assertEquals(0, summary.count)
        assertEquals(listOf(ScooterDockNotice.Unsupported(listOf(Ryde))), summary.notices)
        assertEquals("ScootRadar no longer shows Ryde here.", summary.notices.single().text)
        assertEquals("info.circle", summary.notices.single().systemImage)
        assertFalse(summary.notices.single().isCalm)
        assertEquals(listOf(Ryde), summary.chips.map { it.provider })
        assertTrue(summary.chips.single().isUnsupported)
        // As where every provider is down: no "Live", and no hint to look elsewhere.
        assertTrue(summary.everyProviderUnsupported)
        assertNull(summary.status())
        assertNull(summary.hint)
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)

        // The same answer from a server before meta.unsupported: the town is outside the coverage, as before.
        val before = loaded(
            ScooterResponse(vehicles = emptyList(), meta = meta(unsupported = emptyList(), failedSources = listOf("unsupported:ryde_app_se_umea"))),
            umea,
        )
        assertTrue(before.dock is ScooterDockContent.OutsideCoverage)
    }

    @Test
    fun noSeasonIsSaidWhileAProviderNoLongerShownOperatesInView() = runTest {
        // Skien in its winter pause, with nothing in view: the season, until the answer names Ryde as no longer shown.
        val clock = TestClock()
        clock.now = OffsetDateTime.parse("2027-03-20T12:00:00Z").toInstant()
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), meta = meta(unsupported = emptyList())))
        val model = makeController(api, clock = clock)
        model.updateViewport(MapRegion(GeoPoint(59.2075, 9.6107), latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertTrue(model.dockNotices.any { it is ScooterDockNotice.Season })

        api.setResponse(ScooterResponse(vehicles = emptyList(), meta = meta(unsupported = listOf("ryde"))))
        model.refresh()
        assertTrue(waitUntil { api.calls == 2 && model.unsupportedProviders.isNotEmpty() && !model.isLoading.value })
        assertTrue(model.dockNotices.none { it is ScooterDockNotice.Season })
    }

    @Test
    fun theNoticeNamesOneOrTwoProvidersAndCallsMoreSome() {
        assertEquals("ScootRadar no longer shows Ryde here.", ScooterDockNotice.Unsupported(listOf(Ryde)).text)
        assertEquals("ScootRadar no longer shows Lime and Ryde here.", ScooterDockNotice.Unsupported(listOf(Lime, Ryde)).text)
        assertEquals(
            "ScootRadar no longer shows some providers here.",
            ScooterDockNotice.Unsupported(listOf(Lime, Ryde, Voi)).text,
        )
    }

    @Test
    fun theExplanationNamesTheProviderAndItsApp() {
        val explanation = ScooterUnsupportedExplanation(Ryde)
        assertEquals("Ryde isn’t shown here", explanation.title)
        assertEquals(
            "Unfortunately, ScootRadar can no longer show Ryde’s scooters in this area. You can still find them in the Ryde app.",
            explanation.body,
        )
        assertEquals("OK", explanation.dismiss)
        assertEquals("No longer shown here", ScooterUnsupportedExplanation.note)
    }

    @Test
    fun theFiltersListTheUnsupportedProvidersAfterTheOthersInTheScootersList() = runTest {
        val model = loaded(
            ScooterResponse(
                vehicles = listOf(scooter(id = "voi", provider = "voi", latitude = 59.9109, longitude = 10.7528)),
                meta = meta(unsupported = listOf("ryde")),
            ),
            oslo,
        )
        val only = model.filterGroups.single()
        assertEquals(listOf(Bolt, Voi, Ryde), only.entries.map { it.provider })
        assertEquals(listOf(Ryde), only.entries.filter { it.isUnsupported }.map { it.provider })
        // filterProviders, which "All" and the counts read, are the others alone.
        assertEquals(listOf(Bolt, Voi), model.filterProviders.map { it.provider })

        model.chooseVehicleKinds(ScooterVehicleKinds.Both)
        val scooters = model.filterGroups.first { it.kind == ScooterVehicleKinds.Scooters }
        assertEquals(Ryde, scooters.entries.last().provider)
        assertTrue(scooters.entries.last().isUnsupported)
        assertTrue(model.filterGroups.filter { it.kind == ScooterVehicleKinds.Bikes }.all { group -> group.entries.none { it.isUnsupported } })
    }

    @Test
    fun withBikesAloneNoProviderIsUnsupported() = runTest {
        val model = loaded(
            ScooterResponse(vehicles = emptyList(), meta = meta(unsupported = listOf("ryde"))),
            umea,
        )
        model.chooseVehicleKinds(ScooterVehicleKinds.Bikes)
        assertTrue(model.unsupportedProviders.isEmpty())
        assertTrue(model.dockChips.none { it.isUnsupported })
        assertTrue(model.filterGroups.all { group -> group.entries.none { it.isUnsupported } })
    }

    @Test
    fun theGreyChipIsCountedOnceAnAppStartAndEachTapThatOpensTheExplanation() = runTest {
        val analytics = RecordingAnalytics()
        val model = loaded(
            ScooterResponse(vehicles = emptyList(), meta = meta(unsupported = listOf("ryde", "lime"))),
            umea,
            analytics,
        )
        val before = analytics.events.size

        // Zoomed out to the city totals, the dock lists a whole country's: none is counted.
        model.updateViewport(umea, zoom = 10)
        model.unsupportedChipsShown(listOf(Lime, Ryde))
        assertTrue(analytics.events.drop(before).none { it.name?.endsWith("_view") == true })
        model.updateViewport(umea, zoom = 16)

        model.unsupportedChipsShown(listOf(Lime, Ryde))
        model.unsupportedChipsShown(listOf(Ryde))
        model.unsupportedChipsShown(listOf(Lime, Ryde))
        val views = analytics.events.drop(before).filter { it.name == "unsupported_view" }
        assertEquals(listOf("lime", "ryde"), views.map { it.provider })

        assertNull(model.unsupportedExplanation.value)
        model.explainUnsupported(Ryde)
        assertEquals(ScooterUnsupportedExplanation(Ryde), model.unsupportedExplanation.value)
        model.dismissUnsupportedExplanation()
        assertNull(model.unsupportedExplanation.value)
        model.explainUnsupported(Ryde)
        model.dismissUnsupportedExplanation()
        model.explainUnsupported(Lime)
        val opens = analytics.events.filter { it.name == "unsupported_open" }
        assertEquals(listOf("ryde", "ryde", "lime"), opens.map { it.provider })
        assertEquals(ScooterUnsupportedExplanation(Lime), model.unsupportedExplanation.value)

        // Nothing else is sent for them: no filter is changed.
        assertTrue(analytics.events.none { it.name == "provider_filter" || it.name == "providers_all" })
        // A new app start counts them again.
        val again = RecordingAnalytics()
        val restarted = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), analytics = again)
        restarted.updateViewport(umea, zoom = 16)
        restarted.unsupportedChipsShown(listOf(Ryde))
        assertEquals(listOf("ryde"), again.events.filter { it.name == "unsupported_view" }.map { it.provider })
    }
}
