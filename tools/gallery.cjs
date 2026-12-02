"use strict";
const fs=require("node:fs");
const {create,studio}=require("../tests/fixtures/studio.cjs");
const {cases}=require("../tests/fixtures/examples.cjs");
const inkCases=require("../tests/fixtures/sketch-intent.cjs").cases;
const studies=[
  ["sideways-three-fins","A Three-Fin Rocket"],
  ["drawn-harbor","A Drawn Harbor"],
  ["drawn-caption","A Labeled Fish"],
  ["overlapping-outlines","Overlapping Outlines"],
  ["continuous-arrow","A One-Stroke Connection"]
].map(([id,title],i)=>({...inkCases.find(item=>item.id===id),title,seed:105+i}));
const records=[...cases,...studies].map(fixture=>{
  let scene=create(fixture.idea,fixture);
  if(fixture.edit)scene=create(fixture.edit,{prior:scene,seed:fixture.seed});
  if(!studio.isScene(scene))throw new Error("Invalid gallery scene "+fixture.id);
  const description=fixture.edit||(fixture.mode==="handwriting"?"Handwritten input":fixture.strokes.length?fixture.idea?"Drawn and described":"From a drawing":"");
  return {id:fixture.id,title:fixture.title,idea:fixture.idea,description,scene};
});
fs.writeFileSync("dist/examples.json",JSON.stringify(records)+"\n");
