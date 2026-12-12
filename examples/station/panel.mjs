import { operate, accept, undo, validate, revise, selection, updateReadings } from "./operations.mjs";
const el = id => document.getElementById(id);
let log, report, drill, last, pending;
const authored = new Set();
function status(text) { el("status").textContent = text; }
function clear() {
  pending = null;
  el("accept").disabled = true;
}
function on(id, fn, event = "click") {
  el(id).addEventListener(event, async () => {
    try { await fn(); }
    catch (e) { clear(); status(e.message); }
  });
}
function show() {
  clear();
  el("undo").disabled = !last;
  for (const key of ["gap","limit","beats"]) el(key).value = drill[key] ?? "";
  el("current").textContent = [drill.course, drill.clamp, drill.power+" MW"].join(" · ");
  status("Revision "+drill.revision+" · "+el("current").textContent);
}
function projectSelection() {
  const boxes = [...el("events").querySelectorAll("input")];
  const steps = boxes.filter(box => box.checked).map(box => Number(box.value));
  const review = selection(log,steps,el("own").checked);
  boxes.forEach((box,i) => { box.nextSibling.textContent = " " + review.labels[i]; });
  return review.report;
}
function refreshConsent() {
  const previous = report;
  report = null;
  report = projectSelection();
  if (!report || !previous) return;
  const next = updateReadings(drill,previous.drill,report.drill,authored);
  if (next === drill) return;
  drill = next;
  last = null;
  el("proposal").value = "";
  show();
  status("Station readings changed. Review the updated drill before proposing another edit.");
}
function rebuild() {
  authored.clear();
  report = drill = last = null;
  el("proposal").value = "";
  el("undo").disabled = true;
  el("current").textContent = "";
  clear();
  report = projectSelection();
  if (!report) { status("Select at least one step."); return; }
  drill = report.drill;
  show();
  status(log.seat+" · "+report.log.events.length+" steps selected. Review before sharing.");
}
function load(data) {
  const steps = data.events.map(e=>e.step);
  operate("log.reconstruct",{log:data,steps});
  log = data;
  for (const key of ["markdown","selected","own"]) el(key).disabled = false;
  el("own").checked = false;
  el("seat").textContent = log.seat + " · station log";
  el("events").replaceChildren();
  for (const step of steps) {
    const label = document.createElement("label"), box = document.createElement("input");
    box.type = "checkbox"; box.checked = true; box.value = step;
    label.append(box, document.createTextNode(""));
    el("events").append(label);
  }
  rebuild();
}
function preview() {
  const proposal = JSON.parse(el("proposal").value);
  const {diff, before, after} = operate("station.preview",{drill,proposal});
  const changes = diff.map(d=>d.field+" "+d.was+" → "+d.now).join(", ") || "Same plan";
  status(changes+"\n"+before.reason+" ("+before.credits+" cr) → "+after.reason+" ("+after.credits+" cr)");
  pending = proposal;
  el("accept").disabled = after.failed || !diff.length;
}
for (const [key, values] of Object.entries({gap:[4,5,6,7],limit:[5,6],beats:[5,6]})) {
  if (key !== "beats") el(key).add(new Option("?", ""));
  for (const n of values) el(key).add(new Option(n, n));
  on(key, () => {
    if (!drill) throw Error("Select a step first.");
    const value = Number(el(key).value) || null;
    el(key).value = drill[key] ?? "";
    drill = revise(drill, { [key]:value });
    authored.add(key);
    last = null;
    show();
  }, "change");
}
for (const goal of ["cargo","rescue"]) on(goal, () => {
  const {proposal} = operate("scenario.branch",{drill,goal});
  el("proposal").value = JSON.stringify(proposal,null,2);
  preview();
});
on("preview",preview);
on("proposal",clear,"input");
on("accept",()=>{ last=accept(drill,pending); drill=last.current; show(); });
on("undo",()=>{ drill=undo(drill,last); last=null; show(); });
on("events",rebuild,"change");
on("own",refreshConsent,"change");
for (const id of ["load","reopen"]) on(id,async()=>{
  const file=el(id).files[0];
  el(id).value="";
  if (!file || file.size > 262144) throw Error("Choose a JSON file up to 256 KiB.");
  const data=JSON.parse(await file.text());
  if (id==="load") return load(data);
  validate(data,true);
  log = report = null;
  el("events").replaceChildren();
  el("own").checked = false;
  for (const key of ["markdown","selected","own"]) el(key).disabled = true;
  el("seat").textContent = "Drill only · no station attached";
  drill=data; last=null; el("proposal").value=""; show();
},"change");
for (const id of ["markdown","selected","drill"]) on(id,()=>{
  const data=id==="drill"?drill:id==="markdown"?report?.markdown:report?.log;
  if (!data) throw Error("Select a log or open a drill first.");
  const a=document.createElement("a");
  a.download=id+(id==="markdown"?".md":".json");
  a.href=URL.createObjectURL(new Blob([typeof data==="string"?data:JSON.stringify(data,null,2)]));
  a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
});
const sample=await (await fetch("/relay.json")).json();
on("sample",()=>load(sample));
load(sample);
