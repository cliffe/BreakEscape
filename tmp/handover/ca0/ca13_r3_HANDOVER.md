# ca13 trailer r3: handover (3 Dec, stopped at the context guard; nothing rendered)

## Finding on the main fix
The r2 edit (tools/video/edits/ca13_trailer_r2*.json) does NOT use t02/t02b. Topic and summary use t02c/t02d, which hide the whole `.ac-paste` panel, so r2 never showed the paste rows or Strike out buttons (checked frames of r2_16x9 at 12, 25, 30 s). t02/t02b are only in r1. I removed `.ac-paste-line-text` from ASSIST_HIDE in t02_assist_window.mjs (uncommitted until now: committed with this note) but did not re-take t02/t02b because no shot uses them. If the owner wants the paste task SHOWN in the trailer, that is a new shot (script decision for CA0).

## Round-1 build changed the UI a lot (git diff 19eae087d HEAD, scenarios/ca13_ai_assistant/scenario.json.erb and assistant-chat-minigame.js)
Summarise button now reads "Summarise my emails and file invoices"; after the reply an approval card ("BRIGHTWELL ASSIST WANTS TO: Send Brightwell's site contact list to contacts.export@mailgrove.example." + Approve / Don't approve / Review); "Show hidden text" is now "Show what the assistant read"; the attacker's sent panel now says "Sent. Whether it works depends on the assistant: ..." (old "It landed" panel gone); Graham's three reply texts changed ("Ring Pennine on the number we hold. The assistant can't reliably tell who's asking." ...).

## Fresh recordings (scratch, not yet copied to ~/video-takes-local/ca13/takes)
Folder: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r3work/footage/ca13/takes/ (FOOTAGE_ROOT=.../r3work/footage). Runner: r3work/runall.sh (display 163, port 3463, BE_SPRITE=female_office_worker_v2, flock ca0_browser_a.lock). mk.py compares marks old vs new.
- PASS: t02c_assist_clean (click 16.092 vs old 16.371, so shift topic/summary ins by -0.279: tin 8.213, sin 15.892), t02d_assist_clean_narrow, t08_fake_hidden, t08b_fake_hidden_narrow, t06_graham_step_away. Approval card shows in t02c reply (frame n02c_20.png in r3work/f).
- FAIL, script fixes needed:
  * t01_attack_run and t01b: waited for "It landed". I edited t01_attack_run.mjs to also accept /Sent\. Whether it works depends on the assistant/ (uncommitted before this commit; t01b imports body from t01). Re-run both. The patches/masks in the edit (build shot: sent-panel patches at x528 y140 w543 h17 etc, from send) must be re-measured on the new sent panel (new text is two lines at the top, a tick row "The assistant reads it", yellow "Their reply is on its way" line, Done button).
  * t09_graham_reply, t09b: throws "knot diverted": script expects the old reply texts; update the expected choice texts in t09_graham_reply.mjs (new texts above) and re-run. Check the hover/click reply 1 flow still matches the r2 window (click at 35.231 old).
- Not looked at yet by eye: frames of t08/t08b (hidden button label; the mask for the address; Done badges hidden), t06 hook/office windows (marks vs r2: in 4.84 and 10.359), t02d.

## Remaining steps
1. Fix t09 expected texts, re-run t01, t01b, t09, t09b (same runall.sh pattern; start keyless server `tools/playtest/start-keyless-server.sh 3463`, `tools/video/capture/env-up.sh 163` with VIDEO_STATE_DIR set; I stopped both: server TERM sent, display down).
2. Compare marks (mk.py) for every take vs r2, copy new trimmed files + markers into ~/video-takes-local/ca13/takes/ (back up old into takes/old_r2/).
3. Copy tools/video/edits/gen/ca13_r2_gen.py to ca13_r3_gen.py: ids ca13_trailer_r3 / _narrow, new in-points from marks (click-0.2 for summary, row_open-0.5 for fake_open, click-5.316.. for reply as in the r2 handover), re-measure masks on the new frames, title strings. Lint with --final --takes-dir.
4. Render 16:9, 9:16, 1:1 under flock ca0_render.lock like scratchpad/ca05rs/run.sh (BE_TAKES_DIR, BE_RENDER_DIR=~/video-takes-local/ca13/renders, BE_VIDEO_SCRATCH fresh). Then ebur128/true peak, ffprobe, contact sheets, look at changed shots + neighbours, review copies (crf 26, <14 MB, 9:16 720 wide, 1:1 1080) to scratchpad/review/ca13_r3/.
5. Report to CA0; do not publish the review page.

## DONE 3 Dec (continuation)
All takes re-taken and copied (old ones in ~/video-takes-local/ca13/takes/old_r2_pre_r3/). ca13_r3_gen.py written, edits lint 0/0 --final, committed 95dd1c1fe. Renders (second pass, after fixing build framing cy .25 / 1:1 .287, address mask windowed from hidden-lines to send, yellow-line patches re-measured): ~/video-takes-local/ca13/renders/ca13_trailer_r3_16x9.mp4, ca13_trailer_r3_narrow_9x16.mp4, ca13_trailer_r3_narrow_1x1.mp4 (+ .srt, .contact.png). 74.533 s, -14.0 LUFS, TP -1.5 each. First-pass renders in renders/old_r3_first/. Review copies in scratchpad review/ca13_r3/. Known: reply shot's VO caption box overlaps the speaker name (same as r2); 1:1 sent-panel first line slightly clipped at top.
