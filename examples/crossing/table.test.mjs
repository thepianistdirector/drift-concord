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
  async function send(i, order = "", join = "", status = 200, version = revision) {
    const response = await fetch(`http://127.0.0.1:${port}/table`, {
      method: "POST",
      headers: { "x-seat-key": keys[i], "x-order": order, "x-join": join, "x-revision": version },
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
  assert.equal((await send(1)).log, undefined);
  for (const [i, name] of seats.entries()) await send(i + 4, "", name);
  await send(6, "Core");
  await send(7, "Clamp");
  await send(5, "3 MW");
  assert.match((await send(4, "Follow Wick")).result, /460 cr/);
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
