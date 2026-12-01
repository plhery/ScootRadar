// The map's annotation views as VoiceOver elements, from ios/ScootRadar/Views/ScooterMapView.swift: what MapKit
// gives the iPhone for every marker, the app gives TalkBack as virtual views over the map (MAP-215, MAP-307).

package com.plhery.scootradar.map

import android.graphics.Rect
import android.os.Bundle
import android.view.View
import android.view.accessibility.AccessibilityEvent
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat.AccessibilityActionCompat
import androidx.customview.widget.ExploreByTouchHelper
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScreenPoint
import com.plhery.scootradar.core.model.ScreenRect
import com.plhery.scootradar.core.model.WalkRoute
import com.plhery.scootradar.core.model.localized
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.roundToLong

/**
 * A marker TalkBack can reach: a scooter's dot, a bay, a bike station, or a cluster or city total, where its view is
 * on the map.
 */
sealed interface MarkerElement {
    /** The marker's feature id, which names it for as long as it is on the map. */
    val key: String

    /** Its view on the map, in points: what TalkBack outlines and what a finger exploring the map finds. */
    val frame: ScreenRect

    /** What TalkBack reads of it, in the app's language at the moment it reads it. */
    val description: MarkerDescription

    /** A scooter, in a square of 44 pt around its dot (MAP-233). */
    class Dot(val mark: ScooterMark, override val frame: ScreenRect) : MarkerElement {
        override val key: String get() = mark.featureID
        override val description: MarkerDescription get() = MarkerDescriptions.of(mark)
    }

    /** A bay, in its balloon. */
    class Bay(val bay: ScooterParking, override val frame: ScreenRect) : MarkerElement {
        override val key: String get() = "p:${bay.id}"
        override val description: MarkerDescription get() = MarkerDescriptions.of(bay)
    }

    /** A bike station, in its sign: "Beryl station · Old Street: 4 bikes to rent". */
    class Station(val station: ScooterBikeStation, override val frame: ScreenRect) : MarkerElement {
        override val key: String get() = "s:${station.id}"
        override val description: MarkerDescription get() = MarkerDescriptions.of(station)
    }

    /** The searched place's pin, read by its title (MAP-222). */
    class Pin(val destination: MapDestination, override val frame: ScreenRect) : MarkerElement {
        override val key: String get() = "a:search"
        override val description: MarkerDescription get() = MarkerDescription(destination.title, value = null, hint = null)
    }

    /**
     * The rider, where MapKit gives VoiceOver its own element for the user's location (MAP-224), in a square of
     * 44 pt around the dot, as a scooter's.
     */
    class Rider(override val frame: ScreenRect) : MarkerElement {
        override val key: String get() = "u:rider"
        override val description: MarkerDescription get() = MarkerDescription(localized("My Location"), value = null, hint = null)
    }

    /** A cluster or a city total, in its view of 48 pt, of the [kinds] of vehicle the map shows. */
    class Cluster(
        val cluster: ClusterMark,
        override val frame: ScreenRect,
        val kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters,
    ) : MarkerElement {
        override val key: String get() = cluster.featureID
        override val description: MarkerDescription get() = MarkerDescriptions.of(cluster.cluster, kinds)
    }

    /**
     * A faded scooter, in a square of 44 pt around its dot, read as its tip's title, "Lime · last seen 14:02", then
     * that it may have moved since: a double tap shows the tip, as a tap does.
     */
    class Faded(val mark: LastSeenMark, override val frame: ScreenRect, private val scene: ScooterMarkerScene) : MarkerElement {
        override val key: String get() = "f:${mark.id}"
        override val description: MarkerDescription
            get() {
                val provider = (mark.mark as? LastSeenMark.Kind.Single)?.provider
                val status = provider?.let { scene.lastSeenStatuses[it] } ?: return MarkerDescription("", value = null, hint = null)
                return MarkerDescription(scene.fadedTitle(provider, status), value = scene.fadedSubtitle(status), hint = null)
            }
    }
}

object MarkerElements {
    /**
     * The markers on the map that TalkBack reads, top to bottom, then left to right (MAP-228, MAP-306). The
     * names speak through their dots. Of the faded markers of scooters last seen, the scooters of an app whose last
     * sight is known are read, as a tap shows their tips; the groups are not (MAP-223), nor a count hidden under the
     * chrome or off the scooter or bay held in the overview, which a tap does not open either
     * (ScooterMarkerScene.clearCounts).
     */
    fun of(scene: ScooterMarkerScene, map: MarkerMap): List<MarkerElement> {
        if (!map.isShown) return emptyList()
        val projection = map.projection
        val bounds = projection.bounds
        val elements = mutableListOf<MarkerElement>()
        for (mark in scene.drawnMarks()) {
            val centre = scene.dotCentre(mark, projection)
            elements += MarkerElement.Dot(mark, square(centre, ScooterMarkerScene.MARKER_SIZE))
        }
        for (bay in scene.parking) elements += MarkerElement.Bay(bay, scene.bayFrame(bay, projection))
        for (station in scene.stations) elements += MarkerElement.Station(station, scene.stationFrame(station, projection))
        for (mark in scene.lastSeen) {
            if (!scene.hasFadedDetail(mark)) continue
            elements += MarkerElement.Faded(mark, square(projection.point(mark.coordinate), ScooterMarkerScene.MARKER_SIZE), scene)
        }
        for (cluster in scene.clusters()) {
            if (cluster.isHidden) continue
            elements += MarkerElement.Cluster(
                cluster,
                square(projection.point(cluster.cluster.coordinate), ScooterMarkerScene.CLUSTER_SIZE),
                scene.parent.kinds,
            )
        }
        val destination = scene.destination
        val pin = scene.destinationFrame(projection)
        if (destination != null && pin != null) elements += MarkerElement.Pin(destination, pin)
        scene.parent.userLocation?.let { elements += MarkerElement.Rider(square(projection.point(it), ScooterMarkerScene.MARKER_SIZE)) }
        // Views whose tops are a fraction of a point apart are on one line.
        return elements
            .filter { it.frame.intersection(bounds) != null }
            .sortedWith(compareBy<MarkerElement>({ it.frame.minY.roundToLong() }, { it.frame.minX }, { it.key }))
    }

    /** The trait VoiceOver reads of a scooter, or of a bike station, while it is selected (setSelected). */
    fun isSelected(element: MarkerElement, scene: ScooterMarkerScene): Boolean =
        element is MarkerElement.Dot && element.mark.id == scene.appliedSelectionID ||
            element is MarkerElement.Station && element.station.id == scene.appliedStationID

    /**
     * The marker a finger exploring the map is on: the one a tap there would take, the cluster on top of the
     * others unless the finger is on a dot itself (MAP-209), else the dot or the bay meant; else, among the views
     * under it, the one whose middle is nearest. A count hidden (ScooterMarkerScene.clearCounts) is not among them,
     * so it is never found.
     */
    fun at(point: ScreenPoint, among: List<MarkerElement>, scene: ScooterMarkerScene, map: MarkerMap): MarkerElement? {
        val scooter = scene.scooterMark(at = point, map = map)
        val cluster = scene.topCluster(at = point, map = map)
        val station = scene.station(at = point, beside = scooter, map = map)
        val bay = scene.bay(at = point, beside = scooter, map = map)
        val key = when {
            cluster != null && ScooterMarkerScene.tapMeansCluster(isOnCluster = true, isOnDot = scene.isOnDot(scooter)) ->
                cluster.featureID
            station != null -> "s:${station.id}"
            bay != null -> "p:${bay.id}"
            scooter != null -> scooter.first.featureID
            else -> scene.fadedMark(at = point, map = map)?.let { "f:${it.id}" }
        }
        return among.firstOrNull { it.key == key }
            ?: among.filter { it.frame.contains(point) }.minByOrNull { hypot(it.frame.midX - point.x, it.frame.midY - point.y) }
    }

    /**
     * A double tap: what MapKit's selection of the marker does, the scooter's, the bay's or the station's card, or the
     * cluster opened.
     */
    fun activate(element: MarkerElement, scene: ScooterMarkerScene, map: MarkerMap) {
        when (element) {
            is MarkerElement.Dot -> scene.select(element.mark, map)
            is MarkerElement.Bay -> scene.select(element.bay)
            is MarkerElement.Station -> scene.select(element.station)
            is MarkerElement.Cluster -> scene.open(element.cluster, map)
            // Selected, its callout shows the title (MAP-270).
            is MarkerElement.Pin -> scene.selectPin(map)
            is MarkerElement.Faded -> scene.showFadedTip(element.mark, map)
            is MarkerElement.Rider -> Unit
        }
    }

    private fun square(centre: ScreenPoint, side: Double) = ScreenRect(centre.x - side / 2, centre.y - side / 2, side, side)
}

/**
 * TalkBack's view of the markers: one virtual view for each scooter, bay, cluster, city total and faded scooter on the map, with
 * what VoiceOver reads of it. The markers call [refresh] when the map comes to rest, when they change and when a count
 * is hidden or shown again (ScooterMarkerScene.clearCounts), and the views are listed again where they are then; what
 * a view reads, and whether it is selected, is read as TalkBack asks for it.
 */
class ScooterMarkerAccessibility(
    host: View,
    private val scene: ScooterMarkerScene,
    private val map: MarkerMap,
    /** Pixels in a point. */
    private val ratio: Float,
    /**
     * TalkBack's focus is on a marker the map no longer has: TalkBack moves it on by itself, which the rider did not
     * ask for (MainActivity's half-hour pause).
     */
    private val focusOnAGoneMarker: () -> Unit = {},
    /** Draws what a double tap changed. */
    private val changed: () -> Unit,
) : ExploreByTouchHelper(host) {
    /** The number of each marker's virtual view, kept while the marker is listed so that TalkBack's focus stays on it. */
    private var ids = HashMap<String, Int>()
    private var nextID = 0

    /** The markers as last listed, by the numbers of their views, and whether they are listed as they are now. */
    private var listed = HashMap<Int, MarkerElement>()
    private var elements: List<MarkerElement> = emptyList()
    private var isCurrent = false

    /**
     * A sheet or the open search over the map, in either layout: TalkBack hears none of the markers, as VoiceOver hears
     * nothing under a sheet, nor under the search since 4 November (ScooterMapScreen.swift:96-97).
     */
    var covered = false
        set(value) {
            if (field == value) return
            field = value
            refresh()
        }

    /** The markers have moved or changed: TalkBack is told, and they are listed again when it asks. */
    fun refresh() {
        isCurrent = false
        invalidateRoot()
    }

    /** The numbers of the virtual views, in TalkBack's order: for the tests. */
    internal fun virtualViews(): List<Int> = mutableListOf<Int>().also { getVisibleVirtualViews(it) }

    /** The number of the virtual view at a point of the map, in pixels: for the tests. */
    internal fun virtualViewAt(x: Float, y: Float): Int = getVirtualViewAt(x, y)

    private fun current(): List<MarkerElement> {
        if (isCurrent) return elements
        val elements = MarkerElements.of(scene, map)
        val renamed = renamed(elements)
        val numbers = HashMap<String, Int>(elements.size)
        val byNumber = HashMap<Int, MarkerElement>(elements.size)
        for (element in elements) {
            val id = ids[element.key] ?: renamed[element.key] ?: nextID++
            numbers[element.key] = id
            byNumber[id] = element
        }
        // A refresh, data past its time or Bird's new names took away the marker TalkBack's focus is on. TalkBack
        // finds it gone as it reads it again, which lists the markers anew, and then moves its focus by itself, to the
        // search bar or another marker: TalkBack 16.2 on 13 Nov 2026, its focus on a group of 2 gone as the data
        // expired offline, put it on the search bar 0.6 s later.
        val focused = accessibilityFocusedVirtualViewId
        if (focused != INVALID_ID && focused in listed && focused !in byNumber) focusOnAGoneMarker()
        ids = numbers
        listed = byNumber
        this.elements = elements
        isCurrent = true
        return elements
    }

    /**
     * The views of scooters gone from the list that scooters come in their place keep: of the same provider, within
     * [RENAMED_WITHIN] metres, the nearest first. Bird's feed names its scooters anew at every refresh (two Birds at
     * Zürich HB on 1 Nov 2026 came under new ids 15 minutes later, a metre or less from where they were), and TalkBack's
     * focus on a view gone moves by itself to another and reads it (app-ai's F3).
     */
    private fun renamed(elements: List<MarkerElement>): Map<String, Int> {
        val come = elements.filterIsInstance<MarkerElement.Dot>().filter { it.key !in ids }
        if (come.isEmpty()) return emptyMap()
        val keys = elements.mapTo(HashSet()) { it.key }
        val gone = listed.mapNotNull { (id, element) -> (element as? MarkerElement.Dot)?.takeIf { it.key !in keys }?.let { id to it.mark.scooter } }
        val pairs = mutableListOf<Triple<String, Int, Double>>()
        for (dot in come) {
            val scooter = dot.mark.scooter
            for ((id, before) in gone) {
                // Two ten-thousandths of a degree of latitude are 22 m: most are ruled out before the distance is
                // measured.
                if (before.provider != scooter.provider || abs(before.latitude - scooter.latitude) > 0.0002) continue
                val metres = before.distance(from = scooter.coordinate)
                if (metres <= RENAMED_WITHIN) pairs += Triple(dot.key, id, metres)
            }
        }
        val kept = HashMap<String, Int>()
        val taken = HashSet<Int>()
        for ((key, id) in pairs.sortedBy { it.third }) {
            if (key in kept || id in taken) continue
            kept[key] = id
            taken += id
        }
        return kept
    }

    // A finger exploring the map finds what is in front, as VoiceOver's does: on the chrome, the chrome's own elements,
    // which Compose finds after the map has had the finger, and never a marker under them; with a sheet or the search
    // open, none at all.
    override fun getVirtualViewAt(x: Float, y: Float): Int {
        val point = ScreenPoint(x / ratio.toDouble(), y / ratio.toDouble())
        if (covered || scene.parent.isUnderChrome(point)) return INVALID_ID
        val element = MarkerElements.at(point, current(), scene, map)
        return element?.let { ids[it.key] } ?: INVALID_ID
    }

    override fun getVisibleVirtualViews(virtualViewIds: MutableList<Int>) {
        if (covered) return
        for (element in current()) virtualViewIds += ids.getValue(element.key)
    }

    // MapLibre's MapView reads its own English description, "Showing a Map created with MapLibre…", and offers a
    // click and a long press that do nothing: VoiceOver has no element for the map itself, only for its markers.
    override fun onPopulateNodeForHost(node: AccessibilityNodeInfoCompat) {
        node.contentDescription = null
        node.isClickable = false
        node.isLongClickable = false
        node.isFocusable = false
        node.removeAction(AccessibilityActionCompat.ACTION_CLICK)
        node.removeAction(AccessibilityActionCompat.ACTION_LONG_CLICK)
        node.removeAction(AccessibilityActionCompat.ACTION_FOCUS)
    }

    // Nor as it takes the keyboard's focus, when a place is chosen and the search's field goes: TalkBack reads the
    // description its event carries.
    override fun onInitializeAccessibilityEvent(host: View, event: AccessibilityEvent) {
        super.onInitializeAccessibilityEvent(host, event)
        event.contentDescription = null
    }

    private fun visibleElement(id: Int): MarkerElement? {
        if (covered) return null
        current()
        return listed[id]
    }

    // ExploreByTouchHelper makes the bounds on the screen, and whether the view is visible, from those in the map.
    @Suppress("DEPRECATION")
    override fun onPopulateNodeForVirtualView(virtualViewId: Int, node: AccessibilityNodeInfoCompat) {
        val element = visibleElement(virtualViewId)
        if (element == null) {
            // A marker gone since TalkBack last asked: a view with nothing to read, nowhere.
            node.contentDescription = ""
            node.setBoundsInParent(Rect())
            return
        }
        val description = element.description
        // TalkBack has no value of its own; read after the label, it keeps VoiceOver's order (MAP-217).
        node.contentDescription = listOfNotNull(description.label, description.value).joinToString(", ")
        node.setBoundsInParent(pixels(element.frame))
        // The pin and the rider have their labels only, as MapKit gives VoiceOver. The pin is selected by a double
        // tap all the same, which TalkBack sends only to a node that offers a click.
        if (element is MarkerElement.Rider) return
        if (element is MarkerElement.Pin || element is MarkerElement.Faded) {
            node.isClickable = true
            node.addAction(AccessibilityActionCompat.ACTION_CLICK)
            return
        }
        node.className = BUTTON
        node.isSelected = MarkerElements.isSelected(element, scene)
        node.isClickable = true
        // TalkBack reads the hint as "double-tap to …" (MAP-218, UI-327).
        node.addAction(AccessibilityActionCompat(AccessibilityNodeInfoCompat.ACTION_CLICK, description.hint))
    }

    override fun onPerformActionForVirtualView(virtualViewId: Int, action: Int, arguments: Bundle?): Boolean {
        if (action != AccessibilityNodeInfoCompat.ACTION_CLICK) return false
        val element = visibleElement(virtualViewId) ?: return false
        MarkerElements.activate(element, scene, map)
        changed()
        sendEventForVirtualView(virtualViewId, AccessibilityEvent.TYPE_VIEW_CLICKED)
        return true
    }

    /** The search bar, a large window's panel, or the locate button, the legend and the dock over [point]. */
    private fun MarkerParent.isUnderChrome(point: ScreenPoint): Boolean =
        (listOfNotNull(interactionExclusionFrame, panelFrame) + bottomChromeFrames).any { !it.isEmpty && it.contains(point) }

    private fun pixels(frame: ScreenRect): Rect = Rect(
        (frame.minX * ratio).roundToInt(),
        (frame.minY * ratio).roundToInt(),
        (frame.maxX * ratio).roundToInt(),
        (frame.maxY * ratio).roundToInt(),
    )

    private companion object {
        const val BUTTON = "android.widget.Button"

        /**
         * How far a scooter named anew may be from where it was, in metres: as far as a walk follows one to its new
         * name, with the card it holds (review-lead-1nov K5).
         */
        const val RENAMED_WITHIN = WalkRoute.rebindDistance
    }
}
