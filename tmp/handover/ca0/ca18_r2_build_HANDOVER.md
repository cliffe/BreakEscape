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

# Handover 2 (29 Nov, context guard)

## Done: all three takes captured, checked, copied
Runner (scratch, no env-up): `$SCR/rt18.sh <take> "<flags>"` (SCR = the session scratchpad; recreate from handover 1 minus the env-up line), seed text in `$SCR/seed18.txt` (= SEEDS.stepAway in `_ca18.mjs`). No script fixes were needed: all three ran first time, so no script commit. Files are in `~/video-takes-local/ca18/takes/` (also `_v3stage/ca18/takes/`). All checks pass (drop 0.3 / 0.15 / 0.47 %). Sprite: `player-sprite` marker `female_office_worker_v2` in each; frames show the blonde player in white shirt.

**t02c_roster_narrow** (trimmed, 31.4 s). Full-decode picture times (row-diff of the 1170-1240 px strip): Names row 25.700, pattern 26.067, five addresses 26.400, 26.700, 27.033, 27.400, 27.733 (catherine..dani), four words 28.133, 28.467, 28.833, 29.100. So **in 26.10, out 29.80 (3.70 s)** per the script rule (in = 0.3 s before first address). Panel x 692-1228, "Who works here" at the top, top note out of view (take asserts it), no passphrase, no banned words (still at 29.1 viewed). 16:9 window: addresses end about y 570; set on stills.

**t05r_lorna_question** (19.57 s): L2 bubble up from picture 10.97 (n=329); L2 audio audible 11.417 to 16.409 (silencedetect on the trimmed audio; cached clip 5.448 s). **in 11.267, out 17.867 (6.60 s)**. **t05rb_lorna_question_narrow** (19.2 s): audio 11.084 to 16.075; **in 10.934, out 17.534 (6.60 s)**. Bubble shows the whole line (bubble-pages whole). **Finding:** no toast and no "!" ask cue is visible in the recorded frames (toast only in the DOM mark; --hide-hud hides it; the bubble tail pulses only). The script says keep both. Doubt: ask the caller whether to accept (bubble carries the question) or re-record without hiding toasts. The R3 m2 caption question then resolves easily: nothing in the top band, so v17 cue 1 may enter at 56.98.

## Verified picture times in t02b (full decode, n = t*30, stills viewed)
13.70 People page "Noted"; 18.20 Contact page noted; 33.00 and 38.70 topic frames (list at foot, banned note out, 4 candidates waiting); 44.27 spray in (Calderbank tried); 52.05 "3 of 5 accounts opened"; 54.00 lesson in (three rows waiting); 56.97 "did not work"; 58.13 and 59.40 scroll/flip. All match the script table. Frames are in the old scratchpad `ca18f/`.

## Not done
Edit (`tools/video/edits/gen/ca18_r2_gen.py`, wide and narrow JSONs), lint, renders (3 aspects), loudness checks, contact sheets, review copies. Model: `tools/video/edits/gen/ca17_r2_gen.py` (build(narrow); close preset with `stages.split` 6.3 -> ca18 6.40, wordmark, only/alsoInside chips per script "Close card"); ca18 r1 JSON for hook, ama_flip, alerts masks, seat chips (new chips: THE PUBLIC WEBSITE, THE GUESS LIST, YOUR INBOX, THE OFFICE). Shot table in the script gives every duration; replace v12 by v12r (3.504 s; caption "Attackers try one password" / "firm-wide."); the topic out and M17: cue 9.50+3.504 = 13.00, shot 9.30-15.00 may be trimmed (R2 m2: v12r + 0.2 + 0.8 = 4.5 s topic, then total about 72.2 s, still >= 70). If the topic is cut to 4.50, every later cue shifts -1.2 s; recompute the VO table and `onCard:"hide"` for only/cta. Wide file uses t02b (narrow panel, 16:9 scale 3) for topic/research/spray/lesson, t02c for build, t04 for alerts, t05r for lorna; narrow file uses t04b and t05rb.
Gotcha: the scratch rm guard blocks `rm -f dir/*`; use fresh directories.
