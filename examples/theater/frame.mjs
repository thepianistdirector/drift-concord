// A frame describes evidence the station holder can see. No ship state or seed is inferred.
const allowed = new Map([
  ["Pilot", ["Call gap","Wide","Gap","Follow Wick"]],
  ["Engineer", ["Call limit","3 MW","4 MW","5 MW","6 MW","7 MW"]],
  ["Explorer", ["Recorder","Core"]],
  ["Quartermaster", ["Clamp","Release","Tow Wick"]],
  ["Spotter", ["Mark"]], ["Rigger", ["Tether"]],
]);
const returns = new Set([
  "Recorder only by choice", "Wick in tow. Cold core lost", "Tide missed. Core lost, Wick adrift",
  "Core released for power", "Core window closed", "Recorder and core aboard",
]);

function check(ok) {
  if (!ok) throw new Error("Choose a finished station file or a selection of its original steps.");
}
function only(obj, keys) {
  check(obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).every(key => keys.includes(key)));
}
function result(text, last) {
  if (text === undefined) return null;
  check(typeof text === "string" && text.length < 160 && last.actor === "Pilot" && !last.trip);
  const miss = /^Missed the gap\. Tug diverted to Haven empty\. Gap · [3-7] MW\.$/;
  if (miss.test(text) && last.order === "Gap") return text;
  const match = /^(.+) · (200|460) cr\. (Gap|Wide|Follow Wick) · [3-7] MW\. [1-9][0-9]* beats used\.$/.exec(text);
  check(match && returns.has(match[1]) && match[3] === last.order);
  check((match[1] === "Recorder and core aboard") === (match[2] === "460"));
  return text;
}

export function readStation(data) {
  only(data, ["format","seat","events","outcome"]);
  check(data.format === "drift.station/1" && allowed.has(data.seat));
  check(Array.isArray(data.events) && data.events.length && data.events.length <= 512);
  let previous = 0;
  const events = data.events.map(e => {
    only(e, ["step","actor","order","relief","trip","call","mw"]);
    const { step, actor, order, relief, trip, call, mw } = e;
    check(Number.isSafeInteger(step) && step > previous && typeof relief === "boolean");
    previous = step;
    check(allowed.get(actor)?.includes(order));
    const pilot = actor === "Pilot";
    const valid = n => (pilot || actor === "Engineer") && Number.isInteger(n) && n >= (pilot ? 3 : 5) && n <= 7;
    check(order.startsWith("Call ") ? valid(call) : !("call" in e));
    if ("trip" in e) check(trip === true && pilot && !call);
    if ("mw" in e) check(actor === data.seat && valid(mw) && (!call || call === mw));
    return { step, actor, order, relief, trip, call, mw };
  });
  return { seat:data.seat, events, outcome:result(data.outcome,events.at(-1)) };
}

function visible(event, own) {
  const {mw, ...shared} = event;
  return own && mw ? {...shared, mw} : shared;
}

export function frame(tape, count, own = false) {
  check(Number.isInteger(count) && count >= 0 && count <= tape.events.length && typeof own === "boolean");
  const empty = () => ({ orders:{}, gap:null, limit:null, tripped:null, current:null });
  let state = empty(), previous = 0, missing = false;
  for (let i = 0; i < count; i++) {
    const e = visible(tape.events[i], own);
    if (e.step !== previous + 1) {
      missing = true;
      state = empty();
    }
    previous = e.step;
    state.current = e;
    if (e.actor === "Quartermaster") state.limit = null;
    if (e.actor === "Spotter") state.gap = null;
    if (e.call || e.mw) state[e.actor === "Pilot" ? "gap" : "limit"] = e.call ?? e.mw;
    if (!e.call) state.orders[e.actor] = e.order;
    if (e.trip) {
      state.tripped = true;
      delete state.orders.Engineer;
    }
    if (e.actor === "Pilot" && !e.call && !e.trip) state.tripped = false;
  }
  const gapAhead = count < tape.events.length && tape.events[count].step !== previous + 1;
  return { ...state, missing, gapAhead, seat:tape.seat, outcome:count === tape.events.length ? tape.outcome : null };
}

// This is a checksum of the chosen station view, never an authoritative simulation hash.
export async function fingerprint(tape, own = false) {
  check(typeof own === "boolean");
  const bytes = new TextEncoder().encode(JSON.stringify({
    format:"drift.view/1", seat:tape.seat, events:tape.events.map(e=>visible(e,own)), outcome:tape.outcome,
  }));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
}

// The cursor counts events already played. The event at count is still pending.
export function nextBurn(tape, count, repeat = false) {
  const start = count + Number(repeat);
  return tape.events.findIndex((e,i) => i >= start && e.actor === "Pilot" && !e.call);
}
