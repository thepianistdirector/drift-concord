import {
  CREW_ROLES,
  type CrewRole,
  type ExpeditionManifest,
  type ExpeditionPhase,
  type ManifestValidationResult,
  type RoomZone,
  type ValidationError,
} from "./types.js";

const VALID_ROLES = new Set<string>(CREW_ROLES);
const VALID_ZONES = new Set<string>(["ship", "derelict"]);
const VALID_PHASES = new Set<string>([
  "prep",
  "transit",
  "docking",
  "salvage",
  "crisis",
  "return",
  "debrief",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function describeInvalidValue(value: unknown): string {
  return typeof value === "string" ? JSON.stringify(value) : `(${typeof value})`;
}

export function validateExpeditionManifest(input: unknown): ManifestValidationResult {
  const errors: ValidationError[] = [];
  const pushError = (path: string, message: string): void => {
    errors.push({ path, message });
  };

  if (!isRecord(input)) {
    return {
      ok: false,
      errors: [{ path: "$", message: "Manifest root must be a JSON object" }],
    };
  }

  if (input.schemaVersion !== "1.0") {
    pushError("schemaVersion", `schemaVersion must be "1.0"`);
  }
  for (const field of ["id", "title", "sector"] as const) {
    if (!isNonEmptyString(input[field])) {
      pushError(field, `${field} must be a non-empty string`);
    }
  }

  if (!isRecord(input.targetDurationMinutes)) {
    pushError("targetDurationMinutes", "targetDurationMinutes must be an object");
  } else {
    const { min, max } = input.targetDurationMinutes;
    if (!isFiniteNumber(min) || min <= 0 || !isFiniteNumber(max) || max < min) {
      pushError("targetDurationMinutes", "targetDurationMinutes requires positive finite min <= max");
    }
  }

  if (!isRecord(input.crewRange)) {
    pushError("crewRange", "crewRange must be an object");
  } else {
    const { min, recommended, max } = input.crewRange;
    if (
      !Number.isSafeInteger(min) ||
      !Number.isSafeInteger(recommended) ||
      !Number.isSafeInteger(max) ||
      (min as number) < 1 ||
      (recommended as number) < (min as number) ||
      (max as number) < (recommended as number)
    ) {
      pushError("crewRange", "crewRange requires safe integers 1 <= min <= recommended <= max");
    }
  }

  const roomIds = new Set<string>();
  const roomsList: Array<{ index: number; room: Record<string, unknown> }> = [];
  let cargoMassLimitKg: number | null = null;

  if (!isRecord(input.ship)) {
    pushError("ship", "ship must be an object");
  } else {
    const ship = input.ship;
    if (!isNonEmptyString(ship.name)) {
      pushError("ship.name", "ship.name must be a non-empty string");
    }
    if (!isFiniteNumber(ship.reactorCapacity) || ship.reactorCapacity <= 0) {
      pushError("ship.reactorCapacity", "ship.reactorCapacity must be a positive number");
    }
    if (
      !isFiniteNumber(ship.degradedReactorCapacity) ||
      ship.degradedReactorCapacity <= 0 ||
      (isFiniteNumber(ship.reactorCapacity) && ship.degradedReactorCapacity > ship.reactorCapacity)
    ) {
      pushError(
        "ship.degradedReactorCapacity",
        "ship.degradedReactorCapacity must be positive and <= reactorCapacity",
      );
    }
    if (!isFiniteNumber(ship.oxygenReserve) || ship.oxygenReserve <= 0) {
      pushError("ship.oxygenReserve", "ship.oxygenReserve must be a positive number");
    }
    if (!isFiniteNumber(ship.cargoMassLimitKg) || ship.cargoMassLimitKg <= 0) {
      pushError("ship.cargoMassLimitKg", "ship.cargoMassLimitKg must be a positive number");
    } else {
      cargoMassLimitKg = ship.cargoMassLimitKg;
    }

    if (!Array.isArray(ship.rooms) || ship.rooms.length < 2) {
      pushError("ship.rooms", "ship.rooms must contain at least 2 rooms");
    } else {
      const stations = new Set<string>();
      let hasShipRoom = false;
      let hasDerelictRoom = false;

      for (let i = 0; i < ship.rooms.length; i++) {
        const room = ship.rooms[i];
        const roomPath = `ship.rooms[${i}]`;
        if (!isRecord(room)) {
          pushError(roomPath, `${roomPath} must be an object`);
          continue;
        }
        roomsList.push({ index: i, room });
        if (!isNonEmptyString(room.id)) {
          pushError(`${roomPath}.id`, `${roomPath}.id must be a non-empty string`);
        } else if (roomIds.has(room.id)) {
          pushError(`${roomPath}.id`, `Duplicate room id "${room.id}"`);
        } else {
          roomIds.add(room.id);
        }
        if (!isNonEmptyString(room.name)) {
          pushError(`${roomPath}.name`, `${roomPath}.name must be a non-empty string`);
        }
        if (typeof room.zone !== "string" || !VALID_ZONES.has(room.zone)) {
          pushError(`${roomPath}.zone`, `${roomPath}.zone must be "ship" or "derelict"`);
        } else {
          if ((room.zone as RoomZone) === "ship") hasShipRoom = true;
          if ((room.zone as RoomZone) === "derelict") hasDerelictRoom = true;
        }
        if (!isFiniteNumber(room.initialOxygen) || room.initialOxygen < 0 || room.initialOxygen > 100) {
          pushError(`${roomPath}.initialOxygen`, `${roomPath}.initialOxygen must be within 0..100`);
        }
        if (!Array.isArray(room.stations) || room.stations.some((s) => !isNonEmptyString(s))) {
          pushError(`${roomPath}.stations`, `${roomPath}.stations must be an array of non-empty strings`);
        }
        if (Array.isArray(room.stations)) {
          room.stations.forEach((station: unknown, index: number) => {
            if (!isNonEmptyString(station)) return;
            if (stations.has(station)) {
              pushError(`${roomPath}.stations[${index}]`, `Duplicate station id "${station}"`);
            }
            stations.add(station);
          });
        }
        if (!Array.isArray(room.neighbors) || room.neighbors.some((n) => !isNonEmptyString(n))) {
          pushError(`${roomPath}.neighbors`, `${roomPath}.neighbors must be an array of non-empty strings`);
        }
      }

      if (!hasShipRoom) pushError("ship.rooms", "ship.rooms must include at least one ship room");
      if (!hasDerelictRoom) {
        pushError("ship.rooms", "ship.rooms must include at least one derelict room");
      }

      const neighborSets = new Map<string, Set<string>>();
      const roomIndexById = new Map<string, number>();
      for (const { index, room } of roomsList) {
        if (!isNonEmptyString(room.id) || !Array.isArray(room.neighbors)) continue;
        roomIndexById.set(room.id, index);
        const set = new Set<string>();
        for (const neighbor of room.neighbors) {
          if (typeof neighbor === "string") {
            if (!roomIds.has(neighbor)) {
              pushError(
                `ship.rooms[${index}].neighbors`,
                `Room "${room.id}" references unknown neighbor "${neighbor}"`,
              );
            } else if (neighbor === room.id) {
              pushError(
                `ship.rooms[${index}].neighbors`,
                `Room "${room.id}" cannot list itself as a neighbor`,
              );
            } else {
              set.add(neighbor);
            }
          }
        }
        neighborSets.set(room.id, set);
      }

      for (const [roomId, neighbors] of neighborSets.entries()) {
        const idx = roomIndexById.get(roomId) ?? 0;
        for (const neighbor of neighbors) {
          if (!neighborSets.get(neighbor)?.has(roomId)) {
            pushError(
              `ship.rooms[${idx}].neighbors`,
              `Room "${roomId}" links to "${neighbor}", but "${neighbor}" does not link back`,
            );
          }
        }
      }

      const startId = roomsList.find(({ room }) =>
        room.zone === "ship" && isNonEmptyString(room.id) && neighborSets.has(room.id),
      )?.room.id;
      if (isNonEmptyString(startId)) {
        const visited = new Set<string>([startId]);
        const queue = [startId];
        while (queue.length > 0) {
          const current = queue.shift()!;
          for (const next of neighborSets.get(current) ?? []) {
            if (!visited.has(next)) {
              visited.add(next);
              queue.push(next);
            }
          }
        }
        for (const roomId of neighborSets.keys()) {
          if (!visited.has(roomId)) {
            const idx = roomIndexById.get(roomId) ?? 0;
            pushError(
              `ship.rooms[${idx}]`,
              `Room "${roomId}" is unreachable from "${startId}"`,
            );
          }
        }
      }
    }
  }

  if (!Array.isArray(input.salvageItems) || input.salvageItems.length === 0) {
    pushError("salvageItems", "salvageItems must be a non-empty array");
  } else {
    const salvageIds = new Set<string>();
    let hasRequiredItem = false;
    for (let i = 0; i < input.salvageItems.length; i++) {
      const item = input.salvageItems[i];
      const itemPath = `salvageItems[${i}]`;
      if (!isRecord(item)) {
        pushError(itemPath, `${itemPath} must be an object`);
        continue;
      }
      if (!isNonEmptyString(item.id)) {
        pushError(`${itemPath}.id`, `${itemPath}.id must be a non-empty string`);
      } else if (salvageIds.has(item.id)) {
        pushError(`${itemPath}.id`, `Duplicate salvage item id "${item.id}"`);
      } else {
        salvageIds.add(item.id);
      }
      if (!isNonEmptyString(item.name)) {
        pushError(`${itemPath}.name`, `${itemPath}.name must be a non-empty string`);
      }
      if (!isNonEmptyString(item.roomId) || !roomIds.has(item.roomId)) {
        pushError(
          `${itemPath}.roomId`,
          `${itemPath}.roomId references unknown room ${describeInvalidValue(item.roomId)}`,
        );
      }
      if (!isFiniteNumber(item.massKg) || item.massKg <= 0) {
        pushError(`${itemPath}.massKg`, `${itemPath}.massKg must be a positive number`);
      } else if (item.required === true && cargoMassLimitKg !== null && item.massKg > cargoMassLimitKg) {
        pushError(
          `${itemPath}.massKg`,
          `Required salvage item exceeds ship.cargoMassLimitKg (${cargoMassLimitKg} kg)`,
        );
      }
      if (!isFiniteNumber(item.value) || item.value < 0) {
        pushError(`${itemPath}.value`, `${itemPath}.value must be a non-negative number`);
      }
      if (typeof item.required !== "boolean") {
        pushError(`${itemPath}.required`, `${itemPath}.required must be a boolean`);
      } else if (item.required) {
        hasRequiredItem = true;
      }
    }
    if (!hasRequiredItem) {
      pushError("salvageItems", "salvageItems must include at least one required salvage item");
    }
  }

  if (!isRecord(input.crisis)) {
    pushError("crisis", "crisis must be an object");
  } else {
    const crisis = input.crisis;
    for (const field of ["id", "name", "trigger", "recoverySummary"] as const) {
      if (!isNonEmptyString(crisis[field])) {
        pushError(`crisis.${field}`, `crisis.${field} must be a non-empty string`);
      }
    }
    if (
      !Array.isArray(crisis.affectedSubsystems) ||
      crisis.affectedSubsystems.length === 0 ||
      crisis.affectedSubsystems.some((s) => !isNonEmptyString(s))
    ) {
      pushError("crisis.affectedSubsystems", "crisis.affectedSubsystems must be a non-empty array of strings");
    }
    if (crisis.recoverable !== true) {
      pushError("crisis.recoverable", "crisis.recoverable must be true");
    }
  }

  const coveredDecisionRoles = new Set<CrewRole>();
  if (!Array.isArray(input.roleDecisions) || input.roleDecisions.length === 0) {
    pushError("roleDecisions", "roleDecisions must be a non-empty array");
  } else {
    for (let i = 0; i < input.roleDecisions.length; i++) {
      const dec = input.roleDecisions[i];
      const decPath = `roleDecisions[${i}]`;
      if (!isRecord(dec)) {
        pushError(decPath, `${decPath} must be an object`);
        continue;
      }
      if (typeof dec.role !== "string" || !VALID_ROLES.has(dec.role)) {
        pushError(`${decPath}.role`, `${decPath}.role is invalid: ${describeInvalidValue(dec.role)}`);
      } else {
        coveredDecisionRoles.add(dec.role as CrewRole);
      }
      if (typeof dec.phase !== "string" || !VALID_PHASES.has(dec.phase as ExpeditionPhase)) {
        pushError(`${decPath}.phase`, `${decPath}.phase is invalid: ${describeInvalidValue(dec.phase)}`);
      }
      if (!isNonEmptyString(dec.prompt)) {
        pushError(`${decPath}.prompt`, `${decPath}.prompt must be a non-empty string`);
      }
      if (!isNonEmptyString(dec.consequence)) {
        pushError(`${decPath}.consequence`, `${decPath}.consequence must be a non-empty string`);
      }
    }
  }
  for (const role of CREW_ROLES) {
    if (!coveredDecisionRoles.has(role)) {
      pushError("roleDecisions", `roleDecisions missing consequential decision for role "${role}"`);
    }
  }

  const coveredFallbackRoles = new Set<CrewRole>();
  if (!Array.isArray(input.disconnectFallbacks) || input.disconnectFallbacks.length === 0) {
    pushError("disconnectFallbacks", "disconnectFallbacks must be a non-empty array");
  } else {
    for (let i = 0; i < input.disconnectFallbacks.length; i++) {
      const fb = input.disconnectFallbacks[i];
      const fbPath = `disconnectFallbacks[${i}]`;
      if (!isRecord(fb)) {
        pushError(fbPath, `${fbPath} must be an object`);
        continue;
      }
      if (typeof fb.disconnectedRole !== "string" || !VALID_ROLES.has(fb.disconnectedRole)) {
        pushError(`${fbPath}.disconnectedRole`, `${fbPath}.disconnectedRole is invalid`);
      } else {
        coveredFallbackRoles.add(fb.disconnectedRole as CrewRole);
      }
      if (
        !Array.isArray(fb.coveredBy) ||
        fb.coveredBy.length === 0 ||
        fb.coveredBy.some((r) => typeof r !== "string" || !VALID_ROLES.has(r) || r === fb.disconnectedRole)
      ) {
        pushError(`${fbPath}.coveredBy`, `${fbPath}.coveredBy must list valid alternate roles`);
      }
      if (!isNonEmptyString(fb.route)) {
        pushError(`${fbPath}.route`, `${fbPath}.route must be a non-empty string`);
      }
    }
  }
  for (const role of CREW_ROLES) {
    if (!coveredFallbackRoles.has(role)) {
      pushError(
        "disconnectFallbacks",
        `disconnectFallbacks missing recovery route for disconnected role "${role}"`,
      );
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, manifest: input as unknown as ExpeditionManifest };
}
