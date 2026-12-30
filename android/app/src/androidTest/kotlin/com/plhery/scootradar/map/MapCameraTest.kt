package com.plhery.scootradar.map

import androidx.compose.ui.platform.AndroidUiDispatcher
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.plhery.scootradar.core.map.ScooterLocationFix
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapFocusRequest
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.MapZoomRequest
import com.plhery.scootradar.core.model.ScreenPoint
import com.plhery.scootradar.core.model.ScreenRect
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.maplibre.android.camera.CameraUpdateFactory
import org.maplibre.android.geometry.LatLng
import org.maplibre.android.maps.MapLibreMap
import org.maplibre.android.style.sources.GeoJsonSource
import java.time.Instant
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

// The moves of ScooterMapView's coordinator (MAP-039–049), on MapLibre's map of an iPhone's size, and what a map made
// again with the activity keeps of them (X-AD17).
@RunWith(AndroidJUnit4::class)
class MapCameraTest {
    private val bern = GeoPoint(46.9480, 7.4474)
    private val zurich = GeoPoint(47.3769, 8.5417)

    @Test
    fun aPlaceAskedForIsShownInTheMiddleOfTheMapAtItsSpan() = withCamera { phone, camera ->
        phone.onMain { camera.applyFocus(MapFocusRequest(bern, token = 1)) }
        settle()
        phone.onMain {
            val position = phone.map.cameraPosition
            assertEquals(bern.latitude, position.target!!.latitude, 1e-6)
            assertEquals(bern.longitude, position.target!!.longitude, 1e-6)
            assertEquals(MapZoom.fitting(MapRegion.around(bern, 850.0, 850.0), 390.0, 844.0), position.zoom, 1e-6)
            // The tilt the map opened with stays.
            assertEquals(20.0, position.tilt, 1e-6)
            val shown = phone.projection.point(bern)
            assertEquals(195.0, shown.x, 0.5)
            assertEquals(422.0, shown.y, 0.5)

            // A token is taken once: the map stays where the hand put it.
            phone.map.moveCamera(CameraUpdateFactory.newLatLng(LatLng(zurich.latitude, zurich.longitude)))
            camera.applyFocus(MapFocusRequest(bern, token = 1))
        }
        settle()
        phone.onMain { assertEquals(zurich.latitude, phone.map.cameraPosition.target!!.latitude, 1e-6) }
    }

    @Test
    fun aPlaceAskedForAtTheSameZoomIsShownBelowTheStatusBar() = withCamera { phone, camera ->
        // A scooter in view, as the card's header asks for it (focusOnScooter).
        val (zoom, scooter) = phone.onMain {
            camera.safeAreaDidChange(MapInsets(top = 40.0, left = 0.0, bottom = 0.0, right = 0.0))
            phone.map.cameraPosition.zoom to phone.projection.coordinate(ScreenPoint(120.0, 600.0))
        }
        phone.onMain { camera.applyFocus(MapFocusRequest.center(scooter, token = 1)) }
        settle()
        phone.onMain {
            assertEquals(zoom, phone.map.cameraPosition.zoom, 1e-9)
            // In the middle of the map below the status bar, from 40 to 844: on a tilted map, near enough.
            val shown = phone.projection.point(scooter)
            assertEquals(195.0, shown.x, 1.0)
            assertEquals(442.0, shown.y, 2.0)
        }
    }

    /** As close as MapKit's camera goes and as far out as its pinch, which keeps the world twice a wide map's width (MAP-301). */
    @Test
    fun theMapGoesAsCloseAndAsFarOutAsMapKitsDoes() {
        val memory = MapCameraMemory()
        withCamera(memory) { phone, _ ->
            phone.onMain {
                phone.map.moveCamera(CameraUpdateFactory.zoomTo(22.0))
                assertEquals(MapZoom.maximum, phone.map.cameraPosition.zoom, 1e-9)
                phone.map.moveCamera(CameraUpdateFactory.zoomTo(0.0))
                assertEquals(MapZoom.minimum, phone.map.cameraPosition.zoom, 1e-9)
            }
            settle()
            // As wide as an iPad's map across: the map out as far as it went is brought in to the new limit, and the
            // camera, as the memory, says so before anything else moves it.
            phone.resize(1376, 1032)
            settle()
            phone.onMain {
                assertEquals(MapZoom.minimum(1376.0), phone.map.cameraPosition.zoom, 1e-9)
                assertEquals(MapZoom.minimum(1376.0), memory.position!!.zoom, 1e-9)
                phone.map.moveCamera(CameraUpdateFactory.zoomTo(0.0))
                assertEquals(MapZoom.minimum(1376.0), phone.map.cameraPosition.zoom, 1e-9)
                assertEquals(2.426, phone.map.cameraPosition.zoom, 0.001)
            }
            // A phone's width again.
            phone.resize(390, 844)
            settle()
            phone.onMain {
                phone.map.moveCamera(CameraUpdateFactory.zoomTo(0.0))
                assertEquals(MapZoom.minimum, phone.map.cameraPosition.zoom, 1e-9)
            }
        }
    }

    @Test
    fun aStepInDoublesTheScaleAndKeepsWhatIsInTheMiddle() = withCamera { phone, camera ->
        val (zoom, kept) = phone.onMain {
            phone.map.cameraPosition.zoom to phone.projection.coordinate(phone.projection.point(phone.projection.centerCoordinate))
        }
        phone.onMain { camera.applyZoom(MapZoomRequest(steps = 1, token = 1)) }
        settle()
        phone.onMain {
            val position = phone.map.cameraPosition
            assertEquals(zoom + 1, position.zoom, 1e-9)
            assertEquals(20.0, position.tilt, 1e-6)
            val shown = phone.projection.point(kept)
            assertEquals(195.0, shown.x, 0.5)
            assertEquals(422.0, shown.y, 0.5)
        }
    }

    @Test
    fun aMoveIsMadeAgainWhenTheMapChangesSize() = withCamera { phone, camera ->
        phone.onMain { camera.applyFocus(MapFocusRequest(bern, token = 1)) }
        settle()
        // A fold or a window leaves the map 300 points high: the span is fitted to it again (MAP-046).
        phone.resize(390, 300)
        settle()
        phone.onMain {
            val position = phone.map.cameraPosition
            assertEquals(MapZoom.fitting(MapRegion.around(bern, 850.0, 850.0), 390.0, 300.0), position.zoom, 1e-6)
            assertEquals(bern.latitude, position.target!!.latitude, 1e-6)
        }
    }

    @Test
    fun aHandOnTheMapEndsTheMoveAndItsFocus() = withCamera { phone, camera ->
        val reasons = java.util.concurrent.CopyOnWriteArrayList<Int>()
        val dragged = CountDownLatch(1)
        val zoom = phone.onMain {
            val start = phone.map.cameraPosition.zoom
            phone.map.addOnCameraMoveStartedListener { reasons += it }
            // Early in the move's two seconds, once it has taken a step, a hand pans the map (MAP-047). The main
            // thread does it, as it takes the move's steps: a test thread kept waiting by a just-booted phone's work
            // would let the move land first.
            phone.map.addOnCameraMoveListener {
                if (dragged.count > 0 && phone.map.cameraPosition.zoom > start) {
                    dragged.countDown()
                    phone.view.post { phone.drag(points = 200) }
                }
            }
            camera.applyFocus(MapFocusRequest(bern, token = 1))
            start
        }
        assertTrue("the move had begun within a second", dragged.await(1, TimeUnit.SECONDS))
        settle()
        val stopped = phone.onMain { phone.map.cameraPosition }
        val atBern = MapZoom.fitting(MapRegion.around(bern, 850.0, 850.0), 390.0, 844.0)
        assertTrue("the move was stopped short of Bern: ${stopped.zoom}, $reasons", stopped.zoom < atBern - 0.1)
        assertTrue("the move had begun", stopped.zoom > zoom)
        // The focus went with it: a new size moves nothing.
        phone.resize(390, 300)
        settle()
        phone.onMain { assertEquals(stopped.zoom, phone.map.cameraPosition.zoom, 1e-9) }
    }

    @Test
    fun theMapTiltsNoMoreThanMapKitsCameraWouldAtItsZoom() = withCamera { phone, camera ->
        phone.onMain { phone.map.moveCamera(CameraUpdateFactory.newLatLngZoom(LatLng(bern.latitude, bern.longitude), 17.0)) }
        settle()
        phone.onMain {
            // Close over Bern a hand tilts the map as far as it goes: MapKit's 70° there, MapLibre's 60°.
            phone.map.moveCamera(CameraUpdateFactory.tiltTo(85.0))
            assertEquals(60.0, phone.map.cameraPosition.tilt, 1e-6)
            // Out past the iPhone's zoom 16, 35°.
            phone.map.moveCamera(CameraUpdateFactory.zoomTo(13.0))
        }
        settle()
        phone.onMain {
            assertEquals(35.0, phone.map.cameraPosition.tilt, 1e-6)
            phone.map.moveCamera(CameraUpdateFactory.tiltTo(30.0))
            // A place asked for keeps a tilt the camera can have there. A street's span on a phone is MapLibre's
            // 14.6, where it can have 35°.
            camera.applyFocus(MapFocusRequest(bern, token = 1))
        }
        settle()
        phone.onMain {
            assertEquals(30.0, phone.map.cameraPosition.tilt, 1e-6)
            phone.map.moveCamera(CameraUpdateFactory.zoomTo(17.0))
        }
        settle()
        phone.onMain {
            // Tilted again as far as it goes, then three steps out past the edge: the tilt comes down with the move.
            phone.map.moveCamera(CameraUpdateFactory.tiltTo(85.0))
            assertEquals(60.0, phone.map.cameraPosition.tilt, 1e-6)
            camera.applyZoom(MapZoomRequest(steps = -3, token = 1))
        }
        settle()
        phone.onMain {
            assertEquals(14.0, phone.map.cameraPosition.zoom, 1e-6)
            assertEquals(35.0, phone.map.cameraPosition.tilt, 1e-6)
            // MapKit's edge is at MapLibre's 15 at every latitude: 60° there, 35° just out of it.
            phone.map.moveCamera(CameraUpdateFactory.zoomTo(15.0))
        }
        settle()
        phone.onMain {
            phone.map.moveCamera(CameraUpdateFactory.tiltTo(85.0))
            assertEquals(60.0, phone.map.cameraPosition.tilt, 1e-6)
            phone.map.moveCamera(CameraUpdateFactory.zoomTo(14.99))
        }
        settle()
        phone.onMain { assertEquals(35.0, phone.map.cameraPosition.tilt, 1e-6) }
    }

    /**
     * A start where the rider is known: the map opens on them, without the two seconds from the start's city down to
     * them, and beside a panel that has its place only then. Once the map shows something it flies, as Near me does.
     */
    @Test
    fun aMapOpensAtOnceOnThePlaceAlreadyAskedForAndFliesOnceItIsDrawn() = opening(asked = true) { phone, camera, controller ->
        phone.onMain {
            assertAtOnce(phone, bern, across = 390.0)
            camera.chromeDidChange(MapChrome(panel = ScreenRect(16.0, 40.0, 150.0, 700.0)))
            // In the middle of what the panel leaves in view.
            assertEquals(278.0, phone.projection.point(bern).x, 1.0)
            camera.chromeDidChange(MapChrome())
        }
        settle()
        drawGround(phone)
        assertFlies(phone, camera, controller)
    }

    /** The rider found before the map shows anything: there is no city to fly from yet. */
    @Test
    fun aPlaceAskedForBeforeTheMapIsDrawnIsGoneToAtOnce() = opening(asked = false) { phone, camera, _ ->
        phone.onMain {
            assertEquals(zurich.latitude, phone.map.cameraPosition.target!!.latitude, 1e-3)
            camera.applyFocus(MapFocusRequest(bern, token = 1, latitudinalMeters = 350.0, longitudinalMeters = 350.0))
            assertAtOnce(phone, bern, across = 390.0)
        }
    }

    /** The rider found once the city is drawn, as after an old position or a first yes to the question: the map flies. */
    @Test
    fun aMapThatShowsTheCityFliesToThePlaceAskedFor() = opening(asked = false) { phone, camera, controller ->
        drawGround(phone)
        assertFlies(phone, camera, controller)
    }

    /** A hand on the map while nothing is drawn yet: what it asks for afterwards is flown to. */
    @Test
    fun aHandOnTheMapEndsTheOpening() = opening(asked = false) { phone, camera, controller ->
        phone.onMain { phone.drag(points = 200) }
        settle()
        assertFlies(phone, camera, controller)
    }

    /**
     * A start on the phone's last position, then the fresh one at the very same place: the controller goes back to the
     * 350 m around the rider, and the map, which has nowhere to go, tells it again all it shows, or the count and the
     * chips would stay at those 350 m until a hand moved the map. While the map opens, and once it is drawn.
     */
    @Test
    fun aMapAlreadyAtThePlaceAskedForSaysAgainWhatItShows() {
        for (drawn in listOf(false, true)) {
            opening(asked = false) { phone, camera, controller ->
                phone.onMain { camera.applyFocus(MapFocusRequest(bern, token = 100, latitudinalMeters = 350.0, longitudinalMeters = 350.0)) }
                settle()
                if (drawn) drawGround(phone)
                val shown = phone.onMain { controller.viewport.value to controller.viewportZoomLevel.value }
                phone.onMain {
                    controller.locationsUpdated(listOf(ScooterLocationFix(bern, horizontalAccuracy = 5.0, timestamp = Instant.now())))
                    val asked = controller.viewport.value
                    assertTrue("taller than the 350 m: $shown, $asked", shown.first.north - shown.first.south > 1.5 * (asked.north - asked.south))
                    camera.applyFocus(controller.focusRequest.value)
                }
                settle()
                phone.onMain { assertEquals("drawn: $drawn", shown, controller.viewport.value to controller.viewportZoomLevel.value) }
            }
        }
    }

    /** The camera of a map that opens on Zürich, as ScooterMap has it open, with Bern `asked` for before it is made or nothing. */
    private fun opening(asked: Boolean, test: (PhoneMap, MapCamera, ScooterMapController) -> Unit) = withPhoneMap { phone ->
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val frames = CoroutineScope(SupervisorJob() + AndroidUiDispatcher.Main)
        val controller = phone.onMain { testController(scope) }
        val camera = phone.onMain {
            if (asked) controller.locationsUpdated(listOf(ScooterLocationFix(bern, horizontalAccuracy = 5.0, timestamp = Instant.now())))
            phone.map.moveCamera(CameraUpdateFactory.newCameraPosition(MapCamera.opening(zurichStart)))
            MapCamera(phone.map, phone.view, controller, MapCameraMemory(), frames).also { it.open() }
        }
        try {
            test(phone, camera, controller)
        } finally {
            phone.onMain { camera.close() }
            frames.cancel()
            scope.cancel()
        }
    }

    /** The map is there now, at a rider's span, and tilted as it opens. On the main thread, before another frame. */
    private fun assertAtOnce(phone: PhoneMap, place: GeoPoint, across: Double) {
        val position = phone.map.cameraPosition
        assertEquals(place.latitude, position.target!!.latitude, 1e-6)
        assertEquals(place.longitude, position.target!!.longitude, 1e-6)
        assertEquals(MapZoom.fitting(MapRegion.around(place, 350.0, 350.0), across, 844.0), position.zoom, 1e-6)
        assertEquals(20.0, position.tilt, 1e-6)
    }

    /** Near me with the rider in Geneva: the map is still where it was, and lands there in MapKit's time. */
    private fun assertFlies(phone: PhoneMap, camera: MapCamera, controller: ScooterMapController) {
        val geneva = GeoPoint(46.2044, 6.1432)
        phone.onMain {
            val before = phone.map.cameraPosition.target!!.latitude
            controller.locationsUpdated(listOf(ScooterLocationFix(geneva, horizontalAccuracy = 5.0, timestamp = Instant.now())))
            controller.focusOnUser()
            camera.applyFocus(controller.focusRequest.value)
            assertEquals(before, phone.map.cameraPosition.target!!.latitude, 1e-6)
        }
        settle()
        phone.onMain { assertEquals(geneva.latitude, phone.map.cameraPosition.target!!.latitude, 1e-6) }
    }

    /** The ground's tiles come, here without any, and the map is drawn with them. */
    private fun drawGround(phone: PhoneMap) {
        val drawn = CountDownLatch(1)
        phone.onMain {
            phone.map.style!!.addSource(GeoJsonSource(GroundStyle.SOURCE))
            phone.view.addOnDidFinishRenderingFrameListener { fully, _, _ -> if (fully) drawn.countDown() }
            phone.map.triggerRepaint()
        }
        assertTrue("the map drew its ground", drawn.await(10, TimeUnit.SECONDS))
        InstrumentationRegistry.getInstrumentation().waitForIdleSync()
    }

    @Test
    fun aMapMadeAgainDoesNotTakeTheLastRequestsAgain() = withPhoneMap { phone ->
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val frames = CoroutineScope(SupervisorJob() + AndroidUiDispatcher.Main)
        val memory = MapCameraMemory()
        try {
            val first = phone.onMain {
                phone.map.moveCamera(CameraUpdateFactory.newCameraPosition(MapCamera.opening(zurichStart)))
                MapCamera(phone.map, phone.view, testController(scope), memory, frames).also {
                    it.applyFocus(MapFocusRequest(bern, token = 1))
                }
            }
            settle()
            phone.onMain {
                first.applyZoom(MapZoomRequest(steps = 1, token = 1))
            }
            settle()
            // A font size changed: the activity and its map are made again, after the hand moved the map.
            val (zoom, second) = phone.onMain {
                first.close()
                phone.map.moveCamera(CameraUpdateFactory.newLatLng(LatLng(zurich.latitude, zurich.longitude)))
                phone.map.cameraPosition.zoom to MapCamera(phone.map, phone.view, testController(scope), memory, frames)
            }
            phone.onMain {
                second.applyFocus(MapFocusRequest(bern, token = 1))
                second.applyZoom(MapZoomRequest(steps = 1, token = 1))
            }
            settle()
            phone.onMain {
                val position = phone.map.cameraPosition
                assertEquals(zurich.latitude, position.target!!.latitude, 1e-6)
                assertEquals(zoom, position.zoom, 1e-9)
                second.close()
            }
        } finally {
            frames.cancel()
            scope.cancel()
        }
    }

    /**
     * X-AD17, X-M07: a new density or display size makes the activity and its map again while the map is on its
     * way to a place. The iPhone's screen is never made again, and its move is made again for the new size: the new
     * map takes the move again, and the place lands in the middle of it at its span (MAP-046).
     */
    @Test
    fun aMapMadeAgainDuringAMoveToAPlaceStillLandsThereAtItsNewSize() = withPhoneMap { phone ->
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val frames = CoroutineScope(SupervisorJob() + AndroidUiDispatcher.Main)
        val memory = MapCameraMemory()
        try {
            val first = phone.onMain {
                phone.map.moveCamera(CameraUpdateFactory.newCameraPosition(MapCamera.opening(zurichStart)))
                MapCamera(phone.map, phone.view, testController(scope), memory, frames)
            }
            settle()
            val start = phone.onMain { phone.map.cameraPosition.zoom }
            // Early in the move's two seconds, once it has taken a step, the map goes, as the activity does.
            closedDuringTheMove(phone, first, start) { first.applyFocus(MapFocusRequest(bern, token = 1)) }
            val stopped = phone.onMain { phone.map.cameraPosition.zoom }
            val atBern = MapZoom.fitting(MapRegion.around(bern, 850.0, 850.0), 390.0, 844.0)
            assertTrue("the move was under way: $stopped", stopped > start && stopped < atBern - 0.1)
            // The new map is 300 points high, opens where the memory says, and hears the controller's request.
            phone.resize(390, 300)
            settle()
            val second = phone.onMain {
                phone.map.moveCamera(CameraUpdateFactory.newCameraPosition(memory.position!!))
                MapCamera(phone.map, phone.view, testController(scope), memory, frames).also {
                    it.applyFocus(MapFocusRequest(bern, token = 1))
                }
            }
            settle()
            phone.onMain {
                val position = phone.map.cameraPosition
                assertEquals(bern.latitude, position.target!!.latitude, 1e-6)
                assertEquals(bern.longitude, position.target!!.longitude, 1e-6)
                assertEquals(MapZoom.fitting(MapRegion.around(bern, 850.0, 850.0), 390.0, 300.0), position.zoom, 1e-6)
                second.close()
            }
        } finally {
            frames.cancel()
            scope.cancel()
        }
    }

    /**
     * X-AD17: the map made again while a route is being fitted opens where the fit lands, as the iPhone's map, never
     * made again, goes on to it; not where the map last came to rest.
     */
    @Test
    fun aMapMadeAgainDuringAFitOpensWhereTheFitLands() = withPhoneMap { phone ->
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val frames = CoroutineScope(SupervisorJob() + AndroidUiDispatcher.Main)
        val memory = MapCameraMemory()
        val opening = MapCamera.opening(zurichStart)
        // A walk of about a kilometre in the middle of Zürich, which the fit comes closer to see.
        val route = listOf(GeoPoint(47.3769, 8.5417), GeoPoint(47.3800, 8.5450), GeoPoint(47.3830, 8.5400))
        try {
            val first = phone.onMain {
                phone.map.moveCamera(CameraUpdateFactory.newCameraPosition(opening))
                MapCamera(phone.map, phone.view, testController(scope), memory, frames)
            }
            settle()
            // Where the fit lands, then the map back where it opened.
            phone.onMain { first.show(CameraMove.Fit(route, animated = true)) }
            settle()
            val landed = phone.onMain { phone.map.cameraPosition }
            phone.onMain { phone.map.moveCamera(CameraUpdateFactory.newCameraPosition(opening)) }
            settle()
            val start = phone.onMain { phone.map.cameraPosition.zoom }
            assertTrue("the fit comes closer: ${landed.zoom}", landed.zoom > start + 1)
            closedDuringTheMove(phone, first, start) { first.show(CameraMove.Fit(route, animated = true)) }
            val stopped = phone.onMain { phone.map.cameraPosition.zoom }
            assertTrue("the fit was under way: $stopped", stopped < landed.zoom - 0.1)
            val second = phone.onMain {
                phone.map.moveCamera(CameraUpdateFactory.newCameraPosition(memory.position!!))
                MapCamera(phone.map, phone.view, testController(scope), memory, frames)
            }
            settle()
            phone.onMain {
                val position = phone.map.cameraPosition
                assertEquals(landed.target!!.latitude, position.target!!.latitude, 1e-6)
                assertEquals(landed.target!!.longitude, position.target!!.longitude, 1e-6)
                assertEquals(landed.zoom, position.zoom, 1e-6)
                second.close()
            }
        } finally {
            frames.cancel()
            scope.cancel()
        }
    }

    /**
     * Starts a move of the camera, and closes the camera once the move has taken a step closer than `start`: on the
     * main thread, as the move's steps come, so that a test thread kept waiting doesn't let the move land first.
     */
    private fun closedDuringTheMove(phone: PhoneMap, camera: MapCamera, start: Double, move: () -> Unit) {
        val closed = CountDownLatch(1)
        phone.onMain {
            phone.map.addOnCameraMoveListener(object : MapLibreMap.OnCameraMoveListener {
                override fun onCameraMove() {
                    if (phone.map.cameraPosition.zoom <= start) return
                    phone.map.removeOnCameraMoveListener(this)
                    phone.view.post {
                        camera.close()
                        closed.countDown()
                    }
                }
            })
            move()
        }
        assertTrue("the move had begun within a second", closed.await(1, TimeUnit.SECONDS))
    }

    /** The camera of a phone's map opened on Zürich, tilted as the app opens it. */
    private fun withCamera(memory: MapCameraMemory = MapCameraMemory(), test: (PhoneMap, MapCamera) -> Unit) = withPhoneMap { phone ->
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val frames = CoroutineScope(SupervisorJob() + AndroidUiDispatcher.Main)
        val camera = phone.onMain {
            phone.map.moveCamera(CameraUpdateFactory.newCameraPosition(MapCamera.opening(zurichStart)))
            MapCamera(phone.map, phone.view, testController(scope), memory, frames)
        }
        settle()
        try {
            test(phone, camera)
        } finally {
            phone.onMain { camera.close() }
            frames.cancel()
            scope.cancel()
        }
    }
}
