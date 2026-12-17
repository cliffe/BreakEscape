# m09 office-life delta plan: review R1

Reviewer: opus55, 2026-12-17. Plan: `DELTA_PLAN.md` at `51b87c7bbc`. Scenario line numbers are `scenario.json.erb` at that commit.

**Counts: Blocker 0, Major 2, minor 5.**

## Major

### M1. Restart calms Noor and Old Coyote but leaves `*_struck` true, so the credits can lie
- Where: `DELTA_PLAN.md:95-96` (setter rows `onceOnly`), `:110-113` (clause order and the claim "`noor_told` / `old_coyote_told` cannot follow a hit").
- What is wrong: the claim holds only until a Restart. `resetHostilesForRespawn` (`public/break_escape/js/systems/npc-hostile.js:257-300`) turns every hostile, non-KO NPC calm again and emits `npc_hostile_state_changed { isHostile: false, reset: true }`. m09 has no mapping on that event (scenario_grep: none). In m09 a Restart is common: STORY_FACTS 7b says a knock-out during the wipe race respawns the player in the loading dock. After it, Noor and Old Coyote can be talked to again, so `noor_told` or `old_coyote_told` can follow a hit. With the struck clause placed before the told clause, a told Noor's credit reads "Hit at her own desk. Went home anyway." although she is a witness in Great Falls (the told clause at `:728`, and HaX's `noor_told` text at `:459`), and a told Old Coyote's reads "Hit on his round. Finished it anyway." although he sat out the night in his truck (`:734`). A second hit after the Restart sets nothing new either (`onceOnly`).
- Fix: follow the reviewed m07 pattern (`feat/m07-office-delta` DELTA_PLAN 4.1, `elena_struck`):
  - the two setter rows lose `onceOnly` and get `"cooldown": 0`;
  - two more rows, appended last: `npc_hostile_state_changed` with `data.npcId === 'noor_haddad' && data.isHostile === false && data.reset === true` sets `noor_struck: false`, and the same for `old_coyote`;
  - the two text rows keep `onceOnly`, so there is still one text per mission;
  - also move each struck clause below the told clause, or add `&& !globalVars.noor_told` / `&& !globalVars.old_coyote_told` to it, so a told NPC's line wins whatever the order of events.
  - Add a Restart case to the 10.1 unit test (clause choice for struck+told) and to live run A or B: hit, get knocked out, Restart, check the global is false and the NPC talks.
  - Update the sync-budget note (7): each global becomes a one-key delta per change, true or false, with no growth.

### M2. Appending four HaX rows breaks `m09-s4-wipe-race.test.mjs`, which the plan does not name
- Where: `DELTA_PLAN.md:146` (test grep list) and `:144` (index pass condition); `test/js/m09-s4-wipe-race.test.mjs:47-65`.
- What is wrong: the test slices HaX's last 8 rows (`maps.slice(-8, -6)`) to find the S4-10 pair and asserts that the live 15 s uplink pointer is `maps.length - 1`. With four rows after it (six with M1) both assertions fail. The plan's list names the S0 wiring, debrief echoes and e0 probe tests (none of which counts HaX rows) and leaves out the one that does. "Grep and run each hit" would find it, but only as a RED, after the builder has committed.
- Fix: name the test in 10.1. Rewrite its tail check so it still guards the index rule: find the 15 s pointer by content, assert the S4 tail sits directly before it, and assert that the only rows after it are the office-delta rows, matched by `eventPattern` (`npc_attacked:noor_haddad`, ..., the reset rows). Keep the mutation check. Run it before the hash.

## minor

### m1. Handover assumption on `npc_attacked` is wrong (harmless)
`DELTA_HANDOVER.md:28` says `npc_attacked:<id>` fires on each punch. It fires only on the punch that turns a calm NPC hostile (`player-combat.js:61-73`). The design still works, because the mappings want the first hit. After M1's Restart reset the NPC is calm again, so the next hit fires it again, which is what the m07 pattern needs. Correct the handover and the 4.1 wording.

### m2. Old Coyote's leash after his `patrolOverride` is a home leash, not a route leash
`DELTA_PLAN.md:67` says the engine leashes him to his route (`npc-behavior.js:1340`). That holds only for his normal round. On the m01_maya_ko branch after flag 1 (`scenario.json.erb:1548-1559`), `goToAndStay` replaces his waypoints with the override tile (`npc-behavior.js:4191-4205`), and on arrival it sets `patrol.enabled = false` and `homePosition` to the tile (`:4284`, `:4299`). A struck Coyote then leashes as a stationary NPC and walks back to (3.5, 4.2), beside the reading-room door, which is where the plot wants him. The behaviour is right, but the plan should say so, and live run B should add the override case (Haiku: seed the m01_maya_ko branch, hit him at the door tile, leave, check he returns there). In that state his credit "Hit on his round." is slightly off (he was standing at a door). Either accept that or use "Hit on his shift."

### m3. Check that a struck Old Coyote does not open his sight challenge after the leash returns him
m07's delta flagged the same risk for Hollis (its R3(a)). `npc-sight-challenge.js` has no hostile check, and `_heldMappingStillValid` (`npc-manager.js:1529`) blocks only an NPC that became hostile after the mapping was queued. A still-hostile Coyote whose chase has ended could fire `player_spotted:old_coyote` (`:1541`, `cooldown: 0`) and open `challenge` mid-feud. LOS range 150 is inside the aggro distance of 160 (`hostile-config.js:61`), so the chase should come first, which makes this unlikely. Add it as a check to run B: after the leash return, re-enter the stacks with him in sight, and expect no `challenge` knot (only the chase). If it opens, add `old_coyote_struck` to `challengeOnSight.skipIfGlobal` (`:1537`), which also clears with M1's reset.

### m4. The leash eases the wipe race, and the plan can say so
`chaseRange` 400 px from the nearest waypoint (waypoints run x 5 to 17 tiles) covers the whole open stacks, so in practice Old Coyote's leash only stops him at the doors. Compared with the base, where an unleashed struck Coyote follows into the server closet, the race cannot get harder. A race knock-out also Restarts him calm. Put both facts in run E's observation so a Sonnet does not count a chase inside the stacks as a regression.

### m5. The struck clause overrides the m05 carry-over payoff for Noor
`DELTA_PLAN.md:113` accepts that "Warned in October. Held the last box back." (`:729`) loses to the struck clause. That clause pays off a choice made a mission earlier. A punch at the front desk is a smaller fact, and on the warned branch Noor hands over her card, so a hit there is unprovoked. Put the struck clause after the warned clause (and, per M1, after the told clause), directly above the default. Both still say she went home.

## Checked and holding
- Leash engine path: `npc-behavior.js:1255-1302` (a patroller that gives up returns to `patrol`; a stationary NPC walks home), `npc-chase-leash.js` (room exit or range ends the chase), `hostile-config.js:77-81`. The default `chaseRange` is 400 (`combat-config.js:99`).
- `combat_stats_golden.json`: all three entries exist with `"leash": false`, and the field is resolved per NPC, so the expected diff is false to true on `noor_haddad`, `old_coyote` and `sorensen` only. Regenerate with `tools/combat-stats-dump.mjs --write` (the file's note). Any other scenario in the diff means main's golden was stale: restore it.
- Credits: the first clause that holds wins (`music/closing-sequence.js:70-75`, not `systems/`). The plan's path is wrong, but the behaviour is as described.
- Two-text exclusivity: Noor and Old Coyote are in different rooms, so they cannot be hit on the same punch. Each text's condition is read when its own `global_variable_changed` fires, after that global's setter, so the second hit's text finds the first global true.
- `text_map` defaults to `onceOnly` (`:113-121`). The HaX tail ends at `:544-546`, before `rec_maps = []` at `:548`. Globals at `:2846-2847`. HaX is a phone NPC in the loading dock (`:979`).
- V8: `npc_attacked` and `npc_hostile_state_changed` are in `OFFICE_LIFE_EVENT_EXCLUSIONS` (`scripts/validate_office_life.rb:64-66`), so the corpus test's m09 count of 0 (`validator-office-life.test.mjs:460-472`) holds, with M1's rows too.
- Spoken lines: none is voiced. The text and the clauses give no code or solution and name nobody. Story NPCs stay at their posts (a leash only brings them home). VM flags are untouched. `player_state` gains nothing. The new rows go last.
- The five calls hold. No at-post mug: Noor stands by the trolleys (`:1364`, `:1369`). No `roomToneTypes`. Tran and Dillard stay story fighters: Tran's fight is the story's choice, and Dillard turns hostile on his own line (`:1564`). Sorensen gets a leash but no clause: her knock-out already has texts and a credit (`:289-297`, `:723`). The text is written, not voiced. Dropping gaps 1-4 and 6 is right: there are no pools, stations, needs NPCs or habits, and the one map change since the build is a stamp moved one tile.
