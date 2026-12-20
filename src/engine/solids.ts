import type {Vec,Form,Node,Point} from "./schema"
import {clamp} from "./math"

// Unit-space geometry. The z axis points toward the reader. All of these
// constructions can be re-used at any scale, including as children of joints.
const TAU=Math.PI*2
type Ring=[number,number,number,number] // height, x radius, z radius, x offset
export class Mesh {
  xyz:number[]=[]
  faces:number[]=[]
  vertex(x:number,y:number,z:number){
    this.xyz.push(x,y,z)
    return this.xyz.length/3-1
  }
  tri(a:number,b:number,c:number,ink:number){this.faces.push(a,b,c,ink)}
  quad(a:number,b:number,c:number,d:number,ink:number){
    this.tri(a,b,c,ink);this.tri(c,d,a,ink)
  }
  // Join arbitrarily offset elliptical sections. End caps are real faces.
  loft(x:number,y:number,z:number,profile:Ring[],ink=0,n=12,side=false){
    const vertex=(a:number,b:number,c:number)=>side?this.vertex(x+b,y+a,z+c):this.vertex(x+a,y+b,z+c)
    let prev=-1
    for(const [j,[v,w,h,shift]] of profile.entries()){
      const base=this.xyz.length/3
      for(let k=0;k<n;k++) vertex(shift+w*Math.cos(TAU*k/n),v,h*Math.sin(TAU*k/n))
      if(prev>=0) for(let k=0;k<n;k++){
        const l=(k+1)%n
        this.quad(base+k,prev+k,prev+l,base+l,ink)
      }
      if(j===0||j===profile.length-1){
        const cap=vertex(shift,v,0)
        for(let k=0;k<n;k++)this.tri(cap,base+k,base+(k+1)%n,ink)
      }
      prev=base
    }
  }
  oval(x:number,y:number,z:number,w:number,h:number,d:number,ink=0,n=10){
    const bands=n>9?6:4
    this.loft(x,y,z,Array.from({length:bands+1},(_,i):Ring=>{
      const a=Math.PI*i/bands
      return [-h*Math.cos(a)/2,w*Math.sin(a)/2,d*Math.sin(a)/2,0]
    }),ink,n)
  }
  // Ear clipping preserves concavities. Self-intersections keep their walls
  // and original wire. Limit work on hostile or degenerate point sequences.
  plate(path:Point[],z:number,d:number,ink=0){
    let points=path
    if(points.length>2&&Math.hypot(points[0]![0]-points.at(-1)![0],points[0]![1]-points.at(-1)![1])<.018)points=points.slice(0,-1)
    const n=points.length
    if(n<3)return
    const base=this.xyz.length/3
    for(const h of [-d/2,d/2])for(const [x,y] of points)this.vertex(x,y,z+h)
    let area=0
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      this.quad(base+i,base+j,base+n+j,base+n+i,ink)
      area+=points[i]![0]*points[j]![1]-points[i]![1]*points[j]![0]
    }
    const orient=area<0?-1:1
    const cross=(a:Point,b:Point,c:Point)=>orient*((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))
    const order=points.map((_,i)=>i)
    let checks=20000
    while(order.length>2&&checks>0){
      let found=false
      for(let i=0;i<order.length&&checks-->0;i++){
        const a=order.at(i-1)!,b=order[i]!,c=order[(i+1)%order.length]!
        const A=points[a]!,B=points[b]!,C=points[c]!
        if(cross(A,B,C)<1e-8)continue
        if(order.some(j=>{
          if(j===a||j===b||j===c)return false
          checks--
          const p=points[j]!
          return cross(A,B,p)>=0&&cross(B,C,p)>=0&&cross(C,A,p)>=0
        }))continue
        this.tri(base+a,base+b,base+c,ink);this.tri(base+n+a,base+n+b,base+n+c,ink)
        order.splice(i,1);found=true;break
      }
      if(!found)break
    }
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,ink=0){
    this.plate([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],z,d,ink)
  }
  rod(a:Vec,b:Vec,r:number,ink=2){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],len=Math.hypot(x,y,z)
    if(len<.0001)return
    const l=Math.hypot(x,y)
    const u=l?y/l:1,v=l?-x/l:0
    const base=this.xyz.length/3
    for(const p of [a,b])for(let i=0;i<4;i++){
      const c=r*Math.cos(i*Math.PI/2),s=r*Math.sin(i*Math.PI/2)
      this.vertex(p[0]+c*u-s*z*v/len,p[1]+c*v+s*z*u/len,p[2]+s*(x*v-y*u)/len)
    }
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(base+i,base+j,base+4+j,base+4+i,ink)}
    this.quad(base,base+1,base+2,base+3,ink);this.quad(base+4,base+5,base+6,base+7,ink)
  }
  wire(path:Vec[],r=.025,ink=3){
    for(let i=1;i<path.length;i++)this.rod(path[i-1]!,path[i]!,r,ink)
  }
  hoop(x:number,y:number,z:number,rx:number,ry:number,r:number,ink=2,n=16){
    this.wire(Array.from({length:n+1},(_,i):Vec=>[x+rx*Math.cos(i*TAU/n),y+ry*Math.sin(i*TAU/n),z]),r,ink)
  }
}

function fromInk(m:Mesh,spec:Node) {
  const lines=spec.shape.contours!.map(path=>path.map(([a,b]):Point=>[a*.5,b*.5]))
  const bounds=(p:Point[])=>{
    const x=p.map(v=>v[0]),y=p.map(v=>v[1])
    return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)] as const
  }
  const area=(p:Point[])=>{const [a,b,c,d]=bounds(p);return (c-a)*(d-b)}
  const main=lines.reduce((a,b)=>area(a)>=area(b)?a:b)
  const [l,t,r,b]=bounds(main),side=spec.width>spec.height
  const roundBody=["rocket","fish","creature","boat"].includes(spec.shape.kind)
  // Recover a curved solid while following the actual asymmetry of the ink.
  const radius=clamp((side?(b-t):(r-l))*.47,.1,.38)
  const rounded=roundBody&&main.length>=4&&area(main)>.08
  if(rounded){
    const p=main.map(([x,y]):Point=>side?[y,x]:[x,y])
    const [,low,,high]=bounds(p)
    const slices=[...new Set([...p.map(a=>a[1]),...Array.from({length:9},(_,i)=>low+(high-low)*i/8)])].sort((a,b)=>a-b)
    const rings:Ring[]=[]
    for(const y of slices){
      const xs:number[]=[]
      for(let i=0;i<p.length;i++){
        const [x1,y1]=p[i]!,[x2,y2]=p[(i+1)%p.length]!
        if(y===y1)xs.push(x1)
        if((y1<y&&y2>y)||(y2<y&&y1>y))xs.push(x1+(x2-x1)*(y-y1)/(y2-y1))
      }
      if(xs.length){
        const x=Math.min(...xs),end=Math.max(...xs)
        rings.push([y,(end-x)*.5,Math.min(radius,(end-x)*.47),(x+end)*.5])
      }
    }
    m.loft(0,0,0,rings,0,12,side)
  }
  for(const path of lines){
    if(path===main&&rounded)continue
    const [x,y,u,v]=bounds(path)
    const inside=rounded&&x>=l-.02&&y>=t-.02&&u<=r+.02&&v<=b+.02
    const z=inside?radius:0
    const closed=Math.hypot(path[0]![0]-path.at(-1)![0],path[0]![1]-path.at(-1)![1])<.15
    const solid=path.length>=3&&(closed||spec.shape.kind==="rocket"||spec.shape.kind==="boat"||area(path)>.06&&path!==main)
    const depth=inside?.05:path===main?.32:.12
    if(solid)m.plate(path,z,depth,inside?2:0)
    if(inside&&closed&&spec.shape.kind==="rocket"){
      m.oval((x+u)/2,(y+v)/2,z+.034,(u-x)*.58,(v-y)*.58,.06,0)
    }else{
      m.wire(path.map(([a,b]):Vec=>[a,b,z+(solid?depth/2:0)]),solid?.011:.033,solid?3:2)
    }
  }
}
function dwelling(m:Mesh,tower=false,open=false){
  m.box(0,.12,0,.81,.72,.74)
  if(!open){
    m.plate([[-.51,-.18],[0,-.54],[.51,-.18]],0,.88,2)
    m.box(.24,-.32,-.15,.115,.33,.15,1)
  }else {
    m.box(0,-.24,0,.78,.03,.63,2)
    for(const q of [-1,1])m.box(0,-.26,q*.334,.84,.049,.056,1)
  }
  m.box(0,.285,.38,.17,.38,.025,3)
  for(const x of [-.26,.26]){
    for(const z of [-.38,.38])m.box(x,.052,z,.13,.16,.034,2)
    for(const z of [-.18,.18])m.box(x<0?-.412:.412,.055,z,.03,.18,.13,2)
  }
  if(tower)m.box(0,-.52,0,.08,.23,.08,2)
}
function rotor(m:Mesh,gear=false,open=false){
  if(!open)m.hoop(0,0,0,.404,.404,.049,2,20)
  const n=gear?10:open?4:6
  for(let i=0;i<n;i++){
    const a=i*TAU/n,x=Math.cos(a),y=Math.sin(a)
    m.rod([x*.05,y*.05,0],[x*.47,y*.47,0],open?.053:.023,1)
    if(open||gear)m.plate((open?[[.18,-.035],[.46,-.08],[.47,.045],[.19,.06]]:[[.36,-.09],[.503,-.054],[.503,.054],[.36,.09]]).map(([u,v]):Point=>[u!*x-v!*y,u!*y+v!*x]),0,.14,2)
  }
  m.oval(0,0,0,.26,.26,.28,1,8)
}
function turtle(m:Mesh){
  m.loft(-.07,0,0,[[-.38,.14,.16,0],[-.29,.28,.31,0],[-.1,.37,.44,0],[.09,.39,.45,0],[.15,.38,.42,0],[.23,.26,.3,0]],1,12)
  m.loft(-.07,0,0,[[.085,.4,.46,0],[.135,.4,.46,0]],0)
  for(let i=0;i<10;i++){
    const a=i*TAU/10
    m.rod([-.07+Math.cos(a)*.235,-.316,Math.sin(a)*.27],[-.07+Math.cos(a)*.398,.075,Math.sin(a)*.46],.009,3)
  }
  m.oval(.352,-.008,0,.318,.37,.36,0)
  for(const q of [-1,1])m.oval(.393,-.056,q*.155,.044,.073,.06,3,6)
  m.rod([.43,.052,.125],[.492,.043,.069],.01,3)
  m.rod([-.36,.11,0],[-.54,.07,0],.032,1)
}
function rocket(m:Mesh,spec:Node){
  const part=spec.shape.fragment
  if(!part||part==="nose")m.loft(0,0,0,part?[[-.5,.055,.055,0],[.23,.45,.45,0],[.5,.48,.48,0]]:[[-.5,.025,.025,0],[-.42,.16,.16,0],[-.26,.264,.264,0]],1)
  if(!part||part==="cabin"){
    const r=part?.46:.264
    m.loft(0,0,0,[[part?-.5:-.26,r,r,0],[part?.5:.285,r*.97,r*.97,0]])
    const y=part?0:-.09
    m.hoop(0,y,r,.45*r,part?.265:.075,.031,2)
    m.oval(0,y,r,.85*r,part?.46:.14,.095,2)
    m.oval(-.035,y-.027,r+.05,.058,.04,.015,0,6)
  }
  if(!part||part==="fins"){
    if(part)m.box(0,0,0,.52,.94,.5)
    const n=spec.shape.detail<=5?spec.shape.detail:3+spec.shape.detail%2
    for(let i=0;i<n;i++){
      const a=i*TAU/n+.16
      const x=Math.cos(a),z=Math.sin(a)
      const top:Vec=[x*.21,part?-.5:.055,z*.21], tip:Vec=[x*.5,part?.48:.43,z*.5]
      m.rod(top,tip,.056,2)
      m.rod([x*.2,part?.35:.32,z*.2],tip,.065,1)
    }
  }
  if(!part||part==="motor")m.loft(0,0,0,part?[[-.5,.38,.38,0],[0,.34,.34,0],[.5,.5,.5,0]]:[[.28,.263,.263,0],[.35,.17,.17,0],[.426,.224,.224,0]],2)
}
// Merge neighboring cells into run-length prisms. This retains even the old
// catalog's tiny engraved fittings, gaps and holes from both sides.
function relief(m:Mesh,id:number){
  const pixels=Catalog.raster(id)
  if(!pixels)return
  const data=pixels.slice()
  for(let y=0;y<48;y++)for(let x=0;x<48;x++){
    const tone=data[x+48*y];if(!tone)continue
    let w=1,h=1
    while(x+w<48&&data[x+w+y*48]===tone)w++
    outer:while(y+h<48){
      for(let i=0;i<w;i++)if(data[x+i+48*(y+h)]!==tone)break outer
      h++
    }
    for(let i=0;i<h;i++)data.fill(0,x+(y+i)*48,x+w+(y+i)*48)
    m.box((x+w/2)/48-.5,(y+h/2)/48-.5,0,w/48,h/48,tone===1?.24:.2,tone===1?2:0)
  }
}
export function solid(spec:Node,overhead:boolean,open=false,customEyes=false,customEars=false):Mesh{
  const m=new Mesh(),k=spec.shape.kind,v=spec.shape.detail
  if(spec.shape.contours){fromInk(m,spec);return m}
  if(k==="catalog"&&/turtle|tortoise/i.test(spec.label))turtle(m)
  else if(k==="catalog"&&spec.label==="planet"){
    m.oval(0,0,0,.854,.853,.854,0,18)
    for(let j=0;j<6;j++){
      const a=TAU*j/6
      m.oval(.346*Math.cos(a),.198*Math.sin(a*2+.4),.346*Math.sin(a),.207,.164,.192,1,8)
    }
    m.wire(Array.from({length:33},(_,i):Vec=>[.633*Math.cos(TAU*i/32),-.157*Math.cos(TAU*i/32)+.065*Math.sin(TAU*i/32),.638*Math.sin(TAU*i/32)]),.021,2)
  } else if(k==="catalog"&&spec.label==="mountain"){
    for(const [x,h,z] of [[-.27,.38,.06],[.22,.52,.116],[0,.851,-.16]] as Vec[]){
      m.loft(x,.36,z,[[-h,.005,.005,0],[-h*.706,.098,.102,.05]],0,7)
      m.loft(x,.36,z,[[-h*.706,.098,.102,.05],[0,.345,.334,0]],1,7)
    }
  } else if(k==="catalog"&&spec.label==="submarine"){
    m.loft(0,.072,0,[[-.454,.069,.083,0],[-.327,.202,.258,0],[.248,.258,.314,0],[.417,.162,.186,0],[.46,.049,.045,0]],0,14,true)
    m.box(.031,-.17,0,.318,.248,.289,1)
    m.wire([[-.036,-.265,0],[-.036,-.411,0],[.045,-.411,0]],.022)
    for(const q of [-1,1])for(let i=0;i<3;i++){
      m.hoop(-.174+i*.173,.067,q*.299,.055,.072,.013,3,12)
      m.oval(-.174+i*.173,.067,q*.291,.087,.106,.053,2,8)
    }
    m.plate([[-.392,.033],[-.512,-.093],[-.497,.258],[-.405,.129]],0,.065,2)
  } else if(k==="catalog")relief(m,spec.shape.block!)
  else if(k==="rocket")rocket(m,spec)
  else if(k==="gear"||k==="wheel")rotor(m,k==="gear")
  else if(k==="house"||k==="room")dwelling(m,false,open)
  else if(k==="boat"){
    if(overhead){
      m.plate([[0,-.53],[.35,-.21],[.44,.36],[.29,.48],[-.29,.48],[-.44,.36],[-.35,-.21]],0,.24,1)
      m.box(0,.06,.19,.55,.38,.21)
      m.rod([0,-.38,.12],[0,.33,.12],.035)
    }else{
      m.loft(0,0,0,[[.16,.5,.21,0],[.25,.43,.2,0],[.43,.31,.1,0]],1)
      m.rod([-.04,-.55,0],[-.04,.2,0],.019)
      m.plate([[-.02,-.52],[.355,.09],[-.02,.09]],.02,.05)
      m.plate([[-.07,-.33],[-.36,.09],[-.07,.09]],0,.04,1)
      m.box(0,.205,.12,.9,.047,.13,3)
    }
  } else if(k==="car"){
    m.box(0,.087,0,.96,.435,.7,1)
    m.plate([[-.37,-.1],[-.26,-.46],[.14,-.46],[.33,-.1]],0,.58)
    for(const z of [-.3,.3])m.box(-.035,-.27,z,.39,.21,.028,2)
    for(const x of [-.3,.3])for(const z of [-.35,.35])m.oval(x,.29,z,.23,.4,.23,3,8)
  } else if(k==="fish"){
    m.loft(0,0,0,[[-.33,.11,.075,0],[-.08,.368,.27,-.044],[.21,.43,.25,.014],[.45,.21,.14,.03],[.5,.045,.05,.02]],0,12,true)
    m.plate([[-.12,-.25],[-.04,-.49],[.14,-.29]],0,.055,2)
    for(const z of [-.226,.226]){
      m.oval(.26,-.078,z,.071,.115,.097,3,6)
      for(let i=0;i<3;i++)m.rod([.095-i*.095,-.1,z],[.15-i*.095,.04,z],.019,2)
    }
  } else if(k==="creature"){
    const rx=.31+(v%7)*.022
    m.loft(0,0,0,[[-.36,.108,.125,0],[-.275,rx*.79,.25,-.023],[0,rx,.365,0],[.229,rx*.93,.31,.02],[.355,rx*.58,.206,0]],0,7+v%7)
    for(const q of [-1,1]){
      if(!customEars)m.oval(q*.23,-.29,0,.17+(v%4)*.02,.32,.23,1)
      if(!customEyes)for(const z of [-.29,.29])m.oval(q*.145,-.035,z,.093,.155,.096,3,8)
    }
  } else if(k==="island"||k==="rock"){
    m.loft(0,0,0,[[-.42,.22,.17,.02],[-.14,.41,.32,-.058],[.29,.5,.47,0],[.43,.41,.35,.016]],0,7+v%4)
    if(k==="island")for(const q of [-1,1])m.loft(q*.155,-.33,.05,[[-.29,.008,.01,0],[.13,.143,.15,0]],1,5)
  } else if(k==="plant"&&spec.label==="tree"){
    m.rod([0,.5,0],[0,-.3,0],.079)
    for(let j=0;j<7;j++){
      const a=TAU*j/7
      m.oval(Math.cos(a)*.243,-.17+Math.sin(a)*.184,Math.sin(a*2)*.145,.48,.437,.477,j%2,8)
    }
  } else if(k==="plant")return partMesh("sprout")
  else if(k==="flag"){
    m.box(-.18,0,0,.093,.94,.1,2)
    m.plate([[-.19,-.48],[.52,-.29],[-.19,-.13]],0,.06,2)
  } else if(k==="machine"){
    m.box(0,.08,0,.9,.73,.52,1)
    m.box(0,.41,0,1,.135,.74,2)
    m.box(0,-.327,0,.74,.12,.49)
    for(const q of [-1,1])m.box(.29*q,-.46,0,.12,.22,.14,2)
  } else if(k==="star"||k==="wing"||k==="ring")return partMesh(k)
  else if(k==="ramp")m.plate([[-.5,.5],[.5,-.5],[.5,.5]],0,.6,1)
  else if(k==="block")m.box(0,0,0,.97,.94,.67)
  else m.oval(0,0,0,.94,.94,.85,0)
  return m
}
export function partMesh(form:Form):Mesh{
  const m=new Mesh()
  switch(form){
    case "cabin":case "tower":dwelling(m,form==="tower");break
    case "gear":case "wheel":case "rotor":rotor(m,form==="gear",form==="rotor");break
    case "dome":m.loft(0,0,0,[[-.44,.105,.105,0],[-.29,.295,.295,0],[0,.44,.44,0],[.38,.47,.47,0]],0);m.box(0,.413,0,.91,.088,.91,2);break
    case "roof":m.plate([[-.5,.18],[0,-.25],[.5,.18]],0,.8,2);break
    case "leg":
      m.rod([0,-.4,0],[.075,.038,.06],.141,1)
      m.rod([.075,.038,.06],[0,.365,.08],.139)
      m.oval(.09,.4,.085,.45,.2,.28,1,8);break
    case "tail":m.wire([[-.52,0,0],[-.29,.087,0],[.18,-.05,0],[.41,-.22,0]],.079,1);m.oval(.441,-.24,0,.15,.17,.15,2,6);break
    case "wing":case "fin":
      m.plate([[-.5,.04],[.47,-.42],[.27,-.16],[.49,.12],[.15,.059],[.31,.3],[-.17,.22]],0,.139,form==="fin"?1:0)
      m.rod([-.41,.054,.08],[.2,-.17,.08],.027);break
    case "tree":case "sprout":
      m.rod([0,.5,0],[0,-.34,0],.039,2)
      if(form==="tree"){
        for(let i=0;i<2;i++)m.loft(0,i*.25,0,[[-.58,.016,.016,0],[-.058,.235+i*.06,.235+i*.06,0]],1+i,6)
      }else for(let j=0;j<5;j++){
        const q=j%2===0?1:-1,y=.22-j*.166
        m.rod([0,y+.085,0],[q*.19,y-.04,0],.035)
        m.oval(q*.18,y,.041,.24,.15,.16,1,6)
      }
      break
    case "leaf":case "petal":
      m.plate([[-.5,0],[-.16,-.195],[.217,-.19],[.51,0],[.2,.18],[-.11,.23]],0,.083,form==="leaf"?1:0)
      m.rod([-.5,0,.057],[.23,0,.057],.024);break
    case "antenna":case "lamp":
      m.rod([0,.5,0],[.081,-.245,0],.052)
      m.oval(.081,-.285,0,form==="lamp"?.46:.24,.31,.31,1,8);break
    case "eye":m.oval(0,0,0,.84,.92,.73);m.oval(.088,0,.3,.45,.57,.27,3,8);break
    case "bell":m.loft(0,0,0,[[-.41,.105,.105,0],[-.29,.249,.249,0],[.084,.31,.31,0],[.236,.451,.451,0]],1);m.oval(0,.3,0,.227,.22,.198,3);break
    case "ring":m.hoop(0,0,0,.394,.395,.067,1);break
    case "pipe":m.loft(0,0,0,[[-.5,.19,.19,0],[-.35,.19,.19,0],[-.35,.13,.13,0],[.5,.13,.13,0]],1,8);break
    case "star":m.plate(Array.from({length:10},(_,i):Point=>[Math.sin(TAU*i/10)*(i%2?.225:.5),-Math.cos(TAU*i/10)*(i%2?.225:.5)]),0,.157);break
    case "tentacle":m.wire([[0,-.49,0],[.1,-.238,0],[.016,0,0],[-.151,.28,.04],[-.11,.42,.05],[.044,.365,.053]],.065,1);break
    case "bridge":
      m.box(0,0,0,1,.14,.38,1)
      for(const q of [-1,1])m.box(q*.41,.19,0,.095,.34,.29,2)
      break
    case "balloon":m.oval(0,-.1,0,.65,.746,.64);m.rod([0,.26,0],[0,.5,0],.02);break
    case "person":m.oval(0,-.34,0,.327,.327,.327,1,6);m.rod([0,-.194,0],[0,.18,0],.113);for(const q of [-1,1])m.rod([0,.1,0],[q*.13,.48,0],.065);break
    case "drop":m.loft(0,0,0,[[-.5,.014,.014,0],[.202,.21,.21,0],[.46,.12,.12,0]],1,6);break
    case "cloud":for(const q of [-1,0,1])m.oval(q*.291,q===0?-.082:0,0,.45,.384,.43,0,8);break
    case "key":m.hoop(0,-.26,0,.24,.22,.078);m.rod([0,-.03,0],[0,.5,0],.071);m.box(.085,.33,0,.205,.133,.1,2);break
    case "sail":m.plate([[-.35,-.52],[.41,.43],[-.35,.43]],0,.058);m.rod([-.37,-.54,0],[-.37,.5,0],.027);break
    case "rock":m.loft(0,0,0,[[-.45,.062,.085,0],[.27,.444,.364,.041],[.48,.38,.38,0]],1,6);break
    case "ear":m.oval(0,0,0,.43,.97,.37);m.oval(0,-.048,.135,.24,.704,.169,1,8);break
    case "panel":m.box(0,0,0,.944,.64,.098,1);m.box(0,0,.075,.795,.49,.06);break
    case "ball":m.oval(0,0,0,.925,.925,.925);break
  }
  return m
}
