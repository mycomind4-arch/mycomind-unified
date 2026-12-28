import AppKit
import ApplicationServices
import CoreGraphics
import CryptoKit
import Foundation

func emit(_ object: [String: Any], exitCode: Int32 = 0) -> Never {
    let data = (try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])) ?? Data("{}".utf8)
    FileHandle.standardOutput.write(data)
    FileHandle.standardOutput.write(Data([0x0A]))
    exit(exitCode)
}

func accessibilityTrusted() -> Bool { AXIsProcessTrusted() }

func stringAttribute(_ element: AXUIElement, _ attribute: String) -> String? {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, attribute as CFString, &value) == .success else { return nil }
    if let string = value as? String { return string }
    if let number = value as? NSNumber { return number.stringValue }
    return nil
}

func textValueFingerprint(_ element: AXUIElement) -> String? {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, kAXValueAttribute as CFString, &value) == .success,
          let text = value as? String else { return nil }
    return SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
}

func elementAttribute(_ element: AXUIElement, _ attribute: String) -> AXUIElement? {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, attribute as CFString, &value) == .success,
          let result = value,
          CFGetTypeID(result) == AXUIElementGetTypeID() else { return nil }
    return (result as! AXUIElement)
}

func accessibilityWindowID(_ element: AXUIElement) -> UInt32? {
    var ownerPID: pid_t = 0
    guard AXUIElementGetPid(element, &ownerPID) == .success,
          stringAttribute(element, kAXRoleAttribute as String) == "AXWindow" else { return nil }
    let appWindows = children(AXUIElementCreateApplication(ownerPID)).filter {
        stringAttribute($0, kAXRoleAttribute as String) == "AXWindow"
    }
    let cgWindows = (CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]]) ?? []
    let ownedWindows = cgWindows.filter {
        ($0[kCGWindowOwnerPID as String] as? Int) == Int(ownerPID)
            && ($0[kCGWindowLayer as String] as? Int ?? 1) == 0
    }
    func matchesGeometry(_ axWindow: AXUIElement, _ cgWindow: [String: Any]) -> Bool {
        guard let axBounds = elementBounds(axWindow),
              let bounds = cgWindow[kCGWindowBounds as String] as? [String: Any],
              let x = bounds["X"] as? CGFloat, let y = bounds["Y"] as? CGFloat,
              let width = bounds["Width"] as? CGFloat, let height = bounds["Height"] as? CGFloat else { return false }
        return abs(x - (axBounds["x"] ?? .nan)) <= 10
            && abs(y - (axBounds["y"] ?? .nan)) <= 10
            && abs(width - (axBounds["width"] ?? .nan)) <= 10
            && abs(height - (axBounds["height"] ?? .nan)) <= 10
    }
    // AX windows and CG windows are both returned front-to-back. Preserve that
    // ordering when multiple same-sized Chrome windows overlap; geometry alone
    // is not unique in that common case.
    let visibleAXWindows = appWindows.filter { axWindow in
        ownedWindows.contains { matchesGeometry(axWindow, $0) }
    }
    guard let axIndex = visibleAXWindows.firstIndex(where: { CFEqual($0, element) }),
          axIndex < ownedWindows.count,
          matchesGeometry(element, ownedWindows[axIndex]) else { return nil }
    return ownedWindows[axIndex][kCGWindowNumber as String] as? UInt32
}

func elementBounds(_ element: AXUIElement) -> [String: Double]? {
    var positionValue: CFTypeRef?
    var sizeValue: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, kAXPositionAttribute as CFString, &positionValue) == .success,
          AXUIElementCopyAttributeValue(element, kAXSizeAttribute as CFString, &sizeValue) == .success,
          let positionValue, let sizeValue,
          CFGetTypeID(positionValue) == AXValueGetTypeID(),
          CFGetTypeID(sizeValue) == AXValueGetTypeID() else { return nil }
    var origin = CGPoint.zero
    var size = CGSize.zero
    guard AXValueGetValue(positionValue as! AXValue, .cgPoint, &origin),
          AXValueGetValue(sizeValue as! AXValue, .cgSize, &size),
          size.width >= 0, size.height >= 0,
          size.width <= 10000, size.height <= 10000 else { return nil }
    return ["x": Double(origin.x), "y": Double(origin.y), "width": Double(size.width), "height": Double(size.height)]
}

func children(_ element: AXUIElement) -> [AXUIElement] {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, kAXChildrenAttribute as CFString, &value) == .success,
          let array = value as? [AXUIElement] else { return [] }
    return array
}

func actions(_ element: AXUIElement) -> [String] {
    var names: CFArray?
    guard AXUIElementCopyActionNames(element, &names) == .success, let names else { return [] }
    return names as! [String]
}

func postNativeKey(_ keyCode: CGKeyCode, flags: CGEventFlags = []) -> Bool {
    guard let source = CGEventSource(stateID: .hidSystemState),
          let keyDown = CGEvent(keyboardEventSource: source, virtualKey: keyCode, keyDown: true),
          let keyUp = CGEvent(keyboardEventSource: source, virtualKey: keyCode, keyDown: false) else { return false }
    keyDown.flags = flags
    keyUp.flags = flags
    keyDown.post(tap: .cghidEventTap)
    Thread.sleep(forTimeInterval: 0.025)
    keyUp.post(tap: .cghidEventTap)
    return true
}

func postNativeText(_ text: String) -> Bool {
    guard let source = CGEventSource(stateID: .hidSystemState) else { return false }
    let units = Array(text.utf16)
    if units.isEmpty { return postNativeKey(51) }
    var start = 0
    while start < units.count {
        var end = min(start + 16, units.count)
        if end < units.count && end > start {
            let last = units[end - 1]
            if last >= 0xD800 && last <= 0xDBFF { end -= 1 }
        }
        guard end > start else { return false }
        let chunk = Array(units[start..<end])
        guard let keyDown = CGEvent(keyboardEventSource: source, virtualKey: 0, keyDown: true),
              let keyUp = CGEvent(keyboardEventSource: source, virtualKey: 0, keyDown: false) else { return false }
        chunk.withUnsafeBufferPointer { buffer in
            if let base = buffer.baseAddress {
                keyDown.keyboardSetUnicodeString(stringLength: buffer.count, unicodeString: base)
            }
        }
        keyDown.post(tap: .cghidEventTap)
        Thread.sleep(forTimeInterval: 0.012)
        keyUp.post(tap: .cghidEventTap)
        Thread.sleep(forTimeInterval: 0.012)
        start = end
    }
    return true
}

func clickNativeElement(_ target: AXUIElement, in window: AXUIElement) -> Bool {
    guard let targetBounds = elementBounds(target), let windowBounds = elementBounds(window) else { return false }
    let x = targetBounds["x"] ?? -1
    let y = targetBounds["y"] ?? -1
    let width = targetBounds["width"] ?? 0
    let height = targetBounds["height"] ?? 0
    let windowX = windowBounds["x"] ?? 0
    let windowY = windowBounds["y"] ?? 0
    let windowWidth = windowBounds["width"] ?? 0
    let windowHeight = windowBounds["height"] ?? 0
    guard width > 0, height > 0,
          x >= windowX, y >= windowY,
          x + width <= windowX + windowWidth,
          y + height <= windowY + windowHeight else { return false }
    let point = CGPoint(x: x + width / 2, y: y + height / 2)
    guard let down = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: point, mouseButton: .left),
          let up = CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: point, mouseButton: .left) else { return false }
    down.post(tap: .cghidEventTap)
    Thread.sleep(forTimeInterval: 0.025)
    up.post(tap: .cghidEventTap)
    Thread.sleep(forTimeInterval: 0.075)
    return true
}

func focusAndTypeNativeText(_ target: AXUIElement, in window: AXUIElement, text: String) -> Bool {
    _ = AXUIElementSetAttributeValue(target, kAXFocusedAttribute as CFString, kCFBooleanTrue)
    guard clickNativeElement(target, in: window) else { return false }
    guard postNativeKey(0, flags: .maskCommand) else { return false }
    Thread.sleep(forTimeInterval: 0.04)
    guard postNativeText(text) else { return false }
    for _ in 0..<25 {
        Thread.sleep(forTimeInterval: 0.08)
        if stringAttribute(target, kAXValueAttribute as String) == text { return true }
    }
    return stringAttribute(target, kAXValueAttribute as String) == text
}

struct TreeBudget { var remaining = 1500 }

func inspectElement(_ element: AXUIElement, path: [Int], depth: Int, budget: inout TreeBudget) -> [String: Any] {
    if budget.remaining <= 0 { return ["truncated": true] }
    budget.remaining -= 1
    let role = stringAttribute(element, kAXRoleAttribute as String) ?? "Unknown"
    let title = stringAttribute(element, kAXTitleAttribute as String)
    let label = stringAttribute(element, kAXDescriptionAttribute as String)
    let help = stringAttribute(element, kAXHelpAttribute as String)
    let identifier = stringAttribute(element, "AXIdentifier")
    let subrole = stringAttribute(element, kAXSubroleAttribute as String)
    var result: [String: Any] = ["path": path, "role": role, "actions": actions(element).filter { ["AXPress", "AXRaise", "AXShowMenu"].contains($0) }]
    if path.count == 1, let windowID = accessibilityWindowID(element) { result["windowId"] = Int(windowID) }
    if let bounds = elementBounds(element) { result["bounds"] = bounds }
    if let title, !title.isEmpty { result["title"] = String(title.prefix(160)) }
    if let label, !label.isEmpty { result["label"] = String(label.prefix(160)) }
    if let help, !help.isEmpty { result["help"] = String(help.prefix(160)) }
    if let identifier, !identifier.isEmpty { result["identifier"] = String(identifier.prefix(160)) }
    if subrole == "AXSecureTextField" { result["valueRedacted"] = true }
    let editableRoles: Set<String> = ["AXTextField", "AXTextArea", "AXComboBox", "AXSearchField"]
    if editableRoles.contains(role) && subrole != "AXSecureTextField", let valueFingerprint = textValueFingerprint(element) {
        result["valueFingerprint"] = valueFingerprint
    }
    if depth < 16 && budget.remaining > 0 {
        let childElements = children(element)
        if !childElements.isEmpty {
            result["children"] = childElements.prefix(50).enumerated().map { index, child in
                inspectElement(child, path: path + [index], depth: depth + 1, budget: &budget)
            }
            if childElements.count > 30 { result["childrenTruncated"] = true }
        }
    } else { result["childrenTruncated"] = true }
    return result
}

func runningApplication(_ requestedName: String) -> NSRunningApplication? {
    NSWorkspace.shared.runningApplications.first { $0.localizedName == requestedName || $0.bundleIdentifier == requestedName }
}

let allowedAppNames: Set<String> = [
    "Google Chrome", "Safari", "Firefox", "Visual Studio Code", "Xcode",
    "Finder", "Preview", "Terminal", "TextEdit", "Activity Monitor",
    "Notes", "Calendar", "Mail", "Pages", "Numbers", "Keynote", "Photos", "Music"
]

let arguments = Array(CommandLine.arguments.dropFirst())
guard let command = arguments.first else { emit(["ok": false, "error": "Missing command. Use status, request-permissions or inspect."], exitCode: 2) }

switch command {
case "request-permissions":
    // This operation is exposed only as an explicit user-invoked tool. macOS
    // owns the consent UI; MycoMind cannot grant or silently bypass TCC.
    let accessibilityOptions = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
    let accessibilityGranted = AXIsProcessTrustedWithOptions(accessibilityOptions)
    let screenCaptureGranted = CGRequestScreenCaptureAccess()
    emit(["ok": true, "accessibilityTrusted": accessibilityGranted, "screenCaptureTrusted": screenCaptureGranted,
          "message": "macOS permission prompts were requested. If either permission remains unavailable, enable MyCoMind Desktop Bridge manually in System Settings > Privacy & Security, then restart MyCoMind Desktop Bridge and check status again."])
case "status":
    let trusted = accessibilityTrusted()
    let screenCaptureTrusted = CGPreflightScreenCaptureAccess()
    emit(["ok": true, "platform": "macos", "accessibilityTrusted": trusted, "permission": trusted ? "granted" : "required", "screenCaptureTrusted": screenCaptureTrusted, "screenCapturePermission": screenCaptureTrusted ? "granted" : "required", "helperBundleIdentifier": Bundle.main.bundleIdentifier ?? "unknown"])
case "inspect":
    guard arguments.count >= 2 else { emit(["ok": false, "error": "inspect requires an allowlisted app name."], exitCode: 2) }
    guard allowedAppNames.contains(arguments[1]) else { emit(["ok": false, "error": "App is not in the native bridge allowlist."], exitCode: 2) }
    guard accessibilityTrusted() else {
        emit(["ok": false, "status": "permission_required", "permission": "accessibility", "message": "Enable MycoMind Desktop Bridge in macOS System Settings > Privacy & Security > Accessibility, then retry."])
    }
    let requestedName = arguments[1]
    guard let app = runningApplication(requestedName) else { emit(["ok": true, "app": requestedName, "running": false, "windows": [] as [Any]]) }
    let appElement = AXUIElementCreateApplication(app.processIdentifier)
    var enhancedAccessibilityEnabled = false
    if ["Google Chrome", "Safari", "Firefox"].contains(requestedName) {
        let attribute = "AXEnhancedUserInterface" as CFString
        let currentValue = stringAttribute(appElement, attribute as String)?.lowercased() ?? ""
        if currentValue == "1" || currentValue == "true" {
            enhancedAccessibilityEnabled = true
        } else {
            // Chromium accepts this request asynchronously. Its setter may return
            // kAXErrorNotImplemented even when the request is applied, so verify
            // the read-back and allow the renderer tree time to populate.
            _ = AXUIElementSetAttributeValue(appElement, attribute, kCFBooleanTrue)
            for _ in 0..<25 {
                Thread.sleep(forTimeInterval: 0.1)
                let value = stringAttribute(appElement, attribute as String)?.lowercased() ?? ""
                if value == "1" || value == "true" { enhancedAccessibilityEnabled = true }
            }
        }
    }
    let windowElements = children(appElement)
    let windowResults = windowElements.prefix(20).enumerated().map { index, window in
        var budget = TreeBudget()
        return inspectElement(window, path: [index], depth: 0, budget: &budget)
    }
    emit(["ok": true, "app": requestedName, "running": true, "pid": app.processIdentifier, "bundleIdentifier": app.bundleIdentifier ?? "", "frontmost": app.isActive, "windowCount": windowElements.count, "windows": windowResults, "enhancedAccessibilityEnabled": enhancedAccessibilityEnabled, "limits": ["maxWindows": 20, "maxDepth": 16, "maxElementsPerWindow": 3000]])
case "raise":
    guard arguments.count >= 5 else { emit(["ok": false, "error": "raise requires an allowlisted app, window index and inspected window fingerprint."], exitCode: 2) }
    let requestedName = arguments[1]
    guard allowedAppNames.contains(requestedName) else { emit(["ok": false, "error": "App is not in the native bridge allowlist."], exitCode: 2) }
    guard accessibilityTrusted() else {
        emit(["ok": false, "status": "permission_required", "permission": "accessibility", "message": "Enable MyCoMind Desktop Bridge in macOS System Settings > Privacy & Security > Accessibility, then retry."])
    }
    guard let windowIndex = Int(arguments[2]), windowIndex >= 0 && windowIndex < 20 else {
        emit(["ok": false, "error": "Window index must be between 0 and 19."], exitCode: 2)
    }
    guard let app = runningApplication(requestedName) else { emit(["ok": false, "error": "The requested application is not running."], exitCode: 1) }
    let appWindows = children(AXUIElementCreateApplication(app.processIdentifier))
    guard windowIndex < appWindows.count else { emit(["ok": false, "error": "The selected window no longer exists. Inspect the app again."], exitCode: 1) }
    let selectedWindow = appWindows[windowIndex]
    let currentTitle = stringAttribute(selectedWindow, kAXTitleAttribute as String) ?? ""
    let currentIdentifier = stringAttribute(selectedWindow, "AXIdentifier") ?? ""
    guard currentTitle == arguments[3] && currentIdentifier == arguments[4] else {
        emit(["ok": false, "error": "The target window changed after inspection. Inspect the app again."], exitCode: 1)
    }
    guard actions(selectedWindow).contains("AXRaise") else {
        emit(["ok": false, "error": "macOS does not expose a raise action for this window."], exitCode: 1)
    }
    let result = AXUIElementPerformAction(selectedWindow, kAXRaiseAction as CFString)
    guard result == .success else { emit(["ok": false, "error": "macOS rejected the window raise action.", "axError": result.rawValue], exitCode: 1) }
    emit(["ok": true, "app": requestedName, "windowIndex": windowIndex, "windowTitle": currentTitle, "raised": true])
case "screenshot":
    guard arguments.count >= 3 else { emit(["ok": false, "error": "screenshot requires an allowlisted app name and window index."], exitCode: 2) }
    let requestedName = arguments[1]
    guard allowedAppNames.contains(requestedName) else { emit(["ok": false, "error": "App is not in the native bridge allowlist."], exitCode: 2) }
    guard accessibilityTrusted() else {
        emit(["ok": false, "status": "permission_required", "permission": "accessibility", "message": "Enable MycoMind Desktop Bridge in macOS System Settings > Privacy & Security > Accessibility, then retry."])
    }
    guard CGPreflightScreenCaptureAccess() else {
        emit(["ok": false, "status": "permission_required", "permission": "screen_capture", "message": "Enable MycoMind Desktop Bridge in macOS System Settings > Privacy & Security > Screen Recording. MycoMind does not request or grant this permission automatically."])
    }
    guard let windowIndex = Int(arguments[2]), windowIndex >= 0 && windowIndex < 20 else {
        emit(["ok": false, "error": "Window index must be between 0 and 19."], exitCode: 2)
    }
    guard let app = runningApplication(requestedName) else { emit(["ok": false, "error": "The requested application is not running."], exitCode: 1) }
    let appWindows = children(AXUIElementCreateApplication(app.processIdentifier))
    guard windowIndex < appWindows.count else { emit(["ok": false, "error": "The selected window no longer exists. Inspect the app again."], exitCode: 1) }
    let selectedWindow = appWindows[windowIndex]
    let selectedTitle = stringAttribute(selectedWindow, kAXTitleAttribute as String) ?? ""
    guard let windowNumber = accessibilityWindowID(selectedWindow) else {
        emit(["ok": false, "error": "The selected accessibility window could not be mapped unambiguously by its owner, geometry and title. Inspect the app again and ensure its window is visible."], exitCode: 1)
    }
    guard let image = CGWindowListCreateImage(.null, .optionIncludingWindow, CGWindowID(windowNumber), [.bestResolution]) else {
        emit(["ok": false, "error": "macOS did not provide a screenshot for the selected window."], exitCode: 1)
    }
    let bitmap = NSBitmapImageRep(cgImage: image)
    guard let jpeg = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.82]) else {
        emit(["ok": false, "error": "The selected window screenshot could not be encoded as JPEG."], exitCode: 1)
    }
    emit(["ok": true, "app": requestedName, "windowIndex": windowIndex, "windowTitle": selectedTitle, "windowId": windowNumber, "width": image.width, "height": image.height, "mimeType": "image/jpeg", "imageBase64": jpeg.base64EncodedString()])
case "press":
    guard arguments.count >= 4 else { emit(["ok": false, "error": "press requires an allowlisted app name, accessibility path and inspected fingerprint."], exitCode: 2) }
    let requestedName = arguments[1]
    guard allowedAppNames.contains(requestedName) else { emit(["ok": false, "error": "App is not in the native bridge allowlist."], exitCode: 2) }
    guard accessibilityTrusted() else {
        emit(["ok": false, "status": "permission_required", "permission": "accessibility", "message": "Enable MycoMind Desktop Bridge in macOS System Settings > Privacy & Security > Accessibility, then retry."])
    }
    let path = arguments[2].split(separator: ",").compactMap { Int($0) }
    guard let fingerprintData = Data(base64Encoded: arguments[3]),
          let expected = (try? JSONSerialization.jsonObject(with: fingerprintData)) as? [String: String] else {
        emit(["ok": false, "error": "The inspected accessibility fingerprint is invalid."], exitCode: 2)
    }
    guard path.count >= 2 && path.count <= 17 && path.allSatisfy({ $0 >= 0 && $0 <= 49 }) else {
        emit(["ok": false, "error": "The accessibility path is invalid or exceeds its bounds."], exitCode: 2)
    }
    guard let app = runningApplication(requestedName) else { emit(["ok": false, "error": "The requested application is not running."], exitCode: 1) }
    let appElement = AXUIElementCreateApplication(app.processIdentifier)
    let windowElements = children(appElement)
    let selectedWindow: AXUIElement
    let currentWindowIndex: Int
    if let idString = expected["windowId"], !idString.isEmpty, let stableWindowID = UInt32(idString) {
        let matches = windowElements.enumerated().filter { entry in
            stringAttribute(entry.element, kAXRoleAttribute as String) == "AXWindow"
                && accessibilityWindowID(entry.element) == stableWindowID
                && (stringAttribute(entry.element, kAXTitleAttribute as String) ?? "") == (expected["windowTitle"] ?? "")
                && (stringAttribute(entry.element, "AXIdentifier") ?? "") == (expected["windowIdentifier"] ?? "")
        }
        guard matches.count == 1 else { emit(["ok": false, "error": "The stable macOS window ID no longer matches exactly one inspected window. Inspect again and request fresh approval."], exitCode: 1) }
        selectedWindow = matches[0].element
        currentWindowIndex = matches[0].offset
    } else {
        guard path[0] < windowElements.count else { emit(["ok": false, "error": "The window index is no longer valid. Inspect the app again."], exitCode: 1) }
        selectedWindow = windowElements[path[0]]
        currentWindowIndex = path[0]
    }
    var windowFingerprint = [
        "windowTitle": stringAttribute(selectedWindow, kAXTitleAttribute as String) ?? "",
        "windowIdentifier": stringAttribute(selectedWindow, "AXIdentifier") ?? ""
    ]
    if let expectedWindowID = expected["windowId"] {
        windowFingerprint["windowId"] = expectedWindowID.isEmpty ? "" : String(accessibilityWindowID(selectedWindow) ?? 0)
    }
    guard expected["windowTitle"] == windowFingerprint["windowTitle"]
        && expected["windowIdentifier"] == windowFingerprint["windowIdentifier"]
        && (expected["windowId"] == nil || expected["windowId"] == windowFingerprint["windowId"]) else {
        emit(["ok": false, "error": "The target window changed after approval was requested. Inspect again and request fresh approval."], exitCode: 1)
    }
    var target = selectedWindow
    for childIndex in path.dropFirst() {
        let nested = children(target)
        guard childIndex < nested.count else { emit(["ok": false, "error": "The accessibility path changed. Inspect the app again before requesting another approval."], exitCode: 1) }
        target = nested[childIndex]
    }
    let role = stringAttribute(target, kAXRoleAttribute as String) ?? "Unknown"
    var currentFingerprint: [String: String] = [:]
    currentFingerprint["role"] = role
    currentFingerprint["title"] = stringAttribute(target, kAXTitleAttribute as String) ?? ""
    currentFingerprint["label"] = stringAttribute(target, kAXDescriptionAttribute as String) ?? ""
    currentFingerprint["help"] = stringAttribute(target, kAXHelpAttribute as String) ?? ""
    currentFingerprint["identifier"] = stringAttribute(target, "AXIdentifier") ?? ""
    currentFingerprint["windowTitle"] = windowFingerprint["windowTitle"] ?? ""
    currentFingerprint["windowIdentifier"] = windowFingerprint["windowIdentifier"] ?? ""
    if let expectedWindowID = expected["windowId"] {
        currentFingerprint["windowId"] = expectedWindowID.isEmpty ? "" : String(accessibilityWindowID(selectedWindow) ?? 0)
    }
    guard currentFingerprint == expected else {
        emit(["ok": false, "error": "The UI control changed after approval was requested. Inspect again and request fresh approval."], exitCode: 1)
    }
    let allowedRoles: Set<String> = ["AXButton", "AXCheckBox", "AXRadioButton", "AXPopUpButton", "AXMenuButton", "AXMenuItem", "AXTab", "AXLink", "AXDisclosureTriangle"]
    guard allowedRoles.contains(role) && actions(target).contains("AXPress") else {
        emit(["ok": false, "error": "Only an explicitly exposed press action on an approved control role can be invoked."], exitCode: 1)
    }
    let result = AXUIElementPerformAction(target, kAXPressAction as CFString)
    guard result == .success else { emit(["ok": false, "error": "macOS rejected the approved accessibility press action.", "axError": result.rawValue], exitCode: 1) }
    emit(["ok": true, "app": requestedName, "role": role, "path": [currentWindowIndex] + Array(path.dropFirst()), "windowId": windowFingerprint["windowId"] ?? "", "action": "AXPress", "performed": true, "fingerprint": currentFingerprint])
case "set-value":
    guard arguments.count >= 5 else { emit(["ok": false, "error": "set-value requires an allowlisted app, accessibility path, inspected field fingerprint and text."], exitCode: 2) }
    let requestedName = arguments[1]
    guard allowedAppNames.contains(requestedName) else { emit(["ok": false, "error": "App is not in the native bridge allowlist."], exitCode: 2) }
    guard accessibilityTrusted() else {
        emit(["ok": false, "status": "permission_required", "permission": "accessibility", "message": "Enable MyCoMind Desktop Bridge in macOS System Settings > Privacy & Security > Accessibility, then retry."])
    }
    let path = arguments[2].split(separator: ",").compactMap { Int($0) }
    guard let fingerprintData = Data(base64Encoded: arguments[3]),
          let expected = (try? JSONSerialization.jsonObject(with: fingerprintData)) as? [String: String],
          let textData = Data(base64Encoded: arguments[4]),
          let text = String(data: textData, encoding: .utf8),
          textData.count <= 10000, !text.contains("\0") else {
        emit(["ok": false, "error": "The text-entry payload or inspected field fingerprint is invalid or exceeds 10 KB."], exitCode: 2)
    }
    guard path.count >= 2 && path.count <= 17 && path.allSatisfy({ $0 >= 0 && $0 <= 49 }) else {
        emit(["ok": false, "error": "The accessibility path is invalid or exceeds its bounds."], exitCode: 2)
    }
    guard let app = runningApplication(requestedName) else { emit(["ok": false, "error": "The requested application is not running."], exitCode: 1) }
    let appElement = AXUIElementCreateApplication(app.processIdentifier)
    let windowElements = children(appElement)
    guard let idString = expected["windowId"], let stableWindowID = UInt32(idString), stableWindowID > 0 else {
        emit(["ok": false, "error": "Text entry requires a stable inspected macOS window ID."], exitCode: 2)
    }
    let matches = windowElements.enumerated().filter { entry in
        stringAttribute(entry.element, kAXRoleAttribute as String) == "AXWindow"
            && accessibilityWindowID(entry.element) == stableWindowID
            && (stringAttribute(entry.element, kAXTitleAttribute as String) ?? "") == (expected["windowTitle"] ?? "")
            && (stringAttribute(entry.element, "AXIdentifier") ?? "") == (expected["windowIdentifier"] ?? "")
    }
    guard matches.count == 1 else { emit(["ok": false, "error": "The stable macOS window ID no longer matches exactly one inspected window. Inspect again and request fresh approval."], exitCode: 1) }
    let selectedWindow = matches[0].element
    let currentWindowIndex = matches[0].offset
    let windowFingerprint = [
        "windowTitle": stringAttribute(selectedWindow, kAXTitleAttribute as String) ?? "",
        "windowIdentifier": stringAttribute(selectedWindow, "AXIdentifier") ?? "",
        "windowId": String(accessibilityWindowID(selectedWindow) ?? 0)
    ]
    guard expected["windowTitle"] == windowFingerprint["windowTitle"]
        && expected["windowIdentifier"] == windowFingerprint["windowIdentifier"]
        && expected["windowId"] == windowFingerprint["windowId"] else {
        emit(["ok": false, "error": "The target window changed after approval was requested. Inspect again and request fresh approval."], exitCode: 1)
    }
    var target = selectedWindow
    for childIndex in path.dropFirst() {
        let nested = children(target)
        guard childIndex < nested.count else { emit(["ok": false, "error": "The accessibility path changed. Inspect the app again before requesting another approval."], exitCode: 1) }
        target = nested[childIndex]
    }
    let role = stringAttribute(target, kAXRoleAttribute as String) ?? "Unknown"
    let subrole = stringAttribute(target, kAXSubroleAttribute as String) ?? ""
    let editableRoles: Set<String> = ["AXTextField", "AXTextArea", "AXComboBox", "AXSearchField"]
    let sensitiveText = [stringAttribute(target, kAXTitleAttribute as String), stringAttribute(target, kAXDescriptionAttribute as String), stringAttribute(target, kAXHelpAttribute as String), stringAttribute(target, "AXIdentifier")].compactMap { $0 }.joined(separator: " ").lowercased()
    let sensitiveTerms = ["password", "passcode", "secret", "token", "api key", "credit card", "card number", "cvv", "cvc", "security code", "bank account", "recovery code"]
    guard editableRoles.contains(role) && subrole != "AXSecureTextField" && !sensitiveTerms.contains(where: { sensitiveText.contains($0) }) else {
        emit(["ok": false, "error": "Only non-sensitive, explicitly editable text fields can receive native text. Secure and credential-like fields are blocked."], exitCode: 1)
    }
    var currentFingerprint: [String: String] = [:]
    currentFingerprint["role"] = role
    currentFingerprint["title"] = stringAttribute(target, kAXTitleAttribute as String) ?? ""
    currentFingerprint["label"] = stringAttribute(target, kAXDescriptionAttribute as String) ?? ""
    currentFingerprint["help"] = stringAttribute(target, kAXHelpAttribute as String) ?? ""
    currentFingerprint["identifier"] = stringAttribute(target, "AXIdentifier") ?? ""
    currentFingerprint["windowTitle"] = windowFingerprint["windowTitle"] ?? ""
    currentFingerprint["windowIdentifier"] = windowFingerprint["windowIdentifier"] ?? ""
    currentFingerprint["windowId"] = windowFingerprint["windowId"] ?? ""
    currentFingerprint["valueFingerprint"] = textValueFingerprint(target) ?? ""
    guard currentFingerprint == expected else {
        emit(["ok": false, "error": "The text field or its current value changed after approval was requested. Inspect again and request fresh approval."], exitCode: 1)
    }
    var didSetValue = false
    var axErrorCode: Int32 = 0
    var isSettable = DarwinBoolean(false)
    if AXUIElementIsAttributeSettable(target, kAXValueAttribute as CFString, &isSettable) == .success && isSettable.boolValue {
        let result = AXUIElementSetAttributeValue(target, kAXValueAttribute as CFString, text as CFString)
        axErrorCode = result.rawValue
        if result == .success {
            for _ in 0..<5 {
                Thread.sleep(forTimeInterval: 0.05)
                if stringAttribute(target, kAXValueAttribute as String) == text {
                    didSetValue = true
                    break
                }
            }
        }
    }
    if !didSetValue {
        didSetValue = focusAndTypeNativeText(target, in: selectedWindow, text: text)
    }
    guard didSetValue, stringAttribute(target, kAXValueAttribute as String) == text else {
        emit(["ok": false, "error": "macOS could not replace and verify the exact text in the approved field using Accessibility or focused native keyboard input.", "axError": axErrorCode, "fieldRole": role, "expectedCharacters": text.count, "actualCharacters": (stringAttribute(target, kAXValueAttribute as String) ?? "").count], exitCode: 1)
    }
    emit(["ok": true, "app": requestedName, "role": role, "path": [currentWindowIndex] + Array(path.dropFirst()), "windowId": windowFingerprint["windowId"] ?? "", "action": "AXValue", "performed": true, "textLength": text.count, "valueFingerprint": textValueFingerprint(target) ?? ""])
case "input":
    guard arguments.count >= 11 else { emit(["ok": false, "error": "input requires app, stable window ID, window fingerprint, action and bounded action arguments."], exitCode: 2) }
    let requestedName = arguments[1]
    guard allowedAppNames.contains(requestedName) else { emit(["ok": false, "error": "App is not in the native bridge allowlist."], exitCode: 2) }
    guard accessibilityTrusted() else {
        emit(["ok": false, "status": "permission_required", "permission": "accessibility", "message": "Enable MyCoMind Desktop Bridge in macOS System Settings > Privacy & Security > Accessibility, then retry."])
    }
    guard let windowIndex = Int(arguments[2]), windowIndex >= 0 && windowIndex < 20,
          let expectedWindowID = UInt32(arguments[10]), expectedWindowID != 0 else {
        emit(["ok": false, "error": "A valid inspected window index and stable macOS window ID are required."], exitCode: 2)
    }
    guard let app = runningApplication(requestedName) else {
        emit(["ok": false, "error": "The requested application is not running."], exitCode: 1)
    }
    func matchingTargetWindow() -> AXUIElement? {
        let matches = children(AXUIElementCreateApplication(app.processIdentifier)).filter {
            accessibilityWindowID($0) == expectedWindowID
                && (stringAttribute($0, kAXTitleAttribute as String) ?? "") == arguments[3]
                && (stringAttribute($0, "AXIdentifier") ?? "") == arguments[4]
        }
        return matches.count == 1 ? matches[0] : nil
    }
    guard let initialTarget = matchingTargetWindow() else {
        emit(["ok": false, "error": "The approved macOS window ID no longer matches the inspected title and identifier. Inspect again."], exitCode: 1)
    }
    var activationAccepted = true
    if !app.isActive || NSWorkspace.shared.frontmostApplication?.processIdentifier != app.processIdentifier {
        _ = AXUIElementPerformAction(initialTarget, kAXRaiseAction as CFString)
        // The bridge is an LSUIElement agent. On some macOS versions an agent's
        // direct NSRunningApplication activation is accepted but does not move
        // the target into the foreground. Ask LaunchServices to activate the
        // already-running, explicitly allowlisted app, then verify the result.
        activationAccepted = app.activate(options: [.activateAllWindows, .activateIgnoringOtherApps])
        // NSRunningApplication can report that activation was accepted before
        // macOS actually changes the frontmost process. Use LaunchServices as a
        // second activation path whenever the foreground identity has not moved,
        // regardless of the initial Boolean return value.
        if NSWorkspace.shared.frontmostApplication?.processIdentifier != app.processIdentifier {
            let launch = Process()
            launch.executableURL = URL(fileURLWithPath: "/usr/bin/open")
            launch.arguments = ["-a", requestedName]
            if (try? launch.run()) != nil { launch.waitUntilExit() }
            activationAccepted = app.activate(options: [.activateAllWindows, .activateIgnoringOtherApps]) || activationAccepted
        }
        for attempt in 0..<40 {
            if NSWorkspace.shared.frontmostApplication?.processIdentifier == app.processIdentifier { break }
            if attempt == 10 || attempt == 25 {
                activationAccepted = app.activate(options: [.activateAllWindows, .activateIgnoringOtherApps]) || activationAccepted
            }
            Thread.sleep(forTimeInterval: 0.1)
        }
    }
    let frontmost = NSWorkspace.shared.frontmostApplication
    guard app.isActive && frontmost?.processIdentifier == app.processIdentifier else {
        emit(["ok": false, "error": "macOS did not bring the approved target app to the foreground. No input was sent.", "activationAccepted": activationAccepted, "targetPID": app.processIdentifier, "targetActive": app.isActive, "frontmostPID": frontmost?.processIdentifier ?? -1, "frontmostApp": frontmost?.localizedName ?? "unknown", "bridgePID": ProcessInfo.processInfo.processIdentifier], exitCode: 1)
    }
    guard let window = matchingTargetWindow() else {
        emit(["ok": false, "error": "The approved macOS window could not be uniquely re-identified after activation. No input was sent."], exitCode: 1)
    }
    let title = stringAttribute(window, kAXTitleAttribute as String) ?? ""
    let action = arguments[5]
    if action == "key" {
        let keyCodes: [String: CGKeyCode] = [
            "tab": 48, "return": 36, "escape": 53, "space": 49,
            "left": 123, "right": 124, "down": 125, "up": 126,
            "home": 115, "end": 119, "pageup": 116, "pagedown": 121,
            "backspace": 51, "forwarddelete": 117
        ]
        guard let keyCode = keyCodes[arguments[6].lowercased()] else {
            emit(["ok": false, "error": "Only navigation keys are allowed: Tab, Return, Escape, Space, arrows, Home, End, PageUp, PageDown, Backspace and ForwardDelete."], exitCode: 2)
        }
        guard let down = CGEvent(keyboardEventSource: nil, virtualKey: keyCode, keyDown: true),
              let up = CGEvent(keyboardEventSource: nil, virtualKey: keyCode, keyDown: false) else {
            emit(["ok": false, "error": "macOS could not create the approved keyboard event."], exitCode: 1)
        }
        down.post(tap: .cghidEventTap)
        up.post(tap: .cghidEventTap)
        emit(["ok": true, "app": requestedName, "windowTitle": title, "action": "key", "key": arguments[6].lowercased(), "performed": true])
    } else if action == "click" || action == "scroll" {
        var positionValue: CFTypeRef?
        var sizeValue: CFTypeRef?
        guard AXUIElementCopyAttributeValue(window, kAXPositionAttribute as CFString, &positionValue) == .success,
              AXUIElementCopyAttributeValue(window, kAXSizeAttribute as CFString, &sizeValue) == .success,
              let positionValue, let sizeValue,
              CFGetTypeID(positionValue) == AXValueGetTypeID(),
              CFGetTypeID(sizeValue) == AXValueGetTypeID() else {
            emit(["ok": false, "error": "macOS did not expose reliable bounds for the inspected window."], exitCode: 1)
        }
        let positionAX = positionValue as! AXValue
        let sizeAX = sizeValue as! AXValue
        var origin = CGPoint.zero
        var size = CGSize.zero
        guard AXValueGetValue(positionAX, .cgPoint, &origin), AXValueGetValue(sizeAX, .cgSize, &size),
              size.width > 0, size.height > 0, size.width <= 10000, size.height <= 10000 else {
            emit(["ok": false, "error": "The inspected window bounds are invalid."], exitCode: 1)
        }
        let point: CGPoint
        if action == "click" {
            guard let x = Double(arguments[6]), let y = Double(arguments[7]),
                  x >= 0, y >= 0, x < Double(size.width), y < Double(size.height) else {
                emit(["ok": false, "error": "Mouse click coordinates must be inside the inspected window."], exitCode: 2)
            }
            point = CGPoint(x: origin.x + x, y: origin.y + y)
        } else {
            guard let dx = Int32(arguments[6]), let dy = Int32(arguments[7]),
                  abs(Int64(dx)) <= 1200, abs(Int64(dy)) <= 1200, dx != 0 || dy != 0 else {
                emit(["ok": false, "error": "Scroll deltas must be non-zero and within +/-1200 pixels."], exitCode: 2)
            }
            point = CGPoint(x: origin.x + size.width / 2, y: origin.y + size.height / 2)
            if let move = CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: point, mouseButton: .left) {
                move.post(tap: .cghidEventTap)
            }
            guard let scroll = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 2, wheel1: dy, wheel2: dx, wheel3: 0) else {
                emit(["ok": false, "error": "macOS could not create the approved scroll event."], exitCode: 1)
            }
            scroll.post(tap: .cghidEventTap)
            emit(["ok": true, "app": requestedName, "windowTitle": title, "action": "scroll", "deltaX": dx, "deltaY": dy, "performed": true])
        }
        guard let down = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: point, mouseButton: .left),
              let up = CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: point, mouseButton: .left) else {
            emit(["ok": false, "error": "macOS could not create the approved mouse click."], exitCode: 1)
        }
        down.post(tap: .cghidEventTap)
        up.post(tap: .cghidEventTap)
        emit(["ok": true, "app": requestedName, "windowTitle": title, "action": "click", "x": point.x, "y": point.y, "performed": true])
    } else {
        emit(["ok": false, "error": "Unsupported input action. Use key, click or scroll."], exitCode: 2)
    }
default:
    emit(["ok": false, "error": "Unsupported command. Use status, inspect, raise, screenshot, press, set-value or input."], exitCode: 2)
}
