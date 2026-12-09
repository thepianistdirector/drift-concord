# Drift Concord — Progress Log

## Current Status (2026-12-09)

- **Quarter / Milestone:** Q1 (Dec 2026 to Feb 2027), building toward v0.1. M0 is complete and `DC-Q04` (ship systems) is merged. Wave 1 ("Walk the ship", Dec 8 to 21) is open.
- **License check:** `gh api repos/thepianistdirector/drift-concord/license --jq .license.spdx_id` returns `AGPL-3.0`.
- **Quests:** 78 in `tanduna/quests.json`. Done: `DC-Q01` to `DC-Q04`. Open: 35, grouped into six two-week waves in `tanduna/quarter-plan.json`. Replaced: 39, each marked `"status": "replaced"` with its `replacedBy` quest.
- **Tanduna:** three published plans together hold the 35 open quests:
  - `tpub_b5943732c42559632231ddb7807993aa` (quality re-plan, 2026-12-09) holds 19 bigger quests, `DC-Q60` to `DC-Q78`. They replace 39 smaller quests, which are cancelled on Tanduna and show "Moved to" this plan on the roadmap page;
  - `tpub_9c1a3973e278b3a251cbfee1c40e4599` holds `DC-Q05` to `DC-Q08`, whose titles and goals now lead with what players get;
  - `tpub_96200d5d12ad2a0e2609751c8876681d` holds the 12 other kept quests. `DC-Q45`, `DC-Q47` and `DC-Q51` now depend on `DC-Q65` and `DC-Q68` instead of the replaced `DC-Q24`, `DC-Q40` and `DC-Q34`.
  - The two earlier submissions whose reviews requested changes (`tpub_75661f581c8d15e3ec618930d57d4b6b`, `tpub_9f27c12c3084f0d2d783b505d8b2f1da`) were withdrawn on 2026-12-09; their proposals and duplicate quests were cancelled.

  The long-term roadmap (`tanduna/roadmap.json`) is saved on the project page (PR #20). The four concept images in `docs/assets/tanduna/` are on the page at full resolution, uploaded from this repository by URL; their Tanduna ids are in `images.json`.
- **Agent work paused (owner scope rule, 2026-12-08):** the director stops after the roadmap and quarter sync. Contributors can pick up any open quest.

## Next Quests for Contributors (Wave 1)

- **`DC-Q05`:** crew walk the ship and the wreck, hold stations, and carry salvage that never duplicates.
- **`DC-Q18`:** lay out the full ship and wreck for the first expedition.
- **`DC-Q60`:** modders check a mission file with one command and get exact errors.
- **`DC-Q61`:** guarantee every replay and reconnect shows exactly what happened.

## Merged PRs

- **PR #2 (`da4418c`):** Contributor-ready docs (`AGENTS.md`, `ROADMAP.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`), Q1–Q4 vision and roadmap, 12 Tanduna quests, repo validator, and `ubuntu-latest` CI plus `review-bound` workflows.
- **PR #15 (`f981c86`):** M0 foundation (`DC-Q01`–`DC-Q03`): TypeScript npm workspaces (`@drift-concord/protocol`, `@drift-concord/sim`), Mulberry32 PRNG, `replay()` and UTF-8 64-bit FNV-1a state hashing with golden tests, the `derelict-01` expedition script and JSON manifest, and a structured-error manifest validator.
- **PR #16 (`fff57ab`):** `DC-Q04` ship systems: power grid with breaker trips, propulsion, room oxygen with breaches, door equalization and a finite life-support reserve, machine-readable diagnoses, repairs bounded by ticks and parts, validation of untrusted commands, and replay tests. Reviewed by GPT-6.2 Astra only while Gemini 4 Neon was out of quota (see `BLOCKERS.md`).
- **PR #17, #18 (`6a2cc63`, `05bc529`):** progress, blockers and README status synced with the Tanduna project page.
- **PR #19 (`61ff855`):** quarter plan (`tanduna/quarter-plan.json`, six waves), `tanduna/roadmap.json`, synced `ROADMAP.md` and `README.md`, and the project page images.
- **PR #20 (`4688e61`):** plainer roadmap wording, horizons ordered near to far.
- **PR #21 (`18434c2`):** Tanduna image ids and blockers synced after the image upload.
- **PR #22 (`0d3e271`):** withdrawal of the two superseded Tanduna submissions recorded.
