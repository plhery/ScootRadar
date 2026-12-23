// ios/ScootRadar/Views/ScooterMarkerArt.swift, with MapKit's balloon (MKMarkerAnnotationView) for the bays.

package com.plhery.scootradar.map

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.fonts.Font
import android.graphics.fonts.FontFamily
import android.util.DisplayMetrics
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.sp
import androidx.core.graphics.PathParser
import androidx.core.graphics.createBitmap
import androidx.core.graphics.withSave
import com.plhery.scootradar.R
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterDotState
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScreenPoint
import com.plhery.scootradar.core.model.ScreenRect
import com.plhery.scootradar.ui.theme.SEARCH_BOLD_PATH
import com.plhery.scootradar.ui.theme.SEARCH_PATH
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.ceil
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * The faces of the markers' text: Inter (NEEDS-USER #2), in the weights the iPhone takes of its system font:
 * semibold, bold and heavy, each an instance of the chrome's variable Inter at its text optical size.
 *
 * Under Bold Text an iPhone draws its system font heavier, the markers' text with it, and the pin's symbol (UI-187).
 * Android's Bold Text adds 300 to every weight (Configuration.fontWeightAdjustment), which Compose's text follows:
 * each face here takes it too, up to Inter's heaviest, 900, and [boldText] has the pin's symbol drawn at weight 700.
 * Read once, as the map is made: an iPhone reads the pill's faces as it fills a pill (ScooterMarkerArt.swift:295-296)
 * and the others as it draws a marker it hasn't kept, and Android makes the activity, and the map, again for a change.
 */
class MarkerFonts(val semibold: Typeface, val bold: Typeface, val heavy: Typeface, val boldText: Boolean) {
    companion object {
        fun of(context: Context): MarkerFonts {
            val adjustment = context.resources.configuration.fontWeightAdjustment
            val added = if (adjustment == Configuration.FONT_WEIGHT_ADJUSTMENT_UNDEFINED) 0 else adjustment
            return MarkerFonts(
                semibold = inter(context, 600 + added),
                bold = inter(context, 700 + added),
                heavy = inter(context, 800 + added),
                boldText = added > 0,
            )
        }

        private fun inter(context: Context, weight: Int): Typeface {
            val inInter = weight.coerceIn(INTER_LIGHTEST, INTER_HEAVIEST)
            val font = Font.Builder(context.resources, R.font.inter_variable)
                .setWeight(inInter)
                .setFontVariationSettings("'wght' $inInter")
                .build()
            return Typeface.CustomFallbackBuilder(FontFamily.Builder(font).build()).build()
        }

        /** The ends of the variable Inter's weight axis. */
        private const val INTER_LIGHTEST = 100
        private const val INTER_HEAVIEST = 900
    }
}

/**
 * How much larger than at the standard size the map's names, walking times and counts are drawn: as much as the app's
 * 12 sp caption is at the phone's font size, from 1 to twice (ScooterMapLook.textScale; the iPhone's
 * UIFontMetrics(.caption1), ScooterMapLook.swift:84-95). The app's text grows by Android's nonlinear font scaling, and
 * the caption with it. Read once, as the map is made, as [MarkerFonts] are: a new font size makes the activity, and
 * the map with its pictures, again.
 */
fun mapTextScale(context: Context): Double =
    ScooterMapLook.textScale(caption = with(Density(context)) { 12.sp.toDp().value.toDouble() })

/**
 * The pictures of the markers. A glow drawn live under several hundred markers would make the map stutter while
 * it moves, so each picture is drawn once, with its ring and its glow, and shared by every marker that looks the
 * same: the map's style holds it under its [id]. They are drawn at the map's pixel ratio, sized in points as on
 * the iPhone. What the iPhone writes over a picture with a label, a cluster's count, is drawn into it here, as a
 * symbol of the map takes one picture.
 */
class ScooterMarkerArt(
    /** Pixels to a point: the map's pixel ratio. */
    val density: Float,
    private val fonts: MarkerFonts,
    /**
     * How much larger than at the standard size the names, walking times and counts are drawn: [mapTextScale]. 1 at
     * the standard size, where every picture is what it was.
     */
    val textScale: Double = 1.0,
) {
    data class Key(
        val provider: ScooterProvider?,
        val diameter: Double,
        val state: ScooterDotState,
        val showsInitials: Boolean,
        /** Dark appearance, and the satellite picture in either appearance. */
        val isDark: Boolean,
        /** A bike's, a rounded square with its rings, where a scooter's is round (docs/bikes-beta.md). */
        val isBike: Boolean = false,
    ) {
        /** A scooter's picture keeps the name it had before bikes. */
        val id: String
            get() = "dot/${provider.part}/${(diameter * 2).roundToInt()}/${state.name}/${showsInitials.part}/${isDark.part}" +
                if (isBike) "/bike" else ""
    }

    data class ClusterKey(
        /** The provider with the most scooters in the cluster lends its colour to the glow. */
        val provider: ScooterProvider?,
        val diameter: Double,
        val isDark: Boolean,
        /** "128", written in the middle. */
        val count: String,
    ) : LastSeenKey {
        val id: String get() = "cluster/${provider.part}/${diameter.roundToInt()}/${isDark.part}/$count"

        /** The picture of a group of scooters last seen. */
        override val lastSeenID: String get() = "seen-group/${provider.part}/${diameter.roundToInt()}/${isDark.part}/$count"

        /** Its picture while new positions of theirs are on their way: it breathes ([lastSeenBreathImage]). */
        override val lastSeenBreathID: String get() = "seen-group-breath/${provider.part}/${diameter.roundToInt()}/${isDark.part}/$count"
    }

    /** A faded marker drawn as a picture, and its picture's names in the style: at rest, and breathing. */
    sealed interface LastSeenKey {
        val lastSeenID: String
        val lastSeenBreathID: String
    }

    /** A bike last seen: a rounded square, as its marker is, where a scooter's is a circle MapLibre draws. */
    data class LastSeenBikeKey(val provider: ScooterProvider?, val isDark: Boolean) : LastSeenKey {
        override val lastSeenID: String get() = "seen-bike/${provider.part}/${isDark.part}"
        override val lastSeenBreathID: String get() = "seen-bike-breath/${provider.part}/${isDark.part}"
    }

    /**
     * What MapKit's balloons follow: the app's appearance, not the satellite picture under them, and Increase
     * Contrast, which changes the system's blue alone (ui347).
     */
    data class BalloonLook(val isDark: Boolean, val highContrast: Boolean) {
        val part: String get() = "${isDark.part}/${highContrast.part}"
    }

    /**
     * A parking bay's balloon, small at rest and large when selected. A provider's colour is the same with Increase
     * Contrast, so only a bay without one needs [BalloonLook.highContrast] (MarkerFeatures leaves it off otherwise).
     */
    data class BayKey(val provider: ScooterProvider?, val isSelected: Boolean, val look: BalloonLook) {
        val id: String get() = "bay/${provider.part}/${isSelected.part}/${look.part}"
    }

    /**
     * The name beside the nearest scooter of a provider: a small dot in the provider's colour, the name and the
     * walking time. The pill of the selected scooter is filled with the provider's colour.
     */
    data class PillContent(
        val provider: ScooterProvider?,
        val name: String,
        /** "1 min"; null without an origin. */
        val time: String?,
        val isFilled: Boolean,
        val isDark: Boolean,
        /** A bike's dot is a small rounded square, as its marker is. */
        val isBike: Boolean = false,
    ) {
        val id: String
            get() = "pill/${provider.part}/${isFilled.part}/${isDark.part}/$name/${time.orEmpty()}" + if (isBike) "/bike" else ""
    }

    /**
     * A bike station's sign (the website's createStationIcon, docs/bikes-beta.md "Stations"): the bikes to rent on a
     * plate in its app's colour, on a short stem down to a foot where it stands. Hollow when none are to rent, grey when
     * it is closed, its edge dashed for a parking spot of its app's (a virtual station), larger and ringed in blue while
     * its card is open.
     */
    data class StationKey(
        val provider: ScooterProvider?,
        /** "14", "99+" above 99, or "–" while it is closed. */
        val count: String,
        val state: State,
        val isVirtual: Boolean,
        val isSelected: Boolean,
        val isDark: Boolean,
    ) {
        enum class State {
            /** Bikes to rent: the plate in the app's colour. */
            Bikes,

            /** None to rent now: hollow, ringed in the app's colour. */
            Empty,

            /** Not renting: hollow and grey. */
            Closed,
        }

        val id: String get() = "station/${provider.part}/$count/${state.name}/${isVirtual.part}/${isSelected.part}/${isDark.part}"

        companion object {
            fun of(station: ScooterBikeStation, isSelected: Boolean, isDark: Boolean) = StationKey(
                provider = station.providerInfo,
                count = station.signCount,
                state = when {
                    station.isClosed -> State.Closed
                    station.isEmpty -> State.Empty
                    else -> State.Bikes
                },
                isVirtual = station.isVirtual,
                isSelected = isSelected,
                isDark = isDark,
            )
        }
    }

    private val dots = HashMap<Key, Bitmap>()
    private val dotIDs = HashMap<Key, String>()
    private val clusters = HashMap<ClusterKey, Bitmap>()
    private val lastSeenClusters = HashMap<ClusterKey, Bitmap>()
    private val lastSeenBikes = HashMap<LastSeenBikeKey, Bitmap>()
    private val bays = HashMap<BayKey, Bitmap>()
    private val addresses = HashMap<BalloonLook, Bitmap>()
    private val pills = HashMap<PillContent, Bitmap>()
    private val stations = HashMap<StationKey, Bitmap>()
    private val plateWidths = HashMap<StationKey, Double>()
    private val pillWidths = HashMap<PillContent, Double>()

    fun image(key: Key): Bitmap = dots.kept(key) { draw(it) }

    /**
     * A dot's picture's name, made once for each look: at a step of a zoom hundreds of dots share a few dozen, and the
     * scooters' source is written with them all (app-ax).
     */
    fun id(key: Key): String {
        dotIDs[key]?.let { return it }
        if (dotIDs.size >= MAXIMUM_DOTS) dotIDs.clear()
        return key.id.also { dotIDs[key] = it }
    }

    /** Every count is a picture of its own, so they are not all kept either. */
    fun clusterImage(key: ClusterKey): Bitmap = clusters.kept(key) { draw(it) }

    fun lastSeenClusterImage(key: ClusterKey): Bitmap = lastSeenClusters.kept(key) { drawLastSeen(it) }

    fun lastSeenBikeImage(key: LastSeenBikeKey): Bitmap = lastSeenBikes.getOrPut(key) { drawLastSeen(key) }

    /**
     * A faded group's or bike's picture as it breathes, where the groups' breath has reached [groupScale] of their
     * size: its picture grown as far, a bike's as a faded scooter's dot ([LastSeenBreath.bikeScale]), with room to
     * grow to its largest ([breathing]). Drawn [into] the bitmap it was drawn in before if given one, not kept.
     */
    fun lastSeenBreathImage(key: LastSeenKey, groupScale: Double, into: Bitmap? = null): Bitmap = when (key) {
        is ClusterKey -> breathing(lastSeenClusterImage(key), groupScale, largest = LastSeenBreath.GROUP_LARGEST, into = into)
        is LastSeenBikeKey -> breathing(
            lastSeenBikeImage(key),
            LastSeenBreath.bikeScale(groupScale),
            largest = LastSeenBreath.DOT_LARGEST.toDouble(),
            into = into,
        )
    }

    fun bayImage(key: BayKey): Bitmap = bays.getOrPut(key) { draw(key) }

    /** A bike station's sign, with room around it for its rings and its shadow or glow. */
    fun stationImage(key: StationKey): Bitmap = stations.kept(key) { draw(it) }

    /** The width of a station's plate in points: its bike, its count and their padding, at least [STATION_MIN_WIDTH]. */
    fun stationPlateWidth(key: StationKey): Double = plateWidths.getOrPut(key) {
        if (plateWidths.size >= MAXIMUM_DOTS) plateWidths.clear()
        val text = ceil(textWidth(key.count, stationFont(key)))
        max(STATION_MIN_WIDTH, 2 * STATION_PADDING + STATION_BIKE + STATION_GAP + text)
    }

    /** The plate of a station's sign, from the station, where its foot stands: what its name keeps beside. */
    fun stationPlateFrame(key: StationKey): ScreenRect {
        val width = stationPlateWidth(key)
        val height = stationPlateHeight(key)
        return ScreenRect(-width / 2, -(STATION_FOOT_CENTRE + height), width, height)
    }

    /**
     * What a touch on a station's sign takes, from the station: the plate with its rings, the stem and the foot, in a
     * frame of at least 44 points, as a scooter's (the website's 44-pixel icon, its foot 41 down).
     */
    fun stationFrame(key: StationKey): ScreenRect {
        val plate = stationPlateFrame(key)
        val reach = stationRing(key)
        val half = max(STATION_TARGET / 2, plate.width / 2 + reach)
        val top = min(-(STATION_TARGET - STATION_TARGET_BELOW), plate.minY - reach)
        return ScreenRect(-half, top, 2 * half, STATION_TARGET_BELOW - top)
    }

    /** Where a station's picture's middle is from the station: the layer's offset, which stands its foot on it. */
    fun stationOffset(key: StationKey): ScreenPoint {
        val height = stationPictureHeight(key)
        return ScreenPoint(0.0, height / 2 - (STATION_MARGIN + stationPlateHeight(key) + STATION_FOOT_CENTRE))
    }

    private fun stationPlateHeight(key: StationKey): Double = if (key.isSelected) STATION_SELECTED_HEIGHT else STATION_HEIGHT

    private fun stationPictureHeight(key: StationKey): Double =
        STATION_MARGIN + stationPlateHeight(key) + STATION_FOOT_CENTRE + STATION_FOOT / 2 + STATION_FOOT_RING + STATION_MARGIN

    private fun stationFont(key: StationKey) = TextFace(fonts.heavy, if (key.isSelected) 15f else 13f, tabular = true)

    /** How far a station's rings reach out from its plate: the selection's blue, the dashed edge or the ground's ring. */
    private fun stationRing(key: StationKey): Double = when {
        key.isSelected -> 6.0
        key.isVirtual -> 4.0
        else -> 2.0
    }

    /** The pill and its shadow, with the pill's frame [PILL_MARGIN] points in from each side. */
    fun pillImage(content: PillContent): Bitmap = pills.kept(content) { draw(it) }

    /** Zooming through every scale draws many sizes; they are not all kept. */
    private fun <K> HashMap<K, Bitmap>.kept(key: K, draw: (K) -> Bitmap): Bitmap {
        get(key)?.let { return it }
        if (size >= MAXIMUM_DOTS) clear()
        return draw(key).also { put(key, it) }
    }

    /** The height of a pill in points: 26, taller with larger text, rounded half up (ScooterMarkerArt.swift:291-293). */
    val pillHeight: Double = floor(ScooterMapLook.pillHeight * textScale + 0.5)

    /** The width of the pill in points, which its placement needs: its text is measured in the app's font. */
    fun pillWidth(content: PillContent): Double = pillWidths.getOrPut(content) {
        if (pillWidths.size >= MAXIMUM_DOTS) pillWidths.clear()
        var width = PILL_LEADING + PILL_DOT + PILL_GAP + ceil(textWidth(content.name, nameFont))
        content.time?.let { width += PILL_GAP + ceil(textWidth(it, timeFont)) }
        width + PILL_TRAILING
    }

    private val nameFont = TextFace(fonts.bold, (12 * textScale).toFloat())
    private val timeFont = TextFace(fonts.semibold, (12 * textScale).toFloat())

    private class TextFace(val typeface: Typeface, val size: Float, val tabular: Boolean = false)

    private fun textPaint(face: TextFace, color: Int, size: Float = face.size) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = face.typeface
        textSize = size
        isSubpixelText = true
        if (face.tabular) fontFeatureSettings = "tnum"
        this.color = color
    }

    private fun textWidth(text: String, face: TextFace): Double = textPaint(face, Color.BLACK).measureText(text).toDouble()

    /**
     * Text written as UIKit draws an attributed string at a point: its line, from the font's ascent to its
     * descent, from the top-left corner given.
     */
    private fun Canvas.text(text: String, paint: Paint, left: Double, top: Double) {
        drawText(text, left.toFloat(), (top - paint.fontMetrics.ascent).toFloat(), paint)
    }

    private fun lineHeight(paint: Paint): Double = (paint.fontMetrics.descent - paint.fontMetrics.ascent).toDouble()

    /**
     * A picture [width] by [height] points at the map's pixel ratio, drawn in points, given its middle: a picture
     * of a fractional size is a whole number of pixels.
     */
    private fun picture(width: Double, height: Double, draw: Canvas.(x: Float, y: Float) -> Unit): Bitmap {
        val bitmap = createBitmap(max(1, ceil(width * density).toInt()), max(1, ceil(height * density).toInt()))
        // MapLibre reads a picture's pixel ratio from its density.
        bitmap.density = (density * DisplayMetrics.DENSITY_DEFAULT).roundToInt()
        val ratio = density
        Canvas(bitmap).apply {
            scale(ratio, ratio)
            draw(bitmap.width / ratio / 2, bitmap.height / ratio / 2)
        }
        return bitmap
    }

    private class Glow(
        /** The disc that glows, and how far its light is blurred. */
        val radius: Double,
        val blur: Double,
        val alpha: Double,
    ) {
        /** A blurred disc is close to a bell: this is how wide. */
        val spread: Double get() = sqrt(blur * blur + radius * radius / 2)
        val extent: Double get() = 2.4 * spread
    }

    private fun glow(key: Key): Glow? {
        val diameter = key.diameter
        val alpha = (if (key.isDark) 0.6 else 0.5) * ScooterMapLook.glowShare(key.provider, key.isDark)
        return when (key.state) {
            ScooterDotState.Plain -> if (key.isDark) Glow(diameter * 0.8, diameter * 0.75, alpha) else null
            ScooterDotState.Head -> {
                val scale = diameter / 14
                if (key.isDark) Glow(diameter / 2 + 6 * scale, 11 * scale, alpha) else null
            }
            ScooterDotState.Selected -> {
                val scale = diameter / 16
                Glow(diameter / 2 + 8 * scale, 13 * scale, alpha)
            }
        }
    }

    private fun draw(key: Key): Bitmap {
        val color = ScooterMapLook.dotColor(key.provider, key.isDark)
        val radius = key.diameter / 2
        val glow = glow(key)
        val ring = ScooterMapLook.ringReach(key.state)
        // Room for the glow, or for the ring and the shadow that falls under it.
        val margin = ceil(max((glow?.extent ?: 0.0) - radius, ring + (if (key.state == ScooterDotState.Plain) 12 else 16)))
        val side = key.diameter + 2 * margin
        val ground = if (key.isDark) ScooterMapLook.darkGround else ScooterMapLook.white
        val shadow = shadowColor(color)

        return picture(side, side) { x, y ->
            if (glow != null) draw(glow, color, x, y)

            // In light appearance a short shadow in the dot's own colour falls under its white ring. A bike's is a
            // rounded square, its rings squares around it whose corners keep the rings' width all the way round.
            fun disc(radius: Double, color: Long, offset: Double = 0.0, blur: Double = 0.0) {
                val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color.toInt() }
                if (blur > 0 && !key.isDark) paint.setShadowLayer(shadowRadius(blur), 0f, offset.toFloat(), shadow)
                if (key.isBike) {
                    val half = radius.toFloat()
                    val corner = (key.diameter / 2 * BIKE_CORNER + (radius - key.diameter / 2)).toFloat()
                    drawRoundRect(x - half, y - half, x + half, y + half, corner, corner, paint)
                } else {
                    drawCircle(x, y, radius.toFloat(), paint)
                }
            }
            when (key.state) {
                ScooterDotState.Plain -> disc(radius + (if (key.isDark) 1.5 else 2.0), ground, offset = 2.0, blur = 7.0)
                ScooterDotState.Head -> {
                    disc(radius + 4, color, offset = 3.0, blur = 10.0)
                    disc(radius + 2.5, ground)
                }
                ScooterDotState.Selected -> {
                    disc(radius + 6, ScooterMapLook.selectionRing, offset = 3.0, blur = 10.0)
                    disc(radius + 3, ground)
                }
            }
            disc(radius, color)

            if (key.showsInitials) {
                val initials = key.provider?.shortName ?: "?"
                val size = key.diameter * (if (initials.length > 1) 0.43 else 0.54)
                val paint = textPaint(TextFace(fonts.heavy, size.toFloat()), ScooterMapLook.ink(key.provider, key.isDark).toInt())
                text(initials, paint, x - paint.measureText(initials) / 2.0, y - lineHeight(paint) / 2)
            }
        }
    }

    private fun draw(key: ClusterKey): Bitmap {
        val tint = ScooterMapLook.dotColor(key.provider, key.isDark)
        val radius = key.diameter / 2
        val glow = Glow(radius + 5, 11.0, alpha = 0.55 * ScooterMapLook.glowShare(key.provider, key.isDark))
        val margin = ceil(if (key.isDark) glow.extent - radius else 16.0)
        val side = key.diameter + 2 * margin

        return picture(side, side) { x, y ->
            val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 1.5f
            }
            if (key.isDark) {
                draw(glow, tint, x, y)
                drawCircle(x, y, radius.toFloat(), Paint(Paint.ANTI_ALIAS_FLAG).apply { color = RAISED_DARK })
                ring.color = tint.withAlpha(0.55)
            } else {
                val disc = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.WHITE
                    setShadowLayer(shadowRadius(10.0), 0f, 3f, shadowColor(tint))
                }
                drawCircle(x, y, radius.toFloat(), disc)
                ring.color = tint.withAlpha(0.7)
            }
            drawCircle(x, y, (radius - 0.75).toFloat(), ring)
            count(key, x, y)
        }
    }

    /** A bike last seen, as large as a faded scooter's dot: the provider's colour inside a thin ring of the ground's. */
    private fun drawLastSeen(key: LastSeenBikeKey): Bitmap {
        val ring = ScooterMarkerLayers.FADED_RING
        val side = LAST_SEEN_DIAMETER + 2 * ring
        return picture(side, side) { x, y ->
            fun square(radius: Double, color: Long) {
                val half = radius.toFloat()
                val corner = (LAST_SEEN_DIAMETER / 2 * BIKE_CORNER + (radius - LAST_SEEN_DIAMETER / 2)).toFloat()
                drawRoundRect(x - half, y - half, x + half, y + half, corner, corner, Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color.toInt() })
            }
            square(side / 2, if (key.isDark) ScooterMapLook.darkGround else ScooterMapLook.white)
            square(LAST_SEEN_DIAMETER / 2, ScooterMapLook.dotColor(key.provider, key.isDark))
        }
    }

    /**
     * A group of them: a dashed ring in the colour of the provider with the most of them, around a disc that
     * lets the map through, and their number.
     */
    private fun drawLastSeen(key: ClusterKey): Bitmap {
        val tint = ScooterMapLook.dotColor(key.provider, key.isDark)
        val ground = if (key.isDark) ScooterMapLook.darkGround else ScooterMapLook.white
        val line = 2.0
        val ring = key.diameter - line
        // Dashes of 4 pt with gaps of 3, stretched a little so that they go round evenly.
        val circumference = Math.PI * ring
        val period = circumference / Math.round(circumference / 7).toDouble()

        return picture(key.diameter, key.diameter) { x, y ->
            drawCircle(x, y, (key.diameter / 2).toFloat(), Paint(Paint.ANTI_ALIAS_FLAG).apply { color = ground.withAlpha(0.8) })
            val dashes = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = line.toFloat()
                color = tint.toInt()
                pathEffect = DashPathEffect(floatArrayOf((period * 4 / 7).toFloat(), (period * 3 / 7).toFloat()), 0f)
            }
            // Core Graphics strokes an ellipse from its right, going down: the dashes start where they do there.
            val circle = Path().apply {
                addArc(RectF(x - ring.toFloat() / 2, y - ring.toFloat() / 2, x + ring.toFloat() / 2, y + ring.toFloat() / 2), 0f, 359.999f)
            }
            drawPath(circle, dashes)
            count(key, x, y)
        }
    }

    /**
     * The count, in bold digits of one width at 13 points, made smaller down to 0.6 of that to fit 8 points inside
     * the disc, as UIKit fits a label's text to its width. With larger text it grows as far as its disc allows; the
     * disc keeps its size, and a long number shrinks no further than at the standard size (sizeCount,
     * ScooterMapView.swift:2651-2659).
     */
    private fun Canvas.count(key: ClusterKey, x: Float, y: Float) {
        val size = (13 * textScale).toFloat()
        val face = TextFace(fonts.bold, size, tabular = true)
        val color = if (key.isDark) COUNT_ON_DARK else COUNT_ON_LIGHT
        val natural = textPaint(face, color).measureText(key.count)
        val box = (key.diameter - 8).toFloat()
        val scale = if (natural > box) max((0.6 / textScale).toFloat(), box / natural) else 1f
        val paint = textPaint(face, color, size = size * scale)
        text(key.count, paint, x - paint.measureText(key.count) / 2.0, y - lineHeight(paint) / 2)
    }

    /**
     * MapKit's marker balloon (MAP-300), its sizes measured on the Mac and its colours on the iOS 27 simulator: a disc
     * in the tint, lighter at its top and darker at its bottom, inside a rim, on a short point, with the glyph in the
     * ink that reads on the tint, as the provider's initials are (ScooterMapView.swift:1575-1579). A bay without a
     * provider is in the system's blue. Selected, it is larger, on a longer point, over a small dot where the bay is.
     * The picture is as tall above the bay as below it, so that it hangs from its middle.
     */
    private fun draw(key: BayKey): Bitmap {
        val shape = BayShape.of(key.isSelected)
        val tint = key.provider?.color ?: systemBlue(key.look)
        return balloon(tint, shape, key.look.isDark) { x, centre ->
            val paint = textPaint(TextFace(fonts.bold, shape.glyph.toFloat()), ScooterMapLook.ink(on = tint).toInt())
            text("P", paint, x - paint.measureText("P") / 2.0, centre - lineHeight(paint) / 2)
        }
    }

    /**
     * The searched place's pin (MAP-033): MapKit's balloon at rest in the system's blue, with a magnifying glass
     * for its glyph, heavier under Bold Text.
     */
    fun addressImage(look: BalloonLook): Bitmap = addresses.getOrPut(look) {
        val shape = BayShape.rest
        balloon(systemBlue(look), shape, look.isDark) { x, centre ->
            // A Material symbol fills 20 of its 24 units, as an SF Symbol fills its point size (SYMBOL_FRAME).
            val side = (shape.glyph * 24 / 20).toFloat()
            val glyph = PathParser.createPathFromPathData(if (fonts.boldText) SEARCH_BOLD_PATH else SEARCH_PATH)
            withSave {
                translate(x - side / 2, centre - side / 2)
                scale(side / 960f, side / 960f)
                translate(0f, 960f)
                drawPath(glyph, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE })
            }
        }
    }

    /** The balloon of [shape] in [tint], with its [glyph] drawn about the disc's centre. */
    private fun balloon(tint: Long, shape: BayShape, isDark: Boolean, glyph: Canvas.(x: Float, centre: Float) -> Unit): Bitmap {
        val outer = shape.radius + shape.rim
        val side = 2 * (outer + BAY_MARGIN)
        val height = 2 * shape.above + 2 * BAY_MARGIN
        // The bay is at the picture's middle.
        return picture(side, height) { x, anchor ->
            val centre = anchor - shape.above.toFloat() + outer.toFloat()
            val tip = anchor - shape.dotGap.toFloat()
            val outline = balloon(x, centre, outer.toFloat(), tip)
            // By night the rim lets the map through it, but not its own shadow (ui347): the shadow is cast by a clear
            // paint, as the pills' is, and cleared under the rim. A white one would stay on the outline's soft edge,
            // where CLEAR takes only part of a pixel, as a light ring round the balloon.
            val shadowed = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = if (isDark) Color.TRANSPARENT else Color.WHITE
                setShadowLayer(shadowRadius(BAY_SHADOW_BLUR), 0f, 3f, Color.argb(0.3f, 0f, 0f, 0f))
            }
            drawPath(outline, shadowed)
            if (isDark) {
                drawPath(outline, Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR) })
                drawPath(outline, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = DARK_RIM })
            }
            // Evenly in sRGB from the disc's top edge to its bottom edge.
            val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(
                    0f, centre - shape.radius.toFloat(), 0f, centre + shape.radius.toFloat(),
                    balloonEnd(tint, BALLOON_TOP), balloonEnd(tint, BALLOON_BOTTOM), Shader.TileMode.CLAMP,
                )
            }
            drawCircle(x, centre, shape.radius.toFloat(), fill)
            if (shape.dotGap > 0) {
                val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = tint.toInt()
                    setShadowLayer(shadowRadius(4.0), 0f, 1f, Color.argb(0.3f, 0f, 0f, 0f))
                }
                drawCircle(x, anchor, BAY_DOT_RADIUS.toFloat(), dot)
            }
            glyph(x, centre)
        }
    }

    /** A disc of [radius] around ([x], [centre]) whose sides run down to a point at [tip]. */
    private fun balloon(x: Float, centre: Float, radius: Float, tip: Float): Path {
        val reach = tip - centre
        // Where the lines from the point touch the disc, from straight down.
        val touch = Math.toDegrees(acos((radius / reach).toDouble())).toFloat()
        return Path().apply {
            arcTo(RectF(x - radius, centre - radius, x + radius, centre + radius), 90f - touch, -(360f - 2 * touch))
            lineTo(x, tip)
            close()
        }
    }

    /** A bay's balloon, measured on MapKit's: its disc, its rim, and how far the picture reaches above the bay. */
    data class BayShape(val radius: Double, val rim: Double, val point: Double, val dotGap: Double, val glyph: Double) {
        /** From the bay up to the top of the rim. */
        val above: Double get() = dotGap + point + 2 * (radius + rim)

        /** Where the balloon is, from the bay: what a tap on it touches. */
        val frame: ScreenRect
            get() = ScreenRect(-(radius + rim), -above, 2 * (radius + rim), above - dotGap + (if (dotGap > 0) BAY_DOT_RADIUS else 0.0))

        companion object {
            val rest = BayShape(radius = 14.0, rim = 2.5, point = 3.3, dotGap = 0.0, glyph = 15.0)
            val selected = BayShape(radius = 30.0, rim = 3.85, point = 12.0, dotGap = 5.7, glyph = 34.0)

            fun of(isSelected: Boolean) = if (isSelected) selected else rest
        }
    }

    private fun draw(content: PillContent): Bitmap {
        val width = pillWidth(content)
        val height = pillHeight
        val color = ScooterMapLook.dotColor(content.provider, content.isDark)
        val ink = ScooterMapLook.ink(content.provider, content.isDark)
        val text = if (content.isDark) PILL_TEXT_ON_DARK else PILL_TEXT_ON_LIGHT
        val quiet = if (content.isDark) PILL_QUIET_ON_DARK else PILL_QUIET_ON_LIGHT
        return picture(width + 2 * PILL_MARGIN, height + 2 * PILL_MARGIN) { _, _ ->
            translate(PILL_MARGIN.toFloat(), PILL_MARGIN.toFloat())
            val frame = RectF(0f, 0f, width.toFloat(), height.toFloat())
            val corner = (height / 2).toFloat()
            // The layer's shadow follows the pill's outline, whatever lies in it.
            val shadow = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                this.color = Color.TRANSPARENT
                setShadowLayer(layerShadowRadius(7.0), 0f, 4f, Color.argb(if (content.isDark) 0.3f else 0.16f, 0f, 0f, 0f))
            }
            drawRoundRect(frame, corner, corner, shadow)
            val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                // No material blurs the map under a symbol: a denser tint keeps the small text readable over it.
                this.color = if (content.isFilled) color.toInt() else if (content.isDark) PILL_ON_DARK else PILL_ON_LIGHT
            }
            drawRoundRect(frame, corner, corner, fill)
            if (!content.isFilled) {
                val border = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    style = Paint.Style.STROKE
                    strokeWidth = 1f
                    this.color = (if (content.isDark) ScooterMapLook.white else text).withAlpha(0.1)
                }
                drawRoundRect(RectF(0.5f, 0.5f, width.toFloat() - 0.5f, height.toFloat() - 0.5f), corner - 0.5f, corner - 0.5f, border)
            }
            val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = (if (content.isFilled) ink else color).toInt() }
            val dotTop = ((height - PILL_DOT) / 2).toFloat()
            if (content.isBike) {
                val square = RectF(PILL_LEADING.toFloat(), dotTop, (PILL_LEADING + PILL_DOT).toFloat(), dotTop + PILL_DOT.toFloat())
                drawRoundRect(square, PILL_BIKE_CORNER, PILL_BIKE_CORNER, dot)
            } else {
                drawCircle((PILL_LEADING + PILL_DOT / 2).toFloat(), dotTop + (PILL_DOT / 2).toFloat(), (PILL_DOT / 2).toFloat(), dot)
            }

            val name = textPaint(nameFont, (if (content.isFilled) ink else text).toInt())
            val nameLeft = PILL_LEADING + PILL_DOT + PILL_GAP
            text(content.name, name, nameLeft, (height - lineHeight(name)) / 2)
            content.time?.let { time ->
                // On the provider's colour in the full ink, which reads at 4.5 to 1 (ScooterMarkerArt.swift:369).
                val paint = textPaint(timeFont, if (content.isFilled) ink.toInt() else quiet.toInt())
                val left = nameLeft + ceil(name.measureText(content.name).toDouble()) + PILL_GAP
                text(time, paint, left, (height - lineHeight(paint)) / 2)
            }
        }
    }

    /**
     * A bike station's sign, as map.css draws the website's: the plate, 8 round, 26 tall (30 selected) and at least 28
     * wide, with a 9-point bike and the count in the app's ink, 13 points (15 selected) and tabular; under it a 2 by 7
     * stem and a 6-point foot in a 2-point ring of the ground, whose middle is the station. By day a shadow in the app's
     * colour falls under it, by night it glows in it. Empty, the plate is the ground's, ringed inside in the app's colour,
     * its bike hollow and its count in the quiet ink; closed, ringed in the quiet ink, as are its stem and foot, at 0.7.
     * A virtual station's edge is dashed in the app's colour 2 points out. Selected, a 3-point gap of the ground and
     * a 3-point blue ring go round it.
     */
    private fun draw(key: StationKey): Bitmap {
        val plateWidth = stationPlateWidth(key)
        val plateHeight = stationPlateHeight(key)
        val width = plateWidth + 2 * STATION_MARGIN
        val height = stationPictureHeight(key)
        val color = ScooterMapLook.dotColor(key.provider, key.isDark)
        val ink = ScooterMapLook.ink(key.provider, key.isDark)
        val glowShare = ScooterMapLook.glowShare(key.provider, key.isDark)
        val ground = if (key.isDark) ScooterMapLook.darkGround else ScooterMapLook.white
        val quiet = if (key.isDark) PILL_QUIET_ON_DARK else PILL_QUIET_ON_LIGHT
        val hollow = key.state != StationKey.State.Bikes
        val closed = key.state == StationKey.State.Closed
        val edge = if (closed) quiet else color
        fun fill(argb: Long, alpha: Double = 1.0) = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = argb.withAlpha(alpha) }
        fun stroke(argb: Long, width: Float) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = width
            this.color = argb.toInt()
        }
        fun RectF.grown(by: Double) = RectF(left - by.toFloat(), top - by.toFloat(), right + by.toFloat(), bottom + by.toFloat())

        return picture(width, height) { x, _ ->
            // Closed, all of it is faded.
            if (closed) saveLayerAlpha(0f, 0f, width.toFloat(), height.toFloat(), (255 * STATION_CLOSED_ALPHA).roundToInt())
            val top = STATION_MARGIN.toFloat()
            val plate = RectF(x - (plateWidth / 2).toFloat(), top, x + (plateWidth / 2).toFloat(), top + plateHeight.toFloat())
            val corner = STATION_CORNER.toFloat()

            // The stem, and the foot in its ring of the ground, whose middle is the station.
            val footY = plate.bottom + STATION_FOOT_CENTRE.toFloat()
            drawCircle(x, footY, (STATION_FOOT / 2 + STATION_FOOT_RING).toFloat(), fill(ground))
            drawRect(x - (STATION_STEM_WIDTH / 2).toFloat(), plate.bottom, x + (STATION_STEM_WIDTH / 2).toFloat(), plate.bottom + STATION_STEM.toFloat(), fill(edge))
            drawCircle(x, footY, (STATION_FOOT / 2).toFloat(), fill(edge))

            // Its light, under a plate with bikes: by day a shadow in its colour, by night a glow around it; the
            // selected one's falls under it by day and night. A parking spot's has none by day.
            if (!hollow) {
                val light = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = Color.TRANSPARENT }
                val spread = when {
                    key.isSelected -> {
                        light.setShadowLayer(shadowRadius(14.0), 0f, 4f, shadowColor(color, own = 0.45))
                        4.0
                    }
                    key.isDark && key.isVirtual -> {
                        light.setShadowLayer(shadowRadius(14.0), 0f, 0f, color.withAlpha(0.45 * glowShare))
                        2.0
                    }
                    key.isDark -> {
                        light.setShadowLayer(shadowRadius(16.0), 0f, 0f, color.withAlpha(0.55 * glowShare))
                        3.0
                    }
                    !key.isVirtual -> {
                        light.setShadowLayer(shadowRadius(9.0), 0f, 3f, shadowColor(color, own = 0.5))
                        0.0
                    }
                    else -> null
                }
                if (spread != null) drawRoundRect(plate.grown(spread), corner + spread.toFloat(), corner + spread.toFloat(), light)
            }
            // Its rings: the selection's blue outside a gap of the ground, the dashed edge of a parking spot, or the
            // ground's ring that parts it from the map.
            when {
                key.isSelected -> {
                    drawRoundRect(plate.grown(6.0), corner + 6, corner + 6, fill(ScooterMapLook.selectionRing))
                    drawRoundRect(plate.grown(3.0), corner + 3, corner + 3, fill(ground))
                }
                key.isVirtual -> {
                    val dashes = stroke(color, 2f).apply { pathEffect = DashPathEffect(floatArrayOf(STATION_DASH, STATION_DASH_GAP), 0f) }
                    drawRoundRect(plate.grown(3.0), corner + 3, corner + 3, dashes)
                }
                else -> {
                    val ring = if (key.isDark && !hollow) 1.5 else 2.0
                    drawRoundRect(plate.grown(ring), corner + ring.toFloat(), corner + ring.toFloat(), fill(ground))
                }
            }
            // The plate, hollow with a ring inside it when it has no bike to rent.
            drawRoundRect(plate, corner, corner, fill(if (hollow) ground else color))
            if (hollow) drawRoundRect(plate.grown(-1.0), corner - 1, corner - 1, stroke(edge, 2f))

            // A bike, drawn as a free one is, a small square, then the count.
            val text = if (hollow) quiet else ink
            val bikeLeft = plate.left + STATION_PADDING.toFloat()
            val bikeTop = plate.centerY() - (STATION_BIKE / 2).toFloat()
            val bike = RectF(bikeLeft, bikeTop, bikeLeft + STATION_BIKE.toFloat(), bikeTop + STATION_BIKE.toFloat())
            if (key.state == StationKey.State.Empty) {
                drawRoundRect(bike.grown(-0.75), STATION_BIKE_CORNER - 0.75f, STATION_BIKE_CORNER - 0.75f, stroke(text, 1.5f))
            } else {
                drawRoundRect(bike, STATION_BIKE_CORNER, STATION_BIKE_CORNER, fill(text, 0.9))
            }
            val count = textPaint(stationFont(key), text.toInt()).apply { letterSpacing = STATION_LETTER_SPACING }
            text(key.count, count, (bike.right + STATION_GAP).toDouble(), plate.centerY() - lineHeight(count) / 2)
            if (closed) restore()
        }
    }

    /** The light around a dot: strongest under it and gone at the edge of the picture. */
    private fun Canvas.draw(glow: Glow, color: Long, x: Float, y: Float) {
        val peak = glow.alpha * (1 - exp(-glow.radius * glow.radius / (2 * glow.blur * glow.blur)))
        val colors = IntArray(GLOW_STEPS + 1)
        val stops = FloatArray(GLOW_STEPS + 1)
        for (step in 0..GLOW_STEPS) {
            val position = step.toDouble() / GLOW_STEPS
            val distance = position * glow.extent
            val fall = exp(-distance * distance / (2 * glow.spread * glow.spread))
            colors[step] = color.withAlpha(if (step == GLOW_STEPS) 0.0 else peak * fall)
            stops[step] = position.toFloat()
        }
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = RadialGradient(x, y, glow.extent.toFloat(), colors, stops, Shader.TileMode.CLAMP)
        }
        drawCircle(x, y, glow.extent.toFloat(), paint)
    }

    companion object {
        /**
         * A picture with what it shows grown to [scale] of its size about its middle, as a layer's transform.scale
         * grows it about its anchor, in a picture of the same size and pixel ratio (MAP-119). Whole, it is the
         * picture itself. Drawn [into] a bitmap of the picture's size if given one, cleared first.
         */
        fun grown(picture: Bitmap, scale: Double, into: Bitmap? = null): Bitmap {
            if (scale >= 1.0) return picture
            val bitmap = into?.apply { eraseColor(Color.TRANSPARENT) } ?: createBitmap(picture.width, picture.height)
            require(bitmap.width == picture.width && bitmap.height == picture.height) { "a ${bitmap.width}x${bitmap.height} bitmap for a ${picture.width}x${picture.height} picture" }
            bitmap.density = picture.density
            Canvas(bitmap).apply {
                scale(scale.toFloat(), scale.toFloat(), picture.width / 2f, picture.height / 2f)
                drawBitmap(picture, 0f, 0f, Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG))
            }
            return bitmap
        }

        /**
         * A picture with what it shows grown or shrunk to [scale] of its size about its middle, as a layer's
         * transform.scale does (ScooterLastSeenView), in a larger picture with room for it to grow to [largest]: of one
         * size whatever the scale, so that MapLibre draws each in the place of the last under one name without laying
         * anything out again, as for the light-up's [grown] copies. At its own size, its pixels are the picture's.
         * Drawn [into] a bitmap of that size if given one, cleared first.
         */
        fun breathing(picture: Bitmap, scale: Double, largest: Double, into: Bitmap? = null): Bitmap {
            val room = breathingRoom(picture, largest)
            val width = picture.width + 2 * room
            val height = picture.height + 2 * room
            val bitmap = into?.apply { eraseColor(Color.TRANSPARENT) } ?: createBitmap(width, height)
            require(bitmap.width == width && bitmap.height == height) { "a ${bitmap.width}x${bitmap.height} bitmap for a ${width}x$height picture" }
            bitmap.density = picture.density
            Canvas(bitmap).apply {
                translate(room.toFloat(), room.toFloat())
                if (scale != 1.0) scale(scale.toFloat(), scale.toFloat(), picture.width / 2f, picture.height / 2f)
                drawBitmap(picture, 0f, 0f, Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG))
            }
            return bitmap
        }

        /** The pixels a [breathing] picture has on each side of the picture it grows, for it to grow to [largest]. */
        fun breathingRoom(picture: Bitmap, largest: Double): Int = ceil(max(picture.width, picture.height) * (largest - 1) / 2 - 1e-9).toInt()

        /**
         * A faded scooter's dot, smaller than the others' dots, which stand out over it, as on the web: a circle layer
         * draws it (ScooterMarkerLayers.fadedDots), with its ring.
         */
        const val LAST_SEEN_DIAMETER: Double = 10.0

        /** The room around a pill's frame in its picture, for its shadow. */
        const val PILL_MARGIN: Double = 20.0

        /** Zooming through every scale draws many sizes; they are not all kept. */
        private const val MAXIMUM_DOTS = 600
        private const val GLOW_STEPS = 10

        private const val PILL_LEADING = 8.0
        private const val PILL_TRAILING = 10.0
        private const val PILL_GAP = 6.0
        private const val PILL_DOT = 7.0
        private const val PILL_BIKE_CORNER = 2f

        private const val BAY_MARGIN = 6.0

        /** A bike station's sign, as map.css's .station-* (the website's). */
        private const val STATION_HEIGHT = 26.0
        private const val STATION_SELECTED_HEIGHT = 30.0
        private const val STATION_MIN_WIDTH = 28.0
        private const val STATION_PADDING = 7.0
        private const val STATION_BIKE = 9.0
        private const val STATION_BIKE_CORNER = 2.5f
        private const val STATION_GAP = 4.0
        private const val STATION_CORNER = 8.0
        private const val STATION_STEM = 7.0
        private const val STATION_STEM_WIDTH = 2.0
        private const val STATION_FOOT = 6.0
        private const val STATION_FOOT_RING = 2.0

        /** From the plate's bottom to the foot's middle, the station: the stem and half the foot. */
        private const val STATION_FOOT_CENTRE = STATION_STEM + STATION_FOOT / 2
        private const val STATION_DASH = 5f
        private const val STATION_DASH_GAP = 3f
        private const val STATION_LETTER_SPACING = -0.02f
        private const val STATION_CLOSED_ALPHA = 0.7

        /** Room around the plate for its rings and its glow. */
        private const val STATION_MARGIN = 24.0

        /** What a touch takes at least: 44 points, reaching 3 below the station, as the website's icon. */
        private const val STATION_TARGET = 44.0
        private const val STATION_TARGET_BELOW = 3.0
        private const val BAY_SHADOW_BLUR = 8.0
        private const val BAY_DOT_RADIUS = 3.0

        /**
         * UIColor.systemBlue as iOS 26 made it, the balloon's tint without a provider, and its accessible variants
         * with Increase Contrast (UI-346, ui347): ScootColors' accent in each look.
         */
        fun systemBlue(look: BalloonLook): Long = when {
            look.highContrast && look.isDark -> 0xFF5CB8FF
            look.highContrast -> 0xFF1E6EF4
            look.isDark -> 0xFF0091FF
            else -> 0xFF0088FF
        }

        /** The balloon's rim by night, #222834 at 0.81 over the map (ui347); by day it is white. */
        private val DARK_RIM = Color.argb(207, 0x22, 0x28, 0x34)

        private val RAISED_DARK = Color.argb(1f, 0.086f, 0.102f, 0.141f)
        private val COUNT_ON_DARK = Color.argb(1f, 0.957f, 0.961f, 0.969f)
        private val COUNT_ON_LIGHT = Color.argb(1f, 0.063f, 0.075f, 0.102f)
        private val PILL_TEXT_ON_DARK = rgb(0.957, 0.961, 0.969)
        private val PILL_TEXT_ON_LIGHT = rgb(0.063, 0.075, 0.102)
        private val PILL_QUIET_ON_DARK = rgb(0.639, 0.659, 0.702)
        private val PILL_QUIET_ON_LIGHT = rgb(0.4, 0.439, 0.502)

        /** The iPhone's tint over its material is 0.62 and 0.66 (MAP-106). */
        private val PILL_ON_DARK = Color.argb(0.85f, 0.063f, 0.075f, 0.102f)
        private val PILL_ON_LIGHT = Color.argb(0.88f, 1f, 1f, 1f)

        /** The dark of the shadows, mixed into the dot's colour. */
        private val SHADE = doubleArrayOf(0.063, 0.075, 0.102)

        private fun rgb(red: Double, green: Double, blue: Double): Long =
            (0xFF shl 24 or (channel(red) shl 16) or (channel(green) shl 8) or channel(blue)).toLong() and 0xFFFFFFFF

        private fun channel(value: Double): Int = (value * 255).roundToInt().coerceIn(0, 255)

        private fun Long.withAlpha(alpha: Double): Int = (channel(alpha) shl 24) or (this and 0xFFFFFF).toInt()

        /** How far CIE L* rises at the top of a balloon's disc and falls at its bottom, in every look (ui347). */
        private const val BALLOON_TOP = 9.85
        private const val BALLOON_BOTTOM = -10.30

        /** An sRGB channel, 0 to 1, in linear light. */
        private fun decode(value: Double): Double = if (value <= 0.04045) value / 12.92 else ((value + 0.055) / 1.055).pow(2.4)

        /** A channel in linear light, 0 to 1, in sRGB. */
        private fun encode(value: Double): Double = if (value <= 0.0031308) 12.92 * value else 1.055 * value.pow(1 / 2.4) - 0.055

        /** CIE L*, 0 to 100, of a colour in linear light. */
        private fun lightnessStar(red: Double, green: Double, blue: Double): Double {
            val y = 0.2126 * red + 0.7152 * green + 0.0722 * blue
            return if (y <= 216.0 / 24389) y * 24389 / 27 else 116 * Math.cbrt(y) - 16
        }

        /**
         * One end of a balloon's disc in [tint], as MapKit draws it on iOS 27 for every tint measured, the providers'
         * and the system's blue in each look (ui347): the tint's HSL taken in linear light, its hue and saturation
         * kept, and its lightness moved until CIE L* has changed by [change].
         */
        internal fun balloonEnd(tint: Long, change: Double): Int {
            val linear = listOf(16, 8, 0).map { decode((tint shr it and 0xFF) / 255.0) }
            val most = linear.max()
            val least = linear.min()
            val lightness = (most + least) / 2
            val saturation = if (most == least) 0.0 else (most - least) / (1 - abs(2 * lightness - 1))
            val share = linear.map { if (most == least) 0.5 else (it - least) / (most - least) }
            fun at(l: Double) = share.map { l + (1 - abs(2 * l - 1)) * saturation * (it - 0.5) }
            val goal = lightnessStar(linear[0], linear[1], linear[2]) + change
            var low = 0.0
            var high = 1.0
            // L* only rises with the lightness at a hue and saturation kept, so halving finds it.
            repeat(40) {
                val middle = (low + high) / 2
                val c = at(middle)
                if (lightnessStar(c[0], c[1], c[2]) < goal) low = middle else high = middle
            }
            val (red, green, blue) = at((low + high) / 2).map { (encode(it.coerceIn(0.0, 1.0)) * 255).roundToInt() }
            return Color.rgb(red, green, blue)
        }

        /**
         * Core Graphics' shadow blur, as the radius Android blurs a shadow by. Core Graphics' blur of b points is a
         * bell about 0.47 b wide, as measured on the Mac; Android's of r is 0.57735 r + 0.5 wide (its
         * convertRadiusToSigma), both in the units the picture is drawn in.
         */
        fun shadowRadius(blur: Double): Float = max(0.0, (0.47 * blur - 0.5) / 0.57735).toFloat()

        /** A layer's shadowRadius is Core Graphics' blur of twice as much, as measured on the Mac. */
        fun layerShadowRadius(radius: Double): Float = shadowRadius(2 * radius)

        /** The dot's colour, a little over half, with a dark shade. */
        private fun shadowColor(color: Long, own: Double = 0.55): Int {
            val dark = (1 - own) * 0.35
            val total = own + dark
            fun part(shift: Int, index: Int) = ((color shr shift and 0xFF) / 255.0 * own + SHADE[index] * dark) / total
            return Color.argb(total.toFloat(), part(16, 0).toFloat(), part(8, 1).toFloat(), part(0, 2).toFloat())
        }

        /**
         * A bike's corner, in parts of its half side: 0.28 of its side, as on the website and the iPhone. Square enough
         * to tell from a scooter's disc at the far zooms' few points, round enough to stay of a piece with them.
         */
        private const val BIKE_CORNER = 0.56

        private val ScooterProvider?.part: String get() = this?.rawValue ?: "none"
        private val Boolean.part: String get() = if (this) "1" else "0"
    }
}
