import SwiftUI

/// Talk: Linnea's orb fills the screen, captions show what is being said, and
/// the big button is press-and-hold to ask out loud.
struct LinneaTalkView: View {
    let messages: [ChatMessage]
    let isThinking: Bool
    let listening: Bool
    let liveTranscript: String
    let voicePlaying: Bool
    let failureMessage: String?
    let starters: [LinneaStarter]
    let onHoldStart: () -> Void
    let onHoldEnd: () -> Void
    let onType: () -> Void
    let onSendPrompt: (String) -> Void

    @State private var holding = false

    private var lastAnswer: ChatMessage? {
        messages.last { $0.role == .assistant && !$0.content.isEmpty }
    }

    private var orbState: LinneaOrbState {
        if listening { return .listening }
        if isThinking { return .thinking }
        if voicePlaying { return .speaking }
        return .idle
    }

    private var status: String {
        switch orbState {
        case .listening: return "Listening"
        case .thinking: return "Thinking"
        case .speaking: return "Speaking"
        case .idle: return messages.isEmpty ? "Prof. Linnea" : "Your turn"
        }
    }

    private var statusColor: Color {
        switch orbState {
        case .listening: return Theme.red
        case .thinking: return Theme.tint
        case .speaking: return Theme.green
        case .idle: return Theme.secondaryLabel
        }
    }

    private var caption: String {
        if listening {
            return liveTranscript.isEmpty ? "I'm listening…" : liveTranscript
        }
        if let lastAnswer {
            let paragraph = LinneaSampleConversation.lastParagraph(lastAnswer.content)
            let text = LinneaSampleConversation.plainText(paragraph)
            return LinneaSampleConversation.lastSentences(text, max: 150)
        }
        return "Hold the button and ask me anything about what you're studying."
    }

    var body: some View {
        VStack(spacing: 0) {
            Spacer(minLength: 4)

            LinneaOrb(state: orbState, size: 168)

            Text(status.uppercased())
                .font(.system(size: 11, weight: .semibold))
                .tracking(1.5)
                .foregroundStyle(statusColor)
                .padding(.top, 16)
                .contentTransition(.opacity)

            Text(caption)
                .font(.system(size: 16))
                .foregroundStyle(Theme.secondaryLabel)
                .multilineTextAlignment(.center)
                .lineSpacing(4)
                .lineLimit(5)
                .frame(maxWidth: 330)
                .frame(minHeight: 74, alignment: .top)
                .padding(.top, 10)
                .contentTransition(.opacity)

            if messages.isEmpty, failureMessage == nil {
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
                                Text(starter.label)
                                    .font(.system(size: 14, weight: .medium))
                                    .foregroundStyle(Theme.label)
                                Spacer(minLength: 6)
                                Text(starter.detail)
                                    .font(.system(size: 12))
                                    .foregroundStyle(Theme.tertiaryLabel)
                            }
                            .padding(.horizontal, 14)
                            .frame(height: 40)
                            .background(Theme.fill2, in: Capsule())
                            .overlay {
                                Capsule().strokeBorder(.white.opacity(0.06), lineWidth: 0.5)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(starter.label). \(starter.detail)")
                    }
                }
                .padding(.top, 6)
                .transition(.opacity)
            }

            if let failureMessage {
                VStack(spacing: 6) {
                    Text(failureMessage)
                        .font(.system(size: 13))
                        .foregroundStyle(Theme.secondaryLabel)
                        .multilineTextAlignment(.center)
                    Button("Type instead") {
                        Haptics.tap()
                        onType()
                    }
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(Theme.tint)
                }
                .padding(.top, 4)
            }

            Spacer(minLength: 8)

            HStack {
                Button {
                    Haptics.tap()
                    onType()
                } label: {
                    Image(systemName: "keyboard")
                        .font(.system(size: 18, weight: .medium))
                        .foregroundStyle(Theme.label)
                        .frame(width: 46, height: 46)
                        .background(.ultraThinMaterial, in: Circle())
                        .overlay {
                            Circle().strokeBorder(.white.opacity(0.14), lineWidth: 0.5)
                        }
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Type instead")

                Spacer(minLength: 16)

                holdButton

                Spacer(minLength: 16)

                Color.clear
                    .frame(width: 46, height: 46)
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, 8)

            Text(listening ? "Release to send" : "Hold to talk")
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(Theme.tertiaryLabel)
                .padding(.top, 12)
                .padding(.bottom, 4)
        }
        .padding(.horizontal, 20)
        .animation(.easeInOut(duration: 0.22), value: orbState)
        .accessibilityElement(children: .contain)
    }

    private var holdButton: some View {
        ZStack {
            Circle()
                .stroke(Theme.red.opacity(0.3), lineWidth: 2)
                .frame(width: 96, height: 96)
                .scaleEffect(listening ? 1.2 : 0.9)
                .opacity(listening ? 1 : 0)
                .animation(
                    listening
                        ? .easeOut(duration: 1.1).repeatForever(autoreverses: false)
                        : .easeOut(duration: 0.2),
                    value: listening
                )

            Circle()
                .fill(
                    LinearGradient(
                        colors: listening
                            ? [Color(hex: 0xFF6B6B), Color(hex: 0xD70015)]
                            : [Color(hex: 0xA78BFA), Theme.tintFill],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
                .frame(width: 84, height: 84)
                .overlay {
                    Circle().strokeBorder(.white.opacity(0.25), lineWidth: 0.5)
                }
                .overlay(alignment: .top) {
                    Circle()
                        .fill(.white.opacity(0.18))
                        .frame(width: 56, height: 26)
                        .blur(radius: 12)
                        .offset(y: 8)
                }
                .shadow(color: (listening ? Theme.red : Theme.tintFill).opacity(0.45), radius: 22, y: 10)
                .scaleEffect(holding ? 1.05 : 1)

            Image(systemName: listening ? "waveform" : "mic.fill")
                .font(.system(size: 28, weight: .semibold))
                .foregroundStyle(.white)
                .symbolEffect(.variableColor.iterative, isActive: listening)
        }
        .frame(width: 104, height: 104)
        .contentShape(Circle())
        .gesture(
            DragGesture(minimumDistance: 0)
                .onChanged { _ in startHold() }
                .onEnded { _ in endHold() }
        )
        .accessibilityLabel(listening ? "Listening. Release to send." : "Hold to talk")
        .accessibilityHint("Press and hold while you speak, then release to send.")
        .accessibilityAddTraits(.isButton)
        .accessibilityAction(named: "Type instead") { onType() }
    }

    private func startHold() {
        guard !holding, !isThinking else { return }
        holding = true
        Haptics.tap()
        withAnimation(.spring(response: 0.25, dampingFraction: 0.7)) {
            onHoldStart()
        }
    }

    private func endHold() {
        guard holding else { return }
        holding = false
        Haptics.selection()
        onHoldEnd()
    }
}
