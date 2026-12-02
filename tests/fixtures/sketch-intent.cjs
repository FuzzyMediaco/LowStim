"use strict";

// Original pen paths authored for this evaluation. No fixture trains either model.
const translate=(paths,x,y)=>paths.map(path=>path.map(([a,b])=>[a+x,b+y]));
const outline=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]];
const ellipse=(x,y,w,h)=>Array.from({length:17},(_,i)=>[x+Math.cos(i*Math.PI/8)*w,y+Math.sin(i*Math.PI/8)*h]);
const letters={
  F:[[[0,1],[0,29]],[[0,1],[14,0]],[[0,12],[11,12]]],
  I:[[[0,1],[13,1]],[[7,1],[7,28]],[[0,28],[13,28]]],
  S:[[[14,4],[7,0],[1,4],[1,10],[12,15],[15,20],[14,26],[8,30],[0,27]]],
  H:[[[0,0],[0,29]],[[14,1],[15,28]],[[0,14],[15,13]]],
  B:[[[0,0],[0,29],[11,29],[15,24],[14,19],[4,14],[12,12],[14,7],[11,1],[0,0]]],
  O:[ellipse(8,14,8,14)],
  A:[[[0,28],[7,1],[16,29]],[[3,18],[13,18]]],
  T:[[[0,1],[16,0]],[[8,1],[8,29]]]
};
const write=(word,x,y)=>[...word].flatMap((c,i)=>translate(letters[c],x+i*21,y));

const launch=[
  [[78,99],[101,79],[128,70],[180,75],[210,92],[180,104],[140,108],[79,102]],
  [[89,96],[71,114],[101,109],[106,102]],
  [[102,78],[75,68],[69,62],[113,73]],
  [[106,92],[81,98],[95,101],[121,95]],
  ellipse(157,89,10,8)
];
const lakeBoat=[
  [[58,151],[77,157],[111,156],[135,149],[122,172],[68,171],[58,151]],
  [[89,152],[90,104],[91,95]],[[91,103],[127,146],[91,146]]
];
const shoalA=[
  [[165,126],[174,113],[204,111],[229,117],[236,129],[214,143],[179,140],[165,126]],
  [[178,122],[191,107],[199,117]]
];
const shoalB=[
  [[199,217],[207,206],[231,201],[254,208],[271,215],[249,227],[214,227],[199,217]],
  [[230,213],[239,198],[245,212]]
];
const blob=[
  [[54,122],[68,90],[81,109],[108,58],[116,87],[137,79],[137,122],[167,139],[158,172],[98,174],[54,122]],
  [[59,127],[29,120],[24,139],[38,156],[69,151]],
  [[129,96],[171,72],[189,91],[164,101],[137,119]],
  [[103,174],[103,191],[113,197]],
  [[142,176],[148,190],[161,193]]
];
const noteFish=[...write("FISH",175,51),[[148,101],[123,125],[113,135]],[[119,125],[113,135],[125,131]]];
const fingerFish=[
  [[35,155],[52,132],[86,125],[114,137],[123,151],[99,170],[62,173],[35,155]],
  [[37,154],[8,137],[8,174],[35,155]],ellipse(99,146,3,3)
];
const triangle=[[107,58],[151,140],[63,140],[107,58]];
const circle=ellipse(139,113,35,33);
const arrow=[[[79,107],[103,101],[153,100],[164,101]],[[153,94],[164,101],[151,109]]];
const keyBoxes=[outline(20,81,53,51),outline(179,82,56,49)];
const oneStroke=[[79,107],[103,101],[145,100],[164,101],[153,94],[164,101],[151,109]];
const withoutDrawing=[[285,24],[368,27]];
const transform=(paths,phase)=>paths.map((path,i)=>path.map(([x,y],j)=>[
  Number((34+x*.91+y*.047+Math.sin(i+j*.8+phase)*.74).toFixed(2)),
  Number((24+y*.92+x*.034+Math.cos(j+i*.7+phase)*.78).toFixed(2))
]));
const cases=[
  {id:"sideways-three-fins",slice:"geometry",strokes:launch,idea:"make this rocket launch",check:{mechanic:"launch",actor:"rocket",contours:5,fins:3,landscape:true}},
  {id:"drawn-harbor",slice:"intent",strokes:[...lakeBoat,...shoalA,...shoalB],idea:"steer this boat between the islands",check:{mechanic:"steer",actor:"boat",contours:3,islands:2}},
  {id:"overlapping-outlines",slice:"grouping",strokes:[triangle,circle],idea:"",check:{objects:2,contours:1}},
  {id:"drawn-caption",slice:"handwriting",strokes:[...fingerFish,...noteFish],idea:"",check:{objects:1,label:"FISH",actor:"fish",contours:3}},
  {id:"block-caption",slice:"handwriting",strokes:[...write("BOAT",30,45)],mode:"handwriting",idea:"",check:{text:"BOAT",actor:"boat"}},
  {id:"split-arrow",slice:"arrows",strokes:[...keyBoxes,...arrow],idea:"",check:{objects:2,arrows:1,tether:true}},
  {id:"continuous-arrow",slice:"arrows",strokes:[...keyBoxes,oneStroke],idea:"",check:{objects:2,arrows:1,tether:true}},
  {id:"far-arrow",slice:"arrows",strokes:[...keyBoxes,withoutDrawing,[[355,20],[368,27],[354,35]]],idea:"",check:{objects:2,arrows:1,tether:false}},
  {id:"invented-creature",slice:"fallback",strokes:blob,idea:"bring this imaginary creature to life and let it fly",check:{actor:"creature",mechanic:"flock",contours:5}},
  {id:"raw-scribble",slice:"fallback",strokes:[[[23,73],[79,31],[44,98],[132,39],[84,108],[150,59],[73,54],[123,123],[27,139],[106,81],[155,109],[36,116]]],idea:"",check:{objects:1,actor:"ink",contours:1}}
];
const holdout=cases.map((item,i)=>({...item,id:item.id+"-shifted",strokes:transform(item.strokes,i*1.31)}));
module.exports={cases,holdout};
