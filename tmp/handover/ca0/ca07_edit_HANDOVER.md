# ca07 trailer r2 edit: handover (28 Nov, edit agent 1, stopped at ~155k tokens)

State: generator and both edit JSONs written, lint --final 0 errors / 0 warnings, committed. NOT rendered yet. Stills checked for 16:9 and 9:16; 1:1 stills came out as placeholder checkerboards (see gotchas) so 1:1 is unchecked.

Files: tools/video/edits/gen/ca07_r2_gen.py (writes ca07_trailer_r2.json for 16:9 and ca07_trailer_r2_narrow.json for 9:16 and 1:1). Beats x 0.42135, total 74.579 s, VO per the r10 VO table (ca07 trim + ca_batch only/cta), seat labels SCAMMER/FINANCE, cast lines have no burned caption (lines[] feed the .srt only).
Tooling change: lint-edit.mjs allows a second defend chapter card if it has "lesson": true (the lesson card follows blue_card; r10 needs both); test added in tests/ca-lint.test.mjs (35 pass).

Env: cd tools/video/remotion; export FOOTAGE_ROOT=~/video-takes-local BE_TAKES_DIR=~/video-takes-local/ca07/takes BE_RENDER_DIR=~/video-takes-local/ca07/renders BE_VIDEO_SCRATCH=/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r07/scr; nice -n 19 tools/video/remotion/render.sh tools/video/edits/ca07_trailer_r2.json 16:9 --final (then _narrow.json 9:16, 1:1), one at a time. Stills: node scripts/stills.mjs <edit> <aspect> <outDir> --edges [--only id].

Fixes already made after stills: hook/office cy 0.611111 (bubble clear of chip); voicemail 16:9 cx 0.5; lands 16:9/1:1 cy 0.394444 (window y 156 crops the yellow "Your message has gone" banner; kept in 9:16, window cannot clear it); pick 9:16 now zoom 0.5625 (Graham stands at x 1230-1600, right of the answer column x 700-1220, so a 540 window cannot hold both) with a scale-2 inset at {x20,y1560} in the lower band; 1:1 inset at {x20,y770}.
Not yet re-viewed after these fixes: 16:9 hook/office/lands/voicemail/pick (inset appears from 0.2 s, scale-in), 9:16 pick, all 1:1.

Open checks: 1:1 stills (rerun stills.mjs for 1:1 with env set; the first run showed placeholders, maybe sync-assets/public/takes state: rerun `node scripts/sync-assets.mjs --takes-dir $BE_TAKES_DIR` first); end card stills all aspects (close first/mid/last, plate); chips vs inset; text >= 32 px; no "Break Escape"; then renders, ffprobe vs 74.579, ebur128 (-14, 13.9-14.1, TP < -1), contact sheets. 9:16 voicemail/email windows show the list partly cut at top (accepted). 16:9 topic has black side bars (panel is 560 wide; accepted per takes row).
Departures from r10 for a takes row: pick window in = pick - 1.65 (CA0), so the cursor rests 1.55 s then clicks at 1.65 s (r10 said 3.2 s rest, 3.7 s click); reply cue times computed from silencedetect; 9:16 pick at 0.5625 + inset instead of 1.125.

## Update (28 Nov, edit agent 2)
- 1:1 checker stills cause: other missions' sync-assets runs replaced remotion/public/takes. Wrap every sync/stills/render.sh in flock .../scratchpad/ca0_render.lock.
- 1:1 close card: mark_y 0.14 -> 0.07 (f527bd83c); only/label/chips now ~40 px in 1:1, 16:9 ~40, 9:16 ~32.
- 16:9 topic kept at 1x (panel is ~560x960, 2x or 1.5x would clip).
- Renders in ~/video-takes-local/ca07/renders/: ca07_trailer_r2_16x9.mp4 (74.567 s, -14.0 LUFS, peak -1.2 dBFS), ca07_trailer_r2_narrow_9x16.mp4 (74.567 s, -14.0, -1.4), srt files, contact sheets; both sheets clean.
- 1:1 render (ca07_trailer_r2_narrow_1x1.mp4) was still running via scratchpad/r07/render.sh when this agent stopped; measure it and view its contact sheet.
