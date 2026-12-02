package com.plhery.scootradar.map

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.graphics.PointF
import android.os.SystemClock
import android.util.Log
import android.view.Choreographer
import android.view.InputDevice
import android.view.MotionEvent
import android.view.animation.AccelerateDecelerateInterpolator
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import org.maplibre.android.camera.CameraUpdateFactory
import org.maplibre.android.maps.MapLibreMap
import org.maplibre.android.maps.MapView
import kotlin.coroutines.resume
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

// ScooterMapTour from ios/ScootRadar/Views/ScooterMapView.swift.

/**
 * A walk of the map's camera to measure its smoothness by, in the builds that read launch arguments (debug and the
 * benchmark build): launched with the extra `MapTour <seconds>`, the map waits that long, then is panned by a finger
 * drawn across 70% of its width, brought closer by two fingers spread 2.5 times apart and turned by two turned by 70°,
 * and back after each, three times over, 1.6 s each way with a rest after, as the iPhone's tour moves its camera. The
 * touches go to MapLibre's own gestures, so that the map takes them as a hand's: at rest only once each has ended. It
 * logs (tag MapTour) the frames of the main thread that came late and those it missed, by kind of move, and the
 * longest; the frames MapLibre drew in the same time, which TextureView mode draws on its own GL thread, with the
 * mean and longest it took to draw one; the main thread's CPU time in each kind of move; and what the markers wrote
 * to MapLibre (android/README.md, "Smoothness").
 */
internal class MapTour private constructor(
    private val map: MapLibreMap,
    private val view: MapView,
    private val markers: () -> Int,
    /** The markers' writes so far, by source, and the pictures they sent (ScooterMarkers.sourceWrites). */
    private val writes: () -> Map<String, Int>,
) {
    /** The markers' writes made during each kind of move and the rest after it. */
    private val written = HashMap<String, HashMap<String, Int>>()
    private var phase = "rest"
        set(value) {
            // The main thread's own work, by kind of move: what the app does, whatever the GPU it waits for.
            val now = SystemClock.currentThreadTimeMillis()
            busy[field] = (busy[field] ?: 0L) + now - busySince
            busySince = now
            field = value
        }
    private val busy = HashMap<String, Long>()
    private var busySince = 0L
    private var last = 0L
    private var period = 1e9 / 60
    private var frames = 0
    private var late = 0
    private val missed = HashMap<String, Int>()
    private var worst = 0L
    private var running = false

    /** MapLibre's frames drawn, by kind of move, and the longest one's encoding and rendering, in ms. */
    private val drawn = HashMap<String, Int>()
    private val uiFrames = HashMap<String, Int>()
    private var worstDrawn = 0.0
    private var drawnTotal = 0.0

    private val tick = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
            if (!running) return
            if (last > 0) {
                val gap = frameTimeNanos - last
                frames += 1
                uiFrames[phase] = (uiFrames[phase] ?: 0) + 1
                if (gap > worst) worst = gap
                if (gap > period * 1.5) {
                    late += 1
                    missed[phase] = (missed[phase] ?: 0) + (gap / period).roundToInt() - 1
                }
            }
            last = frameTimeNanos
            Choreographer.getInstance().postFrameCallback(this)
        }
    }

    private val rendered = MapView.OnDidFinishRenderingFrameListener { _, encoding, rendering ->
        if (!running) return@OnDidFinishRenderingFrameListener
        drawn[phase] = (drawn[phase] ?: 0) + 1
        val ms = (encoding + rendering) * 1000
        drawnTotal += ms
        if (ms > worstDrawn) worstDrawn = ms
    }

    private suspend fun run() {
        @Suppress("DEPRECATION")
        val rate = view.display?.refreshRate ?: 60f
        period = 1e9 / rate
        Log.i(TAG, "MapTour start: ${markers()} markers, zoom ${"%.2f".format(map.cameraPosition.zoom)}, ${rate.roundToInt()} Hz")
        running = true
        busySince = SystemClock.currentThreadTimeMillis()
        view.addOnDidFinishRenderingFrameListener(rendered)
        Choreographer.getInstance().postFrameCallback(tick)
        val started = SystemClock.uptimeMillis()
        val width = view.width.toFloat()
        val centre = PointF(width / 2, view.height / 2f)
        // A finger drawn across 70% of the map's width, two spread apart 2.5 times, and two turned by 70° about the
        // middle, each and back, as a hand moves the map: MapLibre's own gestures move it, as they would a rider's.
        val pan = { f: Float -> listOf(PointF(centre.x + width * 0.35f - width * 0.7f * f, centre.y)) }
        val zoom = { f: Float ->
            val half = width * (0.1f + 0.15f * f)
            listOf(PointF(centre.x - half, centre.y), PointF(centre.x + half, centre.y))
        }
        val turn = { f: Float ->
            val angle = Math.toRadians(70.0 * f)
            val dx = (cos(angle) * width * 0.25).toFloat()
            val dy = (sin(angle) * width * 0.25).toFloat()
            listOf(PointF(centre.x - dx, centre.y - dy), PointF(centre.x + dx, centre.y + dy))
        }
        val home = map.cameraPosition
        repeat(3) {
            // Each round from where the first began: a gesture's thresholds leave the map a little off where it began.
            phase = "rest"
            map.moveCamera(CameraUpdateFactory.newCameraPosition(home))
            delay(REST_MS)
            for ((kind, fingers) in listOf("pan" to pan, "zoom" to zoom, "turn" to turn)) {
                phase = kind
                gesture { fingers(it) }
                gesture { fingers(1 - it) }
            }
        }
        phase = "rest"
        running = false
        view.removeOnDidFinishRenderingFrameListener(rendered)
        val seconds = (SystemClock.uptimeMillis() - started) / 1000.0
        val drawnCount = drawn.values.sum()
        Log.i(
            TAG,
            "MapTour done: $frames frames, $late late, ${missed.values.sum()} missed " +
                "(pan ${missed["pan"] ?: 0}, zoom ${missed["zoom"] ?: 0}, turn ${missed["turn"] ?: 0}), " +
                "worst ${"%.1f".format(worst / 1e6)} ms; MapLibre drew $drawnCount frames " +
                "(pan ${drawn["pan"] ?: 0}, zoom ${drawn["zoom"] ?: 0}, turn ${drawn["turn"] ?: 0} " +
                "of ${uiFrames["pan"] ?: 0}, ${uiFrames["zoom"] ?: 0}, ${uiFrames["turn"] ?: 0}), " +
                "mean ${"%.1f".format(if (drawnCount > 0) drawnTotal / drawnCount else 0.0)} ms, " +
                "worst ${"%.1f".format(worstDrawn)} ms; ${"%.1f".format(seconds)} s; ${markers()} markers, " +
                "zoom ${"%.2f".format(map.cameraPosition.zoom)}, bearing ${"%.1f".format(map.cameraPosition.bearing)}",
        )
        Log.i(
            TAG,
            "MapTour main thread busy: pan ${busy["pan"] ?: 0} ms, zoom ${busy["zoom"] ?: 0} ms, " +
                "turn ${busy["turn"] ?: 0} ms, at rest ${busy["rest"] ?: 0} ms",
        )
        for ((kind, counts) in written) Log.i(TAG, "MapTour writes in $kind: ${counts.filterValues { it > 0 }.toSortedMap()}")
    }

    /**
     * A touch of one or two fingers, at [fingers] (0) as it begins and moved to [fingers] (1) over 1.6 s, eased in and
     * out, a step at each frame, as a touch screen reports one; held still for a moment before it lifts, so that the
     * map is not flung on, and then a rest.
     */
    private suspend fun gesture(fingers: (Float) -> List<PointF>) {
        val before = writes()
        try {
            touchAndRest(fingers)
        } finally {
            val into = written.getOrPut(phase) { HashMap() }
            for ((key, count) in writes()) into[key] = (into[key] ?: 0) + count - (before[key] ?: 0)
        }
    }

    private suspend fun touchAndRest(fingers: (Float) -> List<PointF>) {
        val down = SystemClock.uptimeMillis()
        val first = fingers(0f)
        touch(MotionEvent.ACTION_DOWN, down, first.take(1))
        if (first.size > 1) touch(MotionEvent.ACTION_POINTER_DOWN or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT), down, first)
        suspendCancellableCoroutine { going ->
            val animator = ValueAnimator.ofFloat(0f, 1f).apply {
                duration = MOVE_MS
                interpolator = AccelerateDecelerateInterpolator()
                addUpdateListener { touch(MotionEvent.ACTION_MOVE, down, fingers(it.animatedValue as Float)) }
                addListener(object : AnimatorListenerAdapter() {
                    override fun onAnimationEnd(animation: Animator) {
                        if (going.isActive) going.resume(Unit)
                    }
                })
            }
            going.invokeOnCancellation { animator.cancel() }
            animator.start()
        }
        val last = fingers(1f)
        repeat(HELD_STEPS) {
            delay(HELD_MS / HELD_STEPS)
            touch(MotionEvent.ACTION_MOVE, down, last)
        }
        if (last.size > 1) touch(MotionEvent.ACTION_POINTER_UP or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT), down, last)
        touch(MotionEvent.ACTION_UP, down, last.take(1))
        delay(REST_MS)
    }

    private fun touch(action: Int, down: Long, points: List<PointF>) {
        val properties = Array(points.size) { i ->
            MotionEvent.PointerProperties().apply {
                id = i
                toolType = MotionEvent.TOOL_TYPE_FINGER
            }
        }
        val coordinates = Array(points.size) { i ->
            MotionEvent.PointerCoords().apply {
                x = points[i].x
                y = points[i].y
                pressure = 1f
                size = 1f
            }
        }
        val event = MotionEvent.obtain(
            down, SystemClock.uptimeMillis(), action, points.size, properties, coordinates, 0, 0, 1f, 1f, 0, 0,
            InputDevice.SOURCE_TOUCHSCREEN, 0,
        )
        view.dispatchTouchEvent(event)
        event.recycle()
    }

    companion object {
        const val TAG = "MapTour"
        private const val MOVE_MS = 1_600L
        private const val REST_MS = 800L

        /** How long the fingers rest before they lift, and in how many reports. */
        private const val HELD_MS = 160L
        private const val HELD_STEPS = 8

        /** Starts the tour [delay] seconds from now, if one was asked for. */
        fun start(
            delay: Double?,
            map: MapLibreMap,
            view: MapView,
            scope: CoroutineScope,
            markers: () -> Int,
            writes: () -> Map<String, Int>,
        ): Job? {
            if (delay == null || !(delay > 0)) return null
            return scope.launch {
                delay((delay * 1000).toLong())
                MapTour(map, view, markers, writes).run()
            }
        }
    }
}
