# BUZZLINGO – Bắp & Blu Liquid Glass Widget

Prototype native companion app and home-screen widgets for Android and iPhone. No API keys, network permission, hosted service or TTS subscription needed. All 11,092 vocabulary entries derive from the existing HSK catalogue; HSK 7–9 is a combined band, as in the source catalogue. No separate maintained dictionary or synthetic replacement mascot. Original standing frame from each game sprite is extracted losslessly apart from scaling to widget size.

## Build assets and verify

From repository root, with Node.js 20+, Python 3 and Pillow installed:
```sh
node mobile-widget/prepare.mjs
node --test mobile-widget/tests/assets.test.mjs
node --test tests/word-audio.test.js
```
Preparation verifies the original sprite hashes, audio bank hashes and the exact reading for every word. Generates `mobile-widget/generated/shared` and `generated/audio` (ignored). Sources remain versioned in the original repo. Audio is offline; package size is approximately 80 MB before native packaging compression. Existing website build/deploy is unchanged.

## Android (API 26+, compile SDK 35)

Install JDK 17, Android Studio / SDK 35 and Gradle 8.9. From the repository root:
```sh
cd mobile-widget/android
gradle :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```
The Gradle pre-build task runs asset preparation. Alternatively open the Android project in Android Studio and run app. The app is a separate native companion (not a wrapper for the web app). Choose HSK band in app, then long-press the launcher home screen → Widgets → BUZZLINGO Widget. Three providers: 2×2, 4×2 and 4×4. Launcher sizes vary. Tapping card or audio action opens the companion with the exact displayed entry, at normal or 0.65× speed. Selection and favorites are local; see manual exchange below. Widget refresh requested every 60 minutes; Android may defer updates. Glass is a translucent gradient with reflective border; Android RemoteViews cannot blur arbitrary launcher wallpaper. UI follows available system night configuration.

## iPhone (iOS 17+)

On macOS with Xcode 15+ and the open-source XcodeGen CLI:
```sh
node mobile-widget/prepare.mjs
cd mobile-widget/ios
xcodegen generate
xcodebuild -project BuzzLingoWidget.xcodeproj -scheme BuzzLingo -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```
Use a suitable signing team and register the app group `group.com.buzzlingo.widget` for both app and extension (or replace bundle IDs and app group consistently in project.yml and Catalog.swift). App group shares only settings and local favorites, not the audio bank. Widget extension packages the catalogue and the two mascot images; the host app packages offline audio. Add the small, medium or large widget from the iOS home screen. Small widget opens and plays normal pronunciation; medium/large provide separate normal and slow links which open the exact displayed entry in the app. WidgetKit controls actual refresh, with hourly entries scheduled for the next 24 hours. The widget uses system container backgrounds and adaptive SwiftUI foreground text; iOS may remove/tint backgrounds in some rendering modes. No claim of guaranteed live wallpaper blur or exact system Liquid Glass rendering.

## Acceptance checks still required on devices

- Build Android/iOS with respective SDKs, install, add all three widget sizes to the home screen. Inspect long word/meaning, light/dark, different wallpaper and accessibility font sizes.
- Set HSK 1, 6, 7–9 then all; verify immediate refresh after setting and another entry at next permitted hour. Check mascot alternates Bắp/Blu.
- Tap normal and slow on both platforms in airplane mode; verify the word on the widget, including if hour changed, is exactly the one played; save a word and reopen the app.
- Test cold start, reboot, device sleep, time zone changes (rotation based on epoch hours); iOS accent/tinted modes and signing/App Group.
- No native build or screenshot validation was possible in this Linux environment: no Android SDK, Gradle, Swift or Xcode installed. The automated coverage tests exercise data, audio integrity, source assets and rotation contract, not native rendering or timeline execution.
- Automatic native account/progress sync and store distribution are not implemented. Bookmark exchange is manual; no native credentials or remote data are accessed. No deployment to web hosting or app stores is included.

Credits and source licenses are present alongside native catalogue and readable from the companion app. See original HSK-CARDS-CREDITS.txt and HSK30-LICENSE.txt.


## Manual bookmark exchange (web ↔ native)

The companion app now lists saved words, allows reopening them for practice, and has a "Đồng bộ từ đã lưu" screen. On web, open Kho từ HSK → Đồng bộ từ đã lưu với widget. Export on either side, copy the JSON text, paste on the other side and select "Nhập và gộp dữ liệu". The web confirms before import. If logged in on web, its existing account sync is invoked as for other local bookmarks. This is not automatic native account sync.

Only stable catalogue ID, timestamp (milliseconds) and saved/removed flag are exchanged. Latest timestamp wins; removal wins ties; saved native records from the first widget release without timestamps are migrated with timestamp 0. No attempts, XP, session, account or password are transferred. Invalid, duplicate or unknown IDs and oversized or malformed payloads are rejected before mutation. Imports affect the currently chosen local/web profile; check the active account before pasting. No additional backend, permission, paid API, or network call from native.

Run `npm run test:widget` (asset + exchange tests) and `npm run test:e2e:widget` with Playwright and installed Chromium for local web browser acceptance. The latter has a local HTTP server and aborts all external requests. Native UI/build requires the SDKs described above.
