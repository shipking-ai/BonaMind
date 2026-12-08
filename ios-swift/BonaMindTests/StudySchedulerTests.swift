import XCTest
@testable import BonaMind

final class StudySchedulerTests: XCTestCase {
    func testFormatIntervalUsesTheSameUnitsAsTheWeb() {
        XCTAssertEqual(StudyScheduler.formatInterval(days: 0), "now")
        XCTAssertEqual(StudyScheduler.formatInterval(days: -3), "now")
        XCTAssertEqual(StudyScheduler.formatInterval(days: 10.0 / 1_440), "10m")
        XCTAssertEqual(StudyScheduler.formatInterval(days: 0.5), "720m")
        XCTAssertEqual(StudyScheduler.formatInterval(days: 1), "1d")
        XCTAssertEqual(StudyScheduler.formatInterval(days: 13.4), "13d")
        XCTAssertEqual(StudyScheduler.formatInterval(days: 21), "3w")
        XCTAssertEqual(StudyScheduler.formatInterval(days: 90), "3mo")
        XCTAssertEqual(StudyScheduler.formatInterval(days: 548), "1.5y")
    }

    func testPreviewIntervalsAreOrderedAndIsolatedFromTheRealScheduler() {
        let card = StudyCard(
            id: "card",
            deckId: "deck",
            front: "Front",
            back: "Back",
            repetition: 1,
            lapses: 0,
            nextReview: .now,
            lastReviewed: nil,
            interval: nil
        )

        let intervals = StudyScheduler.previewIntervals(for: card)

        XCTAssertEqual(intervals[.again] ?? 0, 10.0 / 1_440, accuracy: 0.000_001)
        XCTAssertEqual(intervals[.hard] ?? 0, 1.2, accuracy: 0.000_001)
        XCTAssertEqual(intervals[.good] ?? 0, 2.5, accuracy: 0.000_001)
        XCTAssertEqual(intervals[.easy] ?? 0, 4, accuracy: 0.000_001)
        XCTAssertEqual(Set(intervals.keys), Set(Rating.allCases))
    }

    func testBaseIntervalGrowsWithRepetitionButPrefersTheStoredInterval() {
        var card = StudyCard(
            id: "card",
            deckId: "deck",
            front: "Front",
            back: "Back",
            repetition: 3,
            lapses: 0,
            nextReview: .now,
            lastReviewed: nil,
            interval: nil
        )

        XCTAssertEqual(StudyScheduler.baseInterval(for: card), pow(2.4, 2), accuracy: 0.000_001)

        card.interval = 12
        XCTAssertEqual(StudyScheduler.baseInterval(for: card), 12)
    }
}
