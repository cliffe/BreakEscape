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

# Handover 3 (29 Nov, build agent, context guard at ~150k; no generator written yet)

## Decisions made (CA0 rulings applied)
- M17 topic trim: NOT taken. Script table totals 73.43 s (inside 70-75) with v12r (3.504 s, cue 9.50 to 13.00, tail 2.0 s to the 15.00 cut). So no VO table recompute: cues stay as the script's "Narrator fit" table. Report "no trim".
- Toast/"!" on t05r/t05rb: accepted (bubble alone). Captions on Lorna: caption False in all aspects (bubble text is 2x, over 32 px); lines[] kept for the .srt.
- Flip: lint forbids a flip join to/from a card. Use `seam` for blue_card (no flip shot in r2). Check lint says nothing about a missing flip.
- v17 split (silencedetect on v17.mp3: speech 0-1.42/1.59-2.53, gap, 2.82-4.37): audio entry v17 (file, caption False, start 56.98, dur 4.368) plus caption cues v17a "A different password\nfor every account." 56.98-59.60 and v17b "None off the website." 59.78-61.45 (ca17 v12/v12a/v12b pattern). Lorna shot voPos top (all aspects) so cue 1 does not jump; lesson voPos top.
- Durations (ffprobe): v1 5.112, v12r 3.504, v2 2.400, v3 3.792, v4 3.144, v5 4.272, v6 1.152, v15 1.920, v16 3.744, v8b 1.248, v17 4.368, only 4.752, cta 3.048. Cues: v1 3.80, v12r 9.50, v2 15.20, v3 18.20, v4 22.70, v5 26.40, v6 32.45, v15 40.38, v16 43.18, v8b 48.05, v17 56.98, only 63.98, cta 69.58 (only/cta onCard hide, from `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`; others from ca18 trim dir, v12r.mp3 etc).
- Shots (dur): hook 3.60, open 5.70, topic 5.70, red_card 3.00, research 4.50, build 3.70, spray 7.78, ama_flip 6.20, blue_card 2.80, alerts 8.00, lorna 6.60, lesson 5.40, close 10.45 (ca-close single shot: stages.split 6.40, wordmark, only_pos top, only 3 lines, alsoInside "Free breach checkers" / "'New sign-in' alerts" / "Prompts you didn't start", layout {"1:1":{"mark_y":0.14},"16:9":{"mark_y":0.12}}, timing {slide_end .4, shrink_end .8, text .8, url .9, tag 1.0}). Sum 73.43. Music: reuse r1 bed (Gently Decaying Again.mp3, analysis gently_decaying_again_75.json, start 64.356), length 73.43; CHECK the track is long enough (64.356+73.43 = 137.8 s; a `find /` I started to look for the file may still be running in the background, harmless, read-only).
- Source in-points (picture-pinned): hook t01 9.995; topic t02b 33.00; research t02b 13.70; build t02c 26.10; spray t02b 44.27; ama_flip t03 24.76; alerts t04 5.60 (t04b 5.83; patch masks wide {832,268,575,205} narrow {862,300,445,260}, colour #242c48, from 4.57); lorna t05r 11.267 (t05rb 10.934); lesson t02b 54.00. Chips: hook/ama_flip "THE OFFICE" (my pick), open none, research THE PUBLIC WEBSITE, topic/build/spray/lesson THE GUESS LIST, alerts YOUR INBOX, lorna THE OFFICE. Seats: hook/topic/ama_flip/lorna/lesson full; research..spray attack; alerts defend (blue_card chapter defend).

## Framings measured from full-decode stills (zoom = integer output scale: 16:9 zoom z -> zx; 9:16 .5625=1x, 1.125=2x; 1:1 1=1x, 2=2x)
- hook/ama_flip: 16:9 fr(.5,.5,1); 9:16 fr(1270/1920,.444444,1.125); 1:1 fr(840/1920,.5,1). Captions: 16:9 False, 9:16 True (burned, caption_breaks, lines <=28 chars: "Attackers rarely pick one\nperson and crack them."; flip "Now it's your seat, and the\nalerts are arriving," / "some real, some fakes meant\nto finish the job."), 1:1 False (game bar). Masks, 16:9 only: Skip button {x:1378,y:972,w:186,h:68,#161614}; X {x:1868,y:12,w:44,h:8,#000000} + {x:1868,y:20,w:44,h:34,#a89d8c}. 9:16 only: bar sliver masks {x:1000,y:944,w:540,h:20,#1a1612} (hook), {x:1000,y:896,w:540,h:68,#20201c} (ama_flip, bar is taller). Cast lines: hook 0.15-2.92 "Attackers rarely pick one person and crack them." (Ama Owusu); flip 0.15-2.78 and 3.0-5.57 as r1.
- topic: 16:9 fr(.5,(186+180)/1080=.338889,3); 9:16 fr(.5,.5,1.125); 1:1 fr(.5,.5,1).
- research: 16:9 window y 340-700 -> fr(.5,.481481,3); 9:16 fr(.5,.5,1.125); 1:1 fr(.5,.5,1).
- build (t02c): 16:9 y0=240 -> fr(.5,.388889,3) (five addresses end src y 530, caption starts src y0+295); 9:16 fr(.5,.5,1.125); 1:1 fr(.5,.5,1).
- spray: 16:9 fr(.5,.5,3) (y 360-720); 9:16/1:1 as topic. 1:1 inset (src {x:692,y:545,w:536,h:100} at 2x, at {x:4,y:690}) from shot 6.03 to end, no label. (Script's "y 497-587" is wrong: result box is at src y 549-639.)
- alerts: 16:9 (t04) fr(950/1920=.494792,.333333,2); 9:16 (t04b) fr(.5,.5,.5625); 1:1 (t04b) fr(.5,.5,1). t04b panel x 582-1338; lockout rows at src x 622-840, y 114-224. Insets (narrow file only): src {x:620,y:112,w:230,h:112}; 9:16 scale 3 at {x:195,y:70} (top bar); 1:1 scale 2 on src {x:622,y:112,w:218,h:112} at {x:440,y:620} (blank detail pane; 3x does not fit at 1:1), from 0.2 to 8.0.
- lorna: 16:9 (t05r) window x 290-1250, y 330-870 -> fr(.401042,.555556,2); 9:16 (t05rb) fr(.3125,.527778,1.125); 1:1 fr(.3125,.527778,2) (y 300-840 keeps the bubble below the top caption band). Lorna line 0.15-5.14, "Lorna".
- lesson: 16:9 y 488-848 -> fr(.5,.618519,3); 9:16 fr(.5,.5,1.125); 1:1 fr(.5,.5,1) with insets src {x:692,y:716,w:536,h:130} at 2x, at {x:4,y:180}: "REUSED AT WORK" shot 0.33-2.97, "USED NOWHERE ELSE" 2.97-4.20 (scroll at 4.20 moves the rows).
- Cards: blue "You defend the firm", red "You play the attacker", open "Password guessing at scale" / "Merrin & Sallow Architects". Stripe #6b4c9a, seat_labels attack ATTACKER / defend DEFENDER, audio target -14 LUFS, true_peak -1.5, as ca17 gen. Spoiler stubs via sp().

## Captions (<=28 per line) as the script's Captions table; v12r caption "Attackers try one password\nfirm-wide."

## Not done
Everything after the research above: generator, JSONs, lint, commit, 3 renders, loudness, frame checks, review copies. No file written this session except this note.
Model files: tools/video/edits/gen/ca17_r2_gen.py (structure, vo helper v(), json dump) and ca18_trailer_r1.json (music, beat, duck, masks). Scratch stills/helper in SCR/ca18g (fr.sh = full-decode frame grab).

# Handover 4 (30 Nov, build agent)
Done: tools/video/edits/gen/ca18_r2_gen.py, ca18_trailer_r2.json and _narrow.json, committed 861e741df. Lint 0 errors, 6 warnings on each (close 1:1 text 24 px; v4, v6, v8b over 3.0 words/s; v17a/v17b caption only). Music Gently Decaying Again.mp3 is 191.64 s (needs 137.8). Chips: hook THE TRAINING ROOM, ama_flip YOUR INBOX (both as r1), lorna THE OFFICE (script).
Renders: SCR/ca18rs/run.sh runs 16:9, 9:16, 1:1 in turn under ca0_render.lock (scratch dirs ca18rs/a,b,c; logs a.log b.log c.log; status.txt gets one "done <aspect> rc=N" line each). Was still queued behind other agents at hand-off. Outputs to ~/video-takes-local/ca18/renders/ca18_trailer_r2*. Not done: loudness/duration checks, frame views, review copies (SCR/review/ca18_r2_*_review.mp4).
