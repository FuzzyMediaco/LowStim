# LowStim studio architecture

`src/engine/schema.ts` defines the version 3 scene language. Browser and Worker bundles use the same runtime validator. The portable file wrapper has format version 1 and can also carry earlier scene recipes. The generated [JSON schema](../../offline/project.schema.json) describes the wire format. Runtime validation also checks referenced object identifiers, mount cycles, aggregate contour and byte limits, and finite numbers.

| Boundary | Implementation |
| --- | --- |
| Canvas and input | `dist/slate.js` and `dist/studio-menu.js` manage pointer, keyboard, transcript, edit and save flows. Blank launch draws background dots and exposes no tools until interaction. |
| Stroke interpretation | `src/input/sketch.ts` simplifies paths around their significant corners, distinguishes overlapping outlines, joins confident detached details, and extracts arrow endpoints and handwritten captions. It supplies normalized contours, dimensions and attachment evidence to the planner. The worker in `src/input/worker.ts` keeps recognition off the interface thread. A bounded synchronous fallback supports hosts that block workers. |
| Voice and language | `dist/local-models.js` manages the two Qwen profiles and English Whisper. Both browser inference libraries use workers and WebAssembly. Audio is recorded on demand with a worklet, stopped immediately on cancellation, and transcribed locally. Native wrappers run the shared browser UI with local Java/C++ or Electron process adapters. |
| Creative planning | `src/engine/planner.ts` resolves the primary subject and requested actions, converts local model hints to typed scene objects, applies edit commands, and composes reusable systems. The optional extended profile can add constrained scene objects with explicit shapes, roles, placement and motion. |
| Scene execution | `src/engine/simulation.ts` applies deterministic 60 Hz steps to bounded body state. Controls, collisions, goals, links and physical motion compose around stable object IDs. There is no executable application code in the scene language. |
| Geometry and rendering | `src/engine/geometry.ts` constructs monochrome silhouettes and moving parts from geometric paths and catalog blocks. `src/engine/render.ts` renders and caches fixed backdrops on a 320 × 192 pixel grid. CSS/view sizing scales the frame and preserves touch mapping. |
| Model files | `dist/model-assets.json` pins downloadable weights and vendor binaries. `src/models/transfer.ts` stores 8 MiB pieces, resumes from the last complete piece, verifies the entire file and sets a verified marker. Previous verified cache entries remain readable. |
| Projects | `src/storage/client.ts` keeps saves, drafts and history in IndexedDB. Legacy record keys remain readable. New draft and history namespaces let changes use the same atomic transaction without upgrading the existing database version. |
| Accounts and sync | `cloud/worker.mjs` handles authentication, session cookies and request bounds. `cloud/projects.mjs` handles revision-based synchronization with D1. `cloud/schema.sql` adds project heads and history. Triggers preserve the old library as a compatibility mirror. |
| Distribution | `tools/build.mjs` compiles the one browser runtime. `tools/build-offline.py` stamps the cache and builds four Go launchers. `android/` and `desktop/` package the same assets with separate native adapters. |

## Compatibility and determinism

Version 1 and 2 recipes still replay through the historical engine and catalog. Editing an older creation makes a version 3 draft. This keeps the older saved recipe available. Version 3 recipes save initial geometry, behavior, relationships, objectives, source versions, and seed. Playback progress is session state. The same recipe and timed inputs produce the same logical state. Scene edits keep existing object IDs and use a new revision. Export captures a recipe, so its replay needs neither a model nor the original inputs.

The scene language supports up to 24 objects, 24 links and five stages. Contours use a bounded number of normalized points. Unknown shapes, oversize files, nonfinite values, inconsistent IDs and cyclic mounts are rejected. Supported signals and motions operate only on scene state. View rendering and executable model dependencies are app code.

New drawn scenes keep a shared scale when their mechanics permit it, so objects that overlap in the input can overlap on the slate. Authored courses keep the drawn shores as fixed obstacles and place generated markers on available water. Drawn edits store their contour geometry in compatible version 3 fields. Existing scenes keep their original renderer behavior. Drawing captions and arrow candidate positions are transient interpreter evidence. Only the resolved creation is available for explicit cloud sync. [Sketch release gates and evaluation](../../offline/evaluation/sketch-intent-gates.md)

## Decisions from the audit

The [December 1 review](2026-12-01-modernization-review.md) correctly identified the value of a shared strict scene contract, offline inference, and verified distribution. Main already had three distribution paths, optional accounts, large model downloads, a useful catalog, and native smoke coverage. The upgrade preserves those while replacing the single dominant mechanic with composable scenes for new creations. The current renderer keeps Canvas 2D. Its measured render budget leaves room on the development host, and the physical mobile GPU and battery evidence is open. Legacy render and packaging code remains available where existing users rely on it.

D1 was retained for account-backed sync. Adding new tables and trigger-maintained mirrors allows a Worker rollback without reversing data migrations. Old clients can replay their supported scenes. They cannot edit a newer revision they did not read. Additive schema changes and an IndexedDB key namespace preserve the rollback path.
