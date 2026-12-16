# m05 W walkthrough, leg 2 (Sonnet, partial)

Branch feat/m05-office-delta, head d4c5a858ab at start. Port 3872, keyless server. Games 24636 and 24642 (both mine). Output and shots: tmp/handover/missions/m05_office_delta/run_w2/ in the main tree.

Result: stopped at Patricia's "Name your suspect" conversation. The ending (confront, choice, warning, call_in_after_sweep, debrief, credits) was NOT RUN, so the warning text, `#bv-cr-label` and the staff credits line are unread.

## Seeds
Game 24636 (per brief): unlocked server_hallway, server_room, break_room, open_office_area, main_corridor, torres_office; globals server_badge_obtained, torres_suspected, patricia_authorised_office, flag1-4_submitted; tasks through submit_flag1-4. The confront_insider aim never unlocked because access_bludit_vm stayed open (the VM is not run here).

Game 24642: the same plus tasks access_server_room and access_bludit_vm, and globals case_motive and case_exfil. Judgement call, not in the brief. `--set` does not replay eventMappings, so I confirmed the aim unlock came through (identify_torres, confront_torres, make_critical_choice, hear_debrief all open after the data centre).

Torres briefcase lockpick and journal were not seeded (harness gap), so found_medical_bills and found_journal stayed false.

## Step table
| Step | Result | Evidence |
|---|---|---|
| access_server_room | PASS | game 24636 task toast; room_entered, torres_sighted, escalation_fired |
| access_bludit_vm | NOT RUN (VM) | seeded in 24642; unseeded it blocks confront_insider (see friction 1) |
| Bernadette's evening scene | INCONCLUSIVE | she only gave the bins line; Niamh and Bernadette forced to caffeine 5 used the espresso, but npcChatterVoice.log stayed empty over ~90 s, so no ex_late_again heard |
| Torres print: mug to lifted print | PASS | find, powder, dust, lift, compare (card 4), logged; "Lifted David Torres's print (Acceptable, 57%)" (69% Fair in 24636) |
| Key-vault reader / access_data_center | PASS (both games) | "Biometric Unlock Successful", task "Get past the key-vault reader" |
| find_upload_schedule | PASS | transfer_queue.log read, Add to Notepad, task "Find out when the final upload runs" ticked |
| identify_torres | NOT COMPLETE | Patricia accepts the name but rejects both reasons offered (see below) |
| confront_torres, make_critical_choice, ending warning, call_in_after_sweep, debrief, credits | NOT RUN | not reached |

## Friction, worst first
1. Seed trap: without access_bludit_vm complete, "Decide the Insider's Fate" (confront_insider) does not unlock even with the data centre done and case_motive and case_exfil set. A real player with the VM done is unaffected; worth a line in the recipe seed list.
2. Patricia's "Name your suspect" is a dead end on the seeded path. Torres, then "Money. He's hiding how much he owes": "That's why he might. It isn't proof that he did. Show me it leaving the building." Torres then "He's the cryptography lead": "So would seven other people." No option to present the upload log or manifest appeared, with found_transfer_log, found_manifest, found_vetting_file and torres_print_collected all true. Likely the proof option needs the briefcase or journal motive evidence (not seeded), but the dialogue never says what she wants beyond "show me it leaving". A player who has the log in their Notepad is told to produce something they already hold. Needs a check on a real-path run: does a briefcase-complete game offer the proof choice, and should the log or manifest alone be enough? Left as UNCONFIRMED.
3. Patricia's intro replays in full on a seeded start (visitor badge, "Start with Owen") even though the player is deep in the case. Seed artefact, but the HaX thread also still shows "Start with Patricia" first.
4. Fingerprint chain is about eight sub-steps and ends at a blurry 57-69% lift. Good learning (the Touch ID 2013 line is a strong beat) but long for one print. The hint (H after 8 s, ring on the print) carries it.
5. The door toast says "This reader needs a fingerprint. You haven't lifted any prints yet." and does not say where to get one. HaX texts the pointer later; the order relative to touching the door was not pinned down.
6. Briefing replay, Mission Brief popup and tutorial prompt on every seeded load: about 8 choice screens with repeated lines.
7. Drop-site terminal shows "No flags submitted yet" with no next-step text (seed artefact).
8. HUD current-task line followed the seed order, not the player's position.

## Villain and stakes
Torres appears in the corridor ("Evening.") and escalation_fired plus HaX's "upload's started early, before half eight" give a clock. The manifest (badge #4471, projected casualties 30-45) puts the stakes on the page. No Torres action beyond that reached, no Patricia fight or Lisa hostility met.

## Fun and learning
The print chain is the most hands-on stretch and teaches how lifts defeat biometrics. The data-centre reads are short and clear. Patricia's accusation scene is the weak link on this path: a gate with no visible way to pass it.

## Not seen or confirmed
Ending warning contents and whether it names open optionals: not run. openOptional() at the data centre listed 7 optionals (talk_to_lisa, talk_to_dr_halloran, find_door_log, find_vetting_file, find_entropy_pamphlet, find_journal, find_medical_bills); note find_vetting_file showed open though found_vetting_file was true.

## Processes
Server puma 683679, drivers 690845 (game 24636) and 887253 (game 24642), all stopped; sessions closed. Other playtest-session processes in ps are a peer's.
