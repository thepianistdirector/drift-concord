import type { RoomZone } from "./types.js";

export type SubsystemId =
  | "reactor"
  | "propulsion"
  | "life-support"
  | "airlock"
  | "cargo-clamp";

export type PoweredSubsystemId = Exclude<SubsystemId, "reactor">;

export const SUBSYSTEM_IDS: readonly SubsystemId[] = [
  "reactor",
  "propulsion",
  "life-support",
  "airlock",
  "cargo-clamp",
] as const;

export const POWERED_SUBSYSTEM_IDS: readonly PoweredSubsystemId[] = [
  "propulsion",
  "life-support",
  "airlock",
  "cargo-clamp",
] as const;

export type SubsystemStatus = "nominal" | "stalled" | "damaged" | "offline";

export type FailureCode =
  | "BROWNOUT_OVERLOAD"
  | "HULL_BREACH"
  | "SUBSYSTEM_DAMAGED"
  | "NO_POWER"
  | "REPAIR_PARTS_EXHAUSTED";

export interface FailureDiagnosis {
  readonly code: FailureCode;
  readonly subsystem: SubsystemId;
  readonly summary: string;
  readonly requiredRepairParts: number;
  readonly requiredRepairTicks: number;
}

export interface SubsystemState {
  readonly integrity: number;
  readonly status: SubsystemStatus;
  readonly repairProgressTicks: number;
  readonly diagnosis: FailureDiagnosis | null;
}

export interface RoomAtmosphere {
  readonly id: string;
  readonly zone: RoomZone;
  readonly oxygen: number;
  readonly breachLevel: number;
}

export interface DoorState {
  readonly id: string;
  readonly roomA: string;
  readonly roomB: string;
  readonly open: boolean;
}

export interface ShipSystemsState {
  readonly tick: number;
  readonly nominalReactorOutputMw: number;
  readonly degradedReactorOutputMw: number;
  readonly effectiveReactorOutputMw: number;
  readonly breakerTripped: boolean;
  readonly repairParts: number;
  readonly oxygenReserve: number;
  readonly propulsionThrust: number;
  readonly powerAllocationMw: Readonly<Record<PoweredSubsystemId, number>>;
  readonly subsystems: Readonly<Record<SubsystemId, SubsystemState>>;
  readonly rooms: Readonly<Record<string, RoomAtmosphere>>;
  readonly doors: Readonly<Record<string, DoorState>>;
}

export type ShipSystemCommand =
  | { readonly kind: "set_power"; readonly subsystem: PoweredSubsystemId; readonly megawatts: number }
  | { readonly kind: "toggle_door"; readonly roomA: string; readonly roomB: string; readonly open: boolean }
  | {
      readonly kind: "apply_damage";
      readonly subsystem: SubsystemId;
      readonly amount: number;
      readonly roomId?: string;
      readonly breachAmount?: number;
    }
  | { readonly kind: "reset_breakers" }
  | { readonly kind: "repair_subsystem"; readonly subsystem: SubsystemId }
  | { readonly kind: "seal_breach"; readonly roomId: string };
