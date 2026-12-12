import Foundation
import Speech

func finish(_ object: [String: Any], code: Int32) -> Never {
    if let data = try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys]),
       let line = String(data: data, encoding: .utf8) {
        print(line)
    }
    exit(code)
}

guard CommandLine.arguments.count > 1 else {
    finish(["error": "Audio file path is required."], code: 2)
}
let audioURL = URL(fileURLWithPath: CommandLine.arguments[1])
guard FileManager.default.fileExists(atPath: audioURL.path) else {
    finish(["error": "Audio file was not found."], code: 2)
}

let authorization = DispatchSemaphore(value: 0)
var authorizationStatus: SFSpeechRecognizerAuthorizationStatus = .notDetermined
SFSpeechRecognizer.requestAuthorization { status in
    authorizationStatus = status
    authorization.signal()
}
_ = authorization.wait(timeout: .now() + 15)
guard authorizationStatus == .authorized else {
    finish(["error": "macOS Speech Recognition permission is not authorized. Allow Speech Recognition for the app or Terminal, then try again."], code: 3)
}
guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")), recognizer.isAvailable else {
    finish(["error": "Apple Speech Recognition is unavailable for English on this Mac."], code: 4)
}
guard recognizer.supportsOnDeviceRecognition else {
    finish(["error": "This Mac does not report an on-device English speech model. MycoMind will not send audio to a cloud transcription service."], code: 4)
}

let request = SFSpeechURLRecognitionRequest(url: audioURL)
request.shouldReportPartialResults = false
request.requiresOnDeviceRecognition = true
request.taskHint = .dictation
let completed = DispatchSemaphore(value: 0)
var finalText = ""
var finalError: String?
let task = recognizer.recognitionTask(with: request) { result, error in
    if let result = result, result.isFinal {
        finalText = result.bestTranscription.formattedString
        completed.signal()
    } else if let error = error {
        finalError = error.localizedDescription
        completed.signal()
    }
}
if completed.wait(timeout: .now() + 40) == .timedOut {
    task.cancel()
    finish(["error": "Speech recognition timed out. Try a shorter recording."], code: 5)
}
if let error = finalError {
    finish(["error": error], code: 6)
}
finish(["text": finalText], code: 0)
