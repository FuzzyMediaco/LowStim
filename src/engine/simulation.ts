import {course,onShore} from "./trails"
import {drivers,owner,runRules,toggle} from "./behavior"
import type {Drivers} from "./behavior"
import {HEIGHT,WIDTH,levels} from "./schema"
import type {Scene,Link,Node,Point,Stage} from "./schema"
import {clamp,distance,hash,rng} from "./math"

export const STEP = 1/60
export type Body = {
  spec:Node; x:number; y:number; px:number; py:number; vx:number; vy:number
  shapeX:number; shapeY:number; angle:number; scale:number; phase:number
  active:boolean; placed:boolean; reached:boolean; grounded:boolean; hit:number; pulse:number
}
type Pointer = {id:string; start:Point; last:Point; offset:Point; moved:boolean}
type Effect = {x:number;y:number;vx:number;vy:number;life:number;kind:"ring"|"wake"|"puff"|"spark"}
type Dart = {x:number;y:number;vx:number;vy:number;life:number}
type Mark = {x:number;y:number;n:number;phase:number}
export type Simulation = {
  recipe:Scene; drivers:Drivers; turn:number; actor:Body; bodies:Body[]; byId:Map<string,Body>; mounts:Link[]
  mechanics:Scene["mechanic"]; mechanic:Scene["mechanic"]; intensity:number; random:()=>number; paper:Mark[]
  x:number; y:number; homeX:number; homeY:number; t:number; timeScale:number; carry:number; tick:number
  effects:Effect[]; darts:Dart[]; pointer:Pointer|undefined; target:Point|undefined; thrust:boolean; started:boolean
  stage:number; stageTime:number; progress:number; touched:Set<string>; complete:boolean; expired:boolean
  altitude:number; flightSpeed:number; gravityScale:number; reduced:boolean; event:number; quiet:boolean
}

function scenery(seed:number) {
  const random=rng(seed^0x7c24d0)
  return Array.from({length:116},()=>({x:random()*WIDTH,y:random()*HEIGHT,n:random(),phase:random()*Math.PI*2}))
}

function linkOrder(links:Link[]) {
  const anchored=links.filter(link=>link.kind==="mount"||link.kind==="hinge"||link.kind==="follow")
  const source=new Map(anchored.map(link=>[link.to,link]))
  const result:Link[]=[]
  const done=new Set<string>()
  function visit(link:Link) {
    if(done.has(link.to))return
    done.add(link.to)
    const parent=source.get(link.from)
    if(parent)visit(parent)
    result.push(link)
  }
  for(const link of anchored)visit(link)
  return result
}

export function start(scene:Scene,reduced=false):Simulation {
  const bodies=scene.nodes.map(spec=>({
    spec,x:spec.x,y:spec.y,px:spec.x,py:spec.y,vx:0,vy:0,shapeX:1,shapeY:1,angle:spec.angle*Math.PI/180,scale:1,phase:0,
    active:spec.awake,placed:false,reached:false,grounded:false,hit:0,pulse:0
  }))
  const byId=new Map(bodies.map(body=>[body.spec.id,body])), actor=byId.get(scene.actor)!
  const intensity=levels.indexOf(scene.level)
  return {recipe:scene,drivers:drivers(scene),turn:scene.space?.turn??0,actor,bodies,byId,mounts:linkOrder(scene.links),mechanics:scene.mechanic,mechanic:scene.mechanic,intensity,
    random:rng(scene.seed^0x2947836),paper:scenery(scene.seed),x:actor.x,y:actor.y,homeX:actor.x,homeY:actor.y,
    t:0,timeScale:intensity===0?.36:.62+.125*intensity,carry:0,tick:0,
    effects:[],darts:[],pointer:undefined,target:undefined,thrust:false,started:false,
    stage:0,stageTime:0,progress:0,touched:new Set(),complete:false,expired:false,altitude:0,flightSpeed:0,gravityScale:1,reduced,event:0,quiet:intensity===0}
}

export function setReduced(s:Simulation,value:boolean) {s.reduced=value}
const at = (b:Body):Point => [b.x,b.y]
const near = (p:Point,b:Body,padding=0) =>
  Math.abs(p[0]-b.x)<=b.spec.width*.5+padding&&Math.abs(p[1]-b.y)<=b.spec.height*.5+padding
function stage(s:Simulation) {return s.recipe.stages[s.stage]}
function hitTest(s:Simulation,p:Point) {
  let best: Body|undefined, score=Infinity
  for(const body of s.bodies) {
    if(!body.spec.controls.length||body.placed||body.reached||!near(p,body,8))continue
    const ranking=distance(at(body),p)-body.spec.layer*2
    if(ranking<score){best=body;score=ranking}
  }
  return best
}

function signal(s:Simulation,source:Body,active:boolean) {
  const seen=new Set<string>([source.spec.id]), queue=[source.spec.id]
  for(let i=0;i<queue.length;i++) {
    for(const link of s.recipe.links) {
      if(link.kind!=="signal"||link.from!==queue[i]||seen.has(link.to))continue
      seen.add(link.to);queue.push(link.to)
      const body=s.byId.get(link.to)
      if(body){body.active=active;body.pulse=.4}
    }
  }
}

function feedback(s:Simulation,x:number,y:number,kind:Effect["kind"]="ring") {
  if (s.reduced || s.quiet) return
  s.effects.push({x,y,vx:0,vy:0,life:kind==="wake"?1.6:.64,kind})
  if(s.effects.length>36)s.effects.shift()
}
function beep(s:Simulation){if(s.recipe.sound==="soft")s.event++}

export function press(s:Simulation,point:{x:number;y:number}) {
  const p:Point=[point.x,point.y]
  if(s.expired)Object.assign(s,start(s.recipe,s.reduced))
  const actor=s.actor
  const d=s.drivers
  const id=point.x>=0&&point.x<WIDTH&&point.y>=0&&point.y<HEIGHT?d.pick?.(Math.floor(point.y)*WIDTH+Math.floor(point.x)):undefined
  let picked=id?s.byId.get(owner(d,id)):undefined
  if(picked?.placed||picked?.reached||!picked?.spec.controls.length)picked=undefined
  picked??=hitTest(s,p)
  if(id&& !s.quiet){
    d.contact=id
    if(id!==picked?.spec.id)toggle(d,id)
    if(d.parent.has(id)&&owner(d,id)!==picked?.spec.id)toggle(d,owner(d,id))
  }
  if(!picked&&actor.spec.controls.includes("steer")&&!id)picked=actor
  if(!picked)return
  if(!s.quiet)toggle(d,picked.spec.id)
  const current=picked.spec.controls
  s.pointer={id:picked.spec.id,start:p,last:p,offset:[p[0]-picked.x,p[1]-picked.y],moved:false}
  s.started=true
  if (current.includes("steer"))s.target=p
  if (current.includes("thrust"))s.thrust=true
  if (current.includes("toggle")){picked.active=!picked.active;signal(s,picked,picked.active);if(picked.active){s.touched.add(picked.spec.id);beep(s)}}
  if (current.includes("jump")&&(picked.grounded||picked.y>=137||s.tick<2)){picked.vy=-88;picked.grounded=false}
  if (current.includes("pulse")){picked.pulse=.85;feedback(s,picked.x,picked.y)}
  if (current.includes("push")&&!picked.grounded){picked.vx+=p[0]>picked.x?-26:26;picked.vy-=13}
  if (current.includes("puff")) {
    const velocity=p[0]<picked.x?-83:83
    s.darts.push({x:picked.x+Math.sign(velocity)*16,y:picked.y-3,vx:velocity,vy:-7,life:2.7})
    if(s.darts.length>10)s.darts.shift()
    feedback(s,picked.x+Math.sign(velocity)*14,picked.y-3,"puff")
    beep(s)
  }
}
export function move(s:Simulation, point:{x:number;y:number}) {
  const pointer=s.pointer
  if(!pointer)return
  const body=s.byId.get(pointer.id)
  if(!body)return
  const p:Point=[point.x,point.y]
  if(distance(p,pointer.start)>3)pointer.moved=true
  if(body.spec.controls.includes("steer"))s.target=p
  if(body.spec.controls.includes("drag")||body.spec.controls.includes("snap")) {
    const x=clamp(p[0]-pointer.offset[0],9,WIDTH-9), y=clamp(p[1]-pointer.offset[1],8,HEIGHT-12)
    if(pointer.moved){body.vx=clamp((p[0]-pointer.last[0])*7,-102,102);body.vy=clamp((p[1]-pointer.last[1])*7,-108,108);body.x=x;body.y=y}
  }
  pointer.last=p
}
export function release(s:Simulation,point:{x:number;y:number}) {
  s.drivers.contact=""
  if(!s.pointer)return
  const body=s.byId.get(s.pointer.id)
  move(s,point)
  if(body?.spec.socket&&s.pointer.moved&&distance(at(body),body.spec.socket)<27){
    [body.x,body.y]=body.spec.socket;body.placed=true;body.vx=0;body.vy=0
    feedback(s,body.x,body.y)
    beep(s)
  }
  if(body?.spec.controls.includes("steer")&&!s.pointer.moved)s.target=[point.x,point.y]
  const edit = body && s.pointer.moved && body.spec.controls.includes("drag") && body.spec.body.type==="fixed" &&
    s.recipe.activity==="animation" ? {id:body.spec.id,to:at(body)} : undefined
  if(s.recipe.space&&s.thrust&&s.altitude<.3&&s.flightSpeed<14)s.flightSpeed=16
  s.pointer=undefined
  s.thrust=false
  return edit
}
export function cancel(s:Simulation) {
  s.drivers.contact=""
  s.pointer=undefined
  s.thrust=false
  s.target=undefined
}

function animate(s:Simulation,b:Body,d:number) {
  if(!b.active)return
  b.phase+=d
  b.shapeX=1; b.shapeY=1; b.scale=1
  b.angle=b.spec.angle*Math.PI/180
  const strength=s.reduced?.14:s.quiet?0:1
  if(b.pulse>0)b.pulse=Math.max(0,b.pulse-d*1.6)
  for(const motion of b.spec.motion) {
    const phase=b.phase*motion.rate
    const a=motion.amount*strength
    switch(motion.kind) {
      case "spin":b.angle+=(b.spec.angle>0?-1:1)*phase*a;break
      case "swing":b.angle+=Math.sin(phase)*a*.26;break
      case "swim":b.angle+=Math.sin(phase*3)*a*.12;b.shapeY+=Math.sin(phase*4)*a*.046;break
      case "flap":b.shapeY+=Math.sin(phase*3)*a*.13;break
      case "walk":b.shapeY-=Math.abs(Math.sin(phase*4))*a*.07;break
      case "pulse":b.scale+=Math.sin(phase*3)*a*.095;break
      case "unfold":b.scale+=Math.sin(phase*2)*a*.15;break
      case "tumble":b.angle+=phase*a*.27;break
      case "sway":b.angle+=Math.sin(phase*2)*a*.15;break
      case "spring":b.shapeY+=Math.exp(-(phase%3))*Math.sin(phase*8)*a*.19;break
      case "glint":b.scale+=Math.sin(phase*2)*a*.027;break
      case "trail":if(s.tick%23===0&&b.spec.role==="actor")feedback(s,b.x-b.spec.width*.38,b.y,"wake");break
      default:break
    }
  }
  b.scale+=b.pulse*.071
}
export function pose(s:Simulation,b:Body):Point {
  let x=b.x, y=b.y
  if(b.active)for(const m of b.spec.motion){
    const a=m.amount*(s.reduced?.12:s.quiet?0:1), p=b.phase*m.rate+(hash(b.spec.id)%31)*.13
    if(m.kind==="orbit"&&!s.started){x+=Math.sin(p)*27*a;y+=Math.cos(p*1.1)*9*a}
    if(m.kind==="float")y+=Math.sin(p*2)*5*a
    if(m.kind==="sway")y+=Math.sin(p)*3*a
    if(m.kind==="drift"&&!s.started){x+=Math.sin(p)*17*a;y+=Math.sin(p*1.3)*9*a}
    if(m.kind==="rise")y-=Math.sin(p*.73)*26*a
    if(m.kind==="walk")y-=Math.abs(Math.sin(p*4))*3*a
  }
  return [x,y]
}

function sail(s:Simulation, b:Body,d:number) {
  const route=course(s,b),target=s.target??route
  if(!target||(!route&&!b.spec.controls.includes("steer")))return
  if(route)s.started=true
  const dx=target[0]-b.x,dy=target[1]-b.y,gap=Math.hypot(dx,dy)
  if(gap<2){s.target=undefined;return}
  if(s.recipe.space&&s.target&&(target[0]<9||target[0]>311||target[1]<12||target[1]>174))s.target=[clamp(target[0],9,311),clamp(target[1],12,174)]
  const speed=route?24:(s.recipe.mechanic==="race"?67:45)+s.intensity*5
  const travel=Math.min(speed*d,gap), proposed:Point=[clamp(b.x+travel*dx/gap,9,311),clamp(b.y+travel*dy/gap,12,174)]
  if (s.recipe.camera==="overhead" && s.recipe.mechanic!=="jump") b.angle=Math.atan2(dy,dx)+Math.PI/2
  const blocked=(p:Point)=>s.bodies.find(other=>other.spec.role==="obstacle"&&
    (s.recipe.space&&other.spec.shape.kind==="island"&&other.spec.shape.contours?
      onShore(p,other,Math.min(b.spec.width,b.spec.height)*.26):
    Math.hypot((p[0]-other.x)/(other.spec.width*.45+b.spec.width*.26),(p[1]-other.y)/(other.spec.height*.45+b.spec.height*.26))<1))
  const block=blocked(proposed)
  if(block){
    // In a concave inlet the direction away from the island's centroid can
    // point into land. Keep the last clear point, sliding along a clear axis.
    if(s.recipe.space&&block.spec.shape.kind==="island"&&block.spec.shape.contours){
      if(proposed[0]!==b.x&&!blocked([proposed[0],b.y]))b.x=proposed[0]
      else if(proposed[1]!==b.y&&!blocked([b.x,proposed[1]]))b.y=proposed[1]
      else s.target=undefined
      if(!b.hit){b.hit=.32;feedback(s,b.x,b.y)}
      return
    }
    const dx=proposed[0]-block.x,dy=proposed[1]-block.y
    const delta=Math.max(.1,Math.hypot(dx,dy))
    b.x=clamp(b.x+dx/delta*d*20,9,311);b.y=clamp(b.y+dy/delta*d*16,12,174)
    if(!b.hit){b.hit=.32;feedback(s,b.x,b.y)}
  }else {
    b.x=proposed[0]
    if(b.spec.body.type!=="dynamic")b.y=proposed[1]
    if(s.tick%12===0&&s.recipe.environment==="ocean")feedback(s,b.x,b.y+7,"wake")
  }
}
function launch(s:Simulation,d:number) {
  const b=s.actor
  const gravity=b.spec.body.gravity||83
  s.flightSpeed=clamp(s.flightSpeed+(s.thrust?191-gravity:-gravity*(s.altitude>40?1.8:1))*d,-249,164)
  s.altitude=Math.max(0,s.altitude+s.flightSpeed*d)
  if(!s.altitude)s.flightSpeed=0
  b.y=s.homeY-Math.min(68,s.altitude*.54)
  b.x=s.homeX+Math.sin(s.t*.75)*Math.min(6,s.altitude*.015)
  if(s.thrust&&s.tick%5===0)feedback(s,b.x,b.y+b.spec.height*.46,"puff")
}
function gravity(s:Simulation,b:Body,d:number) {
  if(b.spec.body.type!=="dynamic"||b.placed||s.pointer?.id===b.spec.id||s.mechanic==="launch"&&b===s.actor)return
  const r=b.spec.height*.5, w=b.spec.width*.47
  b.vy=clamp(b.vy+b.spec.body.gravity*s.gravityScale*d,-200,200)
  b.grounded=false
  b.x+=b.vx*d;b.y+=b.vy*d
  let surface=168
  for (const c of s.bodies) {
    if(c===b||c.spec.role==="target"||c.spec.role==="decoration")continue
    if(c.spec.role!=="platform"&&c.spec.body.type!=="dynamic")continue
    if(Math.abs(c.x-b.x)>=c.spec.width*.49+w)continue
    let top=c.y-c.spec.height*.5
    if(c.spec.shape.kind==="ramp")top=c.y+c.spec.height*(.4-clamp((b.x-c.x)/c.spec.width+.5,0,1))
    if(b.py+r<=top+2&&b.y+r>=top&&b.vy>=0)surface=Math.min(top,surface)
  }
  if(b.y+r>=surface&&b.vy>=0) {
    b.y=surface-r
    const impact=b.vy
    b.vy=impact<9?0:-impact*b.spec.body.bounce
    b.grounded=impact<9
    b.vx*=b.grounded?.87:.92
    if(impact>35){b.hit=.22;feedback(s,b.x,b.y+r)}
    const ramp=s.bodies.find(item=>item.spec.shape.kind==="ramp"&&Math.abs(item.x-b.x)<item.spec.width/2&&surface<168)
    if(ramp&&Math.abs(b.vx)<34)b.vx-=11
  }
  if(b.x<w||b.x>WIDTH-w){b.x=clamp(b.x,w,WIDTH-w);b.vx=-b.vx*.4}
  b.y=clamp(b.y,8,HEIGHT-r)
}
function anchors(s:Simulation,d:number) {
  for(const link of s.mounts) {
    const a=s.byId.get(link.from),b=s.byId.get(link.to)
    if(!a||!b)continue
    const [x,y]=link.offset
    if(link.kind==="follow") {
      const dx=a.x+x-b.x,dy=a.y+y-b.y, gap=Math.hypot(dx,dy)
      if(gap>22){b.x+=dx*d*.86;b.y+=dy*d*.86}
    } else {
      const phase=link.kind==="hinge"&&b.active&&!s.reduced?Math.sin(b.phase*2.2)*.36:0
      const angle=a.angle+phase, co=Math.cos(angle),sin=Math.sin(angle)
      const pivot=pose(s,a)
      b.x=pivot[0]+x*co-y*sin;b.y=pivot[1]+x*sin+y*co
      if(link.kind==="hinge")b.angle=angle
    }
  }
}
function mark(s:Simulation,b:Body) {
  if(b.reached)return
  b.reached=true;s.touched.add(b.spec.id);feedback(s,b.x,b.y)
}
function goals(s:Simulation,d:number) {
  const objective=stage(s)
  if(!objective||!s.started||s.complete||s.expired)return
  s.stageTime+=d
  const targets=objective.targets.flatMap(id=>s.byId.get(id)??[])
  const root=s.actor
  if (objective.goal==="reach"||objective.goal==="collect"||objective.goal==="catch") {
    for(const body of targets) {
      if(!body.reached&&s.mechanic!=="cannon"&&Math.hypot(root.x-body.x,root.y-body.y)<Math.max(13,Math.min(26,root.spec.width*.29+body.spec.width*.27)))mark(s,body)
      if(objective.goal==="catch"&&body.grounded&&!body.reached){body.y=20;body.px=body.x;body.py=20;body.vy=0}
    }
    s.progress=targets.filter(body=>body.reached).length
  } else if (objective.goal==="altitude") s.progress=Math.max(s.progress,Math.floor(s.altitude))
  else if (objective.goal==="fit"||objective.goal==="match") s.progress=targets.filter(body=>body.placed).length
  else if (objective.goal==="activate")s.progress=targets.filter(body=>s.touched.has(body.spec.id)).length
  else if (objective.goal==="balance")s.progress=Math.abs(root.vy)<14?s.progress+d:0
  else if (objective.goal==="stack")s.progress=targets.filter(body=>body.grounded&&body.y+body.spec.height*.5<148).length
  if(s.progress>=objective.amount) {
    s.stage++;s.stageTime=0;s.progress=0
    if(s.stage>=s.recipe.stages.length){s.complete=true;beep(s)}
  } else if(objective.seconds&&s.stageTime>objective.seconds) s.expired=true
}
function tick(s:Simulation) {
  const d=STEP*s.timeScale
  s.t+=d
  s.tick++
  for (const b of s.bodies){b.px=b.x;b.py=b.y;if(b.hit>0)b.hit=Math.max(0,b.hit-d);animate(s,b,d)}
  sail(s,s.actor,d)
  if(s.mechanic==="launch"&&s.started)launch(s,d)
  for(const b of s.bodies)gravity(s,b,d)
  anchors(s,d)
  for(const dart of s.darts){
    dart.x+=dart.vx*d;dart.y+=dart.vy*d;dart.vy+=7*d;dart.life-=d
    const victim=s.bodies.find(body=>body.spec.role==="target"&&!body.reached&&near([dart.x,dart.y],body,4))
    if(victim){mark(s,victim);dart.life=0}
  }
  s.darts=s.darts.filter(item=>item.life>0&&item.x>0&&item.x<WIDTH)
  for(const effect of s.effects){effect.x+=effect.vx*d;effect.y+=effect.vy*d;effect.life-=d}
  s.effects=s.effects.filter(effect=>effect.life>0)
  runRules(s,d)
  goals(s,d)
  s.x=s.actor.x;s.y=s.actor.y
}
export function step(s:Simulation,seconds:number) {
  if(!Number.isFinite(seconds)||seconds<=0)return
  s.carry+=Math.min(seconds,.1)
  for(let i=0;i<7&&s.carry+1e-10>=STEP;i++){
    tick(s);s.carry=Math.max(0,s.carry-STEP)
  }
}

export function hint(s:Simulation) {
  if(s.expired)return "Tap to try the course again"
  if(s.complete)return s.recipe.mechanic==="launch"?"Orbit reached":"Complete"
  const feedback: Partial<Record<Scene["mechanic"],string>> = {
    launch:"Hold the rocket to fly",steer:"Drag to steer around the islands",dodge:"Steer around the obstacles",
    sail:"Drag to sail",collect:"Move through the marked objects",swim:"Drag to guide the fish",
    machine:s.actor.active?"Tap to stop the machine":"Tap the machine to start it",
    assemble:"Fit the pieces into the outlines",build:"Drag a room to an open foundation",
    match:"Match each piece to an outline",sandbox:"Drag and release any piece",jump:"Tap to jump, drag to move",
    cannon:"Tap the ship to fire at the rings",race:"Steer through the markers",catch:"Move under the falling stars",
    stack:"Drag the pieces onto the stack",balance:"Keep the pieces steady",guide:"Guide it through the markers",
    explore:"Move through the scene to find the markers"
  }
  if(s.recipe.space&&!s.quiet&&!s.complete&&!feedback[s.mechanic]){
    if(s.drivers.links.some(d=>d.rule.when==="ink"))return "Draw on a surface to make it grow"
    if(s.drivers.links.some(d=>d.rule.when==="tap"))return "Tap to start or reverse"
    if(s.drivers.links.some(d=>d.rule.when==="hold"))return "Hold to bring it to life"
    if(s.actor.spec.controls.includes("steer"))return "Drag to guide"
  }
  return feedback[s.mechanic]??""
}
export function statusLabel(s:Simulation) {
  if(s.mechanic==="launch"&&s.altitude>=12)return Math.round(s.altitude)+" m"
  const current:Stage|undefined=stage(s)
  if(!current||!s.started||current.goal==="balance")return ""
  return Math.floor(s.progress)+" of "+current.amount+(current.seconds?" · "+Math.max(0,Math.ceil(current.seconds-s.stageTime))+" s":"")
}
