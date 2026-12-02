import {build} from "esbuild";
const basic = {bundle:true,target:"es2022",legalComments:"inline",charset:"utf8"};
await Promise.all([
  build({...basic,entryPoints:["src/storage/client.ts"],format:"iife",globalName:"LowStimAccount",outfile:"dist/account.js"}),
  build({...basic,entryPoints:["src/engine/index.ts"],format:"iife",globalName:"LowStimStudio",outfile:"dist/studio-engine.js"}),
  build({...basic,entryPoints:["src/models/transfer.ts"],format:"iife",globalName:"LowStimModelTransfer",outfile:"dist/model-transfer.js"}),
  build({...basic,entryPoints:["src/input/worker.ts"],format:"iife",outfile:"dist/interpret-worker.js"}),
  build({...basic,entryPoints:["src/engine/schema.ts"],format:"esm",platform:"neutral",outfile:"cloud/scene-validation.mjs"}),
]);
