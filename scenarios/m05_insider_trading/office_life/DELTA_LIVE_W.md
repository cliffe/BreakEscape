# m05 office life delta, Run W (Sonnet walkthrough driver)

Game 24623 (unseeded fresh game). Keyless server on port 3872. Static validator: 0 errors, 58 warnings.

STOPPED at step 9 (server room). The auto-mode classifier denied an eval that read the notes to find the server-room password ("Unauthorized Access"). I stopped that line of work and did not try another way. Steps 9 to 16 were not played. No credits were reached, so there is no `#bv-cr-label` or staff line.

## Step table

| # | Step | Expected | Seen | Result | Evidence |
|---|------|----------|------|--------|----------|
| 1 | Briefing, Patricia | Visitor badge, one clear next step | About 9 choice screens before "I'm ready. Send me in."; Patricia says start with Owen, bring a name with proof | PASS (drag noted) | events.log: receive_mission_briefing, meet_handler, obtain_security_badge |
| 2 | Owen, clone badge mid-sip | Clone offered while he sips | Thirst forced to 5 (R1c); job.phase using; RFID shows 100% at once ("No encryption"); `server_badge_obtained` true | PASS | events.log; shots/owen_sip.png |
| 3 | Owen notices | Reaction to the clone | "You read my badge": log it or tell him. I told him | PASS | converse transcript |
| 4 | Lisa | Meet, tin story | Elena and cancer story | PASS | talk_to_lisa |
| 5 | Halloran | Meet | Spare-badge and Zurich alibi | PASS | talk_to_dr_halloran |
| 6 | Real punch on staff | `qdc_staff_struck` false to true, no KO | Landed first time; Halloran hp 100 to 90, hostile; player hp 100 to 80; she stayed in research_lab; HaX "Leave QDC's staff alone" once | PASS | combat.hp; thread read |
| 7 | Server hallway door | Cloned badge opens it | RFID emulate worked, door_unlocked | PASS | door_rfid.png |
| 8 | Name the suspect | Patricia authorises | Hub: "I think I know who it is", David Torres, door-six-minutes reason; torres_suspected, patricia_authorised_office, name_a_suspect | PASS | events.log |
| 8b | Torres keycard, office | Owen gives spare card, office opens | obtain_torres_keycard, access to torres_office | PASS | events.log |
| 8c | Torres briefcase | Lockpick minigame | Pin tumbler, 4 pins; `lock` cmd gave lock-never-became-actionable; `pressKey` refused (minigame-active). Harness cannot drive it | NOT RUN (harness) | mg getState shows no controls |
| 9 | Server room, password, flags | Enter with flags | BLOCKED by classifier denial | NOT RUN | see above |
| 10 to 16 | Bernadette's evening, VM flags, data centre, fate, HaX "Bring me in", warned ending, credits | n/a | Not reached | NOT RUN | |

## Task order observed

1 receive_mission_briefing, 2 meet_handler, 3 obtain_security_badge, 4 talk_to_owen, 5 find_door_log (opt), 6 find_server_password, 7 talk_to_lisa (opt), 8 talk_to_dr_halloran (opt), 9 obtain_server_badge, 10 name_a_suspect, 11 obtain_torres_keycard. Open when I stopped: access_server_room, access_bludit_vm, submit_flag1 to 4, access_data_center, find_upload_schedule, establish_motive, find_journal, find_medical_bills, find_vetting_file (opt).

## Play notes and friction, ranked

1. Task state: `obtain_server_badge` stayed open after the clone was saved and only completed on first entry to server_hallway (after find_server_password). It lingers as a stale task in the HUD.
2. Briefing length: about 9 choice screens of HaX hub before "I'm ready". Mission Brief notes popup appears before the tutorial prompt; the tutorial prompt blocks until dismissed.
3. `find_entropy_pamphlet (opt)` stayed open after reading the TalentStack leaflet (`found_pamphlet` true, notes item picked up).
4. Spoiler on an opt-in question: asking Owen "anyone... glasses, grey jumper" has him name David Torres outright. It is opt-in, but it shortcuts the deduction.
5. Naming the suspect needs three hub picks (I think I know, Torres, the reason). Clear, but moveToNear/converse on patricia_morgan from the hallway walked the player into patricia_office.
6. Torres's briefcase lockpick could not be driven by the harness. Not a game finding.
7. Clone minigame at 100% instantly ("No encryption") removes the Darkside step. The sip window itself works.
8. Known items (first punch miss, tapping hostile NPCs, Lisa hostile, Patricia 10 punches, long debrief, call-in warning): not reached or did not hurt play, except the punch, which landed first time.

What the player learns so far: badge cloning with a physical window, a coworker's routine as an opening, staff react to violence (HaX warning), naming a suspect needs door-log evidence.

Evening setting, Bernadette, data centre, fate, ending: not assessed.
