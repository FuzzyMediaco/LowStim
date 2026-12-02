"use strict";
var LowStimStudio = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key2 of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key2) && key2 !== except)
          __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/engine/index.ts
  var index_exports = {};
  __export(index_exports, {
    ENGINE_VERSION: () => ENGINE_VERSION,
    HEIGHT: () => HEIGHT,
    MAX_OBJECTS: () => MAX_OBJECTS,
    MAX_PATHS: () => MAX_PATHS,
    MAX_POINTS: () => MAX_POINTS,
    MAX_SCENE_BYTES: () => MAX_SCENE_BYTES,
    WIDTH: () => WIDTH,
    analyzeSketch: () => analyzeSketch,
    applyCommands: () => applyCommands,
    cancel: () => cancel,
    compose: () => compose,
    compositionRequest: () => compositionRequest,
    controls: () => controls,
    environments: () => environments,
    goals: () => goals,
    hint: () => hint,
    inks: () => inks,
    interpret: () => interpret,
    isCreation: () => isCreation,
    isLegacy: () => isLegacy,
    isRecipe: () => isRecipe,
    isScene: () => isScene,
    levels: () => levels,
    mechanics: () => mechanics,
    modelComposition: () => modelComposition,
    motions: () => motions,
    move: () => move,
    paint: () => paint,
    press: () => press,
    readPortable: () => readPortable,
    release: () => release,
    remember: () => remember,
    roles: () => roles,
    setReduced: () => setReduced,
    shapes: () => shapes,
    sketchLabel: () => sketchLabel,
    start: () => start,
    statusLabel: () => statusLabel,
    step: () => step
  });

  // src/engine/schema.ts
  var WIDTH = 320;
  var HEIGHT = 192;
  var ENGINE_VERSION = "3.0";
  var levels = ["low", "medium", "high", "extra high", "max"];
  var environments = ["paper", "ocean", "underwater", "space", "sky", "road", "forest", "garden", "workshop", "mountains", "room"];
  var mechanics = ["still", "drift", "launch", "sail", "dodge", "race", "steer", "collect", "guide", "explore", "assemble", "catch", "match", "stack", "balance", "cannon", "jump", "pet", "swim", "machine", "build", "sandbox", "flock", "sway", "bloom", "tumble", "pulse", "shimmer", "unfurl", "rise", "march", "swirl", "trail"];
  var shapes = ["rocket", "boat", "fish", "creature", "house", "room", "machine", "car", "island", "rock", "gear", "wheel", "wing", "star", "flag", "ball", "block", "ramp", "plant", "ring", "ellipse", "ink", "catalog"];
  var motions = ["float", "swim", "flap", "walk", "spin", "swing", "pulse", "sway", "spring", "orbit", "unfold", "tumble", "drift", "rise", "glint", "trail"];
  var controls = ["drag", "steer", "thrust", "toggle", "jump", "snap", "push", "pulse", "puff"];
  var roles = ["actor", "decoration", "obstacle", "target", "piece", "platform"];
  var inks = ["paper", "light", "gray", "dark", "ink"];
  var goals = ["reach", "collect", "fit", "altitude", "stack", "activate", "balance", "match", "catch"];
  var MAX_OBJECTS = 24;
  var MAX_PATHS = 10;
  var MAX_POINTS = 192;
  var MAX_SCENE_BYTES = 28e3;
  var isRange = (value, min, max) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
  var integer = (value, min, max) => isRange(value, min, max) && Number.isInteger(value);
  var text = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
  var key = (value) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
  var oneOf = (set, value) => set.some((item) => value === item);
  var obj = (value) => !!value && typeof value === "object" && !Array.isArray(value);
  var keys = (value, allowed) => Object.keys(value).every((k) => allowed.includes(k));
  var series = (value, max) => Array.isArray(value) && value.length <= max;
  var point = (value, lo, hi) => Array.isArray(value) && value.length === 2 && isRange(value[0], lo, hi) && isRange(value[1], lo, hi);
  var idList = (value, max) => series(value, max) && value.every(key);
  var nodeKeys = ["id", "label", "x", "y", "width", "height", "angle", "layer", "ink", "role", "shape", "motion", "body", "controls", "awake", "socket"];
  var sceneKeys = ["version", "engine", "seed", "name", "subject", "activity", "mechanic", "level", "environment", "camera", "sound", "actor", "nodes", "links", "stages", "source"];
  function validNode(value) {
    if (!obj(value) || !keys(value, nodeKeys) || !key(value.id) || !text(value.label, 48) || !isRange(value.x, 0, WIDTH) || !isRange(value.y, 0, HEIGHT + 1200) || !isRange(value.width, 3, 230) || !isRange(value.height, 3, 165) || !isRange(value.angle, -360, 360) || !integer(value.layer, -8, 16) || !oneOf(inks, value.ink) || !oneOf(roles, value.role) || typeof value.awake !== "boolean" || value.socket !== void 0 && !point(value.socket, 0, WIDTH)) return false;
    const { shape, motion: motion2, body } = value;
    if (!obj(shape) || !keys(shape, ["kind", "block", "detail", "fragment", "contours"]) || !oneOf(shapes, shape.kind) || !integer(shape.detail, 0, 255) || shape.block !== void 0 && !integer(shape.block, 0, 305999) || shape.fragment !== void 0 && (shape.kind !== "rocket" || !oneOf(["nose", "cabin", "fins", "motor"], shape.fragment)) || shape.kind === "catalog" && shape.block === void 0) return false;
    if (shape.contours !== void 0) {
      if (!series(shape.contours, MAX_PATHS) || shape.contours.length === 0 || !shape.contours.every((line2) => series(line2, MAX_POINTS) && line2.length >= 2 && line2.every((p) => point(p, -1, 1))) || shape.contours.reduce((n, line2) => n + (Array.isArray(line2) ? line2.length : 0), 0) > MAX_POINTS) return false;
    }
    return (shape.kind !== "ink" || Boolean(shape.contours)) && obj(body) && keys(body, ["type", "gravity", "bounce"]) && oneOf(["fixed", "dynamic", "sensor"], body.type) && isRange(body.gravity, -140, 180) && isRange(body.bounce, 0, 1) && series(value.controls, 4) && value.controls.every((control) => oneOf(controls, control)) && series(motion2, 4) && motion2.every((spec) => obj(spec) && keys(spec, ["kind", "rate", "amount"]) && oneOf(motions, spec.kind) && isRange(spec.rate, 0.05, 6) && isRange(spec.amount, 0, 2));
  }
  function isScene(value) {
    if (!obj(value) || !keys(value, sceneKeys) || value.version !== 3 || value.engine !== ENGINE_VERSION || !integer(value.seed, 0, 4294967295) || !text(value.name, 96) || !text(value.subject, 100) || !oneOf(["game", "animation"], value.activity) || !oneOf(mechanics, value.mechanic) || !oneOf(levels, value.level) || !oneOf(environments, value.environment) || !oneOf(["side", "overhead", "follow"], value.camera) || !oneOf(["silent", "soft"], value.sound) || !key(value.actor) || !series(value.nodes, MAX_OBJECTS) || !value.nodes.every(validNode) || !series(value.links, 24) || !series(value.stages, 5)) return false;
    const ids = new Set(value.nodes.map((node) => node.id));
    if (ids.size !== value.nodes.length || !ids.has(value.actor)) return false;
    const anchored = /* @__PURE__ */ new Map();
    for (const link of value.links) {
      if (!obj(link) || !keys(link, ["from", "to", "kind", "offset"]) || !key(link.from) || !key(link.to) || link.to === link.from || !ids.has(link.from) || !ids.has(link.to) || !oneOf(["mount", "signal", "follow", "hinge", "tether"], link.kind) || !point(link.offset, -160, 160)) return false;
      if (link.kind === "mount" || link.kind === "hinge" || link.kind === "follow") {
        if (anchored.has(link.to)) return false;
        anchored.set(link.to, link.from);
      }
    }
    for (const start2 of anchored.keys()) {
      let id = start2;
      const path = /* @__PURE__ */ new Set();
      while (id) {
        if (path.has(id)) return false;
        path.add(id);
        id = anchored.get(id);
      }
    }
    return value.stages.every((stage2) => obj(stage2) && keys(stage2, ["goal", "targets", "amount", "seconds"]) && oneOf(goals, stage2.goal) && idList(stage2.targets, MAX_OBJECTS) && stage2.targets.every((target) => ids.has(target)) && new Set(stage2.targets).size === stage2.targets.length && isRange(stage2.amount, 1, 1800) && (stage2.seconds === void 0 || isRange(stage2.seconds, 5, 180))) && obj(value.source) && keys(value.source, ["input", "planner", "vision"]) && oneOf(["sketch", "text", "mixed"], value.source.input) && text(value.source.planner, 52) && (value.source.vision === void 0 || text(value.source.vision, 48)) && JSON.stringify(value).length <= MAX_SCENE_BYTES;
  }
  var legacySubjects = ["pirate ship", "boat", "rocket", "plane", "bird", "car", "bicycle", "fish", "octopus", "cat", "dog", "bear", "dragon", "tree", "house", "flower", "umbrella", "cloud", "monster"];
  var legacySettings = ["island", "ocean", "space", "sky", "road", "forest", "garden", "room", "underwater", "mountains"];
  function isLegacy(value) {
    if (!obj(value) || !text(value.subject, 220) || !text(value.motion, 40) || !text(value.prop, 80) || !oneOf(legacySettings, value.setting)) return false;
    if (value.version === void 0 || value.version === 1) return oneOf(legacySubjects, value.subject) && oneOf(["animation", "dodge", "jump", "pet"], value.activity) && oneOf(["glide", "bounce", "orbit", "fly", "swim", "grow"], value.motion) && oneOf(["none", "moon", "stars", "island", "fish", "trees", "clouds", "rocks"], value.prop);
    const blocks = (list, min, max) => series(list, max) && list.length >= min && list.every((id) => integer(id, 0, 305999));
    return value.version === 2 && oneOf(levels, value.level) && oneOf(["animation", "game"], value.activity) && oneOf(mechanics, value.mechanic) && integer(value.styleId, 0, 1299) && integer(value.seed, 0, 4294967295) && text(value.name, 96) && blocks(value.blocks, 2, 8) && (value.parts === void 0 || blocks(value.parts, 0, 3)) && JSON.stringify(value).length <= MAX_SCENE_BYTES;
  }
  function isRecipe(value) {
    return isScene(value) || isLegacy(value);
  }
  function isCreation(value) {
    return obj(value) && key(value.id) && text(value.title, 160) && isRecipe(value.recipe) && (value.revision === void 0 || integer(value.revision, 0, 2147483647)) && (value.savedAt === void 0 || integer(value.savedAt, -1e6, 864e13));
  }
  function readPortable(value) {
    if (obj(value) && value.format === "lowstim" && value.version === 1 && keys(value, ["format", "version", "title", "scene"]) && text(value.title, 160) && isRecipe(value.scene)) return { format: "lowstim", version: 1, title: value.title, scene: value.scene };
    return void 0;
  }

  // src/engine/math.ts
  var clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  var round = (n, precision = 100) => 0 + Math.round(n * precision) / precision;
  var distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function hash(value) {
    let n = 2166136261;
    for (const char of value) n = Math.imul(n ^ char.charCodeAt(0), 16777619);
    return n >>> 0;
  }
  function rng(seed) {
    let state = seed >>> 0;
    return () => {
      state = state + 1831565813 >>> 0;
      let n = Math.imul(state ^ state >>> 15, 1 | state);
      n ^= n + Math.imul(n ^ n >>> 7, 61 | n);
      return ((n ^ n >>> 14) >>> 0) / 4294967296;
    };
  }
  function pick(choices, random, fallback) {
    return choices[Math.floor(random() * choices.length)] ?? fallback;
  }

  // src/engine/planner.ts
  var aliases = [
    [/\b(?:rocket(?:ship| ship)?|space ?ship|spacecraft)\b/i, "rocket", "rocket"],
    [/\b(?:pirate ship|galleon)\b/i, "pirate ship", "boat"],
    [/\b(?:sail ?boats?|speed ?boats?|boats?|ships?|canoe|yachts?)\b/i, "sailboat", "boat"],
    [/\b(?:fish|goldfish|koi|shark|eel|salmon)\b/i, "fish", "fish"],
    [/\b(?:rooms?|extension|annex)\b/i, "room", "room"],
    [/\b(?:houses?|cottage|cabin|building|homes?)\b/i, "house", "house"],
    [/\b(?:machines?|engine|automaton|mechanism|robot|clockwork)\b/i, "machine", "machine"],
    [/\b(?:creatures?|monsters?|dragons?|imaginary animals?|fantasy animal|alien)\b/i, "creature", "creature"],
    [/\b(?:cars?|buggy|truck|vehicle|rover|racecar)\b/i, "car", "car"],
    [/\b(?:islands?|atoll|shoal)\b/i, "island", "island"],
    [/\b(?:asteroids?|rocks?|boulders?|stones?)\b/i, "rock", "rock"],
    [/\b(?:gears?|cogs?)\b/i, "gear", "gear"],
    [/\bwheels?\b/i, "wheel", "wheel"],
    [/\bwings?\b/i, "wing", "wing"],
    [/\b(?:stars?|sparkles?)\b/i, "star", "star"],
    [/\b(?:flags?|checkpoints?|buoys?)\b/i, "flag", "flag"],
    [/\b(?:balls?|marble|sphere)\b/i, "ball", "ball"],
    [/\b(?:blocks?|boxes|box|crates?|platforms?)\b/i, "block", "block"],
    [/\b(?:ramps?|slopes?)\b/i, "ramp", "ramp"],
    [/\b(?:plants?|ferns?|kelp|coral|trees?|flowers?)\b/i, "plant", "plant"],
    [/\b(?:rings?|hoops?)\b/i, "ring", "ring"],
    [/\b(?:oval|ellipse|circle)\b/i, "ellipse", "ellipse"]
  ];
  var roleInks = { actor: "ink", decoration: "gray", obstacle: "dark", target: "dark", piece: "ink", platform: "gray" };
  var dims = {
    rocket: [45, 74],
    boat: [66, 40],
    fish: [72, 39],
    creature: [71, 60],
    house: [88, 70],
    room: [53, 48],
    machine: [78, 64],
    car: [65, 37],
    island: [81, 42],
    rock: [27, 23],
    gear: [26, 26],
    wheel: [20, 20],
    wing: [31, 25],
    star: [16, 16],
    flag: [12, 19],
    ball: [22, 22],
    block: [32, 25],
    ramp: [61, 32],
    plant: [26, 43],
    ring: [22, 26],
    ellipse: [38, 30],
    ink: [73, 65],
    catalog: [59, 54]
  };
  var gameKinds = /* @__PURE__ */ new Set(["launch", "dodge", "race", "steer", "collect", "guide", "explore", "assemble", "catch", "match", "stack", "balance", "cannon", "jump", "pet", "build", "sandbox", "machine"]);
  var allPositions = ["left", "right", "above", "below", "center"];
  var rotation = /* @__PURE__ */ new Map();
  function interpretName(text2) {
    let nearest;
    for (const [pattern, label, shape] of aliases) {
      const result = pattern.exec(text2);
      if (result && (nearest === void 0 || result.index < nearest.at)) {
        const actual = label === "creature" && /dragon|alien/.test(result[0].toLowerCase()) ? result[0].toLowerCase().replace(/s$/, "") : label;
        nearest = { at: result.index, item: { label: actual, shape } };
      }
    }
    for (const family of Catalog.families) {
      if (/^(digit|letter)-/.test(family)) continue;
      const phrase = family.replaceAll("-", " ");
      const result = new RegExp("\\b" + phrase.replace(/[^a-z0-9 ]/g, "") + "s?\\b", "i").exec(text2);
      if (result && (nearest === void 0 || result.index < nearest.at)) nearest = { at: result.index, item: { label: phrase, shape: "catalog", family } };
    }
    return nearest?.item;
  }
  var concept = (value) => interpretName(value) ?? { label: value.slice(0, 48) || "Ink creature", shape: "creature" };
  function seedsFor(text2, actor) {
    if (actor.shape === "rocket") return ["launch", "assemble", "rise", "dodge"];
    if (actor.shape === "boat") return ["sail", "steer", "collect", "explore"];
    if (actor.shape === "fish") return ["swim", "collect", "explore"];
    if (actor.shape === "creature") return ["flock", "pet", "explore"];
    if (actor.shape === "house") return ["sway", "build", "explore"];
    if (actor.shape === "car") return ["steer", "race", "assemble"];
    return /animate|watch/.test(text2) ? ["sway", "drift", "pulse"] : ["drift", "pet", "explore", "collect"];
  }
  function mechanicFor(text2, actor, legacy, previous, seed) {
    const explicit = [
      [/physics|playground|sandbox|experiment with gravity/, "sandbox"],
      [/launch|liftoff|lift.?off|blast.?off|thrust|(?:rocket|spacecraft).{0,22}(?:flight|higher|fly)/, "launch"],
      [/assemble|put .{0,18} together|jigsaw|fit .{0,14}pieces|puzzle/, "assemble"],
      [/\b(?:add another room|build (?:a |the )?house|expand (?:the |this )?hous|build rooms)/, "build"],
      [/\b(?:avoid|dodge|weave|obstacles?)\b/, "dodge"],
      [/\brace\b|time trial/, "race"],
      [/\b(?:steer|pilot|drive|navigat\w*)\b/, "steer"],
      [/\b(?:collect|gather|gathering)\b|treasure hunt/, "collect"],
      [/\b(?:jump|hop|leap)\b/, "jump"],
      [/\b(?:catch|falling)\b/, "catch"],
      [/\b(?:match|pairs)\b/, "match"],
      [/\b(?:balance|steady|teeter)\b/, "balance"],
      [/\b(?:stack|tower|pile)\b/, "stack"],
      [/\b(?:explore|find|discover)\b/, "explore"],
      [/\b(?:cannons?|cannonballs?)\b/, "cannon"],
      [/\b(?:sail|sails|sailing)\b/, "sail"],
      [/\b(?:swim|swimming|underwater)\b/, "swim"],
      [/\b(?:flap|flying|fly|soar|soaring)\b/, "flock"],
      [/\b(?:pet|playable character|bring .* to life|follow me)\b/, "pet"],
      [/machine.*(?:tap|touch|spin|move)|(?:tap|touch).*(?:machine|gears)|turn.*(?:gears|wheel)|build (?:a |an )?(?:machine|robot)/, "machine"]
    ];
    const requested = actor.shape === "fish" && /swim.*(?:collect|catch|bubble)/.test(text2) ? "swim" : explicit.find(([pattern]) => pattern.test(text2))?.[1];
    if (requested) return requested;
    if (previous) return previous.mechanic;
    if (actor.shape === "machine") return "machine";
    if (actor.shape === "fish") return "swim";
    if (/\b(?:quiet|peaceful|still|picture|calm)\b/.test(text2)) return actor.shape === "boat" ? "sail" : "drift";
    const options = seedsFor(text2, actor);
    const last = rotation.get(actor.label) ?? [];
    const fresh = options.filter((value) => !last.includes(value));
    const recommended = mechanics.find((value) => value === legacy.mechanic);
    if (recommended && fresh.includes(recommended) && /(?:play|animation|game|interact)/.test(text2)) return recommended;
    return pick(fresh.length ? fresh : options, rng(seed ^ hash(actor.label)), "drift");
  }
  function settingFor(text2, actor, mechanic, legacy, prior) {
    if (/underwater|coral|reef|seaweed|aquarium/.test(text2) || mechanic === "swim") return "underwater";
    if (/ocean|harbor|sea\b|islands?|lake|river/.test(text2) || actor.shape === "boat") return "ocean";
    if (mechanic === "launch" || /space|orbit|planet|starlight/.test(text2)) return "space";
    if (/forest|woods|jungle/.test(text2)) return "forest";
    if (/mountains?|ridge|volcano/.test(text2)) return "mountains";
    if (/garden|field|meadow/.test(text2)) return "garden";
    if (/road|street|city/.test(text2) || actor.shape === "car") return "road";
    if (mechanic === "machine" || mechanic === "sandbox" || mechanic === "assemble") return "workshop";
    if (/sky|clouds/.test(text2) || mechanic === "flock") return "sky";
    if (prior) return prior.environment;
    if (actor.shape === "house") return "garden";
    if (["ocean", "underwater", "space", "sky", "road", "forest", "garden", "mountains", "room"].includes(legacy.setting)) return legacy.setting;
    return "paper";
  }
  function motion(kind, rate = 1, amount = 0.7) {
    return { kind, rate, amount };
  }
  function near(actor, position, w) {
    const horizontal = actor.width / 2 + w / 2 + 10;
    const delta = { left: [-horizontal, 0], right: [horizontal, 0], above: [0, -43], below: [0, 38], center: [0, 0] };
    const [dx, dy] = delta[position];
    return [clamp(actor.x + dx, 21, 299), clamp(actor.y + dy, 25, 171)];
  }
  function place(text2) {
    if (/\b(left|west)\b/i.test(text2)) return "left";
    if (/\b(above|top|north|over)\b/i.test(text2)) return "above";
    if (/\b(below|beneath|under|south)\b/i.test(text2)) return "below";
    if (/\b(center|middle)\b/i.test(text2)) return "center";
    return "right";
  }
  function modelComposition(value) {
    if (!value || typeof value !== "object") return void 0;
    const raw = value.objects;
    if (!Array.isArray(raw) || raw.length > 5) return void 0;
    const objects = [];
    for (const object of raw) {
      if (!object || typeof object !== "object") return void 0;
      const item = object;
      const shape = shapes.find((value2) => value2 === item.shape && value2 !== "catalog" && value2 !== "ink");
      const role = ["decoration", "target", "obstacle"].find((value2) => value2 === item.role);
      const position = allPositions.find((value2) => value2 === item.position);
      const animate2 = motions.find((value2) => value2 === item.motion);
      if (!shape || !role || !position || item.motion !== void 0 && !animate2 || Object.keys(item).some((k) => !["shape", "role", "position", "motion"].includes(k))) return void 0;
      objects.push({ shape, role, position, motion: animate2 });
    }
    return { objects };
  }
  function compositionRequest(text2, subject, environment) {
    const prompt = `<|im_start|>system
Design the additional pieces for a small monochrome simulation. Return JSON with one to four objects. Choose the relevant object that the player moves toward, avoids, or uses. Do not repeat the main actor. Follow the given location words. Prefer a useful relationship between the objects.
A boat steering past rocks needs a rock obstacle, then a flag target.
A swimming fish near plants can have a swaying plant and floating ring.
Example response {"objects":[{"shape":"plant","role":"decoration","position":"left","motion":"sway"},{"shape":"ring","role":"target","position":"above","motion":"float"}]}
<|im_end|>
<|im_start|>user
` + JSON.stringify({ idea: text2.replace(/[<>|]/g, " ").slice(0, 240), subject, environment, shapes: shapes.filter((s) => s !== "ink" && s !== "catalog"), roles: ["decoration", "target", "obstacle"], positions: allPositions, motions }) + "\n<|im_end|>\n<|im_start|>assistant\n";
    const quote = (x) => JSON.stringify(x), enumStr = (xs) => xs.map((s) => quote(quote(s))).join(" | ");
    const grammar = [
      'root ::= "{" ws "\\"objects\\"" ws ":" ws "[" ws object (ws "," ws object){0,3} ws "]" ws "}"',
      'object ::= "{" ws "\\"shape\\"" ws ":" ws shape ws "," ws "\\"role\\"" ws ":" ws role ws "," ws "\\"position\\"" ws ":" ws position (ws "," ws "\\"motion\\"" ws ":" ws motion)? ws "}"',
      "shape ::= " + enumStr(shapes.filter((s) => s !== "ink" && s !== "catalog")),
      "role ::= " + enumStr(["decoration", "target", "obstacle"]),
      "position ::= " + enumStr(allPositions),
      "motion ::= " + enumStr(motions),
      "ws ::= [ \\t\\r\\n]{0,4}"
    ].join("\n");
    return { prompt, grammar };
  }
  function makeNode(id, representation, role, position, seed, detail) {
    const random = rng(seed ^ hash(id)), [w, h] = dims[representation.shape];
    const variant = Math.floor(random() * Catalog.variantsPerFamily);
    const block = representation.shape === "catalog" ? Catalog.blockId(representation.family ?? representation.label, variant) : null;
    let width2 = w, height2 = h;
    if (detail) {
      const ratio = clamp(detail.ratio, 0.34, 2.8);
      const unit = Math.sqrt(w * h);
      width2 = clamp(unit * Math.sqrt(ratio), 21, 127);
      height2 = clamp(unit / Math.sqrt(ratio), 25, 113);
    } else {
      const scale = 0.92 + random() * 0.18;
      width2 *= scale;
      height2 *= scale;
    }
    return {
      id,
      label: representation.label.slice(0, 48),
      role,
      x: round(position[0]),
      y: round(position[1]),
      width: round(width2),
      height: round(height2),
      angle: 0,
      layer: role === "actor" ? 4 : role === "piece" ? 5 : 0,
      ink: roleInks[role],
      shape: {
        kind: representation.shape,
        detail: representation.shape === "rocket" && detail?.finHints ? clamp(detail.finHints, 2, 5) : Math.floor(random() * 252) + 4,
        ...block !== null && representation.shape === "catalog" ? { block } : {},
        ...detail?.contours.length ? { contours: detail.contours } : {}
      },
      motion: [],
      body: { type: role === "target" ? "sensor" : "fixed", gravity: 0, bounce: 0.45 },
      controls: [],
      awake: true
    };
  }
  function support(scene, actor, text2, drawnShore = false) {
    const tier = levels.indexOf(scene.level), random = rng(scene.seed ^ 661187), kind = scene.mechanic;
    let next = 1;
    const add = (label, shape, role, p) => {
      const nextNode = makeNode(shape + "-" + next++, { label, shape }, role, p, scene.seed);
      if (scene.nodes.length < MAX_OBJECTS) scene.nodes.push(nextNode);
      return nextNode;
    };
    const stage2 = (goal, targets, amount, seconds) => {
      const ids = targets.filter((node) => scene.nodes.includes(node)).map((node) => node.id);
      scene.stages.push({ goal, targets: ids, amount: ids.length && goal !== "altitude" ? Math.min(ids.length, amount) : amount, ...seconds ? { seconds } : {} });
    };
    actor.controls = ["drag"];
    actor.motion = [motion("float", 0.7, 0.4)];
    if (tier === 0) {
      actor.motion = [];
      return;
    }
    switch (kind) {
      case "launch": {
        actor.x = clamp(actor.x, 105, 215);
        actor.y = round(150 - actor.height / 2);
        actor.motion = [];
        actor.controls = ["thrust"];
        actor.body = { type: "dynamic", gravity: 83, bounce: 0 };
        const pad = add("Launch pad", "block", "platform", [actor.x, 155]);
        pad.width = round(actor.width * 1.7);
        pad.height = 7;
        const marks = [add("Orbit marker", "ring", "target", [170, 103]), add("Outer marker", "star", "target", [211, 59])];
        for (const mark2 of marks) {
          mark2.layer = -2;
          mark2.ink = "light";
        }
        stage2("altitude", [], actor.height * 6 + 110);
        break;
      }
      case "sail":
      case "steer":
      case "dodge":
      case "race":
      case "guide":
      case "explore":
      case "collect": {
        const maritime = actor.shape.kind === "boat" && (kind !== "sail" || /around|through|overhead/.test(text2));
        const obstacles = maritime ? drawnShore ? 0 : 3 + Number(tier >= 3) : /obstacle|dodge|avoid/.test(text2) ? 3 : 0;
        if (maritime) {
          scene.camera = "overhead";
          if (actor.shape.contours) {
            const scale = 36 / Math.max(actor.width, actor.height);
            actor.width = round(actor.width * scale);
            actor.height = round(actor.height * scale);
          } else {
            actor.height = 28;
            actor.width = 20;
          }
        }
        if (actor.shape.kind === "car") scene.camera = "overhead";
        if (kind !== "sail") {
          actor.controls = ["steer"];
          actor.motion = actor.shape.kind === "fish" ? [motion("swim", 1, 1)] : [];
          actor.x = 30;
          actor.y = 126;
        }
        for (let i = 0; i < obstacles; i++) {
          const shape = maritime && (/island/.test(text2) || i % 2 === 0) ? "island" : "rock";
          const obstacle = add(shape, shape, "obstacle", [85 + i * 53, 55 + i % 2 * 66 + random() * 13]);
          if (maritime) {
            obstacle.width = shape === "island" ? 46 + random() * 21 : 23;
            obstacle.height = shape === "island" ? 32 + random() * 10 : 19;
          }
        }
        if (kind === "sail") {
          actor.motion = [motion("sway", 0.9, 0.35), motion("drift", 0.27, 0.92)];
          break;
        }
        const count = kind === "explore" ? 4 : 3, targets = [];
        for (let i = 0; i < count; i++) {
          const isFlag = ["steer", "race", "guide"].includes(kind), shape = isFlag ? "flag" : kind === "collect" ? "star" : "ring";
          const item = add(isFlag ? "Marker" : shape, shape, "target", [53 + i * (209 / (count - 1)), i === 1 ? 96 : 153 - i * 20 + random() * 9]);
          targets.push(item);
        }
        stage2(kind === "collect" ? "collect" : "reach", targets, count, kind === "race" && /time trial/.test(text2) ? 45 : void 0);
        if (/then|after/.test(text2) && /collect|gather/.test(text2) && kind !== "collect") {
          const gifts = [add("Harbor star", "star", "target", [247, 49]), add("Harbor star", "star", "target", [278, 135])];
          stage2("collect", gifts, 2);
        }
        break;
      }
      case "swim":
        actor.controls = ["steer", "pulse"];
        actor.motion = [motion("swim", 1.7, 1), motion("orbit", 0.38, 0.8)];
        for (let i = 0; i < 3 + tier; i++) {
          const plant = add("Kelp", "plant", "decoration", [33 + i * 246 / (2 + tier), 164 + random() * 9]);
          plant.height *= 0.7 + random();
          plant.motion = [motion("sway", 0.65 + random(), 0.56)];
        }
        if (/collect|bubbles|catch/.test(text2)) stage2("collect", [add("Bubble", "ring", "target", [222, 68]), add("Bubble", "ring", "target", [75, 94])], 2);
        break;
      case "machine": {
        actor.controls = ["toggle"];
        actor.motion = [];
        actor.awake = false;
        const [a, b, c] = [
          add("Drive wheel", "gear", "decoration", [actor.x - 25, actor.y - 11]),
          add("Pinion", "gear", "decoration", [actor.x + 15, actor.y - 15]),
          add("Pendulum", "gear", "decoration", [actor.x + 20, actor.y + 25])
        ];
        a.width = 37;
        a.height = 37;
        b.width = 27;
        b.height = 27;
        c.width = 16;
        c.height = 16;
        for (const [index, part] of [a, b, c].entries()) {
          part.layer = 6;
          part.awake = false;
          part.motion = [index === 2 ? motion("swing", 2.3, 1.8) : motion("spin", index === 0 ? 1.25 : 1.72, index === 0 ? 0.8 : 1.1)];
          if (index === 1) part.angle = 22;
          scene.links.push({ kind: index === 2 ? "hinge" : "mount", from: actor.id, to: part.id, offset: [part.x - actor.x, part.y - actor.y] });
          scene.links.push({ kind: "signal", from: actor.id, to: part.id, offset: [0, 0] });
        }
        if (/complete|sequence|game/.test(text2)) stage2("activate", [actor], 1);
        break;
      }
      case "assemble":
      case "build":
      case "match": {
        actor.x = 220;
        actor.y = 102;
        actor.controls = [];
        actor.motion = [];
        actor.ink = "light";
        const pieces = [];
        const fragments = ["nose", "cabin", "fins", "motor"];
        const parts = kind === "build" ? ["room", "room", "room"] : actor.shape.kind === "rocket" ? ["rocket", "rocket", "rocket", "rocket"] : ["block", "ellipse", "wing", "wheel"];
        for (let i = 0; i < parts.length; i++) {
          const shape = parts[i], p = add(kind === "build" ? "Room" : kind === "match" ? "Matching piece" : "Fitting", shape, "piece", [43 + i % 2 * 50, 59 + Math.floor(i / 2) * 70]);
          p.width = shape === "room" ? 42 : 33;
          p.height = shape === "room" ? 39 : 29;
          p.controls = ["snap"];
          p.socket = kind === "build" ? [168 + i * 46, 145] : [actor.x + (i % 2 === 0 ? -19 : 19), actor.y + (i < 2 ? -24 : 21)];
          if (shape === "rocket") {
            const h = actor.height, w = actor.width;
            p.shape.fragment = fragments[i];
            p.label = ["Nose cone", "Cabin", "Fin assembly", "Engine"][i];
            p.socket = [actor.x, round(actor.y + h * [-0.364, -0.095, 0.219, 0.39][i])];
            p.width = round(w * [0.57, 0.57, 0.94, 0.48][i]);
            p.height = round(h * [0.258, 0.294, 0.305, 0.155][i]);
          }
          pieces.push(p);
        }
        stage2(kind === "match" ? "match" : "fit", pieces, pieces.length);
        break;
      }
      case "sandbox":
      case "stack":
      case "balance":
      case "jump": {
        actor.y = 65;
        actor.controls = ["drag", "push"];
        actor.motion = [];
        actor.body = { type: "dynamic", gravity: 85, bounce: kind === "sandbox" ? 0.73 : 0.2 };
        if (kind === "jump") actor.controls = ["jump", "steer"];
        const ramp = add("Ramp", "ramp", "platform", [183, 126]);
        ramp.width = 95;
        ramp.height = 38;
        const ground = add("Floor", "block", "platform", [160, 171]);
        ground.width = 220;
        ground.height = 8;
        const pieces = [];
        for (let i = 0; i < 3; i++) {
          const part = add("Moveable piece", i === 0 ? "ball" : "block", "piece", [70 + i * 47, 49 + i * 13]);
          part.controls = ["drag", "push"];
          part.body = { type: "dynamic", gravity: 82, bounce: i === 0 ? 0.72 : 0.1 };
          pieces.push(part);
        }
        if (kind === "stack") stage2("stack", pieces, 3);
        if (kind === "balance") stage2("balance", [], 4);
        if (kind === "jump") stage2("reach", [add("Flag", "flag", "target", [255, 149])], 1);
        break;
      }
      case "cannon": {
        actor.x = 85;
        actor.controls = ["puff", "drag"];
        actor.motion = [motion("sway", 1, 0.55)];
        const targets = [add("Floating ring", "ring", "target", [214, 96]), add("Floating ring", "ring", "target", [258, 111]), add("Floating ring", "ring", "target", [282, 85])];
        for (const ring of targets) ring.motion = [motion("float", 0.8, 1)];
        stage2("reach", targets, 3);
        break;
      }
      case "catch": {
        actor.y = 151;
        actor.controls = ["steer"];
        actor.motion = [];
        const items = [];
        for (let i = 0; i < 4; i++) {
          const drop = add("Drifting star", "star", "target", [62 + i * 65, 26 + i * 14]);
          drop.body = { type: "dynamic", gravity: 7, bounce: 0 };
          drop.motion = [motion("sway", 0.53, 0.57)];
          items.push(drop);
        }
        stage2("catch", items, 4);
        break;
      }
      case "pet":
        actor.controls = ["steer", "pulse"];
        actor.motion = [motion("walk", 2, 0.9), motion("sway", 0.6, 0.4)];
        break;
      case "flock":
        actor.controls = ["steer", "pulse"];
        actor.motion = [motion("flap", 2.8, 1), motion("orbit", 0.34, 0.76)];
        break;
      default: {
        const motionsByKind = { rise: "rise", trail: "trail", bloom: "unfold", unfurl: "unfold", pulse: "pulse", shimmer: "glint", tumble: "tumble", sway: "sway", march: "walk", swirl: "orbit" };
        const behavior = motionsByKind[kind] ?? (actor.shape.kind === "fish" ? "swim" : "drift");
        actor.motion = [motion(behavior, 0.65 + 0.47 * random(), 0.6), motion("float", 0.46, 0.39)];
        actor.controls = ["drag", "pulse"];
      }
    }
  }
  function buildInitial(intent, actor, detail, text2, drawnShore = false) {
    const random = rng(intent.seed), kind = mechanicFor(text2, actor, intent.legacy, void 0, intent.seed);
    const environment = settingFor(text2, actor, kind, intent.legacy);
    const first = makeNode("actor", actor, "actor", [134 + random() * 44, environment === "ocean" ? 111 : actor.shape === "house" ? 115 : 92 + random() * 18], intent.seed, detail);
    const scene = {
      version: 3,
      engine: ENGINE_VERSION,
      seed: intent.seed >>> 0,
      subject: actor.label,
      name: "",
      activity: intent.level !== "low" && gameKinds.has(kind) ? "game" : "animation",
      mechanic: intent.level === "low" ? "still" : kind,
      level: intent.level,
      environment,
      camera: kind === "launch" ? "follow" : /overhead|top.down|bird.s.eye/.test(text2) ? "overhead" : "side",
      sound: intent.sound && /sound|chime|audio/.test(text2) ? "soft" : "silent",
      actor: first.id,
      nodes: [first],
      links: [],
      stages: [],
      source: { input: detail && intent.idea ? "mixed" : detail || intent.sketch?.handwriting ? "sketch" : "text", planner: intent.planner, ...intent.sketch?.classifier && intent.sketch.classifier !== "none" ? { vision: intent.sketch.classifier } : {} }
    };
    support(scene, first, text2, drawnShore);
    const title = { launch: ["Liftoff", "Into Orbit", "The First Flight"], steer: ["Island Passage", "The Crossing", "Harbor Route"], sail: ["Open Water", "Quiet Crossing"], swim: ["Reef Current", "Under the Surface"], machine: ["Clockwork", "Motion Study"], assemble: ["Workshop", "Piece by Piece"], sandbox: ["Gravity Study", "Little Laboratory"], build: ["A Room of Its Own", "The Extension"] };
    const named = pick(title[scene.mechanic] ?? ["Study", "A Small World", "Field Notes"], random, "Study");
    scene.name = (scene.subject[0]?.toUpperCase() + scene.subject.slice(1) + " · " + named).slice(0, 96);
    return scene;
  }
  function rootNode(scene) {
    return scene.nodes.find((node) => node.id === scene.actor);
  }
  function newId(scene, base) {
    let suffix = 1;
    while (scene.nodes.some((node) => node.id === base + "-" + suffix)) suffix++;
    return base + "-" + suffix;
  }
  function addObject(scene, object, at2, role, detail, animate2) {
    if (scene.nodes.length >= MAX_OBJECTS) return void 0;
    const node = makeNode(newId(scene, detail ? "drawn-" + object.shape : object.shape), object, role, at2, scene.seed, detail);
    node.layer = role === "decoration" ? 2 : node.layer;
    if (animate2) node.motion = [motion(animate2, 1.08, 0.8)];
    if (role === "actor") node.controls = ["drag", "pulse"];
    scene.nodes.push(node);
    return node;
  }
  function applyCommands(prior, commands) {
    const scene = structuredClone(prior);
    for (const command of commands.slice(0, 10)) {
      const node = "id" in command ? scene.nodes.find((item) => item.id === command.id) : void 0;
      switch (command.type) {
        case "add": {
          const actor = scene.nodes.find((node2) => node2.id === command.anchor) ?? rootNode(scene), object = concept(command.label);
          const position = near(actor, command.position, dims[object.shape][0]);
          if (object.shape === "room" && actor.shape.kind === "house") {
            position[1] = actor.y + 12;
            position[0] = clamp(actor.x + (command.position === "left" ? -1 : 1) * (actor.width * 0.43 + 22), 25, 295);
            const boundary = scene.nodes.filter((node2) => node2.shape.kind === "room");
            for (const room of boundary) if (Math.abs(room.x - position[0]) < 28) {
              const side = command.position === "left" ? -1 : 1;
              position[0] = clamp(room.x + side * 35, 22, 298);
            }
          }
          const item = addObject(scene, object, position, command.attached ? "decoration" : "actor", void 0, object.shape === "fish" ? "swim" : void 0);
          if (!item) break;
          if (object.shape === "room" && actor.shape.kind === "house" && scene.links.length < 24) {
            item.controls = [];
            item.layer = actor.layer - 1;
            scene.links.push({ kind: "mount", from: actor.id, to: item.id, offset: [item.x - actor.x, item.y - actor.y] });
          }
          if (command.attached && scene.links.length < 23) {
            item.width = clamp(item.width, 12, 29);
            item.height = clamp(item.height, 12, 26);
            item.layer = actor.layer - 1;
            const socket = object.shape === "wing" ? [-actor.width * 0.37, 0] : object.shape === "wheel" ? [actor.width * 0.23, actor.height * 0.35] : [0, -actor.height * 0.41];
            item.x = clamp(actor.x + socket[0], 0, WIDTH);
            item.y = clamp(actor.y + socket[1], 0, HEIGHT);
            item.motion = object.shape === "wing" ? [motion("flap", 2.2, 1)] : object.shape === "wheel" ? [motion("spin", 1, 0.6)] : [];
            scene.links.push({ kind: "mount", from: actor.id, to: item.id, offset: socket });
            if (object.shape === "wing" || object.shape === "wheel") {
              const opposite = addObject(scene, object, [clamp(actor.x - socket[0], 0, WIDTH), item.y], "decoration");
              if (opposite) {
                opposite.width = item.width;
                opposite.height = item.height;
                opposite.layer = item.layer;
                opposite.motion = item.motion;
                opposite.angle = object.shape === "wing" ? 180 : 0;
                scene.links.push({ kind: "mount", from: actor.id, to: opposite.id, offset: [-socket[0], socket[1]] });
              }
            }
          }
          break;
        }
        case "remove":
          if (!node || node.id === scene.actor) break;
          scene.nodes = scene.nodes.filter((item) => item !== node);
          scene.links = scene.links.filter((link) => link.from !== node.id && link.to !== node.id);
          scene.stages = scene.stages.flatMap((stage2) => {
            const ids = stage2.targets.filter((id) => id !== node.id);
            return stage2.targets.length && !ids.length ? [] : [{ ...stage2, targets: ids, amount: ids.length ? Math.min(ids.length, stage2.amount) : stage2.amount }];
          });
          break;
        case "move":
          if (node) {
            node.x = round(clamp(command.to[0], 0, WIDTH));
            node.y = round(clamp(command.to[1], 0, HEIGHT));
          }
          break;
        case "activate":
          if (node) {
            node.controls = ["toggle"];
            node.awake = false;
            if (!node.motion.length) node.motion = [motion("pulse", 1.5, 0.85)];
          }
          break;
        case "power":
          if (node) {
            node.body.gravity = round(clamp(node.body.gravity / command.amount, 15, 170));
            for (const stage2 of scene.stages) if (stage2.goal === "altitude") stage2.amount = clamp(stage2.amount * command.amount, 1, 1800);
          }
          break;
        case "connect":
          if (scene.nodes.some((item) => item.id === command.from) && scene.nodes.some((item) => item.id === command.to) && command.from !== command.to && scene.links.length < 24)
            scene.links.push({ kind: command.kind, from: command.from, to: command.to, offset: [0, 0] });
          break;
        case "environment":
          scene.environment = command.environment;
          break;
        case "motion":
          if (node) {
            node.motion = [motion(command.kind, clamp(command.rate, 0.05, 6), 0.85), ...node.motion.filter((m) => m.kind !== command.kind)].slice(0, 4);
            node.awake = true;
          }
      }
    }
    return isScene(scene) ? scene : prior;
  }
  function edit(prior, text2, intent) {
    const actor = rootNode(prior);
    const find = (phrase) => prior.nodes.find((item) => new RegExp("\\b" + item.label.toLowerCase().replace(/[^a-z0-9 -]/g, "") + "s?\\b").test(phrase));
    const commands = [];
    const addition = /\b(?:add|draw|attach|give (?:it|this)|place|put)\s+(.+)/.exec(text2);
    const room = /expand|another room|add (?:a )?room/.test(text2);
    if (addition || room) {
      const phrases = room ? ["room"] : addition[1].split(/,|\band\b/).slice(0, 4);
      const added = /* @__PURE__ */ new Set();
      for (const phrase of phrases) {
        const item = interpretName(phrase);
        if (!item || added.has(item.label)) continue;
        added.add(item.label);
        const anchor = /(?:next to|beside|above|below|of) (.+)/.exec(phrase)?.[1];
        commands.push({ type: "add", label: item.label, position: place(room ? text2 : phrase), attached: item.shape === "wing" || item.shape === "wheel" || /\battach\b/.test(text2), anchor: anchor ? find(anchor)?.id : void 0 });
      }
    }
    if (/\b(?:remove|delete|erase)\b/.test(text2)) {
      const item = find(text2.replace(/^.*?\b(?:remove|delete|erase)\b/, ""));
      if (item) commands.push({ type: "remove", id: item.id });
    }
    if (/\b(?:move|shift)\b/.test(text2)) {
      const item = find(text2) ?? actor;
      commands.push({ type: "move", id: item.id, to: near(item, place(text2), 10) });
    }
    if (/higher|more thrust|farther/.test(text2)) commands.push({ type: "power", id: actor.id, amount: 1.65 });
    if (/respond|when.*(?:tap|touch)|turn it on/.test(text2)) commands.push({ type: "activate", id: find(text2)?.id ?? actor.id });
    if (/connect|tether|attach.*together|interact with each other/.test(text2)) {
      const pair = prior.nodes.filter((node) => node.role === "actor").slice(0, 2);
      if (pair.length === 2) commands.push({ type: "connect", from: pair[0].id, to: pair[1].id, kind: /tether/.test(text2) ? "tether" : "signal" });
    }
    if (/\b(?:slower|faster|calmer)\b/.test(text2)) commands.push({ type: "motion", id: actor.id, kind: actor.motion[0]?.kind ?? "float", rate: /faster/.test(text2) ? 2.6 : 0.28 });
    if (/set.*(?:in|under|on)|move.*(?:to|into)|change.*(?:landscape|setting)/.test(text2))
      commands.push({ type: "environment", environment: settingFor(text2, concept(actor.label), prior.mechanic, intent.legacy) });
    const scene = applyCommands(prior, commands);
    const modified = scene === prior ? structuredClone(prior) : scene;
    const primary = rootNode(modified);
    if (/turn.*(?:game|playable)|let.*(?:play|steer)|make.*(?:a game|playable)|(?:try|switch to).*(?:collect|explore|dodge|sail|swim)|\b(?:launch|steer|swim|assemble|dodge|race|fly)\b/.test(text2) && !commands.some((c) => c.type === "power")) {
      const desired = mechanicFor(text2, concept(actor.label), intent.legacy, void 0, intent.seed);
      if (modified.mechanic !== desired && intent.level !== "low") {
        modified.mechanic = gameKinds.has(desired) ? desired : "explore";
        modified.activity = "game";
        modified.level = intent.level;
        const p = [primary.x, primary.y];
        const before = new Set(modified.nodes.map((n) => n.id));
        const temp = { ...modified, nodes: [], links: [], stages: [] };
        support(temp, primary, text2);
        if (modified.mechanic !== "launch") {
          primary.x = p[0];
          primary.y = p[1];
        }
        const remap = /* @__PURE__ */ new Map([[primary.id, primary.id]]);
        for (const item of temp.nodes.slice(0, MAX_OBJECTS - modified.nodes.length)) {
          const old = item.id;
          if (before.has(item.id)) item.id = newId(modified, item.shape.kind);
          remap.set(old, item.id);
          modified.nodes.push(item);
        }
        for (const link of temp.links) {
          const from = remap.get(link.from), to = remap.get(link.to);
          if (from && to && modified.links.length < 24) modified.links.push({ ...link, from, to });
        }
        modified.stages = temp.stages.map((stage2) => ({ ...stage2, targets: stage2.targets.flatMap((id) => remap.get(id) ?? []) }));
        modified.camera = temp.camera;
      }
    }
    const first = modified.nodes.filter((node) => node.role === "actor").length;
    mergeSketch(modified, intent.sketch, void 0, true, first);
    return isScene(modified) ? modified : prior;
  }
  function captionConcept(sketch, object) {
    const index = sketch?.objects.indexOf(object);
    const label = sketch?.annotations?.find((annotation) => annotation.object === index)?.text;
    return label ? interpretName(label) : void 0;
  }
  function shoreShape(object) {
    const outline = object.contours[0], start2 = outline?.[0], end = outline?.at(-1);
    return object.ratio >= 1.26 && object.contours.length >= 2 && start2 && end && Math.hypot(start2[0] - end[0], start2[1] - end[1]) < 0.35;
  }
  function mergeSketch(scene, sketch, primary, editing, offset = 0, drawnShore = false) {
    if (!sketch) return;
    const map = /* @__PURE__ */ new Map();
    const candidates = sketch.objects.filter((entry) => entry !== primary);
    const initial = rootNode(scene);
    const sharedScale = !editing && !drawnShore && candidates.length > 0 && !["launch", "assemble", "build", "match", "sandbox", "stack", "balance", "jump"].includes(scene.mechanic);
    const aspect = sketch.aspect ?? 2, span = [Math.min(218, 109 * aspect), Math.min(109, 218 / aspect)];
    const position = (object) => sharedScale ? [round(160 + (object.center[0] - 0.5) * span[0]), round(101 + (object.center[1] - 0.5) * span[1])] : [round(32 + object.center[0] * 256), round(39 + object.center[1] * 117)];
    const size = (node, object) => {
      node.width = round(clamp(object.span[0] * span[0], 8, 218));
      node.height = round(clamp(object.span[1] * span[1], 8, 109));
    };
    if (primary && candidates.length && !["launch", "assemble", "build", "match"].includes(scene.mechanic)) {
      const at2 = position(primary);
      initial.x = at2[0];
      initial.y = at2[1];
      if (sharedScale) size(initial, primary);
    }
    if (primary) map.set(primary, initial);
    for (const [index, object] of candidates.entries()) {
      if (index > 6) break;
      const caption = captionConcept(sketch, object);
      const island = caption?.shape === "island" || drawnShore && shoreShape(object);
      const guessed = island ? { label: "Island", shape: "island" } : caption ?? (object.label ? interpretName(object.label) : void 0);
      const candidate = guessed && (caption || !(guessed.shape === initial.shape.kind && (object.candidates[0]?.p ?? 0) < 0.8)) ? guessed : { label: "Ink form", shape: "ink" };
      const at2 = object.placement ?? position(object);
      const role = island && drawnShore ? "obstacle" : candidate.shape === "island" || candidate.shape === "plant" ? "decoration" : "actor";
      const node = addObject(scene, candidate, at2, role, object, scene.level === "low" ? void 0 : candidate.shape === "fish" ? "swim" : candidate.shape === "creature" ? "flap" : "float");
      if (node) {
        const factor = editing ? 0.72 : clamp(0.67 + Math.max(...object.span) * 0.34, 0.66, 1);
        node.width = round(node.width * factor);
        node.height = round(node.height * factor);
        if (sharedScale) size(node, object);
        if (role === "obstacle") {
          const scale = Math.min(1, 51 / Math.max(node.width, node.height));
          node.width = round(node.width * scale);
          node.height = round(node.height * scale);
          node.motion = [];
        }
        if (editing && Math.hypot(node.x - initial.x, node.y - initial.y) < 22) node.x = clamp(node.x + 46 + offset * 6, 20, 295);
        if (JSON.stringify(scene).length > MAX_SCENE_BYTES - 520) {
          scene.nodes.pop();
          break;
        }
        map.set(object, node);
      }
    }
    for (const arrow of sketch.arrows) {
      const from = arrow.fromObject === void 0 ? void 0 : map.get(sketch.objects[arrow.fromObject]);
      const to = arrow.toObject === void 0 ? void 0 : map.get(sketch.objects[arrow.toObject]);
      if (from && to && from !== to && scene.links.length < 24) scene.links.push({ kind: "tether", from: from.id, to: to.id, offset: [0, 0] });
      else if (from && !to && scene.level !== "low" && from.controls.includes("drag")) from.controls = ["steer", "pulse"];
    }
  }
  function clearHarborMarkers(scene) {
    const obstacles = scene.nodes.filter((node) => node.role === "obstacle"), boat = rootNode(scene);
    const blocked = (x, y) => obstacles.some((node) => Math.hypot(
      (x - node.x) / (node.width * 0.45 + boat.width * 0.26 + 5),
      (y - node.y) / (node.height * 0.45 + boat.height * 0.26 + 5)
    ) < 1);
    for (const marker of [boat, ...scene.nodes.filter((node) => node.role === "target")]) {
      if (!blocked(marker.x, marker.y)) continue;
      let point2;
      for (let x = 14; x <= 306; x += 6) for (let y = 16; y <= 170; y += 6) {
        const distance2 = Math.hypot(x - marker.x, y - marker.y);
        if ((!point2 || distance2 < point2.distance) && !blocked(x, y)) point2 = { x, y, distance: distance2 };
      }
      if (point2) {
        marker.x = point2.x;
        marker.y = point2.y;
      }
    }
  }
  function compose(intent) {
    const cue = intent.sketch?.annotations?.find((label) => label.object !== void 0 && /^(FLY|SWIM|FLAP|RACE|JUMP|BUILD|PLAY)$/.test(label.text))?.text;
    const text2 = (intent.idea.trim() || intent.sketch?.handwriting || cue || "").toLowerCase().slice(0, 240);
    if (isScene(intent.prior) && !/^(?:make|create|start) (?:a )?(?:new|another)|^new\b|^replace\b/.test(text2))
      return edit(intent.prior, text2, intent);
    const stripped = text2.replace(/^(?:(?:please )?(?:make|create|build|show me|draw|animate)\s+)(?:an? |the |me )?/, "");
    const explicit = interpretName(stripped.split(/\b(?:next to|beside|near|with|under|among|around|between|through|past|then)\b/)[0] ?? "");
    const objects = intent.sketch?.objects ?? [];
    const drawnConcept = (object) => captionConcept(intent.sketch, object) ?? (object.label ? interpretName(object.label) : void 0);
    const recognized = explicit && objects.find((object) => drawnConcept(object)?.shape === explicit.shape) || objects.find((object) => captionConcept(intent.sketch, object)) || explicit && objects.find((object) => object.candidates.some((candidate) => interpretName(candidate.label)?.shape === explicit.shape && candidate.p > 0.15)) || [...objects].sort((a, b) => Number(Boolean(drawnConcept(b))) - Number(Boolean(drawnConcept(a))) || b.span[0] * b.span[1] - a.span[0] * a.span[1])[0];
    const sketchName = recognized ? drawnConcept(recognized) : void 0;
    const inferred = concept(intent.legacy.subject);
    const preserved = intent.prior && !isScene(intent.prior) && !explicit ? concept(intent.prior.subject) : void 0;
    const original = explicit ?? sketchName ?? preserved ?? (recognized ? { label: "Ink creature", shape: "ink" } : inferred);
    const drawnShore = original.shape === "boat" && /\bislands?\b/.test(text2) && objects.some((object) => object !== recognized && shoreShape(object));
    const scene = buildInitial(intent, original, recognized, text2, drawnShore);
    mergeSketch(scene, intent.sketch, recognized, false, 0, drawnShore);
    if (drawnShore) clearHarborMarkers(scene);
    const actor = rootNode(scene);
    const extensions = stripped.split(/\b(?:next to|beside|with|and|near|chases|follows|carries)\b/).slice(1, 5);
    const edits = [];
    for (const [index, part] of extensions.entries()) {
      const item = interpretName(part);
      if (!item || /^island|^rock/.test(item.label) && scene.nodes.some((n) => n.label === item.label)) continue;
      const position = place(part) !== "right" ? place(part) : index % 2 === 0 ? "right" : "left";
      if (item.shape === "wing" || item.shape === "wheel") edits.push({ type: "add", label: item.label, position, attached: true });
      else if (!scene.nodes.some((node) => node.label === item.label && node.role === "actor")) {
        const added = addObject(scene, item, near(actor, position, dims[item.shape][0]), "actor", void 0, scene.level === "low" ? void 0 : item.shape === "fish" ? "swim" : item.shape === "creature" ? "flap" : "float");
        if (added && /chas|follow/.test(text2)) edits.push({ type: "connect", from: actor.id, to: added.id, kind: "follow" });
      }
    }
    if (intent.planner !== "built-in-3" && scene.level !== "low") {
      for (const block of (intent.legacy.parts ?? []).slice(0, 2)) {
        const family = Catalog.block(block)?.family;
        const item = family ? interpretName(family.replaceAll("-", " ")) : void 0;
        if (item && ["wing", "wheel", "gear", "plant"].includes(item.shape) && item.label !== actor.label && !edits.some((edit2) => edit2.type === "add" && edit2.label === item.label))
          edits.push({ type: "add", label: item.label, position: "left", attached: true });
      }
    }
    for (const [index, item] of (modelComposition(intent.concept)?.objects ?? []).entries()) {
      if (scene.nodes.some((node2) => node2.shape.kind === item.shape) || scene.level === "low") continue;
      const anchor = near(actor, item.position, dims[item.shape][0]), representation = concept(item.shape);
      const role = item.role === "target" && scene.stages.length === 0 ? "decoration" : item.role;
      const node = addObject(scene, { ...representation, shape: item.shape }, [anchor[0], clamp(anchor[1] + index % 2 * 16, 18, 167)], role, void 0, item.motion);
      if (node && item.role === "target" && scene.stages[0]?.goal === "collect" && scene.stages[0].targets.length < 8) {
        scene.stages[0].targets.push(node.id);
        scene.stages[0].amount++;
      }
    }
    const result = applyCommands(scene, edits);
    if (!isScene(result)) {
      const fallback = buildInitial({ ...intent, sketch: void 0 }, { label: "Ink study", shape: "ellipse" }, void 0, "quiet");
      if (!isScene(fallback)) throw new Error("The scene ran out of space. Try a shorter idea.");
      return fallback;
    }
    return result;
  }
  function remember(scene) {
    const recent = rotation.get(scene.subject) ?? [];
    rotation.set(scene.subject, [scene.mechanic, ...recent.filter((item) => item !== scene.mechanic)].slice(0, 2));
    if (rotation.size > 48) rotation.delete(rotation.keys().next().value ?? "");
  }

  // src/engine/simulation.ts
  var STEP = 1 / 60;
  function scenery(seed) {
    const random = rng(seed ^ 8135888);
    return Array.from({ length: 116 }, () => ({ x: random() * WIDTH, y: random() * HEIGHT, n: random(), phase: random() * Math.PI * 2 }));
  }
  function linkOrder(links) {
    const anchored = links.filter((link) => link.kind === "mount" || link.kind === "hinge" || link.kind === "follow");
    const source = new Map(anchored.map((link) => [link.to, link]));
    const result = [];
    const done = /* @__PURE__ */ new Set();
    function visit(link) {
      if (done.has(link.to)) return;
      done.add(link.to);
      const parent = source.get(link.from);
      if (parent) visit(parent);
      result.push(link);
    }
    for (const link of anchored) visit(link);
    return result;
  }
  function start(scene, reduced = false) {
    const bodies = scene.nodes.map((spec) => ({
      spec,
      x: spec.x,
      y: spec.y,
      px: spec.x,
      py: spec.y,
      vx: 0,
      vy: 0,
      shapeX: 1,
      shapeY: 1,
      angle: spec.angle * Math.PI / 180,
      scale: 1,
      phase: 0,
      active: spec.awake,
      placed: false,
      reached: false,
      grounded: false,
      hit: 0,
      pulse: 0
    }));
    const byId = new Map(bodies.map((body) => [body.spec.id, body])), actor = byId.get(scene.actor);
    const intensity = levels.indexOf(scene.level);
    return {
      recipe: scene,
      actor,
      bodies,
      byId,
      mounts: linkOrder(scene.links),
      mechanics: scene.mechanic,
      mechanic: scene.mechanic,
      intensity,
      random: rng(scene.seed ^ 43284534),
      paper: scenery(scene.seed),
      x: actor.x,
      y: actor.y,
      homeX: actor.x,
      homeY: actor.y,
      t: 0,
      timeScale: intensity === 0 ? 0.36 : 0.62 + 0.125 * intensity,
      carry: 0,
      tick: 0,
      effects: [],
      darts: [],
      pointer: void 0,
      target: void 0,
      thrust: false,
      started: false,
      stage: 0,
      stageTime: 0,
      progress: 0,
      touched: /* @__PURE__ */ new Set(),
      complete: false,
      expired: false,
      altitude: 0,
      flightSpeed: 0,
      gravityScale: 1,
      reduced,
      event: 0,
      quiet: intensity === 0
    };
  }
  function setReduced(s, value) {
    s.reduced = value;
  }
  var at = (b) => [b.x, b.y];
  var near2 = (p, b, padding = 0) => Math.abs(p[0] - b.x) <= b.spec.width * 0.5 + padding && Math.abs(p[1] - b.y) <= b.spec.height * 0.5 + padding;
  function stage(s) {
    return s.recipe.stages[s.stage];
  }
  function hitTest(s, p) {
    let best, score = Infinity;
    for (const body of s.bodies) {
      if (!body.spec.controls.length || body.placed || body.reached || !near2(p, body, 8)) continue;
      const ranking = distance(at(body), p) - body.spec.layer * 2;
      if (ranking < score) {
        best = body;
        score = ranking;
      }
    }
    return best;
  }
  function signal(s, source, active) {
    const seen = /* @__PURE__ */ new Set([source.spec.id]), queue = [source.spec.id];
    for (let i = 0; i < queue.length; i++) {
      for (const link of s.recipe.links) {
        if (link.kind !== "signal" || link.from !== queue[i] || seen.has(link.to)) continue;
        seen.add(link.to);
        queue.push(link.to);
        const body = s.byId.get(link.to);
        if (body) {
          body.active = active;
          body.pulse = 0.4;
        }
      }
    }
  }
  function feedback(s, x, y, kind = "ring") {
    if (s.reduced || s.quiet) return;
    s.effects.push({ x, y, vx: 0, vy: 0, life: kind === "wake" ? 1.6 : 0.64, kind });
    if (s.effects.length > 36) s.effects.shift();
  }
  function beep(s) {
    if (s.recipe.sound === "soft") s.event++;
  }
  function press(s, point2) {
    const p = [point2.x, point2.y];
    if (s.expired) Object.assign(s, start(s.recipe, s.reduced));
    const actor = s.actor;
    let picked = hitTest(s, p);
    if (!picked && actor.spec.controls.includes("steer")) picked = actor;
    if (!picked) return;
    const current = picked.spec.controls;
    s.pointer = { id: picked.spec.id, start: p, last: p, offset: [p[0] - picked.x, p[1] - picked.y], moved: false };
    s.started = true;
    if (current.includes("steer")) s.target = p;
    if (current.includes("thrust")) s.thrust = true;
    if (current.includes("toggle")) {
      picked.active = !picked.active;
      signal(s, picked, picked.active);
      if (picked.active) {
        s.touched.add(picked.spec.id);
        beep(s);
      }
    }
    if (current.includes("jump") && (picked.grounded || picked.y >= 137 || s.tick < 2)) {
      picked.vy = -88;
      picked.grounded = false;
    }
    if (current.includes("pulse")) {
      picked.pulse = 0.85;
      feedback(s, picked.x, picked.y);
    }
    if (current.includes("push") && !picked.grounded) {
      picked.vx += p[0] > picked.x ? -26 : 26;
      picked.vy -= 13;
    }
    if (current.includes("puff")) {
      const velocity = p[0] < picked.x ? -83 : 83;
      s.darts.push({ x: picked.x + Math.sign(velocity) * 16, y: picked.y - 3, vx: velocity, vy: -7, life: 2.7 });
      if (s.darts.length > 10) s.darts.shift();
      feedback(s, picked.x + Math.sign(velocity) * 14, picked.y - 3, "puff");
      beep(s);
    }
  }
  function move(s, point2) {
    const pointer = s.pointer;
    if (!pointer) return;
    const body = s.byId.get(pointer.id);
    if (!body) return;
    const p = [point2.x, point2.y];
    if (distance(p, pointer.start) > 3) pointer.moved = true;
    if (body.spec.controls.includes("steer")) s.target = p;
    if (body.spec.controls.includes("drag") || body.spec.controls.includes("snap")) {
      const x = clamp(p[0] - pointer.offset[0], 9, WIDTH - 9), y = clamp(p[1] - pointer.offset[1], 8, HEIGHT - 12);
      if (pointer.moved) {
        body.vx = clamp((p[0] - pointer.last[0]) * 7, -102, 102);
        body.vy = clamp((p[1] - pointer.last[1]) * 7, -108, 108);
        body.x = x;
        body.y = y;
      }
    }
    pointer.last = p;
  }
  function release(s, point2) {
    if (!s.pointer) return;
    const body = s.byId.get(s.pointer.id);
    move(s, point2);
    if (body?.spec.socket && s.pointer.moved && distance(at(body), body.spec.socket) < 27) {
      [body.x, body.y] = body.spec.socket;
      body.placed = true;
      body.vx = 0;
      body.vy = 0;
      feedback(s, body.x, body.y);
      beep(s);
    }
    if (body?.spec.controls.includes("steer") && !s.pointer.moved) s.target = [point2.x, point2.y];
    const edit2 = body && s.pointer.moved && body.spec.controls.includes("drag") && body.spec.body.type === "fixed" && s.recipe.activity === "animation" ? { id: body.spec.id, to: at(body) } : void 0;
    s.pointer = void 0;
    s.thrust = false;
    return edit2;
  }
  function cancel(s) {
    s.pointer = void 0;
    s.thrust = false;
    s.target = void 0;
  }
  function animate(s, b, d) {
    if (!b.active) return;
    b.phase += d;
    b.shapeX = 1;
    b.shapeY = 1;
    b.scale = 1;
    b.angle = b.spec.angle * Math.PI / 180;
    const strength = s.reduced ? 0.14 : s.quiet ? 0 : 1;
    if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - d * 1.6);
    for (const motion2 of b.spec.motion) {
      const phase = b.phase * motion2.rate;
      const a = motion2.amount * strength;
      switch (motion2.kind) {
        case "spin":
          b.angle += (b.spec.angle > 0 ? -1 : 1) * phase * a;
          break;
        case "swing":
          b.angle += Math.sin(phase) * a * 0.26;
          break;
        case "swim":
          b.angle += Math.sin(phase * 3) * a * 0.12;
          b.shapeY += Math.sin(phase * 4) * a * 0.046;
          break;
        case "flap":
          b.shapeY += Math.sin(phase * 3) * a * 0.13;
          break;
        case "walk":
          b.shapeY -= Math.abs(Math.sin(phase * 4)) * a * 0.07;
          break;
        case "pulse":
          b.scale += Math.sin(phase * 3) * a * 0.095;
          break;
        case "unfold":
          b.scale += Math.sin(phase * 2) * a * 0.15;
          break;
        case "tumble":
          b.angle += phase * a * 0.27;
          break;
        case "sway":
          b.angle += Math.sin(phase * 2) * a * 0.15;
          break;
        case "spring":
          b.shapeY += Math.exp(-(phase % 3)) * Math.sin(phase * 8) * a * 0.19;
          break;
        case "glint":
          b.scale += Math.sin(phase * 2) * a * 0.027;
          break;
        case "trail":
          if (s.tick % 23 === 0 && b.spec.role === "actor") feedback(s, b.x - b.spec.width * 0.38, b.y, "wake");
          break;
        default:
          break;
      }
    }
    b.scale += b.pulse * 0.071;
  }
  function pose(s, b) {
    let x = b.x, y = b.y;
    if (b.active) for (const m of b.spec.motion) {
      const a = m.amount * (s.reduced ? 0.12 : s.quiet ? 0 : 1), p = b.phase * m.rate + hash(b.spec.id) % 31 * 0.13;
      if (m.kind === "orbit" && !s.started) {
        x += Math.sin(p) * 27 * a;
        y += Math.cos(p * 1.1) * 9 * a;
      }
      if (m.kind === "float") y += Math.sin(p * 2) * 5 * a;
      if (m.kind === "sway") y += Math.sin(p) * 3 * a;
      if (m.kind === "drift" && !s.started) {
        x += Math.sin(p) * 17 * a;
        y += Math.sin(p * 1.3) * 9 * a;
      }
      if (m.kind === "rise") y -= Math.sin(p * 0.73) * 26 * a;
      if (m.kind === "walk") y -= Math.abs(Math.sin(p * 4)) * 3 * a;
    }
    return [x, y];
  }
  function sail(s, b, d) {
    const target = s.target;
    if (!target || !b.spec.controls.includes("steer")) return;
    const dx = target[0] - b.x, dy = target[1] - b.y, gap = Math.hypot(dx, dy);
    if (gap < 2) {
      s.target = void 0;
      return;
    }
    const speed = (s.recipe.mechanic === "race" ? 67 : 45) + s.intensity * 5;
    const travel = Math.min(speed * d, gap), proposed = [clamp(b.x + travel * dx / gap, 9, 311), clamp(b.y + travel * dy / gap, 12, 174)];
    if (s.recipe.camera === "overhead" && s.recipe.mechanic !== "jump") b.angle = Math.atan2(dy, dx) + Math.PI / 2;
    const block = s.bodies.find((other) => other.spec.role === "obstacle" && Math.hypot((proposed[0] - other.x) / (other.spec.width * 0.45 + b.spec.width * 0.26), (proposed[1] - other.y) / (other.spec.height * 0.45 + b.spec.height * 0.26)) < 1);
    if (block) {
      const dx2 = proposed[0] - block.x, dy2 = proposed[1] - block.y;
      const delta = Math.max(0.1, Math.hypot(dx2, dy2));
      b.x = clamp(b.x + dx2 / delta * d * 20, 9, 311);
      b.y = clamp(b.y + dy2 / delta * d * 16, 12, 174);
      if (!b.hit) {
        b.hit = 0.32;
        feedback(s, b.x, b.y);
      }
    } else {
      b.x = proposed[0];
      if (b.spec.body.type !== "dynamic") b.y = proposed[1];
      if (s.tick % 12 === 0 && s.recipe.environment === "ocean") feedback(s, b.x, b.y + 7, "wake");
    }
  }
  function launch(s, d) {
    const b = s.actor;
    const gravity2 = b.spec.body.gravity || 83;
    s.flightSpeed = clamp(s.flightSpeed + (s.thrust ? 191 - gravity2 : -gravity2 * (s.altitude > 40 ? 1.8 : 1)) * d, -249, 164);
    s.altitude = Math.max(0, s.altitude + s.flightSpeed * d);
    if (!s.altitude) s.flightSpeed = 0;
    b.y = s.homeY - Math.min(68, s.altitude * 0.54);
    b.x = s.homeX + Math.sin(s.t * 0.75) * Math.min(6, s.altitude * 0.015);
    if (s.thrust && s.tick % 5 === 0) feedback(s, b.x, b.y + b.spec.height * 0.46, "puff");
  }
  function gravity(s, b, d) {
    if (b.spec.body.type !== "dynamic" || b.placed || s.pointer?.id === b.spec.id || s.mechanic === "launch" && b === s.actor) return;
    const r = b.spec.height * 0.5, w = b.spec.width * 0.47;
    b.vy = clamp(b.vy + b.spec.body.gravity * s.gravityScale * d, -200, 200);
    b.grounded = false;
    b.x += b.vx * d;
    b.y += b.vy * d;
    let surface = 168;
    for (const c of s.bodies) {
      if (c === b || c.spec.role === "target" || c.spec.role === "decoration") continue;
      if (c.spec.role !== "platform" && c.spec.body.type !== "dynamic") continue;
      if (Math.abs(c.x - b.x) >= c.spec.width * 0.49 + w) continue;
      let top = c.y - c.spec.height * 0.5;
      if (c.spec.shape.kind === "ramp") top = c.y + c.spec.height * (0.4 - clamp((b.x - c.x) / c.spec.width + 0.5, 0, 1));
      if (b.py + r <= top + 2 && b.y + r >= top && b.vy >= 0) surface = Math.min(top, surface);
    }
    if (b.y + r >= surface && b.vy >= 0) {
      b.y = surface - r;
      const impact = b.vy;
      b.vy = impact < 9 ? 0 : -impact * b.spec.body.bounce;
      b.grounded = impact < 9;
      b.vx *= b.grounded ? 0.87 : 0.92;
      if (impact > 35) {
        b.hit = 0.22;
        feedback(s, b.x, b.y + r);
      }
      const ramp = s.bodies.find((item) => item.spec.shape.kind === "ramp" && Math.abs(item.x - b.x) < item.spec.width / 2 && surface < 168);
      if (ramp && Math.abs(b.vx) < 34) b.vx -= 11;
    }
    if (b.x < w || b.x > WIDTH - w) {
      b.x = clamp(b.x, w, WIDTH - w);
      b.vx = -b.vx * 0.4;
    }
    b.y = clamp(b.y, 8, HEIGHT - r);
  }
  function anchors(s, d) {
    for (const link of s.mounts) {
      const a = s.byId.get(link.from), b = s.byId.get(link.to);
      if (!a || !b) continue;
      const [x, y] = link.offset;
      if (link.kind === "follow") {
        const dx = a.x + x - b.x, dy = a.y + y - b.y, gap = Math.hypot(dx, dy);
        if (gap > 22) {
          b.x += dx * d * 0.86;
          b.y += dy * d * 0.86;
        }
      } else {
        const phase = link.kind === "hinge" && b.active && !s.reduced ? Math.sin(b.phase * 2.2) * 0.36 : 0;
        const angle = a.angle + phase, co = Math.cos(angle), sin = Math.sin(angle);
        const pivot = pose(s, a);
        b.x = pivot[0] + x * co - y * sin;
        b.y = pivot[1] + x * sin + y * co;
        if (link.kind === "hinge") b.angle = angle;
      }
    }
  }
  function mark(s, b) {
    if (b.reached) return;
    b.reached = true;
    s.touched.add(b.spec.id);
    feedback(s, b.x, b.y);
  }
  function goals2(s, d) {
    const objective = stage(s);
    if (!objective || !s.started || s.complete || s.expired) return;
    s.stageTime += d;
    const targets = objective.targets.flatMap((id) => s.byId.get(id) ?? []);
    const root = s.actor;
    if (objective.goal === "reach" || objective.goal === "collect" || objective.goal === "catch") {
      for (const body of targets) {
        if (!body.reached && s.mechanic !== "cannon" && Math.hypot(root.x - body.x, root.y - body.y) < Math.max(13, Math.min(26, root.spec.width * 0.29 + body.spec.width * 0.27))) mark(s, body);
        if (objective.goal === "catch" && body.grounded && !body.reached) {
          body.y = 20;
          body.px = body.x;
          body.py = 20;
          body.vy = 0;
        }
      }
      s.progress = targets.filter((body) => body.reached).length;
    } else if (objective.goal === "altitude") s.progress = Math.max(s.progress, Math.floor(s.altitude));
    else if (objective.goal === "fit" || objective.goal === "match") s.progress = targets.filter((body) => body.placed).length;
    else if (objective.goal === "activate") s.progress = targets.filter((body) => s.touched.has(body.spec.id)).length;
    else if (objective.goal === "balance") s.progress = Math.abs(root.vy) < 14 ? s.progress + d : 0;
    else if (objective.goal === "stack") s.progress = targets.filter((body) => body.grounded && body.y + body.spec.height * 0.5 < 148).length;
    if (s.progress >= objective.amount) {
      s.stage++;
      s.stageTime = 0;
      s.progress = 0;
      if (s.stage >= s.recipe.stages.length) {
        s.complete = true;
        beep(s);
      }
    } else if (objective.seconds && s.stageTime > objective.seconds) s.expired = true;
  }
  function tick(s) {
    const d = STEP * s.timeScale;
    s.t += d;
    s.tick++;
    for (const b of s.bodies) {
      b.px = b.x;
      b.py = b.y;
      if (b.hit > 0) b.hit = Math.max(0, b.hit - d);
      animate(s, b, d);
    }
    sail(s, s.actor, d);
    if (s.mechanic === "launch" && s.started) launch(s, d);
    for (const b of s.bodies) gravity(s, b, d);
    anchors(s, d);
    for (const dart of s.darts) {
      dart.x += dart.vx * d;
      dart.y += dart.vy * d;
      dart.vy += 7 * d;
      dart.life -= d;
      const victim = s.bodies.find((body) => body.spec.role === "target" && !body.reached && near2([dart.x, dart.y], body, 4));
      if (victim) {
        mark(s, victim);
        dart.life = 0;
      }
    }
    s.darts = s.darts.filter((item) => item.life > 0 && item.x > 0 && item.x < WIDTH);
    for (const effect of s.effects) {
      effect.x += effect.vx * d;
      effect.y += effect.vy * d;
      effect.life -= d;
    }
    s.effects = s.effects.filter((effect) => effect.life > 0);
    goals2(s, d);
    s.x = s.actor.x;
    s.y = s.actor.y;
  }
  function step(s, seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    s.carry += Math.min(seconds, 0.1);
    for (let i = 0; i < 7 && s.carry + 1e-10 >= STEP; i++) {
      tick(s);
      s.carry = Math.max(0, s.carry - STEP);
    }
  }
  function hint(s) {
    if (s.expired) return "Tap to try the course again";
    if (s.complete) return s.recipe.mechanic === "launch" ? "Orbit reached" : "Complete";
    const feedback2 = {
      launch: "Hold the rocket to fly",
      steer: "Drag to steer around the islands",
      dodge: "Steer around the obstacles",
      sail: "Drag to sail",
      collect: "Move through the marked objects",
      swim: "Drag to guide the fish",
      machine: s.actor.active ? "Tap to stop the machine" : "Tap the machine to start it",
      assemble: "Fit the pieces into the outlines",
      build: "Drag a room to an open foundation",
      match: "Match each piece to an outline",
      sandbox: "Drag and release any piece",
      jump: "Tap to jump, drag to move",
      cannon: "Tap the ship to fire at the rings",
      race: "Steer through the markers",
      catch: "Move under the falling stars",
      stack: "Drag the pieces onto the stack",
      balance: "Keep the pieces steady",
      guide: "Guide it through the markers",
      explore: "Move through the scene to find the markers"
    };
    return feedback2[s.mechanic] ?? "";
  }
  function statusLabel(s) {
    if (s.mechanic === "launch" && s.altitude >= 12) return Math.round(s.altitude) + " m";
    const current = stage(s);
    if (!current || !s.started || current.goal === "balance") return "";
    return Math.floor(s.progress) + " of " + current.amount + (current.seconds ? " · " + Math.max(0, Math.ceil(current.seconds - s.stageTime)) + " s" : "");
  }

  // src/engine/geometry.ts
  var palette = { paper: "#fff", light: "#e4e4e2", gray: "#a1a29f", dark: "#585956", ink: "#222321" };
  var dot = (c, x, y, color, size = 1) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), size, size);
  };
  function line(c, start2, end, color, size = 1) {
    c.fillStyle = color;
    let x = Math.round(start2[0]), y = Math.round(start2[1]);
    const ex = Math.round(end[0]), ey = Math.round(end[1]);
    const dx = Math.abs(ex - x), dy = -Math.abs(ey - y), sx = x < ex ? 1 : -1, sy = y < ey ? 1 : -1;
    let error = dx + dy;
    while (true) {
      c.fillRect(x, y, size, size);
      if (x === ex && y === ey) break;
      const change = 2 * error;
      if (change >= dy) {
        error += dy;
        x += sx;
      }
      if (change <= dx) {
        error += dx;
        y += sy;
      }
    }
  }
  function stroke(c, points, color, size = 1, closed2 = false) {
    for (let i = 1; i < points.length; i++) line(c, points[i - 1], points[i], color, size);
    if (closed2 && points.length > 2) line(c, points.at(-1), points[0], color, size);
  }
  function polygon(c, points, fill, edge) {
    if (points.length < 3) return;
    const minY = Math.ceil(Math.min(...points.map((p) => p[1]))), maxY = Math.floor(Math.max(...points.map((p) => p[1])));
    c.fillStyle = fill;
    for (let y = minY; y <= maxY; y++) {
      const hits = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        if (a[1] <= y && b[1] > y || b[1] <= y && a[1] > y) hits.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
      }
      hits.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        const x = Math.ceil(hits[i]);
        c.fillRect(x, y, Math.max(1, Math.floor(hits[i + 1]) - x + 1), 1);
      }
    }
    if (edge) stroke(c, points, edge, 1, true);
  }
  function oval(x, y, w, h, segments = 28) {
    return Array.from({ length: segments }, (_, i) => {
      const angle = i / segments * Math.PI * 2;
      return [x + Math.cos(angle) * w, y + Math.sin(angle) * h];
    });
  }
  var arch = (x, y, w, h) => {
    const top = Array.from({ length: 9 }, (_, i) => [x + Math.cos(Math.PI + i * Math.PI / 8) * w, y + Math.sin(Math.PI + i * Math.PI / 8) * h]);
    return [...top, [x + w, y + h], [x - w, y + h]];
  };
  function regPoly(r, count, phase = 0, x = 0, y = 0) {
    return Array.from({ length: count }, (_, i) => [x + r * Math.cos(i / count * Math.PI * 2 + phase), y + r * Math.sin(i / count * Math.PI * 2 + phase)]);
  }
  function smooth(points, close) {
    if (points.length < 3) return points;
    const next = [];
    if (!close) next.push(points[0]);
    for (let i = 0; i < points.length - Number(!close); i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      next.push([a[0] * 0.77 + b[0] * 0.23, a[1] * 0.77 + b[1] * 0.23], [a[0] * 0.23 + b[0] * 0.77, a[1] * 0.23 + b[1] * 0.77]);
    }
    if (!close) next.push(points.at(-1));
    return next;
  }
  function drawBody(c, s, b, center2, ghost = false) {
    const spec = b.spec, w = spec.width * 0.01 * b.scale * b.shapeX, h = spec.height * 0.01 * b.scale * b.shapeY;
    const sin = Math.sin(b.angle), co = Math.cos(b.angle);
    const a = spec.shape.detail, seed = a * 2654435761 >>> 0;
    const [mx, my] = center2;
    const temper = ghost ? palette.light : palette[spec.ink], edge = ghost ? "#bebfbb" : spec.ink === "ink" ? palette.ink : spec.ink === "light" ? palette.gray : palette.dark;
    const shadow = ghost ? palette.paper : palette.light;
    const f = (p) => [mx + p[0] * w * co - p[1] * h * sin, my + p[0] * w * sin + p[1] * h * co];
    const shape = (points, fill = temper, outline = edge) => polygon(c, points.map(f), fill, outline);
    const trace = (points, color = edge, weight = 1) => stroke(c, points.map(f), color, weight);
    const ellipse = (x, y, rx, ry, fill = temper, outline = edge) => shape(oval(x, y, rx, ry), fill, outline);
    const box = (x, y, width2, height2, fill = temper, outline = edge) => shape([[x, y], [x + width2, y], [x + width2, y + height2], [x, y + height2]], fill, outline);
    const pin = (x, y, color = palette.paper, size = 1) => {
      const [ax, ay] = f([x, y]);
      dot(c, ax, ay, color, size);
    };
    const contours = spec.shape.contours;
    if (contours?.length && (s.recipe.source.vision?.endsWith("+ink-2") || spec.id.startsWith("drawn-"))) {
      const living = spec.motion.some((m) => m.kind === "swim" || m.kind === "flap") && b.active && !s.quiet;
      const wave = living ? Math.sin(b.phase * 8) * (s.reduced ? 1.4 : 9) : 0;
      const paths = contours.map((points) => {
        const closed2 = points.length >= 4 && Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < 0.32;
        const area = Math.abs(points.reduce((sum, [x, y], i) => {
          const [u, v] = points[(i + 1) % points.length];
          return sum + x * v - y * u;
        }, 0));
        const pixels = points.map(([x, y]) => [x * 48, y * 48 + Math.max(0, Math.abs(x) - 0.46) * wave]);
        return { points: pixels, closed: closed2, area };
      }).sort((a2, b2) => Number(b2.closed) - Number(a2.closed) || b2.area - a2.area);
      for (const [index, path] of paths.entries()) {
        if (path.closed) shape(path.points, index === 0 && spec.shape.kind !== "island" ? palette.paper : shadow);
        else trace(path.points, edge, index === 0 ? 2 : 1);
      }
      if (spec.shape.kind === "rocket" && s.actor === b && s.thrust) {
        const y = Math.min(48, Math.max(...paths[0].points.map((p) => p[1])));
        const flame = 12 + Math.sin(s.t * 24) * 3;
        shape([[-9, y], [-5, y + flame * 0.6], [0, y + flame], [6, y + flame * 0.45], [9, y]], shadow);
      }
      return;
    }
    switch (spec.shape.kind) {
      case "rocket": {
        const fragment = spec.shape.fragment;
        if (fragment === "nose") {
          shape([[-45, 48], [-40, 9], [-24, -24], [0, -49], [26, -25], [43, 9], [45, 48]], temper);
          trace([[-35, 33], [34, 33]], shadow);
          break;
        }
        if (fragment === "cabin") {
          box(-43, -47, 86, 92, palette.paper);
          box(31, -46, 11, 91, shadow, "");
          ellipse(0, -9, 21, 18, edge);
          ellipse(-2, -11, 10, 8, palette.gray);
          pin(-8, -14, palette.paper, 2);
          break;
        }
        if (fragment === "fins") {
          shape([[-48, 46], [-39, 4], [-24, -26], [-24, -47], [24, -47], [24, -26], [39, 4], [48, 44], [23, 34], [0, 40], [-23, 34]], temper);
          box(-24, -46, 48, 80, palette.paper);
          trace([[-28, 19], [28, 19]], palette.gray);
          break;
        }
        if (fragment === "motor") {
          shape([[-33, -45], [33, -45], [48, 45], [-48, 45]], temper);
          trace([[-37, 21], [37, 21]], shadow);
          break;
        }
        const nose = clamp(a % 13 - 2, 2, 9), fins = a >= 2 && a <= 5 ? a : 2;
        const highest = spec.shape.contours?.flat().reduce((point2, current) => !point2 || current[1] < point2[1] ? current : point2, void 0);
        const tip = clamp((highest?.[0] ?? (a % 9 - 4) * 0.02) * 27, -18, 18);
        const hull = [[-23, 30], [-25, -11], [-21, -27], [-11 + tip * 0.48, -42], [tip, -50], [11 + tip * 0.48, -42], [21, -27], [25, -11], [23, 30], [14, 35], [-14, 35]];
        for (const sign of [-1, 1]) shape([[sign * 18, 8], [sign * 40, 21], [sign * (45 + nose * 0.35), 40], [sign * 20, 34]], temper);
        shape(hull, palette.paper);
        shape([[tip, -49], [11 + tip * 0.48, -42], [21, -27], [25, -11], [23, 30], [13, 34], [14, -14], [8, -36]], shadow, "");
        shape([[-23, -15], [-19, -30], [-11 + tip * 0.48, -42], [tip, -50], [11 + tip * 0.48, -42], [19, -30], [23, -15]], temper);
        trace([[-23, -11], [24, -11]]);
        shape([[-12, 35], [12, 35], [18, 45], [-18, 45]], temper);
        if (fins >= 3) shape([[0, 11], [-7, 35], [0, 42], [7, 35]], shadow);
        if (fins >= 4) for (const sign of [-1, 1]) trace([[sign * 28, 24], [sign * 39, 37]], shadow, 2);
        ellipse(0, 0, 11, 8, edge);
        ellipse(-1, -1, 6, 4, ghost ? palette.paper : palette.gray);
        pin(-3, -2, palette.paper, 2);
        trace([[-21, 21], [20, 21]], palette.gray);
        for (const side of [-1, 1]) pin(17 * side, 26, edge);
        if (s.thrust && s.actor === b) {
          const tail = 46 + 8 + Math.sin(s.t * 24) * 3;
          shape([[-12, 44], [-9, 53], [0, tail + 12], [8, 53], [12, 44]], palette.light, edge);
          trace([[-4, 46], [0, tail], [5, 46]], palette.gray);
        }
        break;
      }
      case "boat":
        if (s.recipe.camera === "overhead") {
          shape([[0, -50], [-20, -30], [-31, 18], [-24, 42], [0, 49], [24, 42], [31, 18], [20, -30]], palette.paper);
          shape([[0, -40], [-12, -21], [-18, 20], [-13, 33], [0, 39], [13, 33], [18, 20], [12, -21]], shadow);
          trace([[0, -40], [0, 31]], edge);
          trace([[-20, 12], [20, 12]], edge);
          pin(-6, 33, edge);
          pin(6, 33, edge);
          break;
        }
        shape([[-49, 22], [43, 21], [31, 41], [-30, 43], [-41, 36]], temper);
        shape([[-42, 31], [36, 30], [32, 35], [-37, 36]], palette.gray, "");
        trace([[-7, 22], [-7, -46]], edge, 2);
        shape([[-8, -41], [-8, 17], [-43, 18], [-26, -10]], palette.paper);
        shape([[-4, -31], [13, -24], [30, 13], [-4, 16]], shadow);
        trace([[-28, 8], [-10, 5]], palette.gray);
        shape([[-7, -46], [14, -45], [9, -36], [-7, -38]], temper);
        if (/pirate/.test(spec.label)) {
          for (let i = -2; i <= 2; i++) pin(i * 12 + 4, 27, palette.paper, 2);
        } else trace([[16, 15], [34, 21]], edge);
        break;
      case "fish": {
        const tail = Math.sin(b.phase * 8) * 12 * (s.reduced ? 0.13 : s.quiet ? 0 : 1);
        const depth = 26 + a % 11;
        shape([[-25, 0], [-49, -27 + tail], [-44, 0], [-51, 28 + tail], [-20, 7]], shadow);
        shape([[-40, -5], [-26, -18], [-8, -depth], [17, -depth], [37, -19], [48, 0], [41, 17], [21, depth + 1], [-8, depth - 1], [-26, 20]], palette.paper);
        shape([[-23, 19], [-9, 25], [15, 23], [38, 11], [41, 18], [20, 32], [-9, 30]], shadow, "");
        shape([[-17, -23], [-7, -43], [11, -47], [16, -32]], shadow);
        shape([[3, 11], [-5, 26], [18, 17], [19, 9]], shadow);
        trace([[25, -16], [20, -4], [22, 10]], edge);
        ellipse(32, -7, 5, 5, temper);
        pin(30, -9, palette.paper);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
          const x = -14 + i * 7, y = -8 + j * 11;
          trace([[x, y - 3], [x + 3, y], [x, y + 3]], palette.gray);
        }
        break;
      }
      case "house":
      case "room": {
        const room = spec.shape.kind === "room";
        const ridge = room ? 27 : 41, roof = room ? -31 : -47;
        box(-43, -7, 86, 53, palette.paper);
        const pitch = a % 12 - 6;
        shape([[-50, -7], [-ridge, -22], [room ? 0 : pitch, roof], [ridge, -22], [50, -7], [42, -4], [-43, -4]], temper);
        trace([[-45, -6], [room ? 0 : pitch, roof + 5], [43, -6]], palette.gray);
        for (let i = 0; i < 3; i++) {
          const y = -10 - i * 7, inset = 9 + i * 8;
          trace([[-40 + inset, y], [40 - inset, y]], palette.gray);
        }
        if (!room) box(24, -40, 9, 19, shadow);
        shape(arch(0, 22, 10, 22), shadow);
        pin(4, 33, edge);
        const windows = room ? [-26, 26] : [-27, 27];
        for (const x of windows) {
          box(x - 8, 5, 16, 16, shadow);
          trace([[x, 5], [x, 22]], edge);
          trace([[x - 8, 13], [x + 8, 13]], edge);
        }
        trace([[-50, 46], [50, 46]], edge);
        break;
      }
      case "machine":
        shape([[-48, -41], [43, -41], [49, -31], [49, 38], [39, 44], [-41, 44], [-49, 37], [-49, -32]], shadow);
        box(-43, -35, 85, 58, palette.paper);
        box(-40, 26, 80, 13, temper);
        trace([[-40, 31], [40, 31]], palette.gray);
        for (const x of [-43, 43]) for (const y of [-34, 33]) pin(x, y, edge, 2);
        ellipse(28, 31, 6, 4, b.active ? palette.paper : palette.gray);
        trace([[-25, 44], [-28, 49], [-38, 49]], edge, 2);
        trace([[25, 44], [28, 49], [38, 49]], edge, 2);
        break;
      case "gear":
      case "wheel": {
        const gear = spec.shape.kind === "gear", teeth = gear ? 9 + a % 5 : 12;
        const radius = Array.from({ length: teeth * 4 }, (_, i) => i % 4 === 1 || i % 4 === 2 ? 48 : 37);
        const outline = regPoly(1, radius.length).map((point2, i) => [point2[0] * radius[i], point2[1] * radius[i]]);
        shape(outline, temper);
        ellipse(0, 0, 29, 29, palette.paper);
        for (let i = 0; i < 5; i++) {
          const deg = i * Math.PI * 2 / 5, x = Math.cos(deg), y = Math.sin(deg);
          trace([[x * 9, y * 9], [x * 28, y * 28]], edge, 2);
        }
        ellipse(0, 0, 11, 11, shadow);
        break;
      }
      case "car":
        if (s.recipe.camera === "overhead") {
          shape([[-27, -46], [26, -46], [36, -32], [34, 41], [-34, 41], [-36, -31]], palette.paper);
          box(-24, -31, 48, 19, shadow);
          box(-23, 14, 46, 13, shadow);
          for (const x of [-44, 34]) for (const y of [-34, 25]) box(x, y, 10, 15, temper);
        } else {
          shape([[-50, 5], [-31, -7], [-17, -28], [15, -29], [31, -10], [47, -5], [49, 21], [-46, 21]], shadow);
          shape([[-24, -9], [-13, -22], [13, -22], [23, -9]], palette.paper);
          for (const x of [-30, 29]) {
            ellipse(x, 22, 14, 18, temper);
            ellipse(x, 22, 6, 7, palette.gray);
          }
        }
        break;
      case "island":
      case "rock": {
        const island = spec.shape.kind === "island", random = rng(seed);
        const coast = regPoly(island ? 45 : 42, 18).map(([x, y]) => [x * (0.8 + random() * 0.27), y * (0.75 + random() * 0.31)]);
        shape(coast, island ? palette.light : palette.gray);
        const inner = coast.map(([x, y]) => [x * 0.8, y * 0.79]);
        if (island) {
          shape(inner, palette.paper, palette.gray);
          for (let i = 0; i < 20; i++) {
            const x = random() * 58 - 29, y = random() * 48 - 24;
            pin(x, y, i % 4 === 0 ? palette.dark : palette.gray);
          }
          for (const [x, y] of [[-20, -3], [0, 10], [16, -14]]) {
            trace([[x - 8, y + 7], [x, y - 9], [x + 6, y + 7], [x - 8, y + 7]], edge);
            trace([[x, y + 3], [x, y + 11]], palette.gray);
          }
        } else {
          trace([[-34, 6], [-14, -22], [5, -29], [27, -17], [34, 3]], shadow);
          trace([[-27, 19], [-5, 13], [8, 23], [23, 16]], edge);
        }
        break;
      }
      case "wing": {
        const sweep = Math.sin(b.phase * 7) * 10 * (s.reduced ? 0.12 : 1);
        shape([[45, -5], [24, -24], [-19, -38 + sweep], [-47, -32 + sweep], [-31, -15], [-43, -12], [-21, 1], [-34, 8], [-5, 25], [37, 18]], palette.paper);
        for (let i = 0; i < 3; i++) trace([[22, 8], [-8 - i * 7, -5 + i * 12]], palette.gray);
        break;
      }
      case "star": {
        const corners = regPoly(1, 10, -Math.PI / 2).map((point2, i) => [point2[0] * (i % 2 ? 19 : 46), point2[1] * (i % 2 ? 19 : 46)]);
        shape(corners, b.reached ? palette.light : palette.paper);
        pin(0, 0, edge);
        break;
      }
      case "flag":
        trace([[0, 46], [0, -45]], edge, 2);
        shape([[0, -45], [44, -34], [0, -11]], b.reached ? palette.light : temper);
        trace([[-18, 46], [19, 46]], palette.gray);
        break;
      case "ball":
      case "ellipse":
        ellipse(0, 0, 45, 45, palette.paper);
        trace([[-37, 16], [-26, 29], [-1, 38], [20, 31], [35, 16]], palette.gray);
        ellipse(-14, -20, 9, 6, shadow, "");
        break;
      case "ring":
        if (b.reached) {
          trace([[-29, 1], [-8, 22], [31, -20]], palette.gray);
          break;
        }
        stroke(c, oval(0, 0, 43, 43).map(f), edge, 1, true);
        stroke(c, oval(0, 0, 30, 30).map(f), palette.gray, 1, true);
        pin(0, 0, palette.gray);
        break;
      case "block":
        box(-46, -42, 92, 84, shadow);
        shape([[-46, -42], [-30, -26], [34, -26], [46, -42]], palette.paper);
        trace([[34, -26], [34, 42]], palette.gray);
        break;
      case "ramp":
        shape([[-48, 43], [47, -47], [47, 43]], shadow);
        trace([[-27, 34], [33, -21], [33, 34], [-27, 34]], palette.gray);
        break;
      case "plant": {
        const wave = Math.sin(b.phase * 2) * 9 * (s.reduced ? 0.1 : 1);
        trace([[0, 45], [-6, 15], [7, -14], [wave, -47]], edge, 1);
        for (let i = 0; i < 4; i++) {
          const y = 28 - i * 18, sign = i % 2 ? 1 : -1, offset = sign * (25 - i * 2) + wave * (i / 4);
          shape([[0, y], [offset * 0.45, y - 14], [offset, y - 20], [offset * 0.65, y - 4], [0, y]], shadow);
        }
        break;
      }
      case "ink":
      case "creature": {
        const wingRate = b.active && spec.motion.some((m) => m.kind === "flap") ? Math.sin(b.phase * 8) * 11 * (s.reduced ? 0.13 : 1) : 0;
        const points = spec.shape.contours;
        if (spec.shape.kind === "creature" || spec.motion.some((m) => m.kind === "flap")) {
          for (const sign of [-1, 1]) shape([[0, -8], [sign * 20, -29], [sign * 43, -36 + wingRate], [sign * 49, -15 + wingRate], [sign * 25, 17], [0, 13]], shadow);
        }
        if (points?.length) for (const [i, contour] of points.entries()) {
          const scaled = contour.map(([x, y]) => [x * 44, y * 45]);
          const first = scaled[0], end = scaled.at(-1);
          const closed2 = Boolean(first && end && Math.hypot(first[0] - end[0], first[1] - end[1]) < 22);
          const curved = smooth(scaled, closed2);
          if (closed2 && curved.length >= 4) shape(curved, i % 2 ? shadow : palette.paper);
          else trace(curved, edge, i === 0 ? 2 : 1);
        }
        else {
          const crest = a % 3;
          const contour = [[-35, -12], [-28, -27], [-17, -21], [-8, -30], [0, crest === 1 ? -49 : -40], [15, -21], [29, -28], [37, -11], [35, 20], [16, 39], [-14, 37], [-34, 21]];
          shape(smooth(contour, true), palette.paper);
          if (crest === 2) {
            trace([[-25, -28], [-32, -46], [-39, -49]], edge, 2);
            trace([[25, -28], [32, -46], [40, -46]], edge, 2);
          }
          if (crest !== 1) trace([[30, 27], [44, 36], [53, 25], [49, 18]], edge, 2);
          for (let i = 0; i < 3 + crest; i++) pin(-15 + i * 8, 22 + i % 2 * 4, palette.gray);
          trace([[-27, 26], [-24, 41], [-34, 45]], edge, 2);
          trace([[26, 26], [24, 42], [33, 46]], edge, 2);
        }
        const blink = Math.sin(b.phase * 0.73) > 0.989;
        for (const x of [-13, 13]) {
          if (blink) trace([[x - 6, -5], [x + 6, -5]], edge);
          else {
            ellipse(x, -5, 7, 9, temper);
            pin(x - 3, -9, palette.paper, 2);
          }
        }
        trace([[-6, 10], [0, 13], [6, 10]], edge);
        break;
      }
      case "catalog":
        if (spec.shape.block !== void 0) Catalog.draw(c, spec.shape.block, mx, my, Math.min(102, Math.max(spec.width, spec.height) * b.scale));
        break;
    }
  }

  // src/engine/render.ts
  var PAPER = palette.paper;
  var LIGHT = palette.light;
  var GRAY = palette.gray;
  var DARK = palette.dark;
  var INK = palette.ink;
  var wrap = (x, n) => (x % n + n) % n;
  function horizon(c, s, base, height2, tone, phase) {
    const points = [[0, HEIGHT]];
    const seed = s.recipe.seed % 419 * 0.017 + phase;
    for (let x = 0; x <= WIDTH; x += 4) {
      const ridge = height2 * (Math.abs(Math.sin(x * 0.013 + seed)) * 0.52 + Math.abs(Math.sin(x * 0.039 - seed)) * 0.27 + Math.abs(Math.sin(x * 0.092 + seed)) * 0.21);
      points.push([x, base - ridge]);
    }
    points.push([WIDTH, HEIGHT]);
    polygon(c, points, tone);
  }
  function clouds(c, s, limit = 70, offset = 0) {
    for (const mark2 of s.paper.slice(0, 6)) {
      const scale = 0.7 + mark2.n, y = 20 + mark2.y / HEIGHT * limit + offset, x = wrap(mark2.x + (s.reduced ? 0 : s.t * (1.4 + mark2.n)), WIDTH + 44) - 22;
      const cloud = [[-12, 2], [-6, 2], [-4, -2], [0, -2], [3, -5], [8, -4], [9, -1], [14, 0], [18, 2]];
      stroke(c, cloud.map(([a, b]) => [x + a * scale, y + b * scale]), LIGHT);
      line(c, [x - 10 * scale, y + 5], [x + 13 * scale, y + 5], "#ededeb");
    }
  }
  function rings(c, x, y, rx, ry, color) {
    stroke(c, oval(x, y, rx, ry, 32), color, 1, true);
  }
  function launchBackdrop(c, s) {
    const distance2 = s.altitude;
    if (distance2 > 42) {
      const starShift = distance2 * 0.099;
      for (const mark2 of s.paper.slice(5, 85)) {
        const x = mark2.x, y = wrap(mark2.y + starShift, HEIGHT);
        if (y > distance2 * 0.55 - 10) continue;
        dot(c, x, y, mark2.n > 0.88 ? GRAY : LIGHT);
        if (mark2.n > 0.93) {
          line(c, [x - 2, y], [x + 2, y], GRAY);
          line(c, [x, y - 2], [x, y + 2], GRAY);
        }
      }
      const planet = 92 + (s.recipe.seed >>> 8) % 105;
      if (distance2 > 115) {
        const h = 45 + wrap(distance2 * 0.085, 89), r = 18 + s.recipe.seed % 10;
        polygon(c, oval(planet, h, r, r, 38), LIGHT, GRAY);
        stroke(c, oval(planet, h + 3, r + 14, 7, 32).map(([x, y]) => [x, y + (x - planet) * -0.17]), GRAY, 1, true);
        line(c, [planet - r * 0.65, h - 3], [planet + r * 0.55, h - 8], PAPER);
      }
      if (distance2 > 350) rings(c, 256, 45 + wrap(distance2 * 0.14, 96), 18, 18, LIGHT);
    }
    if (distance2 < 187) {
      const shift = distance2 * 0.43;
      clouds(c, s, 36, shift * 0.45);
      horizon(c, s, 133 + shift, 25, "#f2f2f0", 0.2);
      horizon(c, s, 159 + shift, 18, "#e9e9e6", 2.3);
      const floor = 160 + shift;
      if (floor < HEIGHT) {
        line(c, [0, floor], [WIDTH, floor], GRAY);
        for (const mark2 of s.paper.slice(5, 51)) dot(c, mark2.x, floor + 4 + mark2.y * 0.15, mark2.n > 0.5 ? LIGHT : "#f2f2f1");
        const tower = s.homeX - 42;
        line(c, [tower, floor - 62], [tower, floor], GRAY);
        line(c, [tower + 6, floor - 59], [tower + 6, floor], GRAY);
        line(c, [tower, floor - 62], [tower + 22, floor - 62], GRAY);
        for (let y = floor - 58; y < floor - 3; y += 6) line(c, [tower, y], [tower + 6, y + 6], LIGHT);
      }
    }
  }
  function sea(c, s) {
    const overhead = s.recipe.camera === "overhead";
    const baseline = overhead ? 0 : 84 + s.recipe.seed % 14;
    if (!overhead) {
      clouds(c, s, 42);
      horizon(c, s, baseline + 3, 13, "#f0f0ee", 0.23);
      const moonX = 64 + s.recipe.seed % 169;
      rings(c, moonX, 31, 13, 13, LIGHT);
      line(c, [0, baseline], [WIDTH, baseline], GRAY);
      c.fillStyle = "#fafaf9";
      c.fillRect(0, baseline + 1, WIDTH, HEIGHT - baseline - 1);
      polygon(c, [[235, baseline], [248, baseline - 7], [255, baseline - 16], [266, baseline - 5], [292, baseline], [314, baseline + 4], [239, baseline + 4]], LIGHT, GRAY);
      line(c, [271, baseline - 14], [271, baseline - 3], GRAY);
      dot(c, 271, baseline - 15, DARK, 2);
    } else {
      c.fillStyle = "#fafaf9";
      c.fillRect(0, 0, WIDTH, HEIGHT);
    }
    for (const mark2 of s.paper.slice(0, 92)) {
      const y = baseline + 4 + mark2.y / HEIGHT * (HEIGHT - baseline - 8);
      const x = wrap(mark2.x + Math.sin(mark2.phase + (s.reduced ? 0 : s.t * 1.3)) * 5, WIDTH);
      const size = 2 + mark2.n * (4 + (y - baseline) / (overhead ? 28 : 17));
      line(c, [x - size / 2, y], [x + size / 2, y], mark2.n > 0.76 ? "#d0d0cd" : "#e9e9e6");
    }
  }
  function reef(c, s) {
    c.fillStyle = "#fbfbfa";
    c.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 7; i++) {
      const x = i * 53 - 18 + (s.recipe.seed >>> 9) % 34;
      const beam = [[x, 0], [x + 13, 0], [x + 55, 114], [x + 41, 98]];
      polygon(c, beam, i % 2 === 0 ? "#f3f3f0" : "#f6f6f4");
    }
    line(c, [0, 15], [WIDTH, 15], LIGHT);
    horizon(c, s, 196, 27, "#ededeb", 4);
    horizon(c, s, 204, 20, "#dfdfdc", 2);
    for (const mark2 of s.paper.slice(0, 53)) {
      if (mark2.n > 0.77) {
        const y = 17 + wrap(mark2.y - (s.reduced ? 0 : s.t * (2 + mark2.n * 6)), 142);
        rings(c, mark2.x, y, 1.5 + mark2.n * 2.2, 1.5 + mark2.n * 2.2, mark2.n > 0.94 ? GRAY : LIGHT);
        dot(c, mark2.x - 1, y - 2, PAPER);
      } else if (mark2.y > 148) dot(c, mark2.x, mark2.y, GRAY);
    }
    for (let x = 9; x < WIDTH; x += 25) {
      const h = 8 + x % 19, start2 = 181 + x * 3 % 6;
      stroke(c, [[x, start2], [x - 3, start2 - h * 0.53], [x + 2, start2 - h]], x % 3 ? GRAY : LIGHT);
      stroke(c, [[x, start2 - 6], [x + 4, start2 - 10], [x + 8, start2 - 11]], LIGHT);
    }
  }
  function workshop(c, s) {
    for (let y = 6; y < HEIGHT; y += 9) for (let x = 6; x < WIDTH; x += 9) dot(c, x, y, "#ededeb");
    if (s.mechanic === "assemble" || s.mechanic === "match") {
      for (const y of [39, 115]) {
        line(c, [21, y], [119, y], LIGHT);
        line(c, [21, y + 62], [119, y + 62], LIGHT);
      }
      line(c, [141, 26], [141, 163], LIGHT);
      return;
    }
    const floor = 165;
    line(c, [19, floor], [301, floor], GRAY);
    line(c, [19, floor + 7], [301, floor + 7], LIGHT);
    for (let x = 24; x < 311; x += 15) line(c, [x, floor + 2], [x - 5, floor + 6], LIGHT);
    if (s.mechanic === "machine") {
      const a = s.actor, x = a.x, y = a.y;
      line(c, [x - 36, y + 32], [x - 36, 165], GRAY);
      line(c, [x + 36, y + 32], [x + 36, 165], GRAY);
      for (let i = 0; i < 6; i++) {
        const dy = 58 + i * 14;
        line(c, [25, dy], [51, dy], LIGHT);
        dot(c, 36 + i % 2 * 4, dy, GRAY);
      }
      for (let i = 0; i < 3; i++) rings(c, 269, 78 + i * 18, 6 + i * 2, 5 + i * 2, LIGHT);
    }
  }
  function sideLandscape(c, s) {
    const env = s.recipe.environment, ground = env === "forest" ? 146 : 157;
    clouds(c, s);
    horizon(c, s, 146, 28, "#f2f2ef", 1.2);
    horizon(c, s, 166, 19, "#e9e9e6", 2.1);
    if (env === "road") {
      polygon(c, [[0, 142], [320, 124], [320, 168], [0, 184]], LIGHT);
      for (let x = 0; x < 320; x += 20) line(c, [x, 166 - x * 0.052], [x + 10, 165 - x * 0.052], PAPER);
    } else if (env === "forest" || env === "garden" || env === "mountains") {
      for (const mark2 of s.paper.slice(0, 25)) {
        if (env === "forest" || env === "garden" && mark2.n > 0.7) {
          const y = ground + mark2.y * 0.078, x = mark2.x, h = 12 + mark2.n * 22;
          polygon(c, [[x - 5, y], [x, y - h], [x + 5, y], [x + 2, y], [x + 1, y + 4], [x - 1, y + 4], [x - 2, y]], mark2.n > 0.8 ? GRAY : LIGHT);
        }
        if (mark2.n > 0.3) line(c, [mark2.x, ground + mark2.y * 0.18], [mark2.x + 2, ground + mark2.y * 0.18 - 2], mark2.n > 0.75 ? GRAY : LIGHT);
      }
      line(c, [17, ground + 8], [304, ground + 8], LIGHT);
    } else if (env === "room") {
      line(c, [0, 146], [320, 146], GRAY);
      for (let x2 = -15; x2 < 320; x2 += 34) line(c, [x2, 192], [x2 + 20, 146], LIGHT);
      const w = 55, x = s.recipe.seed % 2 === 0 ? 28 : 237;
      stroke(c, [[x, 52], [x + w, 52], [x + w, 102], [x, 102]], LIGHT, 1, true);
      line(c, [x + w / 2, 52], [x + w / 2, 102], LIGHT);
      line(c, [x, 77], [x + w, 77], LIGHT);
    }
  }
  function backdrop(c, s) {
    c.fillStyle = PAPER;
    c.fillRect(0, 0, WIDTH, HEIGHT);
    if (s.mechanic === "launch") {
      launchBackdrop(c, s);
      return;
    }
    switch (s.recipe.environment) {
      case "ocean":
        sea(c, s);
        break;
      case "underwater":
        reef(c, s);
        break;
      case "workshop":
        workshop(c, s);
        break;
      case "space": {
        for (const mark2 of s.paper.slice(2, 64)) {
          dot(c, mark2.x, mark2.y, mark2.n > 0.81 ? GRAY : LIGHT);
          if (mark2.n > 0.96) dot(c, mark2.x - 2, mark2.y, GRAY);
        }
        polygon(c, oval(242, 57, 22, 22, 30), LIGHT, GRAY);
        stroke(c, oval(242, 58, 39, 8).map(([x, y]) => [x, y + (x - 242) * 0.15]), GRAY, 1, true);
        break;
      }
      case "paper":
        for (let x = 11; x < WIDTH; x += 14) for (let y = 11; y < HEIGHT; y += 14) dot(c, x, y, "#eee");
        break;
      default:
        sideLandscape(c, s);
    }
  }
  var backdropCache = /* @__PURE__ */ new WeakMap();
  function staticBackground(c, s) {
    if (typeof document === "undefined" || ["ocean", "underwater", "sky"].includes(s.recipe.environment) || s.mechanic === "launch") {
      backdrop(c, s);
      return;
    }
    let cache = backdropCache.get(s);
    if (!cache) {
      cache = document.createElement("canvas");
      cache.width = WIDTH;
      cache.height = HEIGHT;
      const context = cache.getContext("2d");
      if (context) {
        backdrop(context, s);
        backdropCache.set(s, cache);
      }
    }
    c.drawImage(cache, 0, 0);
  }
  function paint(c, s) {
    c.imageSmoothingEnabled = false;
    staticBackground(c, s);
    c.save();
    const objective = s.recipe.stages[s.stage];
    if (objective?.goal === "reach" && s.recipe.camera === "overhead") {
      let previous;
      for (const id of objective.targets) {
        const body = s.byId.get(id);
        if (!body) continue;
        const at2 = [body.x, body.y];
        if (previous) {
          const from = previous, dx = at2[0] - from[0], dy = at2[1] - from[1], length2 = Math.hypot(dx, dy);
          for (let i = 8; i < length2 - 6; i += 6) dot(c, from[0] + dx * i / length2, from[1] + dy * i / length2, "#ddd");
        }
        previous = at2;
      }
    }
    for (const link of s.recipe.links) {
      if (link.kind !== "tether") continue;
      const a = s.byId.get(link.from), b = s.byId.get(link.to);
      if (!a || !b) continue;
      const start2 = pose(s, a), end = pose(s, b);
      stroke(c, [start2, [(start2[0] + end[0]) / 2, (start2[1] + end[1]) / 2 + 7], end], GRAY);
    }
    for (const b of [...s.bodies].sort((a, b2) => a.spec.layer - b2.spec.layer)) {
      if (b.reached && b.spec.role === "target" && b.spec.shape.kind !== "ring") {
        rings(c, b.x, b.y, 5, 5, GRAY);
        continue;
      }
      if (s.mechanic === "launch" && b !== s.actor) {
        if (b.spec.role === "target" && s.altitude < 35) continue;
        if (b.spec.role === "platform" && s.altitude > 97) continue;
      }
      const position = pose(s, b);
      if (s.mechanic === "launch" && b.spec.role === "platform") position[1] += s.altitude * 0.43;
      if (b.spec.socket && !b.placed) drawBody(c, s, b, b.spec.socket, true);
      if (b.spec.shape.kind === "catalog" && c.canvas?.width === WIDTH && b.angle) {
        c.save();
        c.translate(position[0], position[1]);
        c.rotate(b.angle);
        drawBody(c, s, b, [0, 0]);
        c.restore();
      } else drawBody(c, s, b, position);
    }
    for (const e of s.effects) {
      const r = e.kind === "wake" ? 3 + (1.6 - e.life) * 4 : 1 + (1 - e.life) * 8;
      if (e.kind === "puff") {
        const shade = e.life > 0.3 ? GRAY : LIGHT;
        for (let i = 0; i < 3; i++) dot(c, e.x + hash(String(i + s.tick)) % 9 - 4, e.y + i * 3, shade);
      } else rings(c, e.x, e.y, r, e.kind === "wake" ? r * 0.32 : r, e.life > 0.4 ? GRAY : LIGHT);
    }
    for (const dart of s.darts) {
      dot(c, dart.x, dart.y, INK, 3);
      line(c, [dart.x - 4, dart.y], [dart.x - 2, dart.y], GRAY);
    }
    c.restore();
  }

  // src/input/vision.ts
  var decoded = /* @__PURE__ */ new WeakMap();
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
    for (const line2 of paths) for (const [x, y] of line2) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    return { left, top, right, bottom };
  }
  var center = (area) => [(area.left + area.right) / 2, (area.top + area.bottom) / 2];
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

  // src/input/sketch.ts
  var width = (b) => b.right - b.left;
  var height = (b) => b.bottom - b.top;
  var contains = (p, box, gap) => p[0] >= box.left - gap && p[0] <= box.right + gap && p[1] >= box.top - gap && p[1] <= box.bottom + gap;
  var intersects = (a, b, gap) => a.left <= b.right + gap && b.left <= a.right + gap && a.top <= b.bottom + gap && b.top <= a.bottom + gap;
  var length = (stroke2) => stroke2.reduce((n, p, i) => n + (i > 0 ? distance(p, stroke2[i - 1]) : 0), 0);
  var spanOf = (b) => Math.max(width(b), height(b), 1);
  var closed = (path, box) => path.length >= 4 && distance(path[0], path.at(-1)) <= Math.max(2, Math.min(width(box), height(box)) * 0.24);
  function simplify(path, max) {
    if (path.length <= max) return path;
    const kept = [0, path.length - 1];
    const leadingDeviation = (first, last) => {
      const a = path[first], b = path[last], x = b[0] - a[0], y = b[1] - a[1], norm = x * x + y * y;
      let mark2 = first, error = 0;
      for (let i = first + 1; i < last; i++) {
        const p = path[i], dx = p[0] - a[0], dy = p[1] - a[1];
        const step2 = norm ? clamp((dx * x + dy * y) / norm, 0, 1) : 0;
        const offset = (dx - x * step2) ** 2 + (dy - y * step2) ** 2;
        if (offset > error) {
          mark2 = i;
          error = offset;
        }
      }
      return { first, last, mark: mark2, error };
    };
    const segments = [leadingDeviation(kept[0], kept[1])];
    while (kept.length < max && segments.length) {
      segments.sort((a, b) => a.error - b.error);
      const { first, last, mark: mark2, error } = segments.pop();
      if (error < 0.025) break;
      kept.push(mark2);
      if (mark2 - first > 1) segments.push(leadingDeviation(first, mark2));
      if (last - mark2 > 1) segments.push(leadingDeviation(mark2, last));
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
        const together = horizontally ? overlap >= -gap : intersects(candidate.box, region.box, gap) && (candidate.paths.some((line2) => line2.some((p) => contains(p, region.box, gap))) || region.paths.some((line2) => line2.some((p) => contains(p, candidate.box, gap))) || intersects(candidate.box, region.box, -gap));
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
    for (const line2 of paths) {
      if (used.has(line2) || line2.length < 2 || arrows.length >= 4) continue;
      const a = line2[0], b = line2.at(-1), delta = distance(a, b);
      if (delta < span * 0.095 || length(line2) > delta * 1.23) continue;
      for (const [from, to] of [[a, b], [b, a]]) {
        const head = paths.find((path) => {
          if (path === line2 || used.has(path) || length(path) > delta * 0.9 || path.length < 3) return false;
          return path.some((p) => distance(p, to) < Math.min(span * 0.035, delta * 0.14)) && arrowWings(from, to, path[0], path.at(-1));
        });
        const ticks = head ? [] : paths.filter((path) => {
          if (path === line2 || used.has(path) || path.length < 2 || length(path) > delta * 0.48) return false;
          const u = path[0], v = path.at(-1), near3 = Math.min(distance(u, to), distance(v, to));
          return near3 < Math.min(span * 0.035, delta * 0.14) && Math.max(distance(u, to), distance(v, to)) > delta * 0.05;
        });
        const outer = (tick2) => distance(tick2[0], to) > distance(tick2.at(-1), to) ? tick2[0] : tick2.at(-1);
        const first = ticks.find((a2) => ticks.some((b2) => a2 !== b2 && arrowWings(from, to, outer(a2), outer(b2))));
        const second = first && ticks.find((b2) => first !== b2 && arrowWings(from, to, outer(first), outer(b2)));
        if (!head && (!first || !second)) continue;
        arrows.push({ from, to });
        used.add(line2);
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
  var words = ["FISH", "BOAT", "ROCKET", "CAT", "DOG", "HOUSE", "CAR", "BIRD", "FLY", "PLAY", "GAME", "JUMP", "FROG", "MOON", "STAR", "TREE", "DUCK", "ROBOT", "SHIP", "SPACE", "RAIN", "TRAIN", "BUILD", "GO", "WING", "SWIM", "FLAP", "RACE", "GEAR", "TURTLE", "ISLAND", "OCEAN", "DRAGON", "CLOUD", "WITCH"];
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
    const text2 = rows.slice(0, 8).map((row) => glyphText(row.paths, true)).filter(Boolean).join(" ");
    return text2 || void 0;
  }
  function captions(ink, span) {
    const marks = ink.map((path, index) => ({ path, index, box: bounds([path]) }));
    const candidates = /* @__PURE__ */ new Map();
    for (const mark2 of marks) {
      const h = height(mark2.box);
      if (h < span * 0.04 || h > span * 0.3 || width(mark2.box) > h * 1.4) continue;
      const beside = marks.filter((other) => other.box.top >= mark2.box.top - h * 0.3 && other.box.bottom <= mark2.box.bottom + h * 0.28 && width(other.box) <= h * 1.4).sort((a, b) => a.box.left - b.box.left);
      let row = [];
      let right = -Infinity;
      for (const other of beside) {
        if (other.box.left - right > h * 0.68) {
          if (row.includes(mark2)) break;
          row = [];
          right = -Infinity;
        }
        row.push(other);
        right = Math.max(right, other.box.right);
      }
      if (!row.includes(mark2) || row.length < 3) continue;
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
      const text2 = glyphText(region.paths, false);
      if (!text2 || text2.length < 3) continue;
      result.push({ region, text: text2 });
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
  function describe(region, box) {
    const [cx, cy] = center(region.box);
    const w = Math.max(1, width(region.box)), h = Math.max(1, height(region.box));
    const contours = region.paths.map((line2, index) => ({ line: line2, index, length: length(line2) })).filter((item) => item.length >= 1).sort((a, b) => b.length - a.length).slice(0, MAX_PATHS).sort((a, b) => a.index - b.index).map((item) => item.line);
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
    const sail2 = hull && parts.some((part) => part !== hull && height(part.box) > h * 0.26 && part.box.bottom <= hull.box.bottom - h * 0.08);
    const rocket = contours.length >= 3 ? rocketFeatures(contours, region.box) : void 0;
    const inferred = rocket?.recognized ? "rocket" : sail2 ? "sailboat" : void 0;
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
    const paths = strokes.slice(0, 80).flatMap((line2) => {
      if (!Array.isArray(line2)) return [];
      const valid = line2.slice(0, 6e3).filter((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1e5));
      return valid.length > 1 ? [simplify(valid, 64)] : [];
    });
    const classifier = globalThis.LOWSTIM_VISION ? (globalThis.LOWSTIM_VISION.version ?? "quickdraw-cnn-1") + "+ink-2" : "quickdraw-mlp-2+ink-2";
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
    const objects = regions.map((group) => describe(group, objectFrame));
    const arrowsWithObjects = arrows.map((a) => ({ from: format(a.from), to: format(a.to), fromObject: attachment(a.from, regions, span), toObject: attachment(a.to, regions, span) }));
    const annotations = labels.result.map(({ region, text: text2 }) => {
      let object;
      const pointerGap = Math.max(span * 0.16, spanOf(region.box) * 0.4);
      for (const [i, a] of arrows.entries()) {
        if (pointDistance(a.from, region.box) <= pointerGap && arrowsWithObjects[i].toObject !== void 0) object = arrowsWithObjects[i].toObject;
        else if (pointDistance(a.to, region.box) <= pointerGap && arrowsWithObjects[i].fromObject !== void 0) object = arrowsWithObjects[i].fromObject;
        if (object !== void 0) break;
      }
      return { text: text2, center: format(center(region.box)), object: object ?? attachment(center(region.box), regions, span) };
    });
    const aspect = clamp(width(objectFrame) / Math.max(1, height(objectFrame)), 0.2, 5);
    return { objects, aspect, arrows: arrowsWithObjects, ...annotations.length ? { annotations } : {}, classifier };
  }
  function sketchLabel(result) {
    const annotated = result.annotations?.find((annotation) => annotation.object !== void 0);
    if (annotated) return annotated.text.toLowerCase();
    const recognized = result.objects.find((object) => object.label);
    if (recognized?.label) return recognized.label;
    if (result.objects.length) return "scribble:cluster";
    return "";
  }

  // src/input/client.ts
  var sequence = 0;
  var worker;
  var receive;
  function interpret(strokes, mode, signal2) {
    if (!strokes.length) return Promise.resolve({ objects: [], arrows: [], classifier: "none" });
    if (signal2?.aborted) return Promise.reject(signal2.reason);
    return new Promise((resolve, reject) => {
      if (receive) receive(analyzeSketch([], mode));
      const id = ++sequence;
      const dispose = () => {
        clearTimeout(timer);
        signal2?.removeEventListener("abort", abort);
        receive = void 0;
      };
      const abort = () => {
        dispose();
        reject(signal2?.reason);
      };
      const fallback = () => {
        worker?.terminate();
        worker = void 0;
        try {
          dispose();
          resolve(analyzeSketch(strokes, mode));
        } catch (error) {
          reject(error);
        }
      };
      const timer = setTimeout(fallback, 3500);
      receive = (result) => {
        dispose();
        resolve(result);
      };
      signal2?.addEventListener("abort", abort, { once: true });
      try {
        worker ??= new Worker("interpret-worker.js");
        worker.onmessage = ({ data }) => {
          if (data.id !== id || !receive) return;
          if (data.result) receive(data.result);
          else fallback();
        };
        worker.onerror = (event) => {
          event.preventDefault();
          fallback();
        };
        const request = { id, strokes, mode };
        worker.postMessage(request);
      } catch {
        fallback();
      }
    });
  }
  return __toCommonJS(index_exports);
})();
