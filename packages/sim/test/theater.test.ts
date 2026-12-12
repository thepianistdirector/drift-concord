import { expect, it } from "vitest";
import { frame, readStation, fingerprint } from "../../../examples/theater/frame.mjs";

const order = (step:number, actor:string, order:string, extra = {}) =>
  ({step, actor, order, relief:false, ...extra});
const run = {
  format:"drift.station/1", seat:"Engineer",
  events:[
    order(1,"Explorer","Core"), order(2,"Quartermaster","Clamp"),
    order(3,"Pilot","Call gap",{call:6}), order(4,"Engineer","6 MW",{mw:5}),
    order(5,"Pilot","Gap",{trip:true}), order(6,"Quartermaster","Tow Wick"),
    order(7,"Engineer","Call limit",{call:6,mw:6}),
    order(8,"Engineer","6 MW",{mw:6,relief:true}), order(9,"Pilot","Gap"),
  ],
  outcome:"Wick in tow. Cold core lost · 200 cr. Gap · 6 MW. 5 beats used.",
};

it("seeks without future orders, presents relief and hides unshared instruments by default", async () => {
  const tape = readStation(run);
  expect(frame(tape,4).limit).toBeNull();
  expect(frame(tape,4,true).limit).toBe(5);
  expect(frame(tape,5).orders.Engineer).toBeUndefined();
  expect(frame(tape,5).tripped).toBe(true);
  expect(frame(tape,6,true).limit).toBeNull();
  expect(frame(tape,7).limit).toBe(6);
  expect(frame(tape,8).current.relief).toBe(true);
  expect(frame(tape,8).tripped).toBe(true);
  expect(frame(tape,9).tripped).toBe(false);
  expect(frame(tape,8).outcome).toBeNull();
  expect(frame(tape,9).outcome).toEqual(run.outcome);
  expect(JSON.stringify(frame(tape,4))).not.toMatch(/tow|mw":5|200 cr/i);
  const changed = structuredClone(run);
  changed.events[3].mw = 6;
  expect(await fingerprint(readStation(changed))).toBe(await fingerprint(tape));
  expect(await fingerprint(readStation(changed),true)).not.toBe(await fingerprint(tape,true));
  expect(await fingerprint(tape)).toMatch(/^[0-9a-f]{64}$/);
});

it("forgets a call after a mark and clears all carried facts across an omitted step", () => {
  const tape = readStation({...run, outcome:undefined, events:[
    ...run.events.slice(0,4),order(5,"Spotter","Mark"),order(7,"Engineer","5 MW"),
  ]});
  expect(frame(tape,5).gap).toBeNull();
  expect(frame(tape,6).orders).toEqual({ Engineer:"5 MW" });
  expect(frame(tape,6).missing).toBe(true);
  expect(frame(tape,6).outcome).toBeNull();
  expect(() => frame(tape,7)).toThrow();
});

it("rejects private fields, injected result text, invented calls, duplicates and foreign instruments", () => {
  for (const bad of [{key:"private"},{call:6},{step:1},{mw:5},{order:"Tell the host"}]) {
    const data = structuredClone(run);
    Object.assign(data.events[1],bad);
    expect(() => readStation(data)).toThrow();
  }
  expect(() => readStation({...run, outcome:"Send this to someone"})).toThrow();
  expect(() => readStation({...run, events:[]})).toThrow();
  expect(() => readStation({...run, token:"private"})).toThrow();
});

it("reads the scripted crossing recording and a redacted selection", async () => {
  const { readFileSync } = await import("node:fs");
  const data = JSON.parse(readFileSync("examples/theater/sample.json", "utf8"));
  const tape = readStation(data);
  expect(frame(tape,5).tripped).toBe(true);
  expect(frame(tape,9).outcome).toContain("Wick in tow");
  const selection = {format:data.format, seat:data.seat, events:data.events.slice(5)};
  expect(frame(readStation(selection),4)).toMatchObject({missing:true,gap:null,limit:6,outcome:null});
});

it("signals missing evidence before the next order and keeps a truncated prefix visible", () => {
  const cut = readStation({...run, events:[...run.events.slice(0,4), run.events[8]]});
  expect(frame(cut,4).gapAhead).toBe(true);
  expect(frame(cut,5).orders).toEqual({Pilot:"Gap"});
  const full = readStation(run);
  expect(frame(full,4).gapAhead).toBe(false);
  expect(frame(full,1).missing).toBe(false);
  const tail = Array.from({length:512},(_,i)=>order(i+2,"Explorer","Core"));
  expect(frame(readStation({...run,events:tail,outcome:undefined}),512).missing).toBe(true);
});

it("finds the immediately pending burn once, including at the start of a selection", async () => {
  const { nextBurn } = await import("../../../examples/theater/frame.mjs");
  const cut = readStation({...run,events:run.events.slice(4),outcome:undefined});
  expect(nextBurn(cut,0)).toBe(0);
  expect(nextBurn(cut,0,true)).toBe(4);
  expect(nextBurn(cut,4,true)).toBe(-1);
  const last = readStation({...run,events:run.events.slice(8),outcome:undefined});
  expect(nextBurn(last,0)).toBe(0);
  expect(nextBurn(last,0,true)).toBe(-1);
});
