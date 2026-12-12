// A trusted pair of operators moves one tug between local SQLite stores.
// The digest catches corruption. It does not authenticate an operator.
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
export const historyLimit = 512;

function requireThat(value, reason = "Invalid sector record") {
  if (!value) throw new Error(reason);
}

function exact(value, fields) {
  requireThat(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === fields.length && fields.every(k => Object.hasOwn(value, k)));
}

function uuid(value) {
  requireThat(typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value));
  return value;
}

function settle(previous, event, version) {
  exact(event, ["course", "cargo", "rescued"]);
  const { course, cargo, rescued } = event;
  requireThat(["Gap", "Wide", "Follow Wick"].includes(course));
  requireThat(["empty", "recorder", "core"].includes(cargo) && typeof rescued === "boolean");
  requireThat(!rescued || (!previous.escort && cargo === "recorder"));
  requireThat(course !== "Follow Wick" || previous.escort);
  requireThat(cargo !== "empty" || course === "Gap");
  const items = cargo === "core" ? ["black-box", "nav-core"] : cargo === "recorder" ? ["black-box"] : [];
  return {
    id: previous.id, version: uuid(version), escort: rescued, cargo: [...new Set([...previous.cargo, ...items])],
    history: [...previous.history, { course, cargo, rescued }],
  };
}

const fresh = (id, version) => ({ id:uuid(id), version:uuid(version), escort:false, cargo:[], history:[] });
const digest = record => createHash("sha256").update(JSON.stringify(record)).digest("hex");

function validate(offer) {
  exact(offer, ["format", "transfer", "from", "to", "ship", "digest"]);
  const { format, transfer, from, to, ship } = offer;
  requireThat(format === "drift.relay/1" && uuid(from) !== uuid(to));
  uuid(transfer);
  exact(ship, ["id", "version", "escort", "cargo", "history"]);
  requireThat(Array.isArray(ship.history) && ship.history.length > 0 && ship.history.length <= historyLimit);
  const rebuilt = ship.history.reduce((state, event) => settle(state, event, ship.version),
    fresh(ship.id, ship.version));
  requireThat(ship.escort === rebuilt.escort && Array.isArray(ship.cargo) &&
    JSON.stringify(ship.cargo) === JSON.stringify(rebuilt.cargo));
  requireThat(offer.digest === digest({format, transfer, from, to, ship:rebuilt}), "Damaged offer");
  return rebuilt;
}

export function sector(filename) {
  function transact(fn) {
    const db = new DatabaseSync(filename);
    try {
      db.exec("PRAGMA busy_timeout = 3000; BEGIN IMMEDIATE");
      db.exec("CREATE TABLE IF NOT EXISTS sector (slot INTEGER PRIMARY KEY, state TEXT NOT NULL)");
      const row = db.prepare("SELECT state FROM sector WHERE slot=1").get();
      const state = row ? JSON.parse(row.state) :
        { id:randomUUID(), active:null, pending:null, ready:false, received:{}, confirmed:{} };
      const answer = fn(state);
      db.prepare("INSERT OR REPLACE INTO sector VALUES (1, ?)").run(JSON.stringify(state));
      db.exec("COMMIT");
      return answer;
    } finally {
      // Closing an uncommitted connection rolls back the entire operation.
      db.close();
    }
  }

  return {
    status: () => transact(({id, active, pending, ready}) => ({id, active, destination:pending?.to, ready})),
    launch: () => transact(s => {
      requireThat(!s.active && !s.pending && !Object.keys(s.confirmed).length, "Sector already used");
      s.active = fresh(randomUUID(), randomUUID());
      return s.active;
    }),
    // Only the simulation host may settle a crossing. There is no CLI import of outcomes.
    finish: (version, event) => transact(s => {
      requireThat(s.active && s.active.version === version, "Stale crossing");
      requireThat(s.active.history.length < historyLimit, "Log full");
      s.active = settle(s.active, event, randomUUID());
      s.ready = s.active.history.length < historyLimit;
      return s.active;
    }),
    depart: to => transact(s => {
      requireThat(uuid(to) !== s.id);
      if (s.pending) {
        requireThat(s.pending.to === to, "Another destination is pending");
        return s.pending;
      }
      requireThat(!s.active || s.active.history.length < historyLimit, "Log full. The tug must stay here.");
      requireThat(s.active && s.ready, "No local crossing to send");
      const record = { format:"drift.relay/1", transfer:randomUUID(), from:s.id, to, ship:s.active };
      s.pending = { ...record, digest:digest(record) };
      s.active = null;
      s.ready = false;
      return s.pending;
    }),
    receive: offer => transact(s => {
      const ship = validate(offer);
      requireThat(offer.to === s.id, "Wrong destination");
      const { transfer, digest } = offer;
      const existing = s.received[transfer];
      if (existing) {
        requireThat(existing.digest === digest);
        return existing;
      }
      requireThat(ship.history.length < historyLimit, "Log full. Cannot receive a retired tug.");
      requireThat(!s.active && !s.pending, "Sector occupied");
      s.active = ship;
      s.received[transfer] = { transfer, digest };
      return s.received[transfer];
    }),
    confirm: ack => transact(s => {
      exact(ack, ["transfer", "digest"]);
      const id = uuid(ack.transfer);
      if (s.confirmed[id]) {
        requireThat(s.confirmed[id].digest === ack.digest);
        return s.confirmed[id];
      }
      requireThat(s.pending && s.pending.transfer === id && s.pending.digest === ack.digest, "Wrong receipt");
      s.pending = null;
      s.confirmed[id] = ack;
      return ack;
    }),
  };
}
