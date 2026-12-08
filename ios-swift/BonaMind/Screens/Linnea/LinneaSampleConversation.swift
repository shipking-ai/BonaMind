import SwiftUI

struct LinneaStarter: Identifiable {
    let symbol: String
    let label: String
    let prompt: String
    let detail: String
    let color: Color

    var id: String { label }
}

struct KnowledgeCard: Identifiable, Hashable {
    let id = UUID()
    let kind: String
    let body: String
}

/// The preview conversation and light local replies for Prof. Linnea. There is
/// no network call in this port: the shapes, copy and quiz match the iPhone
/// preview, so the UI can be exercised offline.
enum LinneaSampleConversation {
    static let initialMessages: [ChatMessage] = [
        ChatMessage(
            role: .user,
            content: "Why does long-term potentiation last so long?"
        ),
        ChatMessage(
            role: .assistant,
            content: """
            Because the synapse physically changes. Strong stimulation opens **NMDA receptors**, and the calcium that rushes in tells the neuron to add more **AMPA receptors** to that synapse — so the next signal lands harder.

            - Early LTP lasts hours: existing receptors are moved into place
            - Late LTP lasts days to weeks: new proteins are built

            Think of it as widening a path you walk every day — the more you use it, the easier it gets.
            """,
            hasSaveCard: true,
            quiz: Quiz(
                question: "What lets calcium into the cell during LTP?",
                options: ["AMPA receptors", "NMDA receptors", "Myelin", "GABA"],
                correctIndex: 1
            )
        ),
    ]

    static let starters: [LinneaStarter] = [
        LinneaStarter(
            symbol: "brain.head.profile",
            label: "Quiz me on Neuroscience",
            prompt: "Quiz me on Neuroscience",
            detail: "9 cards due",
            color: Theme.tint
        ),
        LinneaStarter(
            symbol: "lightbulb.fill",
            label: "Explain a concept",
            prompt: "Explain long-term potentiation simply",
            detail: "Deep dive",
            color: Theme.yellow
        ),
        LinneaStarter(
            symbol: "pencil",
            label: "Generate flashcards",
            prompt: "Make flashcards from what we just discussed",
            detail: "Auto-save",
            color: Theme.teal
        ),
    ]

    /// A small, deterministic local reply so sending still feels alive.
    static func reply(to prompt: String) -> ChatMessage {
        let lower = prompt.lowercased()
        if lower.contains("quiz") {
            return ChatMessage(
                role: .assistant,
                content: """
                Let's check what stuck. The hippocampus is the key structure here: it binds the parts of an experience together before the cortex stores them long-term.

                - **Encoding** happens first, in the hippocampus
                - **Consolidation** stabilises the trace, especially during sleep
                - **Retrieval** reactivates the same network

                Answer the question below and I'll adjust what we review next.
                """,
                quiz: Quiz(
                    question: "Which structure binds a new memory together before consolidation?",
                    options: ["Cerebellum", "Hippocampus", "Medulla", "Thalamus"],
                    correctIndex: 1
                )
            )
        }

        if lower.contains("flashcard") {
            return ChatMessage(
                role: .assistant,
                content: """
                I pulled out the parts worth keeping. A good card asks one question, and its answer is short enough to check in a few seconds.

                - **Front:** What does NMDA receptor activation let into the cell?
                - **Back:** Calcium — the trigger for adding AMPA receptors

                Save either card to this deck and it will join today's reviews.
                """
            )
        }

        return ChatMessage(
            role: .assistant,
            content: """
            Here's the short version: **long-term potentiation** is a use-it-or-lose-it change at the synapse.

            Repeated strong signals open **NMDA receptors**, calcium enters, and the cell adds more **AMPA receptors**. That makes the next signal bigger — which is why a memory can last for years.

            The useful distinction is time: early LTP changes existing proteins, while late LTP needs new gene expression and protein synthesis.
            """
        )
    }

    // MARK: - Text helpers

    static func plainText(_ markdown: String) -> String {
        var text = markdown
        text = text.replacingOccurrences(of: "```[\\s\\S]*?```", with: " ", options: .regularExpression)
        text = text.replacingOccurrences(of: "(?m)^\\s*([-*]|\\d+\\.)\\s+", with: "", options: .regularExpression)
        text = text.replacingOccurrences(of: "[*_`#>]+", with: "", options: .regularExpression)
        text = text.replacingOccurrences(of: "\\[(.*?)\\]\\(.*?\\)", with: "$1", options: .regularExpression)
        text = text.replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
        return text.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    static func lastSentences(_ text: String, max: Int) -> String {
        let regex = try? NSRegularExpression(pattern: "[^.!?]+[.!?]*")
        let range = NSRange(text.startIndex..., in: text)
        let sentences = regex?.matches(in: text, range: range).compactMap { match -> String? in
            guard let swiftRange = Range(match.range, in: text) else { return nil }
            return String(text[swiftRange]).trimmingCharacters(in: .whitespacesAndNewlines)
        } ?? [text]

        var result = ""
        for sentence in sentences.reversed() {
            let next = "\(sentence) \(result)".trimmingCharacters(in: .whitespaces)
            if next.count > max, !result.isEmpty { break }
            result = next
        }
        if result.count > max {
            return "…" + String(result.suffix(max))
        }
        return result
    }

    static func lastParagraph(_ markdown: String) -> String {
        let parts = markdown
            .components(separatedBy: .newlines)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
        return parts.last ?? markdown
    }

    static func questionBefore(_ messages: [ChatMessage], index: Int) -> String {
        guard index > 0 else { return "" }
        for position in stride(from: index - 1, through: 0, by: -1) where messages[position].role == .user {
            return plainText(messages[position].content)
        }
        return ""
    }

    // MARK: - Cards

    /// Splits an answer into study-sized cards: the first paragraph is the
    /// idea, lists become "Key points", later paragraphs are "More".
    static func splitIntoCards(_ content: String, maxCards: Int = 5) -> [KnowledgeCard] {
        let blocks = content
            .components(separatedBy: "\n\n")
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }

        var cards: [KnowledgeCard] = []
        var buffer = ""

        func flush() {
            let trimmed = buffer.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return }
            cards.append(KnowledgeCard(kind: cards.isEmpty ? "The idea" : "More", body: trimmed))
            buffer = ""
        }

        for block in blocks {
            let isList = isListBlock(block)
            if !buffer.isEmpty, buffer.count + block.count > 320 || isList || cards.isEmpty {
                flush()
            }
            if isList, !cards.isEmpty {
                cards.append(KnowledgeCard(kind: "Key points", body: block))
                continue
            }
            buffer = buffer.isEmpty ? block : buffer + "\n\n" + block
        }
        flush()

        if cards.count > maxCards {
            let kept = Array(cards.prefix(maxCards - 1))
            let tail = cards.dropFirst(maxCards - 1).map(\.body).joined(separator: "\n\n")
            return kept + [KnowledgeCard(kind: "More", body: tail)]
        }
        return cards
    }

    private static func isListBlock(_ block: String) -> Bool {
        block.components(separatedBy: .newlines).contains { line in
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            if trimmed.hasPrefix("- ") || trimmed.hasPrefix("* ") { return true }
            let parts = trimmed.split(separator: ".", maxSplits: 1)
            return parts.count == 2 && parts[0].allSatisfy(\.isNumber)
        }
    }
}
