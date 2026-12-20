"use strict";
(async () => {
  const $=id=>document.getElementById(id), studio=LowStimStudio, canvas=$("stage"), ctx=canvas.getContext("2d");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let data=[], state, selected, previous=0, frame=0, active;
  function paint(at) {
    const dt=previous?Math.min(.05,(at-previous)/1000):0;
    previous=at;
    if(!state)return;
    studio.setReduced(state,reduced.matches);
    studio.step(state,dt);studio.paint(ctx,state);
    const hint=[studio.hint(state),studio.statusLabel(state)].filter(Boolean).join(" · ");
    if($("playHint").textContent!==hint)$("playHint").textContent=hint;
    frame=0;if(!studio.isResting(state))wake();
  }
  reduced.addEventListener("change",()=>wake());
  function wake(){if(!frame&&!document.hidden)frame=requestAnimationFrame(paint)}
  document.addEventListener("visibilitychange",()=>{previous=0;wake()});
  function choose(item) {
    selected=item;state=studio.start(item.scene,reduced.matches);previous=0;
    $("title").textContent=item.title;
    const fixed=state.recipe.camera==="overhead"||state.mechanic==="assemble"&&state.actor.spec.shape.contours;
    for(const id of ["left","right","front"])$(id).hidden=Boolean(fixed);
    $("input").textContent=[item.idea || item.description,item.idea && item.description].filter(Boolean).join(" · ");
    canvas.setAttribute("aria-label",item.title+" interactive scene");
    for(const button of $("examples").querySelectorAll("button"))button.setAttribute("aria-pressed",String(button.dataset.id===item.id));
    cancelAnimationFrame(frame);frame=0;wake();
  }
  const point=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*320/r.width,y:(e.clientY-r.top)*192/r.height}};
  canvas.onpointerdown=e=>{if(!state||e.button!==0)return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);studio.press(state,point(e));wake();};
  canvas.onpointermove=e=>{if(state&&canvas.hasPointerCapture(e.pointerId))studio.move(state,point(e));};
  canvas.onpointerup=e=>{if(state&&canvas.hasPointerCapture(e.pointerId))studio.release(state,point(e));wake();};
  canvas.onpointercancel=()=>{if(state)studio.cancel(state);};
  canvas.onkeydown=e=>{
    if(!state || ![" ","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key))return;
    e.preventDefault();
    const p={x:state.x,y:state.y};
    if(!active){active=e.key;studio.press(state,p);wake()}
    const offset={ArrowLeft:[-32,0],ArrowRight:[32,0],ArrowUp:[0,-26],ArrowDown:[0,26]}[e.key];
    if(offset)studio.move(state,{x:p.x+offset[0],y:p.y+offset[1]});
  };
  canvas.onkeyup=e=>{if(state&&active===e.key){studio.release(state,{x:state.x,y:state.y});active=null;}};
  canvas.onblur=()=>{active=null;if(state)studio.cancel(state);};
  for(const [name,by] of [["left",-45],["right",45],["front",0]])$(name).onclick=()=>{
    if(!state)return;
    studio.turnPage(state,by?state.turn+by:0);wake();
  };
  $("play").onclick=()=>{
    if(!selected)return;
    try {
      sessionStorage.setItem("lowstim.example",JSON.stringify({format:"lowstim",version:1,title:selected.title,scene:studio.setView(state)}));
      location.assign("./#play");
    }catch{$("playHint").textContent="Export this creation and import it from Saved."}
  };
  $("restart").onclick=()=>{if(selected)choose(selected);};
  $("export").onclick=()=>{
    if(!selected)return;
    const file=new Blob([JSON.stringify({format:"lowstim",version:1,title:selected.title,scene:studio.setView(state)})],{type:"application/json"});
    const link=document.createElement("a");link.href=URL.createObjectURL(file);link.download=selected.id+".lowstim";link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  };
  try {
    const result=await fetch("examples.json");
    data=(await result.json()).filter(item=>studio.isScene(item.scene));
    for(const item of data){
      const li=document.createElement("li"), button=document.createElement("button");
      button.dataset.id=item.id;button.textContent=item.title;button.onclick=()=>{
        choose(item);
        const box=canvas.getBoundingClientRect();
        if(box.top<0||box.bottom>innerHeight)canvas.closest("section").scrollIntoView({block:"start"});
      };li.append(button);$("examples").append(li);
    }
    if(data[0])choose(data[0]);
    else $("playHint").textContent="The examples are unavailable.";
  } catch {$("playHint").textContent="The examples are unavailable.";}
})();
