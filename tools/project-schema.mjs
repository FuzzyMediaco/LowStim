import fs from "node:fs";
import {forms,actions,triggers,MAX_PARTS,MAX_RULES,MAX_MARKS,MAX_MARK_POINTS,controls,environments,goals,inks,levels,mechanics,motions,roles,shapes,MAX_OBJECTS,MAX_PATHS,MAX_POINTS} from "../cloud/scene-validation.mjs";
const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
const number=(minimum,maximum)=>({type:"number",minimum,maximum});
const string=(maxLength)=>({type:"string",minLength:1,maxLength});
const enumOf=enumValues=>({enum:enumValues});
const exact=(properties,optional=[])=>({type:"object",additionalProperties:false,required:Object.keys(properties).filter(key=>!optional.includes(key)),properties});
const list=(items,maxItems,minItems=0)=>({type:"array",maxItems,minItems,items});
const point=(a,b)=>list(number(a,b),2,2);
const id={type:"string",pattern:"^[a-zA-Z0-9_-]{1,80}$"};
const shape=exact({kind:enumOf(shapes),block:integer(0,305999),detail:integer(0,255),
  fragment:enumOf(["nose","cabin","fins","motor"]),contours:list(list(point(-1,1),MAX_POINTS,2),MAX_PATHS,1)},["block","fragment","contours"]);
shape.allOf=[
  {if:{properties:{kind:{const:"catalog"}}},then:{required:["block"]}},
  {if:{properties:{kind:{const:"ink"}}},then:{required:["contours"]}},
  {if:{required:["fragment"]},then:{properties:{kind:{const:"rocket"}}}}
];
const node=exact({id,label:string(48),x:number(0,320),y:number(0,1392),width:number(3,230),height:number(3,165),
  angle:number(-360,360),layer:integer(-8,16),ink:enumOf(inks),role:enumOf(roles),shape,
  motion:list(exact({kind:enumOf(motions),rate:number(.05,6),amount:number(0,2)}),4),
  body:exact({type:enumOf(["fixed","dynamic","sensor"]),gravity:number(-140,180),bounce:number(0,1)}),
  controls:list(enumOf(controls),4),awake:{type:"boolean"},socket:point(0,320)},["socket"]);
const current=exact({version:{const:3},engine:{const:"3.0"},seed:integer(0,4294967295),name:string(96),subject:string(100),
  activity:enumOf(["animation","game"]),mechanic:enumOf(mechanics),level:enumOf(levels),environment:enumOf(environments),
  camera:enumOf(["side","overhead","follow"]),sound:enumOf(["silent","soft"]),actor:id,nodes:list(node,MAX_OBJECTS,1),
  links:list(exact({from:id,to:id,kind:enumOf(["mount","signal","follow","hinge","tether"]),offset:point(-160,160)}),24),
  stages:list(exact({goal:enumOf(goals),targets:{...list(id,MAX_OBJECTS),uniqueItems:true},amount:number(1,1800),seconds:number(5,180)},["seconds"]),5),
  source:exact({input:enumOf(["sketch","text","mixed"]),planner:string(52),vision:string(48)},["vision"])});
const vec=list(number(-2,2),3,3);
const space=exact({turn:number(-180,180),
  parts:list(exact({id,parent:id,form:enumOf(forms),at:vec,size:number(.025,1.25),side:enumOf([-1,1])}),MAX_PARTS),
  rules:list(exact({source:id,when:enumOf(triggers),target:id,do:enumOf(actions),gain:number(-3,3)}),MAX_RULES),
  marks:list(exact({on:id,path:list(vec,MAX_MARK_POINTS,2)}),MAX_MARKS),
  trails:list(list({type:"array",prefixItems:[number(0,320),number(0,192)],minItems:2,maxItems:2},48,2),4)},["trails"]);
const spatial=exact({...current.properties,version:{const:4},engine:{const:"4.0"},space});
const prior=JSON.parse(fs.readFileSync("offline/scene.schema.json","utf8"));
const schema={
  $schema:"https://json-schema.org/draft/2020-12/schema",title:"LowStim portable creation",
  description:"The runtime also checks references and mount cycles, total contour points per node, and encoded scene size.",
  ...exact({format:{const:"lowstim"},version:{const:1},title:string(160),scene:{anyOf:[spatial,current,...prior.anyOf??prior.oneOf??[prior]]}})
};
fs.writeFileSync("offline/project.schema.json",JSON.stringify(schema,null,2)+"\n");
