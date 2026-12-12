# Expedition `derelict-01`: MV *Ariadne's Wake*

**Target crew:** 4–6 players (minimum playable with 3 after a mid-run disconnect)
**Target length:** 15–20 minutes
**Machine-readable manifest:** [`content/expeditions/derelict-01.json`](../../content/expeditions/derelict-01.json)

## The first ten minutes · design target

This is a script. The manifest supplies the rooms, cargo and prompts. The timings, split instruments and route rules below are proposed for playtesting.

| Time | What friends do | What the game should show |
|---|---|---|
| 0–2 min | Join a link, choose four leads. Extra hands relay calls or stand by to haul. | One job and one immediate question per seat. |
| 2–5 min | Pilot reads the shear gap in MW. Engineer reads the safe limit, then sets thrust. Pilot commits to the gap or wide orbit. | Distinct readings, a written call for anyone off voice and a shared course trace. |
| 5–8 min | Explorer checks the collar and calls a route. Quartermaster decides whether to reserve clamp power. | A slow orbit costs time for a second haul. Overload stalls thrust until load falls and breakers reset. |
| 8–10 min | Move the recorder. Drop its carrier and have a friend retrieve it. | Show the room, new owner and unchanged air and repair costs on rejoin. |

**Worked return call.** A gap needs 6 MW. With 5 MW committed elsewhere on a 10 MW tug, the Engineer can offer 5. Keep the core and use the wide 3 MW course, or free 1 MW at the clamp and try the gap without the core. A 6 MW burn with the original load draws 11 and trips the breaker. Change the gap or spare power on a repeat run so a memorised answer can fail.

Ask the crew separately which reading they needed, what they gave up and who recovered the recorder. Record missed cues, assistance and abandonment alongside the command log. A matching hash alone says nothing about how the crew felt.

## Premise

The survey freighter **MV *Ariadne's Wake*** drifted into a micrometeorite shear band in Drift Sector 4 after a coolant loop rupture. Her flight recorder and two optional cores remain aboard, but her auxiliary beacon will fail before the next orbital debris window closes.

The crew departs Haven Port aboard the salvage tug **RV *Concord-01*** (6 interconnected rooms: Bridge, Reactor Bay, Life Support, Cargo Hold, Airlock, Engineering Spine), navigates the shear band, docks to the derelict's 3-room hull (Derelict Airlock, Wreck Corridor, Stern Vault), salvages priority cargo under power/oxygen constraints, survives a recoverable crisis, and returns home for debrief.

## Expedition Phases

1. **Preparation (Port, ~2 min):** Inspect reactor budget (10 MW), verify oxygen reserves (100%), assign initial stations, and choose departure loadout (extra repair sealants vs. high-draw magnetic grapple).
2. **Transit (~3 min):** Pilot steers through the debris shear band while Engineer balances propulsion vs. deflector/life-support power. Choosing the fast risky vector saves time before the debris window closes but increases hull abrasion risk.
3. **Discovery & Docking (~3 min):** Field Explorer scans the derelict's pressurized/depressurized compartments from the airlock sensor bench; Pilot matches spin for soft dock; Quartermaster clears the cargo hold and stages tether clamps.
4. **Salvage Tradeoff (~6 min):** The derelict holds three salvageable assets exceeding safe single-pass mass/power limits:
   - **Flight Recorder (`black-box`, 15 kg, 200 cr, mandatory)** — unlocks full port debrief bonus.
   - **Cryo-Capacitor Alpha (`cryo-alpha`, 45 kg, 350 cr)** — heavy two-step haul; slows carrier movement and requires powered cargo clamp.
   - **Navigation Core (`nav-core`, 30 kg, 260 cr)** — stored behind a jammed bulkhead that must be cut or powered open via Engineering shunt.
5. **Recoverable Crisis (~3 min):** Extracting either heavy core triggers a **Coolant Surge & Junction Blowout** on *Concord-01* (Reactor output drops from 10 MW to 6 MW, and Life Support or Airlock bulkhead takes a breach). The crew cannot silently recover—they must diagnose the stalled subsystem, shed non-critical power, seal the breach or vent-isolate the compartment, and decide whether to keep all salvage or jettison/leave the second core.
6. **Return & Debrief (~3 min):** Undock cleanly, clear the shear band under degraded or repaired propulsion, and dock at Haven Port. Debrief reports decisions per role, idle ticks per role, recovered salvage value, and unresolved subsystem damage.

## Consequential Decisions per Role

| Role | Consequential Decision | What Happens If Ignored |
|---|---|---|
| **Pilot** | Choose safe wide vector vs. fast shear-band vector, and match derelict spin for soft dock vs. hard clamp. | Hard clamp damages Airlock seal and cuts evacuation margin during crisis. |
| **Engineer** | Allocate 10 MW (6 MW during crisis) across Propulsion, Life Support, Sensors/Airlock, and Cargo Clamp; choose emergency repair vs. load-shedding. | Overdrawing reactor stalls Life Support or Propulsion until manually shed and reset. |
| **Field Explorer** | Route through pressurized corridor (requires power shunt) vs. depressurized breach shortcut (faster, drains suit O2); trigger manual bulkhead release. | Unscanned bulkhead vents oxygen from the docking collar (`derelict-airlock`) during haul-out. |
| **Quartermaster / Cargo** | Prioritize salvage order (`black-box`, `cryo-alpha`, `nav-core`), operate cargo clamp, and decide whether to jettison heavy cargo if thrust-to-mass ratio drops during crisis. | Unclamped cargo blocks Airlock corridor or slows escape thrust below debris window. |

## Single-Disconnect Completion Routes

Every station on *Concord-01* is physically reachable by any crew member; roles are starting responsibilities, not hard permission locks:

- **Pilot disconnects:** Auto-station-keeping holds current vector at 50% efficiency; Engineer or Quartermaster can walk to the Bridge helm to complete spin-match and return burn (takes +20–30s travel, trading off optional secondary salvage).
- **Engineer disconnects:** Reactor breakers remain at last valid allocation; Bridge helm shows simplified brownout alert and any crew member can pull the Reactor Bay emergency breaker and apply a standard sealant patch (slower than specialist calibration, caps output at 8 MW instead of 10 MW, still enough to return with Flight Recorder + 1 core).
- **Field Explorer disconnects:** Suit/cargo drops safely in the current room (`drop_on_disconnect` invariant); Quartermaster or Pilot can enter the derelict via Airlock using the spare EVA tether to recover the Flight Recorder and abort optional Stern Vault cores.
- **Quartermaster / Cargo disconnects:** Any carried salvage item drops cleanly in-room with zero duplication; Field Explorer can haul the lightweight Flight Recorder solo and leave the 45 kg Cryo-Capacitor behind for a valid partial-salvage completion.
