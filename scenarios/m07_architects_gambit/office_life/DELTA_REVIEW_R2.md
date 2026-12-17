# m07 office-life delta plan: review R2

Plan: `office_life/DELTA_PLAN.md` at `bd0a234342`. Plan line numbers are that file's; `scenario.json.erb` and engine references are on the same branch.

**Counts: 0 Blocker, 0 Major, 4 minor.** The plan can go to build. Per the round rule this is the first clean round (no Blocker or Major), so no R3 is needed.

## R1 findings, checked against the code

| R1 | Result | Evidence |
|---|---|---|
| M1 pools play after the red screens | Closed | `architect_contact` is set 5 s after first ops-floor entry (`scenario.json.erb:1856-1860`) or, if the T-20 call comes first, with no delay (`:1957-1960`), so it is always true before any cooler trip that follows an entry. The floor goes red on that global (`:2111`, `:2134`). The two reworded lines (plan 178-180) fit a red floor. The other six pool lines and both exchanges were rechecked in plan 49 and fit. The `cascade_armed` gate stays. Plan 0 and 6.1 now say why a gate on `architect_contact` would be wrong. |
| M2 Elena as a 10-damage brawler | Closed | `cower` runs from the player (`npc-behavior.js:3484-3485`, `:3590-3630`) and `fight-styles.js:57-67` gives it a quick jab (250 ms wind-up) used only when the player is in reach. Damage 2 is far below the guard's 4. `fleeSpeed` is read at `npc-behavior.js:3594` and `hostile-config.js:60`. R4(d) now tests the hub crossing. See m1 below for two wrong reasons given for the numbers. |
| m1 Restart leaves `elena_struck` | Closed | Fourth mapping uses the same event, fields and `cooldown: 0` as the existing resets (`scenario.json.erb:1308-1315`; `combat-events.js` value `npc_hostile_state_changed`; `npc-hostile.js:259-294` emits `{ npcId, isHostile:false, reset:true }` for a hostile, non-KO NPC, which a struck Elena is). R4(e) and the node test cover it. |
| m2 "exactly one Elena line" | Closed | I walked all eight states against the new conditions (plan 146-150): untouched (263), met (264), struck (new line only), struck then KO (262 only), turned (260), turned then struck (new line only), turned then KO (262 only), fled (261 only). One line each. |
| m3 stale comments | Closed | Plan 57, 95 and slice B (245). |
| m4 Hollis cone | Closed | Plan 58 and R3(a) (232). |
| m5 `CONTRACT.md` | Closed | `CONTRACT.md` mentions only `elena_ko` (`:349`) of the seven names; plan 61 and step 6 add the rest. |
| m6 cooler sound | Closed | The cooler preset has no `startSound` or `outputSound` (`public/break_escape/js/data/office-presets.json:7`); only coffee, kettle and copier do. The m07 preset objects I could see are the cooler and a `pc` badge station. `systems/npc-office-visuals.js:339-355` gates those two sounds on `roomTone`. |

## The two new calls

- **Elena `fleeSpeed` 120: sound.** The default 180 (`hostile-config.js:60`) outruns the player's 150, so a struck Elena could never be cornered or knocked out. 120 matches m01 (`m01_first_contact/scenario.json.erb:1382`, `:1424`). The stated reason is wrong though (m1).
- **Credits "ELENA RODRIGUEZ: Struck at the rack": sound.** No tail, so it is true whether or not she had talked, and a turned-then-struck Elena gets one honest line. It does drop the "turned" fact in that one state; acceptable, the aim is one line.

## minor

### m1. `chaseSpeed: 60` is inert for a cowering NPC, and two reasons in 2.2 are wrong
Plan 87, 91, 97, 221, 233.

For `cower`, `updateHostileBehavior` returns through `updateCowerBehavior` (`npc-behavior.js:3484-3485`) before any chase code reads `chaseSpeed` (`:3499`, `:3562`); the only earlier use (`:3404`) feeds the `!style.flees` hold branch. So "chase 60 (the player walks at 150)" protects nothing; the protection is the flee plus damage 2. Also plan 87 says the default 180 flee speed "would leave the room at once": cower flight is bounded to the room (`:3597-3607`), so the real problem is that she could not be caught, not that she leaves. And R4(d) asks "whether she closes in": by design she never does. Fix: drop `chaseSpeed` from Elena's block (m01's cower NPCs carry none), correct the `fleeSpeed` reason to "so the player can corner and knock her out", and change the node-test tuple (221) and R4(d) to match. If the builder keeps 60 for the combat golden, say it is inert.

### m2. The reworded pool line says "still red"; its one remaining risk has no fallback
Plan 178-180, 231 (R2(b)).

Every route to a cooler trip after a first entry has contact set (above). The open case is a trip heard through a door before the player ever enters the ops floor, if the room is loaded and her needs run by then. The plan only says "report it". Name the fallback now so the builder does not stop: use lines that read true with or without red screens, for example `I'm not touching anything on this floor.` for the first line. Re-check against `architect_contact` false and true.

### m3. Two lines now echo each other, and the hub still ignores the red floor
Plan 180; `ink/m07_npc_adaeze_okafor.ink:43`, `:46`; `scenario.json.erb:2212`.

Adaeze's new `Finish this, then I'm out the door.` sits in the same eight-line cooler set as Gwen's `Plan's simple. Finish up, then out.`, and her hub opener already says `Last of the load figures, then I'm out of here like everybody else.` Three "finish, then leave" lines in a short scene read as one idea repeated, and `Two more minutes and I'm done` is already in `ex_going_now`. Also the hub opener and `Still here? I'm nearly done, I promise.` (`:43`) are the same class as R1 M1: a player talks to her after the Architect's call, most likely after the screens went red. Fix: change the new second pool line to something that does not repeat "finish then out" (for example `I'm saving what I can, then I'm gone.`), and give the `npc-dialog-review` pass on the four lines an explicit check of the hub opener and `:43` against a red floor. They need no change if the review finds them acceptable; if changed, they join the re-voice list (plan 190).

### m4. The setting row re-fires on every punch
Plan 127, 140-141.

With no `onceOnly` and `cooldown: 0`, every punch re-sets `elena_struck: true` and re-emits `global_variable_changed`, which is a pointless synced-global write per hit (plan 140 accepts the re-emit but not its cost; plan 198 says "one key each time"). Fix: add `"condition": "globalVars.elena_struck !== true"` to the setting row. `cooldown: 0` stays, and a Restart clears the global so the condition passes again. The node test and R4(e) already cover the sequence.

## Checked, no finding

- Reworded lines carry the plain meaning, no riddles, no codes or routes: "The screens are still red. I'm not touching them.", "Finish this, then I'm out the door.", "Hello. I'm the grid scheduler...", "her handover" (Halvorsen is she, `STORY_FACTS.md:98`), the Elena and operator HaX texts, the observation "a paper cup of water still full". Arrival is 03:24 (`STORY_FACTS.md:45`), so "Evening" was wrong and "Hello" is right.
- Voiceable in files: the pool lines are NPC JSON `chatter`, the others ink; the two HaX texts are written, not voiced.
- Story NPCs stay put: Hollis resumes his patrol, Park, Mercer and Elena walk back to their posts, no needs for any of them. Elena's KO drop and `taskOnKO` still apply (`scenario.json.erb:2375-2376`).
- VM flags stay required; the password second sources are untouched; the plan adds no route away from them. No `eventMappings` index moves; the four rows are appended last in the 4.1 order. The ending and credits flow is unchanged.
- Process note: I did not run the validator or tests (no full runs, per brief). The build review should.
