import SwiftUI

/// Design tokens for the iPhone app, ported one-for-one from
/// `bonamind-web/src/styles/ios-native.css`. Keeping them in one place means
/// the SwiftUI app and the web preview cannot drift apart.
enum Theme {
    // Canvas
    static let background = Color.black
    static let cell = Color(hex: 0x1C1C1E)
    static let cellPressed = Color(hex: 0x2C2C2E)
    static let fill = Color(red: 118 / 255, green: 118 / 255, blue: 128 / 255).opacity(0.24)
    static let fill2 = Color(red: 118 / 255, green: 118 / 255, blue: 128 / 255).opacity(0.18)
    static let separator = Color(red: 84 / 255, green: 84 / 255, blue: 88 / 255).opacity(0.6)

    // Labels
    static let label = Color.white
    static let secondaryLabel = Color(red: 235 / 255, green: 235 / 255, blue: 245 / 255).opacity(0.6)
    static let tertiaryLabel = Color(red: 235 / 255, green: 235 / 255, blue: 245 / 255).opacity(0.3)

    // Brand and system colours
    static let tint = Color(hex: 0xB69CFF)
    static let tintFill = Color(hex: 0x8B5CF6)
    static let green = Color(hex: 0x30D158)
    static let red = Color(hex: 0xFF453A)
    static let orange = Color(hex: 0xFF9F0A)
    static let yellow = Color(hex: 0xFFD60A)
    static let blue = Color(hex: 0x0A84FF)
    static let teal = Color(hex: 0x64D2FF)
    static let pink = Color(hex: 0xFF375F)
    static let indigo = Color(hex: 0x5E5CE6)
    static let ringMove = Color(hex: 0xFA114F)
    static let ringExercise = Color(hex: 0xA6FF00)
    static let ringStand = Color(hex: 0x00D8FF)
    static let glass = Color(red: 40 / 255, green: 40 / 255, blue: 44 / 255).opacity(0.5)
    static let glassBorder = Color.white.opacity(0.14)

    // Layout
    static let cardRadius: CGFloat = 26
    static let controlRadius: CGFloat = 14
}

extension Color {
    init(hex: UInt32, alpha: Double = 1) {
        let red = Double((hex >> 16) & 0xFF) / 255
        let green = Double((hex >> 8) & 0xFF) / 255
        let blue = Double(hex & 0xFF) / 255
        self.init(.sRGB, red: red, green: green, blue: blue, opacity: alpha)
    }
}

/// The faint violet and cyan wash behind every large title — the one place
/// BonaMind's brand shows through the system chrome.
struct BrandAura: View {
    var height: CGFloat = 420

    var body: some View {
        ZStack(alignment: .top) {
            RadialGradient(
                colors: [Theme.tintFill.opacity(0.28), .clear],
                center: UnitPoint(x: 0.15, y: 0),
                startRadius: 0,
                endRadius: height * 0.9
            )
            RadialGradient(
                colors: [Color(hex: 0x22D3EE).opacity(0.14), .clear],
                center: UnitPoint(x: 0.95, y: 0),
                startRadius: 0,
                endRadius: height * 0.7
            )
        }
        .frame(height: height)
        .frame(maxWidth: .infinity)
        .allowsHitTesting(false)
    }
}

struct ScreenBackground: View {
    var body: some View {
        ZStack(alignment: .top) {
            Theme.background
            BrandAura()
        }
        .ignoresSafeArea()
    }
}

extension View {
    /// The Liquid Glass surface used by the floating tab bar, sheets and
    /// controls: a blur, a dark tint, a hairline highlight and a deep shadow.
    func glass(cornerRadius: CGFloat = Theme.cardRadius) -> some View {
        self
            .background {
                ZStack {
                    RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                        .fill(.ultraThinMaterial)
                    RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                        .fill(Theme.glass)
                }
            }
            .overlay {
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .strokeBorder(
                        LinearGradient(
                            colors: [.white.opacity(0.18), .white.opacity(0.04)],
                            startPoint: .top,
                            endPoint: .bottom
                        ),
                        lineWidth: 0.5
                    )
            }
            .shadow(color: .black.opacity(0.45), radius: 22, y: 12)
    }
}
