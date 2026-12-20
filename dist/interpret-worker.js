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

  // src/engine/spatial.ts
  var init_spatial = __esm({
    "src/engine/spatial.ts"() {
      "use strict";
    }
  });

  // src/engine/schema.ts
  var MAX_PATHS, MAX_POINTS;
  var init_schema = __esm({
    "src/engine/schema.ts"() {
      "use strict";
      init_spatial();
      init_spatial();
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
    if (path.length <= max) return path;
    const kept = [0, path.length - 1];
    const leadingDeviation = (first, last) => {
      const a = path[first], b = path[last], x = b[0] - a[0], y = b[1] - a[1], norm = x * x + y * y;
      let mark = first, error = 0;
      for (let i = first + 1; i < last; i++) {
        const p = path[i], dx = p[0] - a[0], dy = p[1] - a[1];
        const step = norm ? clamp((dx * x + dy * y) / norm, 0, 1) : 0;
        const offset = (dx - x * step) ** 2 + (dy - y * step) ** 2;
        if (offset > error) {
          mark = i;
          error = offset;
        }
      }
      return { first, last, mark, error };
    };
    const segments = [leadingDeviation(kept[0], kept[1])];
    while (kept.length < max && segments.length) {
      segments.sort((a, b) => a.error - b.error);
      const { first, last, mark, error } = segments.pop();
      if (error < 0.025) break;
      kept.push(mark);
      if (mark - first > 1) segments.push(leadingDeviation(first, mark));
      if (last - mark > 1) segments.push(leadingDeviation(mark, last));
    }
    return kept.sort((a, b) => a - b).map((i) => path[i]);
  }
  function outlinesCross(a, b) {
    const first = bounds([a]), second = bounds([b]);
    if (!closed(a, first) || !closed(b, second)) return false;
    const firstArea = width(first) * height(first), secondArea = width(second) * height(second);
    const cross = (Math.min(first.right, second.right) - Math.max(first.left, second.left)) * (Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top));
    if (!intersects(first, second, 0) || Math.min(firstArea, secondArea) < Math.max(firstArea, secondArea) * 0.3) return false;
    const fraction = cross / Math.min(firstArea, secondArea);
    return fraction > 0.16 && fraction < 0.76;
  }
  function groups(paths, gap, horizontally = false) {
    const result = [];
    for (const path of paths) {
      let candidate = { paths: [path], box: bounds([path]) };
      for (let i = result.length - 1; i >= 0; i--) {
        const region = result[i];
        const overlap = Math.min(region.box.right, candidate.box.right) - Math.max(region.box.left, candidate.box.left);
        const together = horizontally ? overlap >= -gap : intersects(candidate.box, region.box, gap) && (candidate.paths.some((line) => line.some((p) => contains(p, region.box, gap))) || region.paths.some((line) => line.some((p) => contains(p, candidate.box, gap))) || intersects(candidate.box, region.box, -gap));
        if (!together || !horizontally && candidate.paths.some((a) => region.paths.some((b) => outlinesCross(a, b)))) continue;
        candidate = { paths: [...region.paths, ...candidate.paths], box: bounds([...region.paths, ...candidate.paths]) };
        result.splice(i, 1);
        i = result.length;
      }
      result.push(candidate);
    }
    return result;
  }
  function arrowWings(from, to, a, b) {
    const length2 = distance(from, to);
    if (!length2) return false;
    const direction = (p) => {
      const [x, y] = [(p[0] - to[0]) / length2, (p[1] - to[1]) / length2];
      return {
        back: -(x * (to[0] - from[0]) + y * (to[1] - from[1])) / length2,
        side: (x * (to[1] - from[1]) - y * (to[0] - from[0])) / length2
      };
    };
    const u = direction(a), v = direction(b);
    return u.back > 0.035 && v.back > 0.035 && u.back < 0.54 && v.back < 0.54 && Math.abs(u.side) > 0.023 && Math.abs(v.side) > 0.023 && u.side * v.side < 0 && distance(a, to) < length2 * 0.61 && distance(b, to) < length2 * 0.61;
  }
  function continuousArrow(path, minimum) {
    for (const points of [path, [...path].reverse()]) {
      const from = points[0], secondWing = points.at(-1);
      for (let tip = 1; tip < points.length - 3; tip++) {
        const to = points[tip], lengthToTip = distance(from, to);
        if (lengthToTip < minimum || length(points.slice(0, tip + 1)) > lengthToTip * 1.22) continue;
        for (let revisit = tip + 2; revisit < points.length - 1; revisit++) {
          if (distance(points[revisit], to) > lengthToTip * 0.06) continue;
          const firstWing = points.slice(tip + 1, revisit).reduce((best, p) => distance(p, to) > distance(best, to) ? p : best, to);
          if (arrowWings(from, to, firstWing, secondWing)) return { from, to };
        }
      }
    }
    return void 0;
  }
  function arrowPaths(paths, span) {
    const used = /* @__PURE__ */ new Set(), arrows = [];
    for (const path of paths) {
      if (arrows.length >= 4) break;
      const inline = path.length >= 5 && continuousArrow(path, span * 0.095);
      if (inline) {
        arrows.push(inline);
        used.add(path);
      }
    }
    for (const line of paths) {
      if (used.has(line) || line.length < 2 || arrows.length >= 4) continue;
      const a = line[0], b = line.at(-1), delta = distance(a, b);
      if (delta < span * 0.095 || length(line) > delta * 1.23) continue;
      for (const [from, to] of [[a, b], [b, a]]) {
        const head = paths.find((path) => {
          if (path === line || used.has(path) || length(path) > delta * 0.9 || path.length < 3) return false;
          return path.some((p) => distance(p, to) < Math.min(span * 0.035, delta * 0.14)) && arrowWings(from, to, path[0], path.at(-1));
        });
        const ticks = head ? [] : paths.filter((path) => {
          if (path === line || used.has(path) || path.length < 2 || length(path) > delta * 0.48) return false;
          const u = path[0], v = path.at(-1), near = Math.min(distance(u, to), distance(v, to));
          return near < Math.min(span * 0.035, delta * 0.14) && Math.max(distance(u, to), distance(v, to)) > delta * 0.05;
        });
        const outer = (tick) => distance(tick[0], to) > distance(tick.at(-1), to) ? tick[0] : tick.at(-1);
        const first = ticks.find((a2) => ticks.some((b2) => a2 !== b2 && arrowWings(from, to, outer(a2), outer(b2))));
        const second = first && ticks.find((b2) => first !== b2 && arrowWings(from, to, outer(first), outer(b2)));
        if (!head && (!first || !second)) continue;
        arrows.push({ from, to });
        used.add(line);
        if (head) used.add(head);
        if (first && second) {
          used.add(first);
          used.add(second);
        }
        break;
      }
    }
    return { arrows, paths: paths.filter((path) => !used.has(path)) };
  }
  function glyphText(paths, forced) {
    const glyphs = globalThis.LOWSTIM_GLYPHS;
    if (!glyphs || !paths.length) return void 0;
    const box = bounds(paths), lineHeight = height(box);
    if (!forced && (width(box) < lineHeight * 1.4 || paths.length < 3)) return void 0;
    const glyphRegions = groups(paths, Math.max(0.75, lineHeight * 0.055), true).sort((a, b) => a.box.left - b.box.left);
    if (glyphRegions.length < (forced ? 1 : 2) || glyphRegions.length > 30) return void 0;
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
  function handwritingLines(paths) {
    const rows = [];
    for (const path of [...paths].sort((a, b) => bounds([a]).top - bounds([b]).top)) {
      const box = bounds([path]);
      const row = rows.find((region) => box.top <= region.box.bottom + 1.5 && box.bottom >= region.box.top - 1.5);
      if (row) {
        row.paths.push(path);
        row.box = bounds(row.paths);
      } else rows.push({ paths: [path], box });
    }
    const text = rows.slice(0, 8).map((row) => glyphText(row.paths, true)).filter(Boolean).join(" ");
    return text || void 0;
  }
  function captions(ink, span) {
    const marks = ink.map((path, index) => ({ path, index, box: bounds([path]) }));
    const candidates = /* @__PURE__ */ new Map();
    for (const mark of marks) {
      const h = height(mark.box);
      if (h < span * 0.04 || h > span * 0.3 || width(mark.box) > h * 1.4) continue;
      const beside = marks.filter((other) => other.box.top >= mark.box.top - h * 0.3 && other.box.bottom <= mark.box.bottom + h * 0.28 && width(other.box) <= h * 1.4).sort((a, b) => a.box.left - b.box.left);
      let row = [];
      let right = -Infinity;
      for (const other of beside) {
        if (other.box.left - right > h * 0.68) {
          if (row.includes(mark)) break;
          row = [];
          right = -Infinity;
        }
        row.push(other);
        right = Math.max(right, other.box.right);
      }
      if (!row.includes(mark) || row.length < 3) continue;
      const id = row.map((item) => item.index).sort((a, b) => a - b).join(",");
      if (!candidates.has(id)) {
        const paths = row.map((item) => item.path), box = bounds(paths);
        if (width(box) > height(box) * 1.48) candidates.set(id, { paths, box });
      }
      if (candidates.size >= 16) break;
    }
    const used = /* @__PURE__ */ new Set(), result = [];
    for (const region of [...candidates.values()].sort((a, b) => b.paths.length - a.paths.length)) {
      if (region.paths.some((path) => used.has(path))) continue;
      const text = glyphText(region.paths, false);
      if (!text || text.length < 3) continue;
      result.push({ region, text });
      for (const path of region.paths) used.add(path);
      if (result.length >= 4) break;
    }
    return { result, remaining: ink.filter((path) => !used.has(path)) };
  }
  function pointDistance(p, box) {
    return Math.hypot(Math.max(box.left - p[0], 0, p[0] - box.right), Math.max(box.top - p[1], 0, p[1] - box.bottom));
  }
  function attachment(p, regions, span) {
    const nearby = regions.flatMap(({ box }, index) => {
      const gap = pointDistance(p, box);
      return gap <= Math.max(span * 0.05, spanOf(box) * 0.34) ? [{ index, score: gap + distance(p, center(box)) * 0.14 }] : [];
    }).sort((a, b) => a.score - b.score);
    return nearby[0]?.index;
  }
  function joinDetachedDetails(regions, frame) {
    if (regions.length < 2 || regions.length > 5 || !globalThis.LOWSTIM_VISION) return regions;
    const area = (b) => Math.max(1, width(b)) * Math.max(1, height(b));
    const [main, ...details] = [...regions].sort((a, b) => area(b.box) - area(a.box));
    const gap = spanOf(frame) * 0.1;
    if (!main || details.some((region) => area(region.box) > area(main.box) * 0.39 || !intersects(main.box, region.box, gap))) return regions;
    const [lead, second] = classifyImage(globalThis.LOWSTIM_VISION, raster(regions.flatMap((region) => region.paths)));
    if (!lead || lead.p < 0.67 || lead.p - (second?.p ?? 0) < 0.21) return regions;
    return [{ paths: regions.flatMap((region) => region.paths), box: bounds(regions.flatMap((region) => region.paths)) }];
  }
  function rocketFeatures(paths, frame) {
    const [cx, cy] = center(frame);
    let hints = 0, recognized = false;
    for (const angle of [0, Math.PI / 2, -Math.PI / 2, Math.PI, Math.PI / 4, -Math.PI / 4, Math.PI * 0.75, -Math.PI * 0.75]) {
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const turned = angle === 0 ? paths : paths.map((path) => path.map(([x2, y2]) => [(x2 - cx) * cos - (y2 - cy) * sin, (x2 - cx) * sin + (y2 - cy) * cos]));
      const box = bounds(turned), w = width(box), h = height(box), [x, y] = center(box);
      if (h < w * 1.14) continue;
      const parts = turned.map((path) => ({ path, box: bounds([path]) }));
      const body = parts.find((part) => closed(part.path, part.box) && height(part.box) > h * 0.64 && width(part.box) < w * 0.9);
      if (!body) continue;
      const window = parts.some((part) => part !== body && closed(part.path, part.box) && width(part.box) < w * 0.4 && height(part.box) < h * 0.39 && part.box.bottom < y + h * 0.12 && contains(center(part.box), body.box, 0));
      const fins = parts.filter((part) => part !== body && part.box.top > box.top + h * 0.42 && part.box.bottom >= y + h * 0.18 && height(part.box) >= h * 0.105 && width(part.box) >= w * 0.075 && intersects(part.box, body.box, w * 0.13));
      const paired = fins.some((part) => part.box.left < x - w * 0.24) && fins.some((part) => part.box.right > x + w * 0.24);
      if (paired) {
        hints = Math.max(hints, fins.length);
        recognized ||= window;
      }
    }
    return { hints: clamp(hints, 0, 5), recognized };
  }
  function secondLook(paths, original) {
    const net = globalThis.LOWSTIM_VISION;
    if (!net) return;
    const votes = /* @__PURE__ */ new Map();
    for (const [tilt, sign] of [[-0.23, 1], [0.23, 1], [-0.14, -1], [0.14, -1]]) {
      const c = Math.cos(tilt), s = Math.sin(tilt);
      const view = paths.map((line) => line.map(([x, y]) => [sign * (x * c - y * s), y * c + x * s]));
      const best = classifyImage(net, raster(view))[0];
      if (!best || best.p < 0.37 || !original.some((o) => o.label === best.label)) continue;
      const count = votes.get(best.label) ?? { n: 0, sum: 0 };
      votes.set(best.label, { n: count.n + 1, sum: count.sum + best.p });
    }
    for (const [label, count] of votes) if (count.n >= 3 && count.sum / count.n >= 0.61) return label;
  }
  function describe(region, box, review) {
    const [cx, cy] = center(region.box);
    const w = Math.max(1, width(region.box)), h = Math.max(1, height(region.box));
    const contours = region.paths.map((line, index) => ({ line, index, length: length(line) })).filter((item) => item.length >= 1).sort((a, b) => b.length - a.length).slice(0, MAX_PATHS).sort((a, b) => a.index - b.index).map((item) => item.line);
    const lines = (contours.length ? contours : region.paths.slice(0, 1)).map((path) => simplify(path, Math.floor(MAX_POINTS / Math.max(1, contours.length))).map(([x, y]) => [
      round(clamp((x - cx) * 2 / w, -1, 1)),
      round(clamp((y - cy) * 2 / h, -1, 1))
    ]));
    const candidates = globalThis.LOWSTIM_VISION ? classifyImage(globalThis.LOWSTIM_VISION, raster(region.paths)) : Forge.classify(region.paths);
    const likely = candidates[0], gap = (likely?.p ?? 0) - (candidates[1]?.p ?? 0);
    const retrained = globalThis.LOWSTIM_VISION?.version === "quickdraw-cnn-2";
    const confidence = likely && likely.p >= (retrained ? 0.46 : 0.5) && gap >= (retrained ? 0.1 : 0.12);
    const parts = contours.map((path) => ({ path, box: bounds([path]), closed: closed(path, region.box) }));
    const hull = parts.find((part) => part.closed && width(part.box) > w * 0.68 && part.box.top > region.box.top + h * 0.54 && height(part.box) < h * 0.45);
    const sail = hull && parts.some((part) => part !== hull && height(part.box) > h * 0.26 && part.box.bottom <= hull.box.bottom - h * 0.08);
    const rocket = contours.length >= 3 ? rocketFeatures(contours, region.box) : void 0;
    const inferred = rocket?.recognized ? "rocket" : sail ? "sailboat" : review && retrained && !confidence ? secondLook(region.paths, candidates) : void 0;
    return {
      label: inferred ?? (confidence ? likely.label : void 0),
      candidates,
      screen: [cx, cy],
      center: [round((cx - box.left) / Math.max(width(box), 1)), round((cy - box.top) / Math.max(height(box), 1))],
      span: [round(w / Math.max(width(box), 1)), round(h / Math.max(height(box), 1))],
      ratio: round(clamp(w / h, 0.18, 5)),
      contours: lines,
      finHints: rocket?.hints ?? 0
    };
  }
  function analyzeSketch(strokes, mode, detectLetters = true) {
    const paths = strokes.slice(0, 80).flatMap((line) => {
      if (!Array.isArray(line)) return [];
      const valid = line.slice(0, 6e3).filter((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1e5));
      return valid.length > 1 ? [simplify(valid, 64)] : [];
    });
    const classifier = globalThis.LOWSTIM_VISION ? (globalThis.LOWSTIM_VISION.version ?? "quickdraw-cnn-1") + "+ink-3" : "quickdraw-mlp-2+ink-3";
    if (!paths.length) return { objects: [], arrows: [], classifier };
    const frame = bounds(paths), span = Math.max(width(frame), height(frame), 1);
    const written = detectLetters ? mode === "handwriting" ? handwritingLines(paths) : glyphText(paths, false) : void 0;
    if (written) return { objects: [], arrows: [], handwriting: written, classifier };
    const { paths: ink, arrows } = arrowPaths(paths, span);
    const labels = detectLetters ? captions(ink, span) : { remaining: ink, result: [] };
    const grouped = groups(labels.remaining.length ? labels.remaining : ink.length ? ink : paths, span * 0.035).filter((region) => Math.max(width(region.box), height(region.box)) > span * 0.035 || paths.length === 1).sort((a, b) => a.box.left - b.box.left).slice(0, 8);
    const regions = arrows.length || labels.result.length ? grouped : joinDetachedDetails(grouped, frame);
    const format = (p) => [round(clamp((p[0] - frame.left) / Math.max(1, width(frame)), 0, 1)), round(clamp((p[1] - frame.top) / Math.max(1, height(frame)), 0, 1))];
    const objectFrame = regions.length ? bounds(regions.flatMap((region) => region.paths)) : frame;
    const objects = regions.map((group) => describe(group, objectFrame, regions.length <= 2));
    const arrowsWithObjects = arrows.map((a) => ({ from: format(a.from), to: format(a.to), fromObject: attachment(a.from, regions, span), toObject: attachment(a.to, regions, span) }));
    const annotations = labels.result.map(({ region, text }) => {
      let object;
      const pointerGap = Math.max(span * 0.16, spanOf(region.box) * 0.4);
      for (const [i, a] of arrows.entries()) {
        if (pointDistance(a.from, region.box) <= pointerGap && arrowsWithObjects[i].toObject !== void 0) object = arrowsWithObjects[i].toObject;
        else if (pointDistance(a.to, region.box) <= pointerGap && arrowsWithObjects[i].fromObject !== void 0) object = arrowsWithObjects[i].fromObject;
        if (object !== void 0) break;
      }
      return { text, center: format(center(region.box)), object: object ?? attachment(center(region.box), regions, span) };
    });
    const aspect = clamp(width(objectFrame) / Math.max(1, height(objectFrame)), 0.2, 5);
    return { objects, aspect, arrows: arrowsWithObjects, ...annotations.length ? { annotations } : {}, classifier };
  }
  var width, height, contains, intersects, length, spanOf, closed, words;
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
      spanOf = (b) => Math.max(width(b), height(b), 1);
      closed = (path, box) => path.length >= 4 && distance(path[0], path.at(-1)) <= Math.max(2, Math.min(width(box), height(box)) * 0.24);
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
