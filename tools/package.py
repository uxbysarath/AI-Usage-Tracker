"""Build or check the offline candidate. Run from any working directory."""
import argparse
import hashlib
import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "manifest.json").read_text())["version"]
ARCHIVE = ROOT / "release" / f"ai-usage-tracker-{VERSION}.zip"
CHECKSUM = ARCHIVE.with_suffix(".zip.sha256")
RUNTIME = set("""
manifest.json background.js LICENSE
icons/16.png icons/48.png icons/128.png
content/hook.js content/observations.js content/main.js content/widget.js
content/activity.js content/clock.js
lib/consent.js lib/model.js lib/provider.js lib/history.js lib/chatgpt-usage.js lib/claude-usage.js lib/activity.js
popup/popup.html popup/popup.css popup/popup.js
""".split())


def check(condition, message):
    if not condition:
        raise ValueError(message)


def validate(path):
    with zipfile.ZipFile(path) as archive:
        check(archive.testzip() is None, "Bad CRC")
        check(sorted(archive.namelist()) == sorted(RUNTIME), "Unexpected, missing or duplicate file")
        for name in RUNTIME:
            check(archive.read(name) == (ROOT / name).read_bytes(), f"Source mismatch in {name}")
        manifest = json.loads(archive.read("manifest.json"))
        check(manifest["version"] == VERSION and manifest["manifest_version"] == 3, "Wrong version")
        check(manifest["permissions"] == ["storage", "alarms", "notifications", "scripting"], "Changed permissions")
        check(manifest["host_permissions"] == ["https://claude.ai/*", "https://chatgpt.com/*", "https://gemini.google.com/*"], "Changed hosts")
        refs = {"manifest.json", "LICENSE", *manifest["icons"].values()}
        for script in manifest["content_scripts"]:
            refs.update(script["js"])
        worker = manifest["background"]["service_worker"]
        refs.add(worker)
        refs.update(re.findall(r"files: \['([^']+)'\]", archive.read(worker).decode()))
        imports = re.findall(r"importScripts\((.*?)\)", archive.read(worker).decode(), re.S)
        for group in imports:
            refs.update(re.findall(r"""['"]([^'"]+)['"]""", group))
        popup = Path(manifest["action"]["default_popup"])
        refs.add(str(popup))
        popup_html = archive.read(str(popup)).decode()
        for link in re.findall(r'(?:src|href)="([^"]+)"', popup_html):
            # A user-initiated link, not a remotely loaded dependency.
            if link == "https://github.com/uxbysarath/AI-Usage-Tracker":
                check(re.search(r'<a\b[^>]*href="' + re.escape(link) + r'"[^>]*>', popup_html), "GitHub URL must be an anchor")
                check(not re.search(r'<(?:script|img|link)\b[^>]*(?:src|href)="' + re.escape(link) + r'"', popup_html), "Remote assets not allowed")
                continue
            refs.add(str((ROOT / popup.parent / link).resolve().relative_to(ROOT)))
        check(refs == RUNTIME, f"Unexpected or missing dependency {refs ^ RUNTIME}")
    return hashlib.sha256(path.read_bytes()).hexdigest() + "  " + ARCHIVE.name + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify only, do not rebuild")
    if not parser.parse_args().check:
        ARCHIVE.parent.mkdir(exist_ok=True)
        temp = ARCHIVE.with_suffix(".zip.tmp")
        with zipfile.ZipFile(temp, "w") as archive:
            for name in sorted(RUNTIME):
                info = zipfile.ZipInfo(name, (2026, 12, 30, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, (ROOT / name).read_bytes(), zipfile.ZIP_DEFLATED, compresslevel=9)
        signature = validate(temp)
        temp.replace(ARCHIVE)
        CHECKSUM.write_text(signature)
    signature = validate(ARCHIVE)
    check(CHECKSUM.read_text() == signature, "SHA-256 mismatch")
    print(f"Verified {len(RUNTIME)} runtime files and all dependencies")
    print(signature, end="")


if __name__ == "__main__":
    main()
