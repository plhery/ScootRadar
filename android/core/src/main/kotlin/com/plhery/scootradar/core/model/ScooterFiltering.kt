package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.generated.ScooterProvider
import java.text.BreakIterator
import java.time.Instant
import java.util.Locale
import kotlin.math.roundToInt

// ios/ScootRadar/Models/ScooterFiltering.swift.

data class VisibleScooterSummary(
    val count: Int,
    val providerCounts: Map<ScooterProvider, Int>,
    /** Scooters in the viewport before the range and provider filters. */
    val unfilteredCount: Int,
    /** Providers with a scooter in the viewport before those filters. */
    val unfilteredProviders: Set<ScooterProvider>,
    /** Of [providerCounts], the bikes, whose apps the Filters list apart with Both (Desk [552]). */
    val bikeProviderCounts: Map<ScooterProvider, Int> = emptyMap(),
)

object ScooterFiltering {
    /**
     * A minimum range in metres (0 for Any) keeps a scooter whose feed gives a range at least as long; one whose feed
     * gives only its battery when that battery times how far a full battery takes its app's scooters at the least
     * ([batteryRanges], by provider id, else 10 km) reaches it, in whole numbers as the server judges it: battery ×
     * full ≥ minimum × 100, so 6 km needs 53% of a Lime whose full battery is 11.5 km; and hides one that gives neither.
     * A bike passes whatever the minimum, as the server gives every bike asked for: one rides with a flat battery, and a
     * pedal bike has none (docs/bikes-beta.md).
     */
    fun passesRange(scooter: Scooter, minimumRange: Int, batteryRanges: Map<String, Int> = emptyMap()): Boolean {
        if (minimumRange <= 0 || scooter.isBike) return true
        scooter.rangeMeters?.let { return it >= minimumRange }
        val battery = scooter.battery ?: return false
        return battery.toLong() * ScooterRangeFilter.fullBattery(scooter.provider, batteryRanges) >= minimumRange.toLong() * 100
    }

    /**
     * The provider filter, of scooters and of bikes apart (Desk [552]): a vehicle passes where its provider is on among
     * those of its kind, [scooters] or [bikes]; and every vehicle of a kind whose every provider is on, of an app this
     * build does not know too.
     */
    class ProviderFilter(val scooters: Set<ScooterProvider>, val bikes: Set<ScooterProvider> = scooters) {
        private val allScooters = scooters.containsAll(ScooterProvider.entries)
        private val allBikes = bikes.containsAll(ScooterProvider.entries)

        fun passes(vehicle: Scooter): Boolean {
            val all = if (vehicle.isBike) allBikes else allScooters
            return all || vehicle.providerInfo?.let { it in (if (vehicle.isBike) bikes else scooters) } == true
        }
    }

    /**
     * The vehicles drawn: those of the kinds chosen ([kinds], every kind by default) that pass the range minimum and
     * the provider filter, a scooter's provider on in [enabledProviders] and a bike's in [enabledBikeProviders]. A
     * vehicle of another kind is one of the answer before the kinds changed, until the next.
     */
    fun mapScooters(
        from: List<Scooter>,
        minimumRange: Int = 0,
        batteryRanges: Map<String, Int> = emptyMap(),
        enabledProviders: Set<ScooterProvider>,
        kinds: ScooterVehicleKinds = ScooterVehicleKinds.Both,
        enabledBikeProviders: Set<ScooterProvider> = enabledProviders,
    ): List<Scooter> {
        val providers = ProviderFilter(enabledProviders, enabledBikeProviders)
        return from.filter { scooter ->
            kinds.includes(scooter) && passesRange(scooter, minimumRange, batteryRanges) && providers.passes(scooter)
        }
    }

    fun visibleSummary(
        vehicles: List<Scooter>,
        viewport: GeoBounds,
        minimumRange: Int = 0,
        batteryRanges: Map<String, Int> = emptyMap(),
        enabledProviders: Set<ScooterProvider>,
        kinds: ScooterVehicleKinds = ScooterVehicleKinds.Both,
        enabledBikeProviders: Set<ScooterProvider> = enabledProviders,
    ): VisibleScooterSummary {
        var visibleCount = 0
        var unfilteredCount = 0
        val unfilteredProviders = LinkedHashSet<ScooterProvider>()
        val providerCounts = LinkedHashMap<ScooterProvider, Int>()
        val bikeProviderCounts = LinkedHashMap<ScooterProvider, Int>()

        val providers = ProviderFilter(enabledProviders, enabledBikeProviders)
        for (scooter in vehicles) {
            // A vehicle of a kind not chosen is not filtered out but gone, its answer outdated.
            if (!kinds.includes(scooter) || !viewport.contains(scooter.latitude, scooter.longitude)) continue
            unfilteredCount += 1
            scooter.providerInfo?.let { unfilteredProviders += it }
            if (!passesRange(scooter, minimumRange, batteryRanges)) continue

            scooter.providerInfo?.let {
                providerCounts[it] = (providerCounts[it] ?: 0) + 1
                if (scooter.isBike) bikeProviderCounts[it] = (bikeProviderCounts[it] ?: 0) + 1
            }
            if (providers.passes(scooter)) visibleCount += 1
        }

        return VisibleScooterSummary(
            count = visibleCount,
            providerCounts = providerCounts,
            unfilteredCount = unfilteredCount,
            unfilteredProviders = unfilteredProviders,
            bikeProviderCounts = bikeProviderCounts,
        )
    }

    /**
     * The filter sheet's primary button: "Show 1 scooter", "Show 2'000 scooters"; bikes with Bikes, vehicles with Both.
     * Nothing to show has its own sentence, because French counts it in the singular: "Afficher 0 trottinette".
     */
    fun showResultsTitle(count: Int, kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters): String {
        val locale = ScooterLanguage.current.locale
        return when (kinds) {
            ScooterVehicleKinds.Scooters -> when (count) {
                1 -> localized("Show 1 scooter")
                0 -> localized("Show 0 scooters")
                else -> stringFormat(localized("Show %lld scooters"), count.toLong(), locale = locale)
            }
            ScooterVehicleKinds.Bikes -> when (count) {
                1 -> localized("Show 1 bike")
                0 -> localized("Show 0 bikes")
                else -> stringFormat(localized("Show %lld bikes"), count.toLong(), locale = locale)
            }
            ScooterVehicleKinds.Both -> when (count) {
                1 -> localized("Show 1 vehicle")
                0 -> localized("Show 0 vehicles")
                else -> stringFormat(localized("Show %lld vehicles"), count.toLong(), locale = locale)
            }
        }
    }
}

/**
 * Whether these providers, those on in the filters, show this one's: one this app does not know, null, where every one
 * is on.
 */
internal fun Set<ScooterProvider>.shows(provider: ScooterProvider?): Boolean =
    if (provider == null) containsAll(ScooterProvider.entries) else provider in this

/**
 * The filters' only minimum, a range on a slider: whole kilometres up to 30, or whole miles up to 20 where lengths are
 * in miles, the region's or chosen in Settings. The minimum is kept in metres and read in whole steps of the unit
 * shown, so that "3 mi+" is 4 828 m, not the 5 000 m of "5 km+" it was set as before. A scooter whose feed gives only
 * its battery is judged by how far its battery takes it at the least (ScooterFiltering.passesRange).
 */
object ScooterRangeFilter {
    enum class Unit(
        val length: ScooterLengthUnit,
        /** A step of the slider, in metres. */
        val step: Double,
        /** The slider's last step: 30 km, or 20 mi. */
        val maximumSteps: Int,
    ) {
        Kilometres(ScooterLengthUnit.Kilometers, 1_000.0, 30),
        Miles(ScooterLengthUnit.Miles, 1_609.344, 20),
        ;

        companion object {
            /** The unit of the slider where lengths are written by the locale. */
            fun of(locale: Locale): Unit =
                if (locale.measurementSystem == ScooterMeasurementSystem.Metric) Kilometres else Miles
        }
    }

    /** The minimum of a step in metres, rounded to the metre: 3 mi is 4 828 m. */
    fun metres(steps: Int, unit: Unit): Int = (steps.coerceIn(0, unit.maximumSteps) * unit.step).roundToInt()

    /** The whole step nearest to a minimum in metres, within the slider. */
    fun steps(metres: Int, unit: Unit): Int = (metres / unit.step).roundToInt().coerceIn(0, unit.maximumSteps)

    /** A minimum as the slider reads it: the nearest whole step of the unit, no further than its last. */
    fun snapped(metres: Int, unit: Unit): Int = metres(steps(metres, unit), unit)

    /** "5 km" or "3 mi": the minimum in whole steps of its unit, never in metres, feet or yards. */
    fun distance(metres: Int, locale: Locale = ScooterLanguage.current.locale): String {
        val unit = Unit.of(locale)
        return Scooter.formattedWhole(steps(metres, unit), unit.length, locale)
    }

    /** Beside the heading: "Any", or "5 km+". */
    fun label(metres: Int, locale: Locale = ScooterLanguage.current.locale): String =
        if (steps(metres, Unit.of(locale)) == 0) localized("Any") else distance(metres, locale) + "+"

    /** What TalkBack reads as the slider's value: "Any", or "5 km or more". */
    fun spokenValue(metres: Int, locale: Locale = ScooterLanguage.current.locale): String {
        if (steps(metres, Unit.of(locale)) == 0) return localized("Any")
        return stringFormat(localized("%@ or more"), distance(metres, locale))
    }

    /** How far a full battery takes an app's scooters at the least where an answer names no figure for it, in metres. */
    const val DEFAULT_FULL_BATTERY: Int = 10_000

    /**
     * How far a full battery takes the scooters of [provider] (an id, "lime") that report only a battery, at the least,
     * in metres: the latest answer's figure ([batteryRanges]), or else 10 km.
     */
    fun fullBattery(provider: String, batteryRanges: Map<String, Int>): Int =
        batteryRanges[provider]?.takeIf { it > 0 } ?: DEFAULT_FULL_BATTERY

    /**
     * The battery in percent a scooter that reports only its battery needs to reach [minimumRange] metres, where a full
     * battery takes it [fullBattery] metres: rounded up, 53 for 6 km on a Lime's 11.5 km. Over 100 where even a full
     * battery may not reach it.
     */
    fun batteryNeeded(minimumRange: Int, fullBattery: Int): Long {
        val needed = minimumRange.toLong() * 100
        val full = fullBattery.coerceAtLeast(1).toLong()
        return (needed + full - 1) / full
    }

    /**
     * The paragraph under the slider while a minimum is set, null for Any: for the apps switched on with scooters in
     * view that report only a battery ([batteryRanges]' keys), the battery each needs, the apps of one battery
     * together and the lowest first, "Scooters that only report a battery need at least 9% (Voi), 21% (Bolt) and 53%
     * (Lime)."; then those whose full battery may not reach the minimum, whose are all hidden; and last that scooters
     * that give neither are hidden. Apps are named in the filters' order, the catalogue's.
     */
    fun help(
        minimumRange: Int,
        batteryRanges: Map<String, Int>,
        enabledProviders: Set<ScooterProvider>,
        locale: Locale = ScooterLanguage.current.locale,
    ): String? {
        if (minimumRange <= 0) return null
        val apps = ScooterProvider.entries.filter { it in enabledProviders && it.rawValue in batteryRanges }
        val needs = apps.associateWith { batteryNeeded(minimumRange, fullBattery(it.rawValue, batteryRanges)) }
        fun names(providers: List<ScooterProvider>) = ScooterListFormat.and(providers.map { it.displayName }, locale)

        val sentences = mutableListOf<String>()
        val groups = apps.filter { needs.getValue(it) <= 100 }.groupBy { needs.getValue(it) }.toSortedMap()
        if (groups.isNotEmpty()) {
            val items = groups.map { (percent, providers) ->
                stringFormat(localized("%1\$lld%% (%2\$@)"), percent, names(providers), locale = locale)
            }
            sentences += stringFormat(
                localized("Scooters that only report a battery need at least %@."),
                ScooterListFormat.and(items, locale),
                locale = locale,
            )
        }
        val hidden = apps.filter { needs.getValue(it) > 100 }
        if (hidden.isNotEmpty()) {
            sentences += stringFormat(
                localized("Scooters from %1\$@ that only report a battery are hidden, as a full battery may not reach %2\$@."),
                names(hidden),
                distance(minimumRange, locale),
                locale = locale,
            )
        }
        sentences += localized("Scooters without range or battery info are hidden while a minimum is set.")
        return sentences.joinToString(" ")
    }
}

/** One provider in the dock chips or in the filter sheet's provider list. */
data class ScooterProviderEntry(
    val provider: ScooterProvider,
    /** Scooters in view that pass the range filter, whether or not the provider is shown. */
    val count: Int,
    /** Included by the provider filter: the check in the filter sheet. */
    val isEnabled: Boolean,
    /** Highlighted in the dock, which only happens while a provider filter is active. */
    val isSelected: Boolean,
    /**
     * A feed of the provider failed and the map holds none of its scooters in view: dashed and never
     * selected, with a warning icon in the dock and "No data right now" in the filter sheet.
     */
    val isDown: Boolean,
    /**
     * Its scooters drawn faded in view where they were last seen, counted apart: how many, when, and whether new
     * positions are on their way (a spinner). Null without any.
     */
    val faded: ScooterFadedCount? = null,
    /**
     * It rents scooters here, but ScootRadar no longer shows them (meta.unsupported), as Ryde in its Swedish, Finnish
     * and German towns: greyed out after the others, without a count, never enabled, selected or down. Its chip is no
     * filter, and a tap on it says why ([ScooterUnsupportedExplanation]); its row in the Filters has no tick, and says
     * "No longer shown here".
     */
    val isUnsupported: Boolean = false,
    /**
     * It has left the town within about a month, or put its scooters away for the season there (meta.departed,
     * meta.onBreak): greyed out after the providers counted and before those no longer shown, a waving hand or a
     * snowman in place of a count, never enabled, selected or down. Its chip is no filter, and a tap on it says why
     * ([ScooterAwayExplanation]); its row in the Filters has no tick. Null for any other provider.
     */
    val away: ScooterProviderAway? = null,
) {
    val id: String get() = provider.id

    /** Greyed and no filter, of a provider no longer shown here or away: nothing to count, choose or call down. */
    val isUnshown: Boolean get() = isUnsupported || away != null

    /** "Bird: no data right now", the accessibility label of a down chip. */
    val downLabel: String get() = stringFormat(localized("%@: no data right now"), provider.displayName)

    /** "Ryde: no longer shown here", the accessibility label of the chip or the row of a provider no longer shown here. */
    val unsupportedLabel: String get() = stringFormat(localized("%@: no longer shown here"), provider.displayName)

    /** The faded ones' number, greyed, where the provider has none counted in view; null otherwise. */
    val fadedInPlaceOfCount: ScooterFadedCount? get() = if (count == 0) faded else null

    companion object {
        /** The chip and the row of a provider ScootRadar no longer shows here ([isUnsupported]). */
        fun unsupported(provider: ScooterProvider): ScooterProviderEntry = ScooterProviderEntry(
            provider = provider,
            count = 0,
            isEnabled = false,
            isSelected = false,
            isDown = false,
            isUnsupported = true,
        )

        /** The chip and the row of a provider gone from here or on a break ([away]). */
        fun away(away: ScooterProviderAway): ScooterProviderEntry = ScooterProviderEntry(
            provider = away.provider,
            count = 0,
            isEnabled = false,
            isSelected = false,
            isDown = false,
            away = away,
        )
    }
}

/**
 * A provider ScootRadar no longer shows here: what a tap on its greyed chip opens, as on the iPhone and the website.
 * "Ryde isn’t shown here", why, and OK.
 */
data class ScooterUnsupportedExplanation(val provider: ScooterProvider) {
    val title: String get() = stringFormat(localized("%@ isn’t shown here"), provider.displayName)

    /** The provider's name twice: whose scooters, and whose app they are still in. */
    val body: String
        get() = stringFormat(
            localized("Unfortunately, ScootRadar can no longer show %1\$@’s scooters in this area. You can still find them in the %2\$@ app."),
            provider.displayName,
            provider.displayName,
        )

    val dismiss: String get() = localized("OK")

    companion object {
        /** Under the provider's name, in its row in the Filters. */
        val note: String get() = localized("No longer shown here")
    }
}

/**
 * A brand known to rent scooters here whose scooters ScootRadar doesn't show yet (meta.notYet,
 * data/not-yet-providers.json): greyed out after the providers no longer shown here, by its own name, without a count,
 * never enabled, selected or down. It need not be a provider this build knows, so it is told by its name alone, and
 * its initial is the name's. Its chip is no filter, and a tap on it says where its scooters are
 * ([ScooterNotYetExplanation]); its row in the Filters has no tick, and says "Not on ScootRadar yet".
 */
data class ScooterNotYetBrand(
    /**
     * A provider key where ScootRadar shows the brand elsewhere, as "lime", or else the brand's own, as "trott": what
     * not_yet_view and not_yet_open count it by.
     */
    val id: String,
    /** The brand as riders know it, as "Trott'". */
    val name: String,
) {
    /** "Trott': not on ScootRadar yet", the accessibility label of its chip or its row in the dock. */
    val label: String get() = stringFormat(localized("%@: not on ScootRadar yet"), name)

    /** The first letter of its name, capital, on its grey tile in the Filters, where a provider has its initials. */
    val initial: String
        get() = name.firstOrNull { it.isLetterOrDigit() }?.toString()?.uppercase(ScooterLanguage.current.locale) ?: "?"

    companion object {
        /**
         * The brands an answer names, in the order the server gives them, by name: the first of each id. One without a
         * name or an id is passed over.
         */
        fun of(names: List<ScooterNotYetBrand>): List<ScooterNotYetBrand> =
            names.filter { it.id.isNotBlank() && it.name.isNotBlank() }.distinctBy { it.id }
    }
}

/**
 * A brand ScootRadar doesn't show here yet: what a tap on its greyed chip opens, as on the website. "Trott' isn’t on
 * ScootRadar yet", where its scooters are, and OK.
 */
data class ScooterNotYetExplanation(val brand: ScooterNotYetBrand) {
    val title: String get() = stringFormat(localized("%@ isn’t on ScootRadar yet"), brand.name)

    /** The brand's name twice: whose scooters, and whose app they are in. */
    val body: String
        get() = stringFormat(
            localized("%1\$@ rents scooters in this area, but ScootRadar can’t show them yet. You can find them in the %2\$@ app."),
            brand.name,
            brand.name,
        )

    val dismiss: String get() = localized("OK")

    companion object {
        /** Under the brand's name, in its row in the Filters. */
        val note: String get() = localized("Not on ScootRadar yet")
    }
}

/**
 * A provider of the view listed greyed because it is away (meta.departed, meta.onBreak), as on the website since
 * 25431165a: [Departed] from the town within about a month, as Bird from Zürich on 7 December 2026, with the town and
 * the day; or [OnBreak] there, its scooters put away for the season, with when they are back if that is known. Greyed
 * after the providers counted, a waving hand or a snowman in place of a count, never enabled, selected or down. Its
 * chip is no filter, and a tap on it says it has left, or when it is back ([ScooterAwayExplanation]); its row in the
 * Filters has no tick, and says "Left this area" or "On a seasonal break" (docs/departed-providers.md).
 */
sealed interface ScooterProviderAway {
    val provider: ScooterProvider

    /** The town it has left, or whose scooters it has put away, as "Zürich". */
    val city: String

    /**
     * Gone from [city] since [left], a day "YYYY-MM-DD", for about a month (data/departed-providers.json); or its
     * scooters alone, where it still rents bikes there ([bikesStay]), as Dott in Bruxelles.
     */
    data class Departed(
        override val provider: ScooterProvider,
        override val city: String,
        val left: String,
        val bikesStay: Boolean = false,
    ) : ScooterProviderAway

    /**
     * Its scooters away for the season in [city]: back on [back], a local day "YYYY-MM-DD", where the break has a set
     * end; else once the streets are clear of snow and ice where [untilClear]; else on a day it hasn't said.
     */
    data class OnBreak(
        override val provider: ScooterProvider,
        override val city: String,
        val back: String? = null,
        val untilClear: Boolean = false,
    ) : ScooterProviderAway

    /** A waving hand for a provider gone from here, a snowman for one on a break: in place of a count. */
    val emoji: String get() = if (this is Departed) "👋" else "☃️"

    /**
     * "Bird: left this area", "Dott: no longer rents scooters here", "Spin: on a seasonal break": the accessibility
     * label of its chip or its row in the dock.
     */
    val label: String
        get() = stringFormat(
            when (this) {
                is Departed -> if (bikesStay) localized("%@: no longer rents scooters here") else localized("%@: left this area")
                is OnBreak -> localized("%@: on a seasonal break")
            },
            provider.displayName,
        )

    /** Under its name, in its row in the Filters. */
    val note: String
        get() = when (this) {
            is Departed -> if (bikesStay) localized("No longer rents scooters here") else localized("Left this area")
            is OnBreak -> localized("On a seasonal break")
        }

    /** The use counter of its greyed chip shown, once an app start: departed_view or on_break_view. */
    val viewEvent: String get() = if (this is Departed) "departed_view" else "on_break_view"

    /** The use counter of a tap on its greyed chip, which opens the explanation: departed_open or on_break_open. */
    val openEvent: String get() = if (this is Departed) "departed_open" else "on_break_open"

    companion object {
        /**
         * The providers an answer names gone from the view's town ([departed]) or on a break there ([onBreak]), for
         * their greyed chips, as providersAway in dockModel.ts: those gone first, then those on a break, each provider
         * once, in the answer's order, which is the catalogue's. None with scooters in view ([present], faded ones too),
         * which are counted as any other.
         */
        fun listed(departed: List<Departed>, onBreak: List<OnBreak>, present: Set<ScooterProvider>): List<ScooterProviderAway> {
            val listed = mutableSetOf<ScooterProvider>()
            return (departed + onBreak).filter { it.provider !in present && listed.add(it.provider) }
        }
    }
}

/**
 * A provider gone from here, or on a seasonal break: what a tap on its greyed chip opens, as on the website. "Bird has
 * left Zürich", or "Dott no longer rents scooters in Bruxelles", and the day it left, or "Spin is on a seasonal break"
 * and when its scooters are back, and OK.
 */
data class ScooterAwayExplanation(val away: ScooterProviderAway) {
    val title: String
        get() = when (away) {
            is ScooterProviderAway.Departed -> stringFormat(
                if (away.bikesStay) localized("%1\$@ no longer rents scooters in %2\$@") else localized("%1\$@ has left %2\$@"),
                away.provider.displayName,
                away.city,
            )
            is ScooterProviderAway.OnBreak -> stringFormat(localized("%@ is on a seasonal break"), away.provider.displayName)
        }

    /**
     * The day it left, as day and month in the app's language and the phone's region with no year ("7 December",
     * "December 7" in the US); or the month its scooters are back ("March"), else that they are back once the streets
     * are clear, else that it hasn't said when.
     */
    val body: String
        get() {
            val name = away.provider.displayName
            return when (away) {
                is ScooterProviderAway.Departed -> stringFormat(
                    localized("%1\$@ stopped renting scooters in %2\$@ on %3\$@. Its scooters are no longer on the streets here."),
                    name,
                    away.city,
                    ScooterSeasonalPause.dayName(away.left.drop(5)),
                )
                is ScooterProviderAway.OnBreak -> {
                    val month = away.back?.takeIf { it.length >= 7 }?.substring(5, 7)?.toIntOrNull()?.takeIf { it in 1..12 }
                    when {
                        month != null -> stringFormat(
                            localized("%1\$@ has put its scooters away for the season in %2\$@. They’re back in %3\$@."),
                            name,
                            away.city,
                            ScooterSeasonalPause.monthName(month),
                        )
                        away.untilClear -> stringFormat(
                            localized("%1\$@ has put its scooters away for the season in %2\$@. They’re back once the streets are clear of snow and ice."),
                            name,
                            away.city,
                        )
                        else -> stringFormat(
                            localized("%1\$@ has put its scooters away for the season in %2\$@ and hasn’t said when they’ll be back."),
                            name,
                            away.city,
                        )
                    }
                }
            }
        }

    val dismiss: String get() = localized("OK")
}

/**
 * A list of providers in the Filters: those whose [kind] of vehicle the ticks show or hide, Scooters or Bikes. With Both
 * chosen, the sheet has one of each under Providers, so that a rider can hide an app's bikes and keep its scooters
 * (Desk [552]); with one kind, one.
 */
data class ScooterProviderGroup(
    /** Scooters or Bikes: whose ticks the rows are, and the subheading with Both. */
    val kind: ScooterVehicleKinds,
    val entries: List<ScooterProviderEntry>,
    /**
     * After [entries], greyed and without a tick, the brands ScootRadar doesn't show here yet: in the scooters' list
     * alone.
     */
    val notYet: List<ScooterNotYetBrand> = emptyList(),
) {
    /** No provider and no brand: the list says there is no data here. */
    val isEmpty: Boolean get() = entries.isEmpty() && notYet.isEmpty()
}

/** A provider's scooters drawn faded in view where they were last seen, which the chips and the list count apart. */
data class ScooterFadedCount(
    /** In view, past the range filter, whether or not the provider is shown. */
    val count: Int,
    /** When the oldest of them were seen, on this device's clock. */
    val seenAt: Instant,
    /** New positions of the provider's are on their way. */
    val updating: Boolean,
) {
    /**
     * "last seen 14:02", or "last seen Fri 14:02" on another day: under the provider's name in the list, where the faded
     * ones' number stands for the count ([counted], the row's count of none), in the form that number takes, "1" then
     * "position de 14:02" in French. Beside a count of live scooters it says how many the faded ones are, "2 faded, last
     * seen 14:02", so it is never read as theirs (the website's fadedNote, the iPhone's `Faded.note(counted:)`).
     */
    fun seenLine(counted: Boolean = false, now: Instant = Instant.now()): String =
        ScooterDockStatus.seenSentence(seenAt, now) { time ->
            if (counted) localizedCounting("%lld faded: last seen %@", count.toLong(), time)
            else localizedCounting("%lld faded, last seen at %@.", count.toLong(), time).removeSuffix(".")
        }

    /**
     * What TalkBack reads after the chip's or row's own label: "44 faded, last seen at 14:02, updating.", its words in
     * the form the count takes in the language shown, "1 blek, sist sett kl. 14:02." in Norwegian, where
     * one faded scooter was read in the plural (fresh-eyes review of 14 November 2026, S8; the iPhone's 89c1a12f).
     */
    fun accessibilityLabel(now: Instant = Instant.now()): String = ScooterDockStatus.seenSentence(seenAt, now) { time ->
        if (updating) {
            localizedCounting("%lld faded, last seen at %@, updating.", count.toLong(), time)
        } else {
            localizedCounting("%lld faded, last seen at %@.", count.toLong(), time)
        }
    }

    companion object {
        /** "updating…", under the provider's name in the list while new positions are on their way. */
        val updatingLine: String get() = localized("updating…")
    }
}

/** Why the filters leave nothing on the map, for the "hidden by your filters" card. */
data class ScooterFilterSummary(
    /**
     * Scooters here before filtering; null when the response cannot tell, because the server already
     * filtered by range or cut the list short.
     */
    val hiddenCount: Int?,
    /** The providers the map is limited to; empty when every provider is shown. */
    val providers: List<ScooterProvider>,
    /** The minimum range in metres, a whole step of the unit shown; null for Any. */
    val minimumRange: Int? = null,
    /** The kinds shown, which name what is hidden: scooters, bikes, or vehicles for both. */
    val kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters,
) {
    val title: String
        get() {
            val locale = ScooterLanguage.current.locale
            val count = hiddenCount?.takeIf { it > 0 }
            return when (kinds) {
                ScooterVehicleKinds.Scooters -> when (count) {
                    null -> localized("No scooters match your filters here")
                    1 -> localized("1 scooter hidden by your filters")
                    else -> stringFormat(localized("%lld scooters hidden by your filters"), count.toLong(), locale = locale)
                }
                ScooterVehicleKinds.Bikes -> when (count) {
                    null -> localized("No bikes match your filters here")
                    1 -> localized("1 bike hidden by your filters")
                    else -> stringFormat(localized("%lld bikes hidden by your filters"), count.toLong(), locale = locale)
                }
                ScooterVehicleKinds.Both -> when (count) {
                    null -> localized("No vehicles match your filters here")
                    1 -> localized("1 vehicle hidden by your filters")
                    else -> stringFormat(localized("%lld vehicles hidden by your filters"), count.toLong(), locale = locale)
                }
            }
        }

    /** "Lime only" and "range 5 km or more", whichever apply. */
    val parts: List<String>
        get() {
            val parts = mutableListOf<String>()
            if (providers.isNotEmpty()) {
                parts += stringFormat(
                    localized("%@ only"),
                    ScooterListFormat.and(providers.map { it.displayName }, ScooterLanguage.current.locale),
                )
            }
            if (minimumRange != null) {
                parts += stringFormat(localized("range %@ or more"), ScooterRangeFilter.distance(minimumRange))
            }
            return parts
        }

    /** "Lime only · range 5 km or more" */
    val body: String
        get() {
            val line = parts.joinToString(" · ")
            if (line.isEmpty()) return line
            // The range part starts in lower case because it usually follows the providers.
            val locale = ScooterLanguage.current.locale
            val first = BreakIterator.getCharacterInstance(locale).apply { setText(line) }.next()
            return line.substring(0, first).uppercase(locale) + line.substring(first)
        }

    /** "Show all 26", or "Show all" when the count is unknown. The button resets the filters. */
    val showAllTitle: String
        get() {
            if (hiddenCount == null || hiddenCount <= 0) return localized("Show all")
            return stringFormat(localized("Show all %lld"), hiddenCount.toLong(), locale = ScooterLanguage.current.locale)
        }
}
