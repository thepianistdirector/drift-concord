# Drift Concord

**A cooperative starship game for 4–6 friends that runs from one browser link, and the open-source engine behind it.** Each player takes a seat on a small salvage ship: the Pilot flies, the Engineer keeps power and air running, the Field Explorer boards the wreck, and the Quartermaster decides what cargo comes home. Ships, missions and hazards are plain JSON files that anyone can write and share, and every run can be replayed exactly.

![Concept art: a salvage tug docked to a derelict, with four crew at work (AI-generated, not a game screenshot)](docs/assets/tanduna/cover.jpg)

> **Status (2026-12-08):** the deterministic engine foundation and the ship systems (power, oxygen, doors, bounded repair) are merged. There is no playable build yet. The first playable version, v0.1, is planned for the end of February 2027. The images here are AI-generated concept art, not screenshots; see [`docs/assets/tanduna/IMAGES.md`](docs/assets/tanduna/IMAGES.md).

## Who it is for

- **Friend groups** who want a co-op night with no download, no account and no port-forwarding, where a dropped player rejoins exactly where they left off.
- **Modders** who want to build ships and missions without touching engine code.
- **Communities** who want to host their own server with moderation that everyone can read.
- **Developers, researchers and AI-agent builders** who want a deterministic, forkable engine for cooperative vehicle games and teamwork experiments.

## Roadmap at a glance

- **v0.1 (Feb 2027):** a 15–20 minute four-role salvage run in the browser, with reconnect, debrief and exact replay. It is built in six two-week waves:
  - Walk the ship
  - One full salvage run
  - Every seat has a job
  - Crew up online
  - Play in the browser
  - Ready for strangers
- **v0.2 (May 2027):** ships persist between sessions, and a browser studio builds and test-flies new ships and missions.
- **v0.3 (Aug 2027):** one-command community hosting with readable moderation logs, Replay Theater links, and a bot and AI-agent crew API.
- **v1.0 (Nov 2027):** a stable engine and format, ship handoff between independent servers, two ships in one sector, and a non-space template.

The full plan is in [ROADMAP.md](ROADMAP.md) and [`tanduna/roadmap.json`](tanduna/roadmap.json). The quests for the current quarter are on [Tanduna](https://tanduna.com/projects/drift-concord/roadmap) and in [`tanduna/quests.json`](tanduna/quests.json).

## Quick start

Requires Node.js 20+:

```bash
npm install
npm run validate
npm run typecheck
npm test
```

## How to help today

1. Pick an open quest on [Tanduna](https://tanduna.com/projects/drift-concord/roadmap) or in [`tanduna/quests.json`](tanduna/quests.json). Small quests (size S) are self-contained, for example DC-Q28 (the Field Explorer scans rooms before going in) or DC-Q51 (one command to host a game night).
2. Read [AGENTS.md](AGENTS.md) for the engine rules (determinism, an authoritative server, safe mods) and [CONTRIBUTING.md](CONTRIBUTING.md) for the pull request workflow.
3. Work in one focused branch and pull request, write a failing test first, run the quest's test command, and put the evidence in your PR description.

## Project navigation

- [ROADMAP.md](ROADMAP.md): the vision, the 5-year, 3-year and 12-month horizons, quarterly outcomes and non-goals.
- [`tanduna/roadmap.json`](tanduna/roadmap.json): the same roadmap in machine-readable form for the Tanduna project page.
- [`tanduna/quests.json`](tanduna/quests.json) and [`tanduna/quarter-plan.json`](tanduna/quarter-plan.json): every quest, and the six waves of the current quarter.
- [CONTRIBUTING.md](CONTRIBUTING.md): the workflow for humans and coding agents.
- [AGENTS.md](AGENTS.md): the working contract, invariants and review gates.
- [PROGRESS.md](PROGRESS.md): the current build state and merged PRs.
- [BLOCKERS.md](BLOCKERS.md): open decisions that need the owner.

## Related references

We learn from open-source cooperative and community-hosted projects such as [Space Station 14](https://spacestation14.com/about/about/) and [Veloren](https://book.veloren.net/introduction/what-is-veloren.html). They are independent references, not partners or endorsements.

## License

Licensed under [GNU AGPL-3.0](LICENSE). Concept art provenance: [`docs/assets/tanduna/IMAGES.md`](docs/assets/tanduna/IMAGES.md) and [`assets/README.md`](assets/README.md).
