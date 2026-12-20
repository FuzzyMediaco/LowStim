import type {Point} from "./schema"
import {clamp,distance,round} from "./math"

// Find load-bearing points along the lower side of an irregular drawing.
// A stroke can return to its start repeatedly (a chain of drawn loops).
export function feet(paths:Point[][]) {
  const bases:Point[]=[]
  for(const path of paths){
    const collect=(from:number,to:number)=>{
      const group=path.slice(from,to+1)
      const bottom=Math.max(...group.map(p=>p[1]))
      const top=Math.min(...group.map(p=>p[1]))
      if(bottom<.02||bottom-top<.12)return
      const band=group.filter(p=>bottom-p[1]<.11)
      const x=band.reduce((sum,p)=>sum+p[0],0)/band.length
      if(!bases.some(([at])=>Math.abs(x-at)<.20))bases.push([x,bottom])
    }
    let start=0
    for(let j=3;j<path.length;j++){
      let loop=-1
      for(let i=j-3;i>=start;i--){
        if(distance(path[i]!,path[j]!)<.13){loop=i;break}
      }
      if(loop<0)continue
      collect(loop,j);start=j
    }
  }
  return bases.sort((a,b)=>a[0]-b[0]).slice(0,8)
}

// If the leg count was explicitly specified, intersect equally spaced
// vertical lines with the actual outline. Preserve unequal belly height.
export function footAt(paths:Point[][],bases:Point[],i:number,count:number):Point{
  if(bases.length===count)return bases[i]!
  const x=(i+.5)*1.52/count-.76
  let bottom=-Infinity
  for(const path of paths)for(let j=1;j<path.length;j++){
    const a=path[j-1]!,b=path[j]!
    if((a[0]-x)*(b[0]-x)>0||a[0]===b[0])continue
    bottom=Math.max(bottom,a[1]+(x-a[0])/(b[0]-a[0])*(b[1]-a[1]))
  }
  return [round(x,1000),bottom===-Infinity?.78:round(clamp(bottom,-.86,1),1000)]
}
