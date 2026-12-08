import SwiftUI

/// Settings, in the shape of Apple's own: a profile cell, inset groups with
/// coloured symbols, switches, a stepper and half-sheet pickers. The same
/// preference keys are used across BonaMind's clients.
struct SettingsView: View {
    @Bindable var model: AppModel
    let onSignOut: () -> Void

    @AppStorage(Preferences.dailyGoal) private var dailyGoal = Preferences.defaultDailyGoal
    @AppStorage(Preferences.textToSpeech) private var textToSpeech = false
    @AppStorage(Preferences.soundEffects) private var soundEffects = true
    @AppStorage(Preferences.voice) private var voice = "automatic"
    @AppStorage(Preferences.dailyReminder) private var dailyReminder = true
    @AppStorage(Preferences.reminderTime) private var reminderTime = Preferences.defaultReminderTime
    @AppStorage(Preferences.dueReminder) private var dueReminder = true
    @AppStorage(Preferences.streakReminder) private var streakReminder = true
    @AppStorage(Preferences.reduceMotion) private var reduceMotion = false
    @AppStorage(Preferences.cardStyle) private var cardStyle = CardStyle.paper.rawValue

    @State private var sheet: SettingsSheet?
    @State private var confirmSignOut = false

    private enum SettingsSheet: String, Identifiable {
        case voice, time, card
        var id: String { rawValue }
    }

    private let reminderTimes = ["07:00", "08:00", "09:00", "12:00", "15:00", "18:00", "19:00", "20:00", "21:00"]

    private var goal: Int { min(200, max(5, dailyGoal)) }

    private var goalBinding: Binding<Int> {
        Binding(
            get: { goal },
            set: { newValue in
                Haptics.selection()
                dailyGoal = newValue
            }
        )
    }

    var body: some View {
        BonaScreen {
            SettingsSection {
                BonaRow(
                    leading: AnyView(AvatarView(name: model.user.name, size: 60)),
                    title: model.user.name,
                    subtitle: "\(model.user.plan) · \(model.user.email)",
                    chevron: true,
                    action: {
                        model.showFeature(
                            "Account",
                            message: "Profile and billing are managed in the BonaMind web app. This SwiftUI port runs on the sample workspace."
                        )
                    }
                )
            }
            .padding(.horizontal, 16)
            .padding(.top, 6)

            SettingsSection(title: "Study") {
                BonaRow(
                    leading: AnyView(IconTile(symbol: "target", color: Theme.orange)),
                    title: "Daily goal",
                    subtitle: "\(goal) cards a day",
                    showsSeparator: true,
                    trailing: {
                        Stepper(value: goalBinding, in: 5...200, step: 5) {
                            EmptyView()
                        }
                        .labelsHidden()
                        .accessibilityLabel("Daily goal")
                    }
                )

                BonaRow(
                    leading: AnyView(IconTile(symbol: "rectangle.stack.fill", color: Theme.green)),
                    title: "Card style",
                    value: (CardStyle(rawValue: cardStyle) ?? .paper).title,
                    chevron: true,
                    showsSeparator: true,
                    action: {
                        sheet = .card
                    }
                )

                BonaRow(
                    leading: AnyView(IconTile(symbol: "speaker.wave.2.fill", color: Theme.pink)),
                    title: "Read cards aloud",
                    showsSeparator: true,
                    trailing: {
                        Toggle("Read cards aloud", isOn: $textToSpeech)
                            .labelsHidden()
                            .tint(Theme.green)
                    }
                )

                BonaRow(
                    leading: AnyView(IconTile(symbol: "headphones", color: Theme.indigo)),
                    title: "Voice",
                    value: SpeechCatalog.name(for: voice),
                    chevron: true,
                    showsSeparator: true,
                    action: {
                        sheet = .voice
                    }
                )

                BonaRow(
                    leading: AnyView(IconTile(symbol: "sparkles", color: Theme.teal)),
                    title: "Sound effects",
                    trailing: {
                        Toggle("Sound effects", isOn: $soundEffects)
                            .labelsHidden()
                            .tint(Theme.green)
                    }
                )
            }
            .padding(.horizontal, 16)
            .padding(.top, 24)

            SettingsSection(
                title: "Notifications",
                footer: "Reminders are scheduled on this iPhone and work offline."
            ) {
                BonaRow(
                    leading: AnyView(IconTile(symbol: "bell.fill", color: Theme.red)),
                    title: "Daily reminder",
                    showsSeparator: dailyReminder,
                    trailing: {
                        Toggle("Daily reminder", isOn: $dailyReminder)
                            .labelsHidden()
                            .tint(Theme.green)
                    }
                )

                if dailyReminder {
                    BonaRow(
                        leading: AnyView(IconTile(symbol: "clock.fill", color: Theme.blue)),
                        title: "Time",
                        value: timeLabel(reminderTime),
                        chevron: true,
                        showsSeparator: true,
                        action: {
                            sheet = .time
                        }
                    )
                }

                BonaRow(
                    leading: AnyView(IconTile(symbol: "rectangle.stack.fill", color: Theme.tintFill)),
                    title: "Cards due",
                    showsSeparator: true,
                    trailing: {
                        Toggle("Cards due reminder", isOn: $dueReminder)
                            .labelsHidden()
                            .tint(Theme.green)
                    }
                )

                BonaRow(
                    leading: AnyView(IconTile(symbol: "flame.fill", color: Theme.orange)),
                    title: "Streak protection",
                    trailing: {
                        Toggle("Streak protection", isOn: $streakReminder)
                            .labelsHidden()
                            .tint(Theme.green)
                    }
                )
            }
            .padding(.horizontal, 16)
            .padding(.top, 24)

            SettingsSection(title: "Accessibility") {
                BonaRow(
                    leading: AnyView(IconTile(symbol: "moon.fill", color: Color(hex: 0x636366))),
                    title: "Reduce motion",
                    trailing: {
                        Toggle("Reduce motion", isOn: $reduceMotion)
                            .labelsHidden()
                            .tint(Theme.green)
                    }
                )
            }
            .padding(.horizontal, 16)
            .padding(.top, 24)

            SettingsSection {
                BonaRow(
                    leading: AnyView(IconTile(symbol: "gearshape.fill", color: Color(hex: 0x8E8E93))),
                    title: "All Settings",
                    chevron: true,
                    showsSeparator: true,
                    action: {
                        model.showFeature(
                            "All Settings",
                            message: "Advanced settings live in the BonaMind web app. The options on this screen are the ones the iPhone app uses."
                        )
                    }
                )
                BonaRow(
                    leading: AnyView(IconTile(symbol: "star.fill", color: Theme.yellow)),
                    title: "Privacy Policy",
                    chevron: true,
                    action: {
                        model.showFeature(
                            "Privacy Policy",
                            message: "The privacy policy is published on bonamind.com. This sample app does not send any data off the device."
                        )
                    }
                )
            }
            .padding(.horizontal, 16)
            .padding(.top, 24)

            SettingsSection(footer: "BonaMind 2.0.0") {
                BonaRow(title: "Sign Out", destructive: true, action: {
                    confirmSignOut = true
                })
            }
            .padding(.horizontal, 16)
            .padding(.top, 24)
        }
        .navigationTitle("Settings")
        .sheet(item: $sheet) { current in
            switch current {
            case .card:
                ChoiceSheet(
                    title: "Card Style",
                    options: CardStyle.allCases.map {
                        ChoiceOption(value: $0, label: $0.choiceTitle)
                    },
                    selection: Binding(
                        get: { CardStyle(rawValue: cardStyle) ?? .paper },
                        set: { cardStyle = $0.rawValue }
                    )
                )
            case .voice:
                ChoiceSheet(
                    title: "Voice",
                    options: SpeechCatalog.voices.map {
                        ChoiceOption(value: $0.id, label: $0.name)
                    },
                    selection: $voice,
                    footer: "Natural AI voices need a connection and fall back to this iPhone's best built-in voice when offline."
                ) { next in
                    SpeechService.shared.speak(
                        "Hi, I'm Prof. Linnea. This is how I'll read your cards.",
                        voiceID: next == "automatic" ? nil : next
                    )
                }
            case .time:
                ChoiceSheet(
                    title: "Reminder Time",
                    options: reminderTimes.map {
                        ChoiceOption(value: $0, label: timeLabel($0))
                    },
                    selection: $reminderTime
                )
            }
        }
        .alert("Sign Out", isPresented: $confirmSignOut) {
            Button("Sign Out", role: .destructive) {
                Haptics.success()
                onSignOut()
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("You'll return to the welcome screen. Your sample workspace stays on this device.")
        }
        .onChange(of: reduceMotion) {
            Haptics.selection()
        }
    }

    /// "09:00" → "9:00 AM" in the device's locale.
    private func timeLabel(_ value: String) -> String {
        let parts = value.split(separator: ":").compactMap { Int($0) }
        var components = DateComponents()
        components.hour = parts.first ?? 9
        components.minute = parts.count > 1 ? parts[1] : 0
        guard let date = Calendar.current.date(from: components) else { return value }
        return date.formatted(date: .omitted, time: .shortened)
    }
}

#Preview {
    NavigationStack {
        SettingsView(model: AppModel()) {}
    }
    .preferredColorScheme(.dark)
}
