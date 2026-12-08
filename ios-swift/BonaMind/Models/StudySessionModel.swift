import SwiftUI
import Observation

/// The queue, grading and stats for one study session. Views only present
/// this model, mirroring the boundary `StudyModePage` owns in the web app.
@MainActor
@Observable
final class StudySessionModel: Identifiable {
    let id = UUID()
    let deck: Deck
    private(set) var cards: [StudyCard]
    private(set) var index = 0
    var flipped = false
    private(set) var reviewed = 0
    private(set) var correct = 0
    private(set) var finishedAt: Date?
    private(set) var startedAt = Date()
    private(set) var results: [String: Rating] = [:]
    private(set) var intervals: [Rating: Double] = [:]

    /// Called after every grade so the workspace can persist the schedule.
    var onRate: (@MainActor (StudyCard, Rating, Double) -> Void)?

    init(deck: Deck, cards: [StudyCard]) {
        self.deck = deck
        self.cards = cards
        refreshIntervals()
    }

    var current: StudyCard? {
        cards.indices.contains(index) ? cards[index] : nil
    }

    var total: Int { cards.count }

    var isComplete: Bool {
        finishedAt != nil || cards.isEmpty
    }

    var progress: Double {
        Double(index) / Double(max(1, total))
    }

    var accuracy: Double {
        reviewed == 0 ? 0 : Double(correct) / Double(reviewed)
    }

    var elapsed: TimeInterval {
        (finishedAt ?? .now).timeIntervalSince(startedAt)
    }

    var againCount: Int {
        results.values.filter { $0 == .again }.count
    }

    func flip() {
        guard current != nil, !flipped else { return }
        flipped = true
    }

    func rate(_ rating: Rating) {
        guard let card = current else { return }
        let intervalDays = intervals[rating] ?? 0

        results[card.id] = rating
        reviewed += 1
        if rating != .again {
            correct += 1
        }
        onRate?(card, rating, intervalDays)

        flipped = false
        if index + 1 < cards.count {
            index += 1
            refreshIntervals()
        } else {
            finishedAt = .now
        }
    }

    func restart() {
        index = 0
        flipped = false
        reviewed = 0
        correct = 0
        finishedAt = nil
        startedAt = .now
        results = [:]
        refreshIntervals()
    }

    private func refreshIntervals() {
        if let current {
            intervals = StudyScheduler.previewIntervals(for: current)
        } else {
            intervals = [:]
        }
    }
}
