#!/bin/bash
set -eo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOME_DIR="$HOME/.mycomind"
if [ -n "$MYCOMIND_HOME" ]; then HOME_DIR="$MYCOMIND_HOME"; fi
APP="$HOME_DIR/native/MyCoMindDesktopBridge.app"
if [ -n "$MYCOMIND_NATIVE_BRIDGE_APP" ]; then APP="$MYCOMIND_NATIVE_BRIDGE_APP"; fi
SOURCE="$ROOT/apps/server/native/macos/MyCoMindDesktopBridge.swift"
CONTENTS="$APP/Contents"
MACOS="$CONTENTS/MacOS"
if [ "$(uname -s)" != "Darwin" ]; then echo "Native desktop bridge builds only on macOS." >&2; exit 2; fi
command -v swiftc >/dev/null || { echo "swiftc is required (install Xcode Command Line Tools)." >&2; exit 2; }
mkdir -p "$MACOS"
cat > "$CONTENTS/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key><string>MyCoMindDesktopBridge</string>
  <key>CFBundleIdentifier</key><string>com.mycomind.desktopbridge</string>
  <key>CFBundleName</key><string>MyCoMind Desktop Bridge</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSUIElement</key><true/>
  <key>NSAccessibilityUsageDescription</key><string>MycoMind reads the accessibility structure of owner-selected desktop applications to provide controlled computer assistance.</string>
</dict>
</plist>
PLIST
/usr/bin/swiftc "$SOURCE" -framework AppKit -framework ApplicationServices -o "$MACOS/MyCoMindDesktopBridge"
chmod 755 "$MACOS/MyCoMindDesktopBridge"
/usr/bin/codesign --force --deep --sign - --identifier com.mycomind.desktopbridge "$APP"
echo "Built and ad-hoc signed: $APP"
"$MACOS/MyCoMindDesktopBridge" status
