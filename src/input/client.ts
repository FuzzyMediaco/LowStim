import {analyzeSketch} from "./sketch"
import type {Reply, Request, Sketch, SketchMode, Stroke} from "./sketch"

let sequence = 0
let worker: Worker | undefined
let receive: ((data: Sketch) => void) | undefined
export function interpret(strokes: Stroke[], mode: SketchMode, signal?: AbortSignal): Promise<Sketch> {
  if (!strokes.length) return Promise.resolve({objects:[],arrows:[],classifier:"none"})
  if (signal?.aborted) return Promise.reject(signal.reason)
  return new Promise((resolve,reject) => {
    if (receive) receive(analyzeSketch([],mode))
    const id = ++sequence
    const dispose = () => { clearTimeout(timer); signal?.removeEventListener("abort",abort); receive=undefined }
    const abort = () => { dispose(); reject(signal?.reason) }
    const fallback = () => {
      worker?.terminate(); worker=undefined
      try { dispose(); resolve(analyzeSketch(strokes,mode)) } catch (error) { reject(error) }
    }
    const timer = setTimeout(fallback,3500)
    receive = result => { dispose(); resolve(result) }
    signal?.addEventListener("abort",abort,{once:true})
    try {
      worker ??= new Worker("interpret-worker.js")
      worker.onmessage = ({data}: MessageEvent<Reply>) => {
        if (data.id!==id||!receive) return
        if (data.result) receive(data.result); else fallback()
      }
      worker.onerror = event => { event.preventDefault(); fallback() }
      const request: Request = {id,strokes,mode}
      worker.postMessage(request)
    } catch { fallback() }
  })
}
