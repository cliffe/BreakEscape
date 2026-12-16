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
