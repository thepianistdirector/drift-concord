# The crossing · a browser rehearsal for 4–6 friends

Can the tug bring the flight recorder and the navigation core back from Ariadne’s Wake? Play one return decision on a trusted network. This is a standalone experiment using the real ship power simulation. It covers a single turn at a time, with no walking, lobby, full expedition, saved game or WebSocket service.

From the repository root on Node 22 or 24, run

```sh
npm install --no-package-lock
npm run build
node --test examples/crossing/table.test.mjs
node examples/crossing/server.mjs
```

Open http://127.0.0.1:3000 in four separate browser contexts. For friends on a trusted LAN, start with `HOST=0.0.0.0 PORT=3000 node examples/crossing/server.mjs` and share the host’s LAN address with port 3000. The share button selects the current URL. A loopback address only works on the host. Keep this single in-memory table off the public internet.

1. Fill Pilot, Engineer, Explorer and Quartermaster. Two more friends can mark a shorter line and rig a second tether. Use separate foreground windows or devices. A browser can throttle hidden tabs long enough to mark a connected seat Away. Duplicating a tab may copy its seat.
2. Pilot and Engineer, compare readings by voice or press the call buttons. Explorer, choose the recorder alone or spend an extra beat hauling the core too. Quartermaster, keep the clamp powered to save the core or release it for another MW.
3. Engineer sets the burn. Pilot commits. The first gap needs 6 MW with 5 available before help. At 6 with the clamp on, the breaker trips. Reset by setting 3 and taking Wide. The recorder returns, but the core misses its window. An underpowered gap diverts the tug empty.
4. Take the Engineer offline for over 12 seconds. Another seat can cover, act and return to its own panel. Reconnect in the original tab to see the current outcome. Refresh retains the seat through session storage. Closing the tab can lose it. Restarting the host resets all seats.
5. Pilot starts the next run. Compare the new readings before repeating the same maneuver.

The server accepts orders against the current revision and returns each seat’s own reading plus shared calls. It polls for presence using wall time outside the simulation. The time budget counts choices, not seconds. The rehearsal uses fixed seed 7 then increments each run. Test results measure software behavior only.

## Would you trade the core for Wick?

Try both paths from a fresh table. Compare what each station knows before using the call buttons. Ask a friend to cover if a connection drops.

- **Keep it.** Choose Core, Clamp, 3 MW and Wide. The trip takes five beats and pays 460 credits. No tug returns to help.
- **Tow it.** Choose Core and Tow Wick to free 1 MW at the cost of refrigeration. A 6 MW burn through the gap gets the recorder and Wick home in four beats for 200 credits. Taking Wide instead misses the tide unless a Rigger helps. Check the updated reading after changing the clamp.

After the run, only original participants can see their own transcripts. Relief ends and only the original Pilot can restart or hand over. This trusted host holds uncollected logs in memory by seat key until the original tab collects them or the process stops. Earlier downloads remain in that tab until reload. Save your JSON before leaving and use fresh contexts for a new crew. Only shared orders, explicit calls, trips, the outcome and your station’s readings at its actions are included. A covered order is marked as relief. The table retains up to 512 orders. This is a station transcript, insufficient to reproduce the complete simulation. Share only with consent.

The Pilot can choose **Pass the helm** to vacate all seats. Have another group open the same link. Only after a successful rescue can they select **Follow Wick**. Even at 3 MW it takes one beat. Try Core and Clamp on the return. The route expires after this crossing. This rehearsal keeps history in one server process. A restarted host starts fresh.

A trusted host may import `createTable({ readings, escort, settle })` from `server.mjs`. Optional rehearsal readings set only the starting gap (4–7), clamped limit (5–6) and beat budget (5–6). Orders stay with the players. The optional synchronous settlement callback receives only course, cargo class and rescue flag. Throw to reject a stale result before anyone sees it. A table with a settlement callback closes to further orders after one crossing. Start a new table from the operator’s saved outcome.
