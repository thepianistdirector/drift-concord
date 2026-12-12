import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { validateExpeditionManifest } from "@drift-concord/protocol";
import { act, crossing, instrument, seats, view } from "@drift-concord/sim";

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
  const crew = new Map();
  let run = 1;
  let revision = 0;
  let log = [];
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
    const now = Date.now();
    const away = seat => now - crew.get(seat).seen > 12000;
    let mine = seats.find(seat => crew.get(seat)?.key === key);
    const join = req.headers["x-join"];
    if (!mine && join) {
      if (!seats.includes(join) || crew.has(join)) return fail(409);
      crew.set(join, { key, seen: now });
      mine = join;
    }
    if (mine) {
      crew.get(mine).seen = now;
    }
    const cover = seats.slice(0, 4).filter(seat => crew.has(seat) && away(seat));
    const requested = req.headers["x-cover"];
    const seat = mine && cover.includes(requested) ? requested : mine;
    const action = req.headers["x-order"];
    if (action) {
      if (requested && requested !== seat) return fail(409);
      if (!seat || req.headers["x-revision"] !== String(revision)) return fail(409);
      if (!view(game, seat).actions.includes(action)) return fail(400);
      if (action === "Next run" || action === "Pass the helm") {
        if (settle) return fail(409);
        game = crossing(pack.manifest, 6 + ++run, game.rescued, readings);
        log = [];
        if (action === "Pass the helm") {
          crew.clear();
          revision++;
          res.setHeader("Content-Type", "application/json");
          return res.end(JSON.stringify({ revision, run, cover: [],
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
        const event = { step: revision + 1, actor: seat, order: action, relief: seat !== mine };
        if (action.startsWith("Call ")) event.call = instrument(before, seat);
        if (seat === "Pilot" && game.trips > before.trips) event.trip = true;
        log.push({ event, mw: instrument(before, seat) });
        // Retain a bounded history and signal any missing prefix through the step numbers.
        if (log.length > 512) log.shift();
      }
      revision++;
    }
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({
      mine, seat, revision, run, cover: mine ? cover : [],
      seats: seats.map(name => ({ name, status: !crew.has(name) ? "Open" : away(name) ? "Away" : "Aboard" })),
      ...(seat ? view(game, seat) : {}),
      ...(settle && game.result ? { actions: [] } : {}),
      // Never export a covered station's private instrument or a live run.
      log: game.result && mine ? {
        format: "drift.station/1", seat: mine, outcome: game.result,
        events: log.map(({ event, mw }) =>
          event.actor === mine && mw !== null ? { ...event, mw } : event),
      } : undefined,
    }));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createTable();
  server.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1",
    () => console.log("Crossing table listening on port", server.address().port));
}
