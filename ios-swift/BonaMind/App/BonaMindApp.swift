import SwiftUI

@main
@MainActor
struct BonaMindApp: App {
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup {
            RootView(model: model)
                .preferredColorScheme(.dark)
                .tint(Theme.tint)
        }
    }
}
