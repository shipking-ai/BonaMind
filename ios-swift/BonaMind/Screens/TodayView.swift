import SwiftUI

/// Today: the greeting, the day's activity rings, the next decks to study,
/// and the two ways to make more of the app.
struct TodayView: View {
    @Bindable var model: AppModel
    @AppStorage(Preferences.dailyGoal) private var dailyGoal = Preferences.defaultDailyGoal

    private var goal: Int { max(1, dailyGoal) }

    private var reviewed: Int { model.reviewedToday }
    private var due: Int { model.dueCount }

    private var rings: [ActivityRing] {
        [
            ActivityRing(
                label: "Reviews",
                progress: reviewed + due == 0 ? 1 : Double(reviewed) / Double(reviewed + due),
                color: Theme.ringMove
            ),
            ActivityRing(
                label: "Daily goal",
                progress: Double(reviewed) / Double(goal),
                color: Theme.ringExercise
            ),
            ActivityRing(
                label: "Streak",
                progress: min(1, Double(model.user.streak) / 7),
                color: Theme.ringStand
            ),
        ]
    }

    private var dateLabel: String {
        Date.now.formatted(.dateTime.weekday(.wide).month(.wide).day())
    }

    var body: some View {
        BonaScreen {
            Text(dateLabel.uppercased())
                .font(.system(size: 13, weight: .semibold))
                .tracking(0.4)
                .foregroundStyle(Theme.secondaryLabel)
                .padding(.horizontal, 20)

            if model.decks.isEmpty {
                EmptyStateView(
                    symbol: "sparkles",
                    title: "Start with anything",
                    message: "Turn a topic, PDF, video or lecture into a deck, and BonaMind schedules the reviews for you.",
                    actionTitle: "Create your first deck",
                    actionSymbol: "sparkles"
                ) {
                    showGeneratorNotice()
                }
            } else {
                ringsCard
                    .padding(.horizontal, 16)
                    .padding(.top, 12)

                upNextSection
                    .padding(.top, 30)

                makeAndAskSection
                    .padding(.top, 28)
            }
        }
        .navigationTitle("Today")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    Haptics.tap()
                    model.selectedTab = .settings
                } label: {
                    AvatarView(name: model.user.name, size: 32)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Account and settings")
            }
        }
    }

    // MARK: - Rings

    private var ringsCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("\(model.greeting), \(model.firstName)")
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(Theme.label)

            HStack(alignment: .center, spacing: 18) {
                ActivityRings(rings: rings)
                VStack(alignment: .leading, spacing: 10) {
                    legend(
                        title: "Reviews",
                        value: "\(reviewed)",
                        suffix: "/\(reviewed + due) cards",
                        color: Theme.ringMove
                    )
                    legend(
                        title: "Daily goal",
                        value: "\(min(reviewed, goal))",
                        suffix: "/\(goal)",
                        color: Theme.ringExercise
                    )
                    legend(
                        title: "Streak",
                        value: "\(model.user.streak)",
                        suffix: model.user.streak == 1 ? "day" : "days",
                        color: Theme.ringStand
                    )
                }
            }

            Button {
                Haptics.success()
                model.startStudy()
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: "play.fill")
                        .font(.system(size: 16, weight: .semibold))
                    Text(due > 0 ? "Study \(DeckStatsCalculator.plural(due, "due card"))" : "Review anyway")
                }
            }
            .buttonStyle(PrimaryButtonStyle())
            .padding(.top, 2)
        }
        .padding(18)
        .background(Theme.cell, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
    }

    private func legend(title: String, value: String, suffix: String, color: Color) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(title)
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(color)
            HStack(alignment: .firstTextBaseline, spacing: 1) {
                Text(value)
                    .font(.system(size: 22, weight: .bold))
                    .tracking(0.3)
                    .monospacedDigit()
                    .contentTransition(.numericText())
                Text(suffix)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(Theme.secondaryLabel)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(title), \(value) \(suffix)")
    }

    // MARK: - Sections

    private var upNextSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeading(title: "Up Next", actionTitle: "See All") {
                model.selectedTab = .library
            }
            .padding(.horizontal, 20)

            GroupCard {
                if model.upNext.isEmpty {
                    BonaRow(
                        leading: AnyView(IconTile(symbol: "sparkles", color: Theme.green)),
                        title: "You're all caught up",
                        subtitle: "New reviews appear as cards start to fade."
                    )
                } else {
                    ForEach(Array(model.upNext.enumerated()), id: \.element.id) { index, item in
                        BonaRow(
                            leading: AnyView(DeckTile(deck: item.deck)),
                            title: item.deck.title,
                            subtitle: item.subtitle,
                            chevron: true,
                            showsSeparator: index < model.upNext.count - 1,
                            separatorInset: 74,
                            action: {
                                Haptics.tap()
                                model.startStudy(deckID: item.deck.id)
                            },
                            trailing: {
                                CountBadge(count: item.due)
                            }
                        )
                    }
                }
            }
            .padding(.horizontal, 16)
        }
    }

    private var makeAndAskSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeading(title: "Make & Ask")
                .padding(.horizontal, 20)

            GroupCard {
                BonaRow(
                    leading: AnyView(IconTile(symbol: "wand.and.stars", color: Theme.tintFill)),
                    title: "Create a deck",
                    subtitle: "From a topic, PDF, video or notes",
                    chevron: true,
                    showsSeparator: true,
                    action: {
                        showGeneratorNotice()
                    }
                )
                BonaRow(
                    leading: AnyView(IconTile(symbol: "bubble.left.and.bubble.right.fill", color: Theme.blue)),
                    title: "Ask Prof. Linnea",
                    subtitle: "Your tutor knows what you keep missing",
                    chevron: true,
                    action: {
                        model.selectedTab = .linnea
                    }
                )
            }
            .padding(.horizontal, 16)
        }
    }

    private func showGeneratorNotice() {
        model.showFeature(
            "Create a deck",
            message: "Generating decks from a topic, PDF, video or lecture lives in the BonaMind web app. This SwiftUI port runs on the sample workspace, so the deck builder is not included yet."
        )
    }
}

#Preview {
    NavigationStack {
        TodayView(model: AppModel())
    }
    .preferredColorScheme(.dark)
}
