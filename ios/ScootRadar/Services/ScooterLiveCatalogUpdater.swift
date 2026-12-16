import Foundation

/// The live catalog kept on the phone (docs/live-catalog.md): the copy last fetched that passed the checks, its ETag,
/// and when the app last asked for one. In Application Support, not Caches: iOS empties Caches when space runs short,
/// and a launch without the copy would lose the brands it added, with a rider's filter on them, until the next fetch.
/// Out of backups, as it is fetched again.
struct ScooterLiveCatalogStore: Sendable {
    let directory: URL

    /// Library/Application Support/LiveCatalog/.
    static let standard: ScooterLiveCatalogStore? = FileManager.default
        .urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        .map { ScooterLiveCatalogStore(directory: $0.appending(path: "LiveCatalog", directoryHint: .isDirectory)) }

    var file: URL { directory.appending(path: "v\(ScooterLiveCatalog.schema).json") }
    var etagFile: URL { directory.appending(path: "v\(ScooterLiveCatalog.schema).etag") }
    var attemptFile: URL { directory.appending(path: "last-attempt") }

    /// The copy saved and its ETag, if there is one.
    func read() -> (data: Data, etag: String?)? {
        guard let data = try? Data(contentsOf: file) else { return nil }
        let etag = (try? Data(contentsOf: etagFile)).flatMap { String(data: $0, encoding: .utf8) }
        return (data, etag?.isEmpty == false ? etag : nil)
    }

    /// Keeps a copy that passed the checks, in place of the one kept. Its ETag goes last, the old one first: a copy
    /// left without its ETag is only asked for whole, never taken as the one an older ETag names.
    func save(_ data: Data, etag: String?) throws {
        try makeDirectory()
        try? FileManager.default.removeItem(at: etagFile)
        try data.write(to: file, options: .atomic)
        if let etag, !etag.isEmpty { try Data(etag.utf8).write(to: etagFile, options: .atomic) }
    }

    /// Deletes the copy kept, which failed the checks of this build: the next fetch asks for the file whole.
    func discard() {
        try? FileManager.default.removeItem(at: etagFile)
        try? FileManager.default.removeItem(at: file)
    }

    /// When the app last asked for the file, whatever came of it.
    func lastAttempt() -> Date? {
        (try? Data(contentsOf: attemptFile))
            .flatMap { String(data: $0, encoding: .utf8) }
            .flatMap(Double.init)
            .map(Date.init(timeIntervalSince1970:))
    }

    func noteAttempt(at date: Date) {
        try? makeDirectory()
        try? Data(String(date.timeIntervalSince1970).utf8).write(to: attemptFile, options: .atomic)
    }

    /// The directory, out of backups: what is in it is too.
    private func makeDirectory() throws {
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        var directory = directory
        try directory.setResourceValues(values)
    }
}

/// Asks the website for the live catalog, at most once every 6 hours, with the ETag of the copy kept, and keeps a new
/// one that passes the checks for the next launch: the catalog in use (ScooterCatalog.current) never changes while
/// the app runs. A failure is silent.
actor ScooterLiveCatalogUpdater {
    static let interval: TimeInterval = 6 * 60 * 60

    enum Outcome: Equatable, Sendable {
        /// Asked less than 6 hours ago, or asking already.
        case notDue
        /// The copy kept is the one served (304).
        case notModified
        /// Served whole, but the same as the copy kept: only its ETag is kept.
        case unchanged
        /// A new copy, kept for the next launch, with the number of brands it adds to this build.
        case saved(brands: Int)
        /// A file that fails the checks, not kept.
        case invalid
        /// No answer, or one with an error; or nowhere to keep it.
        case failed
    }

    static let shared = ScooterLiveCatalogUpdater()

    private let api: any ScooterAPIClient
    private let store: ScooterLiveCatalogStore?
    private let now: @Sendable () -> Date
    private var asking = false

    /// The app's: the website, the copy in Application Support and the clock. Tests give their own.
    init(
        api: any ScooterAPIClient = ScooterAPI(),
        store: ScooterLiveCatalogStore? = .standard,
        now: @escaping @Sendable () -> Date = { Date() }
    ) {
        self.api = api
        self.store = store
        self.now = now
    }

    /// Asks for the file if the last ask was 6 hours ago or more, or is in the future of a clock set back.
    func refreshIfDue() async -> Outcome {
        guard let store, !asking else { return .notDue }
        let time = now()
        if let last = store.lastAttempt(), last <= time, time.timeIntervalSince(last) < Self.interval { return .notDue }
        // Noted before asking: an ask that never ends, or the app closed meanwhile, waits 6 hours as one that fails.
        store.noteAttempt(at: time)
        asking = true
        defer { asking = false }

        let saved = store.read()
        let download: ScooterLiveCatalogDownload
        do {
            guard let served = try await api.liveCatalog(ifNoneMatch: saved?.etag) else { return .notModified }
            download = served
        } catch {
            return .failed
        }
        if download.data == saved?.data {
            try? store.save(download.data, etag: download.etag)
            return .unchanged
        }
        let snapshot: ScooterCatalogSnapshot
        do {
            snapshot = try ScooterLiveCatalog.snapshot(from: download.data)
        } catch {
            return .invalid
        }
        do {
            try store.save(download.data, etag: download.etag)
        } catch {
            return .failed
        }
        return .saved(brands: snapshot.liveProviders.count)
    }

    /// What the use counter counts of it (docs/live-catalog.md, "Use counter"): a copy kept, with the number of brands
    /// it adds, and a file that failed the checks.
    @MainActor
    static func report(_ outcome: Outcome, to analytics: ScooterAnalytics = .shared) {
        switch outcome {
        case let .saved(brands):
            analytics.track("catalog_update", value: brands, result: "saved")
        case .invalid:
            analytics.track("catalog_update", result: "invalid")
        case .notDue, .notModified, .unchanged, .failed:
            break
        }
    }

    /// As the map opens and comes back to the front: aside, never in tests or previews.
    @MainActor
    static func refreshInBackground() {
        guard !ScooterCatalog.runningTests,
              ProcessInfo.processInfo.environment["XCODE_RUNNING_FOR_PREVIEWS"] != "1" else { return }
        Task.detached(priority: .utility) {
            let outcome = await shared.refreshIfDue()
            await report(outcome)
        }
    }
}
