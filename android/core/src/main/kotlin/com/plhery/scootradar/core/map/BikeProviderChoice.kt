package com.plhery.scootradar.core.map

/**
 * The catalog's providers on 5 December 2026, when the bikes' list began (Desk [552]), then those added since, together,
 * in order: they tell the day a list was made. Up to January 2027 the same as the website's
 * (PROVIDERS_SINCE_5_DECEMBER_2026 in src/lib/providerFilterStorage.ts), which ends there. Here, as on the iPhone, each
 * release adds those put on the map since the last, one group a day, in order (android/README.md, "Releases"): a build
 * before only-bike-provider goes on keeping lists without it until its rider updates.
 */
internal val PROVIDERS_SINCE_5_DECEMBER_2026: List<List<String>> = listOf(
    listOf(
        "alpaca", "ba_ecobici", "beam", "beryl", "bicimad", "bicing", "bike_itau", "bike_share_toronto", "bikemi",
        "binbin", "bird", "bixi", "bluebike", "bolt", "bolt_hopp", "callabike", "dart", "deer", "docomo", "donkey",
        "dott", "ecobici", "elerent", "flamingo", "gcoo", "hellocycling", "hopp", "hoppy", "indego", "jet", "jolt",
        "kickgoing", "lime", "luup", "lyft", "mevo", "mibici", "mobi", "molbubi", "move", "naolib", "nextbike",
        "ovfiets", "pony", "publibike", "qick", "ride_mobility", "ridemovi", "ryde", "saham", "santander_cycles",
        "sevici", "spin", "swabi", "swing", "tembici", "valenbisi", "velib", "velo_antwerpen", "velotoulouse", "velov",
        "veo", "villo", "vlille", "voi", "whoosh", "xingxing", "yoio", "zelectra", "zeus", "zippy",
    ),
    listOf("felyx", "cooltra", "check", "dublinbikes", "veloh", "lovelo", "verona_bike", "oslo_bysykkel"),
    listOf("metro_bike_share"),
    listOf("tugo", "lundahoj", "bublr", "careem_bike", "hsl_city_bikes", "malmo_by_bike", "le_velo_tbm"),
    listOf("moin"),
    listOf("stadtrad_hamburg"),
    listOf("carvelo", "pick_e_bike", "bleeper", "moby", "bcycle"),
    listOf("lastenvelo", "esel", "whitebikes", "trondheim_bysykkel", "cyclocity_vilnius"),
    listOf("levelo", "bizi", "aar_bike", "bilbaobizi", "kolumbus"),
    listOf("bicikelj", "biki", "avelo", "mibicitubici", "vilvolt", "velivert"),
    listOf("c_velo", "bicicoruna", "dbizi", "tanlib", "velonecy", "velo_star"),
    listOf("sobi_hamilton", "mbajk", "pogoh", "monabike"),
    listOf("neuron"),
    listOf("long_beach_bike_share"),
)

/** The providers on by [providersChosen]: for the bikes, and for the [scooters] where they change too. */
internal data class ProvidersChosen(val scooters: Set<String>?, val bikes: Set<String>)

/**
 * The providers on that a bikes' list kept before only-bike-provider was made with, read once; null for one to read as
 * it was kept. Until then the bikes of every provider the catalog added came on beside the one a rider had alone, and a
 * tap on that one's chip left the new ones.
 *
 * One provider on then is alone again. None on then is a rider who tapped their own one off once a new one had joined
 * it: with Both an empty map but for the new ones, so every provider is on again, the scooters' too. But where the one
 * on for scooters is also the only one the bikes' list leaves on of those the catalog had when it came, it was chosen
 * alone for both. Two or more are as they were kept, and so is what was tapped with Bikes alone, which can't be told
 * from a choice. So are two or more on for scooters and bikes alike, however new one is: they were chosen with Both,
 * since a provider that joined one's bikes by itself is off for its scooters. The same as providersOffByKind in
 * src/lib/providerFilterStorage.ts and the iPhone's providersChosen.
 *
 * [onlyScooters] is only-provider as kept, whether the [catalog] has it or not.
 */
internal fun providersChosen(
    bikesOff: Set<String>,
    scootersOff: Set<String>,
    onlyScooters: String?,
    catalog: Set<String>,
): ProvidersChosen? {
    val on = onWhenMade(bikesOff, catalog)
    if (on.size > 1) return null
    val bikes = catalog - bikesOff
    if (onlyScooters == null && bikes.size > 1 && bikes == catalog - scootersOff) return null
    if (on.size == 1) return ProvidersChosen(scooters = null, bikes = on)
    val all = ProvidersChosen(scooters = catalog, bikes = catalog)
    if (onlyScooters != null && onlyScooters in catalog) {
        return when {
            onlyScooters in bikesOff -> null
            isAloneWhenItCame(onlyScooters, bikesOff, catalog) -> ProvidersChosen(scooters = null, bikes = setOf(onlyScooters))
            else -> all
        }
    }
    return if (onWhenMade(scootersOff, catalog).isEmpty()) all else null
}

/**
 * The providers on once a list of those [off] was made, before the catalog's later ones came on by themselves. Its day
 * is the one that asks for the fewest ticks by hand: all but those on then turned off at once, the later ones none. So a
 * later one turned off by itself doesn't make the list newer, nor one turned on again beside the first make it older.
 */
private fun onWhenMade(off: Set<String>, catalog: Set<String>): Set<String> {
    val dated = PROVIDERS_SINCE_5_DECEMBER_2026.flatten().toSet()
    val days = PROVIDERS_SINCE_5_DECEMBER_2026 + listOf(catalog.filter { it !in dated })
    var on = emptySet<String>()
    var fewest = Int.MAX_VALUE
    for (day in days.indices) {
        val then = days.take(day + 1).flatten().filter { it in catalog && it !in off }.toSet()
        val ticks = then.size + days.drop(day + 1).flatten().count { it in off }
        if (ticks < fewest) {
            on = then
            fewest = ticks
        }
    }
    return on
}

/** Whether the [provider] is the only one the list of those [off] leaves on of those the [catalog] had when it came. */
private fun isAloneWhenItCame(provider: String, off: Set<String>, catalog: Set<String>): Boolean {
    val day = PROVIDERS_SINCE_5_DECEMBER_2026.indexOfFirst { provider in it }
    val then = if (day < 0) catalog else PROVIDERS_SINCE_5_DECEMBER_2026.take(day + 1).flatten()
    return then.filter { it in catalog && it !in off } == listOf(provider)
}
