"use strict";
(() => {
  const base = new URL(".", document.currentScript.src);
  const local = path => new URL(path, base).href;
  const cacheName = "lowstim-verified-weights-v1";
  const installs = new Map();
  let catalogPromise, qwenPromise, whisperPromise, mic, voiceJob, vaultPromise;
  let active = "planner", planning = false, plannerGeneration = 0;
  try { const saved=localStorage.getItem("lowstim.model.profile"); if (saved==="extended"||saved==="built-in") active=saved; } catch {}
  const supported = () => isSecureContext && !!globalThis.WebAssembly && !!globalThis.caches && !!globalThis.Worker;

  function catalog() {
    if (!catalogPromise) catalogPromise = fetch(local("model-assets.json")).then(response => {
      if (!response.ok) throw new Error("The model download list could not be opened.");
      return response.json();
    }).catch(error => { catalogPromise = null; throw error; });
    return catalogPromise;
  }
  async function modelInfo(kind) {
    const manifest = await catalog();
    const info = manifest.weights[kind] || manifest.alternates?.[kind];
    if (!info) throw new Error("Unknown local model.");
    return info;
  }
  function vault() {
    vaultPromise ??= caches.open(cacheName).then(cache=>LowStimModelTransfer.storeModels({
      cache,base,hash:async()=>{
        await import(local("model-runtime/sha256.js"));
        return globalThis.hashwasm.createSHA256();
      }
    })).catch(error => {vaultPromise = null; throw error;});
    return vaultPromise;
  }
  const probe = () => ({
    memory: Number(navigator.deviceMemory) || null,
    threads: crossOriginIsolated ? Math.max(1,Math.min(4,navigator.hardwareConcurrency||1)) : 1
  });
  async function status() {
    const device = probe();
    if (!supported()) return {supported:false,planner:false,compact:false,speech:false,extended:false,active,device};
    const [manifest,store] = await Promise.all([catalog(),vault()]);
    const [compact,speech,extended] = await Promise.all([
      store.ready(manifest.weights.planner),store.ready(manifest.weights.speech),store.ready(manifest.alternates.extended)
    ]);
    return {supported:true,planner:active==="extended"?extended:active==="planner"?compact:false,compact,speech,extended,active,device};
  }
  function modelLock(info, action) {
    return navigator.locks ? navigator.locks.request("lowstim-model-" + info.sha256,action) : action();
  }
  function provision(kind,file,progress=()=>{}) {
    if (installs.has(kind)) return installs.get(kind).result;
    const controller = new AbortController();
    const result = (async()=>{
      if(!supported())throw new Error("Local models need HTTPS or localhost and a browser with WebAssembly and local storage.");
      const [info,store]=await Promise.all([modelInfo(kind),vault()]);
      await navigator.storage?.persist?.().catch(()=>{});
      return modelLock(info,()=>store.transfer(info,{file,signal:controller.signal,progress}));
    })().finally(()=>installs.delete(kind));
    installs.set(kind,{controller,result});
    return result;
  }
  async function modelBlob(kind) {
    const [store,info] = await Promise.all([vault(),modelInfo(kind)]);
    return store.blob(info);
  }
  async function unload(kind="planner") {
    if (kind === "speech") {
      const old = whisperPromise;
      whisperPromise = null;
      const engine = await old?.catch(()=>null);
      await engine?.release?.();
      return;
    }
    plannerGeneration++;
    const old = qwenPromise;
    qwenPromise = null;
    const engine = await old?.catch(()=>null);
    await engine?.exit?.().catch(()=>{});
  }
  async function select(kind) {
    if(!["planner","extended","built-in"].includes(kind))throw new Error("Unknown planning model.");
    if(kind!=="built-in") {
      const [info,store]=await Promise.all([modelInfo(kind),vault()]);
      if(!await store.ready(info))throw new Error("Install this model first.");
    }
    if(active===kind)return;
    if(planning)throw new Error("Wait for this creation to finish or cancel it first.");
    await unload();
    active=kind;
    try { localStorage.setItem("lowstim.model.profile",kind); } catch {}
  }
  async function remove(kind) {
    if (planning && kind === active || kind === "speech" && (mic || voiceJob)) throw new Error("Finish using this model before removing it.");
    const job=installs.get(kind);
    job?.controller.abort();
    await job?.result.catch(()=>{});
    const [info,store]=await Promise.all([modelInfo(kind),vault()]);
    if(kind===active){await unload();active="planner";try{localStorage.removeItem("lowstim.model.profile");}catch{}}
    if(kind==="speech") await unload("speech");
    return modelLock(info,()=>store.remove(info));
  }
  async function downloadedBytes(kind) {
    const [info,store]=await Promise.all([modelInfo(kind),vault()]);
    return store.progress(info);
  }

  async function loadQwen(profile) {
    const [{ Wllama }, model] = await Promise.all([import(local("model-runtime/wllama/index.js")), modelBlob(profile)]);
    const engine = new Wllama({ default: local("model-runtime/wllama/wllama.wasm") }, { suppressNativeLog: true });
    engine.setCompat(null); // Keep all executables local, including on older browsers.
    try {
      const options = { n_ctx: 2048, n_batch: 128, n_threads: probe().threads, n_gpu_layers: 0 };
      const { adapter } = await catalog();
      if (adapter && profile === "planner") {
        const response = await fetch(local(adapter.path));
        if (!response.ok) throw new Error("The LowStim scene adapter could not be loaded.");
        const bytes = await response.arrayBuffer();
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
        if (hex !== adapter.sha256) throw new Error("The LowStim scene adapter failed verification.");
        options.lora_adapters = [{ blob: new Blob([bytes]), scale: 1 }];
      }
      await engine.loadModel([model], options);
      return engine;
    } catch (error) {
      await engine.exit().catch(() => {});
      throw error;
    }
  }

  async function plan(prompt, grammar, signal) {
    if (planning) throw new Error("The local planner is already making a scene.");
    const profile = active, id = plannerGeneration;
    const timeout = AbortSignal.timeout(profile==="extended"?180000:90000);
    const stop = signal ? AbortSignal.any([signal,timeout]) : timeout;
    planning = true;
    try {
      stop.throwIfAborted();
      qwenPromise ??= loadQwen(profile).catch(error => { if(id===plannerGeneration)qwenPromise=null; throw error; });
      const result = await Promise.race([
        qwenPromise.then(engine=>{
          stop.throwIfAborted();
          return engine.createCompletion({prompt,grammar,max_tokens:185,temperature:.55,abortSignal:stop});
        }),
        new Promise((_,reject)=>{stop.onabort=()=>reject(stop.reason)})
      ]);
      return result.choices[0].text;
    } catch (error) {
      if(stop.aborted) void unload();
      throw error;
    } finally {
      stop.onabort=null;
      planning=false;
    }
  }

  async function loadWhisper() {
    const [api, blob] = await Promise.all([import(local("model-runtime/whisper/index.js")), modelBlob("speech")]);
    if (!whisperConfigured) { api.configureWasm({ threads: false }); whisperConfigured = true; }
    const url = URL.createObjectURL(blob);
    try { return await api.initWhisper({ filePath: url, useGpu: false, cacheModel: false }); }
    finally { URL.revokeObjectURL(url); }
  }

  let whisperConfigured = false;
  async function transcribe(pcm) {
    if (!(pcm instanceof Float32Array) || pcm.length > 16000 * 30) throw new Error("Use a recording shorter than 30 seconds.");
    if (!whisperPromise) whisperPromise = loadWhisper().catch(error => { whisperPromise = null; throw error; });
    const engine = await whisperPromise;
    const output = await engine.transcribeData(pcm, { language: "en", maxThreads: 1, temperature: 0, bestOf: 1 }).promise;
    return output.result.trim().replace(/^\s*(?:\[.*?\]|\(.*?\))\s*$/s, "");
  }

  // Average across source frames, then return mono 16 kHz float PCM to Whisper.
  function pcm16k(parts, total, rate) {
    const raw = new Float32Array(total);
    let at = 0;
    for (const part of parts) { raw.set(part, at); at += part.length; }
    const samples = new Float32Array(Math.min(16000 * 30, Math.floor(total * 16000 / rate)));
    for (let i = 0; i < samples.length; i++) {
      const a = Math.floor(i * rate / 16000), b = Math.min(total, Math.max(a + 1, Math.floor((i + 1) * rate / 16000)));
      let sum = 0;
      for (let j = a; j < b; j++) sum += raw[j];
      samples[i] = sum / (b - a);
    }
    return samples;
  }

  async function release(m) {
    clearTimeout(m.timer);
    m.stream?.getTracks().forEach(track => track.stop());
    m.source?.disconnect();
    m.node?.disconnect();
    if (m.context && m.context.state !== "closed") await m.context.close().catch(() => {});
  }

  async function cancelVoice() {
    if (voiceJob) voiceJob.cancelled=true;
    const m=mic;
    mic=null;
    if(m)await release(m);
  }
  async function stopVoice() {
    if (!mic) return;
    const m = mic;
    mic = null;
    voiceJob = m;
    await release(m);
    try {
      if (!m.total) { if(!m.cancelled)m.done("", "The recording was empty."); return; }
      const transcript = await transcribe(pcm16k(m.parts, m.total, m.context.sampleRate));
      if(!m.cancelled)m.done(transcript, "");
    } catch (error) {
      if(!m.cancelled)m.done("", error.message || "Whisper could not transcribe the recording.");
    } finally {
      if(voiceJob===m)voiceJob=null;
    }
  }

  async function listen(done) {
    if (mic || voiceJob) throw new Error("The previous recording is still finishing.");
    if (!(await status()).speech) throw new Error("Install Whisper in the slate menu first.");
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone access needs HTTPS or localhost.");
    const m = { done, parts: [], total: 0 };
    mic = m;
    try {
      m.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false });
      if (mic !== m) { await release(m); return; }
      m.context = new AudioContext();
      await m.context.audioWorklet.addModule(local("mic-worklet.js"));
      if (mic !== m) { await release(m); return; }
      await m.context.resume();
      if (mic !== m) { await release(m); return; }
      m.source = m.context.createMediaStreamSource(m.stream);
      m.node = new AudioWorkletNode(m.context, "slate-microphone", { numberOfOutputs: 0 });
      m.node.port.onmessage = event => {
        if (mic !== m) return;
        const part = event.data, limit = 30 * m.context.sampleRate;
        if (m.total + part.length <= limit) { m.total += part.length; m.parts.push(part); }
        else stopVoice();
      };
      m.source.connect(m.node);
      m.timer = setTimeout(stopVoice, 20000);
    } catch (error) {
      if (mic === m) mic = null;
      await release(m);
      throw error;
    }
  }

  globalThis.LowStimModels = {
    status, plan, listen, stopVoice, cancelVoice, transcribe, select, remove, downloadedBytes, modelInfo,
    profile:()=>active, unload,
    install:(kind,progress)=>provision(kind,null,progress),
    importFile:(kind,file,progress)=>provision(kind,file,progress),
    cancelInstall:kind=>installs.get(kind)?.controller.abort(new Error("Download paused. Resume to continue where it stopped."))
  };
})();
