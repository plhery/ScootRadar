import Foundation

protocol ScooterAPIClient: Sendable {
    /// The vehicles chosen in the bounds, the scooters among them that reach the minimum range in metres, 0 for Any
    /// (ScooterFiltering.passesRange): every bike asked for is given, whatever the minimum.
    func scooters(bounds: GeoBounds, zoom: Int, minimumRange: Int, vehicles: ScooterVehicleChoice) async throws -> ScooterResponse
    /// The operators' zones that reach into the area.
    func zones(in area: ScooterZoneArea) async throws -> ScooterZoneResponse
    /// A file of the cities' zones the app downloads, under /zones/v1/: the index, or a city's
    /// (docs/city-zone-downloads.md).
    func cityZoneFile(_ name: String) async throws -> Data
    /// The live catalog, /catalog/v1.json (docs/live-catalog.md), asked for with the ETag of the copy saved: nil when
    /// that copy is still the one served (304).
    func liveCatalog(ifNoneMatch etag: String?) async throws -> ScooterLiveCatalogDownload?
}

/// The live catalog as served, with the ETag to ask for it again with.
struct ScooterLiveCatalogDownload: Equatable, Sendable {
    let data: Data
    let etag: String?
}

extension ScooterAPIClient {
    /// A client that knows no zones has none to give.
    func zones(in area: ScooterZoneArea) async throws -> ScooterZoneResponse {
        ScooterZoneResponse(zones: [], pending: false, truncated: false)
    }

    /// Nor any city's to download.
    func cityZoneFile(_ name: String) async throws -> Data {
        throw ScooterAPIError.httpStatus(404)
    }

    /// Nor a live catalog.
    func liveCatalog(ifNoneMatch etag: String?) async throws -> ScooterLiveCatalogDownload? {
        throw ScooterAPIError.httpStatus(404)
    }
}

protocol ScooterNetworkSession: Sendable {
    func scooterData(for request: URLRequest) async throws -> (Data, URLResponse)
}

extension URLSession: ScooterNetworkSession {
    func scooterData(for request: URLRequest) async throws -> (Data, URLResponse) {
        try await data(for: request)
    }
}

actor ScooterAPI: ScooterAPIClient {
    static let productionBaseURL = URL(string: "https://scootradar.com")!

    /// The session for the app's own server. A request for scooters carries the
    /// bounds of the map, which give away the rider's position or the place
    /// searched, and the answers may be cached: this session keeps nothing on
    /// disk, as the privacy notice promises.
    static let privateSession: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.urlCache = nil
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: configuration)
    }()

    private let baseURL: URL
    // Ephemeral per-client map identity. Nothing is persisted or used for analytics.
    private let viewID = UUID().uuidString.lowercased()
    private var viewSequence = 0
    let session: any ScooterNetworkSession
    /// Shows the server that the scooters are asked for by this app (ScooterPassProvider); without, they are asked
    /// for with no pass.
    private let pass: ScooterPassProvider?

    init(
        baseURL: URL = productionBaseURL,
        session: any ScooterNetworkSession = privateSession,
        pass: ScooterPassProvider? = nil
    ) {
        self.baseURL = baseURL
        self.session = session
        self.pass = pass
    }

    func scooters(
        bounds: GeoBounds, zoom: Int, minimumRange: Int = 0, vehicles: ScooterVehicleChoice = .scooters
    ) async throws -> ScooterResponse {
        viewSequence += 1
        let view = "\(viewID).\(viewSequence)"
        var query = [
            URLQueryItem(name: "south", value: String(format: "%.5f", bounds.south)),
            URLQueryItem(name: "west", value: String(format: "%.5f", bounds.west)),
            URLQueryItem(name: "north", value: String(format: "%.5f", bounds.north)),
            URLQueryItem(name: "east", value: String(format: "%.5f", bounds.east)),
            URLQueryItem(name: "zoom", value: String(zoom))
        ]
        // Only with a minimum, in whole metres: a server from before the range filter answers as it did, and
        // the app filters the scooters itself. The filters have no battery minimum (minBattery) any more.
        // A minimum judges scooters alone: with bikes alone it has nothing to judge, and is not sent.
        if minimumRange > 0, vehicles.includesScooters {
            query.append(URLQueryItem(name: "minRange", value: String(minimumRange)))
        }
        // Nothing for scooters, as every app built before bikes asks (docs/bikes-beta.md).
        if let kinds = vehicles.queryValue {
            query.append(URLQueryItem(name: "vehicles", value: kinds))
        }
        let (data, httpResponse) = try await get("api/scooters", query: query, view: view, withPass: true)
        // The server's times are compared with this device's clock, which may be wrong.
        let clockOffset = Self.clockOffset(
            dateHeader: httpResponse.value(forHTTPHeaderField: "Date"),
            receivedAt: Date()
        )

        do {
            var scooters = try JSONDecoder().decode(ScooterAPIResponsePayload.self, from: data).model
            scooters.clockOffset = clockOffset
            // Scooters the Worker kept, given while the server behind them is down.
            scooters.maintenance = ScooterMaintenance(httpResponse)
            return scooters
        } catch {
            throw ScooterAPIError.invalidData(error)
        }
    }

    func zones(in area: ScooterZoneArea) async throws -> ScooterZoneResponse {
        let (data, _) = try await get("api/zones", query: area.queryItems)
        do {
            return try JSONDecoder().decode(ScooterZoneResponse.self, from: data)
        } catch {
            throw ScooterAPIError.invalidData(error)
        }
    }

    /// A static file of the website: the same for everyone, it asks with no coordinates.
    func cityZoneFile(_ name: String) async throws -> Data {
        try await get("zones/v1/\(name)", query: []).0
    }

    /// A static file too, the same for everyone: asked for with no coordinates, no view and no pass.
    func liveCatalog(ifNoneMatch etag: String?) async throws -> ScooterLiveCatalogDownload? {
        let (data, response) = try await get(ScooterLiveCatalog.path, query: [], ifNoneMatch: etag)
        if response.statusCode == 304 { return nil }
        return ScooterLiveCatalogDownload(data: data, etag: response.value(forHTTPHeaderField: "ETag"))
    }

    /// A connection lost on the way (networkConnectionLost) is most often one kept alive that the server or a change
    /// of network closed, under a phone still online: it is asked again at once, on a new one, as Android's client does
    /// (OkHttp's retryOnConnectionFailure). Lost twice, the phone is taken to be offline, as it is with no network.
    private static func fetch(_ request: URLRequest, from session: any ScooterNetworkSession) async throws -> (Data, URLResponse) {
        do {
            return try await session.scooterData(for: request)
        } catch let error as URLError where error.code == .networkConnectionLost {
            return try await session.scooterData(for: request)
        }
    }

    /// A GET to the app's server, with what went wrong told apart as the dock reports it. Only the scooters go
    /// `withPass`: zones and the cities' files are the same for everyone. Asked `ifNoneMatch` an ETag, a 304 is an
    /// answer, the copy with that ETag being still the one served.
    private func get(
        _ path: String, query: [URLQueryItem], view: String? = nil, withPass: Bool = false, ifNoneMatch: String? = nil
    ) async throws -> (Data, HTTPURLResponse) {
        var components = URLComponents(
            url: baseURL.appending(path: path),
            resolvingAgainstBaseURL: false
        )!
        components.queryItems = query.isEmpty ? nil : query

        guard let url = components.url else {
            throw ScooterAPIError.invalidURL
        }

        var request = URLRequest(url: url)
        request.timeoutInterval = 20
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let view { request.setValue(view, forHTTPHeaderField: "X-Scooter-View") }
        if let ifNoneMatch { request.setValue(ifNoneMatch, forHTTPHeaderField: "If-None-Match") }
        let pass = withPass ? pass : nil
        if let held = await pass?.current() { request.setValue(held, forHTTPHeaderField: "X-Scooter-Pass") }

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await Self.fetch(request, from: session)
        } catch is CancellationError {
            throw CancellationError()
        } catch let error as URLError {
            switch error.code {
            case .cancelled:
                throw CancellationError()
            case .notConnectedToInternet,
                 .networkConnectionLost,
                 .dataNotAllowed,
                 .internationalRoamingOff:
                throw ScooterAPIError.offline
            case .timedOut:
                throw ScooterAPIError.timedOut
            default:
                throw ScooterAPIError.network(error)
            }
        } catch {
            throw ScooterAPIError.network(error)
        }

        guard let httpResponse = response as? HTTPURLResponse else {
            throw ScooterAPIError.invalidResponse
        }
        // The server saw no valid pass: one is asked for aside, whatever the answer, which doesn't wait for it.
        if let pass, httpResponse.value(forHTTPHeaderField: "X-Scooter-Pass")?.lowercased() == "none" {
            await pass.askIfDue()
        }
        if ifNoneMatch != nil, httpResponse.statusCode == 304 { return (data, httpResponse) }
        guard (200 ... 299).contains(httpResponse.statusCode) else {
            if (500 ... 599).contains(httpResponse.statusCode), let maintenance = ScooterMaintenance(httpResponse) {
                throw ScooterAPIError.serverDown(maintenance)
            }
            if httpResponse.statusCode == 429 { throw ScooterAPIError.refused(retryAfter: httpResponse.retryAfter) }
            throw ScooterAPIError.httpStatus(httpResponse.statusCode)
        }
        return (data, httpResponse)
    }

    /// How far the clock of this device is ahead of the server's (negative when
    /// it is behind), from the Date header of a response and the moment it
    /// arrived; 0 without a readable header, as on the web. The header counts
    /// whole seconds and the response took a moment to arrive, so a right clock
    /// gives a second or two, not 0.
    static func clockOffset(dateHeader: String?, receivedAt: Date) -> TimeInterval {
        guard let dateHeader else { return 0 }
        // "Mon, 12 Oct 2026 10:00:00 GMT"
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(identifier: "GMT")
        formatter.dateFormat = "EEE, dd MMM yyyy HH:mm:ss zzz"
        guard let sentAt = formatter.date(from: dateHeader) else { return 0 }
        return receivedAt.timeIntervalSince(sentAt)
    }
}

/// Why loading scooters failed. Web and iOS show the same sentence for each reason.
enum ScooterLoadFailure: String, CaseIterable, Equatable, Sendable {
    case offline
    case timeout
    /// HTTP 429.
    case busy
    /// HTTP 5xx.
    case unavailable
    /// The server behind the scooter data is down, for maintenance or a reboot, and nothing was kept for this view
    /// (ScooterMaintenance).
    case maintenance
    case failed

    init(_ error: any Error) {
        self = (error as? ScooterAPIError)?.loadFailure ?? .failed
    }

    var message: String {
        switch self {
        case .offline: String(localized: "You’re offline. Check your connection.")
        case .timeout: String(localized: "ScootRadar took too long to respond.")
        case .busy: String(localized: "ScootRadar is busy right now. Try again in a moment.")
        case .unavailable: String(localized: "ScootRadar is having trouble. Try again in a moment.")
        case .maintenance: String(localized: "ScootRadar is down for a few minutes of maintenance. Scooters will be back shortly.")
        case .failed: String(localized: "Couldn’t load scooters.")
        }
    }
}

enum ScooterAPIError: Error {
    case invalidURL
    case offline
    case timedOut
    case invalidResponse
    case httpStatus(Int)
    /// HTTP 429: more requests from this network in a minute than the Worker answers, scooters and zones together.
    /// `retryAfter` is how long it asks to be left alone, nil when it doesn't say (ScooterRefreshPolicy.refusedGap).
    case refused(retryAfter: TimeInterval?)
    /// A 5xx the Worker marked: the server behind it is down.
    case serverDown(ScooterMaintenance)
    case invalidData(Error)
    case network(Error)

    /// The server's state, when the Worker said it is down.
    var maintenance: ScooterMaintenance? {
        if case let .serverDown(maintenance) = self { maintenance } else { nil }
    }

    var loadFailure: ScooterLoadFailure {
        switch self {
        case .offline: .offline
        case .timedOut: .timeout
        case .refused: .busy
        case .serverDown: .maintenance
        case let .httpStatus(statusCode) where (500 ... 599).contains(statusCode): .unavailable
        default: .failed
        }
    }
}

/// The server behind the scooter data (Netcup, through the Cloudflare Tunnel) is down, as the Worker says on its
/// answers kept from before and on its 503s alike (`X-Scooter-Origin: down`): rebooted, or under maintenance
/// (DEPLOY.md, "Maintenance"). The map says so calmly and asks again when the Worker says.
struct ScooterMaintenance: Equatable, Sendable {
    /// When an announced maintenance should be over (`X-Scooter-Back-Around`); nil when none was announced.
    var backAround: Date?
    /// How long to wait before asking again (`Retry-After`, in seconds); nil when the Worker says nothing.
    var retryAfter: TimeInterval?

    init(backAround: Date? = nil, retryAfter: TimeInterval? = nil) {
        self.backAround = backAround
        self.retryAfter = retryAfter
    }

    /// Nil unless the response says the server is down. Its back-around time is on this device's clock, moved by
    /// how far that is from the server's (the response's Date), as the web's: a phone a few minutes wrong neither
    /// says the maintenance is late too soon nor names a time already gone.
    init?(_ response: HTTPURLResponse, receivedAt: Date = Date()) {
        guard response.value(forHTTPHeaderField: "X-Scooter-Origin")?.lowercased() == "down" else { return nil }
        let clockOffset = ScooterAPI.clockOffset(dateHeader: response.value(forHTTPHeaderField: "Date"), receivedAt: receivedAt)
        backAround = response.value(forHTTPHeaderField: "X-Scooter-Back-Around")
            .flatMap(ScooterServerTime.date)?.addingTimeInterval(clockOffset)
        retryAfter = response.retryAfter
    }
}

private extension HTTPURLResponse {
    /// How long the server asks to be left alone (`Retry-After`), in seconds only: the Worker never sends a date.
    var retryAfter: TimeInterval? {
        value(forHTTPHeaderField: "Retry-After")
            .flatMap { $0.allSatisfy(\.isASCII) && $0.allSatisfy(\.isNumber) ? TimeInterval($0) : nil }
    }
}
