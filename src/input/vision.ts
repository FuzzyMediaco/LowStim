import type {Point} from "../engine/schema"
import {clamp} from "../engine/math"

export type Candidate = {label: string; p: number}
export type Net = {labels: string[]; layers: [number,string][]; version?:string}

const decoded = new WeakMap<Net,Float32Array[]>()
function weights(net: Net) {
  let result = decoded.get(net)
  if (!result) {
    result = net.layers.map(([scale,data]) => Float32Array.from(atob(data), c => {
      const byte = c.charCodeAt(0)
      return (byte > 127 ? byte-256 : byte)*scale
    }))
    decoded.set(net,result)
  }
  return result
}

export type Bounds = {left:number;top:number;right:number;bottom:number}
export function bounds(paths: Point[][]): Bounds {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const line of paths) for (const [x,y] of line) {
    left = Math.min(left,x); right = Math.max(right,x)
    top = Math.min(top,y); bottom = Math.max(bottom,y)
  }
  return {left,top,right,bottom}
}
export const center = (area: Bounds): Point => [(area.left+area.right)/2,(area.top+area.bottom)/2]

export function raster(paths: Point[][], thicker = false) {
  const pixels = new Float32Array(400), area = bounds(paths), [mx,my] = center(area)
  const scale = 16 / Math.max(area.right-area.left,area.bottom-area.top,1)
  function draw(px: number, py: number) {
    const x = Math.floor(px), y = Math.floor(py), dx = px-x, dy = py-y, i = y*20+x
    pixels[i] = Math.max(pixels[i]??0,(1-dx)*(1-dy))
    pixels[i+1] = Math.max(pixels[i+1]??0,dx*(1-dy))
    pixels[i+20] = Math.max(pixels[i+20]??0,(1-dx)*dy)
    pixels[i+21] = Math.max(pixels[i+21]??0,dx*dy)
  }
  for (const path of paths) {
    let previous: Point | undefined
    for (const [x,y] of path) {
      const px = (x-mx)*scale+9.5, py = (y-my)*scale+9.5
      if (previous) {
        const steps = Math.max(1,Math.ceil(Math.max(Math.abs(px-previous[0]),Math.abs(py-previous[1]))*2))
        for (let i=0;i<steps;i++) draw(previous[0]+(px-previous[0])*i/steps,previous[1]+(py-previous[1])*i/steps)
      }
      draw(px,py); previous = [px,py]
    }
  }
  if (!thicker) return pixels
  const ink = pixels.slice()
  for (let i=21;i<379;i++) {
    const spread = Math.max(pixels[i-1]??0,pixels[i+1]??0,pixels[i-20]??0,pixels[i+20]??0)
    ink[i] = clamp(Math.max((pixels[i]??0)*1.55,spread*.53),0,1)
  }
  return ink
}

function conv(data: Float32Array, side: number, channels: number, filters: number, kernel: Float32Array, bias: Float32Array) {
  const size = Math.ceil(side/2), out = new Float32Array(size*size*filters)
  for (let f=0;f<filters;f++) for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    let v = bias[f]??0
    for (let c=0;c<channels;c++) for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) {
      const sy = y*2+dy, sx = x*2+dx
      if (sy >= 0 && sy < side && sx >= 0 && sx < side) {
        const input = (c*side+sy)*side+sx, index = (f*channels+c)*9+(dy+1)*3+dx+1
        v += (data[input]??0)*(kernel[index]??0)
      }
    }
    out[(f*size+y)*size+x] = Math.max(0,v)
  }
  return out
}

export function classifyImage(net: Net, pixels: Float32Array) {
  const [kernel1,bias1,kernel2,bias2,dense,bias] = weights(net)
  if (!kernel1 || !bias1 || !kernel2 || !bias2 || !dense || !bias) return []
  const out = conv(conv(pixels,20,1,12,kernel1,bias1),10,12,24,kernel2,bias2)
  const logits = net.labels.map((_,i) => {
    let sum = bias[i]??0
    for (let j=0;j<out.length;j++) sum += (out[j]??0)*(dense[i*out.length+j]??0)
    return sum
  })
  const max = Math.max(...logits), masses = logits.map(n=>Math.exp(n-max))
  const total = masses.reduce((sum,n)=>sum+n,0)
  return net.labels.map((label,i) => ({label,p:(masses[i]??0)/total})).sort((a,b)=>b.p-a.p).slice(0,4)
}
