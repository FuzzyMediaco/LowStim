"""Check a running, extracted complete ZIP with a clean headless Chromium profile.

Run the platform launcher first. Argument 1 is the public JFK WAV test sample.
"""
import base64
import json
import os
from pathlib import Path
import sys
import tempfile
from playwright.sync_api import sync_playwright

home = "http://127.0.0.1:41731/"
errors = []
external = []


def start(profile, offline=False):
    ctx = pw.chromium.launch_persistent_context(profile, executable_path=os.getenv("CHROMIUM_PATH"),
        args=["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", "--disable-dev-shm-usage"],
        offline=offline, viewport={"width": 910, "height": 640})
    page = ctx.pages[0]
    page.set_default_timeout(120000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    ctx.on("request", lambda req: external.append(req.url) if req.url.startswith(("http:", "https:")) and not req.url.startswith(home) else None)
    page.goto(home)
    page.locator("#surface").wait_for()
    return ctx, page


with sync_playwright() as pw, tempfile.TemporaryDirectory() as profile:
    context, p = start(profile)
    print("Launcher", p.evaluate("async()=>await(await fetch('release.json')).json()"), flush=True)
    p.evaluate("async()=>{await LowStimOffline.prepare()}")
    for name in ("speech","planner"):
        p.evaluate("async name=>{await LowStimModels.install(name)}",name)
        print("Installed",name,flush=True)
    p.wait_for_function("navigator.serviceWorker.controller !== null")
    context.close()
    context, p = start(profile, True)
    status = p.evaluate("LowStimModels.status()")
    assert status["speech"] and status["compact"] and status["planner"]
    clip = base64.b64encode(Path(sys.argv[1]).read_bytes()).decode("ascii")
    words = p.evaluate("""async src=>{
      const bytes=Uint8Array.from(atob(src),c=>c.charCodeAt(0));
      const clip=await new OfflineAudioContext(1,1,16000).decodeAudioData(bytes.buffer);
      return await LowStimModels.transcribe(clip.getChannelData(0))
    }""",clip)
    assert "country" in words.lower()
    print("After browser restart, offline",words,flush=True)
    p.locator("#surface").press("t")
    p.locator("#idea").fill("A walking turtle with a tiny village and a windmill on its back")
    p.locator("#idea").press("Enter")
    p.locator("#save").click()
    p.wait_for_function("async ()=>(await LowStimAccount.list()).length===1")
    recipe=p.evaluate("async ()=>(await LowStimAccount.list())[0].recipe")
    assert recipe["subject"]=="turtle" and recipe["source"]["planner"]=="qwen-workshop", recipe["source"]
    assert {x["form"] for x in recipe["space"]["parts"]} >= {"cabin","rotor","leg"}
    print("Saved offline", recipe["source"], flush=True)
    context.close()
    context, p = start(profile, True)
    p.locator("#surface").press("Enter")
    p.locator("#menu").click()
    p.locator('[data-tab="library"]').click()
    p.locator("#saved .project-row button").first.click()
    p.locator("#save").wait_for()
    assert "turtle" in p.locator("#surface").get_attribute("aria-label").lower()
    assert p.evaluate("async ()=>(await LowStimAccount.list())[0].recipe")==recipe
    for route in ["gallery","gallery.html"]:
        p.goto(home+route)
        p.locator("#examples button").first.wait_for()
        assert p.locator("#examples button").count()==len(json.loads((Path(__file__).resolve().parents[1]/"dist/examples.json").read_text()))
    context.close()
    print("Restored after next browser restart, galleries available",flush=True)
    assert not errors and not external,(errors,external)
