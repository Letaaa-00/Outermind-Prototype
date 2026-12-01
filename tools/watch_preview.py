"""Publish a revision marker whenever the local prototype changes."""

import argparse
import json
import time
from pathlib import Path

PREVIEW = Path(__file__).resolve().parents[1] / "dist"
MARKER = PREVIEW / "preview-version.js"
RESET = PREVIEW / "preview-reset.js"
TEMP = MARKER.with_suffix(".tmp")
RESET_TEMP = RESET.with_suffix(".tmp")


def snapshot():
    files = {}
    for path in PREVIEW.rglob("*"):
        if path in (MARKER, TEMP, RESET_TEMP):
            continue
        try:
            if path.is_file():
                stat = path.stat()
                files[str(path.relative_to(PREVIEW))] = (stat.st_mtime_ns, stat.st_size)
        except FileNotFoundError:
            continue
    return files


def publish_revision():
    revision = json.dumps(str(time.time_ns()))
    TEMP.write_text(f"window.outermindPreviewRevision?.({revision});\n", encoding="utf-8")
    TEMP.replace(MARKER)


def request_preview(library, open_library):
    request = time.time_ns() // 1_000_000
    RESET_TEMP.write_text(f"window.outermindPreviewReset?.({request}, {json.dumps(library)}, {json.dumps(open_library)});\n", encoding="utf-8")
    RESET_TEMP.replace(RESET)
    publish_revision()
    destination = "OuterMind Library" if open_library else "a fresh OuterMind setup"
    print(f"Requested {destination} in the local preview.", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_mutually_exclusive_group()
    actions.add_argument("--reset-setup", action="store_true", help="Restart onboarding and reset the import tutorial in the local preview")
    actions.add_argument("--reset-library", action="store_true", help="Archive imported references and restart at the starter library")
    actions.add_argument("--open-library", action="store_true", help="Reload and start at Library after onboarding")
    actions.add_argument("--reload", action="store_true", help="Clear the previous walkthrough and open the starter Library after onboarding")
    args = parser.parse_args()
    if args.reset_setup or args.reset_library or args.open_library or args.reload:
        request_preview(args.reset_library or args.reload, args.open_library or args.reload)
        raise SystemExit

    previous = snapshot()
    publish_revision()
    print("Watching OuterMind preview files.", flush=True)
    while True:
        time.sleep(0.75)
        current = snapshot()
        if current != previous:
            previous = current
            publish_revision()
