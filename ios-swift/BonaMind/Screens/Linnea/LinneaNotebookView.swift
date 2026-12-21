import SwiftUI

/// Notebook: the conversation as BonaMind's paper page. Questions are
/// handwritten in the margin, answers are typeset, and tapped highlight terms
/// become cards.
struct LinneaNotebookView: View {
    let messages: [ChatMessage]
    let isThinking: Bool
    let deckTitle: String
    let starters: [LinneaStarter]
    let savedTerms: Set<String>
    let savedMessages: Set<UUID>
    let onTerm: (String, String) -> Void
    let onSaveMessage: (UUID) -> Void
    let onAnswerQuiz: (UUID, Int) -> Void
    let onSendPrompt: (String) -> Void

    private let ink = Color(hex: 0x24211C)
    private let pencil = Color(hex: 0x2A4B7C)

    private var dateLabel: String {
        Date.now.formatted(.dateTime.month(.wide).day())
    }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                page
            }
            .scrollIndicators(.hidden)
            .onChange(of: messages.count) {
                withAnimation(.easeOut(duration: 0.3)) {
                    proxy.scrollTo("notebook-bottom", anchor: .bottom)
                }
            }
            .onChange(of: isThinking) {
                withAnimation(.easeOut(duration: 0.3)) {
                    proxy.scrollTo("notebook-bottom", anchor: .bottom)
                }
            }
        }
    }

    private var page: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text((deckTitle.isEmpty ? "Notes" : deckTitle).uppercased())
                    .font(.system(size: 10, weight: .semibold))
                    .tracking(1.2)
                    .foregroundStyle(Color(hex: 0x8A8570))
                    .lineLimit(1)
                Spacer()
                Text(dateLabel)
                    .font(.system(size: 11))
                    .foregroundStyle(Color(hex: 0x8A8570))
            }
            .padding(.bottom, 6)
            .overlay(alignment: .bottom) {
                Rectangle()
                    .fill(Color(hex: 0xC9BFA0).opacity(0.5))
                    .frame(height: 0.5)
            }

            if messages.isEmpty {
                emptyPage
            } else {
                ForEach(Array(messages.enumerated()), id: \.element.id) { index, message in
                    if message.role == .user {
                        Text(message.content)
                            .font(.custom("BradleyHandITCTT-Bold", size: 19))
                            .foregroundStyle(pencil)
                            .lineSpacing(5)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.top, 6)
                            .accessibilityLabel("You asked: \(message.content)")
                    } else {
                        answer(message, index: index)
                    }
                }

                if isThinking, messages.last?.role != .assistant {
                    Text("Linnea is writing…")
                        .font(.custom("BradleyHandITCTT-Bold", size: 17))
                        .foregroundStyle(Color(hex: 0x8A8570))
                        .padding(.top, 2)
                }

                if !savedTerms.isEmpty {
                    HStack(spacing: 6) {
                        Image(systemName: "checkmark.circle.fill")
                        Text("\(savedTerms.count) \(savedTerms.count == 1 ? "card" : "cards") made from this page")
                    }
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Theme.green)
                    .padding(.top, 8)
                }
            }

            Color.clear
                .frame(height: 1)
                .id("notebook-bottom")
        }
        .padding(.leading, 52)
        .padding(.trailing, 18)
        .padding(.top, 22)
        .padding(.bottom, 28)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            NotebookPaper()
        }
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color(hex: 0xC9BFA0).opacity(0.4), lineWidth: 0.5)
        }
        .shadow(color: .black.opacity(0.35), radius: 18, y: 10)
        .padding(.horizontal, 10)
        .padding(.top, 4)
        .padding(.bottom, 10)
    }

    private func answer(_ message: ChatMessage, index: Int) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            if message.content.isEmpty {
                if isThinking, index == messages.count - 1 {
                    Text("Linnea is writing…")
                        .font(.custom("BradleyHandITCTT-Bold", size: 17))
                        .foregroundStyle(Color(hex: 0x8A8570))
                }
            } else {
                MarkdownNote(message.content, savedTerms: savedTerms, onTerm: onTerm)

                if message.hasSaveCard, !savedMessages.contains(message.id) {
                    Button {
                        Haptics.tap()
                        onSaveMessage(message.id)
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "plus")
                            Text("Save Linnea's card")
                        }
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(Theme.tintFill)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .background(.white.opacity(0.5), in: Capsule())
                        .overlay {
                            Capsule().strokeBorder(Theme.tintFill.opacity(0.25), lineWidth: 0.5)
                        }
                    }
                    .buttonStyle(.plain)
                }
            }

            if let quiz = message.quiz, !(isThinking && index == messages.count - 1) {
                LinneaQuizView(quiz: quiz, onPaper: true) { choice in
                    onAnswerQuiz(message.id, choice)
                }
            }
        }
        .padding(.top, 4)
    }

    private var emptyPage: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Ask a question in the margin ✎")
                .font(.custom("BradleyHandITCTT-Bold", size: 20))
                .foregroundStyle(pencil)
            Text("Linnea answers on the page. Tap a highlighted term to turn it into a flashcard.")
                .font(.system(size: 14))
                .foregroundStyle(Color(hex: 0x6B6550))
                .lineSpacing(3)

            VStack(spacing: 8) {
                ForEach(starters) { starter in
                    Button {
                        Haptics.tap()
                        onSendPrompt(starter.prompt)
                    } label: {
                        HStack(spacing: 10) {
                            Image(systemName: starter.symbol)
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(starter.color)
                                .frame(width: 22)
                            Text(starter.label)
                                .font(.system(size: 14, weight: .medium))
                                .foregroundStyle(ink)
                            Spacer(minLength: 6)
                            Text(starter.detail)
                                .font(.system(size: 12))
                                .foregroundStyle(Color(hex: 0x8A8570))
                        }
                        .padding(.horizontal, 12)
                        .frame(height: 40)
                        .background(.white.opacity(0.45), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .overlay {
                            RoundedRectangle(cornerRadius: 12, style: .continuous)
                                .strokeBorder(Color(hex: 0xD8D0B4), lineWidth: 0.5)
                        }
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.top, 6)
        }
    }
}

private struct NotebookPaper: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [Color(hex: 0xFBF7EA), Color(hex: 0xF0E9D6)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            RadialGradient(
                colors: [.white.opacity(0.5), .clear],
                center: UnitPoint(x: 0.2, y: 0.05),
                startRadius: 0,
                endRadius: 240
            )
            Canvas { context, size in
                var lines = Path()
                var y: CGFloat = 70
                while y < size.height - 8 {
                    lines.move(to: CGPoint(x: 0, y: y))
                    lines.addLine(to: CGPoint(x: size.width, y: y))
                    y += 32
                }
                context.stroke(lines, with: .color(Color(hex: 0x96875A).opacity(0.22)), lineWidth: 0.8)

                var margin = Path()
                margin.move(to: CGPoint(x: 36, y: 0))
                margin.addLine(to: CGPoint(x: 36, y: size.height))
                context.stroke(margin, with: .color(Color(hex: 0xE2AFA8).opacity(0.65)), lineWidth: 1)
            }
        }
    }
}
