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
/** Highest breach level a room can reach; keeps state finite whatever the inputs. */
export const MAX_BREACH_LEVEL = 10;

/** Minimum MW each powered subsystem needs to operate. */
export const MIN_OPERATING_POWER_MW: Readonly<Record<PoweredSubsystemId, number>> = {
  propulsion: 1,
  "life-support": LIFE_SUPPORT_MIN_POWER_MW,
  airlock: 1,
  "cargo-clamp": 1,
};

const SUBSYSTEM_ID_SET: ReadonlySet<string> = new Set(SUBSYSTEM_IDS);
const POWERED_SUBSYSTEM_ID_SET: ReadonlySet<string> = new Set(POWERED_SUBSYSTEM_IDS);

function isSubsystemId(value: unknown): value is SubsystemId {
  return typeof value === "string" && SUBSYSTEM_ID_SET.has(value);
}

function isPoweredSubsystemId(value: unknown): value is PoweredSubsystemId {
  return typeof value === "string" && POWERED_SUBSYSTEM_ID_SET.has(value);
}

function hasOwnKey(record: object, key: unknown): boolean {
  return typeof key === "string" && Object.prototype.hasOwnProperty.call(record, key);
}

/** Prototype-free record, so ids such as "__proto__" or "constructor" are plain keys. */
function emptyRecord<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

/** Unambiguous id for the door between two rooms, independent of argument order. */
export function canonicalDoorId(roomA: string, roomB: string): string {
  return JSON.stringify(roomA < roomB ? [roomA, roomB] : [roomB, roomA]);
}

export interface ShipSystemsInitOptions {
  readonly initialRepairParts?: number;
}

export function createShipSystemsState(
  manifest: ExpeditionManifest,
  options: ShipSystemsInitOptions = {},
): ShipSystemsState {
  const rooms = emptyRecord<RoomAtmosphere>();
  const doors = emptyRecord<DoorState>();

  for (const room of manifest.ship.rooms) {
    rooms[room.id] = {
      id: room.id,
      zone: room.zone,
      oxygen: Math.round(room.initialOxygen),
      breachLevel: 0,
    };
    for (const neighbor of room.neighbors) {
      const id = canonicalDoorId(room.id, neighbor);
      if (!hasOwnKey(doors, id)) {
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
    } else if (allocated < MIN_OPERATING_POWER_MW[id]) {
      nextSubsystems[id] = {
        ...current,
        status: "offline",
        diagnosis: makeDiagnosis(
          id,
          "NO_POWER",
          `${id} needs at least ${MIN_OPERATING_POWER_MW[id]} MW to operate; ${allocated} MW allocated.`,
        ),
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
  const rooms = emptyRecord<RoomAtmosphere>();
  for (const [id, room] of Object.entries(state.rooms)) {
    rooms[id] = { ...room };
  }
  const doors = emptyRecord<DoorState>();
  for (const [id, door] of Object.entries(state.doors)) {
    doors[id] = { ...door };
  }
  // Repairs advance at most one tick of progress per subsystem per simulation tick,
  // however many crew members submit a repair command.
  const repairedThisTick = new Set<SubsystemId>();
  // Cross-zone doors are worked by the airlock; it actuates only if it was operating at
  // the start of this tick and is not damaged now.
  const airlockOperational = () =>
    state.subsystems.airlock.status === "nominal" &&
    subsystems.airlock.integrity >= DAMAGE_THRESHOLD;

  // Commands arrive from untrusted clients: anything malformed is ignored, so it leaves
  // the same result as an empty command at that tick.
  for (const cmd of commands as readonly unknown[]) {
    if (!isValidCommand(cmd, rooms)) continue;
    switch (cmd.kind) {
      case "set_power": {
        const clamped = Math.max(0, Math.min(state.nominalReactorOutputMw, Math.floor(cmd.megawatts)));
        powerAllocationMw[cmd.subsystem] = clamped;
        break;
      }
      case "toggle_door": {
        const doorId = canonicalDoorId(cmd.roomA, cmd.roomB);
        if (!hasOwnKey(doors, doorId)) break;
        const existing = doors[doorId]!;
        const crossesZone = rooms[existing.roomA]!.zone !== rooms[existing.roomB]!.zone;
        if (crossesZone && !airlockOperational()) break;
        doors[doorId] = { ...existing, open: cmd.open };
        break;
      }
      case "apply_damage": {
        const sub = subsystems[cmd.subsystem];
        const dmg = Math.max(0, Math.floor(cmd.amount));
        subsystems[cmd.subsystem] = {
          ...sub,
          integrity: Math.max(0, sub.integrity - dmg),
          repairProgressTicks: 0,
        };
        if (cmd.roomId !== undefined && cmd.breachAmount !== undefined && cmd.breachAmount > 0) {
          const room = rooms[cmd.roomId]!;
          const added = Math.min(MAX_BREACH_LEVEL, Math.floor(cmd.breachAmount));
          rooms[cmd.roomId] = {
            ...room,
            breachLevel: Math.min(MAX_BREACH_LEVEL, room.breachLevel + added),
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
        if (repairedThisTick.has(cmd.subsystem)) break;
        repairedThisTick.add(cmd.subsystem);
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
        const room = rooms[cmd.roomId]!;
        if (room.breachLevel > 0 && repairParts >= 1) {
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
  const nextRooms = emptyRecord<RoomAtmosphere>();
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

  // Nominal status already requires the minimum operating power.
  const lifeSupportActive = next.subsystems["life-support"].status === "nominal";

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

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidCommand(
  cmd: unknown,
  rooms: Readonly<Record<string, RoomAtmosphere>>,
): cmd is ShipSystemCommand {
  if (typeof cmd !== "object" || cmd === null) return false;
  const c = cmd as Record<string, unknown>;
  switch (c.kind) {
    case "set_power":
      return isPoweredSubsystemId(c.subsystem) && isFiniteNumber(c.megawatts);
    case "toggle_door":
      return hasOwnKey(rooms, c.roomA) && hasOwnKey(rooms, c.roomB) && typeof c.open === "boolean";
    case "apply_damage": {
      if (!isSubsystemId(c.subsystem) || !isFiniteNumber(c.amount)) return false;
      const hasRoom = c.roomId !== undefined;
      const hasBreach = c.breachAmount !== undefined;
      if (hasRoom && !hasOwnKey(rooms, c.roomId)) return false;
      if (hasBreach && (!hasRoom || !isFiniteNumber(c.breachAmount))) return false;
      return true;
    }
    case "reset_breakers":
      return true;
    case "repair_subsystem":
      return isSubsystemId(c.subsystem);
    case "seal_breach":
      return hasOwnKey(rooms, c.roomId);
    default:
      return false;
  }
}
