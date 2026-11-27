# Take prep ca13 + ca15 (27 Nov): HANDOVER at ~155k tokens. No browser run done yet. No dry run, no measurements.

Worktree: .claude/worktrees/b-ca-trailers-next, branch video/ca-trailers-15-01. Start time epoch 1795795183 (the 10 min wait before the first browser run is over after 1795795783; the background sleep task may have notified).

## Written and committed (not dry-run)
| Item | Script | Commit | Status |
|---|---|---|---|
| ca13 t06 retake (bubble visible, box sampler) | tools/video/takes/ca13/t06_graham_step_away.mjs (+ helpers startBubbleSampler, bubbleReport, ASPECT_WINDOWS in _ca13.mjs) | 08902b12c | written; CA13_HIDE_BUBBLES=1 restores the old hidden take; marks bubble-box (per shown text: first/last epoch, box, text bounds, fits per aspect) |
| ca13 t01 / t01b font measure | tools/video/takes/ca13/t01_attack_run.mjs (mark font-size via hiddenFont) | 08902b12c | written. Note: t01's hidden line is in the MAIL COMPOSER preview, not .ac-hidden-text, so font-size is read from the hidden-line element; .ac-hidden-text/.ac-reply-text are logged if present (they are not on t01's page) |
| ca13 t02c / t02d (new) | tools/video/takes/ca13/t02c_assist_clean.mjs, t02d_assist_clean_narrow.mjs | 3f002ae8d | written; marks font (before/after), reply-box, reply-lines, hidden (x2), title-box, button-box; throws if title/button cut in narrow |
| ca13 t08 / t08b (new) | tools/video/takes/ca13/t08_fake_hidden.mjs, t08b_fake_hidden_narrow.mjs | e6001b67e | written; marks card-font (card, hidden), card-box, button-box, hidden-lines, address-line, hidden x2; selectors .tri-hidden-btn/.tri-hidden-text/.aw-steps are from code, unverified in the live DOM |
| ca15 t09c_nilesh_tell_it | tools/video/takes/ca15/t09c_nilesh_tell_it.mjs | f647b5d67 (fix: bar measured while the line plays, polling window.__voiceEvents) | written, NOT dry-run yet (load gate) | bar box / text width 9:16, 1:1: pending | pending | none yet |

## Not started
- ca15 DONE (written, committed, NOT dry-run): t19_kettle_hook 33be4f4db (prototype, with tools/video/takes/ca15/_kettle.mjs), t11b_drop 8b4eb932e (pass 2 default; env T11B_PASS=1 is the find, hold of Joanne NOT scripted), t06b_inbox_list 8b4eb932e. ca15/_dry.mjs f647b5d67. ca15 close stills: needs render. Audio measures: needs capture.
- ca15 NEXT (ca15 agent handover, 27 Nov): run `scratchpad/run1.sh <take id> "<new-game flags>" "--hide-hud --zoom-step 1"` (path: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/run1.sh; it waits for the load gate, makes a game with BE_SPRITE, runs _dry.mjs on :3456 into scratchpad/dry_<id>/, restores the sprite). Run it with nohup in the background, one take at a time, order t09c, t19, t11b, t06b. t09c flags: as its header ("--set episode_e15_shadow_it_state=... " list). t06b flags: as its header. t19 and t11b: none. Gate set by CA0: start when 1-min load < 24 or after 20 min. Expect script bugs on first runs (selectors in t06b, bubble/needs API in _kettle.mjs, t19 getState(J).talking shape); fix as follow-up commits, commit before each re-run. Then fill the measurement cells from <id>.dry.json marks (bar-box/fits, bubble-measure*, m18, positions).
- ca13 v22/v26 listen: needs capture (audio). ca13 close: not on my list.

## Dry runs still to do (one browser at a time, port 3456 only, fresh game each via tools/playtest/new-game.sh)
Use tools/video/takes/ca12/_dry.mjs (copy to ca13/ and ca15/ changing nothing but location; header has usage: NODE_PATH=<repo>/node_modules node _dry.mjs <take.mjs> <game url> <out dir> [--hide-hud] [--zoom-step 1]). Seeds are in each script header (ca13 SEEDS in _ca13.mjs).

## Pass-rule reminders
M18: >=16 px source font (ca13 t01/t01b/t02c/t02d/t08/t08b; under 16 = game font-grid bug, report not fix). Bubbles: whole line, up while speaking, >=32 px out (text height x2). ASPECT_WINDOWS: 16:9 x328-1288 y540-1080; 9:16 x520-1060 y120-1080; 1:1 x520-1060 y540-1080 (ca13 hook/office).

## Assumptions
- Bubble screen px from container.getBounds() via cam.worldView/zoom/canvas scale: unverified until a dry run.
- Pointer-rest and 9.0 s idle in t02c follow the r8 spec text.

## ca13 dry-run results (27 Nov, ca13 agent; headless, no capture; harness tools/video/takes/ca13/_dry.mjs 3302e0b3b + timeout fix; NODE_PATH = main checkout node_modules, the worktree has none)
All seven takes ran to the end (ok:true) on fresh games. Screenshots and `<id>.dry.json` (all marks) are in tmp/dry/ca13/ (ignored folder). Two failed attempts were load/server (goto timeout, server down 16:29-16:33), not script bugs. No script edits were needed.

| Take | Measure | Value | Verdict |
|---|---|---|---|
| t01 | hidden line font (mail composer preview, `.mail-compose-hidden-text`) | 16px, 2 lines (y 388-424), address on line 2; `.ac-hidden-text`/`.ac-reply-text` absent on this page | PASS (M18 16 px) |
| t01b | same, narrow | 16px, 3 lines (y 430-484), address on line 3 | PASS |
| t02c | `.ac-reply-text`, title, button, disclaimer font | all 16px; title box 122x18 uncut, button 210x62 uncut; reply box 598x36 (2 lines, y 288-324) inside window (x 632-1288, y 36-1060); idle hold 9.0 s, glide 1.9 s, click at 15.2 s | PASS. Note: `.ac-root` is 1291 px tall (hidden-but-space-taking blocks), taller than the 1040 px window; harmless while hidden stuff stays invisible, but anything scrolled shows blank space |
| t02d | same, narrow (window x 732-1188) | all 16px; title/button not cut; reply 398x54 (3 lines, y 311-365) | PASS |
| t06 | Graham bubble (visible, sampled box in screen px) | Verified against frame screenshot (tmp/dry/ca13/t06_graham_step_away_02_bubble_hidden.png; the frame label is stale, bubble is visible). Hook line G1 (3 lines, one page): box x 434-821, y 545-653 (387x108), text height 108 px (36 px per line out), up 4.36 to 9.85 s. Office line G2 is split into TWO pages: page 1 x 428-827 y 581-677, page 2 x 413-839 y 581-677, text height 72 each, up 9.85 to 18.6 s (about 4.3 s each page) | 16:9 (x 328-1288, y 540-1080): fits, G1 top is only 5 px inside the window; text height >= 32 PASS. 9:16 and 1:1 (x 520-1060): FAIL, bubble runs 86 px (G1) to 107 px (G2) out of the left edge. Office line is never whole on screen at once (two pages): FAIL on "whole line shown" for every aspect. So keep the burned cues for 9:16 and 1:1; 16:9 hook passes, 16:9 office fails on the two-page split. Audio "up through the speech" needs capture |
| t08 | card fonts (sender name, address, time, body, hidden button, hidden text) | 16px each; subject 24px; hidden button 172x54 uncut; hidden text 563x56 (2 lines y 530-566), address line at x 955-1220 y 548-566; panel x 480-1440 y 20-920 | PASS. `.aw-steps` selector matches nothing (null, harmless) |
| t08b | same, narrow (panel x 700-1220) | all 16px, subject 24px; button 172x54 uncut; hidden text 3 lines y 924-978, address line x 752-1017 y 960-978 | M18 PASS, but LAYOUT FAIL: panel bottom is y 920, so the revealed hidden text sits outside the device frame (screenshot tmp/dry/ca13/t08b_fake_hidden_narrow_03_hidden.png) with a blank block under it. Not fixed (a design call): options are hide the attachment pill and verdict space before the press, or crop the edit at y 920 and show the reveal in an inset, or hide rows 3-6 after the card opens (collapses the list about 280 px) |
| v22 / v26 listen | | | needs capture (audio) |

## CA0 rulings on the ca13 dry runs (27 Nov)
- t08b: the revealed hidden text spilling below the device frame is a game layout bug (the frame must wrap its content), not a take choice. A fix to the inbox triage CSS is in progress; re-dry-run t08b after it lands. No take-side hiding or crop.
- t06 Graham bubbles: 16:9 hook G1 passes (drop its burned cue). Keep the burned cues for the 16:9 office line G2 (split over two pages) and for every 9:16 and 1:1 cue (bubble runs past the window's left edge). Rename the stale `frame:bubble-hidden` mark when t06 is next edited.
- ca13 v22/v26 listen and "bubble up through the speech" stay as needs-capture.
