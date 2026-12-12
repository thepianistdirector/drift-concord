import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";
import {
  POWERED_SUBSYSTEM_IDS, SUBSYSTEM_IDS, validateExpeditionManifest,
  type ShipSystemCommand, type ShipSystemsState,
} from "@drift-concord/protocol";
import {
  createRng, createShipSystemsState, hashState, MAX_BREACH_LEVEL,
  replay, stepShipSystems,
} from "../src/index.js";

const pack = validateExpeditionManifest(JSON.parse(
  readFileSync("content/expeditions/derelict-01.json", "utf8"),
));
if (!pack.ok) throw new Error("Invalid expedition");
const initialState = createShipSystemsState(pack.manifest);
const breach = {
  kind: "apply_damage", subsystem: "reactor", amount: 60, roomId: "spine", breachAmount: 2,
} as const;
const repair = { kind: "repair_subsystem", subsystem: "reactor" } as const;
const runs: Record<string, ShipSystemCommand[]> = {
  thrust: [{ kind: "set_power", subsystem: "propulsion", megawatts: 4 }],
  overload: [{ kind: "set_power", subsystem: "propulsion", megawatts: 8 }],
  collar: [{ kind: "toggle_door", roomA: "airlock", roomB: "derelict-airlock", open: true }],
  damage: [breach, repair],
  recovery: [breach, repair, repair, repair, { kind: "seal_breach", roomId: "spine" },
    { kind: "reset_breakers" }],
};
const file = "packages/sim/test/ship-hashes.json";
const actual = Object.fromEntries(Object.entries(runs).map(([name, commands]) => [
  name,
  replay<ShipSystemsState, ShipSystemCommand>(
    { seed: 17, initialState, step: stepShipSystems },
    commands.map((command, i) => ({ tick: i + 1, command })), 20,
  ).hash,
]));
if (process.env.UPDATE_GOLDEN === "1") writeFileSync(file, JSON.stringify(actual, null, 2) + "\n");

it.each(Object.keys(runs))("pins the %s replay", name => {
  expect(actual[name]).toBe(JSON.parse(readFileSync(file, "utf8"))[name]);
});

const rooms = Object.keys(initialState.rooms);
const doors = Object.values(initialState.doors);

function stress(seed: number) {
  const rng = createRng(seed);
  const pick = <T>(list: readonly T[]) => list[rng.nextInt(0, list.length - 1)]!;
  function command(): ShipSystemCommand {
    const door = pick(doors);
    switch (rng.nextInt(0, 5)) {
      case 0: return { kind: "set_power", subsystem: pick(POWERED_SUBSYSTEM_IDS), megawatts: rng.nextInt(0, 14) };
      case 1: return { kind: "toggle_door", roomA: door.roomA, roomB: door.roomB, open: rng.next() < 0.5 };
      case 2: return { kind: "apply_damage", subsystem: pick(SUBSYSTEM_IDS), amount: rng.nextInt(1, 80),
        roomId: pick(rooms), breachAmount: rng.nextInt(0, 4) };
      case 3: return { kind: "repair_subsystem", subsystem: pick(SUBSYSTEM_IDS) };
      case 4: return { kind: "reset_breakers" };
      default: return { kind: "seal_breach", roomId: pick(rooms) };
    }
  }
  let state = initialState;
  for (let tick = 1; tick <= 2000; tick++) {
    const cmd = command();
    const prev = state;
    state = stepShipSystems(prev, [cmd]);
    function fail(rule: string): never {
      throw new Error(`${rule} at seed ${seed}, tick ${tick}: ${JSON.stringify(cmd)}`);
    }
    const load = Object.values(state.powerAllocationMw).reduce((sum, mw) => sum + mw, 0);
    if (load > state.effectiveReactorOutputMw && !state.breakerTripped) fail("overload");
    if (state.breakerTripped && state.propulsionThrust !== 0) fail("stalled thrust");
    const spent = prev.repairParts - state.repairParts;
    let oxygen = state.oxygenReserve - prev.oxygenReserve;
    if (!(oxygen <= 0 && state.oxygenReserve >= 0)) fail("reserve");
    for (const id of rooms) {
      const room = state.rooms[id]!;
      if (!(room.oxygen >= 0 && room.oxygen <= 100 && room.breachLevel >= 0 &&
        room.breachLevel <= MAX_BREACH_LEVEL)) fail("atmosphere");
      if (room.breachLevel < prev.rooms[id]!.breachLevel &&
        (cmd.kind !== "seal_breach" || cmd.roomId !== id || spent !== 1)) fail("free seal");
      oxygen += room.oxygen - prev.rooms[id]!.oxygen;
    }
    if (oxygen > 0) fail("created air");
    for (const edge of doors) {
      const a = prev.doors[edge.id]!;
      const b = state.doors[edge.id]!;
      if (a.roomA !== b.roomA || a.roomB !== b.roomB) fail("door endpoints");
      if (a.open === b.open) continue;
      if (cmd.kind !== "toggle_door" || b.open !== cmd.open ||
        b.roomA !== cmd.roomA || b.roomB !== cmd.roomB) fail("unexpected door change");
      if (state.rooms[b.roomA]!.zone !== state.rooms[b.roomB]!.zone &&
        prev.subsystems.airlock.status !== "nominal") fail("unpowered crossing");
    }
    if (state.repairParts < 0 || (spent !== 0 && spent !== 1)) fail("parts");
    if (spent && cmd.kind !== "seal_breach" && cmd.kind !== "repair_subsystem") fail("unexpected cost");
    for (const id of SUBSYSTEM_IDS) {
      const after = state.subsystems[id];
      if (!(after.integrity >= 0 && after.integrity <= 100)) fail("integrity");
      if (after.integrity > prev.subsystems[id].integrity && spent !== 1) fail("free repair");
    }
  }
  return hashState(state);
}

it("checks every tick and reproduces 200 seeded command streams", () => {
  for (let seed = 0; seed < 200; seed++) {
    const first = stress(seed);
    expect(stress(seed), `seed ${seed}`).toBe(first);
  }
}, 120_000);

const forbidden = new Set([
  "process", "Date", "performance", "setTimeout", "setInterval", "setImmediate", "queueMicrotask",
  "requestAnimationFrame", "WebSocket", "XMLHttpRequest", "EventSource", "fetch",
  "window", "document", "navigator", "localStorage", "sessionStorage", "crypto",
]);
// Restrict direct date formatting to a literal locale and a fixed UTC zone.
// A later spread or computed key could override the zone.
function ambientZone(node: ts.Node) {
  if (!(ts.isNewExpression(node) || ts.isCallExpression(node))) return false;
  const target = node.expression;
  if (!ts.isPropertyAccessExpression(target) || target.name.text !== "DateTimeFormat"
      || !ts.isIdentifier(target.expression) || target.expression.text !== "Intl") return false;
  const [locale, options] = node.arguments ?? [];
  if (!locale || !ts.isStringLiteral(locale) || !options || !ts.isObjectLiteralExpression(options)) return true;
  let utc = false;
  for (const option of options.properties) {
    if (!ts.isPropertyAssignment(option) || ts.isComputedPropertyName(option.name)) return true;
    if ((ts.isIdentifier(option.name) || ts.isStringLiteral(option.name)) && option.name.text === "timeZone") {
      utc = ts.isStringLiteral(option.initializer) && option.initializer.text === "UTC";
    }
  }
  return !utc;
}

function violations(path: string, source: string) {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
  const lines = source.split(/\r?\n/);
  const errors: string[] = [];
  function visit(node: ts.Node) {
    const name = ts.isIdentifier(node) ? node.text : "";
    const module = ts.isStringLiteral(node) && /^(?:node:)?(?:net|tls|http2?|https|dgram|dns|timers|perf_hooks|process|crypto)(?:\/|$)/.test(node.text);
    const dynamic = ts.isElementAccessExpression(node) && ts.isStringLiteral(node.argumentExpression)
      && (node.argumentExpression.text === "random" || forbidden.has(node.argumentExpression.text));
    // DateTimeFormat also reads the clock when the time argument is omitted.
    const implicitTime = ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && ["format", "formatToParts"].includes(node.expression.name.text)
      && (!node.arguments.length || ts.isVoidExpression(node.arguments[0]!)
        || node.arguments[0]!.getText(file) === "undefined");
    if (ambientZone(node) || implicitTime || forbidden.has(name) || name === "random" || dynamic || module) {
      const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
      if (!/\/\/ purity-ignore: \S/.test(lines[line]!)) {
        errors.push(`${path}:${line + 1} ${node.getText(file)}`);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return errors;
}

it("keeps nondeterministic APIs out of simulation source", () => {
  const root = "packages/sim/src";
  const bad = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter(name => /\.[cm]?[jt]sx?$/.test(name))
    .flatMap(name => {
      const path = join(root, name);
      return violations(path, readFileSync(path, "utf8"));
    });
  expect(bad).toEqual([]);
});

it.each(["Math.random()", "Date.now()", "performance.now()", "setTimeout(fn)", "fetch(url)",
  "process.hrtime.bigint()", "process.uptime()", "process.env", 'import {hrtime} from "node:process"',
  "document.title", 'import http from "node:http"', 'Math["random"]()'])("reports file and line for %s", code => {
  expect(violations("test.ts", "\n" + code)[0]).toMatch(/^test.ts:2 /);
  expect(violations("test.ts", code + " // purity-ignore: fixture")).toEqual([]);
});

it.each(["format", "formatToParts"])("requires an explicit time for %s", method => {
  const local = 'new Intl.DateTimeFormat("en").' + method;
  const call = 'new Intl.DateTimeFormat("en", {timeZone:"UTC"}).' + method;
  expect(violations("test.ts", local + "(0)")).toHaveLength(1);
  expect(violations("test.ts", 'Intl.DateTimeFormat("en", {}).'+method+'(0)')).toHaveLength(1);
  expect(violations("test.ts", 'new Intl.DateTimeFormat("en", {timeZone:"UTC", ...options})')).toHaveLength(1);
  expect(violations("test.ts", call + "(void 0)")).toHaveLength(1);
  expect(violations("test.ts", call + "()")).toHaveLength(1);
  expect(violations("test.ts", call + "(undefined)")).toHaveLength(1);
  expect(violations("test.ts", call + "(0)")).toEqual([]);
});
