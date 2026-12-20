import {drawTrails} from "./trails"
import {paintSolids} from "./paper3d"
import {HEIGHT,WIDTH} from "./schema"
import type {Point} from "./schema"
import {hash} from "./math"
import {drawBody,dot,line,oval,palette,polygon,stroke} from "./geometry"
import {pose} from "./simulation"
import type {Simulation} from "./simulation"

const PAPER=palette.paper, LIGHT=palette.light, GRAY=palette.gray, DARK=palette.dark, INK=palette.ink
const wrap = (x:number,n:number) => ((x%n)+n)%n
function horizon(c:CanvasRenderingContext2D,s:Simulation,base:number,height:number,tone:string,phase:number) {
  const points:Point[] = [[0,HEIGHT]]
  const seed=s.recipe.seed%419*.017+phase
  for(let x=0;x<=WIDTH;x+=4) {
    const ridge=height*(Math.abs(Math.sin(x*.013+seed))*.52+Math.abs(Math.sin(x*.039-seed))*.27+Math.abs(Math.sin(x*.092+seed))*.21)
    points.push([x,base-ridge])
  }
  points.push([WIDTH,HEIGHT])
  polygon(c,points,tone)
}
function clouds(c:CanvasRenderingContext2D,s:Simulation,limit=70,offset=0) {
  for(const mark of s.paper.slice(0,6)) {
    const scale=.7+mark.n, y=20+mark.y/HEIGHT*limit+offset, x=wrap(mark.x+(s.reduced?0:s.t*(1.4+mark.n)),WIDTH+44)-22
    const cloud:Point[]=[[-12,2],[-6,2],[-4,-2],[0,-2],[3,-5],[8,-4],[9,-1],[14,0],[18,2]]
    stroke(c,cloud.map(([a,b]):Point=>[x+a*scale,y+b*scale]),LIGHT)
    line(c,[x-10*scale,y+5],[x+13*scale,y+5],"#ededeb")
  }
}
function rings(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string) {
  stroke(c,oval(x,y,rx,ry,32),color,1,true)
}
function launchBackdrop(c:CanvasRenderingContext2D,s:Simulation) {
  const distance=s.altitude
  if(distance>42){
    const starShift=distance*.099
    for(const mark of s.paper.slice(5,85)){
      const x=mark.x,y=wrap(mark.y+starShift,HEIGHT)
      if(y>distance*.55-10)continue
      dot(c,x,y,mark.n>.88?GRAY:LIGHT)
      if(mark.n>.93){line(c,[x-2,y],[x+2,y],GRAY);line(c,[x,y-2],[x,y+2],GRAY)}
    }
    const planet=92+((s.recipe.seed>>>8)%105)
    if(distance>115) {
      const h=45+wrap(distance*.085,89), r=18+(s.recipe.seed%10)
      polygon(c,oval(planet,h,r,r,38),LIGHT,GRAY)
      stroke(c,oval(planet,h+3,r+14,7,32).map(([x,y]):Point=>[x,y+(x-planet)*-.17]),GRAY,1,true)
      line(c,[planet-r*.65,h-3],[planet+r*.55,h-8],PAPER)
    }
    if(distance>350) rings(c,256,45+wrap(distance*.14,96),18,18,LIGHT)
  }
  if(distance<187) {
    const shift = distance*.43
    clouds(c,s,36,shift*.45)
    horizon(c,s,133+shift,25,"#f2f2f0",.2)
    horizon(c,s,159+shift,18,"#e9e9e6",2.3)
    const floor=160+shift
    if(floor<HEIGHT) {
      line(c,[0,floor],[WIDTH,floor],GRAY)
      for(const mark of s.paper.slice(5,51)) dot(c,mark.x,floor+4+mark.y*.15,mark.n>.5?LIGHT:"#f2f2f1")
      const tower=s.homeX-42
      line(c,[tower,floor-62],[tower,floor],GRAY)
      line(c,[tower+6,floor-59],[tower+6,floor],GRAY)
      line(c,[tower,floor-62],[tower+22,floor-62],GRAY)
      for(let y=floor-58;y<floor-3;y+=6)line(c,[tower,y],[tower+6,y+6],LIGHT)
    }
  }
}
function sea(c:CanvasRenderingContext2D,s:Simulation) {
  const overhead=s.recipe.camera==="overhead"
  const baseline=overhead?0:84+s.recipe.seed%14
  if(!overhead){
    clouds(c,s,42)
    horizon(c,s,baseline+3,13,"#f0f0ee",.23)
    const moonX=64+s.recipe.seed%169
    rings(c,moonX,31,13,13,LIGHT)
    line(c,[0,baseline],[WIDTH,baseline],GRAY)
    c.fillStyle="#fafaf9";c.fillRect(0,baseline+1,WIDTH,HEIGHT-baseline-1)
    polygon(c,[[235,baseline],[248,baseline-7],[255,baseline-16],[266,baseline-5],[292,baseline],[314,baseline+4],[239,baseline+4]],LIGHT,GRAY)
    line(c,[271,baseline-14],[271,baseline-3],GRAY)
    dot(c,271,baseline-15,DARK,2)
  } else {
    c.fillStyle="#fafaf9";c.fillRect(0,0,WIDTH,HEIGHT)
  }
  for(const mark of s.paper.slice(0,92)){
    const y=baseline+4+mark.y/HEIGHT*(HEIGHT-baseline-8)
    const x=wrap(mark.x+Math.sin(mark.phase+(s.reduced?0:s.t*1.3))*5,WIDTH)
    const size=2+mark.n*(4+(y-baseline)/(overhead?28:17))
    line(c,[x-size/2,y],[x+size/2,y],mark.n>.76?"#d0d0cd":"#e9e9e6")
  }
}
function reef(c:CanvasRenderingContext2D,s:Simulation) {
  c.fillStyle="#fbfbfa";c.fillRect(0,0,WIDTH,HEIGHT)
  for(let i=0;i<7;i++){
    const x=i*53-18+((s.recipe.seed>>>9)%34)
    const beam:Point[]=[[x,0],[x+13,0],[x+55,114],[x+41,98]]
    polygon(c,beam,i%2===0?"#f3f3f0":"#f6f6f4")
  }
  line(c,[0,15],[WIDTH,15],LIGHT)
  horizon(c,s,196,27,"#ededeb",4)
  horizon(c,s,204,20,"#dfdfdc",2)
  for(const mark of s.paper.slice(0,53)){
    if(mark.n>.77){
      const y=17+wrap(mark.y-(s.reduced?0:s.t*(2+mark.n*6)),142)
      rings(c,mark.x,y,1.5+mark.n*2.2,1.5+mark.n*2.2,mark.n>.94?GRAY:LIGHT)
      dot(c,mark.x-1,y-2,PAPER)
    }else if(mark.y>148)dot(c,mark.x,mark.y,GRAY)
  }
  for(let x=9;x<WIDTH;x+=25){
    const h=8+(x%19), start=181+((x*3)%6)
    stroke(c,[[x,start],[x-3,start-h*.53],[x+2,start-h]],x%3?GRAY:LIGHT)
    stroke(c,[[x,start-6],[x+4,start-10],[x+8,start-11]],LIGHT)
  }
}

function workshop(c:CanvasRenderingContext2D,s:Simulation) {
  for(let y=6;y<HEIGHT;y+=9)for(let x=6;x<WIDTH;x+=9)dot(c,x,y,"#ededeb")
  if(s.mechanic==="assemble"||s.mechanic==="match"){
    for(const y of [39,115]){
      line(c,[21,y],[119,y],LIGHT)
      line(c,[21,y+62],[119,y+62],LIGHT)
    }
    line(c,[141,26],[141,163],LIGHT)
    return
  }
  const floor=165
  line(c,[19,floor],[301,floor],GRAY)
  line(c,[19,floor+7],[301,floor+7],LIGHT)
  for(let x=24;x<311;x+=15)line(c,[x,floor+2],[x-5,floor+6],LIGHT)
  if(s.mechanic==="machine"){
    const a=s.actor, x=a.x,y=a.y
    line(c,[x-36,y+32],[x-36,165],GRAY)
    line(c,[x+36,y+32],[x+36,165],GRAY)
    for(let i=0;i<6;i++){const dy=58+i*14;line(c,[25,dy],[51,dy],LIGHT);dot(c,36+i%2*4,dy,GRAY)}
    for(let i=0;i<3;i++)rings(c,269,78+i*18,6+i*2,5+i*2,LIGHT)
  }
}
function sideLandscape(c:CanvasRenderingContext2D,s:Simulation) {
  const env=s.recipe.environment, ground=env==="forest"?146:157
  clouds(c,s)
  horizon(c,s,146,28,"#f2f2ef",1.2)
  horizon(c,s,166,19,"#e9e9e6",2.1)
  if(env==="road") {
    polygon(c,[[0,142],[320,124],[320,168],[0,184]],LIGHT)
    for(let x=0;x<320;x+=20)line(c,[x,166-x*.052],[x+10,165-x*.052],PAPER)
  } else if(env==="forest"||env==="garden"||env==="mountains") {
    for(const mark of s.paper.slice(0,25)){
      if(env==="forest"||env==="garden"&&mark.n>.7){
        const y=ground+mark.y*.078, x=mark.x, h=12+mark.n*22
        polygon(c,[[x-5,y],[x,y-h],[x+5,y],[x+2,y],[x+1,y+4],[x-1,y+4],[x-2,y]],mark.n>.8?GRAY:LIGHT)
      }
      if(mark.n>.3)line(c,[mark.x,ground+mark.y*.18],[mark.x+2,ground+mark.y*.18-2],mark.n>.75?GRAY:LIGHT)
    }
    line(c,[17,ground+8],[304,ground+8],LIGHT)
  }else if(env==="room"){
    line(c,[0,146],[320,146],GRAY)
    for(let x=-15;x<320;x+=34)line(c,[x,192],[x+20,146],LIGHT)
    const w=55, x=s.recipe.seed%2===0?28:237
    stroke(c,[[x,52],[x+w,52],[x+w,102],[x,102]],LIGHT,1,true)
    line(c,[x+w/2,52],[x+w/2,102],LIGHT);line(c,[x,77],[x+w,77],LIGHT)
  }
}
function backdrop(c:CanvasRenderingContext2D,s:Simulation) {
  c.fillStyle=PAPER;c.fillRect(0,0,WIDTH,HEIGHT)
  if(s.mechanic==="launch"){launchBackdrop(c,s);return}
  switch(s.recipe.environment){
    case "ocean":sea(c,s);break
    case "underwater":reef(c,s);break
    case "workshop":workshop(c,s);break
    case "space":{
      for(const mark of s.paper.slice(2,64)){dot(c,mark.x,mark.y,mark.n>.81?GRAY:LIGHT);if(mark.n>.96)dot(c,mark.x-2,mark.y,GRAY)}
      polygon(c,oval(242,57,22,22,30),LIGHT,GRAY)
      stroke(c,oval(242,58,39,8).map(([x,y]):Point=>[x,y+(x-242)*.15]),GRAY,1,true)
      break
    }
    case "paper":
      for(let x=11;x<WIDTH;x+=14)for(let y=11;y<HEIGHT;y+=14)dot(c,x,y,"#eee")
      break
    default:sideLandscape(c,s)
  }
}

const backdropCache = new WeakMap<Simulation,HTMLCanvasElement>()
function staticBackground(c:CanvasRenderingContext2D,s:Simulation) {
  if (typeof document==="undefined"||["ocean","underwater","sky"].includes(s.recipe.environment)||s.mechanic==="launch") {
    backdrop(c,s)
    return
  }
  let cache=backdropCache.get(s)
  if(!cache){
    cache=document.createElement("canvas");cache.width=WIDTH;cache.height=HEIGHT
    const context=cache.getContext("2d")
    if(context){backdrop(context,s);backdropCache.set(s,cache)}
  }
  c.drawImage(cache,0,0)
}

export function paint(c:CanvasRenderingContext2D,s:Simulation) {
  c.imageSmoothingEnabled=false
  staticBackground(c,s)
  drawTrails(c,s)
  c.save()
  const objective = s.recipe.stages[s.stage]
  if(objective?.goal==="reach"&&s.recipe.camera==="overhead"){
    let previous:Point|undefined
    for(const id of objective.targets){
      const body=s.byId.get(id)
      if(!body)continue
      const at:Point=[body.x,body.y]
      if(previous){
        const from=previous, dx=at[0]-from[0], dy=at[1]-from[1], length=Math.hypot(dx,dy)
        for(let i=8;i<length-6;i+=6)dot(c,from[0]+dx*i/length,from[1]+dy*i/length,"#ddd")
      }
      previous=at
    }
  }
  for (const link of s.recipe.links){
    if(link.kind!=="tether")continue
    const a=s.byId.get(link.from),b=s.byId.get(link.to)
    if(!a||!b)continue
    const start=pose(s,a),end=pose(s,b)
    stroke(c,[start,[(start[0]+end[0])/2,(start[1]+end[1])/2+7],end],GRAY)
  }
  if(s.recipe.space&&!(s.mechanic==="assemble"&&s.actor.spec.shape.contours)){
    for(const b of s.bodies)if(b.spec.socket&&!b.placed)drawBody(c,s,b,b.spec.socket,true)
  }
  if(!paintSolids(c,s))for(const b of [...s.bodies].sort((a,b)=>a.spec.layer-b.spec.layer)){
    if(b.reached&&b.spec.role==="target"&&b.spec.shape.kind!=="ring") {
      rings(c,b.x,b.y,5,5,GRAY)
      continue
    }
    if(s.mechanic==="launch"&&b!==s.actor){
      if(b.spec.role==="target"&&s.altitude<35)continue
      if(b.spec.role==="platform"&&s.altitude>97)continue
    }
    const position=pose(s,b)
    if(s.mechanic==="launch"&&b.spec.role==="platform")position[1]+=s.altitude*.43
    if(b.spec.socket&&!b.placed)drawBody(c,s,b,b.spec.socket,true)
    if(b.spec.shape.kind==="catalog"&&c.canvas?.width===WIDTH&&b.angle) {
      c.save();c.translate(position[0],position[1]);c.rotate(b.angle);drawBody(c,s,b,[0,0]);c.restore()
    }else drawBody(c,s,b,position)
  }
  for(const e of s.effects){
    const r=e.kind==="wake"?3+(1.6-e.life)*4:1+(1-e.life)*8
    if(e.kind==="puff"){
      const shade=e.life>.3?GRAY:LIGHT
      for(let i=0;i<3;i++)dot(c,e.x+(hash(String(i+s.tick))%9)-4,e.y+i*3,shade)
    } else rings(c,e.x,e.y,r,e.kind==="wake"?r*.32:r,e.life>.4?GRAY:LIGHT)
  }
  for(const dart of s.darts){dot(c,dart.x,dart.y,INK,3);line(c,[dart.x-4,dart.y],[dart.x-2,dart.y],GRAY)}
  c.restore()
}
