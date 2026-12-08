import SwiftUI

/// Study: four large ways into practice, then every deck as a one-tap start.
struct StudyView: View {
    @Bindable var model: AppModel

    private let columns = [
        GridItem(.flexible(), spacing: 12),
        GridItem(.flexible(), spacing: 12),
    ]

    private struct StudyTile: Identifiable {
        let title: String
        let caption: String
        let symbol: String
        let colors: [Color]
        let action: () -> Void

        var id: String { title }
    }

    var body: some View {
        BonaScreen {
            LazyVGrid(columns: columns, spacing: 12) {
                ForEach(tiles) { tile in
                    Button {
                        Haptics.tap()
                        tile.action()
                    } label: {
                        VStack(alignment: .leading, spacing: 0) {
                            Image(systemName: tile.symbol)
                                .font(.system(size: 26, weight: .medium))
                                .symbolRenderingMode(.hierarchical)
                                .foregroundStyle(.white)
                            Spacer(minLength: 18)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(tile.title)
                                    .font(.system(size: 17, weight: .semibold))
                                    .foregroundStyle(.white)
                                Text(tile.caption)
                                    .font(.system(size: 13))
                                    .foregroundStyle(.white.opacity(0.72))
                                    .lineLimit(1)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .frame(minHeight: 132, alignment: .topLeading)
                        .padding(16)
                        .background {
                            LinearGradient(
                                colors: tile.colors,
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                            .overlay(alignment: .topLeading) {
                                Circle()
                                    .fill(.white.opacity(0.16))
                                    .frame(width: 120, height: 120)
                                    .blur(radius: 24)
                                    .offset(x: -24, y: -48)
                            }
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
                        .overlay {
                            RoundedRectangle(cornerRadius: 24, style: .continuous)
                                .strokeBorder(.white.opacity(0.16), lineWidth: 0.5)
                        }
                        .shadow(color: tile.colors.last?.opacity(0.28) ?? .clear, radius: 14, y: 8)
                        .contentShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
                    }
                    .buttonStyle(TileButtonStyle())
                    .accessibilityElement(children: .combine)
                    .accessibilityAddTraits(.isButton)
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 6)

            if !model.stats.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    SectionHeading(title: "Your Decks")
                        .padding(.horizontal, 20)

                    GroupCard {
                        ForEach(Array(model.stats.enumerated()), id: \.element.id) { index, item in
                            BonaRow(
                                leading: AnyView(DeckTile(deck: item.deck)),
                                title: item.deck.title,
                                subtitle: item.subtitle,
                                showsSeparator: index < model.stats.count - 1,
                                separatorInset: 74,
                                action: {
                                    Haptics.tap()
                                    model.startStudy(deckID: item.deck.id)
                                },
                                trailing: {
                                    Image(systemName: "play.fill")
                                        .font(.system(size: 15, weight: .semibold))
                                        .foregroundStyle(Theme.tint)
                                        .frame(width: 30, height: 30)
                                        .background(Theme.tint.opacity(0.12), in: Circle())
                                        .accessibilityHidden(true)
                                }
                            )
                        }
                    }
                    .padding(.horizontal, 16)
                }
                .padding(.top, 30)
            }
        }
        .navigationTitle("Study")
    }

    private var tiles: [StudyTile] {
        let due = model.dueCount
        return [
            StudyTile(
                title: "Flashcards",
                caption: due > 0 ? DeckStatsCalculator.plural(due, "card") + " due" : "Review anytime",
                symbol: "rectangle.on.rectangle",
                colors: [Color(hex: 0x8B5CF6), Color(hex: 0x5B21B6)]
            ) {
                model.startStudy()
            },
            StudyTile(
                title: "Study tools",
                caption: "Quizzes, focus, voice",
                symbol: "brain.head.profile",
                colors: [Color(hex: 0x0EA5E9), Color(hex: 0x1E40AF)]
            ) {
                model.showFeature(
                    "Study tools",
                    message: "Quizzes, focus sessions and voice study live in the wider BonaMind app. This SwiftUI port focuses on the iPhone screens and the study session."
                )
            },
            StudyTile(
                title: "Classes",
                caption: "Assignments & progress",
                symbol: "graduationcap.fill",
                colors: [Color(hex: 0x10B981), Color(hex: 0x047857)]
            ) {
                model.showFeature(
                    "Classes",
                    message: "Classes are managed in the BonaMind web app. This SwiftUI port runs on the sample workspace."
                )
            },
            StudyTile(
                title: "Create",
                caption: "New deck from anything",
                symbol: "sparkles",
                colors: [Color(hex: 0xF472B6), Color(hex: 0xBE185D)]
            ) {
                model.showFeature(
                    "Create a deck",
                    message: "Generating decks from a topic, PDF, video or lecture lives in the BonaMind web app. This SwiftUI port runs on the sample workspace."
                )
            },
        ]
    }
}

private struct TileButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .opacity(configuration.isPressed ? 0.9 : 1)
            .animation(.spring(response: 0.26, dampingFraction: 0.72), value: configuration.isPressed)
    }
}

#Preview {
    NavigationStack {
        StudyView(model: AppModel())
    }
    .preferredColorScheme(.dark)
}
