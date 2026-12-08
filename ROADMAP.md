# Drift Concord Roadmap

## 12-Month North Star

Build the **open-source reference for cooperative starship simulation**: a clean, deterministic simulation engine and an inspectable expedition format that communities can extend, mod, and self-host — prioritizing sound architecture, testability, and modding ergonomics over raw content volume.

## v0.1 Proof Target

Deliver a **zero-install 2D top-down TypeScript web slice** backed by a deterministic authoritative server that proves the core cooperative loop:

- **1 walkable ship** with explicit subsystems (power grid, propulsion, oxygen, airlock/doors, hull damage & bounded repair).
- **1 derelict destination** with salvage and hazard tradeoffs.
- **4 meaningful crew roles** (Pilot, Engineer, Field Explorer, Quartermaster/Cargo) with consequential decisions and documented fallback routes when one player disconnects.
- **1 complete 15–20 minute salvage expedition** from embarkation through recoverable crisis to return and post-run debrief (measuring role decisions and idle time).

## Explicit Non-Goals (Next 6–12 Months)

- No monetization, paid advantages, or token mechanics.
- No massive procedural galaxy or seamless planetary landings.
- No complex 3D art pipeline (2D top-down clarity comes first).
- **Kept in near-term scope:** inspectable expedition authoring/editor tooling (M3) and single-command community hosting (M4).

---

## Milestones

Milestones advance only when their observable outcomes are proven with reproducible tests or playtest artifacts. They map directly to the original wave plan (`W1`–`W6`).

### M0 — Every Seat Matters (`W1`)
*Prove the expedition design and establish the TypeScript simulation foundation.*
- **Observable outcomes:**
  - Canonical derelict expedition script (`docs/expeditions/derelict-01.md` + `content/expeditions/derelict-01.json`) defines preparation, discovery, salvage, recoverable failure, return, 4-role decisions, and 1-disconnect completion routes.
  - Strict expedition package JSON schema rejects malformed manifests in automated tests.
  - TypeScript monorepo (`packages/protocol`, `packages/sim`, `packages/server`, `packages/web`) compiles cleanly in CI with a deterministic seeded PRNG and fixed-tick clock.

### M1 — One Ship That Behaves Consistently (`W2`)
*Build the deterministic simulation model for ship systems, movement, and cargo.*
- **Observable outcomes:**
  - Power routing, propulsion, oxygen, doors, hull damage, and bounded repair run deterministically; recorded command logs replay to identical state hashes.
  - Broken subsystems expose visible diagnoses and bounded recovery paths without silently regenerating resources.
  - Walkable ship/derelict rooms, stations, and portable salvage cargo maintain ownership invariants across concurrent grabs, boarding, and player disconnects.

### M2 — Bring the Crew Home (`W3`, v0.1 Release)
*Deliver the first playable, zero-install cooperative expedition.*
- **Observable outcomes:**
  - Authoritative WebSocket server runs the full expedition state machine (prep -> transit -> salvage -> crisis -> return -> debrief) and rehydrates reconnecting players without duplicating or losing cargo.
  - 2D top-down browser client supports remappable controls, clear role feedback, and a debrief screen reporting decisions per role and downtime.
  - First-crew playtest report (4–6 players) documents real session length, role downtime, onboarding friction, and prioritized fixes.

### M3 — Ships, Stories & Mission Authoring (`W4`)
*Make the engine genuinely moddable and preserve crew history.*
- **Observable outcomes:**
  - Ship configuration, cargo, and expedition journals persist across server restarts with versioned schema migrations and privacy-safe export.
  - Expedition authoring kit & CLI let a contributor author and validate a second expedition package without modifying `packages/sim`.

### M4 — An Open Fleet of Communities (`W5`)
*Make self-hosting straightforward and safe for independent operators.*
- **Observable outcomes:**
  - Community hosting bundle (container/CLI setup, role permissions, structured logs, moderation controls, and recovery runbook) verified by a second operator.
  - Explicit sector-handoff prototype proves that an interrupted server transfer leaves ship and cargo owned in exactly one recoverable location.

### M5 — A Reference Worth Returning To (`W6`)
*Validate mission variety, performance ceilings, and host ergonomics.*
- **Observable outcomes:**
  - Varied expedition pack (exploration, rescue, engineering) where each mission changes core crew decisions rather than only scenery.
  - Published benchmark report naming hardware, network conditions, supported crew counts, and host maintenance workload.

---

See [`tanduna/quests.json`](tanduna/quests.json) and GitHub issues labeled `quest` for scoped tasks ready to claim now.
