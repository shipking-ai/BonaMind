import SwiftUI

enum LinneaOrbState {
    case idle
    case listening
    case thinking
    case speaking

    var speed: Double {
        switch self {
        case .idle: return 22
        case .listening: return 9
        case .thinking: return 4.5
        case .speaking: return 7
        }
    }

    var pulses: Bool {
        self == .listening || self == .speaking
    }
}

/// Linnea's presence: a slowly turning ring of violet, cyan and pink around a
/// dark core. It breathes at rest, swirls while thinking, and pulses while it
/// listens or speaks.
struct LinneaOrb: View {
    let state: LinneaOrbState
    var size: CGFloat = 168

    @Environment(\.accessibilityReduceMotion) private var systemReduceMotion
    @AppStorage(Preferences.reduceMotion) private var inAppReduceMotion = false

    private var reduceMotion: Bool {
        systemReduceMotion || inAppReduceMotion
    }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { timeline in
            let time = timeline.date.timeIntervalSinceReferenceDate
            let turn = reduceMotion ? 0 : (time / state.speed).truncatingRemainder(dividingBy: 1) * 360
            let phase = reduceMotion ? 0 : (sin(time * 2.2) + 1) / 2
            let pulse = state.pulses ? phase : 0

            ZStack {
                Circle()
                    .fill(
                        RadialGradient(
                            colors: [Theme.tintFill.opacity(0.45), .clear],
                            center: .center,
                            startRadius: size * 0.18,
                            endRadius: size * 0.62
                        )
                    )
                    .frame(width: size * 1.28, height: size * 1.28)
                    .blur(radius: 24)
                    .opacity(0.7)

                Circle()
                    .stroke(Theme.tint.opacity(0.22), lineWidth: 1)
                    .frame(width: size * (1.08 + pulse * 0.1), height: size * (1.08 + pulse * 0.1))
                    .opacity(state.pulses ? 0.8 - pulse * 0.5 : 0.45)

                Circle()
                    .stroke(Theme.teal.opacity(0.18), lineWidth: 1)
                    .frame(width: size * (1.18 + pulse * 0.16), height: size * (1.18 + pulse * 0.16))
                    .opacity(state.pulses ? 0.6 - pulse * 0.4 : 0.25)

                Circle()
                    .fill(
                        AngularGradient(
                            colors: [
                                Theme.tintFill,
                                Color(hex: 0x22D3EE),
                                Theme.pink,
                                Theme.indigo,
                                Theme.tintFill,
                            ],
                            center: .center
                        )
                    )
                    .frame(width: size, height: size)
                    .rotationEffect(.degrees(turn))
                    .blur(radius: 0.6)
                    .overlay {
                        Circle()
                            .fill(
                                RadialGradient(
                                    colors: [.clear, Color.black.opacity(0.28)],
                                    center: .center,
                                    startRadius: size * 0.2,
                                    endRadius: size * 0.5
                                )
                            )
                    }

                Circle()
                    .fill(Color(hex: 0x0B0B10))
                    .frame(width: size * 0.74, height: size * 0.74)
                    .overlay {
                        Circle()
                            .strokeBorder(.white.opacity(0.12), lineWidth: 0.5)
                    }

                Image("WelcomeMark")
                    .resizable()
                    .scaledToFit()
                    .frame(width: size * 0.54, height: size * 0.54)
                    .clipShape(Circle())
                    .overlay {
                        Circle().strokeBorder(.white.opacity(0.16), lineWidth: 0.5)
                    }

                if state == .thinking {
                    Circle()
                        .fill(.white)
                        .frame(width: 6, height: 6)
                        .offset(y: -size * 0.5)
                        .rotationEffect(.degrees(reduceMotion ? 0 : turn))
                }
            }
            .frame(width: size, height: size)
            .scaleEffect(reduceMotion ? 1 : 1 + pulse * 0.03)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Prof. Linnea, \(accessibilityState)")
    }

    private var accessibilityState: String {
        switch state {
        case .idle: return "ready"
        case .listening: return "listening"
        case .thinking: return "thinking"
        case .speaking: return "speaking"
        }
    }
}

/// The small static avatar used in the chat header.
struct LinneaMiniAvatar: View {
    var size: CGFloat = 28

    var body: some View {
        Circle()
            .fill(
                AngularGradient(
                    colors: [Theme.tintFill, Color(hex: 0x22D3EE), Theme.pink, Theme.tintFill],
                    center: .center
                )
            )
            .frame(width: size, height: size)
            .overlay {
                Circle().fill(Color(hex: 0x0B0B10)).padding(2)
            }
            .overlay {
                Image("WelcomeMark")
                    .resizable()
                    .scaledToFit()
                    .clipShape(Circle())
                    .padding(3.5)
            }
            .overlay {
                Circle().strokeBorder(.white.opacity(0.18), lineWidth: 0.5)
            }
            .accessibilityHidden(true)
    }
}

#Preview {
    ZStack {
        Theme.background.ignoresSafeArea()
        VStack(spacing: 40) {
            LinneaOrb(state: .idle)
            LinneaOrb(state: .thinking, size: 100)
        }
    }
    .preferredColorScheme(.dark)
}
