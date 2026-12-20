"""Restore prior versioned downloads from their public, pinned release index.

Run model-downloads.py once first so the shared content-addressed model parts
exist. Rerun it after this script to include all verified archives in files.json.
This never downloads an executable for use by the build or edits a live Worker.
"""
import hashlib
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen

DIST = Path(__file__).resolve().parents[1] / 'dist'
ROOT = DIST / 'download/releases'
ORIGIN = 'https://lowstim.fuzzymedia.workers.dev'
INDEX = json.loads(Path(sys.argv[1]).read_text())
WEIGHTS = json.loads((DIST/'model-assets.json').read_text())['weights']
FILES = ['LowStim-offline.zip', 'LowStim-complete.zip', 'LowStim-Android-ARM64.zip']


def fetch(url, start, size):
    request = Request(ORIGIN + url, headers={'User-Agent': 'LowStim archive verification (FuzzyMediaco/LowStim)', 'Range': f'bytes={start}-{start+size-1}'})
    with urlopen(request, timeout=80) as response:
        data = response.read(size + 1)
        expected = f'bytes {start}-{start+size-1}/'
        if response.status != 206 or not response.headers.get('Content-Range','').startswith(expected) or len(data) != size:
            raise ValueError(f'Incomplete range from {url} at {start}')
        return data


def restore(tag):
    prefix = f'/download/releases/{tag}/'
    folder = ROOT / tag
    restored = {}
    with TemporaryDirectory(dir=ROOT) as scratch:
        stage = Path(scratch)
        for filename in FILES:
            url = prefix + filename
            record = INDEX[url]
            size = 0
            checksum = hashlib.sha256()
            parts = []
            for part in record['parts']:
                path, n = part['path'], part['bytes']
                if not 0 < n <= 25 * 1024**2:
                    raise ValueError(f'Unreasonable part length for {path}')
                # v0.3.1 stored identical weights without the digest directory.
                legacy = re.fullmatch(r'/download/packs/(planner|speech)-[0-9]+\.bin',path)
                if legacy:
                    key = WEIGHTS[legacy[1]]['sha256'][:16]
                    path = f'/download/packs/{key}/{Path(path).name}'
                if re.fullmatch(r'/download/packs/[0-9a-f]{16}/(planner|speech)-[0-9]+\.bin',path):
                    actual = DIST / path[1:]
                else:
                    name = Path(path).name
                    if not re.fullmatch(r'LowStim-offline\.zip|(?:zip-header-[0-9]+|zip-end|android-[0-9]+)\.bin',name):
                        raise ValueError(f'Unexpected part {path}')
                    actual = stage / name
                    path = prefix + name
                    if not actual.exists():
                        kept = folder / name
                        actual.write_bytes(kept.read_bytes() if kept.is_file() else fetch(url,size,n))
                with actual.open('rb') as stream:
                    data = stream.read(n)
                if len(data) != n:
                    raise ValueError(f'Incomplete part {path}')
                checksum.update(data)
                parts.append({'path': path, 'bytes': n})
                size += n
            if size != record['bytes'] or checksum.hexdigest() != record['sha256']:
                raise ValueError(f'Archive mismatch for {url}')
            restored[url] = dict(bytes=size,sha256=checksum.hexdigest(),parts=parts)
            print('Verified', url, checksum.hexdigest(), flush=True)
        (stage/'index.json').write_text(json.dumps(restored,separators=(',',':'))+'\n')
        if folder.exists():
            if json.loads((folder/'index.json').read_text()) != restored:
                raise ValueError(f'Existing archive differs for {tag}. Check its origin.')
        else:
            stage.rename(folder)


ROOT.mkdir(parents=True, exist_ok=True)
versions = sorted({m[1] for k in INDEX if (m:=re.fullmatch(r'/download/releases/(v[0-9]+\.[0-9]+\.[0-9]+)/LowStim-[A-Za-z0-9-]+\.zip', k))})
if not versions:
    raise ValueError('No versioned archives')
for version in versions:
    restore(version)
