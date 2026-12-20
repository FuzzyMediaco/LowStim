"use strict";
var LowStimAccount = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all2) => {
    for (var name in all2)
      __defProp(target, name, { get: all2[name], enumerable: true });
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

  // src/storage/client.ts
  var client_exports = {};
  __export(client_exports, {
    discardDraft: () => discardDraft,
    drafts: () => drafts,
    duplicate: () => duplicate,
    erase: () => erase,
    getDraft: () => getDraft,
    history: () => history,
    importProject: () => importProject,
    list: () => list,
    login: () => login,
    logout: () => logout,
    portable: () => portable,
    putDraft: () => putDraft,
    register: () => register,
    save: () => save,
    status: () => status,
    syncEnabled: () => syncEnabled
  });

  // src/engine/spatial.ts
  var forms = ["cabin", "dome", "tower", "roof", "tree", "sprout", "rock", "bridge", "wheel", "rotor", "wing", "leg", "tail", "fin", "eye", "lamp", "sail", "antenna", "bell", "ring", "ball", "leaf", "petal", "pipe", "cloud", "person", "drop", "gear", "key", "star", "balloon", "tentacle", "panel", "ear"];
  var triggers = ["always", "tap", "hold", "move", "impact", "water", "near", "drive", "ink", "collect"];
  var actions = ["spin", "open", "grow", "flap", "step", "lift", "bend", "bounce", "orbit", "breathe", "roll"];
  var MAX_PARTS = 48;
  var MAX_RULES = 48;
  var MAX_MARKS = 24;
  var MAX_MARK_POINTS = 320;
  var obj = (v, fields) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === fields.length && fields.every((f) => Object.hasOwn(v, f));
  var number = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  var vector = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => number(n, -2, 2));
  function validSpace(v, nodes) {
    const paths = !!v && typeof v === "object" && Object.hasOwn(v, "trails");
    if (!obj(v, ["turn", "parts", "marks", "rules", ...paths ? ["trails"] : []]) || !number(v.turn, -180, 180) || !Array.isArray(v.parts) || v.parts.length > MAX_PARTS || !Array.isArray(v.rules) || v.rules.length > MAX_RULES || !Array.isArray(v.marks) || v.marks.length > MAX_MARKS) return false;
    if (paths && (!Array.isArray(v.trails) || v.trails.length > 4 || !v.trails.every((path) => Array.isArray(path) && path.length >= 2 && path.length <= 48 && path.every((p) => Array.isArray(p) && p.length === 2 && number(p[0], 0, 320) && number(p[1], 0, 192))))) return false;
    const depth = new Map([...nodes].map((id2) => [id2, 0]));
    for (const item of v.parts) {
      if (!obj(item, ["id", "parent", "at", "form", "size", "side"]) || typeof item.id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id) || depth.has(item.id) || typeof item.parent !== "string" || (depth.get(item.parent) ?? 4) >= 4 || !forms.includes(item.form) || !number(item.size, 0.025, 1.25) || !vector(item.at) || !(item.side === 1 || item.side === -1)) return false;
      depth.set(item.id, depth.get(item.parent) + 1);
    }
    const refs = (id2) => typeof id2 === "string" && depth.has(id2);
    for (const r of v.rules) {
      if (!obj(r, ["source", "when", "target", "do", "gain"]) || !refs(r.target) || !refs(r.source) || !triggers.includes(r.when) || !actions.includes(r.do) || !number(r.gain, -3, 3)) return false;
    }
    let total = 0;
    return v.marks.every((m) => obj(m, ["path", "on"]) && refs(m.on) && Array.isArray(m.path) && m.path.length >= 2 && (total += m.path.length) <= MAX_MARK_POINTS && m.path.every(vector));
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
  var oneOf = (set2, value) => set2.some((item) => value === item);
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
      let id2 = start;
      const path = /* @__PURE__ */ new Set();
      while (id2) {
        if (path.has(id2)) return false;
        path.add(id2);
        id2 = anchored.get(id2);
      }
    }
    return value.stages.every((stage) => obj2(stage) && keys(stage, ["goal", "targets", "amount", "seconds"]) && oneOf(goals, stage.goal) && idList(stage.targets, MAX_OBJECTS) && stage.targets.every((target) => ids.has(target)) && new Set(stage.targets).size === stage.targets.length && isRange(stage.amount, 1, 1800) && (stage.seconds === void 0 || isRange(stage.seconds, 5, 180))) && obj2(value.source) && keys(value.source, ["input", "planner", "vision"]) && oneOf(["sketch", "text", "mixed"], value.source.input) && text(value.source.planner, 52) && (value.source.vision === void 0 || text(value.source.vision, 48)) && JSON.stringify(value).length <= MAX_SCENE_BYTES;
  }
  var legacySubjects = ["pirate ship", "boat", "rocket", "plane", "bird", "car", "bicycle", "fish", "octopus", "cat", "dog", "bear", "dragon", "tree", "house", "flower", "umbrella", "cloud", "monster"];
  var legacySettings = ["island", "ocean", "space", "sky", "road", "forest", "garden", "room", "underwater", "mountains"];
  function isLegacy(value) {
    if (!obj2(value) || !text(value.subject, 220) || !text(value.motion, 40) || !text(value.prop, 80) || !oneOf(legacySettings, value.setting)) return false;
    if (value.version === void 0 || value.version === 1) return oneOf(legacySubjects, value.subject) && oneOf(["animation", "dodge", "jump", "pet"], value.activity) && oneOf(["glide", "bounce", "orbit", "fly", "swim", "grow"], value.motion) && oneOf(["none", "moon", "stars", "island", "fish", "trees", "clouds", "rocks"], value.prop);
    const blocks = (list2, min, max) => series(list2, max) && list2.length >= min && list2.every((id2) => integer(id2, 0, 305999));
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

  // src/storage/client.ts
  var remembered = "lowstim.account.v1";
  var guest = "guest";
  var deviceHost = location.protocol === "lowstim:" || location.hostname === "slate.appassets.androidplatform.net";
  var loopback = ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
  var standalone = matchMedia("(display-mode: standalone)").matches || Boolean(navigator.standalone);
  var canSync = !deviceHost && !loopback;
  var sessionAccessible = !deviceHost;
  var failedWrite = "Device storage could not keep this creation. Check free space.";
  var id = () => crypto.randomUUID();
  var data = (key2, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key2) ?? "null") ?? fallback;
    } catch {
      return fallback;
    }
  };
  function set(key2, value) {
    try {
      localStorage.setItem(key2, JSON.stringify(value));
    } catch {
    }
  }
  function removeSetting(key2) {
    try {
      localStorage.removeItem(key2);
    } catch {
    }
  }
  var user = data(remembered, null);
  var offline = !navigator.onLine;
  var database;
  var queues = /* @__PURE__ */ new Map();
  var owner = () => user?.id ?? guest;
  var opted = () => canSync && Boolean(user) && data("lowstim.sync/" + owner(), !standalone);
  var snapshot = () => ({ user, offline, canSync, sync: opted(), localOnly: !opted() });
  function open() {
    database ??= new Promise((resolve, reject) => {
      const request2 = indexedDB.open("lowstim-creations");
      request2.onupgradeneeded = () => {
        const db = request2.result;
        if (!db.objectStoreNames.contains("scenes")) db.createObjectStore("scenes", { keyPath: ["owner", "id"] }).createIndex("owner", "owner");
      };
      request2.onblocked = () => reject(new Error("Close other LowStim tabs to finish updating the local library."));
      request2.onerror = () => reject(new Error("Device storage is unavailable."));
      request2.onsuccess = () => {
        const db = request2.result;
        db.onversionchange = () => {
          db.close();
          database = void 0;
        };
        resolve(db);
      };
    }).catch((error) => {
      database = void 0;
      throw error;
    });
    return database;
  }
  async function transaction(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("scenes", mode);
      let output;
      tx.oncomplete = () => resolve(output);
      tx.onabort = tx.onerror = () => reject(new Error(failedWrite));
      try {
        action(tx, (value) => {
          output = value;
        });
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }
  var all = (value) => transaction("readonly", (tx, done) => {
    const query = tx.objectStore("scenes").index("owner").getAll(value);
    query.onsuccess = () => done(query.result);
  });
  var AccountError = class extends Error {
    constructor(message, status2, body) {
      super(message);
      this.status = status2;
      this.body = body;
    }
    status;
    body;
  };
  async function request(path, body) {
    let response;
    try {
      response = await fetch("/api/" + path, {
        method: body ? "POST" : "GET",
        headers: body ? { "Content-Type": "application/json" } : void 0,
        body: body ? JSON.stringify(body) : void 0,
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(1e4)
      });
    } catch {
      offline = true;
      throw new Error("Connect to the internet to reach your account.");
    }
    if (!response.headers.get("Content-Type")?.includes("application/json")) {
      offline = true;
      throw new Error("The account service is unavailable here.");
    }
    const answer = await response.json();
    offline = response.status >= 500;
    if (!response.ok) throw new AccountError(typeof answer.error === "string" ? answer.error : "The account service is unavailable.", response.status, answer);
    return answer;
  }
  function remember(next) {
    user = next;
    if (next) set(remembered, next);
    else removeSetting(remembered);
  }
  async function status() {
    if (!sessionAccessible || !navigator.onLine) {
      offline = true;
      return snapshot();
    }
    try {
      if (data("lowstim.signout", false)) {
        await request("logout", {});
        removeSetting("lowstim.signout");
      }
      const reply = await request("status");
      if (reply.user || canSync) remember(reply.user);
    } catch {
    }
    return snapshot();
  }
  async function authorize(mode, name, password) {
    if (!sessionAccessible) throw new Error("Open the LowStim website or downloadable edition to sign in.");
    const result = await request(mode, { name, password });
    removeSetting("lowstim.signout");
    remember(result.user);
    return snapshot();
  }
  var login = (name, password) => authorize("login", name, password);
  var register = (name, password) => authorize("register", name, password);
  async function logout() {
    const previous = user;
    remember(null);
    set("lowstim.signout", true);
    try {
      if (previous && navigator.onLine) {
        await request("logout", {});
        removeSetting("lowstim.signout");
      }
    } catch {
    }
    return snapshot();
  }
  async function syncEnabled(enabled) {
    if (!canSync || !user) throw new Error("Sign in on the hosted or installed slate to sync your library.");
    set("lowstim.sync/" + owner(), enabled);
    if (enabled && navigator.onLine) await flush(owner()).catch(() => {
    });
    return snapshot();
  }
  async function migrate() {
    if (data("lowstim.migrated.v2", null)) return;
    const original = data("doodle-forge-slate-scenes-v2", []);
    if (Array.isArray(original)) await transaction("readwrite", (tx) => {
      const storage = tx.objectStore("scenes");
      original.forEach((recipe, i) => {
        if (!isLegacy(recipe)) return;
        const key2 = [guest, "original-" + i], query = storage.get(key2);
        query.onsuccess = () => {
          if (!query.result) storage.put({ owner: guest, id: key2[1], title: recipe.subject + " · " + recipe.setting, recipe, savedAt: 1 - i, revision: 0, localRevision: 1, pending: false });
        };
      });
    });
    set("lowstim.migrated.v2", true);
  }
  var normalize = (row) => ({ ...row, revision: row.revision ?? 0, localRevision: row.localRevision ?? 1 });
  var draftsOwner = (home) => "drafts/" + home;
  var historyOwner = (home, project) => "history/" + home + "/" + project;
  var revisionId = (version) => String(version).padStart(12, "0");
  function saveHistory(tx, item) {
    if (!isCreation(item) || item.deleted) return;
    const entries = tx.objectStore("scenes"), bucket = historyOwner(item.owner, item.id);
    entries.put({
      record: { id: item.id, title: item.title, recipe: item.recipe, savedAt: item.savedAt, revision: item.revision },
      id: revisionId(item.localRevision),
      owner: bucket
    });
    if (item.localRevision > 32) entries.delete(IDBKeyRange.bound([bucket, revisionId(0)], [bucket, revisionId(item.localRevision - 32)]));
  }
  async function write(item, deleted = false) {
    if (!isCreation(item)) throw new Error("This project could not be read.");
    const home = owner(), canPush = canSync && home !== guest;
    return transaction("readwrite", (tx, done) => {
      const entries = tx.objectStore("scenes"), query = entries.get([home, item.id]);
      query.onsuccess = () => {
        const current = query.result ? normalize(query.result) : void 0;
        const previous = item.localRevision;
        const changed = current && (current.title !== item.title || JSON.stringify(current.recipe) !== JSON.stringify(item.recipe));
        const conflict = Boolean(changed && current && previous !== void 0 && current.localRevision !== previous);
        if (conflict && deleted) {
          done({ row: current, conflict });
          return;
        }
        if (current && !conflict) saveHistory(tx, current);
        const row = {
          id: conflict ? id() : item.id,
          title: conflict ? item.title.slice(0, 140) + " · Device copy" : item.title,
          recipe: item.recipe,
          owner: home,
          savedAt: Date.now(),
          revision: conflict ? 0 : item.revision ?? current?.revision ?? 0,
          localRevision: conflict ? 1 : (current?.localRevision ?? 0) + 1,
          pending: canPush,
          deleted,
          mutation: canPush ? id() : void 0
        };
        entries.put(row);
        saveHistory(tx, row);
        entries.delete([draftsOwner(home), item.id]);
        done({ row, conflict });
      };
    });
  }
  function publicRemote(remote) {
    return { ...remote, mutation: void 0 };
  }
  function isRemote(value) {
    if (!value || typeof value !== "object") return false;
    const row = value;
    return /^[a-zA-Z0-9_-]{1,80}$/.test(row.id) && Number.isSafeInteger(row.revision) && row.revision > 0 && Number.isSafeInteger(row.savedAt) && (row.deleted === true || isCreation(row));
  }
  async function settle(current, remote, conflict) {
    return transaction("readwrite", (tx, done) => {
      const entries = tx.objectStore("scenes"), query = entries.get([current.owner, current.id]);
      query.onsuccess = () => {
        const live = query.result ? normalize(query.result) : void 0;
        if (!live) {
          done(current);
          return;
        }
        if (live.mutation !== current.mutation) {
          if (!conflict && remote && remote.revision > live.revision) {
            const next = { ...live, revision: remote.revision };
            entries.put(next);
            done(next);
          } else done(live);
          return;
        }
        if (conflict && !live.deleted) {
          const copy = {
            ...live,
            id: id(),
            title: live.title.slice(0, 135) + " · Conflict copy",
            revision: 0,
            localRevision: 1,
            mutation: id(),
            savedAt: Date.now(),
            pending: opted() && owner() === current.owner
          };
          entries.put(copy);
          saveHistory(tx, copy);
          if (remote) mergeRemote(entries, tx, live, remote, current.owner);
          else entries.delete([current.owner, current.id]);
          done(copy);
        } else if (remote) {
          const next = mergeRemote(entries, tx, live, remote, current.owner);
          done(next);
        } else {
          entries.delete([current.owner, current.id]);
          done({ ...live, pending: false });
        }
      };
    });
  }
  function mergeRemote(entries, tx, local, remote, home) {
    if (local) saveHistory(tx, local);
    const placeholder = { subject: "boat", activity: "animation", setting: "ocean", motion: "glide", prop: "none" };
    const result = {
      ...publicRemote(remote),
      title: remote.deleted ? local?.title ?? "Removed creation" : remote.title,
      recipe: remote.deleted ? local?.recipe ?? placeholder : remote.recipe,
      owner: home,
      pending: false,
      localRevision: (local?.localRevision ?? 0) + 1
    };
    entries.put(result);
    saveHistory(tx, result);
    return result;
  }
  async function upload(item) {
    if (!ownerMatches(item.owner)) return item;
    if (!item.mutation) {
      const original = item;
      const migrated = await transaction("readwrite", (tx, done) => {
        const storage = tx.objectStore("scenes"), query = storage.get([original.owner, original.id]);
        query.onsuccess = () => {
          if (!query.result) {
            done({ ...original, pending: false });
            return;
          }
          const current = normalize(query.result);
          if (current.mutation || !current.pending) {
            done(current);
            return;
          }
          const next = { ...current, mutation: id() };
          storage.put(next);
          done(next);
        };
      });
      if (!migrated.pending) return migrated;
      item = migrated;
    }
    try {
      const result = await request("projects", {
        id: item.id,
        owner: item.owner,
        base: item.revision,
        mutation: item.mutation,
        deleted: Boolean(item.deleted),
        ...item.deleted ? {} : { title: item.title, recipe: item.recipe }
      });
      if (!isRemote(result.project)) throw new Error("This save could not be confirmed.");
      return settle(item, result.project, false);
    } catch (error) {
      if (error instanceof AccountError && error.status === 409 && Object.hasOwn(error.body, "project"))
        return settle(item, isRemote(error.body.project) ? error.body.project : void 0, true);
      throw error;
    }
  }
  var ownerMatches = (home) => owner() === home && opted() && navigator.onLine;
  async function pull(home) {
    let after = "";
    do {
      if (!ownerMatches(home)) return;
      const page = await request("projects?owner=" + encodeURIComponent(home) + (after ? "&after=" + encodeURIComponent(after) : ""));
      await transaction("readwrite", (tx) => {
        const entries = tx.objectStore("scenes");
        for (const remote of page.projects.filter(isRemote)) {
          const query = entries.get([home, remote.id]);
          query.onsuccess = () => {
            const local = query.result ? normalize(query.result) : void 0;
            if (!local || !local.pending && remote.revision > local.revision) mergeRemote(entries, tx, local, remote, home);
          };
        }
      });
      after = page.after ?? "";
    } while (after);
  }
  async function flush(home) {
    if (!ownerMatches(home)) return;
    const pending = queues.get(home);
    if (pending) return pending;
    const run = async () => {
      await pull(home);
      for (const item of (await all(home)).filter((row) => row.pending)) {
        if (!ownerMatches(home)) break;
        await upload(normalize(item));
      }
    };
    const work = Promise.resolve(navigator.locks ? navigator.locks.request("lowstim-library-" + home, run) : run()).finally(() => queues.delete(home));
    queues.set(home, work);
    return work;
  }
  async function save(record) {
    const { row, conflict } = await write(record);
    if (row.pending && ownerMatches(row.owner)) {
      try {
        const result = await upload(row);
        return { record: result, location: conflict || result.id !== row.id ? "conflict" : result.pending ? "pending" : "cloud" };
      } catch {
      }
    }
    return { record: row, location: conflict ? "conflict" : row.pending && opted() ? "pending" : "device" };
  }
  async function erase(record) {
    const { row, conflict } = await write(record, true);
    if (conflict) throw new Error("This project was edited in another tab. Reopen it before deleting.");
    if (row.pending && ownerMatches(row.owner)) {
      try {
        const updated = await upload(row);
        if (!updated.deleted) throw new Error("The project changed on another device and was kept in the library.");
      } catch (error) {
        if (error instanceof Error && error.message.includes("was kept")) throw error;
      }
    }
    return row;
  }
  async function list() {
    const home = owner();
    if (home === guest) await migrate();
    if (ownerMatches(home)) try {
      await flush(home);
    } catch {
    }
    const rows = await all(home);
    if (home !== owner()) return [];
    return rows.filter((row) => !row.deleted && isCreation(row)).map(normalize).sort((a, b) => b.savedAt - a.savedAt);
  }
  async function history(record) {
    if (!isCreation(record)) return [];
    const home = owner();
    const local = (await all(historyOwner(home, record.id))).map((entry) => entry.record).filter(isCreation);
    if (ownerMatches(home)) {
      try {
        const reply = await request("projects?owner=" + encodeURIComponent(home) + "&id=" + encodeURIComponent(record.id));
        if (owner() !== home) return [];
        local.push(...reply.history.filter((item) => !item.deleted).filter(isCreation));
      } catch {
      }
    }
    const unique = /* @__PURE__ */ new Map();
    for (const item of local) {
      const key2 = item.title + "\n" + JSON.stringify(item.recipe);
      const previous = unique.get(key2);
      if (!previous || (item.savedAt ?? 0) > (previous.savedAt ?? 0)) unique.set(key2, item);
    }
    return [...unique.values()].sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
  }
  async function duplicate(record) {
    return save({ id: id(), title: record.title.slice(0, 142) + " · Copy", recipe: record.recipe });
  }
  async function putDraft(record) {
    if (!isCreation(record)) return;
    const home = draftsOwner(owner());
    await transaction("readwrite", (tx) => {
      const entries = tx.objectStore("scenes");
      entries.put({ ...record, owner: home, savedAt: Date.now() });
      const query = entries.index("owner").getAll(home);
      query.onsuccess = () => {
        for (const item of query.result.sort((a, b) => b.savedAt - a.savedAt).slice(12)) entries.delete([home, item.id]);
      };
    });
  }
  async function drafts() {
    const result = await all(draftsOwner(owner()));
    return result.filter(isCreation).sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
  }
  async function getDraft() {
    return (await drafts())[0];
  }
  async function discardDraft(record) {
    const key2 = [draftsOwner(owner()), record.id];
    return transaction("readwrite", (tx) => tx.objectStore("scenes").delete(key2));
  }
  function portable(record) {
    if (!isCreation(record)) throw new Error("This project could not be exported.");
    return { format: "lowstim", version: 1, title: record.title, scene: record.recipe };
  }
  async function importProject(file) {
    if (file.size > 96e3) throw new Error("This file is larger than a LowStim creation.");
    let item;
    try {
      item = readPortable(JSON.parse(await file.text()));
    } catch {
    }
    if (!item || !isRecipe(item.scene)) throw new Error("Choose a valid LowStim creation file.");
    return save({ id: id(), title: item.title, recipe: item.scene });
  }
  window.addEventListener("online", () => {
    if (opted()) void flush(owner()).catch(() => {
    });
  });
  window.addEventListener("storage", (event) => {
    if (event.key === remembered) user = data(remembered, null);
  });
  return __toCommonJS(client_exports);
})();
