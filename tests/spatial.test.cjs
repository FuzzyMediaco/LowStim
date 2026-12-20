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
test("a drawn arrow drives a different drawing, including the roof and its garden",()=>{
  const {strokes}=cases.find(t=>t.id==="split-arrow");
  const a=create("a waterwheel turning to open the roof of my house with a greenhouse",{strokes});
  const s=studio.start(a),motor=s.bodies.find(b=>b.spec.shape.kind==="wheel");
  assert.ok(motor.spec.shape.contours && s.actor.spec.shape.contours);
  assert.notEqual(motor.spec.id,s.actor.spec.id);
  const toggle=()=>{const p={x:motor.x,y:motor.y};studio.press(s,p);studio.release(s,p);tick(s,140)};
  tick(s);
  assert.equal(motion(s,"open").amount,0);
  toggle();assert.ok(motion(s,"spin").phase>0);
  assert.ok(motion(s,"open").amount>.98&&motion(s,"grow").amount>.98);
  toggle();assert.ok(motion(s,"open").amount<.02&&motion(s,"grow").amount<.02);
  const other=create("A house beside a tree, when I tap the house, the tree grows");
  const tree=other.nodes.find(n=>n.label==="tree");
  assert.ok(other.space.rules.some(r=>r.source===other.actor&&r.target===tree.id&&r.do==="grow"&&r.when==="tap"));
});
test("currents follow a pen path, yield to touch and reject excessive or malformed paths",()=>{
  const a=create("a boat sailing on the ocean"),b=a.nodes.find(n=>n.id===a.actor);
  const route=[[b.x,b.y],[b.x+14,b.y-8],[b.x+20,b.y-18],[b.x+50,b.y-18]];
  const c=studio.addTrail(a,[route]);
  assert.ok(studio.isScene(c)&&!a.space.trails);
  const s=studio.start(c);tick(s,240);
  assert.ok(s.actor.x>b.x+44&&s.actor.y<b.y-14);
  const p=pt(s);studio.press(s,p);studio.move(s,{x:p.x-39,y:p.y+35});
  tick(s,30);assert.ok(s.actor.x<p.x-35);studio.release(s,{x:p.x-39,y:p.y+35});
  assert.equal(studio.addTrail(create("a quiet boat",{level:"low"}),[route]),undefined);
  for(const paths of [Array(5).fill(route),[route.slice(0,1)],[[[0,0],[1,NaN]]],[Array(49).fill([2,2])]]){
    const invalid=clone(c);invalid.space.trails=paths;
    assert.equal(studio.isScene(invalid),false);
  }
});
test("a hand-shaped inlet admits the boat, while drawn land blocks it",()=>{
  const harbor=cases.find(t=>t.id==="drawn-harbor");
  const scene=clone(create(harbor.idea,harbor));
  const island=scene.nodes.find(n=>n.role==="obstacle");
  const actor=scene.nodes.find(n=>n.id===scene.actor);
  for(const n of scene.nodes)if(n.role==="obstacle"&&n!==island){n.x=30;n.y=30}
  Object.assign(island,{width:90,height:70,x:160,y:98});
  island.shape.contours=[[[-1,-1],[1,-1],[1,1],[.47,1],[.47,-.49],[-.47,-.49],[-.47,1],[-1,1],[-1,-1]]];
  Object.assign(actor,{x:160,y:157,width:16,height:14});
  assert.ok(studio.isScene(scene));
  const s=studio.start(scene);
  studio.press(s,pt(s));studio.release(s,{x:160,y:98});tick(s,120);
  assert.ok(s.y<102);
  studio.press(s,pt(s));studio.release(s,{x:232,y:98});tick(s,120);
  assert.ok(s.x<182);
});
test("a launch becomes a four-piece ink puzzle and can launch again with no stale sockets or gravity",()=>{
  const sample=cases.find(t=>t.id==="sideways-three-fins");
  const launch=create(sample.idea,sample);
  const puzzle=create("turn this into a puzzle",{prior:launch});
  assert.equal(puzzle.mechanic,"assemble");
  const s=studio.start(puzzle);
  const pieces=s.bodies.filter(b=>b.spec.socket);
  assert.equal(pieces.length,4);assert.equal(s.bodies.length,5);
  for(const b of pieces) {
    const p={x:b.spec.socket[0],y:b.spec.socket[1]};
    studio.press(s,{x:b.x,y:b.y});studio.move(s,p);studio.release(s,p);tick(s,4);
    assert.equal(b.placed,true);
  }
  assert.equal(s.complete,true);
  const again=create("launch the rocket",{prior:puzzle});
  assert.equal(again.mechanic,"launch");assert.equal(again.nodes.some(n=>n.socket),false);
  assert.deepEqual(clone(again.nodes[0].shape.contours),clone(launch.nodes[0].shape.contours));
});
test("individual pen loops provide distinct asymmetric leg attachments, with counts and triggers kept separate",()=>{
  const strokes=[[[2,60],[20,32],[36,61],[20,79],[2,60],[36,63],[55,45],[74,64],[60,93],[36,63],[74,64],[93,44],[115,68],[92,82],[74,64]]];
  const a=create("a walking creature",{strokes});
  const legs=parts(a,"leg");
  assert.equal(legs.length,3);
  assert.ok(legs[1].at[1]>legs[0].at[1]&&legs[1].at[1]>legs[2].at[1]);
  const b=create("a tree with a bell that sways when I drag it and a key that spins when I tap it");
  assert.ok(b.space.rules.some(r=>r.target.startsWith("key")&&r.when==="tap"&&r.do==="spin"));
  assert.ok(b.space.rules.some(r=>r.target.startsWith("bell")&&r.when==="move"&&r.do==="bend"));
  const c=create("a machine with a gear that drives a sprout");
  assert.equal(c.space.rules.find(r=>r.do==="grow").source,parts(c,"gear")[0].id);
  const d=create("a Flubbajoo with six floppy ears and a box on top");
  assert.equal(d.nodes[0].shape.kind,"creature");
  assert.equal(new Set(parts(d,"ear").map(p=>p.at[0])).size,6);
});
