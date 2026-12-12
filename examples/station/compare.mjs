// Run only in the temporary two-draft checkout described in the README.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { crossing, act } from "@drift-concord/sim";
import { validateExpeditionManifest } from "@drift-concord/protocol";
import { operate, training } from "./operations.mjs";

const pack = validateExpeditionManifest(JSON.parse(readFileSync("content/expeditions/derelict-01.json","utf8")));
assert(pack.ok);
let count = 0;
for (const gap of [4,5,6,7]) for (const limit of [5,6]) for (const beats of [5,6])
for (const course of ["Gap","Wide"]) for (const clamp of ["Clamp","Tow Wick","Release"])
for (const power of [3,4,5,6,7]) {
  const drill = {format:"drift.drill/1", revision:1, gap, limit, beats, course, clamp, power};
  const {after} = operate("station.preview",{drill, proposal:{base:drill,change:{}}});
  const start = crossing(pack.manifest, 7, false, training(drill));
  const orders = [["Explorer","Core"],["Quartermaster",clamp],["Engineer",power+" MW"],["Pilot",course]];
  const end = orders.reduce((s,[seat,order]) => act(s,seat,order), start);
  const credits = end.cargo === "core" ? 460 : end.cargo === "recorder" ? 200 : 0;
  assert.deepEqual([after.credits,after.tow,after.reason === "Breaker trips"],
    [credits,end.rescued,Boolean(end.trips)], JSON.stringify(drill));
  count++;
}
console.log(count, "plans checked against the crossing");
