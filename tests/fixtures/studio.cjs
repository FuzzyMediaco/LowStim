const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const env=vm.createContext({console,structuredClone,atob,performance});
for(const script of ["sketch-model.js","catalog.js","scene.js","vision-weights.js","glyph-weights.js","studio-engine.js"]){
  vm.runInContext(fs.readFileSync(path.join(__dirname,"../../dist",script),"utf8"),env,{filename:script});
}
const studio=env.LowStimStudio,forge=env.Forge;
function create(idea,options={}) {
  const level=options.level||"medium",seed=options.seed??42;
  const sketch=options.strokes?.length?studio.analyzeSketch(options.strokes,options.mode||"draw"):undefined;
  const label=sketch?studio.sketchLabel(sketch):"";
  const text=idea||sketch?.handwriting||"";
  const legacy=forge.recipe(text,label,null,{level,seed,plan:options.model});
  return studio.compose({idea:text,sketch,prior:options.prior,level,seed,legacy,planner:options.model?"qwen2.5-local":"built-in-3",concept:options.concept});
}
module.exports={studio,forge,create,env};
