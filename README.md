# Drift Concord

**Drift Concord** turns cooperative starship simulation into an open, forkable web primitive: a deterministic TypeScript simulation engine, an inspectable JSON expedition format, a browser modding studio, and a zero-install 2D top-down playable web slice where 4–6 friends click one link, walk a physical starship together, survive power brownouts and hull breaches, scrub shareable deterministic replays, and fly persistent ships across community-hosted sectors.

![Drift Concord: aspirational concept, not a screenshot](assets/vision-concept.png)

> **Status:** Q1 / M1. M0 (foundation) and DC-Q04 (deterministic ship systems) are merged: TypeScript workspace (`@drift-concord/protocol`, `@drift-concord/sim`), seeded PRNG, deterministic replay hashing, expedition validator, `derelict-01`, and power/oxygen/door/repair simulation. Quests DC-Q05 to DC-Q12 are open for contributors as GitHub issues and are drafted as tasks on [Tanduna](https://tanduna.com/projects/drift-concord), pending repository connection and publication review; see [PROGRESS.md](PROGRESS.md). The image above is an AI-generated vision concept, not a build screenshot.

## Why Drift Concord Exists

Cooperative multi-crew ship games are typically paid, install-heavy closed binaries that struggle with reconnect desyncs and require months of custom code to mod. Drift Concord is building the **open-source reference engine for cooperative starship simulation**:

- **Zero-install co-op in 15 seconds (Q1 v0.1):** One browser link, 4–6 friends, 1 walkable ship, 1 derelict, 4 consequential roles (Pilot, Engineer, Field Explorer, Quartermaster), reconnect recovery without cargo loss, and a shareable deterministic replay log.
- **Browser Visual Expedition & Ship Studio (Q2 v0.2):** Author custom ship layouts, power topologies, hazards, and crises as validated JSON—zero core-engine code edits—plus persistent ship journals.
- **One-Command Sovereign Hosting & Federated Sectors (Q3 v0.3):** Spin up a community server in one command with transparent moderation, Replay Theater, pluggable bot/agent crewmates, and crash-safe ship handoff between independent community servers.
- **Forkable Reference Standard (Q4 v1.0):** Stable `@drift-concord/sim` 1.0 APIs, multi-ship sectors, published 50-crew/node benchmarks, and cross-genre vehicle templates.

## Quick Start & Verification

Requires Node.js 20+:

```bash
npm install
npm run validate
npm run typecheck
npm test
```

## How to Contribute

Contribute via **[Tanduna](https://tanduna.com/projects/drift-concord)** or directly through a **GitHub Pull Request**:

1. Pick a scoped quest from [`tanduna/quests.json`](tanduna/quests.json) or GitHub issues labeled [`quest`](https://github.com/thepianistdirector/drift-concord/labels/quest) (start with [`good first issue`](https://github.com/thepianistdirector/drift-concord/labels/good%20first%20issue) for M0 starter tasks).
2. Read [AGENTS.md](AGENTS.md) for simulation purity and review invariants and [CONTRIBUTING.md](CONTRIBUTING.md) for the PR workflow.
3. Work on one focused branch/PR, write a failing test first, run the quest's `testCommand`, and include reproducible evidence in your PR description.

## Project Navigation

- [ROADMAP.md](ROADMAP.md) — 12-month vision, quarterly outcomes (`Q1`–`Q4` / `M0`–`M5`), what must be true, and explicit non-goals.
- [tanduna/quests.json](tanduna/quests.json) — 12 scoped contributor quests covering Q1–Q3 milestones (laddering toward Q4 v1.0).
- [CONTRIBUTING.md](CONTRIBUTING.md) — Contributor workflow for humans and coding agents.
- [AGENTS.md](AGENTS.md) — Working contract, determinism/authority invariants, and review gates.
- [PROGRESS.md](PROGRESS.md) — Current build state and merged PRs.
- [BLOCKERS.md](BLOCKERS.md) — Open owner-only decisions or blockers.

## Related References

We learn from open-source cooperative and community-hosted projects such as [Space Station 14](https://spacestation14.com/about/about/) and [Veloren](https://book.veloren.net/introduction/what-is-veloren.html). They are independent references, not partners or endorsements.

## License

Licensed under [GNU AGPL-3.0](LICENSE) (verified `AGPL-3.0`). See [assets/README.md](assets/README.md) for concept art provenance.
