# Last Light at Haven

Copy [training-01.json](../../content/expeditions/training-01.json) to try authoring a small expedition. The Cabin houses the Pilot’s helm, Engineer’s power grid and Quartermaster’s clamp. A single docking door opens into the Beacon Pod, where the Field Explorer scans for a 15 kg lamp.

From the repository root after installing dependencies, run

```sh
npm run pack:check -- content/expeditions/training-01.json
```

Expect exit 0 and `Valid expedition: training-01`. In your copy, change `eva-scanner` to `helm`. Check that file to see `ship.rooms[1].stations[0]` and exit 1. Restore the scanner and change the pod oxygen from 40 to 30. The copy still passes validation. With the same door command, expect 74 oxygen in the pod at tick 10, down from 79. A missing or unreadable JSON file exits 2.

The validator checks IDs and paths, including both directions of the docking link. The ten-tick test opens the door and compares state hashes. Prompts and the lamp surge describe a proposed exercise. The checker does not execute them or host a game.
