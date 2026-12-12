# Drift Concord — Agent & Maintainer Working Contract

Drift Concord (`github.com/thepianistdirector/drift-concord`, AGPL-3.0) is building the open-source reference for cooperative starship simulation: a pure deterministic TypeScript engine, an inspectable JSON expedition format, a browser Visual Expedition & Ship Studio, Replay Theater, pluggable bot/agent crew APIs, and single-command federated community hosting—starting from a zero-install 2D top-down web slice.

## Owner Direction (Recorded 2026-12-08)

- **12-month north star:** Open-source reference for cooperative starship simulation — reusable engine and expedition format prioritizing architecture and modding over content volume. `(owner: 2026-12-08-drift-concord-drift-concord-north-star-fc6aed)`
- **Ambition bar:** Bold, concrete, outcome-driven 12-month vision and full 4-quarter roadmap starting from what Drift Concord changes for players, modders, and communities; small scoped quests must ladder clearly into that arc. `(owner: 2026-12-08-drift-concord-drift-concord-ambition-directi-f889c0)`
- **First users & contributors:** Tanduna developers/agents and small indie friend groups (4–6 players) who can playtest zero-install and open small PRs on ship systems or missions. `(owner: 2026-12-08-drift-concord-drift-concord-first-audience-a00093)`
- **v0.1 proof & stack:** Zero-install 2D top-down TypeScript web slice with a deterministic authoritative server: 1 walkable ship, 1 derelict, 4 meaningful crew roles (Pilot, Engineer, Field Explorer, Quartermaster/Cargo), and 1 15–20 minute salvage expedition with reconnect recovery and debrief. `(owner: 2026-12-08-drift-concord-drift-concord-v01-proof-stack-af7179)`
- **Out of scope:** Monetization/tokens, a massive procedural galaxy, and complex 3D art. Keep expedition authoring/editor tooling and community hosting in the near-term roadmap. `(owner: 2026-12-08-drift-concord-drift-concord-out-of-scope-fd20d7)`

## Architecture & Invariants

TypeScript monorepo layout (npm workspaces, strict TS, Vitest):

- `packages/protocol`: Wire messages, input commands, expedition/ship package schemas, and shared read-only state types (lands in M0).
- `packages/sim`: Pure, deterministic fixed-tick simulation (PRNG, ship power/propulsion/oxygen/doors/damage/repair, walkable rooms, stations, portable cargo ownership, expedition phase machine, replay log codec, bot/agent hook, and role-decision metrics). Zero DOM, clock, `Math.random()`, or network dependencies (lands in M0–M2).
- `packages/server`: Authoritative fixed-tick WebSocket server, session/reconnect rehydration, strict expedition-package validation, transparent moderation logs, persistence migrations, and federated sector handoff (lands in M2–M4).
- `packages/web`: Zero-install HTML5 Canvas 2D top-down client with remappable controls, role HUD, disconnect/reconnect indicator, debrief screen, Replay Theater, and Visual Expedition & Ship Studio (lands in M2–M4).
- `content/expeditions/`: Inspectable JSON expedition packages authored without modifying `packages/sim`.

Domain invariants (see `.agents/skills/drift-concord-validation/SKILL.md`):
1. **Bit-identical determinism:** Given the same seed, expedition manifest, and timestamped input command log, `packages/sim` must replay to byte-identical state hashes across Node.js and browser runtimes.
2. **Authoritative state:** Ship resources (power, oxygen, damage, salvage cargo) and ownership live strictly on the authoritative simulation; never silently restore lost resources or duplicate cargo on reconnect, concurrent interaction, or server handoff.
3. **Every seat matters:** Expeditions must present consequential decisions for all four crew roles and remain completable if any single crew member disconnects.
4. **Sandbox-safe modding:** Malformed or hostile expedition packages must fail validation before affecting any running or persistent ship state.

## Working Rules & Verification

- **One task, one branch, one PR:** Keep PRs focused (~600 changed lines or fewer). Write a failing test or acceptance check first, then make the smallest change that turns it green.
- **No heavy commands on developer laptops in automated runs:** Run full builds, typechecks, and test suites in GitHub Actions CI (`runs-on: ubuntu-latest`) rather than locally on macOS.
- **Checks:**
  - Repo & quest manifest validation: `node scripts/validate-repo.mjs`
  - Workspace checks (once scaffolded in M0): `npm run typecheck && npm test`
- **OpenAI model for current work:** Use exactly `gpt-6.3-astra` at high effort or higher for new OpenAI builds and reviews. Verify effort from the execution record before attesting it. Keep historical attribution unchanged and never substitute a generic or older model ID.
- **Before any audit**, run `node scripts/review-preflight.mjs <PR> <author@effort> <reviewer@effort> <reviewer@effort>` from the trusted default branch. Stop on failure. Verify the [receipt path](docs/review-bound.md), actual effort and remaining round budget. Never start a fourth round.
- **Cross-family review.** Declare the actual model and effort on separate `Built-by:` and `Built-by-effort:` lines. A human uses `Built-by: human`. An undeclared external contributor requires owner verification. Ordinary work requires two independent model families outside the author's family. Only the [pinned historical batch](docs/review-bound.md#historical-batch) has a separate evidence path. The supplemental record is never an independent approval. Require green CI, the trusted `review-bound` status on the current head and all applicable repository and quest gates. A missing check blocks integration.
- **Language & License:** Code, docs, issues, and commit messages are in English. All contributions are licensed under GNU AGPL-3.0 (`LICENSE`). Never commit secrets, credentials, or private data.
