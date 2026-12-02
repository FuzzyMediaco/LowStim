"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const {createHash}=require("node:crypto");
const sandbox=vm.createContext({URL,Response,fetch,Blob,AbortController,Uint8Array});
vm.runInContext(fs.readFileSync("dist/model-transfer.js","utf8"),sandbox);
const body = new Uint8Array(Array.from({length:23},(_,i)=>i+1));
const info={name:"sample",url:"https://huggingface.co/project/resolve/test/sample.gguf",bytes:body.byteLength,
  sha256:createHash("sha256").update(body).digest("hex")};
const request=()=>new AbortController().signal;

function fixture(fetcher){
  const values=new Map();
  const cache={
    async match(key){return values.get(key)?.clone()},
    async put(key,part){values.set(key,new Response(await part.arrayBuffer(),{headers:part.headers}))},
    async delete(key){return values.delete(key)}
  };
  const hash=async()=>createHash("sha256");
  return sandbox.LowStimModelTransfer.storeModels({cache,base:new URL("https://lowstim.test"),hash,fetcher,sizing:6});
}
test("only complete pieces survive interruption, then a Range resumes and verifies the whole file",async()=>{
  const spans=[];
  const store=fixture(async (_url,opts)=>{
    spans.push(opts.headers.Range);
    return opts.headers.Range?
      new Response(body.slice(12),{status:206,headers:{"Content-Range":"bytes 12-22/23"}}):
      new Response(body.slice(0,15));
  });
  await assert.rejects(store.transfer(info,{signal:request()}),/Download paused/);
  assert.equal(await store.progress(info),12);
  assert.equal(await store.ready(info),false);
  await store.transfer(info,{signal:request()});
  assert.deepEqual(spans,[undefined,"bytes=12-"]);
  assert.equal(await store.ready(info),true);
  assert.deepEqual(new Uint8Array(await (await store.blob(info)).arrayBuffer()),body);
  await store.remove(info);
  assert.equal(await store.progress(info),0);
});
test("wrong checksum and invalid partial response cannot become active models",async()=>{
  const store=fixture(async()=>new Response(body));
  await assert.rejects(store.transfer({...info,sha256:"a".repeat(64)},{signal:request()}),/checksum/);
  assert.equal(await store.progress({...info,sha256:"a".repeat(64)}),0);
  let first=true;
  const malformed=fixture(async()=>first?(first=false,new Response(body.slice(0,7))):
    new Response(body.slice(5),{status:206,headers:{"Content-Range":"bytes 5-22/23"}}));
  await assert.rejects(malformed.transfer(info,{signal:request()}),/paused/);
  await assert.rejects(malformed.transfer(info,{signal:request()}),/range/);
  assert.equal(await malformed.ready(info),false);
  await malformed.transfer(info,{file:new Blob([body]),signal:request()});
  assert.equal(await malformed.ready(info),true);
});
test("user cancellation preserves verified-length chunks for an offline import retry",async()=>{
  const store=fixture(async()=>new Response(body));
  const controller=new AbortController();
  await assert.rejects(store.transfer(info,{signal:controller.signal,progress:fraction=>{if(fraction>=6/23)controller.abort()}}),/abort/i);
  assert.ok(await store.progress(info)>=6);
  assert.equal(await store.ready(info),false);
  await store.transfer(info,{file:new Blob([body]),signal:request()});
  assert.equal(await store.ready(info),true);
});
