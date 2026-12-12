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
  credits: number;
  recorder: number;
  core: number;
  windowBeats: number;
  cargo?: "empty" | "recorder" | "core";
  escort: boolean;
  rescued: boolean;
}

export function crossing(pack: ExpeditionManifest, seed: number, escort = false,
  drill?: { gap: number; limit: number; beats: number }): Crossing {
  if (drill !== undefined && (!drill || ![4,5,6,7].includes(drill.gap)
    || ![5,6].includes(drill.limit) || ![5,6].includes(drill.beats))) throw new Error("Invalid drill");
  const rng = createRng(seed);
  const value = (id: string) => pack.salvageItems.find(item => item.id === id)!.value;
  return {
    ship: createShipSystemsState(pack), escort, rescued: false, windowBeats: drill?.beats ?? 5,
    gap: drill?.gap ?? rng.nextInt(5, 7), spare: drill?.limit ?? rng.nextInt(5, 6),
    trips: 0, calls: {}, orders: {}, result: "", credits: 0, recorder: value("black-box"), core: value("nav-core"),
  };
}

function readings(s: Crossing) {
  return {
    gap: s.gap - Number(s.orders.Spotter === "Mark"),
    limit: s.spare + Number(["Release", "Tow Wick"].includes(s.orders.Quartermaster ?? "")),
    coreBeats: s.windowBeats + Number(s.orders.Rigger === "Tether"),
  };
}

/** The station log may only include its own instrument. Orders and explicit calls are public. */
export function instrument(s: Crossing, seat: Seat) {
  const { gap, limit } = readings(s);
  return seat === "Pilot" ? gap : seat === "Engineer" ? limit : null;
}

export function view(s: Crossing, seat: Seat) {
  const { gap, limit, coreBeats } = readings(s);
  const ready = Boolean(s.orders.Engineer && s.orders.Explorer && s.orders.Quartermaster);
  const panels: Record<Seat, [string, string[]]> = {
    Pilot: [`Gap needs ${gap} MW. Call it, then ask the Engineer for the safe limit.`,
      ["Call gap", ...(ready ? ["Gap", "Wide", ...(s.escort ? ["Follow Wick"] : [])] : [])]],
    Engineer: [`Safe limit ${limit} MW. Ask for the gap. Set a burn to reset a trip.`,
      ["Call limit", "3 MW", "4 MW", "5 MW", "6 MW", "7 MW"]],
    Explorer: ["Recorder takes 1 beat. Take the navigation core too for 2 beats total.", ["Recorder", "Core"]],
    Quartermaster: ["Keep the core cold or release it for 1 extra MW. The recorder has its own tether.", ["Clamp", "Release", ...(s.escort ? [] : ["Tow Wick"])]],
    Spotter: ["Mark a clear line to lower the gap requirement by 1 MW.", ["Mark"]],
    Rigger: ["Rig a second tether to gain one beat for the core.", ["Tether"]],
  };
  const [reading, actions] = panels[seat];
  return {
    reading, actions: s.result ? (seat === "Pilot" ? ["Next run", "Pass the helm"] : []) : actions,
    orders: s.orders, calls: Object.values(s.calls), result: s.result, trips: s.trips, coreBeats,
    escort: s.escort,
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
  const tow = orders.Quartermaster === "Tow Wick";
  const released = tow || orders.Quartermaster === "Release";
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
  const need = wide || choice === "Follow Wick" ? 3 : gap;
  const cost = (wide ? 3 : 1) + (orders.Explorer === "Core" ? 2 : 1) + s.trips + Number(tow);
  const trace = `${choice} · ${burn} MW.`;
  const rescued = tow && !s.escort && orders.Explorer === "Core" && cost <= coreBeats && burn >= need;
  const leave = orders.Explorer !== "Core" ? "Recorder only by choice"
    : rescued ? "Wick in tow. Cold core lost"
    : tow ? "Tide missed. Core lost, Wick adrift"
    : released ? "Core released for power" : cost > coreBeats ? "Core window closed" : "";
  const credits = burn < need ? 0 : s.recorder + (leave ? 0 : s.core);
  const result = burn < need
    ? `Missed the gap. Tug diverted to Haven empty. ${trace}`
    : `${leave || "Recorder and core aboard"} · ${credits} cr. ${trace} ${cost} beats used.`;
  return { ...s, orders, ship, result, credits, rescued, cargo: burn < need ? "empty" : leave ? "recorder" : "core" };
}
