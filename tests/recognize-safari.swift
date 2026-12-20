// Local OCR on a fresh Simulator only. No page scripts inspect the browser UI.
import AppKit
import Vision

for file in CommandLine.arguments.dropFirst() {
    let request = VNRecognizeTextRequest()
    request.recognitionLanguages = ["en-US", "es-ES"]
    request.usesLanguageCorrection = false
    let url = URL(fileURLWithPath: file)
    try VNImageRequestHandler(url: url, options: [:]).perform([request])
    let results = request.results ?? []
    let strings = results.compactMap { $0.topCandidates(1).first?.string }
    // The disposable simulator may show a first-use invitation to configure
    // Face ID for locking tabs. Leave settings untouched and dismiss only that
    // invitation. Never click on a website or on the privacy protections UI.
    if url.lastPathComponent == "onboarding.png",
       strings.map({ $0.lowercased() }).contains("turn on locked private browsing"),
       let later = results.first(where: { $0.topCandidates(1).first?.string.lowercased() == "not now" }),
       let app = NSWorkspace.shared.frontmostApplication,
       app.bundleIdentifier == "com.apple.iphonesimulator",
       let windows = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]],
       let window = windows.first(where: {
           ($0["kCGWindowOwnerPID"] as? NSNumber)?.int32Value == app.processIdentifier && $0["kCGWindowLayer"] as? Int == 0
       }), let bounds = window["kCGWindowBounds"] as? [String: CGFloat],
       let x = bounds["X"], let y = bounds["Y"], let w = bounds["Width"], let h = bounds["Height"],
       h > w, later.boundingBox.midY < 0.25 {
        let point = CGPoint(x: x + w / 2, y: y + h - 0.042 * w - later.boundingBox.midY * (h - 52 - 0.084 * w))
        for type: CGEventType in [.leftMouseDown, .leftMouseUp] {
            CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: point,
                    mouseButton: .left)?.post(tap: .cghidEventTap)
            usleep(70000)
        }
    }
    let data = try JSONEncoder().encode(strings)
    print(String(decoding: data, as: UTF8.self))
}
