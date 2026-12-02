package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.JvmOnly
import java.math.BigDecimal
import java.math.RoundingMode
import java.text.NumberFormat
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlin.math.floor

// Lengths, dates, times and lists as Foundation writes them on the iPhone. Each goes through a hook the app
// sets to Android's own ICU data, as ScooterNumberFormat does for numbers; the defaults read the JDK's CLDR
// data, for the tests and the JVM.

/** Locale.MeasurementSystem */
enum class ScooterMeasurementSystem(
    /** The value of the `ms` keyword that names it in a locale: "en-US-u-ms-metric". */
    val keyword: String,
) {
    Metric("metric"),
    /** Miles and feet. */
    Us("ussystem"),
    /** Miles and yards. */
    Uk("uksystem"),
}

/**
 * Locale.measurementSystem: the one the locale names ("en-US-u-ms-metric", as Android 16's Measurement system
 * setting names it), or else its region's: miles and feet in the US, Liberia and Myanmar, as the website writes
 * them there and the iPhone writes miles outside the UK, miles and yards in the UK, metres everywhere else. A
 * locale without a region measures in metres, English too, as the website writes a language without one
 * (formatLocale.ts): the map's riders are in Europe. This is the only rule: the map's scale reads it too.
 */
val Locale.measurementSystem: ScooterMeasurementSystem
    get() {
        val named = getUnicodeLocaleType("ms")
        ScooterMeasurementSystem.entries.firstOrNull { it.keyword == named }?.let { return it }
        return when (country) {
            "US", "LR", "MM" -> ScooterMeasurementSystem.Us
            "GB" -> ScooterMeasurementSystem.Uk
            else -> ScooterMeasurementSystem.Metric
        }
    }

/** The units of UnitLength the app writes lengths in. */
enum class ScooterLengthUnit { Meters, Kilometers, Feet, Yards, Miles }

object ScooterMeasureFormat {
    /**
     * A length in its unit, abbreviated, as Measurement.formatted(.measurement(width: .abbreviated, usage:
     * .asProvided)) writes it in the locale: "1,000 ft", "0.62 mi", "1.3 km", "320 m" in French. The value
     * comes rounded and is written with all its decimals and the locale's grouping. The app sets one that
     * reads Android's ICU (MeasureFormat, short width), as Foundation reads the iPhone's.
     */
    @Volatile
    var length: (value: BigDecimal, unit: ScooterLengthUnit, locale: Locale) -> String = ::jvmLength

    /** The units' short names as Foundation writes them in the app's languages. */
    private fun jvmLength(value: BigDecimal, unit: ScooterLengthUnit, locale: Locale): String {
        val number = NumberFormat.getNumberInstance(locale).apply {
            minimumFractionDigits = 0
            maximumFractionDigits = maxOf(0, value.scale())
            roundingMode = RoundingMode.HALF_EVEN
        }.format(value)
        val separator = when {
            locale.language == "fr" && locale.country == "CA" -> "\u00A0"
            locale.language == "fr" -> "\u202F"
            else -> " "
        }
        val name = when (unit) {
            ScooterLengthUnit.Meters -> "m"
            ScooterLengthUnit.Kilometers -> "km"
            ScooterLengthUnit.Feet -> when (locale.language) {
                "fr" -> "pi"
                "nb", "no" -> "fot"
                "is" -> "fet"
                else -> "ft"
            }
            ScooterLengthUnit.Yards -> if (locale.language == "nb" || locale.language == "no") "yard" else "yd"
            ScooterLengthUnit.Miles -> when (locale.language) {
                "nb", "no" -> if (value.compareTo(BigDecimal.ONE) == 0 && value.scale() <= 0) "mile" else "miles"
                "is" -> "mí"
                else -> "mi"
            }
        }
        return number + separator + name
    }
}

object ScooterDateFormat {
    /**
     * TimeZone.current: the phone's time zone, read each time as Foundation's autoupdating one is. Tests
     * set their own.
     */
    @Volatile
    var timeZone: () -> ZoneId = ZoneId::systemDefault

    /**
     * The instant as Date.FormatStyle writes the fields it is given, by the locale's pattern for the ICU
     * skeleton in the zone: "jm" for the time ("4:13 PM", "16:13"), "Ejm" with the weekday ("Mon 4:13 PM"),
     * "jmz" with the zone's short name ("4:13 PM GMT+2", "16:13 CEST"), "MMMd" for a day ("Oct 18"). The app
     * sets one that reads Android's ICU (DateFormat.getInstanceForSkeleton) and the phone's 12- or 24-hour
     * setting, as Foundation reads the iPhone's. This one reads the JDK's, which has no short names of
     * zones: it writes a zone as its offset from GMT.
     */
    @Volatile
    var skeleton: (skeleton: String, instant: Instant, zone: ZoneId, locale: Locale) -> String = ::jvmSkeleton

    @JvmOnly
    private fun jvmSkeleton(skeleton: String, instant: Instant, zone: ZoneId, locale: Locale): String {
        val withoutZone = skeleton.trimEnd('z')
        val text = DateTimeFormatter.ofLocalizedPattern(withoutZone).withLocale(locale).withZone(zone).format(instant)
        if (withoutZone == skeleton) return text
        return text + " " + DateTimeFormatter.ofPattern("O", locale).withZone(zone).format(instant)
    }
}

object ScooterListFormat {
    /**
     * The items joined as `.formatted(.list(type: .and))` joins them in the locale: "Bird and Voi", "Bird,
     * Voi, and Lime" in American English, "Bird, Voi und Lime" in German. The app sets one that reads
     * Android's ICU (ListFormatter), as Foundation reads the iPhone's.
     */
    @Volatile
    var and: (items: List<String>, locale: Locale) -> String = ::jvmAnd

    /** The word for "and" in the app's languages; English writes a comma before it from three items on. */
    private fun jvmAnd(items: List<String>, locale: Locale): String {
        val word = when (locale.language) {
            "de" -> "und"
            "fr" -> "et"
            "it", "pt" -> "e"
            "nl" -> "en"
            "nb", "no", "is" -> "og"
            "es" -> "y"
            else -> "and"
        }
        return when (items.size) {
            0 -> ""
            1 -> items[0]
            2 -> "${items[0]} $word ${items[1]}"
            else -> {
                val comma = if (word == "and") "," else ""
                items.dropLast(1).joinToString(", ") + "$comma $word " + items.last()
            }
        }
    }
}

/** Swift's max(x, y), which is y when y >= x and x otherwise: max(0, .nan) is 0, where kotlin.math.max gives NaN. */
internal fun swiftMax(x: Double, y: Double): Double = if (y >= x) y else x

/** Swift's min(x, y), which is y when y < x and x otherwise: min(1, .nan) is 1. */
internal fun swiftMin(x: Double, y: Double): Double = if (y < x) y else x

private val swiftDecimal = Regex("""[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?""")
private val swiftHexadecimal = Regex("""([+-]?0x(?:[0-9a-fA-F]+\.?[0-9a-fA-F]*|\.[0-9a-fA-F]+))([pP][+-]?[0-9]+)?""")
private val swiftInfinity = Regex("""(?i)([+-]?)inf(?:inity)?""")
private val swiftNaN = Regex("""(?i:[+-]?s?nan)(?:\((?:[0-9]*|0x[0-9a-fA-F]*)\))?""")

/**
 * Swift's Double(String): a decimal or hexadecimal number ("0x1.8p1", "0x10", but not "0X10"), "inf" or
 * "infinity" and "nan" in any case, with no space around them; null for anything else. Too large is infinite.
 */
internal fun swiftDouble(text: String): Double? = when {
    swiftDecimal.matches(text) -> text.toDouble()
    // The JVM reads a hexadecimal number only with its exponent.
    else -> swiftHexadecimal.matchEntire(text)?.destructured?.let { (number, exponent) -> (number + exponent.ifEmpty { "p0" }).toDouble() }
        ?: swiftInfinity.matchEntire(text)?.let { if (it.groupValues[1] == "-") Double.NEGATIVE_INFINITY else Double.POSITIVE_INFINITY }
        ?: if (swiftNaN.matches(text)) Double.NaN else null
}

/**
 * Double.rounded(): to the nearest whole number, halves away from zero, as BigDecimal's HALF_UP gives it, zero always
 * positive. Worked out on the double itself, whose part after the point is exact, rather than through a BigDecimal:
 * the map rounds each marker's size with it at every frame of a zoom, where making the BigDecimals was half of
 * working out the markers' looks.
 */
internal fun Double.roundedAwayFromZero(): Double {
    // Infinities and NaN as they are; from 2^52 on, every double is whole.
    if (!isFinite() || abs(this) >= WHOLE_FROM) return this
    val size = abs(this)
    val whole = floor(size)
    val rounded = if (size - whole >= 0.5) whole + 1 else whole
    return if (rounded == 0.0) 0.0 else if (this < 0) -rounded else rounded
}

/** 2^52: the first double past which there are no fractions. */
private const val WHOLE_FROM = 4_503_599_627_370_496.0

/** The decimal with no zeros after its last digit, and none of its whole digits written as a power of ten. */
internal fun BigDecimal.withoutTrailingZeros(): BigDecimal =
    stripTrailingZeros().let { if (it.scale() < 0) it.setScale(0) else it }
