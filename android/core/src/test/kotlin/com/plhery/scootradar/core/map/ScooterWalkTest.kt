package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.api.WalkingDirectionsClient
import com.plhery.scootradar.core.api.WalkingDirectionsError
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterDirectionsControl
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScooterWalkFailure
import com.plhery.scootradar.core.model.ScooterWalkNote
import com.plhery.scootradar.core.model.ScooterWalkPhase
import com.plhery.scootradar.core.model.ScooterWalkTarget
import com.plhery.scootradar.core.model.WalkRoute
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat
import java.time.Instant
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.completeWith
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.withContext
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

// ios/ScootRadarTests/ScooterWalkTests.swift.

/**
 * Directions on a card: the walking route drawn in the app, from the tap to the rider's arrival, and everything
 * that ends it on the way.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterWalkTest {
    private val launchLocale = ScooterLanguage.launchLocale
    private val rider = GeoPoint(latitude = 47.3769, longitude = 8.5417)

    @Before
    fun pinTheLocale() {
        ScooterLanguage.launchLocale = { Locale.US }
    }

    @After
    fun restoreTheLocale() {
        ScooterLanguage.launchLocale = launchLocale
    }

    // Showing the route

    @Test
    fun directionsDrawsTheWayFromTheRiderAndTheCardCountsAlongIt() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = harness(vehicles = listOf(target), rider = rider)
        h.model.selectScooter(target.id)
        val straight = unwrap(h.model.straightLineDistance(target))
        h.analytics.clear()

        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))

        assertEquals(ScooterDirectionsControl.Finding, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertEquals(localized("Finding the way…"), h.model.walkAnnouncement.value?.text)
        val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(shown)
        assertEquals(1, h.directions.requests.size)
        assertEquals(rider, h.directions.requests.firstOrNull()?.origin)
        assertEquals(target.coordinate, h.directions.requests.firstOrNull()?.target)

        val trail = unwrap(h.model.walkTrail)
        assertTrue(trail.reveals)
        assertEquals(0.0, trail.walked, 0.0)
        assertEquals(rider, trail.points.firstOrNull())
        assertEquals(target.coordinate, trail.points.lastOrNull())
        assertEquals(ScooterDirectionsControl.HideRoute, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertNull(h.model.walkNote(ScooterWalkTarget.Scooter(target)))
        assertTrue(h.model.isWalking)
        // The trail behind the rider goes a few metres at a time.
        assertEquals(5.0, h.manager.distanceFilter, 0.0)

        // The card, the pill and TalkBack count along the route, not as the crow flies.
        val remaining = unwrap(h.model.walkRemainingMetres)
        assertEquals(500.0, remaining, 3.0)
        assertTrue(remaining > straight + 100)
        val minutes = ScooterMapLook.walkingMinutes(metres = remaining)
        assertEquals(minutes, h.model.approximateWalkingMinutes(target))
        assertEquals("$minutes", h.model.cardContent(target).figures.firstOrNull()?.value)
        assertEquals(Scooter.formattedLength(meters = remaining), h.model.formattedDistance(target))
        assertEquals(
            stringFormat(
                localized("Route shown: ≈%1\$lld min walk · %2\$@"),
                minutes.toLong(),
                Scooter.formattedLength(meters = remaining),
            ),
            h.model.walkAnnouncement.value?.text,
        )
        // The tap, then the route it asked for.
        assertEquals(
            listOf(
                TrackedEvent("directions_open", provider = "lime", target = "vehicle"),
                TrackedEvent("route_result", provider = "lime", result = "success", target = "vehicle"),
            ),
            h.analytics.events,
        )
    }

    @Test
    fun withoutALocationTheRiderIsLocatedFirstAndTheMapStaysPut() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = harness(vehicles = listOf(target), rider = null)
        h.model.selectScooter(target.id)
        val focus = h.model.focusRequest.value
        h.analytics.clear()

        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))

        assertEquals(ScooterWalkPhase.Locating, h.model.walk.value?.phase)
        assertTrue(h.model.isLocating.value)
        assertEquals(ScooterDirectionsControl.Finding, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertTrue(h.directions.requests.isEmpty())

        h.model.locationsUpdated(listOf(fix(at = rider)))

        val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(shown)
        assertEquals(rider, h.directions.requests.firstOrNull()?.origin)
        assertEquals(focus, h.model.focusRequest.value)
        assertEquals(target.id, h.model.selectedScooterID.value)
        // The route the rider waited for is reported, as one they asked for.
        assertEquals(
            listOf(
                TrackedEvent("directions_open", provider = "lime", target = "vehicle"),
                TrackedEvent("locate"),
                TrackedEvent("location_result", result = "success"),
                TrackedEvent("route_result", provider = "lime", result = "success", target = "vehicle"),
            ),
            h.analytics.events,
        )
    }

    @Test
    fun whenTheRiderCannotBeLocatedTheCardOffersAppleMaps() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = harness(vehicles = listOf(target), rider = null, status = ScooterAuthorizationStatus.Denied)
        h.model.selectScooter(target.id)
        h.analytics.clear()

        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))

        assertEquals(ScooterWalkPhase.Failed(ScooterWalkFailure.NoLocation), h.model.walk.value?.phase)
        assertEquals(ScooterDirectionsControl.OpenInMaps, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertEquals(ScooterWalkNote.NoLocation, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
        assertEquals(localized("Couldn’t find your location."), h.model.walkAnnouncement.value?.text)
        assertTrue(h.opened.isEmpty())

        h.model.openWalkInMaps(ScooterWalkTarget.Scooter(target))

        assertEquals(listOf(ScooterWalkTarget.Scooter(target)), h.opened)
        // Open in Maps is counted as Directions is, with no result: the maps app finds the way.
        val directionsOpen = TrackedEvent("directions_open", provider = "lime", target = "vehicle")
        assertEquals(
            listOf(directionsOpen, TrackedEvent("locate"), TrackedEvent("location_result", result = "denied"), directionsOpen),
            h.analytics.events,
        )
    }

    @Test
    fun aWalkOfMoreThanTenKilometresOpensAppleMapsAsBefore() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = harness(vehicles = listOf(target), rider = point(east = 0, north = 12_000))
        h.model.selectScooter(target.id)
        h.analytics.clear()

        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))

        assertEquals(
            listOf(
                TrackedEvent("directions_open", provider = "lime", target = "vehicle"),
                TrackedEvent("route_result", provider = "lime", result = "too_far", target = "vehicle"),
            ),
            h.analytics.events,
        )
        assertNull(h.model.walk.value)
        assertEquals(listOf(ScooterWalkTarget.Scooter(target)), h.opened)
        assertTrue(h.directions.requests.isEmpty())
        assertEquals(ScooterDirectionsControl.Directions, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
    }

    @Test
    fun withoutARouteTheCardOffersAppleMapsAndCountsAsTheCrowFlies() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = harness(vehicles = listOf(target), rider = rider)
        h.directions.result = Result.failure(WalkingDirectionsError(WalkingDirectionsError.Reason.NoRoute))
        h.model.selectScooter(target.id)
        h.analytics.clear()

        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))

        val failed = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Failed(ScooterWalkFailure.NoRoute) }
        assertTrue(failed)
        assertNull(h.model.walkTrail)
        assertFalse(h.model.isWalking)
        assertEquals(ScooterDirectionsControl.OpenInMaps, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertEquals(ScooterWalkNote.NoRoute, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
        assertEquals(localized("Couldn’t find a walking route."), h.model.walkAnnouncement.value?.text)
        assertEquals(h.model.straightLineDistance(target), h.model.walkingDistance(target))
        assertEquals(20.0, h.manager.distanceFilter, 0.0)
        assertEquals(
            TrackedEvent("route_result", provider = "lime", result = "error", target = "vehicle"),
            h.analytics.events.lastOrNull(),
        )
    }

    @Test
    fun aRiderAlreadyThereArrivesWithoutAskingForARoute() = runTest {
        val target = scooter("s1", at = point(east = 10, north = 0))
        val h = harness(vehicles = listOf(target), rider = rider)
        h.model.selectScooter(target.id)
        h.analytics.clear()

        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))

        assertEquals(ScooterWalkPhase.Arrived, h.model.walk.value?.phase)
        assertTrue(h.directions.requests.isEmpty())
        assertEquals(ScooterWalkNote.Arrived, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
        assertEquals(ScooterDirectionsControl.Directions, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertEquals(localized("You’re there."), h.model.walkAnnouncement.value?.text)
        assertEquals(
            listOf(
                TrackedEvent("directions_open", provider = "lime", target = "vehicle"),
                TrackedEvent("route_arrived", provider = "lime", target = "vehicle"),
            ),
            h.analytics.events,
        )
    }

    /**
     * Bird gives every scooter a new id on each read, and the cache every scooter after a restart: the card follows its
     * scooter, and the walk that got there, or found no way, goes with it, "You're there" with it (week review, finding
     * 1.5).
     */
    @Test
    fun aWalkThatGotThereOrFoundNoWayGoesOnWithItsScooterUnderANewID() = runTest {
        for (arrived in listOf(true, false)) {
            val name = if (arrived) "arrived" else "no route"
            val target = scooter("b1", provider = "bird", at = point(east = if (arrived) 10 else 300, north = 0))
            val neighbour = scooter("b2", provider = "bird", at = point(east = if (arrived) 19 else 309, north = 0))
            val h = harness(vehicles = listOf(target, neighbour), rider = rider)
            h.directions.result = Result.failure(WalkingDirectionsError(WalkingDirectionsError.Reason.NoRoute))
            h.model.selectScooter(target.id)
            h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
            val phase = if (arrived) ScooterWalkPhase.Arrived else ScooterWalkPhase.Failed(ScooterWalkFailure.NoRoute)
            assertTrue(name, waitUntil { h.model.walk.value?.phase == phase })
            val note = h.model.walkNote(ScooterWalkTarget.Scooter(target))
            val control = h.model.directionsControl(ScooterWalkTarget.Scooter(target))
            val choices = h.model.scooterChoices.value

            // The next read: both under new ids where they stood.
            val renamed = scooter("b1-next", provider = "bird", at = target.coordinate)
            h.clock.advance(60.0)
            h.api.setResponse(ScooterResponse(vehicles = listOf(scooter("b2-next", provider = "bird", at = neighbour.coordinate), renamed)))
            h.model.refresh()
            assertTrue(name, waitUntil { h.api.calls == 2 && !h.model.isLoading.value })

            assertEquals(name, renamed.id, h.model.selectedScooterID.value)
            assertEquals(name, phase, h.model.walk.value?.phase)
            assertEquals(name, ScooterWalkTarget.Scooter(renamed), h.model.walk.value?.target)
            assertEquals(name, note, h.model.walkNote(ScooterWalkTarget.Scooter(renamed)))
            assertEquals(name, control, h.model.directionsControl(ScooterWalkTarget.Scooter(renamed)))
            assertEquals(name, choices, h.model.scooterChoices.value)
        }
    }

    /**
     * The same after the map was zoomed out to groups between the two reads: the answer that lists the scooter only
     * inside a group leaves the card without it, and the next one lists it under its new id. The walk follows it there
     * as the iPhone's does (fresh-eyes review of 14 November 2026, S3), where the card stayed closed and the walk
     * hidden, and a tap on the renamed scooter began a new choice without "You're there".
     */
    @Test
    fun aWalkThatGotThereOrFoundNoWayGoesOnWithItsScooterRenamedWhileTheMapShowedGroups() = runTest {
        for (renamed in listOf(true, false)) {
            for (arrived in listOf(true, false)) {
                val name = (if (arrived) "arrived" else "no route") + if (renamed) ", renamed" else ", same ids"
                val target = scooter("b1", provider = "bird", at = point(east = if (arrived) 10 else 300, north = 0))
                val neighbour = scooter("b2", provider = "bird", at = point(east = if (arrived) 19 else 309, north = 0))
                val h = harness(vehicles = listOf(target, neighbour), rider = rider)
                h.directions.result = Result.failure(WalkingDirectionsError(WalkingDirectionsError.Reason.NoRoute))
                h.model.selectScooter(target.id)
                h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
                val phase = if (arrived) ScooterWalkPhase.Arrived else ScooterWalkPhase.Failed(ScooterWalkFailure.NoRoute)
                assertTrue(name, waitUntil { h.model.walk.value?.phase == phase })
                val note = h.model.walkNote(ScooterWalkTarget.Scooter(target))

                // Zoomed out: both counted in one group, no scooter listed alone.
                h.clock.advance(5.0)
                h.api.setResponse(
                    ScooterResponse(
                        vehicles = emptyList(),
                        clusters = listOf(ScooterCluster("c", target.latitude, target.longitude, 2, mapOf("bird" to 2))),
                        meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters"),
                    ),
                )
                h.model.updateViewport(region, zoom = 15)
                assertTrue(name, waitUntil { h.api.calls == 2 && !h.model.isLoading.value })
                assertNull(name, h.model.selectedScooter)

                // Zoomed back in, after a read of the app or not.
                h.clock.advance(60.0)
                val back = if (renamed) scooter("b1-next", provider = "bird", at = target.coordinate) else target
                val backNeighbour = if (renamed) scooter("b2-next", provider = "bird", at = neighbour.coordinate) else neighbour
                h.api.setResponse(ScooterResponse(vehicles = listOf(backNeighbour, back)))
                h.model.updateViewport(region, zoom = 17)
                assertTrue(name, waitUntil { h.api.calls == 3 && !h.model.isLoading.value })

                assertEquals(name, back.id, h.model.selectedScooter?.id)
                assertEquals(name, phase, h.model.walk.value?.phase)
                assertEquals(name, ScooterWalkTarget.Scooter(back), h.model.walk.value?.target)
                assertEquals(name, note, h.model.walkNote(ScooterWalkTarget.Scooter(back)))
            }
        }
    }

    // Walking

    @Test
    fun walkingAlongShrinksTheRouteUntilTheRiderIsThere() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)
        val revision = unwrap(h.model.walkTrail?.revision)
        h.analytics.clear()

        h.model.setUserLocation(point(east = 3, north = 60))

        assertEquals(60.0, h.model.walk.value?.progress ?: 0.0, 1.0)
        assertEquals(440.0, h.model.walkRemainingMetres ?: 0.0, 3.0)
        assertEquals(60.0 / 500, h.model.walkTrail?.walked ?: 0.0, 0.01)
        assertEquals(revision, h.model.walkTrail?.revision)

        h.model.setUserLocation(point(east = 200, north = 104))
        assertEquals(300.0, h.model.walk.value?.progress ?: 0.0, 1.0)

        h.model.setUserLocation(point(east = 300, north = 15))

        assertEquals(ScooterWalkPhase.Arrived, h.model.walk.value?.phase)
        assertNull(h.model.walkTrail)
        assertEquals(ScooterWalkNote.Arrived, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
        assertEquals(ScooterDirectionsControl.Directions, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertEquals(localized("You’re there."), h.model.walkAnnouncement.value?.text)
        assertEquals(20.0, h.manager.distanceFilter, 0.0)
        assertEquals(1, h.directions.requests.size)
        // The card stays open on the scooter.
        assertEquals(ScooterDockContent.Scooter(target), h.model.dock)
        assertEquals(listOf(TrackedEvent("route_arrived", provider = "lime", target = "vehicle")), h.analytics.events)
    }

    @Test
    fun leavingTheRouteFindsANewOneAtMostEveryFifteenSecondsAndTenTimes() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)
        val revision = unwrap(h.model.walkTrail?.revision)

        h.clock.advance(5.0)
        h.model.setUserLocation(point(east = -100, north = 0))
        settle()
        assertEquals("Too soon after the first route", 1, h.directions.requests.size)

        h.directions.holds = true
        h.clock.advance(11.0)
        h.model.setUserLocation(point(east = -110, north = 0))
        val asked = waitUntil { h.directions.requests.size == 2 }
        assertTrue(asked)
        assertEquals(point(east = -110, north = 0), h.directions.requests.lastOrNull()?.origin)
        // The old route stays on the map meanwhile.
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        assertEquals(revision, h.model.walkTrail?.revision)

        h.directions.releaseAll(Result.success(listOf(point(east = -110, north = 0), point(east = 300, north = 0))))
        val swapped = waitUntil { h.model.walkTrail?.let { it.revision != revision } == true }
        assertTrue(swapped)
        // Swapped in as it is: no fit, no drawing.
        assertEquals(false, h.model.walkTrail?.reveals)
        assertEquals(410.0, h.model.walkRemainingMetres ?: 0.0, 3.0)

        h.directions.holds = false
        h.directions.result = null
        var expected = 2
        for (index in 0 until 12) {
            h.clock.advance(16.0)
            val away = point(east = -100, north = if (index % 2 == 0) 200 else -200)
            h.model.setUserLocation(away)
            if (expected < 1 + WalkRoute.maximumReroutes) {
                expected += 1
                val found = waitUntil { h.model.walkTrail?.points?.firstOrNull() == away }
                assertTrue("Route $expected", found)
            } else {
                settle()
            }
            assertEquals(expected, h.directions.requests.size)
        }
        assertEquals(11, h.directions.requests.size)
        assertEquals(WalkRoute.maximumReroutes, h.model.walk.value?.reroutes)
        // Only the route the rider asked for is reported, not those found again on the way.
        assertEquals(1, h.analytics.events.count { it.name == "route_result" })
    }

    /**
     * Off the route without signal for longer than ten tries take, in a tunnel or a basement: the tries nothing
     * answered are not the walk's ten, and back online the rider gets a new route. One the server answered, busy,
     * still counts.
     */
    @Test
    fun leavingTheRouteOfflineKeepsTheWalksTenForWhenItIsBack() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)
        val revision = unwrap(h.model.walkTrail?.revision)

        h.directions.result = Result.failure(WalkingDirectionsError(WalkingDirectionsError.Reason.Unanswered))
        val tries = 2 * WalkRoute.maximumReroutes
        for (index in 0 until tries) {
            h.clock.advance(16.0)
            h.model.setUserLocation(point(east = -100, north = if (index % 2 == 0) 200 else -200))
            val asked = waitUntil { h.directions.requests.size == 2 + index }
            assertTrue("Try ${index + 1}", asked)
            settle()
            assertEquals("Try ${index + 1}", 0, h.model.walk.value?.reroutes)
        }
        // The old route stays on the map meanwhile.
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        assertEquals(revision, h.model.walkTrail?.revision)

        h.directions.result = null
        h.clock.advance(16.0)
        val back = point(east = -100, north = 200)
        h.model.setUserLocation(back)
        val found = waitUntil { h.model.walkTrail?.points?.firstOrNull() == back }
        assertTrue(found)
        assertEquals(2 + tries, h.directions.requests.size)
        assertEquals(1, h.model.walk.value?.reroutes)

        h.directions.result = Result.failure(WalkingDirectionsError(WalkingDirectionsError.Reason.Busy))
        h.clock.advance(16.0)
        h.model.setUserLocation(point(east = -100, north = -200))
        val asked = waitUntil { h.directions.requests.size == 3 + tries }
        assertTrue(asked)
        settle()
        assertEquals(2, h.model.walk.value?.reroutes)
    }

    @Test
    fun aScooterThatMovedGetsANewRoute() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)
        val moved = scooter("s1", at = point(east = 300, north = 40))
        h.api.setResponse(ScooterResponse(vehicles = listOf(moved)))
        h.clock.advance(16.0)

        h.model.refresh()

        val rerouted = waitUntil { h.directions.requests.size == 2 }
        assertTrue(rerouted)
        assertEquals(moved.coordinate, h.directions.requests.lastOrNull()?.target)
        assertEquals(moved, h.model.selectedScooter)
    }

    // Ending the walk

    @Test
    fun hidingClosingOrChoosingAnotherScooterOrBayEndsTheWalk() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val other = scooter("s2", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(other))

        h.model.hideWalkingRoute()
        assertNull(h.model.walk.value)
        assertNull(h.model.walkTrail)
        assertEquals(ScooterDirectionsControl.Directions, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertEquals(target.id, h.model.selectedScooterID.value)
        assertEquals(20.0, h.manager.distanceFilter, 0.0)

        val ends: List<(ScooterMapController) -> Unit> = listOf(
            { it.selectScooter(other.id) },
            { it.selectParking("dott:bay") },
            { it.selectScooter(null) },
        )
        for (end in ends) {
            h.model.selectScooter(target.id)
            h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
            val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
            assertTrue(shown)

            end(h.model)

            assertNull(h.model.walk.value)
            assertNull(h.model.walkTrail)
        }
    }

    @Test
    fun anAnswerToAnEarlierRequestIsIgnored() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = harness(vehicles = listOf(target), rider = rider)
        h.model.selectScooter(target.id)
        h.directions.holds = true

        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
        // A Swift task cancelled before it starts still runs, so on the iPhone the first request reaches the
        // directions anyway; a coroutine cancelled before it starts never does. It starts here, as it does in the
        // app, where a show and a hide are separate taps.
        runCurrent()
        h.model.hideWalkingRoute()
        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
        val asked = waitUntil { h.directions.requests.size == 2 }
        assertTrue(asked)

        h.directions.release(0, Result.success(listOf(rider, point(east = 300, north = 0))))
        settle()
        assertEquals(ScooterWalkPhase.Finding, h.model.walk.value?.phase)

        h.directions.release(1, Result.success(detour))
        val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(shown)
        assertEquals(500.0, h.model.walkRemainingMetres ?: 0.0, 3.0)
    }

    @Test
    fun anotherPlaceFindsTheRouteFromThereAndTheRouteIsFittedInsteadOfThePlace() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)
        val revision = unwrap(h.model.walkTrail?.revision)
        val focus = h.model.focusRequest.value
        val place = MapDestination(title = "Paradeplatz", point = point(east = 100, north = -150))
        h.analytics.clear()

        h.model.focusOnAddress(place)

        assertEquals(target.id, h.model.selectedScooterID.value)
        assertEquals(ScooterWalkPhase.Finding, h.model.walk.value?.phase)
        assertNull(h.model.walkTrail)
        assertEquals(focus, h.model.focusRequest.value)
        val fromPlace = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(fromPlace)
        assertEquals(place.point, h.directions.requests.lastOrNull()?.origin)
        assertEquals(true, h.model.walkTrail?.reveals)
        assertTrue((h.model.walkTrail?.revision ?: 0) > revision)

        h.model.clearAddressSearch()

        val fromRider = waitUntil { h.directions.requests.size == 3 && h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(fromRider)
        assertEquals(rider, h.directions.requests.lastOrNull()?.origin)
        assertEquals(true, h.model.walkTrail?.reveals)
        // Neither route found again was asked for: no route_result.
        assertEquals(listOf(TrackedEvent("search_select")), h.analytics.events)
    }

    @Test
    fun locationTakenBackEndsTheWalkFromTheRiderAndDirectionsNeverAsksFromWhereTheyWere() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)
        assertEquals(1, h.directions.requests.size)

        // Location turned off for the app in Settings, or for the whole phone, while it stays open.
        h.manager.status = ScooterAuthorizationStatus.Denied
        h.model.authorizationChanged()

        assertNull(h.model.userLocation.value)
        assertNull(h.model.walk.value)
        assertNull(h.model.walkTrail)
        assertEquals(ScooterDirectionsControl.Directions, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))

        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
        runCurrent()

        assertEquals(ScooterWalkPhase.Failed(ScooterWalkFailure.NoLocation), h.model.walk.value?.phase)
        assertEquals(1, h.directions.requests.size)
    }

    @Test
    fun locationRefusedByTheLocationServiceIsForgottenToo() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)

        h.manager.status = ScooterAuthorizationStatus.Denied
        h.model.locationFailed(ScooterLocationError.Denied)

        assertNull(h.model.userLocation.value)
        assertNull(h.model.walk.value)
    }

    @Test
    fun locationTakenBackLeavesAWalkFromASearchedPlace() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = harness(vehicles = listOf(target), rider = rider)
        h.model.focusOnAddress(MapDestination(title = "Paradeplatz", point = point(east = 0, north = 50)))
        h.model.selectScooter(target.id)
        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
        val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(shown)

        h.manager.status = ScooterAuthorizationStatus.Denied
        h.model.authorizationChanged()

        assertNull(h.model.userLocation.value)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        assertEquals(1, h.directions.requests.size)
        assertEquals(point(east = 0, north = 50), h.directions.requests.firstOrNull()?.origin)
    }

    @Test
    fun aRouteFromASearchedPlaceDoesNotFollowTheRider() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = harness(vehicles = listOf(target), rider = null)
        h.model.focusOnAddress(MapDestination(title = "Paradeplatz", point = rider))
        h.model.selectScooter(target.id)
        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
        val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(shown)

        h.model.setUserLocation(point(east = 300, north = 5))
        h.model.setUserLocation(point(east = -500, north = 0))

        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        assertEquals(0.0, unwrap(h.model.walk.value?.progress), 0.0)
        assertEquals(1, h.directions.requests.size)
        assertEquals(20.0, h.manager.distanceFilter, 0.0)
    }

    // Selection while walking

    @Test
    fun theScooterWalkedToStaysSelectedAndDrawnWhereverTheMapGoes() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)
        h.api.setResponse(
            ScooterResponse(
                vehicles = emptyList(),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters"),
            ),
        )

        // Far away and zoomed out, where the data only counts scooters.
        val away = MapRegion(center = point(east = 4_000, north = 4_000), latitudeDelta = 0.2, longitudeDelta = 0.2)
        h.model.updateViewport(away, zoom = 12)
        val loaded = waitUntil { h.api.calls == 2 && !h.model.isLoading.value }
        assertTrue(loaded)

        assertEquals(target.id, h.model.selectedScooterID.value)
        assertEquals(target, h.model.selectedScooter)
        assertEquals(ScooterDockContent.Scooter(target), h.model.dock)
        assertTrue(h.model.mapScooters.value.contains(target))
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)

        // Once the walk is over the map is as it was.
        h.model.hideWalkingRoute()
        assertFalse(h.model.mapScooters.value.contains(target))
    }

    @Test
    fun theBayWalkedToStaysOnTheMapWhenZoomedOut() = runTest {
        val bay = ScooterParking(
            id = "dott:bay",
            provider = "dott",
            name = "Place test",
            latitude = point(east = 200, north = 100).latitude,
            longitude = point(east = 200, north = 100).longitude,
            mandatory = false,
        )
        val h = harness(vehicles = emptyList(), parking = listOf(bay), rider = rider)
        h.directions.result = null
        h.model.selectParking(bay.id)
        assertEquals(bay, h.model.selectedParking)
        // The map counts the bay's tap itself (parking_select); choosing it here sends nothing.
        assertEquals(emptyList<TrackedEvent>(), h.analytics.events)

        h.model.showWalkingRoute(ScooterWalkTarget.Parking(bay))
        val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(shown)
        val minutes = ScooterMapLook.walkingMinutes(metres = unwrap(h.model.walkRemainingMetres))
        assertEquals(minutes, h.model.approximateWalkingMinutes(bay))

        h.model.updateViewport(region, zoom = 14)

        assertEquals(listOf(bay), h.model.mapParking)
        assertEquals(bay, h.model.selectedParking)
        assertEquals(ScooterDockContent.Parking(bay), h.model.dock)
        assertEquals(ScooterDirectionsControl.HideRoute, h.model.directionsControl(ScooterWalkTarget.Parking(bay)))
        assertEquals(
            listOf(
                TrackedEvent("directions_open", provider = "dott", target = "parking"),
                TrackedEvent("route_result", provider = "dott", result = "success", target = "parking"),
            ),
            h.analytics.events,
        )
    }

    @Test
    fun theStationWalkedToStaysOnTheMapAndInItsCardWhenZoomedOut() = runTest {
        val at = point(east = 200, north = 100)
        val station = ScooterBikeStation(
            id = "lime_zurich:st1", provider = "lime", name = "Hauptbahnhof", latitude = at.latitude, longitude = at.longitude,
            isVirtual = false, isRenting = true, bikes = 3, ebikes = 3, docks = 2,
        )
        val h = harness(vehicles = emptyList(), rider = rider, stations = listOf(station))
        h.model.setVehicleKinds(ScooterVehicleKinds.Both)
        h.model.updateViewport(region, zoom = 18, zoomLevel = 18.0)
        assertTrue(waitUntil { !h.model.isLoading.value })
        h.directions.result = null
        h.model.selectStation(station.id)
        assertEquals(station, h.model.selectedStation)
        // The map counts the sign's tap itself (station_select); choosing it here sends nothing.
        assertTrue(h.analytics.events.none { it.name == "station_select" || it.name == "vehicle_select" })

        val target = ScooterWalkTarget.Station(station)
        h.model.showWalkingRoute(target)
        val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(shown)
        val minutes = ScooterMapLook.walkingMinutes(metres = unwrap(h.model.walkRemainingMetres))
        assertEquals(minutes, h.model.approximateWalkingMinutes(station))

        // Further out than its sign, and with its app off, it stays, as its card does.
        h.model.updateViewport(region, zoom = 14)
        assertEquals(listOf(station), h.model.mapStations)
        h.model.toggle(ScooterProvider.Lime)
        assertEquals(listOf(station), h.model.mapStations)
        assertEquals(station, h.model.selectedStation)
        assertEquals(ScooterDockContent.Station(station), h.model.dock)
        assertEquals(ScooterDirectionsControl.HideRoute, h.model.directionsControl(target))
        assertEquals(
            listOf(
                TrackedEvent("directions_open", provider = "lime", target = "station"),
                TrackedEvent("route_result", provider = "lime", result = "success", target = "station"),
            ),
            h.analytics.events.filter { it.name == "directions_open" || it.name == "route_result" },
        )

        // Once the walk is over, it goes with its card.
        h.model.hideWalkingRoute()
        h.model.updateViewport(region, zoom = 14)
        assertTrue(h.model.mapStations.isEmpty())
        assertNull(h.model.selectedStationID.value)
    }

    // Taken scooters

    @Test
    fun aTakenScooterKeepsItsCardWithoutActionsUntilItIsBack() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val other = scooter("s2", at = point(east = -200, north = 0))
        // Another provider's scooter where it stood is not it.
        val neighbour = scooter("b1", provider = "bird", at = point(east = 303, north = 0))
        val h = shownWalk(to = target, others = listOf(other))
        fun missing() = ScooterResponse(
            vehicles = listOf(other, neighbour),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), shownSince = mapOf("lime" to h.clock.now.toString())),
        )
        h.api.setResponse(missing())

        // Missing from one update: it may be back with the next, so the way stays.
        h.model.refresh()
        val missedOnce = waitUntil { h.api.calls == 2 && !h.model.isLoading.value }
        assertTrue(missedOnce)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        assertNotNull(h.model.walkTrail)
        // The same data again says nothing new.
        h.model.refresh()
        val sameAgain = waitUntil { h.api.calls == 3 && !h.model.isLoading.value }
        assertTrue(sameAgain)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)

        // Missing from a second, later update as well.
        h.clock.advance(60.0)
        h.api.setResponse(missing())
        h.model.refresh()
        val gone = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Gone }
        assertTrue(gone)
        assertEquals(target.id, h.model.selectedScooterID.value)
        assertEquals(ScooterDockContent.Scooter(target), h.model.dock)
        assertEquals(ScooterDirectionsControl.None, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
        assertEquals(ScooterWalkNote.Gone, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
        assertNull(h.model.walkTrail)
        assertFalse(h.model.isWalking)
        assertFalse(h.model.mapScooters.value.contains(target))
        assertEquals(
            localized("No longer on the map. Someone may have taken it."),
            h.model.walkAnnouncement.value?.text,
        )

        h.api.setResponse(ScooterResponse(vehicles = listOf(target, other)))
        h.model.refresh()

        val back = waitUntil { h.model.walk.value == null }
        assertTrue(back)
        assertEquals(ScooterDockContent.Scooter(target), h.model.dock)
        assertEquals(ScooterDirectionsControl.Directions, h.model.directionsControl(ScooterWalkTarget.Scooter(target)))
    }

    /**
     * A scooter missing from every answer for 5 minutes, as a reserved one the feed hides, comes back under a new id: where
     * it stood, it is the scooter said taken, as on the website, and its neighbour under a new id is not (week review,
     * finding 1.4).
     */
    @Test
    fun aTakenScooterBackUnderANewIDWhereItStoodIsItsCardAgain() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val neighbour = scooter("s2", at = point(east = 309, north = 0))
        val h = shownWalk(to = target, others = listOf(neighbour))
        val choices = h.model.scooterChoices.value
        h.api.setResponse(ScooterResponse(vehicles = listOf(neighbour)))
        for (index in 0 until 2) {
            h.clock.advance(60.0)
            h.model.refresh()
            assertTrue(waitUntil { h.api.calls == index + 2 && !h.model.isLoading.value })
        }
        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)

        // Six minutes on, the neighbour under a new id: still taken.
        val renamedNeighbour = scooter("s2-renewed", at = point(east = 309, north = 0))
        h.clock.advance(360.0)
        h.api.setResponse(ScooterResponse(vehicles = listOf(renamedNeighbour)))
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 4 && !h.model.isLoading.value })
        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)
        assertEquals(target.id, h.model.selectedScooterID.value)

        // Listed again where it stood, under a new id: back.
        val back = scooter("s1-renewed", at = point(east = 300, north = 0))
        h.clock.advance(60.0)
        h.api.setResponse(ScooterResponse(vehicles = listOf(back, renamedNeighbour)))
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 5 && !h.model.isLoading.value })
        assertNull(h.model.walk.value)
        assertEquals(back.id, h.model.selectedScooterID.value)
        assertEquals(ScooterDockContent.Scooter(back), h.model.dock)
        assertEquals(ScooterDirectionsControl.Directions, h.model.directionsControl(ScooterWalkTarget.Scooter(back)))
        assertNull(h.model.walkNote(ScooterWalkTarget.Scooter(back)))
        assertEquals("The same choice: the dock neither animates nor ticks", choices, h.model.scooterChoices.value)
    }

    /**
     * Back under a new id where it stood, in an answer cut short: what the answer leaves out is other scooters, and it
     * lists this one. The card is the scooter's again, as on the iPhone, whose walk said taken follows it whatever the
     * rest of the data (its testAScooterSaidTakenThatIsBackUnderANewIDHasItsCardAgain).
     */
    @Test
    fun aTakenScooterBackUnderANewIDInAnAnswerCutShortIsItsCardAgain() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        // A Lime 12 m on that stays: not the one walked to.
        val neighbour = scooter("s2", at = point(east = 312, north = 0))
        val h = shownWalk(to = target, others = listOf(neighbour))
        h.api.setResponse(ScooterResponse(vehicles = listOf(neighbour)))
        for (index in 0 until 2) {
            h.clock.advance(60.0)
            h.model.refresh()
            assertTrue(waitUntil { h.api.calls == index + 2 && !h.model.isLoading.value })
        }
        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)

        val back = scooter("s1-renewed", at = point(east = 300, north = 0))
        h.clock.advance(360.0)
        h.api.setResponse(
            ScooterResponse(
                vehicles = listOf(neighbour, back),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), truncated = true, totalVehicles = 2_400),
            ),
        )
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 4 && !h.model.isLoading.value })

        assertNull(h.model.walk.value)
        assertEquals(back.id, h.model.selectedScooterID.value)
        assertEquals(ScooterDockContent.Scooter(back), h.model.dock)
        assertEquals(ScooterDirectionsControl.Directions, h.model.directionsControl(ScooterWalkTarget.Scooter(back)))
    }

    @Test
    fun aScooterUnderANewIDIsStillTheOneWalkedTo() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)
        val choices = h.model.scooterChoices.value
        val renamed = scooter("s1-new", at = point(east = 305, north = 0))
        h.api.setResponse(ScooterResponse(vehicles = listOf(renamed)))

        h.model.refresh()

        val followed = waitUntil { h.model.selectedScooterID.value == renamed.id }
        assertTrue(followed)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        assertEquals(ScooterWalkTarget.Scooter(renamed), h.model.walk.value?.target)
        assertEquals(ScooterDockContent.Scooter(renamed), h.model.dock)
        assertEquals(ScooterDirectionsControl.HideRoute, h.model.directionsControl(ScooterWalkTarget.Scooter(renamed)))
        // The same choice, as for a plain card (d6c90d97's message; its test checks only the plain card).
        assertEquals("The same choice: the dock neither animates nor ticks", choices, h.model.scooterChoices.value)
    }

    @Test
    fun theWalkIsNotHandedToAScooterOfItsAppListedBesideItBefore() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        // Some 9 m on, as at a parking spot.
        val neighbour = scooter("s2", at = point(east = 309, north = 0))
        val h = shownWalk(to = target, others = listOf(neighbour))
        h.api.setResponse(ScooterResponse(vehicles = listOf(neighbour)))

        h.model.refresh()
        val missedOnce = waitUntil { h.api.calls == 2 && !h.model.isLoading.value }
        assertTrue(missedOnce)
        assertEquals(target.id, h.model.selectedScooterID.value)
        assertEquals(ScooterWalkTarget.Scooter(target), h.model.walk.value?.target)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)

        h.clock.advance(60.0)
        h.model.refresh()
        val gone = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Gone }
        assertTrue(gone)
        assertEquals(target.id, h.model.selectedScooterID.value)
        assertEquals(ScooterWalkNote.Gone, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
    }

    // A neighbour the answer before didn't list is not new: the walk and the card remember where the scooters of its app
    // stood beside the one they follow, live or faded, in any answer (week review, findings 1.2 and 1.3).

    @Test
    fun theWalkIsNotHandedToANeighbourThatStoodFadedTheUpdateBefore() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        // Some 9 m on, as at a parking spot: another Lime that stood there all along.
        val neighbour = scooter("s2", at = point(east = 309, north = 0))
        val other = scooter("b9", provider = "bird", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(neighbour, other))

        // Lime is collected again: both stand faded where they were last seen.
        h.clock.advance(60.0)
        h.api.setResponse(
            ScooterResponse(
                vehicles = listOf(other),
                lastSeenVehicles = listOf(target, neighbour),
                meta = ScooterResponseMetadata(partial = false, stale = true, failedSources = emptyList(), refreshing = true),
            ),
        )
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 2 && !h.model.isLoading.value })
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)

        // Lime's new positions: the neighbour where it stood, and not the scooter walked to, taken.
        h.api.setResponse(ScooterResponse(vehicles = listOf(neighbour, other)))
        for (index in 0 until 2) {
            h.clock.advance(60.0)
            h.model.refresh()
            assertTrue(waitUntil { h.api.calls == index + 3 && !h.model.isLoading.value })
            assertEquals(target.id, h.model.selectedScooterID.value)
            assertEquals(ScooterWalkTarget.Scooter(target), h.model.walk.value?.target)
        }
        // Missing from two reads: taken.
        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)
    }

    @Test
    fun theWalkIsNotHandedToANeighbourWhenTheMapComesBackFromGroupsOrAnotherPlace() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val neighbour = scooter("s2", at = point(east = 309, north = 0))
        val groups = ScooterResponse(
            vehicles = emptyList(),
            clusters = listOf(ScooterCluster("c", rider.latitude, rider.longitude, 2, mapOf("lime" to 2))),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters"),
        )
        val away = listOf(
            "zoomed out to groups" to (groups to MapRegion(center = rider, latitudeDelta = 0.06, longitudeDelta = 0.06)),
            "panned 3 km away" to (ScooterResponse(vehicles = emptyList()) to MapRegion(center = point(east = 3_000, north = 0), latitudeDelta = 0.01, longitudeDelta = 0.01)),
        )

        for ((name, answerAndRegion) in away) {
            val (answer, region) = answerAndRegion
            val h = shownWalk(to = target, others = listOf(neighbour))
            h.api.setResponse(answer)
            h.model.updateViewport(region, zoom = if (answer.clusters.isEmpty()) 17 else 14)
            assertTrue(name, waitUntil { h.api.calls == 2 && !h.model.isLoading.value })

            // Back on the street, the scooter walked to taken meanwhile: the neighbour stands where it stood.
            h.clock.advance(60.0)
            h.api.setResponse(ScooterResponse(vehicles = listOf(neighbour)))
            h.model.updateViewport(this@ScooterWalkTest.region, zoom = 17)
            assertTrue(name, waitUntil { h.api.calls == 3 && !h.model.isLoading.value })

            assertEquals(name, target.id, h.model.selectedScooterID.value)
            assertEquals(name, ScooterWalkTarget.Scooter(target), h.model.walk.value?.target)
            assertEquals(name, ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        }
    }

    /**
     * The cache gives a scooter missing from every answer for 5 minutes a new id, and every scooter one after a restart:
     * the neighbour under its new id, where it stood, is not the scooter walked to, which the same restart renames.
     */
    @Test
    fun aNeighbourUnderANewIDIsNotTheScooterWalkedToWhichANewIDStillIs() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val neighbour = scooter("s2", at = point(east = 309, north = 0))
        val h = shownWalk(to = target, others = listOf(neighbour))

        // A deploy: both under new ids where they stood. The scooter walked to is followed.
        val renamed = scooter("s1-deploy", at = point(east = 300, north = 0))
        h.clock.advance(60.0)
        h.api.setResponse(ScooterResponse(vehicles = listOf(renamed, scooter("s2-deploy", at = point(east = 309, north = 0)))))
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 2 && !h.model.isLoading.value })
        assertEquals(renamed.id, h.model.selectedScooterID.value)
        assertEquals(ScooterWalkTarget.Scooter(renamed), h.model.walk.value?.target)

        // The phone locked for 6 minutes: the scooter walked to was taken, and the neighbour, which nobody else looked
        // at meanwhile, comes back under another new id.
        h.clock.advance(360.0)
        h.api.setResponse(ScooterResponse(vehicles = listOf(scooter("s2-later", at = point(east = 309, north = 0)))))
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 3 && !h.model.isLoading.value })
        assertEquals(renamed.id, h.model.selectedScooterID.value)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        h.clock.advance(60.0)
        h.model.refresh()
        assertTrue(waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Gone })
        assertEquals(renamed.id, h.model.selectedScooterID.value)
    }

    /** Bird gives every scooter a new id on each read: the one walked to is followed, read after read, its neighbour never. */
    @Test
    fun aBirdRenamedOnEveryReadIsFollowedAndItsNeighbourNever() = runTest {
        val target = scooter("b1", provider = "bird", at = point(east = 300, north = 0))
        val h = shownWalk(to = target, others = listOf(scooter("b2", provider = "bird", at = point(east = 309, north = 0))))
        var walked = target
        for (read in 1..3) {
            h.clock.advance(60.0)
            val answer = if (read == 2) {
                // Bird is swept again: the scooters stand faded under the ids of the read before.
                ScooterResponse(
                    vehicles = emptyList(),
                    lastSeenVehicles = listOf(walked, scooter("b2-$read", provider = "bird", at = point(east = 309, north = 0))),
                    meta = ScooterResponseMetadata(partial = false, stale = true, failedSources = emptyList(), refreshing = true),
                )
            } else {
                walked = scooter("b1-$read", provider = "bird", at = point(east = 300 + read, north = 0))
                ScooterResponse(vehicles = listOf(scooter("b2-$read", provider = "bird", at = point(east = 309, north = 0)), walked))
            }
            h.api.setResponse(answer)
            h.model.refresh()
            assertTrue(waitUntil { h.api.calls == read + 1 && !h.model.isLoading.value })
            assertEquals("read $read", walked.id, h.model.selectedScooterID.value)
            assertEquals("read $read", ScooterWalkTarget.Scooter(walked), h.model.walk.value?.target)
            assertEquals("read $read", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        }
    }

    /**
     * A grouped answer can list a Bird alone in its cell, under the id of a new read: the walk can't tell from it, and
     * its neighbours aren't noted from it either, where that id stood as a neighbour on the walked Bird's own spot and
     * no renamed copy could take the walk over, so that it said "taken" two reads after the map was zoomed back in (the
     * iPhone's a0848d8e; review lane R2).
     */
    @Test
    fun aBirdListedAloneInAGroupedAnswerIsStillWalkedToOnceZoomedBackIn() = runTest {
        // Back in, the next Bird read (x2), or the same read as the groups' (x1) and the next one after.
        for (sameReadBackIn in listOf(false, true)) {
            val name = if (sameReadBackIn) "same read back in" else "next read back in"
            val target = scooter("x0", provider = "bird", at = point(east = 300, north = 0))
            val other = scooter("l9", at = point(east = -200, north = 0))
            val h = shownWalk(to = target, others = listOf(other))

            // Zoomed out to see the way: the Lime is counted in a group, the Bird alone in its cell is listed, renamed.
            val x1 = scooter("x1", provider = "bird", at = point(east = 300, north = 0))
            h.clock.advance(60.0)
            h.api.setResponse(
                ScooterResponse(
                    vehicles = listOf(x1),
                    clusters = listOf(ScooterCluster("c", other.latitude, other.longitude, 3, mapOf("lime" to 3))),
                    meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters"),
                ),
            )
            h.model.updateViewport(MapRegion(center = rider, latitudeDelta = 0.03, longitudeDelta = 0.03), zoom = 15)
            assertTrue(name, waitUntil { h.api.calls == 2 && !h.model.isLoading.value })
            assertEquals(name, ScooterWalkPhase.Shown, h.model.walk.value?.phase)

            val backIn = if (sameReadBackIn) x1 else scooter("x2", provider = "bird", at = point(east = 300, north = 0))
            h.api.setResponse(ScooterResponse(vehicles = listOf(backIn, other)))
            h.model.updateViewport(region, zoom = 17)
            assertTrue(name, waitUntil { h.api.calls == 3 && !h.model.isLoading.value })
            assertEquals(name, ScooterWalkPhase.Shown, h.model.walk.value?.phase)

            for (read in 3..4) {
                h.clock.advance(60.0)
                val walked = if (sameReadBackIn) x1 else scooter("x$read", provider = "bird", at = point(east = 300, north = 0))
                load(h, ScooterResponse(vehicles = listOf(walked, other)), call = read + 1)
                assertEquals("$name, read $read", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
                assertEquals("$name, read $read", ScooterWalkTarget.Scooter(walked), h.model.walk.value?.target)
                assertEquals("$name, read $read", walked.id, h.model.selectedScooterID.value)
            }
        }
    }

    /** The same from an answer cut short, which lists the Bird renamed (the iPhone's a0848d8e). */
    @Test
    fun aBirdListedInAnAnswerCutShortIsStillWalkedToOnTheNextReads() = runTest {
        val target = scooter("x0", provider = "bird", at = point(east = 300, north = 0))
        val other = scooter("l9", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(other))

        // An answer cut short lists the Bird renamed: the walk can't tell from it.
        h.clock.advance(60.0)
        val cut = ScooterResponseMetadata(partial = false, failedSources = emptyList(), truncated = true)
        load(h, ScooterResponse(vehicles = listOf(scooter("x1", provider = "bird", at = point(east = 300, north = 0)), other), meta = cut), call = 2)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)

        for (read in 2..3) {
            h.clock.advance(60.0)
            val walked = scooter("x$read", provider = "bird", at = point(east = 300, north = 0))
            load(h, ScooterResponse(vehicles = listOf(walked, other)), call = read + 1)
            assertEquals("read $read", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
            assertEquals("read $read", ScooterWalkTarget.Scooter(walked), h.model.walk.value?.target)
            assertEquals("read $read", walked.id, h.model.selectedScooterID.value)
        }
    }

    /** The same from a Bird standing faded under the id of a read the walk missed (the iPhone's a0848d8e). */
    @Test
    fun aBirdStandingFadedUnderTheIDOfAReadTheWalkMissedIsStillWalkedTo() = runTest {
        val target = scooter("x0", provider = "bird", at = point(east = 300, north = 0))
        val h = shownWalk(to = target)

        // Panned 3 km away while Bird is read again (x1).
        h.api.setResponse(ScooterResponse(vehicles = emptyList(), meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "vehicles")))
        h.model.updateViewport(MapRegion(center = point(east = 3_000, north = 0), latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 17)
        assertTrue(waitUntil { h.api.calls == 2 && !h.model.isLoading.value })

        // Back while Bird's next sweep is under way: the Bird stands faded as x1, the read the walk never saw.
        h.clock.advance(60.0)
        h.api.setResponse(
            ScooterResponse(
                vehicles = emptyList(),
                lastSeenVehicles = listOf(scooter("x1", provider = "bird", at = point(east = 300, north = 0))),
                meta = ScooterResponseMetadata(partial = false, stale = true, failedSources = emptyList(), mode = "vehicles", refreshing = true),
            ),
        )
        h.model.updateViewport(region, zoom = 17)
        assertTrue(waitUntil { h.api.calls == 3 && !h.model.isLoading.value })
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)

        for (read in 2..3) {
            h.clock.advance(60.0)
            val walked = scooter("x$read", provider = "bird", at = point(east = 300, north = 0))
            load(h, ScooterResponse(vehicles = listOf(walked)), call = read + 2)
            assertEquals("read $read", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
            assertEquals("read $read", ScooterWalkTarget.Scooter(walked), h.model.walk.value?.target)
        }
    }

    @Test
    fun aScooterMissingFromOneUpdateAndBackOnTheNextIsStillWalkedTo() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val other = scooter("s2", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(other))

        for ((index, vehicles) in listOf(listOf(other), listOf(target, other), listOf(other)).withIndex()) {
            h.clock.advance(60.0)
            h.api.setResponse(ScooterResponse(vehicles = vehicles))
            h.model.refresh()
            val loaded = waitUntil { h.api.calls == index + 2 && !h.model.isLoading.value }
            assertTrue(loaded)
            assertEquals("update ${index + 1}", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
            assertEquals("update ${index + 1}", target.id, h.model.selectedScooterID.value)
        }
    }

    @Test
    fun aScooterIsNotTakenWhenTheDataCannotTell() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val other = scooter("s2", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(other))
        val unclear = listOf(
            // Its provider's feed failed.
            ScooterResponseMetadata(partial = true, failedSources = listOf("lime_zurich")),
            // A feed nobody can name failed.
            ScooterResponseMetadata(partial = true, failedSources = listOf("mystery-feed")),
            // The list was cut short.
            ScooterResponseMetadata(partial = false, failedSources = emptyList(), truncated = true),
        )

        for ((index, meta) in unclear.withIndex()) {
            h.api.setResponse(ScooterResponse(vehicles = listOf(other), meta = meta))
            h.model.refresh()
            val loaded = waitUntil { h.api.calls == index + 2 && !h.model.isLoading.value }
            assertTrue(loaded)

            assertEquals("${meta.failedSources}", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
            assertEquals(target, h.model.selectedScooter)
            assertTrue(h.model.mapScooters.value.contains(target))
        }
    }

    /**
     * The app stops asking for scooters once Bikes is chosen: an answer of bikes alone said the scooter was taken, or
     * handed the walk to a bike of its app beside it.
     */
    @Test
    fun aWalkToAScooterGoesOnOnceBikesIsChosenBesideABikeOfItsApp() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val bike = scooter("b1", at = point(east = 305, north = 0)).copy(vehicleType = "ebike")
        val h = shownWalk(to = target)
        h.api.setResponse(ScooterResponse(vehicles = listOf(bike)))
        h.model.setVehicleKinds(ScooterVehicleKinds.Bikes)
        assertTrue(waitUntil { h.api.calls == 2 && !h.model.isLoading.value })
        for (call in 3..4) {
            h.clock.advance(60.0)
            load(h, ScooterResponse(vehicles = listOf(bike)), call = call)
            assertEquals("call $call", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
            assertEquals("call $call", ScooterWalkTarget.Scooter(target), h.model.walk.value?.target)
            assertEquals("call $call", target.id, h.model.selectedScooterID.value)
        }

        // With Both, an answer lists the scooters again: gone from two of them, it is taken.
        h.clock.advance(60.0)
        h.model.setVehicleKinds(ScooterVehicleKinds.Both)
        assertTrue(waitUntil { h.api.calls == 5 && !h.model.isLoading.value })
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        h.clock.advance(60.0)
        load(h, ScooterResponse(vehicles = listOf(bike)), call = 6)
        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)
        assertEquals(ScooterWalkTarget.Scooter(target), h.model.walk.value?.target)
    }

    /** A bike newly listed beside a scooter just taken is not that scooter under a new id. */
    @Test
    fun neitherACardNorAWalkMovesToABikeOfItsAppParkedBesideItsScooter() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val bike = scooter("b1", at = point(east = 305, north = 0)).copy(vehicleType = "ebike")
        val card = harness(vehicles = listOf(target), rider = rider)
        card.model.setVehicleKinds(ScooterVehicleKinds.Both)
        assertTrue(waitUntil { card.api.calls == 2 && !card.model.isLoading.value })
        card.model.selectScooter(target.id)
        load(card, ScooterResponse(vehicles = listOf(bike)), call = 3)
        assertNull(card.model.selectedScooter)

        val walk = harness(vehicles = listOf(target), rider = rider)
        walk.model.setVehicleKinds(ScooterVehicleKinds.Both)
        assertTrue(waitUntil { walk.api.calls == 2 && !walk.model.isLoading.value })
        walk.model.selectScooter(target.id)
        walk.model.showWalkingRoute(ScooterWalkTarget.Scooter(target))
        assertTrue(waitUntil { walk.model.walk.value?.phase == ScooterWalkPhase.Shown })
        load(walk, ScooterResponse(vehicles = listOf(bike)), call = 3)
        assertEquals(ScooterWalkTarget.Scooter(target), walk.model.walk.value?.target)
        assertEquals(target.id, walk.model.selectedScooterID.value)
    }

    /**
     * The data's own time is the oldest of every app's positions shown, which a late feed in view, or a sweep under way,
     * holds back for minutes: two reads of the walked scooter's app are told apart by its own time, meta.shownSince
     * (week review, finding 1.1).
     */
    @Test
    fun aScooterIsTakenFromTwoReadsOfItsAppWhileAnotherAppHoldsTheDataBack() = runTest {
        val target = scooter("bolt-1", provider = "bolt", at = point(east = 300, north = 0))
        val lime = scooter("lime-1", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(lime))
        // Lime's feed in view has failed since 5 minutes before the walk, its positions kept: the data's time is theirs.
        val limeSince = h.clock.now.minusSeconds(300)
        val boltReads = listOf(h.clock.now.plusSeconds(55), h.clock.now.plusSeconds(55), h.clock.now.plusSeconds(175))
        val dataTimes = listOf(limeSince, boltReads[1], limeSince)

        for ((index, boltRead) in boltReads.withIndex()) {
            h.clock.advance(60.0)
            h.api.setResponse(
                ScooterResponse(
                    vehicles = listOf(lime),
                    meta = ScooterResponseMetadata(
                        partial = false, stale = true, failedSources = emptyList(), generatedAt = dataTimes[index].toString(),
                        staleProviders = mapOf("lime" to limeSince.toString()),
                        shownSince = mapOf("lime" to limeSince.toString(), "bolt" to boltRead.toString()),
                    ),
                ),
            )
            h.model.refresh()
            val loaded = waitUntil { h.api.calls == index + 2 && !h.model.isLoading.value }
            assertTrue(loaded)
            if (index < 2) {
                // Missing from one read of Bolt, then the same read served again, whatever time the data now gives.
                assertEquals("update ${index + 1}", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
            }
        }

        // Missing from a second read of Bolt: taken, though the data's time has not moved.
        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)
        assertEquals(ScooterWalkNote.Gone, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
    }

    /**
     * Two of Lime's groups in view, the walked scooter's (A) and another (B), each read on its own: Lime's oldest read
     * (shownSince) moves when B is read or the view moves, with A read once without the scooter. It is taken only once
     * Lime's oldest read is later than the newest of the answer that missed it (readThrough): every group in view, A
     * too, was read since (fresh-eyes review of 14 November 2026, cache finding 1; Desk [373] S-1; the iPhone's
     * testAScooterIsTakenOnlyOnceEveryGroupOfItsAppInViewWasReadAfterTheOneThatMissedIt).
     */
    @Test
    fun aScooterIsTakenOnlyOnceEveryGroupOfItsAppInViewWasReadAfterTheOneThatMissedIt() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val lime = scooter("s3", at = point(east = -300, north = 0))
        val h = shownWalk(to = target, others = listOf(lime))
        val start = h.clock.now
        // A's and B's reads, in seconds from the start; B out of view where null.
        fun answer(a: Long, b: Long?): ScooterResponse {
            val reads = listOfNotNull(a, b)
            val oldest = start.plusSeconds(reads.min()).toString()
            val newest = start.plusSeconds(reads.max()).toString()
            return ScooterResponse(
                vehicles = listOf(lime),
                meta = ScooterResponseMetadata(
                    partial = false, failedSources = emptyList(), generatedAt = oldest,
                    shownSince = mapOf("lime" to oldest), readThrough = mapOf("lime" to newest),
                ),
            )
        }
        suspend fun load(response: ScooterResponse, call: Int) {
            h.api.setResponse(response)
            h.model.refresh()
            assertTrue(waitUntil { h.api.calls == call && !h.model.isLoading.value })
        }

        // A read again without it: missed once, with A's read the newest.
        h.clock.advance(60.0)
        load(answer(a = 50, b = 20), call = 2)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        // B alone read again: Lime's oldest read is A's, the one that missed it.
        h.clock.advance(60.0)
        load(answer(a = 50, b = 80), call = 3)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        // B leaves the view: nothing read again.
        load(answer(a = 50, b = null), call = 4)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)

        // A read again without it: taken.
        h.clock.advance(60.0)
        load(answer(a = 140, b = 80), call = 5)
        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)
        assertEquals(ScooterWalkNote.Gone, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
    }

    /**
     * After a cache restart the walked scooter's group of Lime (A) is collecting its first read, with nothing of it to
     * show, while another group in view (B) is read again and again. The cache names Lime in neither shownSince nor
     * readThrough while a feed of it in view has no completed read: none of B's reads is a miss of the scooter, nor
     * says it was taken. Once A has read twice without it, it was (fresh-eyes review of 20 November 2026; the walk's
     * read evidence, the same for the cache and the three apps).
     */
    @Test
    fun readsOfAnotherGroupWhileTheScootersOwnIsStillCollectingDoNotTakeIt() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val lime = scooter("s3", at = point(east = -300, north = 0))
        val h = shownWalk(to = target, others = listOf(lime))
        val start = h.clock.now
        // A still collecting: Lime is left out, and the answer says feeds are on their way.
        val collecting = ScooterResponse(
            vehicles = listOf(lime),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), refreshing = true),
        )
        fun read(a: Long, b: Long) = ScooterResponse(
            vehicles = listOf(lime),
            meta = ScooterResponseMetadata(
                partial = false, failedSources = emptyList(), generatedAt = start.plusSeconds(minOf(a, b)).toString(),
                shownSince = mapOf("lime" to start.plusSeconds(minOf(a, b)).toString()),
                readThrough = mapOf("lime" to start.plusSeconds(maxOf(a, b)).toString()),
            ),
        )
        var calls = 1
        suspend fun load(response: ScooterResponse) {
            h.clock.advance(60.0)
            h.api.setResponse(response)
            h.model.refresh()
            calls += 1
            assertTrue(waitUntil { h.api.calls == calls && !h.model.isLoading.value })
        }

        repeat(3) {
            load(collecting)
            assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
            assertNull(h.model.walk.value?.missedAt)
        }
        // A's first read, without it: missed once.
        load(read(a = 200, b = 190))
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        val missedAt = h.model.walk.value?.missedAt
        assertEquals(start.plusSeconds(200), missedAt)
        // A collecting again, as after another restart: the answer leaves Lime out and the miss stays as it was.
        load(collecting)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        assertEquals(missedAt, h.model.walk.value?.missedAt)
        // A's second: taken.
        load(read(a = 260, b = 250))
        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)
    }

    /** An older server, or an app with no positions shown, names no time of its: the data's own then tells the reads apart. */
    @Test
    fun otherProviderUpdatesCannotConfirmAMissingScooter() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val bolt = scooter("bolt-1", provider = "bolt", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(bolt))

        for (index in 0 until 3) {
            h.clock.advance(60.0)
            val generatedAt = if (index == 2) h.clock.now else h.clock.now.minusSeconds(60L * (index + 1))
            h.api.setResponse(
                ScooterResponse(
                    vehicles = listOf(bolt),
                    meta = ScooterResponseMetadata(
                        partial = false, failedSources = emptyList(), generatedAt = generatedAt.toString(),
                        shownSince = mapOf("bolt" to generatedAt.toString()).takeIf { index > 0 },
                    ),
                ),
            )
            h.model.refresh()
            val loaded = waitUntil { h.api.calls == index + 2 && !h.model.isLoading.value }
            assertTrue(loaded)
            if (index < 2) assertEquals("update ${index + 1}", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        }

        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
    }

    /**
     * An answer that names no time of the walked scooter's app is told apart by the data's own, as the server wrote it.
     * This device's clock offset is measured anew from each answer's Date header, to the second: the same answer's time
     * on this clock moves with it, yet it is the same data (the iPhone's
     * testAnAnswerThatDoesNotNameItsAppIsToldApartByWhenItWasGenerated).
     */
    @Test
    fun responseClockChangesDoNotConfirmAMissingScooter() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val bird = scooter("b1", provider = "bird", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(bird))
        val generatedAt = h.clock.now.minusSeconds(20)
        fun answer(generatedAt: Instant, shownSince: Map<String, String>?, clockOffset: Double) = ScooterResponse(
            vehicles = listOf(bird),
            meta = ScooterResponseMetadata(
                partial = false, failedSources = emptyList(), generatedAt = generatedAt.toString(), shownSince = shownSince,
            ),
            clockOffset = clockOffset,
        )

        // A server that does not send shownSince, then one that names Bird only, as Lime has nothing shown; this
        // device's clock found 0.4 s, then 1.3 s ahead of the server's.
        val answers = listOf(
            answer(generatedAt, shownSince = null, clockOffset = 0.4),
            answer(generatedAt, shownSince = mapOf("bird" to generatedAt.plusSeconds(10).toString()), clockOffset = 1.3),
        )
        for ((index, response) in answers.withIndex()) {
            h.clock.advance(1.0)
            h.api.setResponse(response)
            h.model.refresh()
            assertTrue(waitUntil { h.api.calls == index + 2 && !h.model.isLoading.value })
            assertEquals("answer ${index + 1}: the same answer's time is the same data", ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        }

        h.clock.advance(60.0)
        h.api.setResponse(answer(generatedAt.plusSeconds(60), shownSince = null, clockOffset = 0.4))
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 4 && !h.model.isLoading.value })
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
    }

    @Test
    fun aScooterStandingFadedWhileItsAppIsCollectedAgainIsNotTaken() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val other = scooter("b2", provider = "bird", at = point(east = -200, north = 0))
        val h = shownWalk(to = target, others = listOf(other))
        val collecting = ScooterResponseMetadata(partial = false, stale = true, failedSources = emptyList(), refreshing = true)
        // Its app is collected again: it stands faded where it was last seen, under its id, then under another a few
        // metres away, in updates in a row.
        val faded = listOf(target, scooter("s1-seen", at = point(east = 305, north = 0)))

        for ((index, lastSeen) in faded.withIndex()) {
            h.api.setResponse(ScooterResponse(vehicles = listOf(other), lastSeenVehicles = listOf(lastSeen), meta = collecting))
            h.model.refresh()
            val loaded = waitUntil { h.api.calls >= index + 2 && !h.model.isLoading.value }
            assertTrue(loaded)

            assertEquals(lastSeen.id, ScooterWalkPhase.Shown, h.model.walk.value?.phase)
            assertEquals(ScooterWalkTarget.Scooter(target), h.model.walk.value?.target)
            assertEquals(target, h.model.selectedScooter)
            assertTrue(h.model.isWalking)
            assertNotEquals(ScooterWalkNote.Gone, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
        }

        // Its app's new positions are in, without it; another app's faded scooter where it stood is not it: from two
        // updates, taken.
        val neighbour = scooter("b1", provider = "bird", at = point(east = 302, north = 0))
        fun missing() = ScooterResponse(
            vehicles = listOf(other),
            lastSeenVehicles = listOf(neighbour),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), shownSince = mapOf("lime" to h.clock.now.toString())),
        )
        h.api.setResponse(missing())
        val before = h.api.calls
        h.model.refresh()
        val missedOnce = waitUntil { h.api.calls > before && !h.model.isLoading.value }
        assertTrue(missedOnce)
        assertEquals(ScooterWalkPhase.Shown, h.model.walk.value?.phase)
        h.clock.advance(60.0)
        h.api.setResponse(missing())
        h.model.refresh()

        val gone = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Gone }
        assertTrue(gone)
        assertEquals(ScooterWalkNote.Gone, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
        assertEquals(localized("No longer on the map. Someone may have taken it."), h.model.walkAnnouncement.value?.text)
    }

    /**
     * A neighbour 9 m on stands faded under its own id 6 m nearer where the scooter walked to stood, once that scooter
     * left the data: 3 m from its spot, it was taken for it standing faded, and the walk never said it was taken. A
     * neighbour under its own id is never the scooter followed, as on the website (mayBeRenamed).
     */
    @Test
    fun aNeighbourStandingFadedUnderItsOwnIDNearWhereTheScooterStoodDoesNotKeepTheWalk() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val neighbour = scooter("s2", at = point(east = 309, north = 0))
        val h = shownWalk(to = target, others = listOf(neighbour))
        val shifted = scooter("s2", at = point(east = 303, north = 0))
        for (index in 0 until 2) {
            h.clock.advance(60.0)
            h.api.setResponse(
                ScooterResponse(
                    vehicles = emptyList(),
                    lastSeenVehicles = listOf(shifted),
                    meta = ScooterResponseMetadata(
                        partial = false, failedSources = emptyList(), shownSince = mapOf("lime" to h.clock.now.toString()),
                    ),
                ),
            )
            h.model.refresh()
            assertTrue(waitUntil { h.api.calls == index + 2 && !h.model.isLoading.value })
        }

        assertEquals(ScooterWalkPhase.Gone, h.model.walk.value?.phase)
        assertEquals(ScooterWalkNote.Gone, h.model.walkNote(ScooterWalkTarget.Scooter(target)))
    }

    @Test
    fun aPlainCardStaysOnItsScooterUnderANewIDAndClosesWhenItIsTaken() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val neighbour = scooter("s2", at = point(east = 308, north = 0))
        val h = harness(vehicles = listOf(target, neighbour), rider = rider)
        h.model.selectScooter(target.id)
        val choices = h.model.scooterChoices.value

        // Its feed gives every scooter a new id on each read, as Bird's does: the new one standing where it stood is
        // it, not the neighbour listed before, even nearer it.
        val renamed = scooter("s1-new", at = point(east = 303, north = 0))
        val movedNeighbour = scooter("s2", at = point(east = 301, north = 0))
        h.api.setResponse(ScooterResponse(vehicles = listOf(renamed, movedNeighbour)))
        h.model.refresh()
        val renamedLoaded = waitUntil { h.api.calls == 2 && !h.model.isLoading.value }
        assertTrue(renamedLoaded)
        assertEquals(renamed.id, h.model.selectedScooterID.value)
        assertEquals(ScooterDockContent.Scooter(renamed), h.model.dock)
        assertEquals("The same choice: the dock neither animates nor ticks", choices, h.model.scooterChoices.value)
        assertNull(h.model.walk.value)

        // Taken: the scooter listed before that stands there is another one, and the card closes.
        h.api.setResponse(ScooterResponse(vehicles = listOf(movedNeighbour)))
        h.model.refresh()
        val takenLoaded = waitUntil { h.api.calls == 3 && !h.model.isLoading.value }
        assertTrue(takenLoaded)
        assertNull(h.model.selectedScooter)
        assertNotEquals(ScooterDockContent.Scooter(movedNeighbour), h.model.dock)
    }

    /** The phone locked for 6 minutes on a card: the neighbour, under the new id the cache gave it, is another scooter. */
    @Test
    fun aPlainCardClosesWhenItsScooterIsTakenAndItsNeighbourComesBackUnderANewID() = runTest {
        val target = scooter("s1", at = point(east = 300, north = 0))
        val neighbour = scooter("s2", at = point(east = 309, north = 0))
        val h = harness(vehicles = listOf(target, neighbour), rider = rider)
        h.model.selectScooter(target.id)

        val renamedNeighbour = scooter("s2-later", at = point(east = 309, north = 0))
        h.clock.advance(360.0)
        h.api.setResponse(ScooterResponse(vehicles = listOf(renamedNeighbour)))
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 2 && !h.model.isLoading.value })
        assertNull(h.model.selectedScooter)
        assertNotEquals(ScooterDockContent.Scooter(renamedNeighbour), h.model.dock)

        // Chosen in turn, the neighbour is followed under its next id where it stands.
        h.model.selectScooter(renamedNeighbour.id)
        val again = scooter("s2-again", at = point(east = 309, north = 0))
        h.api.setResponse(ScooterResponse(vehicles = listOf(again)))
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == 3 && !h.model.isLoading.value })
        assertEquals(again.id, h.model.selectedScooterID.value)
    }

    // Helpers

    private class Harness(
        val model: ScooterMapController,
        val api: StubScooterAPI,
        val directions: FakeWalkingDirections,
        val manager: FakeLocationManager,
        val clock: TestClock,
        val opened: List<ScooterWalkTarget>,
        val analytics: RecordingAnalytics,
    )

    /** The site's path from the rider to a scooter 300 m east: 100 m north, 300 m east and 100 m back south, 500 m in all. */
    private val detour: List<GeoPoint>
        get() = listOf(rider, point(east = 0, north = 100), point(east = 300, north = 100), point(east = 300, north = 0))

    private val region: MapRegion get() = MapRegion(center = rider, latitudeDelta = 0.01, longitudeDelta = 0.01)

    private fun TestScope.harness(
        vehicles: List<Scooter>,
        parking: List<ScooterParking> = emptyList(),
        rider: GeoPoint?,
        status: ScooterAuthorizationStatus = ScooterAuthorizationStatus.AuthorizedWhenInUse,
        stations: List<ScooterBikeStation> = emptyList(),
    ): Harness {
        val clock = TestClock()
        val providers = vehicles.map { it.provider }.toSet()
        val api = StubScooterAPI(ScooterResponse(vehicles = vehicles, parking = parking, stations = stations), readTimes = {
            providers.associateWith { clock.now.toString() }
        })
        val directions = FakeWalkingDirections(result = Result.success(detour))
        val manager = FakeLocationManager(status)
        val opened = mutableListOf<ScooterWalkTarget>()
        val analytics = RecordingAnalytics()
        val model = makeController(
            api,
            clock = clock,
            locationManager = manager,
            directions = directions,
            openInMaps = { opened += it },
            analytics = analytics,
        )
        model.setUserLocation(rider)
        model.updateViewport(region, zoom = 17)
        val loaded = waitUntil { model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        return Harness(model, api, directions, manager, clock, opened, analytics)
    }

    /** A walk from the rider to `target`, with its route on the map. */
    private fun TestScope.shownWalk(to: Scooter, others: List<Scooter> = emptyList()): Harness {
        val h = harness(vehicles = listOf(to) + others, rider = rider)
        h.model.selectScooter(to.id)
        h.model.showWalkingRoute(ScooterWalkTarget.Scooter(to))
        val shown = waitUntil { h.model.walk.value?.phase == ScooterWalkPhase.Shown }
        assertTrue(shown)
        return h
    }

    /** [answer] loaded by a refresh, the API's [call]th. */
    private fun TestScope.load(h: Harness, answer: ScooterResponse, call: Int) {
        h.api.setResponse(answer)
        h.model.refresh()
        assertTrue(waitUntil { h.api.calls == call && !h.model.isLoading.value })
    }

    private fun scooter(id: String, provider: String = "lime", at: GeoPoint): Scooter =
        scooter(id, provider, latitude = at.latitude, longitude = at.longitude)

    private fun point(east: Number, north: Number): GeoPoint {
        val metresPerDegree = 6_371_008.8 * PI / 180
        return GeoPoint(
            latitude = rider.latitude + north.toDouble() / metresPerDegree,
            longitude = rider.longitude + east.toDouble() / (metresPerDegree * cos(rider.latitude * PI / 180)),
        )
    }

    /** A fix of now, as the location policy measures a fix's age on the phone's own clock. */
    private fun fix(at: GeoPoint): ScooterLocationFix =
        ScooterLocationFix(coordinate = at, horizontalAccuracy = 10.0, timestamp = Instant.now())
}

/** The site's walking directions, answering at once or when the test says so. */
private class FakeWalkingDirections(
    /** What it answers; null for the straight line between the two points. */
    var result: Result<List<GeoPoint>>?,
) : WalkingDirectionsClient {
    data class Request(val origin: GeoPoint, val target: GeoPoint)

    /** Holds the answers back until they are released. */
    var holds = false
    val requests = mutableListOf<Request>()
    private val waiting = mutableMapOf<Int, CompletableDeferred<List<GeoPoint>>>()

    override suspend fun walkingPath(from: GeoPoint, to: GeoPoint): List<GeoPoint> {
        val index = requests.size
        requests += Request(from, to)
        if (holds) {
            val answer = CompletableDeferred<List<GeoPoint>>()
            waiting[index] = answer
            // As a Swift continuation, a held answer waits for the test even once its request is cancelled.
            return withContext(NonCancellable) { answer.await() }
        }
        return (result ?: Result.success(listOf(from, to))).getOrThrow()
    }

    fun release(index: Int, with: Result<List<GeoPoint>>) {
        waiting.remove(index)?.completeWith(with)
    }

    fun releaseAll(with: Result<List<GeoPoint>>) {
        for (index in waiting.keys.sorted()) release(index, with)
    }
}
