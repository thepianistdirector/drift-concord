import { describe, expect, it } from "vitest";
import { createRng } from "../src/prng.js";
import { hashState, replay, type TimestampedCommand } from "../src/clock.js";

interface CounterState {
  value: number;
  draws: number[];
  history: string[];
}

type CounterCmd =
  | { kind: "add"; amount: number }
  | { kind: "roll"; max: number };

describe("deterministic PRNG and fixed-tick replay runner", () => {
  it("matches golden cross-process sequences for seed 1337 and diverges for other seeds", () => {
    const a = createRng(1337);
    const b = createRng(1337);
    const c = createRng(1338);

    const seqA = Array.from({ length: 6 }, () => a.nextInt(0, 1000));
    const seqB = Array.from({ length: 6 }, () => b.nextInt(0, 1000));
    const seqC = Array.from({ length: 6 }, () => c.nextInt(0, 1000));

    expect(seqA).toEqual([539, 439, 228, 20, 572, 722]);
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
  });

  it("replays timestamped command logs in order with idle ticks to a golden state hash", () => {
    const reducer = (
      state: CounterState,
      commands: readonly CounterCmd[],
      rng: ReturnType<typeof createRng>,
      tick: number,
    ): CounterState => {
      let value = state.value;
      const draws = [...state.draws];
      const history = [...state.history, `${tick}:${commands.map((c) => c.kind).join(",")}`];
      for (const cmd of commands) {
        if (cmd.kind === "add") {
          value += cmd.amount;
        } else {
          draws.push(rng.nextInt(1, cmd.max));
        }
      }
      return { value, draws, history };
    };

    const log: readonly TimestampedCommand<CounterCmd>[] = [
      { tick: 1, command: { kind: "add", amount: 5 } },
      { tick: 1, command: { kind: "roll", max: 100 } },
      { tick: 3, command: { kind: "roll", max: 50 } },
      { tick: 4, command: { kind: "add", amount: -2 } },
    ];

    const opts = {
      seed: 20261208,
      initialState: { value: 0, draws: [], history: [] },
      step: reducer,
    };

    const first = replay(opts, log, 5);
    const second = replay(opts, log, 5);

    expect(first.tick).toBe(5);
    expect(first.state.history).toEqual(["1:add,roll", "2:", "3:roll", "4:add", "5:"]);
    expect(first.state).toEqual(second.state);
    expect(first.hash).toBe("0a11977cf0fc9f7e");
    expect(first.hash).toBe(second.hash);
    expect(first.hash).toBe(hashState(first.state));

    // Non-monotonic past tick throws
    const outOfOrder: readonly TimestampedCommand<CounterCmd>[] = [
      { tick: 3, command: { kind: "add", amount: 1 } },
      { tick: 2, command: { kind: "add", amount: 1 } },
    ];
    expect(() => replay(opts, outOfOrder, 5)).toThrow(RangeError);

    // Non-finite numbers and bigints are rejected by hashState
    expect(() => hashState({ x: Number.NaN })).toThrow(TypeError);
    expect(() => hashState({ x: 1n })).toThrow(TypeError);
    expect(hashState({ x: -0 })).toBe(hashState({ x: 0 }));
  });
});
