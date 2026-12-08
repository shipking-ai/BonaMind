import Foundation

struct DeckStats: Identifiable, Hashable {
    let deck: Deck
    let total: Int
    let due: Int
    let mastery: Int

    var id: String { deck.id }

    var dueLabel: String { DeckStatsCalculator.plural(due, "due card") }
    var totalLabel: String { DeckStatsCalculator.plural(total, "card") }

    var subtitle: String {
        due > 0 ? "\(due) due · \(totalLabel)" : totalLabel
    }
}

enum DeckStatsCalculator {
    static func stats(decks: [Deck], cards: [StudyCard], now: Date = .now) -> [DeckStats] {
        let byDeck = Dictionary(grouping: cards, by: \.deckId)
        return decks.map { deck in
            let list = byDeck[deck.id] ?? []
            let total = list.isEmpty ? deck.cardCount : list.count
            let due = list.reduce(0) { $0 + ($1.nextReview <= now ? 1 : 0) }
            let mastered = list.reduce(0) { $0 + (($1.repetition >= 3 && $1.lapses == 0) ? 1 : 0) }
            let mastery = list.isEmpty
                ? 0
                : Int((Double(mastered) / Double(list.count) * 100).rounded())
            return DeckStats(deck: deck, total: total, due: due, mastery: mastery)
        }
    }

    static func plural(_ count: Int, _ word: String) -> String {
        "\(count) \(word)\(count == 1 ? "" : "s")"
    }

    static func filtered(_ stats: [DeckStats], query: String, filter: DeckFilter) -> [DeckStats] {
        let needle = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return stats.filter { item in
            guard needle.isEmpty || item.deck.title.lowercased().contains(needle) else { return false }
            switch filter {
            case .all:
                return true
            case .due:
                return item.due > 0
            case .mastered:
                return item.mastery >= 80
            }
        }
    }
}
