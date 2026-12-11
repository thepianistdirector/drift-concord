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

1. Fill Pilot, Engineer, Explorer and Quartermaster. Two more friends can mark a shorter line and rig a second tether. Use separate tabs opened from the URL. Duplicating a tab may copy its seat.
2. Pilot and Engineer, compare readings by voice or press the call buttons. Explorer, choose the recorder alone or spend an extra beat hauling the core too. Quartermaster, keep the clamp powered to save the core or release it for another MW.
3. Engineer sets the burn. Pilot commits. The first gap needs 6 MW with 5 available before help. At 6 with the clamp on, the breaker trips. Reset by setting 3 and taking Wide. The recorder returns, but the core misses its window. An underpowered gap diverts the tug empty.
4. Take the Engineer offline for over 12 seconds. Another seat can cover, act and return to its own panel. Reconnect in the original tab to see the current outcome. Refresh retains the seat through session storage. Closing the tab can lose it. Restarting the host resets all seats.
5. Pilot starts the next run. Compare the new readings before repeating the same maneuver.

The server accepts orders against the current revision and returns each seat’s own reading plus shared calls. It polls for presence using wall time outside the simulation. The time budget counts choices, not seconds. The rehearsal uses fixed seed 7 then increments each run. Test results measure software behavior only.
