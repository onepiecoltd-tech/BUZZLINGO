# BUZZLINGO – Bắp & Blu Liquid Glass Widget

Prototype native companion app and home-screen widgets for Android and iPhone. Offline vocabulary/audio needs no API key or network. Android and iOS account sync use the existing public Supabase configuration and authentication only when signed in; no new paid service or TTS subscription. All 11,092 vocabulary entries derive from the existing HSK catalogue; HSK 7–9 is a combined band, as in the source catalogue. No separate maintained dictionary or synthetic replacement mascot. Original standing frame from each game sprite is extracted losslessly apart from scaling to widget size.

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
The Gradle pre-build task runs asset preparation. Alternatively open the Android project in Android Studio and run app. The app is a separate native companion (not a wrapper for the web app). Choose HSK band in app, then long-press the launcher home screen → Widgets → BUZZLINGO Widget. Three providers: 2×2, 4×2 and 4×4. Launcher sizes vary. Tapping card or audio action opens the companion with the exact displayed entry, at normal or 0.65× speed. Selection stays device-local. Favorites sync automatically for signed-in Android accounts after the Supabase migration; guest favorites are separate. See account sync and manual exchange below. Widget refresh requested every 60 minutes; Android may defer updates. Glass is a translucent gradient with reflective border; Android RemoteViews cannot blur arbitrary launcher wallpaper. UI follows available system night configuration.

## iPhone (iOS 17+)

On macOS with Xcode 15+ and the open-source XcodeGen CLI:
```sh
node mobile-widget/prepare.mjs
cd mobile-widget/ios
xcodegen generate
xcodebuild -project BuzzLingoWidget.xcodeproj -scheme BuzzLingo -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```
Use a suitable signing team and register the app group `group.com.buzzlingo.widget` for both app and extension (or replace bundle IDs and app group consistently in project.yml and Catalog.swift). App group shares settings and legacy guest favorites, not account bookmarks, credentials or the audio bank. Account bookmarks are stored in the host app only. Widget extension packages the catalogue and the two mascot images; the host app packages offline audio. Add the small, medium or large widget from the iOS home screen. Small widget opens and plays normal pronunciation; medium/large provide separate normal and slow links which open the exact displayed entry in the app. WidgetKit controls actual refresh, with hourly entries scheduled for the next 24 hours. The widget uses system container backgrounds and adaptive SwiftUI foreground text; iOS may remove/tint backgrounds in some rendering modes. No claim of guaranteed live wallpaper blur or exact system Liquid Glass rendering.

## Acceptance checks still required on devices

- Build Android/iOS with respective SDKs, install, add all three widget sizes to the home screen. Inspect long word/meaning, light/dark, different wallpaper and accessibility font sizes.
- Set HSK 1, 6, 7–9 then all; verify immediate refresh after setting and another entry at next permitted hour. Check mascot alternates Bắp/Blu.
- Tap normal and slow on both platforms in airplane mode; verify the word on the widget, including if hour changed, is exactly the one played; save a word and reopen the app.
- Test cold start, reboot, device sleep, time zone changes (rotation based on epoch hours); iOS accent/tinted modes and signing/App Group.
- No native build or screenshot validation was possible in this Linux environment: no Android SDK, Gradle, Swift or Xcode installed. The automated coverage tests exercise data, audio integrity, source assets and rotation contract, not native rendering or timeline execution.
- Android and iOS account sync source is implemented (bookmark-only). Live account/SDK validation, database migration and store distribution are outstanding. No deployment to web hosting or app stores is included.

Credits and source licenses are present alongside native catalogue and readable from the companion app. See original HSK-CARDS-CREDITS.txt and HSK30-LICENSE.txt.


## Manual bookmark exchange (web ↔ native)

The companion app now lists saved words, allows reopening them for practice, and has a "Đồng bộ từ đã lưu" screen. On web, open Kho từ HSK → Đồng bộ từ đã lưu với widget. Export on either side, copy the JSON text, paste on the other side and select "Nhập và gộp dữ liệu". The web confirms before import. If logged in on web, its existing account sync is invoked as for other local bookmarks. This remains available as a manual fallback; Android and iOS additionally support signed-in automatic bookmark sync after migration.

Only stable catalogue ID, timestamp (milliseconds) and saved/removed flag are exchanged. Latest timestamp wins; removal wins ties; saved native records from the first widget release without timestamps are migrated with timestamp 0. No attempts, XP, session, account or password are transferred. Invalid, duplicate or unknown IDs and oversized or malformed payloads are rejected before mutation. Imports affect the currently chosen local/web profile; check the active account before pasting. Manual exchange itself requires no network. Native signed-in auto-sync uses the existing Supabase project only.

Run `npm run test:widget` (asset + exchange tests) and `npm run test:e2e:widget` with Playwright and installed Chromium for local web browser acceptance. The latter has a local HTTP server and aborts all external requests. Native UI/build requires the SDKs described above.


## Android and iOS account sync (existing BUZZLINGO Supabase)

Before enabling live sync, the Supabase project owner must apply
`supabase/migrations/20261217000000_widget_bookmarks.sql` using SQL Editor
after the base schema. Review and test it in staging first; acceptance SQL:
`supabase/tests/widget_bookmarks_acceptance.sql`. No migration has been
applied by this development environment.

- Uses project URL and public anon/publishable key from `dist/js/config.js`;
  build rejects secret/service-role keys, invalid URLs and non-HTTPS endpoints.
- Email/password sign-in uses existing Supabase Auth. Password is not persisted.
  Access/refresh tokens are encrypted with an Android Keystore AES-GCM key on Android and stored in host-app-only iOS Keychain with WhenUnlockedThisDeviceOnly accessibility on iOS.
  HTTP redirects/cleartext are disabled. No tokens are logged.
- Account bookmarks/pending edits are scoped by authenticated user UUID.
  Sign-out switches back to guest and clears tokens; unsent account edits remain
  in private app storage until that same account signs in again.
- Guest saves are never silently attached to a different account: export them
  first and import after signing in if desired.
- Sync runs on sign-in, app foreground, bookmark edits/import, manual refresh,
  and every five minutes while the companion app is visible. Offline saves queue
  locally and retry when the app is opened; no background network worker or
  exact-hour sync guarantee. Reads don't touch the server's updated_at.
- RPC merges only catalogBookmarks under existing RLS and derives user id from
  auth.uid(), not from request data. Newer timestamp wins; removal wins ties;
  stale web writes preserve newer bookmark states via a trigger. Other progress
  fields are untouched by the native RPC.
- The migration requires a real Supabase staging integration test, including
  two users, offline retry, account switches and concurrent web/native edits.
  No live Auth/DB calls were made during development. Both platforms retain manual exchange as a fallback.

### Windows APK (local)

Install Android Studio SDK Platform 35, JDK 17, Gradle 8.9, Node.js 20+, Python
3 plus Pillow. In a PowerShell terminal at the repository root:
```powershell
python -m pip install Pillow
powershell -NoProfile -ExecutionPolicy Bypass -File ./mobile-widget/build-android.ps1
```
Or with prerequisites on PATH:
```powershell
cd mobile-widget/android
gradle :app:assembleDebug --no-daemon
```
Expected APK: `mobile-widget/android/app/build/outputs/apk/debug/app-debug.apk`.
The script checks the toolchain and prints size and SHA256 only if APK exists.
Install using adb (USB debugging enabled) or transfer the debug APK to a test
phone. Release signing and store distribution are distinct steps. Not tested
on the Linux environment, which has no JDK compiler, Gradle or Android SDK.


### iOS account sync and local Xcode build

iOS 17+ host uses the same authenticated bookmark RPC, generated public cloud config,
record/tombstone schema, guest/account separation, and foreground five-minute
sync policy as Android. Pending records and account-local state are written as one
encoded value; a late acknowledgement only removes the exact submitted record.
Session tokens live in the host-only Keychain; the WidgetKit extension does not
include authentication, network transport or account storage source code.
The existing PR19 Supabase migration is required once for both platforms; no
additional migration is introduced. This is bookmark synchronization, not native
lesson/XP sync. Sign-in does not automatically absorb guest bookmarks.

On a Mac with Xcode 15+, XcodeGen, Node.js 20+, Python 3 and Pillow:
```sh
bash mobile-widget/build-ios.sh
```
The script runs the pure Swift package's tests and builds the simulator app
without signing. Directly run `cd mobile-widget/ios && swift test` to test the
merge/outbox/validation logic. For iPhone deployment set a real signing team
and matching App Group for app and extension. A simulator build is not an IPA
or App Store release. The current Linux development environment lacks Swift
and Xcode: neither native Swift tests nor simulator build could be executed.

## GitHub Actions (public repository, standard free runners)

Workflow: `.github/workflows/mobile-native-build.yml`. Same-repository pull
requests touching native inputs trigger Android (ubuntu-24.04) and iOS
(macos-15) independently; after merge, use Actions → BUZZLINGO native builds
→ Run workflow for manual rebuilds. No larger runners, private secrets,
release signing or paid CI; job timeouts are 35 minutes. GitHub public repository
standard hosted runners are free, but if repository visibility changes, disable
the workflow before running. Artifacts expire after three days; download them
while available.

- `BUZZLINGO-Android-debug`: debug-signed APK + SHA256; includes all audio.
- `BUZZLINGO-Android-test-reports`: JUnit and lint reports.
- `BUZZLINGO-iOS-Simulator`: zipped unsigned simulator .app + SHA256, including
  the embedded widget; not an installable iPhone IPA.

Jobs check data/audio and bookmark contracts before native compilation, verify
the packaged 11,092 records and every audio hash after compilation, and only
publish a build artifact after checks pass. No live Supabase credentials are
used; production migration, Auth/RPC and device acceptance remain separate.

### iOS Personal Edition (Windows + iPhone, không có Mac)
Workflow native builds còn xuất `BUZZLINGO-iOS-Personal-unsigned.ipa` cho iPhone ARM64 (iOS 17+), riêng với bản simulator. Ký lại bằng Apple Account cá nhân trên Windows, không dùng secret ký trên CI. Xem [hướng dẫn Personal Edition](ios/PERSONAL-EDITION.md).
