import {validSpace} from "./spatial"
import type {Space} from "./spatial"
export * from "./spatial"
/** Portable scene language. Its numbers address the same 320 × 192 grid on every device. */
export const WIDTH = 320, HEIGHT = 192
export const ENGINE_VERSION = "4.0"
export const levels = ["low", "medium", "high", "extra high", "max"] as const
export const environments = ["paper", "ocean", "underwater", "space", "sky", "road", "forest", "garden", "workshop", "mountains", "room"] as const
export const mechanics = ["still", "drift", "launch", "sail", "dodge", "race", "steer", "collect", "guide", "explore", "assemble", "catch", "match", "stack", "balance", "cannon", "jump", "pet", "swim", "machine", "build", "sandbox", "flock", "sway", "bloom", "tumble", "pulse", "shimmer", "unfurl", "rise", "march", "swirl", "trail"] as const
export const shapes = ["rocket", "boat", "fish", "creature", "house", "room", "machine", "car", "island", "rock", "gear", "wheel", "wing", "star", "flag", "ball", "block", "ramp", "plant", "ring", "ellipse", "ink", "catalog"] as const
export const motions = ["float", "swim", "flap", "walk", "spin", "swing", "pulse", "sway", "spring", "orbit", "unfold", "tumble", "drift", "rise", "glint", "trail"] as const
export const controls = ["drag", "steer", "thrust", "toggle", "jump", "snap", "push", "pulse", "puff"] as const
export const roles = ["actor", "decoration", "obstacle", "target", "piece", "platform"] as const
export const inks = ["paper", "light", "gray", "dark", "ink"] as const
export const goals = ["reach", "collect", "fit", "altitude", "stack", "activate", "balance", "match", "catch"] as const
export const MAX_OBJECTS = 24, MAX_PATHS = 10, MAX_POINTS = 192, MAX_SCENE_BYTES = 28_000
export type Level = typeof levels[number]
export type Environment = typeof environments[number]
export type Mechanic = typeof mechanics[number]
export type Shape = typeof shapes[number]
export type Motion = typeof motions[number]
export type Control = typeof controls[number]
export type Role = typeof roles[number]
export type Ink = typeof inks[number]
export type Goal = typeof goals[number]
export type Point = [number, number]
export type MotionSpec = {kind: Motion; rate: number; amount: number}
export type ShapeSpec = {kind: Shape; block?: number; detail: number; fragment?: "nose" | "cabin" | "fins" | "motor"; contours?: Point[][]}
export type Node = {
  id: string
  label: string
  x: number
  y: number
  width: number
  height: number
  angle: number
  layer: number
  ink: Ink
  role: Role
  shape: ShapeSpec
  motion: MotionSpec[]
  body: {type: "fixed" | "dynamic" | "sensor"; gravity: number; bounce: number}
  controls: Control[]
  awake: boolean
  socket?: Point
}
export type Link = {from: string; to: string; kind: "mount" | "signal" | "follow" | "hinge" | "tether"; offset: Point}
export type Stage = {goal: Goal; targets: string[]; amount: number; seconds?: number}
export type Scene = {
  version: 3 | 4
  engine: "3.0" | "4.0"
  space?: Space
  seed: number
  name: string
  subject: string
  activity: "animation" | "game"
  mechanic: Mechanic
  level: Level
  environment: Environment
  camera: "side" | "overhead" | "follow"
  sound: "silent" | "soft"
  actor: string
  nodes: Node[]
  links: Link[]
  stages: Stage[]
  source: {input: "sketch" | "text" | "mixed"; planner: string; vision?: string}
}
export type LegacyScene = {
  version?: 1 | 2
  name?: string
  seed?: number
  subject: string
  activity: string
  setting: string
  level?: Level
  motion: string
  prop: string
  mechanic?: string
  styleId?: number
  blocks?: number[]
  parts?: number[]
}
export type Recipe = Scene | LegacyScene
export type Creation = {id: string; title: string; recipe: Recipe; savedAt?: number; revision?: number}

const isRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
const integer = (value: unknown, min: number, max: number) => isRange(value, min, max) && Number.isInteger(value)
const text = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max
const key = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value)
const oneOf = <T extends string>(set: readonly T[], value: unknown): value is T => set.some(item => value === item)
const obj = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value)
const keys = (value: Record<string, unknown>, allowed: string[]) => Object.keys(value).every(k => allowed.includes(k))
const series = (value: unknown, max: number): value is unknown[] => Array.isArray(value) && value.length <= max
const point = (value: unknown, lo: number, hi: number): value is Point =>
  Array.isArray(value) && value.length === 2 && isRange(value[0], lo, hi) && isRange(value[1], lo, hi)
const idList = (value: unknown, max: number): value is string[] => series(value, max) && value.every(key)
const nodeKeys = ["id","label","x","y","width","height","angle","layer","ink","role","shape","motion","body","controls","awake","socket"]
const sceneKeys = ["space","version","engine","seed","name","subject","activity","mechanic","level","environment","camera","sound","actor","nodes","links","stages","source"]

function validNode(value: unknown): value is Node {
  if (!obj(value) || !keys(value, nodeKeys) || !key(value.id) || !text(value.label, 48) ||
      !isRange(value.x, 0, WIDTH) || !isRange(value.y, 0, HEIGHT + 1200) ||
      !isRange(value.width, 3, 230) || !isRange(value.height, 3, 165) ||
      !isRange(value.angle, -360, 360) || !integer(value.layer, -8, 16) ||
      !oneOf(inks, value.ink) || !oneOf(roles, value.role) || typeof value.awake !== "boolean" ||
      (value.socket !== undefined && !point(value.socket, 0, WIDTH))) return false
  const {shape, motion, body} = value
  if (!obj(shape) || !keys(shape, ["kind","block","detail","fragment","contours"]) || !oneOf(shapes, shape.kind) || !integer(shape.detail, 0, 255) ||
      (shape.block !== undefined && !integer(shape.block, 0, 305999)) ||
      (shape.fragment !== undefined && (shape.kind !== "rocket" || !oneOf(["nose","cabin","fins","motor"],shape.fragment))) ||
      (shape.kind === "catalog" && shape.block === undefined)) return false
  if (shape.contours !== undefined) {
    if (!series(shape.contours, MAX_PATHS) || shape.contours.length === 0 ||
        !shape.contours.every(line => series(line, MAX_POINTS) && line.length >= 2 && line.every(p => point(p, -1, 1))) ||
        shape.contours.reduce<number>((n, line) => n + (Array.isArray(line) ? line.length : 0), 0) > MAX_POINTS) return false
  }
  return (shape.kind !== "ink" || Boolean(shape.contours)) &&
    obj(body) && keys(body,["type","gravity","bounce"]) && oneOf(["fixed","dynamic","sensor"],body.type) &&
    isRange(body.gravity, -140, 180) && isRange(body.bounce, 0, 1) &&
    series(value.controls, 4) && value.controls.every(control => oneOf(controls, control)) &&
    series(motion, 4) && motion.every(spec => obj(spec) && keys(spec,["kind","rate","amount"]) &&
      oneOf(motions,spec.kind) && isRange(spec.rate, .05, 6) && isRange(spec.amount, 0, 2))
}

export function isScene(value: unknown): value is Scene {
  if (!obj(value) || !keys(value, sceneKeys) || !((value.version === 3 && value.engine === "3.0" && !Object.hasOwn(value,"space")) ||
      (value.version === 4 && value.engine === ENGINE_VERSION)) ||
      !integer(value.seed, 0, 4294967295) || !text(value.name, 96) || !text(value.subject, 100) ||
      !oneOf(["game","animation"],value.activity) || !oneOf(mechanics,value.mechanic) ||
      !oneOf(levels,value.level) || !oneOf(environments,value.environment) ||
      !oneOf(["side","overhead","follow"],value.camera) || !oneOf(["silent","soft"],value.sound) ||
      !key(value.actor) || !series(value.nodes,MAX_OBJECTS) || !value.nodes.every(validNode) ||
      !series(value.links,24) || !series(value.stages,5)) return false
  const ids = new Set(value.nodes.map(node => node.id))
  if (value.version===4 && !validSpace(value.space,ids)) return false
  if (ids.size !== value.nodes.length || !ids.has(value.actor)) return false
  const anchored = new Map<string,string>()
  for (const link of value.links) {
    if (!obj(link) || !keys(link,["from","to","kind","offset"]) ||
        !key(link.from) || !key(link.to) || link.to === link.from || !ids.has(link.from) || !ids.has(link.to) ||
        !oneOf(["mount","signal","follow","hinge","tether"],link.kind) || !point(link.offset,-160,160)) return false
    if (link.kind === "mount" || link.kind === "hinge" || link.kind === "follow") {
      if (anchored.has(link.to)) return false
      anchored.set(link.to,link.from)
    }
  }
  for (const start of anchored.keys()) {
    let id: string | undefined = start
    const path = new Set<string>()
    while (id) {
      if (path.has(id)) return false
      path.add(id)
      id = anchored.get(id)
    }
  }
  return value.stages.every(stage => obj(stage) && keys(stage,["goal","targets","amount","seconds"]) &&
      oneOf(goals,stage.goal) && idList(stage.targets,MAX_OBJECTS) && stage.targets.every(target => ids.has(target)) &&
      new Set(stage.targets).size === stage.targets.length && isRange(stage.amount,1,1800) &&
      (stage.seconds === undefined || isRange(stage.seconds,5,180))) &&
    obj(value.source) && keys(value.source,["input","planner","vision"]) &&
    oneOf(["sketch","text","mixed"],value.source.input) && text(value.source.planner,52) &&
    (value.source.vision === undefined || text(value.source.vision,48)) &&
    JSON.stringify(value).length <= MAX_SCENE_BYTES
}

const legacySubjects = ["pirate ship","boat","rocket","plane","bird","car","bicycle","fish","octopus","cat","dog","bear","dragon","tree","house","flower","umbrella","cloud","monster"]
const legacySettings = ["island","ocean","space","sky","road","forest","garden","room","underwater","mountains"]
export function isLegacy(value: unknown): value is LegacyScene {
  if (!obj(value) || !text(value.subject,220) || !text(value.motion,40) || !text(value.prop,80) ||
      !oneOf(legacySettings,value.setting)) return false
  if (value.version === undefined || value.version === 1) return oneOf(legacySubjects,value.subject) &&
    oneOf(["animation","dodge","jump","pet"],value.activity) &&
    oneOf(["glide","bounce","orbit","fly","swim","grow"],value.motion) &&
    oneOf(["none","moon","stars","island","fish","trees","clouds","rocks"],value.prop)
  const blocks = (list: unknown, min: number, max: number) => series(list,max) && list.length >= min && list.every(id => integer(id,0,305999))
  return value.version === 2 && oneOf(levels,value.level) && oneOf(["animation","game"],value.activity) &&
    oneOf(mechanics,value.mechanic) && integer(value.styleId,0,1299) && integer(value.seed,0,4294967295) &&
    text(value.name,96) && blocks(value.blocks,2,8) && (value.parts === undefined || blocks(value.parts,0,3)) &&
    JSON.stringify(value).length <= MAX_SCENE_BYTES
}
export function isRecipe(value: unknown): value is Recipe {
  return isScene(value) || isLegacy(value)
}
export function isCreation(value: unknown): value is Creation {
  return obj(value) && key(value.id) && text(value.title,160) && isRecipe(value.recipe) &&
    (value.revision === undefined || integer(value.revision,0,2147483647)) &&
    (value.savedAt === undefined || integer(value.savedAt,-1000000,8640000000000000))
}
export type Portable = {format: "lowstim"; version: 1; title: string; scene: Recipe}
export function readPortable(value: unknown): Portable | undefined {
  if (obj(value) && value.format === "lowstim" && value.version === 1 && keys(value,["format","version","title","scene"]) &&
      text(value.title,160) && isRecipe(value.scene)) return {format:"lowstim",version:1,title:value.title,scene:value.scene}
  return undefined
}
