package com.plhery.scootradar.app

import android.content.Context
import android.icu.text.DecimalFormatSymbols
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.provider.Settings
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.BuildConfig
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.RidePriceFormatter
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterCardContent
import com.plhery.scootradar.core.model.ScooterCardFigure
import com.plhery.scootradar.core.model.ScooterDateFormat
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterLengthUnit
import com.plhery.scootradar.core.model.ScooterLinks
import com.plhery.scootradar.core.model.ScooterListFormat
import com.plhery.scootradar.core.model.ScooterMapStart
import com.plhery.scootradar.core.model.ScooterMeasureFormat
import com.plhery.scootradar.core.model.ScooterNumberFormat
import com.plhery.scootradar.core.model.ScooterStartPlace
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import okhttp3.Request
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowNetworkCapabilities
import java.math.BigDecimal
import java.net.InetAddress
import java.net.ServerSocket
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

@RunWith(AndroidJUnit4::class)
@Config(qualifiers = "en-rUS")
class AppContainerTest {
    private val context: Context = ApplicationProvider.getApplicationContext()

    private val integer = ScooterNumberFormat.integer
    private val amount = ScooterNumberFormat.amount
    private val currency = ScooterNumberFormat.currency
    private val length = ScooterMeasureFormat.length
    private val skeleton = ScooterDateFormat.skeleton
    private val timeZone = ScooterDateFormat.timeZone
    private val and = ScooterListFormat.and
    private val launchLocale = ScooterLanguage.launchLocale
    private val appVersion = ScooterLinks.appVersion
    private val zone = TimeZone.getDefault()

    // Hooks that are not the container's, which it must replace.
    private val noInteger: (Long, Locale) -> String = { _, _ -> "" }
    private val noAmount: (BigDecimal, String, Int, Locale) -> String = { _, _, _, _ -> "" }
    private val noCurrency: (BigDecimal, String, Int, Locale) -> String? = { _, _, _, _ -> null }
    private val noLength: (BigDecimal, ScooterLengthUnit, Locale) -> String = { _, _, _ -> "" }
    private val noSkeleton: (String, Instant, ZoneId, Locale) -> String = { _, _, _, _ -> "" }
    private val noTimeZone: () -> ZoneId = { ZoneId.of("UTC") }
    private val noAnd: (List<String>, Locale) -> String = { _, _ -> "" }
    private val noLaunchLocale: () -> Locale = { Locale.ROOT }

    @Before
    fun setUp() {
        ScooterNumberFormat.integer = noInteger
        ScooterNumberFormat.amount = noAmount
        ScooterNumberFormat.currency = noCurrency
        ScooterMeasureFormat.length = noLength
        ScooterDateFormat.skeleton = noSkeleton
        ScooterDateFormat.timeZone = noTimeZone
        ScooterListFormat.and = noAnd
        ScooterLanguage.launchLocale = noLaunchLocale
        ScooterLinks.appVersion = ""
    }

    @After
    fun tearDown() {
        ScooterNumberFormat.integer = integer
        ScooterNumberFormat.amount = amount
        ScooterNumberFormat.currency = currency
        ScooterMeasureFormat.length = length
        ScooterDateFormat.skeleton = skeleton
        ScooterDateFormat.timeZone = timeZone
        ScooterListFormat.and = and
        ScooterLanguage.launchLocale = launchLocale
        ScooterLinks.appVersion = appVersion
        Settings.System.putString(context.contentResolver, Settings.System.TIME_12_24, null)
        TimeZone.setDefault(zone)
    }

    @Test
    fun theContainerSetsEveryHookAsTheAppStarts() {
        AppContainer(context).setHooks()

        assertNotSame(noInteger, ScooterNumberFormat.integer)
        assertNotSame(noAmount, ScooterNumberFormat.amount)
        assertNotSame(noCurrency, ScooterNumberFormat.currency)
        assertNotSame(noLength, ScooterMeasureFormat.length)
        assertNotSame(noSkeleton, ScooterDateFormat.skeleton)
        assertNotSame(noTimeZone, ScooterDateFormat.timeZone)
        assertNotSame(noAnd, ScooterListFormat.and)
        assertNotSame(noLaunchLocale, ScooterLanguage.launchLocale)
        assertEquals(BuildConfig.VERSION_NAME, ScooterLinks.appVersion)
    }

    @Test
    fun theHooksWriteAsAndroidsICUDoes() {
        AppContainer(context).setHooks()
        val spain = Locale.forLanguageTag("es-ES")
        val us = Locale.US

        // Spanish groups from five digits on, as CLDR has it and Foundation writes it.
        assertEquals("1005", ScooterNumberFormat.integer(1005, spain))
        assertEquals("12.345", ScooterNumberFormat.integer(12_345, spain))
        assertEquals("5,20", ScooterNumberFormat.amount(BigDecimal("5.2"), "EUR", 2, spain))
        assertEquals("0.12", ScooterNumberFormat.amount(BigDecimal("0.125"), "USD", 2, us))
        assertEquals("$0.42", ScooterNumberFormat.currency(BigDecimal("0.42"), "USD", 2, us))
        // A code that names no currency is written as itself; another gives the locale's.
        assertTrue(ScooterNumberFormat.currency(BigDecimal("1"), "XYZ", 2, us)!!.startsWith("XYZ"))
        assertEquals("$1.00", ScooterNumberFormat.currency(BigDecimal("1"), "usd", 2, us))
        assertEquals("1.3 km", ScooterMeasureFormat.length(BigDecimal("1.3"), ScooterLengthUnit.Kilometers, us))
        assertEquals("320 m", ScooterMeasureFormat.length(BigDecimal("320"), ScooterLengthUnit.Meters, us))
        assertEquals("Bird, Voi, and Lime", ScooterListFormat.and(listOf("Bird", "Voi", "Lime"), us))

        // The phone's 12- or 24-hour setting.
        val time = Instant.parse("2026-10-18T14:13:00Z")
        val zurich = ZoneId.of("Europe/Zurich")
        Settings.System.putString(context.contentResolver, Settings.System.TIME_12_24, "12")
        assertEquals("4:13\u202FPM", ScooterDateFormat.skeleton("jm", time, zurich, us))
        Settings.System.putString(context.contentResolver, Settings.System.TIME_12_24, "24")
        assertEquals("16:13", ScooterDateFormat.skeleton("jm", time, zurich, us))
        // Left to the locale, the hour is the launch locale's, which carries the phone's region, and not the
        // app's own "en": English in Switzerland writes 24-hour times.
        Settings.System.putString(context.contentResolver, Settings.System.TIME_12_24, null)
        assertEquals("16:13", ScooterDateFormat.skeleton("jm", time, zurich, Locale.forLanguageTag("en-CH")))
        assertEquals("4:13\u202FPM", ScooterDateFormat.skeleton("jm", time, zurich, us))
    }

    /**
     * A bare amount, whose currency the label under the card's figure names, is written as the fare beside it writes
     * money, without the symbol: Swiss French money takes a point where its numbers take a comma ("26,8 km"), so the
     * figure reads "5.00" beside "1.00 CHF", not "5,00". Lengths keep the locale's own decimal.
     */
    @Test
    fun aBareAmountReadsAsThePricesBesideIt() {
        AppContainer(context).setHooks()
        val swissFrench = Locale.forLanguageTag("fr-CH")
        val swissGerman = Locale.forLanguageTag("de-CH")
        val french = Locale.forLanguageTag("fr-FR")
        val icelandic = Locale.forLanguageTag("is-IS")
        val five = BigDecimal("5.00")

        assertEquals("5.00", ScooterNumberFormat.amount(five, "CHF", 2, swissFrench))
        assertEquals("1.00\u00A0CHF", ScooterNumberFormat.currency(BigDecimal("1"), "CHF", 2, swissFrench))
        assertEquals("26,8\u202Fkm", ScooterMeasureFormat.length(BigDecimal("26.8"), ScooterLengthUnit.Kilometers, swissFrench))
        assertEquals("5.00", ScooterNumberFormat.amount(five, "CHF", 2, swissGerman))
        assertEquals("CHF\u00A01.00", ScooterNumberFormat.currency(BigDecimal("1"), "CHF", 2, swissGerman))
        assertEquals("5,00", ScooterNumberFormat.amount(five, "EUR", 2, french))
        assertEquals("1,00\u00A0€", ScooterNumberFormat.currency(BigDecimal("1"), "EUR", 2, french))
        assertEquals("5.00", ScooterNumberFormat.amount(five, "USD", 2, Locale.US))
        assertEquals("1,234.50", ScooterNumberFormat.amount(BigDecimal("1234.5"), "USD", 2, Locale.US))
        // A currency without cents, which RidePriceFormatter asks for with no digits.
        assertEquals("350", ScooterNumberFormat.amount(BigDecimal("350.00"), "ISK", 0, icelandic))
        assertEquals("350", ScooterNumberFormat.amount(BigDecimal("350.00"), "ISK", 0, Locale.US))

        // The card's figure, through RidePriceFormatter, in French as a phone in Switzerland has it.
        val launch = ScooterLanguage.launchLocale
        ScooterLanguage.launchLocale = { swissFrench }
        ScooterLanguage.current = ScooterLanguage.Fr
        try {
            assertEquals("5.00", RidePriceFormatter.amount(minorUnits = 500, currency = "chf"))
            assertEquals("1.00\u00A0CHF", RidePriceFormatter.string(minorUnits = 100, currency = "CHF"))
            assertEquals("350", RidePriceFormatter.amount(minorUnits = 35_000, currency = "ISK"))
        } finally {
            ScooterLanguage.current = ScooterLanguage.atLaunch
            ScooterLanguage.launchLocale = launch
        }
    }

    /**
     * The card's distance and range set their unit smaller than their number in French too, where Android's ICU writes
     * a narrow no-break space between them ("24\u202Fm"): parted at U+00A0 alone, the figure read "24m" (app-ar). A
     * space or an apostrophe grouping the digits stays in the number.
     */
    @Test
    fun aLengthsUnitIsApartFromItsNumberAsAndroidWritesIt() {
        AppContainer(context).setHooks()
        // Swiss German groups its digits with an apostrophe, typographic or ASCII by ICU version.
        val swiss = DecimalFormatSymbols.getInstance(Locale.forLanguageTag("de-CH")).groupingSeparator
        val expectations = listOf(
            Triple("fr-CH", 24.0, "24" to "m"), Triple("fr-CH", 26_800.0, "26,8" to "km"),
            Triple("fr-FR", 117.0, "117" to "m"), Triple("fr-FR", 1_234_000.0, "1\u202F234" to "km"),
            Triple("de-CH", 24.0, "24" to "m"), Triple("de-CH", 1_234_000.0, "1${swiss}234" to "km"),
            Triple("en-US", 24.0, "80" to "ft"), Triple("en-US", 3_000.0, "1.9" to "mi"),
            Triple("nb-NO", 24.0, "24" to "m"), Triple("nb-NO", 1_234_000.0, "1\u00A0234" to "km"),
        )
        for ((tag, meters, parts) in expectations) {
            assertEquals("$tag $meters", parts, Scooter.lengthParts(meters, Locale.forLanguageTag(tag)))
        }
        // The card's own figure for a scooter 24 m away, in Swiss French.
        val card = ScooterCardContent(
            Scooter(provider = "lime", latitude = 47.0, longitude = 8.0),
            metres = 24.0,
            quote = null,
            locale = Locale.forLanguageTag("fr-CH"),
        )
        val distance = card.figures.single { it.kind == ScooterCardFigure.Kind.Distance }
        assertEquals("24" to "m", distance.value to distance.unit)
    }

    /**
     * LOG-355: the day a price was checked is written at UTC, as the iPhone writes it at GMT (ScooterControls.swift:
     * 1952-1962). The app hands Android's ICU ZoneOffset.UTC, whose id "Z" ICU knows only as an unknown zone at
     * offset 0, and the phone's own zone doesn't come in, east of UTC or west.
     */
    @Test
    fun theHooksWriteAtUTCWhateverThePhonesZone() {
        AppContainer(context).setHooks()
        ScooterLanguage.launchLocale = { Locale.US }
        Settings.System.putString(context.contentResolver, Settings.System.TIME_12_24, "24")
        try {
            for (id in listOf("Pacific/Auckland", "America/Los_Angeles")) {
                TimeZone.setDefault(TimeZone.getTimeZone(id))
                assertEquals(id, "23:00", ScooterDateFormat.skeleton("jm", Instant.ofEpochSecond(23 * 3600L), ZoneOffset.UTC, Locale.US))
                val december = Instant.parse("2026-12-01T00:00:00Z")
                assertEquals(id, "Oct 18", RidePriceFormatter.listedDay("2026-10-18", now = december))
                assertEquals(id, "Dec 31", RidePriceFormatter.listedDay("2026-12-31", now = Instant.parse("2026-12-31T23:30:00Z")))
                assertEquals(id, "Dec 31, 2026", RidePriceFormatter.listedDay("2026-12-31", now = Instant.parse("2027-01-01T00:30:00Z")))
            }
        } finally {
            ScooterLanguage.current = ScooterLanguage.atLaunch
        }
    }

    /**
     * LOG-009: Android's errors don't say "offline" as URLError's codes do, so a failed request is offline when
     * no network Android has validated as reaching the internet is up (ScooterAPI.swift:110-114).
     */
    @Test
    fun onlyANetworkAndroidValidatedIsOnline() {
        val container = AppContainer(context)
        val connectivity = context.getSystemService(ConnectivityManager::class.java)
        val network = checkNotNull(connectivity.activeNetwork)

        shadowOf(connectivity).setNetworkCapabilities(
            network,
            ShadowNetworkCapabilities.newInstance().also { shadowOf(it).addCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) },
        )
        assertFalse(container.isOffline())

        // Connected, as to a hotel's Wi-Fi before its login page: not validated.
        shadowOf(connectivity).setNetworkCapabilities(
            network,
            ShadowNetworkCapabilities.newInstance().also { shadowOf(it).addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) },
        )
        assertTrue(container.isOffline())

        // No network at all.
        shadowOf(connectivity).setDefaultNetworkActive(false)
        assertTrue(container.isOffline())
    }

    /**
     * X-M21: the loads under way end as the phone goes offline, where a socket of the network Android lost waited out
     * its 20 seconds and the iPhone's URLSession ends them at once. The app watches from its start.
     */
    @Test
    fun theLoadsUnderWayEndAsThePhoneGoesOffline() {
        val connectivity = context.getSystemService(ConnectivityManager::class.java)
        val callbacks = shadowOf(connectivity).networkCallbacks.toSet()
        assertEquals("the app's own, from its start", 1, callbacks.size)
        var lost = 0
        AppContainer(context).watchNetwork { lost++ }
        val callback = (shadowOf(connectivity).networkCallbacks - callbacks).single()
        val network = checkNotNull(connectivity.activeNetwork)

        // Android calls a default network's onLost only when no other network takes its place, and what it says of
        // the networks then may be out of date: a validated one still reported doesn't keep the loads (review-app-ah 2).
        shadowOf(connectivity).setNetworkCapabilities(
            network,
            ShadowNetworkCapabilities.newInstance().also { shadowOf(it).addCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) },
        )
        callback.onLost(network)
        assertEquals("the default network lost, a validated one still reported", 1, lost)

        // Which Robolectric tells the callbacks of.
        shadowOf(connectivity).setDefaultNetworkActive(false)
        assertEquals("the last network lost", 2, lost)
    }

    /**
     * X-M21: the watch the app sets as it starts is the server's, and not only a callback: the loss ends the server's
     * requests and closes the connections they keep, which only the API's networkLost does (review-app-ah 3). An idle
     * connection to the phone itself stands for the server's.
     *
     * The client is the app's one (ScooterAPI.privateClient), shared by every test in the process, where an earlier
     * one's request may still be under way and join the pool at any moment: so the test follows its own connection,
     * which the server sees closed, rather than counting the pool's.
     */
    @Test
    fun theAppsOwnWatchClosesTheServersConnections() {
        val connectivity = context.getSystemService(ConnectivityManager::class.java)
        val watch = shadowOf(connectivity).networkCallbacks.single()
        withIdleConnection { closed ->
            assertFalse("the connection kept", closed.await(300, TimeUnit.MILLISECONDS))

            watch.onLost(checkNotNull(connectivity.activeNetwork))
            assertTrue("the connection closed with the network", closed.await(5, TimeUnit.SECONDS))
        }
    }

    /**
     * Another network taking the place of the one the phone's requests went out on, which Android tells as no loss:
     * mobile data taking a Wi-Fi's that no longer reaches the internet. The server's idle connections go over the
     * Wi-Fi they were opened on, so they close, where the next request would have waited out its 20 seconds on one.
     * The same network told again keeps them.
     */
    @Test
    fun theAppsOwnWatchClosesTheServersConnectionsAsAnotherNetworkTakesOver() {
        val connectivity = context.getSystemService(ConnectivityManager::class.java)
        val watch = shadowOf(connectivity).networkCallbacks.single()
        val wifi = checkNotNull(connectivity.activeNetwork)
        val mobile = connectivity.allNetworks.first { it != wifi }
        watch.onAvailable(wifi)
        withIdleConnection { closed ->
            watch.onAvailable(wifi)
            assertFalse("the connection kept on the same network", closed.await(300, TimeUnit.MILLISECONDS))

            watch.onAvailable(mobile)
            assertTrue("the connection closed as mobile data took over", closed.await(5, TimeUnit.SECONDS))
        }
    }

    /**
     * The map asks again once a network reaches the internet, not as it connects: there Android has not seen it do so
     * yet, and a hotel's Wi-Fi may not before its login page. The network the app started on is no news.
     */
    @Test
    fun aNetworkIsBackOnceItReachesTheInternet() {
        val connectivity = context.getSystemService(ConnectivityManager::class.java)
        val callbacks = shadowOf(connectivity).networkCallbacks.toSet()
        val wifi = checkNotNull(connectivity.activeNetwork)
        val mobile = connectivity.allNetworks.first { it != wifi }
        val connected = ShadowNetworkCapabilities.newInstance().also { shadowOf(it).addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) }
        val reaching = ShadowNetworkCapabilities.newInstance().also { shadowOf(it).addCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) }
        shadowOf(connectivity).setNetworkCapabilities(wifi, reaching)
        var reached = 0
        AppContainer(context).watchNetwork(reached = { reached++ })
        val watch = (shadowOf(connectivity).networkCallbacks - callbacks).single()

        watch.onAvailable(wifi)
        watch.onCapabilitiesChanged(wifi, reaching)
        assertEquals("the one the app started on", 0, reached)

        watch.onLost(wifi)
        watch.onAvailable(wifi)
        watch.onCapabilitiesChanged(wifi, connected)
        assertEquals("connected only", 0, reached)
        watch.onCapabilitiesChanged(wifi, reaching)
        watch.onCapabilitiesChanged(wifi, reaching)
        assertEquals("told twice, back once", 1, reached)

        watch.onAvailable(mobile)
        watch.onCapabilitiesChanged(mobile, reaching)
        assertEquals("another network", 2, reached)
    }

    /**
     * An idle connection of the app's own client (ScooterAPI.privateClient), to the phone itself, which stands for
     * the server's: [closed] counts down as the client closes it, which the server sees.
     */
    private fun withIdleConnection(test: (closed: CountDownLatch) -> Unit) {
        val api = (context as ScooterApplication).container.api
        val closed = CountDownLatch(1)
        ServerSocket(0, 1, InetAddress.getLoopbackAddress()).use { server ->
            thread(name = "Server") {
                server.accept().use { socket ->
                    socket.soTimeout = 10_000
                    val request = socket.getInputStream().bufferedReader()
                    while (!request.readLine().isNullOrEmpty()) Unit
                    socket.getOutputStream().apply { write("HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n".toByteArray()); flush() }
                    // The client closing its end, which the next read sees as the stream's end.
                    if (runCatching { request.read() }.getOrNull() == -1) closed.countDown()
                }
            }
            val url = "http://${server.inetAddress.hostAddress}:${server.localPort}/"
            api.client.newCall(Request.Builder().url(url).build()).execute().close()
            test(closed)
        }
    }

    /** LOG-345: the zone is read once, as the iPhone's static let is, the first time the start is asked for. */
    @Test
    fun theMapOpensWhereTheZoneSaidWhenTheStartWasFirstAskedFor() {
        val container = AppContainer(context)
        TimeZone.setDefault(TimeZone.getTimeZone("Europe/Berlin"))
        val start = container.start
        assertEquals(ScooterStartPlace.start(forTimeZone = "Europe/Berlin"), start)

        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Tokyo"))
        assumeTrue(ScooterStartPlace.start(forTimeZone = "Asia/Tokyo") != start)
        assertEquals(start, container.start)
    }

    /** A phone set to an offset rather than a place has a zone the catalog doesn't know: the map opens on Switzerland. */
    @Test
    fun aZoneThatIsOnlyAnOffsetOpensOnSwitzerland() {
        TimeZone.setDefault(TimeZone.getTimeZone("GMT+01:00"))
        assertEquals("GMT+01:00", TimeZone.getDefault().id)
        assertEquals(ScooterMapStart.switzerland, AppContainer(context).start)
    }

    /** The app's recent place is kept with this build's version code, and read back as this build kept it (Desk [372]). */
    @Test
    fun theRecentPlaceIsReadAsThisBuildKeptIt() {
        // "No data" where the bundled areas say there is: read as kept only by the build that kept it.
        val place = MapDestination("Bahnhofstrasse 12", "8001 Zürich", GeoPoint(47.3717, 8.5392), MapDestination.Kind.Address, isCovered = false)
        try {
            AppContainer(context).recentPlace.save(place)
            val text = SharedPreferencesScooterDefaults(context.getSharedPreferences("RecentPlace", Context.MODE_PRIVATE)).string(forKey = "recent-place-v1")
            assertEquals(JsonPrimitive(BuildConfig.VERSION_CODE.toString()), Json.parseToJsonElement(text!!).jsonObject["build"])
            assertEquals(place, AppContainer(context).recentPlace.load())
        } finally {
            AppContainer(context).recentPlace.save(null)
        }
    }
}
