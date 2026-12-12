import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";
import { operate, accept, undo } from "../../../examples/station/operations.mjs";

const source = JSON.parse(readFileSync("examples/station/relay.json", "utf8"));
const run = (name, args) => operate(name, args);
const reconstruct = (log = source, steps = [1,2,3,4,5,6]) => run("log.reconstruct", { log, steps });

it("replays relief and exports only selected facts without inferring withheld readings", () => {
  const report = reconstruct();
  expect(report.markdown).toContain("Engineer (cover)");
  expect(report.drill.limit).toBe(5);
  const subset = reconstruct(source, [1,2,3]);
  expect(subset.log.events.map(e => e.step)).toEqual([1,2,3]);
  expect(subset.drill.limit).toBeNull();
  expect(subset.markdown).not.toContain("200 cr");
  expect(JSON.stringify(subset)).not.toContain("6 MW. 4 beats");
  expect(() => run("scenario.branch", { drill: subset.drill, goal: "rescue" })).toThrow(/reading/);
});

it("refuses extra fields, other instruments, stale evidence, and invented calls", () => {
  for (const patch of [{token:"private"}, {mw:5}, {step:1}, {actor:"Guest"}, {call:8}]) {
    const log = structuredClone(source);
    Object.assign(log.events[3], patch);
    expect(() => reconstruct(log)).toThrow();
  }
  const log = structuredClone(source);
  log.events.splice(4,0,{step:5,actor:"Quartermaster",order:"Clamp",relief:false});
  log.events.slice(5).forEach(e => e.step++);
  expect(reconstruct(log,[1,2,3,4,5,6,7]).drill.limit).toBeNull();
  expect(() => run("station.act", {})).toThrow();
});

it("finds opposite endings locally and handles a bad proposal, correction, stale edit and undo", () => {
  const { drill } = reconstruct();
  const a = run("scenario.branch", { drill, goal: "rescue" });
  const b = run("scenario.branch", { drill, goal: "cargo" });
  expect(a.preview.after).toMatchObject({ credits: 200, tow: true });
  expect(b.preview.after).toMatchObject({ credits: 460, tow: false });
  const wrong = { ...b.proposal, change: { course: "Gap", clamp: "Clamp", power: 6 } };
  expect(run("station.preview", { drill, proposal: wrong }).after.reason).toMatch(/breaker/i);
  expect(() => accept(drill, wrong)).toThrow(/breaker/i);
  const corrected = { ...wrong, change: { ...wrong.change, course: "Wide", power: 3 } };
  const edit = accept(drill, corrected);
  expect(edit.current.power).toBe(3);
  expect(() => accept(edit.current, a.proposal)).toThrow(/stale/i);
  expect(() => accept({...drill, limit:6}, a.proposal)).toThrow(/stale/i);
  expect(() => undo({...edit.current, gap:5}, edit)).toThrow(/stale/i);
  expect(undo(edit.current, edit)).toMatchObject({...drill, revision: 3});
  expect(drill.revision).toBe(1);
});

it("the CLI and MCP stdio adapter return the same evidence as the module", () => {
  const args = { log: source, steps: [1,2,3,4,5,6] };
  const call = (mode, input) => spawnSync(process.execPath, ["examples/station/tool.mjs", mode],
    { input, encoding: "utf8", timeout: 5000 }).stdout.trim();
  expect(JSON.parse(call("log.reconstruct", JSON.stringify(args)))).toEqual(reconstruct());
  const lines = [
    { id:1, method:"initialize", params:{protocolVersion:"2025-06-18"} },
    { method:"notifications/initialized" }, { id:2, method:"tools/list" },
    { id:3, method:"tools/call", params:{name:"log.reconstruct",arguments:args} },
    { id:4, method:"tools/call", params:{name:"station.accept",arguments:args} },
  ].map(x=>JSON.stringify({jsonrpc:"2.0", ...x})).join("\n");
  const result=call("--mcp",lines+"\n").split("\n").map(x=>JSON.parse(x));
  expect(result[1].result.tools.every(x=>x.annotations.readOnlyHint)).toBe(true);
  expect(JSON.parse(result[2].result.content[0].text)).toEqual(reconstruct());
  expect(result[3].result.isError).toBe(true);
});

it("does not carry private defaults across a gap in the selected steps", () => {
  const log = structuredClone(source);
  log.events[0] = {step:1, actor:"Engineer",order:"7 MW", relief:false};
  const selected = reconstruct(log,[1,6]);
  expect(selected.drill.power).toBe(3);
});

it("serves the same read contract over loopback and refuses edits", async () => {
  const { spawn } = await import("node:child_process");
  const { once } = await import("node:events");
  const child = spawn(process.execPath, ["examples/station/tool.mjs", "--serve"], {env:{...process.env,PORT:"0"}});
  try {
    const [line] = await once(child.stdout,"data");
    const endpoint = String(line).trim().split(" ").pop()+"/operate";
    const send = (name:string) => fetch(endpoint, {method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({name,args:{log:source,steps:[1,2,3,4,5,6]}})});
    expect(await (await send("log.reconstruct")).json()).toEqual(reconstruct());
    expect((await send("station.accept")).status).toBe(400);
  } finally {child.kill()}
});

it("exports only table readings for a rehearsal and handles a Spotter opening a 3 MW gap", async () => {
  const { training } = await import("../../../examples/station/operations.mjs");
  const { drill } = reconstruct();
  expect(training(drill)).toEqual({ gap:6, limit:5, beats:5 });
  expect(() => training({...drill, token:"no"})).toThrow();
  expect(() => training({...drill, limit:null})).toThrow();
  const log = structuredClone(source);
  log.events[2].call = 3;
  expect(reconstruct(log).drill.gap).toBeNull();
});

it("removes one Spotter mark and never carries an extra tether into a fresh drill", () => {
  const events = [
    {step:1, actor:"Spotter", order:"Mark", relief:false},
    {step:2, actor:"Rigger", order:"Tether", relief:false},
    {step:3, actor:"Pilot", order:"Call gap", call:5, relief:false},
  ];
  const log = {...source, events};
  expect(reconstruct(log,[1,2,3]).drill).toMatchObject({gap:6, beats:5});
  events[2]!.call = 3;
  expect(reconstruct(log,[1,2,3]).drill.gap).toBe(4);
});

it("requires an authored gap if omitted orders could have included a mark", () => {
  const log = structuredClone(source);
  expect(reconstruct(log,[1,3]).drill.gap).toBeNull();
  expect(reconstruct(log,[3]).drill.gap).toBeNull();
});
