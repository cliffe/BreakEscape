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
