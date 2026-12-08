# Drift Concord — Progress Log

## Current Status (2026-12-08)

- **Quarter / Milestone:** Q1 / M0 — Every Seat Matters (Foundation & Expedition Contract)
- **License check:** `gh api repos/thepianistdirector/drift-concord/license --jq .license.spdx_id` returns `AGPL-3.0` (verbatim GNU AGPL-3.0 retained untouched).
- **Direction & Ambition locked:** Owner interview and `AMBITION` directive recorded in `AGENTS.md` and `ROADMAP.md`.
- **Quests live:** 12 scoped quests in `tanduna/quests.json` mirrored as GitHub issues labeled `quest` (`#3`–`#14`, with `good first issue` on `DC-Q01`–`DC-Q03`).

## Active & Planned Work

Tracked in GitHub Issue #1:

- **T2 (this PR):** Completes M0 (`DC-Q01`, `DC-Q02`, `DC-Q03`) — TypeScript npm workspaces (`@drift-concord/protocol`, `@drift-concord/sim`), pure Mulberry32 PRNG/fixed-tick runner/64-bit canonical hash, strict runtime expedition validator (including room symmetry & reachability), and canonical `derelict-01` expedition script + JSON manifest.
- **T3 (next):** Deterministic ship systems simulation (power grid, propulsion, oxygen, doors, hull damage, failure diagnostics, bounded repair — `DC-Q04`).
- **T4:** Walkable ship/derelict rooms, stations, conflict-safe portable cargo, expedition lifecycle state machine, role debrief & replay log export (`DC-Q05`, `DC-Q06`).
- **T5:** Authoritative WebSocket server with reconnect rehydration + zero-install 2D top-down browser slice (`DC-Q07`, `DC-Q08`).

## Merged PRs

- **PR #2 (`da4418c`):** Contributor-ready docs (`AGENTS.md`, `ROADMAP.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`), Q1–Q4 vision & roadmap, 12 Tanduna quests, repo validator, and `ubuntu-latest` CI + `review-bound` workflows. *(Bootstrap merge before `review-bound.yml` existed on `main`: `Validate & Test` green + both cross-family `APPROVE` comments from `claude-opus-5-5` and `gpt-6.2-astra`.)*
