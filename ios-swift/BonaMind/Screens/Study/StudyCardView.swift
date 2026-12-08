import SwiftUI

/// One flashcard face. Paper is BonaMind's warm ruled index card; Glass is a
/// dark card lit in the deck's own colour.
struct StudyCardFace: View {
    enum Side {
        case front
        case back
    }

    let side: Side
    let style: CardStyle
    let card: StudyCard
    let deckTitle: String
    let deckId: String

    var body: some View {
        switch style {
        case .paper:
            paper
        case .glass:
            glass
        }
    }

    // MARK: - Paper

    private var paperInk: Color { Color(hex: 0x1A1828) }
    private var paperSecondary: Color { Color(hex: 0x6B6550) }
    private var paperLabel: Color { Color(hex: 0x8A8570) }

    private var paper: some View {
        ZStack(alignment: .topLeading) {
            LinearGradient(
                colors: [Color(hex: 0xFBF7EA), Color(hex: 0xF0E9D6)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )

            RadialGradient(
                colors: [.white.opacity(0.55), .clear],
                center: UnitPoint(x: 0.2, y: 0.08),
                startRadius: 0,
                endRadius: 220
            )

            Canvas { context, size in
                var lines = Path()
                var y: CGFloat = 70
                while y < size.height - 12 {
                    lines.move(to: CGPoint(x: 0, y: y))
                    lines.addLine(to: CGPoint(x: size.width, y: y))
                    y += 32
                }
                context.stroke(lines, with: .color(Color(hex: 0x96875A).opacity(0.24)), lineWidth: 0.8)

                var margin = Path()
                margin.move(to: CGPoint(x: 36, y: 0))
                margin.addLine(to: CGPoint(x: 36, y: size.height))
                context.stroke(margin, with: .color(Color(hex: 0xE2AFA8).opacity(0.65)), lineWidth: 1)
            }

            Group {
                if side == .front {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(deckTitle.uppercased())
                            .font(.system(size: 11, weight: .semibold))
                            .tracking(1.5)
                            .foregroundStyle(paperLabel)
                            .lineLimit(2)
                        Spacer(minLength: 12)
                        Text(card.front)
                            .font(.system(size: 26, weight: .semibold))
                            .foregroundStyle(paperInk)
                            .multilineTextAlignment(.center)
                            .lineSpacing(6)
                            .minimumScaleFactor(0.65)
                            .frame(maxWidth: .infinity)
                        Spacer(minLength: 12)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(card.front)
                            .font(.system(size: 15))
                            .foregroundStyle(paperSecondary)
                            .lineSpacing(4)
                            .padding(.bottom, 8)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .overlay(alignment: .bottom) {
                                Rectangle()
                                    .fill(Color(hex: 0xD4CFA8))
                                    .frame(height: 1)
                            }

                        Text("ANSWER")
                            .font(.system(size: 11, weight: .semibold))
                            .tracking(1.5)
                            .foregroundStyle(paperLabel)
                            .padding(.top, 14)

                        Text(card.back)
                            .font(.system(size: 22, weight: .semibold))
                            .foregroundStyle(paperInk)
                            .lineSpacing(5)
                            .minimumScaleFactor(0.65)
                            .padding(.top, 6)

                        Spacer(minLength: 8)
                    }
                }
            }
            .padding(.leading, 52)
            .padding(.trailing, 24)
            .padding(.vertical, 28)
        }
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .strokeBorder(Color(hex: 0xC9BFA0).opacity(0.5), lineWidth: 0.5)
        }
        .shadow(color: .black.opacity(0.5), radius: 26, y: 16)
        .accessibilityElement(children: .combine)
    }

    // MARK: - Glass

    private var glass: some View {
        ZStack(alignment: .topLeading) {
            RoundedRectangle(cornerRadius: 32, style: .continuous)
                .fill(Color(hex: 0x16161A))

            Ellipse()
                .fill(DeckGradient.gradient(for: deckId))
                .frame(height: 260)
                .blur(radius: 70)
                .opacity(0.38)
                .offset(y: -110)
                .frame(maxWidth: .infinity)
                .clipped()

            VStack(alignment: .leading, spacing: 0) {
                Text(side == .front ? "QUESTION" : "ANSWER")
                    .font(.system(size: 13, weight: .semibold))
                    .tracking(1.4)
                    .foregroundStyle(Theme.secondaryLabel)

                if side == .front {
                    Spacer(minLength: 14)
                    Text(card.front)
                        .font(.system(size: 28, weight: .bold))
                        .foregroundStyle(Theme.label)
                        .multilineTextAlignment(.center)
                        .lineSpacing(7)
                        .minimumScaleFactor(0.6)
                        .frame(maxWidth: .infinity)
                    Spacer(minLength: 14)
                } else {
                    Text(card.front)
                        .font(.system(size: 15))
                        .foregroundStyle(Theme.secondaryLabel)
                        .lineSpacing(4)
                        .padding(.top, 10)

                    Text(card.back)
                        .font(.system(size: 24, weight: .semibold))
                        .foregroundStyle(Theme.label)
                        .lineSpacing(6)
                        .minimumScaleFactor(0.6)
                        .padding(.top, 16)

                    Spacer(minLength: 8)
                }
            }
            .padding(28)
        }
        .clipShape(RoundedRectangle(cornerRadius: 32, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 32, style: .continuous)
                .strokeBorder(.white.opacity(0.14), lineWidth: 0.5)
        }
        .overlay(alignment: .top) {
            RoundedRectangle(cornerRadius: 32, style: .continuous)
                .strokeBorder(
                    LinearGradient(
                        colors: [.white.opacity(0.12), .clear],
                        startPoint: .top,
                        endPoint: .center
                    ),
                    lineWidth: 0.5
                )
        }
        .shadow(color: .black.opacity(0.6), radius: 40, y: 24)
        .accessibilityElement(children: .combine)
    }
}
