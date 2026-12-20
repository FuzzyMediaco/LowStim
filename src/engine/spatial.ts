// Dimensions and offsets are expressed in the parent's local frame. Mounted
// parts are ordered so evaluation, drawing and point picking all take one pass.
export const forms = ["cabin","dome","tower","roof","tree","sprout","rock","bridge","wheel","rotor","wing","leg","tail","fin","eye","lamp","sail","antenna","bell","ring","ball","leaf","petal","pipe","cloud","person","drop","gear","key","star","balloon","tentacle","panel","ear"] as const
export const triggers = ["always","tap","hold","move","impact","water","near","drive","ink","collect"] as const
export const actions = ["spin","open","grow","flap","step","lift","bend","bounce","orbit","breathe","roll"] as const
export type Form=typeof forms[number]
export type Trigger=typeof triggers[number]
export type Action=typeof actions[number]
export type Vec=[number,number,number]
export type Part={id:string;parent:string;form:Form;at:Vec;size:number;side:1|-1}
export type Rule={source:string;when:Trigger;target:string;do:Action;gain:number}
export type Mark={on:string;path:Vec[]}
export type Space={trails?:[number,number][][];turn:number;parts:Part[];rules:Rule[];marks:Mark[]}
export const MAX_PARTS=48, MAX_RULES=48, MAX_MARKS=24, MAX_MARK_POINTS=320
export const freshSpace=():Space=>({turn:0,parts:[],rules:[],marks:[]})
const obj=(v:unknown,fields:string[]):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v)&&
  Object.keys(v).length===fields.length&&fields.every(f=>Object.hasOwn(v,f))
const number=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max
const vector=(v:unknown)=>Array.isArray(v)&&v.length===3&&v.every(n=>number(n,-2,2))
export function validSpace(v:unknown,nodes:Set<string>):v is Space {
  const paths=!!v&&typeof v==="object"&&Object.hasOwn(v,"trails")
  if(!obj(v,["turn","parts","marks","rules",...(paths?["trails"]:[])])||!number(v.turn,-180,180)||
     !Array.isArray(v.parts)||v.parts.length>MAX_PARTS||!Array.isArray(v.rules)||v.rules.length>MAX_RULES||
     !Array.isArray(v.marks)||v.marks.length>MAX_MARKS)return false
  if(paths&&(!Array.isArray(v.trails)||v.trails.length>4||!v.trails.every(path=>
    Array.isArray(path)&&path.length>=2&&path.length<=48&&path.every(p=>
    Array.isArray(p)&&p.length===2&&number(p[0],0,320)&&number(p[1],0,192)))))return false
  const depth=new Map([...nodes].map(id=>[id,0]))
  for(const item of v.parts){
    if(!obj(item,["id","parent","at","form","size","side"])||typeof item.id!=="string"||!/^[a-zA-Z0-9_-]{1,80}$/.test(item.id)||
        depth.has(item.id)||typeof item.parent!=="string"||(depth.get(item.parent)??4)>=4||
        !forms.includes(item.form as Form)||!number(item.size,.025,1.25)||!vector(item.at)||!(item.side===1||item.side===-1))return false
    depth.set(item.id,depth.get(item.parent)!+1)
  }
  const refs=(id:unknown)=>typeof id==="string"&&depth.has(id)
  for(const r of v.rules){
    if(!obj(r,["source","when","target","do","gain"])||!refs(r.target)||!refs(r.source)||!triggers.includes(r.when as Trigger)||
      !actions.includes(r.do as Action)||!number(r.gain,-3,3))return false
  }
  let total=0
  return v.marks.every(m=>obj(m,["path","on"])&&refs(m.on)&&Array.isArray(m.path)&&m.path.length>=2&&
    (total+=m.path.length)<=MAX_MARK_POINTS&&m.path.every(vector))
}
// Remove dependent geometry and rules when their anchor is explicitly erased.
export function prune(space:Space,ids:string[]) {
  const kept=new Set(ids)
  space.parts=space.parts.filter(p=>kept.has(p.parent)&&kept.add(p.id))
  space.rules=space.rules.filter(r=>kept.has(r.source)&&kept.has(r.target))
  space.marks=space.marks.filter(m=>kept.has(m.on))
}
