# Drift Concord Roadmap

## What Drift Concord Changes for Players, Modders, and Communities

Today, if 4–6 friends want to crew a real physical starship together, they pay $30–$40 per seat, install gigabytes, fight port-forwarding, lose cargo to non-deterministic desyncs, and live inside a closed engine where building a new ship or mission takes months of custom code. And if an indie team, community operator, or AI researcher wants an open, deterministic, forkable engine for multi-crew vehicles, **no reference implementation exists**.

**Drift Concord changes that by turning cooperative starship simulation into an open, forkable web primitive.**

## 12-Month Vision (December 2026 – December 2027)

By December 2027, Drift Concord is **the open-source reference for cooperative starship simulation**:

- **Zero-install co-op in 15 seconds:** Any group of 4–6 friends clicks one browser link—no download, no paywall, no account gate—and immediately walks inside a physical starship where power grids brown out, bulkheads breach, oxygen drains room-by-room, cargo has real mass and single-owner authority, and every seat (Pilot, Engineer, Field Explorer, Quartermaster) makes consequential decisions every minute. Reconnects restore exact state down to the watt and kilogram, and every expedition ends with a shareable **PGN-style deterministic replay link** you can scrub frame-by-frame.
- **Browser-native Visual Expedition & Ship Studio:** Any modder or player designs a new ship deck, subsystem wiring graph, hazard, or branching crisis inside a browser editor—live-validated as declarative JSON with zero core-engine edits—and launches a playable test session with bot or human crewmates in under 15 minutes.
- **Sovereign, Federated Community Fleets:** Any community launches its own sector server in **one command** (`docker compose up` or `npx`), runs persistent ship fleets with verifiable expedition journals and transparent moderation logs (zero hidden admin god-modes), and links sectors with neighbors via **crash-safe two-phase Sector Handoff**—so a crew can fly the *same* scarred ship from one independent community server into another without losing a single bolt or log entry.
- **A Forkable Reference Engine (`@drift-concord/sim`):** Bit-identical deterministic simulation across Node.js and browsers, pluggable bot/agent crewmates for solo fill-in or 1,000-run automated balance sweeps, and starter templates proving the exact same core powers derivative co-op vehicle games (submarines, airships, orbital stations).

### What Must Be True to Hit This Bar

1. **Uncompromising simulation purity (`@drift-concord/sim`):** Zero `Math.random()`, wall-clock time, DOM, or network I/O inside simulation ticks so browser prediction, server authority, headless CI sweeps, and replay cinema execute identical logic.
2. **Expressive, sandbox-safe declarative packs (`@drift-concord/protocol`):** Custom ships, wiring topologies, hazards, salvage, and crises run strictly as schema-validated JSON—never untrusted host code execution.
3. **Sub-100ms browser feel under real packet loss:** Client prediction paired with authoritative server reconciliation and automated impairment tests (jitter, drops, concurrent grabs, mid-crisis disconnects).
4. **One-command operator ergonomics + open federation:** Self-hosting requires zero proprietary infrastructure, and two-phase server handoffs guarantee single ownership even if either server crashes mid-transfer.

## Explicit Non-Goals (Next 6–12 Months)

- No monetization, paid advantages, or token mechanics.
- No massive procedural galaxy or seamless planetary landings.
- No complex 3D art pipeline (crisp 2D top-down readability and simulation depth come first).
- **Explicitly in near-term scope:** Visual expedition/ship authoring studio (Q2) and single-command federated community hosting (Q3).

---

## Full-Year Quarterly Roadmap

Each milestone advances only when its observable outcomes are proven with reproducible tests, benchmarks, or live playtest artifacts. Milestones `M0`–`M5` preserve continuity with the original wave plan (`W1`–`W6`).

### Q1 (Dec 2026 – Mar 2027) — v0.1 "Every Seat Matters" (`M0` + `M1` + `M2`)

**What a user can do at the end of Q1:** Four to six friends click one link in any browser, board *RV Concord-01*, navigate a debris shear band to *MV Ariadne's Wake*, route power, haul salvage, survive a recoverable coolant/breach crisis, reconnect mid-run without losing cargo, dock home for a role-decision debrief, and export a deterministic replay log of the entire run.

#### M0 — Foundation & Expedition Contract (`W1`)
- Canonical `derelict-01` expedition (`docs/expeditions/derelict-01.md` + `content/expeditions/derelict-01.json`) defines embarkation, discovery, salvage tradeoffs, recoverable crisis, return, 4-role consequential decisions, and 1-disconnect fallback routes.
- TypeScript npm workspaces monorepo (`@drift-concord/protocol`, `@drift-concord/sim`) compiles cleanly in CI with strict typing, pure Mulberry32 PRNG, fixed-tick runner, and 64-bit deterministic state hashing.
- Strict runtime manifest validator accepts `derelict-01` and rejects malformed/hostile packs with structured field diagnostics and zero side effects.

#### M1 — Deterministic Physical Starship (`W2`)
- Ship power grid, propulsion, oxygen, airlocks/doors, hull damage, machine-readable failure diagnoses, and bounded repairs run deterministically; recorded command logs replay to byte-identical state hashes.
- Walkable multi-room ship + derelict grid, exclusive station occupancy, and conflict/disconnect-safe portable cargo ownership prove zero duplication or silent resource restoration under concurrent grabs and drops.

#### M2 — Zero-Install Playable Slice (`W3`, v0.1 Release)
- Full expedition lifecycle state machine (`prep -> transit -> docking -> salvage -> crisis -> return -> debrief`) tracks meaningful decisions and idle ticks per role and exports a PGN-style deterministic command log.
- Authoritative WebSocket server (`@drift-concord/server`) supports 4–6 players (completable down to 3 after disconnect), rehydrates reconnecting clients cleanly, rejects bad mission packs, and passes real localhost + simulated-jitter integration tests in CI.
- Zero-install 2D top-down browser client (`@drift-concord/web`) renders ship/derelict rooms, stations, alerts, reconnect state, remappable keyboard controls, and debrief metrics.
- First-crew playtest report (4–6 human players) records real session length, role downtime, onboarding friction, and prioritized fixes.

---

### Q2 (Apr – Jun 2027) — v0.2 "The Open Modding Studio" (`M3` / `W4`)

**What a user can do at the end of Q2:** A player who has never edited TypeScript opens the browser Expedition & Ship Studio, wires a custom ship layout and multi-stage crisis, live-validates it, test-flies it immediately, exports the JSON pack, and flies persistent ships whose scars, patches, cargo, and expedition journals survive across sessions.

- **Persistent Ship & Expedition Journal:** Save hull damage, loadout, cargo, and signed/verifiable expedition journals across server restarts with versioned schema migrations and privacy-safe JSON export.
- **Expedition Authoring CLI & 3-Mission Reference Pack:** `drift-concord` CLI scaffolds and validates custom packs; adds a Deep-Space Rescue mission and an Engineering Reactor-Meltdown mission without changing `@drift-concord/sim`.
- **Browser Visual Expedition & Ship Studio:** Drag-and-drop room topology, power/airlock wiring, salvage/crisis placement, live `@drift-concord/protocol` validation, and one-click local test launch.

---

### Q3 (Jul – Sep 2027) — v0.3 "Sovereign Community Fleets & Replay Cinema" (`M4` / `W5`)

**What a user can do at the end of Q3:** Any community spins up a moderated sector server in one command, shares a link to scrub any past run in Replay Theater, fills an empty crew seat with a transparent bot/agent crewmate, and sends crews safely across two independently operated community servers via crash-safe Sector Handoff.

- **One-Command Community Hosting & Transparent Moderation:** Reproducible Docker Compose / `npx` launcher with role permissions, room locks, kick/ban, structured audit logs, recovery runbook, and zero hidden moderator gameplay advantage—verified by a second independent operator.
- **Replay Theater:** Load any exported deterministic command log in the browser to play, pause, scrub ticks, inspect power/oxygen graphs, and share highlights by link.
- **Pluggable Bot & Agent Crew API:** Standard command-stream interface for deterministic bots or AI agents to fill vacant roles or run 1,000-expedition automated balance and stress sweeps in CI.
- **Federated Two-Phase Sector Handoff:** Explicit ship ownership transfer protocol between two independent sector servers, proving that interrupting departure, receipt, or acknowledgement leaves ship and cargo owned in exactly one recoverable location with clear player trust-boundary prompts.

---

### Q4 (Oct – Dec 2027) — v1.0 "The Cooperative Simulation Reference" (`M5` / `W6`)

**What a user can do at the end of Q4:** Indie teams fork `@drift-concord/sim` as their stable 1.0 foundation for multi-crew vehicle games; communities host multi-ship escort/rescue sectors with accessible controls and documented capacity ceilings; and the reference pack ships a non-space cooperative vehicle template proving engine generality.

- **Stable v1.0 Core & Multi-Ship Sectors:** Frozen `@drift-concord/protocol` and `@drift-concord/sim` 1.0 APIs supporting two cooperating ships docked or escorting inside one sector.
- **Accessibility & Onboarding Bar:** Full control remapping, colorblind-safe telemetry palettes, structured text-alert feed, and screen-reader-friendly debrief tables verified by accessibility audit.
- **Published Performance & Operations Benchmarks:** Reproducible benchmark harness measuring tick CPU, memory, client FPS, supported concurrent crews per host node (target: 50+ concurrent 4-player crews per 4-vCPU box), reconnect latency under packet loss, and operator moderation effort.
- **Cross-Genre Reference Proof:** A minimal open-source deep-sea submarine expedition template running purely on `@drift-concord/sim` + `@drift-concord/protocol` with zero engine forks.

---

See [`tanduna/quests.json`](tanduna/quests.json) and GitHub issues labeled [`quest`](https://github.com/thepianistdirector/drift-concord/labels/quest) for 12 small, well-scoped tasks laddering directly into this roadmap.
