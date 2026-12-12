import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { validateExpeditionManifest } from "@drift-concord/protocol";
import { createCrew, stepCrew } from "../src/crew.js";
import { createShipSystemsState, stepShipSystems } from "../src/ship-systems.js";
import { hashState } from "../src/clock.js";

const pack = validateExpeditionManifest(JSON.parse(
  readFileSync("content/expeditions/derelict-01.json", "utf8"),
));
if (!pack.ok) throw new Error("Invalid fixture");
const manifest = pack.manifest;
const ship = createShipSystemsState(manifest);
const start = (roomId: string) => createCrew(manifest, [
  { id: "ada", roomId }, { id: "lee", roomId },
]);
const take = (actor: string) => ({ kind: "pickup", actor, itemId: "black-box" } as const);
const walk = (roomId: string) => ({ kind: "move", actor: "ada", roomId } as const);

it("requires adjacent open doors and an operating airlock for a crossing", () => {
  const crew = start("airlock");
  const cross = walk("derelict-airlock");
  expect(stepCrew(crew, ship, [walk("bridge"), cross])).toEqual(crew);
  const open = stepShipSystems(ship, [
    { kind: "toggle_door", roomA: "airlock", roomB: cross.roomId, open: true },
  ]);
  expect(stepCrew(crew, open, [cross]).members[0]?.roomId).toBe(cross.roomId);
  const down = stepShipSystems(open, [{ kind: "set_power", subsystem: "airlock", megawatts: 0 }]);
  expect(stepCrew(crew, down, [cross])).toEqual(crew);
  const shut = stepShipSystems(ship, [
    { kind: "toggle_door", roomA: "airlock", roomB: "cargo-hold", open: false },
  ]);
  expect(stepCrew(crew, shut, [walk("cargo-hold")])).toEqual(crew);
});

it("reserves a local station exclusively until movement or disconnect", () => {
  const helm = { kind: "station", actor: "ada", station: "helm" } as const;
  const other = { ...helm, actor: "lee" };
  const initial = start("bridge");
  const seated = stepCrew(initial, ship, [helm, other]);
  expect(seated.members.map(m => m.station)).toEqual(["helm", null]);
  for (const leave of [walk("spine"), { kind: "disconnect", actor: "ada" }] as const) {
    const next = stepCrew(seated, ship, [leave, helm, other]);
    expect(next.members.map(m => m.station)).toEqual([null, "helm"]);
  }
  expect(stepCrew(initial, ship, [{ ...helm, station: "power-grid" }])).toEqual(initial);
});

it("settles concurrent grabs once in authoritative order and replays identically", () => {
  for (const [first, second] of [["lee", "ada"], ["ada", "lee"]] as const) {
    const crew = start("wreck-corridor");
    const before = hashState(crew);
    const run = () => stepCrew(crew, ship, [take(first), take(second)]);
    expect(run().cargo.filter(c => c.itemId === "black-box")).toEqual([
      { itemId: "black-box", carrier: first, roomId: null },
    ]);
    expect(hashState(run())).toBe(hashState(run()));
    expect(hashState(crew)).toBe(before);
  }
});

it("drops at the last room, lets a peer recover, and rejoins without rolling back", () => {
  const crew = start("wreck-corridor");
  const drop = { kind: "disconnect", actor: "ada" } as const;
  const lost = stepCrew(crew, ship, [take("ada"), walk("stern-vault"), drop, drop, walk("wreck-corridor")]);
  expect(lost.cargo[0]).toEqual({ itemId: "black-box", carrier: null, roomId: "stern-vault" });
  expect(stepCrew(lost, ship, [take("ada"), take("lee")])).toEqual(lost);
  const back = stepCrew(lost, ship, [
    { kind: "move", actor: "lee", roomId: "stern-vault" }, take("lee"),
    { kind: "rejoin", actor: "ada" }, take("ada"),
  ]);
  expect(back.members[0]).toMatchObject({ connected: true, roomId: "stern-vault" });
  expect(back.cargo[0]?.carrier).toBe("lee");
  expect(back.cargo.map(c => c.itemId)).toEqual(manifest.salvageItems.map(c => c.id));
});

it("rejects duplicate identities and invalid spawns and ignores unknown actors", () => {
  expect(() => createCrew(manifest, [{ id: "ada", roomId: "void" }])).toThrow();
  const actor = { id: "ada", roomId: "bridge" };
  expect(() => createCrew(manifest, [actor, actor])).toThrow();
  const crew = start("wreck-corridor");
  expect(stepCrew(crew, ship, [take("nobody")])).toEqual(crew);
});

it("frees hands and stations explicitly without losing either core", () => {
  const crew = start("stern-vault");
  const next = stepCrew(crew, ship, [
    { kind: "station", actor: "ada", station: "vault-release" },
    { kind: "pickup", actor: "ada", itemId: "cryo-alpha" },
    { kind: "pickup", actor: "ada", itemId: "nav-core" },
  ]);
  expect(next.cargo.map(c => c.carrier)).toEqual([null, "ada", null]);
  expect(stepCrew(next, ship, [
    { kind: "station", actor: "ada", station: null },
    { kind: "drop", actor: "ada" },
  ])).toEqual(crew);
});

it("keeps same-named stations in distinct rooms independent on older layouts", () => {
  const rooms = manifest.ship.rooms.map(room => room.id === "spine"
    ? { ...room, stations: [...room.stations, "helm"] } : room);
  const legacy = { ...manifest, ship: { ...manifest.ship, rooms } };
  const initial = createCrew(legacy, [{id:"ada", roomId:"bridge"}, {id:"lee", roomId:"spine"}]);
  const seated = stepCrew(initial, createShipSystemsState(legacy), [
    {kind:"station", actor:"ada", station:"helm"},
    {kind:"station", actor:"lee", station:"helm"},
  ]);
  expect(seated.members.map(member => member.station)).toEqual(["helm", "helm"]);
});

it("ignores malformed events without losing later commands", () => {
  const initial = start("bridge");
  const junk = [null, undefined, false] as unknown as Parameters<typeof stepCrew>[2];
  expect(stepCrew(initial, ship, [...junk, walk("spine")])).toEqual(stepCrew(initial, ship, [walk("spine")]));
});
