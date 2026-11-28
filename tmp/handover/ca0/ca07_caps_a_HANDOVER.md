# ca07 caps A handover (t01r_graham_call, t06_graham_pick, t06b_graham_pick_narrow)

Worktree b-ca-trailers-next, branch video/ca-trailers-15-01. Scratch: scratchpad/cap07a/ (drive.sh = env-up on :171, run-take, env-down; `drive.sh dry|real`, TAKES="..." DISP=n; dry writes to cap07a/dry, real to ~/video-takes-local). Wrap each run in `unset DISPLAY; nohup flock .../ca0_browser.lock timeout 1500 drive.sh dry > log &`. BE_SPRITE never set (spec said set it for t01r; run rule says never: the player shows the default avatar, check whether the player is in frame in t01r and tell CA0).

## Done
- Scripts written (committed): tools/video/takes/ca07/t01r_graham_call.mjs, t06_graham_pick.mjs, t06b_graham_pick_narrow.mjs.
- Dry run 1 (cap07a/dry1.log): t06 and t06b PASS (drop 0.09 / 0.08 %, both slates). t01r run failed on its own assertion (below), so no trimmed file.

## t06 dry findings (t06_graham_pick, take clock)
- Chat opens at 25.79 with the G2 line repeated and voiced again (audio ~18.5 s); the answers are listed at once. Script waits for tts quiet, then runs the timeline from `quiet` (25.80). rest 26.84 (hover state shows, color rgb(255,204,68), :hover true), hover-right 30.04, pick 30.16.
- Answers: x 984 w 576, 16 px font in the wide take (the edit scales to 32 output px: check the 2x inset), Say nothing hidden by visibility (box y 978, answers y 820 and 908 unmoved). Bar box 0,945,1920,115.
- FINDING: the reply caption appears 1.54 s after the pick (reply-bar 31.70, same as audio-start 31.70, tts 31.68). Spec wants the bar on with the reply text from pick + 0.31 s. Not met in the dry run. Check whether the reply TTS fetch is the delay (cached clip, 27213 B) and whether a real capture differs; if not, the window (pick - 3.7 s, 7.584 s) shows the bar from pick + 1.54 s and the edit/script needs CA0's ruling (or the pick-to-reply gap changes the "bar on whole shot" claim: bar is the answers' bar until then).
- Reply audio 3.566 s (31.70 to 35.26), call_choice ringback, bar still open 1 s after audio end.
- The narrow take (t06b) marks not yet read: check column-check answerColW <= 540 and portrait/column centre in cap07a/dry/ca07/takes/t06b_graham_pick_narrow.trimmed.markers.json.

## t01r dry finding
- G1 audio 5.03 to 7.72 (clip 2.68), G2 audio 10.54 to 17.29 (6.76 s), tts 200 both. The bubble check for the G1 window failed on one sample (`has:false` at audio start - 0.1 s): the bubble container did not exist yet 100 ms before audio start, or the sampler's `has` is false for a frame. Script now only marks `bubble-check-FAIL:*` instead of throwing (edited, not yet re-run). Re-run the dry, read `bubble-check:g1/g2`, `bubble-geom`, `audio-lens` markers; decide whether the check window should start at audio start (the in-point is speech start - 0.3 s, about audio start - 0.1 s, so the bubble must be up by then: verify by frame).

## Still to do
1. Dry re-run t01r; fix; then real captures (all three, FOOTAGE_ROOT=~/video-takes-local, serial, one flock run).
2. For each: check JSON, silencedetect (-40 dB, 0.15 s) for G1/G2 speech start (t01r) and reply speech (t06): windows hook in = G1 speech - 0.3 (2.949 s), office in = G2 speech - 0.3 (7.163 s), pick in = pick - 3.7 (7.584 s). Frames (Read the PNGs, tools/video/scout/extract-frames.sh): t01r bubble up with the full line at both windows, no "!" cue, no menu, who stands where; t06/t06b answers at 32 output px, hover on the wrong answer 0.4 to 3.2 s into the window, reply bar.
3. Finish sidecars (.take.json, _draft false), add one row per take to docs/video/takes_ca07.md in t05c's format (V, L, in, cut, marks), commit by explicit path (git diff --cached --stat; git commit -m ... -- paths). Another agent edits the same doc: re-read before editing.
4. Report: Assumption lines, hash, per take length, V, L, pass/fail, frame notes.
