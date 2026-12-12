const el = id => document.getElementById(id);
const put = (id, text) => { if (el(id).textContent !== text) el(id).textContent = text; };
const key = sessionStorage.crossing ||= [...crypto.getRandomValues(new Uint8Array(24))]
  .map(x => x.toString(16).padStart(2, "0")).join("");
let cover = "", busy = false, last = "", revision = -1;
let message = "", absence = "", table = "", received = 0;
const recordings = new Map();

async function sync(headers = {}) {
  if (busy) {
    if (Object.keys(headers).length) put("notice", "Waiting for the ship. Try again when connected.");
    return;
  }
  busy = true;
  try {
    const response = await fetch("/table", {
      method: "POST", signal: AbortSignal.timeout(4000),
      headers: { "x-seat-key": key, "x-cover": cover, "x-revision": revision,
        "x-absence": absence, "x-table": table, "x-received": received, ...headers },
    });
    if (!response.ok) {
      message = "The table changed. Check the seats and orders, then try again.";
      last = "";
      return;
    }
    const state = await response.json();
    put("status", state.mine ? "Connected · " + state.mine : "Connected · 4–6 friends");
    if (JSON.stringify(state) !== last) {
      if (cover !== state.seat) cover = absence = "";
      if (table !== state.table) {
        table = state.table;
        received = 0;
        cover = absence = "";
      }
      for (const {run, log} of [...state.previous, state]) {
        if (!log) continue;
        recordings.set(table + ":" + run, {table, run, log});
        received = Math.max(received, run);
      }
      revision = state.revision;
      render(state);
      last = JSON.stringify(state);
    }
  } catch {
    put("status", "Offline · reconnecting…");
    last = "";
  } finally {
    busy = false;
  }
}
function button(id, label, click, selected = false) {
  const node = document.createElement("button");
  node.textContent = label;
  node.onclick = click;
  if (selected) node.className = "selected";
  el(id).append(node);
}

function render(s) {
  const focus = document.activeElement?.textContent;
  const pick = !s.seat;
  put("name", s.seat || "Choose a seat");
  put("run", "RUN " + String(s.run).padStart(2, "0") + (cover ? " / COVERING" : " / CREW TABLE"));
  put("instruction", pick && s.finished ? "This crossing has finished. Wait for the next crew table." : pick ? "Share this page with three friends. Fill the first four seats to bring the recorder home. Spotter and Rigger are optional."
    : s.result || s.reading);
  put("rule", (s.escort ? "Wick remembers your last crew. Follow Wick at 3 MW in 1 beat. "
    : "Tow Wick instead of chilling the core. Choose Core, free 1 MW and allow 1 extra beat for the tow. ") +
    "Gap · 1 beat at the Pilot’s reading or higher. Wide · 3 beats at 3 MW or higher. " +
    "Bring back the recorder for 200 cr. Add the clamped core for 260 cr within " + (s.coreBeats || 5) + " beats.");
  for (const id of ["actions", "crew", "cover", "log"]) el(id).replaceChildren();
  for (const member of s.seats) {
    const { name, status } = member;
    const row = document.createElement("div");
    row.className = "row" + (name === s.seat ? " mine" : "");
    for (const value of [name, [s.orders?.[name], status].filter(Boolean).join(" · ")]) {
      const span = document.createElement("span");
      span.textContent = value;
      row.append(span);
    }
    el("crew").append(row);
    if (pick && !s.finished && status === "Open") button("actions", name, () => sync({ "x-join": name }));
  }
  for (const action of s.actions || []) {
    button("actions", action, () => sync({ "x-order": action }), action === s.orders[s.seat]);
  }
  if (s.log) {
    const label = document.createElement("p");
    label.textContent = "Your replay includes private readings. Save it before refreshing or leaving this tab.";
    el("log").append(label);
    const lines = document.createElement("ol");
    for (const e of s.log.events) {
      const item = document.createElement("li");
      item.textContent = e.actor + (e.relief ? " (cover)" : "") + " · " + e.order +
        (e.call ? " " + e.call + " MW" : "") + (e.mw ? " · instrument " + e.mw + " MW" : "") +
        (e.trip ? " · breaker tripped" : "");
      lines.append(item);
    }
    el("log").append(lines);
  }
  for (const {table, run, log} of recordings.values()) {
    const prefix = table === s.table ? "" : "table " + table.slice(0,8) + " · ";
    const label = !prefix && run === s.run ? "Save " + log.seat + " replay"
      : "Save " + prefix + "run " + run + " · " + log.seat;
    button("log", label, () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(log, null, 2)], { type: "application/json" }));
      a.download = log.seat + "-run-" + run + "-" + table.slice(0,8) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  }
  if (cover) button("cover", "Back to my seat", () => { cover = ""; sync(); });
  for (const name of s.cover) {
    if (name !== cover) button("cover", "Cover " + name, () => { cover = name; absence = s.absences[name]; sync(); });
  }
  put("calls", (s.calls || []).join("  /  "));
  const waiting = s.seat === "Pilot" && s.actions.length === 1 && !s.result;
  put("notice", s.closed ? "Table closed. Ask the operator to host the next crossing." : message || (s.tripped ? "Breaker tripped. Thrust lost. Delay +" + s.trips +
    " beat(s). Set a safe burn and commit again." : waiting ? "Waiting for power, salvage and clamp orders."
    : s.result && s.seat !== "Pilot" ? "The Pilot can start another run." : ""));
  message = "";
  document.querySelectorAll("button").forEach(b => { if (b.textContent === focus) b.focus(); });
  draw(s.orders?.Pilot, s.result, s.tripped);
}

el("invite").onclick = () => {
  const input = document.querySelector("input");
  input.hidden = false;
  input.value = location.origin + "/";
  input.select();
};

// Fixed chart coordinates are presentation only. No ship state is predicted.
function draw(route, result, tripped) {
  const c = document.querySelector("canvas").getContext("2d");
  const mint = "#96efdf", gold = "#ffc287", ink = "#171427";
  c.clearRect(0, 0, 980, 640);
  const haze = c.createRadialGradient(490, 320, 0, 490, 320, 440);
  haze.addColorStop(0, "#51385e");
  haze.addColorStop(1, ink);
  c.fillStyle = haze;
  c.fillRect(0, 0, 980, 640);
  function dot(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  for (let i = 1; i <= 340; i++) dot(i * 821 % 980, i * i * 29 % 637, 1 + i % 3 / 2, "#a49bc1");
  for (let i = 0; i < 56; i++) {
    const y = 174 + (i * 53 % 390);
    if (Math.abs(y - 340) < 45) continue;
    const x = 410 + (i * 47 % 165) + 0.34 * (y - 310);
    dot(x, y, 8 + i % 15, "#382c46");
    dot(x - 3, y - 5, 6 + i % 15, "#866079");
  }
  for (const [name, color, y] of [["Gap", gold, 340], ["Wide", mint, 15]]) {
    c.beginPath();
    c.moveTo(133, 340);
    c.bezierCurveTo(250, y, 715, y, 849, 340);
    c.strokeStyle = color;
    c.lineWidth = route === name ? 9 : 4;
    c.setLineDash(route === name ? [] : [15, 10]);
    c.stroke();
  }
  c.setLineDash([]);
  for (const x of [133, 849]) {
    dot(x, 340, 58, "#343149");
    dot(x, 340, 43, x === 849 ? mint : "#ae7182");
    dot(x, 340, 30, ink);
  }
  // Broken survey array at the wreck and Haven’s radial berths.
  c.save();
  for (const [cx, sides] of [[133, 5], [849, 8]]) {
    c.save();
    c.translate(cx, 340);
    for (let i = 0; i < sides; i++) {
      c.rotate(Math.PI / 4);
      c.fillStyle = cx === 133 ? "#ae7182" : "#87d8ce";
      c.fillRect(-9, 48, 18, 21);
      c.fillStyle = "#544561";
      c.fillRect(-18, 61, 36, 10);
    }
    c.restore();
  }
  c.restore();
  const docked = result && !result.startsWith("Missed");
  const x = docked ? 849 : tripped ? 280 : 133;
  c.fillStyle = tripped ? "#ff8080" : gold;
  c.save();
  c.translate(x, 340);
  c.fill(new Path2D("M-43 -26H6L18 -12H35L51 0L35 12H18L6 26H-43V12H-27V-12H-43Z"));
  c.fillStyle = ink;
  c.fillRect(20, -7, 10, 14);
  c.fillRect(-31, -21, 28, 9);
  c.fillRect(-31, 12, 28, 9);
  c.fillStyle = mint;
  c.fillRect(-53, -23, 7, 9);
  c.fillRect(-53, 14, 7, 9);
  c.restore();
  c.textAlign = "center";
  c.font = "bold 25px monospace";
  for (const [label, left, top, color] of [
    ["WRECK", 133, 443, "#ebcddd"], ["HAVEN", 849, 443, mint],
    ["WIDE · 3", 490, 66, mint], ["GAP · 1", 493, 321, gold],
  ]) {
    c.fillStyle = color;
    c.fillText(label, left, top);
  }
}
sync();
setInterval(() => sync(), 700);
