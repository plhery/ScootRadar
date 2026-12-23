package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.api.ScooterLoadFailure
import com.plhery.scootradar.core.generated.ScooterProvider
import java.time.Instant
import java.time.ZoneId

// ScooterDockContent, ScooterDockSummary, ScooterDockStatus, ScooterDockLine, ScooterDockNotice and
// ScooterDockHint from ios/ScootRadar/Models/ScooterModels.swift.

/** What the dock shows; `ScooterMapModel.dock` picks the one that applies. */
sealed interface ScooterDockContent {
    /** Only the scooter card: no count, no chips. */
    data class Scooter(val scooter: com.plhery.scootradar.core.model.Scooter) : ScooterDockContent

    /** Only the parking bay card. */
    data class Parking(val parking: ScooterParking) : ScooterDockContent

    /** Only the bike station card. */
    data class Station(val station: ScooterBikeStation) : ScooterDockContent

    /** The out-of-date card with a Refresh button, instead of count and chips. */
    data class OutOfDate(val failure: ScooterLoadFailure, val lastUpdate: Instant) : ScooterDockContent

    /**
     * The answer for this view is on its way: "Finding scooters…" instead of a count. The chips are empty
     * until something has loaded. While the server collects an app's map again and only faded scooters
     * stand in view, which can last a minute or two, the notices show as well, and the status line says
     * whose they are and since when.
     */
    data class Finding(
        val chips: List<ScooterProviderEntry>,
        val notices: List<ScooterDockNotice> = emptyList(),
        val status: ScooterDockStatus? = null,
        /** After the chips, greyed, the brands ScootRadar doesn't show here yet. */
        val notYet: List<ScooterNotYetBrand> = emptyList(),
    ) : ScooterDockContent

    /** Nothing has loaded and the load failed: "Waiting for scooter data", no count, no chips. */
    data object Waiting : ScooterDockContent

    /** No provider operates here: the three closest covered cities. */
    data class OutsideCoverage(val cities: List<ScooterCityDistance>) : ScooterDockContent

    /**
     * Scooters chosen in a town of bikes alone, as Paris: no scooter provider operates here, but bikes are shared, and
     * Show bikes shows them (the website's bikesHere).
     */
    data object BikesHere : ScooterDockContent

    /** There are scooters here, all of them hidden by the filters. */
    data class FiltersHideEverything(val summary: ScooterFilterSummary) : ScooterDockContent

    /** Count, status line, notices and chips. */
    data class Summary(val summary: ScooterDockSummary) : ScooterDockContent
}

data class ScooterDockSummary(
    val count: Int,
    val countContext: ScooterCountContext,
    /** When the data on the map was observed. */
    val lastUpdated: Instant,
    /** Set while the last refresh failed and the earlier data is still shown. */
    val refreshFailure: ScooterLoadFailure?,
    /** City totals instead of single scooters. */
    val isOverview: Boolean,
    /** The server answered with data it could not renew. */
    val isDelayed: Boolean,
    /**
     * The server behind the data is down, for maintenance or a reboot: the data on the map is delayed, which the notice
     * under the search bar explains, and the map asks again by itself, with no Try again.
     */
    val underMaintenance: Boolean = false,
    /** One calm line each, under the status. */
    val notices: List<ScooterDockNotice>,
    val hint: ScooterDockHint?,
    /** Providers after the "All" chip, in display order. */
    val chips: List<ScooterProviderEntry>,
    /**
     * After [chips], greyed, the brands known to rent scooters here that ScootRadar doesn't show yet (meta.notYet), by
     * name.
     */
    val notYet: List<ScooterNotYetBrand> = emptyList(),
    /**
     * The nearest scooter in view, which takes the place of the count while the rider or the searched place
     * is on the map and no scooter is grouped.
     */
    val lead: ScooterDockLead? = null,
    /**
     * Every provider in the viewport is down: the notice that says so explains the empty map, which is then
     * neither live nor merely empty.
     */
    val everyProviderDown: Boolean = false,
    /**
     * Every provider in view is one ScootRadar no longer shows here, as Ryde alone in Umeå: the notice that says so
     * explains the empty map, as [everyProviderDown]'s does.
     */
    val everyProviderUnsupported: Boolean = false,
    /**
     * Only brands ScootRadar doesn't show here yet run in view, perhaps beside providers it no longer shows, as a
     * Trott' alone: the notice that says so explains the empty map, as [everyProviderUnsupported]'s does.
     */
    val everyProviderNotYet: Boolean = false,
    /**
     * Only providers gone from here or on a seasonal break run in view, as Bird in Zürich after 7 December 2026: the
     * notice of those gone, or the season's, explains the empty map, as [everyProviderUnsupported]'s does.
     */
    val everyProviderAway: Boolean = false,
    /**
     * The apps whose scooters are drawn faded in view where they were last seen, in catalogue order: whether new
     * positions of theirs are on their way, and since when they stand there.
     */
    val fadedApps: List<ScooterFadedApp> = emptyList(),
    /**
     * Of delayed data, the apps the server names late (meta.staleProviders), of those switched on, with when the
     * oldest of their positions shown were seen: the line names the one late app. Null where the answer does not
     * name them (city totals, an answer the server kept from before, an older server): the data is then late or
     * not as a whole.
     */
    val staleApps: Map<ScooterProvider, Instant>? = null,
    /** The kinds shown, which the count and the hint name: scooters, bikes, or vehicles for both. */
    val kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters,
) {
    /** "scooters nearby" or "scooters on this map", bikes or vehicles; the view renders the number. */
    val countLabel: String get() = countContext.label(count, kinds = kinds)

    /** The Try again pill at the right of the dock header. */
    val showsTryAgain: Boolean get() = refreshFailure != null && !underMaintenance

    /** The status line, null when there is none. It changes as the data ages, so ask again over time. */
    fun status(at: Instant = Instant.now()): ScooterDockStatus? {
        if (underMaintenance) return ScooterDockStatus.Delayed(showing = lastUpdated)
        if (refreshFailure != null) {
            return if (refreshFailure == ScooterLoadFailure.Offline) {
                ScooterDockStatus.Offline(showing = lastUpdated)
            } else {
                ScooterDockStatus.RefreshFailed(showing = lastUpdated)
            }
        }
        // Rather than delayed: the faded scooters are the old positions, and the others are coming in.
        ScooterDockStatus.Updating.of(fadedApps)?.let { return it }
        val age = maxOf(0.0, at.timeIntervalSince(lastUpdated))
        // Delayed data says so at every zoom, city totals included, once it is late:
        // before that its age or its time says enough. One app late is named.
        if (isDelayed) ScooterDockStatus.Delayed.of(showing = lastUpdated, apps = staleApps, at = at)?.let { return it }
        if (isOverview) return ScooterDockStatus.CityTotals
        // Faded scooters nothing is collecting stand as they were last seen, perhaps days ago, as Lime's groups a
        // wide view leaves idle: the line says so rather than "Live" over them.
        ScooterDockStatus.LastSeen.of(fadedApps)?.let { return it }
        // "Live", or an age, would be of no scooters at all.
        if (everyProviderDown || everyProviderUnsupported || everyProviderNotYet || everyProviderAway) return null

        if (age < ScooterDockStatus.liveWindow) return ScooterDockStatus.Live
        if (age < 3_600) return ScooterDockStatus.UpdatedMinutesAgo((age / 60).toInt())
        return ScooterDockStatus.UpdatedAt(lastUpdated)
    }
}

sealed interface ScooterDockStatus {
    data class RefreshFailed(val showing: Instant) : ScooterDockStatus

    data class Offline(val showing: Instant) : ScooterDockStatus

    data object CityTotals : ScooterDockStatus

    /**
     * "Data delayed · showing 16:44", or with the one app late named: "Lime data delayed · showing 16:44", from the
     * time of its positions.
     */
    data class Delayed(val showing: Instant, val provider: ScooterProvider? = null) : ScooterDockStatus {
        companion object {
            /**
             * Of data the server could not renew, shown since [showing], once it is late: the one app late, named, or
             * from the oldest's time where two or more are, and null where none is. [apps] are those the server names
             * late, of those switched on, with when the oldest of their positions shown were seen (dockModel.ts's
             * delayedApps); null where it does not name them, and the data is then late or not as a whole.
             */
            fun of(showing: Instant, apps: Map<ScooterProvider, Instant>?, at: Instant): Delayed? {
                if (apps == null) {
                    return Delayed(showing = showing).takeIf { at.timeIntervalSince(showing) >= ScooterDockStatus.delayedAfter }
                }
                val catalogue = ScooterProvider.entries
                val late = apps.map { (provider, seenAt) -> provider to minOf(seenAt, at) }
                    .filter { (_, seenAt) -> at.timeIntervalSince(seenAt) >= ScooterDockStatus.delayedAfter }
                    // Oldest first, then in catalogue order.
                    .sortedWith(compareBy<Pair<ScooterProvider, Instant>> { it.second }.thenBy { catalogue.indexOf(it.first) })
                val (provider, oldest) = late.firstOrNull() ?: return null
                return Delayed(showing = oldest, provider = provider.takeIf { late.size == 1 })
            }
        }
    }

    /**
     * With a spinner: scooters stand faded where they were last seen while new positions of their apps are
     * collected. Those apps, in catalogue order, and the oldest time of theirs.
     */
    data class Updating(val providers: List<ScooterProvider>, val seenAt: Instant) : ScooterDockStatus {
        companion object {
            /** Of the apps among these that are updating; null when none is. */
            fun of(apps: List<ScooterFadedApp>): Updating? {
                val updating = apps.filter { it.status.updating }
                if (updating.isEmpty()) return null
                return Updating(providers = updating.map { it.provider }, seenAt = updating.minOf { it.status.seenAt })
            }
        }
    }

    /**
     * With a hollow dot: scooters stand faded where they were last seen, and nothing is collecting them. Their
     * apps, in catalogue order, and the oldest time of theirs.
     */
    data class LastSeen(val providers: List<ScooterProvider>, val seenAt: Instant) : ScooterDockStatus {
        companion object {
            /** Of these apps; null without any. */
            fun of(apps: List<ScooterFadedApp>): LastSeen? {
                if (apps.isEmpty()) return null
                return LastSeen(providers = apps.map { it.provider }, seenAt = apps.minOf { it.status.seenAt })
            }
        }
    }

    data object Live : ScooterDockStatus

    data class UpdatedMinutesAgo(val minutes: Int) : ScooterDockStatus

    data class UpdatedAt(val date: Instant) : ScooterDockStatus

    /** Failed refreshes use the warning style. */
    val isWarning: Boolean get() = this is RefreshFailed || this is Offline

    /** The green dot in front of "Live". */
    val isLive: Boolean get() = this == Live

    /** The small spinner in front of "Updating". */
    val isUpdating: Boolean get() = this is Updating

    /** The hollow dot in front of "faded ones last seen". */
    val isLastSeen: Boolean get() = this is LastSeen

    val text: String
        get() = when (this) {
            is RefreshFailed -> stringFormat(localized("Couldn’t refresh · showing %@"), clockTime(showing))
            is Offline -> stringFormat(localized("You’re offline · showing %@"), clockTime(showing))
            CityTotals -> localized("City totals · refreshed hourly")
            is Delayed -> if (provider != null) {
                stringFormat(localized("%1\$@ data delayed · showing %2\$@"), provider.displayName, clockTime(showing))
            } else {
                stringFormat(localized("Data delayed · showing %@"), clockTime(showing))
            }
            is Updating -> seenSentence(seenAt) { time ->
                when (providers.size) {
                    1 -> stringFormat(localized("%1\$@ updating · faded ones seen at %2\$@"), providers[0].displayName, time)
                    2 -> stringFormat(
                        localized("%1\$@ and %2\$@ updating · faded ones seen at %3\$@"),
                        providers[0].displayName,
                        providers[1].displayName,
                        time,
                    )
                    else -> stringFormat(localized("Updating · faded ones seen at %@"), time)
                }
            }
            is LastSeen -> seenSentence(seenAt) { time ->
                when (providers.size) {
                    1 -> stringFormat(localized("%1\$@: faded ones last seen at %2\$@"), providers[0].displayName, time)
                    2 -> stringFormat(
                        localized("%1\$@ and %2\$@: faded ones last seen at %3\$@"),
                        providers[0].displayName,
                        providers[1].displayName,
                        time,
                    )
                    else -> stringFormat(localized("Faded ones last seen at %@"), time)
                }
            }
            Live -> localized("Live")
            is UpdatedMinutesAgo -> stringFormat(localized("Updated %lld min ago"), minutes.toLong())
            is UpdatedAt -> stringFormat(localized("Updated %@"), clockTime(date))
        }

    /** The same in fewer words where the count stands before it, on the line of a folded panel: "3'784 scooters · 6 min ago". */
    val briefText: String
        get() = when (this) {
            is UpdatedMinutesAgo -> stringFormat(localized("%lld min ago"), minutes.toLong())
            else -> text
        }

    companion object {
        /** Data younger than this, in seconds, reads "Live". */
        const val liveWindow: Double = 90.0

        /** Data the server could not renew reads "Data delayed" from this age, in seconds (DELAYED_MIN_AGE_MS on the web). */
        const val delayedAfter: Double = 5 * 60.0

        /**
         * "14:02", the time of day in the user's format. For a place in another time zone, given, the time
         * by the place's clock, named after it where the phone's clock reads otherwise: Oslo's night ban ends
         * at "05:00 GMT+2" seen from New York, as on the web (formatClockTime in src/lib/uiText.ts).
         */
        fun clockTime(date: Instant, zone: ZoneId? = null): String {
            val locale = ScooterLanguage.current.locale
            val current = ScooterDateFormat.timeZone()
            if (zone == null || zone.rules.getOffset(date) == current.rules.getOffset(date)) {
                return ScooterDateFormat.skeleton("jm", date, current, locale)
            }
            return ScooterDateFormat.skeleton("jmz", date, zone, locale)
        }

        /**
         * When faded scooters were seen: "14:02", or "Fri at 14:02" on another day, as a slow feed collected less
         * often, as Lime's, may have been seen days ago (as on the web, dockModel.ts). The day is the
         * calendar's, in its zone.
         */
        fun seenTime(date: Instant, now: Instant = Instant.now(), zone: ZoneId = ScooterDateFormat.timeZone()): String {
            if (date.atZone(zone).toLocalDate() == now.atZone(zone).toLocalDate()) return clockTime(date)
            val day = ScooterDateFormat.skeleton("E", date, ScooterDateFormat.timeZone(), ScooterLanguage.current.locale)
            return stringFormat(localized("%1\$@ at %2\$@"), day, clockTime(date))
        }

        /**
         * A sentence about when faded scooters were seen, [sentence] made with their [seenTime]. The sentences say
         * their word before the time, "last seen at 14:02", and a time on another day holds the same word after its
         * day, "Sun at 14:02", so the sentence's goes: "last seen Sun at 14:02", where it read "last seen at Sun
         * 14:02". As on the web (sayOnce in src/lib/uiText.ts).
         */
        fun seenSentence(seenAt: Instant, now: Instant = Instant.now(), sentence: (time: String) -> String): String {
            val time = seenTime(seenAt, now)
            val text = sentence(time)
            val at = text.indexOf(time)
            if (at <= 0 || time == clockTime(seenAt)) return text
            val word = localized("%1\$@ at %2\$@").substringAfter("%1\$@").substringBefore("%2\$@").trim()
            val before = text.substring(0, at).trimEnd()
            if (word.isEmpty() || !before.endsWith(" $word")) return text
            return before.dropLast(word.length) + text.substring(at)
        }

        /** The body of the out-of-date card: "Last update 14:02. You’re offline. Check your connection." */
        fun outOfDateBody(failure: ScooterLoadFailure, lastUpdate: Instant): String =
            "${stringFormat(localized("Last update %@."), clockTime(lastUpdate))} ${failure.message}"
    }
}

/** An app whose scooters are drawn faded in view where they were last seen, for the dock's status line. */
data class ScooterFadedApp(val provider: ScooterProvider, val status: ScooterLastSeenStatus)

/** What the dock shows, in one line: the panel of a large window, folded, shows it under its search bar. "23 m · Bird · 1 min · Live". */
data class ScooterDockLine(
    val mark: Mark,
    /** What the line is about: "23 m", "22 scooters", "Finding scooters…". */
    val title: String,
    /** What follows it: "Bird", "1 min". */
    val details: List<String> = emptyList(),
    /** How fresh the data is, last: "Live", or a failed refresh in the warning colour. */
    val status: ScooterDockStatus? = null,
    /** The mark is a warning: the positions on the map are out of date. */
    val isWarning: Boolean = false,
) {
    sealed interface Mark {
        /** A dot in the provider's colour: the nearest scooter, a scooter's card or a bay's. */
        data class Provider(val provider: ScooterProvider?) : Mark

        /** A spinner while scooters are being found. */
        data object Progress : Mark

        /** The symbol of one of the dock's other cards. */
        data class Symbol(val name: String) : Mark
    }

    /** The parts of the line, in order; it is written with a dot between them, and wraps between them, never inside one. */
    val parts: List<String> get() = listOf(title) + details + listOfNotNull(status?.briefText)

    /** What TalkBack reads: the same parts with a pause between them rather than a dot. */
    val accessibilityLabel: String get() = parts.joinToString(", ")
}

sealed interface ScooterDockNotice {
    /** The city in view bans renting at night: a moon rather than a warning. */
    data class Curfew(val curfew: RentalCurfew.Active) : ScooterDockNotice

    /** The city in view has no scooters this part of the year: a calendar. */
    data class Season(val season: ScooterSeasonalPause.Active) : ScooterDockNotice

    /** Named providers, in catalogue order; never empty. */
    data class ProvidersDown(val providers: List<ScooterProvider>) : ScooterDockNotice

    /** Only sources that belong to no known provider failed. */
    data object SomeProvidersDown : ScooterDockNotice

    /**
     * Every provider in view is one ScootRadar no longer shows here (meta.unsupported), as Ryde in Umeå: named, in
     * catalogue order; never empty. Where another provider operates in view, its greyed chip alone says it.
     */
    data class Unsupported(val providers: List<ScooterProvider>) : ScooterDockNotice

    /**
     * Only brands ScootRadar doesn't show here yet run in view (meta.notYet), beside providers it no longer shows or
     * alone: named, by name; never empty. Where a provider it shows operates in view, their greyed chips alone say it.
     */
    data class NotYet(val brands: List<ScooterNotYetBrand>) : ScooterDockNotice

    /**
     * Only providers gone from here run in view, perhaps beside others on a break (meta.departed): named, with the town
     * of one; never empty. Of those on a break the season's notice speaks, and where a provider ScootRadar shows
     * operates in view, their greyed chips alone say it, as on the website (departedNotice in dockModel.ts).
     */
    data class Departed(val providers: List<ScooterProviderAway.Departed>) : ScooterDockNotice

    data class Truncated(val shown: Int, val total: Int) : ScooterDockNotice

    data object ParkingUnavailable : ScooterDockNotice

    data object ParkingOutOfDate : ScooterDockNotice

    val id: ScooterDockNotice get() = this

    /** The SF Symbol the iPhone draws; the app picks its own icon for each. */
    val systemImage: String
        get() = when (this) {
            is Curfew -> "moon.fill"
            is Season -> "calendar"
            // Not trouble with the data: ScootRadar's own choice, which the chip's tap explains.
            is Unsupported, is NotYet, is Departed -> "info.circle"
            else -> "exclamationmark.triangle"
        }

    /** A ban or a season is the city's rule, not trouble with the data. */
    val isCalm: Boolean get() = this is Curfew || this is Season

    val text: String
        get() = when (this) {
            is Curfew -> stringFormat(
                localized("Night ban in %1\$@: no scooter rentals until %2\$@"),
                curfew.city,
                ScooterDockStatus.clockTime(curfew.until, curfew.timeZone),
            )
            is Season -> when (val back = season.back) {
                is ScooterSeasonalPause.Return.Month -> stringFormat(
                    if (season.bikes) {
                        localized("Off season in %1\$@: bikes are back in %2\$@")
                    } else {
                        localized("Off season in %1\$@: scooters are back in %2\$@")
                    },
                    season.city,
                    ScooterSeasonalPause.monthName(back.month),
                )
                is ScooterSeasonalPause.Return.Clear -> stringFormat(
                    localized("Off season in %1\$@: from %2\$@ until the streets are clear"),
                    season.city,
                    ScooterSeasonalPause.dayName(back.from),
                )
                ScooterSeasonalPause.Return.Spring -> stringFormat(
                    if (season.bikes) {
                        localized("Off season in %@: bikes are back in spring")
                    } else {
                        localized("Off season in %@: scooters are back in spring")
                    },
                    season.city,
                )
                ScooterSeasonalPause.Return.SeasonOver -> stringFormat(
                    localized("Off season in %@: scooters are back when the operator reopens"),
                    season.city,
                )
            }
            is ProvidersDown -> when (providers.size) {
                1 -> stringFormat(localized("No data from %@ right now."), providers[0].displayName)
                2 -> stringFormat(
                    localized("No data from %1\$@ or %2\$@ right now."),
                    providers[0].displayName,
                    providers[1].displayName,
                )
                else -> stringFormat(localized("No data from %lld providers right now."), providers.size.toLong())
            }
            SomeProvidersDown -> localized("No data from some providers right now.")
            is Unsupported -> when (providers.size) {
                1 -> stringFormat(localized("ScootRadar no longer shows %@ here."), providers[0].displayName)
                2 -> stringFormat(
                    localized("ScootRadar no longer shows %1\$@ and %2\$@ here."),
                    providers[0].displayName,
                    providers[1].displayName,
                )
                else -> localized("ScootRadar no longer shows some providers here.")
            }
            is NotYet -> when (brands.size) {
                1 -> stringFormat(localized("ScootRadar doesn’t show %@ here yet."), brands[0].name)
                2 -> stringFormat(localized("ScootRadar doesn’t show %1\$@ or %2\$@ here yet."), brands[0].name, brands[1].name)
                else -> localized("ScootRadar doesn’t show some providers here yet.")
            }
            is Departed -> {
                // Where one of them still rents bikes, that they no longer rent scooters is true of them all.
                val bikesStay = providers.any { it.bikesStay }
                when (providers.size) {
                    1 -> stringFormat(
                        if (bikesStay) localized("%1\$@ no longer rents scooters in %2\$@.") else localized("%1\$@ has left %2\$@."),
                        providers[0].provider.displayName,
                        providers[0].city,
                    )
                    2 -> stringFormat(
                        if (bikesStay) {
                            localized("%1\$@ and %2\$@ no longer rent scooters here.")
                        } else {
                            localized("%1\$@ and %2\$@ have left this area.")
                        },
                        providers[0].provider.displayName,
                        providers[1].provider.displayName,
                    )
                    else ->
                        if (bikesStay) {
                            localized("Some providers no longer rent scooters here.")
                        } else {
                            localized("Some providers have left this area.")
                        }
                }
            }
            is Truncated -> stringFormat(
                localized("Showing %1\$@ of %2\$@ — zoom in to see all"),
                shown.formatted(ScooterLanguage.current.locale),
                total.formatted(ScooterLanguage.current.locale),
            )
            ParkingUnavailable -> localized("Parking bays unavailable right now")
            ParkingOutOfDate -> localized("Parking bays may be out of date")
        }

    companion object {
        /**
         * A night ban first, as some operators keep listing their scooters through it, then the season,
         * providers down, truncation and parking. A pause until the streets are clear has no end to wait for:
         * it gives way once `scootersInView`, whatever the filters hide. So does a season its operators have
         * closed (they say when it opens again), and one beside a town that has scooters, as those in view may be
         * that town's. With Parking spots off in the Filters, the map shows no bays, and nothing is said of them, as
         * on the website (dockModel.ts). [everyUnsupported] are the providers ScootRadar no
         * longer shows here where no other operates in view, named after those down, and [everyNotYet] the brands it
         * doesn't show here yet where no provider it shows operates in view, named after them, then [everyDeparted] the
         * providers gone from here where no provider it shows operates in view.
         */
        fun notices(
            curfew: RentalCurfew.Active? = null,
            season: ScooterSeasonalPause.Active? = null,
            scootersInView: Boolean = false,
            health: ScooterProviderHealth,
            metadata: ScooterResponseMetadata,
            shownCount: Int,
            parking: Boolean = true,
            everyUnsupported: List<ScooterProvider> = emptyList(),
            everyNotYet: List<ScooterNotYetBrand> = emptyList(),
            everyDeparted: List<ScooterProviderAway.Departed> = emptyList(),
        ): List<ScooterDockNotice> {
            val notices = mutableListOf<ScooterDockNotice>()
            // Not said where the season says the scooters are away and none is in view: "no scooter rentals until 05:00"
            // would promise them for the morning, as in Trondheim each Friday and Saturday night of the winter.
            if (curfew != null && (season == null || scootersInView)) notices += Curfew(curfew)
            if (season != null && !(scootersInView && season.givesWayToScooters)) notices += Season(season)
            if (health.downProviders.isNotEmpty()) {
                notices += ProvidersDown(health.downProviders)
            } else if (health.hasUnknownFailures) {
                notices += SomeProvidersDown
            }
            if (everyUnsupported.isNotEmpty()) notices += Unsupported(everyUnsupported)
            if (everyNotYet.isNotEmpty()) notices += NotYet(everyNotYet)
            if (everyDeparted.isNotEmpty()) notices += Departed(everyDeparted)
            if (metadata.truncated) {
                notices += Truncated(shown = shownCount, total = metadata.totalVehicles ?: shownCount)
            }
            // With the bays off the map, nothing is said of them.
            if (parking) {
                if (metadata.parkingStatus == "failed" || metadata.parkingStatus == "partial") {
                    notices += ParkingUnavailable
                } else if (metadata.parkingStatus == "stale") {
                    notices += ParkingOutOfDate
                }
            }
            return notices
        }
    }
}

enum class ScooterDockHint {
    /** City totals are on screen: "Tap a city to see its scooters." (its bikes, its vehicles). */
    TapCity,

    /**
     * A covered area with no scooters: "No scooters here right now. Zoom out or move the map.", or no bikes, or no
     * vehicles with both kinds.
     */
    EmptyArea,
    ;

    val text: String get() = text(ScooterVehicleKinds.Scooters)

    /** The line for the kinds shown. */
    fun text(kinds: ScooterVehicleKinds): String = when (this) {
        TapCity -> when (kinds) {
            ScooterVehicleKinds.Scooters -> localized("Tap a city to see its scooters.")
            ScooterVehicleKinds.Bikes -> localized("Tap a city to see its bikes.")
            ScooterVehicleKinds.Both -> localized("Tap a city to see its vehicles.")
        }
        EmptyArea -> when (kinds) {
            ScooterVehicleKinds.Scooters -> localized("No scooters here right now. Zoom out or move the map.")
            ScooterVehicleKinds.Bikes -> localized("No bikes here right now. Zoom out or move the map.")
            ScooterVehicleKinds.Both -> localized("No vehicles here right now. Zoom out or move the map.")
        }
    }
}
