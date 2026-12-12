// Optional adapter for the browser crossing experiment. Keep rehearsals
// separate from this table. Operators cannot supply a custom result.
import { existsSync } from "node:fs";
import { sector, historyLimit } from "./ledger.mjs";

const file = process.argv[2];
if (!file || !existsSync(file)) throw new Error("Launch or receive a tug in FILE first");
const path = new URL("../crossing/server.mjs", import.meta.url);
if (!existsSync(path)) throw new Error("Install the crossing draft as described in examples/sector/README.md");
const { createTable } = await import(path);
const store = sector(file);
const { active } = store.status();
if (!active || active.history.length >= historyLimit) throw new Error("No playable tug in this sector");

if (active.history.length === historyLimit - 1) {
  console.warn("Final crossing. Tell the crew before play. After this trip the tug stays here and cannot sail again.");
}
const server = createTable({
  escort: active.escort,
  settle(event) { store.finish(active.version, event); },
});
server.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1",
  () => console.log("Sector table listening on port", server.address().port));
