# m09 Digital Archaeology: Walkthrough R1

> Rewritten in S10-2 (story rework S0-S6 plus the NP-1 blind-playtest fixes). A static trace of the scenario ERB, the ink and the route pins in `scripts/ink_runtime_check/m09_routes`. No server or browser was run for this document.
> Reconciled against `dungeon_graph.md` (auto-generated, unchanged by the rework).
> Facts that must stay in step with the game live in `STORY_FACTS.md`.
> Codes, PINs and file numbers are not repeated here. Each step says where the player finds them.

## Verdict

Completable on every route traced. 0 blockers. The rework added one timed beat (the Tomb Beta wipe race) and a warned ending. Neither can strand a player: the race timer has no condition, so the count always ends in a cut or a wipe, and "Bring me in" returns the moment it does.

Old findings M-01 (task skipped when flag 1 is submitted without the laptop), m-02 (reload during the briefing lost the dock call) and m-03 (first-attempt refusals for the office and tape room) are fixed in the ERB and are closed. See "Findings" for what remains.

## Prerequisites

- Validator: `ruby scripts/validate_scenario.rb scenarios/m09_digital_archaeology/scenario.json.erb`. Last clean run is the S6 one on this branch. The by-design warnings carry over: hidden speaker records, `unlockDoor` mappings counted as "no visible effect", the `beta_crate` lockpick-only credential note.
- Ink: each `.json` is built from its `.ink`. The routes in `m09_routes` (r1 to r63) pin the real text for the briefing, Recruiter, HaX scenes, hub status rows, the two debriefs by race outcome (r61, r62) and the credits (r63).
- Start kit: phone (HaX only), lock pick kit, RFID cloner, fingerprint kit, CyberChef workstation, Kowalczyk's PIN cracker. The Recruiter, Nightshade, Torres and Gary ring by mapping, not from the phone list.
- Minigames used: lockpick, RFID clone (EM4100 and MIFARE custom keys), fingerprint dust, PIN pad with the cracker, password pad, CyberChef (Vigenere Decode), flag station, VM launcher.

## Aim map

| Aim | Tasks (optional marked) | Opens when |
|---|---|---|
| 1. Get In And Reach The Catalogue Server (`get_in`) | `get_inside`, `meet_the_clerk` (opt), `set_up_drop_terminal`, `submit_catalogue_flag` | active at start |
| 2. Find The Restricted Series Before It Burns (`restricted_series`) | `enter_restricted_stacks`, `talk_at_the_hatch`, `open_the_cage`, `open_plan_cabinet` (take Nightshade's file), `match_the_hand`, `stop_the_shredding` (opt), `stop_the_tape_wipe` (opt) | after aim 1 |
| 3. Read The Initiative's Ledger (`read_the_ledger`) | `submit_ledger_flag`, `answer_the_offer`, `cross_reference_wren` (opt) | after aim 1 |
| 4. Search The Director's Office (`search_the_office`) | `enter_office`, `open_the_safe`, `take_the_reading`, `take_tape_room_card`, `find_the_deed` | after aim 3 |
| 5. Take Tomb Beta's Server (`take_tomb_beta`) | `enter_tape_room`, `open_salvage_cage`, `submit_owner_flag`, `hear_the_name`, `submit_control_flag`, `hear_the_mirror_job`, `send_the_notice` (opt) | after aim 3 |
| 6. Report To Netherton (`report_in`) | `report_to_netherton` | after aim 5 |

The mission concludes on the four flag tasks plus `report_to_netherton` (`concludeRequires`). The wipe race is not a task. The uplink pull appears only as a HUD count, a lead in the server closet and the debrief and credits lines.

## Critical path, cold start

Cold start means no m01-m08 imports: no Victoria code, Noor not warned, no branch callers.

### Aim 1: Get In And Reach The Catalogue Server

1. **Load.** The briefing person-chat opens on `game_loaded` (`briefing_played`, `cutscene` music). Pick the one answer (`raid_team_answer`). Closing it starts `noir` and, two seconds later, HaX's `dock` call (not forced). A reload after the briefing re-rings the dock call once (the old m-02 fix).
2. **Dock to the reading room.** Either route works.
   - Route B: north through the open shutter into the open stacks. `get_inside` completes on entry. Old Coyote challenges on sight in the open stacks; any cover passes, or tell him the truth and he goes to his truck (`old_coyote_told`).
   - Route A: pick the west door to the front desk (key lock, easy; Old Coyote's key ring has the same pins). `get_inside` completes on entry. See "Route A" below.
3. **Reading room.** Use the Field Laptop (`set_up_drop_terminal` completes; HaX offers the catalogue field guide). Reading the Drop Terminal Screen first also completes the task, and so does submitting flag 1 without either (the old M-01 fix). A login slip and the training notebook scan lie in this room.
4. **Flag 1 at the SAFETYNET Drop Terminal** (reading room). `flag1_submitted`, `submit_catalogue_flag` done, aim 1 complete, aims 2 and 3 open. HaX opens the restricted stacks door (`unlockDoor`, with an attempt and a reload backstop). `flag1_read` rings at 2.5 s (not forced): Series R, bay ten, the coded salvage line, sent as the Notepad entry "Catalogue: salvage cage". The terminal screen now ends with the same coded line.

### Aim 2: Find The Restricted Series Before It Burns

5. **Restricted stacks** (north of the reading room). `enter_restricted_stacks` done. HaX's status row points at the hatch.
6. **The hatch.** Talk to Sorensen across the counter (`hatch_talked`, `talk_at_the_hatch` done). "[What's in tonight's run?]" runs `#clone_keycard:stacks_card`: an RFID clone of her MIFARE card (the attack step). A bin button gives one file and sets `cage_bin` (Derek's file, the Social Fabric letters, or what Nightshade cleared from his locker) and `bin_chosen`. The other two are shredded.
7. **The rubber stamp** on the stacks shelf: dust it with the Fingerprint Kit to lift Sorensen's print.
8. **The cage gate** (east of the stacks). Use the cloned card. `door_unlocked` sets `cage_opened`; `talk_at_the_hatch` and `open_the_cage` complete; `stop_the_shredding` unlocks; the hatch Sorensen is hidden. A hint at 2 s once inside: the plan cabinet takes a print.
9. **The plan cabinet** (cage). Use the lifted print. HaX says Nightshade's file is in there. Take **Nightshade's Candidate File (0x47, 2011)**: `open_plan_cabinet` completes (it is a take task), `nightshade_file_held`, `match_the_hand` unlocks, HaX texts "Hold his file next to the notebook scan".
10. **The hand match.** Read the notebook scan in the reading room (`notebook_read`; HaX points at the hub). In HaX's thread choose "[The hand on Nightshade's file.]" then "[Same hand.]": `match_the_hand` done, `hand_matched`. "[Different hands.]" and "[I can't tell.]" get a hint and stay open. If the player never matches, the identity scene's opening completes the task, and says "You said different. Look at the g again" when a wrong answer was given.

### Aim 3: Read The Initiative's Ledger

11. **Flag 2 at the drop terminal** (reading room). `flag2_submitted`, `submit_ledger_flag` done, `cross_reference_wren` unlocks. `ledger_read` rings at 2.5 s (not forced): 23 placements, WREN as "one of the four you met at the briefing", and the day-ten entry ("Day ten. Before we'd read the order. Someone knew we'd come."). The briefing only suspects; the debrief does not repeat it.
12. **The Recruiter's call.** Rings once the player is outside the cage with the ledger read (on leaving the cage, or 15 s after any room entry outside it). `answer_the_offer` unlocks when the ledger is read and the cage is open; if the call has not rung in 45 s HaX says to leave the cage and walk the building. Voiced and forced; re-rings on a reload.
   - Terms: her price for WREN's name against the Tomb Alpha tapes and her own file on the deck in Sorensen's office.
   - Answers (see the deck table below): give me the name, no, or hang up. Each ends in a deck choice (`deck_choice_made`, `answer_the_offer` done). Aim 3 completes.
   - HaX opens Sorensen's office (`unlockDoor`) as the call ends and says Sorensen's card for the tape room will be in there.

### Aim 4: Search The Director's Office

13. **Sorensen's office** (west of the restricted stacks). `enter_office` done on entry. Before `deck_choice_made` a first try at the door gets a refusal text (the old m-03 fix).
    - Floor safe: the six-digit code is the date on the lease and the rent ledger header (read the date off either). Kowalczyk's PIN cracker also solves it. `open_the_safe` done.
    - Take The Reading (`take_the_reading`), the tape store card (`take_tape_room_card`) and the lease file from the desk (`find_the_deed`, plus HaX's "Tomb Gamma has an address" text). Optional: the master destruction schedule (`schedule_read`).

### Aim 5: Take Tomb Beta's Server

14. **Tape room** (north of the restricted stacks): swipe the tape store card. `enter_tape_room` done. The shelf marks chart on the wall lists each bay's word.
15. **The salvage keypad** (north). The first try sets `salvage_keypad_seen` and HaX points at the archive-code field guide (once the catalogue line has been heard). Read the bay word for the cage off the Shelf Marks chart, then decode the Notepad "Catalogue: salvage cage" entry in CyberChef (Vigenere Decode, that word as the key). The keypad hint now points at the Notepad entry. `salvage_opened`, `open_salvage_cage` done, and HaX offers the Tomb Beta field guide on entry.
16. **Flag 3 at the Tomb Beta Drop Link** (the station in the salvage cage; reached through the Field Kit Link). `flag3_submitted`, `submit_owner_flag` done. At 2.5 s the identity scene rings (voiced, forced) provided Nightshade's file is held. Without it HaX says to bring the file from the plan cabinet and the scene follows when it is taken. The scene sets `identity_scene_started`, unlocks `hear_the_name`, and ends with the confession answer (`hax_confession_answer`) and `identity_scene_done`. `send_the_notice` unlocks. Music goes `cutscene` then `noir`.
17. **Flag 4 at the same station.** `flag4_submitted`, `submit_control_flag` done. At 1.5 s HaX's text read (`hour_read`, not voiced) starts: the Publication, the cells at 04:00 UTC, 1,100 to 2,600 deaths in the first month. It unlocks `hear_the_mirror_job` and ends with `hour_read_done`; the optional choice is "[Sorensen's schedule ticks every cage but his.]" or "[Read me the defences.]" (either, then "[Understood.]").
18. **Tesseract's call.** 4 s after `hour_read_done`, HaX's forced, voiced call: "That's my other line. Withheld. I'm putting him through." The player hears Tesseract (his `tesseract_line` lines), who says the count reaches nought and the full defences list goes with the box. `tesseract_call_done` is set on his last line and completes `hear_the_mirror_job`. Aim 5 now needs only the optional notice.
19. **HaX names the place and the tap starts the race.** HaX: "Pull the uplink. It's in the server closet, east of the open stacks. Go." The reply button is "[Understood.]". That tap sets `tesseract_call_closed` and `beta_wipe_started` (see the race section). If the call is closed any other way (a knock-out), no race starts and "Bring me in" is available at once.
20. **Optional: the notice.** HaX hub "[His notice.]" then "[Send it.]" sets `albion_notified` and completes `send_the_notice`. The debrief offers it again.

### Aim 6: Report To Netherton

21. **After the race ends** (cut or wiped), HaX texts a pointer and the thread shows "[Bring me in.]". It is hidden while the count runs. The first press raises the warned-ending overlay if optional tasks are open (see below).
22. **Debrief.** `start_debrief` opens the hangar person-chat. Netherton: the hour, the name, one line on the race, the memo stance, the notice (if still unsent), a question hub, then "[Montana, sir.]". The spine runs, the two names are read, he signs. `report_done` is set on the last line, `report_to_netherton` completes when the chat closes, and `debrief_closed` rolls `victory` music, the closing card and the credits.

## The Tomb Beta wipe race

| Item | Fact | Pointer |
|---|---|---|
| Start | The tap on "[Understood.]" at the end of Tesseract's call sets `beta_wipe_started`. Not at the ring, not at his first line. | `hax:tesseract_call` |
| Clock | 120 s, HUD label "TOMB BETA WIPING", `showCountdown`. No condition and no wait for idle: the count runs through chats, room changes and a knock-out. | `sc` timer `beta_wipe` |
| Goal | The **Tomb Beta Uplink** (a cable) in the **server closet**, east of the open stacks. It is revealed by `beta_wipe_started`, so it is not there before. | `sc` object `beta_uplink_lead` |
| Route from the flag station | salvage cage, tape room, restricted stacks, reading room, open stacks, server closet. | graph room links |
| Win | Interact with the lead before nought: hint "You pull the lead. The wipe stops, and Tomb Beta's full defences list is saved." A Notepad item "Tomb Beta: full defences list" (`beta_defences_list`) is given and `beta_uplink_cut` is set; the timer cancels. | lead `triggerOnInteract` (hint, give_item, set_global) |
| Miss | At nought `beta_wiped` is set, the lights dip and the hint "Tomb Beta has gone dark. His full list went with it." shows. The rack in the salvage cage reads dark; the printout in the mirror tray reads LINK LOST. No item. | timer actions; rack and printer variants |
| After the lead is used | "Pulled. The lead hangs loose." (cut) or "Dead. Nothing left on the other end." (wiped). | lead hints |
| HaX during | Status: "He's wiping his box. Pull his uplink in the server closet, east of the open stacks." A 15 s pointer "Server closet. Find his uplink." A reload mid-race re-points. | `hax:status`; header `hax_maps` |
| HaX after | Cut: "Got it. His full list stays with us." Miss: "Too late. The notice is safe, I copied it off his box when you found it." Both say Netherton has landed and ask for "Bring me in". Status rows: "We kept his box." or "He took his box back." | header `hax_maps`; `hax:status` |
| Old Coyote | Stops challenging on sight in the open stacks from `beta_wipe_started` (it never resets). | `sc` Old Coyote `challengeOnSight` |
| Hazards | The patrol, and Tran if he was refused. A knock-out respawns the player in the loading dock; the count keeps running. | STORY_FACTS 2 beat 7b |
| Gate | "Bring me in" is hidden while `beta_wipe_started` and neither `beta_uplink_cut` nor `beta_wiped` is set. | `hax:support_hub` |

How it differs from the legacy interviews wipe:

| | Tomb Beta wipe (race) | Legacy interviews wipe |
|---|---|---|
| Who | Tesseract, over the archive's uplink | Jesse Tran, at the degausser |
| What | Tomb Beta's full defences list | Series LI, 212 reels (97 kept if halted) |
| Clock | 120 s HUD count from the tap | None. Done "behind" the player; optional |
| Where | The Tomb Beta Uplink lead in the server closet | The **Legacy Interviews Wipe Console** in the server closet; talk to Tran |
| Stop | Pull the lead | Show Tran the letters (needs `cage_bin` letters), or knock him out |
| Task | none | `stop_the_tape_wipe` (optional) |
| Outcome global | `beta_uplink_cut` or `beta_wiped` | `tran_outcome` left, talked or ko |

The console's text on the race path says "Tran's degausser, not Tesseract's wipe. His uplink is the lead by the rack." The Alpha deck is a third thing: the **Alpha Tape Deck Controller** in Sorensen's office, where the Recruiter's deck choice plays out.

## VM flags: where each is submitted

| Flag | VM | Submitted at | Aim and task | What it sets and starts |
|---|---|---|---|---|
| 1 | catalogue_server | SAFETYNET Drop Terminal, reading room | 1, `submit_catalogue_flag` | `flag1_submitted`; HaX opens the restricted stacks; `flag1_read` rings |
| 2 | catalogue_server | same terminal | 3, `submit_ledger_flag` | `flag2_submitted`; `ledger_read` rings; unlocks `cross_reference_wren` |
| 3 | tomb_beta_server | Tomb Beta Drop Link station, salvage cage | 5, `submit_owner_flag` | `flag3_submitted`; identity scene (needs Nightshade's file) |
| 4 | tomb_beta_server | same station | 5, `submit_control_flag` | `flag4_submitted`; hour read, then Tesseract's call and the race |

Each station takes only its own two flags (VM-WIRE; refusal of the wrong station's flag is a browser check, not traced here).

## Optional tasks

| Task | How | Outcome globals |
|---|---|---|
| `meet_the_clerk` | Talk to Noor Haddad at the front desk (completes on her first line, on every branch; also on a knock-out) | `noor_met`, `noor_told`, `noor_ko` |
| `stop_the_shredding` | In the cage, show Sorensen Nightshade's file (talks her down only while her fate is "left"); or knock her out | `sorensen_fate` talked or ko |
| `stop_the_tape_wipe` | Stop Tran: show him the letters, or knock him out | `tran_outcome` talked or ko |
| `cross_reference_wren` | Open the Harwick & Lowe box in the open stacks (the lid takes the file number off the bay label) and read the placing sheet | `sleeper_shortlist` (two names) |
| `send_the_notice` | HaX hub "[His notice.]", "[Send it.]"; or send or hold it in the debrief | `albion_notified` |

## The Recruiter and the deck: choices and their consequences

| Player picks | `recruiter_offer` | `deck_pulled` | `sleeper_named` | Debrief and card | Credits (Recruiter and deck lines) |
|---|---|---|---|---|---|
| "[Give me the name. Let the deck go.]" then "[Leave it. Let it wipe.]" | taken | none | true | WREN named: Halina Kowalczyk. Netherton: "You bought a name... She booked the sale." Card: "She doesn't know you know." | "Sold you a name and booked the sale." "The deck: wiped, all of it." |
| Same, then "[Pull her file anyway.]" | double_crossed | her_file | true | Kowalczyk warned and gone. Netherton: "We have about half of her network." Room line in the tape room. Card: "She walked off the apron at Helena." | "Sold you a name, then warned it." Halina: "Took a phone call on the apron and walked away." "The deck: her file pulled, the rest wiped." |
| "[No. Keep your name.]" or "[Hang up.]", then "[Her file.]" | named | her_file | false | WREN one of four (two if the H&L sheet was read). Netherton: "Her handler list is with Analysis." | "Wiped her own file. You kept a copy." |
| Same, then "[The Alpha tapes.]" | refused | alpha_tapes | false | "She is at large, and you did not let her set the price." | "Kept her name. You kept his tapes." "The deck: Tomb Alpha's tapes pulled, the rest wiped." |
| Call never taken (cannot happen on a normal route) | "" | "" | false | Default lines | "Kept her name, and her price." |

The Recruiter sees a tape come off, not which one. The October secret (`recruiter_secret`) changes only HaX's and Netherton's side lines.

Other outcome-driven credits lines: bins (`cage_bin`) with Villanueva or Nightshade echoes, legacy files (`legacy_files_saved`), the tape side (`tran_outcome`), Sorensen (`sorensen_fate`), Noor, Old Coyote, HaX's confession answer, Netherton's memo stance, the notice, and the race ("Tomb Beta: you pulled his uplink. His full list stayed with us." or "wiped. His full list went with it", and "Tomb Beta: wiped on his word." on the closing card for a miss only).

## Debrief by race outcome

| State | Netherton, `the_hour` |
|---|---|
| `beta_uplink_cut` | "You kept his list. Gamma's defences are ours to read." |
| `beta_wiped` | "He took the full list back. At Gamma we'll be guessing which door is which." |
| Neither (call ended before the tap) | no line |

Pinned by routes r61 (named, cut) and r62 (taken, missed).

## The warned ending and the credits

- "[Bring me in. #ending_check]" shows only when `tesseract_call_done`, the debrief is not yet reported and the race is not running. If any optional task is still open, the "Before the mission ends" overlay lists them with "Keep going" and "End the mission now". "Keep going" returns to the thread before the choice is taken. "End the mission now" proceeds to a second confirm, "bring_in_confirm", which names up to two threads that close for good (Nightshade's file, Harwick & Lowe, the lease, Tran, the unsent notice), and offers "[Not yet. I want to finish something.]".
- The debrief hub: "[The archive, sir.]", "[WREN.]", "[The Recruiter.]", "[The notice.]" (only if it was sent before), "[Montana, sir.]" (asks "Anything else first?" if topics remain), and "[Give me a minute, sir.]". The last sets nothing, so the pen waits: "The pen will keep. Come back when you are ready." The debrief reopens on the next room entry until `report_done` is set.
- `report_done` is set only on the spine's last line. The closing card and credits roll on `debrief_closed` (when the chat closes), with `victory` music.
- Closing card: Tesseract proved, the Publication hour, WREN by deck choice and shortlist, the notice sent or held, "Tomb Beta: wiped on his word." (miss only), the Montana order signed.
- Credits sections: MISSION COMPLETE, IN THIS OPERATION (HaX, Netherton, Kowalczyk, Sterling, Sorensen, Noor, Old Coyote, Tran, Tesseract, the Recruiter), WHAT THE PURGE TOOK, ELSEWHERE.

## Route A: Noor's card and the staff passage

| # | Action | Expected |
|---|---|---|
| A1 | Dock, west door (key lock, easy) | Lockpick, or Old Coyote's key ring |
| A2 | Enter the front desk | `get_inside` done |
| A3 | Talk to Noor | `meet_the_clerk` done on her first line |
| A4 | "[Which boxes are next on that list?]" | `#clone_keycard:reading_staff_door`, instant EM4100 clone. If warned in m05 she hands her card over |
| A5 | North door, with the clone | The staff passage opens |
| A6 | North into the reading room | Continue at step 3 |

If Noor is knocked out first, her card drops. Route A never loads the open stacks, and Old Coyote's move is relayed on room entry.

## Victoria's route (needs `m03_victoria_fate == recruited`)

1. Reach the restricted stacks.
2. HaX hub "[Can Victoria's people get me through that gate?]" sets `maintenance_code_used`; HaX opens the cage gate.
3. `cage_opened` completes `talk_at_the_hatch` and `open_the_cage` without a hatch visit. Entering the cage runs Sorensen's `door` knot: three file buttons or "[Walk past her.]" set `cage_bin` and `bin_chosen`.
4. The stamp stays on the stacks shelf. The rest follows from step 9.

## Default bin

A gate opened with no bin pressed sets `cage_bin` to Derek's file, and the first cage entry hands it over. The credits line "Saved from the bins: Derek Lawson's file." and the debrief's letters line hold on that path.

## Knock-outs

| NPC | Result | Strands a task? |
|---|---|---|
| Noor | `noor_ko`; completes `meet_the_clerk`; her card drops | no |
| Old Coyote | `old_coyote_ko`; his key drops | no |
| Tran | `tran_outcome = ko`; completes `stop_the_tape_wipe` | no |
| Cage Sorensen | `sorensen_fate = ko`; completes `stop_the_shredding` | no |
| Player, mid-race | Respawn in the loading dock; the count continues; the lead stays reachable | no (the timer always ends) |

The hatch Sorensen, the door Sorensen and the hidden speakers are koImmune. No critical item is held by anyone who can be knocked out.

## Reloads at each forced scene

| Scene | Expected |
|---|---|
| Briefing, mid-scene | Skipped on reload (`briefing_played`); the dock call re-rings from a `game_loaded` mapping |
| Recruiter call | `game_loaded` resumes the call; a call closed after yes or no resumes through HaX's deck blocks |
| Identity scene | Room-entry backstop; `identity_resume` routes on ink-local state |
| Hour read | Room-entry backstop; `hour_read_resume` lands on the choice or restarts |
| Tesseract's call | Room-entry backstop; restarts from the top. A reload after `tesseract_call_done` but before the tap gives the player the status row and a text pointer; the race does not start (no tap), "Bring me in" shows |
| Race, mid-count | The HUD count resumes (see Findings, F-1); HaX re-points at the closet |
| Debrief | The room-entry mapping reopens it at its start; answered beats replay as one bridging line |

## Reconciliation with the dungeon graph

| Graph element | Walkthrough step | Status |
|---|---|---|
| `lock_pick_kit` to `door_front_desk` and the enrolment crate | 2, A1 | matches |
| `key_ring_dock_office` (dashed) | A1 | matches |
| Noor to `staff_card_n_haddad` to `door_staff_passage` | A3 to A5 | matches |
| `field_laptop` to flag 1 to `door_restricted_stacks` | 3, 4 | matches |
| `rfid_cloner` to `door_restricted_cage` | 6, 8 | partial: the hatch conversation that clones her card, and Victoria's code, are not drawn |
| `rubber_stamp` to `lock_plan_cabinet` to Nightshade's file | 7, 9 | matches |
| `training_notebook_scan` | 10 | matches |
| `pin_cracker` / `rent_ledger` to `lock_director_safe` to `key_card_tape_store` to `door_tape_room` | 13, 14 | matches |
| `shelf_marks` and `catalogue_salvage_cage` into AND gate into `door_salvage_cage` | 15 | matches (the old gap on `shelf_marks` is closed) |
| `server_closet` dashed to `grant_beta_defences_list` | 19 | matches the cut reward only. The graph has no lead node, no timer and no win or miss branch |
| Flags 3 and 4 | 16, 17 | partial: dashed flag-order edges only; `salvage_cage` to `field_kit_link` does not feed them |
| (none) | 12 Recruiter call, `answer_the_offer` | walkthrough has it, graph lacks it. It gates the office |
| (none) | `door_sorensen_office` | graph shows no incoming edge. HaX's `unlockDoor` on `deck_choice_made` is not drawn |
| (none) | 16 Nightshade's file needed for the identity scene | walkthrough has it, graph lacks it |
| (none) | 18-19 Tesseract's call and the race | walkthrough has it, graph lacks it |
| (none) | 21-22 debrief and credits | walkthrough has it, graph lacks it |
| (none) | Victoria's route | no alternative edge to `door_restricted_cage` |

Graph stats now: 6 aims, 27 tasks (5 optional), 4 VM flags, 11 physical locks, 11 rooms, 66 puzzle nodes, 73 edges. The graph is generated and unchanged by the rework. It does not run the critical room path, it shows aims only.

## Softlock sweep (docs/agents/SOFTLOCK_PATTERNS.md)

- Burnt first-call gate: none. HaX hub topics that set a gating global are sticky with `not` guards.
- Order dependence: flag 2 before the gate, flag 3 before the file, flag 4 before flag 3, the cage by card or code, a hatch talk on Victoria's route all recover through HaX's rows.
- Said but not set: "I'm on the door" sits with `deck_choice_made` in every Recruiter block and in `deck_resume`. The race's "Go." line sits beside the tap that sets the race, and a call that ends early sets nothing, so there is no race to miss.
- Premature completion: `meet_the_clerk` completes on Noor's first line (optional). The wipe race completes nothing; the player can leave it unfinished (the timer ends it).
- Race: the timer starts only on the tap and has no condition, so it always ends. "Bring me in" returns on `beta_uplink_cut` or `beta_wiped`. A knock-out cannot hold either global back.
- Unreachable setter: `beta_uplink_cut` has one setter, the lead's last action. The lead is revealed by `beta_wipe_started` and sits in the open-stacks side closet, reachable on every route (the closet is a single open link from the open stacks).
- Event before listener: HaX's mappings are on the phone that loads in the start room, so every row listens before the event fires. Hatch Sorensen, Old Coyote, Noor and Dillard have room-entry catch-ups.
- Warned ending: "Keep going" returns before the choice is taken; "Give me a minute, sir." sets nothing and the room-entry mapping reopens the debrief, so the player is never locked out and `report_done` cannot be skipped by accident.

## Global state at the end of the critical path

    flag1_submitted ...... true    flag2_submitted ... true
    flag3_submitted ...... true    flag4_submitted ... true
    cage_opened .......... true    cage_bin ......... derek_file|letters|nightshade_copy
    nightshade_file_held . true    hand_matched ..... true
    recruiter_offer ...... taken|double_crossed|named|refused
    deck_pulled .......... none|her_file|alpha_tapes
    deck_choice_made ..... true    office_entered ... true
    salvage_opened ....... true    identity_scene_done .. true
    hax_confession_answer  should_have_told|same_in_your_place|afterwards
    hour_read_done ....... true    tesseract_call_done .. true
    tesseract_call_closed  true    beta_wipe_started ... true (unless the call ended early)
    beta_uplink_cut or beta_wiped ... one of them true
    albion_notified ...... true if sent
    start_debrief, debrief_closed, report_done ... true

`beta_wiped` is exported bare, and m10 reads it as `m09_beta_wiped`.

## Findings

### Blocker and major

None.

### Open, minor

- **F-1. Reload during the race.** `game_loaded` with `beta_wipe_started` and no end re-points HaX. Whether the HUD count resumes with the right remaining time on a resumed game is an engine item listed as deferred in `build/NP1_FIXES.md` ("HUD on resumed game"). A browser check is owed.
- **F-2. Graph gaps.** The generator does not draw the race, the Recruiter's gate on the office, the HaX door openings, the hatch clone or Victoria's code. Annotation work only; no play fault.
- **F-3. Uncounted globals.** `tran_ko`, `sorensen_ko` and `alpha_clip_played` were written but not all read (alpha_clip_played is read by the credits now). Carried from the old m-10; re-check before cleaning.
- **F-4. Validator noise.** `unlockDoor` mappings counted as "no visible effect" and the `beta_crate` credential note. Tooling, outside this mission.

### Closed since R1

M-01, m-02, m-03, m-12 (the screen is "Drop Terminal Screen"). The aim 1 rename and the console renames are in. The old m-05 (notice unlock on a reload) and m-04 (status row naming the gate) were not re-traced here; the status ladder has rows for the hatch and the gate.

## Browser checks still owed

1. Hatch clone from a tile at the counter.
2. A reload in the middle of the 120 s count (F-1).
3. The lead is clickable from the closet door tile and the route from the flag station fits in 120 s at walking pace; a knock-out respawn costs the time of a trip back.
4. The warned-ending overlay on "Bring me in", and "Give me a minute, sir." then a room entry reopening the debrief.
5. The credits after a miss (card line "wiped on his word") and after a cut (no card line, credits line).
6. Timed run against the 35 to 60 minute target once the VMs are built.
