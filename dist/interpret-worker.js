"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // src/engine/schema.ts
  var MAX_PATHS, MAX_POINTS;
  var init_schema = __esm({
    "src/engine/schema.ts"() {
      "use strict";
      MAX_PATHS = 10;
      MAX_POINTS = 192;
    }
  });

  // src/engine/math.ts
  var clamp, round, distance;
  var init_math = __esm({
    "src/engine/math.ts"() {
      "use strict";
      clamp = (v, min, max) => Math.max(min, Math.min(max, v));
      round = (n, precision = 100) => 0 + Math.round(n * precision) / precision;
      distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
  });

  // src/input/vision.ts
  function weights(net) {
    let result = decoded.get(net);
    if (!result) {
      result = net.layers.map(([scale, data]) => Float32Array.from(atob(data), (c) => {
        const byte = c.charCodeAt(0);
        return (byte > 127 ? byte - 256 : byte) * scale;
      }));
      decoded.set(net, result);
    }
    return result;
  }
  function bounds(paths) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const line of paths) for (const [x, y] of line) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    return { left, top, right, bottom };
  }
  function raster(paths, thicker = false) {
    const pixels = new Float32Array(400), area = bounds(paths), [mx, my] = center(area);
    const scale = 16 / Math.max(area.right - area.left, area.bottom - area.top, 1);
    function draw(px, py) {
      const x = Math.floor(px), y = Math.floor(py), dx = px - x, dy = py - y, i = y * 20 + x;
      pixels[i] = Math.max(pixels[i] ?? 0, (1 - dx) * (1 - dy));
      pixels[i + 1] = Math.max(pixels[i + 1] ?? 0, dx * (1 - dy));
      pixels[i + 20] = Math.max(pixels[i + 20] ?? 0, (1 - dx) * dy);
      pixels[i + 21] = Math.max(pixels[i + 21] ?? 0, dx * dy);
    }
    for (const path of paths) {
      let previous;
      for (const [x, y] of path) {
        const px = (x - mx) * scale + 9.5, py = (y - my) * scale + 9.5;
        if (previous) {
          const steps = Math.max(1, Math.ceil(Math.max(Math.abs(px - previous[0]), Math.abs(py - previous[1])) * 2));
          for (let i = 0; i < steps; i++) draw(previous[0] + (px - previous[0]) * i / steps, previous[1] + (py - previous[1]) * i / steps);
        }
        draw(px, py);
        previous = [px, py];
      }
    }
    if (!thicker) return pixels;
    const ink = pixels.slice();
    for (let i = 21; i < 379; i++) {
      const spread = Math.max(pixels[i - 1] ?? 0, pixels[i + 1] ?? 0, pixels[i - 20] ?? 0, pixels[i + 20] ?? 0);
      ink[i] = clamp(Math.max((pixels[i] ?? 0) * 1.55, spread * 0.53), 0, 1);
    }
    return ink;
  }
  function conv(data, side, channels, filters, kernel, bias) {
    const size = Math.ceil(side / 2), out = new Float32Array(size * size * filters);
    for (let f = 0; f < filters; f++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let v = bias[f] ?? 0;
      for (let c = 0; c < channels; c++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const sy = y * 2 + dy, sx = x * 2 + dx;
        if (sy >= 0 && sy < side && sx >= 0 && sx < side) {
          const input = (c * side + sy) * side + sx, index = (f * channels + c) * 9 + (dy + 1) * 3 + dx + 1;
          v += (data[input] ?? 0) * (kernel[index] ?? 0);
        }
      }
      out[(f * size + y) * size + x] = Math.max(0, v);
    }
    return out;
  }
  function classifyImage(net, pixels) {
    const [kernel1, bias1, kernel2, bias2, dense, bias] = weights(net);
    if (!kernel1 || !bias1 || !kernel2 || !bias2 || !dense || !bias) return [];
    const out = conv(conv(pixels, 20, 1, 12, kernel1, bias1), 10, 12, 24, kernel2, bias2);
    const logits = net.labels.map((_, i) => {
      let sum = bias[i] ?? 0;
      for (let j = 0; j < out.length; j++) sum += (out[j] ?? 0) * (dense[i * out.length + j] ?? 0);
      return sum;
    });
    const max = Math.max(...logits), masses = logits.map((n) => Math.exp(n - max));
    const total = masses.reduce((sum, n) => sum + n, 0);
    return net.labels.map((label, i) => ({ label, p: (masses[i] ?? 0) / total })).sort((a, b) => b.p - a.p).slice(0, 4);
  }
  var decoded, center;
  var init_vision = __esm({
    "src/input/vision.ts"() {
      "use strict";
      init_math();
      decoded = /* @__PURE__ */ new WeakMap();
      center = (area) => [(area.left + area.right) / 2, (area.top + area.bottom) / 2];
    }
  });

  // src/input/sketch.ts
  function simplify(path, max) {
    if (path.length < 3) return path;
    const whole = length(path);
    if (!whole) return [path[0], path.at(-1)];
    const step = whole / (max - 1), result = [path[0]];
    let next = step, sum = 0;
    for (let i = 1; i < path.length && result.length < max - 1; i++) {
      const a = path[i - 1], b = path[i], d = distance(a, b);
      while (d > 0 && sum + d >= next && result.length < max - 1) {
        const f = (next - sum) / d;
        result.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
        next += step;
      }
      sum += d;
    }
    result.push(path.at(-1));
    return result;
  }
  function groups(paths, gap, horizontally = false) {
    const result = [];
    for (const path of paths) {
      let candidate = { paths: [path], box: bounds([path]) };
      for (let i = result.length - 1; i >= 0; i--) {
        const region = result[i];
        const overlap = Math.min(region.box.right, candidate.box.right) - Math.max(region.box.left, candidate.box.left);
        const together = horizontally ? overlap >= -gap : intersects(candidate.box, region.box, gap) && (candidate.paths.some((line) => line.some((p) => contains(p, region.box, gap))) || region.paths.some((line) => line.some((p) => contains(p, candidate.box, gap))) || intersects(candidate.box, region.box, -gap));
        if (!together) continue;
        candidate = { paths: [...region.paths, ...candidate.paths], box: bounds([...region.paths, ...candidate.paths]) };
        result.splice(i, 1);
        i = result.length;
      }
      result.push(candidate);
    }
    return result;
  }
  function arrowPaths(paths, span) {
    const used = /* @__PURE__ */ new Set(), arrows = [];
    for (const line of paths) {
      if (used.has(line) || line.length < 2 || arrows.length >= 4) continue;
      const a = line[0], b = line.at(-1), delta = distance(a, b);
      if (delta < span * 0.12 || length(line) > delta * 1.13) continue;
      for (const [from, to] of [[a, b], [b, a]]) {
        const head = paths.find((path) => {
          if (path === line || used.has(path) || length(path) > delta * 0.9 || path.length < 3) return false;
          const u = path[0], v = path.at(-1);
          const back = (p) => ((to[0] - p[0]) * (to[0] - from[0]) + (to[1] - p[1]) * (to[1] - from[1])) / delta;
          const cross = (p) => ((p[0] - to[0]) * (to[1] - from[1]) - (p[1] - to[1]) * (to[0] - from[0])) / delta;
          return path.some((p) => distance(p, to) < span * 0.04) && back(u) > span * 0.015 && back(v) > span * 0.015 && cross(u) * cross(v) < 0;
        });
        const ticks = head ? [] : paths.filter((path) => {
          if (path === line || used.has(path) || path.length < 2 || length(path) > delta * 0.48) return false;
          const u = path[0], v = path.at(-1), near = Math.min(distance(u, to), distance(v, to));
          return near < span * 0.035 && Math.max(distance(u, to), distance(v, to)) > span * 0.04;
        });
        const wings = ticks.map((tick) => {
          const a2 = tick[0], b2 = tick.at(-1), out = distance(a2, to) > distance(b2, to) ? a2 : b2;
          return { side: (out[0] - to[0]) * (to[1] - from[1]) - (out[1] - to[1]) * (to[0] - from[0]), back: (to[0] - out[0]) * (to[0] - from[0]) + (to[1] - out[1]) * (to[1] - from[1]) };
        });
        if (!head && !(wings.some((w) => w.back > 0 && w.side < 0) && wings.some((w) => w.back > 0 && w.side > 0))) continue;
        arrows.push({ from, to });
        used.add(line);
        if (head) used.add(head);
        for (const tick of ticks) used.add(tick);
        break;
      }
    }
    return { arrows, paths: paths.filter((path) => !used.has(path)) };
  }
  function glyphText(paths, forced) {
    const glyphs = globalThis.LOWSTIM_GLYPHS;
    if (!glyphs || paths.length < 2) return void 0;
    const box = bounds(paths), lineHeight = height(box);
    if (!forced && (width(box) < lineHeight * 1.4 || paths.length < 3)) return void 0;
    const glyphRegions = groups(paths, Math.max(0.75, lineHeight * 0.055), true).sort((a, b) => a.box.left - b.box.left);
    if (glyphRegions.length < 2 || glyphRegions.length > 30) return void 0;
    if (!forced && glyphRegions.some((glyph) => height(glyph.box) < lineHeight * 0.46 || width(glyph.box) > lineHeight * 1.36)) return void 0;
    const results = glyphRegions.map((group) => classifyImage(glyphs, raster(group.paths, true)));
    if (results.some((group) => !group[0])) return void 0;
    if (forced) {
      let result = "";
      for (let i = 0; i < results.length; i++) {
        const previous = glyphRegions[i - 1], current = glyphRegions[i];
        if (previous && current.box.left - previous.box.right > lineHeight * 0.55) result += " ";
        result += results[i][0].label;
      }
      const candidate2 = wordFrom(results);
      return candidate2?.score && candidate2.score > 0.15 ? candidate2.word : result;
    }
    const candidate = wordFrom(results);
    return candidate && candidate.score >= 0.29 ? candidate.word : void 0;
  }
  function wordFrom(results) {
    const choices = words.filter((word) => word.length === results.length).map((word) => {
      const log = [...word].map((letter, i) => Math.log(results[i]?.find((candidate) => candidate.label === letter)?.p ?? 2e-3));
      return { word, score: Math.exp(log.reduce((sum, v) => sum + v, 0) / word.length) };
    });
    return choices.sort((a, b) => b.score - a.score)[0];
  }
  function describe(region, box) {
    const [cx, cy] = center(region.box);
    const w = Math.max(1, width(region.box)), h = Math.max(1, height(region.box));
    const contours = region.paths.filter((line) => length(line) >= 1).slice(0, MAX_PATHS);
    const lines = (contours.length ? contours : region.paths.slice(0, 1)).map((path) => simplify(path, Math.floor(MAX_POINTS / Math.max(1, contours.length))).map(([x, y]) => [
      round(clamp((x - cx) * 2 / w, -1, 1)),
      round(clamp((y - cy) * 2 / h, -1, 1))
    ]));
    const candidates = globalThis.LOWSTIM_VISION ? classifyImage(globalThis.LOWSTIM_VISION, raster(region.paths)) : Forge.classify(region.paths);
    const likely = candidates[0], gap = (likely?.p ?? 0) - (candidates[1]?.p ?? 0);
    const confidence = likely && likely.p >= 0.5 && gap >= 0.12;
    const parts = contours.map((path) => ({ path, box: bounds([path]), closed: distance(path[0], path.at(-1)) < Math.min(w, h) * 0.21 }));
    const hull = parts.find((part) => part.closed && width(part.box) > w * 0.68 && part.box.top > region.box.top + h * 0.54 && height(part.box) < h * 0.45);
    const sail = hull && parts.some((part) => part !== hull && height(part.box) > h * 0.26 && part.box.bottom <= hull.box.bottom - h * 0.08);
    const fuselage = parts.find((part) => part.closed && height(part.box) > h * 0.61 && width(part.box) < w * 0.83);
    const window = fuselage && parts.some((part) => part !== fuselage && part.closed && width(part.box) < w * 0.39 && height(part.box) < h * 0.39 && part.box.top < cy && contains(center(part.box), fuselage.box, 0));
    const lower = parts.filter((part) => part !== fuselage && part.box.top > region.box.top + h * 0.43 && part.box.bottom >= cy + h * 0.23 && height(part.box) >= h * 0.14 && width(part.box) >= w * 0.055);
    const paired = lower.some((part) => part.box.left < cx - w * 0.24) && lower.some((part) => part.box.right > cx + w * 0.24);
    const inferred = fuselage && paired && window ? "rocket" : sail ? "sailboat" : void 0;
    return {
      label: inferred ?? (confidence ? likely.label : void 0),
      candidates,
      screen: [cx, cy],
      center: [round((cx - box.left) / Math.max(width(box), 1)), round((cy - box.top) / Math.max(height(box), 1))],
      span: [round(w / Math.max(width(box), 1)), round(h / Math.max(height(box), 1))],
      ratio: round(clamp(w / h, 0.18, 5)),
      contours: lines,
      finHints: clamp(lower.length, 0, 5)
    };
  }
  function analyzeSketch(strokes, mode, detectLetters = true) {
    const paths = strokes.slice(0, 80).flatMap((line) => {
      const valid = line.slice(0, 6e3).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      return valid.length > 1 ? [simplify(valid, 64)] : [];
    });
    const classifier = globalThis.LOWSTIM_VISION ? "quickdraw-cnn-1" : "quickdraw-mlp-2";
    if (!paths.length) return { objects: [], arrows: [], classifier };
    const frame = bounds(paths), span = Math.max(width(frame), height(frame), 1);
    const written = detectLetters ? glyphText(paths, mode === "handwriting") : void 0;
    if (written) return { objects: [], arrows: [], handwriting: written, classifier };
    const { paths: ink, arrows } = arrowPaths(paths, span);
    const regions = groups(ink.length ? ink : paths, span * 0.035).filter((region) => Math.max(width(region.box), height(region.box)) > span * 0.035 || paths.length === 1).sort((a, b) => a.box.left - b.box.left).slice(0, 8);
    const format = (p) => [round(clamp((p[0] - frame.left) / Math.max(1, width(frame)), 0, 1)), round(clamp((p[1] - frame.top) / Math.max(1, height(frame)), 0, 1))];
    return { objects: regions.map((group) => describe(group, frame)), arrows: arrows.map((a) => ({ from: format(a.from), to: format(a.to) })), classifier };
  }
  var width, height, contains, intersects, length, words;
  var init_sketch = __esm({
    "src/input/sketch.ts"() {
      "use strict";
      init_schema();
      init_math();
      init_vision();
      width = (b) => b.right - b.left;
      height = (b) => b.bottom - b.top;
      contains = (p, box, gap) => p[0] >= box.left - gap && p[0] <= box.right + gap && p[1] >= box.top - gap && p[1] <= box.bottom + gap;
      intersects = (a, b, gap) => a.left <= b.right + gap && b.left <= a.right + gap && a.top <= b.bottom + gap && b.top <= a.bottom + gap;
      length = (stroke) => stroke.reduce((n, p, i) => n + (i > 0 ? distance(p, stroke[i - 1]) : 0), 0);
      words = ["FISH", "BOAT", "ROCKET", "CAT", "DOG", "HOUSE", "CAR", "BIRD", "FLY", "PLAY", "GAME", "JUMP", "FROG", "MOON", "STAR", "TREE", "DUCK", "ROBOT", "SHIP", "SPACE", "RAIN", "TRAIN", "BUILD", "GO", "WING", "SWIM", "FLAP", "RACE", "GEAR", "TURTLE", "ISLAND", "OCEAN", "DRAGON", "CLOUD", "WITCH"];
    }
  });

  // src/input/worker.ts
  var require_worker = __commonJS({
    "src/input/worker.ts"() {
      init_sketch();
      var worker = globalThis;
      worker.importScripts("sketch-model.js", "catalog.js", "scene.js", "vision-weights.js", "glyph-weights.js");
      worker.onmessage = ({ data }) => {
        try {
          if (!Array.isArray(data.strokes) || !["draw", "handwriting"].includes(data.mode)) throw new Error("Invalid drawing");
          worker.postMessage({ id: data.id, result: analyzeSketch(data.strokes, data.mode) });
        } catch {
          worker.postMessage({ id: data.id, error: "The drawing could not be interpreted." });
        }
      };
    }
  });
  require_worker();
})();
