# ca08 caps A handover (t02_first_hour, t06_anjali_inside), 28 Nov, stopped at ~155k tokens

Worktree b-ca-trailers-next, branch video/ca-trailers-15-01. Scratch: scratchpad/cap08a/ (SP=/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad).
Driver: $SP/cap08a/drive.sh dry|real <take_id> "<new-game flags>" (DISP default 181; env-up, run-take.sh ca08_after_the_click, env-down; dry -> $SP/cap08a/dry, real -> ~/video-takes-local; BE_DRY=1 set because BE_SPRITE must not be set, so spriteCheck is lenient; the player shows the default avatar: tell CA0).
Run wrapper: unset DISPLAY; nohup flock $SP/ca0_browser.lock timeout 1500 $SP/cap08a/drive.sh dry t02_first_hour '--set episode_e8_after_the_click_state={"done":["brief"]}' > $SP/cap08a/dry_t02.log 2>&1 &   then wait on that PID.
t06 flags: '--set kit_defend_done=true'.

## Done
- Scripts written and committed (not yet run to a pass): tools/video/takes/ca08/t02_first_hour.mjs, t06_anjali_inside.mjs (headers state the spec timeline, marks, asserts).
- t02 dry run STARTED (wrapper PID 1935348, log $SP/cap08a/dry_t02.log, results in $SP/cap08a/dry/ca08_after_the_click or dry/ca08/takes). Result not read: check it first. A Remotion render for ca17 (PID 1898196) was running at start (load 12): wait for it to finish (pgrep -af 'remotion|render.sh' empty) before any REAL capture.

## Design notes for the next agent
- t02: scroll hold = capture-phase document scroll listener (scrollTop reset to target inside the scroll event) plus a rAF sampler that marks painted frames off target (scroll_off). Absolute scheduling: read click = scroll_set + 7.8 s; rule hover starts act-read + 3.4 s, click +4.2; reply hover starts act-rule + 0.5, click act-rule + 1.31; target set at act-reply + 2.1 (copy button bottom + 6 px vs root client bottom); copy hover starts target + 0.77, click act-reply + 3.67; phone hover starts act-copy + 4.5 (hold released then, scrollIntoView nearest), click +0.8; reset hover starts act-phone + 1.0, click +0.8; end hold 6.0 s. Snap marks `snap:<moment>` carry every box (root, bezel, hana, clock, rows, notes, actions, closeX, end panel). Asserts the end heading and counters 60/1/1/1/1/never (throws after the hold).
- Things the dry run must show (script "Confirm in the dry run"): copy button box and scroll target (about 32), I1/I2 box edges and the "Two more things to do." note top, I3a/I3b boxes (rule row, reply row), X boxes per layout, end panel button patch box (y 668 to 724) and its colour, scroll_off count (expect 0), measured intervals (mark `intervals`).
- t06: walks to Anjali, throws unless the first voiced line is 2211702f "Left to run"; marks a-left-start/end, a-inside-audio-start/end from the voice watcher; `bar-geometry` + frame:bar-top at eaef20ca audio start + 0.19 s (bar top about y 848 expected; the band colour must be sampled from the extracted frame); no input until audio start + 10.5 s, then closeBeforeMenu. After capture: silencedetect (-40 dB, d 0.15) on the trimmed audio for the speech onsets; shot is audio start + 0.085 to + 9.91 s.
- Edit docs/video/takes_ca08.md rows only for t02_first_hour and t06_anjali_inside (another agent adds t04b/c/d); move nothing needed (no replaced takes of these ids exist; old t02_attack_run/t03 stay).

## Still to do
1. Read dry t02 result (check.json, markers). Fix script if it threw. Then dry t06 (flags above). Record all measured dry values.
2. Real captures, serial, FOOTAGE_ROOT=~/video-takes-local, check-take pass, trim; Read frames at hour-up, after-read, after-rule, after-reply, target, after-copy, end panel (t02) and at a-inside start + 0.1 / + 9.9 (t06) via tools/video/scout/extract-frames.sh.
3. Add rows to docs/video/takes_ca08.md; commit by explicit path (git diff --cached --stat; git commit -m ... -- paths). env-down when done (drive.sh does it). Report with Assumption lines.
