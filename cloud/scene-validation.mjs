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
  const { shape, motion, body } = value;
  if (!obj(shape) || !keys(shape, ["kind", "block", "detail", "fragment", "contours"]) || !oneOf(shapes, shape.kind) || !integer(shape.detail, 0, 255) || shape.block !== void 0 && !integer(shape.block, 0, 305999) || shape.fragment !== void 0 && (shape.kind !== "rocket" || !oneOf(["nose", "cabin", "fins", "motor"], shape.fragment)) || shape.kind === "catalog" && shape.block === void 0) return false;
  if (shape.contours !== void 0) {
    if (!series(shape.contours, MAX_PATHS) || shape.contours.length === 0 || !shape.contours.every((line) => series(line, MAX_POINTS) && line.length >= 2 && line.every((p) => point(p, -1, 1))) || shape.contours.reduce((n, line) => n + (Array.isArray(line) ? line.length : 0), 0) > MAX_POINTS) return false;
  }
  return (shape.kind !== "ink" || Boolean(shape.contours)) && obj(body) && keys(body, ["type", "gravity", "bounce"]) && oneOf(["fixed", "dynamic", "sensor"], body.type) && isRange(body.gravity, -140, 180) && isRange(body.bounce, 0, 1) && series(value.controls, 4) && value.controls.every((control) => oneOf(controls, control)) && series(motion, 4) && motion.every((spec) => obj(spec) && keys(spec, ["kind", "rate", "amount"]) && oneOf(motions, spec.kind) && isRange(spec.rate, 0.05, 6) && isRange(spec.amount, 0, 2));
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
  for (const start of anchored.keys()) {
    let id = start;
    const path = /* @__PURE__ */ new Set();
    while (id) {
      if (path.has(id)) return false;
      path.add(id);
      id = anchored.get(id);
    }
  }
  return value.stages.every((stage) => obj(stage) && keys(stage, ["goal", "targets", "amount", "seconds"]) && oneOf(goals, stage.goal) && idList(stage.targets, MAX_OBJECTS) && stage.targets.every((target) => ids.has(target)) && new Set(stage.targets).size === stage.targets.length && isRange(stage.amount, 1, 1800) && (stage.seconds === void 0 || isRange(stage.seconds, 5, 180))) && obj(value.source) && keys(value.source, ["input", "planner", "vision"]) && oneOf(["sketch", "text", "mixed"], value.source.input) && text(value.source.planner, 52) && (value.source.vision === void 0 || text(value.source.vision, 48)) && JSON.stringify(value).length <= MAX_SCENE_BYTES;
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
export {
  ENGINE_VERSION,
  HEIGHT,
  MAX_OBJECTS,
  MAX_PATHS,
  MAX_POINTS,
  MAX_SCENE_BYTES,
  WIDTH,
  controls,
  environments,
  goals,
  inks,
  isCreation,
  isLegacy,
  isRecipe,
  isScene,
  levels,
  mechanics,
  motions,
  readPortable,
  roles,
  shapes
};
