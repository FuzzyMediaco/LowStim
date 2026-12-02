"use strict";
const fs=require("node:fs");
const {create,studio}=require("../tests/fixtures/studio.cjs");
const {cases}=require("../tests/fixtures/examples.cjs");
const records=cases.map(fixture=>{
  let scene=create(fixture.idea,fixture);
  if(fixture.edit)scene=create(fixture.edit,{prior:scene,seed:fixture.seed});
  if(!studio.isScene(scene))throw new Error("Invalid gallery scene "+fixture.id);
  return {id:fixture.id,title:fixture.title,idea:fixture.idea,description:fixture.edit|| (fixture.mode==="handwriting"?"Handwritten input":fixture.strokes.length?"Drawn and described":""),scene};
});
fs.writeFileSync("dist/examples.json",JSON.stringify(records)+"\n");
