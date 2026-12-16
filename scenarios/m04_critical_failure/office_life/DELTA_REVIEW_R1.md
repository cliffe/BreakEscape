# DELTA plan review R1 (opus55, on e6c21cdbb6)

R1: 0 B / 3 M / 7 m

Confirmed without change: koImmune (no damage, no hostility, no npc_attacked; npc_shrugged_off once per swing for visible NPCs, player-combat.js:764-787, :828-833; npc-hostile.js:584-587; walkOut/setVisible ignore it; validator warns only with globalVarOnKO/taskOnKO/behavior.hostile, validate_scenario.rb:4913-4925). npc_attacked before damage (player-combat.js:64-76), calm-to-hostile only. Leash (npc-chase-leash.js:6-13). needsHome string form (npc-needs.js:4604-4610). Object-form pools (:350-382). roomTone startSound (npc-office-visuals.js:335-341; kettle_boil office-presets.json:6). V8 excludes npc_attacked/npc_shrugged_off (validate_office_life.rb:65). Kettle comment lines exist. Room maps unchanged; Vance mug safe for plot (private/owner, only thirst source, fits "I can't leave the desk", phone_robert_vance.ink:163); offWhen aes_staff_off right. Pool gates near redundant but harmless and meet V12.

1. MAJOR: any behavior.hostile block sets bystander=false (hostile-config.js:52, :151): Vance would get poise 25, guard 0.5, guardBreakAt 30, scaled damage, game-over Story offer. The Vance KO route is a live story route (robert_vance_ko, keycard drop, credits, KO closer, playthrough e9de2be1a1). Fix: state it and test a real-punch KO, or reconsider the leash.
2. MAJOR: 4.1 HaX text names the pair and says what they know; HaX only knows the rota figure (STORY_FACTS s4) and first speaks of them at the debrief (closing_debrief.ink:221). Fix: "Those two aren't on tonight's rota and they aren't ENTROPY. Leave them be." Also 4.2 "site manager" should be "facility manager".
3. MAJOR: Run D can't run: credits fire only on conversation_closed:agent_0x99_debrief (sc:213), needing the full mission; window.endingCheck.openOptional is openOptionalObjectives (ending-check.js:102, :1018) and never reaches credits. Fix: node test evaluating condition strings against tables of globals; one live credits check by adding a hit in Run W.
4. minor: halls already set ambientSound server_room_ventilation (sc:2298, :2572); own loop wins (ambient-choice.js:31-32), so hall mappings are inert; hall loops bleed at step 3 (0.125 open, 0.01 shut). Fix: map control and plant only; reword T2; "beds don't bleed" holds for profile beds only.
5. minor: name the append point: HaX's last entry is :1578 (third door_unlocked plant-room warning).
6. minor: combat-stats-dump.mjs has no koImmune field (:116); expected golden diff is Vance only.
7. minor: SKILL.md has no "at-post needs" section; protection 3 is the beat gate (:112, :134); :246 bars holding NPCs from needs keys. Cite as a deliberate exception to :246 on the gary_mug/ffion_mug precedent, as m03 PLAN.md:124.
8. minor: STORY_FACTS rule 1: section 8 rows and section 6 credits rows go in slice A's commit.
9. minor: 10.1 grep must name Rails goldens for credits text; check test/js/m04-crew-records.test.mjs, m04-side-npcs.test.mjs, m04-vance-call.test.mjs. A2.2 should name vance_card_cloned.
10. minor (story stream): Gareth Price voice Schedar is also the security guard's voice (sc:2769). Note in DELTA_HANDOVER.

## Outcomes

| # | Outcome |
|---|---|
| 1 | Leash dropped (2.2 rewritten): default `chaseAcrossRooms: false` already keeps a hit Vance in the ops office; no fighter change. C2 checks it live. |
| 2 | 4.1 and 4.2 texts reworded as suggested. |
| 3 | Run D replaced by a node test (10.1) plus a hit in Run W's game for one live credits check; openOptional removed. |
| 4 | Room tone maps control and plant only; T2 reworded; bleed note corrected. |
| 5 | Append point named (after :1578). |
| 6 | Golden expectation: no golden change now that the leash is dropped. |
| 7 | Citation fixed. |
| 8 | STORY_FACTS s6/s8 rows moved to slice A. |
| 9 | Test greps named; A2.2 names vance_card_cloned. |
| 10 | Noted in DELTA_HANDOVER for the story stream. |
