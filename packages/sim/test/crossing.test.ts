import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { validateExpeditionManifest } from "@drift-concord/protocol";
import { crossing, act, view } from "../src/crossing.js";
import { hashState } from "../src/clock.js";

const pack = validateExpeditionManifest(JSON.parse(
  readFileSync("content/expeditions/derelict-01.json", "utf8"),
));
if (!pack.ok) throw new Error("Invalid expedition");
const base = { ...crossing(pack.manifest, 1), gap: 6, spare: 5 };
const loaded = act(act(base, "Explorer", "Core"), "Quartermaster", "Clamp");

it("keeps each instrument private until its owner calls the reading", () => {
  expect(view(base, "Pilot").reading).toContain("6 MW");
  expect(view(base, "Engineer").reading).toContain("5 MW");
  expect(view(base, "Explorer").reading).not.toContain("MW");
  expect(view(base, "Pilot")).not.toHaveProperty("spare");
  expect(view(base, "Engineer")).not.toHaveProperty("gap");
  expect(act(base, "Engineer", "Gap")).toBe(base);
  expect(act(loaded, "Pilot", "Gap")).toBe(loaded);
  const called = act(base, "Pilot", "Call gap");
  expect(view(called, "Engineer").calls.join()).toContain("6 MW");
});

it("trips the real breaker, pays for lost time, then returns by wide orbit", () => {
  const trip = act(act(loaded, "Engineer", "6 MW"), "Pilot", "Gap");
  expect(trip.ship.breakerTripped).toBe(true);
  expect(trip.ship.propulsionThrust).toBe(0);
  expect(trip.trips).toBe(1);
  const home = act(act(trip, "Engineer", "3 MW"), "Pilot", "Wide");
  expect(home.ship.breakerTripped).toBe(false);
  expect(home.result).toContain("200 cr");
  expect(act(home, "Pilot", "Gap")).toBe(home);
});

it("changes the outcome with either reading and counts salvage exactly once", () => {
  const fly = (state: typeof loaded) => act(act(state, "Engineer", "5 MW"), "Pilot", "Gap");
  expect(fly(loaded).result).toContain("Missed");
  const clear = { ...loaded, gap: 5 };
  expect(fly(clear).result).toContain("460 cr");
  expect(hashState(fly(clear))).toEqual(hashState(fly(clear)));
  const release = act(loaded, "Quartermaster", "Release");
  expect(act(act(release, "Engineer", "6 MW"), "Pilot", "Gap").result).toContain("200 cr");
  const more = { ...loaded, spare: 6 };
  expect(act(act(more, "Engineer", "6 MW"), "Pilot", "Gap").result).toContain("460 cr");
});

it("trades one cold core for Wick and gives the next crew a new course", () => {
  const start = { ...loaded, spare: 6 };
  const fly = (choice: string) => act(act(act(start, "Quartermaster", choice), "Engineer", "6 MW"), "Pilot", "Gap");
  const keep = fly("Clamp");
  const rescue = fly("Tow Wick");
  expect(keep.result).toContain("460 cr");
  expect(keep.rescued).toBe(false);
  expect(rescue.result).toContain("200 cr");
  expect(rescue.ship.powerAllocationMw["cargo-clamp"]).toBe(0);
  expect(rescue.rescued).toBe(true);
  const next = (saved: boolean) => {
    const other = crossing(pack.manifest, 8, saved);
    return act(act(act(other, "Explorer", "Core"), "Quartermaster", "Clamp"), "Engineer", "3 MW");
  };
  const crew = next(true);
  expect(act(next(false), "Pilot", "Follow Wick").result).toBe("");
  expect(act(crew, "Pilot", "Follow Wick").result).toContain("460 cr");
  expect(act(crew, "Pilot", "Follow Wick").rescued).toBe(false);
});

it("does not award a rescue for an empty clamp, a missed tide or failed course", () => {
  const tow = act(loaded, "Quartermaster", "Tow Wick");
  const ready = act(tow, "Engineer", "3 MW");
  for (const s of [act(ready, "Pilot", "Gap"), act(ready, "Pilot", "Wide"),
    act(act(ready, "Explorer", "Recorder"), "Pilot", "Wide")]) {
    expect(s.rescued).toBe(false);
    expect(s.result).not.toContain("460 cr");
  }
});

it("never publishes an uncalled private reading in the debrief", () => {
  const end = act(act(loaded, "Engineer", "3 MW"), "Pilot", "Wide");
  expect(JSON.stringify(view(end, "Explorer"))).not.toMatch(/safe to 5|6 MW/i);
});

it("gives four people two viable endings from the actual opening seed", () => {
  const first = act(crossing(pack.manifest, 7), "Explorer", "Core");
  const run = (choice: string, power: string, course: string) =>
    act(act(act(first, "Quartermaster", choice), "Engineer", power), "Pilot", course);
  expect(run("Clamp", "3 MW", "Wide").result).toContain("460 cr");
  expect(run("Tow Wick", "6 MW", "Gap").rescued).toBe(true);
  expect(run("Tow Wick", "3 MW", "Wide").rescued).toBe(false);
});

it("runs the HTTP table regressions against the built workspace", async () => {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, ["--test", "examples/crossing/table.test.mjs"], {stdio:"inherit"});
}, 30000);

it("reports the actual manifest payout on the completed turn", () => {
  const ready = act({ ...loaded, core: 300 }, "Engineer", "3 MW");
  const end = act(ready, "Pilot", "Wide");
  expect(end.credits).toBe(500);
  expect(end.result).toContain("500 cr");
  expect(act(ready, "Pilot", "Gap").credits).toBe(0);
});
