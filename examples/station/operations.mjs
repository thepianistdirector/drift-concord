// Post-session only. A transcript is evidence offered by its holder, never authority to change a ship.
const orders = new Map([
  ["Pilot", ["Call gap", "Gap", "Wide", "Follow Wick"]],
  ["Engineer", ["Call limit", "3 MW", "4 MW", "5 MW", "6 MW", "7 MW"]],
  ["Quartermaster", ["Clamp", "Release", "Tow Wick"]],
  ["Explorer", ["Core", "Recorder"]], ["Spotter", ["Mark"]], ["Rigger", ["Tether"]],
]);
const number = (n, low, high) => Number.isSafeInteger(n) && n >= low && n <= high;
function check(ok, message = "Invalid station document") {
  if (!ok) throw new Error(message);
}
function fields(obj, allowed) {
  check(obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).every(key => allowed.includes(key)));
}

function describe(e) {
  return `#${e.step} ${e.actor}${e.relief ? " (cover)" : ""} · ${e.order}` +
      (e.call ? ` ${e.call} MW` : "") + (e.mw ? ` · instrument ${e.mw} MW` : "") +
      (e.trip ? " · breaker tripped" : "");
}

function reconstruct({ log, steps, instruments = false }) {
  fields(log, ["format", "seat", "events", "outcome"]);
  check(log.format === "drift.station/1" && orders.has(log.seat));
  check(Array.isArray(log.events) && log.events.length <= 512 && typeof instruments === "boolean");
  check(Array.isArray(steps) && steps.length && steps.length <= 512);
  const chosen = new Set(steps);
  check(chosen.size === steps.length);
  const events = [];
  const lines = ["# " + log.seat + " · selected observations", ""];
  let prev = 0;
  for (const e of log.events) {
    fields(e, ["step", "actor", "order", "call", "mw", "relief", "trip"]);
    check(orders.get(e.actor)?.includes(e.order) && typeof e.relief === "boolean");
    check(number(e.step, prev + 1, Number.MAX_SAFE_INTEGER));
    prev = e.step;
    const pilot = e.actor === "Pilot";
    const valid = value => (pilot || e.actor === "Engineer") && number(value, pilot ? 3 : 5, 7);
    check(e.order.startsWith("Call ") ? valid(e.call) : !("call" in e));
    if ("mw" in e) check(e.actor === log.seat && valid(e.mw) && (!e.call || e.mw === e.call));
    if ("trip" in e) check(pilot && e.trip === true && !e.call);
    if (!chosen.has(e.step)) continue;
    const event = { ...e };
    if (!instruments) delete event.mw;
    events.push(event);
    lines.push("- " + describe(event));
  }
  check(events.length === chosen.size);
  // Rebuild a fresh two-route exercise. Deliberately omit free text, including the original outcome.
  const drill = { format:"drift.drill/1", revision:1, gap:null, limit:null,
    power:3, course:"Wide", clamp:"Clamp", beats:5 };
  const fresh = { ...drill };
  let clampKnown = false, marked = false, previous = 0;
  for (const e of events) {
    if (e.step !== previous + 1) {
      Object.assign(drill, fresh);
      clampKnown = false;
      marked = null; // A missing order may have changed the line.
    }
    previous = e.step;
    if (e.actor === "Quartermaster") {
      drill.clamp = e.order;
      clampKnown = true;
      drill.limit = null;
    }
    if (e.actor === "Spotter") { marked = true; drill.gap = null; }
    if (e.actor === "Pilot") {
      if (marked !== null && (e.mw || e.call)) {
        const base = (e.mw ?? e.call) + Number(marked);
        drill.gap = number(base, 4, 7) ? base : null;
      }
      if (["Wide", "Gap"].includes(e.order)) drill.course = e.order;
    }
    if (e.actor === "Engineer") {
      if (e.order.endsWith(" MW")) drill.power = parseInt(e.order, 10);
      if (clampKnown && (e.mw || e.call)) {
        drill.limit = (e.mw ?? e.call) - Number(drill.clamp !== "Clamp");
        check(number(drill.limit, 5, 6), "Inconsistent grid reading");
      }
    }
    // A tether changes this crossing only. Keep the fresh five-beat default.
  }
  return { log:{ format:log.format, seat:log.seat, events }, markdown:lines.join("\n")+"\n", drill };
}

const editable = ["course", "clamp", "power"];
export function validate(d, partial = false) {
  fields(d, ["format", "revision", "gap", "limit", "beats", ...editable]);
  check(d.format === "drift.drill/1" && number(d.revision, 1, 1e9));
  check((number(d.gap, 4, 7) || (partial && d.gap === null)) &&
    (number(d.limit, 5, 6) || (partial && d.limit === null)), "Missing or invalid reading. Supply an authored value.");
  check(number(d.beats, 5, 6) && number(d.power, 3, 7) && ["Gap", "Wide"].includes(d.course)
    && orders.get("Quartermaster").includes(d.clamp));
}

// An authored rehearsal always starts with a core and no earlier delay or escort.
function simulate(d) {
  const limit = d.limit + Number(d.clamp !== "Clamp");
  const need = d.course === "Gap" ? d.gap : 3;
  const towing = d.clamp === "Tow Wick";
  const cost = (d.course === "Gap" ? 3 : 5) + Number(towing);
  if (d.power > limit) return { reason:"Breaker trips", credits:0, tow:false, failed:true };
  if (d.power < need) return { reason:"Missed the gap", credits:0, tow:false, failed:true };
  const tow = towing && cost <= d.beats;
  const keep = d.clamp === "Clamp" && cost <= d.beats;
  return { credits:keep ? 460 : 200, tow, cost, reason:keep ? "Core aboard" : tow ? "Wick saved" :
    towing ? "Tide missed" : "Core released", failed:false };
}

function same(a, b) {
  validate(a);
  validate(b);
  check(Object.keys(a).every(k => b[k] === a[k]), "Stale proposal. Review the latest drill.");
}
function preview({drill, proposal}) {
  fields(proposal, ["base", "change"]);
  same(drill, proposal.base);
  fields(proposal.change, editable);
  const after = { ...drill, ...proposal.change };
  validate(after);
  const diff = editable.filter(k => after[k] !== drill[k]).map(k => ({ field:k, was:drill[k], now:after[k] }));
  return { diff, before:simulate(drill), after:simulate(after) };
}

// Local goal-directed search over the complete set of 30 legal orders.
// Prefer fewer beats, then lower draw. Never infer an undisclosed instrument.
function branch({drill, goal}) {
  validate(drill);
  check(["cargo", "rescue"].includes(goal));
  const candidates = [];
  for (const course of ["Wide", "Gap"]) for (const clamp of orders.get("Quartermaster")) {
    for (let power = 3; power <= 7; power++) {
      const change = { course, clamp, power };
      const result = simulate({ ...drill, ...change });
      if (goal === "cargo" ? result.credits === 460 : result.tow) candidates.push({change, result});
    }
  }
  check(candidates.length, "No safe plan for that goal in this drill.");
  candidates.sort((a,b) => a.result.cost - b.result.cost || a.change.power - b.change.power);
  const proposal = { base:{ ...drill }, change:candidates[0].change };
  return { proposal, preview:preview({ drill, proposal }) };
}

export const operations = new Map([
  ["log.reconstruct", [reconstruct, ["log", "steps", "instruments"]]],
  ["scenario.branch", [branch, ["drill", "goal"]]],
  ["station.preview", [preview, ["drill", "proposal"]]],
]);
export function operate(name, args) {
  check(operations.has(name), "Unknown read operation");
  const [fn, keys] = operations.get(name);
  fields(args, keys);
  return fn(args);
}

// These are local editor functions. They are intentionally absent from tool dispatch.
export function selection(log, steps, instruments) {
  const report = steps.length ? operate("log.reconstruct",{log,steps,instruments}) : null;
  const visible = new Map(report?.log.events.map(e => [e.step,e]));
  const labels = log.events.map(e => describe(visible.get(e.step) ?? {...e,mw:undefined}));
  return {report,labels};
}
// Consent only affects readings inferred from the selection. An unchanged
// projection keeps the current revision, including any pending edit or undo.
export function updateReadings(drill, before, after, authored) {
  const changed = ["gap","limit"].filter(key => before[key] !== after[key]);
  if (!changed.length) return drill;
  const patch = {};
  for (const key of changed) if (!authored.has(key)) patch[key] = after[key];
  return revise(drill,patch);
}
export function revise(drill, change) {
  validate(drill, true);
  check(drill.revision < 1e9, "Revision limit reached. This drill is read-only.");
  const next = { ...drill, ...change, revision:drill.revision + 1 };
  validate(next, true);
  return next;
}
export function accept(drill, proposal) {
  const {after} = preview({drill, proposal});
  check(!after.failed, after.reason);
  return { previous:{...drill}, current:revise(drill,proposal.change) };
}
export function undo(drill, edit) {
  same(drill, edit.current);
  validate(edit.previous);
  return revise(drill,edit.previous);
}

// Rehearsals never inherit orders, a rescue or seat data.
export function training(drill) {
  validate(drill);
  return { gap:drill.gap, limit:drill.limit, beats:drill.beats };
}
