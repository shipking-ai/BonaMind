import SwiftUI

/// Cards: Linnea's replies arrive as a rail of study cards — the idea, key
/// points, more, then a check-yourself question. Each card can be saved to
/// the deck with one tap.
struct LinneaCardsView: View {
    let messages: [ChatMessage]
    let isThinking: Bool
    let deckID: String
    let starters: [LinneaStarter]
    let onMakeCard: (String, String) -> Bool
    let onAnswerQuiz: (UUID, Int) -> Void
    let onSendPrompt: (String) -> Void

    var body: some View {
        if messages.isEmpty {
            emptyState
        } else {
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 22) {
                        ForEach(Array(messages.enumerated()), id: \.element.id) { index, message in
                            if message.role == .user {
                                question(message.content)
                            } else {
                                AnswerStack(
                                    message: message,
                                    question: LinneaSampleConversation.questionBefore(messages, index: index),
                                    deckID: deckID,
                                    isThinking: isThinking && index == messages.count - 1,
                                    onMakeCard: onMakeCard,
                                    onAnswerQuiz: onAnswerQuiz
                                )
                            }
                        }

                        if isThinking, messages.last?.role == .user {
                            thinkingCard
                        }

                        Color.clear
                            .frame(height: 1)
                            .id("cards-bottom")
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)
                    .padding(.bottom, 16)
                }
                .scrollIndicators(.hidden)
                .onChange(of: messages.count) {
                    withAnimation(.easeOut(duration: 0.3)) {
                        proxy.scrollTo("cards-bottom", anchor: .bottom)
                    }
                }
                .onChange(of: isThinking) {
                    withAnimation(.easeOut(duration: 0.3)) {
                        proxy.scrollTo("cards-bottom", anchor: .bottom)
                    }
                }
            }
        }
    }

    // MARK: - Empty state

    private var emptyState: some View {
        ScrollView {
            VStack(spacing: 0) {
                ZStack {
                    demoCard(rotation: -9, offset: CGSize(width: -28, height: 10))
                        .opacity(0.55)
                    demoCard(rotation: 7, offset: CGSize(width: 28, height: 6))
                        .opacity(0.75)
                    demoCard(rotation: 0, offset: .zero)
                }
                .frame(height: 170)
                .accessibilityHidden(true)

                Text("Answers you can keep")
                    .font(.system(size: 26, weight: .bold))
                    .foregroundStyle(Theme.label)
                    .padding(.top, 14)

                Text("Linnea replies in cards you can swipe through and save to your deck.")
                    .font(.system(size: 15))
                    .foregroundStyle(Theme.secondaryLabel)
                    .multilineTextAlignment(.center)
                    .lineSpacing(3)
                    .padding(.top, 6)
                    .padding(.horizontal, 24)

                VStack(spacing: 8) {
                    ForEach(starters) { starter in
                        Button {
                            Haptics.tap()
                            onSendPrompt(starter.prompt)
                        } label: {
                            HStack(spacing: 12) {
                                Image(systemName: starter.symbol)
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundStyle(starter.color)
                                    .frame(width: 24)
                                Text(starter.label)
                                    .font(.system(size: 15, weight: .medium))
                                    .foregroundStyle(Theme.label)
                                Spacer(minLength: 8)
                                Text(starter.detail)
                                    .font(.system(size: 12))
                                    .foregroundStyle(Theme.tertiaryLabel)
                            }
                            .padding(.horizontal, 14)
                            .frame(height: 44)
                            .background(Theme.fill2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .overlay {
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .strokeBorder(.white.opacity(0.06), lineWidth: 0.5)
                            }
                            .contentShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(starter.label). \(starter.detail)")
                    }
                }
                .padding(.top, 24)
            }
            .padding(.horizontal, 16)
            .padding(.top, 22)
            .padding(.bottom, 16)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
    }

    private func demoCard(rotation: Double, offset: CGSize) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            RoundedRectangle(cornerRadius: 2)
                .fill(Theme.tint.opacity(0.7))
                .frame(width: 54, height: 5)
            RoundedRectangle(cornerRadius: 3)
                .fill(.white.opacity(0.16))
                .frame(width: 160, height: 8)
            RoundedRectangle(cornerRadius: 3)
                .fill(.white.opacity(0.1))
                .frame(width: 120, height: 8)
            Spacer(minLength: 12)
            RoundedRectangle(cornerRadius: 8)
                .fill(Theme.fill)
                .frame(width: 84, height: 24)
        }
        .padding(18)
        .frame(width: 240, height: 140, alignment: .topLeading)
        .background(
            LinearGradient(
                colors: [Color(hex: 0x2A2438), Color(hex: 0x141417)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 22, style: .continuous)
        )
        .overlay {
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .strokeBorder(.white.opacity(0.12), lineWidth: 0.5)
        }
        .rotationEffect(.degrees(rotation))
        .offset(offset)
        .shadow(color: .black.opacity(0.45), radius: 16, y: 10)
    }

    // MARK: - Thread

    private func question(_ text: String) -> some View {
        HStack {
            Spacer(minLength: 36)
            Text(text)
                .font(.system(size: 16, weight: .medium))
                .foregroundStyle(Theme.label)
                .lineSpacing(3)
                .padding(.horizontal, 14)
                .padding(.vertical, 10)
                .background(Theme.tintFill.opacity(0.22), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 18, style: .continuous)
                        .strokeBorder(Theme.tint.opacity(0.18), lineWidth: 0.5)
                }
                .accessibilityLabel("You asked: \(text)")
        }
    }

    private var thinkingCard: some View {
        HStack(spacing: 10) {
            ProgressView()
                .controlSize(.small)
                .tint(Theme.tint)
            Text("Linnea is making cards…")
                .font(.system(size: 14))
                .foregroundStyle(Theme.secondaryLabel)
            Spacer(minLength: 0)
        }
        .padding(16)
        .background(Theme.cell, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .accessibilityLabel("Linnea is making cards")
    }
}

// MARK: - One answer's rail

private struct AnswerStack: View {
    let message: ChatMessage
    let question: String
    let deckID: String
    let isThinking: Bool
    let onMakeCard: (String, String) -> Bool
    let onAnswerQuiz: (UUID, Int) -> Void

    @State private var active: Int? = 0
    @State private var saved: Set<String> = []

    private var cards: [KnowledgeCard] {
        LinneaSampleConversation.splitIntoCards(message.content)
    }

    private var total: Int {
        cards.count + (message.quiz == nil ? 0 : 1)
    }

    var body: some View {
        if message.content.isEmpty {
            HStack(spacing: 10) {
                ProgressView()
                    .controlSize(.small)
                    .tint(Theme.tint)
                Text("Linnea is thinking…")
                    .font(.system(size: 14))
                    .foregroundStyle(Theme.secondaryLabel)
                Spacer(minLength: 0)
            }
            .padding(16)
            .background(Theme.cell, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        } else {
            VStack(alignment: .leading, spacing: 10) {
                GeometryReader { proxy in
                    ScrollView(.horizontal) {
                        LazyHStack(spacing: 12) {
                            ForEach(Array(cards.enumerated()), id: \.offset) { index, card in
                                cardView(
                                    card,
                                    index: index,
                                    width: max(240, proxy.size.width - 56)
                                )
                                .id(index)
                            }

                            if let quiz = message.quiz {
                                quizView(quiz, width: max(240, proxy.size.width - 56))
                                    .id(cards.count)
                            }
                        }
                        .scrollTargetLayout()
                        .padding(.horizontal, 20)
                    }
                    .scrollIndicators(.hidden)
                    .scrollTargetBehavior(.viewAligned)
                    .scrollPosition(id: $active)
                    .scrollClipDisabled()
                }
                .frame(height: 366)
                .padding(.horizontal, -16)

                if total > 1 {
                    HStack(spacing: 6) {
                        ForEach(0..<total, id: \.self) { index in
                            Circle()
                                .fill(index == (active ?? 0) ? Theme.label : Theme.tertiaryLabel)
                                .frame(width: 6, height: 6)
                                .animation(.easeOut(duration: 0.18), value: active)
                        }
                        if (active ?? 0) < total - 1 {
                            Text("swipe for more")
                                .font(.system(size: 11))
                                .foregroundStyle(Theme.tertiaryLabel)
                                .padding(.leading, 4)
                        }
                    }
                    .accessibilityHidden(true)
                }
            }
        }
    }

    // MARK: Knowledge card

    private func cardView(_ card: KnowledgeCard, index: Int, width: CGFloat) -> some View {
        let key = "\(message.id)-\(index)"
        let isSaved = saved.contains(key)

        return VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text(card.kind.uppercased())
                    .font(.system(size: 11, weight: .semibold))
                    .tracking(1.4)
                    .foregroundStyle(Theme.tint)
                Spacer(minLength: 8)
                Text("\(index + 1)/\(total)")
                    .font(.system(size: 11, weight: .medium))
                    .monospacedDigit()
                    .foregroundStyle(Theme.tertiaryLabel)
            }

            Text(LinneaMarkdown.attributed(card.body))
                .font(.system(size: 16))
                .foregroundStyle(Theme.label)
                .lineSpacing(4)
                .minimumScaleFactor(0.85)
                .padding(.top, 12)

            Spacer(minLength: 12)

            Button {
                guard !isSaved else { return }
                let front = question.isEmpty
                    ? String(LinneaSampleConversation.plainText(card.body).prefix(80))
                    : question
                let back = String(LinneaSampleConversation.plainText(card.body).prefix(400))
                if onMakeCard(front, back) {
                    withAnimation(.easeOut(duration: 0.2)) {
                        saved.insert(key)
                    }
                }
            } label: {
                HStack(spacing: 6) {
                    Image(systemName: isSaved ? "checkmark" : "plus")
                        .font(.system(size: 12, weight: .bold))
                    Text(isSaved ? "Saved" : "Save card")
                        .font(.system(size: 14, weight: .semibold))
                }
                .foregroundStyle(isSaved ? Theme.green : Theme.tint)
                .padding(.horizontal, 14)
                .frame(height: 38)
                .background(
                    (isSaved ? Theme.green : Theme.tint).opacity(0.12),
                    in: Capsule()
                )
                .overlay {
                    Capsule().strokeBorder(
                        (isSaved ? Theme.green : Theme.tint).opacity(0.22),
                        lineWidth: 0.5
                    )
                }
                .contentShape(Capsule())
            }
            .buttonStyle(.plain)
            .disabled(isSaved)
            .accessibilityLabel(isSaved ? "Saved to deck" : "Save card to deck")
        }
        .padding(20)
        .frame(width: width, height: 350, alignment: .topLeading)
        .background {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(Color(hex: 0x17171B))
                .overlay(alignment: .topLeading) {
                    LinearGradient(
                        colors: [DeckGradient.colors(for: deckID).first?.opacity(0.32) ?? Theme.tint.opacity(0.2), .clear],
                        startPoint: .topLeading,
                        endPoint: .center
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
                }
        }
        .overlay {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .strokeBorder(.white.opacity(0.12), lineWidth: 0.5)
        }
        .shadow(color: .black.opacity(0.45), radius: 18, y: 12)
        .accessibilityElement(children: .contain)
    }

    // MARK: Quiz card

    private func quizView(_ quiz: Quiz, width: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text("CHECK YOURSELF")
                    .font(.system(size: 11, weight: .semibold))
                    .tracking(1.4)
                    .foregroundStyle(Theme.tint)
                Spacer(minLength: 8)
                Text("\(total)/\(total)")
                    .font(.system(size: 11, weight: .medium))
                    .monospacedDigit()
                    .foregroundStyle(Theme.tertiaryLabel)
            }
            .padding(.bottom, 14)

            LinneaQuizView(quiz: quiz) { choice in
                onAnswerQuiz(message.id, choice)
            }

            Spacer(minLength: 0)
        }
        .padding(20)
        .frame(width: width, height: 350, alignment: .topLeading)
        .background {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(Color(hex: 0x17171B))
                .overlay(alignment: .topTrailing) {
                    LinearGradient(
                        colors: [Theme.teal.opacity(0.22), .clear],
                        startPoint: .topTrailing,
                        endPoint: .center
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
                }
        }
        .overlay {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .strokeBorder(.white.opacity(0.12), lineWidth: 0.5)
        }
        .shadow(color: .black.opacity(0.45), radius: 18, y: 12)
    }
}

#Preview {
    LinneaCardsView(
        messages: LinneaSampleConversation.initialMessages,
        isThinking: false,
        deckID: "neuro",
        starters: LinneaSampleConversation.starters,
        onMakeCard: { _, _ in true },
        onAnswerQuiz: { _, _ in },
        onSendPrompt: { _ in }
    )
    .background(Theme.background)
    .preferredColorScheme(.dark)
}
