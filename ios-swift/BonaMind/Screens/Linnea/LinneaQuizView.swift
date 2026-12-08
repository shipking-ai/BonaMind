import SwiftUI

/// A one-question check with four options. Wrong answers stay marked, the
/// correct one turns green, and the options lock after an answer.
struct LinneaQuizView: View {
    let quiz: Quiz
    var onPaper: Bool = false
    let onAnswer: (Int) -> Void

    private var ink: Color { onPaper ? Color(hex: 0x24211C) : Theme.label }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 6) {
                Image(systemName: "checkmark.circle.fill")
                    .font(.system(size: 12, weight: .semibold))
                Text("CHECK YOURSELF")
                    .font(.system(size: 11, weight: .semibold))
                    .tracking(1.4)
            }
            .foregroundStyle(onPaper ? Color(hex: 0x8A6A1F) : Theme.tint)

            Text(quiz.question)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(ink)
                .fixedSize(horizontal: false, vertical: true)

            VStack(spacing: 7) {
                ForEach(quiz.options.indices, id: \.self) { index in
                    optionRow(index)
                }
            }
        }
        .padding(16)
        .background(
            onPaper ? Color.white.opacity(0.55) : Theme.fill2,
            in: RoundedRectangle(cornerRadius: 16, style: .continuous)
        )
        .overlay {
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(
                    onPaper ? Color(hex: 0xD8D0B4) : Color.white.opacity(0.08),
                    lineWidth: 0.5
                )
        }
    }

    private func optionRow(_ index: Int) -> some View {
        let answered = quiz.answeredIndex != nil
        let selected = quiz.answeredIndex == index
        let correct = quiz.correctIndex == index
        let revealCorrect = answered && correct
        let revealWrong = answered && selected && !correct

        let tint: Color = revealCorrect ? Theme.green : (revealWrong ? Theme.red : ink)
        let fill: Color = revealCorrect
            ? Theme.green.opacity(0.16)
            : (revealWrong ? Theme.red.opacity(0.14) : (onPaper ? Color.black.opacity(0.045) : Theme.fill))

        return Button {
            guard quiz.answeredIndex == nil else { return }
            Haptics.selection()
            onAnswer(index)
        } label: {
            HStack(spacing: 10) {
                Text(letter(index))
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(tint.opacity(0.85))
                    .frame(width: 22, height: 22)
                    .background(tint.opacity(0.1), in: Circle())
                Text(quiz.options[index])
                    .font(.system(size: 15))
                    .foregroundStyle(tint)
                    .multilineTextAlignment(.leading)
                Spacer(minLength: 4)
                if revealCorrect {
                    Image(systemName: "checkmark.circle.fill")
                        .foregroundStyle(Theme.green)
                } else if revealWrong {
                    Image(systemName: "xmark.circle.fill")
                        .foregroundStyle(Theme.red)
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 9)
            .background(fill, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 11, style: .continuous)
                    .strokeBorder(tint.opacity(answered ? 0.28 : 0.08), lineWidth: 0.5)
            }
            .contentShape(RoundedRectangle(cornerRadius: 11, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(answered)
        .accessibilityLabel(quiz.options[index])
        .accessibilityHint(answered ? "" : "Answer this question")
    }

    private func letter(_ index: Int) -> String {
        guard let scalar = UnicodeScalar(65 + index) else { return "?" }
        return String(Character(scalar))
    }
}
