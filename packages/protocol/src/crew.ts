export interface Spawn {
  readonly id: string;
  readonly roomId: string;
}

export interface CrewMember extends Spawn {
  readonly connected: boolean;
  readonly station: string | null;
}

// Each item has exactly one location. A carried item travels with its owner.
export type CargoLocation = { readonly itemId: string } & (
  | { readonly roomId: string; readonly carrier: null }
  | { readonly roomId: null; readonly carrier: string }
);

export interface CrewState {
  readonly members: readonly CrewMember[];
  readonly cargo: readonly CargoLocation[];
  readonly stations: readonly { readonly roomId: string; readonly id: string }[];
}

export type CrewAction = { readonly actor: string } & (
  | { readonly kind: "move"; readonly roomId: string }
  | { readonly kind: "station"; readonly station: string | null }
  | { readonly kind: "pickup"; readonly itemId: string }
  | { readonly kind: "drop" }
);

// Only the session owner may issue presence events.
export type CrewEvent = CrewAction | { readonly actor: string; readonly kind: "disconnect" | "rejoin" };
