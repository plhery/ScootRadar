// The markers of ScooterMapView's coordinator, from ios/ScootRadar/Views/ScooterMapView.swift: its annotations,
// reconcile, updateLook, placePills, handleMapTap and the clusters' didSelect.

package com.plhery.scootradar.map

import android.animation.ValueAnimator
import android.os.SystemClock
import com.plhery.scootradar.core.IosMotion
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.MapPoint
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterClusteringPolicy
import com.plhery.scootradar.core.model.ScooterDistance
import com.plhery.scootradar.core.model.ScooterDockStatus
import com.plhery.scootradar.core.model.ScooterDotLook
import com.plhery.scootradar.core.model.ScooterDotState
import com.plhery.scootradar.core.model.ScooterGridClustering
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterLastSeenStatus
import com.plhery.scootradar.core.model.ScooterMapCameraPolicy
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScooterMapProjection
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterPillRequest
import com.plhery.scootradar.core.model.ScooterPillSide
import com.plhery.scootradar.core.model.ScooterSpreadDot
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScreenPoint
import com.plhery.scootradar.core.model.ScreenRect
import com.plhery.scootradar.core.model.briefName
import com.plhery.scootradar.core.model.distance
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat
import com.plhery.scootradar.core.model.unknownBrandName
import com.plhery.scootradar.ui.Announcement
import com.plhery.scootradar.ui.theme.easing
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.ln
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * A scooter on the map, as the coordinator keeps it (ScooterMapAnnotation). The scene sets how its dot looks and
 * where its name sits; the layers draw what they find.
 */
class ScooterMark(scooter: Scooter) {
    var scooter: Scooter = scooter
        private set

    /**
     * Its scooter's id, which a mark keeps for as long as it lives, and its feature's on the map: made once, not each
     * time a step of a zoom reads them, hundreds of times at every frame (app-ax).
     */
    val id: String = scooter.id
    val featureID: String = "v:$id"

    var mapPoint: MapPoint = MapPoint(scooter.coordinate)
        private set

    var look = ScooterDotLook()
    var isStyled = false
    var usesDarkArt = false

    /** From the origin; null without one, and from a move of its own until the next look. */
    var metres: Double? = null

    /** The name beside the dot, and where it sits from the centre of the dot. */
    var pill: ScooterMarkerArt.PillContent? = null
    var pillOrigin = ScreenPoint.zero

    /** The dot is off the map or under the dock, or its name would be cut or lie on another: the name is not shown. */
    var pillIsCovered = false

    /** The dot lighting up, and the name coming in, while they last. */
    var dotFade: MarkerFade? = null
    var pillFade: MarkerFade? = null

    /** The name was shown when the look was last drawn: one that comes eases in. */
    internal var wasPillShown = false

    /** Where the name sat from the dot when the look was last drawn, and its slide from there to a new side (MAP-116). */
    internal var drawnPillOrigin = ScreenPoint.zero
    internal var pillSlide: MarkerEase<ScreenPoint>? = null

    /** The dot easing to its look and its place, which the movers' layers draw meanwhile (MAP-097, MAP-098). */
    var motion: DotMotion? = null
        internal set

    /** The dot's look and place when its look was last drawn. */
    internal var drawnDot: DotDrawing? = null
    internal var drawnOffset = ScreenPoint.zero

    /** Takes the scooter as the server now has it. Returns whether anything changed. */
    fun update(with: Scooter): Boolean {
        if (scooter == with) return false
        val moved = scooter.latitude != with.latitude || scooter.longitude != with.longitude
        scooter = with
        if (moved) {
            mapPoint = MapPoint(with.coordinate)
            metres = null
        }
        return true
    }

    /** The picture of the dot as it is drawn now. */
    val art: ScooterMarkerArt.Key
        get() = ScooterMarkerArt.Key(scooter.providerInfo, look.diameter, look.state, look.showsInitials, usesDarkArt, scooter.isBike)

    /** The name as it is shown now: none while covered. */
    val shownPill: ScooterMarkerArt.PillContent? get() = if (pillIsCovered) null else pill

    /** Where the name is drawn from the dot at [at], as it slides to its new side. */
    fun pillOrigin(at: Double): ScreenPoint = pillSlide?.point(at) ?: pillOrigin

    /** Whether the name moves at [at]: sliding to a new side, or with its dot to a new place in a spread. */
    fun pillMoves(at: Double): Boolean = shownPill != null && (pillSlide?.isOver(at) == false || motion?.moves(at) == true)
}

/**
 * A scooter, or a group of them, where it was last seen while the server collects it again
 * (ScooterLastSeenAnnotation): faded under every other marker. It breathes while new positions of its provider, or
 * of one of the group's, are on their way, and stands still otherwise. A tap where no other marker is meant shows a
 * scooter's tip, whose it is and when it was seen, and TalkBack reads it so; a group is neither tapped nor read.
 */
class LastSeenMark(
    /** "v:" and the scooter's id, or "c:" and the group's. */
    val id: String,
    coordinate: GeoPoint,
    mark: Kind,
    isUpdating: Boolean = false,
) {
    sealed interface Kind {
        /** A scooter, or a bike, which is square as its marker is. */
        data class Single(val provider: ScooterProvider?, val isBike: Boolean = false) : Kind

        /** The number in the ring, and the provider with the most of them, whose colour the ring takes. */
        data class Group(val count: Int, val provider: ScooterProvider?) : Kind

        companion object {
            fun group(of: ScooterCluster): Group = Group(of.count, ScooterMarkerScene.leadingProvider(of.providers))
        }
    }

    var coordinate: GeoPoint = coordinate
        private set
    var mark: Kind = mark
        private set

    /** New positions of its provider, or of one of the group's, are on their way: it breathes. */
    var isUpdating: Boolean = isUpdating
        private set

    fun update(coordinate: GeoPoint, mark: Kind, isUpdating: Boolean = this.isUpdating): Boolean {
        val moved = this.coordinate.latitude != coordinate.latitude || this.coordinate.longitude != coordinate.longitude
        if (!moved && this.mark == mark && this.isUpdating == isUpdating) return false
        if (moved) this.coordinate = coordinate
        this.mark = mark
        this.isUpdating = isUpdating
        return true
    }
}

/**
 * A group of scooters drawn as one disc with its number (ScooterClusterAnnotationView): the server's, city totals
 * among them (ScooterServerClusterAnnotation), or the app's own while zoomed out, in place of MapKit's
 * MKClusterAnnotation, which keeps its scooters.
 */
class ClusterMark(cluster: ScooterCluster, members: List<Scooter>?) {
    var cluster: ScooterCluster = cluster
        private set

    /** The scooters in it, for the app's own; null for the server's. */
    var members: List<Scooter>? = members
        private set

    val id: String get() = cluster.id
    val isServer: Boolean get() = members == null

    /**
     * Its feature on the map, and its view for TalkBack: "g:" and the server's id, or "c:" and the app's own. Made
     * once, not at every frame of a move: a mark keeps its id and its kind for as long as it lives.
     */
    val featureID: String = (if (members == null) "g:" else "c:") + cluster.id

    /** The provider with the most scooters in it lends its colour to the glow. */
    val provider: ScooterProvider? get() = ScooterMarkerScene.leadingProvider(cluster.providers)
    val diameter: Double get() = ScooterMarkerScene.clusterDiameter(cluster.count)

    /** Where totals touch, as neighbouring countries do zoomed out, the larger is drawn over the smaller. */
    val sortKey: Float get() = (500 + log10(cluster.count + 1.0) * 60).toFloat()

    /**
     * Its disc meets the chrome over the map, where its number would be read in part, or in the overview the scooter
     * or bay held on the map, which it would cover: it is hidden, and neither a tap there nor TalkBack opens it
     * (ScooterMarkerScene.clearCounts).
     */
    var isHidden = false
        internal set

    /** Its strength easing from shown to hidden as it goes under the chrome, or back as it comes out. */
    internal var clearing: MarkerEase<Double>? = null

    /** Placed against the chrome before: one that first comes under it is hidden at once, never seen fading. */
    internal var isPlaced = false

    /** How much of it shows at a moment of the uptime clock: 1 clear of the chrome, 0 under it, between as it fades. */
    fun clearance(at: Double): Double {
        val ease = clearing ?: return if (isHidden) 0.0 else 1.0
        return ease.from + (ease.to - ease.from) * ease.progress(at)
    }

    fun update(with: ScooterCluster, members: List<Scooter>?): Boolean {
        if (cluster == with && this.members == members) return false
        cluster = with
        this.members = members
        return true
    }
}

/** Where a cluster that is opened takes the camera. */
sealed interface CameraMove {
    /** A region shown whole, tilted and turned as the map is: setRegionPreservingPerspective. */
    data class Region(val region: MapRegion) : CameraMove

    /**
     * Places fitted in the part of the map left visible, as a route is fitted (MAP-052, MAP-302, MAP-176); at once
     * where it is not [animated], as a route fitted while the map is off the screen is, and with animations off, a
     * cluster's scooters too (MAP-327).
     */
    data class Fit(val coordinates: List<GeoPoint>, val animated: Boolean = true) : CameraMove
}

/** A marker coming up from nothing: from a moment of the uptime clock, in seconds, over a length, along a curve. */
data class MarkerFade(val from: Double, val length: Double, val curve: Curve) {
    enum class Curve {
        /** The dots' light-up, CAMediaTimingFunction(0.22, 1, 0.36, 1). */
        LightUp,

        /** UIView.animate's ease in, ease out. */
        EaseInEaseOut,
        Linear,
    }

    fun isOver(at: Double): Boolean = at >= from + length
}

/** What the markers need of the map: where it shows a place, which way it faces, and whether it is on screen. */
interface MarkerMap {
    val projection: ScooterMapProjection

    /** The way the camera faces, in degrees clockwise from north. */
    val heading: Double

    /** The map is in a window: what changes on it eases in only there. */
    val isShown: Boolean

    /**
     * The map's safe area, in points: the status bar at its top, and the navigation bar, its three buttons or the
     * gesture handle's strip, at its foot, or at a side of a phone held sideways; a cutout's too.
     */
    val safeArea: MapInsets

    /** The top of the map's safe area, in points. */
    val safeTop: Double get() = safeArea.top

    /**
     * The bars that cover the map's foot and sides, in points: the 3-button navigation bar, at the foot or at a side of
     * a phone held sideways, and a pinned taskbar. Not the gesture handle's strip, see-through but for the handle, nor
     * the display's cutout, which the safe area counts along the whole side it is on ([cutouts]).
     */
    val bars: MapInsets

    /** The display's cutouts over the map, a camera's punch hole or notch, in the map's points. */
    val cutouts: List<ScreenRect>

    /** Where the map shows each of the coordinates, in its own points: on MapLibre, asked all at once. */
    fun points(coordinates: List<GeoPoint>): List<ScreenPoint> = coordinates.map(projection::point)
}

/**
 * What the screen around the map tells the markers, as the iPhone's ScooterMapView takes it from its screen.
 * Frames are in the map's points; the chrome's are empty until it is drawn over the map (milestone 4).
 */
data class MarkerParent(
    val origin: GeoPoint? = null,
    val walkRemainingMetres: Double? = null,
    val isWalking: Boolean = false,
    val usesServerClusters: Boolean = false,
    /** The map shows the cities' totals (the response's overview): a layer of their own draws them. */
    val isOverview: Boolean = false,
    val language: ScooterLanguage = ScooterLanguage.En,
    /** The kinds of vehicle the map shows, which the groups are read as counting. */
    val kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters,
    /** The rider's place, while the rider is shown: names keep off it. */
    val userLocation: GeoPoint? = null,
    /** The search bar of the dock's layout, whose touches are not the map's. */
    val interactionExclusionFrame: ScreenRect? = null,
    /** Where the dock begins, in the dock's layout. */
    val bottomChromeTop: Double? = null,
    /** The locate button, the zone legend and the dock: what floats over the bottom of the map. */
    val bottomChromeFrames: List<ScreenRect> = emptyList(),
    /** The panel of a large window. */
    val panelFrame: ScreenRect? = null,
    /** The fold of a partly open foldable. */
    val foldFrame: ScreenRect? = null,
    /** The map's credits in its corner, while they are seen. */
    val creditsFrame: ScreenRect? = null,
)

/**
 * The pin's callout: the searched place's [title], and the top of the pin it points at, in the map's points. A faded
 * scooter's tip takes its place, with a [subtitle] under its title, and goes [below] its dot where there is no room
 * above it.
 */
data class PinCalloutPlace(val title: String, val anchor: ScreenPoint, val subtitle: String? = null, val below: CalloutBelow? = null) {
    /**
     * What TalkBack says as a faded scooter's tip opens, as VoiceOver is told (ScooterMapView.showFadedTip): its
     * title, then the line under it. Nothing of the pin's callout, which MapKit does not announce.
     */
    val announcement: String? get() = subtitle?.let { "$title. $it" }
}

/**
 * What TalkBack is told of the faded scooters' tips, as VoiceOver is (ScooterMapView.showFadedTip): a tip as it opens,
 * that of another scooter as it takes its place, and a tip again should what it says change while it shows; nothing
 * while one shows the same, nor of the pin's callout.
 */
class TipAnnouncer {
    /** The tip showing, and what it was said to say. */
    private var told: Pair<String, String>? = null
    private var count = 0

    /** What to say of the callout showing now, that of the faded scooter [id], or of none: null when nothing is new. */
    fun next(id: String?, callout: PinCalloutPlace?): Announcement? {
        val said = callout?.announcement
        if (id == null || said == null) {
            told = null
            return null
        }
        if (told == id to said) return null
        told = id to said
        count += 1
        return Announcement(said, count)
    }
}

/**
 * The scooters, the bays and the faded markers of the iPhone's map coordinator, without a map of their own: it
 * keeps a mark for each, sizes the dots for their distance and the map's scale, names the nearest of each
 * provider, spreads the scooters that stand on one spot, chooses a side for each name, and works out what a tap
 * means. The layers draw what it keeps; the tests read it as they read the iPhone's annotations.
 */
class ScooterMarkerScene(
    private val art: ScooterMarkerArt,
    /** The controller's selectScooter, as the iPhone's onSelectionChange. */
    private val onSelectionChange: (String?) -> Unit = {},
    /** The controller's selectParking, as onParkingSelectionChange. */
    private val onParkingSelectionChange: (String?) -> Unit = {},
    /** The controller's selectStation: a bike station's card opens or closes. */
    private val onStationSelectionChange: (String?) -> Unit = {},
    /** The app's analytics: an event's name, its provider, and whether its station holds cargo bikes. */
    private val track: (name: String, provider: String?, cargo: Boolean) -> Unit = { _, _, _ -> },
    /** The camera's move to what a cluster holds. */
    private val move: (CameraMove) -> Unit = {},
    /** The uptime clock, in seconds. */
    private val now: () -> Double = { SystemClock.uptimeMillis() / 1000.0 },
    /** Whether the phone draws animations: off with Remove animations, the iPhone's Reduce Motion. */
    private val animates: () -> Boolean = { ValueAnimator.areAnimatorsEnabled() },
) {
    var parent = MarkerParent()
        set(value) {
            // The cities' totals go to their own layer, or back to the other clusters'.
            if (value.isOverview != field.isOverview) markersVersion += 1
            field = value
        }

    /** Dark appearance, and the satellite picture in either appearance. */
    var isDark = false

    /** What MapKit's balloons follow: the appearance alone, and Increase Contrast (ui347). */
    var balloons = ScooterMarkerArt.BalloonLook(isDark = false, highContrast = false)

    private val marksByID = HashMap<String, ScooterMark>()
    private var reconciledScooters: List<Scooter> = emptyList()
    private val serverClustersByID = LinkedHashMap<String, ClusterMark>()
    private var reconciledClusterRevision: Int? = null
    private val parkingByID = LinkedHashMap<String, ScooterParking>()
    private var reconciledParking: List<ScooterParking> = emptyList()
    private val stationsByID = LinkedHashMap<String, ScooterBikeStation>()
    private var reconciledStations: List<ScooterBikeStation> = emptyList()
    private val lastSeenByID = HashMap<String, LastSeenMark>()
    private var reconciledLastSeenRevision: Int? = null

    /** When each app's faded scooters were seen, and whether new positions of theirs are on their way. */
    var lastSeenStatuses: Map<ScooterProvider, ScooterLastSeenStatus> = emptyMap()
        private set

    /** The faded scooter whose tip shows, a tap or TalkBack having chosen it: one at most. */
    var fadedTipID: String? = null
        private set
    private var reconciledScooterRevision: Int? = null

    var appliedSelectionID: String? = null
        private set
    var appliedParkingID: String? = null
        private set

    /** The bike station whose card is open, which is drawn larger and ringed, its name and walk beside it. */
    var appliedStationID: String? = null
        private set

    /** The selected station's walk beside its name, "4 min"; none without an origin. */
    var stationWalk: String? = null
        private set

    /** Zoomed out, the scooters gather into clusters; null until the map has a size. */
    var clusteringEnabled: Boolean? = null
        private set

    /** The app's own clusters, and the scooters in them, which are not drawn on their own. */
    private var clientClusters: List<ClusterMark> = emptyList()
    private var clusteredIDs: Set<String> = emptySet()
    private var clusterInputs: ClusterInputs? = null

    private data class ClusterInputs(val revision: Int?, val zoom: Int?, val heldID: String?)

    private var appliedLook: LookInputs? = null

    /** How many times the look was worked out: a pan at one zoom and bearing adds none (MAP-237). */
    internal var lookPasses = 0

    /** The scooters that carry their name, in the order the names are placed. */
    var namedIDs: List<String> = emptyList()
        private set
    private val pillSides = HashMap<String, ScooterPillSide>()

    /** The dots without a name around each named one, from its centre. */
    private var pillNeighbours = HashMap<String, List<ScreenRect>>()

    /** The nearest scooter of each provider, as of the last look's pass. */
    private var heads: List<ScooterDistance> = emptyList()

    /** The marks of the last look's pass, and the order of their ids: [inOrderOfIDs]. */
    private var orderedMarks: List<ScooterMark> = emptyList()
    private var idOrder = IntArray(0)

    /** The dots light up once, the first time they appear. */
    private var lightUpEnds: Double? = null

    /** The scooters whose dots ease, in the order they started. */
    private val movingIDs = LinkedHashSet<String>()

    /**
     * Bumped when what a layer draws has changed: the dots and the bays, the names, the faded markers. The
     * layers write a source again only then.
     */
    var markersVersion = 0
        private set
    var pillsVersion = 0
        private set
    var lastSeenVersion = 0
        private set

    /** The searched place's pin (SearchedAddressAnnotation): one at most, replaced when the place changes. */
    var destination: MapDestination? = null
        private set

    /** How many times brands were learned while the map shows, as last drawn ([applyBrands]). */
    private var appliedBrands = 0

    /**
     * Brands learned while the map shows, [revision] times (ScooterMapController.brandsRevision): the same scooters,
     * groups, bays and stations have their colour, initials and name from now on, and are drawn again.
     */
    fun applyBrands(revision: Int) {
        if (revision == appliedBrands) return
        appliedBrands = revision
        reconciledLastSeenRevision = null
        markersVersion += 1
        pillsVersion += 1
        lastSeenVersion += 1
    }

    fun applyDestination(destination: MapDestination?) {
        if (destination == this.destination) return
        this.destination = destination
        // MapKit adds a new pin unselected: its callout waits for a tap.
        showsCallout = false
        markersVersion += 1
    }

    /** Whether the pin is selected, as a tap on it selects it in MapKit: its callout shows its title (MAP-270). */
    var showsCallout = false
        private set

    /**
     * The pin's callout while it shows: the place's title, pointing at the top of the pin; else the faded scooter's
     * tip, pointing at the top of its dot.
     */
    fun callout(map: MarkerMap): PinCalloutPlace? {
        if (!showsCallout) return fadedTip(map)
        val place = destination ?: return null
        val pin = destinationFrame(map.projection) ?: return null
        return PinCalloutPlace(place.title, ScreenPoint(pin.midX, pin.minY))
    }

    /**
     * The faded scooter's tip while it shows: "Lime · last seen 14:02", and that it may have moved since, or that new
     * positions are on their way. It has nothing to rent and no walk: the scooter's dot, once it is found again, has.
     * It points at the top of the dot, or from under it at its foot where it would reach above [tipCeiling].
     */
    fun fadedTip(map: MarkerMap): PinCalloutPlace? {
        val mark = fadedTipID?.let { lastSeenByID[it] } ?: return null
        val provider = (mark.mark as? LastSeenMark.Kind.Single)?.provider ?: return null
        val status = lastSeenStatuses[provider] ?: return null
        val point = map.projection.point(mark.coordinate)
        return PinCalloutPlace(
            fadedTitle(provider, status),
            ScreenPoint(point.x, point.y - LAST_SEEN_RADIUS),
            fadedSubtitle(status),
            below = CalloutBelow(ScreenPoint(point.x, point.y + LAST_SEEN_RADIUS), ceiling = tipCeiling(map)),
        )
    }

    /**
     * The top of the room a faded scooter's tip has over its dot: the status bar's foot, or that of the search bar and
     * the notices under it when they are over the top of the map, as on the iPhone (ScooterMapView.placeFadedTip).
     */
    fun tipCeiling(map: MarkerMap): Double {
        val chrome = parent.interactionExclusionFrame?.takeIf { !it.isEmpty && it.midY < map.projection.bounds.midY }
        return max(map.safeTop, chrome?.maxY ?: map.safeTop)
    }

    /** The tip's line under its title: that the scooter may have moved since, or that new positions are on their way. */
    fun fadedSubtitle(status: ScooterLastSeenStatus): String =
        if (status.updating) localized("May have moved · new positions on the way") else localized("May have moved since")

    /** The tip's title, which TalkBack reads of the faded scooter: "Lime · last seen 14:02", or "… Fri 14:02". */
    fun fadedTitle(provider: ScooterProvider, status: ScooterLastSeenStatus): String =
        ScooterDockStatus.seenSentence(status.seenAt) { stringFormat(localized("%1\$@ · last seen %2\$@"), provider.displayName, it) }

    /** The faded scooters TalkBack reads, those of the apps whose last sight is known, by their tips' titles. */
    fun hasFadedDetail(mark: LastSeenMark): Boolean {
        val provider = (mark.mark as? LastSeenMark.Kind.Single)?.provider ?: return false
        return provider in lastSeenStatuses
    }

    /**
     * A faded scooter chosen by TalkBack: its tip shows, and the pin's callout closes, as a tap on it closes the card
     * unless a walk is under way.
     */
    fun showFadedTip(mark: LastSeenMark, map: MarkerMap) {
        if (!hasFadedDetail(mark)) return
        showsCallout = false
        if (!parent.isWalking) clearSelection(map)
        fadedTipID = mark.id
    }

    /** The faded scooter's tip closes, as the map starts moving: it would no longer point at its dot. */
    fun closeFadedTip() {
        fadedTipID = null
    }

    /**
     * The pin selected by TalkBack, as a double tap selects it in VoiceOver. MapKit selects one marker at a time, so
     * the scooter's or bay's card closes, unless a walk is under way.
     */
    fun selectPin(map: MarkerMap) {
        if (destination == null) return
        showsCallout = true
        fadedTipID = null
        if (!parent.isWalking) clearSelection(map)
    }

    /** Where the pin is, from its place: what names keep off, and what TalkBack outlines. */
    fun destinationFrame(projection: ScooterMapProjection): ScreenRect? {
        val place = destination ?: return null
        val point = projection.point(place.point)
        return ScreenRect(point.x - 16, point.y - 44, 32.0, 46.0)
    }

    val marks: Collection<ScooterMark> get() = marksByID.values
    val parking: Collection<ScooterParking> get() = parkingByID.values
    val stations: Collection<ScooterBikeStation> get() = stationsByID.values
    val lastSeen: Collection<LastSeenMark> get() = lastSeenByID.values

    fun mark(id: String): ScooterMark? = marksByID[id]

    /** The server's clusters and city totals, then the app's own clusters. */
    fun clusters(): List<ClusterMark> =
        if (clientClusters.isEmpty()) serverClustersByID.values.toList() else serverClustersByID.values + clientClusters

    /** The scooter walked to stands on its own, outside the clusters (applyWalking). */
    private val heldScooterID: String? get() = if (parent.isWalking) appliedSelectionID else null

    /** Everything the look of the dots depends on. */
    private data class LookInputs(
        val revision: Int?,
        val origin: GeoPoint?,
        val selectedID: String?,
        /** Along the route to the selected scooter, while one is shown. */
        val walkMinutes: Int?,
        val isDark: Boolean,
        val balloons: ScooterMarkerArt.BalloonLook,
        val isStreetLevel: Boolean,
        val usesServerClusters: Boolean,
        val scaleStep: Int,
        val headingStep: Int,
        val language: ScooterLanguage,
        val brands: Int,
    )

    /** The scooters of a revision: a mark kept for each scooter that stays, and a new one for each that comes. */
    fun reconcile(scooters: List<Scooter>, revision: Int): List<ScooterMark> {
        if (revision == reconciledScooterRevision) return emptyList()
        reconciledScooterRevision = revision
        reconciledScooters = scooters
        val incomingIDs = scooters.mapTo(HashSet()) { it.id }
        val removed = marksByID.keys.filter { it !in incomingIDs }
        for (id in removed) marksByID.remove(id)
        movingIDs.removeAll(removed.toSet())
        val additions = mutableListOf<ScooterMark>()
        var changed = removed.isNotEmpty()
        for (scooter in scooters) {
            val mark = marksByID[scooter.id]
            if (mark != null) {
                if (mark.update(with = scooter)) changed = true
            } else {
                val added = ScooterMark(scooter)
                marksByID[scooter.id] = added
                additions += added
            }
        }
        if (changed || additions.isNotEmpty()) {
            markersVersion += 1
            pillsVersion += 1
        }
        return additions
    }

    /** The server's clusters and city totals of a revision: a mark kept for each that stays, drawn again if it changed. */
    fun reconcileClusters(clusters: List<ScooterCluster>, revision: Int) {
        if (revision == reconciledClusterRevision) return
        reconciledClusterRevision = revision
        val incomingIDs = clusters.mapTo(HashSet()) { it.id }
        var changed = serverClustersByID.keys.retainAll(incomingIDs)
        for (cluster in clusters) {
            val mark = serverClustersByID[cluster.id]
            if (mark != null) {
                if (mark.update(with = cluster, members = null)) changed = true
            } else {
                serverClustersByID[cluster.id] = ClusterMark(cluster, members = null)
                changed = true
            }
        }
        if (changed) markersVersion += 1
    }

    /**
     * The app's own clusters, while the map clusters: the web's grid at the map's whole zoom, made again when the
     * scooters, that zoom or the scooter walked to change (MAP-139). The scooter walked to is left out of them.
     */
    fun updateClusters(zoomLevel: Double) {
        val heldID = heldScooterID
        val zoom = if (clusteringEnabled == true && zoomLevel.isFinite()) floor(zoomLevel).toInt() else null
        val inputs = ClusterInputs(reconciledScooterRevision, zoom, heldID)
        if (inputs == clusterInputs) return
        clusterInputs = inputs
        if (zoom == null) {
            if (clientClusters.isEmpty()) return
            clientClusters = emptyList()
            clusteredIDs = emptySet()
            markersVersion += 1
            return
        }
        val gathered = ScooterGridClustering.cluster(reconciledScooters.filter { it.id != heldID }, zoom.toDouble())
        val previous = clientClusters.associateBy { it.id }
        clientClusters = gathered.clusters.map { cluster ->
            val members = gathered.members.getValue(cluster.id)
            previous[cluster.id]?.also { it.update(with = cluster, members = members) } ?: ClusterMark(cluster, members)
        }
        clusteredIDs = gathered.members.values.flatMapTo(HashSet()) { members -> members.map { it.id } }
        // A dot gathered into a cluster has no view to ease, as on the iPhone: it stops where it was going.
        val gatheredMoving = movingIDs.filter { it in clusteredIDs }
        for (id in gatheredMoving) marksByID[id]?.motion = null
        movingIDs.removeAll(gatheredMoving.toSet())
        markersVersion += 1
        pillsVersion += 1
    }

    /** The bays drawn now. A bay that changes is taken off and put back, and selected again if it still is. */
    fun reconcileParking(locations: List<ScooterParking>) {
        if (locations == reconciledParking) return
        reconciledParking = locations
        val incoming = HashMap<String, ScooterParking>()
        for (location in locations) incoming[location.id] = location
        val removed = parkingByID.values.filter { incoming[it.id] != it }
        // A bay that is still selected is selected again once it is back on the map.
        if (removed.any { it.id == appliedParkingID }) appliedParkingID = null
        for (bay in removed) parkingByID.remove(bay.id)
        for (location in locations) {
            if (location.id !in parkingByID) parkingByID[location.id] = location
        }
        markersVersion += 1
    }

    /**
     * The bike stations drawn now (the controller's mapStations: from the close-up zoom, never with scooters alone,
     * and the one walked to). One that changes is drawn again; the selected one stays selected while it is there.
     */
    fun reconcileStations(stations: List<ScooterBikeStation>) {
        if (stations == reconciledStations) return
        reconciledStations = stations
        stationsByID.clear()
        for (station in stations) stationsByID[station.id] = station
        markersVersion += 1
    }

    /**
     * The faded markers, one for each scooter and group, moved or drawn again in place when they change, breathing
     * while [statuses] say new positions of theirs are on their way. The tip of one gone goes with it; that of one
     * still there says what is known now.
     */
    fun reconcileLastSeen(
        scooters: List<Scooter>,
        clusters: List<ScooterCluster>,
        revision: Int,
        statuses: Map<ScooterProvider, ScooterLastSeenStatus> = emptyMap(),
    ) {
        if (revision == reconciledLastSeenRevision && statuses == lastSeenStatuses) return
        reconciledLastSeenRevision = revision
        val previous = lastSeenStatuses
        lastSeenStatuses = statuses
        val updating = statuses.filterValues { it.updating }.keys
        val incoming = HashMap<String, Triple<GeoPoint, LastSeenMark.Kind, Boolean>>(scooters.size + clusters.size)
        for (scooter in scooters) {
            val provider = scooter.providerInfo
            incoming["v:${scooter.id}"] = Triple(scooter.coordinate, LastSeenMark.Kind.Single(provider, scooter.isBike), provider in updating)
        }
        for (cluster in clusters) {
            val breathes = updating.isNotEmpty() && updating.any { it.rawValue in cluster.providers }
            incoming["c:${cluster.id}"] = Triple(cluster.coordinate, LastSeenMark.Kind.group(of = cluster), breathes)
        }
        var changed = lastSeenByID.keys.retainAll(incoming.keys)
        for ((id, entry) in incoming) {
            val mark = lastSeenByID[id]
            if (mark != null) {
                if (mark.update(entry.first, entry.second, entry.third)) changed = true
            } else {
                lastSeenByID[id] = LastSeenMark(id, entry.first, entry.second, entry.third)
                changed = true
            }
        }
        if (fadedTipID?.let { lastSeenByID[it] }?.let(::hasFadedDetail) != true) fadedTipID = null
        // TalkBack reads the faded scooters of the apps whose last sight is known: told again as they change.
        if (changed || statuses.keys != previous.keys) lastSeenVersion += 1
    }

    /** The scooter the controller has selected, which takes its ring. */
    fun applySelection(selectedID: String?, map: MarkerMap) {
        if (selectedID == appliedSelectionID) return
        appliedSelectionID = selectedID
        // MapKit selects the scooter's marker, which deselects the pin; none selected leaves the pin as it is.
        if (selectedID != null && selectedID in marksByID) showsCallout = false
        updateLook(map)
    }

    /** The bay the controller has selected, which takes MapKit's larger balloon. */
    fun applyParkingSelection(selectedID: String?) {
        if (selectedID == appliedParkingID) return
        appliedParkingID = selectedID
        if (selectedID != null && selectedID in parkingByID) showsCallout = false
        markersVersion += 1
    }

    /**
     * The bike station the controller has selected, which takes the larger, ringed sign with its name beside it, and
     * the walk to it there, [walk].
     */
    fun applyStationSelection(selectedID: String?, walk: String? = null) {
        val shownWalk = if (selectedID == null) null else walk
        if (selectedID == appliedStationID && shownWalk == stationWalk) return
        if (selectedID != appliedStationID && selectedID != null && selectedID in stationsByID) showsCallout = false
        appliedStationID = selectedID
        stationWalk = shownWalk
        markersVersion += 1
    }

    /**
     * Zoomed out, without the server's groups, the scooters gather into clusters; at street level each is a dot.
     * Returns whether that changed.
     */
    fun updateClusteringMode(zoomLevel: Double, map: MarkerMap): Boolean {
        val bounds = map.projection.bounds
        if (!(bounds.width > 0)) return false
        val shouldCluster = !parent.usesServerClusters && ScooterClusteringPolicy.shouldCluster(zoomLevel)
        if (shouldCluster == clusteringEnabled) return false
        clusteringEnabled = shouldCluster
        markersVersion += 1
        pillsVersion += 1
        return true
    }

    /**
     * Sizes every dot for its distance and for the scale of the map, names the nearest of each provider and
     * spreads the scooters that stand on one spot. It is called whenever something may have changed and works
     * only when something has.
     */
    fun updateLook(map: MarkerMap) {
        val metresPerPoint = metresPerPoint(map.projection) ?: return
        val heading = heading(map)
        val inputs = LookInputs(
            revision = reconciledScooterRevision,
            origin = parent.origin,
            selectedID = appliedSelectionID,
            walkMinutes = parent.walkRemainingMetres?.let { ScooterMapLook.walkingMinutes(it) },
            isDark = isDark,
            balloons = balloons,
            // Zoomed out, the scooters gather into clusters.
            isStreetLevel = clusteringEnabled == false,
            usesServerClusters = parent.usesServerClusters,
            scaleStep = rounded(ln(metresPerPoint) / SCALE_STEP),
            headingStep = rounded(heading / 3),
            language = parent.language,
            brands = appliedBrands,
        )
        if (inputs == appliedLook) return
        val previous = appliedLook
        appliedLook = inputs
        lookPasses += 1

        val marks = marksByID.values.toList()
        if (previous?.revision != inputs.revision || previous?.origin != inputs.origin) {
            // An answer moves few of a town's scooters: the others are as far as they were.
            val all = previous?.origin != inputs.origin
            for (mark in marks) {
                if (all || mark.metres == null) mark.metres = inputs.origin?.let { mark.scooter.distance(from = it) }
            }
        }
        // The clusters and the faded markers take the dark art, and the balloons, which only the markers' source
        // carries, their rim and the system's blue.
        if (previous?.isDark != inputs.isDark || previous?.balloons != inputs.balloons) markersVersion += 1
        if (previous?.isDark != inputs.isDark) lastSeenVersion += 1

        // A name needs single scooters to stand beside and an origin to be near. The nearest stay the nearest whatever
        // the zoom.
        if (previous?.revision != inputs.revision || previous?.origin != inputs.origin ||
            previous?.isStreetLevel != inputs.isStreetLevel || previous.usesServerClusters != inputs.usesServerClusters
        ) {
            heads = if (inputs.isStreetLevel) {
                ScooterMapLook.heads(
                    among = marks.mapNotNull { mark -> mark.metres?.let { ScooterDistance(mark.id, mark.scooter.provider, it) } },
                    countedInGroups = inputs.usesServerClusters,
                )
            } else {
                emptyList()
            }
        }
        val headIDs = heads.mapTo(HashSet()) { it.id }
        val named = heads.mapTo(mutableListOf()) { it.id }
        val selectedID = inputs.selectedID
        if (inputs.isStreetLevel && selectedID != null && selectedID !in headIDs && marksByID[selectedID] != null) {
            named.add(0, selectedID)
        }
        val namedSet = named.toHashSet()

        // The plane of the screen without its tilt: the scale and the directions are right, which is all that
        // spreading needs.
        val scale = exp(inputs.scaleStep * SCALE_STEP)
        val pointsPerMapPoint = metresPerMapPoint(map.projection.centerCoordinate.latitude) / scale
        val turn = -heading * PI / 180
        val cosine = cos(turn)
        val sine = sin(turn)
        // Each mark's look, in the order of the marks: a step of a zoom works out hundreds at every frame.
        val looks = arrayOfNulls<ScooterDotLook>(marks.size)
        val dots = ArrayList<ScooterSpreadDot>(if (inputs.isStreetLevel) marks.size else 0)
        for ((index, mark) in marks.withIndex()) {
            val id = mark.id
            val state = when {
                id == inputs.selectedID -> ScooterDotState.Selected
                id in headIDs -> ScooterDotState.Head
                else -> ScooterDotState.Plain
            }
            val look = ScooterMapLook.look(metres = mark.metres, state = state, metresPerPoint = scale)
            looks[index] = look
            if (!inputs.isStreetLevel) continue
            val x = mark.mapPoint.x * pointsPerMapPoint
            val y = mark.mapPoint.y * pointsPerMapPoint
            dots += ScooterSpreadDot(
                id = id,
                point = ScreenPoint(x * cosine - y * sine, x * sine + y * cosine),
                footprint = look.footprint,
            )
        }
        val offsets = ScooterMapLook.spread(inOrderOfIDs(marks, dots))

        // Where each dot is drawn, found once: each of the names looks through all of them for those around it.
        val drawnX = DoubleArray(dots.size)
        val drawnY = DoubleArray(dots.size)
        val isNamed = BooleanArray(dots.size)
        for ((index, dot) in dots.withIndex()) {
            val offset = offsets[dot.id] ?: ScreenPoint.zero
            drawnX[index] = dot.point.x + offset.x
            drawnY[index] = dot.point.y + offset.y
            isNamed[index] = dot.id in namedSet
        }
        pillNeighbours = HashMap()
        for (name in dots.indices) {
            if (!isNamed[name]) continue
            val around = mutableListOf<ScreenRect>()
            for (index in dots.indices) {
                if (isNamed[index]) continue
                val x = drawnX[index] - drawnX[name]
                val y = drawnY[index] - drawnY[name]
                if (!(abs(x) < 160 && abs(y) < 60)) continue
                val reach = dots[index].footprint / 2
                ScreenRect(x, y, 0.0, 0.0).insetBy(-reach, -reach)?.let { around += it }
            }
            pillNeighbours[dots[name].id] = around
        }

        val changed = mutableListOf<ScooterMark>()
        // A scooter drawn for the first time has no earlier look to ease from.
        val fresh = HashSet<String>()
        for ((index, mark) in marks.withIndex()) {
            val id = mark.id
            // A look is made without an offset: only a spread dot's takes one.
            val sized = looks[index] ?: continue
            val look = offsets[id]?.let { sized.copy(offset = it) } ?: sized
            if (!mark.isStyled) {
                mark.isStyled = true
                fresh += id
            }
            // The scooter walked to says the time along its route.
            val minutes = (if (id == inputs.selectedID) inputs.walkMinutes else null)
                ?: mark.metres?.let { ScooterMapLook.walkingMinutes(it) }
            val pill = if (id in namedSet) {
                val provider = mark.scooter.providerInfo
                ScooterMarkerArt.PillContent(
                    provider = provider,
                    name = provider?.briefName ?: unknownBrandName(mark.scooter.provider),
                    time = minutes?.let { stringFormat(localized("%lld min"), it.toLong()) },
                    isFilled = id == inputs.selectedID,
                    isDark = inputs.isDark,
                    isBike = mark.scooter.isBike,
                )
            } else {
                null
            }
            if (mark.look == look && mark.usesDarkArt == inputs.isDark && mark.pill == pill) continue
            mark.look = look
            mark.usesDarkArt = inputs.isDark
            mark.pill = pill
            changed += mark
        }
        namedIDs = named
        pillSides.keys.retainAll(namedSet)
        if (changed.isNotEmpty()) markersVersion += 1
        changed += placePills(map)

        // A change of scale is drawn at once; anything else eases in.
        val animated = previous != null && previous.scaleStep == inputs.scaleStep &&
            previous.headingStep == inputs.headingStep && map.isShown && animates()
        val bounds = map.projection.bounds
        for (mark in changed.distinct()) {
            val eased = animated && mark.id !in fresh
            // Only the dots on the map ease, as only theirs have views; the others, and those in the app's own
            // clusters, take their look at once. Where none eases, as at a step of a zoom, none is looked for on
            // the map: MapLibre would be asked where each of them is, at every step (app-ax).
            val moves = eased && mark.id !in clusteredIDs && isNear(dotCentre(mark, map.projection), bounds)
            refreshLook(mark, eased, moves = moves)
        }
    }

    /**
     * The dots in the order of their scooters' ids, which the spread groups them in: the marks are sorted once while
     * they stay the same, so that at a step of a zoom the spread finds its hundreds of dots in order, and its own
     * sort only goes through them once (app-ax). [dots] are the [marks]', in their order, or none.
     */
    private fun inOrderOfIDs(marks: List<ScooterMark>, dots: List<ScooterSpreadDot>): List<ScooterSpreadDot> {
        if (dots.size != marks.size) return dots
        if (marks.size != orderedMarks.size || marks.indices.any { marks[it] !== orderedMarks[it] }) {
            orderedMarks = marks
            idOrder = marks.indices.sortedBy { marks[it].id }.toIntArray()
        }
        return List(dots.size) { dots[idOrder[it]] }
    }

    /**
     * What the iPhone's marker view does when its look is drawn again: the dot eases to its picture, its strength
     * and its place where it [moves], and where [animated] a name that comes eases in and one that moves to another
     * side slides there, from where it is drawn, over [PILL_FADE] in and out. At most [MOST_MOVING] dots ease at
     * once; any more take their look at once, as do all on a map of more than [MOST_DOTS_EASED]. A name that goes,
     * goes at once.
     */
    private fun refreshLook(mark: ScooterMark, animated: Boolean, moves: Boolean = animated) {
        val drawing = DotDrawing(mark.art, mark.look.diameter, mark.look.strength)
        val offset = mark.look.offset
        val drawn = mark.drawnDot
        val motion = mark.motion
        val few = marksByID.size - clusteredIDs.size <= MOST_DOTS_EASED
        if (motion != null) {
            // Easing already, it goes on from where it has got to, or takes the change at once.
            motion.go(drawing, offset, now(), moves)
        } else if (moves && few && drawn != null && movingIDs.size < MOST_MOVING && !isLightingUp(mark) &&
            (DotMotion.shows(drawn, drawing) || offset != mark.drawnOffset)
        ) {
            // The scooters' source takes the dot's new look with the change: the movers' layers draw it meanwhile.
            mark.motion = DotMotion(drawn, mark.drawnOffset).also { it.go(drawing, offset, now(), animated = true) }
            movingIDs += mark.id
        }
        mark.drawnDot = drawing
        mark.drawnOffset = offset

        pillsVersion += 1
        val shown = mark.shownPill != null
        if (!shown) {
            mark.pillFade = null
            mark.pillSlide = null
            mark.wasPillShown = false
            return
        }
        if (!mark.wasPillShown) {
            mark.pillSlide = null
            if (animated) mark.pillFade = MarkerFade(now(), PILL_FADE, MarkerFade.Curve.EaseInEaseOut)
        } else if (mark.pillOrigin != mark.drawnPillOrigin) {
            // From where it is drawn: its new side is already set.
            val time = now()
            val from = mark.pillSlide?.point(time) ?: mark.drawnPillOrigin
            mark.pillSlide = if (animated && few) MarkerEase(from, mark.pillOrigin, PILL_FADE, slide, time) else null
        }
        mark.drawnPillOrigin = mark.pillOrigin
        mark.wasPillShown = true
    }

    /**
     * The names travel with their dots; what changes while the map moves is the side a name is on, when its own
     * gets covered or leaves the screen.
     */
    fun movePills(map: MarkerMap) {
        val animated = animates()
        for (mark in placePills(map)) refreshLook(mark, animated, moves = false)
    }

    /**
     * Whether a dot may still be lighting up: the fades' clock runs behind the scene's by as long as the light-up
     * waited for MapLibre, and a band starts up to a step late.
     */
    private fun isLightingUp(mark: ScooterMark): Boolean =
        mark.dotFade?.isOver(now() - ScooterMarkers.MOST_HELD - MarkerBand.STEP) == false

    /** Whether a name moves at [at], to be drawn again at every frame until it stops. */
    fun pillsMove(at: Double): Boolean = namedIDs.any { id -> marksByID[id]?.pillMoves(at) == true }

    /** The dots easing, drawn by the movers' layers: none of those in the app's own clusters. */
    fun moving(): List<ScooterMark> = movingIDs.mapNotNull { id -> marksByID[id]?.takeIf { id !in clusteredIDs } }

    /**
     * The dots whose eases are over at [at] go back to the scooters' layers, which have had them as they are now
     * since their eases began, unseen: returns them.
     */
    fun settleMotions(at: Double): List<ScooterMark> {
        if (movingIDs.isEmpty()) return emptyList()
        val settled = movingIDs.mapNotNull { marksByID[it] }.filter { it.motion?.isOver(at) != false }
        for (mark in settled) mark.motion = null
        movingIDs.removeAll(settled.mapTo(HashSet()) { it.id })
        return settled
    }

    /** Chooses a side for each name. Returns the scooters whose name moved. */
    private fun placePills(map: MarkerMap): List<ScooterMark> {
        if (namedIDs.isEmpty()) return emptyList()
        val projection = map.projection
        val bounds = projection.bounds
        // A panel covers only as far down as it reaches: below it the names show as anywhere else.
        val chrome = (parent.bottomChromeFrames + listOfNotNull(parent.panelFrame)).filter { !it.isEmpty }.toMutableList()
        // Beside the locate button the map is free down to the dock.
        var visible = visibleRect(map)
        if (chrome.isNotEmpty()) visible = ScreenRect(visible.x, visible.y, visible.width, bounds.maxY - visible.minY)
        // Beside the fold of a partly open foldable the names show on both halves, off the fold and what covers
        // either of them.
        parent.foldFrame?.takeIf { !it.isEmpty && it.intersects(bounds) }?.let { fold ->
            val top = map.safeTop
            visible = ScreenRect(bounds.minX, top, bounds.width, bounds.maxY - top)
            chrome += fold
            parent.interactionExclusionFrame?.takeIf { !it.isEmpty }?.let { chrome += it }
        }

        val requests = mutableListOf<ScooterPillRequest>()
        val neighbours = mutableListOf<ScreenRect>()
        // A name without its dot says nothing: off the screen or under the dock it waits.
        val covered = HashSet<String>()
        for (id in namedIDs) {
            val mark = marksByID[id] ?: continue
            val pill = mark.pill ?: continue
            val point = projection.point(mark.scooter.coordinate)
            val anchor = ScreenPoint(point.x + mark.look.offset.x, point.y + mark.look.offset.y)
            if (!visible.contains(anchor) || chrome.any { it.contains(anchor) }) {
                covered += id
                continue
            }
            requests += ScooterPillRequest(
                id = id,
                anchor = anchor,
                reach = mark.look.footprint / 2,
                width = art.pillWidth(pill),
                height = art.pillHeight,
                preferred = pillSides[id],
            )
            neighbours += pillNeighbours[id].orEmpty().map { it.offsetBy(anchor.x, anchor.y) }
        }

        val obstacles = chrome.toMutableList()
        parent.userLocation?.let { rider ->
            val point = projection.point(rider)
            obstacles += ScreenRect(point.x - 15, point.y - 15, 30.0, 30.0)
        }
        // The pin stands on its place.
        destinationFrame(projection)?.let { obstacles += it }

        val moved = LinkedHashSet<ScooterMark>()
        val placements = ScooterMapLook.placePills(requests, avoiding = obstacles, sparing = neighbours, inside = visible)
        val frames = mutableListOf<Pair<String, ScreenRect>>()
        for ((request, placement) in requests.zip(placements)) {
            pillSides[placement.id] = placement.side
            frames += placement.id to ScreenRect(
                request.anchor.x + placement.origin.x,
                request.anchor.y + placement.origin.y,
                request.width,
                request.height,
            )
            val mark = marksByID[placement.id] ?: continue
            if (mark.pillOrigin == placement.origin) continue
            mark.pillOrigin = placement.origin
            moved += mark
        }
        // Nor does a name that would be cut by the edge of the map or by the dock, or that found no place but on
        // another name. A larger name loses whole letters there: it shows whole or not at all, as the selected
        // scooter's does at every size.
        covered += ScooterMapLook.unreadablePills(
            frames,
            inside = visible,
            under = chrome,
            whole = art.textScale > 1,
            selected = appliedSelectionID,
        )
        for (id in namedIDs) {
            val mark = marksByID[id] ?: continue
            if (mark.pillIsCovered == (id in covered)) continue
            mark.pillIsCovered = !mark.pillIsCovered
            moved += mark
        }
        return moved.toList()
    }

    /**
     * The one moment of motion: the first time scooters appear, they light up from the rider outwards, 1.5 ms a
     * metre, and the names follow once the dots are there. Never again, and not with Remove animations.
     */
    fun lightUp(added: List<ScooterMark>, map: MarkerMap) {
        val time = now()
        // The first scooters may come in more than one go.
        lightUpEnds?.let { if (time > it) return }
        if (added.isEmpty()) return
        if (lightUpEnds == null) lightUpEnds = time + 0.3
        if (parent.origin == null || !animates()) return
        // The distances the delays are counted from.
        updateLook(map)
        for (mark in added) {
            val delay = min(1.2, max(0.0, mark.metres ?: 0.0) * 0.0015)
            mark.dotFade = MarkerFade(time + delay, LIGHT_UP, MarkerFade.Curve.LightUp)
            if (mark.shownPill != null) mark.pillFade = MarkerFade(time + 0.9, NAME_IN, MarkerFade.Curve.Linear)
        }
        markersVersion += 1
        pillsVersion += 1
    }

    // Taps

    /**
     * A tap on the map, at a point of it: the cluster on top under the finger, unless the touch is on a dot itself;
     * else the name or the dot nearest the finger, else the bay under it, else nothing, which closes the card unless a
     * walk is under way. One tap does one thing (MAP-209).
     */
    fun tap(point: ScreenPoint, map: MarkerMap) {
        if (isExcludedFromMapInteraction(point)) return
        // Any tap closes a faded scooter's tip; one where nothing else is meant may open another's, below.
        val tipped = fadedTipID
        fadedTipID = null
        val scooter = scooterMark(at = point, map = map)
        // A cluster under the touch is meant, unless the touch is on a dot itself: it opens and zooms in, and a dot
        // within reach is not chosen as well. On the dot, the dot is chosen and the cluster stays shut.
        val cluster = topCluster(at = point, map = map)
        if (cluster != null && tapMeansCluster(isOnCluster = true, isOnDot = isOnDot(scooter))) {
            // During a walk the card stays open: the map is for looking around.
            if (!parent.isWalking) clearSelection(map)
            open(cluster, map)
            return
        }
        // So is a bike station, drawn above the dots, and a bay, unless the touch is on a dot itself.
        val station = station(at = point, beside = scooter, map = map)
        val bay = if (station == null) bay(at = point, beside = scooter, map = map) else null
        val mark = scooter?.first
        // MapKit selects one marker at a time. The pin, under the clusters and the dots MapKit raises above it, is
        // selected where nothing else is meant; any other tap deselects it, and its callout closes.
        showsCallout = station == null && bay == null && mark == null && destinationFrame(map.projection)?.contains(point) == true
        when {
            station != null -> select(station)
            bay != null -> select(bay)
            mark != null -> select(mark, map)
            else -> {
                // During a walk the card stays open: the map is for looking around.
                if (!parent.isWalking) clearSelection(map)
                // A faded scooter, under every other marker, is meant only where none is: its tip shows, or closes
                // if it was showing.
                if (!showsCallout) fadedTipID = fadedMark(at = point, map = map)?.id?.takeIf { it != tipped }
            }
        }
    }

    /**
     * The faded scooter a touch means, of an app whose last sight is known: the nearest within reach, as for the
     * scooters' dots. The groups are not tapped.
     */
    fun fadedMark(at: ScreenPoint, map: MarkerMap): LastSeenMark? {
        if (lastSeenStatuses.isEmpty()) return null
        val projection = map.projection
        val bounds = projection.bounds
        val dots = mutableListOf<ScooterMapLook.TouchableDot>()
        for (mark in lastSeenByID.values) {
            val provider = (mark.mark as? LastSeenMark.Kind.Single)?.provider ?: continue
            if (provider !in lastSeenStatuses) continue
            val centre = projection.point(mark.coordinate)
            if (!isNear(centre, bounds)) continue
            dots += ScooterMapLook.TouchableDot(mark.id, centre, TAP_REACH)
        }
        return ScooterMapLook.nearestDot(to = at, among = dots)?.let { lastSeenByID[it.id] }
    }

    /**
     * Whether a touch is on the dot of the scooter it means, [scooterMark]'s, and not only within its reach: within
     * half its footprint and 4 points more.
     */
    fun isOnDot(scooter: Pair<ScooterMark, Double>?): Boolean =
        scooter?.let { it.second <= it.first.look.footprint / 2 + 4 } ?: false

    /** A bay under the touch is meant, unless the touch is on the dot of the scooter it means. */
    fun bay(at: ScreenPoint, beside: Pair<ScooterMark, Double>?, map: MarkerMap): ScooterParking? =
        if (isOnDot(beside)) null else parking(at = at, map = map)

    /** A scooter chosen, by a tap or by TalkBack: its card opens and its dot takes the ring, and the pin's callout closes. */
    fun select(mark: ScooterMark, map: MarkerMap) {
        showsCallout = false
        fadedTipID = null
        publishSelection(mark)
        updateLook(map)
    }

    /** A bay chosen: it opens in the dock, and the pin's callout closes. */
    fun select(bay: ScooterParking) {
        showsCallout = false
        fadedTipID = null
        publishParkingSelection(bay)
    }

    /**
     * A bike station under the touch is meant: its plate always, drawn above the dots, the rest of its 44 points
     * unless the touch is on the dot of the scooter it means.
     */
    fun station(at: ScreenPoint, beside: Pair<ScooterMark, Double>?, map: MarkerMap): ScooterBikeStation? {
        val projection = map.projection
        val onDot = isOnDot(beside)
        class Touched(val station: ScooterBikeStation, val onPlate: Boolean, val distance: Double)
        return stationsByID.values.mapNotNull { station ->
            val point = projection.point(station.coordinate)
            val key = stationKey(station)
            val plate = art.stationPlateFrame(key).offsetBy(point.x, point.y)
            val onPlate = plate.contains(at)
            if (!onPlate && (onDot || !art.stationFrame(key).offsetBy(point.x, point.y).contains(at))) return@mapNotNull null
            Touched(station, onPlate, hypot(plate.midX - at.x, plate.midY - at.y))
        }.minWithOrNull(
            // A plate under the finger before another sign's margin; the selected one's, drawn above; then the nearest.
            compareBy<Touched>({ !it.onPlate }, { it.station.id != appliedStationID }, { it.distance }),
        )?.station
    }

    /** A bike station chosen, by a tap or by TalkBack: its card opens, and the pin's callout closes. */
    fun select(station: ScooterBikeStation) {
        showsCallout = false
        fadedTipID = null
        publishStationSelection(station)
    }

    /** The picture a station is drawn with now. */
    fun stationKey(station: ScooterBikeStation): ScooterMarkerArt.StationKey =
        ScooterMarkerArt.StationKey.of(station, isSelected = station.id == appliedStationID, isDark = isDark)

    /** Where a station's sign is on the map: what a touch on it takes, and what TalkBack outlines. */
    fun stationFrame(station: ScooterBikeStation, projection: ScooterMapProjection): ScreenRect {
        val point = projection.point(station.coordinate)
        return art.stationFrame(stationKey(station)).offsetBy(point.x, point.y)
    }

    /**
     * The selected station's name beside its plate, with the walk to it, as a selected scooter's app is named: the
     * station's own name, or its app's for a parking spot of its own. Null for any other station.
     */
    fun stationPill(station: ScooterBikeStation): ScooterMarkerArt.PillContent? {
        if (station.id != appliedStationID) return null
        val name = station.signName.ifEmpty { station.providerName }
        return ScooterMarkerArt.PillContent(station.providerInfo, name, stationWalk, isFilled = false, isDark = isDark, isBike = true)
    }

    /** Where the selected station's name is from the station: 9 points right of its plate, level with it. */
    fun stationPillFrame(station: ScooterBikeStation, pill: ScooterMarkerArt.PillContent): ScreenRect {
        val plate = art.stationPlateFrame(stationKey(station))
        val height = art.pillHeight
        return ScreenRect(plate.maxX + STATION_NAME_GAP, plate.midY - height / 2, art.pillWidth(pill), height)
    }

    /**
     * What covers the map for a cluster's number, in the map's points: the system's bars, the status bar (with a
     * tablet's window handle) above the safe area, and the 3-button navigation bar or a pinned taskbar, at the foot or
     * at a side, not the gesture handle's strip; the display's cutouts, each where it is, not down the side it is on; the search bar and the notices under it, the panel, the
     * fold, the locate button, the zone legend (or its "Zoom in to see the zones") and the dock; and the map's credits.
     * Each frame of the screen's reaches to a side of the map it stands nearer than any count's disc is wide
     * ([reachingSides]), as a tablet's panel 16 in from its side does: no count shows whole in the strip between.
     */
    fun countChrome(map: MarkerMap): List<ScreenRect> {
        val bounds = map.projection.bounds
        val top = map.safeArea.top
        val bars = map.bars
        val chrome = ArrayList<ScreenRect>(parent.bottomChromeFrames.size + map.cutouts.size + 8)
        if (top > bounds.minY) chrome += ScreenRect(bounds.minX, bounds.minY, bounds.width, top - bounds.minY)
        if (bars.bottom > 0) chrome += ScreenRect(bounds.minX, bounds.maxY - bars.bottom, bounds.width, bars.bottom)
        if (bars.left > 0) chrome += ScreenRect(bounds.minX, bounds.minY, bars.left, bounds.height)
        if (bars.right > 0) chrome += ScreenRect(bounds.maxX - bars.right, bounds.minY, bars.right, bounds.height)
        chrome += map.cutouts
        val frames = listOfNotNull(parent.interactionExclusionFrame, parent.panelFrame, parent.foldFrame) +
            parent.bottomChromeFrames + listOfNotNull(parent.creditsFrame)
        for (frame in frames) if (!frame.isEmpty) chrome += frame.reachingSides(bounds)
        return chrome.filter { !it.isEmpty }
    }

    /**
     * What else a count keeps off, in the overview: what is selected, the scooter or the bay walked to, which stays on
     * the map at any zoom: the scooter's dot in the square of its footprint and its name, and the bay's balloon, in the
     * map's points. The cities' totals are drawn over them there (ScooterMarkerLayers.CITIES), where the iPhone draws
     * that dot and its name over every total (zPriority 900, above any total's), and the selected bay too
     * (.defaultSelected, 1000), so a total that would cover them makes way instead. Elsewhere the clusters are drawn
     * under them.
     */
    fun heldFrames(map: MarkerMap): List<ScreenRect> {
        if (!parent.isOverview) return emptyList()
        val projection = map.projection
        val bay = appliedParkingID?.let { parkingByID[it] }?.let { bayFrame(it, projection) }
        val station = appliedStationID?.let { stationsByID[it] }
        val sign = station?.let { stationFrame(it, projection) }
        val signName = station?.let { held ->
            stationPill(held)?.let { pill ->
                val point = projection.point(held.coordinate)
                stationPillFrame(held, pill).offsetBy(point.x, point.y)
            }
        }
        val id = appliedSelectionID
        val mark = id?.let { marksByID[it] }?.takeIf { id !in clusteredIDs && it.look.state == ScooterDotState.Selected }
            ?: return listOfNotNull(bay, sign, signName)
        val centre = dotCentre(mark, projection)
        val side = mark.look.footprint
        val dot = ScreenRect(centre.x - side / 2, centre.y - side / 2, side, side)
        val name = mark.shownPill?.let { ScreenRect(centre.x + mark.pillOrigin.x, centre.y + mark.pillOrigin.y, art.pillWidth(it), art.pillHeight) }
        return listOfNotNull(dot, name, bay, sign, signName)
    }

    /**
     * Keeps every cluster's number whole or unseen: one whose disc meets the chrome ([countChrome]), or in the
     * overview the scooter or bay held on the map ([heldFrames]), fades out over [PILL_FADE], and back in as the map
     * takes it clear, as a name does; at once with animations off, with the map off the screen, and for one not placed
     * before. The city totals of the overview, the server's clusters and the app's own alike; a scooter's dot stays,
     * as under the chrome on the iPhone. Returns whether any was hidden or shown again.
     */
    fun clearCounts(map: MarkerMap): Boolean {
        val clusters = clusters()
        if (clusters.isEmpty()) return false
        val obstacles = countChrome(map) + heldFrames(map)
        val points = map.points(clusters.map { it.cluster.coordinate })
        val time = now()
        val eases = map.isShown && animates()
        var changed = false
        for ((index, cluster) in clusters.withIndex()) {
            val radius = cluster.diameter / 2
            val hides = obstacles.any { discMeets(points[index], radius, it) }
            val wasPlaced = cluster.isPlaced
            cluster.isPlaced = true
            if (hides == cluster.isHidden) continue
            val from = cluster.clearance(time)
            cluster.isHidden = hides
            cluster.clearing = if (wasPlaced && eases) MarkerEase(from, if (hides) 0.0 else 1.0, PILL_FADE, slide, time) else null
            changed = true
        }
        return changed
    }

    /** Ends the clusters' fades that are over. Returns whether any still fades. */
    fun settleClearings(at: Double): Boolean {
        var fades = false
        for (cluster in clusters()) {
            val ease = cluster.clearing ?: continue
            if (ease.isOver(at)) cluster.clearing = null else fades = true
        }
        return fades
    }

    /**
     * The cluster MapKit would select under a point: the one whose 48 pt frame holds it, if no dot's 44 pt square
     * or bay's balloon there is drawn above it. The selected dot and bay are above everything. One hidden
     * ([clearCounts]) is not there to tap.
     */
    fun topCluster(at: ScreenPoint, map: MarkerMap): ClusterMark? {
        val projection = map.projection
        var top: ClusterMark? = null
        var topRank = Float.NEGATIVE_INFINITY
        fun consider(frame: ScreenRect, rank: Float, cluster: ClusterMark?) {
            if (!frame.contains(at) || rank < topRank) return
            topRank = rank
            top = cluster
        }
        for (mark in drawnMarks()) {
            val centre = dotCentre(mark, projection)
            val half = MARKER_SIZE / 2
            val rank = mark.look.zPriority + if (mark.look.state == ScooterDotState.Selected) RAISED else 0f
            consider(ScreenRect(centre.x - half, centre.y - half, MARKER_SIZE, MARKER_SIZE), rank, null)
        }
        for (bay in parkingByID.values) {
            val isSelected = bay.id == appliedParkingID
            consider(bayFrame(bay, projection), if (isSelected) 1000f + RAISED else 500f, null)
        }
        for (station in stationsByID.values) {
            val isSelected = station.id == appliedStationID
            consider(stationFrame(station, projection), if (isSelected) STATION_SELECTED_SORT + RAISED else STATION_SORT, null)
        }
        // Drawn after the dots and the bays, a cluster is above those of the same rank.
        for (cluster in clusters()) {
            if (cluster.isHidden) continue
            val point = projection.point(cluster.cluster.coordinate)
            val half = CLUSTER_SIZE / 2
            consider(ScreenRect(point.x - half, point.y - half, CLUSTER_SIZE, CLUSTER_SIZE), cluster.sortKey, cluster)
        }
        return top
    }

    /**
     * A cluster opens onto what it holds. A group of the server's opens onto its cities, each a total of its own
     * again; a city total or a cluster of the server's two zoom levels closer, or to a city's span; the app's own
     * onto its scooters (MAP-050–052).
     */
    fun open(cluster: ClusterMark, map: MarkerMap) {
        // Selected in MapKit as any marker is, it deselects the pin.
        showsCallout = false
        fadedTipID = null
        track("cluster_select", null, false)
        val members = cluster.members
        if (members != null) {
            move(CameraMove.Fit(members.map { it.coordinate }))
            return
        }
        val projection = map.projection
        val bounds = projection.bounds
        if (!(bounds.width > 0 && bounds.height > 0)) return
        // A city's span is a phone's, as when a city is chosen.
        val city = ScooterMapCameraPolicy.spanScale(across = min(bounds.width, bounds.height))
        val group = cluster.cluster.bounds
        val region = if (group != null) {
            MapRegion(
                center = group.center,
                latitudeDelta = max((group.north - group.south) * 1.6, 0.08 * city),
                longitudeDelta = max(group.longitudeSpan * 1.6, 0.12 * city),
            )
        } else {
            val span = MapZoom.region(of = projection.visibleMapRect)
            val isCity = cluster.cluster.city != null
            MapRegion(
                center = cluster.cluster.coordinate,
                latitudeDelta = if (isCity) 0.08 * city else span.latitudeDelta / 4,
                longitudeDelta = if (isCity) 0.12 * city else span.longitudeDelta / 4,
            )
        }
        move(CameraMove.Region(region))
    }

    private fun isExcludedFromMapInteraction(point: ScreenPoint): Boolean =
        isInside(point, parent.interactionExclusionFrame) || isInside(point, parent.panelFrame)

    private fun isInside(point: ScreenPoint, frame: ScreenRect?): Boolean =
        frame != null && frame.width > 0 && frame.height > 0 && frame.contains(point)

    /**
     * The scooter a touch means, and how far from the centre of its dot the touch is. Dots are small and stand
     * close together, so the first marker under the finger is often the wrong one: the nearest centre wins. A
     * name stands for its dot.
     */
    fun scooterMark(at: ScreenPoint, map: MarkerMap): Pair<ScooterMark, Double>? {
        val projection = map.projection
        val pills = shownPillFrames(projection)
        pills.firstOrNull { it.second.contains(at) }?.let { return it.first to 0.0 }

        val dots = mutableListOf<ScooterMapLook.TouchableDot>()
        val bounds = projection.bounds
        for (mark in drawnMarks()) {
            val centre = dotCentre(mark, projection)
            // MapKit keeps views only for the scooters on the map.
            if (!isNear(centre, bounds)) continue
            dots += ScooterMapLook.TouchableDot(mark.id, centre, max(TAP_REACH, mark.look.footprint / 2 + 6))
        }
        ScooterMapLook.nearestDot(to = at, among = dots)?.let { nearest ->
            marksByID[nearest.id]?.let { return it to nearest.distance }
        }

        // A name is 26 pt high, its target 44; a larger name's is as much taller.
        pills.firstOrNull { it.second.insetBy(-4.0, -9.0)?.contains(at) == true }?.let { return it.first to 0.0 }
        return null
    }

    /** The scooters drawn as dots of their own: all but those in the app's own clusters. */
    fun drawnMarks(): Collection<ScooterMark> =
        if (clusteredIDs.isEmpty()) marksByID.values else marksByID.values.filter { it.id !in clusteredIDs }

    /** Where a dot is drawn on the map: at its scooter, moved by its spread. */
    fun dotCentre(mark: ScooterMark, projection: ScooterMapProjection): ScreenPoint {
        val point = projection.point(mark.scooter.coordinate)
        return ScreenPoint(point.x + mark.look.offset.x, point.y + mark.look.offset.y)
    }

    /** The names shown now, in the order they are placed, with their frames on the map. */
    fun shownPillFrames(projection: ScooterMapProjection): List<Pair<ScooterMark, ScreenRect>> = namedIDs.mapNotNull { id ->
        val mark = marksByID[id] ?: return@mapNotNull null
        val pill = mark.shownPill ?: return@mapNotNull null
        val centre = dotCentre(mark, projection)
        mark to ScreenRect(centre.x + mark.pillOrigin.x, centre.y + mark.pillOrigin.y, art.pillWidth(pill), art.pillHeight)
    }

    /** The bay under a point: its balloon, the selected one first, as it is drawn above the others. */
    fun parking(at: ScreenPoint, map: MarkerMap): ScooterParking? {
        val projection = map.projection
        return parkingByID.values
            .filter { bayFrame(it, projection).contains(at) }
            .maxByOrNull { if (it.id == appliedParkingID) 1 else 0 }
    }

    /** Where a bay's balloon is on the map. */
    fun bayFrame(bay: ScooterParking, projection: ScooterMapProjection): ScreenRect {
        val point = projection.point(bay.coordinate)
        return ScooterMarkerArt.BayShape.of(bay.id == appliedParkingID).frame.offsetBy(point.x, point.y)
    }

    private fun publishSelection(mark: ScooterMark) {
        val id = mark.id
        if (appliedSelectionID == id) return
        appliedSelectionID = id
        onSelectionChange(id)
    }

    private fun publishParkingSelection(bay: ScooterParking) {
        if (appliedParkingID == bay.id) return
        appliedParkingID = bay.id
        markersVersion += 1
        track("parking_select", bay.provider, false)
        onParkingSelectionChange(bay.id)
    }

    private fun publishStationSelection(station: ScooterBikeStation) {
        if (appliedStationID == station.id) return
        appliedStationID = station.id
        stationWalk = null
        markersVersion += 1
        track("station_select", station.provider, station.cargo > 0)
        onStationSelectionChange(station.id)
    }

    /** Closes what is selected, the bay, the station and the scooter, each told once. */
    fun clearSelection(map: MarkerMap) {
        if (appliedParkingID != null) {
            appliedParkingID = null
            markersVersion += 1
            onParkingSelectionChange(null)
        }
        if (appliedStationID != null) {
            appliedStationID = null
            stationWalk = null
            markersVersion += 1
            onStationSelectionChange(null)
        }
        if (appliedSelectionID == null) return
        appliedSelectionID = null
        onSelectionChange(null)
        updateLook(map)
    }

    /**
     * The part of the map between the search bar and the dock; until the chrome is there, between the status bar
     * and the map's bottom edge. Beside a panel it is the whole height: names show below the panel.
     */
    private fun visibleRect(map: MarkerMap): ScreenRect {
        val bounds = map.projection.bounds
        val top = parent.interactionExclusionFrame?.takeIf { !it.isEmpty }?.maxY ?: map.safeTop
        val bottom = parent.bottomChromeTop ?: bounds.maxY
        return ScooterMapCameraPolicy.visibleRectIn(bounds, top = top, bottom = bottom, beside = null)
    }

    companion object {
        /** The dots are sized again when the scale of the map has changed by this much. */
        const val SCALE_STEP = 0.04

        /** Half of the 44 pt a target needs. */
        const val TAP_REACH = 22.0

        /** A faded scooter's dot, from its centre to its top, which its tip points at: 10 pt across. */
        const val LAST_SEEN_RADIUS = ScooterMarkerArt.LAST_SEEN_DIAMETER / 2

        /**
         * One tap does one thing (MAP-209): on a cluster it zooms in, unless it is on a dot itself, which it then
         * chooses. MapKit's selection of the cluster after a tap on the dot, which the iPhone undoes
         * (shouldSuppressClusterSelection), has no counterpart: a cluster opens here only from the app's own tap or
         * from TalkBack's.
         */
        fun tapMeansCluster(isOnCluster: Boolean, isOnDot: Boolean): Boolean = isOnCluster && !isOnDot

        /**
         * The dots' light-up, the names' fade after it, and a name's fade as it comes or its slide to another side,
         * which a count's fade under the chrome and out of it takes too.
         */
        const val LIGHT_UP = 0.62
        const val NAME_IN = 0.52
        const val PILL_FADE = 0.2

        /** UIView.animate's ease in, ease out, which slides a name and fades a count under the chrome. */
        private val slide = IosMotion.easeInOut.easing

        /** The side of the marker of a scooter, MapKit's annotation view: far larger than its dot. */
        const val MARKER_SIZE = 44.0

        /**
         * The most dots that ease at once: the movers' source is written at every frame while they do, which a
         * small phone keeps up with for 300.
         */
        const val MOST_MOVING = 300

        /**
         * The most dots on the map for a look or a name's side to ease. Each frame of an ease writes a source, and
         * MapLibre places every dot again for it: about 15 ms for 500 on Phone_Min, a frame at 60 Hz, and 140 ms for
         * 5,000 (MAP-319). Above it, they change at once.
         */
        const val MOST_DOTS_EASED = 500

        /** The side of a cluster's view, larger than its disc. */
        const val CLUSTER_SIZE = 48.0

        /** What lifts the selected dot or bay above every other marker. */
        private const val RAISED = 10_000f

        /**
         * A bike station's sign is drawn above the dots and their names' heads (720–780), as the website's
         * (zIndexOffset 1100), and the selected one above everything but the selected scooter's ring, at a bay's.
         */
        const val STATION_SORT = 800f
        const val STATION_SELECTED_SORT = 1000f

        /** From a station's plate to its name, as the website's left: calc(100% + 9px). */
        const val STATION_NAME_GAP = 9.0

        /** A cluster's disc grows with the digits of its number. */
        fun clusterDiameter(count: Int): Double = if (count < 100) 36.0 else if (count < 1_000) 40.0 else 44.0

        /**
         * The frame, reaching to each side of the map's [bounds] it stands nearer than the smallest count's disc is
         * wide, 36: a count in the strip between would be cut by the window's edge, never whole. A tablet's panel
         * stands 16 in from its side, the search bar and the dock 10 to 16 in from a phone's. The map's open edges,
         * where no chrome stands, keep the counts the rider pans in.
         */
        fun ScreenRect.reachingSides(bounds: ScreenRect): ScreenRect {
            val narrowest = clusterDiameter(0)
            val left = if (minX - bounds.minX < narrowest) min(minX, bounds.minX) else minX
            val top = if (minY - bounds.minY < narrowest) min(minY, bounds.minY) else minY
            val right = if (bounds.maxX - maxX < narrowest) max(maxX, bounds.maxX) else maxX
            val bottom = if (bounds.maxY - maxY < narrowest) max(maxY, bounds.maxY) else maxY
            return ScreenRect(left, top, right - left, bottom - top)
        }

        /** Whether a disc and a rectangle overlap: more than touch, its edge inside the rectangle by any amount. */
        fun discMeets(centre: ScreenPoint, radius: Double, rect: ScreenRect): Boolean {
            val dx = centre.x - centre.x.coerceIn(rect.minX, rect.maxX)
            val dy = centre.y - centre.y.coerceIn(rect.minY, rect.maxY)
            return dx * dx + dy * dy < radius * radius
        }

        /** Metres across one point in the middle of the map, whatever its tilt. */
        fun metresPerPoint(projection: ScooterMapProjection): Double? {
            val bounds = projection.bounds
            if (!(bounds.width > 0 && bounds.height > 0)) return null
            val left = projection.coordinate(ScreenPoint(bounds.midX - 50, bounds.midY))
            val right = projection.coordinate(ScreenPoint(bounds.midX + 50, bounds.midY))
            val metres = left.distance(to = right)
            if (!(metres.isFinite() && metres > 0)) return null
            return metres / 100
        }

        /** MKMetersPerMapPointAtLatitude. */
        fun metresPerMapPoint(latitude: Double): Double =
            2 * PI * EARTH_RADIUS * cos(latitude * PI / 180) / MapPoint.worldSize

        private const val EARTH_RADIUS = 6_378_137.0

        /** The way the camera faces, or north while there is no number for it. */
        private fun heading(map: MarkerMap): Double = map.heading.takeIf { it.isFinite() } ?: 0.0

        /** Double.rounded(): halves away from zero. */
        private fun rounded(value: Double): Int =
            (if (value >= 0) floor(value + 0.5) else ceil(value - 0.5)).toInt()

        private fun isNear(point: ScreenPoint, bounds: ScreenRect): Boolean =
            point.x >= bounds.minX - MARKER_SIZE && point.x <= bounds.maxX + MARKER_SIZE &&
                point.y >= bounds.minY - MARKER_SIZE && point.y <= bounds.maxY + MARKER_SIZE

        /**
         * The provider with the most scooters, the first of the catalog's order among equals; none when it has
         * none of them.
         */
        fun leadingProvider(counts: Map<String, Int>): ScooterProvider? {
            val leading = ScooterProvider.entries.maxByOrNull { counts[it.rawValue] ?: 0 } ?: return null
            return leading.takeIf { counts[it.rawValue] != null }
        }
    }
}
