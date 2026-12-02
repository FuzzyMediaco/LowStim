# LowStim 0.4.0 · Composable creative studio

**December 2, 2026**

LowStim is Brigham’s offline-first monochrome canvas. The almost blank, dotted slate reveals tools through intentional gestures. Drawings, handwriting, text and spoken input lead to the same creative planner. The user asked for actual implementation, testing and deployment, with the December 1 architecture review as an input.

## Sources and release

| Item | Record |
| --- | --- |
| Repository | [FuzzyMediaco/LowStim](https://github.com/FuzzyMediaco/LowStim) |
| Prior production | Main base `5110b90`, version 0.3.1 and Cloudflare version `c9a21118-9791-4a1c-97fd-758b0b91d38a`. [November handoff](2026-11-27-lowstim-cloud-offline-pixel-studio.md) |
| Review | `origin/docs/architecture-review-2026-12-01` at `3a704fa`. Its advisory note is preserved in the repository. [Review](../docs/architecture/2026-12-01-modernization-review.md) |
| Implementation | Branch `lowstim/composable-studio-2026-12-02`. Core commit `6fe65f3`, documentation and notice commit `1081ada`. Gallery cache correction on `lowstim/gallery-cache-fix-2026-12-02`. Exact application and downloadable source SHA `788769a952179446eb4f9d4bbafdd65c7ea79281`. |
| Deployment | Cloudflare deployment `68d5092a-7791-4d26-ad87-4f558a4dcdb6`, Worker version `092a5129-d6e4-4072-b9d8-fb39db547608` at 05:17 UTC. The D1 migration is additive. Roll back to the prior production Worker if required. [Operations](../docs/release.md) |
| Product | [Open LowStim](https://lowstim.fuzzymedia.workers.dev/) · [Generated scene gallery](https://lowstim.fuzzymedia.workers.dev/gallery.html) · [0.4.0 release](https://github.com/FuzzyMediaco/LowStim/releases/tag/v0.4.0) |

## What was requested

Make LowStim a cohesive product with a calm opening, local intelligence, a bounded creative language, meaningful variation, in-place editing and reliable offline use. The user asked for broad sketch interpretation that preserves design details, original play from reusable components, model options suited to hardware, shared builds, optional accounts, conflict-safe synchronization, portable saves, a real playable gallery and measurable release gates. Signing purchases and hosted model access require separate authorization. Pixel 9 Pro remains the first physical target.

The original examples included short taps and held rocket launches, assembly puzzles, a boat that steers around hazards, quiet animal animations, and unexpected interpretations for scribbles. The earliest brief called for at least 100,000 reusable elements, 1,000 animation styles and 1,000 game styles. The app keeps the existing catalog and measures rendered outputs alongside tests of actual behaviors. The user wants structural and interaction variety, so the catalog audit is evidence of inventory, while the scene gallery and play tests are evidence of what the runtime produces.

## Implemented

- Strict TypeScript scene contracts and runtime validation. New version 3 scenes contain stable IDs, shapes and contour geometry, tones, physics, controls, motion, links, camera, stages, seed and model provenance. Scene instructions contain allowlisted data. The Python model training and Go and C++ platform roles are unchanged.
- The composable runtime implements tap versus held rocket flight, island navigation with collect stages, articulated fish and creature motion, linked gears and a pendulum, editable houses, fitting puzzles, collection and a draggable physics playground. The canonical renderer uses the existing pixel grid. Version 1 and 2 saves still use their historical renderer.
- Stroke grouping and geometry, significant points, arrow cues, a new 52-label sketch CNN, and an uppercase handwriting recognizer. The recognizer and planner retain outline and proportion evidence. A three-fin rocket was verified from a drawn fixture. The gallery includes separated marks with a drawn connecting arrow. When a secondary sketch label is uncertain, the renderer can preserve it as a stylized ink form.
- Subtle in-place scene tools, editable speech and handwriting, undo/redo, painting onto existing scenes, and persisted drags for movable pictures. Recording cancellation stops capture. Sound is opt-in and starts silent. Start-up remains blank.
- The built-in planner is always available. The existing tuned Qwen2.5 0.5B remains the compact profile. Optional Qwen2.5 1.5B adds bounded composition. Verified transfers pause and resume from completed 8 MiB pieces. The model manager can import, select, unload, or remove a model. English Whisper stays local on browser and native paths.
- IndexedDB drafts, history, on-device saves, portable files, import, duplication and deletion. Cloudflare account sync uses compare-and-swap revisions and keeps an offline conflicting edit separately. Speech, sketch interpretation and prompt planning run on the device. Explicitly synced creations include their title, scene labels and rendered geometry. Server history keeps up to 32 revisions per project.
- A playable gallery of ten generated creations with portable export. The installable PWA, Go ZIPs and native wrappers stay on one shared canvas and scene format. Versioned archive links keep 0.3.1 available.

## Verification

- Thirty fast tests passed. The legacy catalog audit rendered 306,000 unique rasters across 156,672 structural assemblies. The catalog lists 1,300 entries in each of the animation and game style families. These numbers describe the procedural catalog. Gallery tests measure actual behavior and appearance. The TypeScript build and deterministic generated assets passed. The npm audit found zero vulnerabilities at release time.
- Chromium did blank launch, chooser, handwriting, sketching, edit history, draft restart, portable round-trip, local deletion, offline reopening, two-device conflict recovery and playable gallery export. Chromium and WebKit CI each tested 480 paint/update samples across ten scenes and verified device saves. Final CI paint and update p95 values were 5.5 ms in Chromium and 2 ms in WebKit on the hosted runner.
- At the same 6,240 held-out samples, sketch top-1 improved from 68.88% to 74.21%. The matched perturbation check improved from 24.84% to 46.62%. The handwriting classifier scored 86.86% on 14,400 held-out characters. These rates do not describe an open vocabulary or the accuracy of whole written sentences.
- Both real Qwen profiles and Whisper ran in offline Chromium. The compact profile generated a playable rocket. The extended profile selected a rock obstacle and flag from a typed object grammar and missed a requested lighthouse. The evaluation reports speed and exact structured matches. [Evaluation](../offline/evaluation/README.md)
- The extracted Linux bundle resumed its bundled Whisper transfer from byte 8,388,608, installed both files, transcribed a reference WAV offline, generated a rocket with Qwen, and restored it after reload. No external requests were needed. The other Go executable architecture headers were verified. Native CI and production evidence are listed below.
- Final app source passed the [strict build, full catalog audit, Chromium and WebKit workflow](https://github.com/FuzzyMediaco/LowStim/actions/runs/46815942599). Earlier version 1 and 2 saves replay and can coexist with new scenes. Real Qwen and English Whisper, including an on-canvas spoken edit, were tested with browser microphone input from a synthetic fixture.
- The final ARM64 Android build passed CI. The distributed APK is version code 5, needs Android 12+, verifies with a v3 test signature and 16 KiB alignment, and requests microphone access without Internet permission. The published test signer matches the 0.3.1 APK. Electron start-up and speech smoke passed on Linux, Windows and Intel macOS on the exact release source. The Apple silicon Go launcher and Electron wrapper also passed on `macos-26` using the exact release source with an extra test workflow on `release-check/lowstim-apple-silicon` at `dc3383a`. The regular matrix's `macos-15` arm64 job remained queued during release verification. [Android](https://github.com/FuzzyMediaco/LowStim/actions/runs/46815942603) · [Desktop matrix](https://github.com/FuzzyMediaco/LowStim/actions/runs/46815942588) · [Apple silicon](https://github.com/FuzzyMediaco/LowStim/actions/runs/46816517442)
- Final production asset bytes matched the local build. Two isolated signed-in Chromium sessions verified revision conflict preservation. An offline reload generated and saved a fish. Both `/gallery.html` and `/gallery` loaded Clockwork from the service worker cache. All three downloads passed full GET, size, SHA-256 and ZIP checks. Range responses for the full ZIP, compact model and archived 0.3.1 packages matched their local bytes. The synthetic QA accounts and their data were removed after the checks.
- Chrome on the connected physical Android phone opened the live blank slate and displayed the tools after a long press. The same phone opened Clockwork in the gallery, and a tap on the machine started it.

The first 0.4.0 upload exposed a service worker bug with Cloudflare’s redirect from `/gallery.html` to `/gallery`. Production was briefly switched back to the verified 0.3.1 Worker. The fix caches a fresh HTML response for each document so an offline navigation can use it, and the Chromium fixture now serves the same redirect. Release packages were rebuilt against the corrected shell. The old failure is reproducible with the pre-fix worker and the new fixture.

## Download integrity

| 0.4.0 download | Size | SHA-256 |
| --- | ---: | --- |
| [Complete desktop ZIP](https://lowstim.fuzzymedia.workers.dev/download/releases/v0.4.0/LowStim-complete.zip) | 539,939,581 bytes | `2c3a05a9c8fc847da5f8c57a6d0bc11dbbacb7822c2b972bcde81ad7cfd68dfb` |
| [App-only ZIP](https://lowstim.fuzzymedia.workers.dev/download/releases/v0.4.0/LowStim-offline.zip) | 16,373,030 bytes | `56efec599d17a765b619d678ff180c0d7096962e4982a4c13d764e91f1494092` |
| [Native Android ZIP](https://lowstim.fuzzymedia.workers.dev/download/releases/v0.4.0/LowStim-Android-ARM64.zip) | 32,406,253 bytes | `1f41d019e5817a3823a8f34d068f9629277b7115040fe8d0f59137e92b9336dd` |
| Extracted APK | 38,542,671 bytes | `1a13cd774cc850a3efa37f2d3cec8b5d2cfda69db76e2eb96804863496e2ee55` |

## Known limits and next work

1. Test the test-signed APK on the physical Pixel 9 Pro. Check fresh install, in-place update with the matching test signer, start-up and complete airplane-mode use. Test the microphone with ordinary speech and noise, model memory under pressure, battery use, update/restart, and backups. Record the actual device and Android version with each result.
2. Test the Home Screen experience on an actual iPhone and iPad and run the portable Windows and Mac launchers on ordinary devices. Tests on the Linux WebKit engine establish only browser-engine behavior. Production desktop notarization, platform installers and a durable production Android signer remain open.
3. Improve recognition with licensed, consented independent cases. Overlapping objects, cursive and out-of-vocabulary sketches still need better segmentation and evidence. The current recognizer handles 52 classes, and the fallback uses strokes as geometry. English speech is the measured default. Evaluate multilingual recognition, lower-memory model execution and the user’s more complex diagrams and annotations.
4. Use actual play and task outcomes to prioritize richer model-authored scenes and novelty evaluation. The bounded planner combines a defined vocabulary of procedural parts and behaviors. The gallery demonstrates the implemented behaviors. Longer multi-object intent, deep progression, open-ended simulation and retained visual variety across many consecutive regenerations still need field evaluation.
5. Continue to keep generated runtime and schema files in sync. Use `npm run check`, the studio and native workflows, signed archive verification, narrow synthetic sync tests, and a recorded rollback version for every release.

## Working locations

- `src/engine/` for types, validator, generator, editable scene commands, simulation, geometry and rendering.
- `src/input/` and `sketch/` for worker protocol, recognition, model training and datasets.
- `src/models/transfer.ts` and `dist/local-models.js` for resumable downloads and local inference profiles.
- `src/storage/client.ts`, `cloud/projects.mjs` and `cloud/schema.sql` for projects, conflict-safe sync and the rollback-compatible mirror.
- `download/`, `tools/build-offline.py`, `tools/model-downloads.py` and platform build directories for distributable artifacts.
- `offline/evaluation/`, `tests/` and `dist/gallery.html` for reproducible quality evidence.

For creative changes, edit the canonical source under `src/` and rerun `npm run check` followed by `python3 tools/build-offline.py`. Commit the generated browser bundles and portable project schema. Use `tests/studio-browser.cjs` for the full slate flow, `tests/render-browser.cjs` for gallery performance, and `tests/browser-models.cjs` for actual weights. For a new release, snapshot the active download manifest and its assets before rebuilding composite ZIPs, and verify both the new and archived URLs after deployment.

Keep release assets and signing material outside Git. The public 0.4.0 downloads use release-scoped Cloudflare URLs. The legacy Electron release remains available. Its publish workflow targets the existing desktop 0.2.1 tag, and current Electron builds are CI artifacts. The previous D1 recovery bookmark was taken immediately before release preparation. Worker rollback preserves the additive D1 schema and existing local IndexedDB layout. [Architecture](../docs/architecture/studio.md) · [Installation](../README.md) · [Deploy and rollback](../docs/release.md)
