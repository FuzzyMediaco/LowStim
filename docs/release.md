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
