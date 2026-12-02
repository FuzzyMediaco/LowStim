import {analyzeSketch} from "./sketch"
import type {Request,Reply} from "./sketch"

const worker = globalThis as unknown as {
  importScripts(...urls: string[]): void
  onmessage: ((event: MessageEvent<Request>) => void) | null
  postMessage(reply: Reply): void
}
worker.importScripts("sketch-model.js","catalog.js","scene.js","vision-weights.js","glyph-weights.js")
worker.onmessage = ({data}) => {
  try {
    if (!Array.isArray(data.strokes) || !["draw","handwriting"].includes(data.mode)) throw new Error("Invalid drawing")
    worker.postMessage({id:data.id,result:analyzeSketch(data.strokes,data.mode)})
  } catch {
    worker.postMessage({id:data.id,error:"The drawing could not be interpreted."})
  }
}
