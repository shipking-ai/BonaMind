import SwiftUI
import Observation

@MainActor
@Observable
final class AppModel {
    var user: UserProfile
    var decks: [Deck]
    var cards: [StudyCard]
    var selectedTab: AppTab = .today
    var studySession: StudySessionModel?
    var notice: FeatureNotice?

    init(workspace: SampleWorkspace = .live()) {
        self.user = workspace.user
        self.decks = workspace.decks
        self.cards = workspace.cards
    }

    // MARK: - Derived state

    var stats: [DeckStats] {
        DeckStatsCalculator.stats(decks: decks, cards: cards)
    }

    var dueCount: Int {
        cards.reduce(0) { $0 + ($1.nextReview <= Date.now ? 1 : 0) }
    }

    var reviewedToday: Int {
        let start = Calendar.current.startOfDay(for: .now)
        return cards.reduce(0) { $0 + (($1.lastReviewed ?? .distantPast) >= start ? 1 : 0) }
    }

    var upNext: [DeckStats] {
        Array(stats.filter { $0.due > 0 }.sorted { $0.due > $1.due }.prefix(5))
    }

    var firstName: String {
        user.name.split(separator: " ").first.map(String.init) ?? "there"
    }

    var greeting: String {
        let hour = Calendar.current.component(.hour, from: .now)
        if hour < 12 { return "Good morning" }
        if hour < 18 { return "Good afternoon" }
        return "Good evening"
    }

    // MARK: - Study

    func startStudy(deckID: String? = nil) {
        let now = Date.now
        let deck: Deck
        let pool: [StudyCard]

        if let deckID, let match = decks.first(where: { $0.id == deckID }) {
            deck = match
            let inDeck = cards.filter { $0.deckId == deckID }
            let due = inDeck.filter { $0.nextReview <= now }
            pool = (due.isEmpty ? inDeck : due).sorted { $0.nextReview < $1.nextReview }
        } else {
            let due = cards.filter { $0.nextReview <= now }
            let source = due.isEmpty ? cards : due
            pool = source.sorted { $0.nextReview < $1.nextReview }
            deck = Deck(id: "quick", title: "Quick Review", description: "", createdAt: now, cardCount: pool.count)
        }

        guard !pool.isEmpty else {
            showFeature("Nothing to study", message: "This deck does not have any cards yet.")
            return
        }

        let session = StudySessionModel(deck: deck, cards: pool)
        session.onRate = { [weak self] card, rating, intervalDays in
            self?.record(cardID: card.id, rating: rating, intervalDays: intervalDays)
        }
        studySession = session
    }

    private func record(cardID: String, rating: Rating, intervalDays: Double) {
        guard let index = cards.firstIndex(where: { $0.id == cardID }) else { return }
        let now = Date.now
        cards[index].lastReviewed = now
        cards[index].nextReview = now.addingTimeInterval(max(intervalDays, 0) * 86_400)
        cards[index].interval = intervalDays
        if rating == .again {
            cards[index].repetition = 0
            cards[index].lapses += 1
        } else {
            cards[index].repetition += 1
        }
    }

    // MARK: - Decks

    func deleteDeck(_ deck: Deck) {
        decks.removeAll { $0.id == deck.id }
        cards.removeAll { $0.deckId == deck.id }
    }

    /// Adds a card created from Linnea's notebook or answer cards.
    @discardableResult
    func addCard(to deckID: String, front: String, back: String) -> Bool {
        guard let index = decks.firstIndex(where: { $0.id == deckID }) else { return false }
        let card = StudyCard(
            id: UUID().uuidString.lowercased(),
            deckId: deckID,
            front: front.trimmingCharacters(in: .whitespacesAndNewlines),
            back: back.trimmingCharacters(in: .whitespacesAndNewlines),
            repetition: 0,
            lapses: 0,
            nextReview: .now,
            lastReviewed: nil,
            interval: nil
        )
        cards.append(card)
        decks[index].cardCount += 1
        return true
    }

    @discardableResult
    func addDeck(title: String, description: String = "") -> Deck {
        let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
        let deck = Deck(
            id: UUID().uuidString.lowercased(),
            title: trimmed,
            description: description.trimmingCharacters(in: .whitespacesAndNewlines),
            createdAt: .now,
            cardCount: 0
        )
        decks.append(deck)
        return deck
    }

    func resetWorkspace() {
        let workspace = SampleWorkspace.live()
        user = workspace.user
        decks = workspace.decks
        cards = workspace.cards
        selectedTab = .today
        studySession = nil
        notice = nil
    }

    // MARK: - Out-of-scope routes

    func showFeature(_ title: String, message: String) {
        notice = FeatureNotice(title: title, message: message)
    }
}
