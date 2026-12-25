package com.plhery.scootradar.map

import com.plhery.scootradar.NoWalkingDirections
import com.plhery.scootradar.StubScooterAPI
import com.plhery.scootradar.TestCatalog
import com.plhery.scootradar.app.NotDeterminedLocationManager
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.scooter
import com.plhery.scootradar.zonesOffDefaults
import com.plhery.scootradar.zurichRegion
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.currentTime
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant

/** The markers are updated once for all that changes at one go, with the controller as it is once it is done. */
class MarkerChangesTest {
    private fun TestScope.controller(api: StubScooterAPI) = ScooterMapController(
        api = api,
        locationManager = NotDeterminedLocationManager(),
        defaults = zonesOffDefaults(),
        scope = backgroundScope,
        directions = NoWalkingDirections,
        openInMaps = {},
        now = { Instant.ofEpochSecond(1_790_000_000).plusMillis(currentTime) },
        phoneLanguages = { listOf("en-US") },
        keepAppLanguages = {},
        catalog = TestCatalog.catalog,
    )

    @Test
    fun allThatChangesAtOneGoIsOneUpdateOfTheMarkers() = runTest {
        val first = listOf(scooter("a", "voi"), scooter("b", "lime", latitude = 47.3772))
        val api = StubScooterAPI(ScooterResponse(vehicles = first))
        val model = controller(api)
        // The scooters the controller has at each update.
        val updates = mutableListOf<Int>()
        backgroundScope.launch { onMarkerChanges(model) { updates += model.mapScooters.value.size } }
        runCurrent()
        assertEquals("As the map opens", listOf(0), updates)

        // The camera at rest somewhere: the viewport, its zoom and its level.
        model.updateViewport(zurichRegion, zoom = 16, zoomLevel = 16.0)
        runCurrent()
        assertEquals(2, updates.size)

        // The answer: its scooters, their revision, its time and what it says of itself.
        advanceTimeBy(1_000)
        runCurrent()
        assertEquals(1, api.calls)
        assertEquals(first.size, model.mapScooters.value.size)
        assertTrue("$updates", updates.size <= 4)
        assertEquals(first.size, updates.last())

        // Another, with a scooter more.
        val before = updates.size
        api.setResponse(ScooterResponse(vehicles = first + scooter("c", "voi", latitude = 47.3775)))
        model.refresh()
        runCurrent()
        assertEquals(3, updates.last())
        assertTrue("$updates", updates.size - before <= 2)

        // A scooter chosen, and nothing after it.
        val chosen = updates.size
        model.selectScooter("voi:a")
        runCurrent()
        assertEquals(chosen + 1, updates.size)
        runCurrent()
        assertEquals(chosen + 1, updates.size)
    }
}
