# LowStim 0.5 spatial studio evidence · 20 December 2026

[Before](baseline.png) and [candidate](candidate.png) show the same request for a walking turtle carrying a village and a windmill. The original was captured on the live Worker. The second image came from the local candidate's slate. These are distinct generations. [Gallery sheet](gallery.png) shows the actual raster output across 26 examples. [Rocket rotations](rocket-views.png) show the drawn silhouette in three views. [Playable gallery](playable.png) shows the offline single-file version.

![Walking village](candidate.png)

## What changed for drawings

The [frozen gates](gates.md) preceded the changes. The same quantized CNN runs in both versions. A second pass asks whether reflected and slightly rotated views of uncertain ink agree, bounded to small groups. The interpreter can still abstain. The largest grouped object is scored. A decision to keep the ink unnamed does not count as a correct label. The raw image classifier and the final interpreter have different jobs.

| Public sample | Input | Raw top 1, both | 0.4.1 interpreted | 0.5 interpreted | 0.5 labeled | Correct among labeled |
|---|---|---|---|---|---|---|
| Existing 192 | Original | 133 | 112 | 115 | 134 | 85.8% |
| Existing 192 | Interrupted and rotated | 96 | 46 | 49 | 69 | 71.0% |
| Independent 392 | Original | 275 | 224 | 230 | 275 | 83.6% |
| Independent 392 | Interrupted and rotated | 205 | 101 | 107 | 173 | 61.8% |

The new set contains eight drawings per real class. Clean gains occurred for airplane, moon, star, snowflake, hat and eye. Damaged gains occurred for airplane, mushroom, star, hat, ladder and circle. No class lost net matches. One additional clean drawing received a wrong label. The prior precision values were 224/268 and 101/167. 117 clean and 219 damaged inputs still had no primary label. This is a small, pre-filtered public sample with unknown ages and no stable artist identity. It cannot establish accuracy for a particular child, open-ended drawings, or new artists. Google Creative Lab and contributors, [Quick, Draw! Dataset](https://github.com/googlecreativelab/quickdraw-dataset), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original labels, keys and XY strokes were extracted and transposed. The damage transform is in the evaluation tool.

The authored input suite passed [10/10](results/authored.json) and [10/10 fixed perturbations](results/transformed.json). This covers three off-axis fins, grouping and overlap, arrow association, printed text, a drawn harbor, invention and scribble preservation. The second set shares the original designs. [Previous pipeline](results/prior.json) · [New pipeline](results/review.json) · [Existing cross-check](results/existing.json). To repeat from the repository root, check out 993cbe8 in a separate directory and run the commands below with BASE pointing to its dist folder.

~~~sh
node tools/quickdraw-eval.cjs --set offline/evaluation/spatial/drawings.ndjson --dist "$BASE"
node tools/quickdraw-eval.cjs --set offline/evaluation/spatial/drawings.ndjson
node tools/quickdraw-eval.cjs --gate
node tests/spatial-drawing-gate.cjs
node tools/sketch-eval.cjs --gate
node tools/sketch-eval.cjs --gate --final
~~~

## Model selection

The CPU training experiment used the pinned Qwen2.5 0.5B Instruct base, 76 authored training rows and 34 validation rows. No user drawings or recordings were used. Seed 7311. PyTorch 2.8.0 CPU, PEFT 0.16.0 and Transformers 4.53.3. The original 52 training rows were mixed with 24 new part assembly examples. The 26 original paraphrases and 8 assembly prompts selected the epoch. [Teacher-forced metrics](results/training.json) improved from 69.34% to 89.94% at epoch 2. The application decodes and executes plans, so that metric alone cannot choose an adapter.

Run npm run build first, use the base and conversion prerequisites in [tuning](../../tuning/README.md) and add --workshop --threads 3 --epochs 2 to the Python trainer. Convert to a separate GGUF. For an experiment, copy dist without download into a scratch folder, replace only its adapter and its bytes and SHA-256 entry in model-assets.json. Run the offline browser test on both directories with matching inputs. The converted experiment was 723,680 bytes with SHA-256 5ba3a28ccfe160b0172694510dd116d2718af30d6c38e4f26fee3251b2a84757. It is excluded from the app.

~~~sh
LOWSTIM_TEST_DIST="$SCRATCH_DIST" LOWSTIM_EVAL="$OUT/parts.json" LOWSTIM_LEGACY_EVAL="$OUT/legacy.json" node tests/browser-models.cjs "$QWEN" "$WHISPER" "$JFK"
LOWSTIM_FINAL="$OUT/composition.json" node tests/browser-models.cjs "$QWEN" "$WHISPER" "$JFK" "$LARGE"
~~~

| Compact decoder | Form, trigger and action matched out of 9 | Including location | Actor, mechanic, setting, accent matches out of 26 |
|---|---|---|---|
| [Existing adapter](results/control.json) | 7 | 3 | [20, 14, 20, 11](results/control-legacy.json) |
| [Experimental adapter](results/experimental.json) | 7 | 4 | [20, 14, 20, 8](results/experimental-legacy.json) |

Both decoded all 26 valid legacy plans. One response can propose several tools. Presence of a match does not penalize extras. These eight prompts are development validation cases. Earlier exploratory runs, before the final walking constraint, matched [2/9 unrestricted](results/old.json) and [6/9 guided](results/guided.json). The paired comparison above uses the same final constraints for both adapters. Keep the existing adapter. It also preserves compatibility with existing installations. Some targets such as a breathing cabin are subjective.

A separate [eight-prompt challenge](final.json) was frozen before training. [Final runs](results/composition.json) checked the named base, explicitly required forms, specified counts and any stated trigger/action on a relevant part. The built-in planner, compact Qwen and extended Qwen each passed 6/8. All three missed the base object for suitcase and teapot, despite supplying accessories. They fell back to an invented body. Do not tune on this set. Check the next version on new prompts. The score tests the integrated structure and a subset of relations. It cannot establish visual quality or originality. Wall time per plan in the headless cloud session was 1–9 ms built-in, 1.68–7.12 s compact and 5.14–66.17 s extended, including cold starts and concurrent work. The optional larger model offered no measurable gain on these cases. [Offline model log](results/offline-models.txt) also shows the unrelated flag in place of a requested lighthouse. Speech testing used a public English reference recording.

## Rendering, play and packaging

- [GitHub Actions](https://github.com/FuzzyMediaco/LowStim/actions/runs/50687532112) verified commit 35432e8. The 46 tests, strict TypeScript, generated artifacts, catalog and browser gates passed. Each browser rendered 1,248 frames. All 26 examples had distinct final raster hashes after 48 steps each. Update and paint p95 was 1.4 ms in Chromium and 3 ms in WebKit. The sketch worker p95 was 3.3 ms. None of these timings includes a physical display or its input sensor.
- The engine bundle grew from 131,807 to 218,128 bytes uncompressed. An [early development soak](results/early-soak.ndjson) ran the gallery while turning and touching a second turtle on the same page. It sampled 17,245 frames in 601 seconds, p95 9.8 ms CPU update and render, p95 33.4 ms between selected frames, peak sampled JS heap 38,375,177 bytes. The hash identifies an intermediate build. It ran concurrently with CPU training. Browser heap excludes native model allocations, total process memory and graphics resources. No battery or thermal claim follows.
- The [catalog audit](results/catalog.json) checked all 306,000 legacy raster variants, 156,672 structural assemblies and 1,300 style records per category. These come from 153 master designs. They do not establish 306,000 distinct 3D objects or 2,600 different game engines. Many older silhouettes use raised relief. The 26 gallery examples exercise a sample of combinations.
- Automated browser interaction verified a rear-side surface stroke disappearing from the front, a two-finger turn using Chromium touch events, keyboard and one-finger turns, editing a village, reusing a marked rocket, saved history, conflict copies under a local Worker and SQLite fixture, offline gallery and upgrade from the published shell. Final CI tested upgrades from both 0.4.0 and 0.4.1. The [portable gallery check](results/gallery-smoke.json) selected, interacted with and restarted every example and exported an ink puzzle from HTML injected into offline Chromium. The managed browser disallows file URL navigation.
- The [Linux launcher run](results/linux-offline.txt) used the extracted complete ZIP and a fresh Chromium profile. It installed compact Qwen and Whisper from loopback, closed the browser, restarted offline, transcribed the JFK sample, created a walking village using the model through the actual typing UI, saved it, restarted offline again, reopened the save and loaded both gallery URLs. Repeat with tests/launcher-offline.py and the reference WAV while the launcher runs.
- [Packaged assets](results/artifacts.json) were inspected inside actual ZIP, APK and Electron ASAR payloads. Windows checks normalize CRLF after integrity verification. [Loopback Worker downloads](results/preview-downloads.json) passed full SHA-256, HEAD lengths and 45 GET ranges across 15 routes, including the nine preserved [old versioned downloads](results/production-0.4.1.json). The candidate Android APK is distributed separately for testing. These checks use a local static-asset adapter. Cloudflare edge behavior still requires the release account.
- Visual inspection used browser captures. All play results are automated. No human or child playtest was conducted. See the [dated handoff](../../../handoffs/2026-12-20-lowstim-spatial-studio.md) for physical Android results and remaining platform and release gates.

## Physical Android

A physical Android phone running Android 17 opened the 0.4.1 production gallery in Chrome and launched the rocket. The private owner preview required an authenticated browser session there. Candidate testing instead used the isolated ARM64 app under Android's normal installer and Play Protect. The first build installed and failed at startup. After the startup fix, the second build installed, opened on dotted paper and exposed the tools at the double tap.

Using remote touch automation on that phone, the built-in planner produced a walking turtle with a village and a windmill from typed text. It turned with **Turn in 3D**, saved on the device and reopened in that orientation. Five paths from the authored rocket drawing generated a rocket without text. A 4.35-second hold reached the stars and a displayed high point of 499 m. A rear hatch drawn via **Draw on a surface** disappeared from the front. After saving the front view and opening the creation from Saved, turning it around revealed the hatch again.

The browser's two-pointer test passed. Injected multiple paths on Android did not reliably turn the object. Verify with two real fingertips before closing the touch gate. The Android process stayed available through backgrounding. This does not establish cold process or OS restart recovery. No phone recording, model import, update of the original app, device reset or network-setting change was made.

- [Device build](https://github.com/FuzzyMediaco/LowStim/actions/runs/50686436507) has the separate application ID and test signer. [Standard-ID workflow](https://github.com/FuzzyMediaco/LowStim/actions/runs/50687531208) passed packaging. Its [artifact](results/standard-android.json) has the same classes.dex as the device build and passed the shared-asset checks. It was not installed over the existing app.
- [Desktop workflow](https://github.com/FuzzyMediaco/LowStim/actions/runs/50685215022) exercised packaged Electron startup and reference speech on Linux x64, Windows x64 and both Mac architectures. The desktop wrapper and application assets were unchanged between 395b31c and 35432e8. The results do not cover first-run OS signing dialogs, production enrollment or physical Mac and Windows installation.

## Recheck the artifacts

Use a standard shell with Node 24, Python 3.11+, Python Playwright and Chromium. Point CHROMIUM_PATH at a system browser if needed. The gallery command builds a self-contained document with embedded font license. The download checker reads every route in the staged index, plus the app-only ZIP, and streams several GB. Use a loopback preview first.

~~~sh
node tools/portable-gallery.cjs /tmp/LowStim-playable-gallery.html
python3 tests/portable-gallery.py /tmp/LowStim-playable-gallery.html
python3 tools/check-packages.py "$EXTRACTED_WORKFLOW_ARCHIVES"
python3 tests/downloads.py http://127.0.0.1:3000
~~~

A separate [full packaging rehearsal](results/package-rehearsal.json) included the standard-ID Android test archive. Renderer assets, the complete ZIP and preserved archives were copied into an isolated staging directory. Running the deployment module's asset collection, download validation, schema parsing and Worker bundling produced 102 assets, 96 unique payloads, 12 schema statements and a 27,896-byte Worker bundle. All 17 routes passed HEAD length, streamed SHA-256 and 51 total range checks on loopback, including both candidate Android URLs. No migration or deploy function ran. The regular Android signer is disposable. The isolated phone test archive was excluded from this index.
