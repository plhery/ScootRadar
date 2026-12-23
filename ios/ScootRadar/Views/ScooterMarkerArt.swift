import MapKit
import UIKit

/// The pictures of the dots. A glow drawn live under several hundred markers
/// makes the map stutter while it moves, so each picture is drawn once, with
/// its ring and its glow, and shared by every marker that looks the same.
@MainActor
enum ScooterDotArt {
    struct Key: Hashable {
        let provider: ScooterProvider?
        let diameter: CGFloat
        let state: ScooterDotState
        let showsInitials: Bool
        /// Dark appearance, and the satellite picture in either appearance.
        let isDark: Bool
        /// A bike's is a rounded square, a scooter's round (docs/bikes-beta.md).
        var isBike = false
    }

    struct ClusterKey: Hashable {
        /// The provider with the most scooters in the cluster lends its colour to the glow.
        let provider: ScooterProvider?
        let diameter: CGFloat
        let isDark: Bool
    }

    /// A scooter where it was last seen, while the server collects it again.
    struct LastSeenKey: Hashable {
        let provider: ScooterProvider?
        let isDark: Bool
        var isBike = false
    }

    /// A bike's square is a little narrower than a scooter's disc is wide, so that the two weigh the same on the
    /// map, and its corners are rounded by this share of its side; a ring around it is rounded by as much more as
    /// it reaches out, so that the two run side by side.
    nonisolated static let bikeSide: CGFloat = 0.9
    nonisolated static let bikeCorner: CGFloat = 0.3

    /// A dot's shape, `reach` out from a dot `diameter` across: round for a scooter, a rounded square for a bike.
    nonisolated static func dotPath(centre: CGPoint, diameter: CGFloat, reach: CGFloat, isBike: Bool) -> CGPath {
        guard isBike else {
            let radius = diameter / 2 + reach
            return CGPath(
                ellipseIn: CGRect(x: centre.x - radius, y: centre.y - radius, width: 2 * radius, height: 2 * radius),
                transform: nil
            )
        }
        let side = diameter * bikeSide
        let half = side / 2 + reach
        let rect = CGRect(x: centre.x - half, y: centre.y - half, width: 2 * half, height: 2 * half)
        return roundedRect(rect, radius: side * bikeCorner + reach)
    }

    /// A rectangle with round corners of `radius`, as the web's border-radius and outline draw them. Not
    /// UIBezierPath's roundedRect: past about a third of the shorter side it rounds the whole rectangle off as a
    /// capsule, which drew a bike's rings as discs around its square and a parking spot's dashed edge as an oval
    /// around its plate.
    nonisolated static func roundedRect(_ rect: CGRect, radius: CGFloat) -> CGPath {
        let radius = min(max(0, radius), rect.width / 2, rect.height / 2)
        return CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
    }

    /// Smaller than the others' dots, which stand out over it, as on the web.
    static let lastSeenDiameter: CGFloat = 10

    private static var dots: [Key: UIImage] = [:]
    private static var clusters: [ClusterKey: UIImage] = [:]
    private static var lastSeenDots: [LastSeenKey: UIImage] = [:]
    private static var lastSeenClusters: [ClusterKey: UIImage] = [:]
    /// Zooming through every scale draws many sizes; they are not all kept.
    private static let maximumDots = 600

    static func image(for key: Key) -> UIImage {
        if let image = dots[key] { return image }
        if dots.count >= maximumDots { dots.removeAll(keepingCapacity: true) }
        let image = draw(key)
        dots[key] = image
        return image
    }

    static func clusterImage(for key: ClusterKey) -> UIImage {
        if let image = clusters[key] { return image }
        let image = draw(key)
        clusters[key] = image
        return image
    }

    static func lastSeenImage(for key: LastSeenKey) -> UIImage {
        if let image = lastSeenDots[key] { return image }
        let image = draw(key)
        lastSeenDots[key] = image
        return image
    }

    static func lastSeenClusterImage(for key: ClusterKey) -> UIImage {
        if let image = lastSeenClusters[key] { return image }
        let image = drawLastSeen(key)
        lastSeenClusters[key] = image
        return image
    }

    private static let raisedDark = UIColor(red: 0.086, green: 0.102, blue: 0.141, alpha: 1)
    private static let shade = (red: CGFloat(0.063), green: CGFloat(0.075), blue: CGFloat(0.102))

    private struct Glow {
        /// The disc that glows, and how far its light is blurred.
        let radius: CGFloat
        let blur: CGFloat
        let alpha: CGFloat

        /// A blurred disc is close to a bell: this is how wide.
        var spread: CGFloat { (blur * blur + radius * radius / 2).squareRoot() }
        var extent: CGFloat { 2.4 * spread }
    }

    private static func glow(for key: Key) -> Glow? {
        let diameter = key.diameter
        let alpha = (key.isDark ? 0.6 : 0.5) * ScooterMapLook.glowShare(key.provider, isDark: key.isDark)
        switch key.state {
        case .plain:
            return key.isDark ? Glow(radius: diameter * 0.8, blur: diameter * 0.75, alpha: alpha) : nil
        case .head:
            let scale = diameter / 14
            return key.isDark ? Glow(radius: diameter / 2 + 6 * scale, blur: 11 * scale, alpha: alpha) : nil
        case .selected:
            let scale = diameter / 16
            return Glow(radius: diameter / 2 + 8 * scale, blur: 13 * scale, alpha: alpha)
        }
    }

    private static func draw(_ key: Key) -> UIImage {
        let color = ScooterMapLook.dotColor(key.provider, isDark: key.isDark)
        let radius = key.diameter / 2
        let glow = glow(for: key)
        let ring = ScooterMapLook.ringReach(for: key.state)
        // Room for the glow, or for the ring and the shadow that falls under it.
        let margin = ceil(max((glow?.extent ?? 0) - radius, ring + (key.state == .plain ? 12 : 16)))
        let side = key.diameter + 2 * margin
        let centre = CGPoint(x: side / 2, y: side / 2)
        let ground = key.isDark ? ScooterMapLook.darkGround : UIColor.white
        let shadow = shadowColor(of: color).cgColor

        return UIGraphicsImageRenderer(size: CGSize(width: side, height: side)).image { renderer in
            let context = renderer.cgContext
            if let glow {
                draw(glow, of: color, at: centre, in: context)
            }

            // A scooter's round, a bike's a rounded square, its rings following its shape.
            func disc(_ radius: CGFloat, _ color: UIColor) {
                context.setFillColor(color.cgColor)
                context.addPath(Self.dotPath(
                    centre: centre, diameter: key.diameter, reach: radius - key.diameter / 2, isBike: key.isBike
                ))
                context.fillPath()
            }
            // In light appearance a short shadow in the dot's own colour falls
            // under its white ring.
            func shadowed(_ offset: CGFloat, _ blur: CGFloat, _ body: () -> Void) {
                guard !key.isDark else { return body() }
                context.saveGState()
                context.setShadow(offset: CGSize(width: 0, height: offset), blur: blur, color: shadow)
                body()
                context.restoreGState()
            }

            switch key.state {
            case .plain:
                shadowed(2, 7) { disc(radius + (key.isDark ? 1.5 : 2), ground) }
            case .head:
                shadowed(3, 10) { disc(radius + 4, color) }
                disc(radius + 2.5, ground)
            case .selected:
                shadowed(3, 10) { disc(radius + 6, ScooterMapLook.selectionRing) }
                disc(radius + 3, ground)
            }
            disc(radius, color)

            if key.showsInitials {
                let initials = key.provider?.shortName ?? "?"
                let text = NSAttributedString(string: initials, attributes: [
                    .font: UIFont.systemFont(ofSize: key.diameter * (initials.count > 1 ? 0.43 : 0.54), weight: .heavy),
                    .foregroundColor: ScooterMapLook.ink(on: key.provider, isDark: key.isDark)
                ])
                let size = text.size()
                text.draw(at: CGPoint(x: centre.x - size.width / 2, y: centre.y - size.height / 2))
            }
        }
    }

    private static func draw(_ key: ClusterKey) -> UIImage {
        let tint = ScooterMapLook.dotColor(key.provider, isDark: key.isDark)
        let radius = key.diameter / 2
        let glow = Glow(radius: radius + 5, blur: 11, alpha: 0.55 * ScooterMapLook.glowShare(key.provider, isDark: key.isDark))
        let margin = ceil(key.isDark ? glow.extent - radius : 16)
        let side = key.diameter + 2 * margin
        let centre = CGPoint(x: side / 2, y: side / 2)
        let disc = CGRect(x: centre.x - radius, y: centre.y - radius, width: key.diameter, height: key.diameter)

        return UIGraphicsImageRenderer(size: CGSize(width: side, height: side)).image { renderer in
            let context = renderer.cgContext
            if key.isDark {
                draw(glow, of: tint, at: centre, in: context)
                context.setFillColor(raisedDark.cgColor)
                context.fillEllipse(in: disc)
                context.setStrokeColor(tint.withAlphaComponent(0.55).cgColor)
            } else {
                context.saveGState()
                context.setShadow(offset: CGSize(width: 0, height: 3), blur: 10, color: shadowColor(of: tint).cgColor)
                context.setFillColor(UIColor.white.cgColor)
                context.fillEllipse(in: disc)
                context.restoreGState()
                context.setStrokeColor(tint.withAlphaComponent(0.7).cgColor)
            }
            context.setLineWidth(1.5)
            context.strokeEllipse(in: disc.insetBy(dx: 0.75, dy: 0.75))
        }
    }

    /// The dot in the provider's colour inside a thin ring, without a glow or a shadow.
    private static func draw(_ key: LastSeenKey) -> UIImage {
        let ring: CGFloat = 1.5
        let side = lastSeenDiameter + 2 * ring
        let ground = key.isDark ? ScooterMapLook.darkGround : UIColor.white
        let centre = CGPoint(x: side / 2, y: side / 2)
        return UIGraphicsImageRenderer(size: CGSize(width: side, height: side)).image { renderer in
            let context = renderer.cgContext
            context.setFillColor(ground.cgColor)
            context.addPath(dotPath(centre: centre, diameter: lastSeenDiameter, reach: ring, isBike: key.isBike))
            context.fillPath()
            context.setFillColor(ScooterMapLook.dotColor(key.provider, isDark: key.isDark).cgColor)
            context.addPath(dotPath(centre: centre, diameter: lastSeenDiameter, reach: 0, isBike: key.isBike))
            context.fillPath()
        }
    }

    /// A group of them: a dashed ring in the colour of the provider with the most
    /// of them, around a disc that lets the map through. The number is a label over it.
    private static func drawLastSeen(_ key: ClusterKey) -> UIImage {
        let tint = ScooterMapLook.dotColor(key.provider, isDark: key.isDark)
        let ground = key.isDark ? ScooterMapLook.darkGround : UIColor.white
        let line: CGFloat = 2
        let disc = CGRect(x: 0, y: 0, width: key.diameter, height: key.diameter)
        let ring = disc.insetBy(dx: line / 2, dy: line / 2)
        // Dashes of 4 pt with gaps of 3, stretched a little so that they go round evenly.
        let circumference = .pi * ring.width
        let period = circumference / (circumference / 7).rounded()

        return UIGraphicsImageRenderer(size: disc.size).image { renderer in
            let context = renderer.cgContext
            context.setFillColor(ground.withAlphaComponent(0.8).cgColor)
            context.fillEllipse(in: disc)
            context.setStrokeColor(tint.cgColor)
            context.setLineWidth(line)
            context.setLineDash(phase: 0, lengths: [period * 4 / 7, period * 3 / 7])
            context.strokeEllipse(in: ring)
        }
    }

    /// The light around a dot: strongest under it and gone at the edge of the picture.
    private static func draw(_ glow: Glow, of color: UIColor, at centre: CGPoint, in context: CGContext) {
        let peak = glow.alpha * (1 - exp(-glow.radius * glow.radius / (2 * glow.blur * glow.blur)))
        let steps = 10
        var colors: [CGColor] = []
        var locations: [CGFloat] = []
        for step in 0 ... steps {
            let position = CGFloat(step) / CGFloat(steps)
            let distance = position * glow.extent
            let fall = exp(-distance * distance / (2 * glow.spread * glow.spread))
            colors.append(color.withAlphaComponent(step == steps ? 0 : peak * fall).cgColor)
            locations.append(position)
        }
        guard let gradient = CGGradient(
            colorsSpace: CGColorSpace(name: CGColorSpace.sRGB),
            colors: colors as CFArray,
            locations: locations
        ) else { return }
        context.drawRadialGradient(
            gradient,
            startCenter: centre,
            startRadius: 0,
            endCenter: centre,
            endRadius: glow.extent,
            options: []
        )
    }

    /// The dot's colour, a little over half, with a dark shade.
    private static func shadowColor(of color: UIColor) -> UIColor {
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0
        guard color.getRed(&red, green: &green, blue: &blue, alpha: &alpha) else {
            return UIColor.black.withAlphaComponent(0.35)
        }
        let own: CGFloat = 0.55
        let dark: CGFloat = 0.45 * 0.35
        let total = own + dark
        return UIColor(
            red: (red * own + shade.red * dark) / total,
            green: (green * own + shade.green * dark) / total,
            blue: (blue * own + shade.blue * dark) / total,
            alpha: total
        )
    }
}

/// The name beside the nearest scooter of a provider: a small dot in the
/// provider's colour, the name and the walking time. The pill of the selected
/// scooter is filled with the provider's colour.
final class ScooterNamePillView: UIView {
    struct Content: Equatable {
        let provider: ScooterProvider?
        let name: String
        /// "1 min"; nil without an origin.
        let time: String?
        let isFilled: Bool
        let isDark: Bool
        /// Larger text draws a larger pill: `ScooterMapLook.textScale(for:)`.
        var textScale: CGFloat = 1
        /// A bike's dot is a small rounded square, as its marker is.
        var isBike = false

        /// Measured once for each name, time and text size: the names are placed again at each frame while the map
        /// moves, where measuring their text took half of that work.
        @MainActor
        var width: CGFloat {
            let key = WidthKey(name: name, time: time, textScale: textScale)
            if let width = Self.widths[key] { return width }
            var width = leading + ScooterNamePillView.dotSize + gap + ceil(textWidth(name, nameFont))
            if let time {
                width += gap + ceil(textWidth(time, timeFont))
            }
            width += trailing
            if Self.widths.count >= 512 { Self.widths.removeAll() }
            Self.widths[key] = width
            return width
        }

        private struct WidthKey: Hashable {
            let name: String
            let time: String?
            let textScale: CGFloat
        }

        @MainActor private static var widths: [WidthKey: CGFloat] = [:]

        var height: CGFloat {
            (ScooterMapLook.pillHeight * textScale).rounded()
        }

        fileprivate var nameFont: UIFont { .systemFont(ofSize: 12 * textScale, weight: .bold) }
        fileprivate var timeFont: UIFont { .systemFont(ofSize: 12 * textScale, weight: .semibold) }

        fileprivate var leading: CGFloat { 8 }
        fileprivate var trailing: CGFloat { 10 }
        fileprivate var gap: CGFloat { 6 }

        private func textWidth(_ text: String, _ font: UIFont) -> CGFloat {
            (text as NSString).size(withAttributes: [.font: font]).width
        }
    }

    fileprivate static let dotSize: CGFloat = 7

    private let material = UIVisualEffectView(effect: nil)
    private let dot = UIView()
    private let nameLabel = UILabel()
    private let timeLabel = UILabel()
    private(set) var content: Content?

    override init(frame: CGRect) {
        super.init(frame: frame)
        configureView()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        configureView()
    }

    private func configureView() {
        isUserInteractionEnabled = false
        // The marker speaks for its pill.
        isAccessibilityElement = false
        layer.cornerCurve = .continuous
        layer.borderWidth = 1
        layer.shadowColor = UIColor.black.cgColor
        layer.shadowRadius = 7
        layer.shadowOffset = CGSize(width: 0, height: 4)

        material.layer.cornerCurve = .continuous
        material.clipsToBounds = true
        addSubview(material)

        dot.layer.cornerRadius = Self.dotSize / 2
        addSubview(dot)

        addSubview(nameLabel)
        addSubview(timeLabel)
    }

    func show(_ content: Content) {
        guard content != self.content else { return }
        self.content = content
        let color = ScooterMapLook.dotColor(content.provider, isDark: content.isDark)
        let ink = ScooterMapLook.ink(on: content.provider, isDark: content.isDark)
        let text = content.isDark
            ? UIColor(red: 0.957, green: 0.961, blue: 0.969, alpha: 1)
            : UIColor(red: 0.063, green: 0.075, blue: 0.102, alpha: 1)
        let quiet = content.isDark
            ? UIColor(red: 0.639, green: 0.659, blue: 0.702, alpha: 1)
            : UIColor(red: 0.4, green: 0.439, blue: 0.502, alpha: 1)

        dot.layer.cornerRadius = content.isBike ? Self.dotSize * 0.3 : Self.dotSize / 2
        nameLabel.font = content.nameFont
        timeLabel.font = content.timeFont
        nameLabel.text = content.name
        timeLabel.text = content.time
        timeLabel.isHidden = content.time == nil
        if content.isFilled {
            material.isHidden = true
            backgroundColor = color
            layer.borderColor = UIColor.clear.cgColor
            dot.backgroundColor = ink
            nameLabel.textColor = ink
            timeLabel.textColor = ink
        } else {
            material.isHidden = false
            material.effect = UIBlurEffect(style: content.isDark ? .systemThinMaterialDark : .systemThinMaterialLight)
            // The material alone lets a bright map through the small text.
            material.contentView.backgroundColor = content.isDark
                ? UIColor(red: 0.063, green: 0.075, blue: 0.102, alpha: 0.62)
                : UIColor.white.withAlphaComponent(0.66)
            backgroundColor = .clear
            layer.borderColor = (content.isDark ? UIColor.white : text).withAlphaComponent(0.1).cgColor
            dot.backgroundColor = color
            nameLabel.textColor = text
            timeLabel.textColor = quiet
        }
        layer.shadowOpacity = content.isDark ? 0.3 : 0.16

        bounds = CGRect(x: 0, y: 0, width: content.width, height: content.height)
        layer.cornerRadius = content.height / 2
        material.layer.cornerRadius = content.height / 2
        setNeedsLayout()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        guard let content else { return }
        material.frame = bounds
        layer.shadowPath = UIBezierPath(roundedRect: bounds, cornerRadius: bounds.height / 2).cgPath
        dot.frame = CGRect(
            x: content.leading,
            y: (bounds.height - Self.dotSize) / 2,
            width: Self.dotSize,
            height: Self.dotSize
        )
        let nameWidth = ceil(nameLabel.intrinsicContentSize.width)
        let nameLeft = dot.frame.maxX + content.gap
        nameLabel.frame = CGRect(x: nameLeft, y: 0, width: nameWidth, height: bounds.height)
        timeLabel.frame = CGRect(
            x: nameLeft + nameWidth + content.gap,
            y: 0,
            width: max(0, bounds.width - content.trailing - nameLeft - nameWidth - content.gap),
            height: bounds.height
        )
    }
}

/// What a faded scooter's tap opens above its dot, in the material of the names: "Ryde · last seen 02:46"
/// and "May have moved since". It answers no touch, so the map under it keeps them.
final class ScooterLastSeenTipView: UIView {
    /// From the map's edges, and between the tip and its dot.
    static let margin: CGFloat = 8
    static let gap: CGFloat = 8
    static let maximumWidth: CGFloat = 260

    private static let padding = UIEdgeInsets(top: 7, left: 11, bottom: 8, right: 11)
    private static let lineGap: CGFloat = 1

    private let material = UIVisualEffectView(effect: nil)
    private let titleLabel = UILabel()
    private let bodyLabel = UILabel()
    private(set) var tip: ScooterLastSeenTip?
    private var drawn: (tip: ScooterLastSeenTip, isDark: Bool, textScale: CGFloat)?

    override init(frame: CGRect) {
        super.init(frame: frame)
        configureView()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        configureView()
    }

    private func configureView() {
        isUserInteractionEnabled = false
        isAccessibilityElement = true
        accessibilityTraits = .staticText
        layer.cornerCurve = .continuous
        layer.borderWidth = 1
        layer.shadowColor = UIColor.black.cgColor
        layer.shadowRadius = 7
        layer.shadowOffset = CGSize(width: 0, height: 4)

        material.layer.cornerCurve = .continuous
        material.clipsToBounds = true
        addSubview(material)

        for label in [titleLabel, bodyLabel] {
            label.numberOfLines = 0
            label.lineBreakMode = .byWordWrapping
            addSubview(label)
        }
    }

    func show(_ tip: ScooterLastSeenTip, isDark: Bool, textScale: CGFloat) {
        if let drawn, drawn.tip == tip, drawn.isDark == isDark, drawn.textScale == textScale { return }
        drawn = (tip, isDark, textScale)
        self.tip = tip
        let text = isDark
            ? UIColor(red: 0.957, green: 0.961, blue: 0.969, alpha: 1)
            : UIColor(red: 0.063, green: 0.075, blue: 0.102, alpha: 1)
        let quiet = isDark
            ? UIColor(red: 0.639, green: 0.659, blue: 0.702, alpha: 1)
            : UIColor(red: 0.4, green: 0.439, blue: 0.502, alpha: 1)

        titleLabel.font = .systemFont(ofSize: 12 * textScale, weight: .bold)
        bodyLabel.font = .systemFont(ofSize: 12 * textScale, weight: .medium)
        titleLabel.text = tip.title
        bodyLabel.text = tip.body
        titleLabel.textColor = text
        bodyLabel.textColor = quiet
        accessibilityLabel = tip.title
        accessibilityValue = tip.body

        material.effect = UIBlurEffect(style: isDark ? .systemThinMaterialDark : .systemThinMaterialLight)
        // The material alone lets a bright map through the small text.
        material.contentView.backgroundColor = isDark
            ? UIColor(red: 0.063, green: 0.075, blue: 0.102, alpha: 0.62)
            : UIColor.white.withAlphaComponent(0.66)
        layer.borderColor = (isDark ? UIColor.white : text).withAlphaComponent(0.1).cgColor
        layer.shadowOpacity = isDark ? 0.3 : 0.16

        let padding = Self.padding
        let room = CGSize(width: Self.maximumWidth - padding.left - padding.right, height: .greatestFiniteMagnitude)
        let title = titleLabel.sizeThatFits(room)
        let body = bodyLabel.sizeThatFits(room)
        let width = ceil(min(room.width, max(title.width, body.width))) + padding.left + padding.right
        let height = ceil(title.height) + Self.lineGap + ceil(body.height) + padding.top + padding.bottom
        bounds = CGRect(x: 0, y: 0, width: width, height: height)
        let radius = min(12 * textScale, height / 2)
        layer.cornerRadius = radius
        material.layer.cornerRadius = radius
        setNeedsLayout()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        material.frame = bounds
        layer.shadowPath = UIBezierPath(roundedRect: bounds, cornerRadius: layer.cornerRadius).cgPath
        let padding = Self.padding
        let width = max(0, bounds.width - padding.left - padding.right)
        let title = ceil(titleLabel.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height)
        titleLabel.frame = CGRect(x: padding.left, y: padding.top, width: width, height: title)
        bodyLabel.frame = CGRect(
            x: padding.left,
            y: titleLabel.frame.maxY + Self.lineGap,
            width: width,
            height: max(0, bounds.height - padding.bottom - titleLabel.frame.maxY - Self.lineGap)
        )
    }
}

/// A bike station's sign (docs/bikes-beta.md, "Stations"; the website's createStationIcon and map.css ".station-*"):
/// the bikes to rent on a rounded plate in its app's colour, a small square for a bike before the count, on a short
/// stem whose round foot stands on the station. Hollow while it has none to rent, grey while closed, its edge dashed
/// for a virtual station (an app's parking spot), and ringed in blue with its name beside it while its card is open.
final class ScooterStationSignView: MKAnnotationView {
    static let reuseIdentifier = "bike-station"
    /// What can be pressed, at the least, as a scooter's marker.
    static let minimumSide: CGFloat = 44
    /// The foot's centre, from the bottom of the marker: the web's anchor, 41 of its 44 px.
    static let footInset: CGFloat = 3
    /// Over the scooters' dots (ScooterMapLook.zPriority, up to 900 for the selected one), under the selected
    /// scooter; the station whose card is open over everything.
    static let signZPriority = MKAnnotationViewZPriority(rawValue: 850)

    /// How a sign is drawn: of the station, whether its card is open, by day or by night.
    struct Look: Equatable {
        let provider: ScooterProvider?
        /// "4", "99+", "–" while closed.
        let count: String
        let state: ScooterBikeStation.SignState
        let isVirtual: Bool
        let isSelected: Bool
        let isDark: Bool
        /// The name beside the sign, with the walk, while its card is open.
        var pill: ScooterNamePillView.Content?

        init(station: ScooterBikeStation, isSelected: Bool, isDark: Bool, pill: ScooterNamePillView.Content? = nil) {
            provider = station.providerInfo
            count = station.signCount
            state = station.signState
            isVirtual = station.isVirtual
            self.isSelected = isSelected
            self.isDark = isDark
            self.pill = isSelected ? pill : nil
        }

        var plateHeight: CGFloat { isSelected ? 30 : 26 }
        var fontSize: CGFloat { isSelected ? 15 : 13 }
        static let plateRadius: CGFloat = 8
        static let minimumPlateWidth: CGFloat = 28
        static let platePadding: CGFloat = 7
        static let bikeSide: CGFloat = 9
        static let bikeGap: CGFloat = 4
        static let stem = CGSize(width: 2, height: 7)
        static let footDiameter: CGFloat = 6

        /// No dock of its own: a dashed edge, but for the one whose card is open, which the blue ring rings.
        var showsDashedOutline: Bool { isVirtual && !isSelected }
        /// A ring of the map's ground round the plate, as round a light, but for a virtual station's dashed edge.
        var showsGroundRing: Bool { isSelected || !isVirtual }
        /// The little bike is hollow while none is there to rent.
        var isHollow: Bool { state == .empty }
        /// Closed: the plate, its stem and its foot at 70%.
        var opacity: Float { state == .closed ? 0.7 : 1 }

        /// What lies under the plate: a drop shadow by day, a glow of the app's colour by night, around a plate in
        /// it; none round a hollow or grey one. Open, a plate in its colour casts its shadow by night as well.
        enum Shadow: Equatable {
            case none
            case drop
            case glow
        }

        var shadow: Shadow {
            guard state == .renting else { return .none }
            if isSelected { return .drop }
            if isDark { return .glow }
            return isVirtual ? .none : .drop
        }

        /// The plate's fill, text and inner ring: the app's colour and its ink with bikes to rent; the ground,
        /// the quiet ink and a ring of the app's colour without; the ground and the quiet ink, grey, closed.
        var appColor: UIColor { ScooterMapLook.dotColor(provider, isDark: isDark) }
        var ground: UIColor { isDark ? ScooterMapLook.darkGround : .white }
        var quietInk: UIColor {
            isDark
                ? UIColor(red: 0.639, green: 0.659, blue: 0.702, alpha: 1)
                : UIColor(red: 0.4, green: 0.439, blue: 0.502, alpha: 1)
        }
        var plateFill: UIColor { state == .renting ? appColor : ground }
        var textColor: UIColor { state == .renting ? ScooterMapLook.ink(on: provider, isDark: isDark) : quietInk }
        var innerRing: UIColor? {
            switch state {
            case .renting: nil
            case .empty: appColor
            case .closed: quietInk
            }
        }
        var stemColor: UIColor { state == .closed ? quietInk : appColor }

        @MainActor
        var font: UIFont { .monospacedDigitSystemFont(ofSize: fontSize, weight: .heavy) }

        @MainActor
        var plateWidth: CGFloat {
            let text = ceil((count as NSString).size(withAttributes: [.font: font]).width)
            return max(Self.minimumPlateWidth, Self.platePadding * 2 + Self.bikeSide + Self.bikeGap + text)
        }

        /// The marker's size: the plate with its rings, at least 44 pt each way.
        @MainActor
        var size: CGSize {
            CGSize(width: max(ScooterStationSignView.minimumSide, plateWidth + 12), height: ScooterStationSignView.minimumSide)
        }
    }

    private(set) var look: Look?
    /// The plate, in the marker: what of it a finger sees and means.
    private(set) var plateFrame: CGRect = .zero
    private let shadowLayer = CALayer()
    private let selectionLayer = CALayer()
    private let groundRingLayer = CALayer()
    private let dashLayer = CAShapeLayer()
    private let plateLayer = CALayer()
    private let bikeLayer = CALayer()
    private let stemLayer = CALayer()
    private let footRingLayer = CALayer()
    private let footLayer = CALayer()
    private let countLabel = UILabel()
    private var pillView: ScooterNamePillView?

    override init(annotation: MKAnnotation?, reuseIdentifier: String?) {
        super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
        configureView()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        configureView()
    }

    private func configureView() {
        backgroundColor = .clear
        canShowCallout = false
        // A station is never gathered with the scooters nor hidden by them.
        clusteringIdentifier = nil
        collisionMode = .rectangle
        displayPriority = .required
        zPriority = Self.signZPriority
        selectedZPriority = .max
        // The rings, the shadow and the name reach beyond the marker.
        layer.masksToBounds = false
        for sublayer in [shadowLayer, selectionLayer, groundRingLayer, dashLayer, plateLayer, footRingLayer, stemLayer, footLayer] {
            layer.addSublayer(sublayer)
        }
        plateLayer.addSublayer(bikeLayer)
        plateLayer.cornerCurve = .continuous
        selectionLayer.cornerCurve = .continuous
        groundRingLayer.cornerCurve = .continuous
        dashLayer.fillColor = UIColor.clear.cgColor
        dashLayer.lineWidth = 2
        dashLayer.lineDashPattern = [5, 3]
        countLabel.textAlignment = .left
        countLabel.isAccessibilityElement = false
        addSubview(countLabel)
        isAccessibilityElement = true
        accessibilityTraits = .button
    }

    override func prepareForReuse() {
        super.prepareForReuse()
        look = nil
        pillView?.removeFromSuperview()
        pillView = nil
        accessibilityLabel = nil
    }

    /// Draws the sign as `look` has it.
    func show(_ look: Look) {
        guard look != self.look else { return }
        self.look = look
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }

        let size = look.size
        bounds = CGRect(origin: .zero, size: size)
        let foot = CGPoint(x: size.width / 2, y: size.height - Self.footInset)
        // The foot's centre stands on the station.
        centerOffset = CGPoint(x: 0, y: size.height / 2 - foot.y)

        let stem = CGRect(
            x: foot.x - Look.stem.width / 2,
            y: foot.y - Look.footDiameter / 2 - Look.stem.height,
            width: Look.stem.width,
            height: Look.stem.height
        )
        let plateWidth = look.plateWidth
        let plate = CGRect(x: (size.width - plateWidth) / 2, y: stem.minY - look.plateHeight, width: plateWidth, height: look.plateHeight)
        plateFrame = plate

        plateLayer.frame = plate
        plateLayer.cornerRadius = Look.plateRadius
        plateLayer.backgroundColor = look.plateFill.cgColor
        plateLayer.borderWidth = look.innerRing == nil ? 0 : 2
        plateLayer.borderColor = look.innerRing?.cgColor
        plateLayer.opacity = look.opacity

        let bike = CGRect(
            x: Look.platePadding,
            y: (plate.height - Look.bikeSide) / 2,
            width: Look.bikeSide,
            height: Look.bikeSide
        )
        bikeLayer.frame = bike
        bikeLayer.cornerRadius = 2.5
        bikeLayer.backgroundColor = look.isHollow ? UIColor.clear.cgColor : look.textColor.withAlphaComponent(0.9).cgColor
        bikeLayer.borderWidth = look.isHollow ? 1.5 : 0
        bikeLayer.borderColor = look.textColor.cgColor

        countLabel.font = look.font
        countLabel.textColor = look.textColor
        countLabel.text = look.count
        countLabel.alpha = CGFloat(look.opacity)
        countLabel.frame = CGRect(
            x: plate.minX + bike.maxX + Look.bikeGap,
            y: plate.minY,
            width: max(0, plate.width - bike.maxX - Look.bikeGap - Look.platePadding + 2),
            height: plate.height
        )

        groundRingLayer.isHidden = !look.showsGroundRing
        let ringReach: CGFloat = look.isSelected ? 3 : 2
        groundRingLayer.frame = plate.insetBy(dx: -ringReach, dy: -ringReach)
        groundRingLayer.cornerRadius = Look.plateRadius + ringReach
        groundRingLayer.backgroundColor = look.ground.cgColor
        groundRingLayer.opacity = look.opacity

        selectionLayer.isHidden = !look.isSelected
        selectionLayer.frame = plate.insetBy(dx: -6, dy: -6)
        selectionLayer.cornerRadius = Look.plateRadius + 6
        selectionLayer.backgroundColor = ScooterMapLook.selectionRing.cgColor

        dashLayer.isHidden = !look.showsDashedOutline
        dashLayer.frame = bounds
        dashLayer.path = ScooterDotArt.roundedRect(plate.insetBy(dx: -3, dy: -3), radius: Look.plateRadius + 3)
        dashLayer.strokeColor = look.appColor.cgColor

        let outer = look.isSelected ? selectionLayer.frame : look.showsGroundRing ? groundRingLayer.frame : plate
        shadowLayer.frame = bounds
        shadowLayer.shadowPath = ScooterDotArt.roundedRect(outer, radius: Look.plateRadius + (outer.width - plate.width) / 2)
        switch look.shadow {
        case .none:
            shadowLayer.shadowOpacity = 0
        case .drop:
            shadowLayer.shadowColor = Self.shade(look.appColor).cgColor
            shadowLayer.shadowOffset = CGSize(width: 0, height: look.isSelected ? 4 : 3)
            shadowLayer.shadowRadius = look.isSelected ? 7 : 4.5
            shadowLayer.shadowOpacity = look.isSelected ? 0.4 : 0.45
        case .glow:
            shadowLayer.shadowColor = look.appColor.cgColor
            shadowLayer.shadowOffset = .zero
            shadowLayer.shadowRadius = 8
            shadowLayer.shadowOpacity = 0.55 * Float(ScooterMapLook.glowShare(look.provider, isDark: look.isDark))
        }

        stemLayer.frame = stem
        stemLayer.backgroundColor = look.stemColor.cgColor
        stemLayer.opacity = look.opacity
        let footFrame = CGRect(
            x: foot.x - Look.footDiameter / 2,
            y: foot.y - Look.footDiameter / 2,
            width: Look.footDiameter,
            height: Look.footDiameter
        )
        footLayer.frame = footFrame
        footLayer.cornerRadius = Look.footDiameter / 2
        footLayer.backgroundColor = look.stemColor.cgColor
        footLayer.opacity = look.opacity
        footRingLayer.frame = footFrame.insetBy(dx: -2, dy: -2)
        footRingLayer.cornerRadius = footRingLayer.frame.width / 2
        footRingLayer.backgroundColor = look.ground.cgColor
        footRingLayer.opacity = look.opacity

        zPriority = look.isSelected ? .max : Self.signZPriority
        showPill(look.pill, beside: plate)
    }

    /// The name and the walk beside the plate, as the selected scooter's.
    private func showPill(_ content: ScooterNamePillView.Content?, beside plate: CGRect) {
        guard let content else {
            pillView?.removeFromSuperview()
            pillView = nil
            return
        }
        let pill = pillView ?? ScooterNamePillView()
        if pillView == nil {
            addSubview(pill)
            pillView = pill
        }
        pill.show(content)
        pill.frame = CGRect(x: plate.maxX + 9, y: plate.midY - content.height / 2, width: content.width, height: content.height)
    }

    /// The name beside the sign, in the marker's own coordinates.
    var pillFrame: CGRect? { pillView?.frame }

    /// The app's colour half mixed into a dark shadow, as the web's shadow is.
    private static func shade(_ color: UIColor) -> UIColor {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        guard color.getRed(&red, green: &green, blue: &blue, alpha: &alpha) else { return color }
        return UIColor(red: (red + 0.063) / 2, green: (green + 0.075) / 2, blue: (blue + 0.102) / 2, alpha: 1)
    }
}
