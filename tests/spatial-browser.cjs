// Exercised from studio-browser.cjs with the same isolated HTTPS Worker fixture.
const {strict:assert}=require("node:assert");
const {cases}=require("./fixtures/sketch-intent.cjs");
module.exports=async function spatial({open,idea,save,draw,report}){
  const {page,context,errors}=await open();
  const api=async()=>page.evaluate(async()=>(await LowStimAccount.getDraft())?.recipe);
  const until=async match=>{
    for(let i=0;i<90;i++){
      const recipe=await api();
      if(recipe&&match(recipe))return recipe;
      await page.waitForTimeout(80);
    }
    throw Error("Missing draft change for "+match+" / "+await page.locator("#notice").textContent()+" "+errors.join(" "));
  };
  const tool=async id=>{await page.locator("#more").click();await page.locator("#"+id).click()};
  const surface=page.locator("#surface");
  await page.setViewportSize({width:968,height:584});
  await draw(page,cases.find(t=>t.id==="sideways-three-fins").strokes,300,156);
  await idea(page,"make this rocket launch");
  const base=await until(s=>s.version===4);
  assert.equal(base.version,4);assert.equal(base.nodes[0].shape.detail,3);
  // Real Chromium touch events, multi-pointer sequencing and capture.
  const cdp=await context.newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:5});
  const dispatch=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
  const pt=(id,x,y)=>({id,x,y,radiusX:3,radiusY:3});
  await dispatch("touchStart",pt(0,421,224),pt(1,510,261));
  await dispatch("touchMove",pt(0,491,224),pt(1,580,261));
  await dispatch("touchEnd");
  await until(s=>Math.abs(s.space.turn)>20);
  await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:false});
  await cdp.detach();
  await surface.press("Home");
  for(let i=0;i<4;i++)await surface.press("]");
  await until(s=>Math.abs(s.space.turn)===180);
  const a=base.nodes[0],x=4+3*a.x,y=4+3*a.y;
  await tool("surfaceInk");
  await draw(page,[[[-10,-6],[9,-6],[9,7],[-10,7],[-10,-6]]],x,y);
  const marked=await until(s=>s.space.marks.length>0);
  assert.equal(marked.space.marks[0].on,"actor");
  assert.ok(marked.space.marks[0].path.every(pt=>pt[2]<0));
  const evidence=await page.evaluate(recipe=>{
    const api=LowStimStudio,c=document.createElement("canvas");c.width=320;c.height=192;
    const ctx=c.getContext("2d");
    const frame=(scene,angle)=>{
      const state=api.start(scene);api.turnPage(state,angle);api.paint(ctx,state);
      return c.toDataURL();
    };
    const unmarked=structuredClone(recipe);unmarked.space.marks=[];
    return {different:new Set([0,60,180].map(v=>frame(recipe,v))).size,
      hidden:frame(recipe,0)===frame(unmarked,0),shown:frame(recipe,180)!==frame(unmarked,180)};
  },marked);
  assert.deepEqual(evidence,{different:3,hidden:true,shown:true});
  await tool("front");await save(page);
  const list=await page.evaluate(()=>LowStimAccount.list());
  assert.deepEqual(list[0].recipe.space.marks,marked.space.marks);
  await tool("turn");
  await page.mouse.move(444,190);await page.mouse.down();await page.mouse.move(569,190,{steps:5});await page.mouse.up();
  await until(s=>Math.abs(s.space.turn)>75);
  await surface.press("Control+z");await surface.press("Control+Shift+z");
  await tool("new");await idea(page,"A walking turtle with a tiny village and a windmill on its back");
  await until(s=>s.subject==="turtle");
  const draft=await api();
  assert.ok(draft.space.parts.find(p=>p.form==="cabin"));
  await tool("refine");await page.locator("#keyboard").click();await idea(page,"give it wings and make it fly");
  await until(s=>s.nodes.some(n=>n.shape.kind==="wing"));
  assert.deepEqual((await api()).space.parts,draft.space.parts);
  await page.locator("#more").click();await page.locator('[data-tab="library"]').click();
  await page.locator("#saved .project-row button").nth(1).click();
  await page.locator("#reuseProject").click();
  await until(s=>s.nodes.some(n=>n.shape.kind==="rocket"));
  const combined=await api();
  assert.ok(combined.space.marks.length&&combined.space.marks[0].on!=="actor");
  await save(page);
  await page.evaluate(()=>LowStimOffline.prepare());
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);await context.setOffline(true);
  await page.reload();await surface.press("Enter");await page.locator("#menu").click();
  await page.locator('[data-tab="library"]').click();
  await page.locator("#saved .project-row button").first().click();
  await page.locator("#save").waitFor();
  assert.ok((await surface.getAttribute("aria-label")).toLowerCase().includes("turtle"));
  assert.deepEqual(errors,[]);await context.close();
  report("3D pen input, hidden rear ink, keyboard, one- and two-finger turns, portable components and offline combined replay");
};
