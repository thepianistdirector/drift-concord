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

  it("rejects non-object inputs cleanly", () => {
    const result = validateExpeditionManifest(null);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it("rejects broken room references, negative capacities, and missing role coverage", () => {
    const valid = JSON.parse(readFileSync(derelictPath, "utf8")) as Record<string, unknown>;
    const broken = structuredClone(valid) as {
      ship: { reactorCapacity: number; rooms: Array<{ id: string; neighbors: string[] }> };
      salvageItems: Array<{ roomId: string; massKg: number }>;
      roleDecisions: Array<{ role: string }>;
    };
    broken.ship.reactorCapacity = -5;
    broken.ship.rooms[0]!.neighbors.push("nonexistent-room");
    broken.salvageItems[0]!.roomId = "phantom-bay";
    broken.salvageItems[0]!.massKg = 0;
    broken.roleDecisions = broken.roleDecisions.filter((d) => d.role !== "engineer");

    const result = validateExpeditionManifest(broken);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const joined = result.errors.join("\n");
      expect(joined).toMatch(/reactorCapacity/);
      expect(joined).toMatch(/nonexistent-room/);
      expect(joined).toMatch(/phantom-bay/);
      expect(joined).toMatch(/engineer/);
    }
  });

  it("rejects asymmetric door links and disconnected rooms", () => {
    const valid = JSON.parse(readFileSync(derelictPath, "utf8")) as {
      ship: { rooms: Array<{ id: string; neighbors: string[] }> };
    };
    const disconnected = structuredClone(valid);
    const vault = disconnected.ship.rooms.find((r) => r.id === "stern-vault")!;
    vault.neighbors = [];

    const result = validateExpeditionManifest(disconnected);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.join("\n")).toMatch(/does not link back/);
    }
  });
});
