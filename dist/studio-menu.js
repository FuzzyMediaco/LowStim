"use strict";
function createStudioMenu({device, current, lastPlanner, onNew, onRefine, onOpenRecord, onClose, onSketch, canUndo, canRedo, onUndo, onRedo, onResume,onTurn,onReuse}) {
  const $ = id => document.getElementById(id);
  const dialog = $("collection");
  const accounts = globalThis.LowStimAccount;
  const models = globalThis.LowStimModels;
  $("galleryLink").hidden = Boolean(device);
  const valid = recipe => LowStimStudio.isScene(recipe) || Forge.valid(recipe);
  try { $("soundEnabled").checked = localStorage.getItem("lowstim.sound") === "yes"; } catch {}
  $("soundEnabled").onchange = event => {
    try { localStorage.setItem("lowstim.sound", event.target.checked ? "yes" : "no"); } catch {}
  };
  const levels = {
    low: "A picture you can pick up and move.",
    medium: "Gentle movement and small interactions.",
    high: "More motion and simple play.",
    "extra high": "Busier worlds with more moving parts.",
    max: "The full range of games, motion, and interactions."
  };
  let level = "medium";
  try {
    const saved = localStorage.getItem("lowstim-stimulation");
    if (Object.hasOwn(levels, saved)) level = saved;
  } catch {}
  const nameOf = level => level.charAt(0).toUpperCase() + level.slice(1);
  function showLevel() {
    const radio = Array.from($("levels").querySelectorAll("input")).find(el => el.value === level);
    radio.checked = true;
    $("levelInfo").textContent = levels[level] + " Applies to your next creation.";
  }
  $("levels").addEventListener("change", event => {
    if (!Object.hasOwn(levels, event.target.value)) return;
    level = event.target.value;
    showLevel();
    try { localStorage.setItem("lowstim-stimulation", level); }
    catch { $("levelInfo").textContent = nameOf(level) + " selected for this session."; }
  });
  showLevel();

  let revision = 0, accountBusy = false;
  const errorMessage = error => error?.message || "This action could not finish. Try again.";
  function accountCaption(status) {
    if (status?.user) {
      if (status.localOnly) return "Signed in as " + status.user.name + ". Creations save on this device.";
      if (status.offline) return "Signed in as " + status.user.name + ". Offline changes stay on this device until you reconnect.";
      return "Signed in as " + status.user.name + ". Creations save to your account.";
    }
    return "Guest creations save on this device.";
  }
  async function accountPanel(version) {
    $("accountForm").hidden = true;
    $("logout").hidden = true;
    if (!accounts || device) {
      $("accountInfo").textContent = "Use the hosted or installed web edition to sign in. This edition keeps guest creations on this device.";
      return;
    }
    try {
      const status = await accounts.status();
      if (version !== revision) return;
      $("syncRow").hidden = !(status.user && status.canSync);
      $("syncEnabled").checked = status.sync;
      $("accountInfo").textContent = accountCaption(status) + (status.user ? "" : " Sign in to open your account.");
      $("accountForm").hidden = Boolean(status.user);
      $("logout").hidden = !status.user;
    } catch (error) {
      if (version !== revision) return;
      $("accountInfo").textContent = errorMessage(error);
      $("accountForm").hidden = false;
    }
  }
  async function accountAction(action) {
    if (accountBusy || !accounts) return;
    const user = $("username").value.trim(), password = $("password").value;
    if (action === "register" && (!/^[A-Za-z0-9_-]{3,32}$/.test(user) || password.length < 10)) {
      $("accountNotice").textContent = "Use 3–32 letters, numbers, dashes, or underscores for your username and at least 10 characters for your password.";
      return;
    }
    accountBusy = true;
    $("accountNotice").textContent = "Working…";
    const buttons = [...$("accountForm").querySelectorAll("button"), $("logout")];
    buttons.forEach(button => button.disabled = true);
    try {
      if (action === "logout") await accounts.logout();
      else await accounts[action](user, password);
      $("password").value = "";
      $("accountNotice").textContent = "";
      await accountPanel(revision);
    } catch (error) { $("accountNotice").textContent = errorMessage(error); }
    finally { accountBusy = false; buttons.forEach(button => button.disabled = false); }
  }
  $("accountForm").onsubmit = event => {
    event.preventDefault();
    accountAction(event.submitter?.value === "register" ? "register" : "login");
  };
  $("logout").onclick = () => accountAction("logout");
  $("syncEnabled").onchange = async event => {
    const checkbox = event.target;
    checkbox.disabled = true;
    try { await accounts.syncEnabled(checkbox.checked); }
    catch (error) { $("accountNotice").textContent = errorMessage(error); }
    finally { checkbox.disabled = false; await accountPanel(revision); }
  };

  let selectedProject = null;
  function projectButton(record, draft, list) {
    if (!valid(record.recipe)) return;
    const row = document.createElement("div"), open = document.createElement("button"), options = document.createElement("button");
    row.className = "project-row";
    open.textContent = record.title || record.recipe.name || record.recipe.subject;
    open.onclick = () => { dialog.close(); (draft ? onResume : onOpenRecord)(record); };
    options.textContent = "···";
    options.setAttribute("aria-label","Options for "+open.textContent);
    options.onclick = () => {
      $("projectOptions").hidden = false;
      $("projectTitle").textContent = open.textContent;
      $("reuseProject").hidden = !LowStimStudio.isScene(current()?.recipe) || !LowStimStudio.isScene(record.recipe);
      $("reuseProject").onclick = () => { dialog.close(); onReuse(record.recipe); };
      $("projectHistory").hidden = draft;
      $("versions").replaceChildren();
      $("libraryNotice").textContent = "";
      selectedProject = {record,draft};
      $("projectOptions").scrollIntoView({block:"nearest"});
    };
    row.append(open,options);
    if (record.pending&&!draft) {
      const pending=document.createElement("small");
      pending.textContent = "On this device";
      row.append(pending);
    }
    list.append(row);
  }
  async function libraryPanel(version) {
    const list = $("saved"), drafts = $("drafts");
    list.replaceChildren(); drafts.replaceChildren();
    $("projectOptions").hidden = true; selectedProject = null;
    $("libraryNotice").textContent = "";
    $("savePlace").textContent = "Opening library…";
    if (!accounts) { $("savePlace").textContent = "Storage is unavailable in this edition."; return; }
    try {
      const status = await accounts.status();
      if (version !== revision) return;
      const [records, localDrafts] = await Promise.all([accounts.list(),accounts.drafts()]);
      if (version !== revision) return;
      $("savePlace").textContent = accountCaption(status);
      for (const record of records) projectButton(record,false,list);
      if (!list.children.length) list.textContent = "Use the save icon on a creation to keep it here.";
      if (localDrafts.length) {
        const heading=document.createElement("h3");
        heading.textContent="Drafts on this device";
        drafts.append(heading);
        for (const record of localDrafts) projectButton(record,true,drafts);
      }
    } catch (error) { if (version === revision) $("savePlace").textContent = errorMessage(error); }
  }

  $("importCreation").onclick = () => device?.importCreation ? device.importCreation() : $("projectFile").click();
  window.slateProjectResult = (text,message) => {
    if(typeof text==="string")receiveProject(new Blob([text],{type:"application/json"}));
    else $("libraryNotice").textContent=message;
  };
  async function receiveProject(file) {
    try { await accounts.importProject(file); await libraryPanel(revision); $("libraryNotice").textContent = "Creation imported."; }
    catch (error) { $("libraryNotice").textContent = errorMessage(error); }
  }
  $("projectFile").onchange = event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (file) void receiveProject(file);
  };
  $("duplicateProject").onclick = async () => {
    const item=selectedProject;
    if(!item)return;
    try { await accounts.duplicate(item.record); await libraryPanel(revision); $("libraryNotice").textContent = "Copy saved."; }
    catch (error) { $("libraryNotice").textContent = errorMessage(error); }
  };
  $("exportProject").onclick = () => {
    const item=selectedProject;
    if(!item)return;
    try {
      const source = JSON.stringify(accounts.portable(item.record));
      const filename=(item.record.title.replace(/[^a-zA-Z0-9 _-]+/g,"").trim().slice(0,80)||"LowStim")+".lowstim";
      if(device?.exportCreation){device.exportCreation(filename,source);return}
      const url=URL.createObjectURL(new Blob([source],{type:"application/json"})), link=document.createElement("a");
      link.href=url;link.download=filename;
      link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
    } catch(error) { $("libraryNotice").textContent = errorMessage(error); }
  };
  $("deleteProject").onclick = async () => {
    const item=selectedProject;
    if(!item||!confirm("Delete “"+item.record.title+"” from your "+(item.draft?"drafts":"library")+"?"))return;
    try {
      if(item.draft)await accounts.discardDraft(item.record);else await accounts.erase(item.record);
      await libraryPanel(revision);
    } catch(error) { $("libraryNotice").textContent = errorMessage(error); }
  };
  $("projectHistory").onclick = async () => {
    const item=selectedProject, output=$("versions");
    if(!item)return;
    try {
      const list=await accounts.history(item.record);
      if(selectedProject!==item)return;
      output.replaceChildren();
      for (const version of list) {
        const button=document.createElement("button");
        button.textContent=version.savedAt ? "Restore "+new Date(version.savedAt).toLocaleString() : "Restore earlier version";
        button.onclick=()=>{
          dialog.close();
          onResume({...version,revision:item.record.revision,localRevision:item.record.localRevision});
        };
        output.append(button);
      }
      if(!list.length)output.textContent="No saved versions yet.";
    }catch(error){$("libraryNotice").textContent=errorMessage(error);}
  };

  const modelControls = {};
  for (const [kind, info, name] of [["planner","modelInfo","Qwen"],["speech","speechInfo","Whisper"],["extended","extendedInfo","extended Qwen"]]) {
    const suffix = kind[0].toUpperCase()+kind.slice(1);
    modelControls[kind] = {info:$(info),get:$("get"+suffix),file:$("import"+suffix),remove:$("remove"+suffix),pause:$("pause"+suffix),label:name};
  }
  const installing = new Set();
  let fileKind = "planner";
  async function offlinePanel() {
    $("plannerInfo").textContent = lastPlanner() ? "Last creation used " + lastPlanner() + "." : "";
    $("offlineEdition").hidden = Boolean(device);
    const downloaded = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && location.port === "41731";
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    $("downloadApp").hidden = $("downloadFull").hidden = downloaded;
    $("installApp").hidden = downloaded;
    $("editionInfo").textContent = downloaded ?
      "This desktop edition saves creations on this device. If you downloaded both models, use Enable below to prepare the included files offline." :
      standalone ? "This installed slate saves creations on this device, including when you sign in. Download both models here for offline language and speech." :
      "Get the desktop ZIP with Qwen and Whisper (about 540 MB), or keep this slate in your browser and download each model below. Installed editions save on this device.";
    if (device) {
      $("model").hidden = false;
      $("modelInfo").textContent = device.hasModel() ? "Qwen is available on this device." : "Choose a local Qwen GGUF file to enable language planning.";
      $("speechInfo").textContent = "Whisper is bundled with this edition.";
      return;
    }
    let status;
    try { status = await models?.status(); }
    catch (error) {
      for (const {info} of Object.values(modelControls)) info.textContent = errorMessage(error);
      return;
    }
    $("extendedModel").hidden = !status?.supported;
    $("profileRow").hidden = $("unloadModels").hidden = !status?.supported;
    if (status?.supported) {
      $("modelProfile").querySelector('[value="planner"]').disabled = !status.compact;
      $("modelProfile").querySelector('[value="extended"]').disabled = !status.extended;
      $("modelProfile").value = status.planner ? status.active : "built-in";
    }
    for (const [kind, control] of Object.entries(modelControls)) {
      if (installing.has(kind)) continue;
      const installed = kind === "planner" ? status?.compact : status?.[kind];
      const existing = status?.supported && !installed ? await models.downloadedBytes(kind).catch(()=>0) : 0;
      if (installing.has(kind)) continue;
      control.get.textContent = (existing ? "Resume " : downloaded && kind !== "extended" ? "Enable " : "Download ") + control.label;
      control.get.hidden = control.file.hidden = !status?.supported || Boolean(installed);
      control.remove.hidden = !installed && !existing;
      control.pause.hidden = true;
      const available = kind === "planner" ? "491 MB for compact language planning." : kind === "speech" ? "32 MB for English dictation." :
        "1.12 GB for more detailed planning. " + (status?.device.memory && status.device.memory < 8 ?
          "This device reports about " + status.device.memory + " GB of memory. Compact Qwen will use less." : "Use this on a computer with at least 8 GB of memory.");
      control.info.textContent = installed ? control.label + " is ready on this device." :
        status?.supported ? available + (existing ? " " + Math.floor(existing/1e6) + " MB saved." : "") : "Local model setup is unavailable in this browser.";
    }
  }
  async function setupModel(kind, file) {
    if (!models || installing.has(kind)) return;
    installing.add(kind);
    const control = modelControls[kind];
    control.get.disabled = control.file.disabled = true;
    control.pause.hidden = false;
    $("modelAction").textContent = "";
    const update = fraction => {
      const progress = Number.isFinite(fraction) ? " " + Math.round(Math.min(1, Math.max(0, fraction)) * 100) + "%" : "";
      control.info.textContent = (file ? "Importing " : "Downloading ") + control.label + progress + "…";
    };
    update(0);
    try {
      if (file) await models.importFile(kind, file, update);
      else await models.install(kind, update);
      if (kind === "planner" && models.profile() !== "extended") await models.select(kind);
    } catch (error) { $("modelAction").textContent = errorMessage(error); }
    finally {
      installing.delete(kind);
      control.get.disabled = control.file.disabled = false;
      await offlinePanel();
    }
  }
  for (const [kind, control] of Object.entries(modelControls)) {
    control.get.onclick = () => setupModel(kind);
    control.file.onclick = () => {
      fileKind = kind;
      $("modelFile").accept = kind === "speech" ? ".bin" : ".gguf";
      $("modelFile").click();
    };
    control.pause.onclick = () => models.cancelInstall(kind);
    control.remove.onclick = async () => {
      control.remove.disabled = true;
      try { await models.remove(kind); $("modelAction").textContent = "Model files removed from this device."; }
      catch (error) { $("modelAction").textContent = errorMessage(error); }
      finally { control.remove.disabled = false; await offlinePanel(); }
    };
  }
  $("modelProfile").onchange = async event => {
    try { await models.select(event.target.value); $("modelAction").textContent = ""; }
    catch (error) { $("modelAction").textContent = errorMessage(error); }
    await offlinePanel();
  };
  $("unloadModels").onclick = async () => {
    try { await Promise.all([models.unload(),models.unload("speech")]); $("modelAction").textContent = "Model memory released."; }
    catch (error) { $("modelAction").textContent = errorMessage(error); }
  };
  $("modelFile").onchange = () => {
    const file = $("modelFile").files[0];
    $("modelFile").value = "";
    if (file) setupModel(fileKind, file);
  };
  $("model").onclick = () => device?.importModel();
  window.slateModelResult = message => {
    $("modelInfo").textContent = message;
    $("model").disabled = false;
  };
  $("installApp").onclick = async () => {
    const button = $("installApp");
    const offline = globalThis.LowStimOffline;
    if (!offline) { $("offlineInfo").textContent = "Offline installation is unavailable here."; return; }
    button.disabled = true;
    $("offlineInfo").textContent = "Keeping the slate on this device…";
    try {
      await offline.prepare();
      const prompted = await offline.install();
      $("offlineInfo").textContent = prompted ? "Offline files are ready." : "Offline files are ready. You can reopen this address offline or use your browser’s Install or Add to Home Screen command.";
    } catch (error) { $("offlineInfo").textContent = errorMessage(error); }
    finally { button.disabled = false; }
  };
  function select(tab) {
    const version = ++revision;
    for (const item of dialog.querySelectorAll("[data-tab]")) {
      const active = item.dataset.tab === tab;
      item.setAttribute("aria-pressed", active);
      $("panel-" + item.dataset.tab).hidden = !active;
    }
    $("refine").hidden = $("drawMore").hidden = !current();
    const page = current()?.recipe;
    $("spatialTools").hidden = !LowStimStudio.isScene(page);
    const actor = page?.nodes?.find(p => p.id === page.actor);
    const fitting=page?.mechanic==="assemble"&&actor?.shape.contours&&!current()?.complete;
    $("turn").hidden=$("front").hidden=Boolean(fitting||page?.camera==="overhead");
    $("surfaceInk").hidden=Boolean(fitting);
    $("trail").hidden = !page?.space || page.level==="low" || actor?.body.type==="dynamic" || (!actor?.controls.includes("steer") && !actor?.controls.includes("drag"));
    $("trace").hidden = !page?.nodes?.find(p => p.id === page.actor)?.shape.contours;
    $("undo").hidden = !canUndo();
    $("redo").hidden = !canRedo();
    $("resumeDraft").hidden = true;
    if (tab === "slate" && !current()) accounts?.getDraft?.().then(item => {
      if (version !== revision || !item || !valid(item.recipe)) return;
      $("resumeDraft").hidden = false;
      $("resumeDraft").onclick = () => { dialog.close(); onResume(item); };
    }).catch(() => {});
    if (tab === "library") libraryPanel(version);
    if (tab === "account") accountPanel(version);
    if (tab === "offline") offlinePanel();
  }
  for (const button of dialog.querySelectorAll("[data-tab]")) button.onclick = () => select(button.dataset.tab);
  $("close").onclick = () => dialog.close();
  $("new").onclick = () => { dialog.close(); onNew(); };
  $("refine").onclick = () => { dialog.close(); onRefine(); };
  $("turn").onclick = () => { dialog.close(); onTurn(false); };
  $("front").onclick = () => { dialog.close(); onTurn(true); };
  $("surfaceInk").onclick = () => { dialog.close(); onSketch("surface"); };
  $("trail").onclick = () => { dialog.close(); onSketch("trail"); };
  $("trace").onclick = () => { dialog.close(); onSketch("trace"); };
  $("drawMore").onclick = () => { dialog.close(); onSketch("draw"); };
  $("writeInk").onclick = () => { dialog.close(); onSketch("handwriting"); };
  $("undo").onclick = () => { dialog.close(); onUndo(); };
  $("redo").onclick = () => { dialog.close(); onRedo(); };
  dialog.addEventListener("close", () => {
    revision++;
    $("password").value = "";
    $("accountNotice").textContent = "";
    onClose();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  return {
    open(tab = "slate") {
      select(tab);
      if (!dialog.open) dialog.showModal();
    },
    get level() { return level; },
    get sound() { return $("soundEnabled").checked; },
    get openNow() { return dialog.open; }
  };
}
