# Drift Concord

**Would you give up the cargo that pays for your voyage to save a stranger?**

> **Pilot** · “I need 6 MW to clear the wreck.”
>
> **Engineer** · “I have 5 MW. Wick is still out there. We can power a tow if we shut down the cold clamp.”

Four to six friends share one salvage tug in a top-down browser game. Only the Pilot sees what the gap demands. Only the Engineer sees what the ship can spare. An extra pair of eyes can mark a shorter route. The Quartermaster has one clamp and a choice. Keep the core cold or bring the stranded **Wick** home.

Our goal is for a different crew to meet Wick years later on another community’s server and discover a route home that exists because you gave up 260 credits.

**Available on main · 12 Dec 2026** — Run the TypeScript simulation and break a ship in a test. There is no hosted game, network session or playable expedition on main yet. [First crossing design](docs/expeditions/derelict-01.md) · [Roadmap](ROADMAP.md) · [Contribute](CONTRIBUTING.md)

## Try the short crossing

[PR #27](https://github.com/thepianistdirector/drift-concord/pull/27) introduces a browser rehearsal. If your clean checkout already contains `examples/crossing/server.mjs`, skip the Git commands. Otherwise review the pinned revision before switching to it. Use Node 24.

```sh
git fetch origin d581ffefa21708b9bd7fb4c63bfb0d227a28f337 && git switch --detach d581ffefa21708b9bd7fb4c63bfb0d227a28f337
npm install --no-package-lock
npm run build
node examples/crossing/server.mjs
```

Open `http://127.0.0.1:3000` in four isolated foreground windows. Pick one seat per window. Hidden tabs can appear away. Try Core, Clamp, 6 MW and Gap. When the breaker trips, set 3 MW and take Wide. Expect 200 credits for the recorder. [Trusted LAN setup and rejoin instructions](https://github.com/thepianistdirector/drift-concord/tree/d581ffefa21708b9bd7fb4c63bfb0d227a28f337/examples/crossing). Stop the server. If you switched revisions, use `git switch -` to return.

### What would you give up?

Start a fresh server for each choice. Have the Pilot and Engineer compare the gap and the safe limit before committing.

| Explorer | Quartermaster | Engineer | Pilot | What the next crew inherits |
|---|---|---|---|---|
| Core | Clamp | 3 MW | Wide | 460 credits earned. No shortcut. |
| Core | Tow Wick | 6 MW | Gap | 200 credits earned. **Follow Wick** opens for one crossing. |

Save your station replay. The Pilot can **Pass the helm** to clear the seats. Let another group open the same link. With Wick they can keep the core at 3 MW in three beats. Restarting this table loses the route.

Three separate drafts extend that decision. [Replay Theater](https://github.com/thepianistdirector/drift-concord/pull/31) pauses before the burn. The [station desk](https://github.com/thepianistdirector/drift-concord/pull/29) lets a person correct a local suggestion and send a different drill. A [sector relay](https://github.com/thepianistdirector/drift-concord/pull/30) carries Wick to another trusted host. [How to try them independently](docs/crew-trial.md).

## Try a blackout on main

Use Node.js 24 and npm from the repository root. CI uses Node 22. The sector draft needs 22.13+ on the 22.x line or Node 24+ for built-in SQLite.

```sh
npm install --no-package-lock
npm run validate
npm run typecheck
npm test
npm test -- packages/sim/test/ship-systems.test.ts -t "trips breakers"
```

The [test](packages/sim/test/ship-systems.test.ts) asks a 10 MW reactor for 12 MW. Thrust falls to zero. Resetting alone fails. Cut propulsion from 6 to 4 and the clamp from 1 to 0, then reset. At 9 MW the tug moves again. That is the power rule behind the conversation above. The full expedition remains a target.

**First contribution** — Review [DC-Q60](https://tanduna.com/projects/drift-concord/quests/tsk_5f28f02e80f64ecf3463d1eb10e8d07d) in [PR #26](https://github.com/thepianistdirector/drift-concord/pull/26). In a copy of [the mission](content/expeditions/derelict-01.json), change `comms` to `helm`. On that branch, check the copy with `npm run pack:check -- path/to/copy.json`. Expect `ship.rooms[1].stations[0]`. Report any imprecise error path with a minimal fixture. Check the claim before starting separate work.

![Four crew aboard a copper tug at the wreck](docs/assets/tanduna/cover.jpg)

*AI-generated concept art for Ariadne’s Wake. [Art credits](docs/assets/tanduna/IMAGES.md).*

## What the first crew should be able to do

**February 2027 test target.** Give 4–6 new players the link without a walkthrough or the example solution. Can they resolve conflicting readings, cover a disconnect and leave a replay another crew can explain? Automated clients test the software. The human trial is still open.

1. Pick a station. A fifth and sixth friend can help relay the route and haul cargo. Compare the two readings and commit a course together.
2. The Field Explorer chooses a safe path to the recorder. The Quartermaster weighs an optional core against the return burn. Lose a carrier and the recorder stays in the room for someone else to pick up.
3. Rejoin the same ship, see what changed and read a debrief that ties the outcome back to the call. Replay the inputs to check it.

Then another group should be able to change the JSON, check it, test-fly it and host its own night. [Quarterly proof and limits](ROADMAP.md) · [Merged work](PROGRESS.md) · [Blockers](BLOCKERS.md) · [Tanduna](https://tanduna.com/projects/drift-concord)

Open source under [GNU AGPL-3.0](LICENSE). [Engine contract](AGENTS.md) · [Quest index](tanduna/quests.json)
