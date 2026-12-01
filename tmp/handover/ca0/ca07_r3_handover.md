# ca07 r3 handover (28 Nov, agent stopped at context guard)

## Findings
- "playtest" is on screen only in the `pick` shot (16:9 and 9:16; 1:1 crops it out or OCR missed it), at about 0:51.3 to 0:53.5 of the r2 cut: the player's speaker label in the Graham chat subtitle bar. OCR of all three r2 renders at 1 fps found no other shot (t05 mail, t01r, t02 etc. are clean).
- Source: not the scenario (scenario player.displayName is "Learner"). `Game#inject_player_preferences` (app/models/break_escape/game.rb ~8295) overwrites scenario player.displayName with the shared DemoUser's PlayerPreference.in_game_name, seeded from the handle "playtest". So it is the test account / new-game tooling.
- Smallest fix chosen: page-only override in the take (no DB, no game row, no preference edit). `tools/video/takes/ca07/t06_graham_pick.mjs` now sets characterRegistry.player.displayName and gameScenario.player.displayName to "Player" before talkTo and logs a `player-name` mark. t06b reuses the body.
- `tools/video/takes/ca05/_ca05.mjs` checkSprite now also accepts key === BE_SPRITE (needed to record with the owner avatar cliffe_schreuders; the shared pref is now mei_lin_chow so without BE_SPRITE new-game picks the hooded hacker, which differs from the r2 portrait).
- "Your call" inset: in the r2 cut it runs 0 to 3.1 s of the pick shot (shot starts 49.719). The player cut-in (black frame) is at 51.333, i.e. 1.614 s into the shot. Set the inset `"to"` to 1.6 for both aspects in ca07_r2_gen.py (both the `ins` dicts, wide and narrow). NOT YET DONE. After the re-take, recompute: the cut happens about 0.03 s before the `pick` mark, i.e. shot-relative 1.65 - 0.03; keep `to` just under the black frame, check frames.

## Done
- Originals of t06/t06b backed up in ~/video-takes-local/ca07/takes/pre_name_2811/.
- Recorder wrapper: scratchpad/rec_ca07.sh <take id> (display :147, port 3456 server already running, BE_SPRITE=cliffe_schreuders, FOOTAGE_ROOT=~/video-takes-local; VIDEO_STATE_DIR scratchpad/vt-ca07; env-up 147 already done, PIDs in vt-ca07/env-147.pids; env-down.sh 147 when finished).
- First re-take (hooded sprite, wrong avatar) was discarded; second failed on checkSprite (fixed). A background chain was started: t06_graham_pick then t06b_graham_pick_narrow (outputs scratchpad/rec_t06.out, rec_t06b.out). Check they finished with pass:true; each overwrites the take files in ~/video-takes-local/ca07/takes/. Verify frame: bearded avatar, label "Player".

## To do
1. Confirm t06 and t06b re-takes (pass, player-sprite mark cliffe_schreuders, player-name mark). Marks moved: read `pick`, `audio-start`, `audio-end` from the new trimmed.markers.json.
2. In tools/video/edits/gen/ca07_r2_gen.py (pick block): update `pin = pick - 1.65` and `rs,re = audio-start - pin, audio-end - pin` with the new marks (old: pick 32.211 / audio 34.409 to 37.335 for t06; t06b 32.150 / 34.409 to 37.343), and inset `to` as above. Run `python3 tools/video/edits/gen/ca07_r2_gen.py`. Edit ids stay ca07_trailer_r2*; consider whether the owner wants r3 ids (render files then ca07_trailer_r3_*; review copies are named ca07_r3_<aspect>_review.mp4 either way).
3. Lint (command in brief), render with scratchpad/r17/rend.sh as the template (copy to r07/rend.sh with ca07 dirs: BE_TAKES_DIR=~/video-takes-local/ca07/takes, BE_RENDER_DIR=~/video-takes-local/ca07/renders), all inside flock on scratchpad/ca0_render.lock. 16:9 from ca07_trailer_r2.json, 9:16 and 1:1 from ca07_trailer_r2_narrow.json.
4. Checks: ffprobe length, ebur128 (13.9 to 14.1 LUFS, TP < -1), contact sheets 0:45 to 0:58, OCR for "playtest" again (tesseract --psm 11 on 1 fps frames at 1x; 2x neighbour-scaled frames missed it).
5. Review copies to scratchpad/review/ca07_r3_<aspect>_review.mp4 (spec in brief).
6. Commit gen + take scripts + takes doc note (docs/video/takes_ca07.md row for the re-take) with explicit paths.
7. env-down.sh 147; do not touch the :3456 server (not mine).

## Gotchas
- DemoUser pref sprite is mei_lin_chow now; BE_SPRITE switches it for the run and run-take restores it (ok).
- OCR scan scripts and frames in scratchpad/ocr.
