# ca18 r2 build, handover 1 (29 Nov, stopped at the context guard)

## Done
1. **TTS voiced and trimmed** (Sulafat, gemini-3.8-flash-tts, en-GB, style as ca16; `tools/video/scripts/narrate.rb` then `trim_vo.py`, no preroll). Trimmed clips in `~/video-takes-local/ca18/vo/Sulafat_v2/trim/`:
   - v12 "Attackers try one password firm-wide. Weak ones open." 4.992 s, gate 4.56: FAIL; one re-roll 4.680 (scratch only), still FAIL.
   - **v12r** "Attackers try one password firm-wide." 3.504 s: pass (gate 4.56). USE v12r (script reserve; caption "Attackers try one password" / "firm-wide."; lose "Weak ones open", v6 carries it).
   - v15 1.920 s (gate 2.28) pass. v16 3.744 s (gate 4.56) pass. v17 4.368 s (gate 5.70) pass.
   - Cue ends with v12r: cue 9.50 + 3.504 = 13.00 (tail to the 15.00 cut is longer: M17 may trim topic). Table in `docs/video/ca_final5_vo_manifest.md` (ca18 section).
2. **Take scripts written** (not yet run successfully): `tools/video/takes/ca18/t02c_roster_narrow.mjs`, `t05r_lorna_question.mjs`, `t05rb_lorna_question_narrow.mjs`. t02c pins `.epr-gs-root` scrollTop so "Who works here" is at the top and asserts the top note is above the region at every step; steps pressed by `button.click()` in `page.evaluate` at 280 ms. t05r keeps the bubble on, records L1 then the :1065 bark and ask cue/toast, then 2.3 s; marks listed in the file header. Neither has been dry-run: expect to fix selectors.

## Not done
- No take captured. My capture queued on `ca0_browser.lock` behind other agents (take19.sh, etc.) for 15+ min; I killed my queued job (PIDs 739616/739618) at the stop so nothing runs unattended.
- Edit (`tools/video/edits/gen/ca18_r2_gen.py`, edit JSONs wide and narrow), lint, renders, review copies, contact sheet checks: not started.

## How to run (scratch helper, recreate)
`$SCR/runtake.sh <take> "<new-game flags>"` = `VIDEO_STATE_DIR=$SCR/vstate147 tools/video/capture/env-up.sh 147` (exits non-zero if env 147 already up; carry on) then the BE_DISPLAY=147 BE_PORT=3456 ... run-take.sh line from the brief with record opts `"--hide-hud --zoom-step 1"`. Run it as `flock $SCR/ca0_browser.lock $SCR/runtake.sh ...` under `run_in_background`, not `&` inside a Bash call. t05r/t05rb flags: the stepAway seed in `tools/video/takes/ca18/_ca18.mjs` SEEDS (`--set` words, JSON no spaces). Output goes to `~/video-takes-local/_v3stage/ca18/takes/`; copy into `~/video-takes-local/ca18/takes/` after proving sprite (marker file `player-sprite`) and frames.

## Edit notes for the next agent
- Model: `tools/video/edits/gen/ca11_r3_gen.py` (build(narrow), wide to 16:9, narrow file for 9:16 and 1:1) and `ca18_trailer_r1(.json,_narrow)` for the hook/ama_flip/alerts (masks patch from card-open: wide {832,268,575,205,#242c48}, narrow {862,300,445,260}) framings and `ca-close`. Script's shot table, scale table and "Marks and picture" in `docs/video/scripts/ca18_trailer_script_r2.md` give every in/out; pin frames by full decode (`select=eq(n\,N)`), never `-ss` before `-i`.
- VO files: v1,v2,v3,v4,v5,v6,v8b from `~/video-takes-local/ca18/vo/Sulafat_v2/trim/`; v12r,v15,v16,v17 new; `only`,`cta` from `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/` with `onCard:"hide"`.
- Lint: `node tools/video/remotion/scripts/lint-edit.mjs <edit> --final --takes-dir ~/video-takes-local/ca18/takes`. Never modify lint-edit.mjs.
- Render: `flock $SCR/ca0_render.lock env BE_TAKES_DIR=... BE_RENDER_DIR=... BE_VIDEO_SCRATCH=<fresh dir> nice -n 19 tools/video/remotion/render.sh <edit> <aspect> --final`; review copies crf 26 per `.claude/skills/video-review/SKILL.md`.

## Doubts
- v12r loses "Weak ones open" (the script allows it, M4); script text and captions for v12 need the reserve caption. Total length may change (M17).
- env-up.sh on 147 may report "already up" (a vstate147 pidfile exists from an earlier agent); that is fine if display :147 and server :3456 respond.

## Commit rules
`git add -- <paths>` (`-f` for tmp/), `git diff --cached --stat`, `git commit -m ... -- <paths>`; no -A, globs, amend, stash, reset, checkout; no attribution.
