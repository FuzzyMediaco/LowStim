// Build a self-contained gallery with the release renderer and portable export.
// Do not create a second inference or game implementation for this file.
const fs=require("node:fs"),path=require("node:path");
const read=file=>fs.readFileSync(path.resolve(__dirname,"../dist",file),"utf8");
const font=fs.readFileSync(path.resolve(__dirname,"../dist/fonts/pixelify.ttf")).toString("base64");
const style=read("gallery.css").replace("fonts/pixelify.ttf","data:font/ttf;base64,"+font);
const examples=JSON.stringify(JSON.parse(read("examples.json"))).replace(/</g,"\\u003c");
const file=read("gallery.html")
  .replace('<link rel="icon" href="icon-192.png">',"<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data:\">")
  .replace('<link rel="stylesheet" href="gallery.css">',()=>"<style>"+style+"</style>")
  .replace('<a href="./">Back to the slate</a>',"")
  .replace('<button id="play">','<button hidden id="play">')
  .replace("</main>",()=>'<details><summary>Font license</summary><pre style="white-space:pre-wrap">'+read("fonts/OFL.txt").replace(/&/g,"&amp;").replace(/</g,"&lt;")+"</pre></details></main>")
  .replace(/<script src="([^"]+)" defer><\/script>/g,(_all,name)=>{
    let source=read(name);
    if(name==="gallery.js"){
      if(!source.includes('await fetch("examples.json")'))throw Error("Gallery loader changed");
      source=source.replace('await fetch("examples.json")',()=>"({json:()=>"+examples+"})");
    }
    return "<script>\n"+source.replace(/<\/script/gi,"<\\/script")+"\n</script>";
  });
if (!process.argv[2]) throw Error("Choose an output .html file outside the release shell");
fs.writeFileSync(process.argv[2],file);
