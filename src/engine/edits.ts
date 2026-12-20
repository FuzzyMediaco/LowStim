import {clamp,round} from "./math"
import {freshSpace,isScene,MAX_OBJECTS,MAX_PATHS,MAX_POINTS} from "./schema"
import type {Node,Point,Scene} from "./schema"

// Editing a pre-spatial recipe always starts a new draft in the slate.
export function liftCopy(scene:Scene):Scene {
  return scene.space?structuredClone(scene):{...structuredClone(scene),version:4,engine:"4.0",space:freshSpace()}
}
// Reuse the subject, its mounted pieces, ink and local behavior. Never copy
// the donor's account key, score, unrelated surroundings or project history.
export function reuse(scene:Scene,donor:Scene):Scene|undefined{
  if(!isScene(scene)||!isScene(donor)||scene.nodes.length>=MAX_OBJECTS)return
  const s=liftCopy(scene),space=s.space!,source=donor.nodes.find(n=>n.id===donor.actor)!
  const taken=new Set([...s.nodes,...space.parts].map(p=>p.id))
  let seq=0
  const next=()=>{while(taken.has("kept_"+(++seq))){}return "kept_"+seq}
  const base=s.nodes.find(n=>n.id===s.actor)!
  const node:Node={...structuredClone(source),id:next(),x:base.x>160?61:259,y:116,role:"actor",layer:5,
    motion:[],controls:s.level==="low"?["drag"]:["drag","pulse"],body:{type:"fixed",gravity:0,bounce:0},awake:true}
  const scale=Math.min(1,88/Math.max(node.width,node.height))
  node.width=round(Math.max(3,node.width*scale));node.height=round(Math.max(3,node.height*scale))
  delete node.socket
  s.nodes.push(node)
  const map=new Map([[donor.actor,node.id]])
  const follow=(id:string)=>{
    for(const l of donor.links.filter(l=>l.from===id&&(l.kind==="mount"||l.kind==="hinge"))){
      const child=structuredClone(donor.nodes.find(n=>n.id===l.to)!)
      child.id=next();child.width=Math.max(3,round(child.width*scale));child.height=Math.max(3,round(child.height*scale))
      map.set(l.to,child.id);s.nodes.push(child)
      s.links.push({...l,from:map.get(id)!,to:child.id,offset:[round(l.offset[0]*scale),round(l.offset[1]*scale)]})
      follow(l.to)
    }
  }
  follow(donor.actor)
  for(const p of donor.space?.parts??[]){
    const parent=map.get(p.parent)
    if(parent){const id=next();map.set(p.id,id);space.parts.push({...structuredClone(p),id,parent})}
  }
  for(const r of donor.space?.rules??[]){
    const source=map.get(r.source),target=map.get(r.target)
    if(source&&target&&s.level!=="low")space.rules.push({...r,source,target})
  }
  for(const m of donor.space?.marks??[]){
    const on=map.get(m.on)
    if(on)space.marks.push({...structuredClone(m),on})
  }
  return isScene(s)?s:undefined
}
// Return the actor to its own original drawing plane. Replace the nearest
// individual stroke if it is traced over, leaving the other sides untouched.
export function redraw(scene:Scene,lines:Point[][]):Scene|undefined{
  const s=liftCopy(scene),a=s.nodes.find(n=>n.id===s.actor)!
  const paths=a.shape.contours
  if(!paths)return
  for(const line of lines){
    if(line.length<2)continue
    const sample=(p:Point):Point=>[round(clamp(2*(p[0]-a.x)/a.width,-1,1),1000),round(clamp(2*(p[1]-a.y)/a.height,-1,1),1000)]
    const points=line.filter((_,i)=>i===line.length-1||i%Math.ceil(line.length/45)===0).map(sample)
    let score=.21,match=-1
    for(const [i,path] of paths.entries()){
      const mean=points.reduce((sum,[x,y])=>sum+Math.min(...path.map(p=>Math.hypot(x-p[0],y-p[1]))),0)/points.length
      if(mean<score){score=mean;match=i}
    }
    if(match<0&&paths.length===MAX_PATHS)return
    const remaining=MAX_POINTS-paths.reduce((n,p,i)=>i===match?n:n+p.length,0)
    if(remaining<2)return
    const count=Math.min(points.length,remaining)
    paths[match<0?paths.length:match]=Array.from({length:count},(_,j)=>points[Math.round(j*(points.length-1)/(count-1))]!)
  }
  return isScene(s)?s:undefined
}
