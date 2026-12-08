# Drift Concord — Progress Log

## Current Status (2026-12-08)

- **Quarter / Milestone:** Q1 / M1 — Deterministic Physical Starship. M0 is complete; `DC-Q04` (ship systems) is merged; `DC-Q05` is the next quest.
- **License check:** `gh api repos/thepianistdirector/drift-concord/license --jq .license.spdx_id` returns `AGPL-3.0`.
- **Quests:** 12 scoped quests in `tanduna/quests.json`, mirrored as GitHub issues labeled `quest`. Done: `DC-Q01`–`DC-Q04` (issues #3–#6). Open for contributors: `DC-Q05`–`DC-Q12` (issues #7–#14).
- **Agent work paused (owner scope rule, 2026-12-08):** the director stops after the roadmap, the foundation task and this sync. New tasks start again only when the owner says so; contributors can pick up any open quest.

## Next Quests for Contributors

- **`DC-Q05`:** Walkable ship/derelict rooms, stations and conflict-safe portable cargo (builds on the ship systems state in `packages/sim/src/ship-systems.ts`).
- **`DC-Q06`:** Expedition lifecycle, role-decision debrief and replay log export.
- **`DC-Q07`, `DC-Q08`:** Authoritative WebSocket server with reconnect rehydration and the zero-install 2D browser slice.

## Merged PRs

- **PR #2 (`da4418c`):** Contributor-ready docs (`AGENTS.md`, `ROADMAP.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`), Q1–Q4 vision and roadmap, 12 Tanduna quests, repo validator, and `ubuntu-latest` CI plus `review-bound` workflows.
- **PR #15 (`f981c86`):** M0 foundation (`DC-Q01`–`DC-Q03`): TypeScript npm workspaces (`@drift-concord/protocol`, `@drift-concord/sim`), Mulberry32 PRNG, `replay()` and UTF-8 64-bit FNV-1a state hashing with golden tests, the `derelict-01` expedition script and JSON manifest, and a structured-error manifest validator.
- **PR #16 (`fff57ab`):** `DC-Q04` ship systems: power grid with breaker trips, propulsion, room oxygen with breaches, door equalization and a finite life-support reserve, machine-readable diagnoses, repairs bounded by ticks and parts, validation of untrusted commands, and replay tests. Reviewed by GPT-6.2 Astra only while Gemini 4 Neon was out of quota (see `BLOCKERS.md`).
