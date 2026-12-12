# Station desk

Open a single finished station file from [the crossing draft](https://github.com/thepianistdirector/drift-concord/pull/27) or use the included Explorer recording from a scripted loopback trial. This local planner enumerates 30 orders. It uses no model service, account, network inference or live game connection.

Run from the repository root with Node 22 or 24.

```sh
node examples/station/tool.mjs --serve
```

Open http://127.0.0.1:3141 in a local browser. Once loaded, the desk works offline. Use the sample to try **Plan for cargo**. In the proposed change set course to Gap, clamp to Clamp and power to 6. Preview catches the overload. Correct to Wide and 3, preview the 460-credit return, accept locally and undo. Change the beat budget and preview the old proposal again. It must be rejected.

## Exchange a drill without a connection

1. Check only the events the next reader needs. Review the new labels when you change consent. Manual settings stay in place. A change to inferred readings clears the proposal and undo history. Include private readings only with consent. Save Markdown and Selected log. The export excludes arbitrary outcome text and ignores readings before gaps when starting a drill. Calls and relief orders remain public to the selected audience.
2. Fill in missing values explicitly. The drill starts with a core and no delay or escort. The limit assumes a powered clamp. A shared 6 MW reading while towing implies a 5 MW clamped limit. This is an editable hypothetical crossing, not an authoritative replay.
3. Save Drill. Send just the approved files by your own channel. A collaborator can reopen the drill, plan for rescue and return the proposal JSON. Paste it, preview changes and accept or reject. Undo is one step in memory. Revision 1,000,000,000 is read-only, including undo. Save a copy before reloading or changing event selection.

## Read operations

The browser imports `operate(name, args)` from `operations.mjs`. The CLI accepts the same arguments on standard input. Run this example from the repository root.

```sh
node -e 'console.log(JSON.stringify({log:require("./examples/station/relay.json"),steps:[1,2,3,4,5,6]}))' | node examples/station/tool.mjs log.reconstruct
```

| Operation | Arguments | Result |
|---|---|---|
| log.reconstruct | log, steps, optional instruments | drift.station/1 subset, Markdown, drift.drill/1 |
| scenario.branch | drill, goal of cargo or rescue | proposal and comparison |
| station.preview | drill, proposal with base and change | before, after and field differences |

POST JSON `{"name":"…","args":{…}}` to `/operate` on the loopback server or start `node examples/station/tool.mjs --mcp` for MCP over stdio (2025-06-18). Use absolute paths when launching elsewhere. The transports offer read-only operations. Agents receive only the files you choose to supply. Their proposals cannot execute or commit orders here. Treat returned JSON as untrusted and check the preview. No remote client compatibility is assumed.

Verify with `npm test -- packages/sim/test/station.test.ts`.

## Fly a corrected drill with friends

Only a person can launch this optional trial. It needs both drafts. On the station branch save the edited drill outside the checkout, inspect the two branches, and run

```sh
git fetch origin d581ffefa21708b9bd7fb4c63bfb0d227a28f337
trial=$(mktemp -d)
git archive d581ffefa21708b9bd7fb4c63bfb0d227a28f337 | tar -x -C "$trial"
git archive HEAD examples/station | tar -x -C "$trial"
cd "$trial"
npm install --no-package-lock
npm run build
node examples/station/fly.mjs /path/to/drill.json
```

Open http://127.0.0.1:3000 in fresh contexts. Only the starting gap, clamped limit and beats cross over. The rehearsal admits no saved rewards, crew or previous orders. Choose a different route than the author proposed. An observed mark is added back to recover the unmarked gap. If omitted steps leave the mark unknown, supply the gap by hand. A fresh drill starts at five beats regardless of the recorded tether. Fill unknown readings in the desk before hosting. Reopening a drill clears the previous selection and private export permission.

The standalone desk branch lacks the crossing simulator. Its combined test runs only when both drafts are present. Run `node examples/station/compare.mjs` in the same temporary checkout to compare all 480 first burns against the simulator’s credited payout, rescue and breaker state. The desk assumes 200 and 260 credits for the reference pack. A pack with a different reward must fail the comparison.
