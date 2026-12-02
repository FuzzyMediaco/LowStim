# Sketch interpretation release gates

Frozen against LowStim 0.4.0, source `cea6bdc`. These original pen paths are fixtures, not a sample of human recognition accuracy. The held-back transformed set uses a predetermined translation, skew, scale and jitter. It is a robustness check over the same authored cases.

| Case family | Required outcome |
| --- | --- |
| Geometry | An off-axis rocket has three fins and preserves its contour and proportions. |
| Intent | A steerable boat keeps the drawn vessel and uses drawn islands as obstacles. |
| Grouping | Distinct closed objects that cross are retained separately. |
| Handwriting | An explicit word can drive a creation. A handwritten caption and pointer attach to the drawing. |
| Arrows | Separate and single-stroke arrowheads attach to nearby objects. An isolated arrow creates no tether. |
| Fallback | An invented creature and an uncertain scribble keep their input contours and valid behavior. |

The ten development cases and their fixed perturbations must all pass before promoting the interpretation changes. The existing test suite must remain green. The challenge needs p95 sketch-worker inference below 150 ms in Chromium on the development host, with no inference on the UI thread in normal use. Record browser and device performance independently.

Run `node tools/sketch-eval.cjs --dist PATH_TO_0_4_0_DIST` for the frozen baseline and `node tools/sketch-eval.cjs --gate` for the candidate. Add `--final` for the fixed perturbation set. Baseline passed five of ten development cases. The failed checks included fin count, meaningful boat geometry, use of sketched islands, overlap grouping, caption attachment and a continuous arrow. An external draw check must state its source, license and known limits on artist identity.

## Human-drawn cross-check

The frozen `quickdraw-fresh.ndjson` adds 192 Google Quick, Draw! sketches across 12 categories. Select 16 recognized examples at every fifth record after the first 1,232 recognized drawings per category, excluding every ID in the original 1,200-per-class training source. The public source has sample IDs but no stable drawer IDs. This guarantees unseen drawings and does not establish writer-disjointness. Fixture SHA-256 `990535433a3e95479e14854da824a1677d74037d4706b45dd2e0f50e38bd920e`. [Google Creative Lab, Quick, Draw! Dataset, CC BY 4.0](https://github.com/googlecreativelab/quickdraw-dataset)

Run `node tools/quickdraw-eval.cjs` to compare raw CNN top-1 and the interpreter's primary result on clean and reproducibly damaged paths. Use `--dist PATH` for the previous runtime and `--weights PATH` for an optional candidate model. The selected model may lose at most three clean matches on this set, must improve rough top-1 or preserve it when an improvement comes from the interpretation pipeline, and must pass the app-level scenarios. The held-back examples are not training input.

## Measured candidate results

| Check | 0.4.0 | 0.4.1 candidate |
| --- | ---: | ---: |
| Authored intent scenarios | 5 / 10 | 10 / 10 |
| Fixed perturbed scenarios | 5 / 10 | 10 / 10 |
| Established CNN clean top-1, 6,240 | 74.21% | 76.28% |
| Established CNN with rotation, shifts and a short lost band | 46.62% | 54.39% |
| Fresh human-drawn examples, clean top-1 | 128 / 192 | 133 / 192 |
| Fresh examples with rotated, shortened paths, top-1 | 89 / 192 | 96 / 192 |
| Fresh examples, clean primary interpretation | 109 / 192 | 112 / 192 |
| Fresh examples with rotated, shortened paths, primary interpretation | 44 / 192 | 46 / 192 |

The original confidence threshold was .50 with a .12 lead. A .46 cutoff and .10 lead for the retrained model preserved clean accepted-label precision on the established evaluation while improving the number of correct confident results from 3,904 to 4,036. The damaged-input check improved from 1,856 to 2,164 correct confident results. This calibration was taken on the established evaluation. The fresh set contains different draws and measures cross-check accuracy, including errors. It remains a small proxy for hard, real sketches.

The second training experiment kept more partial and rotated sketches than the first. The first candidate classified only 88 of the 192 damaged paths correctly and missed the frozen raw rough-input threshold. The second candidate passed the app-level scenarios and the independent drawing-count checks. The production-candidate network size and evaluation data attribution are unchanged in kind. Exact metrics and the model digest are in [the training record](sketch-rough-ink.json).
