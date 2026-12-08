import SwiftUI

/// A deck's detail page: its mastery at a glance and the cards inside, with a
/// single action to start studying.
struct DeckDetailView: View {
    @Bindable var model: AppModel
    let deck: Deck

    private var stats: DeckStats? {
        model.stats.first { $0.deck.id == deck.id }
    }

    private var deckCards: [StudyCard] {
        model.cards
            .filter { $0.deckId == deck.id }
            .sorted { $0.nextReview < $1.nextReview }
    }

    var body: some View {
        BonaScreen {
            hero
                .padding(.horizontal, 16)
                .padding(.top, 6)

            cardsSection
                .padding(.top, 30)
        }
        .navigationTitle(deck.title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    Haptics.tap()
                    model.startStudy(deckID: deck.id)
                } label: {
                    Image(systemName: "play.fill")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(Theme.tint)
                }
                .accessibilityLabel("Study \(deck.title)")
            }
        }
    }

    private var hero: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(spacing: 14) {
                DeckTile(deck: deck, size: 60)
                VStack(alignment: .leading, spacing: 4) {
                    Text(deck.title)
                        .font(.system(size: 22, weight: .bold))
                        .foregroundStyle(Theme.label)
                        .fixedSize(horizontal: false, vertical: true)
                    Text(DeckStatsCalculator.plural(stats?.total ?? deck.cardCount, "card"))
                        .font(.system(size: 15))
                        .foregroundStyle(Theme.secondaryLabel)
                }
                Spacer(minLength: 0)
            }

            HStack(spacing: 0) {
                metric(value: "\(stats?.due ?? 0)", label: "Due", color: Theme.orange)
                metricDivider
                metric(value: "\(stats?.total ?? deck.cardCount)", label: "Cards", color: Theme.label)
                metricDivider
                metric(value: "\(stats?.mastery ?? 0)%", label: "Mastered", color: Theme.green)
            }

            VStack(alignment: .leading, spacing: 6) {
                GeometryReader { proxy in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Theme.fill)
                        Capsule()
                            .fill(
                                LinearGradient(
                                    colors: [Theme.green, Color(hex: 0x8BE04A)],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(width: proxy.size.width * min(1, Double(stats?.mastery ?? 0) / 100))
                    }
                }
                .frame(height: 7)
                Text("Mastery grows as cards come back at longer intervals.")
                    .font(.system(size: 12))
                    .foregroundStyle(Theme.tertiaryLabel)
            }

            Button {
                Haptics.success()
                model.startStudy(deckID: deck.id)
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: "play.fill")
                        .font(.system(size: 16, weight: .semibold))
                    Text(studyTitle)
                }
            }
            .buttonStyle(PrimaryButtonStyle())
        }
        .padding(18)
        .background(Theme.cell, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
    }

    private var studyTitle: String {
        let due = stats?.due ?? 0
        return due > 0 ? "Study \(DeckStatsCalculator.plural(due, "due card"))" : "Review this deck"
    }

    private func metric(value: String, label: String, color: Color) -> some View {
        VStack(spacing: 3) {
            Text(value)
                .font(.system(size: 24, weight: .bold))
                .monospacedDigit()
                .foregroundStyle(color)
            Text(label.uppercased())
                .font(.system(size: 11, weight: .semibold))
                .tracking(0.5)
                .foregroundStyle(Theme.secondaryLabel)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }

    private var metricDivider: some View {
        Rectangle()
            .fill(Theme.separator)
            .frame(width: 0.5, height: 34)
    }

    private var cardsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeading(title: "Cards")
                .padding(.horizontal, 20)

            if deckCards.isEmpty {
                GroupCard {
                    BonaRow(
                        leading: AnyView(IconTile(symbol: "rectangle.stack", color: Theme.tintFill)),
                        title: "No cards yet",
                        subtitle: "Generate cards for this deck in the BonaMind web app."
                    )
                }
                .padding(.horizontal, 16)
            } else {
                GroupCard {
                    ForEach(Array(deckCards.prefix(25).enumerated()), id: \.element.id) { index, card in
                        BonaRow(
                            title: card.front,
                            subtitle: card.back,
                            showsSeparator: index < min(25, deckCards.count) - 1,
                            trailing: {
                                cardTrailing(card)
                            }
                        )
                    }
                }
                .padding(.horizontal, 16)

                if deckCards.count > 25 {
                    Text("Showing 25 of \(deckCards.count) cards")
                        .font(.system(size: 13))
                        .foregroundStyle(Theme.tertiaryLabel)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 10)
                }
            }
        }
    }

    private func cardTrailing(_ card: StudyCard) -> some View {
        let days = max(0, card.nextReview.timeIntervalSinceNow / 86_400)
        let due = card.nextReview <= .now
        return Text(due ? "Due" : StudyScheduler.formatInterval(days: days))
            .font(.system(size: 13, weight: .semibold))
            .monospacedDigit()
            .foregroundStyle(due ? Theme.orange : Theme.tertiaryLabel)
            .padding(.horizontal, 9)
            .frame(height: 24)
            .background(
                (due ? Theme.orange : Color.white).opacity(due ? 0.16 : 0.06),
                in: Capsule()
            )
    }
}

#Preview {
    NavigationStack {
        DeckDetailView(model: AppModel(), deck: SampleWorkspace.live().decks[0])
    }
    .preferredColorScheme(.dark)
}
