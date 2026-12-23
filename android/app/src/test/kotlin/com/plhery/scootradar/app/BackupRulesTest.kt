package com.plhery.scootradar.app

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.R
import com.plhery.scootradar.core.map.ScooterAuthorizationStatus
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapDestination
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf
import org.xmlpull.v1.XmlPullParser
import java.io.File
import java.util.Properties

/**
 * LOG-298: the settings go into the phone's backups and to a new phone, as the iPhone's UserDefaults go into its
 * backups, with the language chosen for the app; nothing else does, not the last place chosen in the search, the
 * install's analytics id nor a refusal of location. The rules are read from the app's resources and the manifest as
 * the build merged it.
 */
@RunWith(AndroidJUnit4::class)
class BackupRulesTest {
    private val context: Context = ApplicationProvider.getApplicationContext()

    /** A rule: whether it takes or leaves out the files, their domain and their path. */
    private data class Rule(val tag: String, val domain: String, val path: String)

    /** The settings, which the app keeps in one file of shared preferences, and AppCompat's file of the app's language. */
    private val kept = listOf(
        Rule("include", "sharedpref", "ScooterDefaults.xml"),
        // AppLocalesStorageHelper's file, in the app's files, where AppCompat keeps the language on Android 12.
        Rule("include", "file", "androidx.appcompat.app.AppCompatDelegate.application_locales_record_file"),
    )

    /** Each section of a rules file, with its rules in order. */
    private fun sections(resource: Int): Map<String, List<Rule>> {
        val parser = context.resources.getXml(resource)
        val sections = linkedMapOf<String, MutableList<Rule>>()
        var section: String? = null
        while (parser.next() != XmlPullParser.END_DOCUMENT) {
            if (parser.eventType != XmlPullParser.START_TAG) continue
            when (parser.name) {
                "include", "exclude" -> sections.getOrPut(section ?: "") { mutableListOf() } +=
                    Rule(parser.name, parser.getAttributeValue(null, "domain"), parser.getAttributeValue(null, "path"))
                "data-extraction-rules" -> Unit
                else -> section = parser.name
            }
        }
        return sections
    }

    @Test
    fun aBackupAndANewPhoneTakeTheSettingsAndTheAppsLanguageOnly() {
        // Rules that name files leave every other out: the tiles and glyphs MapLibre keeps among the app's files too.
        assertEquals(mapOf("cloud-backup" to kept, "device-transfer" to kept), sections(R.xml.data_extraction_rules))
        assertEquals(mapOf("full-backup-content" to kept), sections(R.xml.backup_rules))
    }

    @Test
    fun theManifestPointsAtTheRulesAndLeavesBackupsOn() {
        val config = Properties().apply {
            BackupRulesTest::class.java.classLoader!!.getResourceAsStream("com/android/tools/test_config.properties").use { load(it) }
        }
        val manifest = File(config.getProperty("android_merged_manifest")).readText()
        val application = Regex("<application\\b[^>]*>").find(manifest)!!.value
        assertTrue(application, application.contains("""android:dataExtractionRules="@xml/data_extraction_rules""""))
        assertTrue(application, application.contains("""android:fullBackupContent="@xml/backup_rules""""))
        assertTrue(application, !application.contains("""android:allowBackup="false""""))
    }

    @Test
    fun theCitiesZonesAreKeptAmongTheCachesWhichTheRulesLeaveOut() {
        // LOG-423: the rules take only the files above, and a backup never takes the app's caches.
        assertEquals(File(context.cacheDir, "CityZones/v1"), AppContainer(context).cityZoneCache.directory)
        val rules = sections(R.xml.data_extraction_rules).values.flatten() + sections(R.xml.backup_rules).values.flatten()
        assertTrue(rules.all { it.tag == "include" && it.domain != "root" })
    }

    /**
     * The last place chosen in the search is in a file of its own, RecentPlace.xml, which no rule names, so that it
     * stays on the phone, as the iPhone keeps its file out of its backups; the next launch reads it back.
     */
    @Test
    fun theRecentPlaceIsInAFileTheRulesLeaveOut() {
        val place = MapDestination(title = "Paradeplatz", subtitle = "8001 Zürich", point = GeoPoint(47.3697, 8.5392))
        AppContainer(context).recentPlace.save(place)
        assertTrue(context.getSharedPreferences("RecentPlace", Context.MODE_PRIVATE).contains("recent-place-v1"))
        val settings = context.getSharedPreferences("ScooterDefaults", Context.MODE_PRIVATE).all.values
        assertFalse(settings.any { it.toString().contains("Paradeplatz") })
        val rules = sections(R.xml.data_extraction_rules).values.flatten() + sections(R.xml.backup_rules).values.flatten()
        assertTrue(rules.none { it.path.startsWith("RecentPlace") })
        assertEquals(place, AppContainer(context).recentPlace.load())
    }

    /**
     * The install's analytics id is in a file of its own, AnalyticsId.xml, which no rule names either, as the iPhone
     * keeps its file out of its backups: a reinstall or a new phone has a new id. The next launch reads it back.
     */
    @Test
    fun theAnalyticsIdIsInAFileTheRulesLeaveOut() {
        val id = AppContainer(context).analyticsId.current()
        assertTrue(context.getSharedPreferences("AnalyticsId", Context.MODE_PRIVATE).contains("analytics-id-v1"))
        val settings = context.getSharedPreferences("ScooterDefaults", Context.MODE_PRIVATE).all.values
        assertFalse(settings.any { it.toString().contains(id) })
        val rules = sections(R.xml.data_extraction_rules).values.flatten() + sections(R.xml.backup_rules).values.flatten()
        assertTrue(rules.none { it.path.startsWith("AnalyticsId") })
        assertEquals(id, AppContainer(context).analyticsId.kept())

        AppContainer(context).analyticsId.forget()
        assertFalse(context.getSharedPreferences("AnalyticsId", Context.MODE_PRIVATE).contains("analytics-id-v1"))
    }

    /**
     * That the rider refused location is in a file of its own, LocationAnswer.xml, which no rule names: a reinstall or
     * a new phone, which has no permission, asks again, as the iPhone's does, where a backup's refusal left the locate
     * button to offer the phone's Settings alone. One among the settings, as up to version 1.5.15, is this phone's if
     * the app was updated on it; a backup brought it to an app just installed.
     */
    @Test
    fun aRefusalOfLocationIsInAFileTheRulesLeaveOut() {
        val settings = context.getSharedPreferences("ScooterDefaults", Context.MODE_PRIVATE)
        val answer = context.getSharedPreferences("LocationAnswer", Context.MODE_PRIVATE)
        val rules = sections(R.xml.data_extraction_rules).values.flatten() + sections(R.xml.backup_rules).values.flatten()
        assertTrue(rules.none { it.path.startsWith("LocationAnswer") })

        val refused = AppContainer(context).locationManager()
        assertEquals(ScooterAuthorizationStatus.NotDetermined, refused.authorizationStatus)
        refused.permissionsAnswered(AndroidLocationManager.PERMISSIONS.associateWith { false })
        assertEquals(ScooterAuthorizationStatus.Denied, refused.authorizationStatus)
        assertTrue(answer.contains(AndroidLocationManager.REFUSED_KEY))
        assertFalse(settings.contains(AndroidLocationManager.REFUSED_KEY))
        // The next launch reads it back.
        assertEquals(ScooterAuthorizationStatus.Denied, AppContainer(context).locationManager().authorizationStatus)

        val installed = shadowOf(context.packageManager).getInternalMutablePackageInfo(context.packageName)
        for (isUpdate in listOf(true, false)) {
            answer.edit().clear().commit()
            settings.edit().putBoolean(AndroidLocationManager.REFUSED_KEY, true).commit()
            installed.firstInstallTime = 1_000
            installed.lastUpdateTime = if (isUpdate) 2_000 else 1_000
            assertEquals(
                if (isUpdate) ScooterAuthorizationStatus.Denied else ScooterAuthorizationStatus.NotDetermined,
                AppContainer(context).locationManager().authorizationStatus,
            )
            assertFalse(settings.contains(AndroidLocationManager.REFUSED_KEY))
        }
    }

    @Test
    fun theSettingsAreInTheFileTheRulesName() {
        val defaults = AppContainer(context).defaults
        defaults.set(true, forKey = "analytics-disabled")
        val file = kept.first { it.domain == "sharedpref" }.path.removeSuffix(".xml")
        assertTrue(context.getSharedPreferences(file, Context.MODE_PRIVATE).contains("analytics-disabled"))
    }
}
