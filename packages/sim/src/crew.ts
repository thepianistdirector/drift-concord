import type {
  CargoLocation, CrewEvent, CrewState, ExpeditionManifest, ShipSystemsState, Spawn,
} from "@drift-concord/protocol";
import { canonicalDoorId } from "./ship-systems.js";

/** Spawn once from the validated pack. Rejoining never rebuilds this state. */
export function createCrew(manifest: ExpeditionManifest, spawns: readonly Spawn[]): CrewState {
  const ids = new Set<string>();
  const rooms = manifest.ship.rooms;
  const members = spawns.map(({ id, roomId }) => {
    if (!id.trim() || ids.has(id) || !rooms.some(room => room.id === roomId)) {
      throw new Error("Invalid crew spawn");
    }
    ids.add(id);
    return { id, roomId, connected: true, station: null };
  });
  return {
    members,
    stations: rooms.flatMap(room => room.stations.map(id => ({ id, roomId: room.id }))),
    cargo: manifest.salvageItems.map(item => ({
      itemId: item.id, roomId: item.roomId, carrier: null,
    })),
  };
}

/**
 * Resolve one ordered batch against the same ship snapshot after systems step.
 * The first legal claim wins. Authenticate actors before building this log.
 */
export function stepCrew(
  state: CrewState,
  ship: ShipSystemsState,
  events: readonly CrewEvent[],
): CrewState {
  const members = [...state.members];
  const cargo: CargoLocation[] = [...state.cargo];
  for (const event of events) {
    if (!event || typeof event !== "object") continue;
    const index = members.findIndex(member => member.id === event.actor);
    const actor = members[index];
    if (!actor) continue;
    if (event.kind === "rejoin") {
      members[index] = { ...actor, connected: true };
      continue;
    }
    if (!actor.connected) continue;
    const { roomId, id } = actor;
    switch (event.kind) {
      case "move": {
        if (typeof event.roomId !== "string") break;
        const door = ship.doors[canonicalDoorId(roomId, event.roomId)];
        const destination = ship.rooms[event.roomId];
        if (!door?.open || !destination) break;
        const crossing = ship.rooms[roomId]?.zone !== destination.zone;
        if (crossing && ship.subsystems.airlock.status !== "nominal") break;
        members[index] = { ...actor, roomId: event.roomId, station: null };
        break;
      }
      case "station": {
        const { station } = event;
        if (station !== null) {
          if (!state.stations.some(s => s.roomId === roomId && s.id === station)) break;
          if (members.some(member => member.roomId === roomId && member.station === station)) break;
        }
        members[index] = { ...actor, station };
        break;
      }
      case "pickup": {
        if (cargo.some(item => item.carrier === id)) break;
        const slot = cargo.findIndex(item => item.itemId === event.itemId && item.roomId === roomId);
        if (slot !== -1) cargo[slot] = { itemId: event.itemId, roomId: null, carrier: id };
        break;
      }
      case "drop":
      case "disconnect": {
        const slot = cargo.findIndex(item => item.carrier === id);
        if (slot !== -1) cargo[slot] = { itemId: cargo[slot]!.itemId, roomId, carrier: null };
        if (event.kind === "disconnect") {
          members[index] = { ...actor, connected: false, station: null };
        }
        break;
      }
    }
  }
  return { ...state, members, cargo };
}
