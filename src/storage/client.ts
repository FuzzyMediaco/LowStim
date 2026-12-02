import {isCreation,isLegacy,isRecipe,readPortable} from "../engine/schema"
import type {Creation,Portable,Recipe} from "../engine/schema"

type User = {id:string; name:string}
type Local = Creation & {owner:string; savedAt:number; revision:number; localRevision:number; pending:boolean; deleted?:boolean; mutation?:string}
type Tombstone = {id:string; revision:number; savedAt:number; deleted:true; mutation?:string}
type Remote = Tombstone | (Creation & {revision:number;savedAt:number;deleted?:false;mutation?:string})
type Status = {user:User|null; offline:boolean; localOnly:boolean; canSync:boolean; sync:boolean}
type History = {record:Creation; owner:string; id:string}

const remembered = "lowstim.account.v1"
const guest = "guest"
const deviceHost = location.protocol==="lowstim:" || location.hostname==="slate.appassets.androidplatform.net"
const loopback = ["127.0.0.1","localhost","[::1]"].includes(location.hostname)
const standalone = matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & {standalone?:boolean}).standalone)
const canSync = !deviceHost&&!loopback
const sessionAccessible = !deviceHost
const failedWrite = "Device storage could not keep this creation. Check free space."
const id = () => crypto.randomUUID()
const data = <T>(key:string,fallback:T):T => {
  try {return JSON.parse(localStorage.getItem(key)??"null")??fallback} catch {return fallback}
}
function set(key:string,value:unknown) {try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
function removeSetting(key:string) {try{localStorage.removeItem(key)}catch{}}
let user = data<User|null>(remembered,null)
let offline = !navigator.onLine
let database:Promise<IDBDatabase>|undefined
const queues = new Map<string,Promise<void>>()
const owner = () => user?.id??guest
const opted = () => canSync && Boolean(user) && data("lowstim.sync/"+owner(),!standalone)
const snapshot = ():Status => ({user,offline,canSync,sync:opted(),localOnly:!opted()})

function open() {
  database ??= new Promise<IDBDatabase>((resolve,reject)=>{
    const request = indexedDB.open("lowstim-creations")
    request.onupgradeneeded=()=>{
      const db=request.result
      if(!db.objectStoreNames.contains("scenes"))db.createObjectStore("scenes",{keyPath:["owner","id"]}).createIndex("owner","owner")
    }
    request.onblocked=()=>reject(new Error("Close other LowStim tabs to finish updating the local library."))
    request.onerror=()=>reject(new Error("Device storage is unavailable."))
    request.onsuccess=()=>{
      const db=request.result
      db.onversionchange=()=>{db.close();database=undefined}
      resolve(db)
    }
  }).catch(error=>{database=undefined;throw error})
  return database
}

async function transaction<T>(mode:IDBTransactionMode,action:(tx:IDBTransaction,done:(value:T)=>void)=>void):Promise<T> {
  const db=await open()
  return new Promise<T>((resolve,reject)=>{
    const tx=db.transaction("scenes",mode)
    let output:T
    tx.oncomplete=()=>resolve(output)
    tx.onabort=tx.onerror=()=>reject(new Error(failedWrite))
    try{action(tx,value=>{output=value})}catch(error){tx.abort();reject(error)}
  })
}
const all = <T>(value:string) => transaction<T[]>("readonly",(tx,done)=>{
  const query=tx.objectStore("scenes").index("owner").getAll(value)
  query.onsuccess=()=>done(query.result)
})

class AccountError extends Error {
  constructor(message:string,readonly status:number,readonly body:Record<string,unknown>) {super(message)}
}
async function request<T>(path:string,body?:object):Promise<T> {
  let response:Response
  try {
    response=await fetch("/api/"+path,{method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:undefined,
      body:body?JSON.stringify(body):undefined,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(10000)})
  } catch {
    offline=true
    throw new Error("Connect to the internet to reach your account.")
  }
  if(!response.headers.get("Content-Type")?.includes("application/json")){
    offline=true
    throw new Error("The account service is unavailable here.")
  }
  const answer=await response.json() as Record<string,unknown>
  offline=response.status>=500
  if(!response.ok)throw new AccountError(typeof answer.error==="string"?answer.error:"The account service is unavailable.",response.status,answer)
  return answer as T
}
function remember(next:User|null) {
  user=next
  if(next)set(remembered,next)
  else removeSetting(remembered)
}
export async function status() {
  if(!sessionAccessible||!navigator.onLine){offline=true;return snapshot()}
  try{
    if(data("lowstim.signout",false)) {
      await request("logout",{})
      removeSetting("lowstim.signout")
    }
    const reply=await request<{user:User|null}>("status")
    if (reply.user||canSync) remember(reply.user)
  }catch{}
  return snapshot()
}
async function authorize(mode:"login"|"register",name:string,password:string) {
  if(!sessionAccessible)throw new Error("Open the LowStim website or downloadable edition to sign in.")
  const result=await request<{user:User}>(mode,{name,password})
  removeSetting("lowstim.signout");remember(result.user)
  return snapshot()
}
export const login=(name:string,password:string)=>authorize("login",name,password)
export const register=(name:string,password:string)=>authorize("register",name,password)
export async function logout() {
  const previous=user
  remember(null);set("lowstim.signout",true)
  try{if(previous&&navigator.onLine){await request("logout",{});removeSetting("lowstim.signout")}}catch{}
  return snapshot()
}

export async function syncEnabled(enabled:boolean) {
  if(!canSync||!user)throw new Error("Sign in on the hosted or installed slate to sync your library.")
  set("lowstim.sync/"+owner(),enabled)
  if(enabled&&navigator.onLine)await flush(owner()).catch(()=>{})
  return snapshot()
}

async function migrate() {
  if(data("lowstim.migrated.v2",null))return
  const original=data<unknown>("doodle-forge-slate-scenes-v2",[])
  if(Array.isArray(original))await transaction<undefined>("readwrite",tx=>{
    const storage=tx.objectStore("scenes")
    original.forEach((recipe,i)=>{
      if(!isLegacy(recipe))return
      const key=[guest,"original-"+i], query=storage.get(key)
      query.onsuccess=()=>{
        if(!query.result)storage.put({owner:guest,id:key[1],title:recipe.subject+" · "+recipe.setting,recipe,savedAt:1-i,revision:0,localRevision:1,pending:false})
      }
    })
  })
  set("lowstim.migrated.v2",true)
}
const normalize = (row:Local):Local => ({...row,revision:row.revision??0,localRevision:row.localRevision??1})

const draftsOwner=(home:string)=>"drafts/"+home
const historyOwner=(home:string,project:string)=>"history/"+home+"/"+project
const revisionId=(version:number)=>String(version).padStart(12,"0")

function saveHistory(tx:IDBTransaction, item:Local) {
  if(!isCreation(item)||item.deleted)return
  const entries=tx.objectStore("scenes"), bucket=historyOwner(item.owner,item.id)
  entries.put({record:{id:item.id,title:item.title,recipe:item.recipe,savedAt:item.savedAt,revision:item.revision},
    id:revisionId(item.localRevision),owner:bucket} satisfies History)
  if(item.localRevision>32)entries.delete(IDBKeyRange.bound([bucket,revisionId(0)],[bucket,revisionId(item.localRevision-32)]))
}
async function write(item:Creation & {localRevision?:number}, deleted=false) {
  if(!isCreation(item))throw new Error("This project could not be read.")
  const home=owner(), canPush=canSync && home!==guest
  return transaction<{row:Local; conflict:boolean}>("readwrite",(tx,done)=>{
    const entries=tx.objectStore("scenes"), query=entries.get([home,item.id])
    query.onsuccess=()=>{
      const current:Local|undefined=query.result?normalize(query.result):undefined
      const previous=item.localRevision
      const changed=current && (current.title!==item.title||JSON.stringify(current.recipe)!==JSON.stringify(item.recipe))
      const conflict=Boolean(changed&&current&&previous!==undefined&&current.localRevision!==previous)
      if(conflict&&deleted){done({row:current!,conflict});return}
      if(current&&!conflict)saveHistory(tx,current)
      const row:Local={
        id:conflict?id():item.id,title:conflict?(item.title.slice(0,140)+" · Device copy"):item.title,
        recipe:item.recipe, owner:home,savedAt:Date.now(),
        revision:conflict?0:item.revision??current?.revision??0,
        localRevision:conflict?1:(current?.localRevision??0)+1,
        pending:canPush, deleted, mutation:canPush?id():undefined
      }
      entries.put(row);saveHistory(tx,row)
      entries.delete([draftsOwner(home),item.id])
      done({row,conflict})
    }
  })
}
function publicRemote(remote:Remote) {
  return {...remote,mutation:undefined}
}
function isRemote(value:unknown):value is Remote {
  if(!value||typeof value!=="object")return false
  const row=value as Remote
  return /^[a-zA-Z0-9_-]{1,80}$/.test(row.id)&&Number.isSafeInteger(row.revision)&&row.revision>0&&Number.isSafeInteger(row.savedAt)&&
    (row.deleted===true||isCreation(row))
}
async function settle(current:Local,remote:Remote|undefined,conflict:boolean):Promise<Local> {
  return transaction<Local>("readwrite",(tx,done)=>{
    const entries=tx.objectStore("scenes"), query=entries.get([current.owner,current.id])
    query.onsuccess=()=>{
      const live:Local|undefined=query.result?normalize(query.result):undefined
      if(!live){done(current);return}
      if(live.mutation!==current.mutation){
        if(!conflict&&remote&&remote.revision>live.revision){
          const next={...live,revision:remote.revision}
          entries.put(next)
          done(next)
        }else done(live)
        return
      }
      if(conflict&&!live.deleted){
        const copy:Local={...live,id:id(),title:live.title.slice(0,135)+" · Conflict copy",
          revision:0,localRevision:1,mutation:id(),savedAt:Date.now(),pending:opted()&&owner()===current.owner}
        entries.put(copy)
        saveHistory(tx,copy)
        if(remote) mergeRemote(entries,tx,live,remote,current.owner)
        else entries.delete([current.owner,current.id])
        done(copy)
      } else if(remote) {
        const next=mergeRemote(entries,tx,live,remote,current.owner)
        done(next)
      } else {
        entries.delete([current.owner,current.id])
        done({...live,pending:false})
      }
    }
  })
}

function mergeRemote(entries:IDBObjectStore,tx:IDBTransaction,local:Local|undefined,remote:Remote,home:string):Local {
  if(local)saveHistory(tx,local)
  const placeholder:Recipe = {subject:"boat",activity:"animation",setting:"ocean",motion:"glide",prop:"none"}
  const result:Local={...publicRemote(remote),title:remote.deleted?local?.title??"Removed creation":remote.title,
    recipe:remote.deleted?local?.recipe??placeholder:remote.recipe,owner:home,pending:false,
    localRevision:(local?.localRevision??0)+1}
  entries.put(result);saveHistory(tx,result)
  return result
}

async function upload(item:Local) {
  if(!ownerMatches(item.owner))return item
  if(!item.mutation) {
    const original = item
    const migrated = await transaction<Local>("readwrite",(tx,done)=>{
      const storage = tx.objectStore("scenes"), query = storage.get([original.owner,original.id])
      query.onsuccess = () => {
        if (!query.result) {done({...original,pending:false});return}
        const current = normalize(query.result)
        if(current.mutation || !current.pending) {done(current);return}
        const next = {...current,mutation:id()}
        storage.put(next);done(next)
      }
    })
    if(!migrated.pending)return migrated
    item=migrated
  }
  try {
    const result=await request<{project:Remote}>("projects",{id:item.id,owner:item.owner,base:item.revision,mutation:item.mutation,
      deleted:Boolean(item.deleted),...(item.deleted?{}:{title:item.title,recipe:item.recipe})})
    if(!isRemote(result.project))throw new Error("This save could not be confirmed.")
    return settle(item,result.project,false)
  } catch(error) {
    if(error instanceof AccountError && error.status===409 && Object.hasOwn(error.body,"project"))
      return settle(item,isRemote(error.body.project)?error.body.project:undefined,true)
    throw error
  }
}

const ownerMatches=(home:string)=>owner()===home&&opted()&&navigator.onLine

async function pull(home:string) {
  let after=""
  do {
    if(!ownerMatches(home))return
    const page=await request<{projects:unknown[];after:string|null}>("projects?owner="+encodeURIComponent(home)+(after?"&after="+encodeURIComponent(after):""))
    await transaction("readwrite",tx=>{
      const entries=tx.objectStore("scenes")
      for(const remote of page.projects.filter(isRemote)){
        const query=entries.get([home,remote.id])
        query.onsuccess=()=>{
          const local:Local|undefined=query.result?normalize(query.result):undefined
          if(!local||(!local.pending&&remote.revision>local.revision))mergeRemote(entries,tx,local,remote,home)
        }
      }
    })
    after=page.after??""
  } while(after)
}
async function flush(home:string) {
  if(!ownerMatches(home))return
  const pending=queues.get(home)
  if(pending)return pending
  const run=async()=>{
    await pull(home)
    for(const item of (await all<Local>(home)).filter(row=>row.pending)){
      if(!ownerMatches(home))break
      await upload(normalize(item))
    }
    // An edit in flight may have kept a conflict copy. It can finish on the next reconnect.
  }
  const work=Promise.resolve(navigator.locks?navigator.locks.request("lowstim-library-"+home,run):run()).finally(()=>queues.delete(home))
  queues.set(home,work)
  return work
}

export async function save(record:Creation & {localRevision?:number}) {
  const {row,conflict}=await write(record)
  if(row.pending&&ownerMatches(row.owner)) {
    try{
      const result=await upload(row)
      return {record:result,location:conflict||result.id!==row.id?"conflict":result.pending?"pending":"cloud"}
    }catch{}
  }
  return {record:row,location:conflict?"conflict":row.pending&&opted()?"pending":"device"}
}
export async function erase(record:Creation & {localRevision?:number}) {
  const {row,conflict}=await write(record,true)
  if(conflict)throw new Error("This project was edited in another tab. Reopen it before deleting.")
  if(row.pending&&ownerMatches(row.owner)) {
    try {
      const updated=await upload(row)
      if(!updated.deleted)throw new Error("The project changed on another device and was kept in the library.")
    } catch(error) {
      if(error instanceof Error&&error.message.includes("was kept"))throw error
    }
  }
  return row
}
export async function list() {
  const home=owner()
  if(home===guest)await migrate()
  if(ownerMatches(home))try{await flush(home)}catch{}
  const rows=await all<Local>(home)
  if(home!==owner())return []
  return rows.filter(row=>!row.deleted&&isCreation(row)).map(normalize).sort((a,b)=>b.savedAt-a.savedAt)
}

export async function history(record:Creation) {
  if(!isCreation(record))return []
  const home=owner()
  const local=(await all<History>(historyOwner(home,record.id))).map(entry=>entry.record).filter(isCreation)
  if(ownerMatches(home)) {
    try {
      const reply=await request<{history:Remote[]}>("projects?owner="+encodeURIComponent(home)+"&id="+encodeURIComponent(record.id))
      if(owner()!==home)return []
      local.push(...reply.history.filter(item=>!item.deleted).filter(isCreation))
    }catch{}
  }
  const unique=new Map<string,Creation>()
  for(const item of local){const key=item.title+"\n"+JSON.stringify(item.recipe);const previous=unique.get(key);if(!previous || (item.savedAt??0)>(previous.savedAt??0))unique.set(key,item)}
  return [...unique.values()].sort((a,b)=>(b.savedAt??0)-(a.savedAt??0))
}
export async function duplicate(record:Creation) {
  return save({id:id(),title:record.title.slice(0,142)+" · Copy",recipe:record.recipe})
}

export async function putDraft(record:Creation) {
  if(!isCreation(record))return
  const home=draftsOwner(owner())
  await transaction("readwrite",tx=>{
    const entries=tx.objectStore("scenes")
    entries.put({...record,owner:home,savedAt:Date.now()})
    const query=entries.index("owner").getAll(home)
    query.onsuccess=()=>{
      for(const item of (query.result as Local[]).sort((a,b)=>b.savedAt-a.savedAt).slice(12))entries.delete([home,item.id])
    }
  })
}
export async function drafts() {
  const result=await all<Creation>(draftsOwner(owner()))
  return result.filter(isCreation).sort((a,b)=>(b.savedAt??0)-(a.savedAt??0))
}
export async function getDraft() {return (await drafts())[0]}
export async function discardDraft(record:Creation) {
  const key=[draftsOwner(owner()),record.id]
  return transaction("readwrite",tx=>tx.objectStore("scenes").delete(key))
}

export function portable(record:Creation):Portable {
  if(!isCreation(record))throw new Error("This project could not be exported.")
  return {format:"lowstim",version:1,title:record.title,scene:record.recipe}
}
export async function importProject(file:Blob) {
  if(file.size>96_000)throw new Error("This file is larger than a LowStim creation.")
  let item:Portable|undefined
  try{item=readPortable(JSON.parse(await file.text()))}catch{}
  if(!item||!isRecipe(item.scene))throw new Error("Choose a valid LowStim creation file.")
  return save({id:id(),title:item.title,recipe:item.scene})
}

window.addEventListener("online",()=>{if(opted())void flush(owner()).catch(()=>{})})
window.addEventListener("storage",event=>{if(event.key===remembered)user=data(remembered,null)})
