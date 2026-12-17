# Local Windows debug APK. Requires Android Studio SDK 35, JDK 17, Gradle 8.9,
# Node.js 20+, Python 3 with Pillow. No paid cloud build service.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
foreach ($cmd in @("java", "javac", "gradle", "node", "python")) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        throw "Missing $cmd on PATH. Install prerequisites from mobile-widget/README.md."
    }
}
if (-not $env:ANDROID_HOME -and -not $env:ANDROID_SDK_ROOT) {
    $defaultSdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
    if (Test-Path $defaultSdk) { $env:ANDROID_HOME = $defaultSdk }
}
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk -or -not (Test-Path (Join-Path $sdk "platforms\android-35\android.jar"))) {
    throw "Install Android SDK Platform 35 in Android Studio SDK Manager and set ANDROID_HOME."
}
& python -c "import PIL"
if ($LASTEXITCODE -ne 0) { throw "Install Pillow: python -m pip install Pillow" }
$env:PYTHON = "python"
Push-Location (Join-Path $root "mobile-widget\android")
try {
    & gradle :app:assembleDebug --no-daemon
    if ($LASTEXITCODE -ne 0) { throw "Gradle build failed." }
    $apk = Join-Path (Get-Location) "app\build\outputs\apk\debug\app-debug.apk"
    if (-not (Test-Path $apk)) { throw "APK was not produced." }
    Get-Item $apk | Select-Object FullName,Length
    Get-FileHash $apk -Algorithm SHA256
} finally { Pop-Location }
