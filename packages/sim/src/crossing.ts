import type { ExpeditionManifest, ShipSystemsState } from "@drift-concord/protocol";
import { createShipSystemsState, stepShipSystems } from "./ship-systems.js";
import { createRng } from "./prng.js";

export const seats = ["Pilot", "Engineer", "Explorer", "Quartermaster", "Spotter", "Rigger"] as const;
export type Seat = typeof seats[number];

interface Crossing {
  ship: ShipSystemsState;
  gap: number;
  spare: number;
  trips: number;
  calls: Partial<Record<Seat, string>>;
  orders: Partial<Record<Seat, string>>;
  result: string;
  recorder: number;
  core: number;
}

export function crossing(pack: ExpeditionManifest, seed: number): Crossing {
  const rng = createRng(seed);
  const value = (id: string) => pack.salvageItems.find(item => item.id === id)!.value;
  return {
    ship: createShipSystemsState(pack), gap: rng.nextInt(5, 7), spare: rng.nextInt(5, 6),
    trips: 0, calls: {}, orders: {}, result: "", recorder: value("black-box"), core: value("nav-core"),
  };
}

function readings(s: Crossing) {
  return {
    gap: s.gap - Number(s.orders.Spotter === "Mark"),
    limit: s.spare + Number(s.orders.Quartermaster === "Release"),
    coreBeats: 4 + Number(s.orders.Rigger === "Tether"),
  };
}

export function view(s: Crossing, seat: Seat) {
  const { gap, limit, coreBeats } = readings(s);
  const ready = Boolean(s.orders.Engineer && s.orders.Explorer && s.orders.Quartermaster);
  const panels: Record<Seat, [string, string[]]> = {
    Pilot: [`Gap needs ${gap} MW. Call it, then ask the Engineer for the safe limit.`,
      ["Call gap", ...(ready ? ["Gap", "Wide"] : [])]],
    Engineer: [`Safe limit ${limit} MW. Ask for the gap. Set a burn to reset a trip.`,
      ["Call limit", "3 MW", "4 MW", "5 MW", "6 MW", "7 MW"]],
    Explorer: ["Recorder takes 1 beat. Take the navigation core too for 2 beats total.", ["Recorder", "Core"]],
    Quartermaster: ["Clamp the core or release it for 1 extra MW. The recorder has its own tether.", ["Clamp", "Release"]],
    Spotter: ["Mark a clear line to lower the gap requirement by 1 MW.", ["Mark"]],
    Rigger: ["Rig a second tether to gain one beat for the core.", ["Tether"]],
  };
  const [reading, actions] = panels[seat];
  return {
    reading, actions: s.result ? (seat === "Pilot" ? ["Next run"] : []) : actions,
    orders: s.orders, calls: Object.values(s.calls), result: s.result, trips: s.trips, coreBeats,
    tripped: s.ship.breakerTripped,
  };
}

/** One command per turn. The host supplies the authenticated seat. */
export function act(s: Crossing, seat: Seat, choice: string): Crossing {
  if (s.result || !view(s, seat).actions.includes(choice)) return s;
  const { gap, limit, coreBeats } = readings(s);
  if (choice === "Call gap" || choice === "Call limit") {
    const line = seat === "Pilot" ? `Gap needs ${gap} MW` : `Safe to ${limit} MW`;
    return { ...s, calls: { ...s.calls, [seat]: `${seat} · ${line}` } };
  }
  const orders = { ...s.orders, [seat]: choice };
  if (seat !== "Pilot") {
    const calls = { ...s.calls };
    if (seat === "Spotter") delete calls.Pilot;
    if (seat === "Quartermaster") delete calls.Engineer;
    return { ...s, orders, calls };
  }
  const burn = parseInt(orders.Engineer!, 10);
  const released = orders.Quartermaster === "Release";
  // With 10 MW available, life support, the airlock and the clamp reserve 4 or 5.
  const ship = stepShipSystems(s.ship, [
    { kind: "set_power", subsystem: "life-support", megawatts: 8 - s.spare },
    { kind: "set_power", subsystem: "cargo-clamp", megawatts: released ? 0 : 1 },
    { kind: "set_power", subsystem: "propulsion", megawatts: burn },
    { kind: "reset_breakers" },
  ]);
  if (ship.breakerTripped) {
    delete orders.Engineer;
    return { ...s, ship, trips: s.trips + 1, orders };
  }
  const wide = choice === "Wide";
  const need = wide ? 3 : gap;
  const cost = (wide ? 3 : 1) + (orders.Explorer === "Core" ? 2 : 1) + s.trips;
  const trace = `${choice} · needed ${need} MW, set ${burn}, safe to ${limit}.`;
  const leave = orders.Explorer !== "Core" ? "Recorder only by choice"
    : released ? "Core released for power" : cost > coreBeats ? "Core window closed" : "";
  const result = burn < need
    ? `Missed the gap. Tug diverted to Haven empty. ${trace}`
    : `${leave || "Recorder and core aboard"} · ${s.recorder + (leave ? 0 : s.core)} cr. ${trace} ${cost} beats used.`;
  return { ...s, orders, ship, result };
}
