import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { validateExpeditionManifest } from "../src/expedition-validator.js";

const derelictPath = resolve(process.cwd(), "content/expeditions/derelict-01.json");

describe("validateExpeditionManifest", () => {
  it("accepts the canonical derelict-01 expedition manifest", () => {
    const raw = JSON.parse(readFileSync(derelictPath, "utf8")) as unknown;
    const result = validateExpeditionManifest(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.manifest.id).toBe("derelict-01");
      expect(result.manifest.roleDecisions.length).toBeGreaterThanOrEqual(4);
      expect(result.manifest.disconnectFallbacks.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("rejects non-object inputs cleanly with structured path", () => {
    const result = validateExpeditionManifest(null);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual([
        { path: "$", message: "Manifest root must be a JSON object" },
      ]);
    }
  });

  it("returns structured errors for broken references, bad budgets, fractional crew, null-proto values, and missing roles", () => {
    const valid = JSON.parse(readFileSync(derelictPath, "utf8")) as Record<string, unknown>;
    const broken = structuredClone(valid) as {
      crewRange: { min: number; recommended: number; max: number };
      ship: {
        reactorCapacity: number;
        oxygenReserve: number;
        cargoMassLimitKg: number;
        rooms: Array<{ id: string; initialOxygen: number; neighbors: string[] }>;
      };
      salvageItems: Array<{ roomId: unknown; massKg: number; required: boolean }>;
      roleDecisions: Array<{ role: unknown; phase: unknown }>;
    };
    broken.crewRange = { min: 3.5, recommended: 3.5, max: 3.5 };
    broken.ship.reactorCapacity = -5;
    broken.ship.oxygenReserve = 0;
    broken.ship.rooms[0]!.initialOxygen = 150;
    broken.ship.rooms[0]!.neighbors.push("nonexistent-room");
    broken.salvageItems[0]!.roomId = Object.create(null);
    broken.salvageItems[0]!.massKg = 999;
    broken.salvageItems[1]!.massKg = 0;
    broken.roleDecisions = broken.roleDecisions.filter((d) => d.role !== "engineer");
    broken.roleDecisions[0]!.role = Object.create(null);
    broken.roleDecisions[0]!.phase = Object.create(null);

    const result = validateExpeditionManifest(broken);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const paths = result.errors.map((e) => e.path);
      const messages = result.errors.map((e) => `${e.path}: ${e.message}`).join("\n");
      expect(paths).toContain("crewRange");
      expect(paths).toContain("ship.reactorCapacity");
      expect(paths).toContain("ship.oxygenReserve");
      expect(paths).toContain("ship.rooms[0].initialOxygen");
      expect(paths).toContain("ship.rooms[0].neighbors");
      expect(paths).toContain("salvageItems[0].roomId");
      expect(paths).toContain("salvageItems[0].massKg");
      expect(paths).toContain("salvageItems[1].massKg");
      expect(paths).toContain("roleDecisions[0].role");
      expect(paths).toContain("roleDecisions[0].phase");
      expect(messages).toMatch(/nonexistent-room/);
      expect(messages).toMatch(/engineer/);
      expect(messages).toMatch(/cargoMassLimitKg/);
    }

    const emptyRooms = structuredClone(valid) as { ship: { rooms: unknown[] } };
    emptyRooms.ship.rooms = [];
    const emptyResult = validateExpeditionManifest(emptyRooms);
    expect(emptyResult.ok).toBe(false);
    if (!emptyResult.ok) {
      expect(emptyResult.errors.some((e) => e.path === "ship.rooms")).toBe(true);
    }
  });

  it("rejects both asymmetric door links and truly unreachable rooms", () => {
    const valid = JSON.parse(readFileSync(derelictPath, "utf8")) as {
      ship: { rooms: Array<{ id: string; neighbors: string[] }> };
    };

    // One-way link only -> symmetry error
    const oneWay = structuredClone(valid);
    oneWay.ship.rooms.find((r) => r.id === "stern-vault")!.neighbors = [];
    const oneWayResult = validateExpeditionManifest(oneWay);
    expect(oneWayResult.ok).toBe(false);
    if (!oneWayResult.ok) {
      expect(oneWayResult.errors.some((e) => /does not link back/.test(e.message))).toBe(true);
    }

    // Both links removed -> stern-vault is symmetric (empty) yet unreachable
    const isolated = structuredClone(valid);
    isolated.ship.rooms.find((r) => r.id === "stern-vault")!.neighbors = [];
    const corridor = isolated.ship.rooms.find((r) => r.id === "wreck-corridor")!;
    corridor.neighbors = corridor.neighbors.filter((n) => n !== "stern-vault");
    const isolatedResult = validateExpeditionManifest(isolated);
    expect(isolatedResult.ok).toBe(false);
    if (!isolatedResult.ok) {
      expect(
        isolatedResult.errors.some(
          (e) => /stern-vault/.test(e.message) && /unreachable/.test(e.message),
        ),
      ).toBe(true);
    }
  });
});
