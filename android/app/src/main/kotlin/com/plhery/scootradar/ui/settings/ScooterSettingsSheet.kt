package com.plhery.scootradar.ui.settings

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.activity.BackEventCompat
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.ContentTransform
import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.SeekableTransitionState
import androidx.compose.animation.core.VisibilityThreshold
import androidx.compose.animation.core.rememberTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerColors
import androidx.compose.material3.DatePickerDefaults
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DisplayMode
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.core.net.toUri
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.plhery.scootradar.app.PlayListing
import com.plhery.scootradar.core.IosMotion
import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.map.passProviders
import com.plhery.scootradar.core.model.AppleMapStyle
import com.plhery.scootradar.core.model.ProviderRidePass
import com.plhery.scootradar.core.model.ScooterAppearance
import com.plhery.scootradar.core.model.ScooterCreditsList
import com.plhery.scootradar.core.model.ScooterDateFormat
import com.plhery.scootradar.core.model.ScooterDefaults
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterLanguageChoice
import com.plhery.scootradar.core.model.ScooterUnits
import com.plhery.scootradar.core.model.ScooterLinks
import com.plhery.scootradar.core.model.formatted
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat
import com.plhery.scootradar.ui.LocalAnalytics
import com.plhery.scootradar.ui.LocalClock
import com.plhery.scootradar.ui.PrimaryClicksOnlyAroundTheContent
import com.plhery.scootradar.ui.ReturnsAccessibilityFocus
import com.plhery.scootradar.ui.SecondaryClicksEdge
import com.plhery.scootradar.ui.dock.SymbolIcon
import com.plhery.scootradar.ui.dock.focusableControl
import com.plhery.scootradar.ui.dock.textSymbolSize
import com.plhery.scootradar.ui.keepsSecondaryClicks
import com.plhery.scootradar.ui.marksSecondaryClicksEdge
import com.plhery.scootradar.ui.primaryClicksOnly
import com.plhery.scootradar.ui.rememberControllerChanges
import com.plhery.scootradar.ui.sheet.SheetBackButton
import com.plhery.scootradar.ui.sheet.SheetDoneButton
import com.plhery.scootradar.ui.sheet.SheetTitleBar
import com.plhery.scootradar.ui.theme.CapsuleShape
import com.plhery.scootradar.ui.theme.ContentAtOnce
import com.plhery.scootradar.ui.theme.LocalReduceMotion
import com.plhery.scootradar.ui.theme.SETTLED_FRACTION
import com.plhery.scootradar.ui.theme.ScootType
import com.plhery.scootradar.ui.theme.SelectionFeedback
import com.plhery.scootradar.ui.theme.Symbols
import com.plhery.scootradar.ui.theme.TextSize
import com.plhery.scootradar.ui.theme.animation
import com.plhery.scootradar.ui.theme.scootColors
import java.net.URI
import java.time.Instant
import java.time.ZoneOffset
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.consumeAsFlow
import kotlinx.coroutines.flow.onCompletion
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

// ScooterSettingsSheet, ScooterLanguageSettings, ScooterPrivacySettings, ScooterCreditsList and
// ProviderRidePassEditor in ios/ScootRadar/Views/ScooterControls.swift (ui.md UI-070, UI-072, UI-077, UI-080 to
// UI-089, UI-210).

/** A page of the sheet's NavigationStack. */
sealed interface SettingsPage {
    data object Root : SettingsPage
    data object Language : SettingsPage
    data class Pass(val provider: ScooterProvider) : SettingsPage
    data object Credits : SettingsPage
    data object Privacy : SettingsPage
    data object Notices : SettingsPage
    data class Licence(val notice: OpenSourceNotice) : SettingsPage
}

/**
 * Settings, on a sheet: how the app looks, the map, its language and units, the rider's passes and About, with pages
 * of their own for the language, each pass, the credits and privacy. A page slides in from the end, and Back or the
 * back button takes it away; Done closes the sheet. A choice applies at once.
 */
@Composable
fun ScooterSettingsSheet(
    controller: ScooterMapController,
    bottomInset: Dp,
    /** Where ScooterAnalytics reads whether the rider has turned usage off. */
    defaults: ScooterDefaults?,
    onDone: () -> Unit,
    /** The providers under Passes: the controller's; tests pin them. */
    passProviders: List<ScooterProvider>? = null,
    /** The credits' sources: the catalogue's; tests pin them, so that a new country in data/ changes none. */
    sources: List<ScooterCreditsList.Source>? = null,
    /** The pages open as the sheet opens, the first at the bottom; tests open one directly. */
    pages: List<SettingsPage> = listOf(SettingsPage.Root),
    /** The pages, kept by the screen through an activity made again; the sheet's own if null. */
    heldPages: SnapshotStateList<SettingsPage>? = null,
) {
    val stack = heldPages ?: remember { mutableStateListOf<SettingsPage>().apply { addAll(pages) } }
    // Each page keeps where it is scrolled to while pages above it come and go, as in a NavigationStack; a page
    // pushed again starts at its top.
    val scrolls = remember { mutableMapOf<Int, ScrollState>() }

    // The pages shown, which a tap's push or pop springs to, and a back gesture draws along (UI-210).
    val pages = remember { SeekableTransitionState(stack.toList()) }
    val transition = rememberTransition(pages, label = "page")
    // Whether the page going is drawn along by a back gesture: it then follows the gesture's progress evenly.
    var followsGesture by remember { mutableStateOf(false) }
    val shownStack = stack.toList()
    LaunchedEffect(shownStack) {
        if (pages.targetState == shownStack && pages.currentState != shownStack) {
            // A back gesture let go of the page: it goes on from where the gesture left it, as iOS's swipe back does.
            pages.animateTo(shownStack, GESTURE_END)
        } else {
            followsGesture = false
            pages.animateTo(shownStack)
        }
    }
    val reduceMotion = LocalReduceMotion.current
    // A page going, after a tapped Back or a back gesture let go: the pages shown are still more than the stack's.
    // Under Remove animations none is: the pages are the stack's in the frame it changes (ContentAtOnce), while the
    // transition runs out its snap a frame or two later, and the iPhone's pop, with no animation, is over at once.
    fun pageGoing() = !reduceMotion && pages.currentState.size > stack.size
    // Back takes a page away before it closes the sheet. Drawn out, the page follows it, as iOS's page follows a
    // swipe from the edge; let go, it goes, and called off, it stays. Under Remove animations nothing moves until it
    // is let go, as a tap's pop swaps the pages at once. While a page goes, even the last one over Settings, Back is
    // still the pages' own, so that neither the sheet under them nor the activity takes it; a gesture held on after
    // the page is gone stays with the handler it began on, as the dispatcher keeps it there to its end.
    val back = rememberPagesBack()
    fun backIsThePages() = stack.size > 1 || pageGoing()
    // A tap's push or pop gives Back to the pages or takes it from them at once: a Back in the frame of the tap acts on
    // the pages as they now are, which under Remove animations are drawn in that frame (review-app-ad 3).
    val push: (SettingsPage) -> Unit = {
        scrolls.remove(stack.size + 1)
        stack.add(it)
        back.isEnabled = backIsThePages()
    }
    val pop: () -> Unit = {
        if (stack.size > 1) stack.removeAt(stack.lastIndex)
        back.isEnabled = backIsThePages()
    }
    // And whatever else changes whether it is theirs, a page done going, in the composition that follows.
    val pagesTakeBack = backIsThePages()
    val onBack: suspend (Flow<BackEventCompat>) -> Unit = onBack@{ progress ->
        // UINavigationController's swipe from the edge does not begin while a page is pushed or popped: a page going
        // runs out, and the swipe does nothing (review-app-yz finding 1). Back begun then, a gesture or Android 12's
        // Back alone, moves nothing and takes no page away, drawn out, called off or let go.
        if (pageGoing() || stack.size < 2) {
            progress.collect { }
            return@onBack
        }
        val from = stack.toList()
        val below = from.dropLast(1)
        var started = false
        try {
            progress.collect { event ->
                if (reduceMotion) return@collect
                if (!started) {
                    started = true
                    followsGesture = true
                    // A page still coming in is put in its place at once: iOS lets a push end before any swipe moves a
                    // page, and a seek toward another state waits for the push to run its course, where the page
                    // would follow only then (review-app-v finding 5). The page it covered is let go of over a frame,
                    // so that it comes back under the gesture as if from rest, a third of the way out, not on the
                    // push's spring it went on.
                    if (pages.currentState != from || pages.targetState != from) {
                        pages.snapTo(from)
                        withFrameNanos { }
                    }
                    // The page below is laid out at the gesture's start first, so that both pages move from there:
                    // what a transition takes on part way starts where it is.
                    pages.seekTo(0f, below)
                    withFrameNanos { }
                }
                pages.seekTo(event.progress, below)
            }
        } catch (cancelled: CancellationException) {
            // Android 14 and later take the gesture's progress back to nothing first.
            withContext(NonCancellable) { if (pages.targetState == below) pages.snapTo(from) }
            throw cancelled
        }
        pop()
    }
    SideEffect {
        back.isEnabled = pagesTakeBack
        back.onBack = onBack
    }

    val changes = rememberControllerChanges(controller)
    val appearance by controller.appearance.collectAsState()
    val mapStyle by controller.mapStyle.collectAsState()
    val languageChoice by controller.languageChoice.collectAsState()
    // The sheet reads the language here, so that its titles are written again when another is chosen.
    val language by controller.language.collectAsState()
    val units by controller.units.collectAsState()
    SelectionFeedback(appearance)
    SelectionFeedback(mapStyle)
    SelectionFeedback(languageChoice)
    SelectionFeedback(units)
    val providers = passProviders ?: remember(controller, changes) { controller.passProviders }

    val links = rememberLinks()
    val colors = scootColors
    Column(Modifier.fillMaxSize()) {
        // The title cross-fades as a page comes or goes, along with a back gesture, and the page slides. Under Remove
        // animations both are the new page's in the frame it is pushed or popped (UI-184): the transition, moved on to
        // the stack by an effect after that frame and running out its none, would draw the page before a frame longer.
        val title: @Composable (List<SettingsPage>) -> Unit = { shown ->
            val page = shown.last()
            // Written again in the language chosen.
            key(language) {
                SheetTitleBar(
                    title = page.title(),
                    leading = if (page != SettingsPage.Root) ({ SheetBackButton(onClick = pop) }) else null,
                    trailing = if (page == SettingsPage.Root) ({ SheetDoneButton(localized("Done"), onClick = onDone) }) else null,
                )
            }
        }
        val content: @Composable (List<SettingsPage>) -> Unit = { shown ->
            Column(
                Modifier
                    .fillMaxSize()
                    .background(colors.systemGroupedBackground)
                    .verticalScroll(scrolls.getOrPut(shown.size) { ScrollState(0) }),
            ) {
                // The room under the last row is the page's own, as the filters' margins are (ScooterFilterSheet):
                // TalkBack's scroll back from the end then goes a whole page.
                Column(Modifier.padding(bottom = bottomInset + 20.dp)) {
                    when (val page = shown.last()) {
                        SettingsPage.Root -> SettingsRoot(controller, providers, language, links, push)
                        SettingsPage.Language -> LanguageSettings(controller, language)
                        is SettingsPage.Pass -> PassEditor(controller, page.provider, language)
                        SettingsPage.Credits -> CreditsList(sources ?: ScooterCreditsList.sources, language, links, push)
                        SettingsPage.Privacy -> PrivacySettings(defaults, language, links)
                        SettingsPage.Notices -> NoticesList(language, push)
                        is SettingsPage.Licence -> LicenceText(page.notice)
                    }
                }
            }
        }
        if (reduceMotion) {
            ContentAtOnce(shownStack) { title(it) }
            ContentAtOnce(shownStack) { content(it) }
        } else {
            transition.AnimatedContent(transitionSpec = { titleTransition(followsGesture) }) { title(it) }
            transition.AnimatedContent(
                transitionSpec = { pageTransition(forward = targetState.size > initialState.size, followsGesture) },
            ) { content(it) }
        }
    }
}

/**
 * A NavigationStack's push: the new page slides in from the end over the one it covers, which slides a third of
 * its width toward the start; a pop runs it backwards, evenly with a back gesture's progress where it
 * [followsGesture]. Remove animations swaps them at once, without it (ContentAtOnce).
 */
private fun pageTransition(forward: Boolean, followsGesture: Boolean): ContentTransform {
    val spec: FiniteAnimationSpec<IntOffset> =
        if (followsGesture) following() else IosMotion.smooth(duration = 0.4).animation(visibilityThreshold = IntOffset.VisibilityThreshold)
    val transition = if (forward) {
        slideInHorizontally(spec) { it } togetherWith slideOutHorizontally(spec) { -it / 3 }
    } else {
        slideInHorizontally(spec) { -it / 3 } togetherWith slideOutHorizontally(spec) { it }
    }
    // The deeper page is drawn over the other, coming or going.
    transition.targetContentZIndex = if (forward) 1f else -1f
    return transition
}

/** The navigation bar's title as a page comes or goes: a cross-fade, evenly with a back gesture where it [followsGesture]. */
private fun titleTransition(followsGesture: Boolean): ContentTransform {
    val fade: FiniteAnimationSpec<Float> = if (followsGesture) following() else IosMotion.smooth(duration = 0.35).animation()
    return ContentTransform(fadeIn(fade), fadeOut(fade), sizeTransform = null)
}

/** How a page and its title follow a back gesture: evenly with its progress, over a push's time. */
private fun <T> following(): FiniteAnimationSpec<T> = tween(durationMillis = 400, easing = LinearEasing)

/**
 * The rest of the way once a back gesture lets go of the page: a push's spring, on the transition's progress, to its
 * very end, not the last hundredth of the page's width in one frame.
 */
private val GESTURE_END = IosMotion.smooth(duration = 0.4).animation(SETTLED_FRACTION)

/**
 * The pages' Back: PredictiveBackHandler's, run the same way (each Back runs [onBack] with its progress, which ends
 * as it is let go and is called off with the gesture), but on whenever [isEnabled] is set, as a tap pushes or pops a
 * page. PredictiveBackHandler takes its `enabled` from the composition after the change, a frame later: a Back in
 * that frame, under Remove animations on the pages already shown, went to the pages after the last one's tapped Back
 * and was lost, or to the sheet after a tapped page and closed it with the page on it (review-app-ad 3).
 */
private class PagesBack(private val scope: CoroutineScope) : OnBackPressedCallback(false) {
    var onBack: suspend (Flow<BackEventCompat>) -> Unit = { it.collect { } }
    private var progress: Channel<BackEventCompat>? = null
    private var running: Job? = null
    private var isGesture = false

    private fun begin() {
        val events = Channel<BackEventCompat>(Channel.BUFFERED).also { progress = it }
        running = scope.launch {
            if (isEnabled) {
                var collected = false
                onBack(events.consumeAsFlow().onCompletion { collected = true })
                check(collected) { "The pages' Back must collect its progress" }
            }
        }
    }

    override fun handleOnBackStarted(backEvent: BackEventCompat) {
        handleOnBackCancelled()
        isGesture = true
        begin()
    }

    override fun handleOnBackProgressed(backEvent: BackEventCompat) {
        progress?.trySend(backEvent)
    }

    override fun handleOnBackPressed() {
        // Android 12's Back, or one let go without its start: a Back of its own, its progress ended at once.
        if (progress != null && !isGesture) handleOnBackCancelled()
        if (progress == null) begin()
        progress?.close()
        isGesture = false
    }

    override fun handleOnBackCancelled() {
        progress?.cancel(CancellationException("Back called off"))
        running?.cancel()
        progress = null
        running = null
        isGesture = false
    }
}

/** A [PagesBack] on the window's dispatcher, where PredictiveBackHandler puts its own, for as long as the sheet is up. */
@Composable
private fun rememberPagesBack(): PagesBack {
    val scope = rememberCoroutineScope()
    val back = remember(scope) { PagesBack(scope) }
    val dispatcher = checkNotNull(LocalOnBackPressedDispatcherOwner.current) { "Settings' sheet needs a back dispatcher" }.onBackPressedDispatcher
    val lifecycle = LocalLifecycleOwner.current
    DisposableEffect(dispatcher, lifecycle, back) {
        dispatcher.addCallback(lifecycle, back)
        onDispose { back.remove() }
    }
    return back
}

private fun SettingsPage.title(): String = when (this) {
    SettingsPage.Root -> localized("Settings")
    SettingsPage.Language -> localized("Language")
    is SettingsPage.Pass -> stringFormat(localized("%@ pass"), provider.displayName)
    SettingsPage.Credits -> localized("Map & data credits")
    SettingsPage.Privacy -> localized("Privacy")
    SettingsPage.Notices -> localized("Open-source licences")
    is SettingsPage.Licence -> notice.name
}

/**
 * Where a row leaving the app goes: a page in the browser, a new mail in the phone's mail app, or ScootRadar's page on
 * Google Play, in the Play Store app.
 */
private class Links(val open: (URI) -> Unit, val mail: (URI) -> Unit, val playListing: () -> Unit)

@Composable
private fun rememberLinks(): Links {
    val uriHandler = LocalUriHandler.current
    val context = LocalContext.current
    return remember(uriHandler, context) {
        val browse = { uri: String ->
            try {
                uriHandler.openUri(uri)
            } catch (_: IllegalArgumentException) {
                // Nothing on the phone opens a web address.
            }
        }
        Links(
            open = { uri -> browse(uri.toString()) },
            mail = { uri ->
                try {
                    context.startActivity(Intent(Intent.ACTION_SENDTO, uri.toString().toUri()))
                } catch (_: ActivityNotFoundException) {
                    context.copyAddress(uri)
                }
            },
            // The web's page where no Play Store app takes the address.
            playListing = { PlayListing.open(context, browse) },
        )
    }
}

/**
 * A mail to [mail]'s address with no mail app on the phone, which some Android phones have none of, where the
 * iPhone always has Mail or offers it again (X-AD39): the address is copied, and the rider told so. The toast doesn't
 * name the address, and says it in few words: Android 12 and later show a toast's first two lines only, at every text
 * size up to 2.0, and 13 and later show what was copied themselves.
 */
private fun Context.copyAddress(mail: URI) {
    val address = mail.schemeSpecificPart.substringBefore('?')
    getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText(address, address))
    Toast.makeText(this, localized("No mail app. Address copied."), Toast.LENGTH_LONG).show()
}

@Composable
private fun SettingsRoot(
    controller: ScooterMapController,
    providers: List<ScooterProvider>,
    language: ScooterLanguage,
    links: Links,
    push: (SettingsPage) -> Unit,
) {
    val appearance by controller.appearance.collectAsState()
    val mapStyle by controller.mapStyle.collectAsState()
    val showsZones by controller.showsZones.collectAsState()
    val languageChoice by controller.languageChoice.collectAsState()
    val units by controller.units.collectAsState()
    val ridePasses by controller.ridePasses.collectAsState()
    val now = LocalClock.current()
    val analytics = LocalAnalytics.current

    FormSection(
        header = localized("Appearance"),
        bare = {
            val choices = ScooterAppearance.entries
            SettingsTileRow(localized("Appearance"), choices.size) { index, modifier ->
                val choice = choices[index]
                SettingsTile(choice.label, appearance == choice, { controller.setAppearance(choice) }, modifier, choice.spokenLabel) {
                    AppearancePicture(choice)
                }
            }
        },
    )

    // Satellite stays out while the app has no imagery to lay under it (NEEDS-USER #3).
    val styles = AppleMapStyle.entries - AppleMapStyle.Satellite
    FormSection(
        header = localized("Map"),
        footer = localized(
            "A preview: where operators forbid riding or parking, or slow scooters down, as their feeds publish it. Each operator’s app has the final word.",
        ),
        bare = {
            SettingsTileRow(localized("Map"), styles.size) { index, modifier ->
                val style = styles[index]
                SettingsTile(style.label, mapStyle == style, { controller.setMapStyle(style) }, modifier) {
                    MapStylePicture(style)
                }
            }
        },
        rows = listOf { FormToggleRow(localized("Ride and parking zones"), showsZones, controller::setShowsZones) },
    )

    FormSection(
        header = localized("Language"),
        rows = listOf {
            FormNavigationRow(onClick = { push(SettingsPage.Language) }) {
                val name = ownName(language)
                val automatic = if (languageChoice == ScooterLanguageChoice.Automatic) localized("Automatic (language)") else null
                if (TextSize.isAccessibility) {
                    // Very large text: Automatic goes under the name, so neither is cut off.
                    FormText(name, Modifier.weight(1f), automatic, Detail.Subheadline)
                } else {
                    // The name takes the room it needs, and Automatic the rest, at the end.
                    Text(name, style = ScootType.body, color = scootColors.label)
                    if (automatic != null) {
                        Text(
                            automatic,
                            style = ScootType.subheadline,
                            color = scootColors.secondaryText,
                            textAlign = TextAlign.End,
                            modifier = Modifier.weight(1f),
                        )
                    } else {
                        Spacer(Modifier.weight(1f))
                    }
                }
            }
        },
    )

    // Auto, the phone's, or kilometres or miles whatever the language (issue #14).
    FormSection(
        header = localized("Units"),
        rows = listOf {
            FormSegmentedRow(
                choices = ScooterUnits.entries,
                selected = units,
                label = { it.label },
                spokenLabel = { it.spokenLabel },
                onSelect = controller::setUnits,
            )
        },
    )

    // Only the providers that matter here: those operating on this part of the map, and those the rider has a
    // pass for.
    FormSection(
        header = localized("Passes"),
        footer = localized("Pass benefits are used only for estimates. Free-minute balances are not reduced automatically."),
        separatorInset = ROW_PADDING + PASS_DOT + PASS_GAP,
        rows = providers.map { provider ->
            @Composable {
                FormNavigationRow(onClick = { push(SettingsPage.Pass(provider)) }) {
                    // HStack(spacing: 10): the row's own gap, and the rest after the dot.
                    Box(Modifier.padding(end = PASS_GAP - 8.dp).size(PASS_DOT).background(scootColors.providerAccent(provider), CircleShape))
                    val status = passStatus(ridePasses[provider] ?: ProviderRidePass(), now)
                    if (TextSize.isAccessibility) {
                        // Very large text: the status goes under the name, so neither is cut off.
                        FormText(AnnotatedString(provider.displayName), Modifier.weight(1f), status, Detail.Subheadline)
                    } else {
                        PassNameAndStatus(provider.displayName, status, Modifier.weight(1f))
                    }
                }
            }
        },
    )

    FormSection(
        header = localized("About"),
        footer = localized("Availability refreshes automatically. Opening a provider app doesn’t reserve a scooter."),
        separatorInset = LABEL_TEXT_INSET,
        rows = listOfNotNull<@Composable () -> Unit>(
            // The store's page, to rate the app and write a review there at any time, where Google Play's card is asked
            // for only at a calm moment on the map (ScooterMapReview) and may show nothing: in the build for Google
            // Play alone, as its page rates Google Play's copies ([PlayListing]).
            if (PlayListing.listed) {
                {
                    ExternalLinkRow(
                        title = localized("Rate ScootRadar"),
                        onOpen = {
                            analytics?.track("review_link_open")
                            links.playListing()
                        },
                        symbol = Symbols.starRegular,
                    )
                }
            } else {
                null
            },
            {
                // A way to write rather than rate, open to every rider.
                ExternalLinkRow(
                    title = localized("Send feedback"),
                    onOpen = { links.mail(ScooterLinks.feedback) },
                    detail = stringFormat(localized("Version %@"), ScooterLinks.appVersion),
                    symbol = Symbols.envelopeRegular,
                )
            },
            { FormNavigationRow(onClick = { push(SettingsPage.Credits) }) { FormLabel(localized("Map & data credits"), Symbols.mapRegular) } },
            { FormNavigationRow(onClick = { push(SettingsPage.Privacy) }) { FormLabel(localized("Privacy"), Symbols.handRaisedRegular) } },
            {
                ExternalLinkRow(
                    title = localized("Source code on GitHub"),
                    onOpen = { links.open(ScooterLinks.sourceCode) },
                    symbol = Symbols.codeRegular,
                )
            },
        ),
    )
}

/**
 * A pass's row beside its dot: the provider's name, and its status at the end in up to two lines. The name takes the
 * room it needs and the status the rest, unless the status would then be cut short: the name then wraps, and the
 * status keeps the room it needs up to half the row. So the iPhone's HStack shares the row, which on a 320-point screen
 * wraps "PubliBike / Velospot" and shows "Non configuré" whole; here the name kept its one line and left the status
 * 46 dp, "Non" over "conf…", and at 360 dp with text at 1.3 "Non" over "con…". A status that half the row cuts too
 * goes under the name, as every status does at very large text: German's "Nicht eingerichtet" at 320 dp with text at
 * 1.3, whose "eingerichtet" is wider than half the row, showed "Nicht" over "eingeric…" (the lane's device notes of 14
 * November 2026).
 */
@Composable
private fun PassNameAndStatus(name: String, status: String, modifier: Modifier = Modifier) {
    val measurer = rememberTextMeasurer()
    val statusStyle = ScootType.subheadline
    Layout(
        content = {
            Text(name, style = ScootType.body, color = scootColors.label)
            Text(
                status,
                style = statusStyle,
                color = scootColors.secondaryText,
                textAlign = TextAlign.End,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        },
        modifier = modifier,
    ) { (start, end), constraints ->
        val width = constraints.maxWidth
        // The row's own spacing, which held the two apart as children of it.
        val gap = 8.dp.roundToPx()
        val room = maxOf(0, width - gap)
        // Whether the status shows whole in a column this wide: in two lines, and no line ending inside a word.
        val whole = { columnWidth: Int ->
            measurer.measure(status, statusStyle, maxLines = 2, constraints = Constraints(maxWidth = columnWidth)).let { laid ->
                !laid.didOverflowHeight && !laid.didOverflowWidth &&
                    (0 until laid.lineCount - 1).none { line ->
                        val end = laid.getLineEnd(line)
                        end in 1 until status.length && status[end - 1].isLetterOrDigit() && status[end].isLetterOrDigit()
                    }
            }
        }
        val rest = maxOf(0, room - start.maxIntrinsicWidth(Constraints.Infinity))
        val half = maxOf(rest, minOf(end.maxIntrinsicWidth(Constraints.Infinity), room / 2))
        val loose = constraints.copy(minWidth = 0, minHeight = 0)
        val statusWidth = when {
            whole(rest) -> rest
            whole(half) -> half
            else -> {
                // Under the name, as FormText puts a detail.
                val namePlaceable = start.measure(loose)
                val statusPlaceable = end.measure(loose)
                val spacing = 2.dp.roundToPx()
                return@Layout layout(width, namePlaceable.height + spacing + statusPlaceable.height) {
                    namePlaceable.placeRelative(0, 0)
                    statusPlaceable.placeRelative(0, namePlaceable.height + spacing)
                }
            }
        }
        val namePlaceable = start.measure(loose.copy(maxWidth = room - statusWidth))
        val statusPlaceable = end.measure(loose.copy(minWidth = statusWidth, maxWidth = statusWidth))
        val height = maxOf(namePlaceable.height, statusPlaceable.height)
        layout(width, height) {
            namePlaceable.placeRelative(0, (height - namePlaceable.height) / 2)
            statusPlaceable.placeRelative(width - statusWidth, (height - statusPlaceable.height) / 2)
        }
    }
}

/** What a pass gives, or why it gives nothing: "Not set", "Expired", "Free unlock · 15 free min". */
internal fun passStatus(pass: ProviderRidePass, now: Instant): String {
    if (!pass.enabled) return localized("Not set")
    if (!pass.isActive(now)) return localized("Expired")
    val benefits = buildList {
        if (pass.freeUnlock) add(localized("Free unlock"))
        if (pass.freeMinutes > 0) add(stringFormat(localized("%lld free min"), pass.freeMinutes.toLong()))
    }
    return if (benefits.isEmpty()) localized("Pass active") else benefits.joinToString(" · ")
}

/** A language's own name, which TalkBack reads in that language, as VoiceOver reads a text in its locale's. */
private fun ownName(language: ScooterLanguage): AnnotatedString =
    AnnotatedString(language.displayName, SpanStyle(localeList = LocaleList(language.rawValue)))

/**
 * Settings › Language: Automatic, which follows the phone, then each language of the app by its own name, with its
 * name in the language shown. A tap shows the app in it at once.
 */
@Composable
private fun LanguageSettings(controller: ScooterMapController, language: ScooterLanguage) {
    val choice by controller.languageChoice.collectAsState()

    @Composable
    fun Choice(value: ScooterLanguageChoice, name: AnnotatedString, detail: String?) {
        FormRow(onClick = { controller.setLanguageChoice(value) }, selected = choice == value) {
            FormText(name, Modifier.weight(1f), detail, Detail.Subheadline)
            Box(Modifier.clearAndSetSemantics { }) {
                // `.body.semibold`, which grows with the text.
                SymbolIcon(Symbols.check, textSymbolSize(17f), if (choice == value) scootColors.accent else Color.Transparent)
            }
        }
    }

    FormSection(
        footer = localized("Follows your phone’s language, if you change it there."),
        rows = listOf {
            Choice(
                ScooterLanguageChoice.Automatic,
                AnnotatedString(localized("Automatic (language)")),
                stringFormat(localized("%@, the language of your phone"), controller.phoneLanguage.displayName),
            )
        },
    )
    FormSection(
        rows = ScooterLanguage.byName.map { each ->
            @Composable { Choice(ScooterLanguageChoice.Language(each), ownName(each), each.nameIn(language)) }
        },
    )
}

/** A pass with one thing changed. */
private fun ProviderRidePass.changed(
    enabled: Boolean = this.enabled,
    freeUnlock: Boolean = this.freeUnlock,
    freeMinutes: Int = this.freeMinutes,
    expiryDate: Instant? = this.expiryDate,
) = ProviderRidePass(enabled, freeUnlock, freeMinutes, expiryDate)

/** Settings › Passes › a provider: whether the rider has a pass with it, what it gives, and until when. */
@Composable
private fun PassEditor(controller: ScooterMapController, provider: ScooterProvider, language: ScooterLanguage) {
    val passes by controller.ridePasses.collectAsState()
    val pass = passes[provider] ?: ProviderRidePass()
    val now = LocalClock.current()
    fun update(change: (ProviderRidePass) -> ProviderRidePass) = controller.setRidePass(change(controller.ridePass(provider)), provider)

    FormSection(
        footer = localized("Your pass details stay on this phone."),
        rows = listOf { FormToggleRow(localized("I have a pass"), pass.enabled) { on -> update { it.changed(enabled = on) } } },
    )

    if (pass.enabled) {
        FormSection(
            header = localized("Pass benefits"),
            rows = listOf(
                { FormToggleRow(localized("Free unlock"), pass.freeUnlock) { on -> update { it.changed(freeUnlock = on) } } },
                {
                    FormStepperRow(
                        title = localized("Free minutes available"),
                        value = pass.freeMinutes,
                        valueText = pass.freeMinutes.formatted(language.locale),
                        range = 0..500,
                        step = 5,
                    ) { minutes -> update { it.changed(freeMinutes = minutes) } }
                },
            ),
        )

        val expiry = pass.expiryDate
        FormSection(
            header = localized("Expiry"),
            footer = localized("Benefits remain active through the end of the selected day."),
            rows = buildList {
                add {
                    FormToggleRow(localized("Has expiry date"), expiry != null) { on ->
                        // A month from now, as the iPhone's calendar adds one.
                        val inAMonth = now.atZone(ScooterDateFormat.timeZone()).plusMonths(1).toInstant()
                        update { it.changed(expiryDate = if (on) inAMonth else null) }
                    }
                }
                if (expiry != null) {
                    add { DateRow(localized("Valid through"), expiry) { date -> update { it.changed(expiryDate = date) } } }
                    if (!pass.isActive(now)) add { ExpiredRow() }
                }
            },
        )
    }

    FormSection(
        rows = listOf {
            FormRow {
                Text(
                    localized("Pricing can vary. Confirm the final price and pass eligibility in the provider app before riding."),
                    style = ScootType.footnote,
                    color = scootColors.secondaryText,
                )
            }
        },
    )
}

/**
 * DatePicker with only the date, in its compact style: the day on a grey capsule, which opens a calendar to choose
 * another. The time of day [date] has stays as it is.
 */
@Composable
private fun DateRow(title: String, date: Instant, onChange: (Instant) -> Unit) {
    var picking by remember { mutableStateOf(false) }
    // TalkBack's focus goes back to the row as the calendar closes.
    ReturnsAccessibilityFocus(picking)
    val zone = ScooterDateFormat.timeZone()
    val day = ScooterDateFormat.skeleton("yMMMd", date, zone, ScooterLanguage.current.locale)
    // Only the capsule opens the calendar, and greys under the finger, half as far under a pointer (UI-233);
    // TalkBack reads the row as the picker, one button that opens it.
    var pressed by remember { mutableStateOf(false) }
    val pointer = remember { MutableInteractionSource() }
    val hovered by pointer.collectIsHoveredAsState()
    FormValueRow(
        label = { Text(title, style = ScootType.body, color = scootColors.label) },
        modifier = Modifier.semantics {
            role = Role.Button
            onClick { picking = true; true }
        },
    ) {
        Box(
            Modifier
                .background(scootColors.tertiarySystemFill, CapsuleShape)
                .then(
                    when {
                        pressed -> Modifier.background(scootColors.tertiarySystemFill, CapsuleShape)
                        hovered -> Modifier.background(
                            scootColors.tertiarySystemFill.copy(alpha = scootColors.tertiarySystemFill.alpha / 2),
                            CapsuleShape,
                        )
                        else -> Modifier
                    },
                )
                .hoverable(pointer)
                .focusableControl { picking = true }
                .pointerInput(Unit) {
                    detectTapGestures(
                        onPress = {
                            pressed = true
                            tryAwaitRelease()
                            pressed = false
                        },
                        onTap = { picking = true },
                    )
                }
                .padding(horizontal = 12.dp, vertical = 6.dp),
        ) {
            Text(day, style = ScootType.body, color = scootColors.label)
        }
    }
    if (picking) {
        val state = rememberDatePickerState(
            initialSelectedDateMillis = date.atZone(zone).toLocalDate().atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli(),
        )
        val colors = calendarColors()
        val formatter = remember { DatePickerDefaults.dateFormatter() }
        val header = remember { SecondaryClicksEdge() }
        DatePickerDialog(
            onDismissRequest = { picking = false },
            // A window of its own, which the screen's filter doesn't reach: a right click picks no day (X-AD22).
            modifier = Modifier.primaryClicksOnly(),
            confirmButton = {
                TextButton(onClick = {
                    state.selectedDateMillis?.let { millis ->
                        val chosen = Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate()
                        onChange(date.atZone(zone).with(chosen).toInstant())
                    }
                    picking = false
                }) { Text(localized("Done")) }
            },
            dismissButton = { TextButton(onClick = { picking = false }) { Text(localized("Cancel")) } },
            colors = colors,
        ) {
            PrimaryClicksOnlyAroundTheContent()
            DatePicker(
                state,
                // Typing the date, a right click on the field under the header opens its menu, as the search field's.
                modifier = if (state.displayMode == DisplayMode.Input) Modifier.keepsSecondaryClicks(below = header) else Modifier,
                dateFormatter = formatter,
                colors = colors,
                // DatePicker's own headline, whose bottom is the header's, the mode's button beside it.
                headline = {
                    DatePickerDefaults.DatePickerHeadline(
                        selectedDateMillis = state.selectedDateMillis,
                        displayMode = state.displayMode,
                        dateFormatter = formatter,
                        modifier = Modifier.marksSecondaryClicksEdge(header).padding(start = 24.dp, end = 12.dp, bottom = 12.dp),
                        contentColor = colors.headlineContentColor,
                    )
                },
            )
        }
    }
}

/**
 * Material's calendar in the app's colours, as close as its parts allow to the calendar of the iPhone's compact
 * DatePicker (UI-404): the sheet's raised background, labels in the system's label colours, the month's arrows in
 * the app's blue, today in blue with no ring, and the chosen day in blue on a pale blue disc.
 */
@Composable
private fun calendarColors(): DatePickerColors {
    val colors = scootColors.elevated()
    return DatePickerDefaults.colors(
        containerColor = colors.secondarySystemGroupedBackground,
        titleContentColor = colors.secondaryLabel,
        headlineContentColor = colors.label,
        weekdayContentColor = colors.secondaryLabel,
        subheadContentColor = colors.secondaryLabel,
        navigationContentColor = colors.accent,
        yearContentColor = colors.label,
        disabledYearContentColor = colors.tertiaryLabel,
        currentYearContentColor = colors.accent,
        selectedYearContentColor = Color.White,
        disabledSelectedYearContentColor = colors.tertiaryLabel,
        selectedYearContainerColor = colors.accent,
        disabledSelectedYearContainerColor = colors.quaternarySystemFill,
        dayContentColor = colors.label,
        disabledDayContentColor = colors.tertiaryLabel,
        selectedDayContentColor = colors.accent,
        disabledSelectedDayContentColor = colors.tertiaryLabel,
        selectedDayContainerColor = colors.accent.copy(alpha = CHOSEN_DAY_ALPHA),
        disabledSelectedDayContainerColor = colors.quaternarySystemFill,
        todayContentColor = colors.accent,
        todayDateBorderColor = Color.Transparent,
        dividerColor = colors.separator,
        dateTextFieldColors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = colors.label,
            unfocusedTextColor = colors.label,
            focusedBorderColor = colors.accent,
            unfocusedBorderColor = colors.systemGray2,
            focusedLabelColor = colors.accent,
            unfocusedLabelColor = colors.secondaryLabel,
            cursorColor = colors.accent,
        ),
    )
}

/** How strongly the chosen day's disc is tinted with the blue. */
private const val CHOSEN_DAY_ALPHA = 0.14f

/** `Label("This pass has expired", systemImage: "exclamationmark.circle.fill")` in the warning's colour. */
@Composable
private fun ExpiredRow() {
    FormRow {
        val warning = scootColors.warning
        SymbolIcon(Symbols.exclamationCircleFillRegular, textSymbolSize(15f), warning)
        Text(localized("This pass has expired"), style = ScootType.subheadline, color = warning, modifier = Modifier.weight(1f))
    }
}

/**
 * Settings › About › Privacy: the one choice about usage data, and the notice. It is given the [language] to be
 * written again when another is chosen.
 */
@Suppress("UNUSED_PARAMETER")
@Composable
private fun PrivacySettings(defaults: ScooterDefaults?, language: ScooterLanguage, links: Links) {
    var sharing by remember { mutableStateOf(defaults?.bool(forKey = ScooterAnalytics.disabledKey) != true) }
    val analytics = LocalAnalytics.current
    FormSection(
        footer = localized("Helps improve ScootRadar. No addresses or precise locations are sent."),
        rows = listOf {
            FormToggleRow(localized("Share anonymous usage"), sharing) { on ->
                sharing = on
                defaults?.set(!on, forKey = ScooterAnalytics.disabledKey)
                // Off deletes the install's id at once; on, the next event makes a new one.
                if (!on) analytics?.forgetId()
            }
        },
    )
    FormSection(
        rows = listOf { ExternalLinkRow(localized("Read the privacy notice"), onOpen = { links.open(ScooterLinks.privacyNotice) }) },
    )
}

/**
 * Settings › About › Map & data credits: where the map and the data come from, and the open-source notices of what
 * the app is built with. It is given the [language] to be written again when another is chosen.
 */
@Suppress("UNUSED_PARAMETER")
@Composable
private fun CreditsList(
    sources: List<ScooterCreditsList.Source>,
    language: ScooterLanguage,
    links: Links,
    push: (SettingsPage) -> Unit,
) {
    FormSection(
        rows = listOf {
            // The map's own credits are on the map, as on the web.
            FormValueRow(label = { Text(localized("Map"), style = ScootType.body, color = scootColors.label) }) {
                Text("OpenFreeMap · OpenStreetMap", style = ScootType.body, color = scootColors.secondaryLabel)
            }
        },
    )
    FormSection(rows = sources.map { source -> @Composable { ExternalLinkRow(source.title, onOpen = { links.open(source.url) }) } })
    FormSection(rows = androidCredits.map { source -> @Composable { ExternalLinkRow(source.title, onOpen = { links.open(source.url) }) } })
    FormSection(
        rows = listOf {
            FormNavigationRow(onClick = { push(SettingsPage.Notices) }) {
                FormText(localized("Open-source licences"), modifier = Modifier.weight(1f))
            }
        },
    )
}

/**
 * Android's own credits, after the sources: the walking routes, which the iPhone has from Apple and Android from
 * FOSSGIS's Valhalla, and OpenStreetMap's page for fixing the map, as the web lists them
 * (src/components/MapCredits.tsx:11-12). The labels are translated and joined to the names as Lille's credit is; the
 * names are not translated (MAP-034).
 */
internal val androidCredits: List<ScooterCreditsList.Source>
    get() = listOf(
        ScooterCreditsList.Source(
            title = stringFormat(localized("%1\$@ · %2\$@"), localized("Walking routes"), "Valhalla, FOSSGIS"),
            url = URI("https://routing.openstreetmap.de/about.html"),
        ),
        ScooterCreditsList.Source(
            title = stringFormat(localized("%1\$@ · %2\$@"), localized("Fix the map"), "OpenStreetMap"),
            url = URI("https://www.openstreetmap.org/fixthemap"),
        ),
    )

/** The libraries and fonts the app ships, each with its licence, written again in the [language] chosen. */
@Suppress("UNUSED_PARAMETER")
@Composable
private fun NoticesList(language: ScooterLanguage, push: (SettingsPage) -> Unit) {
    FormSection(
        rows = openSourceNotices.map { notice ->
            @Composable {
                FormNavigationRow(onClick = { push(SettingsPage.Licence(notice)) }) {
                    FormText(notice.name, Modifier.weight(1f), notice.licence)
                }
            }
        },
    )
}

/** A licence's text, as the app ships it. */
@Composable
private fun LicenceText(notice: OpenSourceNotice) {
    val context = LocalContext.current
    val text = remember(notice) {
        reflowedLicence(context.assets.open("licences/${notice.file}").bufferedReader().use { it.readText() })
    }
    FormSection(
        rows = listOf {
            FormRow {
                Text(text, style = ScootType.footnote, color = scootColors.label, modifier = Modifier.fillMaxWidth())
            }
        },
    )
}

/** The provider's dot in a pass's row, and the room after it. */
private val PASS_DOT = 10.dp
private val PASS_GAP = 10.dp
