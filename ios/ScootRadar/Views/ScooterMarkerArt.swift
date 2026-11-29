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
        return UIBezierPath(roundedRect: rect, cornerRadius: max(0, side * bikeCorner + reach)).cgPath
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
        var alpha: CGFloat = 0.6

        /// A blurred disc is close to a bell: this is how wide.
        var spread: CGFloat { (blur * blur + radius * radius / 2).squareRoot() }
        var extent: CGFloat { 2.4 * spread }
    }

    private static func glow(for key: Key) -> Glow? {
        let diameter = key.diameter
        switch key.state {
        case .plain:
            return key.isDark ? Glow(radius: diameter * 0.8, blur: diameter * 0.75) : nil
        case .head:
            let scale = diameter / 14
            return key.isDark ? Glow(radius: diameter / 2 + 6 * scale, blur: 11 * scale) : nil
        case .selected:
            let scale = diameter / 16
            return Glow(radius: diameter / 2 + 8 * scale, blur: 13 * scale, alpha: key.isDark ? 0.6 : 0.5)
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
        let glow = Glow(radius: radius + 5, blur: 11, alpha: 0.55)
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

        @MainActor
        var width: CGFloat {
            var width = leading + ScooterNamePillView.dotSize + gap + ceil(textWidth(name, nameFont))
            if let time {
                width += gap + ceil(textWidth(time, timeFont))
            }
            return width + trailing
        }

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
