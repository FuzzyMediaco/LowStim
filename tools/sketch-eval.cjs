"use strict";
const fs=require("node:fs"), vm=require("node:vm"), path=require("node:path");
const {cases,holdout}=require("../tests/fixtures/sketch-intent.cjs");
const arg=name=>process.argv[process.argv.indexOf(name)+1];
const dist=process.argv.includes("--dist")?path.resolve(arg("--dist")):path.join(__dirname,"../dist");
const env=vm.createContext({console,structuredClone,atob,performance});
for(const file of ["sketch-model.js","catalog.js","scene.js","vision-weights.js","glyph-weights.js","studio-engine.js"])
  vm.runInContext(fs.readFileSync(path.join(dist,file),"utf8"),env,{filename:file});
const {LowStimStudio:studio,Forge:forge}=env;
const timings=[], results=[];
const samples=process.argv.includes("--final")?holdout:cases;
for(const sample of samples) {
  const start=performance.now();
  const sketch=studio.analyzeSketch(sample.strokes,sample.mode||"draw");
  const inferenceMs=performance.now()-start;
  timings.push(inferenceMs);
  const idea=sample.idea||sketch.handwriting||"";
  const legacy=forge.recipe(idea,studio.sketchLabel(sketch),null,{level:"medium",seed:105});
  const scene=studio.compose({idea,sketch,level:"medium",seed:105,legacy,planner:"built-in-3"});
  const actor=scene.nodes.find(n=>n.id===scene.actor);
  const actual={
    objects:sketch.objects.length, label:sketch.annotations?.find(label=>label.object!==undefined)?.text,
    text:sketch.handwriting, arrows:sketch.arrows.length,
    actor:actor.shape.kind, mechanic:scene.mechanic, contours:actor.shape.contours?.length||0,
    fins:actor.shape.detail, landscape:actor.width>actor.height,
    islands:scene.nodes.filter(node=>node.shape.kind==="island"&&node.role==="obstacle"&&node.shape.contours?.length).length,
    tether:scene.links.some(link=>link.kind==="tether")
  };
  const failures=Object.entries(sample.check).flatMap(([key,want]) => {
    const got=actual[key];
    return ([ "contours","islands" ].includes(key)?got>=want:got===want)?[]:[{key,want,got:got??null}];
  });
  if (!studio.isScene(scene)) failures.push({key:"scene",want:"valid",got:"invalid"});
  results.push({id:sample.id,slice:sample.slice,pass:failures.length===0,failures,scene:scene.name});
}
const passed=results.filter(r=>r.pass).length;
const slices=Object.fromEntries([...new Set(results.map(r=>r.slice))].map(slice=>{
  const group=results.filter(r=>r.slice===slice);
  return [slice,{passed:group.filter(r=>r.pass).length,total:group.length}];
}));
const p95=timings.sort((a,b)=>a-b)[Math.floor(timings.length*.95)];
console.log(JSON.stringify({split:process.argv.includes("--final")?"final transformed":"development",passed,total:results.length,slices,p95Ms:Number(p95.toFixed(2)),results},null,2));
if (process.argv.includes("--gate") && passed!==samples.length) process.exitCode=1;
