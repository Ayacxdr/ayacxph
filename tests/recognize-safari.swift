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
    // invitation. On the verified start page focus the empty address bar.
    // Cmd+L can lock the simulator instead. Never tap a loaded website.
    let labels = strings.map { $0.lowercased() }
    var control: VNRecognizedTextObservation?
    if url.lastPathComponent == "onboarding.png", labels.contains("turn on locked private browsing") {
        control = results.first { $0.topCandidates(1).first?.string.lowercased() == "not now" }
    }
    if url.lastPathComponent == "private-start.png", labels.contains("private browsing"),
       !labels.contains("locked private browsing") {
        control = results.first {
            let label = $0.topCandidates(1).first?.string.lowercased() ?? ""
            return label.contains("search or enter") || label.hasSuffix("search")
        }
    }
    if let control = control,
       let app = NSWorkspace.shared.frontmostApplication,
       app.bundleIdentifier == "com.apple.iphonesimulator",
       let windows = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]],
       let window = windows.first(where: {
           ($0["kCGWindowOwnerPID"] as? NSNumber)?.int32Value == app.processIdentifier && $0["kCGWindowLayer"] as? Int == 0
       }), let bounds = window["kCGWindowBounds"] as? [String: CGFloat],
       let x = bounds["X"], let y = bounds["Y"], let w = bounds["Width"], let h = bounds["Height"],
       h > w {
        let point = CGPoint(x: x + w / 2, y: y + h - 0.042 * w - control.boundingBox.midY * (h - 52 - 0.084 * w))
        for type: CGEventType in [.leftMouseDown, .leftMouseUp] {
            CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: point,
                    mouseButton: .left)?.post(tap: .cghidEventTap)
            usleep(70000)
        }
    }
    let data = try JSONEncoder().encode(strings)
    print(String(decoding: data, as: UTF8.self))
}
