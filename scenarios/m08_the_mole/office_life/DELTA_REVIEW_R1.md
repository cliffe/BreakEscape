# m08 office-life delta plan: review R1 (opus55)

Plan at 6531cfc0ef. Reviewer read-only; no compile, validator or server run.

## BLOCKER
1. Watch text condition (DELTA_PLAN 4.1) uses `||` and parentheses; safeEvaluateCondition (npc-manager.js:25-131) is &&-only (scenario.json.erb:1146 says so), so it never fires. Fix: two mappings, one per officer, `data.npcId === '<id>' && data.isHostile === true && data.restored !== true && globalVars.<other>_hostile !== true`, after the latch loop; or latch a `watch_text_sent` global. Mapping count 13 -> 14. The `||` in the credits condition is fine (credits use new Function, scenario-music-events.js:38-58).

## MAJOR
2. 6.2 says the analyst ink declares `VAR ops_watch_upset`; it does not (ink :6-7, header "No globals"). Globals sync only into declared VARs. Fix: builder adds `VAR ops_watch_upset = false` and updates the header.
3. R3(b) "while both still trip to the cooler" is impossible: needs skip hostile NPCs (npc-needs.js:1143, :1397, :5151, :5193); Agnieszka's trip follows Julian's npc_use_started (scenario :1888); on her own thirst she needs ~6.4 min. Fix: assert no pool/exchange line; measure only the unhit officer with at least 7 min, or drop "both trip".
4. R3(a)/R4 not runnable: leashed Vector and analyst keep default chaseRange 400 (covers a 320 px room), aggro 160; analyst desk ~119 px from Vector's post; Agnieszka 48 px from Julian (chaseRange 96). Fix: chaseRange 96 for Vector and the analyst in 2.2; R3(a) approach Agnieszka from the side away from Julian; R4(b) wait outside Vector's aggro radius and state block/heal policy (`__test.combat.block(true)`).

## MINOR
5. R1(a) "within 3 px": home return stops within 12 px (npc-behavior.js:4016). Use 12 px.
6. Credits "Struck at the duty desk" may be wrong (hit at the cooler). Use "THE NIGHT WATCH: Struck on duty, and left standing."
7. STORY_FACTS.md:300 (ops_watch_upset causes) and :196 need the 4.2 causes; add to the docs slice.
8. Combat golden: spell out `node tools/combat-stats-dump.mjs --write`; diff shows only the eight leash flips (plus chaseRange 96 for Vector and the analyst if 4 is taken).
9. R4 should state that a Restart reset clears vector_hostile/analyst_hostile while ops_watch_upset stays true (as built), so testers do not log it.

## Checked and sound
Append-after-:1328 index safety; the ERB latch loop; hostile-text loop untouched; upset knot shape (guard re-checked on reopen); ex_the_suite gate matches confrontation visibility; KO drops in own room under leash; confrontation unleashed; no change to room tone, maps, debrief.

Counts: B=1 M=3 m=5
