import {clamp,rng} from "./math"
import type {Ink,Point} from "./schema"
import type {Body,Simulation} from "./simulation"

export const palette:Record<Ink,string> = {paper:"#fff",light:"#e4e4e2",gray:"#a1a29f",dark:"#585956",ink:"#222321"}
export const dot = (c:CanvasRenderingContext2D,x:number,y:number,color:string,size=1) => {
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),size,size)
}

export function line(c:CanvasRenderingContext2D,start:Point,end:Point,color:string,size=1) {
  c.fillStyle=color
  let x=Math.round(start[0]),y=Math.round(start[1])
  const ex=Math.round(end[0]),ey=Math.round(end[1])
  const dx=Math.abs(ex-x),dy=-Math.abs(ey-y),sx=x<ex?1:-1,sy=y<ey?1:-1
  let error=dx+dy
  while(true){
    c.fillRect(x,y,size,size)
    if(x===ex&&y===ey)break
    const change=2*error
    if(change>=dy){error+=dy;x+=sx}
    if(change<=dx){error+=dx;y+=sy}
  }
}

export function stroke(c:CanvasRenderingContext2D,points:Point[],color:string,size=1,closed=false) {
  for(let i=1;i<points.length;i++)line(c,points[i-1]!,points[i]!,color,size)
  if(closed&&points.length>2)line(c,points.at(-1)!,points[0]!,color,size)
}

export function polygon(c:CanvasRenderingContext2D,points:Point[],fill:string,edge?:string) {
  if(points.length<3)return
  const minY=Math.ceil(Math.min(...points.map(p=>p[1]))), maxY=Math.floor(Math.max(...points.map(p=>p[1])))
  c.fillStyle=fill
  for(let y=minY;y<=maxY;y++){
    const hits:number[]=[]
    for(let i=0;i<points.length;i++){
      const a=points[i]!, b=points[(i+1)%points.length]!
      if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y))hits.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))
    }
    hits.sort((a,b)=>a-b)
    for(let i=0;i+1<hits.length;i+=2){const x=Math.ceil(hits[i]!);c.fillRect(x,y,Math.max(1,Math.floor(hits[i+1]!)-x+1),1)}
  }
  if(edge)stroke(c,points,edge,1,true)
}

export function oval(x:number,y:number,w:number,h:number,segments=28):Point[] {
  return Array.from({length:segments},(_,i)=>{
    const angle=i/segments*Math.PI*2
    return [x+Math.cos(angle)*w,y+Math.sin(angle)*h]
  })
}
const arch = (x:number,y:number,w:number,h:number):Point[] => {
  const top:Point[]=Array.from({length:9},(_,i)=>[x+Math.cos(Math.PI+i*Math.PI/8)*w,y+Math.sin(Math.PI+i*Math.PI/8)*h])
  return [...top,[x+w,y+h],[x-w,y+h]]
}
function regPoly(r:number,count:number,phase=0,x=0,y=0):Point[]{
  return Array.from({length:count},(_,i)=>[x+r*Math.cos(i/count*Math.PI*2+phase),y+r*Math.sin(i/count*Math.PI*2+phase)])
}
function smooth(points:Point[],close:boolean) {
  if(points.length<3)return points
  const next:Point[]=[]
  if(!close)next.push(points[0]!)
  for(let i=0;i<points.length-Number(!close);i++){
    const a=points[i]!,b=points[(i+1)%points.length]!
    next.push([a[0]*.77+b[0]*.23,a[1]*.77+b[1]*.23],[a[0]*.23+b[0]*.77,a[1]*.23+b[1]*.77])
  }
  if(!close)next.push(points.at(-1)!)
  return next
}

export function drawBody(c:CanvasRenderingContext2D,s:Simulation,b:Body,center:Point,ghost=false) {
  const spec=b.spec, w=spec.width*.01*b.scale*b.shapeX,h=spec.height*.01*b.scale*b.shapeY
  const sin=Math.sin(b.angle),co=Math.cos(b.angle)
  const a=spec.shape.detail, seed=(a*2654435761)>>>0
  const [mx,my]=center
  const temper=ghost?palette.light:palette[spec.ink], edge=ghost?"#bebfbb":spec.ink==="ink"?palette.ink:spec.ink==="light"?palette.gray:palette.dark
  const shadow=ghost?palette.paper:palette.light
  const f=(p:Point):Point=>[mx+p[0]*w*co-p[1]*h*sin,my+p[0]*w*sin+p[1]*h*co]
  const shape=(points:Point[],fill=temper,outline=edge)=>polygon(c,points.map(f),fill,outline)
  const trace=(points:Point[],color=edge,weight=1)=>stroke(c,points.map(f),color,weight)
  const ellipse=(x:number,y:number,rx:number,ry:number,fill=temper,outline=edge)=>shape(oval(x,y,rx,ry),fill,outline)
  const box=(x:number,y:number,width:number,height:number,fill=temper,outline=edge)=>shape([[x,y],[x+width,y],[x+width,y+height],[x,y+height]],fill,outline)
  const pin=(x:number,y:number,color=palette.paper,size=1)=>{const [ax,ay]=f([x,y]);dot(c,ax,ay,color,size)}
  const contours=spec.shape.contours
  if (contours?.length && (/\\+ink-[23]$/.test(s.recipe.source.vision??"") || spec.id.startsWith("drawn-"))) {
    const living=spec.motion.some(m=>m.kind==="swim"||m.kind==="flap") && b.active && !s.quiet
    const wave=living?Math.sin(b.phase*8)*(s.reduced?1.4:9):0
    const paths=contours.map(points=>{
      const closed=points.length>=4&&Math.hypot(points[0]![0]-points.at(-1)![0],points[0]![1]-points.at(-1)![1])<.32
      const area=Math.abs(points.reduce((sum,[x,y],i)=>{
        const [u,v]=points[(i+1)%points.length]!
        return sum+x*v-y*u
      },0))
      const pixels=points.map(([x,y]):Point=>[x*48,y*48+Math.max(0,Math.abs(x)-.46)*wave])
      return {points:pixels,closed,area}
    }).sort((a,b)=>Number(b.closed)-Number(a.closed)||b.area-a.area)
    for(const [index,path] of paths.entries()){
      if(path.closed)shape(path.points,index===0&&spec.shape.kind!=="island"?palette.paper:shadow)
      else trace(path.points,edge,index===0?2:1)
    }
    if(spec.shape.kind==="rocket"&&s.actor===b&&s.thrust){
      const y=Math.min(48,Math.max(...paths[0]!.points.map(p=>p[1])))
      const flame=12+Math.sin(s.t*24)*3
      shape([[-9,y],[-5,y+flame*.6],[0,y+flame],[6,y+flame*.45],[9,y]],shadow)
    }
    return
  }
  switch(spec.shape.kind) {
    case "rocket": {
      const fragment=spec.shape.fragment
      if(fragment==="nose"){shape([[-45,48],[-40,9],[-24,-24],[0,-49],[26,-25],[43,9],[45,48]],temper);trace([[-35,33],[34,33]],shadow);break}
      if(fragment==="cabin"){box(-43,-47,86,92,palette.paper);box(31,-46,11,91,shadow,"");ellipse(0,-9,21,18,edge);ellipse(-2,-11,10,8,palette.gray);pin(-8,-14,palette.paper,2);break}
      if(fragment==="fins"){shape([[-48,46],[-39,4],[-24,-26],[-24,-47],[24,-47],[24,-26],[39,4],[48,44],[23,34],[0,40],[-23,34]],temper);box(-24,-46,48,80,palette.paper);trace([[-28,19],[28,19]],palette.gray);break}
      if(fragment==="motor"){shape([[-33,-45],[33,-45],[48,45],[-48,45]],temper);trace([[-37,21],[37,21]],shadow);break}
      const nose=clamp(a%13-2,2,9), fins=a>=2&&a<=5?a:2
      const highest=spec.shape.contours?.flat().reduce<Point|undefined>((point,current)=>!point||current[1]<point[1]?current:point,undefined)
      const tip=clamp((highest?.[0]??((a%9-4)*.02))*27,-18,18)
      const hull:Point[]=[[-23,30],[-25,-11],[-21,-27],[-11+tip*.48,-42],[tip,-50],[11+tip*.48,-42],[21,-27],[25,-11],[23,30],[14,35],[-14,35]]
      for(const sign of [-1,1])shape([[sign*18,8],[sign*40,21],[sign*(45+nose*.35),40],[sign*20,34]],temper)
      shape(hull,palette.paper)
      shape([[tip,-49],[11+tip*.48,-42],[21,-27],[25,-11],[23,30],[13,34],[14,-14],[8,-36]],shadow,"")
      shape([[-23,-15],[-19,-30],[-11+tip*.48,-42],[tip,-50],[11+tip*.48,-42],[19,-30],[23,-15]],temper)
      trace([[-23,-11],[24,-11]])
      shape([[-12,35],[12,35],[18,45],[-18,45]],temper)
      if(fins>=3)shape([[0,11],[-7,35],[0,42],[7,35]],shadow)
      if(fins>=4)for(const sign of [-1,1])trace([[sign*28,24],[sign*39,37]],shadow,2)
      ellipse(0,0,11,8,edge)
      ellipse(-1,-1,6,4,ghost?palette.paper:palette.gray)
      pin(-3,-2,palette.paper,2)
      trace([[-21,21],[20,21]],palette.gray)
      for(const side of [-1,1])pin(17*side,26,edge)
      if(s.thrust&&s.actor===b){
        const tail=46+8+Math.sin(s.t*24)*3
        shape([[-12,44],[-9,53],[0,tail+12],[8,53],[12,44]],palette.light,edge)
        trace([[-4,46],[0,tail],[5,46]],palette.gray)
      }
      break
    }
    case "boat":
      if(s.recipe.camera==="overhead"){
        shape([[0,-50],[-20,-30],[-31,18],[-24,42],[0,49],[24,42],[31,18],[20,-30]],palette.paper)
        shape([[0,-40],[-12,-21],[-18,20],[-13,33],[0,39],[13,33],[18,20],[12,-21]],shadow)
        trace([[0,-40],[0,31]],edge);trace([[-20,12],[20,12]],edge)
        pin(-6,33,edge);pin(6,33,edge)
        break
      }
      shape([[-49,22],[43,21],[31,41],[-30,43],[-41,36]],temper)
      shape([[-42,31],[36,30],[32,35],[-37,36]],palette.gray,"")
      trace([[-7,22],[-7,-46]],edge,2)
      shape([[-8,-41],[-8,17],[-43,18],[-26,-10]],palette.paper)
      shape([[-4,-31],[13,-24],[30,13],[-4,16]],shadow)
      trace([[-28,8],[-10,5]],palette.gray)
      shape([[-7,-46],[14,-45],[9,-36],[-7,-38]],temper)
      if(/pirate/.test(spec.label)){for(let i=-2;i<=2;i++)pin(i*12+4,27,palette.paper,2)}
      else trace([[16,15],[34,21]],edge)
      break
    case "fish": {
      const tail = Math.sin(b.phase*8)*12*(s.reduced?.13:s.quiet?0:1)
      const depth = 26 + a % 11
      shape([[-25,0],[-49,-27+tail],[-44,0],[-51,28+tail],[-20,7]],shadow)
      shape([[-40,-5],[-26,-18],[-8,-depth],[17,-depth],[37,-19],[48,0],[41,17],[21,depth+1],[-8,depth-1],[-26,20]],palette.paper)
      shape([[-23,19],[-9,25],[15,23],[38,11],[41,18],[20,32],[-9,30]],shadow,"")
      shape([[-17,-23],[-7,-43],[11,-47],[16,-32]],shadow)
      shape([[3,11],[-5,26],[18,17],[19,9]],shadow)
      trace([[25,-16],[20,-4],[22,10]],edge)
      ellipse(32,-7,5,5,temper)
      pin(30,-9,palette.paper)
      for(let i=0;i<4;i++)for(let j=0;j<2;j++){const x=-14+i*7,y=-8+j*11;trace([[x,y-3],[x+3,y],[x,y+3]],palette.gray)}
      break
    }
    case "house":case "room": {
      const room=spec.shape.kind==="room"
      const ridge=room?27:41, roof=room?-31:-47
      box(-43,-7,86,53,palette.paper)
      const pitch=(a%12)-6
      shape([[-50,-7],[-ridge,-22],[room?0:pitch,roof],[ridge,-22],[50,-7],[42,-4],[-43,-4]],temper)
      trace([[-45,-6],[room?0:pitch,roof+5],[43,-6]],palette.gray)
      for(let i=0;i<3;i++){
        const y=-10-i*7, inset=9+i*8
        trace([[-40+inset,y],[40-inset,y]],palette.gray)
      }
      if(!room)box(24,-40,9,19,shadow)
      shape(arch(0,22,10,22),shadow)
      pin(4,33,edge)
      const windows=room?[-26,26]:[-27,27]
      for(const x of windows){box(x-8,5,16,16,shadow);trace([[x,5],[x,22]],edge);trace([[x-8,13],[x+8,13]],edge)}
      trace([[-50,46],[50,46]],edge)
      break
    }
    case "machine":
      shape([[-48,-41],[43,-41],[49,-31],[49,38],[39,44],[-41,44],[-49,37],[-49,-32]],shadow)
      box(-43,-35,85,58,palette.paper)
      box(-40,26,80,13,temper)
      trace([[-40,31],[40,31]],palette.gray)
      for(const x of [-43,43])for(const y of [-34,33])pin(x,y,edge,2)
      ellipse(28,31,6,4,b.active?palette.paper:palette.gray)
      trace([[-25,44],[-28,49],[-38,49]],edge,2)
      trace([[25,44],[28,49],[38,49]],edge,2)
      break
    case "gear":case "wheel": {
      const gear=spec.shape.kind==="gear", teeth=gear?9+a%5:12
      const radius=Array.from({length:teeth*4},(_,i)=>i%4===1||i%4===2?48:37)
      const outline=regPoly(1,radius.length).map((point,i):Point=>[point[0]*radius[i]!,point[1]*radius[i]!])
      shape(outline,temper)
      ellipse(0,0,29,29,palette.paper)
      for(let i=0;i<5;i++){
        const deg=i*Math.PI*2/5, x=Math.cos(deg), y=Math.sin(deg)
        trace([[x*9,y*9],[x*28,y*28]],edge,2)
      }
      ellipse(0,0,11,11,shadow)
      break
    }
    case "car":
      if(s.recipe.camera==="overhead"){
        shape([[-27,-46],[26,-46],[36,-32],[34,41],[-34,41],[-36,-31]],palette.paper)
        box(-24,-31,48,19,shadow);box(-23,14,46,13,shadow)
        for(const x of [-44,34])for(const y of [-34,25])box(x,y,10,15,temper)
      }else{
        shape([[-50,5],[-31,-7],[-17,-28],[15,-29],[31,-10],[47,-5],[49,21],[-46,21]],shadow)
        shape([[-24,-9],[-13,-22],[13,-22],[23,-9]],palette.paper)
        for(const x of [-30,29]){ellipse(x,22,14,18,temper);ellipse(x,22,6,7,palette.gray)}
      }
      break
    case "island":case "rock": {
      const island=spec.shape.kind==="island", random=rng(seed)
      const coast:Point[]=regPoly(island?45:42,18).map(([x,y])=>[x*(.8+random()*.27),y*(.75+random()*.31)])
      shape(coast,island?palette.light:palette.gray)
      const inner:Point[]=coast.map(([x,y])=>[x*.8,y*.79])
      if(island){
        shape(inner,palette.paper,palette.gray)
        for(let i=0;i<20;i++){const x=random()*58-29,y=random()*48-24;pin(x,y,i%4===0?palette.dark:palette.gray)}
        for(const [x,y] of [[-20,-3],[0,10],[16,-14]] as Point[]){
          trace([[x-8,y+7],[x,y-9],[x+6,y+7],[x-8,y+7]],edge)
          trace([[x,y+3],[x,y+11]],palette.gray)
        }
      } else {
        trace([[-34,6],[-14,-22],[5,-29],[27,-17],[34,3]],shadow)
        trace([[-27,19],[-5,13],[8,23],[23,16]],edge)
      }
      break
    }
    case "wing": {
      const sweep=Math.sin(b.phase*7)*10*(s.reduced?.12:1)
      shape([[45,-5],[24,-24],[-19,-38+sweep],[-47,-32+sweep],[-31,-15],[-43,-12],[-21,1],[-34,8],[-5,25],[37,18]],palette.paper)
      for(let i=0;i<3;i++)trace([[22,8],[-8-i*7,-5+i*12]],palette.gray)
      break
    }
    case "star": {
      const corners=regPoly(1,10,-Math.PI/2).map((point,i):Point=>[point[0]*(i%2?19:46),point[1]*(i%2?19:46)])
      shape(corners,b.reached?palette.light:palette.paper)
      pin(0,0,edge)
      break
    }
    case "flag":
      trace([[0,46],[0,-45]],edge,2)
      shape([[0,-45],[44,-34],[0,-11]], b.reached?palette.light:temper)
      trace([[-18,46],[19,46]],palette.gray)
      break
    case "ball":case "ellipse":
      ellipse(0,0,45,45,palette.paper)
      trace([[-37,16],[-26,29],[-1,38],[20,31],[35,16]],palette.gray)
      ellipse(-14,-20,9,6,shadow,"")
      break
    case "ring":
      if(b.reached){trace([[-29,1],[-8,22],[31,-20]],palette.gray);break}
      stroke(c,oval(0,0,43,43).map(f),edge,1,true)
      stroke(c,oval(0,0,30,30).map(f),palette.gray,1,true)
      pin(0,0,palette.gray)
      break
    case "block":
      box(-46,-42,92,84,shadow)
      shape([[-46,-42],[-30,-26],[34,-26],[46,-42]],palette.paper)
      trace([[34,-26],[34,42]],palette.gray)
      break
    case "ramp":
      shape([[-48,43],[47,-47],[47,43]],shadow)
      trace([[-27,34],[33,-21],[33,34],[-27,34]],palette.gray)
      break
    case "plant": {
      const wave = Math.sin(b.phase*2)*9*(s.reduced?.1:1)
      trace([[0,45],[-6,15],[7,-14],[wave,-47]],edge,1)
      for(let i=0;i<4;i++){
        const y=28-i*18, sign=i%2?1:-1, offset=sign*(25-i*2)+wave*(i/4)
        shape([[0,y],[offset*.45,y-14],[offset,y-20],[offset*.65,y-4],[0,y]],shadow)
      }
      break
    }
    case "ink":case "creature": {
      const wingRate=b.active&&spec.motion.some(m=>m.kind==="flap")?Math.sin(b.phase*8)*11*(s.reduced?.13:1):0
      const points=spec.shape.contours
      if(spec.shape.kind==="creature"||spec.motion.some(m=>m.kind==="flap")){
        for(const sign of [-1,1])shape([[0,-8],[sign*20,-29],[sign*43,-36+wingRate],[sign*49,-15+wingRate],[sign*25,17],[0,13]],shadow)
      }
      if(points?.length)for(const [i,contour] of points.entries()){
        const scaled=contour.map(([x,y]):Point=>[x*44,y*45])
        const first=scaled[0],end=scaled.at(-1)
        const closed=Boolean(first&&end&&Math.hypot(first[0]-end[0],first[1]-end[1])<22)
        const curved=smooth(scaled,closed)
        if(closed&&curved.length>=4)shape(curved,i%2?shadow:palette.paper)
        else trace(curved,edge,i===0?2:1)
      }else{
        const crest=a%3
        const contour:Point[]=[[-35,-12],[-28,-27],[-17,-21],[-8,-30],[0,crest===1?-49:-40],[15,-21],[29,-28],[37,-11],[35,20],[16,39],[-14,37],[-34,21]]
        shape(smooth(contour,true),palette.paper)
        if(crest===2){trace([[-25,-28],[-32,-46],[-39,-49]],edge,2);trace([[25,-28],[32,-46],[40,-46]],edge,2)}
        if(crest!==1)trace([[30,27],[44,36],[53,25],[49,18]],edge,2)
        for(let i=0;i<3+crest;i++)pin(-15+i*8,22+(i%2)*4,palette.gray)
        trace([[-27,26],[-24,41],[-34,45]],edge,2)
        trace([[26,26],[24,42],[33,46]],edge,2)
      }
      const blink=Math.sin(b.phase*.73)>.989
      for(const x of [-13,13]){
        if(blink)trace([[x-6,-5],[x+6,-5]],edge)
        else {ellipse(x,-5,7,9,temper);pin(x-3,-9,palette.paper,2)}
      }
      trace([[-6,10],[0,13],[6,10]],edge)
      break
    }
    case "catalog":
      if(spec.shape.block!==undefined)Catalog.draw(c,spec.shape.block,mx,my,Math.min(102,Math.max(spec.width,spec.height)*b.scale))
      break
  }
}
