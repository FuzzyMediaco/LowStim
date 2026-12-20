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
export type SketchArrow = {from: Point; to: Point; fromObject?: number; toObject?: number}
export type SketchAnnotation = {text: string; center: Point; object?: number}
export type Sketch = {objects: SketchObject[]; aspect?: number; handwriting?: string; annotations?: SketchAnnotation[]; arrows: SketchArrow[]; classifier: string}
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
const spanOf = (b: Bounds) => Math.max(width(b),height(b),1)
const closed = (path: Stroke, box: Bounds) => path.length >= 4 &&
  distance(path[0]!,path.at(-1)!) <= Math.max(2,Math.min(width(box),height(box))*.24)

function simplify(path: Stroke, max: number): Stroke {
  if (path.length <= max) return path
  const kept = [0,path.length-1]
  const leadingDeviation = (first:number,last:number) => {
    const a=path[first]!,b=path[last]!, x=b[0]-a[0],y=b[1]-a[1], norm=x*x+y*y
    let mark=first, error=0
    for(let i=first+1;i<last;i++) {
      const p=path[i]!,dx=p[0]-a[0],dy=p[1]-a[1]
      const step=norm?clamp((dx*x+dy*y)/norm,0,1):0
      const offset=(dx-x*step)**2+(dy-y*step)**2
      if(offset>error) {mark=i;error=offset}
    }
    return {first,last,mark,error}
  }
  const segments=[leadingDeviation(kept[0]!,kept[1]!)]
  while(kept.length<max&&segments.length) {
    segments.sort((a,b)=>a.error-b.error)
    const {first,last,mark,error}=segments.pop()!
    if(error<.025) break
    kept.push(mark)
    if(mark-first>1)segments.push(leadingDeviation(first,mark))
    if(last-mark>1)segments.push(leadingDeviation(mark,last))
  }
  return kept.sort((a,b)=>a-b).map(i=>path[i]!)
}

function outlinesCross(a: Stroke,b: Stroke) {
  const first = bounds([a]), second = bounds([b])
  if (!closed(a,first) || !closed(b,second)) return false
  const firstArea = width(first)*height(first), secondArea = width(second)*height(second)
  const cross = (Math.min(first.right,second.right)-Math.max(first.left,second.left))*
                (Math.min(first.bottom,second.bottom)-Math.max(first.top,second.top))
  if (!intersects(first,second,0) || Math.min(firstArea,secondArea)<Math.max(firstArea,secondArea)*.30) return false
  const fraction = cross/Math.min(firstArea,secondArea)
  return fraction > .16 && fraction < .76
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
      if (!together || (!horizontally && candidate.paths.some(a=>region.paths.some(b=>outlinesCross(a,b))))) continue
      candidate = {paths:[...region.paths,...candidate.paths],box:bounds([...region.paths,...candidate.paths])}
      result.splice(i,1)
      i = result.length
    }
    result.push(candidate)
  }
  return result
}

function arrowWings(from: Point,to: Point,a: Point,b: Point) {
  const length = distance(from,to)
  if (!length) return false
  const direction = (p: Point) => {
    const [x,y]=[(p[0]-to[0])/length,(p[1]-to[1])/length]
    return {back:-(x*(to[0]-from[0])+y*(to[1]-from[1]))/length,
      side:(x*(to[1]-from[1])-y*(to[0]-from[0]))/length}
  }
  const u=direction(a),v=direction(b)
  return u.back>.035 && v.back>.035 && u.back<.54 && v.back<.54 &&
    Math.abs(u.side)>.023 && Math.abs(v.side)>.023 && u.side*v.side<0 &&
    distance(a,to)<length*.61 && distance(b,to)<length*.61
}

function continuousArrow(path: Stroke, minimum: number) {
  for (const points of [path,[...path].reverse()]) {
    const from=points[0]!, secondWing=points.at(-1)!
    for (let tip=1;tip<points.length-3;tip++) {
      const to=points[tip]!, lengthToTip=distance(from,to)
      if (lengthToTip<minimum || length(points.slice(0,tip+1))>lengthToTip*1.22) continue
      for (let revisit=tip+2;revisit<points.length-1;revisit++) {
        if (distance(points[revisit]!,to)>lengthToTip*.06) continue
        const firstWing=points.slice(tip+1,revisit).reduce((best,p)=>distance(p,to)>distance(best,to)?p:best,to)
        if (arrowWings(from,to,firstWing,secondWing)) return {from,to}
      }
    }
  }
  return undefined
}

function arrowPaths(paths: Stroke[], span: number) {
  const used = new Set<Stroke>(), arrows: {from:Point;to:Point}[] = []
  for (const path of paths) {
    if (arrows.length>=4) break
    const inline = path.length>=5 && continuousArrow(path,span*.095)
    if (inline) { arrows.push(inline); used.add(path) }
  }
  for (const line of paths) {
    if (used.has(line) || line.length<2 || arrows.length>=4) continue
    const a = line[0]!, b = line.at(-1)!, delta = distance(a,b)
    if (delta < span*.095 || length(line)>delta*1.23) continue
    for (const [from,to] of [[a,b],[b,a]] as const) {
      const head = paths.find(path=>{
        if (path===line || used.has(path) || length(path)>delta*.9 || path.length<3) return false
        return path.some(p=>distance(p,to)<Math.min(span*.035,delta*.14)) && arrowWings(from,to,path[0]!,path.at(-1)!)
      })
      const ticks = head ? [] : paths.filter(path=>{
        if (path===line||used.has(path)||path.length<2||length(path)>delta*.48) return false
        const u=path[0]!,v=path.at(-1)!, near=Math.min(distance(u,to),distance(v,to))
        return near<Math.min(span*.035,delta*.14) && Math.max(distance(u,to),distance(v,to))>delta*.05
      })
      const outer = (tick: Stroke) => distance(tick[0]!,to)>distance(tick.at(-1)!,to)?tick[0]!:tick.at(-1)!
      const first = ticks.find(a=>ticks.some(b=>a!==b&&arrowWings(from,to,outer(a),outer(b))))
      const second = first&&ticks.find(b=>first!==b&&arrowWings(from,to,outer(first),outer(b)))
      if (!head && (!first || !second)) continue
      arrows.push({from,to})
      used.add(line); if (head) used.add(head)
      if (first && second) { used.add(first); used.add(second) }
      break
    }
  }
  return {arrows,paths:paths.filter(path=>!used.has(path))}
}

const words = ["FISH","BOAT","ROCKET","CAT","DOG","HOUSE","CAR","BIRD","FLY","PLAY","GAME","JUMP","FROG","MOON","STAR","TREE","DUCK","ROBOT","SHIP","SPACE","RAIN","TRAIN","BUILD","GO","WING","SWIM","FLAP","RACE","GEAR","TURTLE","ISLAND","OCEAN","DRAGON","CLOUD","WITCH"]
function glyphText(paths: Stroke[], forced: boolean) {
  const glyphs = globalThis.LOWSTIM_GLYPHS
  if (!glyphs || !paths.length) return undefined
  const box = bounds(paths), lineHeight = height(box)
  if (!forced && (width(box)<lineHeight*1.4 || paths.length<3)) return undefined
  const glyphRegions = groups(paths,Math.max(0.75,lineHeight*.055),true).sort((a,b)=>a.box.left-b.box.left)
  if (glyphRegions.length<(forced?1:2) || glyphRegions.length>30) return undefined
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

function handwritingLines(paths: Stroke[]) {
  const rows: Region[] = []
  for(const path of [...paths].sort((a,b)=>bounds([a]).top-bounds([b]).top)) {
    const box=bounds([path])
    const row=rows.find(region=>box.top<=region.box.bottom+1.5 && box.bottom>=region.box.top-1.5)
    if(row) {row.paths.push(path);row.box=bounds(row.paths)}
    else rows.push({paths:[path],box})
  }
  const text=rows.slice(0,8).map(row=>glyphText(row.paths,true)).filter(Boolean).join(" ")
  return text||undefined
}

function captions(ink: Stroke[], span: number) {
  const marks=ink.map((path,index)=>({path,index,box:bounds([path])}))
  const candidates=new Map<string,Region>()
  for (const mark of marks) {
    const h=height(mark.box)
    if (h<span*.04 || h>span*.30 || width(mark.box)>h*1.4) continue
    const beside=marks.filter(other=>other.box.top>=mark.box.top-h*.3 && other.box.bottom<=mark.box.bottom+h*.28 && width(other.box)<=h*1.4)
      .sort((a,b)=>a.box.left-b.box.left)
    let row: typeof beside=[]
    let right=-Infinity
    for (const other of beside) {
      if (other.box.left-right>h*.68) {
        if (row.includes(mark)) break
        row=[]; right=-Infinity
      }
      row.push(other); right=Math.max(right,other.box.right)
    }
    if (!row.includes(mark) || row.length<3) continue
    const id=row.map(item=>item.index).sort((a,b)=>a-b).join(",")
    if (!candidates.has(id)) {
      const paths=row.map(item=>item.path), box=bounds(paths)
      if(width(box)>height(box)*1.48) candidates.set(id,{paths,box})
    }
    if (candidates.size>=16) break
  }
  const used=new Set<Stroke>(), result: {region:Region;text:string}[]=[]
  for(const region of [...candidates.values()].sort((a,b)=>b.paths.length-a.paths.length)) {
    if (region.paths.some(path=>used.has(path))) continue
    const text=glyphText(region.paths,false)
    if (!text || text.length<3) continue
    result.push({region,text})
    for (const path of region.paths) used.add(path)
    if(result.length>=4) break
  }
  return {result,remaining:ink.filter(path=>!used.has(path))}
}

function pointDistance(p:Point,box:Bounds) {
  return Math.hypot(Math.max(box.left-p[0],0,p[0]-box.right),Math.max(box.top-p[1],0,p[1]-box.bottom))
}

function attachment(p: Point, regions: Region[], span: number) {
  const nearby=regions.flatMap(({box},index)=>{
    const gap=pointDistance(p,box)
    return gap<=Math.max(span*.05,spanOf(box)*.34)?[{index,score:gap+distance(p,center(box))*.14}]:[]
  }).sort((a,b)=>a.score-b.score)
  return nearby[0]?.index
}

function joinDetachedDetails(regions: Region[], frame: Bounds) {
  if (regions.length<2||regions.length>5||!globalThis.LOWSTIM_VISION) return regions
  const area=(b:Bounds)=>Math.max(1,width(b))*Math.max(1,height(b))
  const [main,...details]=[...regions].sort((a,b)=>area(b.box)-area(a.box))
  const gap=spanOf(frame)*.10
  if (!main || details.some(region=>area(region.box)>area(main.box)*.39||!intersects(main.box,region.box,gap))) return regions
  const [lead,second]=classifyImage(globalThis.LOWSTIM_VISION,raster(regions.flatMap(region=>region.paths)))
  if (!lead || lead.p<.67 || lead.p-(second?.p??0)<.21) return regions
  return [{paths:regions.flatMap(region=>region.paths),box:bounds(regions.flatMap(region=>region.paths))}]
}

function rocketFeatures(paths: Stroke[], frame: Bounds) {
  const [cx,cy]=center(frame)
  let hints=0, recognized=false
  for(const angle of [0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4,Math.PI*.75,-Math.PI*.75]) {
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const turned=angle===0?paths:paths.map(path=>path.map(([x,y]):Point=>[(x-cx)*cos-(y-cy)*sin,(x-cx)*sin+(y-cy)*cos]))
    const box=bounds(turned), w=width(box), h=height(box), [x,y]=center(box)
    if (h<w*1.14) continue
    const parts=turned.map(path=>({path,box:bounds([path])}))
    const body=parts.find(part=>closed(part.path,part.box)&&height(part.box)>h*.64&&width(part.box)<w*.90)
    if (!body) continue
    const window=parts.some(part=>part!==body && closed(part.path,part.box)&&width(part.box)<w*.40&&height(part.box)<h*.39&&
      part.box.bottom<y+h*.12&&contains(center(part.box),body.box,0))
    const fins=parts.filter(part=>part!==body && part.box.top>box.top+h*.42 && part.box.bottom>=y+h*.18 &&
      height(part.box)>=h*.105&&width(part.box)>=w*.075&&intersects(part.box,body.box,w*.13))
    const paired=fins.some(part=>part.box.left<x-w*.24) && fins.some(part=>part.box.right>x+w*.24)
    if (paired) { hints=Math.max(hints,fins.length); recognized ||= window }
  }
  return {hints:clamp(hints,0,5),recognized}
}

// Never promote a single ambiguous guess. Check that a subject survives a
// reflected view and minor changes of angle, using the same tiny CNN. Only
// uncertain drawings pay this cost and we cap it per page.
function secondLook(paths:Stroke[],original:Candidate[]){
  const net=globalThis.LOWSTIM_VISION
  if(!net)return
  const votes=new Map<string,{n:number;sum:number}>()
  for(const [tilt,sign] of [[-.23,1],[.23,1],[-.14,-1],[.14,-1]] as Point[]){
    const c=Math.cos(tilt),s=Math.sin(tilt)
    const view=paths.map(line=>line.map(([x,y]):Point=>[sign*(x*c-y*s),y*c+x*s]))
    const best=classifyImage(net,raster(view))[0]
    if(!best||best.p<.37||!original.some(o=>o.label===best.label))continue
    const count=votes.get(best.label)??{n:0,sum:0}
    votes.set(best.label,{n:count.n+1,sum:count.sum+best.p})
  }
  for(const [label,count] of votes)if(count.n>=3&&count.sum/count.n>=.61)return label
}

function describe(region: Region, box: Bounds,review:boolean): SketchObject {
  const [cx,cy] = center(region.box)
  const w = Math.max(1,width(region.box)), h = Math.max(1,height(region.box))
  const contours = region.paths.map((line,index)=>({line,index,length:length(line)})).filter(item=>item.length>=1)
    .sort((a,b)=>b.length-a.length).slice(0,MAX_PATHS).sort((a,b)=>a.index-b.index).map(item=>item.line)
  const lines = (contours.length?contours:region.paths.slice(0,1)).map(path=>
    simplify(path,Math.floor(MAX_POINTS/Math.max(1,contours.length))).map(([x,y]):Point=>[
      round(clamp((x-cx)*2/w,-1,1)),round(clamp((y-cy)*2/h,-1,1))]))
  const candidates = globalThis.LOWSTIM_VISION ? classifyImage(globalThis.LOWSTIM_VISION,raster(region.paths)) : Forge.classify(region.paths)
  const likely = candidates[0], gap = (likely?.p??0)-(candidates[1]?.p??0)
  const retrained = globalThis.LOWSTIM_VISION?.version==="quickdraw-cnn-2"
  const confidence = likely && likely.p>=(retrained?.46:.50) && gap>=(retrained?.10:.12)
  const parts = contours.map(path=>({path,box:bounds([path]),closed:closed(path,region.box)}))
  const hull = parts.find(part=>part.closed && width(part.box)>w*.68 && part.box.top>region.box.top+h*.54 && height(part.box)<h*.45)
  const sail = hull && parts.some(part=>part!==hull && height(part.box)>h*.26 && part.box.bottom<=hull.box.bottom-h*.08)
  const rocket=contours.length>=3?rocketFeatures(contours,region.box):undefined
  const inferred = rocket?.recognized ? "rocket" : sail ? "sailboat" :
    review&&retrained&&!confidence?secondLook(region.paths,candidates):undefined
  return {label:inferred??(confidence?likely.label:undefined),candidates,screen:[cx,cy],
    center:[round((cx-box.left)/Math.max(width(box),1)),round((cy-box.top)/Math.max(height(box),1))],
    span:[round(w/Math.max(width(box),1)),round(h/Math.max(height(box),1))], ratio:round(clamp(w/h,.18,5)),
    contours:lines,finHints:rocket?.hints??0}
}

export function analyzeSketch(strokes: Stroke[], mode: SketchMode, detectLetters = true): Sketch {
  const paths = strokes.slice(0,80).flatMap(line=>{
    if (!Array.isArray(line)) return []
    const valid = line.slice(0,6000).filter(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==="number"&&Number.isFinite(n)&&Math.abs(n)<100_000))
    return valid.length>1 ? [simplify(valid,64)] : []
  })
  const classifier = globalThis.LOWSTIM_VISION ? (globalThis.LOWSTIM_VISION.version??"quickdraw-cnn-1")+"+ink-3" : "quickdraw-mlp-2+ink-3"
  if (!paths.length) return {objects:[],arrows:[],classifier}
  const frame = bounds(paths), span = Math.max(width(frame),height(frame),1)
  const written = detectLetters ? (mode==="handwriting"?handwritingLines(paths):glyphText(paths,false)) : undefined
  if (written) return {objects:[],arrows:[],handwriting:written,classifier}
  const {paths:ink,arrows} = arrowPaths(paths,span)
  const labels = detectLetters ? captions(ink,span) : {remaining:ink,result:[]}
  const grouped = groups(labels.remaining.length?labels.remaining:ink.length?ink:paths,span*.035)
    .filter(region=>Math.max(width(region.box),height(region.box))>span*.035 || paths.length===1)
    .sort((a,b)=>a.box.left-b.box.left).slice(0,8)
  const regions=arrows.length||labels.result.length?grouped:joinDetachedDetails(grouped,frame)
  const format = (p:Point):Point => [round(clamp((p[0]-frame.left)/Math.max(1,width(frame)),0,1)),round(clamp((p[1]-frame.top)/Math.max(1,height(frame)),0,1))]
  const objectFrame=regions.length?bounds(regions.flatMap(region=>region.paths)):frame
  const objects=regions.map(group=>describe(group,objectFrame,regions.length<=2))
  const arrowsWithObjects=arrows.map(a=>({from:format(a.from),to:format(a.to),fromObject:attachment(a.from,regions,span),toObject:attachment(a.to,regions,span)}))
  const annotations=labels.result.map(({region,text})=>{
    let object: number|undefined
    const pointerGap=Math.max(span*.16,spanOf(region.box)*.40)
    for(const [i,a] of arrows.entries()) {
      if(pointDistance(a.from,region.box)<=pointerGap && arrowsWithObjects[i]!.toObject!==undefined) object=arrowsWithObjects[i]!.toObject
      else if(pointDistance(a.to,region.box)<=pointerGap && arrowsWithObjects[i]!.fromObject!==undefined) object=arrowsWithObjects[i]!.fromObject
      if(object!==undefined) break
    }
    return {text,center:format(center(region.box)),object:object??attachment(center(region.box),regions,span)}
  })
  const aspect=clamp(width(objectFrame)/Math.max(1,height(objectFrame)),.2,5)
  return {objects,aspect,arrows:arrowsWithObjects,...(annotations.length?{annotations}:{}),classifier}
}

export function sketchLabel(result: Sketch) {
  const annotated=result.annotations?.find(annotation=>annotation.object!==undefined)
  if (annotated) return annotated.text.toLowerCase()
  const recognized = result.objects.find(object=>object.label)
  if (recognized?.label) return recognized.label
  if (result.objects.length) return "scribble:cluster"
  return ""
}
