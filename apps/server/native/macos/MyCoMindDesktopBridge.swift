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

struct TreeBudget { var remaining = 250 }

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
    if let title, !title.isEmpty { result["title"] = String(title.prefix(160)) }
    if let label, !label.isEmpty { result["label"] = String(label.prefix(160)) }
    if let help, !help.isEmpty { result["help"] = String(help.prefix(160)) }
    if let identifier, !identifier.isEmpty { result["identifier"] = String(identifier.prefix(160)) }
    if subrole == "AXSecureTextField" { result["valueRedacted"] = true }
    let editableRoles: Set<String> = ["AXTextField", "AXTextArea", "AXComboBox", "AXSearchField"]
    if editableRoles.contains(role) && subrole != "AXSecureTextField", let valueFingerprint = textValueFingerprint(element) {
        result["valueFingerprint"] = valueFingerprint
    }
    if depth < 5 && budget.remaining > 0 {
        let childElements = children(element)
        if !childElements.isEmpty {
            result["children"] = childElements.prefix(30).enumerated().map { index, child in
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
    let windowElements = children(appElement)
    let windowResults = windowElements.prefix(20).enumerated().map { index, window in
        var budget = TreeBudget()
        return inspectElement(window, path: [index], depth: 0, budget: &budget)
    }
    emit(["ok": true, "app": requestedName, "running": true, "pid": app.processIdentifier, "bundleIdentifier": app.bundleIdentifier ?? "", "frontmost": app.isActive, "windowCount": windowElements.count, "windows": windowResults, "limits": ["maxWindows": 20, "maxDepth": 5, "maxElementsPerWindow": 250]])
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
    let cgWindows = (CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]]) ?? []
    let matches = cgWindows.filter {
        ($0[kCGWindowOwnerPID as String] as? Int) == Int(app.processIdentifier)
            && ($0[kCGWindowName as String] as? String ?? "") == selectedTitle
            && ($0[kCGWindowLayer as String] as? Int ?? 1) == 0
    }
    guard matches.count == 1, let windowNumber = matches.first?[kCGWindowNumber as String] as? UInt32 else {
        emit(["ok": false, "error": "The selected accessibility window could not be mapped unambiguously to one visible macOS window."], exitCode: 1)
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
    guard path.count >= 2 && path.count <= 8 && path.allSatisfy({ $0 >= 0 && $0 <= 1000 }) else {
        emit(["ok": false, "error": "The accessibility path is invalid or exceeds its bounds."], exitCode: 2)
    }
    guard let app = runningApplication(requestedName) else { emit(["ok": false, "error": "The requested application is not running."], exitCode: 1) }
    let appElement = AXUIElementCreateApplication(app.processIdentifier)
    let windowElements = children(appElement)
    guard path[0] < windowElements.count else { emit(["ok": false, "error": "The window index is no longer valid. Inspect the app again."], exitCode: 1) }
    let selectedWindow = windowElements[path[0]]
    let windowFingerprint = [
        "windowTitle": stringAttribute(selectedWindow, kAXTitleAttribute as String) ?? "",
        "windowIdentifier": stringAttribute(selectedWindow, "AXIdentifier") ?? ""
    ]
    guard expected["windowTitle"] == windowFingerprint["windowTitle"]
        && expected["windowIdentifier"] == windowFingerprint["windowIdentifier"] else {
        emit(["ok": false, "error": "The target window changed after approval was requested. Inspect again and request fresh approval."], exitCode: 1)
    }
    var target = selectedWindow
    for childIndex in path.dropFirst() {
        let nested = children(target)
        guard childIndex < nested.count else { emit(["ok": false, "error": "The accessibility path changed. Inspect the app again before requesting another approval."], exitCode: 1) }
        target = nested[childIndex]
    }
    let role = stringAttribute(target, kAXRoleAttribute as String) ?? "Unknown"
    let currentFingerprint = [
        "role": role,
        "title": stringAttribute(target, kAXTitleAttribute as String) ?? "",
        "label": stringAttribute(target, kAXDescriptionAttribute as String) ?? "",
        "help": stringAttribute(target, kAXHelpAttribute as String) ?? "",
        "identifier": stringAttribute(target, "AXIdentifier") ?? "",
        "windowTitle": windowFingerprint["windowTitle"] ?? "",
        "windowIdentifier": windowFingerprint["windowIdentifier"] ?? ""
    ]
    guard currentFingerprint == expected else {
        emit(["ok": false, "error": "The UI control changed after approval was requested. Inspect again and request fresh approval."], exitCode: 1)
    }
    let allowedRoles: Set<String> = ["AXButton", "AXCheckBox", "AXRadioButton", "AXPopUpButton", "AXMenuButton", "AXMenuItem", "AXTab", "AXLink", "AXDisclosureTriangle"]
    guard allowedRoles.contains(role) && actions(target).contains("AXPress") else {
        emit(["ok": false, "error": "Only an explicitly exposed press action on an approved control role can be invoked."], exitCode: 1)
    }
    let result = AXUIElementPerformAction(target, kAXPressAction as CFString)
    guard result == .success else { emit(["ok": false, "error": "macOS rejected the approved accessibility press action.", "axError": result.rawValue], exitCode: 1) }
    emit(["ok": true, "app": requestedName, "role": role, "path": path, "action": "AXPress", "performed": true, "fingerprint": currentFingerprint])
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
    guard path.count >= 2 && path.count <= 8 && path.allSatisfy({ $0 >= 0 && $0 <= 1000 }) else {
        emit(["ok": false, "error": "The accessibility path is invalid or exceeds its bounds."], exitCode: 2)
    }
    guard let app = runningApplication(requestedName) else { emit(["ok": false, "error": "The requested application is not running."], exitCode: 1) }
    let windowElements = children(AXUIElementCreateApplication(app.processIdentifier))
    guard path[0] < windowElements.count else { emit(["ok": false, "error": "The window index is no longer valid. Inspect the app again."], exitCode: 1) }
    let selectedWindow = windowElements[path[0]]
    let windowFingerprint = [
        "windowTitle": stringAttribute(selectedWindow, kAXTitleAttribute as String) ?? "",
        "windowIdentifier": stringAttribute(selectedWindow, "AXIdentifier") ?? ""
    ]
    guard expected["windowTitle"] == windowFingerprint["windowTitle"]
        && expected["windowIdentifier"] == windowFingerprint["windowIdentifier"] else {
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
    let currentFingerprint = [
        "role": role,
        "title": stringAttribute(target, kAXTitleAttribute as String) ?? "",
        "label": stringAttribute(target, kAXDescriptionAttribute as String) ?? "",
        "help": stringAttribute(target, kAXHelpAttribute as String) ?? "",
        "identifier": stringAttribute(target, "AXIdentifier") ?? "",
        "windowTitle": windowFingerprint["windowTitle"] ?? "",
        "windowIdentifier": windowFingerprint["windowIdentifier"] ?? "",
        "valueFingerprint": textValueFingerprint(target) ?? ""
    ]
    guard currentFingerprint == expected else {
        emit(["ok": false, "error": "The text field or its current value changed after approval was requested. Inspect again and request fresh approval."], exitCode: 1)
    }
    var isSettable = DarwinBoolean(false)
    guard AXUIElementIsAttributeSettable(target, kAXValueAttribute as CFString, &isSettable) == .success && isSettable.boolValue else {
        emit(["ok": false, "error": "macOS does not expose a writable text value for this control."], exitCode: 1)
    }
    let result = AXUIElementSetAttributeValue(target, kAXValueAttribute as CFString, text as CFString)
    guard result == .success, stringAttribute(target, kAXValueAttribute as String) == text else {
        emit(["ok": false, "error": "macOS rejected the text update or the resulting field value did not match.", "axError": result.rawValue], exitCode: 1)
    }
    emit(["ok": true, "app": requestedName, "role": role, "path": path, "action": "AXValue", "performed": true, "textLength": text.count, "valueFingerprint": textValueFingerprint(target) ?? ""])
default:
    emit(["ok": false, "error": "Unsupported command. Use status, inspect, raise, screenshot, press or set-value."], exitCode: 2)
}
