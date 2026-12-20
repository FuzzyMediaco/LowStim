"""Check the staged index against the real response for every URL.

Pass the loopback preview or the authorized deployment origin. Full verification
streams several GB. No credentials, remote index or app state are required.
"""
from hashlib import sha256
import json
from pathlib import Path
import sys
from tempfile import TemporaryFile
from urllib.request import Request, urlopen


def check(origin, name, spec):
    url = origin + name
    size = spec["bytes"]

    def get(method="GET", headers=None):
        return urlopen(Request(url, method=method, headers={
            "User-Agent": "LowStim archive verification (FuzzyMediaco/LowStim)",
            "Accept-Encoding": "identity", **(headers or {})
        }), timeout=120)

    with get(method="HEAD") as response:
        assert response.status == 200 and int(response.headers["Content-Length"]) == size, name

    digest = sha256()
    with TemporaryFile() as file:
        with get() as response:
            assert response.status == 200, name
            while block := response.read(1024 * 1024):
                file.write(block)
                digest.update(block)
        assert file.tell() == size and digest.hexdigest() == spec["sha256"], name
        boundary = spec["parts"][0]["bytes"] if len(spec["parts"]) > 1 else size // 2
        for start, end in [(0, 255), (boundary - 27, boundary + 86), (size - 145, size - 1)]:
            with get(headers={"Range": f"bytes={start}-{end}"}) as response:
                assert response.status == 206, name
                assert response.headers["Content-Range"] == f"bytes {start}-{end}/{size}", name
                file.seek(start)
                assert response.read() == file.read(end - start + 1), name
    return dict(path=name, bytes=size, sha256=digest.hexdigest(), verifiedRanges=3)


root = Path(__file__).resolve().parents[1] / "dist/download"
files = json.loads((root / "files.json").read_text())
app = root / "LowStim-offline.zip"
files["/download/" + app.name] = dict(bytes=app.stat().st_size, sha256=sha256(app.read_bytes()).hexdigest(), parts=[])
print(json.dumps([check(sys.argv[1].rstrip("/"), key, info) for key, info in files.items()], indent=2))
