export type Weight = {name:string;url:string;bytes:number;sha256:string}
type Hash = {update(chunk:Uint8Array):unknown;digest(encoding:"hex"):string}
type Options = {cache:Cache;base:URL;hash:()=>Promise<Hash>;fetcher?:typeof fetch;sizing?:number}
type Source = {file?:Blob;signal:AbortSignal;progress?:(fraction:number)=>void}

const PART_BYTES = 8*1024*1024
const valid = (info:Weight) => Number.isSafeInteger(info.bytes)&&info.bytes>0&&info.bytes<=2_500_000_000&&/^[a-f0-9]{64}$/.test(info.sha256)

export function storeModels({cache,base,hash,fetcher=fetch,sizing=PART_BYTES}:Options) {
  const url = (path:string) => new URL(path,base).href
  const archive = (info:Weight) => url("model-files/"+info.sha256)
  const key = (info:Weight,part:number|string) => url("model-files/v2/"+info.sha256+"/"+part)
  const partSize = (info:Weight,index:number) => Math.min(sizing,info.bytes-index*sizing)
  const nParts = (info:Weight) => Math.ceil(info.bytes/sizing)
  const sameLength = (res:Response|undefined,length:number) => Number(res?.headers.get("content-length"))===length

  async function progress(info:Weight) {
    if(!valid(info))return 0
    if (await cache.match(archive(info))) return info.bytes
    let total = 0
    for(let i=0;i<nParts(info);i++) {
      if(!sameLength(await cache.match(key(info,i)),partSize(info,i)))break
      total += partSize(info,i)
    }
    return total
  }

  async function ready(info:Weight) {
    if(!valid(info))return false
    const marker = await cache.match(key(info,"verified"))
    if (!marker) return Boolean(await cache.match(archive(info)))
    return sameLength(await cache.match(key(info,nParts(info)-1)),partSize(info,nParts(info)-1))
  }

  async function remove(info:Weight) {
    if(!valid(info))return
    await cache.delete(key(info,"verified"))
    await cache.delete(archive(info))
    for(let i=0;i<nParts(info);i++)await cache.delete(key(info,i))
  }

  async function download(info:Weight,offset:number,signal:AbortSignal) {
    const expected = new URL(info.url)
    if(expected.protocol!=="https:"||expected.hostname!=="huggingface.co")throw new Error("The model download link is invalid.")
    const headers: HeadersInit=offset?{Range:"bytes="+offset+"-"}:{}
    const opts = {credentials:"omit" as const,referrerPolicy:"no-referrer" as const,headers,signal}
    // A complete desktop archive or the hosted Worker can supply the same pinned file.
    const filename = expected.pathname.split("/").at(-1)!
    let response = await fetcher(url("model-packs/"+filename),opts).catch(error => {
      signal.throwIfAborted()
      return undefined
    })
    if(!response?.ok||response.headers.get("content-type")?.includes("text/html")) {
      await response?.body?.cancel()
      response=await fetcher(expected,opts)
    }
    if(!response.ok||!response.body||response.headers.get("content-type")?.includes("text/html")) throw new Error("The model is unavailable. You can resume or import the verified file.")
    const length = Number(response.headers.get("content-length"))
    if(response.status===206){
      const range=response.headers.get("content-range")
      const matched = range?.match(/^bytes (\d+)-(\d+)\/(\d+)$/)
      if (!matched || Number(matched[1])!==offset || Number(matched[2])!==info.bytes-1 || Number(matched[3])!==info.bytes){
        await response.body.cancel()
        throw new Error("The server did not send the requested model range.")
      }
      return {stream:response.body,skip:0}
    }
    if(length&&length!==info.bytes) {
      await response.body.cancel()
      throw new Error("The download has an unexpected size.")
    }
    return {stream:response.body,skip:offset}
  }

  async function transfer(info:Weight,{file,signal,progress:report}:Source) {
    if(!valid(info))throw new Error("The model manifest entry is invalid.")
    if(file&&file.size!==info.bytes)throw new Error("Choose the complete "+info.name+" file.")
    if(await ready(info)){report?.(1);return}
    const current = await progress(info)
    const free = await globalThis.navigator?.storage?.estimate?.().catch(()=>undefined)
    if(free?.quota&&free.quota-(free.usage??0)<info.bytes-current+PART_BYTES)
      throw new Error("Free "+Math.ceil((info.bytes-current)/1e6)+" MB for the remaining download and retry.")
    report?.(Math.min(.99,current/info.bytes))
    let index=Math.floor(current/sizing)
    if(current < info.bytes){
      const source=file?{stream:file.slice(current).stream(),skip:0}:await download(info,current,signal)
      const reader=source.stream.getReader()
      let skip=source.skip, total=current, offset=0, data=new Uint8Array(partSize(info,index))
      const abort=()=>{reader.cancel().catch(()=>{})}
      signal.addEventListener("abort",abort,{once:true})
      try {
        while(true){
          signal.throwIfAborted()
          const {done,value}=await reader.read()
          signal.throwIfAborted()
          if(done)break
          let at=Math.min(skip,value.length)
          skip-=at
          while(at<value.length) {
            if(index>=nParts(info))throw new Error("The model download exceeded its expected size.")
            const length=Math.min(value.length-at,data.length-offset)
            data.set(value.subarray(at,at+length),offset)
            offset+=length;at+=length;total+=length
            if(offset===data.length){
              await cache.put(key(info,index),new Response(data,{headers:{"Content-Type":"application/octet-stream","Content-Length":String(data.length)}}))
              index++;offset=0
              if(index<nParts(info))data=new Uint8Array(partSize(info,index))
              report?.(Math.min(.99,total/info.bytes))
            }
          }
        }
        if(total!==info.bytes)throw new Error("Download paused. Resume to continue where it stopped.")
      } finally {
        signal.removeEventListener("abort",abort)
        await reader.cancel().catch(()=>{})
      }
    }
    const streamHash=await hash()
    for(let i=0;i<nParts(info);i++){
      signal.throwIfAborted()
      const part=await cache.match(key(info,i))
      if(!part||!sameLength(part,partSize(info,i)))throw new Error("A model part is missing. Resume the download.")
      streamHash.update(new Uint8Array(await part.arrayBuffer()))
    }
    if(streamHash.digest("hex")!==info.sha256){
      await remove(info)
      throw new Error("The model checksum did not match. Download it again or choose another copy.")
    }
    signal.throwIfAborted()
    await cache.put(key(info,"verified"),new Response(info.sha256,{headers:{"Content-Type":"text/plain"}}))
    report?.(1)
  }

  async function blob(info:Weight) {
    const old=await cache.match(archive(info))
    if(old)return old.blob()
    if(!await ready(info))throw new Error("Install "+info.name+" before using it.")
    const parts:Blob[]=[]
    for(let i=0;i<nParts(info);i++){
      const data=await cache.match(key(info,i))
      if(!data||!sameLength(data,partSize(info,i))){
        await cache.delete(key(info,"verified"))
        throw new Error("Some model files were removed from storage. Resume model setup.")
      }
      parts.push(await data.blob())
    }
    return new Blob(parts,{type:"application/octet-stream"})
  }
  return {transfer,blob,ready,progress,remove}
}
