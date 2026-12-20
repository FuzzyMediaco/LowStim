"use strict";
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const {buildSync}=require("esbuild");
const root=path.resolve(__dirname,"..");
const arg=name=>process.argv[process.argv.indexOf(name)+1];
const dist=process.argv.includes("--dist")?path.resolve(arg("--dist")):path.join(root,"dist");
const model=process.argv.includes("--weights")?path.resolve(arg("--weights")):path.join(dist,"vision-weights.js");
const env=vm.createContext({console,structuredClone,atob,performance});
for(const file of ["sketch-model.js","catalog.js","scene.js","glyph-weights.js","studio-engine.js"])
  vm.runInContext(fs.readFileSync(path.join(dist,file),"utf8"),env,{filename:file});
vm.runInContext(fs.readFileSync(model,"utf8"),env,{filename:"vision-weights.js"});
const code=buildSync({entryPoints:[path.join(root,"src/input/vision.ts")],bundle:true,write:false,format:"iife",globalName:"Vision"}).outputFiles[0].text;
vm.runInContext(code,env);
const {raster,classifyImage}=env.Vision;
const modelWeights=env.LOWSTIM_VISION, studio=env.LowStimStudio;
const input=process.argv.includes("--set")?path.resolve(arg("--set")):path.join(root,"offline/evaluation/quickdraw-fresh.ndjson");
const sample=fs.readFileSync(input,"utf8").trim().split("\n").map(line=>JSON.parse(line));
function damage(strokes,index) {
  const sign=index%2?1:-1, angle=sign*.28, sin=Math.sin(angle), cos=Math.cos(angle);
  return strokes.flatMap(line=>{
    const rotated=line.map(([x,y])=>[x*cos-y*sin,x*sin+y*cos]);
    const removed=rotated.length>5?Math.max(1,Math.floor(rotated.length*.28)):-1;
    return removed<0?[rotated]:[rotated.slice(0,removed),rotated.slice(removed+2)].filter(part=>part.length>1);
  });
}
function measure(strokes,label) {
  if (!strokes.length) return {right:0,matched:0,classified:0};
  const ranked=classifyImage(modelWeights,raster(strokes));
  const objects=studio.analyzeSketch(strokes,"draw",false).objects;
  const primary=objects.slice().sort((a,b)=>b.span[0]*b.span[1]-a.span[0]*a.span[1])[0];
  return {right:Number(ranked[0]?.label===label),matched:Number(primary?.label===label),classified:Number(Boolean(primary?.label))};
}
const counts={};
for(const [i,row] of sample.entries()){
  const result=counts[row.label]??={n:0,clean:{right:0,matched:0,classified:0},rough:{right:0,matched:0,classified:0}};
  result.n++;
  const samples={clean:row.strokes,rough:damage(row.strokes,i)};
  for(const [kind,strokes] of Object.entries(samples)) {
    for(const [name,count] of Object.entries(measure(strokes,row.label)))result[kind][name]+=count;
  }
}
const totals={n:sample.length,clean:{right:0,matched:0,classified:0},rough:{right:0,matched:0,classified:0}};
for(const row of Object.values(counts))
  for(const type of ["clean","rough"])
    for(const key of Object.keys(totals[type]))totals[type][key]+=row[type][key];
const crypto=require("node:crypto");
console.log(JSON.stringify({modelSha256:crypto.createHash("sha256").update(fs.readFileSync(model)).digest("hex"),totals,perLabel:counts},null,2));
if(process.argv.includes("--gate")&&process.argv.includes("--set"))throw Error("Use the paired report for a different drawing set.");
if(process.argv.includes("--gate") && (totals.clean.right<125||totals.rough.right<89||totals.clean.matched<109||totals.rough.matched<44))
  process.exitCode=1;
