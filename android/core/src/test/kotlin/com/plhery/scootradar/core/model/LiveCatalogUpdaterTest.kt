package com.plhery.scootradar.core.model

import com.plhery.scootradar.core.api.ScooterAPI
import com.plhery.scootradar.core.api.ScooterAPIClient
import com.plhery.scootradar.core.api.ScooterAPIError
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.map.RecordingAnalytics
import com.plhery.scootradar.core.map.TrackedEvent
import com.plhery.scootradar.core.model.LiveCatalogFixtures.TEST_KEY
import com.plhery.scootradar.core.model.LiveCatalogFixtures.bytes
import com.plhery.scootradar.core.model.LiveCatalogFixtures.real
import com.plhery.scootradar.core.model.LiveCatalogFixtures.realBytes
import com.plhery.scootradar.core.model.LiveCatalogFixtures.string
import com.plhery.scootradar.core.model.LiveCatalogFixtures.with
import com.plhery.scootradar.core.model.LiveCatalogFixtures.withTestBrand
import com.plhery.scootradar.core.model.LiveCatalogUpdater.Outcome
import java.io.File
import java.io.IOException
import java.time.Duration
import java.time.Instant
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * The live catalog asked for again (docs/live-catalog.md, "What the apps do"): at most once every 6 hours once the
 * website answered, at once after an update, with the ETag of the copy the app has; a new copy saved for the next
 * launch and counted, a file failing the checks counted and not saved, a failure silent. Nothing reaches the network:
 * the website is a stand-in, or a server on this machine.
 */
class LiveCatalogUpdaterTest {
    @get:Rule
    val folder = TemporaryFolder()

    private val start: Instant = Instant.parse("2026-12-16T08:00:00Z")
    private var now = start
    private val analytics = RecordingAnalytics()
    private val store by lazy { LiveCatalogStore.standard(folder.root) }

    @After
    fun tearDown() {
        LiveCatalog.resetForTesting()
    }

    /** The website as a stand-in: each request's ETag, and what it answers. */
    private class Website(var answer: () -> LiveCatalogDownload?) : ScooterAPIClient {
        val asked = mutableListOf<String?>()

        override suspend fun liveCatalog(etag: String?): LiveCatalogDownload? {
            asked += etag
            return answer()
        }

        override suspend fun scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int): ScooterResponse = error("Not asked")
    }

    private fun updater(
        build: String = "25",
        installed: Pair<String, String?>? = null,
        directory: LiveCatalogStore = store,
    ) = LiveCatalogUpdater(
        store = directory,
        build = build,
        scope = CoroutineScope(Dispatchers.Unconfined),
        analytics = { analytics.analytics },
        now = { now },
        files = Dispatchers.Unconfined,
        installed = { installed },
    )

    private fun later(hours: Long, minutes: Long = 0) {
        now = start + Duration.ofHours(hours) + Duration.ofMinutes(minutes)
    }

    private val revision: String get() = real.string("revision")

    private fun events(): List<TrackedEvent> = analytics.events.filter { it.name == "catalog_update" }

    @Test
    fun aNewCopyIsSavedForTheNextLaunchAndCountedWithTheBrandsItAdds() = runBlocking {
        val website = Website { LiveCatalogDownload(bytes(withTestBrand()), etag = "\"a\"") }
        assertEquals(Outcome.Saved, updater().refresh(website))

        assertEquals(listOf<String?>(null), website.asked)
        val copy = checkNotNull(store.read())
        assertArrayEquals(bytes(withTestBrand()), copy.data)
        assertEquals("\"a\"", copy.etag)
        assertEquals("25", store.lastAttempt()?.build)
        assertEquals(start, store.lastAttempt()?.at)
        assertEquals(listOf(TrackedEvent(name = "catalog_update", value = 1, result = "saved")), events())
        // This process runs on with the catalog it started with.
        assertNull(LiveCatalog.installedRevision)
    }

    @Test
    fun theWebsiteIsAskedAtMostOnceEverySixHoursWithTheETagOfTheCopy() = runBlocking {
        val website = Website { LiveCatalogDownload(realBytes, etag = "\"a\"") }
        val updater = updater(installed = "older" to "\"old\"")
        assertEquals(Outcome.Saved, updater.refresh(website))
        assertEquals(listOf<String?>("\"old\""), website.asked)
        assertEquals(listOf(TrackedEvent(name = "catalog_update", value = 0, result = "saved")), events())

        later(hours = 5, minutes = 59)
        assertEquals(Outcome.NotDue, updater.refresh(website))
        assertEquals(1, website.asked.size)

        // 6 hours on, it asks with the ETag of the copy it saved: the website has no newer file.
        later(hours = 6)
        website.answer = { null }
        assertEquals(Outcome.NotModified, updater.refresh(website))
        assertEquals(listOf("\"old\"", "\"a\""), website.asked)
        assertEquals(now, store.lastAttempt()?.at)
        assertEquals("\"a\"", store.read()?.etag)
        assertEquals("a 304 is not counted", 1, events().size)

        // The next launch, with that copy installed, waits for the 6 hours from the last answer.
        later(hours = 11)
        assertEquals(Outcome.NotDue, updater(installed = revision to "\"a\"").refresh(website))
        later(hours = 12)
        assertEquals(Outcome.NotModified, updater(installed = revision to "\"a\"").refresh(website))
        assertEquals(listOf("\"old\"", "\"a\"", "\"a\""), website.asked)
    }

    @Test
    fun anUpdateOfTheAppAsksAtOnce() = runBlocking {
        val website = Website { null }
        assertEquals(Outcome.NotModified, updater(build = "25", installed = revision to "\"a\"").refresh(website))
        later(hours = 1)
        assertEquals(Outcome.NotDue, updater(build = "25", installed = revision to "\"a\"").refresh(website))
        assertEquals(Outcome.NotModified, updater(build = "26", installed = revision to "\"a\"").refresh(website))
        assertEquals("26", store.lastAttempt()?.build)
        assertEquals(2, website.asked.size)
    }

    @Test
    fun aClockPutBackIsNoReasonToWait() = runBlocking {
        val website = Website { null }
        assertEquals(Outcome.NotModified, updater(installed = revision to "\"a\"").refresh(website))
        now = start - Duration.ofMinutes(1)
        assertEquals(Outcome.NotModified, updater(installed = revision to "\"a\"").refresh(website))
        assertEquals(2, website.asked.size)
    }

    @Test
    fun aFailureIsSilentAndTheNextLaunchAsksAgain() = runBlocking {
        val website = Website { throw ScooterAPIError.Network(IOException("unreachable")) }
        val updater = updater()
        assertEquals(Outcome.Failed, updater.refresh(website))
        assertNull(store.lastAttempt())
        assertNull(store.read())
        assertEquals(emptyList<TrackedEvent>(), events())

        // This process waits its 6 hours, whatever came of the request.
        later(hours = 1)
        assertEquals(Outcome.NotDue, updater.refresh(website))
        assertEquals(1, website.asked.size)

        // The next launch asks again; this process asks 6 hours on, from the website's last answer.
        website.answer = { LiveCatalogDownload(realBytes, etag = "\"a\"") }
        assertEquals(Outcome.Saved, updater().refresh(website))
        later(hours = 6)
        assertEquals(Outcome.NotDue, updater.refresh(website))
        later(hours = 7)
        website.answer = { null }
        assertEquals(Outcome.NotModified, updater.refresh(website))
        assertEquals(3, website.asked.size)
    }

    @Test
    fun aFileFailingTheChecksIsCountedAndNotSaved() = runBlocking {
        assertEquals(Outcome.Saved, updater().refresh(Website { LiveCatalogDownload(realBytes, etag = "\"a\"") }))
        later(hours = 6)
        val website = Website { LiveCatalogDownload("<html>Maintenance</html>".encodeToByteArray(), etag = "\"b\"") }
        assertEquals(Outcome.Invalid, updater().refresh(website))

        assertArrayEquals("the copy saved is kept", realBytes, store.read()?.data)
        assertEquals("\"a\"", store.read()?.etag)
        assertEquals("the website answered: it is asked again 6 hours on", now, store.lastAttempt()?.at)
        assertEquals(TrackedEvent(name = "catalog_update", result = "invalid"), events().last())
        assertEquals(2, events().size)
    }

    @Test
    fun theSameFileSentAgainKeepsItsNewETagAndIsNotCounted() = runBlocking {
        val website = Website { LiveCatalogDownload(realBytes, etag = "W/\"b\"") }
        assertEquals(Outcome.Unchanged, updater(installed = revision to "\"a\"").refresh(website))
        assertEquals(listOf<String?>("\"a\""), website.asked)
        assertEquals("W/\"b\"", store.read()?.etag)
        assertEquals(emptyList<TrackedEvent>(), events())
    }

    @Test
    fun aCopyThatCannotBeWrittenIsAFailure() = runBlocking {
        val blocked = File(folder.root, "blocked").apply { writeText("a file where the directory would be") }
        val website = Website { LiveCatalogDownload(realBytes, etag = "\"a\"") }
        assertEquals(Outcome.Failed, updater(directory = LiveCatalogStore(blocked)).refresh(website))
        assertNull(LiveCatalogStore(blocked).lastAttempt())
        assertEquals(emptyList<TrackedEvent>(), events())
    }

    @Test
    fun oneRequestAtATime() = runBlocking {
        val answer = CompletableDeferred<LiveCatalogDownload?>()
        val website = object : ScooterAPIClient {
            var asked = 0

            override suspend fun liveCatalog(etag: String?): LiveCatalogDownload? {
                asked += 1
                return answer.await()
            }

            override suspend fun scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int): ScooterResponse = error("Not asked")
        }
        val updater = updater()
        val first = checkNotNull(updater.refreshIfDue(website))
        assertNull("one under way", updater.refreshIfDue(website))
        answer.complete(null)
        first.join()
        assertEquals(1, website.asked)
        // Done: the next is let through, and finds it not due.
        checkNotNull(updater.refreshIfDue(website)).join()
        assertEquals(1, website.asked)
    }

    /**
     * For a brand the map meets, the website is asked whatever the 6 hours, at most every 10 minutes while its file lacks
     * it and a minute after a failure; a file read before serves without another ask.
     */
    @Test
    fun aBrandTheMapMeetsIsAskedForWhateverTheSixHours() = runBlocking {
        val website = Website { LiveCatalogDownload(realBytes, etag = "\"a\"") }
        val updater = updater()
        assertEquals(Outcome.Saved, updater.refresh(website))

        // The file just read lacks it.
        val met = setOf(TEST_KEY)
        assertNull(updater.catalog(met, website))
        now += Duration.ofMinutes(10) - Duration.ofSeconds(1)
        assertNull(updater.catalog(met, website))
        assertEquals(1, website.asked.size)
        now += Duration.ofSeconds(1)
        website.answer = { null }
        assertNull(updater.catalog(met, website))
        assertEquals(listOf(null, "\"a\""), website.asked)

        now += Duration.ofMinutes(10)
        website.answer = { throw ScooterAPIError.Network(IOException("unreachable")) }
        assertNull(updater.catalog(met, website))
        assertEquals(3, website.asked.size)
        website.answer = { LiveCatalogDownload(bytes(withTestBrand().with("revision", JsonPrimitive("newer"))), etag = "\"b\"") }
        now += Duration.ofSeconds(59)
        assertNull(updater.catalog(met, website))
        assertEquals(3, website.asked.size)
        now += Duration.ofSeconds(1)
        assertEquals("Zed Test", updater.catalog(met, website)?.providers?.single()?.displayName)
        assertEquals(listOf(null, "\"a\"", "\"a\"", "\"a\""), website.asked)
        assertEquals("saved for the next launch", "\"b\"", store.read()?.etag)
        assertEquals(TrackedEvent(name = "catalog_update", value = 1, result = "saved"), events().last())

        // Read already, and the 6 hours start again from there.
        assertEquals(TEST_KEY, updater.catalog(met + "ghost", website)?.providers?.single()?.rawValue)
        now += Duration.ofHours(6) - Duration.ofSeconds(1)
        assertEquals(Outcome.NotDue, updater.refresh(website))
        assertEquals(4, website.asked.size)
    }

    /** As the app opens: the map's first answer comes while the file is on its way. */
    @Test
    fun aFileOnItsWayServesTheBrandTheMapMeets() = runBlocking {
        LiveCatalog.installForTesting(null)
        val answer = CompletableDeferred<LiveCatalogDownload?>()
        val website = object : ScooterAPIClient {
            var asked = 0

            override suspend fun liveCatalog(etag: String?): LiveCatalogDownload? {
                asked += 1
                return answer.await()
            }

            override suspend fun scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int): ScooterResponse = error("Not asked")
        }
        val updater = updater()
        val opening = checkNotNull(updater.refreshIfDue(website))
        val learned = launch(Dispatchers.Unconfined) { updater.learn(setOf(TEST_KEY), website) }
        assertNull(ScooterProvider.fromRawValue(TEST_KEY))
        answer.complete(LiveCatalogDownload(bytes(withTestBrand()), etag = null))
        opening.join()
        learned.join()
        assertEquals("Zed Test", ScooterProvider.fromRawValue(TEST_KEY)?.displayName)
        assertEquals(1, website.asked)
        // Its town waits for the next launch, as the revision says.
        assertNull(CatalogData.value.cities.firstOrNull { it.id == "de:zzzville" })
        assertNull(LiveCatalog.installedRevision)
    }

    /** The request: the website's file, with the ETag; a 304 is no file. */
    @Test
    fun theFileIsAskedForWithTheETag() = runBlocking {
        val server = MockWebServer()
        server.start()
        try {
            val api = ScooterAPI(baseURL = server.url("/"), client = OkHttpClient())
            server.enqueue(MockResponse.Builder().code(200).addHeader("ETag", "\"a\"").body("{\"schema\":1}").build())
            val download = checkNotNull(api.liveCatalog(etag = null))
            assertEquals("{\"schema\":1}", download.data.decodeToString())
            assertEquals("\"a\"", download.etag)
            val first = server.takeRequest()
            assertEquals("/catalog/v1.json", first.url.encodedPath)
            assertNull(first.headers["If-None-Match"])

            server.enqueue(MockResponse.Builder().code(304).addHeader("ETag", "\"a\"").build())
            assertNull(api.liveCatalog(etag = "\"a\""))
            assertEquals("\"a\"", server.takeRequest().headers["If-None-Match"])

            // An ETag OkHttp won't send: the file is asked for whole.
            server.enqueue(MockResponse.Builder().code(200).body("{}").build())
            assertNull(checkNotNull(api.liveCatalog(etag = "\"é\"")).etag)
            assertNull(server.takeRequest().headers["If-None-Match"])

            server.enqueue(MockResponse.Builder().code(404).build())
            try {
                api.liveCatalog(etag = null)
                error("A 404 is no file")
            } catch (expected: ScooterAPIError.HttpStatus) {
                assertEquals(404, expected.statusCode)
            }
        } finally {
            server.close()
        }
    }
}
