import { createRng, type DeterministicRng } from "./prng.js";

const utf8Encoder = new TextEncoder();

function canonicalize(value: unknown): string {
  if (typeof value === "bigint") {
    throw new TypeError("State cannot contain bigint values");
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError(`State cannot contain non-finite number: ${value}`);
    }
    return Object.is(value, -0) ? "0" : JSON.stringify(value);
  }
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
 * Standard 64-bit FNV-1a hash over UTF-8 bytes of canonical JSON state.
 * Works identically in Node.js, browsers, and external verification tools.
 */
export function hashState(state: unknown): string {
  const bytes = utf8Encoder.encode(canonicalize(state));
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;

  for (let i = 0; i < bytes.length; i++) {
    hash ^= BigInt(bytes[i]!);
    hash = (hash * prime) & mask;
  }

  return hash.toString(16).padStart(16, "0");
}

export interface TimestampedCommand<TCommand> {
  readonly tick: number;
  readonly command: TCommand;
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

export interface ReplayResult<TState> {
  readonly tick: number;
  readonly state: TState;
  readonly hash: string;
  readonly rngState: number;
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

/**
 * Replays an ordered log of timestamped commands across `totalTicks` fixed ticks.
 * Preserves input order within each tick and throws on out-of-range or past ticks.
 */
export function replay<TState, TCommand>(
  options: TickRunnerOptions<TState, TCommand>,
  log: readonly TimestampedCommand<TCommand>[],
  totalTicks: number,
): ReplayResult<TState> {
  if (!Number.isSafeInteger(totalTicks) || totalTicks < 0) {
    throw new RangeError(`totalTicks must be a non-negative safe integer, got ${totalTicks}`);
  }

  const byTick = new Map<number, TCommand[]>();
  let lastTick = 1;
  for (let i = 0; i < log.length; i++) {
    const entry = log[i]!;
    if (!Number.isSafeInteger(entry.tick) || entry.tick < 1 || entry.tick > totalTicks) {
      throw new RangeError(`Command log[${i}] tick ${entry.tick} outside [1, ${totalTicks}]`);
    }
    if (entry.tick < lastTick) {
      throw new RangeError(
        `Command log[${i}] tick ${entry.tick} is earlier than previous tick ${lastTick}`,
      );
    }
    lastTick = entry.tick;
    let bucket = byTick.get(entry.tick);
    if (!bucket) {
      bucket = [];
      byTick.set(entry.tick, bucket);
    }
    bucket.push(entry.command);
  }

  const runner = createTickRunner(options);
  for (let t = 1; t <= totalTicks; t++) {
    runner.advanceTick(byTick.get(t) ?? []);
  }

  return {
    tick: runner.getTick(),
    state: runner.getState(),
    hash: runner.getStateHash(),
    rngState: runner.getRngState(),
  };
}
