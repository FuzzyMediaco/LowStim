"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs"), fsp=require("node:fs/promises"), os=require("node:os"), path=require("node:path");
const {X509Certificate,createHash}=require("node:crypto"), https=require("node:https"),{execFileSync}=require("node:child_process"),{DatabaseSync}=require("node:sqlite"),{chromium}=require("playwright");
const {letters,rocket}=require("./fixtures/examples.cjs");
const root=path.resolve(__dirname,"../dist"), mime={".html":"text/html",".css":"text/css",".js":"application/javascript",".json":"application/json",".wasm":"application/wasm",".ttf":"font/ttf",".png":"image/png",".webmanifest":"application/manifest+json"};

async function setup() {
  const {default:worker}=await import("../cloud/worker.mjs");
  const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),"lowstim-browser-test-"));
  const key=path.join(tmp,"tls.key"),cert=path.join(tmp,"tls.pem");
  execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-keyout",key,"-out",cert,"-days","1","-nodes","-subj","/CN=studio.test","-addext","subjectAltName=DNS:studio.test"],{stdio:"ignore"});
  const pin=createHash("sha256").update(new X509Certificate(fs.readFileSync(cert)).publicKey.export({format:"der",type:"spki"})).digest("base64");
  const db=new DatabaseSync(":memory:");
  db.exec(fs.readFileSync(path.join(__dirname,"../cloud/schema.sql"),"utf8"));
  const DB={prepare(sql){const stmt=db.prepare(sql);let args=[];return {
    bind(...v){args=v;return this},first(){return stmt.get(...args)},all(){return {results:stmt.all(...args)}},run(){return {meta:stmt.run(...args)}}
  }},batch(batch){return batch.map(item=>item.run())}};
  const requests=[];
  const server=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},async(req,res)=>{
    try {
      const target=new URL(req.url,"https://"+req.headers.host);
      if(target.pathname.startsWith("/api/")){
        const chunks=[];
        for await(const chunk of req)chunks.push(chunk);
        const body=chunks.length?Buffer.concat(chunks):undefined;
        requests.push({path:target.pathname,body:body?JSON.parse(body):null});
        const response=await worker.fetch(new Request(target,{method:req.method,body,headers:req.headers}),{DB},{waitUntil(){}});
        res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
      }
      if(target.pathname==="/gallery.html"){
        res.writeHead(302,{Location:"/gallery"});res.end();return;
      }
      const relative=target.pathname==="/"?"index.html":target.pathname==="/gallery"?"gallery.html":target.pathname.slice(1);
      const file=path.join(root,relative);
      const bytes=await fsp.readFile(file);
      res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream","Content-Length":bytes.length,
        "Cross-Origin-Opener-Policy":"same-origin","Cross-Origin-Embedder-Policy":"require-corp"});res.end(bytes);
    } catch {res.writeHead(404);res.end("Missing offline fixture");}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  return {url:"https://studio.test:"+server.address().port,pin,requests,stop:async()=>{await new Promise(resolve=>server.close(resolve));db.close();await fsp.rm(tmp,{force:true,recursive:true})}};
}

async function draw(page,strokes,dx,dy) {
  for(const stroke of strokes){
    await page.mouse.move(stroke[0][0]+dx,stroke[0][1]+dy);await page.mouse.down();
    for(const [x,y] of stroke.slice(1))await page.mouse.move(x+dx,y+dy,{steps:2});
    await page.mouse.up();
  }
}
async function idea(page,text) {
  if(!await page.locator("#idea").isVisible())await page.locator("#surface").press("x");
  await page.locator("#idea").fill(text);
  await page.locator("#idea").press("Enter");
  await page.locator("#save").waitFor({state:"visible"});
}
const find=(page,address)=>page.locator(address);
async function getSaved(page) {return page.evaluate(()=>LowStimAccount.list())}
async function save(page) {await page.locator("#save").click();await page.waitForFunction(()=>document.querySelector("#save").disabled&&document.querySelector("#save").title==="Creation saved")}
function report(name){console.log("PASS",name)}

(async()=>{
  const fixture=await setup();
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:["--no-sandbox","--no-proxy-server","--host-resolver-rules=MAP studio.test 127.0.0.1","--ignore-certificate-errors-spki-list="+fixture.pin]});
  try {
    const open=async()=> {
      const context=await browser.newContext({viewport:{width:412,height:820},ignoreHTTPSErrors:true,acceptDownloads:true});
      const page=await context.newPage();
      const errors=[];page.on("pageerror",error=>errors.push(error.message));
      await page.goto(fixture.url);
      return {page,context,errors};
    };
    const {page,context,errors}=await open(), origin=fixture.url;
    assert.equal(await find(page,"button:visible").count(),0);
    await page.mouse.dblclick(174,311);
    assert.equal(await find(page,"#mic").isVisible(),true);
    assert.ok(Math.abs((await find(page,"#popover").boundingBox()).x+69-174)<75);
    await find(page,"#menu").click();await find(page,"#writeInk").click();
    await draw(page,letters,45,250);
    await page.waitForFunction(()=>document.querySelector("#idea").value==="FISH");
    await page.locator("#idea").press("Enter");await save(page);
    let rows=await getSaved(page);
    assert.equal(rows[0].recipe.mechanic,"swim");
    report("blank paper, gestures, handwriting, local save");

    await find(page,"#more").click();await find(page,"#new").click();
    await draw(page,rocket,73,251);
    await find(page,"#save").waitFor();
    const drafts=await page.evaluate(()=>LowStimAccount.drafts());
    assert.equal(drafts[0].recipe.subject,"rocket");
    assert.equal(drafts[0].recipe.nodes[0].shape.detail,3);
    const base=drafts[0];
    await page.reload();
    assert.equal(await find(page,"button:visible").count(),0);
    await find(page,"#surface").press("Enter");await find(page,"#menu").click();await find(page,"#resumeDraft").click();
    await save(page);
    await find(page,"#more").click();await find(page,"#refine").click();await find(page,"#keyboard").click();
    await idea(page,"give it wings");
    const revision=await page.evaluate(()=>LowStimAccount.getDraft());
    assert.equal(revision.id,base.id);
    assert.equal(revision.recipe.nodes.filter(n=>n.shape.kind==="wing").length,2);
    await find(page,"#surface").press("Control+z");await find(page,"#surface").press("Control+Shift+z");
    await save(page);
    rows=await getSaved(page);
    assert.equal(rows[0].id,base.id);
    const storage=await page.evaluate(async record=>({history:await LowStimAccount.history(record),portable:LowStimAccount.portable(record)}),rows[0]);
    assert.ok(storage.history.length>=2);
    const imported=await page.evaluate(async exported=>LowStimAccount.importProject(new Blob([JSON.stringify(exported)])),storage.portable);
    assert.deepEqual(imported.record.recipe,rows[0].recipe);
    await page.evaluate(record=>LowStimAccount.erase(record),imported.record);
    assert.ok((await getSaved(page)).every(row=>row.id!==imported.record.id));
    report("sketch geometry, draft recovery, continuous editing, history, export/import and delete");

    await page.evaluate(()=>LowStimOffline.prepare());
    await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    await context.setOffline(true);await page.reload();
    await idea(page,"a physics playground with a ball and ramps");
    await save(page);
    assert.equal((await getSaved(page))[0].recipe.mechanic,"sandbox");
    for(const route of ["/gallery.html","/gallery"]){
      await page.goto(origin+route);
      await find(page,'[data-id="clockwork"]').waitFor();
    }
    await context.setOffline(false);
    report("offline reload, generation, durable guest save, and cached gallery through both URLs");

    const creator=await open(), mirror=await open();
    const auth={name:"TwoStudioDevices",password:"synthetic-offline-test-passphrase"};
    await creator.page.evaluate(auth=>LowStimAccount.register(auth.name,auth.password),auth);
    await mirror.page.evaluate(auth=>LowStimAccount.login(auth.name,auth.password),auth);
    await idea(creator.page,"steer a boat around islands then collect stars");await save(creator.page);
    const online=(await getSaved(creator.page))[0], second=(await getSaved(mirror.page))[0];
    assert.equal(second.id,online.id);assert.equal(second.revision,1);
    const changed=(row,title)=>({...row,title});
    await mirror.context.setOffline(true);
    await mirror.page.evaluate(row=>LowStimAccount.save(row),changed(second,"Edited offline"));
    const server=await creator.page.evaluate(row=>LowStimAccount.save(row),changed(online,"Newer online version"));
    assert.equal(server.record.revision,2);
    await mirror.context.setOffline(false);
    const after=await getSaved(mirror.page);
    assert.ok(after.some(row=>row.id===online.id&&row.title==="Newer online version"));
    assert.ok(after.some(row=>row.id!==online.id&&row.title.includes("Conflict copy")));
    assert.ok(fixture.requests.filter(request=>request.path==="/api/projects"&&request.body)
      .every(request=>Object.keys(request.body).every(key=>["id","owner","base","mutation","title","recipe","deleted"].includes(key))));
    report("two signed-in devices, offline conflict copy, original head, no raw input in sync");

    await page.goto(origin+"/gallery.html"); await find(page,'[data-id="clockwork"]').click();
    assert.equal(await find(page,"#title").innerText(),"Clockwork");
    const canvas=await find(page,"#stage").boundingBox();
    const machine=await page.evaluate(async()=>{const r=(await (await fetch("examples.json")).json()).find(e=>e.id==="clockwork");return r.scene.nodes.find(node=>node.id==="actor")});
    await page.mouse.click(canvas.x+machine.x/320*canvas.width,canvas.y+machine.y/192*canvas.height);
    await page.waitForFunction(()=>document.querySelector("#playHint").textContent.includes("stop"));
    const download=page.waitForEvent("download");await find(page,"#export").click();
    assert.equal((await download).suggestedFilename(),"clockwork.lowstim");
    assert.deepEqual([...errors,...creator.errors,...mirror.errors],[]);
    report("interactive gallery, moving machine, valid portable download");
  } finally {await browser.close();await fixture.stop();}
})().catch(error=>{console.error(error);process.exitCode=1;});
