"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {studio,create,forge}=require("./fixtures/studio.cjs");
const {cases}=require("./fixtures/sketch-intent.cjs");
const clone=x=>JSON.parse(JSON.stringify(x));
const tick=(s,n=100)=>{for(let i=0;i<n;i++)studio.step(s,1/60)};
const pt=s=>({x:s.actor.x,y:s.actor.y});
const turtle="A walking turtle with a tiny village and a windmill on its back";
const greenhouse="A house with a waterwheel that opens the roof above a greenhouse";
const parts=(s,f)=>s.space.parts.filter(p=>p.form===f);
const motion=(s,k)=>s.drivers.links.find(d=>d.rule.do===k);
test("parts ride their parent, speech-style edits preserve the village and local ID graph",()=>{
  const a=create(turtle),b=create("give it wings and make it fly",{prior:a});
  assert.equal(a.version,4);
  assert.equal(a.subject,"turtle");
  assert.equal(parts(a,"leg").length,4);
  assert.ok(parts(a,"cabin").length>=3);
  assert.equal(parts(a,"rotor")[0].parent,parts(a,"tower")[0].id);
  assert.equal(b.seed,a.seed);assert.equal(b.actor,a.actor);
  assert.deepEqual(clone(b.space.parts).slice(0,a.space.parts.length),clone(a.space.parts));
  assert.equal(b.nodes.filter(n=>n.shape.kind==="wing").length,2);
  const state=studio.start(b);studio.press(state,pt(state));tick(state);
  assert.ok(motion(state,"lift").amount>.8);
  studio.release(state,pt(state));tick(state);assert.ok(motion(state,"lift").amount<.03);
});
test("switching the drive wheel opens, grows and then reverses a separate mechanism",()=>{
  const s=studio.start(create(greenhouse));
  tick(s);assert.equal(motion(s,"open").amount,0);
  const toggle=()=>{studio.press(s,pt(s));studio.release(s,pt(s));tick(s)};
  toggle();
  assert.ok(motion(s,"open").amount>.94);
  assert.ok(motion(s,"grow").amount>.94);
  assert.ok(motion(s,"spin").phase>0);
  toggle();
  assert.ok(motion(s,"open").amount<.03);
  assert.ok(motion(s,"grow").amount<.03);
});
test("tool output composes unrelated subjects, input conditions and actions",()=>{
  const tools=[{form:"bell",place:"pair",when:"hold",do:"bend"},{form:"leaf",place:"crown",when:"move",do:"flap"}];
  assert.equal(studio.readTools(tools),tools);
  const options={seed:77,level:"medium"};
  for(const idea of ["a quiet cat","a still lighthouse","a calm mountain"]){
    const scene=studio.compose({idea,legacy:forge.recipe(idea,"",null,options),...options,tools,planner:"qwen-workshop"});
    assert.equal(parts(scene,"bell").length,2);
    assert.equal(parts(scene,"leaf").length,4);
    const s=studio.start(scene);tick(s);
    assert.equal(motion(s,"bend").amount,0);studio.press(s,pt(s));tick(s);
    assert.ok(motion(s,"bend").amount>.96);
  }
});
test("untrusted tool and spatial records cannot add capabilities or grow without bounds",async()=>{
  const worker=await import("../cloud/scene-validation.mjs");
  const a=create(turtle);
  const t={form:"wing",place:"pair",do:"flap",when:"hold"};
  for(const candidate of [[{...t,script:"alert"}],[{...t,when:"timer"}],[{...t,do:"eval"}],Array(5).fill(t),{},null,[]])
    assert.equal(studio.readTools(candidate),undefined);
  assert.ok(worker.isScene(a));
  for(const invalid of [v=>v.turn=NaN,v=>v.parts[0].at[0]=Infinity,v=>v.parts[0].parent=v.parts[0].id,
    v=>v.parts[0].size=-1,v=>v.parts[0].form="fetch",v=>v.rules[0].source="unbound",v=>v.rules[0].do="script",
    v=>v.rules=Array(49).fill(v.rules[0]),v=>v.marks=[{on:"actor",path:Array(321).fill([0,0,0])}],
    v=>v.marks=[{on:"actor",path:[[3,1,0],[0,0,0]]}],v=>v.url="https://example.com"]){
    const b=clone(a);invalid(b.space);assert.equal(studio.isScene(b),false);assert.equal(worker.isScene(b),false);
  }
});
test("reusable creations remap local parts, omit donor data and leave inputs unchanged",()=>{
  const donor=create(turtle),base=create("an ordinary garden house"),before=JSON.stringify([donor,base]);
  const combined=studio.reuse(base,donor);
  assert.ok(studio.isScene(combined));assert.equal(combined.nodes.at(-1).label,"turtle");
  assert.equal(combined.space.parts.length,donor.space.parts.length+base.space.parts.length);
  assert.notEqual(parts(combined,"rotor")[0].parent,parts(donor,"rotor")[0].parent);
  assert.equal(JSON.stringify([donor,base]),before);
});
test("old scenes stay flat until copied, rewrites preserve contours and reverse-side marks",()=>{
  const sample=cases.find(v=>v.id==="sideways-three-fins");
  const scene=create(sample.idea,sample);
  const prior={...clone(scene),version:3,engine:"3.0"};delete prior.space;
  assert.ok(studio.isScene(prior));
  const copy=studio.liftCopy(prior);
  assert.ok(studio.isScene(copy));assert.equal(prior.space,undefined);
  const s=studio.start(copy);studio.turnPage(s,180);
  const back=studio.setView(s);assert.equal(Math.abs(back.space.turn),180);
  back.space.marks.push({on:"actor",path:[[.1,0,-.19],[.16,.05,-.19]]});
  const a=back.nodes[0],fin=a.shape.contours[1],xy=fin.map(([x,y])=>[a.x+x*a.width*.5,a.y+y*a.height*.5]);
  xy[1][1]-=1;
  const out=studio.redraw(back,[xy]);
  assert.equal(out.nodes[0].shape.contours.length,5);
  assert.notDeepEqual(clone(out.nodes[0].shape.contours[1]),clone(fin));
  assert.deepEqual(clone(out.nodes[0].shape.contours[0]),clone(a.shape.contours[0]));
  assert.deepEqual(clone(out.space.marks),clone(back.space.marks));
  assert.ok(studio.readPortable(clone({format:"lowstim",version:1,title:"A sketch",scene:out})));
});
test("compound creations exercise deterministic state and part diversity across seeds",()=>{
  const signatures=new Set();
  for(const seed of [11,13,37,41,61,127,211,432]){
    const recipe=create(turtle,{seed});
    signatures.add(recipe.space.parts.map(p=>p.form).join(","));
    const a=studio.start(recipe),b=studio.start(clone(recipe));
    tick(a,120);for(let i=0;i<60;i++)studio.step(b,1/30);
    assert.deepEqual(clone(a.drivers.links),clone(b.drivers.links));
  }
  assert.ok(signatures.size>1);
  for(const idea of ["A six-legged walking lighthouse","A flying house with six legs","A train with six legs"]){
    const scene=create(idea);
    assert.equal(parts(scene,"leg").length,6);
  }
});
test("Low stays still, reduced motion suppresses loops and idle rockets sleep",()=>{
  const low=studio.start(create(turtle,{level:"low"}));tick(low);
  assert.equal(low.drivers.links.length,0);assert.equal(studio.isResting(low),true);
  const reduced=studio.start(create(turtle),true);tick(reduced,120);
  assert.equal(motion(reduced,"spin").phase,0);
  const launch=studio.start(create("hold the rocket to launch"));tick(launch);
  assert.equal(studio.isResting(launch),true);
  studio.press(launch,pt(launch));tick(launch,20);
  assert.equal(studio.isResting(launch),false);
});
