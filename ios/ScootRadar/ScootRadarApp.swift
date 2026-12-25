import SwiftUI

@main
struct ScootRadarApp: App {
    init() {
        // The catalog of this launch: the live catalog an earlier launch kept, if it passes the checks, or the build's
        // (docs/live-catalog.md). Read aside while the window opens; the first to read a brand or a town waits for it.
        Task.detached(priority: .userInitiated) { ScooterCatalog.installAtLaunch() }
        Task.detached(priority: .utility) {
            // Earlier versions asked for scooters through the shared session, whose
            // cache kept the map bounds of each request on disk. Nothing uses it now.
            URLCache.shared.removeAllCachedResponses()
            // The cities' zones built in are read from a file in the app when first drawn: read them now,
            // so that zooming in soon after launch doesn't wait on them.
            _ = CityRuleZone.onMap
        }
    }

    var body: some Scene {
        WindowGroup {
            ScooterMapScreen()
                .tint(.blue)
        }
        .commands { ScooterCommands() }
    }
}
