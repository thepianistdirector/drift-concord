export type CrewRole = "pilot" | "engineer" | "field-explorer" | "quartermaster";

export const CREW_ROLES: readonly CrewRole[] = [
  "pilot",
  "engineer",
  "field-explorer",
  "quartermaster",
] as const;

export type RoomZone = "ship" | "derelict";

export type ExpeditionPhase =
  | "prep"
  | "transit"
  | "docking"
  | "salvage"
  | "crisis"
  | "return"
  | "debrief";

export interface RoomSpec {
  readonly id: string;
  readonly name: string;
  readonly zone: RoomZone;
  readonly initialOxygen: number;
  readonly stations: readonly string[];
  readonly neighbors: readonly string[];
}

export interface ShipSpec {
  readonly name: string;
  readonly reactorCapacity: number;
  readonly degradedReactorCapacity: number;
  readonly oxygenReserve: number;
  readonly cargoMassLimitKg: number;
  readonly rooms: readonly RoomSpec[];
}

export interface SalvageItemSpec {
  readonly id: string;
  readonly name: string;
  readonly roomId: string;
  readonly massKg: number;
  readonly value: number;
  readonly required: boolean;
}

export interface CrisisSpec {
  readonly id: string;
  readonly name: string;
  readonly trigger: string;
  readonly affectedSubsystems: readonly string[];
  readonly recoverable: boolean;
  readonly recoverySummary: string;
}

export interface RoleDecisionSpec {
  readonly role: CrewRole;
  readonly phase: ExpeditionPhase;
  readonly prompt: string;
  readonly consequence: string;
}

export interface DisconnectFallbackSpec {
  readonly disconnectedRole: CrewRole;
  readonly coveredBy: readonly CrewRole[];
  readonly route: string;
}

export interface ExpeditionManifest {
  readonly schemaVersion: "1.0";
  readonly id: string;
  readonly title: string;
  readonly sector: string;
  readonly targetDurationMinutes: {
    readonly min: number;
    readonly max: number;
  };
  readonly crewRange: {
    readonly min: number;
    readonly recommended: number;
    readonly max: number;
  };
  readonly ship: ShipSpec;
  readonly salvageItems: readonly SalvageItemSpec[];
  readonly crisis: CrisisSpec;
  readonly roleDecisions: readonly RoleDecisionSpec[];
  readonly disconnectFallbacks: readonly DisconnectFallbackSpec[];
}

export interface ValidationError {
  readonly path: string;
  readonly message: string;
}

export type ManifestValidationResult =
  | { readonly ok: true; readonly manifest: ExpeditionManifest }
  | { readonly ok: false; readonly errors: readonly ValidationError[] };
