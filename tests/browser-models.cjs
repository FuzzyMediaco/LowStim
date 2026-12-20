// Usage: node tests/browser-models.cjs <qwen.gguf> <whisper.bin> <jfk.wav> [extended.gguf]
// Requires Playwright and Chromium. Set CHROMIUM_PATH when using system Chromium.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const {chromium} = require("playwright");
const root = process.env.LOWSTIM_TEST_DIST ? path.resolve(process.env.LOWSTIM_TEST_DIST) : path.resolve(__dirname, "../dist");
const [planner, speech, wav, extended] = process.argv.slice(2).map(name => path.resolve(name));
if (!planner || !speech || !wav) throw new Error("Pass the official Qwen GGUF, Whisper BIN and JFK sample WAV.");
const packs = new Map([
  ["/model-packs/ggml-tiny.en-q5_1.bin", speech],
  ["/model-packs/qwen2.5-0.5b-instruct-q4_k_m.gguf", planner]
]);
if(extended)packs.set("/model-packs/qwen2.5-1.5b-instruct-q4_k_m.gguf",extended);
const types = {".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",
  ".wasm":"application/wasm",".ttf":"font/ttf",".webmanifest":"application/manifest+json",".png":"image/png"};
let cut = false;
const server = http.createServer(async (req, res) => {
  if (cut) { req.socket.destroy(); return; }
  const pathname = new URL(req.url, "http://localhost").pathname;
  const source = packs.get(pathname) || path.join(root, pathname === "/" ? "index.html" : pathname);
  try {
    const info = await fsp.stat(source);
    res.writeHead(200, {"Content-Type": types[path.extname(source)] || "application/octet-stream",
      "Content-Length": info.size, "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp"});
    fs.createReadStream(source).pipe(res);
  } catch { res.writeHead(404); res.end(); }
});
async function test() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const profile = await fsp.mkdtemp(path.join(os.tmpdir(),"lowstim-browser-models-"));
  const context = await chromium.launchPersistentContext(profile, {executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--disable-dev-shm-usage"]});
  try {
    const page = await context.newPage();
    page.on("pageerror", error => console.error(error.message));
    await page.goto("http://127.0.0.1:" + server.address().port);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("./sw.js");
      await navigator.serviceWorker.ready;

    });
    for (const kind of ["speech","planner",...(extended?["extended"]:[])]) {
      await page.evaluate(kind => LowStimModels.install(kind), kind);
      console.log("Installed", kind);
    }
    await page.waitForFunction(() => navigator.serviceWorker.controller != null);
    cut = true;
    await context.setOffline(true);
    await page.reload();
    const state = await page.evaluate(() => LowStimModels.status());
    assert.ok(state.supported && state.compact && state.planner && state.speech && state.extended===Boolean(extended));
    const audio = (await fsp.readFile(wav)).toString("base64");
    const text = await page.evaluate(async data => {
      const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0));
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const clip = await decoder.decodeAudioData(bytes.buffer);
      return LowStimModels.transcribe(clip.getChannelData(0));
    }, audio);
    assert.match(text, /country/i);
    console.log("Offline Whisper:", text);
    const scene = await page.evaluate(async () => {
      const text = "Hold the rocket to launch into space", options = {seed: 2403, level: "max"};
      const grammar = Forge.gbnf();
      const value = JSON.parse(await LowStimModels.plan(Forge.modelPrompt(text, "", null, options), grammar));
      if (!Forge.validPlan(value)) throw new Error("Model output failed scene tool validation.");
      const legacy=Forge.recipe(text,"",null,{...options,plan:value});
      const recipe=LowStimStudio.compose({idea:text,...options,legacy,planner:"qwen2.5-local"});
      const world=LowStimStudio.start(recipe);LowStimStudio.press(world,{x:world.x,y:world.y});
      for(let i=0;i<120;i++)LowStimStudio.step(world,1/60);
      if (!LowStimStudio.isScene(recipe)||world.altitude<30) throw new Error("The generated scene cannot replay.");
      return {value, name: recipe.name, altitude:Math.round(world.altitude)};
    });
    console.log("Offline Qwen:", JSON.stringify(scene));
    const kit=await page.evaluate(async()=>{
      const api=LowStimStudio,idea="Make a turtle with a windmill and a village on its back";
      const req=api.toolRequest(idea,"turtle");
      const t=performance.now();
      const steps=api.readTools(JSON.parse(await LowStimModels.plan(req.prompt,req.grammar)));
      if(!steps?.length)throw Error("Invalid workshop response");
      const options={seed:416,level:"medium"};
      const recipe=api.compose({idea,...options,tools:steps,legacy:Forge.recipe(idea,"",null,options),planner:"qwen-workshop"});
      if(!api.isScene(recipe)||!recipe.space?.parts.some(p=>p.form==="cabin")||!recipe.space.parts.some(p=>p.form==="rotor"))throw Error("Missing compound structure");
      return {steps,ms:Math.round(performance.now()-t),parts:recipe.space.parts.length};
    });
    console.log("Offline spatial tools:",JSON.stringify(kit));
    if(process.env.LOWSTIM_EVAL){
      const {validation}=require("../offline/tuning/workshop.cjs");
      const samples=[];
      for(const {idea,base,target} of validation) {
        const v=await page.evaluate(async({idea,base,guided})=>{
          const start=performance.now(),api=LowStimStudio,req=api.toolRequest(idea,base,[],guided);
          const output=api.readTools(JSON.parse(await LowStimModels.plan(req.prompt,req.grammar)));
          return {output,ms:Math.round(performance.now()-start)};
        },{idea,base,guided:!process.env.LOWSTIM_UNGUIDED});
        const correct=target.filter(t=>v.output?.some(obj=>obj.form===t.form&&obj.do===t.do&&obj.when===t.when)).length;
        samples.push({idea,target,...v,correct});
        console.log("Validation",JSON.stringify(samples.at(-1)));
        fs.writeFileSync(process.env.LOWSTIM_EVAL,JSON.stringify(samples,null,2)+"\n");
      }
    }
    if(process.env.LOWSTIM_LEGACY_EVAL){
      const rows=fs.readFileSync(path.join(__dirname,"../offline/training-examples.jsonl"),"utf8").trim().split("\n").map(JSON.parse);
      const logs=[];
      for(const [i,row] of rows.entries()){
        const r=await page.evaluate(async({text,seed})=>{
          const opts={seed,level:"max"},start=performance.now();
          try{
            const tool=JSON.parse(await LowStimModels.plan(Forge.modelPrompt(text,"",null,opts),Forge.gbnf(text,"",null,opts)));
            return {tool,valid:Forge.validPlan(tool),ms:Math.round(performance.now()-start)};
          }catch{return {valid:false,ms:Math.round(performance.now()-start)}}
        },{text:row.held_out_input,seed:i+100});
        logs.push({input:row.held_out_input,expected:row.tool,...r});
        fs.writeFileSync(process.env.LOWSTIM_LEGACY_EVAL,JSON.stringify(logs,null,2)+"\n");
      }
      console.log("Original planner calls",logs.filter(l=>l.valid).length,"/",logs.length);
    }
    if(process.env.LOWSTIM_FINAL){
      const results=[];
      const cases=require("../offline/evaluation/spatial/final.json");
      for(const profile of ["built-in", "planner", ...(extended?["extended"]:[])]){
        if(profile!=="built-in")await page.evaluate(key=>LowStimModels.select(key),profile);
        for(const [i,candidate] of cases.entries()){
          const out=await page.evaluate(async({idea,base,forms,count,action,trigger,i,profile})=>{
            const api=LowStimStudio,opts={seed:741+i,level:"medium"};
            const start=performance.now(),legacy=Forge.recipe(idea,"",null,opts);
            const initial=api.compose({idea,...opts,legacy,planner:"built-in-3"});
            let tools,error;
            if(profile!=="built-in")try{
              const {prompt,grammar}=api.toolRequest(idea,initial.subject);
              tools=api.readTools(JSON.parse(await LowStimModels.plan(prompt,grammar)));
              if(!tools)error="Invalid tool list";
            }catch{error="Model call failed"}
            const scene=tools?api.compose({idea,...opts,legacy,tools,planner:"qwen-workshop"}):initial;
            const ms=Math.round(performance.now()-start);
            const {parts,rules}=scene.space;
            const subjects=[...parts.map(p=>p.form),...scene.nodes.filter(n=>n.id!==scene.actor).map(n=>n.shape.kind)];
            const missing=forms.filter(f=>!subjects.includes(f));
            const main=scene.nodes.find(n=>n.id===scene.actor);
            const checkSubject=scene.subject.toLowerCase()===base||main.shape.kind===base;
            const checkCounts=Object.entries(count||{}).every(([f,k])=>subjects.filter(v=>f===v).length===k);
            const checkRule=!(trigger||action)||rules.some(r=>(!trigger||r.when===trigger)&&(!action||r.do===action)&&
              parts.some(p=>p.id===r.target&&forms.includes(p.form)));
            const ok=api.isScene(scene)&&checkSubject&&checkCounts&&!missing.length&&checkRule&&!error;
            return {idea,profile,tools,error,ms,subject:scene.subject,subjects,missing,checkSubject,checkCounts,checkRule,ok};
          },{...candidate,i,profile});
          results.push(out);
          fs.writeFileSync(process.env.LOWSTIM_FINAL,JSON.stringify(results,null,2)+"\n");
          console.log("Final",profile,out.ok,out.ms,out.idea);
        }
      }
    }
    if(extended) {
      await page.evaluate(()=>LowStimModels.select("extended"));
      const composition=await page.evaluate(async()=>{
        const studio=LowStimStudio;
        const req=studio.compositionRequest("A small boat steering around rocks, with a lighthouse to its right","boat","ocean");
        const value=studio.modelComposition(JSON.parse(await LowStimModels.plan(req.prompt,req.grammar)));
        return value;
      });
      assert(composition?.objects?.length);
      console.log("Offline extended Qwen composition:",JSON.stringify(composition));
      await page.evaluate(()=>LowStimModels.remove("extended"));
      assert.equal((await page.evaluate(()=>LowStimModels.status())).extended,false);
    }
  } finally { await context.close(); await fsp.rm(profile,{recursive:true,force:true}); }
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
