import Combine
import SwiftUI
import UIKit

/// Prof. Linnea on iPhone. Three ways to learn, switched at the top and
/// remembered between launches: Talk, Notebook and Cards. The conversation
/// and its sample content are local to this port — no network is involved.
struct LinneaChatView: View {
    @Bindable var model: AppModel

    @AppStorage(Preferences.chatMode) private var modeRaw = LinneaMode.notebook.rawValue
    @AppStorage(Preferences.voice) private var voice = "automatic"
    @ObservedObject private var speech = SpeechService.shared
    @StateObject private var dictation = DictationService()

    @State private var messages = LinneaSampleConversation.initialMessages
    @State private var input = ""
    @State private var isThinking = false
    @State private var speaking = false
    @State private var selectedDeckID = "neuro"
    @State private var showDeckPicker = false
    @State private var confirmNewChat = false
    @State private var replyTask: Task<Void, Never>?
    @State private var savedTerms: Set<String> = []
    @State private var savedMessages: Set<UUID> = []
    @State private var dictationTarget: DictationTarget = .none
    @State private var inputBeforeDictation = ""
    @State private var keyboardVisible = false

    private enum DictationTarget {
        case none
        case talk
        case composer
    }

    // MARK: - Derived

    private var mode: LinneaMode {
        LinneaMode(rawValue: modeRaw) ?? .notebook
    }

    private var modeBinding: Binding<LinneaMode> {
        Binding(
            get: { mode },
            set: { newValue in modeRaw = newValue.rawValue }
        )
    }

    private var deckID: String {
        model.decks.contains { $0.id == selectedDeckID }
            ? selectedDeckID
            : (model.decks.first?.id ?? "")
    }

    private var deck: Deck? {
        model.decks.first { $0.id == deckID }
    }

    private var voiceID: String? {
        voice == "automatic" ? nil : voice
    }

    private var isDictating: Bool {
        dictationTarget == .composer && dictation.isListening
    }

    // MARK: - Body

    var body: some View {
        ZStack(alignment: .top) {
            ScreenBackground()

            VStack(spacing: 0) {
                SegmentedControl(
                    options: LinneaMode.allCases.map { SegmentOption(value: $0, label: $0.title) },
                    selection: modeBinding,
                    accessibilityLabel: "How to talk with Linnea"
                )
                .padding(.horizontal, 16)
                .padding(.top, 4)
                .padding(.bottom, 10)

                Group {
                    switch mode {
                    case .talk:
                        LinneaTalkView(
                            messages: messages,
                            isThinking: isThinking,
                            listening: dictationTarget == .talk && dictation.isListening,
                            liveTranscript: dictation.transcript,
                            voicePlaying: speech.isSpeaking,
                            failureMessage: dictationTarget == .talk ? dictation.failureMessage : nil,
                            starters: LinneaSampleConversation.starters,
                            onHoldStart: startTalk,
                            onHoldEnd: endTalk,
                            onType: openNotebook,
                            onSendPrompt: { send($0) }
                        )
                        .padding(.bottom, 78)
                    case .notebook:
                        LinneaNotebookView(
                            messages: messages,
                            isThinking: isThinking,
                            deckTitle: deck?.title ?? "",
                            starters: LinneaSampleConversation.starters,
                            savedTerms: savedTerms,
                            savedMessages: savedMessages,
                            onTerm: makeTermCard,
                            onSaveMessage: saveAnswerCard,
                            onAnswerQuiz: answerQuiz,
                            onSendPrompt: { send($0) }
                        )
                    case .cards:
                        LinneaCardsView(
                            messages: messages,
                            isThinking: isThinking,
                            deckID: deckID,
                            starters: LinneaSampleConversation.starters,
                            onMakeCard: makeCard,
                            onAnswerQuiz: answerQuiz,
                            onSendPrompt: { send($0) }
                        )
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .transition(.opacity)

                if mode != .talk {
                    LinneaComposer(
                        text: $input,
                        placeholder: composerPlaceholder,
                        variant: mode == .notebook ? .paper : .glass,
                        isThinking: isThinking,
                        listening: isDictating,
                        onSend: { send(nil) },
                        onStop: stopReply,
                        onMic: toggleComposerMic
                    )
                    .padding(.bottom, keyboardVisible ? 8 : 76)
                }
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .toolbarBackground(Theme.background, for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                newChatButton
            }
            ToolbarItem(placement: .principal) {
                titleButton
            }
            ToolbarItem(placement: .topBarTrailing) {
                speakerButton
            }
        }
        .sheet(isPresented: $showDeckPicker) {
            ChoiceSheet(
                title: "Chat About",
                options: model.decks.map { item in
                    ChoiceOption(
                        value: item.id,
                        label: item.title,
                        detail: DeckStatsCalculator.plural(item.cardCount, "card")
                    )
                },
                selection: $selectedDeckID,
                footer: "Linnea keeps this deck's material, and the cards you keep missing, in mind."
            )
        }
        .confirmationDialog(
            "Start a new chat?",
            isPresented: $confirmNewChat,
            titleVisibility: .visible
        ) {
            Button("New Chat", role: .destructive) {
                Haptics.success()
                newChat()
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This clears the conversation on this device. Your deck stays where it is.")
        }
        .onChange(of: modeRaw) {
            if mode != .talk {
                stopTalkDictation()
            }
            if mode != .notebook && mode != .cards {
                SpeechService.shared.stop()
            }
        }
        .onChange(of: dictation.transcript) { _, transcript in
            guard dictationTarget == .composer, dictation.isListening else { return }
            let spoken = transcript.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !spoken.isEmpty else { return }
            input = inputBeforeDictation.isEmpty
                ? spoken
                : "\(inputBeforeDictation) \(spoken)"
        }
        .onChange(of: dictation.failureMessage) { _, message in
            guard mode != .talk, let message else { return }
            model.showFeature("Microphone", message: message)
        }
        .onChange(of: model.decks.map(\.id)) { _, ids in
            if !ids.contains(selectedDeckID), let first = ids.first {
                selectedDeckID = first
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
            withAnimation(.easeOut(duration: 0.2)) {
                keyboardVisible = true
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
            withAnimation(.easeOut(duration: 0.2)) {
                keyboardVisible = false
            }
        }
        .onDisappear {
            replyTask?.cancel()
            dictation.stop()
            SpeechService.shared.stop()
        }
    }

    // MARK: - Toolbar

    private var newChatButton: some View {
        Button {
            Haptics.tap()
            if messages.isEmpty {
                newChat()
            } else {
                confirmNewChat = true
            }
        } label: {
            Image(systemName: "plus")
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(messages.isEmpty ? Theme.tertiaryLabel : Theme.label)
                .frame(width: 32, height: 32)
                .background(.white.opacity(0.08), in: Circle())
                .overlay {
                    Circle().strokeBorder(.white.opacity(0.1), lineWidth: 0.5)
                }
        }
        .buttonStyle(.plain)
        .disabled(messages.isEmpty)
        .accessibilityLabel("New chat")
    }

    private var titleButton: some View {
        Button {
            Haptics.selection()
            guard !model.decks.isEmpty else {
                model.showFeature(
                    "Chat About",
                    message: "Create a deck in the BonaMind web app and Linnea can keep its material in mind."
                )
                return
            }
            showDeckPicker = true
        } label: {
            HStack(spacing: 8) {
                LinneaMiniAvatar(size: 28)

                VStack(spacing: 0) {
                    Text("Prof. Linnea")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(Theme.label)
                    HStack(spacing: 2) {
                        Text(isThinking ? "thinking…" : (deck?.title ?? "Your study coach"))
                            .lineLimit(1)
                        if !model.decks.isEmpty {
                            Image(systemName: "chevron.down")
                                .font(.system(size: 8, weight: .bold))
                        }
                    }
                    .font(.system(size: 11))
                    .foregroundStyle(Theme.secondaryLabel)
                    .frame(maxWidth: 170)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Prof. Linnea. Chat about \(deck?.title ?? "your studies")")
    }

    private var speakerButton: some View {
        Button {
            toggleSpeaking()
        } label: {
            Image(systemName: speaking ? "speaker.wave.2.fill" : "speaker.slash.fill")
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(speaking ? Theme.tint : Theme.label)
                .frame(width: 32, height: 32)
                .background(
                    speaking ? Theme.tint.opacity(0.16) : Color.white.opacity(0.08),
                    in: Circle()
                )
                .overlay {
                    Circle().strokeBorder(.white.opacity(0.1), lineWidth: 0.5)
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(speaking ? "Stop reading replies aloud" : "Read replies aloud")
        .accessibilityAddTraits(speaking ? .isSelected : [])
    }

    // MARK: - Sending

    private var composerPlaceholder: String {
        if isDictating { return "Listening…" }
        return mode == .notebook ? "Ask in the margin…" : "Ask Prof. Linnea…"
    }

    private func send(_ text: String?) {
        if dictationTarget == .composer {
            dictation.stop()
            dictationTarget = .none
            inputBeforeDictation = ""
        }

        let prompt = (text ?? input).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !prompt.isEmpty, !isThinking else { return }

        Haptics.tap()
        input = ""
        replyTask?.cancel()
        SpeechService.shared.stop()

        withAnimation(.easeOut(duration: 0.22)) {
            messages.append(ChatMessage(role: .user, content: prompt))
        }
        isThinking = true

        let reply = LinneaSampleConversation.reply(to: prompt)
        replyTask = Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(1_050))
            guard !Task.isCancelled else { return }

            withAnimation(.easeOut(duration: 0.25)) {
                messages.append(reply)
                isThinking = false
            }

            if speaking {
                SpeechService.shared.speak(
                    LinneaSampleConversation.plainText(reply.content),
                    voiceID: voiceID
                )
            }
        }
    }

    private func stopReply() {
        guard isThinking else { return }
        Haptics.selection()
        replyTask?.cancel()
        replyTask = nil
        withAnimation(.easeOut(duration: 0.2)) {
            isThinking = false
        }
    }

    private func newChat() {
        replyTask?.cancel()
        SpeechService.shared.stop()
        dictation.stop()
        dictationTarget = .none
        withAnimation(.easeOut(duration: 0.25)) {
            messages = []
            savedTerms = []
            savedMessages = []
            isThinking = false
            input = ""
        }
    }

    private func openNotebook() {
        withAnimation(.easeInOut(duration: 0.2)) {
            modeRaw = LinneaMode.notebook.rawValue
        }
    }

    // MARK: - Voice

    private func toggleSpeaking() {
        speaking.toggle()
        Haptics.selection()
        if speaking {
            if let last = messages.last(where: { $0.role == .assistant && !$0.content.isEmpty }) {
                SpeechService.shared.speak(
                    LinneaSampleConversation.plainText(last.content),
                    voiceID: voiceID
                )
            }
        } else {
            SpeechService.shared.stop()
        }
    }

    private func startTalk() {
        guard dictationTarget != .composer else { return }
        dictationTarget = .talk
        dictation.start()
    }

    private func endTalk() {
        guard dictationTarget == .talk else { return }
        let spoken = dictation.transcript.trimmingCharacters(in: .whitespacesAndNewlines)
        dictation.stop()
        dictationTarget = .none
        if !spoken.isEmpty {
            send(spoken)
        }
    }

    private func stopTalkDictation() {
        guard dictationTarget == .talk else { return }
        dictation.stop()
        dictationTarget = .none
    }

    private func toggleComposerMic() {
        if dictationTarget == .composer {
            dictation.stop()
            dictationTarget = .none
            inputBeforeDictation = ""
            return
        }

        guard !isThinking else { return }
        inputBeforeDictation = input.trimmingCharacters(in: .whitespacesAndNewlines)
        dictationTarget = .composer
        dictation.start()
    }

    // MARK: - Cards and quizzes

    @discardableResult
    private func makeCard(_ front: String, _ back: String) -> Bool {
        guard !deckID.isEmpty else {
            model.showFeature(
                "No deck yet",
                message: "Create a deck in the BonaMind web app, then Linnea can save cards into it."
            )
            return false
        }
        let saved = model.addCard(to: deckID, front: front, back: back)
        if saved {
            Haptics.success()
        }
        return saved
    }

    private func makeTermCard(_ term: String, _ sentence: String) {
        guard !savedTerms.contains(term) else {
            Haptics.selection()
            return
        }
        let back = sentence.trimmingCharacters(in: .whitespacesAndNewlines)
        if makeCard("What is \(term)?", String(back.prefix(400))) {
            withAnimation(.easeOut(duration: 0.2)) {
                savedTerms.insert(term)
            }
        }
    }

    private func saveAnswerCard(_ messageID: UUID) {
        guard !savedMessages.contains(messageID),
              let index = messages.firstIndex(where: { $0.id == messageID })
        else { return }

        let message = messages[index]
        let prompt = LinneaSampleConversation.questionBefore(messages, index: index)
        let plain = LinneaSampleConversation.plainText(message.content)
        let front = prompt.isEmpty ? String(plain.prefix(80)) : prompt
        let back = String(plain.prefix(400))

        if makeCard(front, back) {
            withAnimation(.easeOut(duration: 0.2)) {
                savedMessages.insert(messageID)
                messages[index].savedCard = true
            }
        }
    }

    private func answerQuiz(_ messageID: UUID, _ choice: Int) {
        guard let index = messages.firstIndex(where: { $0.id == messageID }),
              var quiz = messages[index].quiz,
              quiz.answeredIndex == nil
        else { return }

        quiz.answeredIndex = choice
        messages[index].quiz = quiz

        if choice == quiz.correctIndex {
            Haptics.success()
        } else {
            Haptics.warning()
        }
    }
}

#Preview {
    NavigationStack {
        LinneaChatView(model: AppModel())
    }
    .preferredColorScheme(.dark)
}
