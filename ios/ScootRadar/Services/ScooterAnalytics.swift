import Foundation
import UIKit

/// First-party Umami events. No advertising IDs, coordinates, addresses, or vehicle IDs: the one id they carry is the
/// install's own random one (AnalyticsIdentityStore), which nothing else is attached to.
@MainActor
final class ScooterAnalytics {
    static let shared = ScooterAnalytics()
    static let disabledKey = "analytics-disabled"
    // "ScootRadar iOS" in Umami, apart from the website's "ScootRadar" (docs/analytics.md).
    static let website = "72c49567-e00d-4a92-bfaf-d1ae7b083fd8"
    static let endpoint = URL(string: "https://u.plhery.com/api/send")!
    /// Sends a request and gives Umami's answer.
    typealias Send = @Sendable (URLRequest) async throws -> (Data, URLResponse)
    private let defaults: UserDefaults
    private let identity: AnalyticsIdentityStore?
    private let sends: Bool
    private let send: Send
    private var cache: String?
    private var disabledByServer = false
    private var pending = 0
    private var previous: Task<Void, Never>?
    /// Each event with its value as it is asked for, before the checks that keep tests, previews and the Simulator
    /// from sending it: the tests watch the events with it.
    var observer: ((_ name: String?, _ value: Int?) -> Void)?
    /// The same with the event's text data as it is sent (provider, result, target, kind), for the tests that check it;
    /// `cargo`, a boolean sent, says "true" here.
    var dataObserver: ((_ name: String?, _ data: [String: String]) -> Void)?

    /// The app's: UserDefaults' switch, the id in Application Support, and this build's way of sending. Tests give
    /// their own defaults and store, and `sends` with a `send` that keeps the requests.
    init(defaults: UserDefaults = .standard, identity: AnalyticsIdentityStore? = AnalyticsIdentityStore.standard,
         sends: Bool = ScooterAnalytics.buildSends, send: Send? = nil) {
        self.defaults = defaults
        self.identity = identity
        self.sends = sends
        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpShouldSetCookies = false
        configuration.urlCache = nil
        configuration.timeoutIntervalForRequest = 5
        configuration.timeoutIntervalForResource = 5
        let session = URLSession(configuration: configuration)
        self.send = send ?? { try await session.data(for: $0) }
    }

    /// Whether this build sends at all: not in tests or previews, and from the Simulator only with
    /// -analytics-smoke-test.
    nonisolated static var buildSends: Bool {
        guard ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] == nil,
              ProcessInfo.processInfo.environment["XCODE_RUNNING_FOR_PREVIEWS"] != "1" else { return false }
        #if targetEnvironment(simulator)
        return ProcessInfo.processInfo.arguments.contains("-analytics-smoke-test")
        #else
        return true
        #endif
    }

    private var enabled: Bool {
        sends && !defaults.bool(forKey: Self.disabledKey) && !disabledByServer
    }

    /// `id` is the install's (AnalyticsIdentityStore), which Umami keeps as the session's distinct id. `cargo` sends
    /// `cargo: true`, and nothing while false (docs/analytics.md, "Feature use", "Cargo bikes").
    static func payload(_ name: String?, provider: String? = nil, value: Int? = nil,
                        result: String? = nil, target: String? = nil, kind: String? = nil, cargo: Bool = false,
                        screen: String = "/", id: String? = nil) -> [String: Any] {
        var payload: [String: Any] = [
            "website": website, "hostname": "scootradar.com",
            "url": ["/", "/filters", "/settings"].contains(screen) ? screen : "/",
            "title": "ScootRadar", "referrer": "", "tag": "ios",
            // The language as the iPhone writes it, without the units chosen in Settings
            // ("de-CH", not "de-CH@measure=ussystem"), as the Android app sends it.
            "language": ScooterLanguage.current.locale(units: .automatic).identifier
                .replacingOccurrences(of: "_", with: "-")
        ]
        if let id { payload["id"] = id }
        if let name {
            var data: [String: Any] = ["platform": "ios"]
            for (key, entry) in [("provider", provider), ("result", result), ("target", target), ("kind", kind)] {
                if let entry, entry.range(of: "^[a-zA-Z0-9_-]{1,40}$", options: .regularExpression) != nil {
                    data[key] = entry
                }
            }
            if let value { data["value"] = value }
            if cargo { data["cargo"] = true }
            payload["name"] = name
            payload["data"] = data
        }
        return payload
    }

    /// An iPhone web view's own user agent, without the app's name: Umami drops a bare app's as a bot,
    /// and from isbot 5.2 (Umami 3.4) any with "radar" in it, so "ScootRadar/1.0" lost every event.
    static func userAgent(systemVersion: String) -> String {
        let os = systemVersion.replacingOccurrences(of: ".", with: "_")
        return "Mozilla/5.0 (iPhone; CPU iPhone OS \(os) like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"
    }

    /// `kind`, scooter or bike, is the set a tick in the Filters changed (`provider_filter`, Desk [552]). `cargo`
    /// is a cargo bike's card, or a station holding one, of vehicle_select, station_select and rental_open.
    func track(_ name: String? = nil, provider: String? = nil, value: Int? = nil,
               result: String? = nil, target: String? = nil, kind: String? = nil, cargo: Bool = false,
               screen: String = "/") {
        observer?(name, value)
        if let dataObserver {
            let data = Self.payload(name, provider: provider, result: result, target: target, kind: kind, cargo: cargo)["data"]
            dataObserver(name, (data as? [String: Any] ?? [:]).compactMapValues { $0 as? String ?? ($0 as? Bool).map(String.init) })
        }
        guard enabled, pending < 30 else { return }
        // The install's id is made here, with the first event that goes while usage is shared, never before.
        let payload = Self.payload(
            name, provider: provider, value: value, result: result, target: target, kind: kind, cargo: cargo, screen: screen,
            id: identity?.current()
        )
        guard let body = try? JSONSerialization.data(withJSONObject: ["type": "event", "payload": payload]) else { return }
        pending += 1
        let predecessor = previous
        previous = Task { [self] in
            await predecessor?.value
            defer { pending -= 1 }
            guard enabled else { return }
            var request = URLRequest(url: Self.endpoint)
            request.httpMethod = "POST"
            request.httpBody = body
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.setValue(Self.userAgent(systemVersion: UIDevice.current.systemVersion), forHTTPHeaderField: "User-Agent")
            if let cache { request.setValue(cache, forHTTPHeaderField: "x-umami-cache") }
            do {
                let (data, response) = try await send(request)
                guard let response = response as? HTTPURLResponse, (200..<300).contains(response.statusCode),
                      let result = try JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
                cache = result["cache"] as? String
                disabledByServer = result["disabled"] as? Bool == true
            } catch { /* Best effort: never block a rider or retain an offline history. */ }
        }
    }

    /// Deletes the install's id at once, as usage is turned off in Settings › About › Privacy; an event that waits
    /// goes no more, and the first one sent once usage is on again makes a new id.
    func forgetId() {
        identity?.forget()
    }

    /// Waits for the events tracked so far to be sent or dropped, for the tests.
    func waitForEvents() async {
        await previous?.value
    }
}

/// The install's analytics id: a random UUID, sent with each event as Umami's `id`, by which a rider who comes back is
/// counted as the same one across months, with nothing else attached. It is made on the iPhone with the first event
/// sent while usage is shared, never while it is not, and lasts 395 days (13 months) from when it was made, however
/// often it is sent: the first event after that makes a new one. Turning usage off deletes it (`forget`), and the
/// next event sent once it is on again makes a new one.
///
/// It is kept in Library/Application Support/analytics-id-v1.json, left out of the iPhone's backups as the recent
/// place's file is (RecentPlaceStore): a reinstall or a new iPhone has a new id. Android keeps the same fields in
/// AnalyticsId.xml, which its backups leave out. What cannot be read back as an id is replaced.
struct AnalyticsIdentityStore: Sendable {
    /// 13 months, counted from when the id was made.
    static let lifetime: TimeInterval = 395 * 24 * 60 * 60

    let directory: URL
    /// The clock, which tests set.
    let now: @Sendable () -> Date

    init(directory: URL, now: @escaping @Sendable () -> Date = { Date() }) {
        self.directory = directory
        self.now = now
    }

    /// Library/Application Support/analytics-id-v1.json.
    static let standard: AnalyticsIdentityStore? = FileManager.default
        .urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        .map { AnalyticsIdentityStore(directory: $0) }

    var file: URL { directory.appending(path: "analytics-id-v1.json") }

    /// The id and when it was made, in ISO 8601.
    private struct Saved: Codable {
        let id: String
        let created: Date
    }

    /// The id to send with an event: the one kept, or a new one kept in its place when there is none or it is too
    /// old. None when it cannot be kept outside backups, so that no event carries an id that is not kept.
    func current() -> String? {
        let time = now()
        if let id = kept(at: time) { return id }
        let id = UUID().uuidString.lowercased()
        do {
            let encoder = JSONEncoder()
            encoder.dateEncodingStrategy = .iso8601
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try encoder.encode(Saved(id: id, created: time)).write(to: file, options: .atomic)
            // An atomic write puts a new file in place, so each one is excluded again.
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            var written = file
            try written.setResourceValues(values)
            return id
        } catch {
            try? FileManager.default.removeItem(at: file)
            return nil
        }
    }

    /// The id kept, without making one: nil when none is, or the one kept is too old or not an id.
    func kept() -> String? {
        kept(at: now())
    }

    /// Deletes the id kept: usage was turned off.
    func forget() {
        try? FileManager.default.removeItem(at: file)
    }

    private func kept(at time: Date) -> String? {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        guard let data = try? Data(contentsOf: file),
              let saved = try? decoder.decode(Saved.self, from: data),
              saved.id.range(
                  of: "^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$", options: .regularExpression
              ) != nil else { return nil }
        let age = time.timeIntervalSince(saved.created)
        // Made 395 days ago or more, or more than a day ahead of the iPhone's clock, which would make it last longer.
        guard age < Self.lifetime, age >= -24 * 60 * 60 else { return nil }
        return saved.id
    }
}
