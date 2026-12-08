import { createRng, type DeterministicRng } from "./prng.js";

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => (v === undefined ? "null" : canonicalize(v))).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`).join(",")}}`;
}

/**
 * Pure 64-bit FNV-1a hash over canonical JSON representation of state.
 * Works identically in Node.js and browser runtimes.
 */
export function hashState(state: unknown): string {
  const input = canonicalize(state);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;

  for (let i = 0; i < input.length; i++) {
    hash ^= BigInt(input.charCodeAt(i));
    hash = (hash * prime) & mask;
  }

  return hash.toString(16).padStart(16, "0");
}

export interface TickRunnerOptions<TState, TCommand> {
  readonly seed: number;
  readonly initialState: TState;
  readonly step: (
    state: TState,
    commands: readonly TCommand[],
    rng: DeterministicRng,
    tick: number,
  ) => TState;
}

export interface TickRunner<TState, TCommand> {
  advanceTick(commands?: readonly TCommand[]): TState;
  getTick(): number;
  getState(): TState;
  getStateHash(): string;
  getRngState(): number;
}

export function createTickRunner<TState, TCommand>(
  options: TickRunnerOptions<TState, TCommand>,
): TickRunner<TState, TCommand> {
  const rng = createRng(options.seed);
  let tick = 0;
  let state = options.initialState;

  return {
    advanceTick(commands: readonly TCommand[] = []): TState {
      tick += 1;
      state = options.step(state, commands, rng, tick);
      return state;
    },
    getTick(): number {
      return tick;
    },
    getState(): TState {
      return state;
    },
    getStateHash(): string {
      return hashState(state);
    },
    getRngState(): number {
      return rng.getState();
    },
  };
}
