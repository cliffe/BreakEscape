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
