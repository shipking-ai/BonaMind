import SwiftUI

/// The signed-out welcome screen: the mark, a large title, three feature rows
/// and one prominent button pinned above the home indicator.
struct WelcomeView: View {
    let onContinue: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var appeared = false

    private struct Feature: Identifiable {
        let id = UUID()
        let symbol: String
        let color: Color
        let title: String
        let body: String
    }

    private let features: [Feature] = [
        Feature(
            symbol: "sparkles",
            color: Theme.tint,
            title: "Decks from anything",
            body: "Turn a topic, PDF, video or lecture into cards in seconds."
        ),
        Feature(
            symbol: "brain.head.profile",
            color: Theme.green,
            title: "Reviews at the right moment",
            body: "BonaMind brings each card back just before you would forget it."
        ),
        Feature(
            symbol: "bubble.left.and.bubble.right.fill",
            color: Theme.teal,
            title: "A tutor who knows you",
            body: "Prof. Linnea explains what you keep missing, out loud if you like."
        ),
    ]

    var body: some View {
        ZStack {
            ScreenBackground()
            VStack(spacing: 0) {
                Spacer(minLength: 36)

                Image("WelcomeMark")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 84, height: 84)
                    .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 20, style: .continuous)
                            .strokeBorder(.white.opacity(0.18), lineWidth: 0.5)
                    }
                    .shadow(color: Theme.tintFill.opacity(0.45), radius: 24, y: 12)
                    .scaleEffect(appeared ? 1 : 0.8)
                    .opacity(appeared ? 1 : 0)
                    .animation(.spring(response: 0.55, dampingFraction: 0.72), value: appeared)

                Text("Welcome to\nBonaMind")
                    .font(.system(size: 36, weight: .bold))
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Theme.label)
                    .padding(.top, 24)
                    .opacity(appeared ? 1 : 0)
                    .offset(y: appeared ? 0 : 10)
                    .animation(.easeOut(duration: 0.5).delay(0.1), value: appeared)

                VStack(spacing: 26) {
                    ForEach(Array(features.enumerated()), id: \.element.id) { index, feature in
                        HStack(alignment: .top, spacing: 16) {
                            Image(systemName: feature.symbol)
                                .font(.system(size: 28, weight: .regular))
                                .symbolRenderingMode(.hierarchical)
                                .foregroundStyle(feature.color)
                                .frame(width: 34, height: 34)
                                .accessibilityHidden(true)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(feature.title)
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundStyle(Theme.label)
                                Text(feature.body)
                                    .font(.system(size: 15))
                                    .foregroundStyle(Theme.secondaryLabel)
                                    .lineSpacing(3)
                                    .fixedSize(horizontal: false, vertical: true)
                            }
                            Spacer(minLength: 0)
                        }
                        .opacity(appeared ? 1 : 0)
                        .offset(y: appeared ? 0 : 12)
                        .animation(
                            reduceMotion ? nil : .easeOut(duration: 0.45).delay(0.2 + Double(index) * 0.08),
                            value: appeared
                        )
                    }
                }
                .padding(.top, 40)

                Spacer(minLength: 28)

                VStack(spacing: 10) {
                    Button {
                        Haptics.tap()
                        onContinue()
                    } label: {
                        Text("Get Started")
                    }
                    .buttonStyle(PrimaryButtonStyle())

                    Button {
                        Haptics.tap()
                        onContinue()
                    } label: {
                        Text("I Already Have an Account")
                            .font(.system(size: 17, weight: .semibold))
                            .foregroundStyle(Theme.tint)
                            .frame(maxWidth: .infinity)
                            .frame(height: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
                .opacity(appeared ? 1 : 0)
                .animation(.easeOut(duration: 0.5).delay(0.4), value: appeared)
            }
            .padding(.horizontal, 32)
            .padding(.top, 24)
            .padding(.bottom, 16)
        }
        .onAppear { appeared = true }
    }
}

#Preview {
    WelcomeView {}
        .preferredColorScheme(.dark)
}
