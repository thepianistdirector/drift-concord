import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { validateExpeditionManifest } from "@drift-concord/protocol";
import { crossingDemo } from "@drift-concord/sim";
const { act, crossing, instrument, seats, view } = crossingDemo;

const read = name => readFileSync(new URL(name, import.meta.url), "utf8");
const pack = validateExpeditionManifest(JSON.parse(read("../../content/expeditions/derelict-01.json")));
if (!pack.ok) throw new Error("Invalid expedition");
const files = new Map([
  ["/", ["text/html", read("index.html")]],
  ["/deck.js", ["text/javascript", read("deck.js")]],
  ["/style.css", ["text/css", read("style.css")]],
]);

// Single trusted playtest table. No persistent accounts, chat or public hosting.
export function createTable({ escort = false, settle, readings } = {}) {
  const table = randomUUID();
  const crew = new Map();
  let run = 1;
  let revision = 0;
  let log = [];
  let step = 0;
  let generation = 0;
  const pending = new Map();
  function transcript(mine) {
    return {
      format: "drift.station/1", seat: mine, outcome: game.result,
      events: log.map(({ event, mw }) =>
        event.actor === mine && mw !== null ? { ...event, mw } : event),
    };
  }
  let game = crossing(pack.manifest, 7, escort, readings);
  return createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'");
    const file = files.get(req.url);
    if (file && req.method === "GET") {
      res.setHeader("Content-Type", file[0] + "; charset=utf-8");
      return res.end(file[1]);
    }
    const fail = status => { res.writeHead(status); res.end(); };
    if (req.url !== "/table" || req.method !== "POST") return fail(404);
    const key = req.headers["x-seat-key"];
    if (typeof key !== "string" || !/^[a-f0-9]{48}$/.test(key)) return fail(400);
    const received = req.headers["x-table"] === table ? Number(req.headers["x-received"]) : 0;
    if (pending.has(key) && Number.isSafeInteger(received) && received <= run) {
      const remaining = pending.get(key).filter(item => item.run > received);
      if (remaining.length) pending.set(key, remaining);
      else pending.delete(key);
    }
    const now = Date.now();
    const away = seat => now - crew.get(seat).seen > 12000;
    let mine = seats.find(seat => crew.get(seat)?.key === key);
    const join = req.headers["x-join"];
    if (!mine && join) {
      if (game.result || !seats.includes(join) || crew.has(join)) return fail(409);
      crew.set(join, { key, seen: now, generation: ++generation });
      mine = join;
    }
    if (mine) {
      // End the old grant even when the returning player issues no orders.
      if (away(mine)) crew.get(mine).generation = ++generation;
      crew.get(mine).seen = now;
      if (game.result && received === run) crew.get(mine).received = run;
    }
    const cover = !mine || game.result ? [] : seats.slice(0, 4).filter(seat => crew.has(seat) && away(seat));
    const requested = req.headers["x-cover"];
    const absences = Object.fromEntries(cover.map(name => [name, crew.get(name).generation]));
    const relief = cover.includes(requested) && String(absences[requested]) === req.headers["x-absence"];
    let seat = relief ? requested : mine;
    const action = req.headers["x-order"];
    if (action) {
      if (requested && !relief) return fail(409);
      if (!seat || req.headers["x-revision"] !== String(revision)) return fail(409);
      if (!view(game, seat).actions.includes(action)) return fail(400);
      if (action === "Next run" || action === "Pass the helm") {
        if (settle || relief) return fail(409);
        // A disconnected seat can still collect its own finished log after handoff.
        for (const [owner, member] of crew) {
          // A volunteer may have missed the entire debrief. Require fresh cover next run.
          if (action === "Next run") member.generation = ++generation;
          if (member.received === run) continue;
          const queue = pending.get(member.key) ?? [];
          queue.push({run, log:transcript(owner)});
          pending.set(member.key, queue);
        }
        step = 0;
        game = crossing(pack.manifest, 6 + ++run, game.rescued, readings);
        log = [];
        if (action === "Pass the helm") {
          crew.clear();
          revision++;
          res.setHeader("Content-Type", "application/json");
          return res.end(JSON.stringify({ table, revision, run, cover: [], previous: pending.get(key) ?? [],
            seats: seats.map(name => ({ name, status: "Open" })) }));
        }
      } else {
        const before = game;
        const next = act(game, seat, action);
        if (settle && next.result) {
          try {
            settle({ course: action, cargo: next.cargo, rescued: next.rescued });
          } catch {
            return fail(409);
          }
        }
        game = next;
        const event = { step: ++step, actor: seat, order: action, relief: seat !== mine };
        if (action.startsWith("Call ")) event.call = instrument(before, seat);
        if (seat === "Pilot" && game.trips > before.trips) event.trip = true;
        log.push({ event, mw: instrument(before, seat) });
        // Retain a bounded history and signal any missing prefix through the step numbers.
        if (log.length > 512) log.shift();
      }
      revision++;
    }
    res.setHeader("Content-Type", "application/json");
    if (game.result) seat = mine;
    res.end(JSON.stringify({
      table, mine, seat, revision, run, cover: game.result ? [] : cover, absences: game.result ? {} : absences,
      finished: Boolean(game.result), closed: Boolean(settle && game.result),
      seats: seats.map(name => ({ name, status: !crew.has(name) ? "Open" : away(name) ? "Away" : "Aboard" })),
      ...(seat ? view(game, seat) : {}),
      ...(settle && game.result ? { actions: [] } : {}),
      // Never export a covered station's private instrument or a live run.
      log: game.result && mine ? transcript(mine) : undefined,
      previous: pending.get(key) ?? [],
    }));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createTable();
  server.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1",
    () => console.log("Crossing table listening on port", server.address().port));
}
