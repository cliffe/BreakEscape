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

## Ids and PIDs

Games: 24565 (W), plus T games 24557, 24559, 24560 (see DELTA_LIVE_T.md). Driver PID 2284853 (24565, stopped). Server PID 1974561.
