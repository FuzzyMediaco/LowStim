import {construct,compound} from "./workshop"
import {freshSpace,prune} from "./spatial"
import {ENGINE_VERSION, HEIGHT, MAX_OBJECTS, MAX_SCENE_BYTES, WIDTH, isScene, levels, mechanics, shapes, motions} from "./schema"
import type {Control,Environment,Ink,LegacyScene,Level,Link,Mechanic,Motion,Node,Point,Recipe,Role,Scene,Shape,Stage} from "./schema"
import {clamp,hash,pick,rng,round} from "./math"
import type {Sketch,SketchObject} from "../input/sketch"

type Concept = {label:string; shape:Shape; family?:string}
type Intent = {idea:string; sketch?:Sketch; prior?:Recipe | null; level:Level; seed:number; legacy:LegacyScene; planner:string; concept?:unknown; tools?:unknown; sound?:boolean}
type Position = "left" | "right" | "above" | "below" | "center"
type ModelObject = {shape:Shape; role:"decoration"|"target"|"obstacle"; position:Position; motion?:Motion}
type ModelComposition = {objects:ModelObject[]}

const aliases: [RegExp,string,Shape][] = [
  [/\b(?:rocket(?:ship| ship)?|space ?ship|spacecraft)\b/i,"rocket","rocket"],
  [/\b(?:pirate ship|galleon)\b/i,"pirate ship","boat"],
  [/\b(?:sail ?boats?|speed ?boats?|boats?|ships?|canoe|yachts?)\b/i,"sailboat","boat"],
  [/\b(?:fish|goldfish|koi|shark|eel|salmon)\b/i,"fish","fish"],
  [/\b(?:rooms?|extension|annex)\b/i,"room","room"],
  [/\b(?:houses?|cottage|cabin|building|homes?)\b/i,"house","house"],
  [/\b(?:machines?|engine|automaton|mechanism|robot|clockwork)\b/i,"machine","machine"],
  [/\b(?:creatures?|monsters?|dragons?|imaginary animals?|fantasy animal|alien)\b/i,"creature","creature"],
  [/\b(?:cars?|buggy|truck|vehicle|rover|racecar)\b/i,"car","car"],
  [/\b(?:islands?|atoll|shoal)\b/i,"island","island"],
  [/\b(?:asteroids?|rocks?|boulders?|stones?)\b/i,"rock","rock"],
  [/\b(?:gears?|cogs?)\b/i,"gear","gear"], [/\bwheels?\b/i,"wheel","wheel"],
  [/\bwings?\b/i,"wing","wing"], [/\b(?:stars?|sparkles?)\b/i,"star","star"],
  [/\b(?:flags?|checkpoints?|buoys?)\b/i,"flag","flag"],
  [/\b(?:balls?|marble|sphere)\b/i,"ball","ball"],
  [/\b(?:blocks?|boxes|box|crates?|platforms?)\b/i,"block","block"],
  [/\b(?:ramps?|slopes?)\b/i,"ramp","ramp"],
  [/\b(?:plants?|ferns?|kelp|coral|trees?|flowers?)\b/i,"plant","plant"],
  [/\b(?:rings?|hoops?)\b/i,"ring","ring"], [/\b(?:oval|ellipse|circle)\b/i,"ellipse","ellipse"]
]
const roleInks: Record<Role,Ink> = {actor:"ink", decoration:"gray", obstacle:"dark",target:"dark",piece:"ink",platform:"gray"}
const dims: Record<Shape,Point> = {
  rocket:[45,74],boat:[66,40],fish:[72,39],creature:[71,60],house:[88,70],room:[53,48],machine:[78,64],car:[65,37],
  island:[81,42],rock:[27,23],gear:[26,26],wheel:[20,20],wing:[31,25],star:[16,16],flag:[12,19],
  ball:[22,22],block:[32,25],ramp:[61,32],plant:[26,43],ring:[22,26],ellipse:[38,30],ink:[73,65],catalog:[59,54]
}
const gameKinds = new Set<Mechanic>(["launch","dodge","race","steer","collect","guide","explore","assemble","catch","match","stack","balance","cannon","jump","pet","build","sandbox","machine"])
const allPositions: Position[] = ["left","right","above","below","center"]
const rotation = new Map<string,Mechanic[]>()

function interpretName(text:string): Concept | undefined {
  let nearest: {at:number; item:Concept} | undefined
  for (const [pattern,label,shape] of aliases) {
    const result = pattern.exec(text)
    if (result && (nearest === undefined || result.index < nearest.at)) {
      const actual = label === "plant" && /tree/.test(result[0]) ? "tree" : label === "creature" && /dragon|alien/.test(result[0].toLowerCase()) ? result[0].toLowerCase().replace(/s$/,"") : label
      nearest = {at:result.index,item:{label:actual,shape}}
    }
  }
  for (const family of Catalog.families) {
    if (/^(digit|letter)-/.test(family)) continue
    const phrase = family.replaceAll("-"," ")
    const result = new RegExp("\\b"+phrase.replace(/[^a-z0-9 ]/g,"")+"s?\\b","i").exec(text)
    if (result && (nearest === undefined || result.index < nearest.at)) nearest = {at:result.index,item:{label:phrase,shape:"catalog",family}}
  }
  return nearest?.item
}
const concept = (value: string) => interpretName(value) ?? {label:value.slice(0,48) || "Ink creature", shape:"creature" as const}

function seedsFor(text:string, actor: Concept): readonly Mechanic[] {
  if (actor.shape === "rocket") return ["launch","assemble","rise","dodge"] as const
  if (actor.shape === "boat") return ["sail","steer","collect","explore"] as const
  if (actor.shape === "fish") return ["swim","collect","explore"] as const
  if (actor.shape === "creature") return ["flock","pet","explore"] as const
  if (actor.shape === "house") return ["sway","build","explore"] as const
  if (actor.shape === "car") return ["steer","race","assemble"] as const
  return /animate|watch/.test(text) ? ["sway","drift","pulse"] as const : ["drift","pet","explore","collect"] as const
}

function mechanicFor(text:string, actor:Concept, legacy:LegacyScene, previous:Scene|undefined, seed:number): Mechanic {
  const explicit: [RegExp,Mechanic][] = [

    [/physics|playground|sandbox|experiment with gravity/,"sandbox"],
    [/launch|liftoff|lift.?off|blast.?off|thrust|(?:rocket|spacecraft).{0,22}(?:flight|higher|fly)/,"launch"],
    [/assemble|put .{0,18} together|jigsaw|fit .{0,14}pieces|puzzle/,"assemble"],
    [/\b(?:add another room|build (?:a |the )?house|expand (?:the |this )?hous|build rooms)/,"build"],
    [/\b(?:avoid|dodge|weave|obstacles?)\b/,"dodge"],[/\brace\b|time trial/,"race"],
    [/\b(?:gear|cog).*?(?:driv|power|activat|open|grow)/,"drift"],
    [/house.*(?:wheel|mill|gear)|(?:mill|wheel|gear).*house/,"drift"],
    [/\b(?:steer|pilot|drive(?!s? (?:a |the )?(?:gear|plant|wheel|motor|sprout))|navigat\w*)\b/,"steer"],
    [/\b(?:collect|gather|gathering)\b|treasure hunt/,"collect"],
    [/\b(?:jump|hop|leap)\b/,"jump"],[/\b(?:catch|falling)\b/,"catch"],[/\b(?:match|pairs)\b/,"match"],
    [/\b(?:balance|steady|teeter)\b/,"balance"],[/\b(?:stack|stacking|pile|tower of (?:blocks|pieces))\b/,"stack"],
    [/\b(?:explore|find|discover)\b/,"explore"],
    [/\b(?:cannons?|cannonballs?)\b/,"cannon"],[/\b(?:sail|sails|sailing)\b/,"sail"],
    [/\b(?:swim|swimming|underwater)\b/,"swim"],
    [/\b(?:flap|flying|fly|soar|soaring)\b/,"flock"],
    [/powered by|(?:with|has|carrying).*?(?:garden|house|bell|waterwheel|propeller|village)/,"drift"],
    [/\b(?:pet|playable character|bring .* to life|follow me)\b/,"pet"],
    [/machine.*(?:tap|touch|spin|move)|(?:tap|touch).*(?:machine|gears)|turn.*(?:gears|wheel)|build (?:a |an )?(?:machine|robot)/,"machine"]
  ]
  const requested = actor.shape==="fish"&&/swim.*(?:collect|catch|bubble)/.test(text)?"swim":
    explicit.find(([pattern])=>pattern.test(text))?.[1]
  if (requested) return requested
  if (previous) return previous.mechanic
  if(compound(text)&&!["machine","rocket","boat","fish"].includes(actor.shape))return "drift"
  if (actor.shape==="machine") return "machine"
  if (actor.shape==="fish") return "swim"
  if (/\b(?:quiet|peaceful|still|picture|calm)\b/.test(text)) return actor.shape==="boat" ? "sail" : "drift"
  const options = seedsFor(text,actor)
  const last = rotation.get(actor.label)??[]
  const fresh = options.filter(value=>!last.includes(value))
  const recommended = mechanics.find(value=>value===legacy.mechanic)
  if (recommended && fresh.includes(recommended) && /(?:play|animation|game|interact)/.test(text)) return recommended
  return pick(fresh.length?fresh:options,rng(seed ^ hash(actor.label)),"drift")
}

function settingFor(text:string, actor:Concept, mechanic:Mechanic, legacy:LegacyScene, prior?:Scene): Environment {
  if (/underwater|coral|reef|seaweed|aquarium/.test(text) || mechanic==="swim") return "underwater"
  if (/ocean|harbor|sea\b|islands?|lake|river/.test(text) || actor.shape==="boat") return "ocean"
  if (mechanic==="launch" || /space|orbit|planet|starlight/.test(text)) return "space"
  if (/forest|woods|jungle/.test(text)) return "forest"
  if (/mountains?|ridge|volcano/.test(text)) return "mountains"
  if (/garden|field|meadow/.test(text)) return "garden"
  if (/road|street|city/.test(text)||actor.shape==="car") return "road"
  if (mechanic==="machine"||mechanic==="sandbox"||mechanic==="assemble") return "workshop"
  if (/sky|clouds/.test(text)||mechanic==="flock") return "sky"
  if (prior) return prior.environment
  if (/turtle|tortoise/.test(actor.label))return "ocean"
  if(compound(text))return "paper"
  if (actor.shape==="house") return "garden"
  if (["ocean","underwater","space","sky","road","forest","garden","mountains","room"].includes(legacy.setting)) return legacy.setting as Environment
  return "paper"
}

function motion(kind:Motion, rate=1, amount=.7) { return {kind,rate,amount} }
function near(actor:Node, position:Position, w:number):Point {
  const horizontal = actor.width/2+w/2+10
  const delta:Record<Position,Point> = {left:[-horizontal,0],right:[horizontal,0],above:[0,-43],below:[0,38],center:[0,0]}
  const [dx,dy]=delta[position]
  return [clamp(actor.x+dx,21,299),clamp(actor.y+dy,25,171)]
}
function place(text:string): Position {
  if (/\b(left|west)\b/i.test(text)) return "left"
  if (/\b(above|top|north|over)\b/i.test(text)) return "above"
  if (/\b(below|beneath|under|south)\b/i.test(text)) return "below"
  if (/\b(center|middle)\b/i.test(text)) return "center"
  return "right"
}

export function modelComposition(value:unknown): ModelComposition | undefined {
  if (!value||typeof value!=="object") return undefined
  const raw=(value as {objects?:unknown}).objects
  if (!Array.isArray(raw)||raw.length>5) return undefined
  const objects:ModelObject[]=[]
  for (const object of raw as unknown[]) {
    if (!object||typeof object!=="object") return undefined
    const item=object as Record<string,unknown>
    const shape = shapes.find(value=>value===item.shape && value!=="catalog" && value!=="ink")
    const role = (["decoration","target","obstacle"] as const).find(value=>value===item.role)
    const position = allPositions.find(value=>value===item.position)
    const animate = motions.find(value=>value===item.motion)
    if (!shape||!role||!position||(item.motion!==undefined&&!animate)||Object.keys(item).some(k=>!["shape","role","position","motion"].includes(k))) return undefined
    objects.push({shape,role,position,motion:animate})
  }
  return {objects}
}

export function compositionRequest(text:string,subject:string,environment:string) {
  const prompt = `<|im_start|>system
Design the additional pieces for a small monochrome simulation. Return JSON with one to four objects. Choose the relevant object that the player moves toward, avoids, or uses. Do not repeat the main actor. Follow the given location words. Prefer a useful relationship between the objects.
A boat steering past rocks needs a rock obstacle, then a flag target.
A swimming fish near plants can have a swaying plant and floating ring.
Example response {"objects":[{"shape":"plant","role":"decoration","position":"left","motion":"sway"},{"shape":"ring","role":"target","position":"above","motion":"float"}]}
<|im_end|>
<|im_start|>user
`+JSON.stringify({idea:text.replace(/[<>|]/g," ").slice(0,240),subject,environment,shapes:shapes.filter(s=>s!=="ink"&&s!=="catalog"),roles:["decoration","target","obstacle"],positions:allPositions,motions})+
    "\n<|im_end|>\n<|im_start|>assistant\n"
  const quote = (x:string) => JSON.stringify(x), enumStr = (xs:readonly string[]) => xs.map(s=>quote(quote(s))).join(" | ")
  const grammar = [
    'root ::= "{" ws "\\"objects\\"" ws ":" ws "[" ws object (ws "," ws object){0,3} ws "]" ws "}"',
    'object ::= "{" ws "\\"shape\\"" ws ":" ws shape ws "," ws "\\"role\\"" ws ":" ws role ws "," ws "\\"position\\"" ws ":" ws position (ws "," ws "\\"motion\\"" ws ":" ws motion)? ws "}"',
    'shape ::= '+enumStr(shapes.filter(s=>s!=="ink"&&s!=="catalog")),
    'role ::= '+enumStr(["decoration","target","obstacle"]),
    'position ::= '+enumStr(allPositions),
    'motion ::= '+enumStr(motions),
    'ws ::= [ \\t\\r\\n]{0,4}'
  ].join("\n")
  return {prompt,grammar}
}

function makeNode(id:string, representation:Concept, role:Role, position:Point, seed:number, detail?:SketchObject): Node {
  const random=rng(seed^hash(id)), [w,h]=dims[representation.shape]
  const variant=Math.floor(random()*Catalog.variantsPerFamily)
  const block=representation.shape==="catalog"?Catalog.blockId(representation.family??representation.label,variant):null
  let width=w, height=h
  if (detail) {
    const ratio=clamp(detail.ratio,.34,2.8)
    const unit=Math.sqrt(w*h)
    width=clamp(unit*Math.sqrt(ratio),21,127)
    height=clamp(unit/Math.sqrt(ratio),25,113)
  } else {
    const scale=.92+random()*.18
    width*=scale
    height*=scale
  }
  return {
    id,label:representation.label.slice(0,48),role,x:round(position[0]),y:round(position[1]),width:round(width),height:round(height),
    angle:0,layer:role==="actor"?4:role==="piece"?5:0,ink:roleInks[role],
    shape:{kind:representation.shape, detail:representation.shape==="rocket"&&detail?.finHints ? clamp(detail.finHints,2,5) : Math.floor(random()*252)+4,
      ...(block!==null&&representation.shape==="catalog"?{block}:{}),
      ...(detail?.contours.length?{contours:detail.contours}:{})},
    motion:[],body:{type:role==="target"?"sensor":"fixed",gravity:0,bounce:.45},controls:[],awake:true
  }
}

function support(scene:Scene, actor:Node, text:string, drawnShore=false) {
  const tier=levels.indexOf(scene.level), random=rng(scene.seed^0xa16c3), kind = scene.mechanic
  let next=1
  const add = (label:string,shape:Shape,role:Role,p:Point) => {
    const nextNode=makeNode(shape+"-"+next++,{label,shape},role,p,scene.seed)
    if (scene.nodes.length<MAX_OBJECTS) scene.nodes.push(nextNode)
    return nextNode
  }
  const stage = (goal:Stage["goal"],targets:Node[],amount:number,seconds?:number) => {
    const ids=targets.filter(node=>scene.nodes.includes(node)).map(node=>node.id)
    scene.stages.push({goal,targets:ids,amount:ids.length&&goal!=="altitude"?Math.min(ids.length,amount):amount,...(seconds?{seconds}:{})})
  }
  actor.controls=["drag"]
  actor.motion=[motion("float",.7,.4)]
  if (tier===0) { actor.motion=[]; return }
  switch (kind) {
    case "launch": {
      actor.x=clamp(actor.x,105,215); actor.y=round(150-actor.height/2)
      actor.motion=[]; actor.controls=["thrust"]; actor.body={type:"dynamic",gravity:83,bounce:0}
      const pad=add("Launch pad","block","platform",[actor.x,155])
      pad.width=round(actor.width*1.7);pad.height=7
      const marks=[add("Orbit marker","ring","target",[170,103]),add("Outer marker","star","target",[211,59])]
      for (const mark of marks) {mark.layer=-2;mark.ink="light"}
      stage("altitude",[],actor.height*6+110)
      break
    }
    case "sail": case "steer": case "dodge": case "race": case "guide": case "explore": case "collect": {
      const maritime=actor.shape.kind==="boat"&&(kind!=="sail"||/around|through|overhead/.test(text))
      const obstacles = maritime ? drawnShore?0:3 + Number(tier>=3) : /obstacle|dodge|avoid/.test(text)?3:0
      if (maritime) {
        scene.camera="overhead"
        if (actor.shape.contours) {
          const scale=36/Math.max(actor.width,actor.height)
          actor.width=round(actor.width*scale);actor.height=round(actor.height*scale)
        } else {actor.height=28;actor.width=20}
      }
      if (actor.shape.kind==="car") scene.camera="overhead"
      if (kind!=="sail") {
        actor.controls=["steer"];actor.motion=actor.shape.kind==="fish"?[motion("swim",1,1)]:[]
        actor.x=30;actor.y=126
      }
      for (let i=0;i<obstacles;i++) {
        const shape=maritime&&(/island/.test(text)||i%2===0)?"island":"rock"
        const obstacle=add(shape,shape,"obstacle",[85+i*53,55+(i%2)*66+random()*13])
        if (maritime) {obstacle.width=shape==="island"?46+random()*21:23;obstacle.height=shape==="island"?32+random()*10:19}
      }
      if (kind==="sail") {actor.motion=[motion("sway",.9,.35),motion("drift",.27,.92)];break}
      const count=kind==="explore"?4:3, targets=[]
      for(let i=0;i<count;i++) {
        const isFlag=["steer","race","guide"].includes(kind), shape=isFlag?"flag":kind==="collect"?"star":"ring"
        const item=add(isFlag?"Marker":shape,shape,"target",[53+i*(209/(count-1)),i===1?96:153-i*20+random()*9])
        targets.push(item)
      }
      stage(kind==="collect"?"collect":"reach",targets,count,kind==="race"&&/time trial/.test(text)?45:undefined)
      if (/then|after/.test(text)&&/collect|gather/.test(text)&&kind!=="collect") {
        const gifts = [add("Harbor star","star","target",[247,49]),add("Harbor star","star","target",[278,135])]
        stage("collect",gifts,2)
      }
      break
    }
    case "swim":
      actor.controls=["steer","pulse"];actor.motion=[motion("swim",1.7,1),motion("orbit",.38,.8)]
      for(let i=0;i<3+tier;i++){const plant=add("Kelp","plant","decoration",[33+i*246/(2+tier),164+random()*9]);plant.height*=.7+random();plant.motion=[motion("sway",.65+random(),.56)]}
      if (/collect|bubbles|catch/.test(text)) stage("collect",[add("Bubble","ring","target",[222,68]),add("Bubble","ring","target",[75,94])],2)
      break
    case "machine": {
      actor.controls=["toggle"];actor.motion=[];actor.awake=false
      const [a,b,c]=[
        add("Drive wheel","gear","decoration",[actor.x-25,actor.y-11]),
        add("Pinion","gear","decoration",[actor.x+15,actor.y-15]),
        add("Pendulum","gear","decoration",[actor.x+20,actor.y+25])
      ]
      a.width=37;a.height=37;b.width=27;b.height=27;c.width=16;c.height=16
      for(const [index,part] of [a,b,c].entries()){
        part.layer=6;part.awake=false
        part.motion=[index===2?motion("swing",2.3,1.8):motion("spin",index===0?1.25:1.72,index===0?.8:1.1)]
        if(index===1)part.angle=22
        scene.links.push({kind:index===2?"hinge":"mount",from:actor.id,to:part.id,offset:[part.x-actor.x,part.y-actor.y]})
        scene.links.push({kind:"signal",from:actor.id,to:part.id,offset:[0,0]})
      }
      if (/complete|sequence|game/.test(text)) stage("activate",[actor],1)
      break
    }
    case "assemble": case "build": case "match": {
      actor.x=220;actor.y=102;actor.controls=[];actor.motion=[];actor.ink="light"
      const pieces:Node[]=[]
      // Cut the drawing along its long axis. Reconstruct each cut from the
      // same saved contour mesh, avoiding a second copy of the child's ink.
      if(kind==="assemble"&&actor.shape.contours){
        const horizontal=actor.width>actor.height
        const slots=actor.width>60&&actor.height>60?2:4
        const nx=slots===2?2:horizontal?4:1,ny=4/nx
        const w=actor.width/nx,h=actor.height/ny
        const order=[0,1,2,3]
        for(let i=3;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j]!,order[i]!]}
        for(let i=0;i<4;i++){
          const pick=order[i]!
          const piece=add("Ink fitting","block","piece",[41+(pick%2)*57,65+Math.floor(pick/2)*76])
          piece.width=round(Math.max(3,w));piece.height=round(Math.max(3,h));piece.controls=["snap"]
          piece.socket=[round(actor.x+(i%nx+.5-nx/2)*w),round(actor.y+(Math.floor(i/nx)+.5-ny/2)*h)]
          pieces.push(piece)
        }
        stage("fit",pieces,4)
        break
      }
      const fragments = ["nose","cabin","fins","motor"] as const
      const parts:Shape[] = kind==="build"?["room","room","room"]:actor.shape.kind==="rocket"?["rocket","rocket","rocket","rocket"]:["block","ellipse","wing","wheel"]
      for(let i=0;i<parts.length;i++){
        const shape=parts[i]!, p=add(kind==="build"?"Room":kind==="match"?"Matching piece":"Fitting",shape,"piece",[43+(i%2)*50,59+Math.floor(i/2)*70])
        p.width=shape==="room"?42:33;p.height=shape==="room"?39:29;p.controls=["snap"]
        p.socket=kind==="build"?[168+i*46,145]:[actor.x+(i%2===0?-19:19),actor.y+(i<2?-24:21)]
        if (shape === "rocket") {
          const h=actor.height, w=actor.width
          p.shape.fragment=fragments[i]!
          p.label=["Nose cone","Cabin","Fin assembly","Engine"][i]!
          p.socket=[actor.x,round(actor.y+h*[-.364,-.095,.219,.39][i]!)]
          p.width=round(w*[.57,.57,.94,.48][i]!)
          p.height=round(h*[.258,.294,.305,.155][i]!)
        }
        pieces.push(p)
      }
      stage(kind==="match"?"match":"fit",pieces,pieces.length)
      break
    }
    case "sandbox": case "stack": case "balance": case "jump": {
      actor.y=65;actor.controls=["drag","push"];actor.motion=[];actor.body={type:"dynamic",gravity:85,bounce:kind==="sandbox"?.73:.2}
      if (kind==="jump") actor.controls=["jump","steer"]
      const ramp=add("Ramp","ramp","platform",[183,126]);ramp.width=95;ramp.height=38
      const ground=add("Floor","block","platform",[160,171]);ground.width=220;ground.height=8
      const pieces=[]
      for(let i=0;i<3;i++){const part=add("Moveable piece",i===0?"ball":"block","piece",[70+i*47,49+i*13]);part.controls=["drag","push"];part.body={type:"dynamic",gravity:82,bounce:i===0?.72:.1};pieces.push(part)}
      if (kind==="stack") stage("stack",pieces,3)
      if (kind==="balance") stage("balance",[],4)
      if (kind==="jump") stage("reach",[add("Flag","flag","target",[255,149])],1)
      break
    }
    case "cannon": {
      actor.x=85;actor.controls=["puff","drag"];actor.motion=[motion("sway",1,.55)]
      const targets=[add("Floating ring","ring","target",[214,96]),add("Floating ring","ring","target",[258,111]),add("Floating ring","ring","target",[282,85])]
      for(const ring of targets)ring.motion=[motion("float",.8,1)]
      stage("reach",targets,3)
      break
    }
    case "catch": {
      actor.y=151;actor.controls=["steer"];actor.motion=[]
      const items=[]
      for(let i=0;i<4;i++){const drop=add("Drifting star","star","target",[62+i*65,26+i*14]);drop.body={type:"dynamic",gravity:7,bounce:0};drop.motion=[motion("sway",.53,.57)];items.push(drop)}
      stage("catch",items,4)
      break
    }
    case "pet":actor.controls=["steer","pulse"];actor.motion=[motion("walk",2,.9),motion("sway",.6,.4)];break
    case "flock": actor.controls=["steer","pulse"];actor.motion=[motion("flap",2.8,1),motion("orbit",.34,.76)];break
    default:{
      const motionsByKind: Partial<Record<Mechanic,Motion>>={rise:"rise",trail:"trail",bloom:"unfold",unfurl:"unfold",pulse:"pulse",shimmer:"glint",tumble:"tumble",sway:"sway",march:"walk",swirl:"orbit"}
      const behavior = motionsByKind[kind]??(actor.shape.kind==="fish"?"swim":"drift")
      actor.motion=[motion(behavior,.65+.47*random(),.6),motion("float",.46,.39)]
      actor.controls=["drag","pulse"]
    }
  }
}

function buildInitial(intent:Intent, actor:Concept, detail:SketchObject|undefined, text:string,drawnShore=false):Scene {
  const random=rng(intent.seed), kind=mechanicFor(text,actor,intent.legacy,undefined,intent.seed)
  const environment=settingFor(text,actor,kind,intent.legacy)
  const first=makeNode("actor",actor,"actor",[134+random()*44,environment==="ocean"?111:actor.shape==="house"?115:92+random()*18],intent.seed,detail)
  const scene:Scene={
    version:4,engine:ENGINE_VERSION,space:freshSpace(),seed:intent.seed>>>0,subject:actor.label,
    name:"",activity:intent.level!=="low"&&gameKinds.has(kind)?"game":"animation",
    mechanic:intent.level==="low"?"still":kind,level:intent.level,environment,
    camera:kind==="launch"?"follow":/overhead|top.down|bird.s.eye/.test(text)?"overhead":"side",sound:intent.sound&&/sound|chime|audio/.test(text)?"soft":"silent",
    actor:first.id,nodes:[first],links:[],stages:[],
    source:{input:detail&&intent.idea?"mixed":detail||intent.sketch?.handwriting?"sketch":"text",planner:intent.planner,...(intent.sketch?.classifier&&intent.sketch.classifier!=="none"?{vision:intent.sketch.classifier}:{})}
  }
  support(scene,first,text,drawnShore)
  const title:Partial<Record<Mechanic,string[]>>={launch:["Liftoff","Into Orbit","The First Flight"],steer:["Island Passage","The Crossing","Harbor Route"],sail:["Open Water","Quiet Crossing"],swim:["Reef Current","Under the Surface"],machine:["Clockwork","Motion Study"],assemble:["Workshop","Piece by Piece"],sandbox:["Gravity Study","Little Laboratory"],build:["A Room of Its Own","The Extension"]}
  const named=pick(title[scene.mechanic]??["Study","A Small World","Field Notes"],random,"Study")
  scene.name=(scene.subject[0]?.toUpperCase()+scene.subject.slice(1)+" · "+named).slice(0,96)
  return scene
}

function rootNode(scene:Scene) { return scene.nodes.find(node=>node.id===scene.actor)! }
function newId(scene:Scene,base:string) {
  let suffix=1
  while(scene.nodes.some(node=>node.id===base+"-"+suffix))suffix++
  return base+"-"+suffix
}
function addObject(scene:Scene, object:Concept, at:Point, role:Role, detail?:SketchObject, animate?:Motion) {
  if(scene.nodes.length>=MAX_OBJECTS)return undefined
  const node=makeNode(newId(scene,detail?"drawn-"+object.shape:object.shape),object,role,at,scene.seed,detail)
  node.layer=role==="decoration"?2:node.layer
  if (animate) node.motion=[motion(animate,1.08,.8)]
  if (role==="actor")node.controls=["drag","pulse"]
  scene.nodes.push(node)
  return node
}

export type EditCommand =
  {type:"add"; label:string; position:Position; attached?:boolean; anchor?:string} |
  {type:"remove"; id:string} |
  {type:"move"; id:string; to:Point} |
  {type:"activate"; id:string} |
  {type:"power"; id:string; amount:number} |
  {type:"connect"; from:string; to:string; kind:Link["kind"]} |
  {type:"environment"; environment:Environment} |
  {type:"motion"; id:string; kind:Motion; rate:number}

export function applyCommands(prior:Scene, commands:EditCommand[]):Scene {
  const scene:Scene=structuredClone(prior)
  for (const command of commands.slice(0,10)) {
    const node="id" in command ? scene.nodes.find(item=>item.id===command.id) : undefined
    switch(command.type) {
      case "add": {
        const actor = scene.nodes.find(node=>node.id===command.anchor)??rootNode(scene), object=concept(command.label)
        const position=near(actor,command.position,dims[object.shape][0])
        if (object.shape==="room"&&actor.shape.kind==="house") {
          position[1]=actor.y+12
          position[0]=clamp(actor.x+(command.position==="left"?-1:1)*(actor.width*.43+22),25,295)
          const boundary=scene.nodes.filter(node=>node.shape.kind==="room")
          for (const room of boundary) if (Math.abs(room.x-position[0])<28) {
            const side=command.position==="left"?-1:1
            position[0]=clamp(room.x+side*35,22,298)
          }
        }
        const item=addObject(scene,object,position,command.attached?"decoration":"actor",undefined,object.shape==="fish"?"swim":undefined)
        if (!item) break
        if(object.shape==="room"&&actor.shape.kind==="house"&&scene.links.length<24){
          item.controls=[];item.layer=actor.layer-1
          scene.links.push({kind:"mount",from:actor.id,to:item.id,offset:[item.x-actor.x,item.y-actor.y]})
        }
        if (command.attached && scene.links.length<23) {
          item.width=clamp(item.width,12,29);item.height=clamp(item.height,12,26)
          item.layer=actor.layer-1
          const socket:Point = object.shape==="wing"?[-actor.width*.37,0]:object.shape==="wheel"?[actor.width*.23,actor.height*.35]:[0,-actor.height*.41]
          item.x=clamp(actor.x+socket[0],0,WIDTH);item.y=clamp(actor.y+socket[1],0,HEIGHT)
          item.motion=object.shape==="wing"?[motion("flap",2.2,1)]:object.shape==="wheel"?[motion("spin",1,.6)]:[]
          scene.links.push({kind:"mount",from:actor.id,to:item.id,offset:socket})
          if (object.shape==="wing" || object.shape==="wheel") {
            const opposite = addObject(scene,object,[clamp(actor.x-socket[0],0,WIDTH),item.y],"decoration")
            if(opposite){opposite.width=item.width;opposite.height=item.height;opposite.layer=item.layer;opposite.motion=item.motion;opposite.angle=object.shape==="wing"?180:0;scene.links.push({kind:"mount",from:actor.id,to:opposite.id,offset:[-socket[0],socket[1]]})}
          }
        }
        break
      }
      case "remove":
        if (!node||node.id===scene.actor)break
        scene.nodes=scene.nodes.filter(item=>item!==node)
        scene.links=scene.links.filter(link=>link.from!==node.id&&link.to!==node.id)
        scene.stages=scene.stages.flatMap(stage=>{
          const ids=stage.targets.filter(id=>id!==node.id)
          return stage.targets.length&&!ids.length?[]:[{...stage,targets:ids,amount:ids.length?Math.min(ids.length,stage.amount):stage.amount}]
        })
        break
      case "move":
        if(node){node.x=round(clamp(command.to[0],0,WIDTH));node.y=round(clamp(command.to[1],0,HEIGHT))}
        break
      case "activate":
        if(node){node.controls=["toggle"];node.awake=false;if(!node.motion.length)node.motion=[motion("pulse",1.5,.85)]}
        break
      case "power":
        if(node){node.body.gravity=round(clamp(node.body.gravity/command.amount,15,170));for(const stage of scene.stages)if(stage.goal==="altitude")stage.amount=clamp(stage.amount*command.amount,1,1800)}
        break
      case "connect":
        if (scene.nodes.some(item=>item.id===command.from)&&scene.nodes.some(item=>item.id===command.to)&&command.from!==command.to&&scene.links.length<24)
          scene.links.push({kind:command.kind,from:command.from,to:command.to,offset:[0,0]})
        break
      case "environment":scene.environment=command.environment;break
      case "motion":
        if(node){node.motion=[motion(command.kind,clamp(command.rate,.05,6),.85),...node.motion.filter(m=>m.kind!==command.kind)].slice(0,4);node.awake=true}
    }
  }
  if(scene.space)prune(scene.space,scene.nodes.map(n=>n.id))
  return isScene(scene)?scene:prior
}

function edit(prior:Scene,text:string,intent:Intent) {
  const actor=rootNode(prior)
  const find=(phrase:string)=>prior.nodes.find(item=>new RegExp("\\b"+item.label.toLowerCase().replace(/[^a-z0-9 -]/g,"")+"s?\\b").test(phrase))
  const commands:EditCommand[]=[]
  const addition = /\b(?:add|draw|attach|give (?:it|this)|place|put)\s+(.+)/.exec(text)
  const room = /expand|another room|add (?:a )?room/.test(text)
  if (addition || room) {
    const phrases=room?["room"]:addition![1]!.split(/,|\band\b/).slice(0,4)
    const added=new Set<string>()
    for(const phrase of phrases){
      const item=interpretName(phrase)
      if(!item||added.has(item.label)||/village|people live|windmill|water ?wheel|mountain.*(?:back|top)/.test(phrase))continue
      added.add(item.label)
      const anchor = /(?:next to|beside|above|below|of) (.+)/.exec(phrase)?.[1]
      commands.push({type:"add",label:item.label,position:place(room?text:phrase),attached:item.shape==="wing"||item.shape==="wheel"||/\battach\b/.test(text),anchor:anchor?find(anchor)?.id:undefined})
    }
  }
  if (/\b(?:remove|delete|erase)\b/.test(text)){const item=find(text.replace(/^.*?\b(?:remove|delete|erase)\b/,""));if(item)commands.push({type:"remove",id:item.id})}
  if (/\b(?:move|shift)\b/.test(text)) {
    const item=find(text)??actor
    commands.push({type:"move",id:item.id,to:near(item,place(text),10)})
  }
  if (/higher|more thrust|farther/.test(text))commands.push({type:"power",id:actor.id,amount:1.65})
  if (/respond|when.*(?:tap|touch)|turn it on/.test(text))commands.push({type:"activate",id:find(text)?.id??actor.id})
  if (/connect|tether|attach.*together|interact with each other/.test(text)){
    const pair=prior.nodes.filter(node=>node.role==="actor").slice(0,2)
    if(pair.length===2)commands.push({type:"connect",from:pair[0]!.id,to:pair[1]!.id,kind:/tether/.test(text)?"tether":"signal"})
  }
  if (/\b(?:slower|faster|calmer)\b/.test(text))commands.push({type:"motion",id:actor.id,kind:actor.motion[0]?.kind??"float",rate:/faster/.test(text)?2.6:.28})
  if (/set.*(?:in|under|on)|move.*(?:to|into)|change.*(?:landscape|setting)/.test(text))
    commands.push({type:"environment",environment:settingFor(text,concept(actor.label),prior.mechanic,intent.legacy)})
  const scene=applyCommands(prior,commands)
  const modified=scene===prior?structuredClone(prior):scene
  const primary=rootNode(modified)
  if (/turn.*(?:game|playable)|let.*(?:play|steer)|make.*(?:a game|playable)|(?:try|switch to).*(?:collect|explore|dodge|sail|swim)|\b(?:launch|steer|swim|assemble|puzzle|dodge|race|fly)\b/.test(text)&&!commands.some(c=>c.type==="power")) {
    const desired=mechanicFor(text,concept(actor.label),intent.legacy,undefined, intent.seed)
    if(modified.mechanic!==desired && intent.level!=="low"){
      modified.mechanic=desired;modified.activity=gameKinds.has(desired)?"game":"animation";modified.level=intent.level
      // Remove the old course, preserving unrelated subjects and drawn marks.
      const keep=modified.nodes.filter(n=>n.role==="actor"||n.role==="decoration"||n.shape.contours||
        modified.space?.marks.some(m=>m.on===n.id)||modified.space?.parts.some(p=>p.parent===n.id))
      const ids=new Set(keep.map(n=>n.id))
      modified.nodes=keep
      modified.links=modified.links.filter(l=>ids.has(l.from)&&ids.has(l.to))
      if(modified.space)prune(modified.space,[...ids])
      primary.ink="ink";primary.body={type:"fixed",gravity:0,bounce:.45}
      modified.camera="side"
      modified.environment=settingFor(text,concept(actor.label),desired,intent.legacy)
      if(desired==="assemble"&&modified.space)modified.space.turn=0
      // Keep existing objects and their transforms. Add the new objective objects in free slots.
      const p:Point=[primary.x,primary.y]
      const before=new Set(modified.nodes.map(n=>n.id))
      const temp:Scene={...modified,nodes:[],links:[],stages:[]}
      support(temp,primary,text)
      if (!["launch","build","assemble","match"].includes(modified.mechanic)) {primary.x=p[0];primary.y=p[1]}
      if(temp.nodes.length+modified.nodes.length>MAX_OBJECTS)return prior
      const remap=new Map<string,string>([[primary.id,primary.id]])
      for(const item of temp.nodes.slice(0,MAX_OBJECTS-modified.nodes.length)){const old=item.id;if(before.has(item.id))item.id=newId(modified,item.shape.kind);before.add(item.id);remap.set(old,item.id);modified.nodes.push(item)}
      for(const link of temp.links){const from=remap.get(link.from),to=remap.get(link.to);if(from&&to&&modified.links.length<24)modified.links.push({...link,from,to})}
      modified.stages=temp.stages.map(stage=>({...stage,targets:stage.targets.flatMap(id=>remap.get(id)??[])}))
      modified.camera=temp.camera
    }
  }
  const first=modified.nodes.filter(node=>node.role==="actor").length
  mergeSketch(modified,intent.sketch,undefined,true,first)
  return isScene(modified)?modified:prior
}

function captionConcept(sketch:Sketch|undefined,object:SketchObject) {
  const index=sketch?.objects.indexOf(object)
  const label=sketch?.annotations?.find(annotation=>annotation.object===index)?.text
  return label?interpretName(label):undefined
}

function shoreShape(object:SketchObject) {
  const outline=object.contours[0],start=outline?.[0],end=outline?.at(-1)
  return object.ratio>=1.26 && object.contours.length>=2 && start && end && Math.hypot(start[0]-end[0],start[1]-end[1])<.35
}

function mergeSketch(scene:Scene,sketch:Sketch|undefined,primary:SketchObject|undefined,editing:boolean, offset=0,drawnShore=false) {
  if (!sketch) return
  const map = new Map<SketchObject,Node>()
  const candidates=sketch.objects.filter(entry=>entry!==primary)
  const initial=rootNode(scene)
  const sharedScale=!editing && !drawnShore && candidates.length>0 &&
    !["launch","assemble","build","match","sandbox","stack","balance","jump"].includes(scene.mechanic)
  const aspect=sketch.aspect??2, span:Point=[Math.min(218,109*aspect),Math.min(109,218/aspect)]
  const position=(object:SketchObject):Point=>sharedScale?
    [round(160+(object.center[0]-.5)*span[0]),round(101+(object.center[1]-.5)*span[1])]:
    [round(32+object.center[0]*256),round(39+object.center[1]*117)]
  const size=(node:Node,object:SketchObject)=>{
    node.width=round(clamp(object.span[0]*span[0],8,218))
    node.height=round(clamp(object.span[1]*span[1],8,109))
  }
  if (primary && candidates.length && !["launch","assemble","build","match"].includes(scene.mechanic)) {
    const at=position(primary)
    initial.x=at[0];initial.y=at[1]
    if(sharedScale) size(initial,primary)
  }
  if (primary) map.set(primary,initial)
  for(const [index,object] of candidates.entries()){
    if(index>6)break
    const caption=captionConcept(sketch,object)
    const island=caption?.shape==="island"||drawnShore&&shoreShape(object)
    const guessed=island?{label:"Island",shape:"island" as const}:caption??(object.label?interpretName(object.label):undefined)
    const candidate=guessed&&(caption||!(guessed.shape===initial.shape.kind&&(object.candidates[0]?.p??0)<.8))
      ?guessed:{label:"Ink form",shape:"ink" as const}
    const at=object.placement??position(object)
    const role:Role = island&&drawnShore?"obstacle":candidate.shape==="island"||candidate.shape==="plant"?"decoration":"actor"
    const node=addObject(scene,candidate,at,role,object,scene.level==="low"?undefined:candidate.shape==="fish"?"swim":candidate.shape==="creature"?"flap":"float")
    if(node){
      const factor=editing?.72:clamp(.67+Math.max(...object.span)*.34,.66,1)
      node.width=round(node.width*factor);node.height=round(node.height*factor)
      if(sharedScale) size(node,object)
      if (role==="obstacle") {
        const scale=Math.min(1,51/Math.max(node.width,node.height))
        node.width=round(node.width*scale);node.height=round(node.height*scale)
        node.motion=[]
      }
      if(editing && Math.hypot(node.x-initial.x,node.y-initial.y)<22)node.x=clamp(node.x+46+offset*6,20,295)
      if(JSON.stringify(scene).length>MAX_SCENE_BYTES-520) {scene.nodes.pop();break}
      map.set(object,node)
    }
  }
  for(const arrow of sketch.arrows){
    const from=arrow.fromObject===undefined?undefined:map.get(sketch.objects[arrow.fromObject]!)
    const to=arrow.toObject===undefined?undefined:map.get(sketch.objects[arrow.toObject]!)
    if(from&&to&&from!==to&&scene.links.length<24)scene.links.push({kind:"tether",from:from.id,to:to.id,offset:[0,0]})
    else if (from&&!to&&scene.level!=="low"&&from.controls.includes("drag"))from.controls=["steer","pulse"]
  }
}

function clearHarborMarkers(scene:Scene) {
  const obstacles=scene.nodes.filter(node=>node.role==="obstacle"), boat=rootNode(scene)
  const blocked=(x:number,y:number)=>obstacles.some(node=>Math.hypot(
    (x-node.x)/(node.width*.45+boat.width*.26+5),
    (y-node.y)/(node.height*.45+boat.height*.26+5))<1)
  for(const marker of [boat,...scene.nodes.filter(node=>node.role==="target")]) {
    if(!blocked(marker.x,marker.y)) continue
    let point: {x:number;y:number;distance:number}|undefined
    for(let x=14;x<=306;x+=6)for(let y=16;y<=170;y+=6) {
      const distance=Math.hypot(x-marker.x,y-marker.y)
      if((!point||distance<point.distance)&&!blocked(x,y)) point={x,y,distance}
    }
    if(point) { marker.x=point.x; marker.y=point.y }
  }
}

export function compose(intent:Intent):Scene {
  const cue=intent.sketch?.annotations?.find(label=>label.object!==undefined&&/^(FLY|SWIM|FLAP|RACE|JUMP|BUILD|PLAY)$/.test(label.text))?.text
  const text=(intent.idea.trim()||intent.sketch?.handwriting||cue||"").toLowerCase().slice(0,240)
  if(isScene(intent.prior)&&!/^(?:make|create|start) (?:a )?(?:new|another)|^new\b|^replace\b/.test(text))
    return construct(edit(intent.prior,text,intent),text,intent.tools,true)
  const stripped=text.replace(/^(?:(?:please )?(?:make|create|build|show me|draw|animate)\s+)(?:an? |the |me )?/,"")
  const explicit=interpretName(stripped.split(/\b(?:next to|beside|near|with|under|among|around|between|through|past|then)\b/)[0]??"")
  const objects=intent.sketch?.objects??[]
  const drawnConcept=(object:SketchObject)=>captionConcept(intent.sketch,object)??(object.label?interpretName(object.label):undefined)
  const recognized = (explicit && objects.find(object=>drawnConcept(object)?.shape===explicit.shape)) ||
    objects.find(object=>captionConcept(intent.sketch,object)) ||
    (explicit && objects.find(object=>object.candidates.some(candidate=>interpretName(candidate.label)?.shape===explicit.shape&&candidate.p>.15))) ||
    [...objects].sort((a,b)=>Number(Boolean(drawnConcept(b)))-Number(Boolean(drawnConcept(a)))||b.span[0]*b.span[1]-a.span[0]*a.span[1])[0]
  const linked=intent.sketch?.arrows.find(l=>l.fromObject!==undefined&&l.toObject!==undefined)
  const drivenHouse=!!linked&&/house|greenhouse/.test(text)&&/wheel|gear|mill/.test(text)
  const focus=drivenHouse?objects[linked!.toObject!]??recognized:recognized
  const sketchName=focus?drawnConcept(focus):undefined
  const inferred=concept(intent.legacy.subject)
  const preserved=intent.prior&&!isScene(intent.prior)&&!explicit ? concept(intent.prior.subject):undefined
  const customBase=!recognized&&!explicit&&!preserved&&/^(?:an? |the |my )?[a-z-]+(?: [a-z-]+){0,2} (?:with|wearing|carrying) /.test(stripped)&&
    !/^(?:give|add|turn|please|put|attach|hold|tap|play|draw|let|i want|a game|steer|make)/.test(stripped)
  const original=customBase?{label:"Ink creature",shape:"creature" as const}:drivenHouse?concept("house"):explicit??sketchName??preserved??(recognized?{label:"Ink creature",shape:"ink" as const}:inferred)
  if(!recognized&&original.shape==="creature"&&original.label!=="creature"&&!explicit){
    original.label="Ink creature"
  }
  const drawnShore=original.shape==="boat"&&/\bislands?\b/.test(text)&&objects.some(object=>object!==recognized&&shoreShape(object))
  const scene=buildInitial(intent,original,focus,text,drawnShore)
  mergeSketch(scene,intent.sketch,focus,false,0,drawnShore)
  if(drivenHouse){
    const incoming=scene.links.find(l=>l.kind==="tether"&&l.to===scene.actor)
    const wheel=scene.nodes.find(n=>n.id===incoming?.from)
    if(wheel){
      wheel.shape.kind="wheel";wheel.label="Wheel";wheel.role="actor";wheel.motion=[]
      wheel.controls=scene.level==="low"?["drag"]:["drag","pulse"]
    }
  }
  if(drawnShore) clearHarborMarkers(scene)
  const actor=rootNode(scene)
  const extensions=stripped.split(/\b(?:next to|beside|with|and|near|chases|follows|carries)\b/).slice(1,5)
  const edits:EditCommand[]=[]
  for(const [index,part] of extensions.entries()){
    const item=interpretName(part)
    if(!item || /\b(?:eyes?|ears?|tails?|balloons?|lanterns?|lamps?|keys?|clocks? tower|gears?|petals?|antennas?)\b/.test(part) && /\b(?:with|wearing|carrying|using|that)\b/.test(stripped)||
      drivenHouse&&["house","gear","wheel"].includes(item.shape)|| /village|town|city|civilization|houses|cabins|windmill|water ?wheel|vegetables|greenhouse|orbiting|balloons?|wind.up key/.test(part) || /^island|^rock/.test(item.label)&&scene.nodes.some(n=>n.label===item.label))continue
    const position=place(part)!=="right"?place(part):index%2===0?"right":"left"
    if(item.shape==="wing"||item.shape==="wheel") edits.push({type:"add",label:item.label,position,attached:true})
    else if(!scene.nodes.some(node=>node.label===item.label&&node.role==="actor")) {
      const added=addObject(scene,item,near(actor,position,dims[item.shape][0]),"actor",undefined,scene.level==="low"?undefined:item.shape==="fish"?"swim":item.shape==="creature"?"flap":"float")
      if(added&&/chas|follow/.test(text))edits.push({type:"connect",from:actor.id,to:added.id,kind:"follow"})
    }
  }
  if (intent.planner !== "built-in-3" && scene.level !== "low") {
    for (const block of (intent.legacy.parts??[]).slice(0,2)) {
      const family=Catalog.block(block)?.family
      const item=family ? interpretName(family.replaceAll("-"," ")) : undefined
      if (item && ["wing","wheel","gear","plant"].includes(item.shape) && item.label!==actor.label &&
          !edits.some(edit=>edit.type==="add"&&edit.label===item.label))
        edits.push({type:"add",label:item.label,position:"left",attached:true})
    }
  }
  for(const [index,item] of (modelComposition(intent.concept)?.objects??[]).entries()){
    if(scene.nodes.some(node=>node.shape.kind===item.shape)||scene.level==="low")continue
    const anchor=near(actor,item.position,dims[item.shape][0]), representation=concept(item.shape)
    // Model details join the deterministic playfield. Explicit objective routes stay intact.
    const role=item.role==="target"&&scene.stages.length===0?"decoration":item.role
    const node=addObject(scene,{...representation,shape:item.shape},[anchor[0],clamp(anchor[1]+(index%2)*16,18,167)],role,undefined,item.motion)
    if(node&&item.role==="target"&&scene.stages[0]?.goal==="collect"&&scene.stages[0].targets.length<8){scene.stages[0].targets.push(node.id);scene.stages[0].amount++}
  }
  const result=applyCommands(scene,edits)
  if (!isScene(result)) {
    const fallback=buildInitial({...intent,sketch:undefined},{label:"Ink study",shape:"ellipse"},undefined,"quiet")
    if(!isScene(fallback))throw new Error("The scene ran out of space. Try a shorter idea.")
    return fallback
  }
  return construct(result,text,intent.tools,false)
}

export function remember(scene:Scene) {
  const recent=rotation.get(scene.subject)??[]
  rotation.set(scene.subject,[scene.mechanic,...recent.filter(item=>item!==scene.mechanic)].slice(0,2))
  if(rotation.size>48) rotation.delete(rotation.keys().next().value??"")
}
