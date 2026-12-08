import SwiftUI

/// The end-of-session summary: accuracy ring, three stats, and the two ways
/// out — done, or another pass through the deck.
struct StudyCompleteView: View {
    let deck: Deck
    let reviewed: Int
    let correct: Int
    let elapsed: TimeInterval
    let onRestart: () -> Void
    let onDone: () -> Void

    private var accuracy: Double {
        reviewed == 0 ? 0 : Double(correct) / Double(reviewed)
    }

    private var timeLabel: String {
        let total = max(0, Int(elapsed))
        return "\(total / 60):\(String(format: "%02d", total % 60))"
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                Spacer(minLength: 44)

                ActivityRings(
                    rings: [
                        ActivityRing(label: "Accuracy", progress: accuracy, color: Theme.ringExercise)
                    ],
                    size: 160,
                    stroke: 22
                )
                .padding(.bottom, 22)

                Text("Session Complete")
                    .font(.system(size: 34, weight: .bold))
                    .foregroundStyle(Theme.label)
                    .multilineTextAlignment(.center)

                Text(deck.title)
                    .font(.system(size: 17))
                    .foregroundStyle(Theme.secondaryLabel)
                    .multilineTextAlignment(.center)
                    .padding(.top, 4)

                GroupCard {
                    BonaRow(
                        title: "Cards reviewed",
                        value: "\(reviewed)",
                        showsSeparator: true
                    )
                    BonaRow(
                        title: "Accuracy",
                        value: "\(Int((accuracy * 100).rounded()))%",
                        showsSeparator: true
                    )
                    BonaRow(
                        title: "Time",
                        value: timeLabel
                    )
                }
                .padding(.top, 26)

                VStack(spacing: 10) {
                    Button {
                        Haptics.tap()
                        onDone()
                    } label: {
                        Text("Done")
                    }
                    .buttonStyle(PrimaryButtonStyle())

                    Button {
                        Haptics.tap()
                        onRestart()
                    } label: {
                        Text("Study Again")
                    }
                    .buttonStyle(SecondaryButtonStyle())
                }
                .padding(.top, 28)
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 28)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .safeAreaPadding(.top, 16)
    }
}

#Preview {
    StudyCompleteView(
        deck: SampleWorkspace.live().decks[0],
        reviewed: 24,
        correct: 21,
        elapsed: 382,
        onRestart: {},
        onDone: {}
    )
    .background(Theme.background)
    .preferredColorScheme(.dark)
}
