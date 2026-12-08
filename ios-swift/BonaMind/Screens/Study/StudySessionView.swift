import SwiftUI

/// A full-screen study session. Tap to flip; once the answer is showing,
/// swipe right for Good, left for Again, up for Easy — or use the four grade
/// buttons, each labelled with when the card comes back.
struct StudySessionView: View {
    @Bindable var session: StudySessionModel
    let onClose: () -> Void

    @AppStorage(Preferences.cardStyle) private var cardStyleRaw = CardStyle.paper.rawValue
    @AppStorage(Preferences.textToSpeech) private var readAloud = false
    @AppStorage(Preferences.voice) private var voice = "automatic"

    @Environment(\.accessibilityReduceMotion) private var systemReduceMotion
    @AppStorage(Preferences.reduceMotion) private var inAppReduceMotion = false
    @State private var angle: Double = 0
    @State private var showingBack = false
    @State private var drag: CGSize = .zero
    @State private var voiceMode = false

    private var reduceMotion: Bool {
        systemReduceMotion || inAppReduceMotion
    }

    private var cardStyle: CardStyle {
        CardStyle(rawValue: cardStyleRaw) ?? .paper
    }

    var body: some View {
        ZStack(alignment: .top) {
            Theme.background.ignoresSafeArea()
            DeckGlow(deckId: session.deck.id)

            if session.isComplete {
                StudyCompleteView(
                    deck: session.deck,
                    reviewed: session.reviewed,
                    correct: session.correct,
                    elapsed: session.elapsed,
                    onRestart: {
                        withAnimation(.easeInOut(duration: 0.3)) {
                            session.restart()
                            resetFlip()
                        }
                        announceCard()
                    },
                    onDone: onClose
                )
                .transition(.opacity)
            } else {
                study
                    .transition(.opacity)
            }
        }
        .interactiveDismissDisabled()
        .animation(.easeInOut(duration: 0.3), value: session.isComplete)
        .onAppear { announceCard() }
        .onChange(of: session.index) {
            resetFlip()
            announceCard()
        }
        .onChange(of: session.flipped) { _, flipped in
            updateFlip(flipped)
            if flipped { announceAnswer() }
        }
        .onChange(of: session.isComplete) { _, complete in
            if complete { Haptics.success() }
        }
        .onDisappear { SpeechService.shared.stop() }
    }

    // MARK: - Layout

    private var study: some View {
        VStack(spacing: 0) {
            header
            progress
            stage
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .padding(.top, 6)
            footer
        }
        .padding(.bottom, 6)
    }

    private var header: some View {
        HStack(spacing: 12) {
            circleButton(symbol: "xmark", label: "End session") {
                SpeechService.shared.stop()
                onClose()
            }

            VStack(spacing: 2) {
                Text(session.deck.title)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(Theme.label)
                    .lineLimit(1)
                Text("\(session.index + 1) of \(session.total)")
                    .font(.system(size: 13))
                    .monospacedDigit()
                    .foregroundStyle(Theme.secondaryLabel)
            }
            .frame(maxWidth: .infinity)

            circleButton(
                symbol: voiceMode ? "mic.fill" : "mic",
                label: voiceMode ? "Turn off voice study" : "Voice study",
                active: voiceMode
            ) {
                voiceMode.toggle()
                if voiceMode {
                    announceCard()
                } else {
                    SpeechService.shared.stop()
                }
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 6)
        .padding(.bottom, 12)
    }

    private var progress: some View {
        GeometryReader { proxy in
            ZStack(alignment: .leading) {
                Capsule().fill(Theme.fill2)
                Capsule()
                    .fill(DeckGradient.gradient(for: session.deck.id))
                    .frame(width: proxy.size.width * min(1, session.progress))
                    .animation(.spring(response: 0.5, dampingFraction: 0.85), value: session.progress)
            }
        }
        .frame(height: 3)
        .padding(.horizontal, 16)
        .accessibilityHidden(true)
    }

    private var stage: some View {
        GeometryReader { proxy in
            ZStack {
                if let card = session.current {
                    cardSurface(card)
                        .id(card.id)
                        .padding(.horizontal, 20)
                        .padding(.vertical, 10)
                        .frame(
                            width: proxy.size.width,
                            height: min(540, max(260, proxy.size.height - 8))
                        )
                        .transition(
                            .asymmetric(
                                insertion: .scale(scale: 0.94).combined(with: .opacity),
                                removal: .scale(scale: 0.9).combined(with: .opacity)
                            )
                        )
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .animation(.spring(response: 0.42, dampingFraction: 0.85), value: session.index)
        }
    }

    private var footer: some View {
        VStack(spacing: 0) {
            if session.flipped {
                HStack(spacing: 8) {
                    ForEach(Rating.allCases) { rating in
                        gradeButton(rating)
                    }
                }
                .padding(.horizontal, 16)
                .transition(.opacity.combined(with: .offset(y: 14)))

                Text("Swipe right if you knew it, left if you didn't")
                    .font(.system(size: 13))
                    .foregroundStyle(Theme.tertiaryLabel)
                    .padding(.top, 10)
            } else {
                Text("Tap the card to see the answer")
                    .font(.system(size: 13))
                    .foregroundStyle(Theme.tertiaryLabel)
                    .padding(.top, 18)
                    .transition(.opacity)
            }
        }
        .frame(height: 96, alignment: .top)
        .animation(.spring(response: 0.38, dampingFraction: 0.86), value: session.flipped)
    }

    // MARK: - Card

    private func cardSurface(_ card: StudyCard) -> some View {
        ZStack {
            Group {
                if showingBack {
                    StudyCardFace(
                        side: .back,
                        style: cardStyle,
                        card: card,
                        deckTitle: session.deck.title,
                        deckId: session.deck.id
                    )
                } else {
                    StudyCardFace(
                        side: .front,
                        style: cardStyle,
                        card: card,
                        deckTitle: session.deck.title,
                        deckId: session.deck.id
                    )
                }
            }
            .rotation3DEffect(
                .degrees(angle),
                axis: (x: 0, y: 1, z: 0),
                perspective: 0.55
            )

            if session.flipped {
                swipeStamps
            }
        }
        .rotationEffect(.degrees(Double(drag.width) / 22))
        .offset(drag)
        .contentShape(Rectangle())
        .onTapGesture {
            guard !session.flipped else { return }
            Haptics.tap()
            session.flip()
        }
        .gesture(
            DragGesture(minimumDistance: 12)
                .onChanged { value in
                    guard session.flipped, !reduceMotion else { return }
                    drag = value.translation
                }
                .onEnded { value in
                    guard session.flipped else {
                        drag = .zero
                        return
                    }
                    let dx = value.translation.width
                    let dy = value.translation.height
                    let rating: Rating?
                    if dy < -110, abs(dy) > abs(dx) {
                        rating = .easy
                    } else if dx > 110 {
                        rating = .good
                    } else if dx < -110 {
                        rating = .again
                    } else {
                        rating = nil
                    }
                    withAnimation(.spring(response: 0.32, dampingFraction: 0.8)) {
                        drag = .zero
                    }
                    if let rating { grade(rating) }
                }
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(
            session.flipped
                ? "Answer. \(card.front). \(card.back)"
                : "Question. \(card.front)"
        )
        .accessibilityHint(session.flipped ? "Swipe or use a grade button" : "Double tap to show the answer")
        .accessibilityAddTraits(.isButton)
    }

    private var swipeStamps: some View {
        ZStack {
            stamp("Again", color: Theme.red, rotation: -8)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .padding(20)
                .opacity(clamp(-drag.width / 110))
            stamp("Good", color: Theme.green, rotation: 8)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                .padding(20)
                .opacity(clamp(drag.width / 110))
            stamp("Easy", color: Theme.blue, rotation: 0)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .padding(.top, 22)
                .opacity(clamp(-drag.height / 110))
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func stamp(_ text: String, color: Color, rotation: Double) -> some View {
        Text(text.uppercased())
            .font(.system(size: 20, weight: .heavy))
            .tracking(1)
            .foregroundStyle(color)
            .padding(.horizontal, 14)
            .padding(.vertical, 6)
            .overlay {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .strokeBorder(color, lineWidth: 3)
            }
            .rotationEffect(.degrees(rotation))
    }

    private func clamp(_ value: Double) -> Double {
        min(1, max(0, value))
    }

    // MARK: - Grades

    private func gradeButton(_ rating: Rating) -> some View {
        let color: Color = switch rating {
        case .again: Theme.red
        case .hard: Theme.orange
        case .good: Theme.green
        case .easy: Theme.blue
        }

        return Button {
            grade(rating)
        } label: {
            VStack(spacing: 2) {
                Text(rating.title)
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(color)
                if let interval = session.intervals[rating] {
                    Text(StudyScheduler.formatInterval(days: interval))
                        .font(.system(size: 13))
                        .monospacedDigit()
                        .foregroundStyle(Theme.secondaryLabel)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 62)
            .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(color.opacity(0.22), lineWidth: 0.5)
            }
            .contentShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        }
        .buttonStyle(GradeButtonStyle())
        .accessibilityLabel(
            "\(rating.title), \(StudyScheduler.formatInterval(days: session.intervals[rating] ?? 0))"
        )
    }

    private func grade(_ rating: Rating) {
        switch rating {
        case .again: Haptics.warning()
        case .hard: Haptics.tap(.medium)
        case .good: Haptics.success()
        case .easy: Haptics.success()
        }
        withAnimation(.spring(response: 0.36, dampingFraction: 0.85)) {
            session.rate(rating)
            drag = .zero
        }
    }

    // MARK: - Flip

    private func updateFlip(_ flipped: Bool) {
        guard flipped else {
            resetFlip()
            return
        }
        guard !reduceMotion else {
            showingBack = true
            angle = 0
            return
        }
        let cardID = session.current?.id
        withAnimation(.easeIn(duration: 0.15)) {
            angle = 90
        }
        Task {
            try? await Task.sleep(for: .milliseconds(150))
            guard session.current?.id == cardID else { return }
            showingBack = true
            angle = -90
            withAnimation(.spring(response: 0.44, dampingFraction: 0.82)) {
                angle = 0
            }
        }
    }

    private func resetFlip() {
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            showingBack = false
            angle = 0
            drag = .zero
        }
    }

    // MARK: - Chrome

    private func circleButton(
        symbol: String,
        label: String,
        active: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        Button {
            Haptics.tap()
            action()
        } label: {
            Image(systemName: symbol)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(active ? Theme.tint : Theme.label)
                .frame(width: 40, height: 40)
                .background {
                    Circle()
                        .fill(.ultraThinMaterial)
                    Circle()
                        .fill(active ? Theme.tint.opacity(0.18) : Theme.glass)
                }
                .overlay {
                    Circle().strokeBorder(.white.opacity(0.16), lineWidth: 0.5)
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityAddTraits(active ? .isSelected : [])
    }

    // MARK: - Voice

    private func announceCard() {
        guard readAloud || voiceMode, let card = session.current else { return }
        SpeechService.shared.speak(card.front, voiceID: voiceID)
    }

    private func announceAnswer() {
        guard readAloud || voiceMode, let card = session.current else { return }
        SpeechService.shared.speak(card.back, voiceID: voiceID)
    }

    private var voiceID: String? {
        voice == "automatic" ? nil : voice
    }
}

struct DeckGlow: View {
    let deckId: String

    var body: some View {
        Ellipse()
            .fill(DeckGradient.gradient(for: deckId))
            .frame(width: 460, height: 360)
            .blur(radius: 100)
            .opacity(0.3)
            .offset(y: -190)
            .frame(maxWidth: .infinity)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

private struct GradeButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.94 : 1)
            .opacity(configuration.isPressed ? 0.85 : 1)
            .animation(.spring(response: 0.22, dampingFraction: 0.7), value: configuration.isPressed)
    }
}

#Preview {
    StudySessionView(
        session: {
            let workspace = SampleWorkspace.live()
            let deck = workspace.decks[0]
            let session = StudySessionModel(
                deck: deck,
                cards: workspace.cards.filter { $0.deckId == deck.id }
            )
            return session
        }(),
        onClose: {}
    )
    .preferredColorScheme(.dark)
}
