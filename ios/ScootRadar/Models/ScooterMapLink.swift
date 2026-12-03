import Foundation

/// A link to the map on scootradar.com that iOS opened in the app rather than
/// in Safari (universal links: public/.well-known/apple-app-site-association).
/// It reads what the web map reads from a link (src/lib/clientParams.ts): the
/// place to open on, the minimum range, the zones, the vehicles and the parking
/// bays. The appearance and map style in a link are the website's own and are
/// left out, and so is the battery minimum of a link from before the range
/// filter (minBattery): the filters have none.
struct ScooterMapLink: Equatable, Sendable {
    static let hosts: Set<String> = ["scootradar.com", "www.scootradar.com"]
    /// What a link to the map could carry, as on the web: the map at "/" before
    /// the landing page took its place is a link to the map with one of them,
    /// minBattery too, which opens the map as one without it.
    /// Those added since, zones, minRange, vehicles and parking, are read on the map alone.
    static let parameters = ["origin", "minBattery", "theme", "map", "tile"]

    /// The place the map opens on: a city's centre on the site's own links.
    let origin: GeoPoint?
    /// A minimum range in metres, or nil to keep the rider's own.
    let minimumRange: Int?
    /// The operators' zones on or off (`zones=1` or `zones=0`), or nil to keep the rider's own.
    let showsZones: Bool?
    /// Scooters, bikes or both (`vehicles=scooter`, `bike` or `scooter,bike`), or nil to keep the rider's own.
    let vehicleChoice: ScooterVehicleChoice?
    /// The operators' parking bays on or off (`parking=1` or `parking=0`), or nil to keep the rider's own.
    let showsParking: Bool?

    init(
        origin: GeoPoint? = nil,
        minimumRange: Int? = nil,
        showsZones: Bool? = nil,
        vehicleChoice: ScooterVehicleChoice? = nil,
        showsParking: Bool? = nil
    ) {
        self.origin = origin
        self.minimumRange = minimumRange
        self.showsZones = showsZones
        self.vehicleChoice = vehicleChoice
        self.showsParking = showsParking
    }

    /// Nil for anything but a link to the map on the site.
    init?(url: URL) {
        guard let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
              components.scheme?.lowercased() == "https",
              let host = components.host?.lowercased(),
              Self.hosts.contains(host) else { return nil }

        let items = components.queryItems ?? []
        func value(_ name: String) -> String? {
            items.first { $0.name == name }?.value
        }

        switch components.path {
        case "/map", "/map/":
            break
        case "", "/":
            guard Self.parameters.contains(where: { value($0) != nil }) else { return nil }
        default:
            return nil
        }

        self.init(
            origin: value("origin").flatMap(Self.coordinate),
            minimumRange: value("minRange").flatMap(Self.range),
            showsZones: value("zones").flatMap(Self.switchedOn),
            vehicleChoice: value("vehicles").flatMap(Self.vehicles),
            showsParking: value("parking").flatMap(Self.switchedOn)
        )
    }

    /// "47.3769,8.5417" as the web reads it: two finite numbers in range.
    static func coordinate(_ text: String) -> GeoPoint? {
        let parts = text.split(separator: ",", omittingEmptySubsequences: false)
            .map { $0.trimmingCharacters(in: .whitespaces) }
        guard parts.count == 2,
              let latitude = Double(parts[0]), let longitude = Double(parts[1]),
              latitude.isFinite, longitude.isFinite,
              (-90 ... 90).contains(latitude), (-180 ... 180).contains(longitude) else { return nil }
        return GeoPoint(latitude: latitude, longitude: longitude)
    }

    /// Whole metres, 0 or more, as the web writes them; anything else is left out. The map reads them in
    /// whole steps of the unit it shows.
    static func range(_ text: String) -> Int? {
        guard let value = Int(text.trimmingCharacters(in: .whitespaces)), value >= 0 else { return nil }
        return value
    }

    /// "1" on and "0" off, as the web reads zones and parking; anything else is no choice.
    static func switchedOn(_ text: String) -> Bool? {
        switch text {
        case "1": true
        case "0": false
        default: nil
        }
    }

    /// The kinds the web reads (parseVehicleMode in src/lib/vehicleMode.ts): "scooter", "bike" or both, in either
    /// order, separated by a comma ("%2C" too), in any case and with spaces around them; anything else, as an
    /// empty value or a kind it does not know, is no choice. URLSearchParams reads a "+" as a space.
    static func vehicles(_ text: String) -> ScooterVehicleChoice? {
        let kinds = text.replacingOccurrences(of: "+", with: " ")
            .split(separator: ",")
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }
            .filter { !$0.isEmpty }
        guard !kinds.isEmpty, kinds.allSatisfy({ $0 == "scooter" || $0 == "bike" }) else { return nil }
        guard kinds.contains("bike") else { return .scooters }
        return kinds.contains("scooter") ? .both : .bikes
    }
}

extension ScooterCityCatalog {
    /// The city whose centre a link names, a town of bikes alone too. The site writes the centre as
    /// JavaScript prints the number, so a hair's difference is allowed.
    static func city(linkedAt point: GeoPoint) -> ScooterCity? {
        (cities + bikeCities)
            .filter {
                abs($0.center.latitude - point.latitude) < 0.000_5 &&
                    abs($0.center.longitude - point.longitude) < 0.000_5
            }
            .min {
                abs($0.center.latitude - point.latitude) + abs($0.center.longitude - point.longitude) <
                    abs($1.center.latitude - point.latitude) + abs($1.center.longitude - point.longitude)
            }
    }
}
