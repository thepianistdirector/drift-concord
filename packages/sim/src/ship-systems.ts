import {
  POWERED_SUBSYSTEM_IDS,
  SUBSYSTEM_IDS,
  type DoorState,
  type ExpeditionManifest,
  type FailureDiagnosis,
  type PoweredSubsystemId,
  type RoomAtmosphere,
  type ShipSystemCommand,
  type ShipSystemsState,
  type SubsystemId,
  type SubsystemState,
} from "@drift-concord/protocol";

const DAMAGE_THRESHOLD = 60;
const REPAIR_TICKS_REQUIRED = 3;
const REPAIR_INTEGRITY_RESTORE = 50;
const LIFE_SUPPORT_MIN_POWER_MW = 2;
const BREACH_OXYGEN_DRAIN_PER_LEVEL = 6;
const VENT_TRANSFER_DIVISOR = 4;

export function canonicalDoorId(roomA: string, roomB: string): string {
  return roomA < roomB ? `${roomA}::${roomB}` : `${roomB}::${roomA}`;
}

export interface ShipSystemsInitOptions {
  readonly initialRepairParts?: number;
}

export function createShipSystemsState(
  manifest: ExpeditionManifest,
  options: ShipSystemsInitOptions = {},
): ShipSystemsState {
  const rooms: Record<string, RoomAtmosphere> = {};
  const doors: Record<string, DoorState> = {};

  for (const room of manifest.ship.rooms) {
    rooms[room.id] = {
      id: room.id,
      zone: room.zone,
      oxygen: Math.round(room.initialOxygen),
      breachLevel: 0,
    };
    for (const neighbor of room.neighbors) {
      const id = canonicalDoorId(room.id, neighbor);
      if (!doors[id]) {
        const [a, b] = room.id < neighbor ? [room.id, neighbor] : [neighbor, room.id];
        const crossesZone =
          manifest.ship.rooms.find((r) => r.id === neighbor)?.zone !== room.zone;
        doors[id] = {
          id,
          roomA: a,
          roomB: b,
          // Internal ship bulkheads start open; ship-to-derelict airlock starts closed.
          open: !crossesZone,
        };
      }
    }
  }

  const subsystems: Record<SubsystemId, SubsystemState> = {
    reactor: { integrity: 100, status: "nominal", repairProgressTicks: 0, diagnosis: null },
    propulsion: { integrity: 100, status: "nominal", repairProgressTicks: 0, diagnosis: null },
    "life-support": { integrity: 100, status: "nominal", repairProgressTicks: 0, diagnosis: null },
    airlock: { integrity: 100, status: "nominal", repairProgressTicks: 0, diagnosis: null },
    "cargo-clamp": { integrity: 100, status: "nominal", repairProgressTicks: 0, diagnosis: null },
  };

  const powerAllocationMw: Record<PoweredSubsystemId, number> = {
    propulsion: Math.min(3, manifest.ship.reactorCapacity),
    "life-support": Math.min(2, manifest.ship.reactorCapacity),
    airlock: 1,
    "cargo-clamp": 1,
  };

  const rawParts = options.initialRepairParts ?? 4;
  const repairParts =
    Number.isFinite(rawParts) ? Math.max(0, Math.floor(rawParts)) : 4;

  const state: ShipSystemsState = {
    tick: 0,
    nominalReactorOutputMw: manifest.ship.reactorCapacity,
    degradedReactorOutputMw: manifest.ship.degradedReactorCapacity,
    effectiveReactorOutputMw: manifest.ship.reactorCapacity,
    breakerTripped: false,
    repairParts,
    oxygenReserve: Math.round(manifest.ship.oxygenReserve),
    propulsionThrust: 0,
    powerAllocationMw,
    subsystems,
    rooms,
    doors,
  };

  return recomputeDerivedState(state);
}

function totalAllocatedMw(alloc: Readonly<Record<PoweredSubsystemId, number>>): number {
  let sum = 0;
  for (const id of POWERED_SUBSYSTEM_IDS) {
    sum += alloc[id];
  }
  return sum;
}

function makeDiagnosis(
  subsystem: SubsystemId,
  code: FailureDiagnosis["code"],
  summary: string,
  requiredRepairParts = 0,
  requiredRepairTicks = 0,
): FailureDiagnosis {
  return {
    code,
    subsystem,
    summary,
    requiredRepairParts,
    requiredRepairTicks,
  };
}

function recomputeDerivedState(state: ShipSystemsState): ShipSystemsState {
  const reactorDamaged = state.subsystems.reactor.integrity < DAMAGE_THRESHOLD;
  const effectiveReactorOutputMw = reactorDamaged
    ? state.degradedReactorOutputMw
    : state.nominalReactorOutputMw;

  const totalMw = totalAllocatedMw(state.powerAllocationMw);
  const breakerTripped = state.breakerTripped || totalMw > effectiveReactorOutputMw;

  const nextSubsystems = {} as Record<SubsystemId, SubsystemState>;
  for (const id of SUBSYSTEM_IDS) {
    const current = state.subsystems[id];
    const damaged = current.integrity < DAMAGE_THRESHOLD;

    if (id === "reactor") {
      if (damaged) {
        const keepExhausted = current.diagnosis?.code === "REPAIR_PARTS_EXHAUSTED";
        nextSubsystems[id] = {
          ...current,
          status: "damaged",
          diagnosis: keepExhausted
            ? current.diagnosis
            : makeDiagnosis(
                "reactor",
                "SUBSYSTEM_DAMAGED",
                `Reactor output degraded to ${effectiveReactorOutputMw} MW; repair junction with 1 part (${REPAIR_TICKS_REQUIRED} ticks).`,
                1,
                REPAIR_TICKS_REQUIRED,
              ),
        };
      } else {
        nextSubsystems[id] = {
          ...current,
          status: "nominal",
          diagnosis: null,
        };
      }
      continue;
    }

    const allocated = state.powerAllocationMw[id];
    if (damaged) {
      const keepExhausted = current.diagnosis?.code === "REPAIR_PARTS_EXHAUSTED";
      nextSubsystems[id] = {
        ...current,
        status: "damaged",
        diagnosis: keepExhausted
          ? current.diagnosis
          : makeDiagnosis(
              id,
              "SUBSYSTEM_DAMAGED",
              `${id} integrity at ${current.integrity}%; repair requires 1 part (${REPAIR_TICKS_REQUIRED} ticks).`,
              1,
              REPAIR_TICKS_REQUIRED,
            ),
      };
    } else if (breakerTripped) {
      nextSubsystems[id] = {
        ...current,
        status: "stalled",
        diagnosis: makeDiagnosis(
          id,
          "BROWNOUT_OVERLOAD",
          `Reactor breakers tripped (${totalMw} MW requested vs ${effectiveReactorOutputMw} MW available); shed load and reset breakers.`,
        ),
      };
    } else if (allocated <= 0) {
      nextSubsystems[id] = {
        ...current,
        status: "offline",
        diagnosis: makeDiagnosis(id, "NO_POWER", `${id} has 0 MW allocated.`),
      };
    } else {
      nextSubsystems[id] = {
        ...current,
        status: "nominal",
        diagnosis: null,
      };
    }
  }

  const prop = nextSubsystems.propulsion;
  const propulsionThrust =
    prop.status === "nominal"
      ? Math.floor((state.powerAllocationMw.propulsion * prop.integrity) / 10)
      : 0;

  return {
    ...state,
    effectiveReactorOutputMw,
    breakerTripped,
    propulsionThrust,
    subsystems: nextSubsystems,
  };
}

export function stepShipSystems(
  state: ShipSystemsState,
  commands: readonly ShipSystemCommand[],
): ShipSystemsState {
  let breakerTripped = state.breakerTripped;
  let repairParts = state.repairParts;
  let oxygenReserve = state.oxygenReserve;

  const powerAllocationMw: Record<PoweredSubsystemId, number> = {
    ...state.powerAllocationMw,
  };
  const subsystems: Record<SubsystemId, SubsystemState> = {
    reactor: { ...state.subsystems.reactor },
    propulsion: { ...state.subsystems.propulsion },
    "life-support": { ...state.subsystems["life-support"] },
    airlock: { ...state.subsystems.airlock },
    "cargo-clamp": { ...state.subsystems["cargo-clamp"] },
  };
  const rooms: Record<string, RoomAtmosphere> = {};
  for (const [id, room] of Object.entries(state.rooms)) {
    rooms[id] = { ...room };
  }
  const doors: Record<string, DoorState> = {};
  for (const [id, door] of Object.entries(state.doors)) {
    doors[id] = { ...door };
  }

  for (const cmd of commands) {
    switch (cmd.kind) {
      case "set_power": {
        if (!Number.isFinite(cmd.megawatts)) break;
        const clamped = Math.max(0, Math.min(state.nominalReactorOutputMw, Math.floor(cmd.megawatts)));
        powerAllocationMw[cmd.subsystem] = clamped;
        break;
      }
      case "toggle_door": {
        const doorId = canonicalDoorId(cmd.roomA, cmd.roomB);
        const existing = doors[doorId];
        if (existing) {
          doors[doorId] = { ...existing, open: cmd.open };
        }
        break;
      }
      case "apply_damage": {
        if (!Number.isFinite(cmd.amount)) break;
        const sub = subsystems[cmd.subsystem];
        const dmg = Math.max(0, Math.floor(cmd.amount));
        subsystems[cmd.subsystem] = {
          ...sub,
          integrity: Math.max(0, sub.integrity - dmg),
          repairProgressTicks: 0,
        };
        if (
          cmd.roomId &&
          rooms[cmd.roomId] &&
          cmd.breachAmount !== undefined &&
          Number.isFinite(cmd.breachAmount) &&
          cmd.breachAmount > 0
        ) {
          const room = rooms[cmd.roomId]!;
          rooms[cmd.roomId] = {
            ...room,
            breachLevel: room.breachLevel + Math.floor(cmd.breachAmount),
          };
        }
        break;
      }
      case "reset_breakers": {
        const reactorDamaged = subsystems.reactor.integrity < DAMAGE_THRESHOLD;
        const available = reactorDamaged
          ? state.degradedReactorOutputMw
          : state.nominalReactorOutputMw;
        if (totalAllocatedMw(powerAllocationMw) <= available) {
          breakerTripped = false;
        }
        break;
      }
      case "repair_subsystem": {
        const sub = subsystems[cmd.subsystem];
        if (sub.integrity >= DAMAGE_THRESHOLD) break;
        if (repairParts < 1) {
          subsystems[cmd.subsystem] = {
            ...sub,
            diagnosis: makeDiagnosis(
              cmd.subsystem,
              "REPAIR_PARTS_EXHAUSTED",
              `Cannot repair ${cmd.subsystem}: 0 repair parts remaining.`,
              1,
              REPAIR_TICKS_REQUIRED - sub.repairProgressTicks,
            ),
          };
          break;
        }
        const nextProgress = sub.repairProgressTicks + 1;
        if (nextProgress >= REPAIR_TICKS_REQUIRED) {
          repairParts -= 1;
          subsystems[cmd.subsystem] = {
            ...sub,
            integrity: Math.min(100, sub.integrity + REPAIR_INTEGRITY_RESTORE),
            repairProgressTicks: 0,
            diagnosis: null,
          };
        } else {
          // Parts are available again, so drop any stale REPAIR_PARTS_EXHAUSTED diagnosis.
          subsystems[cmd.subsystem] = {
            ...sub,
            repairProgressTicks: nextProgress,
            diagnosis: null,
          };
        }
        break;
      }
      case "seal_breach": {
        const room = rooms[cmd.roomId];
        if (room && room.breachLevel > 0 && repairParts >= 1) {
          repairParts -= 1;
          rooms[cmd.roomId] = { ...room, breachLevel: 0 };
        }
        break;
      }
    }
  }

  // Recompute power/subsystem statuses before atmosphere tick.
  let next = recomputeDerivedState({
    ...state,
    tick: state.tick + 1,
    breakerTripped,
    repairParts,
    oxygenReserve,
    powerAllocationMw,
    subsystems,
    rooms,
    doors,
  });

  // Deterministic atmosphere step: breaches drain O2, open doors equalize, powered life-support replenishes from reserve.
  const nextRooms: Record<string, RoomAtmosphere> = {};
  for (const [id, room] of Object.entries(next.rooms)) {
    const drain = room.breachLevel * BREACH_OXYGEN_DRAIN_PER_LEVEL;
    nextRooms[id] = {
      ...room,
      oxygen: Math.max(0, room.oxygen - drain),
    };
  }

  const sortedDoorIds = Object.keys(next.doors).sort();
  for (const doorId of sortedDoorIds) {
    const door = next.doors[doorId]!;
    if (!door.open) continue;
    const rA = nextRooms[door.roomA];
    const rB = nextRooms[door.roomB];
    if (!rA || !rB) continue;
    const diff = rA.oxygen - rB.oxygen;
    if (Math.abs(diff) >= VENT_TRANSFER_DIVISOR) {
      const flow = Math.trunc(diff / VENT_TRANSFER_DIVISOR);
      nextRooms[door.roomA] = { ...rA, oxygen: rA.oxygen - flow };
      nextRooms[door.roomB] = { ...rB, oxygen: rB.oxygen + flow };
    }
  }

  const lifeSupportActive =
    next.subsystems["life-support"].status === "nominal" &&
    next.powerAllocationMw["life-support"] >= LIFE_SUPPORT_MIN_POWER_MW;

  if (lifeSupportActive && oxygenReserve > 0) {
    const sortedRoomIds = Object.keys(nextRooms).sort();
    for (const roomId of sortedRoomIds) {
      const room = nextRooms[roomId]!;
      if (room.zone !== "ship" || room.breachLevel > 0 || room.oxygen >= 100) continue;
      if (oxygenReserve <= 0) break;
      const replenish = Math.min(3, 100 - room.oxygen, oxygenReserve);
      nextRooms[roomId] = { ...room, oxygen: room.oxygen + replenish };
      oxygenReserve -= replenish;
    }
  }

  next = {
    ...next,
    oxygenReserve,
    rooms: nextRooms,
  };

  return next;
}
