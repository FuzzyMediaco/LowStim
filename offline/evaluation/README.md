# Model and rendering evaluation

## Stroke recognition

The previous 52-label quantized MLP and a new two-layer quantized CNN were evaluated on the same 6,240-example test split. The CNN trained on 56,160 examples. Forty-nine labels came from Google Quick, Draw! and three icon categories used synthetic strokes.

| Metric | Previous MLP | New CNN |
| --- | ---: | ---: |
| Top-1 on held-out rasterized sketches | 68.88% | 74.21% |
| Top-1 after the same rotation, shift and short missing-ink perturbation | 24.84% | 46.62% |

At the reported threshold of probability above .59 and lead above .18, the CNN kept 63.24% of samples and 91.56% of that subset matched. The app also uses geometric evidence where a recognizer may disagree, and preserves the original silhouette of uncertain shapes. The confidence check in the app uses a separate threshold with fallback. Per-class evidence and the artifact hash are in [sketch.json](sketch.json).

The 36-character handwriting classifier trained on 86,400 cropped EMNIST Balanced uppercase letters and digits. It scored 86.86% on 14,400 character test images and 69.42% on the perturbation test. A browser fixture recognized the independently authored word FISH and turned it into a fish scene. The rates measure individual characters. Word segmentation currently expects separated printed handwriting on one line, with a small common-word vocabulary for automatic interpretation. See [handwriting.json](handwriting.json).

## Language models

The shipped compact weights are Qwen2.5-0.5B-Instruct Q4_K_M with the existing LowStim LoRA. The optional extended weights are official Qwen2.5-1.5B-Instruct Q4_K_M. The catalog evaluation used 26 held-out paraphrases and the actual legacy-tool prompt and GBNF, on two CPU threads per server. The process ran on a Linux x86-64 Intel Xeon Platinum 8573C development host. It is a model comparison under this workload, with the two local servers running concurrently. It does not predict time or memory on a phone.

| Profile | Download | Valid plans | Actor / mechanic / setting / accent references matched | Median wall time | Median output rate |
| --- | ---: | ---: | --- | ---: | ---: |
| Compact with LowStim adapter | 491.4 MB | 26/26 | 20 / 14 / 20 / 11 | 1.85 s | 23.76 tokens/s |
| Extended with stock weights | 1.12 GB | 26/26 | 20 / 14 / 20 / 8 | 5.70 s | 13.12 tokens/s |

The compact profile stays the default after installation. In the offline Chromium test, the compact output composed a playable launch at 244 simulated meters after 120 steps. The extended profile selected a moving rock obstacle and a floating flag from the bounded object grammar. It missed the lighthouse in that prompt. The extended profile is opt-in and can select additional typed scene objects on longer ideas. Small CPU-only inference is the tested production path. Browser memory hints are coarse. The largest profile requires field testing on ordinary computers, especially when other programs are active.

We checked Qwen3 0.6B and 1.7B model cards, Qwen3-VL 2B, Whisper Tiny, Moonshine Tiny and Parakeet. Qwen’s Apache-2.0 language and vision models, Moonshine Tiny under MIT on its Hugging Face card, and Parakeet under CC BY 4.0 on its card are candidates for a future controlled comparison. We have measured quality on the two shipped Qwen2.5 builds and English Whisper. Existing grammar compatibility and smaller device load favored keeping the tested models. A camera-image multimodal model adds a larger browser runtime and does not inherently preserve a user's vector strokes, which the geometry layer already uses. [Qwen3](https://huggingface.co/Qwen/Qwen3-0.6B) · [Qwen3-VL](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct) · [Moonshine](https://huggingface.co/moonshine-ai/moonshine-tiny) · [Parakeet](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2)

## Speech, rendering and device limits

The deployed Whisper tiny.en Q5_1 weights are 32.17 MB. Chromium transcribed a reference English WAV with all networking cut. The transcript can be corrected before generation. The system retains the on-demand microphone and typed fallback. Broader multilingual evaluation and real device microphone noise tests remain open.

The Chromium renderer test ran 480 simulation and paint operations across ten different gallery scenes. The nominal host run measured 0.6 ms median and 7.8 ms at the 95th percentile for one update and paint. It checked that all ten rasters contained readable ink and differed. This browser measurement does not include battery, hardware display pacing, or physical touch latency.

## Reproduce

The tests are computational or browser-automated evidence. They include drawn fixtures, real model inference, visual review and play interactions. They do not include physical hand-held playtesting. The gallery renders actual saved output and allows playing or exporting it. [Gallery](https://lowstim.fuzzymedia.workers.dev/gallery.html)

```sh
npm ci
npm run check
node tests/render-browser.cjs
node tests/browser-models.cjs QWEN_COMPACT WHISPER JFK_WAV QWEN_EXTENDED
```

Run `sketch/train-vision.py` with the Quick, Draw! path, output JS file and metrics destination. It uses the same split as the earlier model when the same 1,200 examples per label are available. Pass `--glyphs EMNIST_GZIP_ZIP --epochs 12` to train the characters. The downloaded NIST ZIP SHA-256 was `fb9bb67e33772a9cc0b895e4ecf36d2cf35be8b709693c3564cea2a019fcda8e`. The weights and raw timing data in this folder are derived from the reproducible evaluation. See [training sources](../../sketch/README.md).
