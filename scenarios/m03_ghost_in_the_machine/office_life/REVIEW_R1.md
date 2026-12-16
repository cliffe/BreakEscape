# m03 office-life delta plan: review R1 (opus55, 16 Dec)

Reviewed: PLAN.md at 0067cebfc6. Read-only review. Counts: **B0 / M3 / m4**.

Verdict: the delta is sound and its engine claims hold. Fix Ffion's sip timing, add her hostile leash, and measure the mug placement before the build.

## Engine claims checked (all hold)
- **Thirst plus needsRooms keeps Ffion off the coffee station.** Thirst is met only by hallway_cooler, which her leash refuses (npc-needs.js:1505-1513, :1533-1535, filter :1953), and by the new ffion_mug. The coffee preset is caffeine only. Zainab and Yusuf are refused the private mug (:1535).
- **Object-form pools keep V6 at 0 and the TTS keys unchanged.** See scenario_bark_validator.rb:37, :175-181; tts_line_extractor.rb:145-156; validate_office_life.rb:346-359. Gates are read live (npc-needs.js:347-383).
- **Lock/key diff empty: plausible.** No lock, key, door or itemsHeld changes. Ffion is already a key source (validate_office_life.rb:231-234).
- **Room tone server room only: right.** There is no night variant, and server_room_ventilation is already loaded (sound-manager.js:122).
- **4.1, the upset after a hit: a real gap, and safe.** npc_attacked fires before npc_ko (player-combat.js:50-77). No plot path reads wh_staff_upset.

## Findings
1. **MAJOR, 2.1 and 10.3/10.4 (Ffion's thirst numbers).** Initial 70, urgentAt 30, decay 3 give a first sip about 13 minutes in, so players rarely see it. The check "two sips in 10 needs-minutes" can't be met. The needs-clock to real-time ratio is never measured (SKILL.md:133).
   - Fix: measure the ratio and pick numbers that give a first sip within 3-5 real minutes (for example 45/4/35), or append a once-only conversation_closed mapping that lowers thirst. Restate the check in measured real minutes.
2. **MAJOR, 10.4 step 4 (no hostile leash on Ffion).** Ffion's NPC block (scenario :765-859) has no behavior.hostile.leash. A hit makes her chase the player anywhere (npc-behavior.js:1255-1292), which misplaces the badge-on-floor HaX text (:1100-1104).
   - Fix: add `behavior.hostile: {leash: true}` with a chaseRange, as Zainab and Yusuf have (SKILL.md:115). Don't move the mapping indexes. Add a live check that she is knocked out in reception_lobby and her badge can be picked up there.
3. **MAJOR, 2.1 (mug placement not measured).** approachCell (npc-needs.js:5969-6033) uses sprite-edge geometry first (approachTarget :257-281). Guessed numbers drift her from her post; m02 measured gary_mug in a prototype.
   - Fix: prototype-measure the values and write them into the plan, and name the elevated or non-elevated branch. Use a sprite type that is not in DRINKABLE_CUPS (consumables.js:82-90) and is not on the reception Tiled map. Plan a fallback: drop the routine if no cell lands within HOME_EPS (12 px). The check becomes "within HOME_EPS, no npc_left_post, never in returning mode".
4. **MINOR, 4.1 (a hit short of a KO leaves no trace).** The m02 standard gives an attack short of a KO one HaX text and one credits line.
   - Fix: add a new global `receptionist_attacked` (false to true only) and a credits line `receptionist_attacked && !receptionist_ko`. Note it in the sync budget.
5. **MINOR, 10.5 (thin room-tone check).**
   - Fix: assert that reception by day plays no bed, that the coffee startSound still plays, and that the server bed plays in server_room but not main_hallway. Say why `meeting` isn't used.
6. **MINOR, 10.1 (mapping indexes).**
   - Fix: Ffion's seven eventMappings keep their indexes, the new HaX mapping goes last, and check_mapping_index_drift.rb main is a pass condition.
7. **MINOR, 2.1 (no offWhen on ffion_mug).**
   - Fix: add `offWhen: wh_staff_upset`, or state that the calm sipping is intended, and confirm that hidden NPCs aren't ticked.

## Reviewer assumptions (not measured)
- The needs clock runs at about real time (NEEDS_TICK_MS 250, npc-needs.js:25, :1315).
- A hit Ffion stays hostile until she is knocked out.
- No reception decor shares the mug sprite type.
