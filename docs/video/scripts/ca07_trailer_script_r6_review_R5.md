# Review R5 (sell, truth, silent viewer, timing, combined delta): ca07 trailer script r6

27 Nov 2026. Delta review of `docs/video/scripts/ca07_trailer_script_r6.md` (8ce2309d2) against r5 (`git diff 26bab67f8 8ce2309d2 -- docs/video/scripts/`), the two R4 reviews (`ca07_trailer_script_r5_review_R4_sell.md`, `ca07_trailer_script_r5_review_R4_timing.md`) and `docs/video/recipes/ca-trailer-rules.md`. Scenario lines checked by grep at this branch's HEAD (att `:1066`-`:1080`, graham `:87`-`:98`). The script was not edited. No SecGen file opened. Round 5, so minors only.

**Count: 0 Blocker, 0 Major, 5 minor.**

Verdict: all four sell findings and all seven timing findings are closed by their dispositions. The beat table, every cut, the chip and label lengths and every crop centre recompute. Nothing found would visibly break the cut. The five minors are wording, a missing pass criterion and rows that defer their numbers to the dry run.

## R4 dispositions, row by row

| R4 finding | Closed? | Check |
|---|---|---|
| Sell Major 1, the "live call" is the hook's call | Yes | Beat 10 chip is `THE CALL ON HOLD` (16). "What this cut does" now says two arrivals then Graham's call on hold; beat 10 "how it serves" says "the call from the opening, now with a question"; the T3 paragraph, the chip list (line 221) and the "Closed" line match. grep for `LIVE CALL`, `LATER` and "second, separate call" finds none. The hook bark and the office bark fire from one chain (att `:1066`-`:1080`), so the one-call reading is true. No beat or VO changed, and beat sum and times are as before |
| Sell minor 1, `YOUR TWO ANSWERS` | Yes | `YOUR CALL` (9) in the 16:9 and 1:1 insets; the third option stays hidden (graham `:98`). No leftover |
| Sell minor 2, first-seat balance | Yes | Owner question 8, default leave, revisit after the re-time |
| Sell minor 3, question 7 | Yes | Default is now yes. 170 + 7 = 177 still holds |
| Timing m1, `cy` for hook/office | Yes | `cy` 0.66667 = y 720.004, window y 450-990; 9:16 default y 60-1020. Stated |
| m2, whole-pixel centres | Yes | Recomputed: 0.30625 x 1920 = 588.0, 0.4 = 768.0, 0.26852 x 1080 = 290.0, 0.46296 = 500.0, 0.53704 = 580.0, 0.69271 x 1920 = 1330.0, 0.73148 = 790.0. All within 0.004 px of a whole pixel |
| m3, topic window | Yes | Window y 20-560 at 16:9 and 1:1, y 20-980 at 9:16. Rows y 79-377 give output y 118-714 at scale 2 in all three. Caption footprint starts about y 799 (16:9, 1:1) and y 1421 (9:16); the 72% lines are y 778 and y 1382. Rows clear both |
| m4, black bar in the pick windows | Yes | 9:16 window y 100-1060, inside the chat's y 20-1060. The 1:1 scale-2 fallback is y 520-1060. The scale-1 default has the bars by construction (see minor 5) |
| m5, 16:9 inset | Yes | `at["16:9"]` x 16, right edge 1168, clear of the shoulder at about 1190 |
| m6, 1:1 headless torso | Yes, with a gap | Scale 1 plus inset is now the default, the scale-2 window the fallback, and the open issue is stated. The "first still decides" has no criterion, see minor 5 |
| m7, 9:16 `cx` | Yes | Measured centre of `.person-chat-choices-container`, asserted in the take, 1330 as the starting estimate; x 1060-1600 leaves 10 px each side of 520 |

## New changes checked

**THE CALL ON HOLD.** Reads on from `THE BOSS IS CALLING`, so a muted viewer links the two. It claims no new arrival and does not chain the call to the voicemail. See minor 3 for one wording point.

**YOUR CALL.** Nine characters, upper case, inside M15's 20. It sits beside the chip `HIS VOICE. HIS NUMBER.` without repeating "your". The phone sense and the "your decision" sense both fit. No problem.

**Framing arithmetic (M14).** Output scale = max(outW/sw, outH/sh) x zoom. Source 1920 x 1080. 16:9 at 2 and 1:1 at 2 give 960 x 540 and 540 x 540 windows. 9:16 base scale is 1.7778, so 1.125 gives 2.0 and a 540 x 960 window, and 0.5625 gives 1.0 and 1080 source px wide, as the script states. The hook window x 288-1248 at 16:9 is exactly the 960-px game canvas, so `cx` 0.4 is the only position with no side wings. 9:16 and 1:1 x 318-858 hold Graham (x 548-628). Every window edge is a whole pixel.

**M18.** The pick has no caption over the answers (the reply caption starts at 3.21 s, after the click), so its 72% rule is moot and the 32 px size is what counts: 16 px game text at 2 is 32 in all three aspects. The topic rows pass (above). The narrator captions on build, lands, voicemail and email are covered in minor 2.

**Pick timing.** Take cursor arrives at +1.0 s, moves at +2.9 s, clicks at +3.4 s; the window starts 2.9 s before the click (take +0.5 s). In the shot: rest 0.5-2.4 s, click 2.9 s, inset off at 3.1 s, reply caption 3.21-6.44 s. All consistent with the beat table.

**Beats and lengths.** 7+14+17+7+10+13+7+15+10+17+16+18+17+9 = 177 = 74.579 s. Every cut in the table matches beats x 0.42135. Close split 17 beats = 7.163 s; `only` ends 5.752 s into the close, leaving 1.411 s of chip reading time. The 17 `.srt` cues count (11 narrator, 6 cast).

## 1:1 pick default: scale 1 or the scale-2 fallback

Recommendation: keep scale 1 with the inset as the default. Do not switch to the scale-2 fallback.

- Scale 1 keeps Graham whole for his reply (3.2 s, the one payoff shot) and matches the 16:9 layout, so one pick design serves two aspects. Scale 2 gives the viewer a torso and an empty band while the caption carries the line.
- The cost is two bars of 20 px, 1.85% of the frame each at the top and bottom. They sit at the frame's edge, read as a border, and no text is near them.
- The scale-2 fallback is clean on the answers (32 px natively, no inset, no bar), so it stays as the stated fallback if the still shows a problem.
- The gap is the missing test for "reads badly". Minor 5 gives one.

## Minor

**m1. Graham is called "the centre of both room shots in every aspect", and the table says otherwise (line 182 against the hook/office row).** At 16:9 the window is the full canvas (x 288-1248), so Graham (x 548-628) is left of centre, as the table says. Fix: line 182 reads "the centre of the frame at 9:16 and 1:1, left of centre with his desk at 16:9"; the frame check still stands.

**m2. The build, lands, voicemail and email rows give no centres, no source rectangle and no text size.** M14 asks each 9:16 window to state its source rectangle, and M18's check says the framing table states the text's output size. Those four rows say "2 / 1.125 / 2" and defer to the dry run. The 9:16 window of 540 x 960 is implied but its `cy` is not. Fix: add a starting `cx`/`cy` for each (or "default 0.5, 0.5" where that is the intent), and the 72% line in source pixels (y 450 + 0.72 x 540 = 839 at 16:9 and 1:1 if the window follows the hook's), so the dry run reports against a number.

**m3. `THE CALL ON HOLD` over a shot where Graham has just heard the voice.** Beat 10's first caption is "Sounds just like him.", so the call is live with Graham, and the caller waits on the viewer's answer. "On hold" is close but not exact (the hook's phrase was "on the line"). Optional fix: `STILL ON THE LINE` (18); keep the current chip if CA0's ruling stands. Nothing else in the script depends on the wording.

**m4. The 1:1 (and 16:9) inset position is a guess at the column's y.** The 1:1 inset `at` y 300 is "below Graham's chin", but the narrow take's column sits wherever the stylesheet puts it. If its top is not y 300 the original answers show above or below the inset and the viewer sees them twice, with the cursor in both. Fix: set `at["1:1"].y` from the measured top of the choices container and add that top to the dry run's report list; for 16:9 assert the original column's top is below the inset's foot (y 540).

**m5. "The first still decides" has no pass criterion for the 1:1 scale-1 bars.** Fix: write one. Pass if the chat's own top and bottom edges read as a frame border and the chip and the inset label sit clear of both bars; fall back to the scale-2 window if either bar touches a chip or the inset. One cheap option to log: the take's stylesheet paints the page background to the chat's edge colour so the bars are not black (a take-level style, not an edit-layer drawing; CA0 to rule whether M15 allows it).

## Not checked

- Anything about takes that do not exist yet: the new takes' hover state, the cursor in capture, the column's real width and top, Graham's position on the retake.
- The 16:9 inset against the chip and seat tab positions.
- Close card stills at 16:9 and 9:16 stage 1 and all three stage 2, which the script lists as due before the render.
