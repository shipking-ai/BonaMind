import SwiftUI

/// Library: search, filter, and the deck actions in a native action sheet.
struct LibraryView: View {
    @Bindable var model: AppModel

    @State private var query = ""
    @State private var filter: DeckFilter = .all
    @State private var selected: DeckStats?
    @State private var deleteTarget: DeckStats?
    @State private var showDeleteAlert = false
    @State private var detailDeck: Deck?

    private var visible: [DeckStats] {
        DeckStatsCalculator.filtered(model.stats, query: query, filter: filter)
    }

    var body: some View {
        BonaScreen {
            SegmentedControl(
                options: DeckFilter.allCases.map { SegmentOption(value: $0, label: $0.title) },
                selection: $filter,
                accessibilityLabel: "Filter decks"
            )
            .padding(.horizontal, 16)
            .padding(.bottom, 20)

            if visible.isEmpty {
                emptyState
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    SectionCaption(text: DeckStatsCalculator.plural(visible.count, "deck"))
                        .padding(.horizontal, 20)
                    GroupCard {
                        ForEach(Array(visible.enumerated()), id: \.element.id) { index, item in
                            BonaRow(
                                leading: AnyView(DeckTile(deck: item.deck)),
                                title: item.deck.title,
                                subtitle: "\(DeckStatsCalculator.plural(item.total, "card")) · \(item.mastery)% mastered",
                                chevron: true,
                                showsSeparator: index < visible.count - 1,
                                separatorInset: 74,
                                action: {
                                    Haptics.tap()
                                    selected = item
                                },
                                trailing: {
                                    if item.due > 0 {
                                        CountBadge(count: item.due)
                                    }
                                }
                            )
                        }
                    }
                    .padding(.horizontal, 16)
                }
            }
        }
        .navigationTitle("Library")
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search")
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    Haptics.tap()
                    showGeneratorNotice()
                } label: {
                    Image(systemName: "plus")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(Theme.tint)
                        .frame(width: 32, height: 32)
                        .background(.ultraThinMaterial, in: Circle())
                        .overlay {
                            Circle().strokeBorder(.white.opacity(0.16), lineWidth: 0.5)
                        }
                }
                .buttonStyle(.plain)
                .accessibilityLabel("New deck")
            }
        }
        .navigationDestination(item: $detailDeck) { deck in
            DeckDetailView(model: model, deck: deck)
        }
        .confirmationDialog(
            selected?.deck.title ?? "Deck",
            isPresented: Binding(
                get: { selected != nil },
                set: { if !$0 { selected = nil } }
            ),
            titleVisibility: .visible,
            presenting: selected
        ) { item in
            Button(item.due > 0 ? "Study \(DeckStatsCalculator.plural(item.due, "due card"))" : "Study now") {
                model.startStudy(deckID: item.deck.id)
            }
            Button("Open Deck") {
                detailDeck = item.deck
            }
            Button("Delete Deck", role: .destructive) {
                Haptics.warning()
                let target = item
                Task {
                    try? await Task.sleep(for: .milliseconds(250))
                    deleteTarget = target
                    showDeleteAlert = true
                }
            }
            Button("Cancel", role: .cancel) {}
        }
        .alert(
            "Delete deck?",
            isPresented: $showDeleteAlert,
            presenting: deleteTarget
        ) { target in
            Button("Delete Deck", role: .destructive) {
                Haptics.success()
                withAnimation(.easeOut(duration: 0.2)) {
                    model.deleteDeck(target.deck)
                }
                deleteTarget = nil
            }
            Button("Cancel", role: .cancel) {
                deleteTarget = nil
            }
        } message: { target in
            Text("Delete “\(target.deck.title)” and its \(DeckStatsCalculator.plural(target.total, "card"))? This can't be undone.")
        }
    }

    private var emptyState: some View {
        EmptyStateView(
            symbol: "books.vertical",
            title: model.decks.isEmpty ? "No decks yet" : "No results",
            message: emptyMessage
        )
    }

    private var emptyMessage: String {
        if model.decks.isEmpty {
            return "Create a deck from anything you want to remember."
        }
        if !query.isEmpty {
            return "Nothing matches “\(query)”."
        }
        return "No decks in this view right now."
    }

    private func showGeneratorNotice() {
        model.showFeature(
            "New deck",
            message: "Deck generation lives in the BonaMind web app. This SwiftUI port runs on the sample workspace, so new decks aren't created here yet."
        )
    }
}

#Preview {
    NavigationStack {
        LibraryView(model: AppModel())
    }
    .preferredColorScheme(.dark)
}
