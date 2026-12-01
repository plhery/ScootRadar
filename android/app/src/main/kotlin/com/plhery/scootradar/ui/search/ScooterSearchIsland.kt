package com.plhery.scootradar.ui.search

import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.plhery.scootradar.core.IosMotion
import com.plhery.scootradar.core.api.AddressSearchAPIClient
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.ScooterCity
import com.plhery.scootradar.core.model.ScooterSearchBarState
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.search.SwissAddressSearchModel
import com.plhery.scootradar.ui.LocalAnalytics
import com.plhery.scootradar.ui.LocalScreenState
import com.plhery.scootradar.ui.chrome.overTheMap
import com.plhery.scootradar.ui.dock.BodySymbol
import com.plhery.scootradar.ui.dock.Spinner
import com.plhery.scootradar.ui.dock.SpinnerSize
import com.plhery.scootradar.ui.dock.plainButton
import com.plhery.scootradar.ui.glass.chromeGlass
import com.plhery.scootradar.ui.glass.pressedGlass
import com.plhery.scootradar.ui.theme.ChangingContent
import com.plhery.scootradar.ui.theme.LocalReduceMotion
import com.plhery.scootradar.ui.theme.ScootType
import com.plhery.scootradar.ui.theme.SquircleShape
import com.plhery.scootradar.ui.theme.Symbols
import com.plhery.scootradar.ui.theme.TextSize
import com.plhery.scootradar.ui.theme.animation
import com.plhery.scootradar.ui.theme.atOnceUnderReduceMotion
import com.plhery.scootradar.ui.theme.iosShadow
import com.plhery.scootradar.ui.theme.motion
import com.plhery.scootradar.ui.theme.scootColors
import com.plhery.scootradar.ui.theme.shrinking
import com.plhery.scootradar.ui.theme.weight
import kotlinx.coroutines.CoroutineScope

// ScooterSearchIsland in ios/ScootRadar/Views/SwissAddressSearch.swift: the search bar at the top of a phone's map,
// collapsed and open (ui.md UI-009 to UI-012).

/** Where the open search asks for places: the server's search, or the tests' stand-in for it. */
val LocalAddressSearch = staticCompositionLocalOf<AddressSearchAPIClient?> { null }

/** The island's tag, by which the tests find it. */
const val SEARCH_ISLAND_TAG = "searchIsland"

/** The search field's tag. */
const val SEARCH_FIELD_TAG = "searchField"

/** The collapsed bar's button that opens the search: where TalkBack's focus goes as the search closes. */
const val SEARCH_BAR_TAG = "searchBar"

/**
 * The search bar at the top of the map. Collapsed, it says what the map is based on: nothing yet, your location, a
 * searched place, or a location on its way. Tapped, it opens into the search panel, which asks [LocalAddressSearch]
 * for places.
 */
@Composable
fun ScooterSearchIsland(
    state: ScooterSearchBarState,
    isSearching: Boolean,
    onSearchingChange: (Boolean) -> Unit,
    hasActiveFilters: Boolean,
    onSelect: (MapDestination) -> Unit,
    onClear: () -> Unit,
    onUseCurrentLocation: () -> Unit,
    onShowFilters: () -> Unit,
    onShowSettings: () -> Unit,
    modifier: Modifier = Modifier,
    /** The last place chosen in the search, which the open search offers again; none, null. */
    recentPlace: MapDestination? = null,
    /** The covered cities nearest to the map centre. */
    nearbyCities: List<ScooterCity> = emptyList(),
    /** The map centre, rounded, when the map shows a city or less: places near it are found first. */
    near: GeoPoint? = null,
    /** Bikes chosen: the towns of bikes alone, as Paris, are found and covered. */
    bikes: Boolean = false,
    /** Where the open panel has to end when no keyboard is up, in the window's coordinates. */
    bottomLimit: Dp = Dp.Infinity,
    onChooseCity: (ScooterCity) -> Unit = {},
    /** The remembered place, chosen again: the search closes, as for a place found. */
    onChooseRecentPlace: () -> Unit = {},
    /** Its ✕: the search stays open. */
    onForgetRecentPlace: () -> Unit = {},
    /** Each change to the open search's text, which counts as the rider's touch (ScooterSearchPanel's onEdit). */
    onEdit: () -> Unit = {},
    /** The collapsed bar's height in pixels, as it is measured: the room the island takes over the map. */
    onCollapsedHeightChange: (Int) -> Unit = {},
    /** The Filters button's frame in the window, in pixels, as it is placed: where a large window's popover points. */
    onFiltersFrameChange: (Rect) -> Unit = {},
) {
    val shape = SquircleShape(24.dp)
    val spring = IosMotion.spring(response = 0.36, dampingFraction = 0.88)
    val reduceMotion = LocalReduceMotion.current
    // The collapsed bar keeps its own room above and under it, inside its buttons, so that they reach the glass's
    // edges; the open panel has 10 of the island's.
    val padding = if (isSearching) 10.dp else 0.dp
    // Under Reduce Motion the panel's or the bar's own in the frame the search opens or closes, as its content is.
    val vertical by animateDpAsState(padding, motion(spring), label = "islandPadding").atOnceUnderReduceMotion(padding)
    // The closed island is interactive glass (UI-211): a finger anywhere on it, its buttons' too, swells it.
    var touched by remember { mutableStateOf(false) }

    Box(
        modifier
            .widthIn(max = 560.dp)
            .fillMaxWidth()
            .pressedGlass(
                touched && !isSearching,
                shape,
                glass = Modifier.iosShadow(shape, Color.Black.copy(alpha = 0.08f), radius = 10.dp, y = 4.dp).chromeGlass(shape, live = true),
            )
            .pointerInput(Unit) {
                // Seen on its way down, before a button in the island takes it.
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                    touched = true
                    try {
                        do {
                            val event = awaitPointerEvent(PointerEventPass.Initial)
                        } while (event.changes.any { it.pressed })
                    } finally {
                        touched = false
                    }
                }
            }
            .overTheMap()
            // The spring overshoots 0 by a hair as the search closes, where padding may not go.
            .padding(horizontal = 10.dp, vertical = vertical.coerceAtLeast(0.dp))
            .testTag(SEARCH_ISLAND_TAG),
    ) {
        // Under Reduce Motion the panel or the bar in the frame the search opens or closes (UI-184).
        ChangingContent(
            targetState = isSearching,
            atOnce = reduceMotion,
            contentAlignment = Alignment.TopStart,
            transitionSpec = {
                fadeIn(spring.animation()) togetherWith fadeOut(spring.animation()) using
                    SizeTransform(clip = false) { _, _ -> spring.animation() }
            },
            label = "island",
        ) { searching ->
            if (searching) {
                val held = LocalScreenState.current
                // A new panel each time it opens, also when it opens again while the last one fades out, which
                // AnimatedContent would show again with what was typed in it (review-app-ae 5).
                key(held?.searchOpenings) {
                    val api = LocalAddressSearch.current
                    val analytics = LocalAnalytics.current
                    val scope = rememberCoroutineScope()
                    // A new search each time it opens, as the iPhone's panel has its own. The screen keeps it while it
                    // is open, through an activity made again or the chrome made again in a new language, and ends it
                    // as it closes; an island shown alone ends its own as it goes.
                    val model = remember {
                        val make = { runsIn: CoroutineScope ->
                            if (api != null) SwissAddressSearchModel(runsIn, analytics, api) else SwissAddressSearchModel(runsIn, analytics)
                        }
                        held?.search(make) ?: make(scope)
                    }
                    DisposableEffect(model) { onDispose { if (held == null) model.cancel() } }
                    SideEffect {
                        model.near = near
                        model.bikes = bikes
                    }
                    ScooterSearchPanel(
                        model = model,
                        recentPlace = recentPlace,
                        nearbyCities = nearbyCities,
                        bottomLimit = bottomLimit,
                        onSelect = { destination ->
                            onSelect(destination)
                            onSearchingChange(false)
                        },
                        onChooseRecentPlace = {
                            onChooseRecentPlace()
                            onSearchingChange(false)
                        },
                        onForgetRecentPlace = onForgetRecentPlace,
                        onChooseCity = { city ->
                            onChooseCity(city)
                            onSearchingChange(false)
                        },
                        onUseCurrentLocation = {
                            onUseCurrentLocation()
                            onSearchingChange(false)
                        },
                        onCancel = { onSearchingChange(false) },
                        onEdit = onEdit,
                    )
                }
            } else {
                CollapsedBar(
                    state = state,
                    hasActiveFilters = hasActiveFilters,
                    onOpen = { onSearchingChange(true) },
                    onClear = onClear,
                    onShowFilters = onShowFilters,
                    onShowSettings = onShowSettings,
                    onFiltersFrameChange = onFiltersFrameChange,
                    modifier = Modifier.onSizeChanged { onCollapsedHeightChange(it.height) },
                )
            }
        }
    }
}

/** The room above and under the collapsed bar's content, inside the glass. */
private val COLLAPSED_PADDING = 6.dp

/** The room between the bar's buttons, each of whose 44 is widened to 48 for touches: 2 on either side of it. */
private val BAR_BUTTON_GAP = 4.dp

@Composable
private fun CollapsedBar(
    state: ScooterSearchBarState,
    hasActiveFilters: Boolean,
    onOpen: () -> Unit,
    onClear: () -> Unit,
    onShowFilters: () -> Unit,
    onShowSettings: () -> Unit,
    onFiltersFrameChange: (Rect) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = scootColors
    val analytics = LocalAnalytics.current
    val isAccessibility = TextSize.isAccessibility
    // 4 between the buttons, where the iPhone's are 2 apart: Compose widens each 44 to the 48 a touch target takes on
    // Android, and 2 apart they shared 2 of it, which went to the button drawn after, so that TalkBack and
    // Accessibility Scanner were given Filters, and Clear place, 46 wide (ctl-2245's TalkBack pass).
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(BAR_BUTTON_GAP), verticalAlignment = Alignment.CenterVertically) {
        // A plain button is tapped on its label only, so the label fills the bar: its whole height, up to the
        // bar's edges.
        Row(
            Modifier
                .weight(1f)
                .testTag(SEARCH_BAR_TAG)
                .plainButton(label = state.accessibilityLabel, hint = state.accessibilityHint, shows = state.title, onClick = onOpen)
                .padding(vertical = COLLAPSED_PADDING)
                .heightIn(min = if (isAccessibility) 60.dp else 50.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BarIndicator(state)
            BarText(state, Modifier.weight(1f, fill = false))
            Spacer(Modifier.widthIn(min = 4.dp))
        }

        if (state is ScooterSearchBarState.Place) {
            BarButton(
                label = localized("Clear place"),
                onClick = {
                    analytics?.track("search_clear")
                    onClear()
                },
            ) {
                // The bar's buttons keep their 44 points; their icons grow with the text as far as they fit in it.
                BodySymbol(Symbols.clearFill, 18f, maximum = 26f, colors.secondaryLabel)
            }
        }

        BarButton(
            label = localized("Filters"),
            // That some are on is the button's state, not its name (ee9874f6).
            state = if (hasActiveFilters) localized("Active (filters)") else null,
            onClick = onShowFilters,
            modifier = Modifier.onGloballyPositioned { onFiltersFrameChange(it.boundsInWindow()) },
        ) {
            // Idle, it is as dark as the Settings icon beside it; the layered blue is kept for filters that are
            // active. `.contentTransition(.symbolEffect(.replace))`: one goes down as the other comes up.
            val replace = IosMotion.snappy(duration = 0.3)
            val reduceMotion = LocalReduceMotion.current
            ChangingContent(
                targetState = hasActiveFilters,
                atOnce = reduceMotion,
                transitionSpec = {
                    (fadeIn(replace.animation()) + scaleIn(replace.animation(), initialScale = 0.5f)) togetherWith
                        (fadeOut(replace.animation()) + scaleOut(replace.animation(), targetScale = 0.5f))
                },
                label = "filtersIcon",
            ) { active ->
                if (active) {
                    BodySymbol(Symbols.filterCircleFill, 20f, maximum = 28f, colors.actionText)
                } else {
                    BodySymbol(Symbols.filterCircle, 20f, maximum = 28f, colors.label)
                }
            }
        }

        BarButton(label = localized("Settings"), onClick = onShowSettings) {
            BodySymbol(Symbols.ellipsisCircle, 20f, maximum = 28f, colors.label)
        }
    }
}

/** A symbol's button in the bar: 44 points square, reaching the glass's edges above and under it. */
@Composable
private fun BarButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    state: String? = null,
    content: @Composable () -> Unit,
) {
    Box(
        modifier
            .plainButton(label = label, state = state, onClick = onClick)
            .padding(vertical = COLLAPSED_PADDING)
            .size(44.dp),
        contentAlignment = Alignment.Center,
    ) {
        content()
    }
}

/** What leads the bar: a search icon, a tile for the place, or a spinner while locating. */
@Composable
private fun BarIndicator(state: ScooterSearchBarState) {
    when (state) {
        ScooterSearchBarState.Empty -> Box(Modifier.size(34.dp), contentAlignment = Alignment.Center) {
            BodySymbol(Symbols.search, 17f, maximum = 26f, scootColors.secondaryText)
        }
        is ScooterSearchBarState.Place -> SearchSymbolTile(Symbols.mapPin)
        ScooterSearchBarState.Locating -> Box(Modifier.size(34.dp), contentAlignment = Alignment.Center) {
            Spinner(SpinnerSize.Small)
        }
    }
}

@Composable
private fun BarText(state: ScooterSearchBarState, modifier: Modifier = Modifier) {
    val colors = scootColors
    val isAccessibility = TextSize.isAccessibility
    val isEmpty = state == ScooterSearchBarState.Empty
    val showsPlace = state is ScooterSearchBarState.Place
    Column(modifier, verticalArrangement = Arrangement.spacedBy(1.dp)) {
        // With nothing chosen the bar reads like an empty search field.
        val style = ScootType.subheadline.weight(if (isEmpty) FontWeight.Medium else FontWeight.SemiBold)
        Text(
            state.title,
            style = style,
            color = if (isEmpty) colors.secondaryText else colors.label,
            maxLines = if (isAccessibility) 2 else 1,
            overflow = TextOverflow.Ellipsis,
            // A long place name is cut short. The bar's own sentences shrink further instead: "Recherche de votre
            // position…" on a narrow phone.
            autoSize = shrinking(style, if (showsPlace) 0.9f else 0.8f),
        )
        val subtitle = state.subtitle
        if (subtitle != null && !isAccessibility) {
            // Beside the clear button the line is too long for narrow phones and for Italian, so it may take a
            // second line.
            Text(subtitle, style = ScootType.caption, color = colors.secondaryText, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}
