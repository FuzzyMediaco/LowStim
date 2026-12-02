const rocket = [
  [[109,49],[130,71],[134,104],[136,171],[96,172],[99,101],[103,72],[109,49]],
  [[100,128],[87,146],[75,176],[96,170]],
  [[135,125],[151,148],[157,178],[136,171]],
  [[114,135],[107,173],[118,185],[126,174],[119,137]],
  [[117,90],[108,98],[108,108],[117,118],[124,110],[125,99],[117,90]]
];
const boat = [
  [[60,178],[79,182],[114,184],[149,178],[131,201],[82,200],[60,178]],
  [[105,179],[106,143],[108,125]],
  [[108,127],[127,151],[138,172],[108,173]]
];
const island = [
  [[200,173],[215,158],[247,154],[268,164],[291,169],[282,182],[256,185],[220,182],[200,173]],
  [[230,165],[237,145],[243,164],[230,165]],
  [[254,170],[263,149],[270,166],[254,170]]
];
const connection=[[[147,161],[187,165]],[[175,155],[187,165],[173,173]]];
const form=[
  [[105,112],[131,64],[144,89],[153,101],[174,89],[197,56],[197,109],[221,146],[213,178],[174,187],[132,166],[105,112]],
  [[111,120],[70,93],[50,113],[79,146],[120,143]], [[205,111],[237,83],[272,83],[249,121],[219,143]],
  [[157,175],[148,207],[141,204]],[[184,177],[189,203],[198,207]]
];
const letters = [
  [[30,80],[30,31],[57,31]],[[30,50],[54,50]],
  [[70,31],[96,31]],[[84,31],[84,80]],[[70,80],[96,80]],
  [[138,35],[127,28],[115,31],[110,44],[118,51],[132,56],[140,65],[136,77],[123,81],[109,75]],
  [[151,30],[151,81]],[[178,31],[178,80]],[[151,55],[178,55]]
];

const cases = [
  {id:"flight",title:"Rocket Launch",idea:"Hold the rocket to launch and go into orbit",strokes:rocket,seed:219,kind:"launch"},
  {id:"harbor",title:"Island Passage",idea:"Steer a boat around islands, then collect stars",strokes:[],seed:781,kind:"steer"},
  {id:"reef",title:"Reef Current",idea:"A fish swimming through a coral reef, collect bubbles",strokes:[],seed:9460,kind:"swim"},
  {id:"clockwork",title:"Clockwork",idea:"An interactive machine with turning gears when I tap it",strokes:[],seed:971,kind:"machine"},
  {id:"extension",title:"The Extension",idea:"A quiet house in a garden",edit:"add another room on the left",strokes:[],seed:184,kind:"drift"},
  {id:"ink-creature",title:"A Flying Creature",idea:"A flying imaginary creature with wings over the mountains",strokes:form,seed:483,kind:"flock"},
  {id:"gravity",title:"Gravity Study",idea:"A physics playground with a ball, blocks and a ramp",strokes:[],seed:256,kind:"sandbox"},
  {id:"assemble",title:"Piece by Piece",idea:"An assembly puzzle, put a rocket together",strokes:[],seed:902,kind:"assemble"},
  {id:"two-sketches",title:"A Boat and its Island",idea:"A quiet boat at sea",strokes:[...boat,...island,...connection],seed:4045,kind:"sail"},
  {id:"ink-note",title:"From a Handwritten Fish",idea:"",mode:"handwriting",strokes:letters,seed:4812,kind:"swim"},
];
module.exports={cases,rocket,boat,island,connection,form,letters};
