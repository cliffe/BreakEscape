# ca05 r2 build handover (30 Nov, context limit reached)

## Done
- Six narrator clips voiced and trimmed: ~/video-takes-local/ca05/vo/Sulafat_v2/trim/{t1 3.384, n2 1.152, n1 1.920, n4 2.544, n5 1.752, n3 3.456}.mp3, all inside their gates, no reserves. Manifest section added (docs/video/ca_final5_vo_manifest.md).
- Take scripts committed (1e0e058b7 plus a follow-up): tools/video/takes/ca05/{t02b_research_narrow,t03b_page_builder_narrow_v3,t05c_pages_sso,t05d_pages_sso_narrow}.mjs. t02b keeps the research browser open from setup (the kiosk drops "Open the browser" once three blocks are noted). Helper for running: SCR/rt.sh <take> '<flags>' (flock, display 147, port 3456, FOOTAGE_ROOT=_v3stage). t05 flags: --set episode_e5_signin_pages_state={"done":["brief","osint","build","write","flip"]} --set phish_sso_staff_attempts=1
- All four takes recorded, check pass, copied into ~/video-takes-local/ca05/takes/ (no name clashes, old/ made, nothing moved). Staging copies in ~/video-takes-local/_v3stage/ca05/takes/. Sprite marker female_office_worker_v2 on all four (markers.json player-sprite).
- Stills viewed: t02b (panel x700-1220, y60-1020, news column readable, Noted state lands); t03b v3 (step row hidden, padlock up, preview x ~710-1200 y 225-650); t05c (address on one line, row 1 body line drawn, Padlock/Certificate/Sign in/Try password manager all inside y 110-650 at 2x window; verdicts, tally hidden). t05d NOT yet viewed on stills.

## Pinned screen changes (trimmed mkv, 30 fps, downscaled diff, so +-0.07 s; re-pin the exact frame with a 30 fps full-res diff before cutting)
- t02b: panel CSS applies 0.47; news page first frame 3.47; Noted highlight about 5.9-6.1; take length 9.4 (shot 3.955 s from 3.47 ends 7.425, Noted at about 2.5 s in).
- t03b v3: builder open 2.07; Quayholt 5.97; address 6.7 and 8.07 (check); padlock about 8.7-10.7 (marks lag, view frames); length 16.0.
- t05c: list first frame 5.40; open1 12.50 (list shot = 7.90-12.50); open2 18.73; reopen1 23.97; length 31.4.
- t05d: list 5.63; open1 12.57; open2 18.87; reopen1 24.13; length 31.5.
- The capture draws no mouse cursor. Row 1 has a yellow focus outline from the list's first frame, so n4's "cursor on the chosen address" reads as that outline. Mention as a doubt.

## Open (steps 3-8)
- Write tools/video/edits/gen/ca05_r2_gen.py (pattern: gen/ca13_r2_gen.py; insets and masks pattern: gen/ca08_r2_gen.py lines 29-93 with `ins(...)`, `mk(...)`; close card JSON in the script's "Close card"; base beat/duck from ca05_trailer_r1.json) producing ca05_trailer_r2.json and ca05_trailer_r2_narrow.json. Hook t07_darren_prompt, niamh t04_niamh_flip with burned caption, t02_attack_run send/reply, t03_page_builder_v3 for topic/build at 16:9, narrow take for 9:16/1:1, all per the script's shot table, scale table and cue table.
- Window rects must be re-measured on the new stills (script marks them "verify on stills"). 9:16 research: whole panel y 90-1050 per CA0 ruling; actual panel is y 60-1020, so use the real y.
- Lint (0 errors both), commit explicit paths, render 16:9, 9:16, 1:1 (narrow edit for the last two) with the flock/BE_* command, check duration, loudness (-14 LUFS 13.9-14.1, TP < -1), contact sheet, frames at cards/padlock/address/close, banned words, review copies crf 26 under 14 MB at SCR/review/.
