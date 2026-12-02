"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {create,studio}=require("./fixtures/studio.cjs");
const {cases,rocket,boat,island,connection,form,letters}=require("./fixtures/examples.cjs");
const {cases:inkCases}=require("./fixtures/sketch-intent.cjs");
const clone=item=>JSON.parse(JSON.stringify(item));
const root=scene=>scene.nodes.find(node=>node.id===scene.actor);
const point=b=>({x:b.x,y:b.y});
const seconds=(state,elapsed)=>{for(let i=0;i<elapsed*60;i++)studio.step(state,1/60)};
const record=(state)=>state.bodies.map(({spec,x,y,angle,phase,placed,reached})=>[spec.id,x,y,angle,phase,placed,reached]);

test("handwriting across two rows preserves the reading order for correction",()=>{
  const boatWord=inkCases.find(item=>item.id==="block-caption").strokes;
  const nextLine=letters.map(path=>path.map(([x,y])=>[x,y+116]));
  const drawing=studio.analyzeSketch([...nextLine,...boatWord],"handwriting");
  assert.equal(drawing.handwriting,"BOAT FISH");
});

test("two overlapping contours keep their scale and relative placement",()=>{
  const fixture=inkCases.find(item=>item.id==="overlapping-outlines");
  const scene=create(fixture.idea,{...fixture,level:"low"});
  const [a,b]=scene.nodes.filter(node=>node.shape.contours);
  assert.ok(a&&b);
  assert.ok(Math.abs(a.x-b.x)<(a.width+b.width)/2);
  assert.ok(Math.abs(a.y-b.y)<(a.height+b.height)/2);
});

test("rough rocket retains its three fins, then supports a short hop, orbit, and landing",()=>{
  const drawing=studio.analyzeSketch(rocket,"draw");
  assert.equal(drawing.objects[0].label,"rocket");
  assert.equal(drawing.objects[0].finHints,3);
  const recipe=create("Hold the rocket to launch",{strokes:rocket,seed:219});
  assert.equal(root(recipe).shape.detail,3);
  assert.ok(root(recipe).shape.contours.length>=4);
  const state=studio.start(recipe), floor=state.homeY;
  studio.press(state,point(state.actor));seconds(state,.12);
  studio.release(state,point(state.actor));seconds(state,.12);
  assert.ok(state.altitude>0&&state.altitude<12);
  seconds(state,2);
  assert.equal(state.altitude,0);
  studio.press(state,point(state.actor));seconds(state,7);
  assert.ok(state.complete);
  assert.ok(state.altitude>300);
  studio.release(state,point(state.actor));seconds(state,8);
  assert.equal(state.altitude,0);
  assert.equal(state.actor.y,floor);
});
test("a boat steers past islands and proceeds through two compatible objectives",()=>{
  const scene=create(cases[1].idea,cases[1]), state=studio.start(scene);
  assert.equal(scene.camera,"overhead");
  assert.equal(scene.nodes.filter(n=>n.role==="obstacle"&&n.shape.kind==="island").length,3);
  assert.deepEqual(clone(scene.stages.map(stage=>stage.goal)),["reach","collect"]);

  function steer(p) {
    studio.press(state,point(state.actor));studio.move(state,p);studio.release(state,p);
    seconds(state,3);
    assert.ok(Math.hypot(p.x-state.actor.x,p.y-state.actor.y)<5,`Steering stopped at ${state.actor.x}, ${state.actor.y}`);
  }
  // Follow the open water around the center island instead of going straight through it.
  for(const stage of scene.stages)for(const target of stage.targets) {
    const body=state.byId.get(target);
    const dest=point(body);
    if(state.actor.x<130&&dest.x>140&&state.actor.y>119) {
      steer({x:66,y:94});steer({x:157,y:89});
    }
    if(state.actor.x>225&&dest.x>225&&dest.y<85)steer({x:268,y:96});
    steer(dest);
  }
  assert.ok(state.complete);
});
test("a generated harbor uses the drawn obstacle outlines and its course can be finished",()=>{
  const sketch=inkCases.find(item=>item.id==="drawn-harbor");
  const scene=create(sketch.idea,sketch), state=studio.start(scene);
  const shores=scene.nodes.filter(node=>node.role==="obstacle");
  assert.equal(shores.length,2);
  assert.ok(shores.every(node=>node.shape.kind==="island"&&node.shape.contours?.length>=2));
  for (const id of scene.stages[0].targets) {
    const p=point(state.byId.get(id));
    studio.press(state,point(state.actor));studio.move(state,p);studio.release(state,p);
    seconds(state,4);
  }
  assert.ok(state.complete);
});
test("a machine toggles linked rotating parts and a hinge with one touch",()=>{
  const scene=create(cases[3].idea,cases[3]), s=studio.start(scene);
  assert.equal(scene.links.filter(link=>link.kind==="signal").length,3);
  const gear=s.bodies.find(b=>b.spec.label==="Drive wheel");
  seconds(s,1);assert.equal(gear.phase,0);
  const p=point(s.actor);studio.press(s,p);studio.release(s,p);seconds(s,1);
  assert.ok(gear.active&&gear.angle!==0);
  const turned=gear.angle;
  studio.press(s,p);studio.release(s,p);seconds(s,1);assert.equal(gear.angle,turned);
});
test("switching interactions and adding wings or a room preserve stable object identities",()=>{
  const launch=create("hold the rocket to launch");
  const changed=create("give it wings and make the rocket fly higher",{prior:launch});
  assert.equal(changed.actor,launch.actor);
  assert.equal(changed.seed,launch.seed);
  assert.equal(changed.nodes.filter(n=>n.shape.kind==="wing").length,2);
  assert.ok(changed.stages[0].amount>launch.stages[0].amount);
  const house=create("a quiet house in the garden"), expanded=create("add another room on the left",{prior:house});
  assert.deepEqual(clone(root(expanded)),clone(root(house)));
  assert.ok(expanded.nodes.some(n=>n.shape.kind==="room"&&n.x<root(house).x));
  const related=create("add a fish behind the house",{prior:expanded});
  const next=create("make these two interact with each other",{prior:related});
  assert.ok(next.links.length>0);
});
test("assemblies can be solved, have distinct fittings, and replay in fixed time steps",()=>{
  const scene=create(cases[7].idea,cases[7]), a=studio.start(scene), b=studio.start(clone(scene));
  assert.equal(new Set(scene.nodes.filter(n=>n.role==="piece").map(n=>n.shape.fragment)).size,4);
  for(const state of [a,b]) {
    for(const item of state.bodies.filter(v=>v.spec.socket)){
      const [x,y]=item.spec.socket;
      studio.press(state,point(item));studio.move(state,{x,y});studio.release(state,{x,y});
      seconds(state,.1);
    }
    assert.equal(state.complete,true);
  }
  assert.deepEqual(clone(record(a)),clone(record(b)));
  const c=studio.start(clone(scene)), d=studio.start(clone(scene));
  seconds(c,3);
  for(let i=0;i<90;i++)studio.step(d,1/30);
  assert.deepEqual(clone(record(c)),clone(record(d)));
});
test("separate shapes, drawn arrows, and handwriting survive input interpretation",()=>{
  const evidence=studio.analyzeSketch([...boat,...island,...connection],"draw");
  assert.equal(evidence.objects.length,2);
  assert.equal(evidence.objects[0].label,"sailboat");
  assert.equal(evidence.arrows.length,1);
  const scene=create("a quiet boat by the ocean",{strokes:[...boat,...island,...connection]});
  assert.ok(scene.nodes.length>=2);
  assert.ok(scene.links.some(link=>link.kind==="tether"));
  assert.equal(studio.analyzeSketch(letters,"handwriting").handwriting,"FISH");
  const fish=create("",{strokes:letters,mode:"handwriting"});
  assert.equal(fish.mechanic,"swim");
  const doodle=create("a flying imaginary creature",{strokes:form});
  assert.ok(root(doodle).shape.contours.flat().length>20);
});
test("schema bounds project size, rejects unknown capabilities and preserves replay",()=>{
  const recipe=clone(create(cases[6].idea,cases[6]));
  const base={format:"lowstim",version:1,title:recipe.name,scene:recipe};
  assert.ok(studio.readPortable(base));
  assert.ok(studio.isRecipe({subject:"boat",activity:"animation",setting:"ocean",motion:"glide",prop:"none"}));
  assert.equal(studio.readPortable({...base,scene:{...recipe,script:"run this"}}),undefined);
  assert.equal(studio.isScene({...recipe,nodes:Array(25).fill(recipe.nodes[0])}),false);
  assert.equal(studio.isScene({...recipe,nodes:[{...recipe.nodes[0],x:Infinity},...recipe.nodes.slice(1)]}),false);
  assert.equal(studio.isScene({...recipe,links:[{kind:"signal",from:"actor",to:"missing",offset:[0,0]}]}),false);
  assert.equal(studio.isScene({...recipe,links:[{kind:"mount",from:recipe.actor,to:recipe.nodes[1].id,offset:[0,0]},
    {kind:"mount",from:recipe.nodes[1].id,to:recipe.actor,offset:[0,0]}]}),false);
  assert.equal(studio.modelComposition({objects:[{shape:"boat",role:"obstacle",position:"above",script:"run"}]}),undefined);
  assert.equal(studio.modelComposition({objects:Array(6).fill({shape:"boat",role:"obstacle",position:"above"})}),undefined);
  assert.ok(studio.modelComposition({objects:[{shape:"rock",role:"obstacle",position:"above",motion:"float"}]}));
});
test("gallery requests produce distinct structures and quiet mode respects the selected level",()=>{
  const shapes=new Set();
  for(const request of cases) {
    const first=create(request.idea,request);
    assert.equal(first.mechanic,request.kind);
    const next=request.edit?create(request.edit,{prior:first}):first;
    assert.ok(studio.isScene(next));
    shapes.add(JSON.stringify(next.nodes.map(n=>[n.shape.kind,n.motion.map(m=>m.kind),n.controls])));
  }
  assert.equal(shapes.size,cases.length);
  const available=new Set();
  for(let i=0;i<9;i++){
    const scene=create("rocket",{seed:123+i});studio.remember(scene);available.add(scene.mechanic);
  }
  assert.ok(available.size>=3);
  const quiet=create("hold the rocket to launch",{level:"low"});
  assert.equal(quiet.mechanic,"still");
  assert.deepEqual(clone(root(quiet).controls),["drag"]);
  assert.equal(quiet.stages.length,0);
});
