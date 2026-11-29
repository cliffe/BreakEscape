# Avatar retakes (default cliffe_schreuders visible -> female_office_worker_v2), 28 Nov 2026

Source: takes_ca12/ca15/ca20 + ca17 handovers, CA_RESUME, docs/video/takes_ca*.md avatar sections. Only ca12 t24 was re-checked by frame (contact sheet: bearded man bust "playtest" at 10-11 s, small figure in room 0-3 s and 14-20 s). The rest rely on the recorded visibility ranges in the docs (trimmed clock). All missions offer female_office_worker_v2 (grep of scenario.json.erb); none skipped for that.

Priority (sizeable avatar screen time):
| ep | take | what shows | status |
|---|---|---|---|
| ca12 | t24_studio_door | chat portrait (bust) 9.7-11.8 s; room figure 0-3.3, 14-20.7 | queued 1 |
| ca13 | t06_graham_step_away | room, standing right of Graham 3.7-20.7 s | queued |
| ca13 | t09_graham_reply, t09b_graham_reply_narrow | room 0-0.65, 3.6-21 s | queued |
| ca15 | t11b_drop | room 2-3 s and 28-52.6 s; own portrait "playtest" 25.9-27.9 | queued |
| ca15 | t09c_nilesh_tell_it | room 0-3 s, 12 s on | queued |
| ca11 | t01b_yusuf_monday_bark, t09_yusuf_finished | stands right of Yusuf, whole take | queued |
| ca12 | t17r_kit_bag | default avatar until Put it on (~10 s), then male_telecom_v2 | queued |
| ca07 | t01r_graham_call | right of kiosk, 16:9 window (t06/t06b excluded: other agent) | listed only |
Minor (under ~1 s, or not seen after panel opens; not re-taken unless time): ca13 t02c/t02d/t08/t08b (0-0.7 s), ca15 t16 (0-1 s), ca16 t04_concern_form (room 0-1 s), ca07 t02c/t02d/t04c (0-0.65 s), ca08 t02_first_hour / t06_anjali_inside (default avatar in frame, extent not documented), ca03 t02_call (extent not documented).
Not showing the avatar: ca12 t22/t23 (hi-vis courier), ca17 kiosk takes, ca20 t10 (chat shots), ca15 t19 (sprite hidden), ca13 t01/t07 and ca01-ca06/ca09/ca10 (already recorded with female_office_worker_v2).

## Results
Runs on display :151, keyless :3456, BE_SPRITE=female_office_worker_v2, backups in ~/video-takes-local/<ep>/takes/pre_avatar_2811/. run.sh/batch scripts: scratchpad/av/ (run.sh, batch1.sh, batch2.sh). Runs 1-3 were not under ca0_avatar.lock (asked for later); the first run overlapped a ca07 t01r run (harmless, restore order checked).

| ep | take | check | drop % | A/V off ms | len s (old) | avatar frame | result |
|---|---|---|---|---|---|---|---|
| ca12 | t24_studio_door | pass | 0.16 | -48/-40 | 18.4 (21.1) | office worker in room 0.8 s and portrait 8.6 s, **label shows "playtest"** | PASS avatar; FAIL name rule, re-take needed (script now sets Player). Marks shifted: chat-opened 3.86 (was 5.81), pick 8.33 (10.47), chat-closed 11.92 (14.59), end 17.96 (20.70); re-key the edit |
| ca13 | t06_graham_step_away | pass | 0.45 | -77/-67 | 20.04 (20.04) | office worker beside Graham at 12 s | PASS (marks about 0.45 s earlier: look_up 3.28, bark1 4.91, bark2 10.40, end 19.53) |
| ca13 | t09_graham_reply | pass | 0.08 | -30/-32 | 39.0 (40.8) | not framed (marks only) | PASS avatar; name label unchecked; script now sets Player, re-take needed. choice-click 35.5 (37.11), end 38.53 (40.29) |
| ca13 | t09b_graham_reply_narrow | pass | 0.08 | -25/-53 | 40.17 | not framed | PASS avatar; name unchecked (ran with the t09 change possibly applied) |
| ca15 | t09c_nilesh_tell_it | pass | 0.48 | -67/-67 | 18.64 (12.87) | not framed | PASS avatar; length changed a lot (old 12.87), re-key marks; script now sets Player, re-take needed |
| ca15 | t11b_drop | pass | 0.06 | -40/-43 | 51.07 (52.57) | not framed | PASS avatar; **own portrait label "playtest" 25.9-27.9 in old take, re-take needed**. t11b_drop_v1.* untouched. New marks: drop_click 34.89, drop_land 34.91, pickup (picked_up) 43.86, find bubble "Someone's dropped a memory stick. Whose is this?" 43.83 to 46.58 (2.75 s; old take 42.86 to 47.88, 5.0 s), second bubble 46.58 to ?, end 50.61. Find bubble much shorter: edit window pc_line + 3.16 needs checking |
| ca11 | t01b_yusuf_monday_bark | pass | 0.29 | -37/-45 | 9.47 (9.67) | not framed | PASS avatar (not viewed) |
| ca11 | t09_yusuf_finished | pass | 0.54 | -62/-87 | 16.54 (16.70) | not framed | PASS avatar (not viewed) |
Not re-taken (budget): ca12 t17r_kit_bag, ca07 t01r_graham_call (ca07 agent), minor takes listed above.
OUTSTANDING: re-run t24, t09, t09b, t09c, t11b under flock ca0_avatar.lock with the setPlayerName change (tools/video/takes/lib/lib.mjs), and view a frame for the label "Player".
FINAL restore 28 Nov 23:59:38: demo user sprite female_hacker_hood_v2 (read back under ca0_avatar.lock; sprite-restore-14454.txt left alone, not mine).

## Pass 2 (29 Nov 2026)

Display :151, keyless :3456, BE_SPRITE=female_office_worker_v2, each run under ca0_render.lock, ca0_browser.lock and ca0_avatar.lock (sprite read before and after each run: female_hacker_hood_v2 both times). Backups: the earlier pre_avatar_2811 copies were kept (cp --update=none; ca03 t02_call backed up this pass). t11b_drop_v1.* and t11b_drop_v2.* untouched (md5 checked after the run); only t11b_drop.* was replaced. The player name was set to "Player" in the page (setPlayerName) in every take; the marks `player-name` show was "playtest" now "Player".

| ep | take | check | drop % | A/V off ms | len s (pass 1 / original) | frame check | result |
|---|---|---|---|---|---|---|---|
| ca12 | t24_studio_door | pass | 0.16 | -35/-53 | 19.04 (18.4 / 21.1) | room 1 s: office worker; chat 9.0 s: label "Player", office worker bust | PASS |
| ca13 | t09_graham_reply | pass | 0.08 | -48/-35 | 38.70 (39.0 / 40.8) | room 5 s office worker; chat 36 s label "Player" with the echoed choice | PASS |
| ca13 | t09b_graham_reply_narrow | pass | 0.08 | -25/-32 | 38.80 (40.17) | chat 36 s label "Player", office worker | PASS |
| ca15 | t09c_nilesh_tell_it | pass | 0.16 | -68/-62 | 18.47 (18.64 / 12.87) | room 1 s and 8 s office worker; the chat shows only Nilesh's label (no player label in this take) | PASS |
| ca15 | t11b_drop | pass | 0.06 | -37/-40 | 51.44 (51.07 / 52.57) | own portrait (about 24 to 29 s) label "Player", office worker bust; room frames office worker | PASS |
| ca12 | t17r_kit_bag | pass | 0.25 | -48/-48 | 11.44 (12.80) | office worker walks to the kit bag, dialog, then yellow hi-vis courier; no name label can show (no chat), so no setPlayerName added | PASS |
| ca03 | t02_call | pass | 0.04 | -48/-30 | 84.10 (88.64 original, no avatar) | room 0.5 s office worker; call screens show no player name | PASS |

Key marks, trimmed seconds (new, then pass 1 or old in brackets):
- t24: chat-opened 4.115 (3.86; 5.81), pick 8.653 (8.33; 10.47), chat-closed 12.469 (11.92; 14.59), end 18.564 (17.96; 20.70).
- t09: choice-click 35.231 (35.5; 37.11), player-echo 35.25, end 38.248 (38.53; 40.29), chat-open 29.167, choices-shown 29.18.
- t09b: chat-open 29.293, choice-click 35.298, end 38.348.
- t09c: line-start (Nilesh, whole line) 9.125, line-end 16.465 (7.34 s), second line starts 17.032, chat-closed 17.518, end 18.018.
- t11b: picked_up 43.243, bubble "Someone's dropped a memory stick. Whose is this?" 43.22 to 46.733 (3.51 s; pass 1 43.83 to 46.58; original 42.86 to 47.88), second bubble "I'll just plug it in and see whose it is." 46.733 to about 50.97, drop_click 36.471, drop_land 36.721, take end 50.973 (pass 1 50.61). Note: the take starts about 1.6 s later than in pass 1 (menu_open 35.763, walk_end 35.405).
- t17r: dialog up 4.878 (5.53), click "Put it on" 8.579 (9.23), wear-confirmed 8.722 (10.04), sprite-changed 8.728 (10.07), toast hidden 10.976, end 10.976 (12.34). VID2 note: sprite changes 0.15 s after the click now.

### ca03 t02_call: no message_sent blip on call choices
New t02_call marks, with the old take (pre_avatar_2811) in brackets. Edit in-points re-keyed from the edit (ca03_r2_gen.py `gp` values 51.823, 55.356, 59.64, 64.28, 76.671), anchored on the voice marks where the shot has lines:
- hold_vs:staff 50.393 (53.653); in 48.563 (51.823), anchored on hold_vs (menu-anchored 48.618).
- pages_open:staff 51.854 (55.306); research in 51.904 (55.356).
- accept_vs 57.226 (60.913); accept in 55.953 (59.64).
- offer_vs 61.581 (65.374); dodge in 60.487 (64.28). menu_dodge 64.953 (68.837), dodge_click 66.854 (70.738).
- payoff_vs 73.077 (77.271); lands in 72.477 (76.671). reset_click 72.05 (76.094), payoff_end 83.329 (87.746), take end 83.655.
Every shot sits 3.3 to 4.4 s earlier than the old take, so the edit (ca03_r2_gen.py) needs these seven in-points changed (not done here); the dialogue `lines` windows inside each shot are relative and unchanged.

Sound evidence: the page logs every Phaser sound play (t02_call.mjs, marks `sfx:<key>`; `sfx-log` mark): 3 plays in the whole take (footsteps once, ui_confirm twice at the end), message_sent count 0. Audio check (message_sent.mp3 as a template, normalised cross-correlation against the take audio in the 1.25 s after each choice click): old take peak 1.000 at +0.04 to +0.14 s after every one of the 8 choice clicks (open_morning, one_second x3, answer x3, dodge, reset); new take 0.000 to 0.035 (noise) after every click. So the blip is gone.

FINAL restore 29 Nov: demo user sprite set to cliffe_schreuders (the owner's own selection, per CA0), read back under ca0_avatar.lock.
