# LowStim

LowStim is a quiet, monochrome creative canvas. Draw on the paper, type an idea, or ask for the microphone. A drawing can become a moving object, a small simulation, or a game. [Open LowStim](https://lowstim.fuzzymedia.workers.dev/) · [Play the examples](https://lowstim.fuzzymedia.workers.dev/gallery.html)

**0.5.0 candidate** · [How to turn a drawing, mark the back and reuse it](docs/architecture/spatial-studio.md) · [Before and after, measurements and open gates](offline/evaluation/spatial/README.md). The production links on this page still point to the released 0.4.1 app. Keep exports of version 4 creations for a compatible build.

![A walking village generated from a turtle and a windmill](offline/evaluation/spatial/candidate.png)

## Use the slate

- Draw and pause to make a scene. Double-tap or hold the blank paper to reveal the microphone, keyboard, and menu. On a keyboard, type directly or press Enter for the tools.
- In the slate menu, **Read handwriting** interprets separated printed letters on one line and lets you correct the result. For speech, speak after the microphone opens, then tap **Finish**. Tap the transcript to edit it, or leave it untouched to generate the scene.
- Use **Change this scene** to type or speak an edit. Use **Draw onto scene** to add a shape where you draw it. Try “add wings,” “make the rocket fly higher,” or “add another room on the left.” Dragging a movable picture also edits its position.
- The top-right save control keeps a named creation. Unsaved generated drafts are kept on the device and can be resumed. **Saved** offers replay, history, duplication, export, import, and deletion. Use **Undo** and **Redo** in the slate menu or the usual keyboard shortcuts.
- Choose **Low** for still, movable pictures. The other levels allow increasing motion and interaction. The app honors reduced-motion preferences. Sound is silent by default and requires both the menu setting and an explicit request.

## Install or use offline

| Edition | Installation and evidence |
| --- | --- |
| Web and installed PWA | On a Chromium-based browser, open **Menu → Offline → Keep offline**. Set up the optional models and use the browser’s Install or Add to Home Screen control. Chromium was tested with real local Qwen and Whisper, offline reload, and saved replay. The hosted slate and its touch tools were also checked in Chrome on a physical Android phone. |
| Complete desktop ZIP | Extract the whole folder and run the launcher for Windows x64, Linux x64, Apple silicon, or Intel Mac. The launcher opens a loopback tab and keeps serving it while running. Enable the two included models in the Offline menu. Linux startup and model setup were tested from an extracted ZIP. The Windows and Mac Go launchers are cross-built, unsigned, and need device verification. [Complete desktop ZIP](https://lowstim.fuzzymedia.workers.dev/download/releases/v0.4.1/LowStim-complete.zip) |
| App-only desktop ZIP | Same shared app and launchers with a smaller download. Install the pinned models online or import the files. [App-only desktop ZIP](https://lowstim.fuzzymedia.workers.dev/download/releases/v0.4.1/LowStim-offline.zip) |
| Native Android test APK | Extract `LowStim.apk` from the ZIP. Android 12 and ARM64 are required. Whisper is bundled and Qwen can be imported. The APK is test-signed and has no Internet permission. Use a prior matching signer for an in-place upgrade. Export creations before any device-requested uninstall. Build, archive, ABI, alignment and signature have been checked. Physical installation still needs testing. [Android ARM64 ZIP](https://lowstim.fuzzymedia.workers.dev/download/releases/v0.4.1/LowStim-Android-ARM64.zip) |
| Electron | The native wrapper uses the same engine with a local microphone and Qwen bridge. The Windows, Linux and Mac build matrix is maintained under GitHub Actions. Older standalone downloads remain in GitHub Releases. |
| iPhone and iPad | The hosted canvas can be tried in Safari and added to the Home Screen through Safari. Physical iOS/iPadOS installation, model memory, offline persistence and microphone use still need verification. |

The app works without an account and without any model download. Compact language planning takes about 491 MB, English Whisper about 32 MB, and the optional extended language model about 1.12 GB. Downloads verify exact hashes and can resume after interruption. Models can be imported, paused, unloaded, or removed from **Offline**. Keep the same regular browser profile for access to the weights and libraries. The compact weights can also be downloaded for import into the native Android edition. [Compact model file](https://lowstim.fuzzymedia.workers.dev/model-packs/qwen2.5-0.5b-instruct-q4_k_m.gguf) · [Previous 0.3.1 downloads](https://github.com/FuzzyMediaco/LowStim/releases/tag/v0.3.1)

## Saves and privacy

Creations and drafts are local first. The hosted tab can sync explicitly saved creations after sign-in. The installed web edition exposes the same option and starts with device-only saves. Sign in to the downloaded desktop launcher for a local account identity. Its creation library stays on that device. The native Android and Electron wrappers also retain device libraries.

Cloud synchronization uses revisions and preserves concurrent edits in a separate conflict copy. Unsubmitted input and drafts stay on the device. A synced scene includes the final geometry needed to replay it, which may be derived from the drawing. Raw strokes, recordings and prompt text are processed locally. Export a `.lowstim` file to move a creation or keep an independent backup.

## Development

Use Node 24 and Python 3.11 or later. The guest preview listens on port 3000 on all interfaces. Run it on a private development network. It has no account binding. Model downloads need the staged files in the release instructions. Native desktop releases additionally need Go and the tools listed in the packaging documentation.

```sh
npm ci
npm run check
python3 tools/build-offline.py
node tools/preview.mjs 3000
```

`src/` holds strict TypeScript for scene contracts, planning, geometry, simulation, sketch interpretation, model transfer, and persistence. `dist/` contains the browser assets and generated bundles consumed by the web, Go, Android and Electron. Regenerate the bundles after editing TypeScript. The JavaScript slate is the common interaction shell. The original catalog renderer still opens version 1 and 2 creations. The 0.5 candidate replays version 3 and creates version 4 scenes.

[Architecture and contracts](docs/architecture/studio.md) · [Model and performance evaluation](offline/evaluation/README.md) · [Release and rollback](docs/release.md) · [Project format](offline/project.schema.json)
