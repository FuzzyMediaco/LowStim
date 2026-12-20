// Compare against the frozen pre-0.5 decision policy on exactly the same ink.
// The sample is now public regression data. Never tune on it or use it as
// evidence of performance on novel artists.
"use strict";
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {createHash} = require("node:crypto");
const {execFileSync} = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const sample = path.join(root, "offline/evaluation/spatial/drawings.ndjson");
const prior = require("../offline/evaluation/spatial/results/prior.json").totals;
assert.equal(createHash("sha256").update(readFileSync(sample)).digest("hex"),
  "f6d8a61da50a4981f1fde439e1acd8e5c4005a5c6b1033b738f02f337be5a13b");
const next = JSON.parse(execFileSync(process.execPath,
  [path.join(root, "tools/quickdraw-eval.cjs"), "--set", sample], {encoding:"utf8"})).totals;
assert.equal(prior.n,392);
assert.equal(next.n,prior.n);
console.log({prior,next});
for(const key of ["clean","rough"]) {
  const a=prior[key], b=next[key];
  assert.ok(b.matched>=a.matched-3, key+" lost more than 3 matches");
  assert.ok(b.classified>0 && b.matched/b.classified>=a.matched/a.classified-.02,
    key+" conditional precision lost over two percentage points");
}
assert.ok(next.clean.matched+next.rough.matched>prior.clean.matched+prior.rough.matched,
  "Total primary matches must improve over 0.4.1");
