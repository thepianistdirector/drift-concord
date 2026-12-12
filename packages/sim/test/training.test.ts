import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { validateExpeditionManifest } from "@drift-concord/protocol";
import { createShipSystemsState, hashState, stepShipSystems } from "../src/index.js";

it("opens the training pod and reproduces its ten-tick hash", () => {
  const run = (lowAir = false) => {
    const input = JSON.parse(
      readFileSync("content/expeditions/training-01.json", "utf8"),
    );
    if (lowAir) input.ship.rooms[1].initialOxygen = 30;
    const pack = validateExpeditionManifest(input);
    if (!pack.ok) throw new Error("Bad training pack");
    let ship = createShipSystemsState(pack.manifest);
    for (let i = 0; i < 10; i++) {
      ship = stepShipSystems(ship, i ? [] : [
        { kind: "toggle_door", roomA: "cabin", roomB: "pod", open: true },
      ]);
    }
    expect(ship.tick).toBe(10);
    expect(ship.rooms.pod!.oxygen).toBe(lowAir ? 74 : 79);
    return hashState(ship);
  };
  const hash = run();
  expect(hash).toBe("7cfe1ad5071c7303");
  expect(run()).toBe(hash);
  expect(run(true)).not.toBe(hash);
});
