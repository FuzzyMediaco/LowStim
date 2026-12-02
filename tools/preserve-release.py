"""Keep an existing validated download release available under a versioned URL."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil

root = Path(__file__).resolve().parents[1] / "dist"
parser = argparse.ArgumentParser()
parser.add_argument("version", help="The currently assembled release, such as v0.3.1")
args = parser.parse_args()
if not re.fullmatch(r"v\d+\.\d+\.\d+", args.version):
    parser.error("Enter a version in v0.0.0 form.")
download = root / "download"
current = json.loads((download / "files.json").read_text())
archive = download / "releases" / args.version
archive.mkdir(parents=True, exist_ok=True)

def stash(part):
    source = root / part["path"].lstrip("/")
    # Base models are content-pinned and shared across these two releases.
    if part["path"].startswith("/download/packs/") and not source.name.startswith("android-"):
        return part
    target = archive / source.name
    shutil.copyfile(source, target)
    return {"path": "/" + target.relative_to(root).as_posix(), "bytes": part["bytes"]}

slim = download / "LowStim-offline.zip"
with slim.open("rb") as handle:
    checksum = hashlib.file_digest(handle, "sha256").hexdigest()
entries = {"LowStim-offline.zip": {"bytes": slim.stat().st_size, "sha256": checksum,
                                   "parts": [{"path": "/download/LowStim-offline.zip", "bytes": slim.stat().st_size}]}}
entries.update({Path(key).name:value for key,value in current.items() if key in
                ["/download/LowStim-complete.zip","/download/LowStim-Android-ARM64.zip"]})
preserved = {}
for name, info in entries.items():
    parts = [stash(part) for part in info["parts"]]
    preserved[f"/download/releases/{args.version}/{name}"] = {**info,"parts":parts}
(archive / "index.json").write_text(json.dumps(preserved,separators=(",",":"))+"\n")
