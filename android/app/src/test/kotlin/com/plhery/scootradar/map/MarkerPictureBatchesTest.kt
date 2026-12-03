package com.plhery.scootradar.map

import android.graphics.Bitmap
import androidx.core.graphics.createBitmap
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.core.generated.ScooterProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.GraphicsMode

/**
 * The markers' pictures go to the style a few megabytes at a time: MapLibre copies every picture of a call onto the Java
 * heap before handing them over, and 1.5.2 ran out of memory there with all of a write's in one call.
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class MarkerPictureBatchesTest {
    /** Every picture is in one batch, under its own name, and none is sent twice. */
    private fun assertSentOnce(pictures: Map<String, Bitmap>, batches: List<Map<String, Bitmap>>) {
        assertEquals(pictures.size, batches.sumOf { it.size })
        for (batch in batches) for ((name, picture) in batch) assertSame(name, pictures.getValue(name), picture)
    }

    @Test
    fun aTabletsCountsAfterAZoomGoInBatchesOfAtMostFourMegabytes() {
        // Dark counts of four digits on a Xiaomi Pad 7's 2.5 pixels a point, 106 points with their glow: 274 KB each.
        val art = ScooterMarkerArt(2.5f, MarkerFonts.of(ApplicationProvider.getApplicationContext()))
        val pictures = (1_000 until 1_040).associate { count ->
            val key = ScooterMarkerArt.ClusterKey(ScooterProvider.entries[count % ScooterProvider.entries.size], 44.0, isDark = true, count = "$count")
            key.id to art.clusterImage(key)
        }
        assertEquals(265 * 265 * 4, pictures.values.first().byteCount)
        val batches = ScooterMarkers.batches(pictures)
        assertSentOnce(pictures, batches)
        assertEquals(3, batches.size)
        for (batch in batches) assertTrue("${batch.size} pictures", batch.values.sumOf { it.byteCount.toLong() } <= ScooterMarkers.MOST_BYTES_SENT)
    }

    @Test
    fun aPictureLargerThanABatchGoesAlone() {
        val small = (0 until 5).associate { "small/$it" to createBitmap(100, 100) }
        val large = createBitmap(200, 200)
        val pictures = LinkedHashMap<String, Bitmap>().apply {
            putAll(small.entries.take(2).associate { it.toPair() })
            put("large", large)
            putAll(small.entries.drop(2).associate { it.toPair() })
        }
        // 40,000 bytes each, and 160,000 for the large one, in batches of 100,000.
        val batches = ScooterMarkers.batches(pictures, most = 100_000)
        assertSentOnce(pictures, batches)
        assertEquals(listOf(listOf("small/0", "small/1"), listOf("large"), listOf("small/2", "small/3"), listOf("small/4")), batches.map { it.keys.sorted() })
    }

    @Test
    fun noPicturesAreNoCall() {
        assertEquals(emptyList<Map<String, Bitmap>>(), ScooterMarkers.batches(emptyMap()))
    }
}
