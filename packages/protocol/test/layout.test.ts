import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";
import { validateExpeditionManifest } from "../src/index.js";

const load = () => JSON.parse(readFileSync("content/expeditions/derelict-01.json", "utf8"));
const cases: [string, string, (rooms: { id: string; stations: string[]; neighbors: string[] }[]) => void][] = [
  ["unknown neighbor", "ship.rooms[0].neighbors", rooms => rooms[0]!.neighbors.push("lost")],
  ["missing reverse door", "ship.rooms[0].neighbors", rooms => rooms[1]!.neighbors.shift()],
  ["duplicate room", "ship.rooms[1].id", rooms => { rooms[1]!.id = "bridge"; }],
  ["duplicate station", "ship.rooms[1].stations[1]", rooms => rooms[1]!.stations.push("helm")],
  ["disconnected wreck", "ship.rooms[0]", rooms => {
    rooms[5]!.neighbors.pop();
    rooms[6]!.neighbors.shift();
    rooms.unshift(...rooms.splice(6));
  }],
];

it.each(cases)("reports %s at %s", (_, path, breakLayout) => {
  const pack = load();
  breakLayout(pack.ship.rooms);
  const result = validateExpeditionManifest(pack);
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.errors.map(e => e.path)).toContain(path);
});

it.each(["missing.json", "README.md"])("exits 2 for %s", file => {
  const result = spawnSync(process.execPath, ["packages/protocol/pack-check.mjs", file], { encoding: "utf8" });
  expect(result.status).toBe(2);
  expect(result.stderr).toContain(file);
  expect(result.stderr).not.toContain("Error:");
});

it("prints one line per issue and returns 1 for invalid JSON data", () => {
  const result = spawnSync(process.execPath, ["packages/protocol/pack-check.mjs", "package.json"], {
    encoding: "utf8",
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/^schemaVersion: /m);
  expect(result.stderr).toMatch(/^ship: /m);
});

it.each(["derelict-01", "training-01"])("accepts %s on the CLI", id => {
  const result = spawnSync(process.execPath, ["packages/protocol/pack-check.mjs",
    "content/expeditions/" + id + ".json"], {encoding:"utf8"});
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toBe("Valid expedition: " + id);
});

it("keeps terminal control characters out of layout diagnostics", async () => {
  const {mkdtempSync, writeFileSync} = await import("node:fs");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const file = join(mkdtempSync(join(tmpdir(),"drift-layout-")), "bad.json");
  const pack = load();
  pack.ship.rooms[0].neighbors.push("lost\u001b[31m\u0007\u009b\u202e\u2066");
  writeFileSync(file, JSON.stringify(pack));
  const result = spawnSync(process.execPath, ["packages/protocol/pack-check.mjs", file], {encoding:"utf8"});
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("lost");
  expect(result.stderr).not.toMatch(/[\u001b\u0007\u009b\u202e\u2066]/);
});

it("reports the disconnected wreck even when the first ship room has no ID", () => {
  const pack = load();
  const rooms = pack.ship.rooms;
  rooms[5].neighbors.pop();
  rooms[6].neighbors.shift();
  rooms.unshift({ ...rooms[0], id:"", stations:[], neighbors:[] });
  const result = validateExpeditionManifest(pack);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.errors.map(e => e.path)).toContain("ship.rooms[0].id");
    expect(result.errors).toContainEqual({
      path:"ship.rooms[7]", message:'Room "derelict-airlock" is unreachable from "bridge"',
    });
  }
});
