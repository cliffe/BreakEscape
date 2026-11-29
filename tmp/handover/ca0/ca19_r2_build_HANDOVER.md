# ca19 r2 build handover (29 Nov, stopped at the context guard)

## Done
- TTS v14 to v21 voiced and trimmed (see manifest section in docs/video/ca_final5_vo_manifest.md). Lengths: v14 4.752, v15 2.016, v16 2.976, v17 2.856, v18 1.632, v19 2.496, v20 3.120, v21 4.800. All fit their slots; v21 exceeds the rate-read estimate (4.56) by 0.24 s but has 1.20 s tail to the cut. Clips live only in ~/video-takes-local/ca19/vo/ (nothing in git, as earlier trailers).
- Take scripts committed c02326fab: tools/video/takes/ca19/t03c_choices_narrow.mjs, t08_restart_notice.mjs, t08b_restart_notice_narrow.mjs.
- t03c RECORDED (pass, drop 0.27%, len 35.4 s, game 14666) in ~/video-takes-local/_v3stage/ca19/takes/ (NOT yet copied to ~/video-takes-local/ca19/takes/). Sprite marker player-sprite female_office_worker_v2. Marks: modal 520 px wide at x 700-1220 (modal-chain-after), intro-proof notScoredVisible false, frame:c3-unpicked optionsVisible false. Stills viewed: beat 3 freeze frames at video 13.2-13.7 s show options, Next choice and hint hidden (so does the "What do you do?" line: it sits in .epr-sbx-options; doubt for the topic crop in 9:16/1:1); frame at 13.9 shows options restored. Beat 1 at 6.6 s: intro gone, "Choice 1 of 4" first. Cosmetic: the modal's x button is clipped at the right edge. Marks lag picture: c3 mark 13.679 vs hidden frames 13.2-13.7, restored by 13.9.
- t08 and t08b were launched in background task bz39efcdg (waiting on flock ca0_browser.lock, then t08, then t08b, FOOTAGE_ROOT=_v3stage, BE_NARROW_PX=520). Check ~/video-takes-local/_v3stage/ca19/takes/t08*.check.json and .trimmed.markers.json; if a take is missing, re-run (command in the brief, seed `--set episode_e19_malware_and_updates_state={"done":["brief","mistake","flip"]}`, hold the lock). t08_restart_notice.mkv was present mid-run.

## To do
1. Copy t03c, t08, t08b files from _v3stage/ca19/takes to ~/video-takes-local/ca19/takes/. Prove sprite from player-sprite marker and frames.
2. R4 on stills; write docs/video/scripts/ca19_trailer_script_r2_review_R4.md: t03c beat-3 freeze (done above, options hidden with proof mark), modal 520 (done), t08 pointer-parked within 0.5 s of row_open (marks), 13.5 s hold (row_open to end), pick_restart y440 edge (measure on t03 frames 5.0-9.3), "Time 15:30" inside the card window on t08/t08b.
3. Edit: write tools/video/edits/gen/ca19_r2_gen.py from ca20_r8_gen.py (structure) and the r1 JSONs (flip, niamh, hook, close). Shot table, framings, captions and cue times are in docs/video/scripts/ca19_trailer_script_r2.md; VO: v1 from ca16 vo, only/cta from ca_batch, v3/v5b/v12 from ca19 Sulafat_v2/trim, new v14-v21. Chip for also: "Allowing what was blocked". Close: ca.only_pos top, wordmark HACKTIVITY/CYBER AWARE, stages.split 6.40, duration 10.45, no tagline. Music Guitar Motif @75.35 length 71.32. Pin every in/out from a full decode. Lint --final --takes-dir ~/video-takes-local/ca19/takes, zero errors.
4. Render 16:9, 9:16, 1:1 under flock ca0_render.lock (command in the brief); check duration, LUFS 13.9-14.1, TP < -1, contact sheet, cut frames, name break of the 31-char episode name, review copies under 14 MB at SCR/review/.
5. Commit explicit paths (-f for tmp/).

## Gotchas
- CA0 message: display 147 is up outside the lock; never run env-up/env-down inside flock ca0_browser.lock (use `9>&-` if restarting outside it).
- Keyless server on :3456 serves this worktree; GEMINI_API_KEY is set in the environment (never print).
- Stale files exist in the scratchpad r4/ folder from earlier sessions; mine are t03c_*.png, h_*.png, hs.png.
