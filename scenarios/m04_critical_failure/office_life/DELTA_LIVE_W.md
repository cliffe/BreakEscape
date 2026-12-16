# DELTA live proof, Run W (end-to-end walkthrough), 16 Dec

Status: NOT RUN end to end. The agent's context ran out after the T checks and the two open points. Last completed task: setup of game 24565 (bootstrap, brief accepted, Vance and Ibrahim present in reception/ops). No W step passed or failed; none is claimed.

Agent: Sonnet 5.5. Branch feat/m04-office-delta. Keyless server 127.0.0.1:3870 (puma PID 1974561). Output folder: tmp/handover/missions/m04_office_delta/runW/ (main checkout).

## Game 24565 (W, started, one check only)

- Early punch on Ibrahim did not land. Player at (189,232) facing down, Ibrahim at (215,228), 26 px to the right. Four `combat.punch()` calls returned `{}`; HP stayed 100, `office_staff_attacked` stayed false, drain empty. Forcing `player.direction = "right"` by eval also did nothing. This matches the C3 note that a punch needs a straight final approach step, not a diagonal one. Not a game bug; not retried. `office_staff_attacked` and the credits warning lines are therefore UNCHECKED. The next run should approach Ibrahim along his row (walk past and come back) before punching.
- Not checked: task order of `objective_task_completed`, kettle pair in W, warned ending, credits (`#bv-cr-label`), loading_dock tone (T2 leftover, needs plant_room or Hall 2 access).

## Open point (a): Escape with the phone open

Read from code, not live. `phoneEscapeAction` in `public/break_escape/js/minigames/phone-chat/phone-call-lock.js`: Escape goes back to the contact list from a thread, closes the phone from the list, and does nothing only on a forced call (`disableClose`). On a ringer call it ends the call. So Escape closes the phone for normal use; the C1 refusal (F2) was a forced call or a chat that held focus. A live check is still worth one call.

## Open point (b): Cipher and Relay chat on entry

Base behaviour. `git diff main` on scenario.json.erb touches neither operative's behaviour, hostility block or entry mapping (only a plant-door warning mapping and unrelated text). Cipher has a `hostile` behaviour plus patrol and an entry mapping that sets `cipher_engaged` (skipped if cipher_walked, cipher_defeated or attack_prevented); Relay sets `relay_engaged` the same way. The chat on entry is the story trigger, not a delta change.

## W rerun 2 (Sonnet 5.5, 16 Dec): PARTIAL, stopped at the context limit

Head d126560d58, keyless server 127.0.0.1:3870 (puma PID 2387028, stopped by PID, port closed). Output: tmp/handover/missions/m04_office_delta/runW2/ (main checkout; games.txt, session_*.jsonl, shots/). Validator before the run: 0 errors, 40 warnings. Not run end to end: the ending warning, debrief, credits and the later task order were NOT reached. Last completed task: `meet_robert_vance` (game 24566). Nothing past it was seeded.

### W steps

- Briefing (HaX, four choice stops), then the guard: PASS, brisk. `guard_admitted` set, `enter_facility` then `meet_robert_vance` fired in that order (`objective_task_completed:enter_facility`, then `:meet_robert_vance`), matching STORY_FACTS order of play.
- Early Ibrahim punch: PASS on the first try. Approach: `moveTo` feet (140,252), then (170,252), then (188,252), all on his row (feet y 250-251), final step straight right toward him (Ibrahim feet (215,250), seated on the reception sofa). One `combat.punch()`: HP 100 to 90, hostile true, `office_staff_attacked` false to true, `aes_staff_off` true (read within 1 s). HaX text "Those two aren't on tonight's rota and they aren't ENTROPY. Leave them be." shown as a phone toast (shot w02). Ibrahim barked while swinging.
- Escape from his swings: `enter operations_office` took about 3 s. Player HP 100 to 76 (six hits of 4) before the door. Ibrahim did NOT follow: he walked back to his sofa seat (215,250) in `main_entrance` and stayed there, still hostile, HP 90. So the punch cost 24 HP and no KO. (C1 saw him chase out of the room; this run he did not.) HP did not regenerate over the next minutes.
- Vance, cover route then truth: PASS. Exchanges: cover stance, maintenance work, access logs, then "There's something you need to know", truth, help, and the clone offer. `vance_card_cloned` true after Save (no Darkside step, as C2). `vance_is_ally`, `vance_phone_available` set. About 8 turns of talk, no dead ends. The clone opened by the "into the halls" option and `converse` stopped on the minigame as designed.
- NOT REACHED: Hall 1 anomaly, Cipher, Relay, workshop, the four VM flags, Voltage, ESD, ending warning, debrief, `#bv-cr-label` credits ("OFFICE STAFF: struck by us..." line), kettle pair visit to the ops kettle in W, tone in SCADA/plant.

### Loading dock tone (T2 leftover): PASS

Game 24570, seeded `--start-room plant_room --unlock loading_dock`. `enter loading_dock` from plant_room: `room_entered:loading_dock` only. No `room_tone_started` of any kind in the drain after the dock entry (drain cleared just before the move). Shot w06_loading_dock.png. (An earlier try from battery_hall_2, game 24569, failed `no-doorway`: the dock adjoins only the plant room.) Seeding a start in the plant room puts a hostile Static next to the player; a seed artefact.

### Live check (a): Escape with the phone open: NOT as the doc says

Game 24566. Phone opened, HaX thread opened by `clickText`, focus on `DIV.conversation-view`. The harness `pressKey` refuses (`minigame-active`) and sends nothing, so a synthetic `KeyboardEvent` (Escape, keyCode 27, on `document`) was dispatched by `eval`. Result, twice: ONE Escape from the thread closed the phone completely (no minigame active); it did not go to the contact list first. So thread to list, then list closes, was not seen: it was thread to closed. Caveat: synthetic event, not a trusted key; a real key could differ. Open point (a) from the code read (Escape goes thread to list) therefore needs a real-key check, or the code path re-read for the `conversation-view` focus case.

### Player experience

- Lands: reception is alive at first sight (Ibrahim and Joanne seated on the sofa, guard at the desk, cooler, turnstile); ops office has a kitchenette, mug on the desk, kettle; Ibrahim's bark and HaX's text arrive while he swings, so the hit has visible stakes. The HP drain from 100 to 76 over a 3 s escape reads as proportionate; a short punch-run-live loop.
- Drag: the briefing needs four choice screens (go ahead, ready, orders, the Voltage line, on my way) before the player can move; every one is opt-in info, but a player who just wants to go clicks five times. The HaX toast "Gate first. Regulator badge..." arrives after the guard has already admitted the player (stale nudge). The hostile red HP bar of Ibrahim stays on screen in the ops office after he has stopped chasing (shot w03, top of frame). The tutorial hint "They keep swinging while you're on this phone..." showed in the plant-room seed.
- Confusion: after a punch the player gets no clear way to make Ibrahim stop being hostile; walking out works but is not signposted. Ibrahim's bark "I'm touching nothing till somebody tells me what that was" plays while he is hitting you.
- Aims check: one clear next step held until Vance (objectives panel shows the two tasks); the clone option came from the talk hub without giving answers away.

### Ids and PIDs (rerun 2)

Games: 24566 (W, driven to meet_robert_vance, then the phone check), 24569 (dock attempt from Hall 2, session opened and stopped, no check done), 24570 (dock PASS). Server PID 2387028 (stopped). Drivers 2396702 (24566), 2470201 (24569), 2485767 (24570), all stopped by session-stop.sh, none left in ps.

## Ids and PIDs

Games: 24565 (W), plus T games 24557, 24559, 24560 (see DELTA_LIVE_T.md). Driver PID 2284853 (24565, stopped). Server PID 1974561.

## W rerun 3 (leg 2, one game from punch to credits)

Game 24571 only. Approach: seeded at creation with guard_admitted and operations_office unlocked, nothing else. The punch, Vance, the clone and everything after were played live in that same game; no --complete-task, no hand-set flags. The 4 VM flags went in via the flag-station minigame with the harness tokens. Server :3870 PID 2556637 (stopped), drivers 2563437 and 2690544 (stopped; wrapper 2690552 killed by PID).

| Step | Verdict |
|---|---|
| 1 Real punch on Ibrahim | PASS. One combat.punch() along his row: HP 100 to 90, hostile, office_staff_attacked true. Entering ops shook him off (he went back to his sofa seat, stayed hostile). |
| 2 Seed state | PASS. Same game, see approach above. |
| 3 Default route | PASS with one real finding (below). Vance talk and clone, thermometer, Cipher, Relay clone, workshop, 4 flags, tool case lockpick (assisted completeLockpick), dusting of the Hall 1 panel (Find, Powder, Dust, Lift, Compare, Log: on-screen only), plant reader, Static, Voltage, ESD, HaX call-in, ending overlay, debrief, credits. |
| 4 Credits lines | PASS. Observer read: "OFFICE STAFF: struck by us, and they'll remember it" shown; "hurt, and that's on you" absent; no other warning line. Decisions block was clean (Voltage escaped, Vance brought in, Relay card copied, partial disclosure). Score 93/100. |
| 5 Fun and drag | See notes. |

Task order: enter_facility, meet_robert_vance, identify_scada_anomalies (confirm_the_lie aim), neutralize_operative_cipher, neutralize_operative_relay, locate_compromised_systems, the four flag tasks with their optional pair (map_the_attack aim, attack_mechanism_known), get_past_plant_reader, confront_voltage (take_back_the_plant aim), disable_attack_vectors, report_to_0x99 (stop_the_runaway aim, mission_concluded). Matches STORY_FACTS. Note: neutralize_operative_cipher is optional and fired before relay; call_in_after_sweep did not log a separate task event (HaX call-in set mission_complete, then the debrief completed report_to_0x99).

Ending warning: PASS. The phone hub "Bring me in" asks again ("Bring me in" / "Not yet. I'm still looking."), then "On my way", then the ending-check overlay "Before the mission ends" with Keep going / End the mission now. Keep going returned to the plant room and the player could carry on; End then ran the debrief. A player cannot reach the debrief or credits by accident.

### Findings

- MAJOR (balance, default route): the first Static fight was a KO. The player arrived at 52 HP (Ibrahim's punch, the forced Cipher fight, Relay chase) with no way to heal, and HaX's text said "Don't go in hurt" with no route to do so. Static took about 40 punches-worth of HP while my punches missed on facing (a punch hits whoever the player faces; the diagonal approach faced the wrong way). KNOCKED OUT screen: "Your progress is kept. You wake at the start", clock keeps running (Bank B alarm 03:18). Respawn reloads to the title screen and needs Continue, then a run of four doors back; Static reset to 100 HP and calm. The second attempt, facing him from his right on his row at 100 HP, took about 14 punches and ended at 56 HP. Suggest: a heal near the plant (the kettle or a med kit in Hall 2), or HaX naming the way to heal, or Static at 70 HP.
- Cipher "Walk out. Leave the handset." is offered and then refused ("I'm not walking. Not tonight.") unless the crew warning has been given; the player ends in a fight. Confusing: an option that appears and fails.
- Relay's first talk option makes her radio the team (relay_alerted_team); the "Close the gap" option led to the clone. She stays hostile and chases you to the plant room, then waits in Hall 2 ("Two at once" per HaX but only Static fights you). The fight is Static alone: HaX's "Two at once" text overpromises.
- Voltage choice 3 "Go for the button and let him run" is a good clean branch: the confirm modal (flap, button, CONFIRM) with the clock at 00:39 gave real stakes. The on-screen hint says only "click the flap, then press the button"; the CONFIRM modal is a small surprise but readable.
- Ending overlay lists "Sweep the site, then call HaX to bring you in" as still open while you are in the middle of making that very call. Minor wording issue.
- "Two of my people down" (Voltage) is true (Cipher, Static); Relay's line later in the debrief ("gone when the police reached Hall 2") agrees.
- The credits did not show the "not all of them on their own feet" line although Cipher and Static were both KO'd; the plain "ALL THIRTEEN ON SITE WALKED OUT" showed. Check against STORY_FACTS if that line was meant to appear.
- The phone showed 26 unread HaX texts by the end (most arrive in bursts at the same minute): reads as noise, though the last text always held the next step.

### Fun and drag

- Briefing 14 choice screens plus a tutorial decline before play (same as earlier runs).
- The 5-step dusting minigame plus the lockpick tool case cost roughly two minutes with the Bank B clock running; it feels like a heist, not a chore, but with no heal it stacks with the fight.
- Debrief is six choice screens of exposition and three of disclosure; brisk lines but long before the credits.
- No needs trips or sips pulled me off route, no stuck beats, no lines at the wrong moment except the stale gate toast already noted. No Joanne/Ibrahim kettle pair seen this run (not checked).
- Respawn after the KO puts you in reception next to the still-hostile Ibrahim; harmless this time (doors were open) but a fast run of four rooms before the clock.

### Ids and PIDs (rerun 3)

Game 24571. Server 2556637, drivers 2563437/2563447 (first session, stopped) and 2690544/2690552 (second session with flags, stopped). Screens and logs in tmp/handover/missions/m04_office_delta/runW3/.
