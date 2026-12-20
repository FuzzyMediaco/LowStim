// Original, authored examples. No uploads or recordings from children.
// Four-word calls compile against the exact grammar used by the slate.
const {studio}=require("../../tests/fixtures/studio.cjs");
const training=[
  ["clock","add two wings that flap when I drag it","wing pair move flap"],
  ["house","a roof that opens when I tap it","roof top tap open"],
  ["tower","a spinning fan while I'm pressing","rotor front hold spin"],
  ["kite","give the kite a tail that bends in flight","tail bottom move bend"],
  ["glider","attach two lanterns that grow while held","lamp pair hold grow"],
  ["boat","a mast with a sail that bends as we move","sail top move bend"],
  ["cat","a pair of eyes that grow on tap","eye front tap grow"],
  ["rock","put a springy bell beneath it","bell bottom always bounce"],
  ["truck","a little building riding on its top","cabin top move breathe"],
  ["tree","a crown of leaves that grows with ink","leaf crown ink grow"],
  ["lantern","make it walk across the page","leg bottom always step"],
  ["flower","opening petals while you hold it","petal crown hold open"],
  ["clock","a key that turns when I tap it","key top tap spin"],
  ["chest","a panel that opens on impact","panel front impact open"],
  ["cloud","give it drops that bounce on tap","drop bottom tap bounce"],
  ["fish","a swishing fin on the left","fin left always bend"],
  ["car","give it a moving antenna and a pair of wheels","antenna top move bend","wheel pair move spin"],
  ["dome","on tap, rotate a gear to open a panel on it","gear front tap spin","panel hub drive open"],
  ["fox","two wings to flap when pressed and a wagging tail","wing pair hold flap","tail left always bend"],
  ["tortoise","build a tower on its back with blades on the front","tower top move breathe","rotor hub always spin"],
  ["lantern","add a lamp and balance a ball on it","lamp top always breathe","ball stack always bounce"],
  ["tree","on tap turn the gear to grow a sprout","gear front tap spin","sprout top drive grow"],
  ["cloud","grow a tree with a bell on top","tree top hold grow","bell stack drive bend"],
  ["star","make a ring orbit it and add wings","ring left always orbit","wing pair move flap"]
];
const validation=[
  ["whale","a cabin riding on my whale","cabin top move breathe"],
  ["wagon","a propeller that spins while I hold down","rotor front hold spin"],
  ["ship","let me tap to open a hatch","panel front tap open"],
  ["book","give it two wings to flap when it moves","wing pair move flap"],
  ["car","attach a key on top to spin on tap","key top tap spin"],
  ["bird","a lantern on either side that gets bigger while I hold it","lamp pair hold grow"],
  ["stone","a walking stone","leg bottom always step"],
  ["vase","turn a gear on tap, it should drive a sprout","gear front tap spin","sprout top drive grow"]
];
const compile=rows=>rows.map(([base,idea,...calls])=>{
  const target=calls.map(s=>{const [form,place,when,action]=s.split(" ");return {form,place,when,do:action}});
  if(!studio.readTools(target))throw Error(idea);
  return {idea,base,prompt:studio.toolRequest(idea,base).prompt,target};
});
module.exports={training:compile(training),validation:compile(validation)};
if(require.main===module)console.log(JSON.stringify(module.exports));
