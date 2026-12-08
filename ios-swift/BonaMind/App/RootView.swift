import Combine
import SwiftUI
import UIKit

/// The app shell: five tabs in a native `TabView` with the system tab bar
/// hidden, and BonaMind's floating glass bar over the bottom safe area.
struct RootView: View {
    @Bindable var model: AppModel
    @AppStorage(Preferences.welcomeSeen) private var welcomeSeen = false
    @State private var keyboardVisible = false

    var body: some View {
        ZStack {
            if welcomeSeen {
                tabs
                    .transition(.opacity)
            } else {
                WelcomeView {
                    withAnimation(.easeInOut(duration: 0.35)) {
                        welcomeSeen = true
                    }
                }
                .transition(.opacity)
            }
        }
        .animation(.easeInOut(duration: 0.35), value: welcomeSeen)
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
        .fullScreenCover(item: $model.studySession) { session in
            StudySessionView(session: session) {
                model.studySession = nil
            }
        }
        .alert(
            model.notice?.title ?? "",
            isPresented: Binding(
                get: { model.notice != nil },
                set: { if !$0 { model.notice = nil } }
            ),
            presenting: model.notice
        ) { _ in
            Button("OK", role: .cancel) {}
        } message: { notice in
            Text(notice.message)
        }
    }

    private var tabs: some View {
        ZStack(alignment: .bottom) {
            TabView(selection: $model.selectedTab) {
                NavigationStack {
                    TodayView(model: model)
                }
                .tag(AppTab.today)

                NavigationStack {
                    LibraryView(model: model)
                }
                .tag(AppTab.library)

                NavigationStack {
                    StudyView(model: model)
                }
                .tag(AppTab.study)

                NavigationStack {
                    LinneaChatView(model: model)
                }
                .tag(AppTab.linnea)

                NavigationStack {
                    SettingsView(model: model) {
                        model.selectedTab = .today
                        withAnimation(.easeInOut(duration: 0.35)) {
                            welcomeSeen = false
                        }
                    }
                }
                .tag(AppTab.settings)
            }
            .toolbar(.hidden, for: .tabBar)

            FloatingTabBar(selection: $model.selectedTab)
                .opacity(keyboardVisible ? 0 : 1)
                .offset(y: keyboardVisible ? 90 : 0)
                .allowsHitTesting(!keyboardVisible)
                .accessibilityHidden(keyboardVisible)
        }
        .background(Theme.background)
    }
}

#Preview {
    RootView(model: AppModel())
        .preferredColorScheme(.dark)
}
