# LowStim 0.4.1 drawing interpretation candidate

December 2, 2026

## Production release

The owner directed immediate publication after the candidate checks. LowStim 0.4.1 went live at 16:54 UTC with 100% of Cloudflare Worker traffic. The merged application commit is `180a4f71bd9e639bde1c537c301fa603e2c065f7`, deployment `f9b46678-7083-4617-96cd-7a994adf1b52`, and Worker version `1f729925-fc69-4380-ad85-b64b8e92e638`. All three current download aliases point to 0.4.1. The historical release URLs remain pinned. [Live app](https://lowstim.fuzzymedia.workers.dev/) · [0.4.1 downloads](https://github.com/FuzzyMediaco/LowStim/releases/tag/v0.4.1)

For rollback, use the previous 0.4.0 Worker version `092a5129-d6e4-4072-b9d8-fb39db547608`. The database schema is unchanged from 0.4.0. The native Android package is test-signed. The physical Android and iOS checks remain open, and both hosted Apple silicon jobs were canceled before any build steps. [Release and rollback](../docs/release.md)

Production Chromium verified the drawing and typing flow against 0.4.1 with networking blocked after the shell was cached. The generated course kept both drawn shorelines and saved locally. Both gallery URLs opened the published example offline. Two disposable signed-in sessions verified cloud saves and preservation of a conflicting offline edit. The temporary account and its records were removed after the test. All three live download aliases matched the package hashes below. The versioned download links served the expected sizes and byte ranges.

## State

The owner requested a release-quality creative slate with drawing interpretation first, preservation of original geometry and optional local models. The original verification target includes real device installation, update and offline tests, with Pixel 9 Pro first. At the candidate checkpoint, 0.4.0 was live and 0.4.1 was on the implementation branch for device testing.

| Item | Reference |
| --- | --- |
| Baseline | Production 0.4.0, application release commit `788769a`, previous main `cea6bdc`. [Previous handoff](2026-12-02-lowstim-composable-creative-studio.md) |
| Architecture review | `docs/architecture-review-2026-12-01` at `3a704fa`. [Design record](../docs/architecture/2026-12-01-modernization-review.md) |
| Work branch | `lowstim/sketch-intent-2026-12-02`. Gates and authored cases froze in `059599b`. Exact candidate application and archive source is `d85158d3d037cf930fe7aa297fb9ff03b736aafe`. |
| Live baseline | Cloudflare deployment `68d5092a-7791-4d26-ad87-4f558a4dcdb6`, version `092a5129-d6e4-4072-b9d8-fb39db547608`. [Current app](https://lowstim.fuzzymedia.workers.dev/) |
| Candidate data | Existing v3 plan and portable format. Shared static assets. No new D1 migration is needed. |

## Implemented

- The sketch worker keeps meaningful corners when reducing dense strokes. It groups nearby marks, distinguishes crossing outlines, and can reunite small detached details when the complete stroke raster provides strong matching evidence.
- The same local interpreter detects separate arrowheads, single-stroke arrows and their nearby endpoints. Block-print captions can name an object through an attached pointer. Explicit handwriting mode reads multiple rows in order for review. Mixed typed or spoken context remains editable and uses the original sketch.
- New and edited scenes render bounded normalized contours. Related objects can retain their scale and spatial overlap. The boat course uses drawn island contours for fixed obstacles and keeps its markers clear of shore. Rocket evidence is evaluated at multiple orientations and retains the three-fin example. Unknown scribbles remain usable as ink. Existing v3 saves still replay.
- The selected 52-label CNN starts from the 0.4.0 weights and trains on reproducible rotation, fading and missing-ink augmentation. The calibrated classifier and runtime evidence are pinned. The canvas remains blank at launch, and all expensive sketch recognition normally runs in its existing worker.
- The new renderer uses every reusable catalog variant for catalog-backed figures. The exhaustive catalog check verifies 306,000 visible rasters, including 156,672 structurally distinct assemblies, and 1,300 executable styles in each group through the existing style runtime. The gallery has 15 playable examples, including five new drawing cases. These counts describe actual catalog coverage. Qualitative and interaction results come from the gallery and test runs.
- The browser upgrade check closes the old page and waits for the replacement service worker to activate before asserting cache contents. Opening another tab during activation can hold the outgoing worker in use. The existing service worker implementation passed the deterministic upgrade test.

## Verification

- 33 fast tests, strict TypeScript, asset regeneration, npm audit, full catalog and both drawing scenario splits passed. Each scenario split passed 10/10, up from 5/10. Chromium exercised the mixed drawn-harbor flow and recorded p95 worker response of 5.3 ms on the development host. Final render CI exercised 720 frames across 15 distinct outputs per browser engine. Paint and update p95 was 5.2 ms in Chromium and 2 ms in WebKit on the CI host. [Studio verification](https://github.com/FuzzyMediaco/LowStim/actions/runs/46830664024)
- The original 6,240-example benchmark went from 74.21% to 76.28% clean and from 46.62% to 54.39% on the damaged-image check. A second 192-sketch cross-check used disjoint drawing IDs and lacks stable author IDs. On rotated, damaged paths the raw model went from 89 to 96 top-1 matches, and the full interpreter went from 44 to 46 primary matches. These are measured samples. Caption recognition remains strongest for separated printed writing. [Drawing cases, per-label results and model digest](../offline/evaluation/sketch-intent-gates.md)
- Chromium checked a blank first launch, gestures, handwriting, drawing and text together, saves, version history, import and export, offline guest replay, older-worker update, gallery routes and a two-session conflict using a fixture database. The gallery was visually reviewed. A drawn harbor course was completed with the actual deterministic simulation. All 150 seeded scribble scenes stayed valid during playback. The 0.4.0 validator and runtime also opened all 15 candidate gallery saves.
- Both local Qwen profiles and Whisper ran offline in Chromium. The complete Linux ZIP resumed speech at byte 8,388,608, generated a rocket with local Qwen, and restored the save after reload. It made zero external requests in the test. The compact profile and speech smoke took 31.34 seconds including local transfers and browser setup. That run measured the test process only for RSS. Full browser memory and handset sustained performance remain open.
- The exact candidate Android build passed CI. Linux, Windows, and Intel macOS Electron launch and offline speech checks passed. The Apple silicon workload was queued in the main desktop matrix and in the separate `macos-26` check at the checkpoint. The Apple silicon Go executable was cross-built into the complete ZIP. [Android build](https://github.com/FuzzyMediaco/LowStim/actions/runs/46830748254) · [Desktop matrix](https://github.com/FuzzyMediaco/LowStim/actions/runs/46830752783) · [Dedicated Apple silicon check](https://github.com/FuzzyMediaco/LowStim/actions/runs/46831298543)
- Android physical baseline evidence is a successful 0.4.0 ZIP download, extraction, and arrival at Play Protect's scan screen. The owner was asked to approve scanning through the normal Android flow. Physical installation, in-place update to 0.4.1, native offline microphone, and iPhone/iPad Home Screen testing are release gates. The connected session has no iOS device. Battery, sustained latency and memory pressure on those devices remain unmeasured.

## Verified candidate archives

All three ZIPs were produced from the exact application candidate. The build machine verified the archived runtime files and reconstructed and hashed download streams, including preserved 0.4.0 and 0.3.1 paths. Locally bound Worker tests returned exact HEAD sizes and ETags plus aligned byte ranges, including across archive segments. The published ZIPs are byte-identical to these files.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| Complete desktop ZIP | 539,945,961 | `343bfa6cbd92aab78a30d5088348f4f89fc99f20dcf4c12eca9728bdb90bd238` |
| App-only desktop ZIP | 16,379,410 | `bf6803726387f8da1e59a360b4ea7ea5caf0f5fecc174642dece070d0e12312c` |
| Android ARM64 ZIP | 32,416,103 | `4ac14415e58a7b17aee18d5a11a661731b382bcc8072844ef44bbb93774ac15e` |
| Android APK inside the ZIP | 38,542,671 | `74e6a84a800388eac4c12ff2ec9143129699848f0437e26df81c71919418813b` |

The package files are in `/workspace/shared/downloads/lowstim-0.4.1-candidate/` while this workspace is available. The Android APK is version code 6, uses the same local test signer as 0.4.0, and passes v3 signature and 16 KiB alignment verification. It requests microphone permission and has no Android Internet permission. Desktop Go launchers are unsigned. [Installation](../README.md)

## Resume the remaining gates

1. With owner authorization, let Play Protect scan and install the public 0.4.0 APK on the connected Android phone. Use the 0.4.1 test ZIP for a matching-signer in-place update. Draw, play, record a spoken prompt, save and reopen. Verify launch and the library in airplane mode with the owner's device available. Preserve the existing app data.
2. On an iPhone or iPad, use the candidate in Safari and add it to the Home Screen. Prepare offline assets. Close it, disconnect the network, reopen it, draw and save, then relaunch and reopen the creation. Check both gallery routes. Record actual model, OS and outcome. An authenticated Cloud preview on port 3000 was prepared for candidate checks in this workspace.
3. Record device outcomes against the published 0.4.1 hashes. For subsequent builds, preserve the previous release indexes and verify the live build, browser flows, disposable synced records, service-worker update and archive integrity. [Release and rollback](../docs/release.md)
4. Expand interpreter quality with independently consented writers and sketchers. Broader handwriting, dense multi-object diagrams and hard ambiguities still need diverse examples and measurement. Keep the original frozen gates and add any failures as new regression cases.

For the exact published application, check out the production commit above. Edit `src/input/` and `src/engine/` as the canonical source. Run `npm run check`, both `tools/sketch-eval.cjs` gates, `tools/quickdraw-eval.cjs --gate`, the browser/model checks, and `tools/build-offline.py`. Commit regenerated browser assets and retain the model data notices. [Architecture](../docs/architecture/studio.md)
