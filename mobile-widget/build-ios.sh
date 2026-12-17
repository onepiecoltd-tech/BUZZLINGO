#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
if [[ "$(uname -s)" != Darwin ]]; then echo "Requires macOS with Xcode and iOS SDK." >&2; exit 1; fi
for tool in xcodebuild xcodegen swift node python3; do
  if ! command -v "$tool" >/dev/null; then echo "Missing $tool; see mobile-widget/README.md" >&2; exit 1; fi
done
python3 -c 'import PIL'
cd "$root"
node mobile-widget/prepare.mjs
cd mobile-widget/ios
swift test
xcodegen generate
# Simulator build avoids developer account signing; no IPA or App Store upload.
xcodebuild -project BuzzLingoWidget.xcodeproj -scheme BuzzLingo -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO -derivedDataPath .build/xcode build
echo "Simulator app: mobile-widget/ios/.build/xcode/Build/Products/Debug-iphonesimulator/BuzzLingo.app"
