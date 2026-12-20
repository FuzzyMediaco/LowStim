import {isScene} from "./schema"
import type {Point,Scene} from "./schema"
import {clamp,round,distance} from "./math"
import type {Simulation,Body} from "./simulation"
import {stroke,dot} from "./geometry"

// A drawn route has a direction and a bounded region of influence. It can
// guide a swimmer, a paper kite, a floating vehicle, or a made-up subject.
export function addTrail(scene:Scene,paths:Point[][]):Scene|undefined{
  if(!scene.space||scene.level==="low")return
  const candidate=structuredClone(scene),trails=candidate.space!.trails??=[]
  const old=trails.length
  for(const path of paths.slice(0,80)){
    if(trails.length>=4)break
    const line:Point[]=[]
    for(const [x,y] of path.slice(0,6000)){
      if(x<0||y<0||x>=320||y>=192)continue
      const p:Point=[round(x,10),round(y,10)]
      if(!line.length||distance(line.at(-1)!,p)>2)line.push(p)
    }
    if(line.length<2)continue
    const n=Math.min(48,line.length)
    trails.push(Array.from({length:n},(_,i)=>line[Math.round(i*(line.length-1)/(n-1))]!))
  }
  return trails.length>old&&isScene(candidate)?candidate:undefined
}
function segment(p:Point,a:Point,b:Point){
  const x=b[0]-a[0],y=b[1]-a[1],size=x*x+y*y
  const u=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/Math.max(.0001,size),0,1)
  const q:Point=[a[0]+x*u,a[1]+y*u]
  return {u,q,r:distance(p,q)}
}
export function course(s:Simulation,b:Body):Point|undefined{
  const trails=s.recipe.space?.trails
  if(!trails||s.pointer||s.target||s.quiet||s.mechanic==="launch"||b.spec.socket||b.spec.body.type==="dynamic")return
  let nearest=22,to:Point|undefined
  for(const path of trails){
    for(let i=1;i<path.length;i++){
      const a=path[i-1]!,c=path[i]!,p:Point=[b.x,b.y]
      const {r,u}=segment(p,a,c)
      if(r>=nearest||distance(p,path.at(-1)!)<2.1)continue
      nearest=r
      to=(u>.7||distance(p,c)<2)&&i<path.length-1?path[i+1]:c
    }
  }
  return to
}
// Work in the actual contour plane for drawn shores. An ellipse would make
// the empty water of a crescent or an inlet impassable.
export function onShore(p:Point,shore:Body,radius:number){
  const spec=shore.spec
  const path=spec.shape.contours?.[0]
  if(!path||path.length<3)return false
  let prev:Point=[shore.x+path.at(-1)![0]*spec.width/2,shore.y+path.at(-1)![1]*spec.height/2],inside=false
  for(const [x,y] of path){
    const q:Point=[shore.x+x*spec.width/2,shore.y+y*spec.height/2]
    if(segment(p,prev,q).r<=radius)return true
    if((prev[1]>p[1])!==(q[1]>p[1])&&p[0]<(q[0]-prev[0])*(p[1]-prev[1])/(q[1]-prev[1])+prev[0])inside=!inside
    prev=q
  }
  return inside
}
export function drawTrails(c:CanvasRenderingContext2D,s:Simulation){
  for(const path of s.recipe.space?.trails??[]){
    stroke(c,path,"#d4d4d4")
    const a=path.at(-1)!,b=path.at(-2)!,dir=Math.atan2(a[1]-b[1],a[0]-b[0])
    for(const sign of [-1,1])stroke(c,[a,[a[0]-5*Math.cos(dir+.58*sign),a[1]-5*Math.sin(dir+.58*sign)]],"#888")
    const i=Math.floor(s.t*7)%path.length
    if(!s.reduced)dot(c,path[i]![0],path[i]![1],"#aaa",2)
  }
}
