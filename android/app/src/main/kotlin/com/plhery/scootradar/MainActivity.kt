package com.plhery.scootradar

import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.view.KeyEvent
import android.view.KeyboardShortcutGroup
import android.view.Menu
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityEvent
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.annotation.VisibleForTesting
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.runtime.Composable
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.plhery.scootradar.app.AndroidLocationManager
import com.plhery.scootradar.app.AppLink
import com.plhery.scootradar.app.HeadingOrientationWatcher
import com.plhery.scootradar.app.LaunchArgumentDefaults
import com.plhery.scootradar.app.ScooterApplication
import com.plhery.scootradar.app.ScooterMapViewModel
import com.plhery.scootradar.app.ScreenOrientation
import com.plhery.scootradar.app.storeReviewRequester
import com.plhery.scootradar.core.api.ScooterAPIClient
import com.plhery.scootradar.core.model.ScooterMapLink
import com.plhery.scootradar.core.model.ScreenSize
import com.plhery.scootradar.map.ScooterMap
import com.plhery.scootradar.ui.ReviewRequester
import com.plhery.scootradar.ui.ScooterMapScreen
import com.plhery.scootradar.ui.ScreenShortcuts
import com.plhery.scootradar.ui.keyboardShortcutGroups
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.receiveAsFlow
import java.time.Instant

/**
 * The app's one activity, edge to edge. It is AppCompat's so that a language chosen for the app applies from
 * its start on Android 12 (X-AD14); rotation, a resized window, dark mode and a language change reach it as
 * they are, without a new activity. On a phone it stays upright, as the iPhone's app does; on a larger screen it
 * turns every way, as the iPad's does. A scootradar.com link to the map opens in it, or comes to it while it runs.
 */
class MainActivity : AppCompatActivity() {
    private val model: ScooterMapViewModel by viewModels {
        viewModelFactory {
            initializer {
                val container = (application as ScooterApplication).container
                val arguments = if (BuildConfig.READS_LAUNCH_ARGUMENTS) LaunchArgumentDefaults.arguments(intent.extras) else emptyMap()
                container.analyticsSmokeTest = arguments[LaunchArgumentDefaults.ANALYTICS_SMOKE_TEST] == true
                ScooterMapViewModel(
                    container = container,
                    defaults = if (arguments.isEmpty()) container.defaults else LaunchArgumentDefaults(arguments, container.defaults),
                    languageAtLaunch = container.languages.choiceAtLaunch(),
                    api = mapServerStandIn ?: container.api,
                    now = mapClockStandIn ?: Instant::now,
                    savedState = createSavedStateHandle(),
                )
            }
        }
    }

    /** Android's location dialog, whose answer goes to the location service, as iOS's prompt does (LOG-242). */
    private val locationPermissions = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        model.location.permissionsAnswered(answers)
    }
    private val permissionRequester = AndroidLocationManager.PermissionRequester { locationPermissions.launch(it) }

    /** The compass reads the way the rider faces from the top of the window as it shows. */
    private val headingOrientation = HeadingOrientationWatcher(this) { model.controller.setHeadingOrientation(it) }

    /** The links to the map the phone opened in the app, the last one kept until the screen shows it. */
    @VisibleForTesting
    internal val links = Channel<ScooterMapLink>(Channel.CONFLATED)
    private val openedLinks = links.receiveAsFlow()

    /**
     * Google Play's card to rate the app, asked for when the map rests from the third day of use (UI-106). A debug build launched
     * with ReviewPromptDue asks Play's stand-in, which answers as Play would, as Play shows its card only in a copy it
     * installed, and logs the ask (LOG-312). None in the build for F-Droid's catalog (app/StoreReview).
     */
    @VisibleForTesting
    internal val reviewRequester: ReviewRequester? = storeReviewRequester(this) { askPlaysStandIn }

    /** Whether the launch asked for Play's stand-in: read as the activity is made, not from a link it opens later. */
    private var askPlaysStandIn = false

    /** What the screen's keys stand for now, which Android's keyboard shortcut helper lists. */
    @VisibleForTesting
    internal val shortcuts = ScreenShortcuts()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        askPlaysStandIn = BuildConfig.READS_LAUNCH_ARGUMENTS &&
            LaunchArgumentDefaults(LaunchArgumentDefaults.arguments(intent.extras), (application as ScooterApplication).container.defaults)
                .bool(LaunchArgumentDefaults.REVIEW_PROMPT_DUE)
        ScreenOrientation.apply(this)
        // AppCompat has put a language chosen for the app in the activity's configuration by now. An activity made
        // after the phone's languages changed in the background takes them, as one kept running does.
        val languages = (application as ScooterApplication).container.languages
        languages.launched(resources.configuration)
        model.controller.phoneLanguagesChanged(languages.platformChoice())
        // Only this activity asks the rider, and only while it exists: the location service outlives it.
        model.location.permissionRequester = permissionRequester
        model.controller.window = windowSize()
        lifecycle.addObserver(model)
        lifecycle.addObserver(headingOrientation)
        setContent {
            val standIn = mapStandIn
            if (standIn != null) {
                Screen(standIn)
            } else {
                Screen { dark ->
                    ScooterMap(
                        controller = model.controller,
                        start = model.start,
                        memory = model.camera,
                        tiles = model.groundTiles,
                        dark = dark,
                        screenshot = model.screenshotCamera,
                        tour = model.mapTour,
                        analytics = model.analytics,
                        focusOnAGoneMarker = ::talkBacksFocusOnAGoneMarker,
                    )
                }
            }
        }
        window.decorView.accessibilityDelegate = riderInWindow
        // The link that opened the app; an activity made again has it already.
        if (savedInstanceState == null) open(intent, launched = true)
    }

    /**
     * TalkBack's focus moved, by a swipe as well as by a finger over the screen, or a control clicked through
     * accessibility, as Switch Access and Voice Access click: the rider is at the screen, though no touch reached the
     * window (the iPhone's elementFocusedNotification, 664938c0). Every view in the window sends its accessibility
     * events up through the window's own view, the map's scooters and Compose's nodes alike. TalkBack's focus moved
     * off a marker the map no longer has is TalkBack's own doing ([talkBacksFocusOnAGoneMarker]).
     */
    private val riderInWindow = object : View.AccessibilityDelegate() {
        override fun onRequestSendAccessibilityEvent(host: ViewGroup, child: View, event: AccessibilityEvent): Boolean {
            when (event.eventType) {
                AccessibilityEvent.TYPE_VIEW_ACCESSIBILITY_FOCUSED -> if (focusStranded) focusStranded = false else noteInteraction()
                AccessibilityEvent.TYPE_VIEW_CLICKED -> noteInteraction()
                // A scroll, a change of text or of the window, an announcement: the app's own doing as often as not.
                else -> Unit
            }
            return super.onRequestSendAccessibilityEvent(host, child, event)
        }
    }

    /** TalkBack's focus is on a marker the map no longer has, until TalkBack moves it on. */
    private var focusStranded = false

    /**
     * The map's markers, listed again after a refresh, no longer have the one TalkBack's focus is on
     * ([ScooterMarkerAccessibility]): TalkBack's next move of its focus is its own, putting it back on the screen, and
     * not the rider's. A rider who swipes from there first loses that one swipe to the pause, and no more.
     */
    @VisibleForTesting
    internal fun talkBacksFocusOnAGoneMarker() {
        focusStranded = true
    }

    /**
     * The screen over [map]: the app's own map, or a test's stand-in, as MapLibre's native library does not load in
     * a JVM test.
     */
    @VisibleForTesting
    @Composable
    internal fun Screen(map: @Composable (dark: Boolean) -> Unit) {
        ScooterMapScreen(
            controller = model.controller,
            map = map,
            analytics = model.analytics,
            addressSearch = model.addressSearch,
            defaults = (application as ScooterApplication).container.defaults,
            locationSettings = model.location,
            links = openedLinks,
            shortcuts = shortcuts,
            screenState = model.screen,
            reviewRequester = reviewRequester,
        )
    }

    /**
     * A touch or a key anywhere in the window: a map that stopped refreshing itself half an hour after the last
     * one refreshes at once, and goes on (ScooterRefreshPolicy.idlePause), and an ask for Play's rating card that Play
     * has not answered yet is taken back, the map no longer at rest.
     */
    override fun onUserInteraction() {
        super.onUserInteraction()
        noteInteraction()
    }

    /** So does a mouse's wheel, or TalkBack's finger finding its way over the screen, which come as hover events. */
    override fun dispatchGenericMotionEvent(event: MotionEvent): Boolean {
        if (event.actionMasked == MotionEvent.ACTION_SCROLL || event.actionMasked == MotionEvent.ACTION_HOVER_ENTER) {
            noteInteraction()
        }
        return super.dispatchGenericMotionEvent(event)
    }

    private fun noteInteraction() {
        model.controller.noteInteraction()
        reviewRequester?.noteInteraction()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        open(intent, launched = false)
    }

    /**
     * A link the phone opened in the app: one to the map shows its place; a page of the site goes on to the
     * browser, and an app opened only for it closes again.
     */
    private fun open(intent: Intent, launched: Boolean) {
        when (val link = AppLink.of(intent)) {
            null -> Unit
            is AppLink.Map -> {
                // The kinds the link opens on, said by vehicles_start at the start that follows.
                if (launched) model.launchVehicleKinds = link.link.vehicleKinds
                links.trySend(link.link)
            }
            is AppLink.Page -> {
                try {
                    startActivity(AppLink.browser(link.uri))
                } catch (_: ActivityNotFoundException) {
                    return
                }
                if (launched && isTaskRoot) finish()
            }
        }
    }

    /**
     * A key that nothing in the screen took, as when nothing has the focus, which Compose then gives no key: the
     * screen's shortcuts answer it, as an iPad's window answers its key commands whatever has the focus. Esc on the
     * screen with nothing to close does nothing, as UIKit drops it (UI-245), where Android would take it for Back
     * and leave the app. A sheet, form or popover takes Esc itself and closes (closedByEscape); one that has lost the
     * focus leaves it to Android, whose key maps make it Back on API 31 and not on API 37. The Back key itself still
     * goes back.
     */
    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean =
        shortcuts.handle(androidx.compose.ui.input.key.KeyEvent(event)) ||
            (keyCode == KeyEvent.KEYCODE_ESCAPE && shortcuts.situation?.isPresenting == false) ||
            super.onKeyDown(keyCode, event)

    /**
     * The screen's shortcuts in the helper Meta + / shows, as the iPad lists them in its menu bar (UI-102). A phone
     * lists none, as an iPhone has no menu bar; its keys work all the same.
     */
    override fun onProvideKeyboardShortcuts(data: MutableList<KeyboardShortcutGroup>, menu: Menu?, deviceId: Int) {
        super.onProvideKeyboardShortcuts(data, menu, deviceId)
        if (ScreenOrientation.smallestWidth(this) < ScreenOrientation.PHONE_UNDER) return
        data += keyboardShortcutGroups(shortcuts.situation, applicationInfo.loadLabel(packageManager))
    }

    /** The window the map fills from edge to edge, under the system bars, in dp. */
    private fun windowSize(): ScreenSize {
        val bounds = windowManager.currentWindowMetrics.bounds
        val density = resources.displayMetrics.density.toDouble()
        return ScreenSize(width = bounds.width() / density, height = bounds.height() / density)
    }

    override fun onDestroy() {
        if (model.location.permissionRequester === permissionRequester) model.location.permissionRequester = null
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        // The system bars' icons follow the window's light or dark.
        enableEdgeToEdge()
        // A foldable unfolded or folded is on another screen.
        ScreenOrientation.apply(this)
        model.controller.window = windowSize()
        headingOrientation.displayChanged()
        // The phone's languages changed while the map is open (locale is among the changes the activity takes
        // itself): the region and units follow, and on Automatic the app's text at once, the card, the search and the
        // camera kept (X-M23).
        val languages = (application as ScooterApplication).container.languages
        languages.phoneLocalesChanged(newConfig)
        model.controller.phoneLanguagesChanged(languages.platformChoice())
    }

    internal companion object {
        /**
         * What a JVM test draws in place of the map, MapLibre's native library not loading there: in the activity
         * and in the one Android makes again for a new configuration. Null in the app.
         */
        @VisibleForTesting
        var mapStandIn: (@Composable (dark: Boolean) -> Unit)? = null

        /** A JVM test's server for the map, in place of the app's own. Null in the app. */
        @VisibleForTesting
        var mapServerStandIn: ScooterAPIClient? = null

        /** A JVM test's clock for the map, which it moves by hand, in place of the phone's. Null in the app. */
        @VisibleForTesting
        var mapClockStandIn: (() -> Instant)? = null
    }
}
