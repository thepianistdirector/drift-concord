# Drift Concord

**Drift Concord** is an open-source reference for cooperative starship simulation: a deterministic TypeScript simulation engine, an inspectable expedition format, and a zero-install 2D top-down web slice where 4–6 friends operate a physical starship together—piloting, routing power, exploring a derelict wreck, hauling salvage, surviving recoverable failures, and returning home for a crew debrief.

![Drift Concord: aspirational concept, not a screenshot](assets/vision-concept.png)

> **Status:** Early foundation (M0). Repository governance, roadmap, AGPL-3.0 licensing, CI validation, and contributor quests are live; the TypeScript monorepo and v0.1 playable web slice are actively being built in small PRs (see [PROGRESS.md](PROGRESS.md)). The image above is an AI-generated vision concept, not a build screenshot.

## What v0.1 Proves

- **One walkable ship & one derelict** rendered in a zero-install 2D top-down browser client.
- **Four consequential roles** (Pilot, Engineer, Field Explorer, Quartermaster/Cargo) designed so nobody sits idle, with documented completion paths if a crew member disconnects.
- **Deterministic authoritative simulation** (`packages/sim` + `packages/server`): identical seeds and command logs replay to identical state hashes, and reconnects never duplicate cargo or silently restore lost resources.
- **Inspectable modding from day one**: expeditions are declarative JSON packages validated strictly before touching ship state.

## Quick Start & Verification

Current repository validation (requires Node.js 20+):

```bash
node scripts/validate-repo.mjs
```

Once the TypeScript workspace lands in M0 (`DC-Q03`), running the full verification suite will be:

```bash
npm ci
npm run typecheck
npm test
```

## How to Contribute

You can contribute via **[Tanduna](https://tanduna.com/projects/drift-concord)** or directly through a **GitHub Pull Request**:

1. Browse open quests in [`tanduna/quests.json`](tanduna/quests.json) or GitHub issues labeled [`quest`](https://github.com/thepianistdirector/drift-concord/labels/quest) (look for [`good first issue`](https://github.com/thepianistdirector/drift-concord/labels/good%20first%20issue) for starter tasks).
2. Read [AGENTS.md](AGENTS.md) for architecture invariants and [CONTRIBUTING.md](CONTRIBUTING.md) for the PR and verification flow.
3. Work on one focused branch/PR, write a failing test first, run the quest's `testCommand`, and include reproducible evidence in your PR description.

## Project Navigation

- [ROADMAP.md](ROADMAP.md) — 12-month north star, v0.1 proof bar, non-goals, and milestones (`M0`–`M5`).
- [tanduna/quests.json](tanduna/quests.json) — Machine-readable contributor quests with scope paths, acceptance criteria, and test commands.
- [CONTRIBUTING.md](CONTRIBUTING.md) — Contributor workflow for humans and coding agents.
- [AGENTS.md](AGENTS.md) — Working contract, simulation invariants, and review gates.
- [PROGRESS.md](PROGRESS.md) — Current build state and recently merged PRs.
- [BLOCKERS.md](BLOCKERS.md) — Open decisions or blockers requiring owner input.

## Related References

We learn from open-source cooperative and community-hosted projects such as [Space Station 14](https://spacestation14.com/about/about/) and [Veloren](https://book.veloren.net/introduction/what-is-veloren.html). They are independent references, not partners or endorsements.

## License

Licensed under [GNU AGPL-3.0](LICENSE) (verified `AGPL-3.0`). See [assets/README.md](assets/README.md) for concept art provenance.
