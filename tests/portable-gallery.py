"""Exercise a standalone HTML gallery from tools/portable-gallery.cjs."""
import json
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 1080, "height": 868}, offline=True)
    page.set_default_timeout(8000)
    errors, remote, opened = [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: remote.append(r.url) if r.url.startswith("http") else None)
    page.set_content(Path(sys.argv[1]).read_text())
    page.locator("#stage").wait_for()
    buttons = page.locator('#examples button').all()
    expected = json.loads((Path(__file__).resolve().parents[1] / 'dist/examples.json').read_text())
    assert len(buttons) == len(expected) >= 26
    for entry, button in zip(expected, buttons):
        button.click()
        page.wait_for_timeout(60)
        name = page.locator("#title").inner_text()
        assert name == entry["title"]
        box = page.locator("#stage").bounding_box()
        x, y = box["x"] + box["width"]*.49, box["y"] + box["height"]*.55
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+24, y-21, steps=3)
        page.mouse.up()
        if page.locator("#right").is_visible():
            page.locator("#right").click()
        page.locator("#restart").click()
        opened.append(name)
    page.locator('[data-id="from-the-line"]').click()
    with page.expect_download() as download:
        page.locator("#export").click()
    assert json.loads(download.value.path().read_text())["scene"]["version"] == 4
    print(json.dumps(dict(opened=opened, network=remote, errors=errors), indent=2))
    assert not errors and not remote
    browser.close()
