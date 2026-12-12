import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { sector } from "../../../examples/sector/ledger.mjs";

const root = () => mkdtempSync(join(tmpdir(), "drift-test-"));
const tow = { course:"Gap", cargo:"recorder", rescued:true };
const core = { course:"Follow Wick", cargo:"core", rescued:false };

it("retries departure, receipt and lost acknowledgement with exactly one usable tug", () => {
  const dir = root();
  const a = () => sector(join(dir,"a.db"));
  const b = () => sector(join(dir,"b.db"));
  const c = () => sector(join(dir,"c.db"));
  const initial = a().launch();
  const saved = a().finish(initial.version, tow);
  expect(saved.escort).toBe(true);
  expect(saved.cargo).toEqual(["black-box"]);
  const dest = b().status().id;
  const offer = a().depart(dest);
  expect(a().status().active).toBeNull();
  expect(a().depart(dest)).toEqual(offer);
  expect(() => a().depart(c().status().id)).toThrow();
  expect(() => c().receive(offer)).toThrow();
  const ack = b().receive(offer);
  expect(b().status().active).toEqual(saved);
  expect(b().receive(offer)).toEqual(ack);
  expect(() => a().finish(saved.version,core)).toThrow();
  expect(() => a().launch()).toThrow();
  expect(() => a().confirm({...ack,digest:"0".repeat(64)})).toThrow();
  expect(a().confirm(ack)).toEqual(a().confirm(ack));
  const next = b().finish(saved.version,core);
  expect(next.escort).toBe(false);
  expect(next.cargo).toEqual(["black-box","nav-core"]);
  expect(next.history.map(x=>x.course)).toEqual(["Gap","Follow Wick"]);
  expect(() => b().finish(next.version,core)).toThrow();
  const onward = b().depart(c().status().id);
  c().receive(onward);
  expect(b().receive(offer)).toEqual(ack);
  expect([a(),b(),c()].map(s=>s.status().active)).toEqual([null,null,next]);
});

it("rejects private logs, damaged offers, illegal rewards and competing snapshots atomically", () => {
  const dir = root();
  const source = sector(join(dir,"a.db"));
  const dest = sector(join(dir,"b.db"));
  const initial = source.launch();
  expect(() => source.finish(initial.version,core)).toThrow();
  expect(() => source.finish(initial.version,{...tow,cargo:"core"})).toThrow();
  expect(() => source.finish(initial.version,{...tow,token:"test"})).toThrow();
  const saved = source.finish(initial.version,{...tow,rescued:false});
  expect(saved.escort).toBe(false);
  expect(() => source.finish(initial.version,tow)).toThrow();
  const before = dest.status();
  const offer = source.depart(before.id);
  expect(() => dest.receive({format:"drift.station/1"})).toThrow();
  expect(() => dest.receive({...offer,ship:{...offer.ship,escort:true}})).toThrow();
  expect(dest.status()).toEqual(before);
  dest.launch();
  expect(() => dest.receive(offer)).toThrow();
  expect(source.depart(before.id)).toEqual(offer);
});

it("requires one local crossing per hop and rejects a stale table after a round trip", () => {
  const dir = root();
  const a = sector(join(dir,"a.db"));
  const b = sector(join(dir,"b.db"));
  const first = a.launch();
  expect(() => a.depart(b.status().id)).toThrow();
  const saved = a.finish(first.version,tow);
  const address = a.status().id;
  expect(() => a.depart(address)).toThrow();
  const offer = a.depart(b.status().id);
  const ack = b.receive(offer);
  expect(() => b.depart(address)).toThrow();
  const next = b.finish(saved.version,core);
  const returning = b.depart(address);
  expect(() => a.receive(returning)).toThrow();
  a.confirm(ack);
  b.confirm(a.receive(returning));
  expect(a.status().active).toEqual(next);
  expect(() => a.finish(saved.version,tow)).toThrow();
  expect(a.confirm(ack)).toEqual(ack);
  expect(a.status().active).toEqual(next);
});

it("recovers an interrupted handoff across fresh CLI processes without importing a forged result", () => {
  const dir = root();
  const a = join(dir, "a.db");
  const b = join(dir, "b.db");
  const call = (db: string, args: string[], input = {}) => {
    const result = spawnSync(process.execPath, ["examples/sector/tool.mjs", db, ...args],
      { encoding:"utf8", input:JSON.stringify(input) });
    if (result.status !== 0) throw new Error(result.stderr);
    return JSON.parse(result.stdout);
  };
  const tug = call(a, ["launch"]);
  expect(() => call(a, ["finish"], tow)).toThrow();
  const saved = sector(a).finish(tug.version, tow);
  const to = call(b, ["status"]).id;
  const offer = call(a, ["depart", to]);
  call(b, ["receive"], offer);
  const ack = call(b, ["receive"], call(a, ["depart", to]));
  call(a, ["confirm"], ack);
  expect(call(a, ["status"]).active).toBeNull();
  expect(call(b, ["status"]).active).toEqual(saved);
});

it("allows transfer at 511, then retains a terminal rescue without locking the sender", () => {
  const dir = root();
  const a = sector(join(dir,"a.db"));
  const b = sector(join(dir,"b.db"));
  let ship = a.launch();
  for (let i = 0; i < 511; i++) ship = a.finish(ship.version, {...tow,rescued:false});
  const offer = a.depart(b.status().id);
  a.confirm(b.receive(offer));
  expect(b.status().active.history).toHaveLength(511);
  const final = b.finish(ship.version,tow);
  expect(final.history).toHaveLength(512);
  expect(final.escort).toBe(true);
  expect(() => b.depart(a.status().id)).toThrow(/full/);
  expect(b.status()).toMatchObject({active:final, ready:false});
  expect(b.status().destination).toBeUndefined();
  expect(a.status().active).toBeNull();
  expect(() => b.finish(final.version,core)).toThrow(/full/);
}, 30000);
