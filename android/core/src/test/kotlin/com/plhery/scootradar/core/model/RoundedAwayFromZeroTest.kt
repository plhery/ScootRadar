package com.plhery.scootradar.core.model

import org.junit.Assert.assertEquals
import org.junit.Test
import java.math.BigDecimal
import java.math.RoundingMode
import kotlin.random.Random

class RoundedAwayFromZeroTest {
    /** What it gave when it rounded through a BigDecimal, which it must still give. */
    private fun throughDecimal(x: Double): Double =
        if (x.isFinite()) BigDecimal(x).setScale(0, RoundingMode.HALF_UP).toDouble() else x

    private fun assertSame(x: Double) {
        // Their bits tell -0.0 from 0.0, and NaN's.
        assertEquals("$x", throughDecimal(x).toRawBits(), x.roundedAwayFromZero().toRawBits())
    }

    @Test
    fun halvesGoAwayFromZero() {
        val cases = mapOf(
            0.5 to 1.0, 1.5 to 2.0, 2.5 to 3.0, -0.5 to -1.0, -2.5 to -3.0,
            0.49999999999999994 to 0.0, -0.49999999999999994 to 0.0, 1.4999999999999998 to 1.0,
            2.4 to 2.0, 2.6 to 3.0, -2.6 to -3.0, 0.0 to 0.0, -0.0 to 0.0, -0.3 to 0.0,
        )
        for ((x, rounded) in cases) assertEquals("$x", rounded.toRawBits(), x.roundedAwayFromZero().toRawBits())
    }

    @Test
    fun itRoundsAsABigDecimalDid() {
        val edges = listOf(
            Double.NaN, Double.POSITIVE_INFINITY, Double.NEGATIVE_INFINITY, Double.MAX_VALUE, -Double.MAX_VALUE,
            Double.MIN_VALUE, -Double.MIN_VALUE, 4_503_599_627_370_495.5, -4_503_599_627_370_495.5,
            4_503_599_627_370_496.0, 9_007_199_254_740_993.0, 0.5000000000000001, Math.nextDown(0.5), Math.nextUp(0.5),
        )
        for (x in edges) assertSame(x)
        val random = Random(7)
        repeat(200_000) {
            assertSame((random.nextDouble() - 0.5) * 200)
            assertSame(random.nextInt(-400, 400) / 2.0)
            assertSame(Double.fromBits(random.nextLong()))
        }
    }
}
