# Drift Concord

> **Pilot** · “I can cut through the debris at six MW. Can you give me six?”
> **Engineer** · “Five. Keep the clamp on and take the long way, or leave the core.”

Four to six friends, one browser link, one salvage tug. That is the game we are building. Only the Pilot sees what the gap demands. Only the Engineer sees the spare MW. Someone has to ask before they burn. The crew can miss the window, lose the bonus cargo or bring everyone back with the flight recorder.

**Available on main · 11 Dec 2026** — Run the TypeScript simulation and break a ship in a test. There is no hosted game, network session or playable expedition on main yet. [First crossing design](docs/expeditions/derelict-01.md) · [Roadmap](ROADMAP.md) · [Contribute](CONTRIBUTING.md)

## Try a blackout

Use Node.js 22 or 24 and npm from the repository root. CI uses 22.

```sh
npm install --no-package-lock
npm run validate
npm run typecheck
npm test
npm test -- packages/sim/test/ship-systems.test.ts -t "trips breakers"
```

The [test](packages/sim/test/ship-systems.test.ts) asks a 10 MW reactor for 12 MW. Thrust falls to zero. Resetting alone fails. Cut propulsion from 6 to 4 and the clamp from 1 to 0, then reset. At 9 MW the tug moves again. That is the power rule behind the conversation above. Route choice is a design target.

**First contribution** — Make a copy of [the mission](content/expeditions/derelict-01.json) in a test, repeat a station ID in another room and check that the validator points to the second station. This is part of [DC-Q60](https://tanduna.com/projects/drift-concord/quests/tsk_5f28f02e80f64ecf3463d1eb10e8d07d). Check its claim and open PRs before starting the full quest.

![Four crew aboard a copper tug at the wreck](docs/assets/tanduna/cover.jpg)

*AI-generated concept art for Ariadne’s Wake. [Art credits](docs/assets/tanduna/IMAGES.md).*

## What the first crew should be able to do

1. Pick a station. A fifth and sixth friend can help relay the route and haul cargo. Compare the two readings and commit a course together.
2. The Field Explorer chooses a safe path to the recorder. The Quartermaster weighs an optional core against the return burn. Lose a carrier and the recorder stays in the room for someone else to pick up.
3. Rejoin the same ship, see what changed and read a debrief that ties the outcome back to the call. Replay the inputs to check it.

Then another group should be able to change the JSON, check it, test-fly it and host its own night. [Quarterly proof and limits](ROADMAP.md) · [Merged work](PROGRESS.md) · [Blockers](BLOCKERS.md) · [Tanduna](https://tanduna.com/projects/drift-concord)

Open source under [GNU AGPL-3.0](LICENSE). [Engine contract](AGENTS.md) · [Quest index](tanduna/quests.json)
