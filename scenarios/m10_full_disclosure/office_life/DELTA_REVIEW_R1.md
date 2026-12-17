# m10 office-life delta plan: review R1

Plan `office_life/DELTA_PLAN.md` at `ac9a21604c`. Line numbers are for `scenario.json.erb` at that commit unless another file is named.

**Counts: Blocker 0, Major 2, minor 5.**

## Majors

### M1. Struck setters are onceOnly with no Restart clearers (DELTA_PLAN.md:90-91, :96)

The two new setters (`npc_attacked:darren_price` / `:sofia_marchetti` setting `fp_darren_struck` / `fp_sofia_struck`) are `onceOnly` and nothing clears them. A hit Darren or Sofia fights back about every 2 s, so a player can be knocked out by them in the yard. Restart then calms them (`npc-hostile.js:269-300` emits `npc_hostile_state_changed { npcId, isHostile: false, reset: true }`), but `fp_*_struck` stays true. The credits then charge the player with a fight the game took back, and a second hit after the Restart cannot set the global again because the setter is spent. m06, m07, m08 and m09 all settled this the same way (m07 `elena_struck`, m09 `noor_struck`/`old_coyote_struck`); m10 should match.

Fix, all appended after the four plan rows (or in place of the two plan setters, since nothing is built yet), in this order:
- Setters: no `onceOnly`, `"cooldown": 0`, `"condition": "globalVars.fp_darren_struck !== true"` (Sofia the same with her global). The `!== true` stops every later hit from re-emitting `global_variable_changed`.
- Two clearers: `{ "eventPattern": "npc_hostile_state_changed", "condition": "data.npcId === 'darren_price' && data.isHostile === false && data.reset === true", "cooldown": 0, "setGlobal": { "fp_darren_struck": false } }` and the Sofia twin.
- The two text rows keep `onceOnly` and the `fp_struck_said` guard, so there is still one text per mission. `fp_staff_upset` stays true after a Restart, as built (m08 accepted the same); say so in the plan so testers do not log it.
- Knock-on edits: 4.1 no longer expects the "two onceOnly mappings on one event" warnings (10.1 warning count is then the base 77 exactly); section 7 says the struck globals go true and back to false, one key each time, no growth; the node test (10.1) asserts the setters have `cooldown: 0`, no `onceOnly`, the `!== true` condition, and that each clearer matches only its own `npcId` with `reset === true`; add a live check to L1: with `fp_darren_struck` true, get knocked out by Darren, Restart, confirm he is talkable (upset line), `fp_darren_struck` is false, a second hit sets it true again and HaX does not text twice.

### M2. An existing test pins HaX's last mapping by position (test/js/m10-ko-checkpoint.test.mjs:26-33)

`maps[maps.length - 1]` must be the `room_entered:power_room` / `ko_power_passed` row. Appending any row to HaX's list turns this test red, and the plan's grep list (10.1, DELTA_PLAN.md:188) does not include `ko_power_passed` or this file. The plan's own new test asserts the opposite ("the four HaX mappings are the last four"). m06 and m09 hit the same trap.

Fix: in slice A, rewrite that test to find the `ko_power_passed` row by content (`findIndex`), keep the onceOnly and single-occurrence asserts, and assert it sits before the office-delta rows (append order). Add `ko_power_passed` and `m10-ko-checkpoint.test.mjs` to the 10.1 grep list. The other HaX-order tests (`m10-blind-minors.test.mjs:35-47`, `m10-console-task-skipped.test.mjs:34-46`, `m10-hostile-choice-cues.test.mjs:74-80`) match by content or by "next after" and are unaffected; the plan should name them as checked.

## minors

### m1. `roomTone: true` turns on the kettle boil in the yard (DELTA_PLAN.md:77)

Checked against the engine: typing loops follow the room's profile `typing` flag (`office-room-tone.js:135-142`); the `server` profile has `typing: false` and unprofiled rooms have no profile, so the seated guards in `security_office` give no typing loop. No profile in use has spots. Profile beds never bleed into neighbours (`ambient-choice.js:35-44`, step 3 uses authored `ambientSound` only, and m10 authors none). But `npc-office-visuals.js:335-346` plays the object's `startSound` on `npc_use_started` under room tone, and `fp_kettle` takes the `kettle` preset with `startSound: "kettle_boil"` (`office-presets.json:6`; base validator info line 167 lists no own override). So the yard gains a kettle boil on each trip, and the ambient bed ducks while a chat is open. Both are probably welcome, but the plan says nothing else turns on. Fix: name the kettle boil and the duck in 3.1, and add "kettle boil heard once per yard trip, at the kettle" to L6.

### m2. "Byte-identical" credits copies (DELTA_PLAN.md:103)

The render check (`scenario.json.erb:1236-1240`) compares parsed JSON (`src[k] == credits_fragment[k]`), and the heredoc is indented two spaces deeper than `credits_sections.json` (`:980` against JSON `:93`). Byte identity is neither true now nor needed. Fix: say "the same parsed JSON" and have the node test compare parsed objects, all three keys (`safetynet`, `safetynet_join`, `in_memory`). The check also skips silently when the JSON file is not reachable from the working directory, so the node test is the real guard. First-match order is confirmed (`closing-sequence.js:72`), so KO before struck before upset before plain is right and the struck clause can never show with a KO.

### m3. The new ink VAR breaks the m10 contract rule as written (DELTA_PLAN.md:140)

`CONTRACT.md:300` says no ink file other than `m10_carryover_vars.ink` declares a scenario global. `m10_fp_support.ink` stands alone (no INCLUDE) and already declares the three `heard_ex_fp_*` globals (`:15-17`), so `VAR fp_staff_upset = false` follows existing practice and is needed for the sync. Fix: note the exception in the ink header comment and add one line to `CONTRACT.md` in slice E ("m10_fp_support.ink stands alone and declares the four office-life globals it reads").

### m4. The `darren_price` grep will flood with awareness-course hits (DELTA_PLAN.md:188)

`darren_price` is also a CA character id (`test/fixtures/combat_stats_golden.json` ca03 entries, several `test/js/ca*` tests). Fix: scope that grep to m10 (`m10_full_disclosure`, `m10_fp_support`) so a builder does not chase or "fix" CA tests.

### m5. Engine claims the handover lists as unverified: confirmed, record them (DELTA_HANDOVER.md:249-264)

So the build does not redo the work:
- onceOnly is counted only after the condition passes (`npc-manager.js:1951-1955`), so a text row skipped while HaX is jammed stays unspent; with `fp_struck_said` and the `!== true` setters (M1) nothing re-emits it into a second text.
- On every reopen person-chat syncs globals, then re-navigates to the knot of the saved choices (`person-chat-minigame.js:636-663`), so the guard at the top of `talk_darren` / `talk_sofia` runs on each talk, with restored state too. A first talk goes straight to `currentKnot` (`:630-631`). These NPCs have no separate `start` knot that sets the quiet flag, so the m06/m08 first-talk gap does not arise: the plan's shape (6.3) plays the upset line on a first-ever talk after a fight and once per later talk.
- `requiredGlobalsHold` is strict equality on every key (`npc-needs.js:401-408`); `release_fired` (`:4907`) and `fp_staff_upset` (`:4880`) are declared false, so both gates open at the start. `release_fired` is set only by the Seattle timer after flag 4 (`STORY_FACTS.md:419`), well after the breach, so leaving `ex_fp_kettle_on` and `ex_fp_radios` ungated on it is right.
Fix: add these three lines under "Assumptions not verified" as verified, with the citations.

## Checked, no finding

- HaX's list (`agent_0x99`, `:1703` onward) does end at `:2090` (`room_entered:power_room`, `ko_power_passed`), closing at `:2091`; the `fp_staff_upset` block at `:2059-2065` is in the same list. Appending after `:2090` is correct.
- All section 0.1 citations match: records `:2656-2715`, pools `:2676`, `:2710`, exchanges `:2678-2680`, breaks `:2684-2686`, `:2713`, globals `:4880-4882`, `officePresets` `:1349`, credits `:93`, `:258`, `:980`, `:1145`; room types `room_m10_power` (`:3612`) and `room_m10_hall` (`:3824`); `server_room_ventilation` and `kettle_boil` are preloaded (`sound-manager.js:122`, `:135`).
- Finale, ending warning, credits warning and VM flags: untouched. The delta changes credits text only, adds no style to the new clauses, and adds no task, lock or flag step. The ambient bed has its own channel and stops under `ambienceSuppressed`.
- Spoken lines: the re-voiced pool line and two upset lines are NPC JSON chatter or ink, so voiceable. They say the plain meaning, give no code or route, and are true for both causes of `fp_staff_upset` (the kettle is off under either). HaX's text is written, plain, and fires only for a hit on the two extras, never for a team knock-out. "Fuel's good for the night" and "all night" fit the 18:45 to 23:00 local evening in `STORY_FACTS.md:401`.
- Story NPCs keep their posts; the extras keep `leash: true, chaseRange: 32`.
- Sync: three booleans, delta-synced, no `player_state` growth (still true after M1).
