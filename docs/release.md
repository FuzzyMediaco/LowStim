# LowStim release and rollback

Production serves the `lowstim` Worker at [its existing Cloudflare URL](https://lowstim.fuzzymedia.workers.dev/). Assets bind as `ASSETS`. The existing `lowstim-accounts` D1 database binds as `DB`. The CPU models and gallery run on the device.

## Build and verify

1. Fetch `origin/main` and use a dedicated implementation branch. Run `npm ci`, `npm run check`, `node tests/catalog.test.cjs --full`, and stage the offline shell with `python3 tools/build-offline.py`.
2. Run `node tests/studio-browser.cjs`, `node tests/render-browser.cjs`, and `python3 tests/transcript_ui.py`. Install Playwright engines and dependencies on the worker, or set `CHROMIUM_PATH` when using a system Chromium. Run the optional real-model test from the evaluation record. Use the Android and desktop workflows for native build gates.
3. Verify the two base weights against `dist/model-assets.json`. Keep them outside Git with their original basenames. If preserving an existing deployed release, snapshot its generated `dist/download/` index and parts first using `python3 tools/preserve-release.py PREVIOUS_VERSION`.
4. Run `python3 tools/build-offline.py --archive dist/download/LowStim-offline.zip` to package the four launchers. Use the documented Android SDK with `android/build-apk.sh`. Put the signed APK in a ZIP as `LowStim.apk`. Keep its keystore outside Git and verify version, ABI, signature and alignment with build tools.
5. Run `python3 tools/model-downloads.py MODEL_DIRECTORY --complete /tmp/LowStim-complete.zip --android ANDROID_ZIP --release RELEASE_TAG`. This regenerates the asset manifest and assembles virtual ZIP headers and binary chunks. The small ZIP is a static file. Composite downloads stream exactly the indexed bytes with range support. Open the complete ZIP and verify both model hashes and the launcher entry points.
6. Record the active Worker version and D1 recovery bookmark. Confirm the dedicated database name. Export state only through existing authorized backup controls. The deploy script performs additive, repeatable schema statements.
7. After all gates, merge as a fast-forward when possible. Set `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` and `LOWSTIM_D1_ID` in the deployment environment and run `node cloud/deploy.mjs`. The Cloudflare account connector can perform the same REST deployment with the generated manifest, scoped asset upload and bundled Worker.
8. Confirm the live `/release.json` and application asset bytes. Exercise a real scene, offline shell setup, and synthetic account synchronization. Verify GET SHA-256, HEAD sizes and byte ranges for the desktop and APK ZIPs. Use versioned URLs in release notes. Retain the prior release index so old links stay pinned.

## Native tools

Android requires JDK 17, SDK 35, build-tools 35.0.0, NDK r27c and CMake 3.22.1. Build workflows pin llama.cpp and Whisper. A matching test signer permits in-place test updates. Production signing material and paid platform enrollment require owner authorization. Downloaded Go launchers are unsigned. Electron macOS CI creates an ad hoc-signed bundle. Recognizable signature or notarization status is part of the artifact record.

## Roll back

Use the Cloudflare deployment history to send all traffic to the previous compatible Worker version. The 0.4.1 rollback target is the 0.4.0 Worker version `092a5129-d6e4-4072-b9d8-fb39db547608`. The previous production version before 0.4.0 was `c9a21118-9791-4a1c-97fd-758b0b91d38a`. After rollback, verify `/`, `/api/status`, the download index and the prior shell. Installed web clients may need to close all LowStim tabs and reopen so the service worker can activate.

The D1 migration is additive. Roll back code first. Keep the newer project heads, revision records and saves available for the corrected release. A database restore requires a separate recovery decision because it can discard newer user changes. The v0.3.1 compatible project renderer stays available through the archived version. It can open older scenes. New version 3 creations remain in the library data and can be reopened with 0.4.0 or newer.

## 0.5.0 candidate and archive rehearsal

The 0.5.0 branch is a test candidate. Production remained 0.4.1 on 20 December 2026. See [the evidence](../offline/evaluation/spatial/README.md) and [controls](architecture/spatial-studio.md). The device ZIP is labelled LowStim Test. It cannot replace a regular LowStim installation and must never become the public Android alias.

### Install for evaluation

- **Android 12+ ARM64**. Export any important creations first. Extract the test ZIP. Open LowStim.apk and check for **LowStim Test**. Use normal Android installation and Play Protect. Stop if the OS blocks the package or proposes replacing a different app. The test library is separate. Enable the microphone only when wanted. Whisper is included. For optional compact Qwen, download [the pinned model](https://lowstim.fuzzymedia.workers.dev/model-packs/qwen2.5-0.5b-instruct-q4_k_m.gguf), verify the 491,400,032-byte file against dist/model-assets.json and choose **Offline → Import Qwen GGUF**. Use only verified sources. The native import guard checks file format and size. The browser pack installer also checks the exact hash.
- **Desktop launchers**. After SHA-256 verification, extract the entire ZIP and run the launcher named for the OS and architecture. Leave it running at http://127.0.0.1:41731/ and use a consistent browser profile. The complete archive includes the compact Qwen and English Whisper files. Use **Offline** to enable them locally. The smaller ZIP works with the built-in planner and can import the weights later. Model storage needs additional room for installed copies. Closing the launcher stops its server. Export work before clearing browser data.
- **Electron**. Extract and open the app on its matching OS. CI tested startup and sample speech. These test bundles are unsigned on Windows and Linux, ad hoc signed on macOS, and lack production certification. Observe OS security warnings. Use the web experience if the OS blocks opening an archive.
- **Web**. The private preview is for the owner and guest mode. It does not exercise production accounts. On a supported release origin, choose **Offline → Keep offline**, finish any optional model installation, then install via the browser. Test offline reload before relying on it. iPhone and iPad Home Screen behavior is pending physical testing. The portable gallery can play and export offline without an account. It contains no model weights or editor.

### Rebuild before a release

Prepare a clean staging folder and use Node 24, Go, Python 3.11+ and the pinned weights. Run the build checks above, the real-model checks in the evaluation record and the following commands. The historical index is the one captured while 0.4.1 was live. Compare it with production first. If production has advanced, retain any newer URLs as well. The restore command reads the versioned ZIP ranges and reuses the verified model chunks. It checks complete archive digests before adding each version.

~~~sh
node tests/spatial-drawing-gate.cjs
python3 tools/build-offline.py --archive dist/download/LowStim-offline.zip
python3 tools/model-downloads.py "$WEIGHTS"
python3 tools/restore-downloads.py offline/evaluation/spatial/results/production-0.4.1.json
python3 tools/model-downloads.py "$WEIGHTS" --complete /tmp/LowStim-complete.zip --release v0.5.0
node tools/preview.mjs 3000
~~~

In another shell, run the next commands. Only run the second one with the verified regular package, matching signer and update test evidence. Restart or recheck the preview and repeat the first command after including Android. Keep every previously published versioned URL pinned. Do not deploy the working preview directory as a finished distribution.

~~~sh
python3 tests/downloads.py http://127.0.0.1:3000
python3 tools/model-downloads.py "$WEIGHTS" --complete /tmp/LowStim-complete.zip --android "$VERIFIED_ANDROID_ZIP" --release v0.5.0
~~~

### Promotion and rollback

Before switching traffic, confirm the active Worker and D1 recovery bookmark through the authenticated account. The last published 0.4.1 Worker is **1f729925-fc69-4380-ad85-b64b8e92e638** per the previous handoff. The matching application commit is 180a4f71bd9e639bde1c537c301fa603e2c065f7. No new D1 migration is needed for v4 scenes. Confirm service-worker upgrades and a disposable account sync including a v4 conflict and an older client before promotion. No database reset or cache purge is part of the rollout.

After authorized deployment, check the live release JSON and asset digests, both gallery routes, public aliases, launch and creation, offline reopen, and account isolation. Run python3 tests/downloads.py with the live origin from the staging checkout. Switch all traffic back to the recorded compatible Worker if any live gate fails. Verify restored UI, accounts, downloads and offline upgrade behavior. Preserve newer records for recovery. The prior app cannot display v4 scenes, so avoid overwriting drafts or deleting a library to resolve a format mismatch.
