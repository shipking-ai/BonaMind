import XCTest
@testable import BonaMind

final class DeckStatsTests: XCTestCase {
    private let now = Date(timeIntervalSince1970: 1_800_000_000)

    private func card(
        _ id: String,
        deck: String,
        due: Bool,
        mastered: Bool = false
    ) -> StudyCard {
        StudyCard(
            id: id,
            deckId: deck,
            front: "Front \(id)",
            back: "Back \(id)",
            repetition: mastered ? 4 : 1,
            lapses: 0,
            nextReview: due ? now.addingTimeInterval(-60) : now.addingTimeInterval(86_400),
            lastReviewed: nil,
            interval: nil
        )
    }

    func testStatsCountDueCardsAndMastery() {
        let decks = [
            Deck(id: "a", title: "Neuroscience", description: "", createdAt: now, cardCount: 4),
            Deck(id: "b", title: "Spanish", description: "", createdAt: now, cardCount: 2),
        ]
        let cards = [
            card("1", deck: "a", due: true, mastered: true),
            card("2", deck: "a", due: true),
            card("3", deck: "a", due: false, mastered: true),
            card("4", deck: "b", due: false),
        ]

        let stats = DeckStatsCalculator.stats(decks: decks, cards: cards, now: now)

        XCTAssertEqual(stats.count, 2)
        XCTAssertEqual(stats[0].total, 3)
        XCTAssertEqual(stats[0].due, 2)
        XCTAssertEqual(stats[0].mastery, 67)
        XCTAssertEqual(stats[1].total, 1)
        XCTAssertEqual(stats[1].due, 0)
        XCTAssertEqual(stats[1].mastery, 0)
    }

    func testMissingCardsFallBackToTheDeckCardCount() {
        let deck = Deck(id: "a", title: "Empty", description: "", createdAt: now, cardCount: 12)
        let stats = DeckStatsCalculator.stats(decks: [deck], cards: [], now: now)

        XCTAssertEqual(stats[0].total, 12)
        XCTAssertEqual(stats[0].due, 0)
        XCTAssertEqual(stats[0].mastery, 0)
    }

    func testFilteringSearchesTitlesCaseInsensitively() {
        let stats = [
            DeckStats(deck: Deck(id: "a", title: "Neuroscience", description: "", createdAt: now, cardCount: 3), total: 3, due: 1, mastery: 20),
            DeckStats(deck: Deck(id: "b", title: "Spanish", description: "", createdAt: now, cardCount: 2), total: 2, due: 0, mastery: 100),
        ]

        XCTAssertEqual(DeckStatsCalculator.filtered(stats, query: "NEURO", filter: .all).map(\.id), ["a"])
        XCTAssertEqual(DeckStatsCalculator.filtered(stats, query: "", filter: .due).map(\.id), ["a"])
        XCTAssertEqual(DeckStatsCalculator.filtered(stats, query: "", filter: .mastered).map(\.id), ["b"])
        XCTAssertTrue(DeckStatsCalculator.filtered(stats, query: "chemistry", filter: .all).isEmpty)
    }

    func testPluralization() {
        XCTAssertEqual(DeckStatsCalculator.plural(1, "card"), "1 card")
        XCTAssertEqual(DeckStatsCalculator.plural(0, "card"), "0 cards")
        XCTAssertEqual(DeckStatsCalculator.plural(2, "deck"), "2 decks")
    }
}
