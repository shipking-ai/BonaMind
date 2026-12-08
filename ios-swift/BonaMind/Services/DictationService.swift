import AVFoundation
import Combine
import Foundation
import Speech

/// Push-to-talk dictation for Prof. Linnea. Holds the microphone open only
/// while the button is pressed, reports permission problems politely, and
/// falls back to the keyboard when the device cannot listen.
@MainActor
final class DictationService: ObservableObject {
    @Published private(set) var isListening = false
    @Published private(set) var transcript = ""
    @Published private(set) var failureMessage: String?

    private let recognizer = SFSpeechRecognizer(locale: Locale.current)
    private let engine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var tapInstalled = false
    private var cancelled = false

    func start() {
        guard !isListening else { return }
        transcript = ""
        failureMessage = nil
        cancelled = false

        SFSpeechRecognizer.requestAuthorization { [weak self] status in
            Task { @MainActor in
                guard let self else { return }
                guard status == .authorized else {
                    self.failureMessage = "Speech recognition isn't allowed. Enable it in Settings, or type instead."
                    return
                }
                AVAudioApplication.requestRecordPermission { granted in
                    Task { @MainActor in
                        guard granted else {
                            self.failureMessage = "Microphone access isn't allowed. Enable it in Settings, or type instead."
                            return
                        }
                        self.beginRecording()
                    }
                }
            }
        }
    }

    func stop() {
        cancelled = true
        guard isListening else { return }
        finish()
    }

    private func beginRecording() {
        guard !cancelled else { return }
        guard let recognizer, recognizer.isAvailable else {
            failureMessage = "Dictation isn't available right now. Type your question instead."
            return
        }

        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try session.setActive(true, options: .notifyOthersOnDeactivation)

            let request = SFSpeechAudioBufferRecognitionRequest()
            request.shouldReportPartialResults = true
            if recognizer.supportsOnDeviceRecognition {
                request.requiresOnDeviceRecognition = true
            }
            self.request = request

            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard format.channelCount > 0, format.sampleRate > 0 else {
                failureMessage = "No microphone is available. Type your question instead."
                cleanup()
                return
            }

            input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
                request.append(buffer)
            }
            tapInstalled = true
            engine.prepare()
            try engine.start()
            isListening = true

            task = recognizer.recognitionTask(with: request) { [weak self] result, error in
                Task { @MainActor in
                    guard let self else { return }
                    if let result {
                        self.transcript = result.bestTranscription.formattedString
                        if result.isFinal {
                            self.finish()
                        }
                    }
                    if error != nil {
                        self.finish()
                    }
                }
            }
        } catch {
            failureMessage = "Microphone access failed. Type your question instead."
            cleanup()
        }
    }

    private func finish() {
        cleanup()
        isListening = false
    }

    private func cleanup() {
        if engine.isRunning {
            engine.stop()
        }
        if tapInstalled {
            engine.inputNode.removeTap(onBus: 0)
            tapInstalled = false
        }
        task?.cancel()
        task = nil
        request = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
