import {feet,footAt} from "./contour"
import {actions,forms,triggers,MAX_PARTS,MAX_RULES,freshSpace,prune} from "./spatial"
import type {Action,Form,Space,Trigger,Vec} from "./spatial"
import {isScene} from "./schema"
import type {Scene} from "./schema"
import {hash,rng,round} from "./math"

// This is also the complete local model API. There are no model-supplied
// coordinates, identifiers, expressions, code, asset URLs or unbounded loops.
export const sockets=["top","bottom","front","back","left","right","pair","crown","stack","hub"] as const
type Socket=typeof sockets[number]
export type KitStep={form:Form;place:Socket;when:Trigger;do:Action}
const has=(list:readonly string[],item:unknown)=>typeof item==="string"&&list.includes(item)
export function readTools(value:unknown):KitStep[]|undefined{
  if(!Array.isArray(value)||!value.length||value.length>4)return
  for(const step of value){
    if(!step||typeof step!=="object"||Object.keys(step).length!==4||
      !has(forms,step.form)||!has(sockets,step.place)||!has(triggers,step.when)||!has(actions,step.do))return
  }
  return value as KitStep[]
}
export function toolRequest(idea:string,subject:string,known:string[]=[],guided=true){
  const vocabulary=forms.filter(f=>f!=="ear")
  const quote=JSON.stringify,choices=(values:readonly string[])=>values.map(v=>quote(quote(v))).join(" | ")
  const prompt=`<|im_start|>system
Add 1 to 4 working parts to the base toy. Return JSON only. Pair mirrors. Stack attaches on the previous part. Hub attaches to its face. Drive uses the previous action as a switch. Hold lasts until release, tap toggles. Keep the requested parts.
Example: a walking clock with a propeller
[{"form":"leg","place":"bottom","when":"move","do":"step"},{"form":"rotor","place":"top","when":"hold","do":"spin"}]
${JSON.stringify({forms:vocabulary,place:sockets,when:triggers,do:actions})}<|im_end|>
<|im_start|>user
${JSON.stringify({idea:idea.slice(0,240),base:subject.slice(0,48),already:known.slice(0,12)}).replace(/[<>|]/g," ")}<|im_end|>
<|im_start|>assistant
`
  // Narrow the decoder only where there is direct language evidence. Novel
  // prompts retain the complete vocabulary. The same limits apply in native.
  const text=idea.toLowerCase()
  const evidence=guided?requestedForms(text).filter(f=>f!==subject.toLowerCase()):[]
  const when=eventFor(text,"always")
  const verb=actionFor(text)
  const fixed=guided&&evidence.length===1
  const cause=fixed&&when!=="always"?[when]:fixed&&verb==="step"?["always"]:triggers
  const action=fixed&&verb?[verb]:actions
  const grammar=[
    'root ::= "[" ws step (ws "," ws step){0,3} ws "]"',
    'step ::= "{" ws "\\"form\\"" ws ":" ws form ws "," ws "\\"place\\"" ws ":" ws place ws "," ws "\\"when\\"" ws ":" ws trigger ws "," ws "\\"do\\"" ws ":" ws action ws "}"',
    'form ::= '+choices(evidence.length?evidence:vocabulary),'place ::= '+choices(sockets),'trigger ::= '+choices(cause),'action ::= '+choices(action),'ws ::= [ \\t\\r\\n]{0,2}'
  ].join("\n")
  return {prompt,grammar}
}

const numberWords=["zero","one","two","three","four","five","six","seven","eight"]
function count(text:string,noun:string,def:number){
  const n=new RegExp("\\b([1-8]|"+numberWords.slice(1).join("|")+")[- ](?:(?:little|tiny|long|short|big|small|thin|large|spindly|spider|uneven|crooked|floppy) +){0,2}"+noun).exec(text)?.[1]
  return n?Number(n)||numberWords.indexOf(n):def
}
const wings=/\b(wings?|winged|glid\w*|flying|fly|flies)\b/
const legs=/\b(legged|legs?|walk\w*|stroll\w*|march\w*)\b/
const village=/\b(village|town|city|civilization|houses|cabins|people live|settlement)\b/
const garden=/\b(grow\w*|garden\w*|vegetables?|greenhouse|crops?|orchard|meadow)\b/
const mill=/\b(water ?wheel|windmill|mill|pinwheel|propeller|turbine|rotor)\b/
export function compound(text:string){
  return /\b(with|that|when|which|carrying|wearing|grows?|powered|sprouts?|on (?:its|his|her|the) back|turns? into)\b/.test(text)||
    legs.test(text)||mill.test(text)||village.test(text)||/\b(breathes?|breathing|growing|wearing|invent|surprise)\b/.test(text)
}
function placement(place:Socket,i:number,num:number,side:1|-1):Vec {
  const a=(i+.5)/num*Math.PI*2
  switch(place){
    case "crown":return [round(.325*Math.cos(a)),-.51,round(.307*Math.sin(a))]
    case "pair":return [.524*side,-.086,0]
    case "left":return [-.52,0,0]
    case "right":return [.52,0,0]
    case "bottom":return [round((i+.5)/num*.75-.375),.475,0]
    case "front":return [0,0,.41]
    case "back":return [0,0,-.41]
    case "hub":return [0,0,.48]
    case "stack":return [0,-.63,0]
    case "top":return [round(((i+.5)/num-.5)*.67),-.56,0]
  }
}
const steps:[RegExp,Form,Socket,Action,number][]=[
  [/\b(ears?|floppy ears?)\b/,"ear","pair","bend",.44],
  [/\b(antenna[e]?|antennas)\b/,"antenna","pair","bend",.262],
  [/\b(bells?|chimes?)\b/,"bell","bottom","bend",.258],
  [/\b(propeller|fan|rotors?)\b/,"rotor","front","spin",.39],
  [/\b(eyes?|eyeballs?)\b/,"eye","front","breathe",.165],
  [/\b(tentacles?|octopus)\b/,"tentacle","bottom","bend",.45],
  [/\b(balloons?)\b/,"balloon","top","lift",.5],
  [/\b(long tail|tail)\b/,"tail","left","bend",.5],
  [/\b(leaf|leaves)\b/,"leaf","pair","bend",.358],
  [/\b(panel|door|hatch)\b/,"panel","front","open",.265],
  [/\b(satellite|moon|orbiting|orbit)\b/,"ball","right","orbit",.192],
  [/\b(lamps?|lights?|lanterns?)\b/,"lamp","top","grow",.27],
  [/\b(drops?|rain)\b/,"drop","crown","bounce",.19],
  [/\b(spires?|towers?)\b/,"tower","top","lift",.39],
  [/\b(flowers?|petals?)\b/,"petal","crown","grow",.32],
  [/\b(pipes?|chimneys?)\b/,"pipe","top","bounce",.24],
  [/\b(keys?|wind[- ]up)\b/,"key","top","spin",.337],
  [/\b(engines?|gears?|cogs?)\b/,"gear","front","spin",.34],
  [/\b(sails?)\b/,"sail","top","bend",.567]
]
export function requestedForms(text:string) {
  const picks=new Set<Form>()
  for(const [match,form] of steps)if(match.test(text))picks.add(form)
  if(legs.test(text))picks.add("leg")
  if(wings.test(text))picks.add("wing")
  if(mill.test(text))picks.add(/water ?wheel/.test(text)?"wheel":"rotor")
  if(village.test(text)||/\b(?:cabin|hut|cottage)\b/.test(text))picks.add("cabin")
  if(/\b(?:sprouts?|vegetables?|garden|orchard|greenhouse|crops?)\b/.test(text))picks.add("sprout")
  for(const f of forms)if(new RegExp("\\b"+f+"s?\\b").test(text))picks.add(f)
  return [...picks]
}

const eventFor=(text:string,fallback:Trigger):Trigger=>
  /while.*(?:press|hold)|hold|press and/.test(text)?"hold":
  /when.*(?:tap|touch)|on tap|tap to|(?:let me|i) tap/.test(text)?"tap":
  /when.*(?:drag|moves?|walk)|while.*mov/.test(text)?"move":
  /when.*(?:water|div\w*|submerg\w*)/.test(text)?"water":
  /(?:bump|colli\w*|impact)/.test(text)?"impact":
  /(?:near|close to).*(?:it|an? |the )/.test(text)?"near":
  /when.*(?:collect|catch)/.test(text)?"collect":fallback

function actionFor(text:string):Action|undefined{
  const action=actions.find(v=>new RegExp("\\b"+v+"(?:s|ing|ping|ning)?\\b").test(text))
  if(action)return action
  if(/\b(?:rotat\w*|turning|spinning|revolve\w*)\b/.test(text))return "spin"
  if(/\b(?:flapping|flutters?|glide)\b/.test(text))return "flap"
  if(/\b(?:jumps?|hops?|bounce\w*)\b/.test(text))return "bounce"
  if(/\b(?:bigger|larger|expand\w*|stretch\w*)\b/.test(text))return "grow"
  if(/\b(?:walking|walks?|march\w*)\b/.test(text))return "step"
  if(/\b(?:sways?|wag\w*|wave\w*)\b/.test(text))return "bend"
  return
}

// Work on an isolated recipe, preserving drawn contours, node identity and
// attachments across changes. Keep rule order stable across import and replay.
export function construct(original:Scene,text:string,tools:unknown,editing:boolean):Scene {
  const s=structuredClone(original)
  s.version=4;s.engine="4.0"
  const space:Space=s.space??=freshSpace()
  const a=s.nodes.find(n=>n.id===s.actor)!
  const shape=a.shape.kind,kind=a.label.toLowerCase(),drawn=!!a.shape.contours
  const suggestions=readTools(tools)??[]
  const random=rng(s.seed^hash(kind))
  const variation=random()
  const ids=()=>s.nodes.map(n=>n.id)
  prune(space,ids())
  const hasPart=(f:Form)=>space.parts.some(p=>p.form===f)
  const link=(target:string,act:Action,when:Trigger="always",gain=1,source=a.id)=>{
    if(!target||s.level==="low"||space.rules.length>=MAX_RULES||space.rules.some(r=>r.target===target&&r.do===act))return
    space.rules.push({source,target,when,do:act,gain:round(gain)})
  }
  const add=(form:Form,at:Vec,size:number,side:1|-1=1,parent=a.id)=>{
    if(space.parts.length>=MAX_PARTS)return ""
    let i=1
    while(space.parts.some(p=>p.id===form+"_"+i)||s.nodes.some(n=>n.id===form+"_"+i))i++
    const id=form+"_"+i
    space.parts.push({id,form,parent,side,at:at.map(v=>round(v,1000)) as Vec,size:round(size,1000)})
    return id
  }
  const mount=(form:Form,place:Socket,act:Action,when:Trigger,size=.34,n=place==="pair"?2:place==="crown"?4:1)=>{
    if(hasPart(form))return
    for(let i=0;i<n;i++){
      const side=i%2===0?-1:1
      const at=placement(place,i,n,side)
      if(place==="front"&&n>1)at[0]=(i-(n-1)/2)*.192
      if(form==="ear"||form==="antenna"){
        at[0]=((i+.5)/n-.5)*.91
        at[1]=-.427-.092*Math.cos(at[0]*5)
        if(n>2)at[2]=.13*side
      }
      if(form==="bell"&&a.label==="tree"){at[0]=n===1?-.37:at[0];at[1]=.148}
      if(form==="drop")at[1]-=.28
      const id=add(form,at,n>3&&form==="ear"?size*.67:size,place==="left"?-1:place==="right"?1:side)
      if(id)link(id,act,when,1+random()*.28)
    }
  }
  const gesture=(form:Form,def:Trigger)=>{
    for(const clause of text.split(/\s+(?:and|then|but)\s+|[;.]/)){
      if(requestedForms(clause).includes(form)){
        const event=eventFor(clause,"always")
        if(event!=="always")return event
      }
    }
    return eventFor(text,def)
  }
  const isTurtle=/turtle|tortoise/.test(kind)
  const playable=!["assemble","match","sandbox","stack","balance","jump","machine","build","launch","catch","cannon"].includes(s.mechanic)
  const nearActor=s.nodes.filter(n=>n.id!==a.id&&n.role==="actor")
  const addOns=editing?text:text.split(/\b(?:with|wearing|carrying|carries|that|which|has|powered by|sprouts|holding|using|made of)\b/).slice(1).join(" ")
  if(!editing){
    if(!drawn&&shape==="catalog"&&["planet","submarine","mountain"].includes(kind)){
      a.width=kind==="submarine"?106:94;a.height=kind==="submarine"?72:88
      if(kind==="submarine"){s.environment="underwater";a.y=112}
    }
    if(!drawn&&kind==="tree"&&playable){a.width=76;a.height=92}
    space.turn=drawn||s.camera==="overhead"||!playable?0:Math.round((variation>.5?-1:1)*(16+random()*13))
    if(isTurtle&&!drawn){
      a.width=120;a.height=75
      if(s.mechanic!=="steer") {a.x=151;a.y=118}
    }else if(playable&&!drawn&&nearActor.length===0&&a.width<90&&s.camera!=="overhead"&&s.nodes.length===1){
      a.width=round(a.width*1.34);a.height=round(a.height*1.34)
    }
  }
  if(/\b(?:remove|erase|lose|delete|without)\b/.test(text)){
    const matches=(f:Form)=>new RegExp("\\b"+f+"s?\\b").test(text)||f==="cabin"&&village.test(text)||f==="rotor"&&mill.test(text)
    space.parts=space.parts.filter(p=>!matches(p.form))
    prune(space,ids())
    return isScene(s)?s:original
  }
  if(playable){
    if(!editing&&shape==="creature"&&!drawn&&kind==="ink creature"){
      a.shape.detail=hash(text+":"+s.seed)%256
      const stem=["Moon","Thistle","Dew","Paper","Cloud","Pebble","Fern","Button"][hash(text)%8]
      const ending=["puff","wisp","hopper","wing","whisker","tail"][a.shape.detail%6]
      s.name=stem!+ending!+" · "+s.name.split(" · ").at(-1)
    }
    const outlines=a.shape.contours
    const anchors=outlines?feet(outlines):[]
    const walkInk=shape==="ink"&&anchors.length>1&&!editing&&s.level!=="low"
    if(walkInk||isTurtle||legs.test(text)||(!drawn&&shape==="creature"&&!editing&&!wings.test(text))){
      const n=count(text,"leg",/spider/.test(text)?8:anchors.length>1?anchors.length:isTurtle?4:2)
      if(!hasPart("leg"))for(let i=0;i<n;i++){
        const side=i%2===0?-1:1
        const x=n===2?side*.184:((i>>1)/Math.max(1,Math.ceil(n/2)-1)-.5)*.438-(isTurtle?.055:0)
        let mountAt:Vec=[x,isTurtle?.31:.508,side*(n===2?.085:.258)]
        let size=isTurtle?.239:.394
        if(outlines){
          const [fx,fy]=footAt(outlines,anchors,i,n)
          mountAt=[fx*.5,fy*.5,side*.038]
          size=Math.min(.43,.19+(1-fy)*.5*a.height/Math.max(a.width,a.height))
        }
        const id=add("leg",mountAt,size,side)
        if(id)link(id,"step",eventFor(text,"always"),(i+(i>>1))%2?-1:1)
      }
      if(s.level!=="low"&&(walkInk||legs.test(text))&&!a.motion.some(m=>m.kind==="walk")){
        a.motion=[{kind:"walk",rate:.96,amount:.62}]
        a.controls=["steer","pulse"]
      }
    }
    if(!editing&&shape==="fish"&&!drawn&&!hasPart("fin")){
      const id=add("fin",[-.384,.012,0],.349,-1)
      link(id,"bend","always",1.7)
    }
    if(village.test(text)&&!hasPart("cabin")){
      const n=count(text,"(?:house|cabin)",variation<.42?3:4)
      for(let i=0;i<n;i++){
        const x=(i/(n-1||1)-.5)*.512-.062
        const base=isTurtle?-.39+Math.abs(x+.062)*.49:-.42
        const size=.15+random()*.073
        add("cabin",[x,base-size*.57,i%2?.057:-.049],size)
        if(i<n-1&&i%2===0)add("tree",[x+.076,base-.154,-.169],.277)
      }
      const person=add("person",[-.097,-.377,.165],.105)
      if(person)link(person,"step","move")
    }
    if(/\b(mountain|peak|volcano)\b/.test(addOns)&&!hasPart("rock")){
      add("rock",[-.147,-.594,-.18],.446)
      if(/water|fall|river/.test(text))mount("drop","left","bounce","always",.148)
    }
    if((wings.test(text)&&!/(?:higher|rocket)/.test(text)||/wings?/.test(text))&&
      !s.nodes.some(n=>n.shape.kind==="wing")&&!(shape==="creature"&&drawn&&a.shape.contours!.length>2&&!editing)){
      mount("wing","pair","flap",eventFor(text,"always"),.55)
    }
    if(wings.test(text)&&shape!=="rocket"&&(isTurtle||editing||hasPart("wing"))){
      link(a.id,"lift","hold",1)
      if(s.level!=="low"){a.controls=["drag","pulse"];s.environment="sky"}
    }
    if(/\b(?:grow|grows|growing|bigger|larger)\b/.test(text)&&/draw|ink|sketch/.test(text))link(a.id,"grow","ink",.91)
    if(/breathe|breathing/.test(text))link(a.id,"breathe",eventFor(text,"always"))

    const linkedWheel=s.links.some(l=>l.kind==="tether"&&s.nodes.some(n=>n.id===l.to&&n.shape.kind==="house"))
    if(mill.test(text)&&!linkedWheel&&!hasPart("rotor")&&!hasPart("wheel")){
      const villageHere=hasPart("cabin")
      const tower=add("tower",villageHere?[.126,-.657,-.132]:[-.432,.067,.377],villageHere?.31:.38)
      if(tower){
        const id=add("rotor",[0,-.194,.51],1.23,1,tower)
        if(id){
          link(id,"spin",eventFor(text,/water|turn|drive|roof/.test(text)?"tap":"always"),.9)
          if(s.level!=="low"&&!a.controls.length)a.controls=["pulse"]
        }
      }
    }
    if(mill.test(text)&&hasPart("rotor")&&!village.test(text)&&/water/.test(text)){
      const p=space.parts.find(p=>p.form==="rotor")!
      p.form="wheel";p.size=1.2
    }
    const millPart=space.parts.find(p=>p.form==="rotor"||p.form==="wheel")
    const house=s.nodes.find(n=>n.shape.kind==="house")
    if(house&&(/roof|greenhouse/.test(text)||linkedWheel&&mill.test(text))&&!hasPart("roof")){
      const roof=add("roof",[0,-.357,0],1,1,house.id)
      if(roof)link(roof,"open",millPart?"drive":eventFor(text,"tap"),1,millPart?.id??a.id)
    }
    if((garden.test(text)&&(/\b(vegetables?|orchard|crops?|greenhouse|sprouts?)\b/.test(text)||/garden/.test(addOns)))&&!hasPart("sprout")&&!/draw|ink/.test(text)){
      const n=count(text,"(?:tree|sprout|plant)",3+Math.floor(variation*3))
      for(let i=0;i<n;i++){
        const size=.21+random()*.136
        const id=add("sprout",[((i+.5)/n-.5)*.608,(kind==="submarine"?-.115:-.23)-size*.28,i%2?.089:-.06],size,1,house?.id??a.id)
        if(id)link(id,"grow",millPart?"drive":eventFor(text,"hold"),1,millPart?.id??a.id)
      }
    }
    const clauses=addOns.split(/\s+(?:and|then|but)\s+|[;.]/).slice(0,8)
    for(const [pattern,form,place,action,size] of steps){
      if(!pattern.test(addOns)||s.nodes.some(n=>n.shape.kind===form)||hasPart(form))continue
      const n=count(addOns,form,form==="tentacle"?8:form==="eye"?2:place==="pair"?2:place==="crown"?4:1)
      const phrase=clauses.find(c=>pattern.test(c))??addOns
      const target=/(?:pair|on (?:each|either) side)/.test(phrase)?"pair":
        /(?:on (?:the )?top|above)/.test(phrase)?"top":/beneath|below|underneath/.test(phrase)?"bottom":
        /(?:on (?:the )?|to (?:the )?)left/.test(phrase)?"left":/(?:on (?:the )?|to (?:the )?)right/.test(phrase)?"right":place
      const behavior=requestedForms(phrase).length===1?actionFor(phrase)??action:action
      mount(form,target,behavior,gesture(form,"hold"),size,target==="pair"?Math.max(2,n):n)
    }
    if(/clock tower/.test(addOns)){
      const tower=space.parts.find(p=>p.form==="tower")
      if(tower&&!hasPart("gear")){
        const gear=add("gear",[0,.076,.44],.5,1,tower.id)
        link(gear,"spin",eventFor(text,"always"),.46)
      }
    }
    if(/(?:gear|cog).*?(?:driv|power|turn|activat|open|grow)/.test(text)){
      const gear=space.parts.find(p=>p.form==="gear")
      if(gear){
        const motor=space.rules.find(r=>r.target===gear.id)
        if(motor){motor.do="spin";motor.when=eventFor(text,"tap")}
        if(/sprout/.test(text)&&!hasPart("sprout"))mount("sprout","top","grow","drive",.35)
        for(const r of space.rules)if(space.parts.some(p=>p.id===r.target&&["sprout","panel","roof","lamp"].includes(p.form))){
          r.source=gear.id;r.when="drive"
        }
      }
    }
    if(/(?:power|drive|turn)/.test(text)&&/rain|wind|water/.test(text)){
      const source=space.parts.find(p=>p.form==="drop"||p.form==="sail")
      if(source){
        const control=space.rules.find(r=>r.target===source.id)
        if(control)control.when=eventFor(text,"hold")
        if(!hasPart("wheel"))mount("wheel","bottom","spin","drive",.39,2)
        for(const r of space.rules)if(r.when==="drive"&&space.parts.some(p=>p.id===r.target&&p.form==="wheel"))r.source=source.id
      }
    }
    if(!editing&&shape==="creature"&&!drawn){
      const n=count(text,"eye",0)
      if(n)mount("eye","front","breathe","tap",.174,n)
      if(!space.parts.length||/strange|imagin|invent|myster|unknown|weird|alien|monster/.test(text)){
        const bits:Form[]=["antenna","leaf","tentacle","ear","tail","balloon","fin"]
        const build=(seed:number)=>bits[(seed>>>0)%bits.length]!
        for(let i=0;i<2+(s.seed%2);i++){
          const f=build(hash(kind+":"+i)^s.seed)
          if(!f)continue
          const pos:Socket=f==="tail"?"left":f==="tentacle"?"bottom":i===0?"top":"pair"
          mount(f,pos,f==="fin"?"flap":"bend",i===0?"hold":"move",.227+random()*.207)
        }
      }
    }
    if(!editing&&!space.parts.length&&(shape==="ink"||shape==="creature"&&!drawn)){
      const form=variation<.33?"antenna":variation<.67?"leaf":"tentacle"
      if(s.level!=="low")mount(form,form==="tentacle"?"bottom":"pair",form==="leaf"?"flap":"bend","move",.225,2)
    }
    // A model may add a physical assembly of its own. Resolve every local
    // reference in order. A bad or duplicate suggestion cannot replace ink.
    let last:string|undefined
    for(const tool of suggestions){
      const existing=space.parts.find(p=>p.form===tool.form)
      const source=last??millPart?.id
      if(existing&&(tool.place!=="stack"&&tool.place!=="hub"||last===existing.id)){
        last=existing.id
        const drive=space.rules.find(r=>r.target===existing.id)
        if(!drive)link(existing.id,tool.do,tool.when==="drive"&&!source?"tap":tool.when,1,tool.when==="drive"?source:undefined)
        else if(!editing&&drive.do===tool.do&&drive.when==="always"&&tool.form!=="leg"&&["hold","tap","move"].includes(tool.when))
          drive.when=eventFor(text,tool.when)
        continue
      }
      if(s.nodes.some(n=>n.shape.kind===tool.form))continue
      const when=tool.when==="drive"&&!source?"tap":tool.when
      const start=space.parts.length
      if(last&&(tool.place==="hub"||tool.place==="stack")){
        const id=add(tool.form,placement(tool.place,0,1,1),tool.place==="hub"?.86:.64,1,last)
        if(id)link(id,tool.do,when)
      }else mount(tool.form,tool.place,tool.do,when,.235+random()*.121)
      const made=space.parts.slice(start)
      if(made.length)last=made[0]!.id
      for(const p of made){
        const r=space.rules.find(r=>r.target===p.id)
        if(r&&when==="drive"&&source)r.source=source
      }
    }
  }
  // Translate simple cause/effect clauses independently of the nouns. A
  // connected drawing can therefore drive a second object through any tool.
  const named=(label:string)=>{
    const words=label.toLowerCase().trim().split(/[^a-z0-9]+/).filter(Boolean)
    const mentions=(name:string)=>words.includes(name)||words.includes(name+"s")
    const part=space.parts.find(p=>mentions(p.form))
    const node=s.nodes.find(n=>mentions(n.shape.kind)||mentions(n.label.toLowerCase()))
    return part?.id??node?.id
  }
  for(const clause of text.split(/\bthen\b|[.;]/).slice(0,5)){
    const m=/(?:when |while |on )?(?:i |you )?(tap|touch|hold|press|drag|move|bump|turn)(?:ing)?\s+(.{1,55}?)(?:,| to | makes? | and | causes? | so )\s*(.{2,90})/.exec(clause)
    if(!m||/\b(?:when|while)\b/.test(m[3]!))continue
    const source=named(m[2]!)??a.id,target=named(m[3]!)??source
    const action=actionFor(m[3]!)??(/rotat|turn/.test(m[3]!)?"spin":/jump|hop/.test(m[3]!)?"bounce":/rise|fly/.test(m[3]!)?"lift":undefined)
    if(!action)continue
    const when=/hold|press/.test(m[1]!)?"hold":/move|drag/.test(m[1]!)?"move":m[1]==="bump"?"impact":"tap"
    space.rules=space.rules.filter(r=>r.target!==target||r.do!==action)
    link(target,action,when,1,source)
  }
  // Any arrow is a working connection. Its target can respond independently.
  for(const l of s.links)if(l.kind==="tether"){
    const dest=s.nodes.find(n=>n.id===l.to)
    const moving=space.parts.find(p=>p.parent===l.to&&(p.form==="roof"||p.form==="panel"))
    if(moving){
      const control=space.rules.find(r=>r.target===moving.id&&r.do==="open")
      // An explicit drawn connection takes precedence over an inferred motor.
      if(control){
        link(l.from,"spin","tap",1,l.from)
        for(const rule of space.rules)if(rule===control||space.parts.some(p=>p.id===rule.target&&p.form==="sprout"&&p.parent===l.to)){
          rule.when="drive";rule.source=l.from
        }
      }
    }else link(l.to,dest?.shape.kind==="gear"?"spin":dest?.shape.kind==="plant"?"grow":"lift","tap",.68,l.from)
  }
  if(/(?:connect|link|drive|turns?|activat\w*)/.test(text)&&nearActor.length&&playable&&!/(?:tap|press|hold|touch|drag)/.test(text)){
    const target=nearActor[0]!
    link(target.id,/grow/.test(text)?"grow":/lift|rise/.test(text)?"lift":"spin",eventFor(text,"tap"),1,a.id)
  }
  if(!editing&&s.space?.rules.length&&a.motion.every(m=>m.kind==="drift"||m.kind==="float")&&
      !s.space.rules.some(r=>r.when==="always")&&!/float|drift|sail|swim/.test(text)){
    a.motion=[]
  }
  if(isScene(s))return s
  // Do not discard ink or an edit to accommodate decorative pieces.
  return original
}
