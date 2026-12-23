// The markers' part of ScooterMapView's updateUIView and of its coordinator's map delegate, from
// ios/ScootRadar/Views/ScooterMapView.swift.

package com.plhery.scootradar.map

import android.animation.ValueAnimator
import android.graphics.Bitmap
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Choreographer
import android.view.View
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.view.ViewCompat
import com.google.gson.JsonObject
import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.map.approximateWalkingMinutes
import com.plhery.scootradar.core.map.isWalking
import com.plhery.scootradar.core.map.lastSeenStatuses
import com.plhery.scootradar.core.map.mapOrigin
import com.plhery.scootradar.core.map.selectedStation
import com.plhery.scootradar.core.map.walkRemainingMetres
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.ScooterMapProjection
import com.plhery.scootradar.core.model.ScreenPoint
import com.plhery.scootradar.core.model.ScreenRect
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat
import com.plhery.scootradar.ui.Announcement
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.launch
import org.maplibre.android.maps.MapLibreMap
import org.maplibre.android.maps.MapView
import org.maplibre.android.maps.Style
import org.maplibre.android.style.expressions.Expression
import org.maplibre.android.style.layers.CircleLayer
import org.maplibre.android.style.layers.LayoutPropertyValue
import org.maplibre.android.style.layers.PaintPropertyValue
import org.maplibre.android.style.layers.PropertyValue
import org.maplibre.android.style.layers.SymbolLayer
import org.maplibre.android.style.layers.TransitionOptions
import org.maplibre.android.style.sources.GeoJsonOptions
import org.maplibre.android.style.sources.GeoJsonSource
import org.maplibre.android.tile.TileOperation

/**
 * The scooters, the bays and the faded markers on MapLibre's map. Once the ground's style is loaded it adds their
 * layers above it; then, whenever the controller's scooters, bays, selection or origin change, and as the map
 * moves, the scene works out the look and the layers draw it. A tap on the map is the scene's to answer, and
 * TalkBack reads the markers through virtual views over the map (ScooterMarkerAccessibility). The few
 * things that move on their own, the dots lighting up, a name coming, the faded markers breathing, are drawn a
 * frame at a time by changing a layer's strength, never by writing the scooters again (MAP-319): those fading
 * alike are drawn meanwhile by a layer of their own, a band, whose strength is one number (MAP-119). The dots
 * easing to a new look or place are drawn meanwhile from a small source of their own, the movers', written at
 * every frame, and their feature state leaves them unseen in the scooters' own layers (MAP-097, MAP-098).
 */
class ScooterMarkers(
    private val map: MapLibreMap,
    private val view: ScooterMapView,
    private val controller: ScooterMapController,
    analytics: ScooterAnalytics?,
    /** The composition's scope. */
    private val scope: CoroutineScope,
    /** The camera's move to what an opened cluster holds. */
    move: (CameraMove) -> Unit,
    /** Whether the phone has its animations on, as Remove animations leaves them; a test may turn them off. */
    animates: () -> Boolean = { ValueAnimator.areAnimatorsEnabled() },
    /** The look the first markers are drawn in, which the style may be loaded for before the screen hands it over. */
    look: Look = Look.day,
    /** TalkBack's focus is on a marker the map no longer has, which TalkBack moves on by itself. */
    focusOnAGoneMarker: () -> Unit = {},
) {
    /**
     * The markers' look: [isDark] for the dots, clusters and faded markers, dark over the satellite picture too, and
     * [balloons] for the bays and the searched place, which follow the appearance and Increase Contrast (ui347).
     */
    data class Look(val isDark: Boolean, val balloons: ScooterMarkerArt.BalloonLook) {
        companion object {
            val day = Look(isDark = false, balloons = ScooterMarkerArt.BalloonLook(isDark = false, highContrast = false))
        }
    }

    private val projection = MapLibreProjection(map, view)
    val art = ScooterMarkerArt(view.pixelRatio, MarkerFonts.of(view.context), mapTextScale(view.context))
    val scene = ScooterMarkerScene(
        art,
        onSelectionChange = controller::selectScooter,
        onParkingSelectionChange = controller::selectParking,
        onStationSelectionChange = controller::selectStation,
        // A station's card of a brand the live catalog added opened: kind live (docs/live-catalog.md, "Use counter");
        // of a station holding cargo bikes, cargo.
        track = { name, provider, cargo ->
            analytics?.track(
                name,
                provider = provider,
                kind = if (name == "station_select") ScooterAnalytics.providerKind(provider) else null,
                cargo = cargo,
            )
        },
        move = move,
        animates = animates,
    )

    private var style: Style? = null

    /** The safe area, whose top the names and the counts keep clear of. */
    internal var safeArea = MapInsets.zero
        private set

    /** The bars over the map's foot and sides, and the display's cutouts, which the counts keep clear of. */
    internal var bars = MapInsets.zero
        private set
    internal var cutouts = emptyList<ScreenRect>()
        private set
    private var chrome = MapChrome()

    /** The map's credits, while they are seen. */
    internal var credits: ScreenRect? = null
        private set

    /** The uptime the bands are counted from, in seconds: small numbers. */
    private val epoch = SystemClock.uptimeMillis() / 1000.0

    /** The versions of the scene last written to each source. */
    private var writtenMarkers = -1
    private var writtenPills = -1

    /** A name moved at the last frame: it is written once more where it stopped. */
    private var pillsSlid = false

    /** Where the names were last written, from their scooters. */
    private var writtenPillPlaces = emptyList<ScreenPoint>()
    private var writtenLastSeen = -1

    /** The pictures in the style, and those each source draws now. */
    private val images = HashSet<String>()
    private val used = HashMap<String, Set<String>>()

    private var updates: Job? = null
    private var framesWanted = false
    private var breathing: LastSeenBreath.Drawn? = null

    /** A faded group's or bike's breathing picture: the bitmap it is drawn in again, and the groups' size it was drawn at. */
    private class PictureBreath(val key: ScooterMarkerArt.LastSeenKey) {
        var bitmap: Bitmap? = null
        var scale: Double? = null
    }

    /** The breathing pictures the faded groups' and bikes' sources draw now, by name, and the size the breath has reached. */
    private val pictureBreaths = HashMap<String, PictureBreath>()
    private var groupScale = 1.0

    /** The breathing groups' and bikes' pictures drawn again as they breathe: what their breath costs. */
    internal var pictureBreathsDrawn = 0
        private set

    /** The sources whose markers fade, with the layers drawing them otherwise. */
    private val fadings = listOf(
        Fading(
            ScooterMarkerLayers.MARKERS_SOURCE,
            ScooterMarkerLayers.MARKERS,
            ScooterMarkerLayers.RAISED,
            strength = ScooterMarkerLayers.MARKERS_STRENGTH,
            besideBands = ScooterMarkerLayers.MARKERS_STRENGTH_BESIDE_BANDS,
        ),
        Fading(ScooterMarkerLayers.PILLS_SOURCE, ScooterMarkerLayers.PILLS, raised = null),
    ).associateBy { it.source }

    /**
     * The fades' clock. While the first scooters of a light-up wait for MapLibre to draw them, it stands at the
     * moment they were written; then it runs behind the scene's by as long as they waited, so that every dot
     * lights up from nothing, as the iPhone's views do once they are on screen.
     */
    private var held: Double? = null
    private var holds = 0
    private var late = 0.0

    /** The markers' updates, as updateUIView's work on the iPhone's annotations: none at rest (MAP-246). */
    internal var updatesMade = 0
        private set

    /** How long the last light-up waited for its scooters to be drawn, in seconds. */
    internal var lightUpLate = 0.0
        private set

    /**
     * What waits for MapLibre to take in what the style has been told: past the main thread's queue, then a frame
     * begun since, and some a frame drawn whole after it.
     */
    private val main = Handler(Looper.getMainLooper())
    private val queued = ArrayList<Pair<Boolean, () -> Unit>>()
    private val begun = ArrayList<() -> Unit>()
    private val frameStarts = MapView.OnWillStartRenderingFrameListener {
        val started = queued.toList()
        queued.clear()
        for ((drawn, action) in started) if (drawn) begun += action else action()
        listen()
    }
    private val frameEnds = MapView.OnDidFinishRenderingFrameListener { fully, _, _ ->
        if (fully && begun.isNotEmpty()) {
            val drawn = begun.toList()
            begun.clear()
            for (action in drawn) action()
        }
        listen()
    }

    /** Whether MapLibre's frames are listened to: only while something waits for them, never at rest. */
    private var listening = false

    /**
     * The scooters' tiles MapLibre is laying out while a light-up is held. MapLibre shows a source's new symbols at
     * once, with no fade of their own, so the light-up starts once their tiles are laid out: drawn from the next
     * frame. A frame drawn whole does not say so: the tiles take the new scooters in a while after the source has
     * changed, each on its own, after a layout of the old ones for the new bands, and the frames between are
     * whole. The tiles say when each starts and ends a layout: the light-up waits for those laid out for the
     * bands to start on the new scooters, then for none to be left.
     */
    private val laying = HashSet<String>()

    /** The tiles that have started a layout while the light-up is held. */
    private val seen = HashSet<String>()

    /** The tiles laid out for the bands that have not started on the new scooters since. */
    private val behind = HashSet<String>()
    private var changed = false
    private var takenIn = false

    /** Whether the scooters have had long enough to be taken in: the layouts under way, if any, are the last. */
    private var overdue = false

    /** What the movers' source was last given, and its dots. */
    private var writtenMovers = ""
    private var movers: Set<String> = emptySet()

    /**
     * The movers' writes MapLibre has yet to take in, as Android's GeoJsonSource queues them: the one it is taking
     * in, then the latest written since, which takes the place of any before it. A write is taken in when the
     * source says it changed, and MapLibre hands it to its renderer as soon as it has said so.
     */
    private var moversTaking: Set<String>? = null
    private var moversQueued: Set<String>? = null

    /**
     * The dots the scooters' layers leave to the movers', unseen in theirs. MapLibre keeps the state of every dot ever
     * handed over for as long as the source lives, and takes them all into its tiles at every frame: 2000 dots handed
     * over and back cost its render thread 0.8 ms more a frame panning over 5000 scooters on the smallest phone's
     * emulator, 5000 dots 5 ms (ScooterMarkersTest).
     */
    private val handedOver = HashSet<String>()

    /**
     * How much shows of each cluster under the chrome or fading, as MapLibre has it by feature state: those not here
     * show whole, with no state or one set back to 1.
     */
    private val clearances = HashMap<String, Double>()

    /** The scooters' source's writes: what a light-up or an ease costs MapLibre. */
    internal var markersWritten = 0
        private set

    /** How many features the scooters' source was last given: dots, bays, stations and clusters (MapTour). */
    internal var markersOnMap = 0
        private set

    /** The writes of each of the markers' sources, and the pictures sent to the style: what the map tour counts. */
    internal val sourceWrites = HashMap<String, Int>()
    internal var picturesAdded = 0
        private set

    private fun wrote(source: String) {
        sourceWrites[source] = (sourceWrites[source] ?: 0) + 1
    }

    /**
     * Whether the map has shown its first markers: once the light-up of the first written has started, their tiles
     * laid out, or the frame after they were written where none lights up. Android's own: the app reports its
     * launch fully drawn then (ScooterMap), which the startup benchmark measures (X-AD30); nothing on screen changes.
     */
    var markersShown by mutableStateOf(false)
        private set
    private var markersAwaited = false

    /** The copies of pictures the light-up's bands have sent the style as they grow: what the grow costs MapLibre. */
    internal var picturesGrown = 0
        private set

    /** The pictures the grow has drawn for those copies, and the new bitmaps it drew them in. */
    internal var grownDrawn = 0
        private set
    internal var grownBitmaps = 0
        private set

    /**
     * The names of those copies, which the style keeps through the light-up, and after it until the next time it is
     * rid of the pictures no layer draws (MAP-247): taking a picture out of the style has MapLibre lay every source out
     * again, the ground's too, which that does anyway.
     */
    private val grownNames = HashSet<String>()

    /** The copies the style keeps. */
    internal val copiesKept: Set<String> get() = HashSet(grownNames)

    /** How many copies the style keeps. */
    internal val picturesKept: Int get() = grownNames.size

    private val tiles = MapView.OnTileActionListener { operation, x, y, z, wrap, overscaledZ, source ->
        if (source != ScooterMarkerLayers.MARKERS_SOURCE || held == null) return@OnTileActionListener
        val tile = "$overscaledZ/$wrap/$z/$x/$y"
        when (operation) {
            TileOperation.StartParse -> {
                laying += tile
                // A tile's first layout in the hold is of the old scooters for the new bands, even one begun after
                // the source changed: a busy frame can start it that late. Its next, once the source has changed,
                // takes the new scooters in. A tile that takes both in one layout is waited for until overdue.
                if (seen.add(tile)) {
                    behind += tile
                } else if (changed && behind.remove(tile)) {
                    takenIn = true
                }
            }
            TileOperation.EndParse, TileOperation.Error, TileOperation.Cancelled -> {
                laying -= tile
                if (laying.isEmpty() && (overdue || (takenIn && behind.isEmpty()))) {
                    release()
                    wantFrames()
                }
            }
            else -> Unit
        }
    }

    /**
     * The scooters MapLibre has taken in, on the main thread. Should a tile take them in with a layout under way,
     * it says nothing of them: they are given [LAID_OUT] from the next frame, then the layouts under way. And the
     * movers, whose new dots the scooters' layers leave to them from then on.
     */
    private val sourceChanged = MapView.OnSourceChangedListener { id ->
        if (id == ScooterMarkerLayers.MOVING_SOURCE) {
            val taken = moversTaking ?: return@OnSourceChangedListener
            moversTaking = moversQueued
            moversQueued = null
            // MapLibre hands the movers to its renderer as soon as this returns, before anything else: the dots' states
            // reach the renderer with them, for the same frame.
            handOver(taken)
            return@OnSourceChangedListener
        }
        if (id != ScooterMarkerLayers.MARKERS_SOURCE || held == null) return@OnSourceChangedListener
        changed = true
        val hold = holds
        whenBegun {
            main.postDelayed({
                if (holds != hold || held == null) return@postDelayed
                overdue = true
                if (laying.isEmpty()) {
                    release()
                    wantFrames()
                }
            }, LAID_OUT)
        }
    }

    private val markerMap = object : MarkerMap {
        override val projection: ScooterMapProjection get() = this@ScooterMarkers.projection
        override val heading: Double get() = map.cameraPosition.bearing
        override val isShown: Boolean get() = view.isAttachedToWindow && view.windowVisibility == View.VISIBLE
        override val safeArea: MapInsets get() = this@ScooterMarkers.safeArea
        override val bars: MapInsets get() = this@ScooterMarkers.bars
        override val cutouts: List<ScreenRect> get() = this@ScooterMarkers.cutouts
        override fun points(coordinates: List<GeoPoint>): List<ScreenPoint> = this@ScooterMarkers.projection.points(coordinates)
    }

    /** TalkBack's virtual views of the markers. */
    private val accessibility = ScooterMarkerAccessibility(view, scene, markerMap, view.pixelRatio, focusOnAGoneMarker) { flush() }

    /** The pin's title while its callout shows, a tap having selected the pin (MAP-270), or a faded scooter's tip's. */
    var calloutTitle by mutableStateOf<String?>(null)
        private set

    /** The faded scooter's tip's line under its title: that it may have moved since. */
    var calloutSubtitle by mutableStateOf<String?>(null)
        private set

    /** Where the callout points, the top of the pin, in the map's points: it follows the map as it moves. */
    var calloutAnchor by mutableStateOf(ScreenPoint(0.0, 0.0))
        private set

    /** Where a faded scooter's tip goes instead, under its dot, where there is no room above it. */
    var calloutBelow by mutableStateOf<CalloutBelow?>(null)
        private set

    /**
     * What TalkBack says of a faded scooter's tip, as VoiceOver is told: as it opens, and again should what it says
     * change while it shows (ScooterMapView.showFadedTip).
     */
    var tipAnnouncement by mutableStateOf<Announcement?>(null)
        private set
    private val tips = TipAnnouncer()

    /** The map starting to move or zoom, which closes a faded scooter's tip, as on the web. */
    private val moveStarted = MapLibreMap.OnCameraMoveStartedListener {
        if (scene.fadedTipID == null) return@OnCameraMoveStartedListener
        scene.closeFadedTip()
        flush()
    }

    /** The visible region changing, a frame at a time while the map moves: mapViewDidChangeVisibleRegion. */
    private val moved = MapLibreMap.OnCameraMoveListener {
        // The clusters are made again as the map's whole zoom changes, as the web's are.
        scene.updateClusters(MapZoom.level(on = projection))
        scene.updateLook(markerMap)
        scene.movePills(markerMap)
        flush()
    }

    /** The map at rest: regionDidChange's part for the markers. */
    private val idle = MapLibreMap.OnCameraIdleListener {
        val level = MapZoom.level(on = projection)
        scene.updateClusteringMode(level, markerMap)
        scene.updateClusters(level)
        scene.updateLook(markerMap)
        val written = writtenMarkers
        flush()
        // TalkBack finds the markers where the map came to rest.
        if (writtenMarkers == written) accessibility.refresh()
    }

    private val frame = Choreographer.FrameCallback { onFrame() }

    /**
     * A renderer made again, as MapLibre makes one on a lost GL context, has none of the feature states set before: the
     * counts' clearances are written again as it starts.
     */
    private val rendererStarts = MapView.OnWillStartRenderingMapListener { writeClearancesAgain() }

    init {
        scene.isDark = look.isDark
        scene.balloons = look.balloons
        map.getStyle { loaded ->
            if (style != null) return@getStyle
            style = loaded
            addLayers(loaded)
            // The counts' clearances set before MapLibre begins a frame with the scooters' source are dropped: they are
            // written again from the second frame begun after it was added, the first having perhaps begun before.
            whenBegun {
                map.triggerRepaint()
                whenBegun { writeClearancesAgain() }
            }
            update()
        }
        view.addOnWillStartRenderingMapListener(rendererStarts)
        map.addOnCameraMoveStartedListener(moveStarted)
        map.addOnCameraMoveListener(moved)
        map.addOnCameraIdleListener(idle)
        view.tap = { x, y -> tap(x, y) }
        ViewCompat.setAccessibilityDelegate(view, accessibility)
        view.hover = { accessibility.dispatchHoverEvent(it) }
        view.addOnSourceChangedListener(sourceChanged)
        updates = scope.launch {
            merge(
                controller.mapScootersRevision,
                controller.mapClustersRevision,
                controller.mapLastSeenRevision,
                controller.lastSeenProviders,
                controller.isPausedForIdle,
                controller.parking,
                controller.showsParking,
                controller.stations,
                controller.viewport,
                controller.viewportZoom,
                controller.viewportZoomLevel,
                controller.enabledProviders,
                controller.enabledBikeProviders,
                controller.walk,
                controller.selectedScooterID,
                controller.selectedParkingID,
                controller.selectedStationID,
                controller.responseMetadata,
                controller.lastUpdated,
                controller.loadIssue,
                controller.maintenance,
                controller.userLocation,
                controller.searchedDestination,
                controller.language,
                controller.vehicleKinds,
                controller.brandsRevision,
            ).collect { update() }
        }
    }

    fun close() {
        updates?.cancel()
        Choreographer.getInstance().removeFrameCallback(frame)
        framesWanted = false
        map.removeOnCameraMoveStartedListener(moveStarted)
        map.removeOnCameraMoveListener(moved)
        map.removeOnCameraIdleListener(idle)
        view.tap = null
        view.hover = null
        ViewCompat.setAccessibilityDelegate(view, null)
        view.removeOnSourceChangedListener(sourceChanged)
        view.removeOnTileActionListener(tiles)
        view.removeOnWillStartRenderingMapListener(rendererStarts)
        main.removeCallbacksAndMessages(null)
        queued.clear()
        begun.clear()
        listen()
        movers = emptySet()
        moversTaking = null
        moversQueued = null
        handedOver.clear()
        clearances.clear()
        for (breath in pictureBreaths.values) breath.bitmap?.recycle()
        pictureBreaths.clear()
        style = null
    }

    /** A new appearance, ground or Increase Contrast, in one write of the markers. */
    fun setLook(look: Look) {
        if (scene.isDark == look.isDark && scene.balloons == look.balloons) return
        scene.isDark = look.isDark
        scene.balloons = look.balloons
        update()
    }

    /** The chrome over the map, the panel's too: names keep clear of it, and wait while their dot is under it. */
    fun chromeDidChange(chrome: MapChrome) {
        if (chrome == this.chrome) return
        this.chrome = chrome
        // The dock springs to a new height a frame at a time: only the names move with it.
        scene.parent = scene.parent.copy(
            interactionExclusionFrame = chrome.top,
            bottomChromeTop = chrome.bottomTop,
            bottomChromeFrames = chrome.bottomFrames,
            panelFrame = chrome.panel,
            foldFrame = chrome.fold,
        )
        scene.movePills(markerMap)
        flush()
    }

    /** Filters, Settings or the open search over the map: TalkBack hears none of the markers. */
    fun heardDidChange(covered: Boolean) {
        accessibility.covered = covered
    }

    /** The safe area, whose top the names stay below. */
    fun safeAreaDidChange(insets: MapInsets) {
        if (insets == safeArea) return
        safeArea = insets
        scene.movePills(markerMap)
        flush()
    }

    /** The bars over the map's foot and sides, and the display's cutouts, in the map's points: counts keep clear of them. */
    fun barsDidChange(bars: MapInsets, cutouts: List<ScreenRect>) {
        if (bars == this.bars && cutouts == this.cutouts) return
        this.bars = bars
        this.cutouts = cutouts
        flush()
    }

    /** The map's credits in its corner, in the map's points, or null while they are not seen: counts keep clear of them. */
    fun creditsDidChange(frame: ScreenRect?) {
        if (frame == credits) return
        credits = frame
        scene.parent = scene.parent.copy(creditsFrame = frame)
        flush()
    }

    /** What updateUIView does for the markers, in its order. */
    private fun update() {
        if (style == null) return
        updatesMade += 1
        val riderMoved = scene.parent.userLocation != controller.userLocation.value
        scene.parent = MarkerParent(
            origin = controller.mapOrigin,
            walkRemainingMetres = controller.walkRemainingMetres,
            isWalking = controller.isWalking,
            usesServerClusters = controller.responseMetadata.value?.mode == "clusters",
            isOverview = controller.responseMetadata.value?.overview == true,
            language = controller.language.value,
            kinds = controller.vehicleKinds.value,
            userLocation = controller.userLocation.value,
            interactionExclusionFrame = chrome.top,
            bottomChromeTop = chrome.bottomTop,
            bottomChromeFrames = chrome.bottomFrames,
            panelFrame = chrome.panel,
            foldFrame = chrome.fold,
            creditsFrame = credits,
        )
        scene.applyBrands(controller.brandsRevision.value)
        scene.applyDestination(controller.searchedDestination.value)
        val level = MapZoom.level(on = projection)
        scene.updateClusteringMode(level, markerMap)
        val added = scene.reconcile(controller.mapScooters.value, controller.mapScootersRevision.value)
        scene.reconcileClusters(controller.mapClusters.value, controller.mapClustersRevision.value)
        scene.reconcileLastSeen(
            controller.mapLastSeenScooters.value,
            controller.mapLastSeenClusters.value,
            controller.mapLastSeenRevision.value,
            controller.lastSeenStatuses,
        )
        scene.reconcileParking(controller.mapParking)
        scene.reconcileStations(controller.mapStations)
        scene.applySelection(controller.selectedScooterID.value, markerMap)
        scene.applyParkingSelection(controller.selectedParkingID.value)
        // The selected station's name carries the walk to it, as a selected scooter's does.
        val walk = controller.selectedStation?.let { controller.approximateWalkingMinutes(it) }
        scene.applyStationSelection(controller.selectedStationID.value, walk?.let { stringFormat(localized("%lld min"), it.toLong()) })
        scene.updateClusters(level)
        scene.updateLook(markerMap)
        // MapKit hands the new views over once they are added.
        scene.lightUp(added, markerMap)
        // The dock may have grown over a name.
        scene.movePills(markerMap)
        flush()
        // A completed empty response or a first-load failure can leave the marker revision unchanged.
        if (!markersAwaited && (controller.lastUpdated.value != null || controller.loadIssue.value != null ||
                controller.maintenance.value != null)) {
            markersAwaited = true
            whenDrawn { markersShown = true }
        }
        // TalkBack finds the rider where it is now.
        if (riderMoved) accessibility.refresh()
    }

    /** A tap answered as the finger lifts, at a point of the view in pixels. */
    private fun tap(x: Float, y: Float) {
        val ratio = view.pixelRatio.toDouble()
        scene.tap(ScreenPoint(x / ratio, y / ratio), markerMap)
        flush()
    }

    /** Writes each source whose marks changed, with the pictures it needs, and starts what moves on its own. */
    private fun flush() {
        val style = style ?: return
        val callout = scene.callout(markerMap)
        calloutTitle = callout?.title
        calloutSubtitle = callout?.subtitle
        callout?.let {
            calloutAnchor = it.anchor
            calloutBelow = it.below
        }
        tips.next(scene.fadedTipID, callout)?.let { tipAnnouncement = it }
        // The clusters under the chrome, or on the scooter or bay held in the overview, are hidden before the source is
        // written: a new one is never seen there.
        val written = writtenMarkers
        val counts = scene.clearCounts(markerMap)
        writeClearances(style, SystemClock.uptimeMillis() / 1000.0)
        writeMarkers(style)
        // A count hidden leaves TalkBack's list, as it takes no tap, and comes back to it once shown: only then, not at
        // every frame of a move. Markers written have told TalkBack already.
        if (counts && writtenMarkers == written) accessibility.refresh()
        if (scene.lastSeenVersion != writtenLastSeen) {
            writtenLastSeen = scene.lastSeenVersion
            // The breathing pictures first, at the size their breath has reached, which the write then finds.
            breathePictures(style, MarkerFeatures.breathingPictures(scene))
            write(style, ScooterMarkerLayers.LAST_SEEN_SOURCE, MarkerFeatures.lastSeen(scene, art, groupScale))
            write(style, ScooterMarkerLayers.LAST_SEEN_BIKES_SOURCE, MarkerFeatures.fadedBikes(scene, art, groupScale))
            style.getSourceAs<GeoJsonSource>(ScooterMarkerLayers.LAST_SEEN_DOTS_SOURCE)?.setGeoJson(MarkerFeatures.json(MarkerFeatures.fadedDots(scene)))
            wrote(ScooterMarkerLayers.LAST_SEEN_DOTS_SOURCE)
            // TalkBack reads the faded scooters too, by their tips' titles.
            accessibility.refresh()
        }
        wantFrames()
    }

    /** Writes the dots, the bays and the clusters, if they changed. */
    private fun writeMarkers(style: Style) {
        if (scene.markersVersion == writtenMarkers) return
        writtenMarkers = scene.markersVersion
        markersWritten += 1
        val features = MarkerFeatures.markers(scene, art)
        markersOnMap = features.size
        write(style, ScooterMarkerLayers.MARKERS_SOURCE, features)
        // The first markers are shown as their light-up starts (release), or drawn as they are if none lights up.
        if (!markersAwaited && features.isNotEmpty()) {
            markersAwaited = true
            if (held == null) whenDrawn { markersShown = true }
        }
        // What TalkBack reads of them, and where, may have changed with them.
        accessibility.refresh()
    }

    private fun write(style: Style, source: String, features: List<MarkerFeature>) {
        addPictures(style, source, features)
        val bands = fadings[source]?.let { fading ->
            val now = SystemClock.uptimeMillis() / 1000.0
            // The first dots of a light-up are held until they are drawn.
            if (source == ScooterMarkerLayers.MARKERS_SOURCE && held == null && fadings.values.none { it.isFading }) {
                late = 0.0
                if (features.any { MarkerBand.of(it, epoch, now - epoch) != null }) hold(now)
            }
            fading.assign(style, features, fadeTime(now))
        }
        // A band's layer draws its markers in the order they are written in.
        val written = if (bands.isNullOrEmpty()) features else features.sortedBy { it.sortKey }
        style.getSourceAs<GeoJsonSource>(source)?.setGeoJson(MarkerFeatures.json(written, bands.orEmpty()))
        wrote(source)
    }

    /** Adds the pictures a source's markers need to the style, and takes out those none needs once there are many. */
    private fun addPictures(style: Style, source: String, features: List<MarkerFeature>) {
        val needed = HashMap<String, Bitmap>()
        val names = HashSet<String>(features.size)
        for (feature in features) {
            names += feature.image
            if (feature.image !in images && feature.image !in needed) needed[feature.image] = feature.picture()
        }
        if (needed.isNotEmpty()) {
            addToStyle(style, needed)
            images += needed.keys
            picturesAdded += needed.size
        }
        used[source] = names
        // Zooming through every scale draws many sizes; the style does not keep them all (MAP-247).
        if (images.size > MOST_IMAGES) {
            val inUse = used.values.flatMapTo(HashSet()) { it }
            val unused = images.filter { it !in inUse }
            for (name in unused) style.removeImage(name)
            images.removeAll(unused.toSet())
            // The light-up's copies with them, once no light-up draws any.
            if (held == null && fadings.values.none { it.isFading }) {
                for (name in grownNames) style.removeImage(name)
                grownNames.clear()
            }
        }
    }

    /**
     * Puts [pictures] in the style a few at a time. MapLibre copies each picture's pixels into a new array on the Java
     * heap before it hands them to the map, and a call's all at once: the dark look coming on over Paris, zoomed out,
     * drew 249 new pictures in one, 36 MB at twice the pixels of a point, and at a phone's 2.625 a heap of 64 MB ran
     * out in it, as two phones' did. Each call's arrays are let go before the next; the source is written after the
     * last, as it was after the one.
     */
    private fun addToStyle(style: Style, pictures: Map<String, Bitmap>) {
        for (batch in batches(pictures.entries, MOST_PICTURE_BYTES) { it.value.byteCount }) {
            style.addImages(HashMap<String, Bitmap>(batch.size * 2).apply { for ((name, bitmap) in batch) put(name, bitmap) })
        }
    }

    private fun addLayers(style: Style) {
        style.addSource(GeoJsonSource(ScooterMarkerLayers.LAST_SEEN_SOURCE))
        style.addSource(GeoJsonSource(ScooterMarkerLayers.LAST_SEEN_BIKES_SOURCE))
        style.addSource(GeoJsonSource(ScooterMarkerLayers.LAST_SEEN_DOTS_SOURCE))
        style.addSource(GeoJsonSource(ScooterMarkerLayers.MARKERS_SOURCE))
        // The names are few and move with their dots: written at once, they are never a frame behind them.
        style.addSource(GeoJsonSource(ScooterMarkerLayers.PILLS_SOURCE, GeoJsonOptions().withSynchronousUpdate(true)))
        // So are the dots easing, at every frame.
        style.addSource(GeoJsonSource(ScooterMarkerLayers.MOVING_SOURCE, GeoJsonOptions().withSynchronousUpdate(true)))
        for (spec in ScooterMarkerLayers.specs) addLayer(style, spec)
        // The faded scooters' dots over the faded groups and bikes, under the scooters.
        for (spec in ScooterMarkerLayers.fadedDots) addLayer(style, spec, below = ScooterMarkerLayers.MARKERS)
        // The cities' totals over the names, and the rider above them all.
        addLayer(style, ScooterMarkerLayers.cities)
        ScooterRider.addLayers(style)
    }

    private fun addLayer(style: Style, spec: SymbolLayerSpec, below: String? = null) {
        val layer = SymbolLayer(spec.id, spec.source)
        spec.filter?.let { layer.setFilter(Expression.raw(it)) }
        val properties = spec.layout.map { (name, value) -> LayoutPropertyValue(name, value(value)) } +
            spec.paint.map { (name, value) -> PaintPropertyValue(name, value(value)) }
        layer.setProperties(*properties.toTypedArray<PropertyValue<*>>())
        // A strength set each frame is shown at once, not eased over the style's 0.3 s.
        layer.iconOpacityTransition = TransitionOptions(0, 0)
        if (below == null) style.addLayer(layer) else style.addLayerBelow(layer, below)
    }

    private fun addLayer(style: Style, spec: CircleLayerSpec, below: String) {
        val layer = CircleLayer(spec.id, spec.source)
        spec.filter?.let { layer.setFilter(Expression.raw(it)) }
        layer.setProperties(*spec.paint.map { (name, value) -> PaintPropertyValue(name, value(value)) }.toTypedArray<PropertyValue<*>>())
        // A breath set each frame is shown at once, not eased over the style's 0.3 s.
        val now = TransitionOptions(0, 0)
        layer.circleRadiusTransition = now
        layer.circleStrokeWidthTransition = now
        layer.circleOpacityTransition = now
        layer.circleStrokeOpacityTransition = now
        style.addLayerBelow(layer, below)
    }

    private fun value(value: Any): Any = when (value) {
        is SymbolLayerSpec.Json -> Expression.raw(value.text)
        is Double -> value.toFloat()
        else -> value
    }

    // Frames

    /**
     * Sets what moves on its own as it is at this moment, and asks for the next frame while anything still moves.
     * A fade's strength is set with the features that carry it, so that none shows whole for a frame first.
     */
    private fun wantFrames() {
        val style = style ?: return
        if (drawFrame(style) && !framesWanted) {
            framesWanted = true
            Choreographer.getInstance().postFrameCallback(frame)
        }
    }

    private fun onFrame() {
        framesWanted = false
        wantFrames()
    }

    /** The faded markers whose new positions are on their way breathe while there are some, on screen, with animations on. */
    private fun breathes(): Boolean = ValueAnimator.areAnimatorsEnabled() && markerMap.isShown && scene.lastSeen.any { it.isUpdating }

    /** A frame of the names, of the fades and of the breath. Returns whether anything still moves. */
    private fun drawFrame(style: Style): Boolean {
        val now = SystemClock.uptimeMillis() / 1000.0
        val slides = writePills(style, now)
        held?.let { if (now - it > MOST_HELD) release() }
        val time = fadeTime(now)
        var fades = false
        for (fading in fadings.values) fades = fading.frame(style, time) || fades
        if (!fades && held == null) late = 0.0
        val breathes = breathes()
        val breath = LastSeenBreath.drawn(at = now, animates = breathes)
        if (breath != breathing) {
            breathing = breath
            style.getLayer(ScooterMarkerLayers.LAST_SEEN_UPDATING)?.setProperties(PaintPropertyValue("icon-opacity", breath.groupStrength))
            style.getLayer(ScooterMarkerLayers.LAST_SEEN_BIKES_UPDATING)?.setProperties(PaintPropertyValue("icon-opacity", breath.dotStrength))
            val dot = ScooterMarkerLayers.fadedDotSize(breath.dotStrength, breath.dotScale)
            style.getLayer(ScooterMarkerLayers.LAST_SEEN_DOTS_UPDATING)
                ?.setProperties(*dot.map { (name, value) -> PaintPropertyValue(name, value) }.toTypedArray<PropertyValue<*>>())
            if (breath.groupScale != groupScale) {
                groupScale = breath.groupScale
                breathePictures(style)
            }
        }
        val moves = moveDots(style, now)
        val clears = writeClearances(style, now)
        return fades || breathes || moves || slides || clears
    }

    /**
     * Draws the breathing groups' and bikes' pictures at the size their breath has reached, those the style does not
     * have at it: each a picture of the same size as the one it had under its name, which MapLibre draws from its next
     * frame without laying anything out again, as the light-up's copies (Fading.grow). MapLibre takes their pixels as
     * it is given them: each is drawn in again in its own bitmap. [pictures], when given, are those the faded groups'
     * and bikes' sources are about to draw; the bitmaps of the others are let go, and the style keeps their pictures
     * until it is rid of those no layer draws (MAP-247).
     */
    private fun breathePictures(style: Style, pictures: Map<String, ScooterMarkerArt.LastSeenKey>? = null) {
        if (pictures != null) {
            val gone = pictureBreaths.keys.filter { it !in pictures }
            for (name in gone) pictureBreaths.remove(name)?.bitmap?.recycle()
            for ((name, key) in pictures) pictureBreaths.getOrPut(name) { PictureBreath(key) }
        }
        if (pictureBreaths.isEmpty()) return
        val drawn = HashMap<String, Bitmap>()
        for ((name, breath) in pictureBreaths) {
            if (breath.scale == groupScale && name in images) continue
            val bitmap = art.lastSeenBreathImage(breath.key, groupScale, into = breath.bitmap)
            breath.bitmap = bitmap
            breath.scale = groupScale
            drawn[name] = bitmap
        }
        if (drawn.isEmpty()) return
        addToStyle(style, drawn)
        images += drawn.keys
        pictureBreathsDrawn += drawn.size
    }

    /**
     * Sets how much shows of each cluster going under the chrome, coming out or fading between, as a feature state
     * its layer reads (ScooterMarkerLayers.CLEAR): MapLibre draws it from its next frame without the source written
     * or anything laid out again, and a cluster new to the source has it before its first frame. A cluster gone from
     * the map is set back to whole, should it come back clear of the chrome. Set, never removed, as handBack's: with
     * removals, a city's total on the Tablet stayed half faded after a pinch out, a removal in the same frame as the
     * fade's last set having left it as it was drawn. Returns whether any still fades.
     */
    private fun writeClearances(style: Style, now: Double): Boolean {
        val fades = scene.settleClearings(now)
        val clusters = scene.clusters()
        if (clusters.isEmpty() && clearances.isEmpty()) return fades
        var source: GeoJsonSource? = null
        fun write(id: String, clearance: Double) {
            val into = source ?: style.getSourceAs<GeoJsonSource>(ScooterMarkerLayers.MARKERS_SOURCE)?.also { source = it } ?: return
            into.setFeatureState(id, clearState(clearance))
            wrote("state:clear")
            if (clearance == 1.0) clearances.remove(id) else clearances[id] = clearance
        }
        val gone = if (clearances.isEmpty()) null else HashSet(clearances.keys)
        for (cluster in clusters) {
            val id = cluster.featureID
            gone?.remove(id)
            val clearance = cluster.clearance(now)
            if (clearance != (clearances[id] ?: 1.0)) write(id, clearance)
        }
        gone?.forEach { write(it, 1.0) }
        return fades
    }

    /**
     * Writes again every clearance written but whole, which writeClearances, writing only those that change, would
     * not: MapLibre's renderer drops a feature state set before it has begun a frame with the scooters' source
     * (RenderOrchestrator.setFeatureState finds no source to keep it on), and a new renderer has none. Counts under the
     * Tablet's status bar, its notice and its locate button showed whole at a launch, until the map moved (app-at).
     */
    private fun writeClearancesAgain() {
        if (clearances.isEmpty()) return
        val source = style?.getSourceAs<GeoJsonSource>(ScooterMarkerLayers.MARKERS_SOURCE) ?: return
        for ((id, clearance) in clearances) source.setFeatureState(id, clearState(clearance))
    }

    private fun clearState(clearance: Double) = JsonObject().apply { addProperty(ScooterMarkerLayers.CLEAR, clearance) }

    /**
     * Writes the names if they changed, and at every frame while one slides to another side or goes with its dot
     * to a new place in a spread, until it gets there (MAP-116). Returns whether one still moves.
     */
    private fun writePills(style: Style, now: Double): Boolean {
        val slides = scene.pillsMove(now)
        if (scene.pillsVersion != writtenPills || slides || pillsSlid) {
            val pills = MarkerFeatures.pills(scene, art, now)
            // A name that has not moved since the last frame is not written again: MapLibre is not asked to place it.
            val places = pills.map { it.offset }
            if (scene.pillsVersion != writtenPills || places != writtenPillPlaces) {
                writtenPills = scene.pillsVersion
                writtenPillPlaces = places
                write(style, ScooterMarkerLayers.PILLS_SOURCE, pills)
            }
        }
        pillsSlid = slides
        return slides
    }

    /**
     * A frame of the dots easing, drawn by the movers' layers from the frame they start to the frame they stop,
     * while the scooters' own leave them unseen: the scooters' source is not written for it, and its tiles are not
     * laid out again. Each write of the movers still has MapLibre place every marker again, which takes longer the
     * more scooters there are: dots ease on a map of [ScooterMarkerScene.MOST_DOTS_EASED] at most. Returns whether
     * any dot still eases.
     */
    private fun moveDots(style: Style, now: Double): Boolean {
        scene.settleMotions(now)
        val features = MarkerFeatures.movers(scene, art, now)
        val json = MarkerFeatures.json(features)
        if (json != writtenMovers) {
            writtenMovers = json
            val ids = features.mapTo(HashSet()) { it.id }
            addPictures(style, ScooterMarkerLayers.MOVING_SOURCE, features)
            handBack(style, ids)
            style.getSourceAs<GeoJsonSource>(ScooterMarkerLayers.MOVING_SOURCE)?.let { source ->
                source.setGeoJson(json)
                wrote(ScooterMarkerLayers.MOVING_SOURCE)
                movers = ids
                if (moversTaking == null) moversTaking = ids else moversQueued = ids
            }
        }
        return features.isNotEmpty()
    }

    /**
     * Leaves to the movers' layers the dots of theirs MapLibre has [taken] in, unseen in the scooters' own from then
     * on, by their feature state, which goes to MapLibre's renderer at once, where the movers' write goes first
     * through two turns of the main thread's loop: set as MapLibre takes the write in, within the same turn as it
     * hands the write to its renderer, so that the renderer has both for the same frame, unless one it was already
     * asked for begins in between. Set once the renderer has the write, the state would come a frame late about
     * every other time, the dot drawn twice. Not those the movers have dropped since.
     */
    private fun handOver(taken: Set<String>) {
        val source = style?.getSourceAs<GeoJsonSource>(ScooterMarkerLayers.MARKERS_SOURCE) ?: return
        for (id in taken) {
            if (id !in movers || !handedOver.add(id)) continue
            source.setFeatureState(id, handed(true))
            wrote("state:moving")
        }
    }

    /**
     * Shows again in the scooters' layers the dots the movers' drop with their next write, before it: their state
     * reaches the renderer before the write, so that a frame may draw one twice, never none. Set, not removed:
     * MapLibre takes a frame's states in all at once, sets before removals, so that a removal would undo a dot handed
     * over again in the same frame.
     */
    private fun handBack(style: Style, ids: Set<String>) {
        if (handedOver.all { it in ids }) return
        val source = style.getSourceAs<GeoJsonSource>(ScooterMarkerLayers.MARKERS_SOURCE) ?: return
        val back = handedOver.filter { it !in ids }
        for (id in back) source.setFeatureState(id, handed(false))
        sourceWrites["state:moving"] = (sourceWrites["state:moving"] ?: 0) + back.size
        handedOver.removeAll(back.toSet())
    }

    private fun handed(over: Boolean) = JsonObject().apply { addProperty(ScooterMarkerLayers.HANDED_OVER, over) }

    /** The fades' clock, in seconds from the epoch. */
    private fun fadeTime(now: Double): Double = (held ?: (now - late)) - epoch

    private fun hold(now: Double) {
        held = now
        holds += 1
        laying.clear()
        seen.clear()
        behind.clear()
        changed = false
        takenIn = false
        overdue = false
        view.addOnTileActionListener(tiles)
    }

    /** The light-up's scooters are laid out, or have been waited for long enough: their fades start. */
    private fun release() {
        val since = held ?: return
        late = SystemClock.uptimeMillis() / 1000.0 - since
        lightUpLate = late
        held = null
        if (markersAwaited) markersShown = true
        view.removeOnTileActionListener(tiles)
        val style = style ?: return
        for (fading in fadings.values) fading.release(style)
    }

    /** Runs an action once MapLibre has begun a frame after it was asked for. */
    private fun whenBegun(action: () -> Unit) {
        main.post {
            queued += false to action
            listen()
        }
    }

    /** Runs an action once MapLibre has drawn, with every tile laid out, a frame begun after it was asked for. */
    private fun whenDrawn(action: () -> Unit) {
        main.post {
            queued += true to action
            listen()
            map.triggerRepaint()
        }
    }

    /** Listens to MapLibre's frames while an action waits for one, and stops once none does. */
    private fun listen() {
        val wanted = queued.isNotEmpty() || begun.isNotEmpty()
        if (wanted == listening) return
        listening = wanted
        if (wanted) {
            view.addOnWillStartRenderingFrameListener(frameStarts)
            view.addOnDidFinishRenderingFrameListener(frameEnds)
        } else {
            view.removeOnWillStartRenderingFrameListener(frameStarts)
            view.removeOnDidFinishRenderingFrameListener(frameEnds)
        }
    }

    /**
     * A source's fading markers: each band's layer, over the source's own layers, which leave its markers to it
     * meanwhile. Once every band's fade is over, the markers are handed back to the source's layers, which kept
     * them in their places all along; the bands' layers, drawing nothing, are taken out once MapLibre has drawn
     * them back.
     */
    private inner class Fading(
        val source: String,
        val layer: String,
        val raised: String?,
        /** The strength of the source's layers, at rest and while bands fade. */
        private val strength: String = ScooterMarkerLayers.STRENGTH,
        private val besideBands: String = ScooterMarkerLayers.STRENGTH_BESIDE_BANDS,
    ) {
        private val bands = MarkerBands(layer, raised)

        /** The bitmaps the grow draws its copies in, free for the next ones, by size, while bands grow. */
        private val spare = HashMap<Pair<Int, Int>, ArrayDeque<Bitmap>>()

        val isFading: Boolean get() = bands.isFading

        /** Puts each marker fading at [time] in its band, adding the bands' layers it needs. */
        fun assign(style: Style, features: List<MarkerFeature>, time: Double): Map<MarkerFeature, Int> {
            val wasFading = bands.isFading
            val (members, added) = bands.assign(features, epoch, time)
            if (members.isEmpty()) return emptyMap()
            // The copies of the pictures the bands grow, before their layers ask for them.
            grow(style, bands.grow(time, members))
            if (!wasFading) beside(style, besideBands, ScooterMarkerLayers.SORT_BESIDE_BANDS)
            for (band in added) {
                addLayer(style, band.spec, below = band.below)
                // MapLibre eases a band from where it starts once it has taken it in there.
                if (band.key.eased != null && held == null) whenBegun { ease(style, band) }
            }
            return members.mapValues { it.value.index }
        }

        /** The light-up's scooters are laid out: MapLibre eases their bands from now. */
        fun release(style: Style) {
            for (band in bands.all.toList()) ease(style, band)
        }

        /** Has MapLibre ease a band to its strength, in one change of its layer. */
        private fun ease(style: Style, band: MarkerBands.Band) {
            if (this@ScooterMarkers.style !== style) return
            val ease = bands.ease(band, fadeTime(SystemClock.uptimeMillis() / 1000.0)) ?: return
            val layer = style.getLayer(band.layer.id) as? SymbolLayer ?: return
            layer.iconOpacityTransition = TransitionOptions(ease.length, ease.delay)
            layer.setProperties(PaintPropertyValue("icon-opacity", ease.opacity))
        }

        /** Sets each band's strength at [time], and hands the markers back once all are over. Returns whether any fades. */
        fun frame(style: Style, time: Double): Boolean {
            if (!bands.isFading) return false
            for (band in bands.frame(time)) style.getLayer(band.layer.id)?.setProperties(PaintPropertyValue("icon-opacity", band.opacity))
            grow(style, bands.grow(time))
            if (!bands.isOver(time)) return true
            // In the same layout, the markers come back to the source's layers and leave the bands'.
            beside(style, strength, ScooterMarkerLayers.SORT)
            for (bitmaps in spare.values) for (bitmap in bitmaps) bitmap.recycle()
            spare.clear()
            val emptied = bands.clear().map { it.layer.id }
            for (id in emptied) (style.getLayer(id) as? SymbolLayer)?.setFilter(Expression.raw(ScooterMarkerLayers.NOTHING))
            whenDrawn { if (this@ScooterMarkers.style === style) for (id in emptied) style.removeLayer(id) }
            return false
        }

        /**
         * Puts the bands' copies of their pictures in the style, grown as far as each band has: each a picture of
         * the same size as the one it had, which MapLibre draws from its next frame without laying anything out
         * again. Those of bands at the same step are drawn once. MapLibre takes their pixels as it is given them:
         * the bitmaps they are drawn in are drawn in again for the next ones. The copies stay in the style once the
         * light-up is over ([grownNames]).
         */
        private fun grow(style: Style, copies: List<MarkerBands.Grown>) {
            if (copies.isEmpty()) return
            val drawn = HashMap<String, Bitmap>(copies.size)
            val steps = HashMap<Pair<String, Int>, Bitmap>()
            val lent = ArrayList<Bitmap>()
            for (copy in copies) {
                drawn[copy.name] = steps.getOrPut(copy.image to copy.growth) {
                    val picture = copy.picture()
                    val scale = MarkerBand.scale(copy.growth)
                    if (scale >= 1.0) {
                        picture
                    } else {
                        val into = spare[picture.width to picture.height]?.removeLastOrNull()
                        if (into == null) grownBitmaps += 1
                        grownDrawn += 1
                        ScooterMarkerArt.grown(picture, scale, into).also { lent += it }
                    }
                }
            }
            addToStyle(style, drawn)
            for (bitmap in lent) spare.getOrPut(bitmap.width to bitmap.height) { ArrayDeque() }.addLast(bitmap)
            picturesGrown += drawn.size
            grownNames += drawn.keys
        }

        /** The strength and the order of the source's own layers. */
        private fun beside(style: Style, strength: String, sort: String) {
            for (id in listOfNotNull(layer, raised)) {
                style.getLayer(id)?.setProperties(
                    PaintPropertyValue("icon-opacity", Expression.raw(strength)),
                    LayoutPropertyValue("symbol-sort-key", Expression.raw(sort)),
                )
            }
        }
    }

    companion object {
        /** The pictures the style keeps before those no layer draws are taken out. */
        private const val MOST_IMAGES = 600

        /** The most bytes of pictures given to the style in one call ([addToStyle]). */
        internal const val MOST_PICTURE_BYTES = 1 shl 20

        /**
         * [items] in order, in batches of at most [most] bytes by their [size]: one larger than that alone in its own.
         */
        internal fun <T> batches(items: Collection<T>, most: Int, size: (T) -> Int): List<List<T>> {
            val batches = ArrayList<List<T>>()
            var batch = ArrayList<T>()
            var bytes = 0L
            for (item in items) {
                val bytesOfItem = size(item)
                if (batch.isNotEmpty() && bytes + bytesOfItem > most) {
                    batches += batch
                    batch = ArrayList()
                    bytes = 0
                }
                batch += item
                bytes += bytesOfItem
            }
            if (batch.isNotEmpty()) batches += batch
            return batches
        }

        /** The longest the light-up waits for its scooters to be drawn, in seconds. */
        internal const val MOST_HELD = 1.5

        /**
         * How long MapLibre's tiles are given to start on new scooters, from a frame begun after it took them in, in
         * ms. An emulator's start on 5,000 within some 55 ms, and have them laid out within 115.
         */
        private const val LAID_OUT = 200L
    }
}
