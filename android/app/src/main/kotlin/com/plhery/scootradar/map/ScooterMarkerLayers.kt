// The annotation views of ios/ScootRadar/Views/ScooterMapView.swift (ScooterAnnotationView, ScooterLastSeenView,
// the bays' MKMarkerAnnotationView) as MapLibre's symbol layers.

package com.plhery.scootradar.map

import android.graphics.Bitmap
import androidx.compose.animation.core.CubicBezierEasing
import com.plhery.scootradar.core.model.GeoBounds
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterDotState
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScreenPoint
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.roundToLong

/**
 * What a layer draws of a marker: a picture at a coordinate, moved on screen by an offset in points, drawn above
 * those with a lower sort key, at a strength and a scale, maybe coming up from nothing.
 */
class MarkerFeature(
    val id: String,
    val coordinate: GeoPoint,
    /** The picture's name in the style, and how to draw it the first time it is needed. */
    val image: String,
    val picture: () -> Bitmap,
    val offset: ScreenPoint = ScreenPoint.zero,
    val sortKey: Float = 0f,
    val opacity: Double = 1.0,
    val fade: MarkerFade? = null,
    /** In the layer above the others: a selected scooter or bay, which no neighbour may cover. */
    val isRaised: Boolean = false,
    /** The picture's scale: other than 1 only for a dot easing, in the movers' layers. */
    val size: Double = 1.0,
    /** In the cities' layer, over the selected scooter and the names: a city's total, in the overview. */
    val isOver: Boolean = false,
    /** A faded group or bike whose new positions are on their way: its own layer breathes. */
    val isUpdating: Boolean = false,
)

/**
 * A faded scooter's dot, which a circle layer draws rather than a picture: it grows and shrinks as it breathes, and a
 * circle's size is painted at each frame where a picture's would be laid out again. In its provider's [color] inside a
 * ring of the [ground]'s, colours as ARGB.
 */
class FadedDotFeature(val id: String, val coordinate: GeoPoint, val color: Long, val ground: Long, val isUpdating: Boolean)

/** What each layer draws, from the scene's marks: the iPhone's annotation views, drawn by MapLibre. */
object MarkerFeatures {
    /** The dots, the bays and the clusters. */
    fun markers(scene: ScooterMarkerScene, art: ScooterMarkerArt): List<MarkerFeature> {
        val clusters = scene.clusters()
        val features = ArrayList<MarkerFeature>(scene.marks.size + scene.parking.size + clusters.size)
        for (mark in scene.drawnMarks()) features += dot(mark, art)
        for (bay in scene.parking) {
            val isSelected = bay.id == scene.appliedParkingID
            // A provider's colour is the same with Increase Contrast: one picture serves both.
            val look = if (bay.providerInfo == null) scene.balloons else scene.balloons.copy(highContrast = false)
            val key = ScooterMarkerArt.BayKey(bay.providerInfo, isSelected, look)
            features += MarkerFeature(
                id = "p:${bay.id}",
                coordinate = bay.coordinate,
                image = key.id,
                picture = { art.bayImage(key) },
                // MKAnnotationViewZPriority's defaultUnselected and defaultSelected.
                sortKey = if (isSelected) 1000f else 500f,
                isRaised = isSelected,
            )
        }
        for (station in scene.stations) features += station(station, scene, art)
        for (cluster in clusters) features += cluster(cluster, scene.isDark, art, over = scene.parent.isOverview)
        scene.destination?.let { place ->
            val look = scene.balloons
            features += MarkerFeature(
                id = "a:${place.point.latitude}:${place.point.longitude}",
                coordinate = place.point,
                image = "address/${look.part}",
                picture = { art.addressImage(look) },
                // MKAnnotationViewZPriority's defaultUnselected (MAP-124, MAP-125).
                sortKey = 500f,
            )
        }
        return features
    }

    /**
     * A bike station's sign, its foot on the station, above the dots; the selected one raised with its name and the
     * walk to it beside its plate, as the website's sign (createStationIcon).
     */
    fun station(station: ScooterBikeStation, scene: ScooterMarkerScene, art: ScooterMarkerArt): List<MarkerFeature> {
        val key = scene.stationKey(station)
        val sign = MarkerFeature(
            id = "s:${station.id}",
            coordinate = station.coordinate,
            image = key.id,
            picture = { art.stationImage(key) },
            offset = art.stationOffset(key),
            sortKey = if (key.isSelected) ScooterMarkerScene.STATION_SELECTED_SORT else ScooterMarkerScene.STATION_SORT,
            isRaised = key.isSelected,
        )
        val pill = scene.stationPill(station) ?: return listOf(sign)
        val frame = scene.stationPillFrame(station, pill)
        return listOf(
            sign,
            MarkerFeature(
                id = "sn:${station.id}",
                coordinate = station.coordinate,
                image = pill.id,
                picture = { art.pillImage(pill) },
                offset = ScreenPoint(frame.midX, frame.midY),
                sortKey = ScooterMarkerScene.STATION_SELECTED_SORT,
                isRaised = true,
            ),
        )
    }

    /**
     * A cluster's disc, glowing in its leading provider's colour, with its number written in it; [over] the rider
     * while the map shows the cities' totals.
     */
    fun cluster(cluster: ClusterMark, isDark: Boolean, art: ScooterMarkerArt, over: Boolean = false): MarkerFeature {
        val key = ScooterMarkerArt.ClusterKey(cluster.provider, cluster.diameter, isDark, "${cluster.cluster.count}")
        return MarkerFeature(
            id = cluster.featureID,
            coordinate = cluster.cluster.coordinate,
            image = key.id,
            picture = { art.clusterImage(key) },
            sortKey = cluster.sortKey,
            isOver = over,
        )
    }

    /** The dot of a scooter, with its ring and its glow, where its spread puts it. */
    fun dot(mark: ScooterMark, art: ScooterMarkerArt): MarkerFeature {
        val key = mark.art
        return MarkerFeature(
            id = mark.featureID,
            coordinate = mark.scooter.coordinate,
            image = art.id(key),
            picture = { art.image(key) },
            offset = mark.look.offset,
            sortKey = mark.look.zPriority,
            opacity = mark.look.strength,
            // A dot easing is the movers' to draw: no band draws it meanwhile.
            fade = if (mark.motion != null) null else mark.dotFade,
            isRaised = mark.look.state == ScooterDotState.Selected,
        )
    }

    /** The dots easing, as they are drawn at [at], for the movers' layers. */
    fun movers(scene: ScooterMarkerScene, art: ScooterMarkerArt, at: Double): List<MarkerFeature> =
        scene.moving().map { mover(it, art, at) }

    /** A dot as its motion draws it at [at], or as it is once its motion is over. */
    fun mover(mark: ScooterMark, art: ScooterMarkerArt, at: Double): MarkerFeature {
        val motion = mark.motion
        val drawing = motion?.drawing(at) ?: DotDrawing(mark.art, mark.look.diameter, mark.look.strength)
        val key = drawing.art
        return MarkerFeature(
            id = mark.featureID,
            coordinate = mark.scooter.coordinate,
            image = art.id(key),
            picture = { art.image(key) },
            offset = motion?.offset(at) ?: mark.look.offset,
            sortKey = mark.look.zPriority,
            opacity = drawing.strength,
            isRaised = mark.look.state == ScooterDotState.Selected,
            size = drawing.size,
        )
    }

    /** The names shown, in the order they are placed, as they are drawn at [at]. */
    fun pills(scene: ScooterMarkerScene, art: ScooterMarkerArt, at: Double): List<MarkerFeature> =
        scene.namedIDs.mapNotNull { id -> scene.mark(id)?.let { pill(it, art, at) } }

    /**
     * The name beside a dot, while it is shown, where its side puts it from the dot as both are drawn at [at]: the
     * picture's frame is [ScooterMarkerArt.PILL_MARGIN] in from its edges, for the shadow.
     */
    fun pill(mark: ScooterMark, art: ScooterMarkerArt, at: Double): MarkerFeature? {
        val content = mark.shownPill ?: return null
        val dot = mark.motion?.offset(at) ?: mark.look.offset
        val origin = mark.pillOrigin(at)
        return MarkerFeature(
            id = "n:${mark.id}",
            coordinate = mark.scooter.coordinate,
            image = content.id,
            picture = { art.pillImage(content) },
            offset = ScreenPoint(
                dot.x + origin.x - ScooterMarkerArt.PILL_MARGIN,
                dot.y + origin.y - ScooterMarkerArt.PILL_MARGIN,
            ),
            sortKey = mark.look.zPriority,
            fade = mark.pillFade,
        )
    }

    /**
     * The faded groups: a dashed ring with their number. Those whose new positions are on their way are drawn in
     * their breathing pictures, at [groupScale] of their size ([LastSeenBreath]). Their scooters' dots are
     * [fadedDots], and their bikes' squares [fadedBikes].
     */
    fun lastSeen(scene: ScooterMarkerScene, art: ScooterMarkerArt, groupScale: Double = 1.0): List<MarkerFeature> =
        scene.lastSeen.mapNotNull { mark -> groupKey(scene, mark)?.let { faded(mark, it, art, groupScale) } }

    /** The faded bikes: a small rounded square, drawn and breathing as the faded scooters' dots, but by its picture. */
    fun fadedBikes(scene: ScooterMarkerScene, art: ScooterMarkerArt, groupScale: Double = 1.0): List<MarkerFeature> =
        scene.lastSeen.mapNotNull { mark -> bikeKey(scene, mark)?.let { faded(mark, it, art, groupScale) } }

    private fun faded(mark: LastSeenMark, key: ScooterMarkerArt.LastSeenKey, art: ScooterMarkerArt, groupScale: Double): MarkerFeature =
        if (mark.isUpdating) {
            MarkerFeature(mark.id, mark.coordinate, key.lastSeenBreathID, { art.lastSeenBreathImage(key, groupScale) }, isUpdating = true)
        } else {
            val still = {
                when (key) {
                    is ScooterMarkerArt.ClusterKey -> art.lastSeenClusterImage(key)
                    is ScooterMarkerArt.LastSeenBikeKey -> art.lastSeenBikeImage(key)
                }
            }
            MarkerFeature(mark.id, mark.coordinate, key.lastSeenID, still)
        }

    /** The breathing pictures of the faded groups and bikes whose new positions are on their way, by name. */
    fun breathingPictures(scene: ScooterMarkerScene): Map<String, ScooterMarkerArt.LastSeenKey> {
        val pictures = HashMap<String, ScooterMarkerArt.LastSeenKey>()
        for (mark in scene.lastSeen) {
            if (!mark.isUpdating) continue
            val key = groupKey(scene, mark) ?: bikeKey(scene, mark) ?: continue
            pictures[key.lastSeenBreathID] = key
        }
        return pictures
    }

    private fun groupKey(scene: ScooterMarkerScene, mark: LastSeenMark): ScooterMarkerArt.ClusterKey? {
        val kind = mark.mark as? LastSeenMark.Kind.Group ?: return null
        return ScooterMarkerArt.ClusterKey(kind.provider, ScooterMarkerScene.clusterDiameter(kind.count), scene.isDark, "${kind.count}")
    }

    private fun bikeKey(scene: ScooterMarkerScene, mark: LastSeenMark): ScooterMarkerArt.LastSeenBikeKey? {
        val kind = mark.mark as? LastSeenMark.Kind.Single ?: return null
        return if (kind.isBike) ScooterMarkerArt.LastSeenBikeKey(kind.provider, scene.isDark) else null
    }

    /** The faded scooters: a small dot in the provider's colour, inside a thin ring of the ground's. */
    fun fadedDots(scene: ScooterMarkerScene): List<FadedDotFeature> {
        val ground = if (scene.isDark) ScooterMapLook.darkGround else ScooterMapLook.white
        return scene.lastSeen.mapNotNull { mark ->
            val kind = mark.mark as? LastSeenMark.Kind.Single ?: return@mapNotNull null
            if (kind.isBike) return@mapNotNull null
            FadedDotFeature(mark.id, mark.coordinate, ScooterMapLook.dotColor(kind.provider, scene.isDark), ground, mark.isUpdating)
        }
    }

    /** The faded scooters' dots as GeoJSON, their colours as CSS's, which the style reads. */
    fun json(dots: List<FadedDotFeature>): String = buildString(dots.size * 160 + 40) {
        val kept = numbers.get()!!
        append("{\"type\":\"FeatureCollection\",\"features\":[")
        for ((index, dot) in dots.withIndex()) {
            if (index > 0) append(',')
            append("{\"type\":\"Feature\",\"id\":")
            string(dot.id)
            append(",\"geometry\":{\"type\":\"Point\",\"coordinates\":[")
            number(GeoBounds.wrapped(dot.coordinate.longitude), kept)
            append(',')
            number(dot.coordinate.latitude, kept)
            append("]},\"properties\":{\"color\":")
            string(css(dot.color))
            append(",\"ground\":")
            string(css(dot.ground))
            if (dot.isUpdating) append(",\"updating\":true")
            append("}}")
        }
        append("]}")
    }

    /** An ARGB colour as CSS writes it, as the style's colours are read: "rgba(255,255,255,1)". */
    internal fun css(argb: Long): String {
        val alpha = ((argb ushr 24) and 0xFF) / 255.0
        return "rgba(${(argb ushr 16) and 0xFF},${(argb ushr 8) and 0xFF},${argb and 0xFF},${"%.3f".format(java.util.Locale.ROOT, alpha).trimEnd('0').trimEnd('.')})"
    }

    /**
     * The features as GeoJSON, written by hand: thousands of scooters go to MapLibre as one string rather than as
     * thousands of objects. Those fading carry the index of their band, whose layer draws them meanwhile.
     */
    fun json(features: List<MarkerFeature>, bands: Map<MarkerFeature, Int> = emptyMap()): String = buildString(features.size * 200 + 40) {
        val kept = numbers.get()!!
        append("{\"type\":\"FeatureCollection\",\"features\":[")
        for ((index, feature) in features.withIndex()) {
            if (index > 0) append(',')
            append("{\"type\":\"Feature\",\"id\":")
            string(feature.id)
            append(",\"geometry\":{\"type\":\"Point\",\"coordinates\":[")
            number(GeoBounds.wrapped(feature.coordinate.longitude), kept)
            append(',')
            number(feature.coordinate.latitude, kept)
            append("]},\"properties\":{\"image\":")
            string(feature.image)
            append(",\"offset\":[")
            number(feature.offset.x)
            append(',')
            number(feature.offset.y)
            append("],\"sort\":")
            number(feature.sortKey.toDouble(), kept)
            append(",\"opacity\":")
            number(feature.opacity, kept)
            if (feature.isRaised) append(",\"raised\":true")
            if (feature.isOver) append(",\"over\":true")
            if (feature.isUpdating) append(",\"updating\":true")
            if (feature.size != 1.0) {
                append(",\"size\":")
                number(feature.size)
            }
            bands[feature]?.let { append(",\"band\":").append(it) }
            append("}}")
        }
        append("]}")
    }

    private fun StringBuilder.number(value: Double) {
        append(
            when {
                // Most dots have no offset, and no ease writes a size.
                value.toRawBits() == 0L -> "0.0"
                value.isFinite() -> value.toString()
                else -> "0"
            },
        )
    }

    /** A number written before, as its places, sort keys and strengths are at every step of a zoom, as it was then. */
    private fun StringBuilder.number(value: Double, kept: NumberTexts) {
        append(if (value.isFinite()) kept.of(value) else "0")
    }

    private fun StringBuilder.string(text: String) {
        append('"')
        if (text.none { it == '"' || it == '\\' || it < ' ' }) {
            append(text)
        } else {
            for (character in text) {
                when {
                    character == '"' -> append("\\\"")
                    character == '\\' -> append("\\\\")
                    character < ' ' -> append("\\u").append(character.code.toString(16).padStart(4, '0'))
                    else -> append(character)
                }
            }
        }
        append('"')
    }

    /** Each thread's numbers written lately: the main thread's are the layers'. */
    private val numbers = ThreadLocal.withInitial { NumberTexts() }
}

/**
 * The text of numbers written lately, by their bits. Double.toString takes long to find the shortest text of a number
 * of 16 or 17 digits, as a scooter's place, its sort key from a Float and its strength mostly are, and a step of a
 * zoom writes the same ones again for hundreds of scooters at every frame (app-ax). The text is Double.toString's,
 * so what is written is the same. A table open on its own slots, three quarters full at most: it grows with the map's
 * markers, two numbers each or a little more, and is emptied once full at its largest. At one size, of 6,144 numbers, it
 * was emptied at every step over more than 3,000 markers, as Berlin's scooters and bikes, and found none of them.
 */
internal class NumberTexts {
    private var bits = LEAST_BITS
    private var keys = LongArray(1 shl bits)
    private var texts = arrayOfNulls<String>(1 shl bits)
    private var count = 0

    fun of(value: Double): String {
        val number = value.toRawBits()
        val slot = slot(number)
        texts[slot]?.let { return it }
        val text = value.toString()
        if (count < texts.size / 4 * 3) {
            keep(slot, number, text)
        } else {
            if (bits < MOST_BITS) grow() else empty()
            keep(slot(number), number, text)
        }
        return text
    }

    /** Where [number] is, or the free slot it goes in. */
    private fun slot(number: Long): Int {
        var slot = ((number xor (number ushr 31)) * MIX ushr (64 - bits)).toInt()
        while (texts[slot] != null && keys[slot] != number) slot = (slot + 1) and (texts.size - 1)
        return slot
    }

    private fun keep(slot: Int, number: Long, text: String) {
        keys[slot] = number
        texts[slot] = text
        count += 1
    }

    private fun grow() {
        val oldKeys = keys
        val oldTexts = texts
        bits += 1
        keys = LongArray(1 shl bits)
        texts = arrayOfNulls(1 shl bits)
        for ((index, text) in oldTexts.withIndex()) {
            if (text == null) continue
            val slot = slot(oldKeys[index])
            keys[slot] = oldKeys[index]
            texts[slot] = text
        }
    }

    private fun empty() {
        texts.fill(null)
        count = 0
    }

    private companion object {
        /** 1,024 slots for a small town's markers, 32,768 for the 10,000 of the largest answer. */
        const val LEAST_BITS = 10
        const val MOST_BITS = 15

        /** 2^64 over the golden ratio: Fibonacci hashing spreads close numbers over the table. */
        const val MIX = -7046029254386353131L
    }
}

/** A symbol layer as data, as MapLibre is given it: what the tests read without a map. */
data class SymbolLayerSpec(
    val id: String,
    val source: String,
    /** An expression in the style's JSON. */
    val filter: String? = null,
    /** Values are booleans, numbers, words, or [Json] expressions. */
    val layout: Map<String, Any>,
    val paint: Map<String, Any>,
) {
    /** An expression, written in the style's JSON. */
    data class Json(val text: String)
}

/** A circle layer as data, as MapLibre is given it: the faded scooters' dots. Values as [SymbolLayerSpec]'s. */
data class CircleLayerSpec(
    val id: String,
    val source: String,
    val filter: String? = null,
    val paint: Map<String, Any>,
)

/**
 * The markers' layers, above the whole ground, bottom to top: the faded markers under everything (MKAnnotation's
 * zPriority min), the dots and the bays in the order of their zPriority, the selected one above them, the names,
 * the cities' totals of the overview, and the rider above them all (prioritizeUserLocationView). Every one keeps every marker, overlapping or not: MapKit's required
 * display priority, without collisions (MAP-267). The dots easing are drawn meanwhile by the movers' layers, above
 * the others of theirs, and the scooters' own layers leave them unseen.
 */
object ScooterMarkerLayers {
    /** The faded groups at rest, and those whose new positions are on their way, which breathe. */
    const val LAST_SEEN = "scooters-last-seen"
    const val LAST_SEEN_UPDATING = "scooters-last-seen-updating"

    /** The faded bikes' squares, over the faded groups: at rest, and breathing. */
    const val LAST_SEEN_BIKES = "bikes-last-seen"
    const val LAST_SEEN_BIKES_UPDATING = "bikes-last-seen-updating"

    /** The faded scooters' dots, over them: at rest, and breathing. */
    const val LAST_SEEN_DOTS = "scooters-last-seen-dots"
    const val LAST_SEEN_DOTS_UPDATING = "scooters-last-seen-dots-updating"
    const val MARKERS = "scooters"
    const val RAISED = "scooters-selected"
    const val PILLS = "scooter-names"

    /**
     * The dots easing to a new look or place (MAP-097, MAP-098), written a frame at a time to a source of their own,
     * over the dots and the selected one: thousands of scooters are never written again for a few dots' ease.
     */
    const val MOVING = "scooters-moving"
    const val MOVING_RAISED = "scooters-moving-selected"

    /**
     * The cities' totals of the overview, under the rider alone, whose dot stands on the total of the city it is in,
     * as on the iPhone. Over the selected scooter, its name and the selected bay: a total that would cover them is
     * hidden instead (ScooterMarkerScene.heldFrames), as the iPhone draws them over it.
     */
    const val CITIES = "scooter-cities"

    /** The rider's accuracy halo, compass beam, and white ring over its shadow, under its blue dot, [RIDER] (ScooterRider). */
    const val RIDER_HALO = "rider-halo"
    const val RIDER_BEAM = "rider-beam"
    const val RIDER_SHADOW = "rider-shadow"
    const val RIDER_RING = "rider-ring"
    const val RIDER = "rider"

    const val LAST_SEEN_SOURCE = "scooters-last-seen"
    const val LAST_SEEN_BIKES_SOURCE = "bikes-last-seen"
    const val LAST_SEEN_DOTS_SOURCE = "scooters-last-seen-dots"
    const val MARKERS_SOURCE = "scooters"
    const val PILLS_SOURCE = "scooter-names"
    const val MOVING_SOURCE = "scooters-moving"

    /** Where the rider is, while the controller knows (MAP-186): one point, or none. */
    const val RIDER_SOURCE = "rider"

    /** The dots' strength. */
    const val STRENGTH = "[\"get\",\"opacity\"]"

    /**
     * The feature state of a dot the movers' layers draw while it eases (MAP-097, MAP-098): the scooters' own layers
     * leave it unseen meanwhile. A feature's state is set apart from its source and read by a paint property, so
     * MapLibre draws the change from its next frame without laying a tile out again, as it would for a source written
     * or a filter or an expression changed: the dot changes hands in the frame the movers' layers first draw it, and
     * back by the frame they stop (ScooterMarkers.handOver).
     */
    const val HANDED_OVER = "moving"

    /** A strength of the scooters' layers, none for a dot the movers' draw. */
    fun handedOver(strength: String): String = "[\"case\",[\"boolean\",[\"feature-state\",\"$HANDED_OVER\"],false],0,$strength]"

    /**
     * The feature state of a cluster under the chrome, or fading as it goes under or comes out: how much of it
     * shows, from 0 to 1 (ScooterMarkerScene.clearCounts). Set as the camera moves, never written to the source, so
     * nothing is laid out again; a cluster without it shows whole.
     */
    const val CLEAR = "clear"

    /** A strength, times how much of a cluster shows clear of the chrome. */
    fun cleared(strength: String): String = "[\"*\",[\"number\",[\"feature-state\",\"$CLEAR\"],1],$strength]"

    /** The order they are drawn in: MapLibre draws each sort key on its own. */
    const val SORT = "[\"get\",\"sort\"]"

    /** A dot's scale while it eases: its picture's own size unless written. */
    const val SIZE = "[\"number\",[\"get\",\"size\"],1]"

    /**
     * Their strength and their order while bands fade: those of a band are drawn by its layer, and kept here in
     * their places, unseen, drawn together.
     */
    const val STRENGTH_BESIDE_BANDS = "[\"case\",[\"has\",\"band\"],0,$STRENGTH]"
    const val SORT_BESIDE_BANDS = "[\"case\",[\"has\",\"band\"],-1,$SORT]"

    /**
     * The scooters' layers' strengths, at rest and while bands fade, with the dots easing left to the movers' and
     * the clusters under the chrome hidden.
     */
    val MARKERS_STRENGTH = handedOver(cleared(STRENGTH))
    val MARKERS_STRENGTH_BESIDE_BANDS = handedOver(cleared(STRENGTH_BESIDE_BANDS))

    /** A band's filter once its markers are handed back to their layer, until its own is taken out. */
    const val NOTHING = "[\"boolean\",false]"

    /** The rider's layers, bottom to top, which ScooterRider adds above the markers' and the cities' totals. */
    val riderLayers = listOf(RIDER_HALO, RIDER_BEAM, RIDER_SHADOW, RIDER_RING, RIDER)

    /** Whether a faded marker breathes, its new positions being on their way. */
    const val UPDATING = "[\"has\",\"updating\"]"
    const val NOT_UPDATING = "[\"!\",[\"has\",\"updating\"]]"

    val order = listOf(LAST_SEEN, LAST_SEEN_UPDATING, LAST_SEEN_BIKES, LAST_SEEN_BIKES_UPDATING, LAST_SEEN_DOTS, LAST_SEEN_DOTS_UPDATING) +
        listOf(MARKERS, MOVING, RAISED, MOVING_RAISED, PILLS, CITIES) + riderLayers

    /** What every marker layer shares: a picture of its own at its place, never hidden, never turned or tilted. */
    private fun pictures(anchor: String) = mapOf(
        "icon-image" to SymbolLayerSpec.Json("[\"get\",\"image\"]"),
        "icon-anchor" to anchor,
        "icon-offset" to SymbolLayerSpec.Json("[\"get\",\"offset\"]"),
        "icon-allow-overlap" to true,
        "icon-ignore-placement" to true,
        "icon-rotation-alignment" to "viewport",
        "icon-pitch-alignment" to "viewport",
        "symbol-sort-key" to SymbolLayerSpec.Json(SORT),
    )

    val specs: List<SymbolLayerSpec> = listOf(
        SymbolLayerSpec(LAST_SEEN, LAST_SEEN_SOURCE, filter = NOT_UPDATING, layout = pictures("center"), paint = mapOf("icon-opacity" to LastSeenBreath.GROUP_STILL)),
        SymbolLayerSpec(
            LAST_SEEN_UPDATING,
            LAST_SEEN_SOURCE,
            filter = UPDATING,
            layout = pictures("center"),
            paint = mapOf("icon-opacity" to LastSeenBreath.UPDATING_STILL),
        ),
        // As strong as the faded scooters' dots ([fadedDots]).
        SymbolLayerSpec(
            LAST_SEEN_BIKES,
            LAST_SEEN_BIKES_SOURCE,
            filter = NOT_UPDATING,
            layout = pictures("center"),
            paint = mapOf("icon-opacity" to LastSeenBreath.DOT_STILL),
        ),
        SymbolLayerSpec(
            LAST_SEEN_BIKES_UPDATING,
            LAST_SEEN_BIKES_SOURCE,
            filter = UPDATING,
            layout = pictures("center"),
            paint = mapOf("icon-opacity" to LastSeenBreath.UPDATING_STILL),
        ),
        SymbolLayerSpec(
            MARKERS,
            MARKERS_SOURCE,
            filter = "[\"!\",[\"any\",[\"has\",\"raised\"],[\"has\",\"over\"]]]",
            layout = pictures("center"),
            paint = mapOf("icon-opacity" to SymbolLayerSpec.Json(MARKERS_STRENGTH)),
        ),
        SymbolLayerSpec(
            MOVING,
            MOVING_SOURCE,
            filter = "[\"!\",[\"has\",\"raised\"]]",
            layout = pictures("center") + ("icon-size" to SymbolLayerSpec.Json(SIZE)),
            paint = mapOf("icon-opacity" to SymbolLayerSpec.Json(STRENGTH)),
        ),
        SymbolLayerSpec(
            RAISED,
            MARKERS_SOURCE,
            filter = "[\"has\",\"raised\"]",
            layout = pictures("center"),
            paint = mapOf("icon-opacity" to SymbolLayerSpec.Json(MARKERS_STRENGTH)),
        ),
        SymbolLayerSpec(
            MOVING_RAISED,
            MOVING_SOURCE,
            filter = "[\"has\",\"raised\"]",
            layout = pictures("center") + ("icon-size" to SymbolLayerSpec.Json(SIZE)),
            paint = mapOf("icon-opacity" to SymbolLayerSpec.Json(STRENGTH)),
        ),
        SymbolLayerSpec(PILLS, PILLS_SOURCE, layout = pictures("top-left"), paint = mapOf("icon-opacity" to SymbolLayerSpec.Json(STRENGTH))),
    )

    /**
     * The faded scooters' dots, added over the faded groups and bikes and under the scooters: 10 pt across inside a ring of
     * 1.5, never turned or tilted, at rest, and breathing, whose size and strength are set at each frame
     * ([LastSeenBreath]).
     */
    val fadedDots: List<CircleLayerSpec> = listOf(
        CircleLayerSpec(LAST_SEEN_DOTS, LAST_SEEN_DOTS_SOURCE, filter = NOT_UPDATING, paint = fadedDot(LastSeenBreath.DOT_STILL, scale = 1f)),
        CircleLayerSpec(
            LAST_SEEN_DOTS_UPDATING,
            LAST_SEEN_DOTS_SOURCE,
            filter = UPDATING,
            paint = fadedDot(LastSeenBreath.UPDATING_STILL, scale = 1f),
        ),
    )

    /** A faded dot's paint at a strength and a scale. */
    fun fadedDot(strength: Float, scale: Float): Map<String, Any> = fadedDotSize(strength, scale) + mapOf(
        "circle-color" to SymbolLayerSpec.Json("[\"to-color\",[\"get\",\"color\"]]"),
        "circle-stroke-color" to SymbolLayerSpec.Json("[\"to-color\",[\"get\",\"ground\"]]"),
        "circle-pitch-alignment" to "viewport",
        "circle-pitch-scale" to "viewport",
    )

    /** What a faded dot's breath changes: its radius and ring, and their strength. */
    fun fadedDotSize(strength: Float, scale: Float): Map<String, Float> = mapOf(
        "circle-radius" to (ScooterMarkerScene.LAST_SEEN_RADIUS * scale).toFloat(),
        "circle-stroke-width" to (FADED_RING * scale).toFloat(),
        "circle-opacity" to strength,
        "circle-stroke-opacity" to strength,
    )

    /** The ring of the ground's colour around a faded dot, in points. */
    const val FADED_RING = 1.5

    /** The cities' totals' layer, added over the names' and under the rider's: those of the scooters' source written for it. */
    val cities = SymbolLayerSpec(
        CITIES,
        MARKERS_SOURCE,
        filter = "[\"has\",\"over\"]",
        layout = pictures("center"),
        paint = mapOf("icon-opacity" to SymbolLayerSpec.Json(cleared(STRENGTH))),
    )

    /**
     * The layer drawing a band of [base]'s markers while they fade: the same pictures, those of the band alone, at
     * one strength for all of them, [opacity] to start with. They are drawn in the order they are written in, all
     * together, not each on its own by its sort key. A band that [grows] draws its own copies of the pictures,
     * which grow with it ([grown]).
     */
    fun band(base: String, index: Int, opacity: Float = MarkerBand.FAINTEST, grows: Boolean = false): SymbolLayerSpec {
        val layer = specs.first { it.id == base }
        val layout = layer.layout - "symbol-sort-key" + ("symbol-z-order" to "source")
        return SymbolLayerSpec(
            id = "$base-band-$index",
            source = layer.source,
            filter = "[\"==\",[\"get\",\"band\"],$index]",
            layout = if (grows) layout + ("icon-image" to SymbolLayerSpec.Json("[\"concat\",[\"get\",\"image\"],\"${grown("", index)}\"]")) else layout,
            paint = mapOf("icon-opacity" to opacity),
        )
    }

    /**
     * A band's copy of one of its markers' pictures, of the same size, the marker drawn in it at the size it has
     * grown to (MAP-119): MapLibre puts a picture of the same size in the place of the one it had under that name
     * without laying anything out again, where a scale read off each marker would have it lay out every one of them
     * at every frame.
     */
    fun grown(image: String, band: Int): String = "$image@b$band"

    /**
     * The layer a band's goes under: the lowest of its base's bands whose markers sort above its own, else the
     * base layer above its base. A band's markers are drawn over its base's, and in the order of their sort keys
     * among the other bands.
     */
    fun below(base: String, sortKey: Float, bands: List<MarkerBand.Layer>): String =
        bands.filter { it.base == base && it.sortKey > sortKey }.minByOrNull { it.sortKey }?.id
            ?: order[order.indexOf(base) + 1]
}

/**
 * The markers that fade alike: their fades start within the same [STEP] and run alike, and their strengths are the
 * same to [STRENGTH_STEP]. A band is drawn by a layer of its own whose strength is one number, so that a fade never
 * asks MapLibre to lay the scooters out again, as a strength read off each marker and changing with time would at
 * every frame (MAP-119). The dots' bands are eased by MapLibre itself, their layers changed once.
 */
data class MarkerBand(
    /** Its start, in steps from the epoch the bands are counted from: no marker's fade starts after it. */
    val start: Int,
    /** Its strength once faded in, in steps. */
    val strength: Int,
    val length: Double,
    val curve: MarkerFade.Curve,
    val isRaised: Boolean,
) {
    /** A band's layer, under its base layer's next, among the bands of its base by its markers' sort keys. */
    data class Layer(val id: String, val base: String, val sortKey: Float)

    /** Its strength at [time] seconds from the epoch: from nothing at its start to its own at its end. */
    fun opacity(time: Double): Float {
        val progress = ((time - start * STEP) / length).coerceIn(0.0, 1.0).toFloat()
        val easing = when (curve) {
            MarkerFade.Curve.LightUp -> lightUp
            MarkerFade.Curve.EaseInEaseOut -> easeInEaseOut
            MarkerFade.Curve.Linear -> null
        }
        return max(FAINTEST, opacity * (easing?.transform(progress) ?: progress))
    }

    fun isOver(time: Double): Boolean = time >= start * STEP + length

    /**
     * Whether its markers grow as they fade in: the dots' light-up, which the iPhone scales from [GROWN_FROM] of
     * their size along its curve (ScooterAnnotationView.lightUp, MAP-119).
     */
    val grows: Boolean get() = curve == MarkerFade.Curve.LightUp

    /** How far its markers have grown at [time], in [GROWTHS] steps from [GROWN_FROM] of their size to the whole. */
    fun growth(time: Double): Int {
        val progress = ((time - start * STEP) / length).coerceIn(0.0, 1.0).toFloat()
        return (lightUp.transform(progress) * GROWTHS).roundToInt()
    }

    /** Its strength once faded in. */
    val opacity: Float get() = (strength * STRENGTH_STEP).toFloat()

    /**
     * How long MapLibre's own ease takes to follow its curve, when it can: then MapLibre eases the band from
     * nothing to its strength, and its layer is changed once, not at every frame, which would have MapLibre make
     * its pictures again each time.
     */
    val eased: Double? get() = if (curve == MarkerFade.Curve.LightUp) length * EASED_LIGHT_UP else null

    companion object {
        /** A twentieth of a second: three frames of a phone's sixty a second. */
        const val STEP = 0.05
        const val STRENGTH_STEP = 0.05

        /**
         * A band's least strength, unseen: at none, MapLibre would stop drawing its layer, and lay it out again to
         * draw it once more.
         */
        const val FAINTEST = 0.001f

        /**
         * MapLibre's transitions ease along (0, 0, 0.25, 1): over 0.37 s, the iPhone's light-up, (0.22, 1, 0.36, 1)
         * over 0.62 s, to within 2.5 %.
         */
        const val EASED_LIGHT_UP = 0.37 / 0.62

        /** The light-up's grow: from a fifth of a dot's size, CABasicAnimation's transform.scale from 0.2. */
        const val GROWN_FROM = 0.2

        /**
         * The steps a dot grows by, each a copy of its picture drawn again: 0.04 of its size, about two pixels of a
         * 16 pt dot at 3x. The curve is quick: a band grows three quarters of its steps in its first 0.15 s.
         */
        const val GROWTHS = 20

        /** A dot's scale [growth] steps into its grow. */
        fun scale(growth: Int): Double = GROWN_FROM + (1 - GROWN_FROM) * growth / GROWTHS

        private val lightUp = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
        private val easeInEaseOut = CubicBezierEasing(0.42f, 0f, 0.58f, 1f)

        /** The band of a marker fading at [time] seconds from the epoch, or none once its fade is over. */
        fun of(feature: MarkerFeature, epoch: Double, time: Double): MarkerBand? {
            val fade = feature.fade ?: return null
            if (fade.from + fade.length - epoch <= time) return null
            return MarkerBand(
                start = ceil((fade.from - epoch) / STEP - 1e-6).toInt(),
                strength = (feature.opacity / STRENGTH_STEP).roundToInt(),
                length = fade.length,
                curve = fade.curve,
                isRaised = feature.isRaised,
            )
        }
    }
}

/**
 * The faded markers stand still, but for those whose new positions are on their way: they breathe, one way in 1.4 s
 * and back, eased, every one in step with the others whenever it appeared, as on the web (map.css); with Remove
 * animations they stand still too, a little stronger than the others. A dot breathes in strength and size, from 8 to
 * 12 pt: plain enough to be seen, small enough not to pass for a scooter. A group breathes in strength and in size,
 * from 0.95 to 1.05 of its own, as the iPhone's (ScooterLastSeenView.groupBreath): a symbol's size is laid out, not
 * painted, and MapLibre would lay out its source's tiles again, then place every marker of the map again, at each
 * frame its icon-size changed, so its picture grows instead, a hundredth of its size at a time, drawn again under the
 * same name in a picture of the same size, which MapLibre draws from its next frame without laying anything out
 * (ScooterMarkerArt.breathing). A bike's square, which no layer draws but as a picture, grows by its picture too, as
 * far as a dot does and in the groups' steps ([bikeScale]).
 */
object LastSeenBreath {
    /** A faded dot and a faded group at rest: nothing is on its way for them. */
    const val DOT_STILL = 0.42f
    const val GROUP_STILL = 0.6f

    /** Those whose new positions are on their way, with Remove animations. */
    const val UPDATING_STILL = 0.55f

    /** A breathing dot's strength and size, then a group's, from the start of a breath to its end. */
    const val DOT_FAINTEST = 0.25f
    const val DOT_STRONGEST = 0.75f
    const val DOT_SMALLEST = 0.8f
    const val DOT_LARGEST = 1.2f
    const val GROUP_FAINTEST = 0.45f
    const val GROUP_STRONGEST = 0.85f
    const val GROUP_SMALLEST = 0.95
    const val GROUP_LARGEST = 1.05

    /**
     * The sizes a breathing group is drawn at, a hundredth of its own apart, from its smallest to its largest: the
     * ring of the smallest group grows by about a pixel a step at a phone's 2.625 pixels a point, each step a picture
     * drawn again, some seven a second. Its strength changes at every frame.
     */
    const val GROUP_STEPS = 10

    /** One way, in seconds. */
    const val BREATH = 1.4

    private val easeInEaseOut = CubicBezierEasing(0.42f, 0f, 0.58f, 1f)

    /** How those breathing are drawn at a moment: a dot's strength and scale, and a group's strength and scale. */
    data class Drawn(val dotStrength: Float, val dotScale: Float, val groupStrength: Float, val groupScale: Double)

    /** Those breathing at a moment of the uptime clock, in seconds: a breath begins at each multiple of 2.8 s. */
    fun drawn(at: Double, animates: Boolean): Drawn {
        if (!animates) return Drawn(UPDATING_STILL, 1f, UPDATING_STILL, 1.0)
        val phase = ((at % (2 * BREATH)) + 2 * BREATH) % (2 * BREATH)
        val way = easeInEaseOut.transform((if (phase < BREATH) phase / BREATH else (2 * BREATH - phase) / BREATH).toFloat())
        return Drawn(
            dotStrength = DOT_FAINTEST + (DOT_STRONGEST - DOT_FAINTEST) * way,
            dotScale = DOT_SMALLEST + (DOT_LARGEST - DOT_SMALLEST) * way,
            groupStrength = GROUP_FAINTEST + (GROUP_STRONGEST - GROUP_FAINTEST) * way,
            groupScale = groupScale(step = (way * GROUP_STEPS).roundToInt()),
        )
    }

    /** A breathing group's size [step] hundredths over its smallest: whole halfway, exactly. */
    fun groupScale(step: Int): Double = ((GROUP_SMALLEST * 100).roundToInt() + step) / 100.0

    /** A breathing bike's size while the groups are at [groupScale] of theirs: from 0.8 to 1.2 as a dot, 0.04 at a step. */
    fun bikeScale(groupScale: Double): Double = (100 + 4 * ((groupScale * 100).roundToInt() - 100)) / 100.0
}

/**
 * A source's markers while they fade: the band drawing each, and the bands' layers, over the source's own [layer]
 * and, for the selected, its [raised] one. Kept apart from the style, so that what MapLibre is told can be checked
 * off the phone.
 */
class MarkerBands(private val layer: String, private val raised: String?) {
    /** A band and its layer, under [below]: the strength it was last given, and whether MapLibre has its ease. */
    class Band(val key: MarkerBand, val index: Int, val spec: SymbolLayerSpec, val layer: MarkerBand.Layer, val below: String, opacity: Float) {
        var opacity = opacity
            internal set
        var isEased = false
            internal set

        /** The pictures of its markers, by name, that it has copies of, if it grows. */
        internal val pictures = HashMap<String, () -> Bitmap>()

        /** How far the copies have been drawn grown: none yet at -1. */
        var growth = -1
            internal set
    }

    /** MapLibre's ease of a band's layer, from what it shows to [opacity]: after a delay, over a length, in ms. */
    data class Ease(val length: Long, val delay: Long, val opacity: Float)

    /** A band's copy of a picture, [name]d in the style, to be drawn [growth] steps into the grow. */
    class Grown(val name: String, val image: String, val picture: () -> Bitmap, val growth: Int) {
        override fun toString() = "$name at $growth"
    }

    private val bands = HashMap<MarkerBand, Band>()
    private var next = 0

    val all: Collection<Band> get() = bands.values

    val isFading: Boolean get() = bands.isNotEmpty()

    /**
     * Puts each marker fading at [time] seconds from [epoch] in its band, adding the bands it needs: returns the band
     * of each, and those added. A band starts where its curve has got to. One added after its start is for markers
     * whose strength or layer changed mid-fade, a dot selected or a rider come closer, and they go on from there, as
     * the iPhone's animation goes on to a view's new strength rather than starting again (MAP-119).
     */
    fun assign(features: List<MarkerFeature>, epoch: Double, time: Double): Pair<Map<MarkerFeature, Band>, List<Band>> {
        val keys = HashMap<MarkerFeature, MarkerBand>()
        for (feature in features) MarkerBand.of(feature, epoch, time)?.let { keys[feature] = it }
        val added = ArrayList<Band>()
        for ((key, members) in keys.entries.filter { it.value !in bands }.groupBy({ it.value }, { it.key })) {
            val base = if (key.isRaised && raised != null) raised else layer
            val index = next++
            val opacity = key.opacity(time)
            val spec = ScooterMarkerLayers.band(base, index, opacity, grows = key.grows)
            val sortKey = members.map { it.sortKey.toDouble() }.average().toFloat()
            val below = ScooterMarkerLayers.below(base, sortKey, bands.values.map { it.layer })
            val band = Band(key, index, spec, MarkerBand.Layer(spec.id, base, sortKey), below, opacity)
            bands[key] = band
            added += band
        }
        return keys.mapValues { bands.getValue(it.value) } to added
    }

    /**
     * MapLibre's ease of a band, seen at [time]: from what its layer shows, from its start or from now if that has
     * passed, to its strength by the end of its curve. None for a band set at each frame, eased already, or gone.
     */
    fun ease(band: Band, time: Double): Ease? {
        val length = band.key.eased ?: return null
        if (band.isEased || bands[band.key] !== band) return null
        band.isEased = true
        val start = band.key.start * MarkerBand.STEP
        val left = max(0.0, start + length - max(start, time))
        return Ease((left * 1000).roundToLong(), (max(0.0, start - time) * 1000).roundToLong(), band.key.opacity)
    }

    /** Gives each band set at each frame its strength at [time]: returns those whose strength changed. */
    fun frame(time: Double): List<Band> = bands.values.filter { band ->
        if (band.key.eased != null) return@filter false
        val opacity = band.key.opacity(time)
        if (opacity == band.opacity) return@filter false
        band.opacity = opacity
        true
    }

    fun isOver(time: Double): Boolean = bands.keys.all { it.isOver(time) }

    /**
     * The copies of their pictures the growing bands need drawn at [time]: each picture of the markers [members]
     * puts in a band that the band has no copy of yet, at what the band has grown to, and every one of a band's
     * once it has grown a step further. Each is sent once: those of the same name, once.
     */
    fun grow(time: Double, members: Map<MarkerFeature, Band> = emptyMap()): List<Grown> {
        val grown = LinkedHashMap<String, Grown>()
        for ((feature, band) in members) {
            if (!band.key.grows || feature.image in band.pictures) continue
            band.pictures[feature.image] = feature.picture
            if (band.growth >= 0) {
                val name = ScooterMarkerLayers.grown(feature.image, band.index)
                grown[name] = Grown(name, feature.image, feature.picture, band.growth)
            }
        }
        for (band in bands.values) {
            if (!band.key.grows) continue
            val growth = band.key.growth(time)
            if (growth == band.growth) continue
            band.growth = growth
            for ((image, picture) in band.pictures) {
                val name = ScooterMarkerLayers.grown(image, band.index)
                grown[name] = Grown(name, image, picture, growth)
            }
        }
        return grown.values.toList()
    }

    /** Hands every band's markers back to the source's layers: returns the bands, whose layers draw nothing now. */
    fun clear(): List<Band> = bands.values.toList().also { bands.clear() }
}
