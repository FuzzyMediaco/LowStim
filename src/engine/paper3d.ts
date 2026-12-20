// Small orthographic software rasterizer. The same depth test controls the
// picture, fingertip picking and where ink lands, including on the far side.
import {HEIGHT,WIDTH,MAX_MARK_POINTS,MAX_MARKS,isScene} from "./schema"
import type {Vec,Node,Scene,Point,Form,Mark} from "./schema"
import type {Simulation,Body} from "./simulation"
import {pose} from "./simulation"
import {clamp,round} from "./math"
import {Mesh,solid,partMesh} from "./solids"
import {motionFor,neutral} from "./behavior"

type Basis={x:Vec;y:Vec;z:Vec}
type Frame=Basis&{flex?:{swim:boolean;phase:number};id:string;o:Vec;w:number;h:number;d:number}
const axes:Basis={x:[1,0,0],y:[0,1,0],z:[0,0,1]}
const vec=(a:Vec,b:Vec,u:number,v:number):Vec=>[a[0]*u+b[0]*v,a[1]*u+b[1]*v,a[2]*u+b[2]*v]
const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
function orient(parent:Basis,yaw:number,roll:number,pitch=0):Basis{
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(roll),d=Math.sin(roll),e=Math.cos(pitch),f=Math.sin(pitch)
  const j=vec(parent.y,parent.z,e,-f),k=vec(parent.y,parent.z,f,e)
  const i=vec(parent.x,k,a,-b)
  return {x:vec(i,j,c,d),y:vec(i,j,-d,c),z:vec(parent.x,k,b,a)}
}
function flexY(m:Frame,x:number){
  return !m.flex||m.flex.swim?0:Math.max(0,Math.abs(x)-.205)*m.h*.58*Math.sin(m.flex.phase)
}
function flexZ(m:Frame,x:number){
  return !m.flex||!m.flex.swim?0:Math.pow(Math.max(.0,.16-x),2)*m.d*.67*Math.sin(m.flex.phase+x*4)
}
function project(m:Frame,x:number,y:number,z:number):Vec{
  y+=flexY(m,x)/m.h;z+=flexZ(m,x)/m.d
  return [m.o[0]+m.x[0]*x*m.w+m.y[0]*y*m.h+m.z[0]*z*m.d,
          m.o[1]+m.x[1]*x*m.w+m.y[1]*y*m.h+m.z[1]*z*m.d,
          m.o[2]+m.x[2]*x*m.w+m.y[2]*y*m.h+m.z[2]*z*m.d]
}
const ink=[0xffffffff,0xffdfdfdf,0xffacacac,0xff626262,0xff212121]
const length=WIDTH*HEIGHT
class Paper {
  depth=new Float32Array(length)
  owners=new Uint16Array(length)
  image=new ImageData(WIDTH,HEIGHT)
  tone=new Uint32Array(this.image.data.buffer)
  surface=document.createElement("canvas")
  ctx:CanvasRenderingContext2D
  frames=new Map<string,Frame>()
  names:string[]=[]
  projected=new Float32Array(4096)
  constructor(){
    this.surface.width=WIDTH;this.surface.height=HEIGHT
    this.ctx=this.surface.getContext("2d")!
  }
  clear(){
    this.depth.fill(-Infinity);this.tone.fill(0);this.owners.fill(0);this.frames.clear();this.names.length=0
  }
  draw(mesh:Mesh,m:Frame,ghost=false,bend?:{swim:boolean;phase:number},clip?:[number,number,number,number]){
    // Flex the actual spine and pen-drawn appendages in local coordinates.
    // Surface ink uses the same deformation in both directions.
    m.flex=bend
    if(!mesh.xyz.length)return
    if(this.projected.length<mesh.xyz.length)this.projected=new Float32Array(mesh.xyz.length)
    const v=this.projected,src=mesh.xyz,ids=mesh.faces
    const [left,topEdge,right,bottom]=clip??[0,0,WIDTH-1,HEIGHT-1]
    this.frames.set(m.id,m)
    const id=this.names.push(m.id)
    for(let i=0;i<src.length;i+=3){
      const x=src[i]!*m.w, y=src[i+1]!*m.h+flexY(m,src[i]!), z=src[i+2]!*m.d+flexZ(m,src[i]!)
      v[i]=m.o[0]+m.x[0]*x+m.y[0]*y+m.z[0]*z
      v[i+1]=m.o[1]+m.x[1]*x+m.y[1]*y+m.z[1]*z
      v[i+2]=m.o[2]+m.x[2]*x+m.y[2]*y+m.z[2]*z
    }
    for(let k=0;k<ids.length;k+=4){
      const a=ids[k]!*3,b=ids[k+1]!*3,c=ids[k+2]!*3
      const x=v[a]!,y=v[a+1]!,z=v[a+2]!
      const bx=v[b]!-x,by=v[b+1]!-y,bz=v[b+2]!-z,cx=v[c]!-x,cy=v[c+1]!-y,cz=v[c+2]!-z
      const det=bx*cy-by*cx
      if(Math.abs(det)<.002)continue
      const l=Math.max(left,Math.ceil(x+Math.min(0,bx,cx)-.5)),r=Math.min(right,Math.floor(x+Math.max(0,bx,cx)-.5))
      const top=Math.max(topEdge,Math.ceil(y+Math.min(0,by,cy)-.5)),last=Math.min(bottom,Math.floor(y+Math.max(0,by,cy)-.5))
      if(l>r||top>last)continue
      const nx=(by*cz-bz*cy)/det,ny=(bz*cx-bx*cz)/det
      const light=(.64-.46*nx-.63*ny)/Math.sqrt(1+nx*nx+ny*ny)
      const shade=light>.78?0:light>.32?1:light>-.1?2:3
      const base=ids[k+3]!
      const color=ink[ghost?1:base===3?4:Math.min(4,shade+base)]!
      const u=cy/det,w=-by/det
      for(let iy=top;iy<=last;iy++){
        let p=((l+.5-x)*cy-(iy+.5-y)*cx)/det,q=(bx*(iy+.5-y)-by*(l+.5-x))/det
        for(let ix=l,i=iy*WIDTH+l;ix<=r;ix++,i++,p+=u,q+=w){
          if(p<-.00001||q<-.00001||p+q>1.00001)continue
          const depth=z+p*bz+q*cz
          if(depth<this.depth[i]!)continue
          this.depth[i]=depth;this.owners[i]=id;this.tone[i]=color
        }
      }
    }
  }
  outline(){
    const owners=this.owners,z=this.depth
    for(let i=0;i<length;i++){
      if(!owners[i])continue
      if(owners[i-1]!==owners[i]||owners[i+1]!==owners[i]||owners[i-WIDTH]!==owners[i]||owners[i+WIDTH]!==owners[i]||
        z[i]!-z[i-1]!>4||z[i]!-z[i+1]!>4||z[i]!-z[i+WIDTH]!>4||z[i]!-z[i-WIDTH]!>4)
        this.tone[i]=ink[4]!
    }
  }
  mark(mark:Mark){
    const m=this.frames.get(mark.on)
    if(!m)return
    let a:Vec|undefined
    for(const point of mark.path){
      const b=project(m,...point)
      if(a){
        const steps=Math.min(500,Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]))))
        for(let j=0;j<=steps;j++){
          const t=j/steps,x=Math.floor(a[0]+(b[0]-a[0])*t),y=Math.floor(a[1]+(b[1]-a[1])*t)
          const i=x+y*WIDTH
          if(x<0||y<0||x>=WIDTH||y>=HEIGHT||this.names[this.owners[i]!-1]!==m.id)continue
          if(a[2]+(b[2]-a[2])*t>=this.depth[i]!-1.55)this.tone[i]=ink[4]!
        }
      }
      a=b
    }
  }
}
const cache=new WeakMap<Simulation,Paper>()
const nodes=new WeakMap<Node,Mesh>(),pieces=new Map<Form,Mesh>()
function model(n:Node,overhead:boolean,open:boolean,parts?:Simulation["recipe"]["space"]){
  let geo=nodes.get(n)
  if(!geo){
    const has=(form:Form)=>parts?.parts.some(p=>p.form===form&&p.parent===n.id)
    geo=solid(n,overhead,open,has("eye"),has("ear"));nodes.set(n,geo)
  }
  return geo
}
function frame(s:Simulation,b:Body,at:Point):Frame{
  const n=b.spec,p=motionFor(s,n.id)
  const w=n.width*b.shapeX*b.scale*p.scale,h=n.height*b.shapeY*b.scale*p.scale
  const fixed=n.role==="platform"||n.role==="target"||n.role==="obstacle"||s.recipe.camera==="overhead"
  const yaw=(fixed?0:s.turn*Math.PI/180)+p.yaw
  const pitch=n.role==="platform"||n.role==="target"?0:n.shape.contours&&s.turn===0?0:.203
  const d=Math.min(w,h)*(.84+((n.shape.detail%11)/65))
  let origin:Vec=[at[0]+p.x*w,at[1]+p.y*h,n.layer*7+p.z*d]
  let basis=orient(axes,yaw,b.angle+p.roll,pitch)
  if(s.recipe.mechanic==="launch"&&n.shape.kind==="rocket"&&w>h*1.35&&s.altitude>0){
    basis=orient(axes,yaw,b.angle+p.roll-Math.min(1,s.altitude/28)*Math.PI/2,pitch)
  }
  const l=s.mounts.find(v=>v.to===n.id&&v.kind!=="follow")
  const anchor=l&&cache.get(s)?.frames.get(l.from)
  if(l&&anchor){
    const parent=s.byId.get(l.from)!
    const wing=n.shape.kind==="wing"
    const pivot=wing?Math.sin(b.phase*4)*(s.reduced||s.quiet?0:.47):0
    basis=orient(anchor,pivot,wing?0:b.angle-parent.angle+p.roll)
    if(wing&&l.offset[0]<0)basis.x=vec(basis.x,basis.x,-1,0)
    origin=project(anchor,wing?Math.sign(l.offset[0])*.573:l.offset[0]/parent.spec.width,l.offset[1]/parent.spec.height,wing?.15:n.layer>parent.spec.layer?.44:0)
    if(wing)return {id:n.id,o:origin,w:Math.max(w,anchor.w*.61),h:Math.max(h,anchor.h*.76),d,...basis}
  }
  return {id:n.id,o:origin,w,h,d,...basis}
}
export function paintSolids(ctx:CanvasRenderingContext2D,s:Simulation){
  const space=s.recipe.space
  if(!space||typeof document==="undefined"||typeof ImageData==="undefined")return false
  let paper=cache.get(s)
  if(!paper){paper=new Paper();cache.set(s,paper)}
  paper.clear()
  const order=s.mounts.filter(l=>l.kind!=="follow")
  const bodies=[...s.bodies.filter(b=>!order.some(l=>l.to===b.spec.id)),...order.map(l=>s.byId.get(l.to)!)]
  const puzzle=s.mechanic==="assemble"&&s.actor.spec.shape.contours&&s.recipe.stages[0]?.goal==="fit"
  for(const b of bodies){
    const n=b.spec
    if(b.reached&&n.role==="target")continue
    if(s.mechanic==="launch"&&b!==s.actor&&((n.role==="target"&&s.altitude<35)||(n.role==="platform"&&s.altitude>97)))continue
    const at=pose(s,b)
    if(s.mechanic==="launch"&&n.role==="platform")at[1]+=s.altitude*.43
    const m=frame(s,b,at)
    const fitting=puzzle&&n.role==="piece"&&n.socket&&s.recipe.stages[0]!.targets.includes(n.id)
    if(fitting&&n.socket){
      if(s.complete)continue
      const a=s.actor.spec
      // Clip the projected solid into individual draggable regions, matching
      // the front projection of the finished toy at pixel boundaries.
      const x=b.x+a.x-n.socket[0],y=b.y+a.y-n.socket[1]
      const frame:Frame={id:n.id,o:[x,y,60],w:a.width,h:a.height,d:Math.min(a.width,a.height)*.84,...axes}
      paper.draw(model(a,false,false),frame,false,undefined,[
        Math.max(0,Math.ceil(b.x-n.width/2-.5)),Math.max(0,Math.ceil(b.y-n.height/2-.5)),
        Math.min(WIDTH-1,Math.ceil(b.x+n.width/2-.5)-1),Math.min(HEIGHT-1,Math.ceil(b.y+n.height/2-.5)-1)])
      continue
    }
    if(puzzle&&b===s.actor&&!s.complete)Object.assign(m,axes)
    if((n.role==="actor"||n.role==="piece")&&s.recipe.camera!=="overhead"&&s.altitude<20){
      ctx.fillStyle="#00000010";ctx.beginPath()
      ctx.ellipse(at[0]+3,at[1]+n.height*.51,n.width*.44,Math.min(4,n.height*.069),0,0,Math.PI*2);ctx.fill()
    }
    const swim=n.shape.kind==="fish"&&n.motion.some(m=>m.kind==="swim")
    const flex=(!s.reduced&&!s.quiet&&(swim||n.shape.contours&&n.motion.some(v=>v.kind==="flap")))?
      {swim,phase:b.phase*(swim?5.1:4.1)}:undefined
    paper.draw(model(n,s.recipe.camera==="overhead",space.parts.some(p=>p.form==="roof"&&p.parent===n.id),space),m,n.ink==="light"&&n.role==="actor"&&!(puzzle&&s.complete),flex)
  }
  for(const part of space.parts){
    const parent=paper.frames.get(part.parent)
    if(!parent)continue
    const p=s.quiet?neutral():motionFor(s,part.id,part.side)
    const size=clamp(Math.max(parent.w,parent.h)*part.size*p.scale,1,150)
    const [x,y,z]=part.at
    const o=project(parent,x+size*p.x/parent.w,y+size*p.y/parent.h,z+size*p.z/parent.d)
    const basis=orient(parent,p.yaw,p.roll,p.pitch)
    if(part.side<0)basis.x=vec(basis.x,basis.x,-1,0)
    let mesh=pieces.get(part.form)
    if(!mesh){mesh=partMesh(part.form);pieces.set(part.form,mesh)}
    paper.draw(mesh,{id:part.id,o,w:size,h:size,d:size,...basis})
  }
  paper.outline()
  for(const mark of space.marks)paper.mark(mark)
  paper.ctx.putImageData(paper.image,0,0)
  ctx.drawImage(paper.surface,0,0)
  const last=paper
  s.drivers.pick=(i:number)=>last.names[last.owners[i]!-1]
  return true
}
export function turnPage(s:Simulation,degrees:number){
  if(!s.recipe.space||!Number.isFinite(degrees)||s.mechanic==="assemble"&&s.actor.spec.shape.contours&&!s.complete)return
  s.turn=round((((degrees+180)%360)+360)%360-180)
}
export function setView(s:Simulation):Scene{
  return s.recipe.space?{...s.recipe,space:{...s.recipe.space,turn:s.turn}}:s.recipe
}
export function drawSurface(s:Simulation,lines:Point[][]):Scene|undefined{
  const paper=cache.get(s)
  if(!s.recipe.space||!paper||s.mechanic==="assemble"&&s.actor.spec.shape.contours&&!s.complete)return
  const scene=structuredClone(setView(s)),space=scene.space!
  const start=space.marks.length
  let available=MAX_MARK_POINTS-space.marks.reduce((n,m)=>n+m.path.length,0)
  for(const line of lines.slice(0,MAX_MARKS)){
    let mark:Mark|undefined
    const flush=()=>{if(mark&&mark.path.length>1&&space.marks.length<MAX_MARKS)space.marks.push(mark);mark=undefined}
    const stride=Math.max(1,Math.ceil(line.length/85))
    for(let i=0;i<line.length&&available>0;i+=stride){
      const [x,y]=line[i]!,idx=Math.floor(y)*WIDTH+Math.floor(x)
      const id=paper.names[paper.owners[idx]!-1]
      const m=id&&paper.frames.get(id)
      if(!m||x<0||x>=WIDTH||y<0||y>=HEIGHT){flush();continue}
      if(id!==mark?.on)flush()
      mark??={on:m.id,path:[]}
      const q:Vec=[Math.floor(x)+.5-m.o[0],Math.floor(y)+.5-m.o[1],paper.depth[idx]!-m.o[2]]
      const u=dot(q,m.x)/m.w
      const v:Vec=[round(u,1000),round((dot(q,m.y)-flexY(m,u))/m.h,1000),round((dot(q,m.z)-flexZ(m,u))/m.d,1000)]
      if(v.every(n=>Math.abs(n)<=2)){mark.path.push(v);available--}
    }
    flush()
  }
  return space.marks.length>start&&isScene(scene)?scene:undefined
}
