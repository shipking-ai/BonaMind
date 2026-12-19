import XCTest
@testable import BonaMind

final class LinneaConversationTests: XCTestCase {
    func testSplitIntoCardsSeparatesTheIdeaKeyPointsAndMore() {
        let content = """
        Long-term potentiation is a lasting change at the synapse.

        - NMDA receptors open first
        - Calcium enters the cell
        - AMPA receptors are added

        That is why the next signal lands harder and the memory can last for years.
        """

        let cards = LinneaSampleConversation.splitIntoCards(content)

        XCTAssertEqual(cards.first?.kind, "The idea")
        XCTAssertTrue(cards.contains { $0.kind == "Key points" && $0.body.contains("NMDA") })
        XCTAssertEqual(cards.last?.kind, "More")
    }

    func testSplitIntoCardsHonoursTheMaximum() {
        let paragraphs = (1...14).map { "Paragraph \($0) with enough words to stand on its own in a card." }.joined(separator: "\n\n")
        let cards = LinneaSampleConversation.splitIntoCards(paragraphs, maxCards: 3)

        XCTAssertEqual(cards.count, 3)
        XCTAssertEqual(cards.last?.kind, "More")
    }

    func testPlainTextRemovesMarkdownFormatting() {
        let markdown = """
        Strong stimulation opens **NMDA receptors** and calcium enters.

        - Early LTP lasts hours
        - Late LTP needs new proteins
        """

        let plain = LinneaSampleConversation.plainText(markdown)

        XCTAssertFalse(plain.contains("**"))
        XCTAssertFalse(plain.contains("- "))
        XCTAssertTrue(plain.contains("NMDA receptors"))
        XCTAssertTrue(plain.contains("Early LTP lasts hours"))
    }

    func testLastSentencesKeepsTheEndOfAnAnswer() {
        let text = "First sentence. Second sentence. Third sentence with the point."

        let result = LinneaSampleConversation.lastSentences(text, max: 45)

        XCTAssertTrue(result.hasSuffix("Third sentence with the point."))
        XCTAssertFalse(result.hasPrefix("First"))
    }

    func testQuestionBeforeFindsTheNearestUserMessage() {
        let messages = [
            ChatMessage(role: .assistant, content: "Intro"),
            ChatMessage(role: .user, content: "Why does **LTP** last?"),
            ChatMessage(role: .assistant, content: "Because synapses change."),
            ChatMessage(role: .user, content: "What is calcium doing?"),
            ChatMessage(role: .assistant, content: "It triggers the change."),
        ]

        XCTAssertEqual(
            LinneaSampleConversation.questionBefore(messages, index: 4),
            "What is calcium doing?"
        )
        XCTAssertEqual(
            LinneaSampleConversation.questionBefore(messages, index: 2),
            "Why does LTP last?"
        )
        XCTAssertEqual(LinneaSampleConversation.questionBefore(messages, index: 0), "")
    }

    func testSampleConversationHasQuizAndSavePoint() throws {
        let assistant = try XCTUnwrap(
            LinneaSampleConversation.initialMessages.first { $0.role == .assistant }
        )

        XCTAssertTrue(assistant.hasSaveCard)
        XCTAssertEqual(assistant.quiz?.options.count, 4)
        XCTAssertEqual(assistant.quiz?.correctIndex, 1)
    }

    func testReplyChangesWithThePrompt() {
        let quiz = LinneaSampleConversation.reply(to: "Quiz me on Neuroscience")
        let cards = LinneaSampleConversation.reply(to: "Make flashcards from this")
        let explain = LinneaSampleConversation.reply(to: "Explain LTP")

        XCTAssertNotNil(quiz.quiz)
        XCTAssertTrue(cards.content.contains("NMDA"))
        XCTAssertFalse(explain.content.isEmpty)
        XCTAssertNotNil(explain.content.range(of: "long-term potentiation", options: .caseInsensitive))
    }
}
