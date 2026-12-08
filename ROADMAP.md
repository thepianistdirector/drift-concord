# Drift Concord Roadmap

This file is the prose version of [`tanduna/roadmap.json`](tanduna/roadmap.json). Keep the two in sync: when one changes, change the other in the same pull request.

## Vision

Any group of friends can crew a starship together from one browser link: no download, no account, no port-forwarding. Each of the four seats (Pilot, Engineer, Field Explorer, Quartermaster) makes real choices, and a dropped player comes back to exactly the ship they left. Anyone who can write a JSON file, or drag rooms around in a browser studio, can build a new ship or mission and play it with friends the same evening. Any community can host its own sector with one command, with moderation that everyone can read, and fly the same scarred ship onward to a neighbouring community's server. Every run can be replayed moment by moment and shared as a link.

Underneath sits an open, deterministic engine that indie teams, researchers and AI-agent builders fork for their own cooperative vehicle games: submarines, airships, rescue rigs. Drift Concord is the open reference for how cooperative simulation games are built, shared and hosted.

## Where this goes

### In 12 months

By the end of November 2027, four to six friends can do all of this:

- play a full salvage run from a link;
- build their own ship and mission in the browser;
- host their own server with one command;
- watch any run again in Replay Theater;
- fill empty seats with bots or AI agents;
- move a ship between two independently run servers.

Version 1.0 freezes the engine and the format.

- **v0.1 (Feb 2027):** a 15–20 minute four-role salvage run in the browser, with reconnect, debrief and exact replay.
- **v0.2 (May 2027):** ships and crews persist between sessions, and a browser studio builds and test-flies new ships and missions.
- **v0.3 (Aug 2027):** one-command community hosting with readable moderation logs, Replay Theater links, and a bot and agent crew API.
- **v1.0 (Nov 2027):** stable engine and format, two-server ship handoff, two ships in one sector, and a non-space template.
- An accessibility baseline in every release: keyboard-only play, colour-blind-safe palettes and a written alert feed.
- At least 20 outside contributors have merged a quest.

### In 3 years

Drift Concord is the obvious choice for a game night and the obvious starting point for a co-op vehicle game. The 1.x engine and expedition format are stable. The browser studio lets non-programmers publish missions, community servers link into a small network, and the first games built on the engine have shipped.

- A stable 1.x engine, file format and network protocol, so mods, clients and every expedition file ever published keep working.
- Ten or more community sectors (servers) running publicly, linked by crash-safe ship handoff.
- 200+ community-made expeditions, most built in the browser studio by people who never touched TypeScript.
- Two shipped games built on the engine in genres other than space, for example a submarine and an airship.
- The AI-agent crew API used in at least one published study of how humans and AI agents work as a team.

### In 5 years

Cooperative vehicle simulation is an open commons rather than a set of closed engines. Drift Concord's simulation core and expedition format are what others build on. Dozens of community sectors pass ships between them, a library of player-made ships and missions plays from a link, and several independent games run on the same engine. Researchers and AI-agent builders use it as a standard benchmark for teamwork under pressure, because every run replays exactly.

- At least five independent games or forks ship on the Drift Concord engine without changing its core.
- A network of 50+ community-hosted sectors (servers) where a crew can fly one ship from server to server without losing anything.
- A public library of 1,000+ player-made ships and expeditions, each playable from one link and validated before it can run.
- A published benchmark where bots and AI agents crew alongside humans, with replays anyone can re-run bit for bit.
- A maintainer community with contributors from several organisations, and a documented, stable 2.x format.

## Quarter by quarter

### Q1 · Dec 2026–Feb 2027 (now): v0.1, a crew of friends plays a full salvage run in the browser

Six two-week waves take Drift Concord from ship systems that work in tests to a game friends can play from a link. Every wave has a plain outcome, and every quest in it is a task on [Tanduna](https://tanduna.com/projects/drift-concord/roadmap) and an entry in [`tanduna/quests.json`](tanduna/quests.json). The wave grouping is in [`tanduna/quarter-plan.json`](tanduna/quarter-plan.json).

- **Wave 1 · Dec 8–21, "Walk the ship":** the simulator knows where every crew member and crate is, and a broken ship layout is caught before anyone plays it.
- **Wave 2 · Dec 22–Jan 4, "One full salvage run":** a whole expedition runs from departure to debrief on one command line and replays to exactly the same simulation state every time.
- **Wave 3 · Jan 5–18, "Every seat has a job":** the Pilot, Engineer, Field Explorer and Quartermaster each make decisions that change the run, and simple bots can fill any empty seat.
- **Wave 4 · Jan 19–Feb 1, "Crew up online":** up to six people join one ship with a short code, and can drop out and come back with nothing lost or duplicated.
- **Wave 5 · Feb 2–15, "Play in the browser":** a player opens a link, joins a crew by code, works their own station and can watch a finished run again.
- **Wave 6 · Feb 16–Mar 1, "Ready for strangers":**
  - a newcomer learns their role in two minutes;
  - the whole game plays with the keyboard alone, and every alert can be read;
  - a host starts a game night with one command, npm run play;
  - a playtest kit prepares the first crew night;
  - v0.1 gets its release checklist.

### Q2 · Mar–May 2027 (next): v0.2, build your own ship and mission in the browser

Players are no longer limited to the ships and missions we write. Ships keep their damage, cargo and logbook between sessions. A browser Expedition & Ship Studio lets anyone lay out rooms, wire power and airlocks, place salvage and crises, see validation errors while they edit, and test-fly the result with friends or bots in minutes. Two new reference missions prove the format works without touching the engine.

- Persistent ships and an expedition logbook that survive server restarts, with versioned save migrations.
- A drift-concord command-line tool that creates, checks and packages new expeditions.
- A browser studio for rooms, wiring, salvage and crises, with live validation and one-click test flights.
- Two new missions, a deep-space rescue and a reactor meltdown, built only from JSON.
- The first community-made expedition merged into the repository.

### Q3 · Jun–Aug 2027 (later): v0.3, any community hosts its own sector and shares its runs

Hosting moves from a laptop on game night to a community's own always-on server. One command starts a moderated sector with role permissions and an audit log that players can read. Replay Theater turns any finished run into a link anyone can scrub through. A documented bot and agent crew API lets AI agents take seats and lets automated tests play thousands of runs to check balance.

- One-command hosting (Docker Compose or `npx`) with a recovery runbook, verified by a second independent operator.
- Transparent moderation: permissions, kicks and bans are recorded in a log players can read, and admins have no hidden powers.
- Replay Theater: play, pause and scrub any run in the browser, and share a moment by link.
- A stable bot and AI-agent crew API, with 1,000-run balance checks in automated tests.
- Five community sectors running publicly.

### Q4 · Sep–Nov 2027 (later): v1.0, the open reference for cooperative vehicle simulation

The engine and expedition format freeze at 1.0 so others can build on them. A crew can fly the same ship from one community's server to another's, and an interrupted transfer never loses or duplicates it. Two ships can work together in one sector. Published benchmarks say how many crews a small server holds, and a non-space template proves the engine is not just for starships.

- A frozen 1.0 engine, file format and network protocol, with a written compatibility promise for clients and mods.
- Two-step ship handoff between independent servers that never loses or duplicates a ship, proven against a crash at every step.
- Two cooperating ships in one sector, for escort and rescue missions.
- Published benchmarks, targeting 50+ four-player crews on one server with four virtual CPUs.
- A deep-sea submarine template running on the unchanged engine.

## What must stay true

1. **A pure simulation.** `@drift-concord/sim` never uses `Math.random()`, the wall clock, the DOM or the network. Browser prediction, the authoritative server, CI sweeps and replays all run the same logic and reach byte-identical state hashes.
2. **Safe mods.** Custom ships, wiring, hazards, salvage and crises are schema-validated JSON. They never execute host code, and a bad file fails validation before it can touch a running or saved ship.
3. **The server owns the truth.** Power, oxygen, damage and cargo live on the authoritative simulation. Reconnects, simultaneous grabs and server handoffs never silently restore or duplicate anything.
4. **Every seat matters.** Each expedition gives all four roles consequential decisions and can still be completed if any one player drops.

## Not in scope for the next 12 months

- Monetization, paid advantages or tokens.
- A huge procedural galaxy or seamless planet landings.
- A complex 3D art pipeline. Clear 2D top-down readability and simulation depth come first.
