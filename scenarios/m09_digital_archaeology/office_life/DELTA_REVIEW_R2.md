# m09 office-life delta plan: review R2

Reviewer: Sonnet 5.5, 2026-12-17. Plan: `DELTA_PLAN.md` at `b2abfa0dd1`. Delta read: `git diff 90c0174f64 b2abfa0dd1`. Line numbers below are `DELTA_PLAN.md` unless stated.

**Counts: Blocker 0, Major 0, minor 2.**

## R1 findings: all fixed

- **M1 (Restart).** Confirmed against code.
  - `resetHostilesForRespawn` (`public/break_escape/js/systems/npc-hostile.js:268-300`) visits every NPC with `isHostile && !isKO`, and emits `NPC_HOSTILE_CHANGED { npcId, isHostile: false, reset: true }` when the NPC ends calm (`:293-295`). `combat-events.js:4` maps that constant to `npc_hostile_state_changed`. Noor and Old Coyote have no `startHostile` or `keepHostileOnRespawn`, so both always emit. A KO'd NPC is skipped, as the plan says.
  - The reset-row conditions match the shape used by m06 (`scenario.json.erb:1662`), m03 and m04.
  - Setter rows have no `onceOnly` and `cooldown: 0` (`:97-100`). `npc_attacked` fires only on the calm-to-hostile punch (`player-combat.js:61-73`), so a first hit after a Restart fires it again. Matches the plan's wording.
  - Credits order checked against the scenario: Noor `:727` KO, `:728` told, `:729` warned, `:730` default; Coyote `:733` KO, `:734` told, `:735` default. "Between `:729`/`:730`" and "between `:734`/`:735`" are right, giving KO, told, warned, struck, default. First match wins (`closing-sequence.js:70-75`).
  - HaX starts in `loading_dock` (`startRoom`), so its mappings are registered when the reset event fires.
- **M2 (wipe-race test).** The rewrite is by content and names every assertion that breaks (`m09-s4-wipe-race.test.mjs:51`, `:57`, `:64`, `:65`). No other m09 test slices or indexes HaX rows from the end (grep of `test/js/m09-*`). The new rows do not match that test's `signposts` filter (15000 ms, "uplink") or its `game_loaded` filter. See m2 below for one gap.
- **R1 minors.** m1 corrected. m2 (home leash after `patrolOverride`) matches `npc-behavior.js:4284-4300`. m3 is a live check in run B(e); the `skipIfGlobal` field exists at `scenario.json.erb:1537`. m4 is in run E. m5 is in the credits order.

## New calls 6 to 10

All five hold. 6 and 7 are the reviewed m07 pattern and verified above. 8 ("shift") is right for both Coyote states. 9 and 10 are sound with the notes below.

## minor

### m1. "One text per mission" is false after a Restart
- Where: `DELTA_PLAN.md:114` and `:116`; live runs A(d), B(c), B(f) at `:175-176`.
- The two text rows are separate `onceOnly` rows. Sequence: hit Coyote (his row fires, consumed), Restart (`old_coyote_struck` cleared), hit Noor. Her row is unconsumed and its condition `!globalVars.old_coyote_struck` now passes, so the identical text arrives a second time. Same the other way round. Harmless (one repeated friendly line, only after a Restart) but the plan states the opposite and no run checks it.
- Fix: either accept it and reword `:114`/`:116` ("one text per first hit of each person; the second person's can repeat it after a Restart"), or gate both rows on a shared latch. The cheaper route is the reword, plus one check in run B(c): hit Coyote, Restart, hit Noor, and record the count (expect 2).

### m2. Wipe-race rewrite: pin the offsets
- Where: `DELTA_PLAN.md:165`.
- "The S4 pair and the post-race reload texts sit directly before it" lumps rows that are not adjacent. The current tail is: pair (`p-7`, `p-6`), mid-race reload pointer (`p-5`), four post-race reload texts, live pointer (`p`), where `p` is the pointer's index. A builder who reads it loosely can pass the test while losing the order check.
- Fix: say the pair sits at `p-7` and `p-6`; the swap mutation is `[...maps.slice(0, p-7), tail[1], tail[0], ...maps.slice(p-5)]`; the retired-entry assertion is `indexOf(retired) < p-7`; and the six office rows are exactly `maps.slice(p+1)`.

## Checked and holding

- Six rows are the last six HaX entries, after the 15 s pointer; nothing is inserted earlier.
- Sync budget: two booleans, one-key deltas, no `player_state` growth. V8 exclusions cover both events.
- Aims: no answers given away; the text names nobody and holds at any point in the night; VM flags untouched; no new dead end (Noor's card route A and route B are unchanged); leash only stops chases at doors in the stacks, so the race cannot get harder.
