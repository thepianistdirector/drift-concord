# Drift Concord — Agent & Maintainer Working Contract

Drift Concord (`github.com/thepianistdirector/drift-concord`, AGPL-3.0) is an open-source reference for cooperative starship simulation: a reusable deterministic simulation engine and inspectable expedition format with a zero-install 2D top-down web slice.

## Owner Direction (Recorded 2026-12-08)

- **12-month north star:** Open-source reference for cooperative starship simulation — reusable engine and expedition format prioritizing architecture and modding over content volume. `(owner: 2026-12-08-drift-concord-drift-concord-north-star-fc6aed)`
- **First users & contributors:** Tanduna developers/agents and small indie friend groups (4–6 players) who can playtest zero-install and open small PRs on ship systems or missions. `(owner: 2026-12-08-drift-concord-drift-concord-first-audience-a00093)`
- **v0.1 proof & stack:** Zero-install 2D top-down TypeScript web slice with a deterministic authoritative server: 1 walkable ship, 1 derelict, 4 meaningful crew roles (Pilot, Engineer, Field Explorer, Quartermaster/Cargo), and 1 15–20 minute salvage expedition with reconnect recovery and debrief. `(owner: 2026-12-08-drift-concord-drift-concord-v01-proof-stack-af7179)`
- **Out of scope:** Monetization/tokens, a massive procedural galaxy, and complex 3D art. Keep expedition authoring/editor tooling and community hosting in the near-term roadmap. `(owner: 2026-12-08-drift-concord-drift-concord-out-of-scope-fd20d7)`

## Architecture & Invariants

Planned TypeScript monorepo layout (npm workspaces, strict TS, Vitest):

- `packages/protocol`: Wire messages, input commands, expedition package schema, and shared read-only state types.
- `packages/sim`: Pure, deterministic fixed-tick simulation (PRNG, ship power/propulsion/oxygen/doors/damage/repair, walkable rooms, stations, portable cargo ownership, expedition phase machine & role-decision metrics). Zero DOM or network dependencies.
- `packages/server`: Authoritative fixed-tick WebSocket server, session/reconnect rehydration, and strict expedition-package validation before mutating ship state.
- `packages/web`: Zero-install HTML5 Canvas 2D top-down client with remappable controls, role HUD, disconnect/reconnect indicator, and debrief screen.
- `content/expeditions/`: Inspectable JSON expedition packages authored without changing core simulation code.

Domain invariants (see `.agents/skills/drift-concord-validation/SKILL.md`):
1. **Determinism:** Given the same seed, expedition manifest, and timestamped input command log, `packages/sim` must replay to byte-identical state hashes.
2. **Authoritative state:** Ship resources (power, oxygen, damage, salvage cargo) and ownership live strictly on the authoritative simulation; never silently restore lost resources or duplicate cargo on reconnect or concurrent interaction.
3. **Every seat matters:** Expeditions must present consequential decisions for all crew roles and remain completable if one crew member disconnects.
4. **Safe modding:** Malformed expedition packages must fail validation before affecting any running or persistent ship state.

## Working Rules & Verification

- **One task, one branch, one PR:** Keep PRs focused (~600 changed lines or fewer). Write a failing test or acceptance check first, then make the smallest change that turns it green.
- **No heavy commands on developer laptops in automated runs:** Run full builds, typechecks, and test suites on the configured Linux runner (`t3-lab`) or GitHub Actions CI.
- **Checks:**
  - Repo & quest manifest validation: `node scripts/validate-repo.mjs`
  - Workspace checks (once scaffolded): `npm run typecheck && npm test`
- **Cross-family PR review:** Every PR carries `Built-by: <executed-model-id>` in its body and is reviewed by two independent model families listed in `.github/review-models.json`. Merge only when CI is green on the PR head and both cross-family `<!-- review-bound v1 -->` `APPROVE` comments match the current head SHA.
- **Language & License:** Code, docs, issues, and commit messages are in English. All contributions are licensed under GNU AGPL-3.0 (`LICENSE`). Never commit secrets, credentials, or private data.
