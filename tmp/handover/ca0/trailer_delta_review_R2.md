# Delta review round 2, re-timed CA trailer scripts (ca20 r8, ca12 r10, ca13 r8, ca15 r11, ca07 r8)

Reviewer: Sonnet 5.5, 27 Nov 2026. Round 1: `tmp/handover/ca0/trailer_delta_review_R_retime.md` (596870278). Rules: `docs/video/recipes/ca-trailer-rules.md` at HEAD. Reviewed only the diffs of af7aa05a3 (ca20), 551e89922 (ca12), 9a8eb03d4 (ca13), 9d3187950 (ca15), 1a539c15c and 9b4eabaea (ca07), plus the lines they touch. Line numbers are the script files at HEAD.

Counts: ca20 B0 M0 m3; ca12 B0 M0 m4; ca13 B0 M1 m1; ca15 B0 M0 m2; ca07 B0 M0 m1. Total B0 M1 m11.

Arithmetic: every moved beat, cut, lead, tail, ceiling and close split in the five diffs was recomputed and is right (details per script). The one major is a conceptual error in ca13's M18 fix, not a sum.

## Answers to the three specific questions

**(1) Does the game draw the ca13 assistant reply at 16 px?** Yes, at HEAD. `public/break_escape/css/assistant-chat-minigame.css`: `.ac-reply-text` (line 77) sets no size and inherits the minigame container's `font-size: 16px` (`minigames-framework.css:27`, GNF grid commit bc1125462, 19 Nov); the hidden line `.ac-hidden-text` sets `font-size: 16px` itself (line 103); the intro, notes and title are 16 px too. The takes were recorded on 25 Nov, after the 19 and 20 Nov GNF commits. The existing `t01` marker (`hidden-lines`: two line boxes 18 px tall, 700 px wide for 95 characters) is consistent with 16 px pixel-font type; I could not prove the size from that alone, so it goes on the measure list. So:
- The script's premise ("13 to 14 px type", ca13 line 237) does not match the game's CSS. Probably a figure from before the GNF snap.
- A take-only stylesheet that sets the reply to 16 px reproduces what the game already draws. It does not breach M15's "nothing drawn that the game does not draw", but it is redundant. Drop it, keep the computed-size log.
- If the dry run does show 13 to 14 px, the stylesheet WOULD show a size the game does not draw, and the right fix is then an inset at a whole-number scale of 3 or more (13 x 3 = 39 px), or a game font-grid bug report, not a stylesheet.

**(2) Is "inset scale 2 on top of output scale 2" within M15?** The stacking does not exist. `CaInset.tsx` (line 25 to 29) draws the inset at `at.scale` output pixels per SOURCE pixel (`bw = src.w * at.scale`, `scale(at.scale) translate(-src.x, -src.y)` on the take frame). M15's "scale 1.5 to 4 by lint" is therefore measured from the take frame, and scale 2 passes lint and is an integer. But at 16:9 and 1:1 (zoom 2) and 9:16 (zoom 1.125 on a 1080 px frame) the shot already prints one source pixel as two output pixels, so an inset at scale 2 is the same size as the picture beneath it. The "52 to 56 px" claim in line 237 double-counts. Text that is 13 to 14 px prints at 26 to 28 px with or without the inset; text that is 16 px prints at 32 px with or without it. The inset adds a duplicate panel over the caption zone and no size. See ca13 M1.

**(3) Are the ca20 and ca12 lead/tail exceptions justified in the script?**
- ca12 Lorna (line 177, lead 0.069 s): yes. The cause is stated (the previous line's subtitle holds to 16.508 s, so the in cannot move earlier), it is a cast line, the tail is 1.181 s. One correction, ca12 m3 below (frame rounding).
- ca20 hook (line 113, lead 0.1 s, tail 0.575 s): partly. The reasons are given (end of the sentence, next voice 0.2 s into v1, about 0.775 s of air) and a costed alternative (6 beats, +0.655 s, 71.690 s total, lead 0.2, tail 1.129; recomputed, correct) is written down. But the main reason, that the window "cannot open earlier without the pause after 'minute,'", is a claim about a pause nobody has measured, and the paragraph ends "if CA0 declines the exception ... Not applied", so it is a proposal and not yet an accepted exception. See ca20 m1.

## Status of each R1 finding

| R1 finding | Status |
|---|---|
| ca20 M1 9:16 hook crop | Fixed correctly: cy 0.555556 = 600/1080, window y 120 to 1080, x 1066 to 1606 (0.695833 x 1920 = 1336, plus or minus 270). Burned fallback "A password typed into\nthe wrong Wi-Fi page." counts 21, 21. Mask kept. Residual: ca20 m2, m3 |
| ca20 m1 chip name | Fixed (lines 36 and the beat table row; the two remaining mentions, lines 412 and 437, are history rows and say so) |
| ca20 m2 stale "ten unvoiced lines" | Fixed (the "Not checked" list) |
| ca20 m3 hook lead and tail | Written as an exception with an alternative; see answer 3 and m1 |
| ca20 m4 v22 stop estimate | Moved to "Measure at take/edit" (line 445 on) with a pass rule; v23, v25, v26, v27 stops added. Correct |
| ca20 m5 M3 read columns | Fixed. All 26 read figures recomputed (rate = words x 0.57; stops = words x 0.495 + 0.3 per stop): correct. The note that the rate read exceeds the max clip for v21, v20a, v23, v26, v27 is right and every measured clip is inside its max |
| ca12 m1 tailgate bubble | Fixed in the script (lines 216, 230 and the Bark bubbles paragraph, t23 spec). Residual: the "scale 2" claim is conditional on the framing table (line 281: an aspect that does not fit drops to 1); see ca12 note under m4 |
| ca12 m2 9:16 bar for lorna/door_reply | Fixed as a fallback plus measure. Residual: ca12 m4 |
| ca12 m3 Lorna figures | Fixed. 16.51 + hold 0.296: 3.793 + 0.296 = 4.089, correct; speech 57.997 to 60.836, 1.181 s before the cut at 62.017, 2.581 s before 63.417: correct. Residual: ca12 m3 |
| ca12 m4 flip and same_trick | Fixed as R1 proposed, arithmetic correct. New stale text: ca12 m1 |
| ca12 m5 close timing vs Probe 2 | Fixed (stills at three aspects before the first render, listed under Measure) |
| ca13 m1 topic cut off the hit | Accepted and recorded (line 13). Arithmetic confirmed: v1 needs 6.112 s, open is 10 beats (6.316 s), a 3-beat hook (1.895 s) is shorter than Graham's 2.019 s sentence |
| ca13 m2 two `only` ceilings | Fixed: 70.105 - 64.158 - 0.3 = 5.647; margin 0.895; `cta` 74.526 - 70.305 - 0.3 = 3.921, margin 0.873. Correct |
| ca13 m3 cast bubbles | Fixed (spec 10, lines 321 and 332). Residual: ca13 m1 |
| ca13 m4 M18 | NOT correctly fixed; see ca13 M1 |
| ca13 m5 M3 conditions | Fixed: transcripts "checked", listen pending, reserves named (v26 "There's a line you can't see." 6 words, v22 "Then send it." 3 words). Pending a listen, which is on the list |
| ca15 m1 v43 lead | Fixed, arithmetic correct (below) |
| ca15 m2 tag 0.9 | Fixed, correct (below). Residual: ca15 m1 |
| ca15 m3 chip read time | Accepted with a stated reason (no free beat, role line also spoken, option costed). Allowed by R1's own "or accept and say so". Correct: 14 words / 3.1 s = 4.5 w/s |
| ca15 m4 Nilesh 9:16 | Fixed with burned cues, counts right (25; 27, 19, 28), words 5 + 13 = 18. Residual: ca15 m2 |
| ca15 m5 Joanne bubbles | Fixed (lines 6, 34, section 6, t19 and t11b rows). Correct |
| ca07 m1 leads | Fixed and arithmetic correct (below) |
| ca07 m2 bubble | Fixed (box 460 wide in a 540 window, 40 px each side, correct; fallback burned caption). Residual: ca07 m1 |
| ca07 m3 pick bar | Fixed as a measure (line 323 on) with a fallback caption of 26, 26 characters, correct |

## ca20 r8 (docs/video/scripts/ca20_trailer_script_r8.md)

Arithmetic: hook 3.275 s = 5 beats of 0.6549; 0.1 + 2.60 = 2.70, tail 0.575 (0.325 at the 2.85 s limit); fallback 6 beats 3.929 s, tail 1.129, total 71.690 s: all correct. No cut, split or ceiling moved. Beat table, VO table, take windows and close fields agree.

- m1. Hook exception rests on an unmeasured pause and is not yet accepted (line 113). The window opens 0.1 s before "a password" because an earlier open would put the end of "minute," in the cut, but the pause length is not measured (line 452 puts `clause_start` and `clause_end` on the list, not the gap before). If the gap is 0.2 s or more the lead can be 0.2 s at no cost to the earlier clause, though the tail would then be 0.475 s; if it is under 0.1 s the 0.1 s lead is already a risk. Fix: add the gap before "a password" to line 452 with the pass rule below, and have CA0 take or decline the 6-beat alternative (line 113 already says it is CA0's call). Do not call it "accepted" until then.
- m2. 1:1 hook not checked for bar width. Line 284 limits the width worry to 9:16 (540 px) and says "16:9 and 1:1 are unchanged". The 1:1 window is 1080 px wide (x 795 to 1875 at cx 0.680208, zoom 1) and the bar text is a 115-character line; it may be wider than 1080 px or off-centre. Fix: add 1:1 (and 16:9) bar text width to the `t10` measure at line 449; an aspect that fails keeps the burned caption and mask as 9:16 does.
- m3. Framing "Text out" column contradicts the new decision. Line 284's column still says the subtitle bar "must be in frame in every aspect", while the Decision in the same row masks it in 9:16. Fix: "in frame in 16:9 and 1:1; in 9:16 only if the frame check passes, else masked and replaced by the burned caption".

## ca12 r10 (docs/video/scripts/ca12_trailer_script_r10.md)

Arithmetic (period 0.68151 s): flip b49 to b54 = 33.394 to 36.801, 3.408 s; v24 33.594 to 35.802, window 3.207, tail 0.999, max clip 2.908; blue card b54 to b58 = 36.801 to 39.527, 2.726 s; v7 37.001 to 38.633, tail 0.894; same_trick b58 to b65 = 39.527 to 44.298, 4.771 s; v25 starts 41.009 (lead 1.482), ends 43.049, tail 1.249, max clip 2.989; frames 1002, 1104, 1186, 1329 all round correctly. Net beats: +3 (open, red, blue), -3 (watch 1, flip 2): correct. Every cut from b65 unchanged. Table, VO table, takes (`t21r` 3.408, `t12r` 4.771) and the "Net zero" line agree.

- m1. Stale lead text for v25. Beat table row 11 (line 55) still says "**v25**, 0.8 s after the cut" and line 11 says "v25 keeps its 0.8 s lead". It is now 1.482 s after the cut (39.527); the absolute start 41.009 is unchanged. Fix both lines.
- m2. v1 lead is 0.1 s and does not need to be (lines 11, 46, 78, 121; missed in R1). 0.2 + 5.112 = 5.312, tail 0.822 s in a 6.134 s window, still at least 0.8 s. M17 asks for 0.2 s. Fix: v1 start 3.608, end 8.720, tail 0.822, max clip 5.633, window 5.933; update the changes list and row 2.
- m3. Lorna in-point lands one frame early (lines 60, 177, 317). 16.51 s is frame 495.3. At 30 fps frame 495 is 16.500 s, which still shows the previous subtitle (holds to 16.508 s). Set the in to frame 496 (16.533 s): lead 0.046 s (speech 16.579), take window 16.533 to 20.303 = 3.770 s, hold 0.319 s, total still 4.089 s. State the 0.046 s lead as the accepted exception.
- m4. The 9:16 `cy` 600 fallback is unchecked for the figure (line 289 on, the masks paragraph). Moving the window to y 120 to 1080 drops the top 120 px that the chosen cy 490 (y 10 to 970) kept; Lorna's and Camila's heads may be cut. Fix: add "the speaker's head is inside y 120 to 1080 at cy 600, else that aspect keeps the burned caption". Same for the `tailgate` bubble: line 281 allows an aspect to drop to scale 1, where a 16 px bubble prints at 16 px and fails the 32 px test, so the "scale 2 in all three aspects" sentence (line 216) is conditional and should say so.

Observation, no count: `flip` now carries about 12 words (heading plus v24 caption) in 3.408 s, 3.5 words a second, after `same_trick` was relieved. R1 proposed it and the heading is read while the voice plays, so it stands, but check it on the first render.

## ca13 r8 (docs/video/scripts/ca13_trailer_script_r8.md)

Arithmetic: `only` ceiling 5.647 (70.105 - 64.158 - 0.3), clip 4.752, margin 0.895; `only` ends 68.910, printed words stay 1.195 s; `cta` starts 70.305 (0.2 after the split), 1.395 s after `only` ends, ends 73.353, tail 1.173, ceiling 3.921, margin 0.873: all correct. No cut moved. The Close, batch paragraph (line 99), VO table and measure list agree on 5.647.

- **M1. The M18 fix for the hidden line is wrong, and the reply fix rests on a false premise** (line 237). (a) The game draws the reply and the hidden line at 16 px (answer 1), so "13 to 14 px, printing at 26 to 28 px" is unsupported and the injected 16 px stylesheet is redundant. (b) The M15 inset at "integer scale 2 ... prints at about 52 to 56 px" double-counts; an inset at scale 2 is the same size as the shot beneath it (answer 2). If the type is 16 px, M18 is already met at 32 px and no inset is needed; if it is 13 to 14 px, scale 2 gives 26 to 28 px and fails the same way, so the inset would need scale 3 or more. (c) The inset is a duplicate panel over the caption zone, and it has no entry in the `build` Framing row, no per-aspect position and no `voPos` decision. Fix: take the inset out; have the `t01`/`t01b` dry run and the `t02c`/`t02d` take log the computed font size of `.ac-hidden-text` and `.ac-reply-text`; pass if at least 16 px source (32 px out at scale 2). If it measures under 16, record a game font-grid bug (CSS already says 16) and, for `t01`, use an inset at scale 3 or more from the `hidden-lines` box (x 543 to 1243 wide takes 2100 px at scale 3, so crop to the first line's clause), or retake `t01` after the game fix. Do not restyle the reply below what the game draws.
- m1. Header status is stale. Line 20 says "Three takes are still to record" (`t02c`/`t02d`, `t08`/`t08b`, `t09`/`t09b`); the new spec 10 (line 321) adds a `t06` retake with the bubble visible, so there are four. Fix: add `t06_graham_step_away` to line 20 and to the take list.

## ca15 r11 (docs/video/scripts/ca15_trailer_script_r11.md)

Arithmetic (frame boundaries 1535, 1629, 1762): blue card b81 to b86, 5 beats 3.158 s (window 3.133 from frame 1535); v43 51.367 to 52.975, tail 1.325, max clip 2.633; inbox b86 to b93, 7 beats, 4.42 s, v46 54.500 to 57.380, tail 1.353, max clip 3.933; 6 + 10 + 12 + 5 + 8 + 10 + 10 + 8 + 7 + 5 + 5 + 7 + 12 + 13 = 118; b93 and every later cut unchanged. Close: `tag` 0.9 puts v44 at 67.200 (frame 2016), words on screen with the voice; ends 3.468, CTA 4.3, tail 0.832; chips 0.9 to 4.0 = 3.1 s (frames 2016 to 2109). All correct. Rows 10 and 11, section 3, section 2 frame list and the beat-11 take window (4.42) agree; the 6-beat fallback (3.789 s, "the seventh goes to the close") is consistent.

- m1. Stale and loose close text. Line 100 ("Why the close has 13 beats") still says the chips are on from 1.0 s and have 3.0 s; line 420 (owner question 1) says "for 3.0 s". Both are 0.9 s and 3.1 s now. Line 150's option also says taking a beat from the 10-beat email shot "moves every cut from b41 on"; the shot starts at b41, so the cuts that move are b51 onward. Fix the three.
- m2. The 9:16 Nilesh fallback does not say what happens to the part of the game's bar still in the crop (line 344). The 9:16 window is y 60 to 1020 and the bar is y 850 to 1080, so y 850 to 1020 of it shows, half-cut, under the burned cue. M11 forbids doubling. Fix: "in 9:16 the burned cues come with a mask over the visible part of the bar (y 850 to 1020 of the source), as ca20 does". The cue timings are right (speech at 0.2 s into the shot, so clip time plus 0.024 s).

## ca07 r8 (docs/video/scripts/ca07_trailer_script_r8.md)

Arithmetic (period 0.42135 s): v1 3.149 to 8.261, cut 9.270, tail 1.008 (1.009 unrounded), window 6.120, max clip 5.820; `cta` 68.459 to 71.507, cut 72.472, tail 0.966, window 4.013, ceiling 3.713; plate 10 beats 4.213 s. No cut moved; no other stale number found (the old 3.049, 68.359, 1.108, 1.066, 3.813 appear nowhere). The bubble fit (460 px in a 540 window, 40 px each side) is right.

- m1. The fallback burned cue points to the wrong place (line 239, after 9b4eabaea). It says "the cue text is in the earlier round's script, r7". The 28-character cues are already in r8 itself (lines 181 to 187, "`.srt` only") with their times. Point to those lines so the fallback is self-contained.

## Consolidated retake and measure list for VID2

Pass rules are written so a Haiku run can apply them without judgement.

| Take or item | What to record or measure | Pass rule |
|---|---|---|
| ca20 `t10_zainab_wifi` (new) | In 9:16 (x 1066 to 1606, y 120 to 1080), 1:1 (1080 wide) and 16:9: the subtitle bar's x extent and text width; Zainab and the corner chip box; the gap of silence before "a password" and `clause_start`/`clause_end` (`silencedetect`, -40 dB) | Bar text whole inside the window: drop that aspect's burned caption and mask. Else keep both. Zainab and chip inside y 120 to 1080 at cx 0.695833. Gap before "a password" at least 0.2 s allows lead 0.2 (tail then 0.475, so CA0 decides 6-beat) |
| ca20 v22, v23, v25, v26, v27 | `silencedetect` stop between the two sentences | v22 stop at or before 22.267 s (the pick), else set the pick to the take's mark; every second cue has a measured start |
| ca12 `t23_tailgate` (new) | Yusuf's bubble box, text height (source px), on-time from `line-start`, per aspect; the framing scale chosen per aspect | Whole line shown, up while the line plays (at least 1.5 s), text at least 16 px source at scale 2 (32 px out). Pass: drop that aspect's burned caption; fail or scale 1: keep it |
| ca12 `t14_lorna_noblame`, `t24_studio_door` (door_reply) | 9:16: bar text width and box vs x 1060 to 1600; head position at cy 600; in-point frame for Lorna | Bar whole at cy 490: leave. Else cy 600 if the head is inside y 120 to 1080 and the bar text fits 540 px; else burned caption. Lorna in = frame 496 (16.533 s), no earlier line visible in the first frame |
| ca12 close (`ca.timing` {0.6, 1.0, 1.1, 1.2, 1.4}) | Stills at stage 1 and stage 2 in 16:9, 9:16, 1:1 on the real edit list | No overlap, nothing clipped, `only` words on screen by 63.417 s |
| ca12 `t21r`, `t12r` | Window against the take holds: flip 3.408 s, same_trick 4.771 s | Hold at least window + 0.1 s from the in; computed font sizes at least 16 px |
| ca13 `t01` / `t01b` (existing) and `t02c` / `t02d` (new) | Computed font-size of `.ac-hidden-text` and `.ac-reply-text`; reply box and line heights per aspect; hidden-line box from the `hidden-lines` mark | At least 16 px source: M18 met at scale 2, no inset, no stylesheet font rule. Under 16: raise a game font-grid bug and use an inset at scale 3 or more (never 2); reply still fits the window and clears the caption footprint |
| ca13 `t06_graham_step_away` retake (hook, office) | Graham's bubble box, text height, on-time per aspect (16:9 x 328 to 1288, y 540 to 1080; 9:16, 1:1 x 520 to 1060); office 18 words over 7.9 s | Whole line shown (check it fits 540 px wide, and its top is not above the window), up through the speech, at least 32 px out. Pass: drop that aspect's five burned cues. Fail: keep them |
| ca13 v22, v26 | Listen | Sounds unhurried and transcript word for word; else swap in the reserve ("Then send it.", "There's a line you can't see.") |
| ca13 `t08` / `t08b` | Card text sizes (sender, subject, body, hidden-line) | At least 16 px source |
| ca15 `t19_kettle_hook` (beat 1) and `t11b_drop` (9b) | Joanne's bubble box, text height, whole-line, on-time, per aspect; for `t19` the frame the bubble leaves | Whole line, up while she speaks, at least 32 px out: drop that aspect's burned caption. `t19` bubble gone by the beat 2 in-point (mark + 2.79 s) |
| ca15 `t09c_nilesh_tell_it` | Bar box and text width in 9:16 (x 958 to 1498, y 60 to 1020) and 1:1 (540 square) | Whole text inside: no burned cue, no mask. Else the two burned cues (25; 27, 19, 28) plus a mask over y 850 to 1020 of the source in 9:16 |
| ca15 `t06b_inbox_list` | Panel height, row rectangle and font size; 4.42 s window | Text at least 16 px source; the inset clears the chip by at least 2 px |
| ca15 close | Stills at stage 1 and stage 2 in three aspects with `tag` 0.9 and the 5-beat and 7-beat cuts | No overlap with the halves still moving at 0.8 s; chips on screen 3.1 s |
| ca07 `t01r_graham_call` (hook G1, office G2) | Bubble box, text height, whole-line, on-time per aspect (16:9 x 288 to 1248; 9:16 and 1:1 x 318 to 858); bubble top vs window top y 450 (5 px margin) | Whole line, at least 32 px out, up through G2's 6.1 s. Pass: no burned cue. Fail: the 28-character cues in r8 lines 181 to 185 |
| ca07 `t06` / `t06b` (pick) | Subtitle bar x extent and on-time against x 1060 to 1600, y 100 to 1060 (9:16) and x 790 to 1870 (1:1) | Bar whole in the window: no burned caption. Else the reply caption "You're right. I'll hang up\nand ring them both myself." |

## Assumptions

- Assumption: the 25 Nov take dates in `~/video-takes-local/ca13/takes` mean `t01` was recorded on a build with the 19 and 20 Nov GNF commits; I did not check which commit the take ran on, so the 16 px reading of the existing take is inferred from the CSS and an 18 px line box, and is on the measure list.
- Assumption: CaInset's `at.scale` means source px to output px as the component code says; I did not run a lint or render to confirm.
- Assumption: "bubble text at least 32 output px" in M11 applies at the source text size times the output scale; no bubble size was measured anywhere.

## R2 fixes applied (27 Nov)

All findings applied to the five scripts, one commit each. This consolidated table stays the VID2 list. Rows changed by the edits:

- ca20 `t10_zainab_wifi`: the hook is now 6 beats (CA0 ruling): window 3.929 s, lead 0.2 s, tail 1.129 s, clause pass limit 2.92 s. The gap before "a password" must be at least 0.2 s (below that, the lead is the gap and CA0 decides). The "tail then 0.475, so CA0 decides 6-beat" clause is gone. The bar-width measure now covers 16:9 and 1:1 as well as 9:16; an aspect where the text is not whole keeps the burned caption and mask.
- ca20 v22 stop: at or before 22.922 s (the pick is on beat 35 now, was 22.267 s on beat 34). Every ca20 time after the hook moved +0.655 s; total 71.690 s, close starts 58.941 s, split beat 102 (66.800 s), music fade out 69.190 s.
- ca12 `t14_lorna_noblame`: in-point frame 496 (16.533 s), lead 0.046 s, take window 3.770 s plus hold 0.319 s; speech in the cut 57.974 to 60.813. 9:16 head check at cy 600 added. `t23_tailgate`: scale per aspect is conditional, scale 1 keeps the burned caption. ca12 v1 now starts 3.608 s (0.2 s lead, tail 0.822 s).
- ca13 `t01`/`t01b`/`t02c`/`t02d`: the 16 px check replaces the inset and the stylesheet font rule. Under 16 px is a game font-grid bug, not a take fix (CA0 ruling). The `t06` retake is counted as the fourth take.
- ca15 `t09c_nilesh_tell_it`: the 9:16 fallback now includes the mask over y 850 to 1020 (as the row already said). Close chip text is 0.9 s and 3.1 s.
- ca07: no row changed (cue pointer only).
