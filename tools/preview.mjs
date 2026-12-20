// Owner-only development preview. Static files and real Worker range handlers.
// Deliberately no D1 binding or sign-in proxy. Do not log request contents.
import {createServer} from "node:http";
import {stat,realpath} from "node:fs/promises";
import {createReadStream} from "node:fs";
import {fileURLToPath} from "node:url";
import {Readable} from "node:stream";
import {sep,extname,resolve} from "node:path";
import worker from "../cloud/worker.mjs";
const port=Number(process.argv[2]||3000);
const root=await realpath(fileURLToPath(new URL("../dist/",import.meta.url)));
const types={".js":"text/javascript",".css":"text/css",".html":"text/html",".json":"application/json",
 ".png":"image/png",".ttf":"font/ttf",".webmanifest":"application/manifest+json",".wasm":"application/wasm",".zip":"application/zip"};
globalThis.FixedLengthStream=class extends TransformStream {constructor(){super()}};
const ASSETS={async fetch(request){
  const {pathname}=new URL(request.url);
  const name=pathname==="/"?"index.html":pathname==="/gallery"?"gallery.html":pathname.slice(1);
  const file=await realpath(resolve(root,name)).catch(()=>null);
  if(!file||!file.startsWith(root+sep))return new Response("Missing file",{status:404});
  const info=await stat(file);
  if(!info.isFile())return new Response("Missing file",{status:404});
  const range=/^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range")||"");
  const start=Number(range?.[1]||0),end=Math.min(info.size-1,Number(range?.[2]||info.size-1));
  if(end<start)return new Response(null,{status:416});
  const headers={"Content-Type":types[extname(file)]||"application/octet-stream","Content-Length":String(end-start+1),"Accept-Ranges":"bytes"};
  if(range)headers["Content-Range"]="bytes "+start+"-"+end+"/"+info.size;
  return new Response(request.method==="HEAD"?null:Readable.toWeb(createReadStream(file,{start,end})),{headers,status:range?206:200});
}};
createServer(async(req,res)=>{
  try{
    if(!["GET","HEAD"].includes(req.method)){res.writeHead(405);res.end();return}
    const url=new URL(req.url,"http://127.0.0.1:"+port);
    if(url.pathname.startsWith("/api/")){
      res.writeHead(503,{"Content-Type":"application/json"});res.end(JSON.stringify({error:"This preview keeps your work on this device. Use guest mode."}));return;
    }
    const response=await worker.fetch(new Request(url,{method:req.method,headers:req.headers}),{ASSETS},{waitUntil(p){p.catch(()=>{})}});
    res.writeHead(response.status,{...Object.fromEntries(response.headers),"Cross-Origin-Opener-Policy":"same-origin","Cross-Origin-Embedder-Policy":"require-corp","X-Content-Type-Options":"nosniff"});
    if(!response.body){res.end();return}
    const stream=Readable.fromWeb(response.body);
    res.on("close",()=>stream.destroy());
    stream.on("error",()=>res.destroy());stream.pipe(res);
  }catch{if(!res.headersSent)res.writeHead(500);res.end()}
}).listen(port,"0.0.0.0");
