import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  validateExpeditionManifest,
  type ShipSystemCommand,
} from "@drift-concord/protocol";
import { createTickRunner } from "../src/clock.js";
import {
  canonicalDoorId,
  createShipSystemsState,
  stepShipSystems,
} from "../src/ship-systems.js";

function loadDerelictManifest() {
  const path = resolve(process.cwd(), "content/expeditions/derelict-01.json");
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  const parsed = validateExpeditionManifest(raw);
  if (!parsed.ok) {
    throw new Error(`Unexpected manifest failure: ${parsed.errors.join(", ")}`);
  }
  return parsed.manifest;
}

describe("deterministic ship systems simulation", () => {
  it("trips breakers on reactor overload and stalls subsystems with visible diagnosis until shed and reset", () => {
    const manifest = loadDerelictManifest();
    let state = createShipSystemsState(manifest);
    expect(state.effectiveReactorOutputMw).toBe(10);
    expect(state.breakerTripped).toBe(false);

    // Allocate 12 MW total (> 10 MW reactor capacity)
    state = stepShipSystems(state, [
      { kind: "set_power", subsystem: "propulsion", megawatts: 6 },
      { kind: "set_power", subsystem: "life-support", megawatts: 3 },
      { kind: "set_power", subsystem: "airlock", megawatts: 2 },
      { kind: "set_power", subsystem: "cargo-clamp", megawatts: 1 },
    ]);

    expect(state.breakerTripped).toBe(true);
    expect(state.propulsionThrust).toBe(0);
    expect(state.subsystems.propulsion.status).toBe("stalled");
    expect(state.subsystems.propulsion.diagnosis?.code).toBe("BROWNOUT_OVERLOAD");

    // Resetting without shedding load keeps breakers tripped
    state = stepShipSystems(state, [{ kind: "reset_breakers" }]);
    expect(state.breakerTripped).toBe(true);

    // Shed cargo-clamp + propulsion to <= 10 MW, then reset breakers
    state = stepShipSystems(state, [
      { kind: "set_power", subsystem: "propulsion", megawatts: 4 },
      { kind: "set_power", subsystem: "cargo-clamp", megawatts: 0 },
      { kind: "reset_breakers" },
    ]);

    expect(state.breakerTripped).toBe(false);
    expect(state.subsystems.propulsion.status).toBe("nominal");
    expect(state.propulsionThrust).toBeGreaterThan(0);
  });

  it("drains room oxygen on hull breach and open airlock without silently regenerating reserves", () => {
    const manifest = loadDerelictManifest();
    let state = createShipSystemsState(manifest);
    const initialReserve = state.oxygenReserve;

    // Cut life-support power and open airlock to derelict (40% O2) + breach life-support room
    state = stepShipSystems(state, [
      { kind: "set_power", subsystem: "life-support", megawatts: 0 },
      { kind: "toggle_door", roomA: "airlock", roomB: "derelict-airlock", open: true },
      { kind: "apply_damage", subsystem: "life-support", amount: 50, roomId: "life-support", breachAmount: 2 },
    ]);

    const airlockDoor = state.doors[canonicalDoorId("airlock", "derelict-airlock")];
    expect(airlockDoor?.open).toBe(true);
    expect(state.rooms.airlock!.oxygen).toBeLessThan(100);
    expect(state.rooms["life-support"]!.oxygen).toBeLessThan(100);
    expect(state.rooms["life-support"]!.breachLevel).toBe(2);
    expect(state.oxygenReserve).toBe(initialReserve);

    // Unpowered damaged life-support does not regenerate oxygen
    const o2AfterFirstTick = state.rooms["life-support"]!.oxygen;
    state = stepShipSystems(state, []);
    expect(state.rooms["life-support"]!.oxygen).toBeLessThan(o2AfterFirstTick);
  });

  it("enforces bounded repair using finite parts and exposes diagnosis when parts are exhausted", () => {
    const manifest = loadDerelictManifest();
    let state = createShipSystemsState(manifest, { initialRepairParts: 1 });

    // Damage reactor so output degrades to 6 MW
    state = stepShipSystems(state, [
      { kind: "apply_damage", subsystem: "reactor", amount: 55 },
    ]);
    expect(state.subsystems.reactor.status).toBe("damaged");
    expect(state.effectiveReactorOutputMw).toBe(manifest.ship.degradedReactorCapacity);
    expect(state.subsystems.reactor.diagnosis?.code).toBe("SUBSYSTEM_DAMAGED");

    // Repair takes 3 ticks and consumes 1 repair part on completion
    state = stepShipSystems(state, [{ kind: "repair_subsystem", subsystem: "reactor" }]);
    expect(state.subsystems.reactor.repairProgressTicks).toBe(1);
    expect(state.subsystems.reactor.status).toBe("damaged");

    state = stepShipSystems(state, [{ kind: "repair_subsystem", subsystem: "reactor" }]);
    state = stepShipSystems(state, [{ kind: "repair_subsystem", subsystem: "reactor" }]);
    expect(state.subsystems.reactor.status).toBe("nominal");
    expect(state.effectiveReactorOutputMw).toBe(manifest.ship.reactorCapacity);
    expect(state.repairParts).toBe(0);

    // Next damage cannot be repaired with 0 parts left
    state = stepShipSystems(state, [
      { kind: "apply_damage", subsystem: "propulsion", amount: 60 },
      { kind: "repair_subsystem", subsystem: "propulsion" },
    ]);
    expect(state.subsystems.propulsion.status).toBe("damaged");
    expect(state.subsystems.propulsion.diagnosis?.code).toBe("REPAIR_PARTS_EXHAUSTED");
    expect(state.repairParts).toBe(0);
  });

  it("replays multi-tick ship system command logs to byte-identical state hashes", () => {
    const manifest = loadDerelictManifest();
    const script: Array<readonly ShipSystemCommand[]> = [
      [
        { kind: "set_power", subsystem: "propulsion", megawatts: 4 },
        { kind: "set_power", subsystem: "life-support", megawatts: 3 },
      ],
      [
        { kind: "apply_damage", subsystem: "reactor", amount: 50, roomId: "life-support", breachAmount: 1 },
      ],
      [
        { kind: "set_power", subsystem: "propulsion", megawatts: 2 },
        { kind: "reset_breakers" },
        { kind: "seal_breach", roomId: "life-support" },
      ],
      [{ kind: "repair_subsystem", subsystem: "reactor" }],
      [{ kind: "repair_subsystem", subsystem: "reactor" }],
      [{ kind: "repair_subsystem", subsystem: "reactor" }],
    ];

    const runScenario = () => {
      const runner = createTickRunner({
        seed: 424242,
        initialState: createShipSystemsState(manifest),
        step: (state, cmds) => stepShipSystems(state, cmds),
      });
      for (const tickCmds of script) {
        runner.advanceTick(tickCmds);
      }
      return { state: runner.getState(), hash: runner.getStateHash() };
    };

    const runA = runScenario();
    const runB = runScenario();
    expect(runA.hash).toBe(runB.hash);
    expect(runA.state).toEqual(runB.state);
  });
});
