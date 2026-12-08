export interface DeterministicRng {
  /** Returns a deterministic float in [0, 1). */
  next(): number;
  /** Returns a deterministic integer in [min, max] inclusive. */
  nextInt(min: number, max: number): number;
  /** Returns the current 32-bit internal PRNG state for serialization. */
  getState(): number;
}

/**
 * Pure Mulberry32 PRNG. Zero Math.random() or platform state dependencies.
 */
export function createRng(seed: number): DeterministicRng {
  let state = seed >>> 0;

  const nextUint32 = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };

  return {
    next(): number {
      return nextUint32() / 0x100000000;
    },
    nextInt(min: number, max: number): number {
      if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
        throw new RangeError(`Invalid integer range [${min}, ${max}]`);
      }
      const span = max - min + 1;
      if (span > 0x100000000) {
        throw new RangeError(`Integer range span ${span} exceeds 32-bit PRNG width`);
      }
      return min + (nextUint32() % span);
    },
    getState(): number {
      return state;
    },
  };
}
