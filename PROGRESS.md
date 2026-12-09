# Drift Concord — Progress Log

## Current Status (2026-12-08)

- **Quarter / Milestone:** Q1 (Dec 2026 to Feb 2027), building toward v0.1. M0 is complete and `DC-Q04` (ship systems) is merged. Wave 1 ("Walk the ship", Dec 8 to 21) is open.
- **License check:** `gh api repos/thepianistdirector/drift-concord/license --jq .license.spdx_id` returns `AGPL-3.0`.
- **Quests:** 59 in `tanduna/quests.json`. Done: `DC-Q01` to `DC-Q04`. Open: `DC-Q05` to `DC-Q59`, grouped into six two-week waves in `tanduna/quarter-plan.json`.
- **Tanduna:** two published plans together hold all 55 open quests:
  - `tpub_9c1a3973e278b3a251cbfee1c40e4599` holds `DC-Q05` to `DC-Q08`;
  - `tpub_96200d5d12ad2a0e2609751c8876681d` holds the other 51, in six named waves.
  - The two earlier submissions whose reviews requested changes (`tpub_75661f581c8d15e3ec618930d57d4b6b`, `tpub_9f27c12c3084f0d2d783b505d8b2f1da`) were withdrawn on 2026-12-09; their polls are cancelled and their duplicate tasks are closed.

  The long-term roadmap (`tanduna/roadmap.json`) is saved on the project page (PR #20). The four concept images in `docs/assets/tanduna/` are on the page at full resolution, uploaded from this repository by URL; their Tanduna ids are in `images.json`.
- **Agent work paused (owner scope rule, 2026-12-08):** the director stops after the roadmap and quarter sync. Contributors can pick up any open quest.

## Next Quests for Contributors (Wave 1)

- **`DC-Q05`:** walkable ship and derelict rooms, stations and conflict-safe portable cargo.
- **`DC-Q13`, `DC-Q18`:** catch broken ship layouts, and lay out the full ship and wreck for the first expedition.
- **`DC-Q14`, `DC-Q15`, `DC-Q17`:** golden fingerprints, randomized command fuzzing, and a lint that keeps randomness and clocks out of the simulator.
- **`DC-Q09`, `DC-Q16`, `DC-Q56`:** an expedition checker command, a newcomer's guide to the engine, and a tiny training ship.

## Merged PRs

- **PR #2 (`da4418c`):** Contributor-ready docs (`AGENTS.md`, `ROADMAP.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`), Q1–Q4 vision and roadmap, 12 Tanduna quests, repo validator, and `ubuntu-latest` CI plus `review-bound` workflows.
- **PR #15 (`f981c86`):** M0 foundation (`DC-Q01`–`DC-Q03`): TypeScript npm workspaces (`@drift-concord/protocol`, `@drift-concord/sim`), Mulberry32 PRNG, `replay()` and UTF-8 64-bit FNV-1a state hashing with golden tests, the `derelict-01` expedition script and JSON manifest, and a structured-error manifest validator.
- **PR #16 (`fff57ab`):** `DC-Q04` ship systems: power grid with breaker trips, propulsion, room oxygen with breaches, door equalization and a finite life-support reserve, machine-readable diagnoses, repairs bounded by ticks and parts, validation of untrusted commands, and replay tests. Reviewed by GPT-6.2 Astra only while Gemini 4 Neon was out of quota (see `BLOCKERS.md`).
- **PR #17, #18 (`6a2cc63`, `05bc529`):** progress, blockers and README status synced with the Tanduna project page.
- **PR #19 (`61ff855`):** quarter plan (`tanduna/quarter-plan.json`, six waves), `tanduna/roadmap.json`, synced `ROADMAP.md` and `README.md`, and the project page images.
- **PR #20 (`4688e61`):** plainer roadmap wording, horizons ordered near to far.
