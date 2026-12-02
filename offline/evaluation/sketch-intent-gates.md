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
