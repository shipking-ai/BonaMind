import SwiftUI

enum ComposerVariant {
    case glass
    case paper

    var isPaper: Bool { self == .paper }
}

/// The message field under Notebook and Cards. Grows to four lines, sends on
/// Return, and swaps the mic for a send button as soon as there is text.
struct LinneaComposer: View {
    @Binding var text: String
    let placeholder: String
    let variant: ComposerVariant
    let isThinking: Bool
    let listening: Bool
    let onSend: () -> Void
    let onStop: () -> Void
    let onMic: () -> Void

    @FocusState private var focused: Bool

    private var ink: Color { variant.isPaper ? Color(hex: 0x1A1828) : Theme.label }
    private var secondary: Color { variant.isPaper ? Color(hex: 0x6B6550) : Theme.secondaryLabel }

    var body: some View {
        HStack(alignment: .bottom, spacing: 8) {
            TextField(placeholder, text: $text, axis: .vertical)
                .font(.system(size: 17))
                .foregroundStyle(ink)
                .tint(Theme.tintFill)
                .lineLimit(1...4)
                .focused($focused)
                .submitLabel(.send)
                .onSubmit(send)
                .padding(.leading, 12)
                .padding(.vertical, 10)
                .accessibilityLabel(placeholder)

            if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !isThinking {
                Button {
                    Haptics.selection()
                    onMic()
                } label: {
                    Image(systemName: listening ? "mic.fill" : "mic")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(listening ? Theme.red : secondary)
                        .frame(width: 34, height: 34)
                        .background(
                            (variant.isPaper ? Color.black.opacity(0.05) : Theme.fill),
                            in: Circle()
                        )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(listening ? "Stop dictation" : "Dictate")
            }

            if isThinking {
                Button(action: onStop) {
                    Image(systemName: "square.fill")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 34, height: 34)
                        .background(Theme.tintFill, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Stop")
            } else if !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                Button(action: send) {
                    Image(systemName: "arrow.up")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 34, height: 34)
                        .background(Theme.tintFill, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Send")
            }
        }
        .padding(5)
        .background {
            if variant.isPaper {
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .fill(Color(hex: 0xF7F1E1))
                    .overlay {
                        RoundedRectangle(cornerRadius: 22, style: .continuous)
                            .strokeBorder(Color(hex: 0xD8D0B4), lineWidth: 0.5)
                    }
                    .shadow(color: .black.opacity(0.25), radius: 12, y: 6)
            } else {
                RoundedRectangle(cornerRadius: 24, style: .continuous)
                    .fill(.ultraThinMaterial)
                    .overlay {
                        RoundedRectangle(cornerRadius: 24, style: .continuous)
                            .fill(Theme.glass)
                    }
                    .overlay {
                        RoundedRectangle(cornerRadius: 24, style: .continuous)
                            .strokeBorder(.white.opacity(0.14), lineWidth: 0.5)
                    }
            }
        }
        .padding(.horizontal, 12)
        .padding(.top, 6)
        .padding(.bottom, 4)
    }

    private func send() {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, !isThinking else { return }
        focused = false
        Haptics.tap()
        onSend()
    }
}
