// src/engine/spatial.ts
var forms = ["cabin", "dome", "tower", "roof", "tree", "sprout", "rock", "bridge", "wheel", "rotor", "wing", "leg", "tail", "fin", "eye", "lamp", "sail", "antenna", "bell", "ring", "ball", "leaf", "petal", "pipe", "cloud", "person", "drop", "gear", "key", "star", "balloon", "tentacle", "panel", "ear"];
var triggers = ["always", "tap", "hold", "move", "impact", "water", "near", "drive", "ink", "collect"];
var actions = ["spin", "open", "grow", "flap", "step", "lift", "bend", "bounce", "orbit", "breathe", "roll"];
var MAX_PARTS = 48;
var MAX_RULES = 48;
var MAX_MARKS = 24;
var MAX_MARK_POINTS = 320;
var freshSpace = () => ({ turn: 0, parts: [], rules: [], marks: [] });
var obj = (v, fields) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === fields.length && fields.every((f) => Object.hasOwn(v, f));
var number = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
var vector = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => number(n, -2, 2));
function validSpace(v, nodes) {
  const paths = !!v && typeof v === "object" && Object.hasOwn(v, "trails");
  if (!obj(v, ["turn", "parts", "marks", "rules", ...paths ? ["trails"] : []]) || !number(v.turn, -180, 180) || !Array.isArray(v.parts) || v.parts.length > MAX_PARTS || !Array.isArray(v.rules) || v.rules.length > MAX_RULES || !Array.isArray(v.marks) || v.marks.length > MAX_MARKS) return false;
  if (paths && (!Array.isArray(v.trails) || v.trails.length > 4 || !v.trails.every((path) => Array.isArray(path) && path.length >= 2 && path.length <= 48 && path.every((p) => Array.isArray(p) && p.length === 2 && number(p[0], 0, 320) && number(p[1], 0, 192))))) return false;
  const depth = new Map([...nodes].map((id) => [id, 0]));
  for (const item of v.parts) {
    if (!obj(item, ["id", "parent", "at", "form", "size", "side"]) || typeof item.id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id) || depth.has(item.id) || typeof item.parent !== "string" || (depth.get(item.parent) ?? 4) >= 4 || !forms.includes(item.form) || !number(item.size, 0.025, 1.25) || !vector(item.at) || !(item.side === 1 || item.side === -1)) return false;
    depth.set(item.id, depth.get(item.parent) + 1);
  }
  const refs = (id) => typeof id === "string" && depth.has(id);
  for (const r of v.rules) {
    if (!obj(r, ["source", "when", "target", "do", "gain"]) || !refs(r.target) || !refs(r.source) || !triggers.includes(r.when) || !actions.includes(r.do) || !number(r.gain, -3, 3)) return false;
  }
  let total = 0;
  return v.marks.every((m) => obj(m, ["path", "on"]) && refs(m.on) && Array.isArray(m.path) && m.path.length >= 2 && (total += m.path.length) <= MAX_MARK_POINTS && m.path.every(vector));
}
function prune(space, ids) {
  const kept = new Set(ids);
  space.parts = space.parts.filter((p) => kept.has(p.parent) && kept.add(p.id));
  space.rules = space.rules.filter((r) => kept.has(r.source) && kept.has(r.target));
  space.marks = space.marks.filter((m) => kept.has(m.on));
}

// src/engine/schema.ts
var WIDTH = 320;
var HEIGHT = 192;
var ENGINE_VERSION = "4.0";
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
var obj2 = (value) => !!value && typeof value === "object" && !Array.isArray(value);
var keys = (value, allowed) => Object.keys(value).every((k) => allowed.includes(k));
var series = (value, max) => Array.isArray(value) && value.length <= max;
var point = (value, lo, hi) => Array.isArray(value) && value.length === 2 && isRange(value[0], lo, hi) && isRange(value[1], lo, hi);
var idList = (value, max) => series(value, max) && value.every(key);
var nodeKeys = ["id", "label", "x", "y", "width", "height", "angle", "layer", "ink", "role", "shape", "motion", "body", "controls", "awake", "socket"];
var sceneKeys = ["space", "version", "engine", "seed", "name", "subject", "activity", "mechanic", "level", "environment", "camera", "sound", "actor", "nodes", "links", "stages", "source"];
function validNode(value) {
  if (!obj2(value) || !keys(value, nodeKeys) || !key(value.id) || !text(value.label, 48) || !isRange(value.x, 0, WIDTH) || !isRange(value.y, 0, HEIGHT + 1200) || !isRange(value.width, 3, 230) || !isRange(value.height, 3, 165) || !isRange(value.angle, -360, 360) || !integer(value.layer, -8, 16) || !oneOf(inks, value.ink) || !oneOf(roles, value.role) || typeof value.awake !== "boolean" || value.socket !== void 0 && !point(value.socket, 0, WIDTH)) return false;
  const { shape, motion, body } = value;
  if (!obj2(shape) || !keys(shape, ["kind", "block", "detail", "fragment", "contours"]) || !oneOf(shapes, shape.kind) || !integer(shape.detail, 0, 255) || shape.block !== void 0 && !integer(shape.block, 0, 305999) || shape.fragment !== void 0 && (shape.kind !== "rocket" || !oneOf(["nose", "cabin", "fins", "motor"], shape.fragment)) || shape.kind === "catalog" && shape.block === void 0) return false;
  if (shape.contours !== void 0) {
    if (!series(shape.contours, MAX_PATHS) || shape.contours.length === 0 || !shape.contours.every((line) => series(line, MAX_POINTS) && line.length >= 2 && line.every((p) => point(p, -1, 1))) || shape.contours.reduce((n, line) => n + (Array.isArray(line) ? line.length : 0), 0) > MAX_POINTS) return false;
  }
  return (shape.kind !== "ink" || Boolean(shape.contours)) && obj2(body) && keys(body, ["type", "gravity", "bounce"]) && oneOf(["fixed", "dynamic", "sensor"], body.type) && isRange(body.gravity, -140, 180) && isRange(body.bounce, 0, 1) && series(value.controls, 4) && value.controls.every((control) => oneOf(controls, control)) && series(motion, 4) && motion.every((spec) => obj2(spec) && keys(spec, ["kind", "rate", "amount"]) && oneOf(motions, spec.kind) && isRange(spec.rate, 0.05, 6) && isRange(spec.amount, 0, 2));
}
function isScene(value) {
  if (!obj2(value) || !keys(value, sceneKeys) || !(value.version === 3 && value.engine === "3.0" && !Object.hasOwn(value, "space") || value.version === 4 && value.engine === ENGINE_VERSION) || !integer(value.seed, 0, 4294967295) || !text(value.name, 96) || !text(value.subject, 100) || !oneOf(["game", "animation"], value.activity) || !oneOf(mechanics, value.mechanic) || !oneOf(levels, value.level) || !oneOf(environments, value.environment) || !oneOf(["side", "overhead", "follow"], value.camera) || !oneOf(["silent", "soft"], value.sound) || !key(value.actor) || !series(value.nodes, MAX_OBJECTS) || !value.nodes.every(validNode) || !series(value.links, 24) || !series(value.stages, 5)) return false;
  const ids = new Set(value.nodes.map((node) => node.id));
  if (value.version === 4 && !validSpace(value.space, ids)) return false;
  if (ids.size !== value.nodes.length || !ids.has(value.actor)) return false;
  const anchored = /* @__PURE__ */ new Map();
  for (const link of value.links) {
    if (!obj2(link) || !keys(link, ["from", "to", "kind", "offset"]) || !key(link.from) || !key(link.to) || link.to === link.from || !ids.has(link.from) || !ids.has(link.to) || !oneOf(["mount", "signal", "follow", "hinge", "tether"], link.kind) || !point(link.offset, -160, 160)) return false;
    if (link.kind === "mount" || link.kind === "hinge" || link.kind === "follow") {
      if (anchored.has(link.to)) return false;
      anchored.set(link.to, link.from);
    }
  }
  for (const start of anchored.keys()) {
    let id = start;
    const path = /* @__PURE__ */ new Set();
    while (id) {
      if (path.has(id)) return false;
      path.add(id);
      id = anchored.get(id);
    }
  }
  return value.stages.every((stage) => obj2(stage) && keys(stage, ["goal", "targets", "amount", "seconds"]) && oneOf(goals, stage.goal) && idList(stage.targets, MAX_OBJECTS) && stage.targets.every((target) => ids.has(target)) && new Set(stage.targets).size === stage.targets.length && isRange(stage.amount, 1, 1800) && (stage.seconds === void 0 || isRange(stage.seconds, 5, 180))) && obj2(value.source) && keys(value.source, ["input", "planner", "vision"]) && oneOf(["sketch", "text", "mixed"], value.source.input) && text(value.source.planner, 52) && (value.source.vision === void 0 || text(value.source.vision, 48)) && JSON.stringify(value).length <= MAX_SCENE_BYTES;
}
var legacySubjects = ["pirate ship", "boat", "rocket", "plane", "bird", "car", "bicycle", "fish", "octopus", "cat", "dog", "bear", "dragon", "tree", "house", "flower", "umbrella", "cloud", "monster"];
var legacySettings = ["island", "ocean", "space", "sky", "road", "forest", "garden", "room", "underwater", "mountains"];
function isLegacy(value) {
  if (!obj2(value) || !text(value.subject, 220) || !text(value.motion, 40) || !text(value.prop, 80) || !oneOf(legacySettings, value.setting)) return false;
  if (value.version === void 0 || value.version === 1) return oneOf(legacySubjects, value.subject) && oneOf(["animation", "dodge", "jump", "pet"], value.activity) && oneOf(["glide", "bounce", "orbit", "fly", "swim", "grow"], value.motion) && oneOf(["none", "moon", "stars", "island", "fish", "trees", "clouds", "rocks"], value.prop);
  const blocks = (list, min, max) => series(list, max) && list.length >= min && list.every((id) => integer(id, 0, 305999));
  return value.version === 2 && oneOf(levels, value.level) && oneOf(["animation", "game"], value.activity) && oneOf(mechanics, value.mechanic) && integer(value.styleId, 0, 1299) && integer(value.seed, 0, 4294967295) && text(value.name, 96) && blocks(value.blocks, 2, 8) && (value.parts === void 0 || blocks(value.parts, 0, 3)) && JSON.stringify(value).length <= MAX_SCENE_BYTES;
}
function isRecipe(value) {
  return isScene(value) || isLegacy(value);
}
function isCreation(value) {
  return obj2(value) && key(value.id) && text(value.title, 160) && isRecipe(value.recipe) && (value.revision === void 0 || integer(value.revision, 0, 2147483647)) && (value.savedAt === void 0 || integer(value.savedAt, -1e6, 864e13));
}
function readPortable(value) {
  if (obj2(value) && value.format === "lowstim" && value.version === 1 && keys(value, ["format", "version", "title", "scene"]) && text(value.title, 160) && isRecipe(value.scene)) return { format: "lowstim", version: 1, title: value.title, scene: value.scene };
  return void 0;
}
export {
  ENGINE_VERSION,
  HEIGHT,
  MAX_MARKS,
  MAX_MARK_POINTS,
  MAX_OBJECTS,
  MAX_PARTS,
  MAX_PATHS,
  MAX_POINTS,
  MAX_RULES,
  MAX_SCENE_BYTES,
  WIDTH,
  actions,
  controls,
  environments,
  forms,
  freshSpace,
  goals,
  inks,
  isCreation,
  isLegacy,
  isRecipe,
  isScene,
  levels,
  mechanics,
  motions,
  prune,
  readPortable,
  roles,
  shapes,
  triggers,
  validSpace
};
