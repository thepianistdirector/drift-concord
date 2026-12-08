import {
  CREW_ROLES,
  type CrewRole,
  type ExpeditionManifest,
  type ExpeditionPhase,
  type ManifestValidationResult,
  type RoomZone,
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

export function validateExpeditionManifest(input: unknown): ManifestValidationResult {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return { ok: false, errors: ["Manifest root must be a JSON object"] };
  }

  if (input.schemaVersion !== "1.0") {
    errors.push(`schemaVersion must be "1.0"`);
  }
  for (const field of ["id", "title", "sector"] as const) {
    if (!isNonEmptyString(input[field])) {
      errors.push(`${field} must be a non-empty string`);
    }
  }

  if (!isRecord(input.targetDurationMinutes)) {
    errors.push("targetDurationMinutes must be an object");
  } else {
    const { min, max } = input.targetDurationMinutes;
    if (!isFiniteNumber(min) || min <= 0 || !isFiniteNumber(max) || max < min) {
      errors.push("targetDurationMinutes requires positive finite min <= max");
    }
  }

  if (!isRecord(input.crewRange)) {
    errors.push("crewRange must be an object");
  } else {
    const { min, recommended, max } = input.crewRange;
    if (
      !isFiniteNumber(min) ||
      !isFiniteNumber(recommended) ||
      !isFiniteNumber(max) ||
      min < 1 ||
      recommended < min ||
      max < recommended
    ) {
      errors.push("crewRange requires 1 <= min <= recommended <= max");
    }
  }

  const roomIds = new Set<string>();
  const roomsList: Array<Record<string, unknown>> = [];

  if (!isRecord(input.ship)) {
    errors.push("ship must be an object");
  } else {
    const ship = input.ship;
    if (!isNonEmptyString(ship.name)) {
      errors.push("ship.name must be a non-empty string");
    }
    if (!isFiniteNumber(ship.reactorCapacity) || ship.reactorCapacity <= 0) {
      errors.push("ship.reactorCapacity must be a positive number");
    }
    if (
      !isFiniteNumber(ship.degradedReactorCapacity) ||
      ship.degradedReactorCapacity <= 0 ||
      (isFiniteNumber(ship.reactorCapacity) && ship.degradedReactorCapacity > ship.reactorCapacity)
    ) {
      errors.push("ship.degradedReactorCapacity must be positive and <= reactorCapacity");
    }
    if (!isFiniteNumber(ship.oxygenReserve) || ship.oxygenReserve <= 0) {
      errors.push("ship.oxygenReserve must be a positive number");
    }
    if (!isFiniteNumber(ship.cargoMassLimitKg) || ship.cargoMassLimitKg <= 0) {
      errors.push("ship.cargoMassLimitKg must be a positive number");
    }

    if (!Array.isArray(ship.rooms) || ship.rooms.length < 2) {
      errors.push("ship.rooms must contain at least 2 rooms");
    } else {
      let hasShipRoom = false;
      let hasDerelictRoom = false;

      for (let i = 0; i < ship.rooms.length; i++) {
        const room = ship.rooms[i];
        if (!isRecord(room)) {
          errors.push(`ship.rooms[${i}] must be an object`);
          continue;
        }
        roomsList.push(room);
        if (!isNonEmptyString(room.id)) {
          errors.push(`ship.rooms[${i}].id must be a non-empty string`);
        } else if (roomIds.has(room.id)) {
          errors.push(`Duplicate room id "${room.id}"`);
        } else {
          roomIds.add(room.id);
        }
        if (!isNonEmptyString(room.name)) {
          errors.push(`ship.rooms[${i}].name must be a non-empty string`);
        }
        if (typeof room.zone !== "string" || !VALID_ZONES.has(room.zone)) {
          errors.push(`ship.rooms[${i}].zone must be "ship" or "derelict"`);
        } else {
          if ((room.zone as RoomZone) === "ship") hasShipRoom = true;
          if ((room.zone as RoomZone) === "derelict") hasDerelictRoom = true;
        }
        if (!isFiniteNumber(room.initialOxygen) || room.initialOxygen < 0 || room.initialOxygen > 100) {
          errors.push(`ship.rooms[${i}].initialOxygen must be within 0..100`);
        }
        if (!Array.isArray(room.stations) || room.stations.some((s) => !isNonEmptyString(s))) {
          errors.push(`ship.rooms[${i}].stations must be an array of non-empty strings`);
        }
        if (!Array.isArray(room.neighbors) || room.neighbors.some((n) => !isNonEmptyString(n))) {
          errors.push(`ship.rooms[${i}].neighbors must be an array of non-empty strings`);
        }
      }

      if (!hasShipRoom) errors.push("ship.rooms must include at least one ship room");
      if (!hasDerelictRoom) errors.push("ship.rooms must include at least one derelict room");

      const neighborSets = new Map<string, Set<string>>();
      for (const room of roomsList) {
        if (!isNonEmptyString(room.id) || !Array.isArray(room.neighbors)) continue;
        const set = new Set<string>();
        for (const neighbor of room.neighbors) {
          if (typeof neighbor === "string") {
            if (!roomIds.has(neighbor)) {
              errors.push(`Room "${room.id}" references unknown neighbor "${neighbor}"`);
            } else if (neighbor === room.id) {
              errors.push(`Room "${room.id}" cannot list itself as a neighbor`);
            } else {
              set.add(neighbor);
            }
          }
        }
        neighborSets.set(room.id, set);
      }

      for (const [roomId, neighbors] of neighborSets.entries()) {
        for (const neighbor of neighbors) {
          if (!neighborSets.get(neighbor)?.has(roomId)) {
            errors.push(`Room "${roomId}" links to "${neighbor}", but "${neighbor}" does not link back`);
          }
        }
      }

      if (neighborSets.size > 0) {
        const startId = neighborSets.keys().next().value as string;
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
            errors.push(`Room "${roomId}" is unreachable from "${startId}"`);
          }
        }
      }
    }
  }

  if (!Array.isArray(input.salvageItems) || input.salvageItems.length === 0) {
    errors.push("salvageItems must be a non-empty array");
  } else {
    const salvageIds = new Set<string>();
    let hasRequiredItem = false;
    for (let i = 0; i < input.salvageItems.length; i++) {
      const item = input.salvageItems[i];
      if (!isRecord(item)) {
        errors.push(`salvageItems[${i}] must be an object`);
        continue;
      }
      if (!isNonEmptyString(item.id)) {
        errors.push(`salvageItems[${i}].id must be a non-empty string`);
      } else if (salvageIds.has(item.id)) {
        errors.push(`Duplicate salvage item id "${item.id}"`);
      } else {
        salvageIds.add(item.id);
      }
      if (!isNonEmptyString(item.name)) {
        errors.push(`salvageItems[${i}].name must be a non-empty string`);
      }
      if (!isNonEmptyString(item.roomId) || !roomIds.has(item.roomId)) {
        errors.push(`salvageItems[${i}].roomId references unknown room "${String(item.roomId)}"`);
      }
      if (!isFiniteNumber(item.massKg) || item.massKg <= 0) {
        errors.push(`salvageItems[${i}].massKg must be a positive number`);
      }
      if (!isFiniteNumber(item.value) || item.value < 0) {
        errors.push(`salvageItems[${i}].value must be a non-negative number`);
      }
      if (typeof item.required !== "boolean") {
        errors.push(`salvageItems[${i}].required must be a boolean`);
      } else if (item.required) {
        hasRequiredItem = true;
      }
    }
    if (!hasRequiredItem) {
      errors.push("salvageItems must include at least one required salvage item");
    }
  }

  if (!isRecord(input.crisis)) {
    errors.push("crisis must be an object");
  } else {
    const crisis = input.crisis;
    for (const field of ["id", "name", "trigger", "recoverySummary"] as const) {
      if (!isNonEmptyString(crisis[field])) {
        errors.push(`crisis.${field} must be a non-empty string`);
      }
    }
    if (
      !Array.isArray(crisis.affectedSubsystems) ||
      crisis.affectedSubsystems.length === 0 ||
      crisis.affectedSubsystems.some((s) => !isNonEmptyString(s))
    ) {
      errors.push("crisis.affectedSubsystems must be a non-empty array of strings");
    }
    if (crisis.recoverable !== true) {
      errors.push("crisis.recoverable must be true");
    }
  }

  const coveredDecisionRoles = new Set<CrewRole>();
  if (!Array.isArray(input.roleDecisions) || input.roleDecisions.length === 0) {
    errors.push("roleDecisions must be a non-empty array");
  } else {
    for (let i = 0; i < input.roleDecisions.length; i++) {
      const dec = input.roleDecisions[i];
      if (!isRecord(dec)) {
        errors.push(`roleDecisions[${i}] must be an object`);
        continue;
      }
      if (typeof dec.role !== "string" || !VALID_ROLES.has(dec.role)) {
        errors.push(`roleDecisions[${i}].role is invalid: ${String(dec.role)}`);
      } else {
        coveredDecisionRoles.add(dec.role as CrewRole);
      }
      if (typeof dec.phase !== "string" || !VALID_PHASES.has(dec.phase as ExpeditionPhase)) {
        errors.push(`roleDecisions[${i}].phase is invalid: ${String(dec.phase)}`);
      }
      if (!isNonEmptyString(dec.prompt)) {
        errors.push(`roleDecisions[${i}].prompt must be a non-empty string`);
      }
      if (!isNonEmptyString(dec.consequence)) {
        errors.push(`roleDecisions[${i}].consequence must be a non-empty string`);
      }
    }
  }
  for (const role of CREW_ROLES) {
    if (!coveredDecisionRoles.has(role)) {
      errors.push(`roleDecisions missing consequential decision for role "${role}"`);
    }
  }

  const coveredFallbackRoles = new Set<CrewRole>();
  if (!Array.isArray(input.disconnectFallbacks) || input.disconnectFallbacks.length === 0) {
    errors.push("disconnectFallbacks must be a non-empty array");
  } else {
    for (let i = 0; i < input.disconnectFallbacks.length; i++) {
      const fb = input.disconnectFallbacks[i];
      if (!isRecord(fb)) {
        errors.push(`disconnectFallbacks[${i}] must be an object`);
        continue;
      }
      if (typeof fb.disconnectedRole !== "string" || !VALID_ROLES.has(fb.disconnectedRole)) {
        errors.push(`disconnectFallbacks[${i}].disconnectedRole is invalid`);
      } else {
        coveredFallbackRoles.add(fb.disconnectedRole as CrewRole);
      }
      if (
        !Array.isArray(fb.coveredBy) ||
        fb.coveredBy.length === 0 ||
        fb.coveredBy.some((r) => typeof r !== "string" || !VALID_ROLES.has(r) || r === fb.disconnectedRole)
      ) {
        errors.push(`disconnectFallbacks[${i}].coveredBy must list valid alternate roles`);
      }
      if (!isNonEmptyString(fb.route)) {
        errors.push(`disconnectFallbacks[${i}].route must be a non-empty string`);
      }
    }
  }
  for (const role of CREW_ROLES) {
    if (!coveredFallbackRoles.has(role)) {
      errors.push(`disconnectFallbacks missing recovery route for disconnected role "${role}"`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, manifest: input as unknown as ExpeditionManifest };
}
