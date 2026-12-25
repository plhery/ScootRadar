import SwiftUI

@main
struct ScootRadarApp: App {
    @UIApplicationDelegateAdaptor(ScootRadarLaunch.self) private var launch

    init() {
        // The catalog of this launch: the live catalog an earlier launch kept, if it passes the checks, or the build's
        // (docs/live-catalog.md). Read aside while the window opens; the first to read a brand or a town waits for it.
        Task.detached(priority: .userInitiated) { ScooterCatalog.installAtLaunch() }
        Task.detached(priority: .utility) {
            // Earlier versions asked for scooters through the shared session, whose
            // cache kept the map bounds of each request on disk. Nothing uses it now.
            URLCache.shared.removeAllCachedResponses()
            // The streets with a rule get their bands when first drawn: now, so that the map doesn't wait on them.
            _ = CityRuleZone.all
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

/// Hears of a link that opens the app before the map is made, where SwiftUI tells of it (onOpenURL) after: the map
/// then goes where the link says, and the scooters around the rider are not asked for ahead (ScooterMapModel.askAhead).
final class ScootRadarLaunch: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication, configurationForConnecting session: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        if !options.urlContexts.isEmpty || !options.userActivities.isEmpty { ScooterMapModel.asksAhead = false }
        return UISceneConfiguration(name: nil, sessionRole: session.role)
    }
}
