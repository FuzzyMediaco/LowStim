"""Freeze a second public, drawing-disjoint test sample without reading labels from model outputs.

Google Creative Lab and contributors, Quick, Draw! CC BY 4.0.
https://github.com/googlecreativelab/quickdraw-dataset
Reduces the simplified data to IDs, local class names and transposed XY strokes.
"""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import runpy
import sys
from urllib.parse import quote
from urllib.request import Request, urlopen

root = Path(__file__).resolve().parent.parent
classes = runpy.run_path(str(root/"sketch/train-expanded.py"))["CLASSES"]
past = {json.loads(v)["id"] for v in (root/"offline/evaluation/quickdraw-fresh.ndjson").read_text().splitlines()}


def sample(item):
    label, name = item
    url = "https://storage.googleapis.com/quickdraw_dataset/full/simplified/" + quote(name) + ".ndjson"
    for attempt in range(3):
        count, rows, seen = 0, [], set(past)
        try:
            with urlopen(Request(url, headers={"Range":"bytes=0-4194303"}), timeout=45) as source:
                for line in source:
                    record = json.loads(line)
                    if not record.get("recognized") or not record.get("drawing"):
                        continue
                    count += 1
                    key = str(record["key_id"])
                    if count > 1500 and (count - 1500) % 17 == 0 and key not in seen:
                        rows.append(dict(id=key,label=label,strokes=[list(zip(*path)) for path in record["drawing"] if path[0]]))
                    seen.add(key)
                    if len(rows) == 8:
                        return rows
            raise RuntimeError(f"Missing samples for {name}")
        except (OSError, ValueError, RuntimeError):
            if attempt == 2:
                raise


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows = [r for batch in pool.map(sample, classes.items()) for r in batch]
    assert len({v["id"] for v in rows}) == len(classes)*8
    data = "".join(json.dumps(r,separators=(",",":"))+"\n" for r in rows).encode()
    print(len(rows), hashlib.sha256(data).hexdigest())
    with Path(sys.argv[1]).open("xb") as target:
        target.write(data)
