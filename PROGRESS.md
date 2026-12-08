# Drift Concord — Progress Log

## Current Status (2026-12-08)

- **Milestone:** M0 — Every Seat Matters (Launch Readiness & Foundation)
- **License check:** `gh api repos/thepianistdirector/drift-concord/license --jq .license.spdx_id` returns `AGPL-3.0` (verbatim GNU AGPL-3.0 retained untouched).
- **Direction locked:** Owner interview completed and recorded in `AGENTS.md` and `ROADMAP.md` (open-source reference for cooperative starship simulation; TypeScript 2D top-down zero-install web slice + deterministic authoritative server; Tanduna developers/agents + indie 4–6 player friend groups; expedition authoring & community hosting kept in near-term scope).

## Active & Planned Work

Tracked in GitHub Issue #1:

- **T1 (in progress):** Launch-readiness docs (`AGENTS.md`, `ROADMAP.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`), 10 Tanduna quests (`tanduna/quests.json`), repo validator (`scripts/validate-repo.mjs`), and GitHub Actions CI + `review-bound` workflows.
- **T2 (next):** TypeScript monorepo scaffold (`packages/protocol`, `packages/sim`, `packages/server`, `packages/web`), deterministic PRNG/tick tests, and canonical `derelict-01` expedition script + JSON manifest (`W1-T1`).
- **T3:** Deterministic ship systems simulation (power, propulsion, oxygen, doors, damage, diagnosis, bounded repair).
- **T4:** Walkable ship/derelict rooms, stations, conflict-safe portable cargo, and full expedition state machine + debrief metrics.
- **T5:** Authoritative WebSocket server with reconnect rehydration + zero-install 2D top-down web slice.

## Merged PRs

- *(None yet — T1 is the first PR under the new execution plan.)*
