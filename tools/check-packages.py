"""Check desktop and Android candidate archives against the current built scene files.

Pass the folder holding the original extracted workflow outputs, the Android test
ZIP, and the two local launcher ZIPs. Accept the CI prefixes or an added version.
"""
from hashlib import sha256
from pathlib import Path
import io
import json
import sys
import tarfile
import zipfile

dist = Path(__file__).resolve().parent.parent/"dist"
folder = Path(sys.argv[1])
files = ["studio-engine.js","release.json","vision-weights.js","examples.json","slate.js","account.js","gallery.js","gallery.html"]
manifest = json.loads((dist/"model-assets.json").read_text())


def checked(content, name):
    assert content == (dist/name).read_bytes(), name


def verify_asar(data, windows=False):
    # Electron archives use a 16-byte pickle header followed by a JSON directory.
    start = 8 + int.from_bytes(data[4:8],"little")
    entries = json.loads(data[16:16+int.from_bytes(data[12:16],"little")])["files"]["dist"]["files"]
    for name in files:
        entry = entries[name]
        pos = start + int(entry["offset"])
        source=data[pos:pos+entry["size"]]
        # Git for Windows checks text out with CRLF. Check the actual packaged
        # SHA against the ASAR directory before comparing source text.
        if "integrity" in entry:
            assert sha256(source).hexdigest()==entry["integrity"]["hash"]
        checked(source.replace(b"\r\n",b"\n") if windows else source,name)


def check(path):
    if path.name.endswith(".tar.gz"):
        with tarfile.open(path,"r:gz") as tar:
            [entry]=[m for m in tar if m.name.endswith("/resources/app.asar")]
            verify_asar(tar.extractfile(entry).read())
        return "electron"
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None
        if "LowStim.apk" in archive.namelist():
            with zipfile.ZipFile(io.BytesIO(archive.read("LowStim.apk"))) as apk:
                assert apk.testzip() is None
                for name in files:
                    checked(apk.read("assets/"+name),name)
                assert {"lib/arm64-v8a/libforge.so","lib/arm64-v8a/libslate_speech.so"}.issubset(apk.namelist())
                assert sha256(apk.read("assets/tiny.en-q5_1.bin")).hexdigest()==manifest["weights"]["speech"]["sha256"]
                assert sha256(apk.read("assets/lowstim-lora.gguf")).hexdigest()==manifest["adapter"]["sha256"]
                return "android-arm64"
        if "LowStim/slate/release.json" in archive.namelist():
            for name in files:
                checked(archive.read("LowStim/slate/"+name),name)
            if "complete" in path.name:
                for v in manifest["weights"].values():
                    with archive.open("LowStim/slate/model-packs/"+v["url"].split("/")[-1]) as infile:
                        h=sha256()
                        while chunk:=infile.read(1048576):
                            h.update(chunk)
                        assert h.hexdigest()==v["sha256"]
                return "launcher-with-models"
            return "launcher"
        [entry]=[name for name in archive.namelist() if name.lower().endswith("/resources/app.asar")]
        verify_asar(archive.read(entry),"win32" in entry.lower())
        return "electron"


result={}
for path in sorted(folder.glob("LowStim-*")):
    if path.name.endswith((".tar.gz",".zip")):
        kind=check(path)
        with path.open("rb") as infile:
            h=sha256()
            while chunk:=infile.read(1048576):
                h.update(chunk)
        result[path.name]=dict(kind=kind,bytes=path.stat().st_size,sha256=h.hexdigest())
assert result
print(json.dumps(result,indent=2))
