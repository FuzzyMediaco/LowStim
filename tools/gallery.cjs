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
const worlds=[
  ["walking-village","The Wandering Village","A walking turtle with a tiny village and a windmill on its back",11],
  ["glasshouse","Under the Roof","A house with a waterwheel that opens the roof above a greenhouse",991],
  ["garden-sub","The Diving Garden","A submarine that grows vegetables while I hold it",781],
  ["ink-planet","A World of Ink","A planet that grows whenever I draw on it",194],
  ["wind-house","A House on the Move","A walking house with six legs and wings",160],
  ["mountain","Breathing Mountain","A mountain that breathes",114],
  ["strange-orchard","The Bell Orchard","A tree with bells and orbiting moons when I tap it",214],
  ["carrier","A Sky Village","A walking turtle with a tiny village and a windmill on its back",11,"give it wings and make it fly"]
].map(([id,title,idea,seed,edit])=>({id,title,idea,seed,edit,strokes:[]}));
const assemblies=[
  {id:"from-the-line",title:"Piece by Piece",idea:"assemble my rocket",seed:92,strokes:studies[0].strokes},
  {id:"loop-walker",title:"The Loop Walker",idea:"a walking creature",seed:33,strokes:[[[2,60],[20,32],[36,61],[20,79],[2,60],[36,63],[55,45],[74,64],[60,93],[36,63],[74,64],[93,44],[115,68],[92,82],[74,64]]]},
  {id:"paper-circuit",title:"The Paper Switch",idea:"a waterwheel turning to open the roof of my house with a greenhouse",seed:193,strokes:studies[4].strokes}
];
const records=[...worlds,...cases,...studies,...assemblies].map(fixture=>{
  let scene=create(fixture.idea,fixture);
  if(fixture.edit)scene=create(fixture.edit,{prior:scene,seed:fixture.seed});
  if(!studio.isScene(scene))throw new Error("Invalid gallery scene "+fixture.id);
  const description=fixture.edit||(fixture.mode==="handwriting"?"Handwritten input":fixture.strokes.length?fixture.idea?"Drawn and described":"From a drawing":"");
  return {id:fixture.id,title:fixture.title,idea:fixture.idea,description,scene};
});
fs.writeFileSync("dist/examples.json",JSON.stringify(records)+"\n");
