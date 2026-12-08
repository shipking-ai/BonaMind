import Foundation

/// The same deterministic workspace used by `IOSVisualPreview.tsx`, so every
/// screen in this port has the content the web screenshots show.
struct SampleWorkspace {
    let user: UserProfile
    let decks: [Deck]
    let cards: [StudyCard]

    static func live(now: Date = .now) -> SampleWorkspace {
        let hour: TimeInterval = 3_600
        let day: TimeInterval = 86_400

        let decks: [Deck] = [
            Deck(id: "neuro", title: "Neuroscience Foundations", description: "", createdAt: now, cardCount: 48),
            Deck(id: "spanish", title: "Spanish Conversation", description: "", createdAt: now, cardCount: 120),
            Deck(id: "pharm", title: "Pharmacology: Cardio Drugs", description: "", createdAt: now, cardCount: 36),
            Deck(id: "hist", title: "US History 1865–1945", description: "", createdAt: now, cardCount: 64),
            Deck(id: "sql", title: "SQL Window Functions", description: "", createdAt: now, cardCount: 22),
        ]

        let content: [String: [(String, String)]] = [
            "neuro": [
                (
                    "What is long-term potentiation?",
                    "A lasting strengthening of a synapse after repeated stimulation — a cellular basis of learning and memory."
                ),
                ("Which structure consolidates new declarative memories?", "The hippocampus."),
                (
                    "What does myelin do?",
                    "It insulates axons so action potentials travel faster (saltatory conduction)."
                ),
                ("Name the main inhibitory neurotransmitter in the brain.", "GABA (gamma-aminobutyric acid)."),
            ],
            "spanish": [
                ("How do you say “see you soon”?", "Hasta pronto."),
                ("“¿Qué tal?” means…", "How's it going?"),
            ],
            "pharm": [
                (
                    "Mechanism of ACE inhibitors?",
                    "Block conversion of angiotensin I to II, lowering blood pressure."
                )
            ],
            "sql": [
                (
                    "What does ROW_NUMBER() OVER (PARTITION BY x) do?",
                    "Numbers rows 1, 2, 3… within each group of x."
                )
            ],
        ]

        // deckId, due today, reviewed today, mastered
        let plan: [(String, Int, Int, Int)] = [
            ("neuro", 9, 6, 20),
            ("spanish", 14, 5, 70),
            ("pharm", 4, 3, 8),
            ("hist", 0, 2, 50),
            ("sql", 2, 0, 20),
        ]

        var cards: [StudyCard] = []
        for (deckID, due, reviewed, mastered) in plan {
            guard let deck = decks.first(where: { $0.id == deckID }) else { continue }
            for index in 0..<deck.cardCount {
                let pair = content[deckID].flatMap { entries in
                    entries.indices.contains(index) ? entries[index] : nil
                }
                let isDue = index < due
                let wasReviewedToday = index >= due && index < due + reviewed
                cards.append(
                    StudyCard(
                        id: "\(deckID)-\(index)",
                        deckId: deckID,
                        front: pair?.0 ?? "Card \(index + 1)",
                        back: pair?.1 ?? "Answer",
                        repetition: index < mastered + due ? 3 : 1,
                        lapses: 0,
                        nextReview: isDue ? now.addingTimeInterval(-hour) : now.addingTimeInterval(3 * day),
                        lastReviewed: wasReviewedToday
                            ? now.addingTimeInterval(-hour)
                            : now.addingTimeInterval(-3 * day),
                        interval: nil
                    )
                )
            }
        }

        let user = UserProfile(
            id: "00000000-0000-4000-8000-00000000105a",
            name: "Alex Morgan",
            email: "alex@example.com",
            plan: "Pro",
            streak: 12,
            streakFreezes: 2,
            joinedDate: now.addingTimeInterval(-90 * day)
        )

        return SampleWorkspace(user: user, decks: decks, cards: cards)
    }
}
