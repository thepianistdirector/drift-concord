# Carry Wick to a second table

Two trusted operators can hand off a tug between crossings, even if the first process stops or a receipt is lost. The next crew can follow Wick only if the previous one paid for the tow. That opportunity lasts one crossing.

**Scope.** This stores a tug ID, a version, up to 512 public outcomes, a catalogue of recovered item types and the latest escort flag. Each arrival is in the history. The catalogue is a set, never a spendable inventory. No seat logs, people, credentials, readings, hidden seed, economics, live sessions or resource migration. This is an operator experiment ahead of full federation.

The workspace test suite and relay require Node 22.13+ on the 22.x line or Node 24+ with built-in SQLite. From the root, `npm test -- packages/sim/test/sector.test.ts` exercises the ledger and interrupted CLI delivery on this branch alone. Run all commands below from the same shell on a disposable machine to simulate two sites.

## Optional browser trial

The table adapter needs the [crossing draft](https://github.com/thepianistdirector/drift-concord/pull/27) alongside this directory. From a checkout of this branch, prepare a temporary copy of both experiments. Inspect the two refs before running their code.

```sh
git fetch origin feat/first-crossing
trial=$(mktemp -d)
git archive FETCH_HEAD | tar -x -C "$trial"
git archive HEAD examples/sector | tar -x -C "$trial"
cd "$trial"
npm install --no-package-lock
npm run build
store=$(mktemp -d)
a="$store/a.db"
b="$store/b.db"
tool=examples/sector/tool.mjs
node "$tool" "$a" launch
node "$tool" "$b" status
node examples/sector/host.mjs "$a"
```

Join http://127.0.0.1:3000 from four fresh browser contexts. Choose Core, Tow Wick, 6 MW and Gap. Check the 200-credit result. Save any station files locally, then stop that table with Ctrl+C. Only the simulation host writes results. Training drills and transcripts cannot be imported into the ledger.

```sh
dest=$(node "$tool" "$b" status | node -p 'JSON.parse(require("fs").readFileSync(0)).id')
node "$tool" "$a" depart "$dest" > "$store/offer.json"
node "$tool" "$b" receive < "$store/offer.json" > "$store/receipt.json"
# Simulate a lost receipt. Regenerate the same offer and receipt in fresh processes.
node "$tool" "$a" depart "$dest" | node "$tool" "$b" receive | node "$tool" "$a" confirm
node "$tool" "$a" status
PORT=3001 node examples/sector/host.mjs "$b"
```

Have the next group join http://127.0.0.1:3001. Try Core, Clamp, 3 MW and Follow Wick. Expect 460 credits. After stopping the second table, check `node "$tool" "$b" status`. Two crossings, one tug, no escort left. As a control, repeat with fresh stores and keep the first core via Wide at 3 MW. The second group gets no shortcut.

## Recovery limits

Only send a tug with at least one crossing left. After 511 trips the host warns the operator before play. Tell the crew that crossing 512 is final. Its rescue stays in local history and earns no playable follow-up. A full log cannot be sent or accepted as a new arrival.

Keep stores private and durable. Never clone them or run old backups as other sites. Exchange only the offer and returning receipt over a trusted channel. The digest detects corruption. Trusted operators can forge records. This provides no authentication, discovery or defense against dishonest peers.

Check the destination ID and availability together before departure. A departure locks the source immediately. Retry to that exact store only. The receiver saves its receipt in the same transaction as the tug. Replaying an older delivery returns its receipt without restoring a departed tug. Confirmation clears the pending record. There is no cancellation. If the destination is lost, stop and investigate. Never regenerate a missing tug. Only completed crossings survive process loss. A stale host cannot settle a second result against the same version.
