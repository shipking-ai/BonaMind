import Foundation

enum Rating: String, CaseIterable, Codable, Identifiable, Sendable {
    case again
    case hard
    case good
    case easy

    var id: String { rawValue }

    var title: String {
        switch self {
        case .again: return "Again"
        case .hard: return "Hard"
        case .good: return "Good"
        case .easy: return "Easy"
        }
    }
}

struct Deck: Identifiable, Hashable, Codable, Sendable {
    var id: String
    var title: String
    var description: String
    var createdAt: Date
    var cardCount: Int
}

struct StudyCard: Identifiable, Hashable, Codable, Sendable {
    var id: String
    var deckId: String
    var front: String
    var back: String
    var repetition: Int
    var lapses: Int
    var nextReview: Date
    var lastReviewed: Date?
    /// Last scheduled interval in days. Nil on cards that have never been rated.
    var interval: Double?
}

struct UserProfile: Hashable, Sendable {
    var id: String
    var name: String
    var email: String
    var plan: String
    var streak: Int
    var streakFreezes: Int
    var joinedDate: Date
}

enum DeckFilter: String, CaseIterable, Identifiable {
    case all
    case due
    case mastered

    var id: String { rawValue }

    var title: String {
        switch self {
        case .all: return "All"
        case .due: return "Due"
        case .mastered: return "Mastered"
        }
    }
}

enum CardStyle: String, CaseIterable, Identifiable {
    case paper
    case glass

    var id: String { rawValue }

    var title: String {
        switch self {
        case .paper: return "Paper"
        case .glass: return "Glass"
        }
    }

    var choiceTitle: String {
        switch self {
        case .paper: return "Paper — BonaMind's index card"
        case .glass: return "Glass — dark, lit in the deck's colour"
        }
    }
}

enum LinneaMode: String, CaseIterable, Identifiable {
    case talk
    case notebook
    case cards

    var id: String { rawValue }

    var title: String {
        switch self {
        case .talk: return "Talk"
        case .notebook: return "Notebook"
        case .cards: return "Cards"
        }
    }
}

enum AppTab: String, CaseIterable, Identifiable {
    case today
    case library
    case study
    case linnea
    case settings

    var id: String { rawValue }

    var title: String {
        switch self {
        case .today: return "Today"
        case .library: return "Library"
        case .study: return "Study"
        case .linnea: return "Linnea"
        case .settings: return "Settings"
        }
    }

    var symbol: String {
        switch self {
        case .today: return "house"
        case .library: return "books.vertical"
        case .study: return "brain.head.profile"
        case .linnea: return "bubble.left.and.bubble.right"
        case .settings: return "gearshape"
        }
    }

    var selectedSymbol: String {
        switch self {
        case .today: return "house.fill"
        case .library: return "books.vertical.fill"
        case .study: return "brain.head.profile"
        case .linnea: return "bubble.left.and.bubble.right.fill"
        case .settings: return "gearshape.fill"
        }
    }
}

struct Quiz: Hashable, Sendable {
    var question: String
    var options: [String]
    var correctIndex: Int
    var answeredIndex: Int? = nil
}

struct ChatMessage: Identifiable, Hashable, Sendable {
    enum Role: String, Hashable, Sendable {
        case user
        case assistant
    }

    var id = UUID()
    var role: Role
    var content: String
    var timestamp = Date()
    var hasSaveCard = false
    var quiz: Quiz? = nil
    var savedCard = false
}

struct VoiceOption: Identifiable, Hashable {
    let id: String
    let name: String
}

struct FeatureNotice: Identifiable, Hashable {
    let id = UUID()
    let title: String
    let message: String
}
