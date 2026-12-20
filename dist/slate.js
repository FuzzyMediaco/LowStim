"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const canvas = $("surface"), ctx = canvas.getContext("2d");
  const studioEngine = globalThis.LowStimStudio;
  const engineFor = state => state?.recipe.version >= 3 ? studioEngine : World;
  const film = document.createElement("canvas");
  film.width = World.W; film.height = World.H;
  const ink = film.getContext("2d");
  const device = globalThis.SlateDevice;
  const models = globalThis.LowStimModels, accounts = globalThis.LowStimAccount;
  const input = $("idea"), popover = $("popover");
  const blankLabel = canvas.getAttribute("aria-label");
  let size, scene = null, record = null, lastPlanner = "", strokes = [], transition = null;
  let turning = null, turnArmed = false;
  let drawing = null, touch = null, lastTap = null, anchor = null;
  let sketchTimer, holdTimer, feedbackTimer, transcriptTimer, frameId = 0, previousTime = 0;
  let generation = 0, busy = false, saved = false, saving = false, planController = null;
  let previewingSpeech = false, sketchMode = null, soundContext;
  const past = [], future = [], discardedStrokes = [];
  let voiceSession = null, nativeVoice = null, nativePlan = null, activeKey = null;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const studio = createStudioMenu({
    device, current: () => scene, lastPlanner: () => lastPlanner,
    onNew: newSlate, onRefine: () => openChooser(center(), true), onOpenRecord: showSaved,
    onTurn: reset => {
      if(!scene?.recipe.space) commitEdit(studioEngine.liftCopy(scene.recipe));
      if(reset){ studioEngine.turnPage(scene,0); keepView(); }
      else { turnArmed=true; feedback("Drag sideways to turn. Release to play.",null,6000); }
    },
    onReuse: donor => commitEdit(studioEngine.reuse(scene.recipe,donor)),
    onSketch: mode => {
      if ((mode==="surface" || mode==="trace") && !scene?.recipe.space) commitEdit(studioEngine.liftCopy(scene.recipe));
      turnArmed=false; sketchMode=mode; tools(null);
      feedback(({handwriting:"Write across the slate, then pause.", surface:"Draw directly on the object, then pause.",
        trail:"Draw a path from the object. It will follow the current.",trace:"Trace over a line to replace it, then pause."})[mode] || "Draw where you want to add something.",
        {label:"Cancel",run:cancelSketch});
      renderSoon();
    },
    canUndo: () => Boolean(strokes.length || past.length),
    canRedo: () => Boolean(discardedStrokes.length || future.length),
    onUndo: () => undo(false), onRedo: () => undo(true),
    onResume: item => { showRecipe(item.recipe,item,false); },
    onClose: () => { if (popover.hidden) canvas.focus({preventScroll: true}); renderSoon(); }
  });

  function feedback(text = "", action = null, delay = 0) {
    clearTimeout(feedbackTimer);
    $("notice").textContent = text;
    $("feedback").hidden = !text;
    const button = $("feedbackAction");
    button.hidden = !action; button.textContent = action?.label || ""; button.onclick = action?.run || null;
    if (delay) feedbackTimer = setTimeout(() => feedback(), delay);
  }
  const errorText = error => error?.message || "That action could not finish. Please try again.";
  function bindTool(name, fn) { $(name).addEventListener("click", fn); }
  const center = () => ({x: size.width / 2, y: size.height / 2});
  function placePopover() {
    if (!anchor || popover.hidden) return;
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
    const width = viewport?.width || innerWidth, height = viewport?.height || innerHeight;
    const w = popover.offsetWidth, h = popover.offsetHeight;
    const preferredTop = anchor.y > top + h + 28 ? anchor.y - h - 14 : anchor.y + 16;
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    popover.style.left = Math.round(clamp(anchor.x - w / 2, left + 6, left + width - w - 6)) + "px";
    popover.style.top = Math.round(clamp(preferredTop, top + 6, top + height - h - 6)) + "px";
  }
  function tools(view, at) {
    clearTimeout(sketchTimer);
    clearTimeout(transcriptTimer);
    if (previewingSpeech && view !== "bar") {
      previewingSpeech = false;
      input.value = "";
      feedback();
    }
    if (at) anchor = at;
    for (const name of ["chooser", "bar", "voice"]) $(name).hidden = name !== view;
    popover.hidden = !view;
    placePopover();
  }
  function openChooser(at, keyboardNavigation = false) {
    if (busy || voiceSession || studio.openNow) return;
    input.blur(); feedback(); tools("chooser", at); lastTap = null;
    if (keyboardNavigation) $("mic").focus({preventScroll: true});
  }
  function openType(at) {
    if (busy || voiceSession) return;
    feedback(); tools("bar", at);
    input.placeholder = scene ? "Change this scene…" : "Make something…";
    input.focus({preventScroll: true});
    placePopover();
  }
  function openMenu(tab) {
    if (busy || voiceSession) return;
    resetPointer(); input.blur(); tools(null); feedback(); studio.open(tab);
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    const density = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(r.width * density));
    canvas.height = Math.max(1, Math.round(r.height * density));
    ctx.imageSmoothingEnabled = false;
    // The launch pad stays in frame while portrait players see a larger rocket.
    // Puzzles and courses retain their full width so every target can be reached.
    const closeUp = scene?.mechanic === "launch" && r.height > r.width * 1.3;
    const zoom = closeUp ? 1.55 : 1;
    const scale = Math.min((canvas.width - 8 * density) * zoom / World.W, (canvas.height - 8 * density) / World.H);
    const w = Math.max(1, Math.floor(World.W * scale)), h = Math.max(1, Math.floor(World.H * scale));
    const x = closeUp ? Math.min(0, Math.max(canvas.width - w, canvas.width / 2 - w * scene.homeX / World.W)) : (canvas.width - w) / 2;
    size = {width: r.width, height: r.height, w, h, inkPixel: Math.max(2, Math.round(2 * density)),
      x: Math.floor(x), y: Math.floor((canvas.height - h) / 2)};
    const captionTop = Math.min(r.height - 48, (size.y + h) * r.height / canvas.height + 8);
    $("sceneHint").style.top = Math.round(Math.max(4, captionTop)) + "px";
    placePopover(); renderSoon();
  }
  const point = e => ({x: e.clientX, y: e.clientY});
  function worldPoint(p) {
    return {
      x: (p.x * canvas.width / size.width - size.x) * World.W / size.w,
      y: (p.y * canvas.height / size.height - size.y) * World.H / size.h
    };
  }
  const onWorld = p => p.x >= 0 && p.y >= 0 && p.x < World.W && p.y < World.H;
  function normalized(p) { return [p.x / size.width, p.y / size.height]; }
  function drawLine(line, transform = null) {
    // Integer steps keep the ink's chunky corners at every viewport size.
    const unit = size.inkPixel;
    let previous = null;
    for (const [x, y] of line) {
      const nx = transform ? x * transform.scale + transform.dx : x;
      const ny = transform ? y * transform.scale + transform.dy : y;
      const px = Math.round(nx * canvas.width / unit), py = Math.round(ny * canvas.height / unit);
      if (previous) {
        const [ax, ay] = previous, count = Math.max(Math.abs(px - ax), Math.abs(py - ay));
        for (let n = 1; n < count; n++) {
          ctx.fillRect(unit * Math.round(ax + (px - ax) * n / count), unit * Math.round(ay + (py - ay) * n / count), unit * 2, unit * 2);
        }
      }
      ctx.fillRect(unit * px, unit * py, unit * 2, unit * 2);
      previous = [px, py];
    }
  }
  function paint(time) {
    frameId = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const progress = transition ? Math.min(1, Math.max(0, (time - transition.start) / 560)) : 1;
    if (progress === 1) transition = null;
    if (scene) {
      const dt = previousTime ? Math.min(0.05, (time - previousTime) / 1000) : 0;
      if (!busy && !studio.openNow && !document.hidden && !turning && !turnArmed && !sketchMode) {
        const engine = engineFor(scene);
        engine.setReduced?.(scene,reducedMotion.matches);
        engine.step(scene, dt * (reducedMotion.matches && scene.recipe.activity === "animation" ? 0.45 : 1));
      }
      const hint = engineFor(scene).hint?.(scene) || "";
      const goal = engineFor(scene).statusLabel?.(scene) || "";
      if ($("sceneInstruction").textContent !== hint) $("sceneInstruction").textContent = hint;
      if ($("sceneGoal").textContent !== goal) $("sceneGoal").textContent = goal;
      $("sceneHint").hidden = busy || (!hint && !goal);
      if(sketchMode==="trace"){
        const a=scene.actor.spec;
        ink.clearRect(0,0,film.width,film.height);
        ink.strokeStyle="#363636";ink.lineWidth=1;
        for(const line of a.shape.contours){
          ink.beginPath();
          for(const [x,y] of line)ink.lineTo(a.x+x*a.width/2,a.y+y*a.height/2);
          ink.stroke();
        }
      }else engineFor(scene).paint(ink, scene);
      ctx.globalAlpha = progress;
      ctx.drawImage(film, size.x, size.y, size.w, size.h);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#161616";
    if (transition) {
      const ease = progress * progress * (3 - 2 * progress);
      const endX = (size.x + size.w * transition.actorX / World.W) / canvas.width;
      const endY = (size.y + size.h * transition.actorY / World.H) / canvas.height;
      const scale = 1 + (transition.targetScale - 1) * ease;
      const transform = {
        scale,
        dx: (endX - transition.cx) * ease + transition.cx * (1 - scale),
        dy: (endY - transition.cy) * ease + transition.cy * (1 - scale)
      };
      ctx.globalAlpha = 1 - progress;
      for (const line of transition.lines) drawLine(line, transform);
      ctx.globalAlpha = 1;
    }
    for (const stroke of strokes) drawLine(stroke);
    previousTime = time;
    if (scene && !studio.openNow && !document.hidden && !busy && !turning && !turnArmed && !sketchMode &&
        (transition || scene.pointer || (scene.recipe.space ? !studioEngine.isResting(scene) : !scene.quiet))) renderSoon();
  }
  function renderSoon() { if (!frameId) frameId = requestAnimationFrame(paint); }
  function setSaveIcon() {
    const label = saved ? "Creation saved" : "Save creation";
    $("save").setAttribute("aria-label", label); $("save").title = label;
    $("save").querySelector("use").setAttribute("href", saved ? "#i-check" : "#i-save");
    $("save").disabled = saving || saved;
  }
  function cancelSketch(){
    clearTimeout(sketchTimer);sketchMode=null;turnArmed=false;strokes=[];discardedStrokes.length=0;feedback();renderSoon();
  }
  function commitEdit(recipe){
    if(!recipe){feedback("That change didn’t fit. Try a smaller part or a shorter line.",null,4500);return false;}
    const copy=record.recipe.version!==recipe.version;
    const next=copy ? {id:crypto.randomUUID(),title:record.title.slice(0,155)+" · 3D",recipe} : {...record,recipe};
    rememberState();showRecipe(recipe,next,false);return true;
  }
  function keepView(){
    if(!scene?.recipe.space || scene.turn===record.recipe.space.turn){ renderSoon();return; }
    rememberState(); record={...record,recipe:studioEngine.setView(scene)};
    scene.recipe=record.recipe;saved=false;setSaveIcon();feedback();renderSoon();
    accounts?.putDraft?.(record).catch(()=>{});
  }
  function finishTurn(cancel){
    const old=turning; if(!old)return;
    turning=null;turnArmed=false;
    for(const id of old.pointers.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    if(cancel)studioEngine.turnPage(scene,old.angle);
    keepView();
  }
  function resetPointer() {
    if(turning)finishTurn(true);
    turnArmed=false;
    clearTimeout(holdTimer);
    if (touch?.playing && scene) engineFor(scene).cancel(scene);
    const old = touch;
    touch = null; drawing = null; activeKey = null;
    if (old && canvas.hasPointerCapture(old.id)) canvas.releasePointerCapture(old.id);
  }
  const snapshot = () => record ? {record, saved} : null;
  function rememberState() {
    past.push(snapshot());
    if (past.length > 30) past.shift();
    future.length = 0;
  }
  function undo(redo) {
    if (drawing || busy || voiceSession) return;
    if (!redo && strokes.length) {
      discardedStrokes.push(strokes.pop()); clearTimeout(sketchTimer); renderSoon(); return;
    }
    if (redo && discardedStrokes.length) { strokes.push(discardedStrokes.pop()); renderSoon(); return; }
    const source = redo ? future : past, destination = redo ? past : future;
    if (!source.length) return;
    destination.push(snapshot());
    const state = source.pop();
    if (state) showRecipe(state.record.recipe,state.record,state.saved);
    else clearSlate();
  }
  function newSlate() { rememberState(); clearSlate(); }
  function clearSlate() {
    generation++; busy = false; cancelVoice(); stopPlan(); resetPointer();
    clearTimeout(sketchTimer); lastTap = null;
    scene = null; transition = null; record = null; saved = false; saving = false; strokes = []; discardedStrokes.length = 0; sketchMode = null; input.value = "";
    $("sceneTools").hidden = true; $("sceneHint").hidden = true; resize();
    canvas.setAttribute("aria-label", blankLabel);
    input.blur(); tools(null); feedback(); previousTime = 0; renderSoon();
  }
  function sketchTransition(lines) {
    if (!lines.length || reducedMotion.matches) return null;
    let left = 1, top = 1, right = 0, bottom = 0;
    for (const line of lines) for (const [x, y] of line) {
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
    const span = Math.max((right - left) * canvas.width, (bottom - top) * canvas.height, 1);
    return {lines, start: performance.now(), cx: (left + right) / 2, cy: (top + bottom) / 2,
      actorX: scene.x ?? World.W / 2, actorY: scene.y ?? World.H / 2,
      targetScale: Math.min(1.25, size.w * 0.13 / span)};
  }
  function showRecipe(recipe, item, alreadySaved, example=false) {
    resetPointer();
    scene = (studioEngine.isScene(recipe) ? studioEngine : World).start(recipe,reducedMotion.matches);
    scene.domHints = true; resize();
    transition = !alreadySaved ? sketchTransition(strokes) : null;
    strokes = []; sketchMode = null; discardedStrokes.length = 0; input.value = ""; input.blur(); tools(null);
    record = item; saved = alreadySaved; saving = false; setSaveIcon(); $("sceneTools").hidden = false;
    const title = record.title || recipe.name || recipe.subject;
    canvas.setAttribute("aria-label", title + ". " + (engineFor(scene).hint?.(scene) || "Interactive scene.") + " Open the slate menu to change it.");
    feedback(); previousTime = 0; renderSoon();
    if (!alreadySaved&&!example) accounts?.putDraft?.(item).catch(() => {});
  }
  function releaseScene(p) {
    const change = engineFor(scene).release(scene,p);
    if(change && record && studioEngine.isScene(scene.recipe)) {
      const recipe=studioEngine.applyCommands(scene.recipe,[{type:"move",...change}]);
      rememberState();
      showRecipe(recipe,{...record,recipe},false);
    } else renderSoon();
  }
  function showSaved(item) {
    generation++; busy = false; rememberState();
    showRecipe(item.recipe, item, true);
  }
  async function saveCurrent() {
    if (!record || saved || saving) return;
    if (!accounts) { feedback("Storage could not open. Keep this slate open and try again."); return; }
    const item = record;
    saving = true; setSaveIcon();
    try {
      const result = await accounts.save(item);
      if (record !== item) return;
      record = result.record || item; saved = true; saving = false; setSaveIcon();
      feedback(result.location === "cloud" ? "Saved to your account." :
        result.location === "conflict" ? "Both versions kept. Your edit has its own copy." :
        result.location === "pending" ? "Saved on this device. Account sync is pending." : "Saved on this device.", null, 3000);
    } catch (error) { if (record === item) feedback(errorText(error)); }
    finally { if (record === item) { saving = false; setSaveIcon(); } }
  }

  function queueSketch() {
    if (strokes.length && (!scene || sketchMode) && !studio.openNow && popover.hidden)
      sketchTimer = setTimeout(() => make(), 1450);
  }
  function endTouch() {
    clearTimeout(holdTimer);
    const old = touch;
    touch = null; drawing = null;
    if (old && canvas.hasPointerCapture(old.id)) canvas.releasePointerCapture(old.id);
  }
  function beginPlay(tap){
    if(touch!==tap||!tap.pending)return;
    const wp=tap.pending;
    tap.pending=null;
    pressScene(wp);
    if(scene.recipe.space&&!scene.pointer&&!scene.drivers.contact)tap.playing=false;
  }
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0 || busy || voiceSession || studio.openNow || turning) return;
    if (scene?.recipe.space && !sketchMode && (turnArmed || e.shiftKey || touch && e.pointerType==="touch")) {
      const pointers=new Map([[e.pointerId,e.clientX]]);
      if(touch){
        if(touch.playing&&!touch.pending){
          studioEngine.cancel(scene);
          if(touch.before) {
            scene.drivers.active=touch.before.active;
            scene.bodies.forEach((b,i)=>{ b.active=touch.before.awake[i]; });
          }
        }
        pointers.set(touch.id,touch.origin.x);touch=null;clearTimeout(holdTimer);
      }
      canvas.setPointerCapture(e.pointerId);
      turning={pointers,angle:scene.turn};transition=null;feedback();return;
    }
    if(touch)return;
    const at = point(e), wp = worldPoint(at);
    canvas.dataset.pointing = "yes";
    clearTimeout(sketchTimer); clearTimeout(holdTimer);
    const dismissing = !popover.hidden;
    if (dismissing) { input.blur(); tools(null); }
    if(!sketchMode)feedback();
    canvas.focus({preventScroll: true});
    touch = {id: e.pointerId, origin: at, moved: false, held: false, playing: Boolean(scene && !sketchMode && onWorld(wp)), dismissing};
    canvas.setPointerCapture(e.pointerId);
    if (touch.playing) {
      transition = null;
      if(scene.recipe.space&&e.pointerType==="touch")touch.before={active:new Set(scene.drivers.active),awake:scene.bodies.map(b=>b.active)};
      // Two fingertips land in separate events. Do not fire a cannon or
      // start thrust between those events. Pen strokes never wait for this.
      touch.pending=wp;
      if(scene.recipe.space&&e.pointerType==="touch")setTimeout(beginPlay,82,touch);
      else beginPlay(touch);
    }
    if(!touch.playing||touch.pending) {
      holdTimer = setTimeout(() => {
        if (touch?.id !== e.pointerId || touch.moved || touch.playing) return;
        touch.held = true; openChooser(at);
      }, 510);
    }
  });
  canvas.addEventListener("pointermove", e => {
    if(turning?.pointers.has(e.pointerId)){
      const delta=e.clientX-turning.pointers.get(e.pointerId);
      turning.pointers.set(e.pointerId,e.clientX);
      studioEngine.turnPage(scene,scene.turn+delta*360/Math.min(510,size.width)/turning.pointers.size);
      renderSoon();return;
    }
    if (touch?.id !== e.pointerId || touch.held) return;
    if(touch.pending){
      if(Math.hypot(e.clientX-touch.origin.x,e.clientY-touch.origin.y)<4)return;
      beginPlay(touch);
    }
    if (touch.playing) { engineFor(scene).move(scene, worldPoint(point(e))); renderSoon(); return; }
    if (scene && !sketchMode) return;
    const at = point(e);
    if (!touch.moved) {
      if (Math.hypot(at.x - touch.origin.x, at.y - touch.origin.y) < 4) return;
      touch.moved = true; lastTap = null; clearTimeout(holdTimer);
      if (strokes.length >= 80) return;
      discardedStrokes.length = 0;
      drawing = [normalized(touch.origin)]; strokes.push(drawing); tools(null);
    }
    if (!drawing) return;
    const samples = e.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [e]) {
      if (drawing.length < 6000) drawing.push(normalized(point(sample)));
    }
    renderSoon();
  });
  canvas.addEventListener("pointerup", e => {
    if(turning?.pointers.has(e.pointerId)){finishTurn(false);return;}
    if (touch?.id !== e.pointerId) return;
    const at = point(e), old = touch;
    if(old.pending)beginPlay(old);
    if (old.playing) { endTouch(); releaseScene(worldPoint(at)); return; }
    endTouch();
    if (old.held) return;
    if (!old.moved && !old.dismissing) {
      const now = performance.now();
      if (lastTap && now - lastTap.time < 380 && Math.hypot(at.x - lastTap.x, at.y - lastTap.y) < 30) {
        openChooser(at);
        return;
      }
      lastTap = {...at, time: now};
    }
    queueSketch();
  });
  function cancelTouch(e) {
    if(turning?.pointers.has(e.pointerId)){finishTurn(true);return;}
    if (!touch || (e?.pointerId != null && e.pointerId !== touch.id)) return;
    resetPointer(); queueSketch();
  }
  canvas.addEventListener("pointercancel", cancelTouch);
  canvas.addEventListener("lostpointercapture", cancelTouch);

  function stopPlan() {
    planController?.abort(); planController = null;
    if (!nativePlan) return;
    clearTimeout(nativePlan.timer); nativePlan.resolve(null); nativePlan = null;
  }
  window.slatePlanResult = (received, value) => {
    if (!nativePlan || nativePlan.id !== Number(received)) return;
    const pending = nativePlan; nativePlan = null;
    clearTimeout(pending.timer); pending.resolve(value);
  };
  function callDevice(id, prompt, grammar) {
    return new Promise(resolve => {
      nativePlan = {id, resolve, timer: setTimeout(stopPlan, 90000)};
      try { device.plan(id, prompt, grammar); }
      catch { stopPlan(); }
    });
  }
  async function make() {
    clearTimeout(sketchTimer);
    if (busy || voiceSession || drawing) return;
    let idea = input.value.trim();
    const prior = scene?.recipe || null;
    if (!idea && !strokes.length) { openType(anchor || center()); return; }
    const points = strokes.map(line => line.map(([x, y]) => [x * size.width, y * size.height]));
    if((sketchMode==="surface"||sketchMode==="trace"||sketchMode==="trail")&&scene?.recipe.space&&points.length){
      const paths=points.map(line=>line.map(([x,y])=>{const p=worldPoint({x,y});return [p.x,p.y];}));
      const recipe=sketchMode==="trail"?studioEngine.addTrail(scene.recipe,paths):sketchMode==="surface"?studioEngine.drawSurface(scene,paths):studioEngine.redraw(scene.recipe,paths);
      if(!recipe){strokes=[];feedback(sketchMode==="trail"?"Use up to four paths inside the scene.":"Draw on the visible object, or undo a mark.",{label:"Cancel",run:cancelSketch});renderSoon();return;}
      commitEdit(recipe);transition=null;return;
    }
    let evidence, sketch = "";
    const mode = sketchMode === "handwriting" ? "handwriting" : "draw";
    const options = {level: studio.level, seed: Forge.newSeed()};
    const id = ++generation;
    // Once submitted, the input remains available if generation needs a retry.
    previewingSpeech = false;
    busy = true; input.blur(); tools(null); $("sceneTools").hidden = true; $("sceneHint").hidden = true;
    feedback("Making your creation…", {label: "Cancel", run: () => {
      generation++; busy = false; stopPlan(); feedback(); $("sceneTools").hidden = !scene; renderSoon();
    }});
    let plan = null, composition = null, toolsPlan, failed = false;
    planController = new AbortController();
    const signal = planController.signal;
    const legacyPrior = studioEngine.isScene(prior) ? null : prior;
    try {
      if (points.length) {
        evidence = await studioEngine.interpret(points,mode,signal);
        if (prior && mode === "draw") for (const object of evidence.objects) {
          const p = worldPoint({x:object.screen[0],y:object.screen[1]});
          object.placement = [Math.max(20,Math.min(300,p.x)),Math.max(25,Math.min(168,p.y))];
        }
        sketch = studioEngine.sketchLabel(evidence) || Forge.sketchLabel(points);
        if (evidence.handwriting && !idea) {
          idea = evidence.handwriting.slice(0,input.maxLength);
          if (mode === "handwriting") {
            if (generation !== id) return;
            planController = null; busy = false;
            input.value = idea; sketchMode = null; strokes = []; $("sceneTools").hidden = !scene;
            openType(anchor || center());
            feedback("Check your handwriting, then press Make.", null, 4500);
            renderSoon();
            return;
          }
          sketch = "";
        }
      }
      if (generation !== id) return;
      const available = device ? device.hasModel() : (await models?.status())?.planner;
      if (generation !== id) return;
      const wantsParts = studioEngine.compound(idea.toLowerCase()) || /^(?:invent|surprise|imagine|give|add)\b/i.test(idea);
      if (available && wantsParts && options.level!=="low") {
        const rough=Forge.recipe(idea,sketch,legacyPrior,options);
        const base=studioEngine.compose({idea,sketch:evidence,prior,level:options.level,seed:options.seed,legacy:rough,planner:"built-in-3"});
        const req=studioEngine.toolRequest(idea,base.subject,prior?.space?.parts.map(p=>p.form));
        const value=device?await callDevice(id,req.prompt,req.grammar):await models.plan(req.prompt,req.grammar,signal);
        toolsPlan=studioEngine.readTools(typeof value==="string"?JSON.parse(value):value);
        failed=!toolsPlan;
      } else if (available && (!studioEngine.isScene(prior) || /^(?:new|replace|create another|make another)/i.test(idea))) {
        const prompt = Forge.modelPrompt(idea, sketch, legacyPrior, options), grammar = Forge.gbnf(idea, sketch, legacyPrior, options);
        const value = device ? await callDevice(id, prompt, grammar) : await models.plan(prompt, grammar, signal);
        const result = typeof value === "string" ? JSON.parse(value) : value;
        if (Forge.validPlan(result)) plan = result;
        else failed = true;
        if (!device && plan && models.profile?.() === "extended" && idea.length > 30) {
          const request = studioEngine.compositionRequest(idea,plan.actor,plan.setting);
          const extra = await models.plan(request.prompt,request.grammar,signal);
          composition = studioEngine.modelComposition(JSON.parse(extra));
        }
      }
    } catch { failed = true; }
    if (generation !== id) return;
    planController = null;
    try {
      const legacy = Forge.recipe(idea, sketch, legacyPrior, {...options, plan});
      const recipe = studioEngine.compose({idea,sketch:evidence,prior,level:options.level,seed:options.seed,legacy,
        planner:toolsPlan ? "qwen-workshop" : plan ? (models?.profile?.() === "extended" ? "qwen2.5-1.5b" : "qwen2.5-local") : "built-in-3",
        concept:composition, tools:toolsPlan, sound:studio.sound});
      const sameScene = prior?.version === recipe.version && recipe.seed === prior.seed;
      const key = sameScene && record ? record.id : (globalThis.crypto.randomUUID ? crypto.randomUUID() : "scene-" + Date.now().toString(36) + "-" + options.seed.toString(36));
      if (sameScene && JSON.stringify(recipe) === JSON.stringify(prior)) {
        busy = false; $("sceneTools").hidden = false;
        feedback("Describe an object or change to add to this scene.", null, 5000); renderSoon(); return;
      }
      lastPlanner = toolsPlan ? "local Qwen workshop" : plan ? "local Qwen" : "the built-in planner";
      busy = false;
      rememberState();
      showRecipe(recipe, {id:key,title:sameScene && record ? record.title : recipe.name,recipe,...(sameScene && record?.revision !== undefined ? {revision:record.revision,localRevision:record.localRevision} : {})}, false);
      if (!sameScene) studioEngine.remember(recipe);
      if (failed) feedback("The local model was unavailable. The built-in planner made this creation.", null, 5000);
    } catch (error) {
      busy = false; $("sceneTools").hidden = !scene;
      feedback(errorText(error), {label: "Try again", run: make});
    }
  }

  function finishVoice(session, phrase, error) {
    if (nativeVoice === session) nativeVoice = null;
    if (voiceSession !== session) return;
    voiceSession = null; tools(null);
    if (error || !phrase?.trim()) {
      feedback(error || "No words came through.", {label: "Type instead", run: () => openType(anchor || center())});
      return;
    }
    input.value = phrase.trim().slice(0, input.maxLength);
    previewingSpeech = true;
    tools("bar", anchor || center());
    feedback("Tap the transcript to edit, or let it play.");
    // Leave the keyboard closed until the speaker chooses to edit.
    transcriptTimer = setTimeout(() => {
      transcriptTimer = null;
      if (!document.hidden && !$("bar").hidden) make();
    }, 3200);
  }
  window.slateVoiceResult = (phrase, error) => {
    if (nativeVoice) finishVoice(nativeVoice, phrase, error);
  };
  window.slatePauseVoice = () => {
    if (nativeVoice) finishVoice(nativeVoice, "", "Listening stopped.");
  };
  async function beginVoice() {
    if (busy || voiceSession) return;
    const session = {active: false, stopping: false};
    voiceSession = session;
    feedback(); tools("voice", anchor || center());
    $("voiceInfo").textContent = "Opening mic…"; $("stopVoice").disabled = true;
    try {
      if (device) {
        if (nativeVoice) throw new Error("The last recording is finishing. Try again in a moment.");
        nativeVoice = session;
        device.listen();
      } else {
        const status = await models?.status();
        if (voiceSession !== session) return;
        if (!status?.speech) {
          voiceSession = null; tools(null);
          feedback("Add Whisper to use the microphone offline.", {label: "Speech setup", run: () => openMenu("offline")});
          return;
        }
        await models.listen((text, error) => finishVoice(session, text, error));
      }
      if (voiceSession !== session) {
        if (session.cancelled && !device) await models?.cancelVoice();
        return;
      }
      session.active = true;
      $("voiceInfo").textContent = "Listening…"; $("stopVoice").disabled = false;
    } catch (error) { finishVoice(session, "", errorText(error)); }
  }
  async function stopVoice() {
    const session = voiceSession;
    if (!session?.active || session.stopping) return;
    session.stopping = true;
    $("voiceInfo").textContent = "Transcribing…"; $("stopVoice").disabled = true;
    try { if (device) device.stopVoice(); else await models.stopVoice(); }
    catch (error) { finishVoice(session, "", errorText(error)); }
  }
  function cancelVoice() {
    const session = voiceSession;
    if (!session) return;
    voiceSession = null; session.cancelled = true;
    if (session.active || !device) {
      try {
        const stopped = device ? (device.cancelVoice ? device.cancelVoice() : device.stopVoice()) : models?.cancelVoice();
        Promise.resolve(stopped).catch(() => {});
      } catch {}
    }
    if (device?.cancelVoice && nativeVoice === session) nativeVoice = null;
    tools(null); feedback();
  }

  function pressScene(p) {
    const before = scene?.event;
    engineFor(scene).press(scene,p);
    renderSoon();
    if (before !== scene?.event && studio.sound && scene.recipe.sound === "soft") try {
      const audio = soundContext ??= new AudioContext();
      const at = audio.currentTime, oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.frequency.value = 380;
      gain.gain.setValueAtTime(.0001,at); gain.gain.exponentialRampToValueAtTime(.026,at+.035);
      gain.gain.exponentialRampToValueAtTime(.0001,at+.19);
      oscillator.connect(gain).connect(audio.destination); oscillator.start(at); oscillator.stop(at+.2);
      audio.resume().catch(() => {});
    } catch {}
  }
  function keyboardPoint() {
    const x = scene?.x ?? World.W / 2, y = scene?.y ?? World.H / 2;
    return {x, y};
  }
  function keyboardDown(e) {
    if (e.target !== canvas && e.target !== document.body) return;
    if (busy || voiceSession || studio.openNow || e.ctrlKey || e.metaKey || e.altKey) return;
    if(scene?.recipe.space && ["[","]","Home"].includes(e.key) && !sketchMode){
      e.preventDefault();if(e.repeat)return;
      studioEngine.turnPage(scene,e.key==="Home"?0:scene.turn+(e.key==="["?-45:45));keepView();return;
    }
    if (scene && (e.key === " " || e.key.startsWith("Arrow"))) {
      e.preventDefault();
      if (activeKey && activeKey !== e.key) { releaseScene(keyboardPoint()); activeKey = null; }
      const p = keyboardPoint();
      if (!activeKey) { pressScene(p); activeKey = e.key; }
      if (e.key !== " ") {
        const diff = {ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12]}[e.key];
        if (diff) engineFor(scene).move(scene, {x: p.x + diff[0], y: p.y + diff[1]});
      }
      return;
    }
    if (e.key === "Enter") { e.preventDefault(); openChooser(center(), true); }
    else if (e.key.length === 1 && !e.isComposing) {
      e.preventDefault(); openType(center()); input.value += e.key;
    }
  }
  document.addEventListener("keydown", e => {
    delete canvas.dataset.pointing;
    if ((e.ctrlKey||e.metaKey) && !studio.openNow && (e.target === canvas || e.target === document.body) && ["z","y"].includes(e.key.toLowerCase())) {
      e.preventDefault(); undo(e.shiftKey || e.key.toLowerCase() === "y"); return;
    }
    if (e.key === "Escape" && !studio.openNow) {
      if(turning){finishTurn(true);return;}
      if(sketchMode||turnArmed){cancelSketch();return;}
      if (voiceSession) cancelVoice();
      else { input.blur(); tools(null); feedback(); }
      queueSketch(); return;
    }
    keyboardDown(e);
  });
  document.addEventListener("keyup", e => {
    if (activeKey !== e.key || !scene) return;
    releaseScene(keyboardPoint()); activeKey = null;
  });
  window.addEventListener("blur", () => { if (scene) engineFor(scene).cancel(scene); activeKey = null; });
  document.addEventListener("visibilitychange", () => {
    previousTime=0;
    if(document.hidden){
      if(touch||turning||activeKey)resetPointer();
      if(scene)engineFor(scene).cancel?.(scene);
      if(voiceSession)cancelVoice();
    } else renderSoon();
  });
  bindTool("mic", beginVoice); bindTool("stopVoice", stopVoice); bindTool("cancelVoice", cancelVoice);
  bindTool("keyboard", () => openType(anchor || center()));
  bindTool("cancelType", () => { input.blur(); tools(null); canvas.focus({preventScroll: true}); queueSketch(); });
  bindTool("menu", () => openMenu()); bindTool("more", () => openMenu()); bindTool("save", saveCurrent);
  $("bar").onsubmit = e => { e.preventDefault(); make(); };
  input.addEventListener("focus", () => {
    clearTimeout(transcriptTimer); transcriptTimer = null; feedback();
  });
  input.onkeydown = e => { if (e.isComposing && e.key === "Enter") e.stopPropagation(); };
  window.addEventListener("resize", resize);
  window.visualViewport?.addEventListener("resize", placePopover);
  window.visualViewport?.addEventListener("scroll", placePopover);
  resize(); setSaveIcon();
  if(location.hash==="#play"){
    try{
      const demo=studioEngine.readPortable(JSON.parse(sessionStorage.getItem("lowstim.example")||"null"));
      sessionStorage.removeItem("lowstim.example");
      history.replaceState(null,"",location.pathname);
      if(demo&&studioEngine.isScene(demo.scene)){
        const item={id:crypto.randomUUID(),title:demo.title,recipe:demo.scene};
        // Opening an example must not replace the user's existing draft
        // before the example has actually been edited or saved.
        showRecipe(demo.scene,item,false,true);
      }
    }catch{ feedback("Couldn’t open the example. Try importing the creation file.",null,5000); }
  }
})();
