# How the tug remembers a decision

Start with [Ariadne’s Wake](../content/expeditions/derelict-01.json). Send the reactor more demand than it can deliver, wait one tick and try a reset. The load is still there. Someone has to reduce it before the ship can move. Replay must keep that failed reset too.

## Follow one input

1. Pass the JSON through [validateExpeditionManifest](../packages/protocol/src/expedition-validator.ts). Stop on errors. A valid pack describes the starting ship, including a 10 MW reactor and a closed docking link.
2. [createShipSystemsState](../packages/sim/src/ship-systems.ts) builds rooms, doors, allocations and a finite repair inventory. Accept only authorized commands from the session layer when one exists. The simulator checks command shape independently.
3. [replay](../packages/sim/src/clock.ts) groups an ordered command log by tick. It preserves order inside a tick. An idle tick still advances the ship. Pass the same starting state, tick count and seed on every run.
4. [stepShipSystems](../packages/sim/src/ship-systems.ts) applies commands in order, derives the breaker state and thrust, drains breaches, equalizes open doors in stable order and spends oxygen reserve. Allocating 8 MW to propulsion with the default other loads draws 12 MW. A tripped breaker holds thrust at zero.
5. [hashState](../packages/sim/src/clock.ts) sorts object keys and hashes the UTF-8 representation with 64-bit FNV-1a. A fingerprint helps detect divergence. It cannot authenticate a client. Compare the first differing tick before changing a fixture.

Keep time, rendering and transport outside the simulation. Use [createRng](../packages/sim/src/prng.ts) with a recorded seed for deterministic choices. The current tests exercise Node. Checking the same input on a browser and reconnecting a real network client require separate evidence.

## Try to break it

After installing dependencies, run `npm test -- packages/sim/test/guards.test.ts`.

- Change the thrust fixture from 4 MW to 3. Its hash must fail. Undo the change. Only after reviewing an intended rule change, run `UPDATE_GOLDEN=1 npm test -- packages/sim/test/guards.test.ts`, inspect [all five fingerprints](../packages/sim/test/ship-hashes.json) and rerun without the flag.
- The stress test feeds one command per tick for 2,000 ticks across 200 seeds, twice. A failure names a seed, tick and command. Reduce that prefix to a regression test before repairing the rule.
- The source scan reports direct uses of suspect APIs with a file and line. Direct date formatters need an explicit locale, UTC zone and timestamp. Keep presentation strings outside the simulation. The syntactic check can flag innocent identifiers or miss indirect calls. Reserve a same-line `// purity-ignore: reason` for a reviewed false positive. Never exempt an actual clock, network call, ambient randomness or DOM access.
