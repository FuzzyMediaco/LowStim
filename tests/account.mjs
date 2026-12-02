import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../cloud/worker.mjs";

function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../cloud/schema.sql",import.meta.url),"utf8"));
  const DB = {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        first() { return stmt.get(...args); },
        all() { return {results: stmt.all(...args)}; },
        run() { return {meta: stmt.run(...args)}; }
      };
    },
    batch(statements) { return statements.map(q => q.run()); }
  };
  const origin = "https://lowstim.example";
  const api = (path, {data, cookie, wrongOrigin} = {}) => worker.fetch(new Request(origin+"/api/"+path,{
    method: data ? "POST" : "GET", headers: {Origin:wrongOrigin || origin,"Content-Type":"application/json", Cookie:cookie || ""},
    body: data && JSON.stringify(data)
  }),{DB});
  return {api,sqlite};
}

test("registration, session, tenant isolation and idempotent cloud saves",async () => {
  const {api} = fixture();
  const creds = {name:"Quiet_Artist",password:"a-long-secret-phrase"};
  const reg = await api("register",{data:creds});
  assert.equal(reg.status,200);
  const a = reg.headers.get("Set-Cookie").split(";")[0], user = (await reg.json()).user;
  const b = (await api("register",{data:{...creds,name:"SecondUser"}})).headers.get("Set-Cookie").split(";")[0];
  assert.equal((await api("register",{data:creds})).status,409);
  assert.equal((await api("login",{data:{...creds,password:"wrong-password"}})).status,401);
  assert.equal((await api("login",{data:creds})).status,200);
  assert.equal((await api("status",{cookie:a})).status,200);
  assert.equal((await api("creations")).status,401);
  const record = {id:"scene-1",owner:user.id,title:"Moonrise",recipe:{subject:"rocket",seed:123}};
  for (let i=0;i<2;i++) assert.equal((await api("creations",{data:record,cookie:a})).status,200);
  assert.equal((await (await api("creations",{cookie:a})).json()).creations.length,1);
  assert.equal((await (await api("creations",{cookie:b})).json()).creations.length,0);
  assert.equal((await api("creations",{data:record,cookie:b})).status,409);
  assert.equal((await api("creations",{data:record,cookie:a,wrongOrigin:"https://elsewhere.example"})).status,403);
  assert.equal((await api("creations",{data:{...record,recipe:"a".repeat(50000)},cookie:a})).status,413);
  await api("logout",{cookie:a,data:{}});
  assert.deepEqual(await (await api("status",{cookie:a})).json(),{user:null});
});

test("project revisions preserve legacy history, handle concurrent edits and reject cross-account writes",async()=>{
  const {api,sqlite}=fixture();
  const password="a-long-test-passphrase";
  const first=await api("register",{data:{name:"FirstProjectMaker",password}});
  const owner=(await first.json()).user.id, cookie=first.headers.get("Set-Cookie").split(";")[0];
  const second=await api("register",{data:{name:"SecondProjectMaker",password}});
  const other=second.headers.get("Set-Cookie").split(";")[0];
  const recipe={subject:"boat",activity:"animation",motion:"glide",prop:"none",setting:"ocean"};
  const record={id:"old-project",title:"Original",recipe,owner};
  assert.equal((await api("creations",{cookie,data:record})).status,200);
  const route="projects?owner="+owner;
  const base=(await (await api(route,{cookie})).json()).projects[0];
  assert.equal(base.revision,1);

  const writes=await Promise.all(["North","South"].map(title=>api("projects",{cookie,data:{...record,title,base:1,mutation:"edit-"+title}})));
  assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
  const stored=(await (await api(route,{cookie})).json()).projects[0];
  assert.equal(stored.revision,2);
  const repeat=await api("projects",{cookie,data:{...record,title:stored.title,base:1,mutation:stored.mutation}});
  assert.equal((await repeat.json()).project.revision,2);
  assert.equal((await api(route,{cookie:other})).status,409);
  assert.equal((await api("projects",{cookie:other,data:{...record,base:2,mutation:"masked"}})).status,409);
  assert.equal((await api("projects",{cookie,data:{...record,base:2,mutation:"invalid",recipe:{...recipe,version:3,script:"not a scene"}}})).status,400);
  assert.equal((await api("creations",{cookie,data:{...record,title:"Stale legacy overwrite"}})).status,409);

  const removed=await api("projects",{cookie,data:{id:record.id,owner,base:2,mutation:"removal",deleted:true}});
  assert.equal((await removed.json()).project.deleted,true);
  assert.deepEqual((await (await api("creations",{cookie})).json()).creations,[]);
  const history=(await (await api(route+"&id="+record.id,{cookie})).json()).history;
  assert.deepEqual(history.map(r=>r.revision),[3,2,1]);
  assert.equal(history[2].title,"Original");
  const restore=await api("projects",{cookie,data:{...record,base:3,mutation:"restore"}});
  assert.equal((await restore.json()).project.revision,4);
  assert.equal(sqlite.prepare("SELECT title FROM creations WHERE id=?").get(record.id).title,"Original");
});
