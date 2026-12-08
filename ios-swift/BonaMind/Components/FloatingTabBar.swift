import SwiftUI

/// Floating Liquid Glass tab bar with a sliding selection capsule.
struct FloatingTabBar: View {
    @Binding var selection: AppTab

    @Namespace private var pill

    var body: some View {
        HStack(spacing: 0) {
            ForEach(AppTab.allCases) { tab in
                let active = tab == selection
                Button {
                    if active {
                        Haptics.selection()
                        NotificationCenter.default.post(name: .bonaScrollToTop, object: nil)
                    } else {
                        Haptics.selection()
                        withAnimation(.spring(response: 0.4, dampingFraction: 0.82)) {
                            selection = tab
                        }
                    }
                } label: {
                    VStack(spacing: 2) {
                        Image(systemName: active ? tab.selectedSymbol : tab.symbol)
                            .font(.system(size: 21, weight: .regular))
                            .frame(height: 24)
                            .symbolEffect(.bounce, value: active)
                        Text(tab.title)
                            .font(.system(size: 10, weight: .semibold))
                    }
                    .foregroundStyle(active ? Theme.tint : Theme.label)
                    .frame(maxWidth: .infinity)
                    .frame(height: 56)
                    .background {
                        if active {
                            Capsule(style: .continuous)
                                .fill(.white.opacity(0.12))
                                .overlay {
                                    Capsule(style: .continuous)
                                        .strokeBorder(.white.opacity(0.1), lineWidth: 0.5)
                                }
                                .matchedGeometryEffect(id: "pill", in: pill)
                        }
                    }
                    .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(tab.title)
                .accessibilityAddTraits(active ? [.isSelected, .isButton] : .isButton)
            }
        }
        .padding(4)
        .frame(height: 64)
        .glass(cornerRadius: 32)
        .padding(.horizontal, 16)
        .padding(.bottom, 6)
        .animation(.spring(response: 0.4, dampingFraction: 0.82), value: selection)
    }
}

extension Notification.Name {
    static let bonaScrollToTop = Notification.Name("bona.scrollToTop")
}
