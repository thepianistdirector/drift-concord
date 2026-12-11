# Drift Concord roadmap

Four to six friends open a link to the same salvage tug. The Pilot knows the burn needed to clear the wreck. The Engineer knows what the ship can spare. The first victory is agreeing on a course and living with its cost. The next is handing the expedition to another group who can change it and host it themselves.

**Targets from December 2026.** See [merged evidence](PROGRESS.md) for results. Test each demo with a named fixture, a failure and a recovery. Keep simulation logs, browser captures, concept art and consented player observations separate.

## Four quarterly demonstrations

The [six Q1 demo waves](tanduna/quarter-plan.json) group the [35 open quests](tanduna/quests.json) across three publications. The [project page](https://tanduna.com/projects/drift-concord) counts their wave records separately. Keep the original IDs and wait for prerequisite merges even inside a wave. See the [opening minutes](docs/expeditions/derelict-01.md).

### Q1 · Dec 2026–Feb 2027 · v0.1 · Bring the recorder home

Aim for a 15–20 minute browser run. In the first ten minutes, observe two readings exchanged, a committed course and a visible cost. Ask each seat to explain its choice. Require a three-person finish after a drop and a matching replay. Target February, with the last review on March 1.

- W1 · Who has the recorder? — Race two crew for the recorder, disconnect the winner and recover one item in the same room. Reject a broken layout and replay the accepted one.
- W2 · Can we get back? — Replay a return with three crew, a full run and an oxygen failure from the command line. Compare the final hashes and read the cause of each ending.
- W3 · Can you give me six? — Pair a Pilot’s gap reading with the Engineer’s power budget. Change one reading, compare flight time and hits, then trace the scan and cargo choices in the log.
- W4 · Who took over? — Connect four to six sockets. Drop a carrier, move the cargo and recover the current state on rejoin under simulated loss. Compare every client hash.
- W5 · One link, two readings — Join by code in a browser. Call the gap across two station views, recover a seat and scrub back to the decision on the top-down map.
- W6 · Another crew takes the tug — Host a keyboard-only run. Have a new crew explain the cost from the debrief and preview a second mission offline. Record consent, stalls and missing evidence.

### Q2 · Mar–May 2027 · v0.2 · Give the next crew a different wreck

An outside author changes a hazard in the browser, catches an invalid door, exports JSON and test-flies with friends. Restart mid-campaign and compare damage, cargo and logbook before and after migration.

- Persistent ships and an expedition logbook that survive server restarts, with versioned save migrations.
- A drift-concord command-line tool that creates, checks and packages new expeditions.
- A browser studio for rooms, wiring, salvage and crises, with live validation and one-click test flights.
- Two new missions (a deep-space rescue and a reactor meltdown) built only from JSON.
- First community-made expedition merged into the repository.

### Q3 · Jun–Aug 2027 · v0.3 · Let another host run the night

A second operator starts a sector from the guide alone, recovers a save and shares a replay link to the exact missed burn. Check the same tick and a readable moderation trail from a player account.

- One-command hosting (Docker Compose or npx) with a recovery runbook, verified by a second independent operator.
- Players can read all permissions, kicks and bans in a moderation log. Document every admin power.
- In Replay Theater, play, pause and scrub a run in the browser and share a moment by link.
- A stable bot and AI-agent crew API, with 1,000-run balance checks in automated tests.
- Five community sectors running publicly.

### Q4 · Sep–Nov 2027 · v1.0 · Take the tug across servers

Interrupt each step of a transfer between independent operators. Count exactly one usable tug with its crew, damage and recorder. Run the same compatibility checks on an old pack and a non-space template.

- A frozen 1.0 engine, file format and network protocol, with a written compatibility promise for clients and mods.
- Two-step ship handoff between independent servers that never loses or duplicates a ship, proven against a crash at every step.
- Two cooperating ships in one sector (escort and rescue missions).
- Published benchmarks, targeting 50+ four-player crews on one server with four virtual CPUs.
- A deep-sea submarine template running on the unchanged engine.

## Longer targets and year-one commitments

### 12 months

By November 2027 take one expedition from a four-seat call to a second crew’s own server. Keep a replay at every handoff so a new operator can check what survived.

- In v0.1 (Feb 2027), target a 15–20 minute four-role salvage run in the browser, with reconnect, debrief and exact replay.
- In v0.2 (May 2027), target persistent ships and crews and a browser studio for building and test-flying missions.
- In v0.3 (Aug 2027), target one-command community hosting with readable moderation logs, Replay Theater links, and a bot and AI-agent crew API.
- In v1.0 (Nov 2027), target a stable engine and format, two-server ship handoff, two ships in one sector, and a non-space template.
- Accessibility baseline in every release includes keyboard-only play, colour-blind-safe palettes and a written alert feed.
- At least 20 outside contributors have merged a quest.

### 3 years

By November 2029 let independent communities maintain compatible missions and take the same crew between sectors. Verify old packs on new releases.

- A stable 1.x engine, file format and network protocol, so mods, clients and every expedition file ever published keep working.
- Ten or more community sectors (servers) running publicly, linked by crash-safe ship handoff.
- 200+ community-made expeditions, most built in the browser studio by people who never touched TypeScript.
- Two shipped games built on the engine in genres other than space (for example a submarine and an airship).
- The AI-agent crew API used in at least one published study of how humans and AI agents work as a team.

### 5 years

By November 2031 test whether independent games can share the simulation while keeping their own worlds, rules and communities.

- At least five independent games or forks ship on the Drift Concord engine without changing its core.
- A network of 50+ community-hosted sectors (servers) where a crew can fly one ship from server to server without losing anything.
- A public library of 1,000+ player-made ships and expeditions, each playable from one link and validated before it can run.
- A published benchmark where bots and AI agents crew alongside humans, with replays anyone can re-run bit for bit.
- A maintainer community with contributors from several organisations and a documented, stable 2.x format.

Keep [the machine-readable roadmap](tanduna/roadmap.json) in sync with this page.

## What must stay true

1. **A pure simulation.** `@drift-concord/sim` never uses `Math.random()`, the wall clock, the DOM or the network. Browser prediction, the authoritative server, CI sweeps and replays all run the same logic and reach byte-identical state hashes.
2. **Safe mods.** Custom ships, wiring, hazards, salvage and crises are schema-validated JSON. They never execute host code, and a bad file fails validation before it can touch a running or saved ship.
3. **The server owns the truth.** Power, oxygen, damage and cargo live on the authoritative simulation. Reconnects, simultaneous grabs and server handoffs never silently restore or duplicate anything.
4. **Every seat matters.** Each expedition gives all four roles consequential decisions and can still be completed if any one player drops.

## Not in scope for the next 12 months

- Monetization, paid advantages or tokens.
- A huge procedural galaxy or seamless planet landings.
- A complex 3D art pipeline. Clear 2D top-down readability and simulation depth come first.
