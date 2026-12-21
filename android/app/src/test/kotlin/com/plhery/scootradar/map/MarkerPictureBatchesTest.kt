package com.plhery.scootradar.map

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The markers' pictures go to the style a few at a time, never more bytes in one call than MapLibre is to copy. */
class MarkerPictureBatchesTest {
    private val most = ScooterMarkers.MOST_PICTURE_BYTES

    /**
     * The dark look coming on over Paris zoomed out, as the emulator drew it at twice the pixels of a point: 249 new
     * pictures, 36 MB, which went to the style in one call. At a phone's 2.625 they are 1.72 times the bytes.
     */
    @Test
    fun aLookChangesPicturesGoInCallsOfAtMostAMegabyte() {
        for (scale in listOf(1.0, 1.72)) {
            val sizes = List(249) { index -> ((40 + index % 117) * 1024 * scale).toInt() }
            val batches = ScooterMarkers.batches(sizes, most) { it }
            // Every picture, once, in its order.
            assertEquals(sizes, batches.flatten())
            for (batch in batches) assertTrue(batch.sum() <= most)
            // No call smaller than it need be: each but the last takes as many as fit.
            for ((batch, next) in batches.zipWithNext()) assertTrue(batch.sum() + next.first() > most)
        }
    }

    @Test
    fun aPictureLargerThanACallGoesAloneAndNoneIsLeftOut() {
        val sizes = listOf(100, most + 1, 200, most, 1)
        assertEquals(listOf(listOf(100), listOf(most + 1), listOf(200), listOf(most), listOf(1)), ScooterMarkers.batches(sizes, most) { it })
        assertEquals(emptyList<List<Int>>(), ScooterMarkers.batches(emptyList<Int>(), most) { it })
        assertEquals(listOf(listOf(1, 2, 3)), ScooterMarkers.batches(listOf(1, 2, 3), most) { it })
    }
}
