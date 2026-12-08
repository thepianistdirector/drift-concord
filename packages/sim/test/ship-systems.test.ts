import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  validateExpeditionManifest,
  type ShipSystemCommand,
} from "@drift-concord/protocol";
import { hashState, replay, type TimestampedCommand } from "../src/clock.js";
import {
  canonicalDoorId,
  createShipSystemsState,
  MAX_BREACH_LEVEL,
  MIN_OPERATING_POWER_MW,
  stepShipSystems,
} from "../src/ship-systems.js";

function loadDerelictManifest() {
  const path = resolve(process.cwd(), "content/expeditions/derelict-01.json");
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  const parsed = validateExpeditionManifest(raw);
  if (!parsed.ok) {
    throw new Error(
      `Unexpected manifest failure: ${parsed.errors.map((e) => `${e.path}: ${e.message}`).join(", ")}`,
    );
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

  it("drains room oxygen on breach/open airlock and consumes finite oxygenReserve only when life-support runs", () => {
    const manifest = loadDerelictManifest();
    let state = createShipSystemsState(manifest);
    const initialReserve = state.oxygenReserve;

    // Cut life-support power, open airlock to derelict (40% O2), breach life-support room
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

    // Close airlock, seal breach, repair life-support, restore power -> replenishes from reserve
    state = stepShipSystems(state, [
      { kind: "toggle_door", roomA: "airlock", roomB: "derelict-airlock", open: false },
      { kind: "seal_breach", roomId: "life-support" },
      { kind: "set_power", subsystem: "life-support", megawatts: 2 },
      { kind: "repair_subsystem", subsystem: "life-support" },
    ]);
    state = stepShipSystems(state, [{ kind: "repair_subsystem", subsystem: "life-support" }]);
    const o2BeforeRestore = state.rooms["life-support"]!.oxygen;
    state = stepShipSystems(state, [{ kind: "repair_subsystem", subsystem: "life-support" }]);
    expect(state.rooms["life-support"]!.breachLevel).toBe(0);
    expect(state.rooms["life-support"]!.oxygen).toBeGreaterThan(o2BeforeRestore);
    expect(state.oxygenReserve).toBeLessThan(initialReserve);
  });

  it("enforces bounded repair using finite parts and refuses breach seals or repairs when parts are exhausted", () => {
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

    // Next damage & breach cannot be repaired with 0 parts left
    state = stepShipSystems(state, [
      { kind: "apply_damage", subsystem: "propulsion", amount: 60, roomId: "bridge", breachAmount: 1 },
      { kind: "repair_subsystem", subsystem: "propulsion" },
      { kind: "seal_breach", roomId: "bridge" },
    ]);
    expect(state.subsystems.propulsion.status).toBe("damaged");
    expect(state.subsystems.propulsion.diagnosis?.code).toBe("REPAIR_PARTS_EXHAUSTED");
    expect(state.rooms.bridge!.breachLevel).toBe(1);
    expect(state.repairParts).toBe(0);
  });

  it("replays multi-tick ship system command logs to identical state hashes", () => {
    const manifest = loadDerelictManifest();
    const log: readonly TimestampedCommand<ShipSystemCommand>[] = [
      { tick: 1, command: { kind: "set_power", subsystem: "propulsion", megawatts: 4 } },
      { tick: 1, command: { kind: "set_power", subsystem: "life-support", megawatts: 3 } },
      {
        tick: 2,
        command: {
          kind: "apply_damage",
          subsystem: "reactor",
          amount: 50,
          roomId: "life-support",
          breachAmount: 1,
        },
      },
      { tick: 3, command: { kind: "set_power", subsystem: "propulsion", megawatts: 2 } },
      { tick: 3, command: { kind: "reset_breakers" } },
      { tick: 3, command: { kind: "seal_breach", roomId: "life-support" } },
      { tick: 4, command: { kind: "repair_subsystem", subsystem: "reactor" } },
      { tick: 5, command: { kind: "repair_subsystem", subsystem: "reactor" } },
      { tick: 6, command: { kind: "repair_subsystem", subsystem: "reactor" } },
    ];

    const opts = {
      seed: 424242,
      initialState: createShipSystemsState(manifest),
      step: (state: ReturnType<typeof createShipSystemsState>, cmds: readonly ShipSystemCommand[]) =>
        stepShipSystems(state, cmds),
    };

    const runA = replay(opts, log, 6);
    const runB = replay(opts, log, 6);
    expect(runA.hash).toBe(runB.hash);
    expect(runA.state).toEqual(runB.state);
    expect(runA.state.subsystems.reactor.status).toBe("nominal");
    expect(runA.state.rooms["life-support"]!.breachLevel).toBe(0);
    expect(runA.state.repairParts).toBe(2);

    // Stepping tick by tick reaches the same hash as replay().
    let manual = opts.initialState;
    for (let t = 1; t <= 6; t++) {
      manual = stepShipSystems(
        manual,
        log.filter((e) => e.tick === t).map((e) => e.command),
      );
    }
    expect(hashState(manual)).toBe(runA.hash);

    // A single changed input whose effect persists changes the hash.
    // (Life-support power is never set again, unlike propulsion, which tick 3 overwrites.)
    const mutated = log.map((e, i) =>
      i === 1 ? { tick: 1, command: { kind: "set_power", subsystem: "life-support", megawatts: 2 } as const } : e,
    );
    expect(replay(opts, mutated, 6).hash).not.toBe(runA.hash);
  });

  it("conserves total oxygen through open doors when nothing drains or replenishes it", () => {
    const manifest = loadDerelictManifest();
    let state = createShipSystemsState(manifest);
    state = stepShipSystems(state, [
      { kind: "set_power", subsystem: "life-support", megawatts: 0 },
      { kind: "toggle_door", roomA: "airlock", roomB: "derelict-airlock", open: true },
    ]);
    const total = (s: typeof state) =>
      Object.values(s.rooms).reduce((sum, room) => sum + room.oxygen, 0);
    const before = total(state);
    for (let i = 0; i < 20; i++) {
      state = stepShipSystems(state, []);
      expect(total(state)).toBe(before);
    }
    expect(state.oxygenReserve).toBe(createShipSystemsState(manifest).oxygenReserve);
  });

  it("ignores malformed or unknown commands exactly like an empty batch", () => {
    const manifest = loadDerelictManifest();
    const start = stepShipSystems(createShipSystemsState(manifest), [
      { kind: "apply_damage", subsystem: "reactor", amount: 50 },
    ]);
    const junk = [
      null,
      42,
      { kind: "explode" },
      { kind: "apply_damage", subsystem: "warp-core", amount: 10 },
      { kind: "apply_damage", subsystem: "reactor", amount: 10, roomId: "nowhere", breachAmount: 1 },
      { kind: "apply_damage", subsystem: "reactor", amount: "10" },
      { kind: "repair_subsystem", subsystem: "nope" },
      { kind: "set_power", subsystem: "__proto__", megawatts: 3 },
      { kind: "set_power", subsystem: "reactor", megawatts: 3 },
      { kind: "set_power", subsystem: "propulsion", megawatts: "5" },
      { kind: "set_power", subsystem: "propulsion", megawatts: Number.NaN },
      { kind: "toggle_door", roomA: "airlock", roomB: "derelict-airlock", open: "yes" },
      { kind: "toggle_door", roomA: "airlock", roomB: "toString", open: true },
      { kind: "seal_breach", roomId: "constructor" },
    ] as unknown as ShipSystemCommand[];
    expect(() => stepShipSystems(start, junk)).not.toThrow();
    expect(hashState(stepShipSystems(start, junk))).toBe(hashState(stepShipSystems(start, [])));
  });

  it("advances a repair by at most one tick per subsystem per tick, however many crew submit it", () => {
    const manifest = loadDerelictManifest();
    let state = stepShipSystems(createShipSystemsState(manifest), [
      { kind: "apply_damage", subsystem: "reactor", amount: 55 },
    ]);
    const parts = state.repairParts;
    state = stepShipSystems(state, [
      { kind: "repair_subsystem", subsystem: "reactor" },
      { kind: "repair_subsystem", subsystem: "reactor" },
      { kind: "repair_subsystem", subsystem: "reactor" },
    ]);
    expect(state.subsystems.reactor.repairProgressTicks).toBe(1);
    expect(state.subsystems.reactor.status).toBe("damaged");
    expect(state.repairParts).toBe(parts);
  });

  it("keeps the derelict airlock shut while the airlock is stalled, and works it after recovery", () => {
    const manifest = loadDerelictManifest();
    const airlockDoor = canonicalDoorId("airlock", "derelict-airlock");
    let state = stepShipSystems(createShipSystemsState(manifest), [
      { kind: "set_power", subsystem: "propulsion", megawatts: 9 },
    ]);
    expect(state.subsystems.airlock.status).toBe("stalled");

    state = stepShipSystems(state, [
      { kind: "toggle_door", roomA: "airlock", roomB: "derelict-airlock", open: true },
    ]);
    expect(state.doors[airlockDoor]!.open).toBe(false);
    expect(state.rooms.airlock!.oxygen).toBe(100);

    state = stepShipSystems(state, [
      { kind: "set_power", subsystem: "propulsion", megawatts: 3 },
      { kind: "reset_breakers" },
    ]);
    expect(state.subsystems.airlock.status).toBe("nominal");
    state = stepShipSystems(state, [
      { kind: "toggle_door", roomA: "airlock", roomB: "derelict-airlock", open: true },
    ]);
    expect(state.doors[airlockDoor]!.open).toBe(true);
  });

  it("reports life-support below its operating power as offline with the power it needs", () => {
    const manifest = loadDerelictManifest();
    const state = stepShipSystems(createShipSystemsState(manifest), [
      { kind: "set_power", subsystem: "life-support", megawatts: 1 },
    ]);
    const ls = state.subsystems["life-support"];
    expect(ls.status).toBe("offline");
    expect(ls.diagnosis?.code).toBe("NO_POWER");
    expect(ls.diagnosis?.summary).toContain(`${MIN_OPERATING_POWER_MW["life-support"]} MW`);
  });

  it("keeps doors between look-alike room ids distinct and accepts any room id", () => {
    const base = loadDerelictManifest();
    const room = (id: string, neighbors: string[]) => ({
      id,
      name: id,
      zone: "ship" as const,
      initialOxygen: 100,
      stations: [],
      neighbors,
    });
    const manifest = {
      ...base,
      ship: {
        ...base.ship,
        rooms: [
          room("a", ["b::c", "__proto__"]),
          room("b::c", ["a"]),
          room("a::b", ["c"]),
          room("c", ["a::b"]),
          room("__proto__", ["a"]),
        ],
      },
    };
    let state = createShipSystemsState(manifest);
    expect(Object.keys(state.doors)).toHaveLength(3);
    expect(Object.keys(state.rooms)).toContain("__proto__");

    state = stepShipSystems(state, [{ kind: "toggle_door", roomA: "a", roomB: "b::c", open: false }]);
    expect(state.doors[canonicalDoorId("a", "b::c")]!.open).toBe(false);
    expect(state.doors[canonicalDoorId("a::b", "c")]!.open).toBe(true);
    expect(Object.keys(state.rooms)).toContain("__proto__");
  });

  it("bounds breach level so huge finite inputs never produce non-finite state", () => {
    const manifest = loadDerelictManifest();
    let state = createShipSystemsState(manifest);
    for (let i = 0; i < 2; i++) {
      state = stepShipSystems(state, [
        { kind: "apply_damage", subsystem: "airlock", amount: 0, roomId: "bridge", breachAmount: 1e308 },
      ]);
    }
    expect(state.rooms.bridge!.breachLevel).toBe(MAX_BREACH_LEVEL);
    expect(() => hashState(state)).not.toThrow();
  });
});
