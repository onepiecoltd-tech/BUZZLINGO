"""Verify built native package contents, not merely existence. No network."""
import hashlib
import json
import pathlib
import plistlib
import sys
import zipfile

platform, output = sys.argv[1:]
output = pathlib.Path(output)
assert output.exists(), f"Missing build: {output}"
if platform == "android":
    apk = zipfile.ZipFile(output)
    assert apk.testzip() is None, "Corrupt APK entry"
    names = set(apk.namelist())
    assert {"AndroidManifest.xml", "classes.dex"}.issubset(names)
    read = lambda p: apk.read("assets/" + p)
    audio_names = {p.removeprefix("assets/audio/") for p in names if p.startswith("assets/audio/") and p.endswith(".mp3")}
elif platform in ("ios", "ios-personal"):
    assert output.is_dir()
    info = plistlib.loads((output / "Info.plist").read_bytes())
    expected_id = "com.buzzlingo.personal" if platform == "ios-personal" else "com.buzzlingo.widget"
    assert info["CFBundleIdentifier"] == expected_id
    if platform == "ios-personal":
        assert info["CFBundleSupportedPlatforms"] == ["iPhoneOS"]
        assert info["MinimumOSVersion"] == "17.0"
        assert any("buzzlingo-personal" in item["CFBundleURLSchemes"] for item in info["CFBundleURLTypes"])
        assert not (output / "embedded.mobileprovision").exists()
    assert (output / info["CFBundleExecutable"]).is_file()
    extensions = list((output / "PlugIns").glob("*.appex"))
    assert len(extensions) == 1, "Expected embedded WidgetKit extension"
    ext_info = plistlib.loads((extensions[0] / "Info.plist").read_bytes())
    assert ext_info["CFBundleIdentifier"] == expected_id + ".hourly"
    if platform == "ios-personal":
        assert ext_info["CFBundleSupportedPlatforms"] == ["iPhoneOS"]
        assert not (extensions[0] / "embedded.mobileprovision").exists()
    assert ext_info["NSExtension"]["NSExtensionPointIdentifier"] == "com.apple.widgetkit-extension"
    assert (extensions[0] / ext_info["CFBundleExecutable"]).is_file()
    for name in ("catalog.json", "bap.png", "blu.png"):
        assert (extensions[0] / "shared" / name).read_bytes() == (output / "shared" / name).read_bytes(), f"Widget resource mismatch: {name}"
    assert not (extensions[0] / "audio").exists(), "Widget should not duplicate large audio bank"
    read = lambda p: (output / p).read_bytes()
    audio_names = {p.name for p in (output / "audio").glob("*.mp3")}
else:
    raise ValueError("Unknown platform")
catalog = json.loads(read("shared/catalog.json"))
assert len(catalog) == len({w["id"] for w in catalog}) == 11092
needed = {w["audio"] + ".mp3" for w in catalog}
assert needed == audio_names, f"Audio mismatch: expected {len(needed)}, found {len(audio_names)}"
for name in sorted(needed):
    data = read("audio/" + name)
    assert hashlib.sha256(data).hexdigest()[:16] == name[:-4], name
for name in ("bap.png", "blu.png", "cloud.json", "HSK-CARDS-CREDITS.txt", "HSK30-LICENSE.txt"):
    assert len(read("shared/" + name)) > 0, name
print(f"{platform}: verified native package, {len(catalog)} catalogue entries, {len(needed)} exact recordings and original mascot assets.")
