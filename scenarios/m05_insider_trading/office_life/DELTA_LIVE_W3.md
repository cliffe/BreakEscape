# m05 W walkthrough, leg 3 (Sonnet)

Worktree m05-office, branch feat/m05-office-delta, HEAD e06a4222e0. Keyless server on port 3880 (boot warning seen). Games 24663 (unseeded, fast lane) and 24664 (seeded, checks 2 to 5). Shots, drivers and session logs: tmp/handover/missions/m05_w3/ in the main tree. BE_SPRITE=female_office_worker_v2.

Result: all five checks PASS. One game ran from the opening to the credits.

## Checks

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Briefing fast lane | PASS | Game 24663, fresh, no seed. Two choice screens: Netherton ("Bought with what?" / "Then we find out who sold.") then the HaX hub (4 options, last "I'm ready. Send me in."). Before the hub HaX says "They're the keys to the 999 dispatch network. If the last of them gets out, thirty to forty-five people die in the first wave." then "Owen Gallagher in IT holds the spare cards, so he's your first lead. Find the insider, and bring me a name with proof." After "Send me in": 5 short HaX lines (time, four hours, phone, drop-site, "Patricia Morgan's expecting you. Go."), then the Mission Brief popup. About 12 non-choice lines before the hub. shots/briefing_end.png |
| 2 | obtain_server_badge ticks on clone save | PASS | Game 24664, player still in open_office_area (never entered server_hallway). Before: task open. After clicking Save in the RFID cloner: task gone from openTasks, aim investigate_employees shows obtain_server_badge=completed, server_badge_obtained true. The `card_cloned` global read null; the tick came from the clone save itself. shots/check2_after_clone.png |
| 3 | find_entropy_pamphlet ticks on read | PASS | TalentStack Leaflet (break_room, under the coffee machine) read by a real interact. Before: task open. After: found_pamphlet true, task not in openTasks, aim list shows find_entropy_pamphlet=completed. shots/check3_leaflet.png |
| 4a | Patricia gate, door log not reasoned | PASS | Seeded: found_manifest, found_door_log, flag3_submitted, found_torres_journal, found_medical_bills true; door_log_reasoned false, found_upload_schedule false (read back before the talk). Hub "I think I know who it is", David Torres, "Money. He's hiding how much he owes." gave: "That's why he might, but it isn't proof. A badge number isn't a name. Tie it to him or bring me the upload schedule." Exact text. shots/check4_money_refusal.png |
| 4b | Then name Torres with proof | PASS | Same menu, "His badge comes in the front door six minutes before her spare. Every night." Patricia: "...Every night. And Ruth's own badge never comes in after seven." / "That's a pattern. Put it with the staging manifest and it's proof. Now tell me why he'd do it." Then the money reason: "Money. And you've shown me how. That's both." identify_torres completed (open tasks list lost it, torres_identified true). shots/check4_named_with_proof.png |
| 5 | confront_insider unlocks, warned ending, credits | PASS | Aim confront_insider active after identify_torres (all earlier aims completed, endingCheck.openOptional listed 7 optionals before the confrontation). Torres in data_center auto-opened a person-chat on entry. Route: "Help us, and we'll help Elena" then "Go back to your desk..." then "Pull the drive" (final_choice=turn_double_agent). HaX phone: "I'm done here. Bring me in." gave three warning texts ("Once you're out, QDC's own people go through that vault before ours do. Whatever you haven't read could walk." / envelope under the keyboard / upload schedule on the desk) and a "Bring me in. / Not yet. I'm still looking." choice. After "On my way." the ending-check overlay ("BEFORE THE MISSION ENDS ... 6 optional objectives are still open ... Keep going / End the mission now"). "End the mission now" ran the debrief, then credits (`#bv-cr-label` read THE CASE, BORROWED BADGE, TURNED, Treatment paid, THE RECRUITER, QUANTUM DYNAMICS, QUANTUM DYNAMICS STAFF, SCORE 86 / 100). shots/ending_warning.png, ending_overlay.png, credits.png, credits_score.png |

## Not read

The text of the staff line under "QUANTUM DYNAMICS STAFF" went by between 8 s polls, so "Nobody on staff hurt" was not captured. No punch was thrown in this run (the earlier W legs proved the punch), so it was not the point here.

## Seeding

Game 24664: unlocked open_office_area, main_corridor, server_hallway, server_room, data_center, break_room, patricia_office, torres_office (no password was read or typed; rooms were unlocked by the flag). Globals as the fixer listed, without server_badge_obtained. Tasks completed by flag: talk_to_owen, find_server_password, name_a_suspect, obtain_torres_keycard, access_torres_office, establish_motive, access_server_room, access_bludit_vm, submit_flag1 to 4, access_data_center, find_upload_schedule. obtain_server_badge and find_entropy_pamphlet were played, not seeded. Patricia's brief meeting was played for real (meet_handler, obtain_security_badge).

Seed artefacts seen: find_door_log stayed open (global found_door_log true but the task needs the real find); HaX's phone menu offered "I've read his journal. He knew." and Torres quoted the journal and the bills although neither was read in play; the upload-schedule warning fired because found_upload_schedule the global is false while the task is complete.

## Friction, worst first

1. The debrief is about 40 text screens with 5 choices, all of which only add colour. It is the longest stretch of the mission and the player has already been told "You turned him" twice. The known "long debrief" item still stands. A "skip debrief" after the first two screens would cost nothing.
2. The ending warning comes twice in a row: three HaX texts on the phone, then the "Before the mission ends" overlay, with HaX's "Bring me in." / "On my way." sitting between. Both are clear and both let the player stay, but a player who said "Bring me in" twice and then clicked "End the mission now" has confirmed three times.
3. Patricia's reaction to the cloned badge ("Owen logged a cloned badge. Yours, I assume. Next time, ask me first.") is a good consequence, but it only appears as her opening line on the next visit; the player gets no cost beyond that.
4. The name-the-suspect gate is now legible: the refusal says what is missing (tie the badge to him, or the schedule) and the door-log reason clears it in one click. Picking the door-log reason first and money second is the natural order. Worst case the player picks money, hits the refusal, and has to back out through "What now?" and "I think I know who it is" again (three menu screens to retry).
5. Briefing: Mission Brief popup and tutorial prompt still stack after the fast lane on every load (two more dismissals). On a fresh real game this is the tutorial prompt, not a mission fault.
6. Owen's clone: RFID reads at 100% instantly ("No encryption"), so the Darkside step is gone and the clone is one click once he is at the desk. Easy. I only tried it while he was mid-sip (option 5 "Lean over his log screen" was offered then); whether it is offered when he is idle was not tested.
7. Torres opens the data-centre fight as a talk with no approach step: entering the room starts the person-chat at once. Brisk, but the player never gets to look at the room first.

## Fun and learning

Fun: the Patricia accusation scene is now a proper puzzle with a legible failure, the turn-him route gives a real choice (four options, one of them a fight) with visible cost (Elena's trial, the drive still in the port at 97%), and the recruiter's incoming call on the phone after the upload stops is a good villain beat (she acts while the player is cleaning up). Stakes are shown early (999 dispatch, thirty to forty-five deaths, upload percentage ticking 94 to 97).

Learning: badge cloning from a coworker's lanyard, why borrowed access looks like an insider in the logs, a door log read as a pattern ("front door six minutes before her spare") and proof versus suspicion (a badge number is not a name). HaX's debrief spells out least-privilege and unpatched software cleanly.

Villains who act: Torres is a talk, not a threat, in this route. The only live villain action seen was the Recruiter's call and the upload bar; no hostile NPC met.

## Processes

Server puma PID 2235234 (stopped by PID). Drivers: 2243893 (game 24663), 2324441 (game 24664); both stopped with session-stop.sh, confirmed none left. Game ids: 24663, 24664.
