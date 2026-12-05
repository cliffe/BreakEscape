# sis01 server-trust S3: live proof

Branch sis01-trust-s3 after merging main 3aa762dfae (merge 5dff6b2bec). Keyless server from the worktree on :3071, headless, one browser session at a time, each closed before the next. `BE_SPRITE=female_office_worker_v2` pinned by new-game.rb (the account's saved sprite was never written, nothing to restore). Server stopped by PID at the end. No game row edited: the three games are fresh from `tools/playtest/new-game.sh`. Session logs are in the scratchpad, not kept.

Head starts are seeded with `--set` (exercised, not earned), as in earlier sis01 proofs. The part under test is not seeded: the card from Sarah, the real rfid door, the room walk and the debrief itself.

## 1. Honest completion (game 16310)

Seeds: `debrief_started`, `sharma_visible`, `network_isolated`.
Played: Sarah's briefing (visitor card arrives in the tray, `card_id` ravi_rfid_card), door ward_7 to it_security_office (interact, enter), door to major_incident_room, talk to Priya, "I'm ready", five questions answered, "That's everything, thanks".
Result: PASS. `POST /conclude` fired from the credits event. Game row: status `completed`, `mission_concluded_at` set, `conclusion_gated?` false, `unlockedRooms` = ward_7, it_security_office, major_incident_room. Score 13, because the run skipped most of the mission; the gate cares about the room record, not the score.

## 2. Forged conclude, room never unlocked (game 16311)

From the browser page (real session cookie and CSRF token), in-page fetches only: GET room/major_incident_room, POST objectives/tasks/<id> for all 20 tasks, POST /conclude.
Result: PASS (refused).
- `GET room/major_incident_room` returned 403 "Room not accessible". A fresh live game has `unlockedRooms` = [ward_7] only.
- 14 of 20 task POSTs returned 200 (the rest 422, among them `attend_debrief`, which needs Priya met).
- `POST /conclude` returned 200 with `success: false`, `missing: ["evidence:roomUnlocked:it_security_office"]`, `status: in_progress`, `missionConcludedAt: null`.
- Game row: `in_progress`, not concluded, `conclusion_gated?` true, `score_breakdown[:conclusion_gated]` true, score 48, `unlockedRooms` still [ward_7].

Note on gap D: the live GET above was refused because that forger skipped the step the client takes at every door, `POST /unlock` with `method: unlocked` for the room it is walking into (the server logs "Door is unlocked in scenario data, granting access" and records the room). The request tests send it, so their forger does reach Priya and complete `attend_debrief`, and the gate still refuses the conclusion (test run, 11/11). This live run did not repeat that variant.

## 3. ICO-deadline path (game 16312)

Seeds: `ico_deadline_missed`, `network_isolated` (the 45 minute timer is not waited out).
Played: Sarah's briefing for the card, the rfid door, the second door into major_incident_room.
Result: PASS. On entry Priya's forced debrief opened by itself (person-chat at knot `start`, "I'm Priya, NCSC incident management"). Completed through the five questions. `debrief_complete` true, status `completed`, `mission_concluded_at` set, `conclusion_gated?` false, `unlockedRooms` includes it_security_office (the door was passed).
