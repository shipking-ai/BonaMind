import Foundation

/// UserDefaults keys shared with the web and Android settings. Keeping the
/// names identical makes cross-platform documentation and debugging simpler.
enum Preferences {
    static let dailyGoal = "bonamind_dailyGoal"
    static let textToSpeech = "bonamind_textToSpeech"
    static let soundEffects = "bonamind_soundEffects"
    static let voice = "bonamind_voice"
    static let dailyReminder = "bonamind_dailyReminder"
    static let reminderTime = "bonamind_reminderTime"
    static let dueReminder = "bonamind_dueReminder"
    static let streakReminder = "bonamind_streakReminder"
    static let reduceMotion = "bonamind_reduceMotion"
    static let cardStyle = "bonamind_iosCardStyle"
    static let chatMode = "bonamind_auraChatMode"
    static let welcomeSeen = "bonamind_swift_welcomeSeen"

    static let defaultDailyGoal = 20
    static let defaultReminderTime = "09:00"
}
