# What Wick remembers

## Blind trial · February 2027 target

Invite 4–6 consenting newcomers to play without seeing the walkthrough. Give them a link and the goal of returning with the recorder. Keep the facilitator silent. Record time to the first useful question, which reading each seat volunteered, whose answer changed the plan and what it cost. Mark help, stalls, abandonment and discomfort. With consent, ask a week later what they remember. Track unsolicited requests to play again separately from completion.

One fixture gives the Pilot a 6 MW gap and the Engineer 5 MW. Can a friend mark a shorter line? Is a safe orbit quick enough? Ask the Quartermaster what powering a tow will cost. Drop one connection before the burn. A peer takes over. Rejoin and verify the same order, one recorder and no refunded air or repairs.

Run the same start with opposite cargo decisions. A successful tow should cost the core and create a route for a different crew. Hand the second crew only a consented station replay. Ask them to identify the choice and its cost before seeing a summary. Compare authoritative hashes separately. Mark the trial incomplete if the answer was supplied. Browser automation cannot answer the human questions.

## Existing work and proposed experiments

Keep the published paths, prerequisites, tests and acceptance criteria in the [quest index](../tanduna/quests.json). Each row identifies evidence to reuse. New experiments below are draft work outside the claimed quest contracts. Keep them separate from the published count.

| Demo | Existing evidence to build on | Additional check |
|---|---|---|
| W1 | DC-Q05, Q18, Q60, Q61 protect the layout and recorder | Time the first question before exposing instructions. |
| W2 | DC-Q06 and Q62 reproduce endings | Change the hidden grid reading. The Pilot’s unshared log must stay identical before the burn. |
| W3 | DC-Q26–29 and Q65 compare role decisions | Compare clamp and tow from one start. Count one bonus or one rescue. |
| W4 | DC-Q07 and Q67 cover reconnect under loss | Let a peer pick up the recorder. Compare ownership and hashes on return. |
| W5 | DC-Q08, Q42, Q43, Q68, Q69 and Q72 cover browser play, joining, bot handover and replay | Reclaim the held seat. Give the assistant a redacted log. Reject an invented confirmation. |
| W6 | DC-Q74 and Q75 cover debrief and consent | Ask another crew to explain a replay and encounter the consequence. |

## Try a draft before the blind trial

Use the branch in the linked draft from a clean checkout. Use Node 24. Each guide includes setup and failure checks. The samples give away the choices. Keep them away from blind trial participants.

| Draft | Start from its root | Check |
|---|---|---|
| [Crossing #27](https://github.com/thepianistdirector/drift-concord/pull/27) | `npm install --no-package-lock && npm run build && node examples/crossing/server.mjs` | Open port 3000 in four isolated foreground windows. Drop the Engineer, cover after 12 seconds, reconnect and save a station log. |
| [Theater #31](https://github.com/thepianistdirector/drift-concord/pull/31) | `node examples/theater/build.mjs --serve` | Open port 3142. Load a station log or the included sample. Step back before a call and check the unknown reading. |
| [Desk #29](https://github.com/thepianistdirector/drift-concord/pull/29) | `node examples/station/tool.mjs --serve` | Open port 3141. Deselect a step and export only the checked orders. Save a corrected drill. The optional flight needs #27. |
| [Relay #30](https://github.com/thepianistdirector/drift-concord/pull/30) | `npm install --no-package-lock && npm test -- packages/sim/test/sector.test.ts` | Repeat a lost receipt. For the optional two-host trial with #27, follow the sector guide. |

Use loopback addresses. Review unmerged branches before running them. Never share an unfiltered recording to demonstrate a hidden reading.

## Authoring experiments · independent acceptance checks

Use a failing fixture first. Run `npm run validate && npm run typecheck && npm test` plus the experiment’s integration check. Review each outcome independently. Keep live orders, private station data and publishing outside assistant authority.

1. **Reconstruct one seat.** Export the smallest useful set of after-action events. Try adding a seat key or an uncalled reading and fail closed. Compare a replay in the browser with the same events offline.
2. **Branch a training scenario.** Start with one bad advice fixture. Use only named observations to suggest a correction, display the difference and require a human decision. Reject an outdated proposal, keep unrelated manual edits and restore the previous version. Compare both outcomes without altering a played run.
3. **Carry the rescue.** Interrupt handoff in a disposable sector pair. Retry the same transfer and count the opportunity once. A story export alone must never grant a game asset.

## One contract for tools and people

Target the same operations in the interface, callable module, CLI, API and MCP. Use `log.reconstruct`, `scenario.branch` and `station.preview` for a read-only post-session workflow. A versioned bundle contains selected JSON events, Markdown and an editable scenario. Another agent may return a proposal. Only a person can accept an edit. Exporting a separate public highlights track to Motion would require explicit opt-in.

Start with local analysis. Test portable exchange with Codex, Claude Code, Antigravity, T3 Code and other clients before claiming compatibility. Each client keeps its own permitted sign-in. Embedded or hosted inference requires an independently supported provider route, explicit data and cost approval and a visible failure if unavailable. Never relay consumer tokens, assume API access or silently fall back to remote processing.
