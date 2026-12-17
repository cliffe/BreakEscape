# m04 friction trim (16 Dec)

From the W rerun 3 walkthrough (DELTA_LIVE_W.md): 26 unread HaX texts by the end, a 14-screen briefing, a stale "Gate first" toast, and the ending overlay listing the HaX call-in during that call.

Branch feat/m04-office-delta, on top of d69dd96d67. Ink snapshot before any edit: tmp/handover/missions/m04_office_delta/friction_trim/ in the MAIN tree (m04_opening_briefing.ink, m04_phone_agent0x99.ink). Prove tag changes with `node scripts/ink_runtime_check/tagdiff.mjs --old <snapshot> <new>`.

## HANDOVER (agent 1 stopped at the context limit; nothing edited yet except this file)

Status: research done, plan below is settled; no ink or scenario edit made. Next agent: do the edits, run the gates, fill in the before/after sections, commit.

Facts checked:
- Briefing globals: `#set_global:blackout_named:true` (critical_mass_explanation) and `#set_global:promised_voltage_alive:true` (combat_warning). blackout_named is also set by Voltage's ink, the debrief and two pickups (erb 2200, 3159), and read by credits (erb 247/248/276). promised_voltage_alive is read by m04_closing_debrief.ink 301/309 and can also be set from the HaX phone hub (phone ink 978). VARs combat_ready, knows_*, asked_* are local to the briefing and read nowhere else.
- test/js/m04-brief-text.test.mjs pins briefing text: NEW_LINES (3 lines incl. "Someone inside has already let them in...", "Voltage has his hand on the trigger...", "Grid control will release the load once Nightshade has his reading and the site is secure."), a GONE list, first-screen choice "I'm ready. Go.", and on THROUGH path: "Good luck.", "Stay alert. They're expecting somebody.", "Relay walks Hall 2.", "Attacks across the region". Update this test with the new structure (keep the GONE list).
- Routes: no m04 route json names opening_briefing (grep scripts/ink_runtime_check/m04_routes); routes do cover the HaX phone ink, so rerun tools/run-ink-routes.sh after any phone-ink change.
- timedMessages support `skipIfGlobal` (one name, checked at delivery: npc-manager.js 451, 3298).
- Ending overlay: ending-check.js openOptionalObjectives skips any task with `"endingCheck": false`. The call-in is task call_in_after_sweep (erb ~521, optional, completes only when both lore items are found, phone ink 608).

### Task 1 plan: briefing to at most 5 screens
- start: keep Narrator, Netherton, both Nightshade lines, "HaX. Go." Then HaX lines verbatim: 39, 60, 62, 64, 105 ("Critical Mass have bypassed..."), 143 ("Their traffic puts it at eight..."). No choice here; fall into the hub.
- briefing_hub, three once-only topics + exit:
  - [What happens if it fires?] -> line 107 -> hub.
  - [Who's running it on site?] -> 126 (keeps #set_global:blackout_named), 128, 147, 162, 164 -> hub.
  - [Is this the attack the Zero Day directive warned about?] -> 223, 225, the m03 carry-over block (keep verbatim), 241, 243, 245 -> hub.
  - + [I've got what I need. What are my orders?] -> orders.
- orders (everyone hears): 193; new "Find Robert Vance. He runs the site, and he doesn't know about ENTROPY. Read him before you tell him anything."; new "Then get Nightshade his reading in Hall 1."; 270 (VM tie-in, jump server, drop-site terminal); 272; 274; 248 ("Voltage has his hand on the trigger..."). Stance choice (mandatory, sets state the debrief reads):
  - * [Stop the trigger, and bring Voltage in alive if I can.] #set_global:promised_voltage_alive:true, HaX "That's the order."
  - * [The trigger first. Whatever it takes.] HaX: "Lives first. Intelligence second." (from 310)
- departure: 276 (kit); new merged "No backup. Brief the local police and we brief ENTROPY. I'm on the phone the whole way. Call me."; 319; 321; 323; #exit_conversation.
- Dropped: entropy_ideology, vance_briefing_advice (folded into the new Vance line), backup_explanation, priority_clarification, the 130/160/166 lines, mission_objectives 268 (replaced). Screens: hub up to 4 visits + stance = 5 max, 2 min (was 14).
- Expected tagdiff: #set_global:blackout_named moves knot (same knot name if you keep critical_mass_explanation), promised_voltage_alive moves from combat_warning to the orders knot; knots removed; #exit_conversation unchanged.

### Task 2 plan: HaX texts (all in agent_0x99 eventMappings, erb 894-1598)
Never delete or reorder a mapping (server keys by index). To drop a text, delete only its `sendTimedMessage` and keep the mapping and its setGlobal. Then run `ruby tools/check_mapping_index_drift.rb main`.
- KEEP: timed Gate first (+skipIfGlobal, task 3); Hall 1 Level 2 (926); crew hint (971/978, merge in the klaxon: "...Only Vance can sound the evacuation, from the ops-desk klaxon. The call points run through their BMS panel, and they'd see it."); call missed/declined (951/957); plant door without kit (1027); kit (1040/1046); hydrogen alarm x4; crew_warned x3; attack_prevented (1139); scan flag ProFTPD (1224); CyberChef (1231); first fight (1358); Voltage hostile (1316); ESD x3 (1491/1498/1505); all_flags_in dial (1442, raise delay to 12000 so it lands after the lights text); work order (1524); Voltage print (1545); endgame KO (1570); vance_lied (1575); crew lost x2, Dee; plant door warnings (1586-1588); office staff (1592); Vance hit (1593); night crew (1598); Static left (909).
- DROP the text, keep the mapping: RFID guide offers (921, 991); plant reader biometric (999, 1006: T10 covers it at the door); relay card cloned (1057); Vance print lifted (1162); security office lockpicking offer (1168); privesc override (1216); map_the_attack "route proven" twins without a step (1449, 1474) and the dial-read one (1455); Nightshade clock (1465, folded into the lights texts); klaxon follow-up (1584, merged above).
- MERGE: workshop 1174 + 1181 into one text at 3000 ("You're in the workshop. That terminal's on the OT network: scan the BMS jump server. Four flags: status page, FTP drop, root override, their way back in. Their OptiGrid case at the end of the bench is worth opening. Guides on request."), drop 1181's text. FTP 1188 + 1197 into one ("That backdoor shell is already root: pull the charge-ceiling override from /root too. And the job card names the high port their Erlang/OTP SSH daemon listens on. Guide on request."), skipIfGlobal flag_erlang_rce_submitted; drop 1197's text. Lights texts 1576/1577/1585: append "He's in the plant room with the trigger, and Bank B won't last till eight: watch the clock on your screen." (keep the alerted/unalerted first halves).
- SKIPS: Voltage KO text 1392 add "skipIfGlobal": "esd_authorized" (the ESD text carries the step). Static hostile 1565: add setGlobal "plant_door_warned": true to 1586-1588 and change 1565's skipIfGlobal... it takes one name: keep operative_static_defeated? Then instead make 1565's condition add `&& globalVars.plant_door_warned !== true` (declare plant_door_warned in globalVariables). In the ERB fight loop (1352) leave it.
- Expected full default run: about 12 (two are VM flag pointers), down from 26.

### Task 3 plan
timedMessages entry (erb 894-900): add `"skipIfGlobal": "guard_admitted"`. Text restates the briefing's last line, kept as the phone record.

### Task 4 plan
Add `"endingCheck": false` to task call_in_after_sweep (erb ~521) with an ERB comment: the call-in is the ending itself, and extract_offer_text already names the unswept log and go-bag. No engine change.

### Gates still to run
compile-ink m04, validator (regenerate and commit dungeon graph if changed), dialoguelint, run-ink-routes.sh (0 failed), node --test test/js/m04*.test.mjs with TMPDIR=/tmp/claude-1000/s/024506476995/scratchpad, grep test/ and test/js for every edited text (e.g. "Gate first", "Card's yours", "Nightshade's run the numbers", "Lights are gone", "You're in the workshop", "backdoor shell is already root"), check_mapping_index_drift main.

## 1. Briefing

Done (8176283b31). Briefing went from 14 choice screens to at most 5 (2 minimum): a three-topic once-only hub (threat, site, Zero Day directive), shared orders, and a required stance choice that sets `promised_voltage_alive`. Prose 97 to 46 lines. Dropped VARs `combat_ready`, `knows_full_threat`, `knows_entropy_cell`, `asked_timeline`, `asked_cover` (nothing else read them). Tagdiff: `blackout_named` moved to `site_explanation`, `promised_voltage_alive` moved to `orders`, speaker tags moved with their knots, `#exit_conversation` unchanged. New spoken lines are listed in DELTA_SPOKEN_LINES.md.

## 2. HaX texts

Done (93e03da314, 4c4c11b351). 14 texts dropped (message only; every mapping and setGlobal kept, so no index moved; drift check 0 failures), 3 merged, lights texts extended, plus skips: Voltage KO text skipped once ESD is authorised, all-flags text delayed 2500 to 12000 ms, Static hostile text skipped after the plant-door warning (new global `plant_door_warned`, set by the three plant-door `door_unlocked` mappings). Measured count in a live run not taken (no browser runs).

## 3. Stale "Gate first" toast

Done. `"skipIfGlobal": "guard_admitted"` added to the "Gate first" timedMessage.

## 4. Ending overlay lists the call-in

Done. `"endingCheck": false` added to task `call_in_after_sweep`.

## Deviations from the plan

1. Knot `critical_mass_explanation` renamed `site_explanation` (it now covers the whole site topic).
2. Crew-hint, workshop, FTP/Erlang and the three lights texts were shortened to fit the 30-word dialoguelint cap (crew hint drops "till six" and the longer klaxon wording).
3. Routes r36 to r40: `maxRun` raised 9 to 11, because the cold open in `start` is now 11 lines with no choice.
4. Static hostile text keys on a new `plant_door_warned` global.

## Tests and gates

Routes r1, r20, r25, r36-r40 re-picked for the hub. `m04-brief-text`, `m04-documents`, `m04-side-npcs` tests updated. Gates: compile-ink 14/0 failed; validator 0 errors; dialoguelint 0 ERROR (2 pre-existing blank-reentry CHECKs); loopcheck clean; run-ink-routes 1185 routes, 0 failed; mapping drift 0 failures; `node --test test/js/m04*.test.mjs` 152/152; dungeon graph unchanged.
