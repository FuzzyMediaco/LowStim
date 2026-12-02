import fs from "node:fs";
import {createRequire} from "node:module";
import {performance} from "node:perf_hooks";
const {studio,forge}=createRequire(import.meta.url)("../../tests/fixtures/studio.cjs");
const rows=fs.readFileSync(new URL("../training-examples.jsonl",import.meta.url),"utf8").trim().split("\n").map(JSON.parse);
const [compact,extended,output]=process.argv.slice(2);
const match=(k,a,b)=>a===b || k==="actor"&&["sailboat","pirate-ship"].includes(a)&&["sailboat","pirate-ship"].includes(b);
const median=values=>{const x=[...values].sort((a,b)=>a-b), i=Math.floor(x.length/2);return x.length%2?x[i]:(x[i-1]+x[i])/2};
async function completion(base,request) {
  const res=await fetch(base+"/completion",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({temperature:0,n_predict:185,cache_prompt:true,...request}),signal:AbortSignal.timeout(150000)});
  if(!res.ok)throw new Error("Model server returned HTTP "+res.status);
  return res.json();
}
const comparisons=Object.fromEntries(await Promise.all([["compact",compact],["extended",extended]].map(async([name,base])=>{
  const score={valid:0,actor:0,mechanic:0,setting:0,accent:0,times:[],tokensPerSecond:[]};
  for(const [index,row] of rows.entries()){
    const promptText=row.held_out_input, settings={seed:index+100,level:"max"};
    const at=performance.now(), response=await completion(base,{n_predict:140,prompt:forge.modelPrompt(promptText,"",null,settings),
      grammar:forge.gbnf(promptText,"",null,settings)});
    score.times.push(Math.round(performance.now()-at)); score.tokensPerSecond.push(response.timings.predicted_per_second);
    try{
      const value=JSON.parse(response.content);
      if(!forge.validPlan(value))continue;
      score.valid++;
      for(const key of ["actor","mechanic","setting","accent"])if(match(key,value[key],row.tool[key]))score[key]++;
    }catch{}
  }
  const extra=await completion(base,studio.compositionRequest("A fish swimming past a plant on the left, with a floating ring above","fish","underwater"));
  try{score.composition=studio.modelComposition(JSON.parse(extra.content))??null}catch{score.composition=null}
  return [name,{...score,medianMilliseconds:median(score.times),medianTokensPerSecond:median(score.tokensPerSecond)}];
})));
fs.writeFileSync(output,JSON.stringify(comparisons,null,2)+"\n");
