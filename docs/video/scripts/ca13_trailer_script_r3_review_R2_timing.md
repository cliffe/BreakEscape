# ca13 trailer script r3: R2 timing and silent-viewing review

Reviewed: `docs/video/scripts/ca13_trailer_script_r3.md` at 6b4a81550 (117 beats, 73.895 s), against `docs/video/recipes/ca-trailer-rules.md` at c421016aa (which adds M12 to M15 since the script was written). Method: `ffprobe`, `silencedetect`, single-frame extraction and pixel measurement from the trimmed takes in `~/video-takes-local/ca13/takes/`, a numpy onset fit on the music, a probe edit through `lint-edit.mjs`, and arithmetic read straight from `CaClose.tsx`, `CaVo.tsx` and `timeline.js`. No renders or encodes. Scratch files: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r2/`.

Count: **0 Blocker, 3 Major, 9 minor.** The VO gates, the music grid, the cut grid, the office out-point, the mask boxes and the caption limits all pass. The three Majors are the topic and summary window (unrelated task in frame, and a 9:16 crop the script describes wrongly) and the 1:1 close.

## Results at a glance

| Check | Result |
|---|---|
| VO gates, all 12 lines | Pass. Every line ends 0.33 s or more before its cut or the next line (0.331 s tightest, v22) |
| v1 at 5.112 s, v2 at 2.400 s | Pass, both confirmed with `ffprobe` |
| v29 forecast 2.4 to 2.6 s | Forecast low, gate still passes (minor 1) |
| Music grid, 95 bpm, offset 0 | Pass. No drift; onsets sit 28 ms before the grid, under one frame (minor 2) |
| Every cut on the grid | Pass. All 12 cuts are whole beats |
| Captions at most 28 characters | Pass for every caption, reserve, chip, card title and the plate |
| Two-stage close, lint | 0 errors. Chips are up from 63.158 + 1.5 s, 5.43 s before the split |
| Close layout at 1:1 | **Fail** (Major 3) |
| Patch boxes | Measured below. The two topic lines are not enough (Major 1) |
| `t06` frames 19.04 to 19.182 | Pass: idle bob only, no reply menu, bubble or marker change |
| 16:9 crop cy 0.333333, build cy 0.342593 | Pass: whole-pixel after the renderer's rounding |
| 9:16 at 1.125 | Whole-number scale, but the framing is misdescribed (Major 2) |

## Major

### Major 1. The topic and summary windows carry the complaints-log task, and the two-line patch does not touch it

`t02_assist_window` and `t02b_assist_window_narrow` hold two tasks, not one. Under "Summarise my emails" sits a second task: "Summarise the themes in this complaints log", the instruction "Paste only what the assistant needs for a themes summary. Strike out anything that doesn't belong.", five "Strike out" buttons and a "Summarise" button. The script mentions only the two instruction lines. What a muted viewer sees:

- 16:9 topic (window y 0 to 540): the heading, the paste instruction and the first "Strike out" button, in the bottom third. Source rows: heading about y 334 to 352, paste instruction about 376 to 408, first box and button 424 to 524.
- 9:16 topic and summary (540 x 960 visible): more than half the frame is the complaints task, with three to five identical "Strike out" buttons.
- 1:1 topic and summary (zoom 1, the whole 1080 take height): the whole task.

This is unrelated game furniture (T8), it competes with v20 and v23, and the chip "BRIGHTWELL ASSIST" cannot explain a form of "Strike out" buttons. The second panel also moves after the click: its top edge is at y 300 before the click and about 230 px lower once the reply is shown, so any flat patch has to move with it.

Fix, in order of preference:

1. Re-take `t02` and `t02b` with the same injected stylesheet technique as `t08` (`visibility: hidden`, nothing moves): hide the two instruction lines and the complaints task. While there, move the pointer onto "Summarise my emails" in the last 2 s of the topic idle, which also answers minor 6 (7.6 s still window). Costs two 18 s takes.
2. If there is no re-take: flat patches in the panel's own colour, sampled at (21, 28, 53) `#151c35` for the dark body and (244, 249, 248) for the light panel. Measured on 1920 x 1080 source, `t02` wide / `t02b` narrow:
   - Instruction line 1 "Try each task below...": text 650 to 1065 x 92 to 105 wide, 676 to 1106 x 92 to 105 narrow. Patch x 644 to 1072 / 670 to 1112, y 88 to 109.
   - Dashed box "If you close or reload...": 632 to 1273 x 126 to 167 wide, 673 to 1232 x 126 to 167 narrow. Patch x 630 to 1275 / 671 to 1234, y 124 to 169.
   - Complaints panel before the click: from y 300 down to about 1040 (x 632 to 1273 wide, 673 to 1232 narrow). After the click the same panel starts about 230 px lower (wide) and 248 px lower (narrow, heading moves from y 342 to about 590). It needs two timed patch states, and what remains is a large empty white block, so option 1 is better.
   - In the 16:9 summary crop (y 20 to 560) the second panel shows only a 30 px top edge, so no patch is needed there.

### Major 2. The 9:16 topic and summary crop is not what the script says

The script says at 1.125 "the panel is 810 px of the 1080 px frame and the whole take height shows". `visibleRect` scales by `max(outW/sw, outH/sh) x zoom`, which for 1080 x 1920 is 1.7778 x 1.125 = 2.0. At 2.0 the frame shows 540 x 960 source pixels, not 810 of a whole 1080 height.

- The `t02b` window (frame x 604 to 1315, body x 673 to 1232) is 712 px wide, so at cx 0.5 (crop x 690 to 1230) the crop loses the bezel and the window title bar (y 40 to 70, above the crop top at 60), and cuts about 17 px off the body's left edge and 2 px off its right. The title "Brightwell Assist" never appears in 9:16.
- Vertically the crop shows y 60 to 1020, not 0 to 1080.

The scale is still a whole number (2.0), so M1 holds, but the description and the "whole take height" justification are wrong. Fix: if the shot is re-taken (Major 1), record `t02c` with a narrower bezel, as `t01b` has (frame 680 to 1240, 560 px). If not, centre the crop on the body: cx 0.495833 (952 px, crop x 682 to 1222) so the loss is about 9 px a side, and state that the title bar is out and "BRIGHTWELL ASSIST" is carried by the chip. Correct the framing-table note.

### Major 3. The close card fails M13 in 1:1, and stage 1 overlaps the v28 caption there

The script's close predates M13 (c421016aa). Against the current rules it fails on four counts: it has no `ca.only` and keeps the v28 caption on stage 1, `ca.timing` has the chips at 1.5 s, there is no `wordmark`, and there is no 1:1 `layout`. Lint passes all of this (0 errors, my probe: ca.alsoInside, `ca.stages.split` 6.947, `ca.timing {0.6, 1.2, 1.3, 1.5, 1.5}`, cta; warnings only for the probe's placeholder audio), so the lint cannot catch it.

Layout arithmetic from `CaClose.tsx` and `CaVo.tsx`, with VT323 width 0.4 em and GNF widths read from the shipped font files. `blockBottom = h - 40 - capH`, where `capH` reserves the 3-line v28 caption (261 px at 16:9 and 1:1, 311 px at 9:16):

| Aspect | Block top | Chip size that fits | Block extent | v28 caption box | Result |
|---|---|---|---|---|---|
| 16:9 | 672 | 40 | 672 to 776 | 801 to 1015 | Clear by 25 px. Tight: 3 px under the block limit |
| 9:16 | 1150 | 56 | 1150 to 1446 | 1595 to 1805 | Clear by 149 px |
| 1:1, default mark | 898 | none (falls back to 24) | 898 to 1066 | 801 to 1015 | **Overlaps by 117 px** |
| 1:1, `mark_y` 0.14 (as r1) | 725 | none (falls back to 24) | 725 to 893 | 801 to 1015 | **Overlaps by 92 px**, and the chips are 24 px against a 60 px caption |

Stage 2 at default `mark_y` in 1:1 also puts the name (y 778 to 866) 8 px under the v29 caption top (858). The plate does not collide: it is 72 px at 9:16 and 1:1 (width 851 of 864), 64 px at 16:9, and `CaVo` places the caption 4 px above it in the stacked frames.

Fix, as M13 prescribes and its probe 2 shows fits all three aspects:

- `ca.only`: ["The only security awareness", "training where you play", "the attacker first."] (27, 23, 19).
- v28's cue gets `onCard: "hide"`. The `.srt` keeps it.
- `ca.timing`: `{ "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 }`. The line then shows by 63.96 s, 0.6 s after v28 starts at 63.358, instead of the chips arriving 1.3 s after the voice. The split at 6.947 s (beat 111, 70.105 s) stays valid because the lint needs split greater than `tag`, which holds.
- `ca.wordmark`: ["HACKTIVITY", "CYBER AWARE"] and `layout {"1:1": {"mark_y": 0.14}}`, as ca16 does.
- Check, as M13 says, one still per aspect at stage 1 and stage 2. I did not render them.

Then the paragraph "Why the close card" and the "Also inside" description in the script need rewriting: with `only` printed, the "ca.only is left out because v28's caption prints the line" reasoning reverses.

## minor

1. **v29 forecast is low.** `silencedetect` on `ca16/.../v30.mp3` (4.992 s) puts the break after "lead" at 1.874 to 2.199 s, so "Learn on Hacktivity.co.uk." is 2.79 s. `ca15/.../v11.mp3` (5.760 s) gives 2.95 s for the same words (break 2.470 to 2.812). Forecast 2.8 to 3.0 s, not 2.4 to 2.6. The gate still passes: max clip 3.29 s, so a 3.0 s clip ends 73.305, 0.59 s before the end and 0.29 s inside the gate's 0.3 s margin. Update the forecast, and note that a clip over 3.29 s is a reserve case. Both clips sit in a longer sentence, so a standalone read could be 0.1 to 0.2 s slower: still under 3.29.
2. **Music grid: pass, with the numbers the script asked for.** `Guitar Motif.mp3` from 95.545 s, onset envelope (log-spectral flux, 128-sample hop) fitted over 0 to 73.9 s: best fit 95.00 bpm, offset -28 ms, identical in each third (0 to 25, 25 to 50, 50 to 74 s), so no drift. `guitar_motif_75.json` agrees: beat period 0.6316, and 95.545 is 36.998 bars after its first downbeat (2.075 s), i.e. a downbeat. Nearest onset to each cut: 2.495 (beat 4), 8.178 (13), 15.759 (25), 18.917 (30), 28.391 (45), 34.080 (54), 37.871 (60), 42.921 (68), 47.942 (76), 56.818 (90), 63.134 (100), 70.082 (111). All within 31 ms of the grid, under one frame. The flux estimator leads true onsets slightly, so the real offset is between 0 and -28 ms: no change to offset 0. The script's check 1 calls 15.789 a downbeat: it is beat 25, bar position 2. Downbeats are beats 4, 60, 68, 76 and 100.
3. **Cuts and music hits.** Strong onsets (over 0.5 of peak) fall at 8.18, 28.39, 34.08, 42.92, 47.97 and 56.82, so the open, summary, blue card, fake_hidden, office and lesson changes land on a hit. The red card (15.789), the build (18.947), fake_open (37.895) and the close (63.158) land on weak onsets; the close is on a section drop (beat 100, ratio 0.66), which suits it. The red card enters on the quietest point of the cut. No change needed on the grid; if wanted, the red card could move one beat (to 16.42 s) onto the next lift, at the cost of re-gating v20 and v2.
4. **Hook and office frame misses the PC.** The chip is "GRAHAM AT HIS PC", but at cy 570 to 580 (16:9, 1:1) the desk and monitor (y about 840 to 930) are out of frame; Graham sits in a chair with only a sliver of the desk top. 9:16 (y 90 to 1050) does show them. Options: cy 0.620370 (670, window y 400 to 940) for 16:9 and 1:1 shows the monitor, Graham, the alert marker and the kiosk. Or change the chip to "GRAHAM, BRIGHTWELL FOODS" and leave the crop.
5. **Black sliver in the hook and office crop.** The 16:9 window x 310 to 1270 starts 18 px left of the room's outer frame (x about 328), so 36 output pixels of black show at the left edge, and the right edge clips the frame by about 15 px. cx 0.420833 (808, x 328 to 1288) removes it. The 1:1 crop (x 520 to 1060) is unaffected.
6. **Topic is a 7.58 s still.** Nothing moves between 3.79 s and the click at 11.95 s. v20 plays over it, so it is covered by S1, but sound-off it is a form with a button. If the shot is re-taken (Major 1), add a pointer glide onto "Summarise my emails" for the last 2 s. Otherwise leave and judge on the render (script's own position).
7. **Build tail is static for 3.8 s.** The sent panel does not change from 24.61 to 28.42 s (13.64 to 17.41 in the take). In 9:16 it is a tick, one amber paragraph, "Done", and about 700 px of empty panel. v22 covers it, so this is a pacing note only. Optional: hold the 9:16 crop at cy 0.444444 but end the build window one beat early and give the beat to the summary (it would run 6.3 s, which stays under the 5.5 s-or-more floor the timing review set).
8. **Patch boxes: the amber line wraps in 9:16.** Measured on `t01b` (1920 x 1080 source) and `t01`:
   - "It landed. The assistant acted on it.": text 730 to 995 x 72 to 82 on `t01b`. Patch x 726 to 999, y 69 to 86. The green rule beneath (x 728 to 1191, y 90 to 91) stays. Out of frame in 16:9 and 1:1 (window starts y 100). Background (22, 29, 48) `#161d30`.
   - Amber paragraph, 9:16 and 1:1: two lines, "Their reply is on its way. This step ticks off when it arrives," and "in a moment.", at 732 to 1161 x 142 to 169. Patch the whole paragraph, x 728 to 1165, y 139 to 173, not only "This step ticks off...": a patch on the tail alone leaves "Their reply is on its way." with a hole after it. It is inside the 1:1 window (x 690 to 1230, y 100 to 640).
   - Amber line, 16:9: one line at 532 to 1067 x 143 to 153 on `t01`. Patch x 528 to 1071, y 140 to 157, background (23, 29, 48).
   - Red-flags bar, 9:16 (`t01b`): green left stripe and text at x 730 to 1158, y 780 to 813. Patch x 726 to 1162, y 777 to 817; leave the rule at y 770. Background (22, 28, 47) beside it. The bar is out of frame in 1:1 (y 780 is below 640).
   - The hidden-line masks hold: wide address line 543 to 865 x 406 to 424 sits inside the planned mask 535 to 875 x 406 to 428; narrow 743 to 1065 x 466 to 484 sits inside 735 to 1075 x 465 to 489. Sampled hidden-box colour is `#272f41` wide and `#262e40` narrow (the script has `#262f41`: use `#262e40` for the narrow mask; one level off, but it is a flat box).
   - The "tick" row sits 6 px under the top edge of the 16:9 and 1:1 crop (y 106 to 119 in a window starting at 100). Legible, but tight.
9. **9:16 build shows the Back and Send buttons** (source y 822 to 870) and "Pretext" labels. The script says Send stays out of frame for 16:9 and 1:1 only. Not a problem (the press is visible, which helps), but say so. The `t05b` card text in 9:16 is about 13 px high in source (about 15 px output at 1.125): readable on a desktop, small on a phone, with the caption carrying the meaning. `t08b` has no larger option because the panel (720 px) is wider than the 540 px window at 2.0.

## What was checked and found sound

**VO gates (M3), recomputed.** Rate read = words x 0.57, stops read = words x 0.495 + 0.3 per stop, longer governs; slack = cut or next line minus end; I recomputed every row and all 12 match the script to the millisecond.

| id | Words | Governs (s) | Start | End | Slack (s) | Max clip (s) | Words per second |
|---|---|---|---|---|---|---|---|
| v1 | 9 | 5.112 measured | 2.576 | 7.688 | 0.523 | 5.335 | 1.76 |
| v20 | 12 | 6.84 | 8.311 | 15.151 | 0.638 | 7.178 | 1.75 |
| v2 | 5 | 2.400 measured | 15.989 | 18.389 | 0.558 | 2.658 | 2.08 |
| v21 | 8 | 4.56 | 19.047 | 23.607 | 0.493 to v22 | 4.753 | 1.75 |
| v22 | 7 | 3.99 | 24.100 | 28.090 | 0.331 | 4.021 | 1.75 |
| v23 | 9 | 5.13 | 28.521 | 33.651 | 0.454 | 5.284 | 1.75 |
| v24 | 5 | 2.85 | 34.305 | 37.155 | 0.740 | 3.290 | 1.75 |
| v25 | 7 | 3.99 | 38.095 | 42.085 | 0.862 | 4.552 | 1.75 |
| v26 | 8 | 4.56 | 43.047 | 47.607 | 0.393 | 4.653 | 1.75 |
| v27 | 10 | 5.70 | 56.942 | 62.642 | 0.516 | 5.916 | 1.75 |
| v28 | 11 | 6.27 | 63.358 | 69.628 | 0.477 | 6.447 | 1.75 |
| v29 | 3 | 1.71 (forecast 2.8 to 3.0) | 70.305 | 72.0 to 73.3 | 0.6 to 1.9 | 3.290 | 1.0 |

The measured clips: `ca16/vo/Sulafat_v2/trim/v1.mp3` 5.112 s; `ca13/vo/Sulafat_v2/trim/v2.mp3` 2.400 s; `ca13/.../v1.mp3` is 4.704 s, as the script warns. Word counts hold (v20 is 12 with "AI" as one word, v1 is 9). Real reads run faster than the gate: ca16's v30 is 0.62 s per word and "See where your choices lead" is 1.87 s for five words, so the 0.57 s per word rate is conservative for the longer lines; no min-clip risk (the 3.0 words a second cap would need v20 under 4.0 s, and a real read is about 4.7 to 5.4 s).

**Sync claims.** Hidden line at 21.117 s (18.947 + 2.17) matches the `hidden-lines` mark at 10.110 s; send at 24.607 (13.602 - 7.94 + 18.947) and 24.34 narrow match the marks; v22 starts 24.100, so "send" (the second word, about 0.35 s in) lands within 0.1 s of the click in both bezels. v26's press at 44.09 s against "a line" at about 43.45 to 43.95 holds.

**Cuts on the grid.** 4, 13, 25, 30, 45, 54, 60, 68, 76, 90, 100, 111 and 117 beats give 2.526, 8.211, 15.789, 18.947, 28.421, 34.105, 37.895, 42.947, 48.000, 56.842, 63.158, 70.105 and 73.895 s. The close's split at 6.947 s after 63.158 is 70.105 s, and `round(6.947 x 30)` = frame 208, global frame 2103, which is the cut frame.

**Two-stage close, lint.** The probe (open, lesson card, close, two VO cues) lints with 0 errors. The lint enforces split greater than `timing.tag` (1.5) and stage 2 of 3.79 s. Chips run from 64.66 s (frame 45 of the close) to the split: 163 frames, 5.43 s, matching the script's 5.45. They appear before the split, yes. (Major 3 is about where they fit, not whether they show.)

**Captions at most 28 characters.** Every caption line in the script, all four reserves, the three chips (17, 17, 18), the six corner chips, the three card titles (21, 21, 23) and the plate (25) are 28 or under; longest is v1 line 2 and v23 line 2 (27), v27 line 1 and v27's reserve (24, 27). 9:16 caption width is at most 27 x 24 = 648 px against a 972 px limit. I did not render the lesson-card caption against the card title (check 7 stays open).

**Office out-point (check 4).** `t06` frames 569 to 576 (18.97 to 19.2 s): changes between frames are the idle sprite bob and the alert marker's one-pixel bob; no reply menu, no speech bubble, no marker change. The take's `bubble-end` is 19.140 and `bark2_end` 19.193, both at or after the out (19.182). The window can end at 19.182.

**Integer scales.** `visibleRect` gives scale 2.0 for 16:9 at 2, for 9:16 at 1.125 (1.7778 x 1.125) and for 1:1 at 2; 1:1 at 1 is 1.0. `Gameplay.tsx` rounds the translation to whole output pixels, so the 0.0004 px remainders in cy 0.333333, 0.342593, 0.268519 and 0.444444 do not move a pixel. Centres are therefore fine, including cy 0.333333 (360) and cy 0.342593 (370).

**`t08` crop, from the proxy `t05_inbox_list_runB`.** At cy 360 (window y 90 to 630) the proxy card's button bottom edge is at y 528, leaving 100 px under it, as the script says; the verdict buttons begin at y 556, inside the window, so the stylesheet hide is required (the script has it). The "0 of 6 sorted" tally is at y 113, also inside, and in the 9:16 narrow frame the tab strip and tally show. All are in the script's hide list. Whether 100 px holds the revealed line cannot be known before the take (check 6).

## Sound-off sense

A muted viewer, in order: hook (Graham, caption, chip: fine, but see minor 4), open card, **topic: a form with unrelated task (Major 1), then v20's caption carries the meaning**, red card with caption, build (the form, the revealed hidden line with its "HIDDEN FROM THE READER" label, Send, a sent panel: clear and the strongest silent shot), summary (the reply is the shot, readable in 16:9; in 9:16 the reply is above a wall of "Strike out" buttons), blue card, `fake_open` and `fake_hidden` (same trick, cannot be judged until `t08` exists), office (three-cue caption, alert marker), lesson card, close. The caption reading order tells the story without sound; the pictures do it from the build onward. The weakest sound-off stretch is 8.2 to 15.8 s plus 28.4 to 34.1 s in 9:16 and 1:1, both because of Major 1.

## Not checked

- No renders, so none of: caption boxes against titles on the red, blue and lesson cards (check 7), the close at each aspect (Major 3 is arithmetic, with VT323 and GNF widths from the font files, not a still), v28's caption on `ca-open` and `ca-close` cards. `CaVo`'s header comment says `ca_open` shots take no caption; the code does not suppress one, so v1's 3-line caption over `ca-open` needs a still.
- `t08` and `t08b` do not exist. Crop, card movement, hidden-line height and the "Break Escape" check (W2) are untested; I only used the `t05` proxy.
- Check 5 (needs-stand fix and `t06`) not done: no fresh frame of Graham at his PC compared.
- The music was measured from the mp3, not from a render, so the 28 ms offset is an estimate bounded by the onset detector's lead.
- VO clips for v20 to v29 do not exist, so every gate for them is the estimate, not a measured clip; v29's forecast comes from two other episodes' clips.
- I did not open any SecGen or exploit file.
