import { describe, expect, it } from "vitest";
import { createRng } from "../src/prng.js";
import { createTickRunner, hashState } from "../src/clock.js";

interface CounterState {
  value: number;
  draws: number[];
}

type CounterCmd =
  | { kind: "add"; amount: number }
  | { kind: "roll"; max: number };

describe("deterministic PRNG and fixed-tick runner", () => {
  it("produces identical sequences for the same seed and diverges for different seeds", () => {
    const a = createRng(1337);
    const b = createRng(1337);
    const c = createRng(1338);

    const seqA = Array.from({ length: 10 }, () => a.nextInt(0, 1000));
    const seqB = Array.from({ length: 10 }, () => b.nextInt(0, 1000));
    const seqC = Array.from({ length: 10 }, () => c.nextInt(0, 1000));

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
  });

  it("replays identical command logs to byte-identical state hashes", () => {
    const reducer = (
      state: CounterState,
      commands: readonly CounterCmd[],
      rng: ReturnType<typeof createRng>,
    ): CounterState => {
      let value = state.value;
      const draws = [...state.draws];
      for (const cmd of commands) {
        if (cmd.kind === "add") {
          value += cmd.amount;
        } else {
          draws.push(rng.nextInt(1, cmd.max));
        }
      }
      return { value, draws };
    };

    const log: Array<{ tick: number; command: CounterCmd }> = [
      { tick: 1, command: { kind: "add", amount: 5 } },
      { tick: 1, command: { kind: "roll", max: 100 } },
      { tick: 3, command: { kind: "roll", max: 50 } },
      { tick: 4, command: { kind: "add", amount: -2 } },
    ];

    const runOnce = () => {
      const runner = createTickRunner<CounterState, CounterCmd>({
        seed: 20261208,
        initialState: { value: 0, draws: [] },
        step: reducer,
      });
      for (let t = 1; t <= 5; t++) {
        const tickCmds = log.filter((e) => e.tick === t).map((e) => e.command);
        runner.advanceTick(tickCmds);
      }
      return {
        tick: runner.getTick(),
        state: runner.getState(),
        hash: runner.getStateHash(),
      };
    };

    const first = runOnce();
    const second = runOnce();

    expect(first.tick).toBe(5);
    expect(first.state).toEqual(second.state);
    expect(first.hash).toBe(second.hash);
    expect(first.hash).toBe(hashState(first.state));
  });
});
