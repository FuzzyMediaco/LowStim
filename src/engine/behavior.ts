import type {Simulation} from "./simulation"
import type {Action,Rule,Scene} from "./schema"
import {clamp} from "./math"

type Drive={rule:Rule;amount:number;phase:number}
export type Drivers={
  active:Set<string>; links:Drive[]; output:Map<string,Drive[]>; parent:Map<string,string>
  contact:string; pick?:(i:number)=>string|undefined
}
export function drivers(scene:Scene):Drivers{
  const links=(scene.space?.rules??[]).map(rule=>({rule,amount:0,phase:0}))
  const output=new Map<string,Drive[]>()
  for(const drive of links)output.set(drive.rule.target,[...output.get(drive.rule.target)??[],drive])
  return {links,output,active:new Set(),parent:new Map(scene.space?.parts.map(p=>[p.id,p.parent])),contact:""}
}
export function owner(d:Drivers,id:string){
  while(d.parent.has(id))id=d.parent.get(id)!
  return id
}
export function toggle(d:Drivers,id:string) {
  if(d.active.has(id))d.active.delete(id)
  else d.active.add(id)
}
export function runRules(s:Simulation,dt:number){
  const d=s.drivers
  if(!s.recipe.space||s.quiet)return
  // Read last tick's outputs. Even a feedback cycle takes exactly one pass.
  const powered=new Set(d.links.filter(r=>r.amount>.5).map(r=>r.rule.target))
  for(const drive of d.links){
    const r=drive.rule,id=owner(d,r.source),b=s.byId.get(id)!
    let value=0
    switch(r.when){
      case "always":value=1;break
      case "tap":value=Number(d.active.has(r.source));break
      case "hold":value=Number(s.pointer?.id===id||d.contact===r.source);break
      case "move":value=Number(!!s.pointer?.moved&&s.pointer.id===id||Math.hypot(b.x-b.px,b.y-b.py)>.024);break
      case "impact":value=clamp(b.hit*5,0,1);break
      case "water":value=Number(s.recipe.environment==="underwater"||s.recipe.environment==="ocean"&&b.y>=94);break
      case "near":value=Number(s.bodies.some(o=>o!==b&&Math.hypot(o.x-b.x,o.y-b.y)<(b.spec.width+o.spec.width)*.5+10));break
      case "drive":value=Number(powered.has(r.source));break
      case "ink":value=clamp(s.recipe.space.marks.filter(m=>owner(d,m.on)===id).length/5,0,1);break
      case "collect":value=clamp(s.touched.size/3,0,1);break
    }
    if(s.reduced&&r.when==="always")value=0
    const diff=value-drive.amount
    drive.amount=s.reduced||Math.abs(diff)<.001?value:drive.amount+diff*Math.min(1,dt*(r.do==="lift"?3.5:6))
    drive.phase=(drive.phase+dt*drive.amount*r.gain*(s.reduced?.16:1))%(Math.PI*200)
  }
}
export type Pose={x:number;y:number;z:number;scale:number;yaw:number;roll:number;pitch:number}
export const neutral=():Pose=>({x:0,y:0,z:0,scale:1,yaw:0,roll:0,pitch:0})
const rates:Partial<Record<Action,number>>={spin:2,step:5,flap:4,bend:3,bounce:3,roll:2}
export function motionFor(s:Simulation,id:string,side=1):Pose{
  const p=neutral()
  const drives=s.drivers.output.get(id)
  if(!drives||s.quiet)return p
  for(const {rule,phase,amount} of drives){
    const response=amount*rule.gain,amp=amount*(s.reduced?.12:.58+s.intensity*.105)
    const wave=Math.sin(phase*(rates[rule.do]??1.6))*amp
    switch(rule.do){
      case "grow":p.scale*=rule.when==="ink"?1+response*.48:.49+response*.84;p.y-=response*.27;break
      case "spin":p.roll+=phase*2;break
      case "roll":p.yaw+=phase*2;break
      case "open":p.roll-=response*.55;p.y-=response*.44;p.x-=response*.22;break
      case "lift":p.y-=response*.41;break
      case "step":p.roll+=wave*.46;p.x+=wave*.18;p.y-=Math.max(0,wave)*.114;break
      case "flap":p.yaw+=side*(.16+wave*.86);p.roll+=side*wave*.53;p.y+=wave*.19;break
      case "bend":p.roll+=wave*.34;p.yaw+=wave*.61;p.z+=wave*.14;break
      case "bounce":p.y-=Math.abs(wave)*.69;break
      case "orbit":p.x+=Math.cos(phase)*.88;p.z+=Math.sin(phase)*1.75;p.y-=Math.sin(phase)*.47;break
      case "breathe":p.scale+=wave*.09;break
    }
  }
  p.scale=clamp(p.scale,.32,1.65)
  return p
}
export function isResting(s:Simulation){
  if(!s.recipe.space)return s.quiet
  if(s.recipe.space.trails?.length&&!s.quiet)return false
  if(s.pointer||s.target||s.thrust||s.flightSpeed||s.altitude||s.effects.length||s.darts.length)return false
  if(s.quiet)return true
  if(!s.tick&&s.drivers.links.length)return false
  if(s.drivers.links.some(d=>d.rule.when==="tap"&&s.drivers.active.has(d.rule.source)!==(d.amount>.5)))return false
  if(s.bodies.some(b=>b.pulse>0||b.hit>0||b.spec.body.type==="dynamic"&&!b.grounded&&s.mechanic!=="launch"))return false
  if(s.drivers.links.some(d=>d.amount>0&&(!s.reduced||d.rule.when!=="always")&&
     (d.amount<.999||!["grow","open","lift"].includes(d.rule.do))))return false
  return (s.mechanic==="launch"||s.mechanic==="machine"&&!s.actor.active||s.mechanic==="assemble"||
    s.mechanic==="match"||s.mechanic==="build"||s.reduced&&s.tick>100||s.bodies.every(b=>!b.active||!b.spec.motion.length))
}
