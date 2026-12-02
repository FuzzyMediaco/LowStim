import {MAX_PATHS, MAX_POINTS} from "../engine/schema"
import type {Point} from "../engine/schema"
import {clamp,distance,round} from "../engine/math"
import {bounds,center,classifyImage,raster} from "./vision"
import type {Bounds,Candidate} from "./vision"

export type Stroke = Point[]
export type SketchMode = "draw" | "handwriting"
export type SketchObject = {
  label?: string
  candidates: Candidate[]
  center: Point
  span: Point
  screen: Point
  placement?: Point
  ratio: number
  contours: Point[][]
  finHints: number
}
export type Sketch = {objects: SketchObject[]; handwriting?: string; arrows: {from:Point;to:Point}[]; classifier: string}
export type Request = {id: number; strokes: Stroke[]; mode: SketchMode}
export type Reply = {id: number; result?: Sketch; error?: string}

type Region = {paths: Stroke[]; box: Bounds}
const width = (b: Bounds) => b.right-b.left
const height = (b: Bounds) => b.bottom-b.top
const contains = (p: Point, box: Bounds, gap: number) =>
  p[0]>=box.left-gap && p[0]<=box.right+gap && p[1]>=box.top-gap && p[1]<=box.bottom+gap
const intersects = (a: Bounds,b: Bounds,gap: number) =>
  a.left<=b.right+gap && b.left<=a.right+gap && a.top<=b.bottom+gap && b.top<=a.bottom+gap
const length = (stroke: Stroke) => stroke.reduce((n,p,i)=>n+(i>0?distance(p,stroke[i-1]!):0),0)

function simplify(path: Stroke, max: number): Stroke {
  if (path.length < 3) return path
  const whole = length(path)
  if (!whole) return [path[0]!,path.at(-1)!]
  const step = whole/(max-1), result = [path[0]!]
  let next = step, sum = 0
  for (let i=1;i<path.length && result.length<max-1;i++) {
    const a = path[i-1]!, b = path[i]!, d = distance(a,b)
    while (d > 0 && sum+d >= next && result.length<max-1) {
      const f = (next-sum)/d
      result.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f])
      next += step
    }
    sum += d
  }
  result.push(path.at(-1)!)
  return result
}

function groups(paths: Stroke[], gap: number, horizontally = false): Region[] {
  const result: Region[] = []
  for (const path of paths) {
    let candidate = {paths:[path],box:bounds([path])}
    for (let i=result.length-1;i>=0;i--) {
      const region = result[i]!
      const overlap = Math.min(region.box.right,candidate.box.right)-Math.max(region.box.left,candidate.box.left)
      const together = horizontally ? overlap >= -gap : intersects(candidate.box,region.box,gap) &&
        (candidate.paths.some(line=>line.some(p=>contains(p,region.box,gap))) ||
         region.paths.some(line=>line.some(p=>contains(p,candidate.box,gap))) ||
         intersects(candidate.box,region.box,-gap))
      if (!together) continue
      candidate = {paths:[...region.paths,...candidate.paths],box:bounds([...region.paths,...candidate.paths])}
      result.splice(i,1)
      i = result.length
    }
    result.push(candidate)
  }
  return result
}

function arrowPaths(paths: Stroke[], span: number) {
  const used = new Set<Stroke>(), arrows: {from:Point;to:Point}[] = []
  for (const line of paths) {
    if (used.has(line) || line.length<2 || arrows.length>=4) continue
    const a = line[0]!, b = line.at(-1)!, delta = distance(a,b)
    if (delta < span*.12 || length(line)>delta*1.13) continue
    for (const [from,to] of [[a,b],[b,a]] as const) {
      const head = paths.find(path=>{
        if (path===line || used.has(path) || length(path)>delta*.9 || path.length<3) return false
        const u=path[0]!, v=path.at(-1)!
        const back = (p:Point) => ((to[0]-p[0])*(to[0]-from[0])+(to[1]-p[1])*(to[1]-from[1]))/delta
        const cross = (p:Point) => ((p[0]-to[0])*(to[1]-from[1])-(p[1]-to[1])*(to[0]-from[0]))/delta
        return path.some(p=>distance(p,to)<span*.04) && back(u)>span*.015 && back(v)>span*.015 && cross(u)*cross(v)<0
      })
      const ticks = head ? [] : paths.filter(path=>{
        if (path===line||used.has(path)||path.length<2||length(path)>delta*.48) return false
        const u=path[0]!,v=path.at(-1)!, near=Math.min(distance(u,to),distance(v,to))
        return near<span*.035 && Math.max(distance(u,to),distance(v,to))>span*.04
      })
      const wings = ticks.map(tick=>{
        const a=tick[0]!, b=tick.at(-1)!, out=distance(a,to)>distance(b,to)?a:b
        return {side:(out[0]-to[0])*(to[1]-from[1])-(out[1]-to[1])*(to[0]-from[0]), back:(to[0]-out[0])*(to[0]-from[0])+(to[1]-out[1])*(to[1]-from[1])}
      })
      if (!head && !(wings.some(w=>w.back>0&&w.side<0)&&wings.some(w=>w.back>0&&w.side>0))) continue
      arrows.push({from,to})
      used.add(line); if (head) used.add(head)
      for (const tick of ticks) used.add(tick)
      break
    }
  }
  return {arrows,paths:paths.filter(path=>!used.has(path))}
}

const words = ["FISH","BOAT","ROCKET","CAT","DOG","HOUSE","CAR","BIRD","FLY","PLAY","GAME","JUMP","FROG","MOON","STAR","TREE","DUCK","ROBOT","SHIP","SPACE","RAIN","TRAIN","BUILD","GO","WING","SWIM","FLAP","RACE","GEAR","TURTLE","ISLAND","OCEAN","DRAGON","CLOUD","WITCH"]
function glyphText(paths: Stroke[], forced: boolean) {
  const glyphs = globalThis.LOWSTIM_GLYPHS
  if (!glyphs || paths.length<2) return undefined
  const box = bounds(paths), lineHeight = height(box)
  if (!forced && (width(box)<lineHeight*1.4 || paths.length<3)) return undefined
  const glyphRegions = groups(paths,Math.max(0.75,lineHeight*.055),true).sort((a,b)=>a.box.left-b.box.left)
  if (glyphRegions.length<2 || glyphRegions.length>30) return undefined
  if (!forced && glyphRegions.some(glyph=>height(glyph.box)<lineHeight*.46||width(glyph.box)>lineHeight*1.36)) return undefined
  const results = glyphRegions.map(group=>classifyImage(glyphs,raster(group.paths,true)))
  if (results.some(group=>!group[0])) return undefined
  if (forced) {
    let result = ""
    for (let i=0;i<results.length;i++) {
      const previous = glyphRegions[i-1], current = glyphRegions[i]!
      if (previous&&current.box.left-previous.box.right>lineHeight*.55) result += " "
      result += results[i]![0]!.label
    }
    const candidate = wordFrom(results)
    return candidate?.score && candidate.score>.15 ? candidate.word : result
  }
  const candidate = wordFrom(results)
  return candidate && candidate.score>=.29 ? candidate.word : undefined
}

function wordFrom(results: Candidate[][]) {
  const choices = words.filter(word=>word.length===results.length).map(word=>{
    const log = [...word].map((letter,i)=>Math.log(results[i]?.find(candidate=>candidate.label===letter)?.p??.002))
    return {word,score:Math.exp(log.reduce((sum,v)=>sum+v,0)/word.length)}
  })
  return choices.sort((a,b)=>b.score-a.score)[0]
}

function describe(region: Region, box: Bounds): SketchObject {
  const [cx,cy] = center(region.box)
  const w = Math.max(1,width(region.box)), h = Math.max(1,height(region.box))
  const contours = region.paths.filter(line=>length(line)>=1).slice(0,MAX_PATHS)
  const lines = (contours.length?contours:region.paths.slice(0,1)).map(path=>
    simplify(path,Math.floor(MAX_POINTS/Math.max(1,contours.length))).map(([x,y]):Point=>[
      round(clamp((x-cx)*2/w,-1,1)),round(clamp((y-cy)*2/h,-1,1))]))
  const candidates = globalThis.LOWSTIM_VISION ? classifyImage(globalThis.LOWSTIM_VISION,raster(region.paths)) : Forge.classify(region.paths)
  const likely = candidates[0], gap = (likely?.p??0)-(candidates[1]?.p??0)
  const confidence = likely && likely.p>=.50 && gap>=.12
  const parts = contours.map(path=>({path,box:bounds([path]),closed:distance(path[0]!,path.at(-1)!)<Math.min(w,h)*.21}))
  const hull = parts.find(part=>part.closed && width(part.box)>w*.68 && part.box.top>region.box.top+h*.54 && height(part.box)<h*.45)
  const sail = hull && parts.some(part=>part!==hull && height(part.box)>h*.26 && part.box.bottom<=hull.box.bottom-h*.08)
  const fuselage = parts.find(part=>part.closed && height(part.box)>h*.61 && width(part.box)<w*.83)
  const window = fuselage && parts.some(part=>part!==fuselage && part.closed && width(part.box)<w*.39 && height(part.box)<h*.39 &&
    part.box.top<cy && contains(center(part.box),fuselage.box,0))
  const lower = parts.filter(part=>part!==fuselage && part.box.top>region.box.top+h*.43 &&
    part.box.bottom>=cy+h*.23 && height(part.box)>=h*.14 && width(part.box)>=w*.055)
  const paired = lower.some(part=>part.box.left<cx-w*.24) && lower.some(part=>part.box.right>cx+w*.24)
  const inferred = fuselage&&paired&&window ? "rocket" : sail ? "sailboat" : undefined
  return {label:inferred??(confidence?likely.label:undefined),candidates,screen:[cx,cy],
    center:[round((cx-box.left)/Math.max(width(box),1)),round((cy-box.top)/Math.max(height(box),1))],
    span:[round(w/Math.max(width(box),1)),round(h/Math.max(height(box),1))], ratio:round(clamp(w/h,.18,5)),
    contours:lines,finHints:clamp(lower.length,0,5)}
}

export function analyzeSketch(strokes: Stroke[], mode: SketchMode, detectLetters = true): Sketch {
  const paths = strokes.slice(0,80).flatMap(line=>{
    const valid = line.slice(0,6000).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]))
    return valid.length>1 ? [simplify(valid,64)] : []
  })
  const classifier = globalThis.LOWSTIM_VISION ? "quickdraw-cnn-1" : "quickdraw-mlp-2"
  if (!paths.length) return {objects:[],arrows:[],classifier}
  const frame = bounds(paths), span = Math.max(width(frame),height(frame),1)
  const written = detectLetters ? glyphText(paths,mode === "handwriting") : undefined
  if (written) return {objects:[],arrows:[],handwriting:written,classifier}
  const {paths:ink,arrows} = arrowPaths(paths,span)
  const regions = groups(ink.length?ink:paths,span*.035)
    .filter(region=>Math.max(width(region.box),height(region.box))>span*.035 || paths.length===1)
    .sort((a,b)=>a.box.left-b.box.left).slice(0,8)
  const format = (p:Point):Point => [round(clamp((p[0]-frame.left)/Math.max(1,width(frame)),0,1)),round(clamp((p[1]-frame.top)/Math.max(1,height(frame)),0,1))]
  return {objects:regions.map(group=>describe(group,frame)),arrows:arrows.map(a=>({from:format(a.from),to:format(a.to)})),classifier}
}

export function sketchLabel(result: Sketch) {
  const recognized = result.objects.find(object=>object.label)
  if (recognized?.label) return recognized.label
  if (result.objects.length) return "scribble:cluster"
  return ""
}
