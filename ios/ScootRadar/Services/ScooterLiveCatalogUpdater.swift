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

    /// An ask the website answered, and the build that asked.
    struct Attempt: Equatable, Sendable {
        let date: Date
        let build: String
    }

    /// When the website last answered an ask (a 304, or a file, one that failed the checks included), and from which
    /// build.
    func lastAttempt() -> Attempt? {
        guard let text = (try? Data(contentsOf: attemptFile)).flatMap({ String(data: $0, encoding: .utf8) }) else {
            return nil
        }
        let parts = text.split(separator: " ", maxSplits: 1)
        guard let first = parts.first, let seconds = Double(first) else { return nil }
        return Attempt(date: Date(timeIntervalSince1970: seconds), build: parts.count > 1 ? String(parts[1]) : "")
    }

    func noteAttempt(_ attempt: Attempt) {
        try? makeDirectory()
        try? Data("\(attempt.date.timeIntervalSince1970) \(attempt.build)".utf8).write(to: attemptFile, options: .atomic)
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
/// one that passes the checks for the next launch. A failure is silent, and the next launch asks again; a new build asks
/// at once (as Android's LiveCatalogUpdater). A brand the map meets that the catalog in use lacks doesn't wait for
/// either: the website is asked for it at once (`catalog(naming:)`), and the brand is added to the catalog in use
/// (ScooterCatalog.add), which nothing else changes while the app runs.
actor ScooterLiveCatalogUpdater {
    static let interval: TimeInterval = 6 * 60 * 60
    /// For such a brand the website is asked again this long after its last answer, which didn't have it: the file goes
    /// live with the website, which may be minutes after the brand's first vehicles.
    static let brandInterval: TimeInterval = 10 * 60
    /// And this long after an ask that failed.
    static let brandRetry: TimeInterval = 60

    enum Outcome: Equatable, Sendable {
        /// Asked too short a while ago, or asking already.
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
    private let build: String
    private let now: @Sendable () -> Date
    /// The ask on its way, which those who want its file wait for.
    private var underWay: Task<Outcome, Never>?
    /// When this process last asked, whatever came of it, and whether that ask failed.
    private var askedAt: Date?
    private var askFailed = false
    /// The website's file as this process last read it, the copy kept since this launch installed the one before, while it
    /// has a brand the catalog in use lacks.
    private var fetched: ScooterCatalogSnapshot?

    /// The app's: the website, the copy in Application Support, the build number and the clock. Tests give their own.
    init(
        api: any ScooterAPIClient = ScooterAPI(),
        store: ScooterLiveCatalogStore? = .standard,
        build: String = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "",
        now: @escaping @Sendable () -> Date = { Date() }
    ) {
        self.api = api
        self.store = store
        self.build = build
        self.now = now
    }

    /// Asks for the file unless this process asked less than 6 hours ago, or the website answered this build less than
    /// 6 hours ago. A clock set back before either asks again.
    func refreshIfDue() async -> Outcome {
        guard let store, underWay == nil else { return .notDue }
        let time = now()
        // This process waits 6 hours after any ask, whatever came of it.
        if let askedAt, askedAt <= time, time.timeIntervalSince(askedAt) < Self.interval { return .notDue }
        // Across launches only an answer counts: after a failure the next launch asks again, and a new build at once.
        if let last = store.lastAttempt(), last.build == build, last.date <= time,
           time.timeIntervalSince(last.date) < Self.interval {
            return .notDue
        }
        return await ask(at: time, store: store)
    }

    /// The website's catalog where it has one of the brands `keys`, which the catalog in use lacks, and what came of
    /// asking for it: the file this process has read, or the one on its way, if it has one; or else the website is asked
    /// now, however long ago it answered, but for `brandInterval`.
    func catalog(naming keys: Set<String>) async -> (catalog: ScooterCatalogSnapshot?, outcome: Outcome) {
        if let underWay { _ = await underWay.value }
        if let catalog = fetched(naming: keys) { return (catalog, .notDue) }
        let time = now()
        guard let store, underWay == nil else { return (nil, .notDue) }
        if let askedAt, askedAt <= time,
           time.timeIntervalSince(askedAt) < (askFailed ? Self.brandRetry : Self.brandInterval) {
            return (nil, .notDue)
        }
        let outcome = await ask(at: time, store: store)
        return (fetched(naming: keys), outcome)
    }

    private func fetched(naming keys: Set<String>) -> ScooterCatalogSnapshot? {
        fetched.flatMap { catalog in keys.contains { catalog.details[$0] != nil } ? catalog : nil }
    }

    private func ask(at time: Date, store: ScooterLiveCatalogStore) async -> Outcome {
        askedAt = time
        let task = Task { await fetch(at: time, store: store) }
        underWay = task
        return await task.value
    }

    private func fetch(at time: Date, store: ScooterLiveCatalogStore) async -> Outcome {
        let outcome = await download(at: time, store: store)
        askFailed = outcome == .failed
        underWay = nil
        return outcome
    }

    private func download(at time: Date, store: ScooterLiveCatalogStore) async -> Outcome {
        let answered = ScooterLiveCatalogStore.Attempt(date: time, build: build)

        let saved = store.read()
        let download: ScooterLiveCatalogDownload
        do {
            guard let served = try await api.liveCatalog(ifNoneMatch: saved?.etag) else {
                store.noteAttempt(answered)
                return .notModified
            }
            download = served
        } catch {
            return .failed
        }
        if download.data == saved?.data {
            try? store.save(download.data, etag: download.etag)
            store.noteAttempt(answered)
            return .unchanged
        }
        let snapshot: ScooterCatalogSnapshot
        do {
            snapshot = try ScooterLiveCatalog.snapshot(from: download.data)
        } catch {
            store.noteAttempt(answered)
            return .invalid
        }
        let known = ScooterCatalog.current.details
        fetched = snapshot.liveProviders.contains { known[$0.rawValue] == nil } ? snapshot : nil
        do {
            try store.save(download.data, etag: download.etag)
        } catch {
            return .failed
        }
        store.noteAttempt(answered)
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

    /// Tests and previews never ask the website.
    private static var asksTheWebsite: Bool {
        !ScooterCatalog.runningTests && ProcessInfo.processInfo.environment["XCODE_RUNNING_FOR_PREVIEWS"] != "1"
    }

    /// As the map opens and comes back to the front: aside.
    @MainActor
    static func refreshInBackground() {
        guard asksTheWebsite else { return }
        Task.detached(priority: .utility) {
            let outcome = await shared.refreshIfDue()
            await report(outcome)
        }
    }

    /// As the map meets brands the catalog in use lacks (ScooterMapModel.learnBrands): the website's, where it has one.
    @MainActor
    static func catalog(naming keys: Set<String>) async -> ScooterCatalogSnapshot? {
        guard asksTheWebsite else { return nil }
        let answer = await shared.catalog(naming: keys)
        report(answer.outcome)
        return answer.catalog
    }
}
