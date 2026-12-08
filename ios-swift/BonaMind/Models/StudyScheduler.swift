import Foundation

/// Interval formatting is a direct port of `formatInterval` in
/// `@bonamind/core`, so labels read the same on every platform.
///
/// The interval estimates themselves are a deliberately small, isolated
/// preview scheduler: this screen port ships without the FSRS engine. The
/// real scheduler can replace `previewIntervals` without touching any view.
enum StudyScheduler {
    static func formatInterval(days: Double) -> String {
        guard days.isFinite, days > 0 else { return "now" }
        if days < 1 {
            return "\(max(1, Int((days * 24 * 60).rounded())))m"
        }
        if days < 14 {
            return "\(Int(days.rounded()))d"
        }
        if days < 60 {
            return "\(Int((days / 7).rounded()))w"
        }
        if days < 365 {
            return "\(Int((days / 30).rounded()))mo"
        }
        return String(format: "%.1fy", days / 365)
    }

    static func previewIntervals(for card: StudyCard) -> [Rating: Double] {
        let base = baseInterval(for: card)
        return [
            .again: 10.0 / (24 * 60),
            .hard: max(1, base * 1.2),
            .good: max(1, base * 2.5),
            .easy: max(4, base * 3.5),
        ]
    }

    static func baseInterval(for card: StudyCard) -> Double {
        if let interval = card.interval, interval > 0 {
            return interval
        }
        return max(1, pow(2.4, Double(max(0, card.repetition - 1))))
    }
}
