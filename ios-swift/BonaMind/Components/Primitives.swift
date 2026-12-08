import Combine
import SwiftUI

// MARK: - Deck and icon tiles

/// A deck's initial on its own gradient — the same 44pt tile used in the
/// web preview's lists.
struct DeckTile: View {
    let deck: Deck
    var size: CGFloat = 44

    private var initial: String {
        let trimmed = deck.title.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.first.map { String($0).uppercased() } ?? "•"
    }

    var body: some View {
        RoundedRectangle(cornerRadius: size * 0.27, style: .continuous)
            .fill(DeckGradient.gradient(for: deck.id))
            .frame(width: size, height: size)
            .overlay {
                Text(initial)
                    .font(.system(size: size * 0.43, weight: .bold, design: .rounded))
                    .foregroundStyle(.white)
            }
            .overlay {
                RoundedRectangle(cornerRadius: size * 0.27, style: .continuous)
                    .strokeBorder(.white.opacity(0.22), lineWidth: 0.5)
            }
            .shadow(color: DeckGradient.colors(for: deck.id).first?.opacity(0.35) ?? .clear, radius: 8, y: 4)
            .accessibilityHidden(true)
    }
}

/// Settings-style rounded icon tile: a white SF Symbol on a coloured square.
struct IconTile: View {
    let symbol: String
    let color: Color

    var body: some View {
        RoundedRectangle(cornerRadius: 8, style: .continuous)
            .fill(color)
            .frame(width: 30, height: 30)
            .overlay {
                Image(systemName: symbol)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(.white)
            }
            .accessibilityHidden(true)
    }
}

struct CountBadge: View {
    let count: Int

    var body: some View {
        Text("\(count)")
            .font(.system(size: 13, weight: .semibold))
            .monospacedDigit()
            .foregroundStyle(.white)
            .padding(.horizontal, 8)
            .frame(minWidth: 26, minHeight: 22)
            .background(Theme.tintFill, in: Capsule())
            .accessibilityLabel("\(count) due")
    }
}

// MARK: - Grouped lists

/// The rounded `#1c1c1e` container behind inset grouped rows.
struct GroupCard<Content: View>: View {
    var cornerRadius: CGFloat = 26
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(spacing: 0) {
            content()
        }
        .background(Theme.cell, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
        .clipShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
    }
}

struct RowDivider: View {
    var inset: CGFloat = 16

    var body: some View {
        Rectangle()
            .fill(Theme.separator)
            .frame(height: 0.5)
            .padding(.leading, inset)
    }
}

/// One row in a grouped list. Leading content is type-erased because rows mix
/// deck tiles, icon tiles and avatars; trailing content stays generic so
/// switches, badges and chevrons compose without wrappers.
struct BonaRow<Trailing: View>: View {
    var leading: AnyView?
    let title: String
    var subtitle: String?
    var value: String?
    var chevron = false
    var destructive = false
    var showsSeparator = false
    var separatorInset: CGFloat = 16
    var action: (() -> Void)?
    @ViewBuilder var trailing: () -> Trailing

    init(
        leading: AnyView? = nil,
        title: String,
        subtitle: String? = nil,
        value: String? = nil,
        chevron: Bool = false,
        destructive: Bool = false,
        showsSeparator: Bool = false,
        separatorInset: CGFloat = 16,
        action: (() -> Void)? = nil,
        @ViewBuilder trailing: @escaping () -> Trailing
    ) {
        self.leading = leading
        self.title = title
        self.subtitle = subtitle
        self.value = value
        self.chevron = chevron
        self.destructive = destructive
        self.showsSeparator = showsSeparator
        self.separatorInset = separatorInset
        self.action = action
        self.trailing = trailing
    }

    var body: some View {
        Group {
            if let action {
                Button {
                    Haptics.tap()
                    action()
                } label: {
                    rowContent
                }
                .buttonStyle(RowButtonStyle())
                .accessibilityElement(children: .combine)
            } else {
                rowContent
                    .accessibilityElement(children: .combine)
            }
        }
        .overlay(alignment: .bottom) {
            if showsSeparator {
                RowDivider(inset: separatorInset)
            }
        }
    }

    private var rowContent: some View {
        HStack(spacing: 14) {
            if let leading {
                leading
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .font(.system(size: 17, weight: .regular))
                    .foregroundStyle(destructive ? Theme.red : Theme.label)
                    .lineLimit(2)
                if let subtitle {
                    Text(subtitle)
                        .font(.system(size: 15))
                        .foregroundStyle(Theme.secondaryLabel)
                        .lineLimit(2)
                }
            }
            Spacer(minLength: 8)
            if let value {
                Text(value)
                    .font(.system(size: 17))
                    .foregroundStyle(Theme.secondaryLabel)
                    .monospacedDigit()
            }
            trailing()
            if chevron {
                Image(systemName: "chevron.right")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(Theme.tertiaryLabel)
                    .accessibilityHidden(true)
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 11)
        .frame(minHeight: 52)
        .contentShape(Rectangle())
    }
}

extension BonaRow where Trailing == EmptyView {
    init(
        leading: AnyView? = nil,
        title: String,
        subtitle: String? = nil,
        value: String? = nil,
        chevron: Bool = false,
        destructive: Bool = false,
        showsSeparator: Bool = false,
        separatorInset: CGFloat = 16,
        action: (() -> Void)? = nil
    ) {
        self.init(
            leading: leading,
            title: title,
            subtitle: subtitle,
            value: value,
            chevron: chevron,
            destructive: destructive,
            showsSeparator: showsSeparator,
            separatorInset: separatorInset,
            action: action,
            trailing: { EmptyView() }
        )
    }
}

/// Native-feeling press state for rows: a slightly darker cell instead of
/// the default full-highlight blue.
struct RowButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(configuration.isPressed ? Theme.cellPressed : Color.clear)
    }
}

// MARK: - Section chrome

struct SectionHeading: View {
    let title: String
    var actionTitle: String?
    var action: (() -> Void)?

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title)
                .font(.system(size: 20, weight: .bold))
                .foregroundStyle(Theme.label)
            Spacer()
            if let actionTitle, let action {
                Button(actionTitle) {
                    Haptics.tap()
                    action()
                }
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(Theme.tint)
            }
        }
        .padding(.horizontal, 4)
    }
}

struct SectionCaption: View {
    let text: String

    var body: some View {
        Text(text.uppercased())
            .font(.system(size: 13))
            .foregroundStyle(Theme.secondaryLabel)
            .padding(.horizontal, 4)
            .accessibilityLabel(text)
    }
}

/// A titled settings section: heading, grouped card, optional footer.
struct SettingsSection<Content: View>: View {
    var title: String?
    var footer: String?
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let title {
                SectionCaption(text: title)
            }
            GroupCard {
                content()
            }
            if let footer {
                Text(footer)
                    .font(.system(size: 13))
                    .foregroundStyle(Theme.secondaryLabel)
                    .padding(.horizontal, 4)
            }
        }
    }
}

// MARK: - Buttons

/// The 52pt tinted capsule used for the primary action on a screen.
struct PrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity)
            .frame(height: 52)
            .background {
                Capsule()
                    .fill(
                        LinearGradient(
                            colors: [Color(hex: 0x9B7BFF), Theme.tintFill],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
                    .overlay {
                        Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 0.5)
                    }
                    .shadow(color: Theme.tintFill.opacity(0.32), radius: 14, y: 8)
            }
            .opacity(isEnabled ? 1 : 0.45)
            .scaleEffect(configuration.isPressed ? 0.975 : 1)
            .animation(.spring(response: 0.28, dampingFraction: 0.7), value: configuration.isPressed)
    }
}

/// The quiet full-width button used for secondary actions.
struct SecondaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(Theme.tint)
            .frame(maxWidth: .infinity)
            .frame(height: 48)
            .background(Theme.fill, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .opacity(configuration.isPressed ? 0.65 : 1)
    }
}

// MARK: - Empty state

struct EmptyStateView: View {
    let symbol: String
    let title: String
    let message: String
    var actionTitle: String?
    var actionSymbol: String?
    var action: (() -> Void)?

    var body: some View {
        VStack(spacing: 0) {
            Image(systemName: symbol)
                .font(.system(size: 44, weight: .light))
                .foregroundStyle(Theme.tint)
                .padding(.bottom, 14)
            Text(title)
                .font(.system(size: 22, weight: .bold))
                .foregroundStyle(Theme.label)
                .multilineTextAlignment(.center)
            Text(message)
                .font(.system(size: 15))
                .foregroundStyle(Theme.secondaryLabel)
                .multilineTextAlignment(.center)
                .lineSpacing(3)
                .padding(.top, 6)
                .padding(.bottom, 22)
            if let actionTitle, let action {
                Button {
                    Haptics.tap()
                    action()
                } label: {
                    HStack(spacing: 8) {
                        if let actionSymbol {
                            Image(systemName: actionSymbol)
                        }
                        Text(actionTitle)
                    }
                }
                .buttonStyle(PrimaryButtonStyle())
            }
        }
        .padding(.horizontal, 32)
        .padding(.top, 44)
        .frame(maxWidth: .infinity)
    }
}

// MARK: - Avatar

struct AvatarView: View {
    let name: String
    var size: CGFloat = 36

    private var initials: String {
        let parts = name.split(whereSeparator: \.isWhitespace)
        let letters = parts.prefix(2).compactMap(\.first)
        let joined = String(letters).uppercased()
        return joined.isEmpty ? "A" : joined
    }

    var body: some View {
        Circle()
            .fill(
                LinearGradient(
                    colors: [Theme.tintFill, Color(hex: 0x22D3EE)],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
            )
            .frame(width: size, height: size)
            .overlay {
                Text(initials)
                    .font(.system(size: size * 0.38, weight: .semibold))
                    .foregroundStyle(.white)
            }
            .overlay {
                Circle().strokeBorder(.white.opacity(0.2), lineWidth: 0.5)
            }
    }
}

// MARK: - Screen chrome

/// A scroll view with the brand aura fixed behind it and bottom room for the
/// floating tab bar.
struct BonaScreen<Content: View>: View {
    var topPadding: CGFloat = 6
    @ViewBuilder var content: () -> Content

    var body: some View {
        ZStack(alignment: .top) {
            ScreenBackground()
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        Color.clear
                            .frame(height: 0)
                            .id("top")
                        content()
                    }
                    .padding(.top, topPadding)
                    .padding(.bottom, 112)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .scrollIndicators(.hidden)
                .scrollBounceBehavior(.basedOnSize)
                .onReceive(NotificationCenter.default.publisher(for: .bonaScrollToTop)) { _ in
                    withAnimation(.easeOut(duration: 0.35)) {
                        proxy.scrollTo("top", anchor: .top)
                    }
                }
            }
        }
        .background(Theme.background)
        .toolbar(.hidden, for: .tabBar)
    }
}
