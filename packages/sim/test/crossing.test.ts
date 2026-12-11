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
