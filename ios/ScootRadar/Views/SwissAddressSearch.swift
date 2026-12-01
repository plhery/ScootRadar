import Foundation
import Observation
import SwiftUI
import UIKit

/// The search bar at the top of the map. Collapsed, it says what the map is
/// based on: nothing yet, your location, a searched place, or a location on
/// its way. Tapped, it opens into the search panel.
struct ScooterSearchIsland: View {
    let state: ScooterSearchBarState
    @Binding var isSearching: Bool
    let hasActiveFilters: Bool
    /// The vehicles shown, whose words the bar's line says: "Bikes near this place".
    var kinds = ScooterVehicleChoice.scooters
    /// The last place chosen in the search, offered again while nothing is typed.
    var recentPlace: MapDestination?
    /// The covered cities nearest to the map centre.
    var nearbyCities: [ScooterCity] = []
    /// The map centre, rounded, when the map shows a city or less: places near it are found first.
    var near: GeoPoint?
    /// Where the open panel has to end when no keyboard is up, in global coordinates.
    var bottomLimit: CGFloat = .infinity
    let onSelect: (MapDestination) -> Void
    var onChooseCity: (ScooterCity) -> Void = { _ in }
    var onChooseRecentPlace: () -> Void = {}
    var onForgetRecentPlace: () -> Void = {}
    var onEdit: () -> Void = {}
    let onClear: () -> Void
    let onUseCurrentLocation: () -> Void
    let onShowFilters: () -> Void
    let onShowSettings: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        VStack(spacing: 0) {
            if isSearching {
                ScooterSearchPanel(
                    recentPlace: recentPlace,
                    nearbyCities: nearbyCities,
                    near: near,
                    bikes: kinds.includesBikes,
                    bottomLimit: bottomLimit,
                    onSelect: { destination in
                        onSelect(destination)
                        setSearching(false)
                    },
                    onChooseCity: { city in
                        onChooseCity(city)
                        setSearching(false)
                    },
                    onChooseRecentPlace: {
                        onChooseRecentPlace()
                        setSearching(false)
                    },
                    onForgetRecentPlace: onForgetRecentPlace,
                    onEdit: onEdit,
                    onUseCurrentLocation: {
                        onUseCurrentLocation()
                        setSearching(false)
                    },
                    onCancel: { setSearching(false) }
                )
            } else {
                collapsedBar
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, isSearching ? 10 : Self.collapsedPadding)
        .frame(maxWidth: 560)
        .background {
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(Color.clear)
                .contentShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
                .onTapGesture { }
                .accessibilityHidden(true)
        }
        .chromeGlass(
            in: RoundedRectangle(cornerRadius: 24, style: .continuous),
            isInteractive: !isSearching
        )
        .shadow(color: .black.opacity(0.08), radius: 10, y: 4)
        .animation(
            reduceMotion ? nil : .spring(response: 0.36, dampingFraction: 0.88),
            value: isSearching
        )
    }

    /// The room above and under the collapsed bar's content, inside the glass.
    private static let collapsedPadding: CGFloat = 6

    private var collapsedBar: some View {
        HStack(spacing: 2) {
            Button {
                setSearching(true)
            } label: {
                HStack(spacing: 10) {
                    barIndicator
                        .accessibilityHidden(true)
                    barText
                    Spacer(minLength: 4)
                }
                // A plain button is tapped on its label only, so the label
                // fills the bar: its whole height, up to the bar's edges.
                .frame(
                    maxWidth: .infinity,
                    minHeight: usesAccessibilityLayout ? 60 : 50,
                    alignment: .leading
                )
                .padding(.vertical, Self.collapsedPadding)
                .contentShape(Rectangle())
                .padding(.vertical, -Self.collapsedPadding)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(state.accessibilityLabel(kinds: kinds))
            .accessibilityHint(state.accessibilityHint ?? "")
            // Voice Control answers to what the bar shows, the place's name.
            .voiceControlNames([state.title, state.accessibilityLabel(kinds: kinds)])

            if case .place = state {
                Button {
                    ScooterAnalytics.shared.track("search_clear")
                    onClear()
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        // The bar's buttons keep their 44 pt; their icons
                        // grow with the text as far as they fit in it.
                        .designFont(18, .semibold, relativeTo: .body, maximum: 26)
                        .symbolRenderingMode(.hierarchical)
                        .foregroundStyle(.secondary)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(String(localized: "Clear place"))
                .accessibilityShowsLargeContentViewer {
                    Label(String(localized: "Clear place"), systemImage: "xmark.circle.fill")
                }
            }

            Button(action: onShowFilters) {
                Image(systemName: filtersSymbol)
                    .designFont(20, .semibold, relativeTo: .body, maximum: 28)
                    // Idle, it is as dark as the Settings icon beside it; the
                    // layered blue is kept for filters that are active.
                    .symbolRenderingMode(hasActiveFilters ? .hierarchical : .monochrome)
                    .foregroundStyle(hasActiveFilters ? ScooterPalette.actionText : Color.primary)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
                    .contentTransition(.symbolEffect(.replace))
                    // The replace plays only in an animated change, and nothing else animates this one.
                    .animation(.snappy(duration: 0.3), value: hasActiveFilters)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(String(localized: "Filters"))
            // That some are on is the button's state, not its name.
            .accessibilityValue(hasActiveFilters ? String(localized: "Active (filters)") : "")
            .accessibilityShowsLargeContentViewer {
                Label(filtersLabel, systemImage: filtersSymbol)
            }

            Button(action: onShowSettings) {
                Image(systemName: "ellipsis.circle")
                    .designFont(20, .semibold, relativeTo: .body, maximum: 28)
                    .foregroundStyle(.primary)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(String(localized: "Settings"))
            .accessibilityShowsLargeContentViewer {
                Label(String(localized: "Settings"), systemImage: "ellipsis.circle")
            }
        }
    }

    private var filtersSymbol: String {
        hasActiveFilters ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle"
    }

    /// The large content viewer's title, which says the state in words.
    private var filtersLabel: String {
        hasActiveFilters ? String(localized: "Filters, active") : String(localized: "Filters")
    }

    /// What leads the bar: a search icon, a tile for the place, or a spinner
    /// while locating.
    @ViewBuilder
    private var barIndicator: some View {
        switch state {
        case .empty:
            Image(systemName: "magnifyingglass")
                .designFont(17, .semibold, relativeTo: .body, maximum: 26)
                .foregroundStyle(ScooterPalette.secondaryText)
                .frame(width: 34, height: 34)
        case .place:
            SearchSymbolTile(systemImage: "mappin.and.ellipse")
        case .locating:
            ProgressView()
                .controlSize(.small)
                .frame(width: 34, height: 34)
        }
    }

    private var barText: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(state.title)
                // With nothing chosen the bar reads like an empty search field.
                .font(.subheadline.weight(state == .empty ? .medium : .semibold))
                .foregroundStyle(state == .empty ? ScooterPalette.secondaryText : Color.primary)
                .lineLimit(usesAccessibilityLayout ? 2 : 1)
                // A long place name is cut short. The bar's own sentences shrink
                // further instead: "Recherche de votre position…" on a narrow phone.
                .minimumScaleFactor(showsPlace ? 0.9 : 0.8)
            if let subtitle = state.subtitle(kinds: kinds), !usesAccessibilityLayout {
                // Beside the clear button the line is too long for narrow
                // phones and for Italian, so it may take a second line.
                Text(subtitle)
                    .font(.caption)
                    .foregroundStyle(ScooterPalette.secondaryText)
                    .lineLimit(2)
            }
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        .layoutPriority(1)
    }

    private var showsPlace: Bool {
        if case .place = state { return true }
        return false
    }

    private var usesAccessibilityLayout: Bool {
        dynamicTypeSize.isAccessibilitySize
    }

    private func setSearching(_ searching: Bool) {
        withAnimation(reduceMotion ? nil : .spring(response: 0.36, dampingFraction: 0.88)) {
            isSearching = searching
        }
    }
}

/// Where the keyboard's top is in a window, from its frame in the window's
/// coordinates. A keyboard that covers nothing of the window's bottom leaves
/// the panel free to run down to it: one hidden or below the window, as under
/// a window that ends above it in Stage Manager, and a floating one, which
/// comes as an empty frame or one over the middle of the window.
enum KeyboardOverlap {
    static func top(of keyboard: CGRect, windowHeight: CGFloat) -> CGFloat {
        guard !keyboard.isEmpty, keyboard.minY < windowHeight, keyboard.maxY >= windowHeight - 1 else {
            return .infinity
        }
        return keyboard.minY
    }
}

/// Tells where the keyboard's top is in this view's window each time it moves.
/// Its frame comes in the screen's coordinates, which are the window's only
/// when the window fills the screen.
private struct KeyboardTopProbe: UIViewRepresentable {
    let onChange: (CGFloat) -> Void

    func makeUIView(context: Context) -> Probe {
        Probe()
    }

    func updateUIView(_ probe: Probe, context: Context) {
        probe.onChange = onChange
    }

    final class Probe: UIView {
        var onChange: ((CGFloat) -> Void)?

        override init(frame: CGRect) {
            super.init(frame: frame)
            isUserInteractionEnabled = false
            NotificationCenter.default.addObserver(
                self,
                selector: #selector(keyboardWillChangeFrame(_:)),
                name: UIResponder.keyboardWillChangeFrameNotification,
                object: nil
            )
        }

        required init?(coder: NSCoder) {
            fatalError("init(coder:) has not been implemented")
        }

        @objc private func keyboardWillChangeFrame(_ notification: Notification) {
            guard let frame = notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else {
                return
            }
            keyboardMoved(to: frame)
        }

        private func keyboardMoved(to frame: CGRect) {
            guard let window, let screen = window.windowScene?.screen else { return }
            let inWindow = window.convert(frame, from: screen.coordinateSpace)
            onChange?(KeyboardOverlap.top(of: inWindow, windowHeight: window.bounds.height))
        }
    }
}

/// The open search: the field first, with Cancel beside it. Under it, ways to
/// start while nothing is typed, and the places found from two characters on.
struct ScooterSearchPanel: View {
    @State private var searchModel: SwissAddressSearchModel
    @State private var contentTop: CGFloat = 0
    @State private var keyboardTop = CGFloat.infinity
    @FocusState private var fieldIsFocused: Bool
    @AccessibilityFocusState private var fieldHasVoiceOverFocus: Bool
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    private let recentPlace: MapDestination?
    private let nearbyCities: [ScooterCity]
    private let near: GeoPoint?
    private let bikes: Bool
    private let bottomLimit: CGFloat
    private let autofocus: Bool
    private let onSelect: (MapDestination) -> Void
    private let onChooseCity: (ScooterCity) -> Void
    private let onChooseRecentPlace: () -> Void
    private let onForgetRecentPlace: () -> Void
    private let onUseCurrentLocation: () -> Void
    private let onEdit: () -> Void
    private let onCancel: () -> Void

    init(
        searchModel: SwissAddressSearchModel = SwissAddressSearchModel(),
        recentPlace: MapDestination? = nil,
        nearbyCities: [ScooterCity] = [],
        near: GeoPoint? = nil,
        bikes: Bool = false,
        bottomLimit: CGFloat = .infinity,
        autofocus: Bool = true,
        onSelect: @escaping (MapDestination) -> Void,
        onChooseCity: @escaping (ScooterCity) -> Void = { _ in },
        onChooseRecentPlace: @escaping () -> Void = {},
        onForgetRecentPlace: @escaping () -> Void = {},
        onEdit: @escaping () -> Void = {},
        onUseCurrentLocation: @escaping () -> Void,
        onCancel: @escaping () -> Void
    ) {
        _searchModel = State(initialValue: searchModel)
        self.recentPlace = recentPlace
        self.nearbyCities = nearbyCities
        self.near = near
        self.bikes = bikes
        self.bottomLimit = bottomLimit
        self.autofocus = autofocus
        self.onSelect = onSelect
        self.onChooseCity = onChooseCity
        self.onChooseRecentPlace = onChooseRecentPlace
        self.onForgetRecentPlace = onForgetRecentPlace
        self.onUseCurrentLocation = onUseCurrentLocation
        self.onEdit = onEdit
        self.onCancel = onCancel
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if dynamicTypeSize.isAccessibilitySize {
                // Large text leaves no room for the field beside Cancel.
                VStack(alignment: .trailing, spacing: 0) {
                    field
                    cancelButton
                }
            } else {
                HStack(spacing: 6) {
                    field
                    cancelButton
                }
            }

            // What does not fit above the keyboard scrolls.
            HeightLimit(maximum: maximumContentHeight) {
                ViewThatFits(in: .vertical) {
                    content
                    ScrollView(.vertical) {
                        content
                    }
                }
            }
            .onGeometryChange(for: CGFloat.self) { geometry in
                geometry.frame(in: .global).minY
            } action: { top in
                contentTop = top
            }
        }
        .background {
            KeyboardTopProbe { top in
                keyboardTop = top
            }
        }
        .onDisappear {
            searchModel.cancel()
        }
        .onChange(of: near, initial: true) { _, near in
            searchModel.near = near
        }
        .onChange(of: bikes, initial: true) { _, bikes in
            searchModel.bikes = bikes
        }
        .task {
            guard autofocus else { return }
            await Task.yield()
            fieldIsFocused = true
        }
        .onChange(of: searchModel.status) { _, status in
            announce(status)
        }
        // VoiceOver's scrub closes it, as Cancel does.
        .accessibilityElement(children: .contain)
        .accessibilityAction(.escape, onCancel)
    }

    private var cancelButton: some View {
        Button(action: onCancel) {
            Text("Cancel")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(ScooterPalette.actionText)
                .padding(.horizontal, 6)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .fixedSize(horizontal: true, vertical: false)
    }

    private var field: some View {

        return HStack(spacing: 8) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(.secondary)
                .accessibilityHidden(true)

            TextField("City or address", text: Binding(get: { searchModel.query }, set: { query in
                searchModel.query = query
                onEdit()
            }))
                .focused($fieldIsFocused)
                .accessibilityFocused($fieldHasVoiceOverFocus)
                // No address content type: with one, iOS offered the rider's
                // own addresses in an AutoFill callout that covered Cancel at
                // large text sizes. The search does not need them.
                .textInputAutocapitalization(.words)
                .autocorrectionDisabled()
                .submitLabel(.search)
                .onSubmit(chooseFirstResult)

            if !searchModel.query.isEmpty {
                Button {
                    searchModel.clear()
                    fieldIsFocused = true
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .foregroundStyle(.secondary)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(String(localized: "Clear search"))
            }
        }
        .padding(.leading, 12)
        .padding(.trailing, searchModel.query.isEmpty ? 12 : 0)
        .frame(minHeight: 46)
        .background(
            .quaternary.opacity(0.55),
            in: RoundedRectangle(cornerRadius: 14, style: .continuous)
        )
    }

    @ViewBuilder
    private var content: some View {
        switch searchModel.status {
        case .idle:
            suggestions
        case .searching:
            HStack(spacing: 8) {
                ProgressView()
                    .controlSize(.small)
                    .accessibilityHidden(true)
                Text("Searching…")
            }
            .searchStatusStyle()
        case let .results(results):
            resultRows(results)
        case .noResults:
            Text("No places found.")
                .searchStatusStyle()
        case .failed:
            VStack(alignment: .leading, spacing: 0) {
                Text("Search isn’t available right now.")
                    .searchStatusStyle()

                Button(action: searchModel.retry) {
                    Text("Try again")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(ScooterPalette.actionText)
                        .padding(.horizontal, 6)
                        .frame(minHeight: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }

    /// Nothing typed yet: your location, the last place chosen and the covered
    /// cities nearest to the map.
    private var suggestions: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button(action: onUseCurrentLocation) {
                HStack(spacing: 11) {
                    SearchSymbolTile(systemImage: "location.fill")
                        .accessibilityHidden(true)
                    Text("Use my location")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(ScooterPalette.actionText)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 6)
                .frame(minHeight: 52)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if let recentPlace {
                rowDivider
                recentPlaceRow(recentPlace)
            }

            if !nearbyCities.isEmpty {
                sectionHeader(String(localized: "Cities with scooters"))

                FlowLayout(spacing: 8, lineSpacing: 8) {
                    ForEach(nearbyCities) { city in
                        Button {
                            onChooseCity(city)
                        } label: {
                            Text(city.name)
                                .font(.subheadline.weight(.semibold))
                                .padding(.horizontal, 14)
                                .frame(minHeight: 44)
                                .background(Color.primary.opacity(0.055), in: Capsule())
                                .overlay {
                                    Capsule().stroke(Color.secondary.opacity(0.16), lineWidth: 1)
                                }
                                .contentShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 4)
                .padding(.bottom, 4)
            }
        }
    }

    /// One row needs no "Recent" header: its grey clock says it is a place
    /// chosen before, and VoiceOver says "Recent" before its name. The ✕ beside
    /// it is a button of its own: the place goes, the search stays open with
    /// the keyboard as it was, and VoiceOver moves to the field.
    private func recentPlaceRow(_ place: MapDestination) -> some View {
        HStack(spacing: 0) {
            Button(action: onChooseRecentPlace) {
                SearchPlaceRow(
                    title: place.title,
                    subtitle: place.subtitle,
                    systemImage: "clock.arrow.circlepath",
                    isAccented: false,
                    showsNoData: !place.isCovered
                )
            }
            .buttonStyle(.plain)
            .accessibilityLabel(
                [
                    String(localized: "Recent"), place.title, place.subtitle,
                    place.isCovered ? "" : String(localized: "No data")
                ]
                .filter { !$0.isEmpty }
                .joined(separator: ", ")
            )

            Button {
                onForgetRecentPlace()
                fieldHasVoiceOverFocus = true
            } label: {
                Image(systemName: "xmark")
                    .designFont(12, .semibold, relativeTo: .subheadline, maximum: 18)
                    .foregroundStyle(ScooterPalette.secondaryText)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(String(localized: "Forget this place"))
            .accessibilityShowsLargeContentViewer {
                Label(String(localized: "Forget this place"), systemImage: "xmark")
            }
        }
    }

    private func resultRows(_ results: [AddressSearchResult]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(results) { result in
                // Return chooses the first place, so it is tinted. It is only
                // the default, not selected, so it has no selected trait.
                let isFirst = result.id == results.first?.id

                Button {
                    choose(result)
                } label: {
                    SearchPlaceRow(
                        title: result.title,
                        subtitle: result.subtitle,
                        isAccented: result.isCovered,
                        showsNoData: !result.isCovered
                    )
                    .background(
                        isFirst ? ScooterPalette.actionText.opacity(0.08) : Color.clear,
                        in: RoundedRectangle(cornerRadius: 14, style: .continuous)
                    )
                }
                .buttonStyle(.plain)

                if result.id != results.last?.id {
                    rowDivider
                }
            }
        }
    }

    private func sectionHeader(_ title: String) -> some View {
        Text(title)
            .font(.footnote.weight(.semibold))
            .foregroundStyle(ScooterPalette.secondaryText)
            // With very large text it takes two lines rather than "Cities with scoote…".
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, 6)
            .padding(.top, 12)
            .padding(.bottom, 6)
            .accessibilityAddTraits(.isHeader)
    }

    private var rowDivider: some View {
        Divider()
            .padding(.leading, 51)
    }

    /// The panel ends above the keyboard, or at the bottom of the window without one.
    private var maximumContentHeight: CGFloat {
        let limit = min(keyboardTop, bottomLimit)
        guard limit.isFinite else { return .infinity }
        return max(120, limit - contentTop - 20)
    }

    private func announce(_ status: SwissAddressSearchStatus) {
        guard UIAccessibility.isVoiceOverRunning else { return }

        let message: String
        switch status {
        case .idle, .searching:
            return
        case let .results(results) where results.count == 1:
            message = String(localized: "One address suggestion")
        case let .results(results):
            message = String(
                format: String(localized: "%lld address suggestions"),
                Int64(results.count)
            )
        case .noResults:
            message = String(localized: "No places found.")
        case .failed:
            message = String(localized: "Search isn’t available right now.")
        }

        UIAccessibility.post(notification: .announcement, argument: message)
    }

    private func chooseFirstResult() {
        guard let result = searchModel.firstResult else { return }
        choose(result)
    }

    private func choose(_ result: AddressSearchResult) {
        let destination = searchModel.select(result)
        fieldIsFocused = false
        onSelect(destination)
    }
}

private extension View {
    /// "Searching…" and the sentences that stand in for results.
    func searchStatusStyle() -> some View {
        font(.subheadline)
            .foregroundStyle(ScooterPalette.secondaryText)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, 6)
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
    }
}

/// A place in the search panel: a result, or the place chosen last.
struct SearchPlaceRow: View {
    let title: String
    /// May be empty; the second line is left out then.
    let subtitle: String
    var systemImage = "mappin.and.ellipse"
    /// Blue for a place with scooter data, grey for one without and for the recent place.
    var isAccented = true
    /// The neutral "No data" tag of a place no operator serves.
    var showsNoData = false
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        HStack(spacing: 11) {
            SearchSymbolTile(systemImage: systemImage, isAccented: isAccented)
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.primary)
                    .lineLimit(usesAccessibilityLayout ? nil : 2)
                if !subtitle.isEmpty {
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(ScooterPalette.secondaryText)
                        .lineLimit(usesAccessibilityLayout ? nil : 2)
                }
                // Beside large text there is no room left for the tag.
                if showsNoData, usesAccessibilityLayout {
                    noDataTag
                }
            }
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)

            if showsNoData, !usesAccessibilityLayout {
                noDataTag
            }
        }
        .padding(.horizontal, 6)
        .padding(.vertical, 8)
        .frame(minHeight: 56)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private var noDataTag: some View {
        Text("No data")
            .font(.caption2.weight(.semibold))
            .foregroundStyle(ScooterPalette.secondaryText)
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(Color.primary.opacity(0.06), in: Capsule())
    }

    private var usesAccessibilityLayout: Bool {
        dynamicTypeSize.isAccessibilitySize
    }
}

/// The small rounded tile in front of the search bar's text and of a place row.
struct SearchSymbolTile: View {
    let systemImage: String
    /// Blue for your location and places with scooter data; grey otherwise.
    var isAccented = true
    /// 34 pt across at the standard text size; it grows with the text, up to 50.
    @ScaledMetric(relativeTo: .body) private var tileSide: CGFloat = 34

    var body: some View {
        let side = min(tileSide, 50)
        Image(systemName: systemImage)
            // 15 pt in the 34 pt tile at the standard size.
            .font(.system(size: side * 15 / 34, weight: .semibold))
            .foregroundStyle(isAccented ? ScooterPalette.actionText : Color.secondary)
            .frame(width: side, height: side)
            .background(
                isAccented ? ScooterPalette.actionText.opacity(0.12) : Color.primary.opacity(0.06),
                in: RoundedRectangle(cornerRadius: side * 11 / 34, style: .continuous)
            )
    }
}

/// What the open search shows under the field.
enum SwissAddressSearchStatus: Equatable, Sendable {
    /// Fewer than two characters typed: the panel shows its suggestions.
    case idle
    case searching
    /// Never empty. Return chooses the first place.
    case results([AddressSearchResult])
    case noResults
    /// The search could not be reached; "Try again" repeats it.
    case failed
}

/// What the search's waits are timed by: the device's clock in the app, one the
/// tests move by hand.
protocol SearchClock: Sendable {
    var now: ContinuousClock.Instant { get }
    func sleep(until deadline: ContinuousClock.Instant, tolerance: Duration?) async throws
}

extension ContinuousClock: SearchClock {}

@MainActor
@Observable
final class SwissAddressSearchModel {
    var query = "" {
        didSet { scheduleSearch(after: debounce) }
    }
    private(set) var status = SwissAddressSearchStatus.idle

    @ObservationIgnored private let api: any AddressSearchAPIClient
    @ObservationIgnored private let debounce: Duration
    /// The wait after a search refused as one too many, when the server does not say how long.
    @ObservationIgnored private let rateLimitPause: Duration
    /// Sent with every search, so country names come back in the language on
    /// screen; nil is the language the app is shown in when the search is sent.
    @ObservationIgnored private let language: String?
    /// Sent with every search, so places near the map come first.
    @ObservationIgnored var near: GeoPoint?
    /// Sent with every search while bikes are chosen, so the towns of bikes alone are found and covered.
    @ObservationIgnored var bikes = false
    @ObservationIgnored private let clock: any SearchClock
    @ObservationIgnored private var searchTask: Task<Void, Never>?
    /// Until when the server refuses searches as too many. Nothing is sent
    /// before then, whatever is typed meanwhile.
    @ObservationIgnored private var rateLimitedUntil: ContinuousClock.Instant?

    init(
        api: any AddressSearchAPIClient = AddressSearchAPI(),
        debounce: Duration = .milliseconds(350),
        rateLimitPause: Duration = .seconds(10),
        language: String? = nil,
        clock: any SearchClock = ContinuousClock()
    ) {
        self.api = api
        self.debounce = debounce
        self.rateLimitPause = rateLimitPause
        self.language = language
        self.clock = clock
    }

    /// The place Return chooses.
    var firstResult: AddressSearchResult? {
        guard case let .results(results) = status else { return nil }
        return results.first
    }

    /// Empties the field, which brings the suggestions back.
    func clear() {
        query = ""
    }

    func cancel() {
        searchTask?.cancel()
        searchTask = nil
        if status == .searching { status = .idle }
    }

    /// "Try again" after a failed search: the same text, searched at once.
    func retry() {
        scheduleSearch(after: .zero)
    }

    func select(_ result: AddressSearchResult) -> MapDestination {
        cancel()
        return result.destination
    }

    private func scheduleSearch(after delay: Duration) {
        searchTask?.cancel()
        searchTask = nil
        let trimmedQuery = query.trimmingCharacters(in: .whitespacesAndNewlines)

        guard trimmedQuery.count >= 2 else {
            status = .idle
            return
        }

        status = .searching
        searchTask = Task { [weak self, clock] in
            do {
                try await clock.sleep(until: clock.now + delay, tolerance: nil)
                try await self?.search(trimmedQuery)
            } catch is CancellationError {
                return
            } catch {
                guard let self, !Task.isCancelled else { return }
                ScooterAnalytics.shared.track("search_error")
                status = .failed
                searchTask = nil
            }
        }
    }

    /// Asks the server and shows its answer. Typing sends a request at every
    /// pause, which can use up the searches allowed in a minute: a refusal for
    /// that reason is waited out for as long as the server asks, with
    /// "Searching…" still up, instead of offering a "Try again" that would be
    /// refused as well. Text typed during the wait waits for the same moment,
    /// and only the latest is asked for then.
    private func search(_ text: String) async throws {
        if let rateLimitedUntil {
            try await clock.sleep(until: rateLimitedUntil, tolerance: nil)
        }
        let results: [AddressSearchResult]
        do {
            results = try await api.search(
                query: text,
                language: language ?? ScooterLanguage.current.rawValue,
                near: near,
                bikes: bikes
            )
        } catch let AddressSearchAPIError.rateLimited(retryAfter) {
            // Between a second and a minute, as on the web.
            let wait = min(max(retryAfter ?? rateLimitPause, .seconds(1)), .seconds(60))
            rateLimitedUntil = clock.now + wait
            return try await search(text)
        }
        try Task.checkCancellation()
        guard query.trimmingCharacters(in: .whitespacesAndNewlines) == text else { return }
        ScooterAnalytics.shared.track("search_results", value: results.count)
        status = results.isEmpty ? .noResults : .results(results)
        searchTask = nil
    }
}
