# Drift Concord roadmap

Four to six friends see different parts of a single navigation problem. The Pilot needs a clear line, the Engineer needs power and the Quartermaster can give up a valuable core to tow Wick home. Years later, another crew can call that same tug for help. Every surviving route should have a story that someone actually played.

**Targets from December 2026.** See [merged evidence](PROGRESS.md) for results. Test each demo with a named fixture, a failure and a recovery. Keep simulation logs, browser captures, concept art and consented player observations separate.

## Four quarterly demonstrations

The [six Q1 demo waves](tanduna/quarter-plan.json) group the [35 open quests](tanduna/quests.json) across three publications. The [project page](https://tanduna.com/projects/drift-concord) counts their wave records separately. These demos combine published deliverables and separate experiments. Keep the original IDs and wait for prerequisite merges even inside a wave. See the [opening minutes](docs/expeditions/derelict-01.md).

### Q1 · Dec 2026–Feb 2027 · v0.1 · Bring the recorder home

By February 2027, aim for 15–20 minutes from one browser link to salvage and debrief. Observe an unaided cross-station decision within ten minutes. Finish with three after a drop, recover the seat and verify a replay. Review March 1.

- W1 · What do I need to ask? — Race for one recorder. Drop it, let a peer recover it and replay the layout. Separately, try the crossing draft. Can each player name the reading they need and who has it in 30 seconds?
- W2 · Who can see the gap? — Replay success, oxygen loss and a three-person return from the CLI. Find the decisive tick. In the separate trial with conflicting readings, check what each seat could know before the call.
- W3 · Keep the core or save Wick? — Trace four roles and test each dropout with bots. In the crossing draft compare identical starts. Give up the core to tow Wick or keep the payout. Only a rescue opens the next crew’s route.
- W4 · Who has the recorder? — Drop a carrier among four to six clients. Let a peer collect the recorder. On rejoin compare ownership, air, damage and hashes under packet loss. Check that exactly one recorder remains.
- W5 · Bring the recorder home — Join by code. Compare helm and grid, lose a seat to a disconnect and recover it from bot cover. Verify the full replay. Separately, scrub one station’s view and correct a bad post-run suggestion by hand.
- W6 · Another crew takes the tug — Host with one command. Test keyboard play, hints and alerts. With consent, can a second crew explain the cost from a selected replay? Check the full hash separately. Record stalls and missing evidence.

The [crew trial and authoring guide](docs/crew-trial.md) maps demos to existing quests and separate experiments. For the March 1 disconnect and replay review, use DC-Q42 for separate instruments, DC-Q69 for handover, DC-Q72 for replay and DC-Q75 for consent and evidence. Preview a second mission offline. Ask each crew separately what the burn cost before showing the debrief. Keep the trial open if a facilitator gives the answer or the second crew cannot reproduce the outcome.

### Q2 · Mar–May 2027 · v0.2 · Give the next crew a different wreck

Refit the tug and meet a ship you saved. After a restart and save migration, check cargo, damage and the unlocked route. Have an outside author change one hazard in the Studio and preview both outcomes in two independent clients.

- Persistent ships and an expedition logbook that survive server restarts, with versioned save migrations.
- A drift-concord command-line tool that creates, checks and packages new expeditions.
- A browser studio for rooms, wiring, salvage and crises, with live validation and one-click test flights.
- Two new missions (a deep-space rescue and a reactor meltdown) built only from JSON.
- First community-made expedition merged into the repository.

### Q3 · Jun–Aug 2027 · v0.3 · Let another host run the night

Give another host only the guide. Recover a sector, inspect a moderation event and share a replay tick. Switch assistants midway through an edit, unplug the network and recover the manual version.

- One-command hosting (Docker Compose or npx) with a recovery runbook, verified by a second independent operator.
- Players can read all permissions, kicks and bans in a moderation log. Document every admin power.
- In Replay Theater, play, pause and scrub a run in the browser and share a moment by link.
- A stable bot and AI-agent crew API, with 1,000-run balance checks in automated tests.
- Five community sectors running publicly.

### Q4 · Sep–Nov 2027 · v1.0 · Take the tug across servers

Interrupt departure, receipt and acknowledgement between two independent hosts. Require one usable ship, one history and one recorder. A stranger should be able to take Wick’s route only in the rescue timeline. Have an outside contributor extend the format and replay an older pack.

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

By November 2029, let players author distress calls, trade rescue stories and follow the same tug through a network of independent sectors. Verify old packs on new releases.

- A stable 1.x engine, file format and network protocol, so mods, clients and every expedition file ever published keep working.
- Ten or more community sectors (servers) running publicly, linked by crash-safe ship handoff.
- 200+ community-made expeditions, most built in the browser studio by people who never touched TypeScript.
- Two shipped games built on the engine in genres other than space (for example a submarine and an airship).
- The AI-agent crew API used in at least one published study of how humans and AI agents work as a team.

### 5 years

By November 2031, two independent games should honor a ship’s history and chosen crew commitments after the original operator shuts down.

- At least five independent games or forks ship on the Drift Concord engine without changing its core.
- A network of 50+ community-hosted sectors (servers) where a crew can fly one ship from server to server without losing anything.
- A public library of 1,000+ player-made ships and expeditions, each playable from one link and validated before it can run.
- A published benchmark where bots and AI agents crew alongside humans, with replays anyone can re-run bit for bit.
- A maintainer community with contributors from several organisations and a documented, stable 2.x format.

### 10 years

By 2036 thousands of crews can cross a galaxy of community expeditions and discover routes, promises and rescues left by friends and strangers years earlier.

- Track a route back through host changes to its original rescue using a portable, consented history. Preserve the surprise until discovery.
- Let thousands of contributors write distress calls, design stations and operate connected sectors. Test whether a new maintainer can recover a sector without the original studio.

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
