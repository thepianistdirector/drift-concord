import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";

async function table(t) {
  const server = spawn(process.execPath, ["examples/crossing/server.mjs"], {
    env: { ...process.env, PORT: "0", HOST: "127.0.0.1" },
  });
  t.after(() => server.kill());
  const [line] = await once(server.stdout, "data");
  const port = Number(String(line).trim().split(" ").pop());
  return client(port);
}

function client(port) {
  const keys = Array.from({ length: 8 }, () => randomBytes(24).toString("hex"));
  let revision = 0;
  async function send(i, order = "", join = "", status = 200, version = revision, extra = {}) {
    const response = await fetch(`http://127.0.0.1:${port}/table`, {
      method: "POST",
      headers: { "x-seat-key": keys[i], "x-order": order, "x-join": join, "x-revision": version, ...extra },
    });
    assert.equal(response.status, status);
    if (response.ok) {
      const state = await response.json();
      revision = state.revision;
      return state;
    }
  }
  return send;
}

test("four seats, a rejected stale burn, a failed gap and a clean second run", async t => {
  const send = await table(t);
  const seats = ["Pilot", "Engineer", "Explorer", "Quartermaster"];
  for (const [i, name] of seats.entries()) assert.equal((await send(i, "", name)).mine, name);
  await send(4, "", "Pilot", 409);
  await send(2, "Gap", "", 400);
  await send(1, "5 MW");
  await send(2, "Core");
  await send(3, "Clamp");
  await send(0, "Gap", "", 409, 0);
  const miss = await send(0, "Gap");
  assert.match(miss.result, /Missed/);
  assert.equal((await send(2)).result, miss.result);
  assert.equal((await send(0, "Next run")).run, 2);
  await send(1, "5 MW");
  await send(2, "Core");
  await send(3, "Clamp");
  const home = await send(0, "Gap");
  assert.match(home.result, /460 cr/);
  assert.deepEqual(home.log.events.map(e => e.step), [1,2,3,4]);
  assert.equal((await send(2)).previous[0].log.seat, "Explorer");
  for (const i of seats.keys()) assert.equal((await send(i)).result, home.result);
});

test("a fresh crew inherits a route but no seat history or private numbers", async t => {
  const send = await table(t);
  const seats = ["Pilot", "Engineer", "Explorer", "Quartermaster"];
  for (const [i, name] of seats.entries()) await send(i, "", name);
  await send(2, "Core");
  await send(3, "Tow Wick");
  await send(1, "6 MW");
  assert.equal((await send(2)).log, undefined);
  const home = await send(0, "Gap");
  assert.match(home.result, /Wick.*200 cr/);
  const station = (await send(2)).log;
  assert.equal(station.seat, "Explorer");
  assert.equal(station.events.length, 4);
  assert.doesNotMatch(JSON.stringify(station), /safe to|needed|x-seat|spare|session|seed/i);
  assert.equal((await send(0, "Pass the helm")).mine, undefined);
  const late = await send(1);
  assert.equal(late.log, undefined);
  assert.equal(late.previous[0].log.seat, "Engineer");
  assert.equal((await send(1,"","",200,undefined,{"x-table":late.table,"x-received":"1"})).previous.length,0);
  for (const [i, name] of seats.entries()) await send(i + 4, "", name);
  await send(6, "Core");
  await send(7, "Clamp");
  await send(5, "3 MW");
  const second = await send(4, "Follow Wick");
  assert.match(second.result, /460 cr/);
  assert.deepEqual(second.previous, []);
  assert.equal(second.log.events[0].step, 1);
});

test("a host can reject a stale finish, commit once and pass only the public outcome", async t => {
  const { createTable } = await import("./server.mjs");
  const results = [];
  let locked = true;
  const server = createTable({ escort:true, settle(event) {
    if (locked) throw new Error("Stale");
    results.push(event);
  } });
  server.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const send = client(server.address().port);
  for (const [i, name] of ["Pilot","Engineer","Explorer","Quartermaster"].entries()) await send(i,"",name);
  await send(2, "Core");
  await send(3, "Clamp");
  await send(1, "3 MW");
  await send(0, "Follow Wick", "", 409);
  assert.equal((await send(2)).log, undefined);
  locked = false;
  assert.deepEqual((await send(0, "Follow Wick")).actions, []);
  assert.equal((await send(1)).closed, true);
  await send(0, "Next run", "", 409);
  assert.deepEqual(results, [{course:"Follow Wick", cargo:"core", rescued:false}]);
});

test("authored instruments stay separate and do not commit the author's choice", async t => {
  const {createTable} = await import("./server.mjs");
  assert.throws(() => createTable({readings:{gap:1,limit:6,beats:5}}));
  const server = createTable({readings:{gap:7,limit:6,beats:6}});
  t.after(()=>server.close());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const send = client(server.address().port);
  const pilot = await send(0,"","Pilot");
  assert.match(pilot.reading, /7 MW/);
  assert.equal(pilot.coreBeats, 6);
  assert.deepEqual(pilot.orders, {});
  assert.match((await send(1,"","Engineer")).reading, /6 MW/);
});

async function timedTable(t) {
  const {createTable} = await import("./server.mjs");
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const server = createTable();
  server.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const send = client(server.address().port);
  for (const [i, name] of ["Pilot","Engineer","Explorer","Quartermaster"].entries()) await send(i,"",name);
  return {send, expire() { now += 12001; }};
}

test("a stale cover order cannot survive a quiet return and second absence", async t => {
  const {send,expire} = await timedTable(t);
  expire();
  const state = await send(0);
  const aid = s => ({ "x-cover":"Engineer", "x-absence":String(s.absences?.Engineer) });
  assert.equal((await send(0,"","",200,undefined,aid(state))).seat,"Engineer");
  await send(1);
  expire();
  await send(0,"6 MW","",409,state.revision,aid(state));
  assert.equal((await send(0,"","",200,undefined,aid(state))).seat,"Pilot");
  const fresh = await send(0);
  assert.equal(fresh.orders.Engineer, undefined);
  await send(0,"5 MW","",200,undefined,aid(fresh));
  assert.equal((await send(1)).orders.Engineer,"5 MW");
});

test("a finished table refuses late joins and freezes relief", async t => {
  const {send,expire} = await timedTable(t);
  await send(2,"Core"); await send(3,"Clamp"); await send(1,"3 MW");
  expire();
  const absence = (await send(0)).absences?.Engineer;
  await send(0,"Wide");
  await send(4,"","Spotter",409);
  const state = await send(0,"","",200,undefined,{"x-cover":"Engineer","x-absence":String(absence)});
  assert.equal(state.seat,"Pilot");
  assert.deepEqual(state.cover,[]);
  assert.doesNotMatch(state.reading,/Safe limit/);
  assert.equal((await send(4)).log,undefined);
});

test("a relief Pilot may finish but cannot discard the crew's logs", async t => {
  const {send,expire} = await timedTable(t);
  await send(2,"Core"); await send(3,"Clamp"); await send(1,"3 MW");
  expire();
  const aid = {"x-cover":"Pilot","x-absence":String((await send(1)).absences?.Pilot)};
  const finish = await send(1,"Wide","",200,undefined,aid);
  assert.equal(finish.seat,"Engineer");
  for (const action of ["Next run","Pass the helm"]) await send(1,action,"",409,undefined,aid);
  await send(0,"Pass the helm");
  assert.equal((await send(2)).previous[0].log.seat,"Explorer");
});

test("513 orders retain 512 with the real missing prefix", async t => {
  const send = await table(t);
  for (const [i,name] of ["Pilot","Engineer","Explorer","Quartermaster"].entries()) await send(i,"",name);
  for (let i=0;i<509;i++) await send(0,"Call gap");
  await send(2,"Core"); await send(3,"Clamp"); await send(1,"3 MW");
  const events = (await send(0,"Wide")).log.events;
  assert.deepEqual([events.length, events[0].step, events.at(-1).step], [512,2,513]);
});

test("a previous table's run 1 receipt cannot discard a new transcript", async t => {
  const old = await table(t);
  for (const [i, name] of ["Pilot","Engineer","Explorer","Quartermaster"].entries()) await old(i,"",name);
  await old(1,"3 MW");
  await old(2,"Core");
  await old(3,"Clamp");
  await old(0,"Wide");
  const earlier = (await old(1)).table;
  assert.ok(earlier);
  const send = await table(t);
  const stale = {"x-table":earlier, "x-received":"1"};
  for (const [i, name] of ["Pilot","Engineer","Explorer","Quartermaster"].entries())
    await send(i,"",name,200,undefined,stale);
  await send(1,"3 MW");
  await send(2,"Core");
  await send(3,"Clamp");
  await send(0,"Wide");
  await send(0,"Next run");
  const late = await send(1,"","",200,undefined,stale);
  assert.equal(late.previous.length,1);
  assert.equal(late.previous[0].log.seat,"Engineer");
  assert.notEqual(late.table,earlier);
  assert.deepEqual((await send(1,"","",200,undefined,{...stale,"x-table":late.table})).previous,[]);
});

test("cover expires across runs even if the volunteer misses the entire debrief", async t => {
  const {send,expire} = await timedTable(t);
  await send(2,"Core"); await send(3,"Clamp"); await send(1,"3 MW");
  expire();
  const cover = state => ({"x-cover":"Engineer","x-absence":String(state.absences.Engineer)});
  const prior = cover(await send(2));
  assert.equal((await send(2,"","",200,undefined,prior)).seat,"Engineer");
  await send(0,"Wide");
  await send(0,"Next run");
  const back = await send(2,"","",200,undefined,prior);
  assert.equal(back.run,2);
  assert.equal(back.seat,"Explorer");
  assert.doesNotMatch(back.reading,/Safe limit/);
  await send(2,"3 MW","",409,back.revision,prior);
  assert.equal((await send(2,"3 MW","",200,back.revision,cover(back))).seat,"Engineer");
});
