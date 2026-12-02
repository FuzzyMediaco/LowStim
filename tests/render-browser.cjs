"use strict";
const {chromium,webkit}=require("playwright");
const http=require("node:http"), fs=require("node:fs/promises"), path=require("node:path"), assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../dist");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".ttf":"font/ttf",".png":"image/png",".webmanifest":"application/manifest+json"};
const server=http.createServer(async(req,res)=>{
  try{
    const resource=new URL(req.url,"http://127.0.0.1").pathname;
    const name=resource==="/"?"index.html":resource.slice(1);
    const file=path.join(root,name);
    if(!file.startsWith(root+"/"))throw Error("Outside fixture");
    const bytes=await fs.readFile(file);
    res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(bytes);
  }catch{res.writeHead(404);res.end();}
});
const engines=process.env.CHROMIUM_ONLY ? [["Chromium",chromium]] : [["Chromium",chromium],["WebKit",webkit]];
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  try {
    for(const [name,engine] of engines){
      const browser=await engine.launch(name==="Chromium"?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]}:{});
      try {
        const page=await browser.newPage({viewport:{width:420,height:850},reducedMotion:"reduce"});
        const errors=[];page.on("pageerror",error=>errors.push(error.message));
        await page.goto("http://127.0.0.1:"+server.address().port);
        assert.equal(await page.locator("button:visible").count(),0);
        const evidence=await page.evaluate(async()=>{
          const api=globalThis.LowStimStudio, examples=await (await fetch("examples.json")).json();
          const image=document.createElement("canvas");image.width=api.WIDTH;image.height=api.HEIGHT;
          const ctx=image.getContext("2d"), times=[];
          const unique=new Set();
          for(const example of examples) {
            const scene=api.start(example.scene);
            for(let i=0;i<48;i++){
              const start=performance.now();
              api.step(scene,1/60);api.paint(ctx,scene);
              times.push(performance.now()-start);
            }
            const pixels=ctx.getImageData(0,0,image.width,image.height).data;
            let hash=2166136261,ink=0;
            for(let i=0;i<pixels.length;i+=4){hash=Math.imul(hash^pixels[i],16777619);if(pixels[i]<155)ink++;}
            if(ink<55)throw Error("Unreadable scene "+example.id);
            unique.add(hash);
          }
          times.sort((a,b)=>a-b);
          return {frames:times.length,scenes:unique.size,examples:examples.length,p50:times[Math.floor(times.length*.50)],p95:times[Math.floor(times.length*.95)]};
        });
        assert.equal(evidence.scenes,evidence.examples);
        assert.ok(evidence.p95<33,"95th percentile render time exceeded the test budget");
        await page.locator("#surface").press("x");await page.locator("#idea").fill("a house in a meadow");
        await page.locator("#idea").press("Enter");await page.locator("#save").click();
        await page.waitForFunction(async()=> (await LowStimAccount.list()).length===1);
        assert.deepEqual(errors,[]);
        console.log(name,JSON.stringify(evidence),"drawing canvas, typed creation, device save");
      }finally{await browser.close();}
    }
  }finally{server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
