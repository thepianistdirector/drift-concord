# Replay Theater · one seat at a time

Open the same station file on two computers. Stop before the first burn and ask the Engineer what the Pilot still needs to know. Step through the trip and the tow. What did Wick cost?

From the repository root on Node 22 or 24, run

```sh
node examples/theater/build.mjs --serve
```

Open http://127.0.0.1:3142. You can disconnect after the page loads. Choose **Open station JSON** and select [sample.json](sample.json). This is a scripted Engineer recording from the [crossing draft](https://github.com/thepianistdirector/drift-concord/pull/27), with a 6 MW gap and an uncalled 5 MW limit. It contains no participant data.

1. Choose **Before the burn**. The Engineer set 6 MW. The safe limit is unknown to the audience. Toggle **Show my private readings** only with consent. Step forward to trip the breaker.
2. Advance to the tow, watch the limit change when called and pause before the second burn. At the end, compare the recorder’s 200 credits against a cold core’s extra 260. Use the slider or arrow keys to return to an earlier step.
3. For a handoff use the [station desk](https://github.com/thepianistdirector/drift-concord/pull/29) to select only the steps to share and remove instruments. Reopen that JSON here. Gaps reset earlier knowledge. A selection has no supplied result. **Clear station** before switching players.

**Privacy.** Hiding a reading changes the display and its checksum. The original file still contains the reading. Never send that file if you want to withhold it. The SHA-256 checksum covers the whole visible track including seat and supplied outcome. Compare equal files in the same mode. Even matching checksums cannot establish authenticity, replay the full simulation or prove player experience.

To keep a blank offline viewer, run `node examples/theater/build.mjs > /tmp/drift-theater.html` and open the generated file where local scripts are permitted. Build from trusted source and exchange only JSON. The source template needs the build step. Playback uses a fixed reading pace, independent of game timing. No remote calls, browser storage, live seats or simulation controls.

Run `npm test -- packages/sim/test/theater.test.ts` for seeking, omitted steps, data boundaries and checksum checks.
