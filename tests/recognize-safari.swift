// Local OCR on a fresh Simulator only. No page scripts inspect the browser UI.
import Foundation
import Vision

for file in CommandLine.arguments.dropFirst() {
    let request = VNRecognizeTextRequest()
    request.recognitionLanguages = ["en-US", "es-ES"]
    request.usesLanguageCorrection = false
    let url = URL(fileURLWithPath: file)
    try VNImageRequestHandler(url: url, options: [:]).perform([request])
    let strings = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    let data = try JSONEncoder().encode(strings)
    print(String(decoding: data, as: UTF8.self))
}
