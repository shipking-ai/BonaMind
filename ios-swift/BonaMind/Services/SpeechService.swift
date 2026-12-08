import AVFoundation
import Combine
import Foundation

/// A small wrapper around `AVSpeechSynthesizer` for card read-aloud and
/// Linnea's captions. It publishes whether a voice is currently playing so
/// the orb can pulse with it.
@MainActor
final class SpeechService: NSObject, ObservableObject, AVSpeechSynthesizerDelegate {
    static let shared = SpeechService()

    @Published private(set) var isSpeaking = false

    private let synthesizer = AVSpeechSynthesizer()

    override private init() {
        super.init()
        synthesizer.delegate = self
    }

    func speak(_ text: String, voiceID: String? = nil) {
        stop()
        let clean = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }

        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
        try? session.setActive(true, options: [])

        let utterance = AVSpeechUtterance(string: clean)
        utterance.rate = AVSpeechUtteranceDefaultSpeechRate
        utterance.pitchMultiplier = 1.02
        if let voiceID, let voice = AVSpeechSynthesisVoice(identifier: voiceID) {
            utterance.voice = voice
        } else {
            utterance.voice = AVSpeechSynthesisVoice(language: Locale.preferredLanguages.first ?? "en-US")
        }
        synthesizer.speak(utterance)
    }

    func stop() {
        if synthesizer.isSpeaking {
            synthesizer.stopSpeaking(at: .immediate)
        }
        isSpeaking = false
    }

    nonisolated func speechSynthesizer(
        _ synthesizer: AVSpeechSynthesizer,
        didStart utterance: AVSpeechUtterance
    ) {
        Task { @MainActor in isSpeaking = true }
    }

    nonisolated func speechSynthesizer(
        _ synthesizer: AVSpeechSynthesizer,
        didFinish utterance: AVSpeechUtterance
    ) {
        Task { @MainActor in isSpeaking = false }
    }

    nonisolated func speechSynthesizer(
        _ synthesizer: AVSpeechSynthesizer,
        didCancel utterance: AVSpeechUtterance
    ) {
        Task { @MainActor in isSpeaking = false }
    }
}

struct VoiceChoice: Identifiable, Hashable {
    let id: String
    let name: String
}

enum SpeechCatalog {
    /// "Automatic" plus this device's English voices, enhanced ones first.
    static let voices: [VoiceChoice] = {
        var seen = Set<String>()
        let systemVoices = AVSpeechSynthesisVoice.speechVoices()
            .filter { $0.language.hasPrefix("en") }
            .sorted { lhs, rhs in
                if lhs.quality.rawValue != rhs.quality.rawValue {
                    return lhs.quality.rawValue > rhs.quality.rawValue
                }
                return lhs.name < rhs.name
            }
            .compactMap { voice -> VoiceChoice? in
                guard seen.insert(voice.name).inserted else { return nil }
                return VoiceChoice(id: voice.identifier, name: voice.name)
            }
        return [VoiceChoice(id: "automatic", name: "Automatic")]
            + Array(systemVoices.prefix(12))
    }()

    static func name(for id: String) -> String {
        voices.first { $0.id == id }?.name ?? "Automatic"
    }
}
