# ca10 trailer script r4: review R4, timing and silent viewing (delta)

Reviewed 27 Nov 2026: `docs/video/scripts/ca10_trailer_script_r4.md` (b273c855d, 177 beats, 74.570 s) as a delta against `ca10_trailer_script_r3.md`, its R2 dispositions table, and the findings of `ca10_trailer_script_r3_review_R2_timing.md`, under `docs/video/recipes/ca-trailer-rules.md` (M13, M14). Stills and single frames only: no render, no encode. The script was not edited.

**Result: 0 Blocker, 0 Major, 6 minor.** All five R2 timing Majors and all eleven R2 timing minors are fixed as the dispositions table says.

Assumption notes for this review: the take frames were read from the 25 Nov trimmed takes (`~/video-takes-local/ca10/takes/`), so only `t02`, `t02b`, `t03` and `t03b` could be checked; `t05c`, `t06`, `t07d`, `t08` and their narrow twins do not exist. The v28 gate is the script's own (rate read, 11 words); `ca16/vo/.../v13.mp3` was not used.

## Recheck of the numbers

All recomputed by script from the beat counts and the script's own words, stops and starts.

| Check | Result |
|---|---|
| Beats and length | 10, 14, 18, 8, 10, 10, 7, 8, 17, 11, 20, 3, 15, 5, 5, 7, 9 = 177 beats; 177 x 0.4213 = 74.5701 s. Every cut time in the beat table equals n x 0.4213 rounded to three decimals (63.616, 65.723, 67.829, 70.778 included). Hook 4.213 s. Music window 72.891 + 74.570 = 147.461 s of 168.56 s. |
| VO gates, 12 lines | Every gate matches the table within 0.001 s: v1 0.586, v20 0.544 (table 0.543), v21 0.320, v4 0.605, v4c 0.593, v5 0.325, v23 0.320, v24 0.693 (table 0.692), v25 0.444, v26 0.419, v28 0.692 (fallback: end 70.886, split 71.200, 0.313), v29 0.492 (fallback 0.770). All at least 0.3 s. Thinnest: v21, v23 (0.320), v5 (0.325, measured), fallback v28 (0.313). |
| Reserves | v20 1.684, v21 0.890, v4c 1.733, v23 1.460, v24 2.403, v25 1.584, v26 1.559. All pass. |
| Words a second | Cached: v1 1.76, v4 2.35, v5 2.89. Rate-read lines are 1.75 by construction; v29 at the 2.40 s planning figure is 1.25. No line over 3.0. |
| Captions | Every narrator caption line, cast cue line, card title, chip, `only`, `alsoInside` and tagline line counted by script (63 strings): the maximum is 28 ("Told to press keys or paste?", the office cue "It says press Windows and R,", the v1 and v28 lines at 27). None over. |
| Cast clips | D1: speech ends about 3.53 s into the shot, 0.68 s clear. D2: in-point 0.03, speech ends 9.059 s into 9.690 s, 0.631 s clear; the clip itself ends 0.19 s before the cut. The scale cut at 56.033 s is 8.426 s in, inside the 0.59 s gap (55.770 to 56.364 s). D2 speech ends 56.666 s, v26 starts 57.497 s. |
| Close timings | Primary: plate 0.9 s to 3.792 s = 2.892 s, v29 starts 0.9 s. Fallback: split 18 beats = 7.583 s (71.199 s; the script says 71.200, beat 169), v28 1.0 to 7.27 s, v29 starts 7.783 s (71.400 s). |
| Take holds | `t06` stage A 9.0 s covers beat 3's 0.5 + 7.583 = 8.083 s and the beat 8 lead-in (3.792 s); stage B 8.5 s covers 3.370 s. `t08` rows: 0.5 + 2.107, 0.5 + 2.107 and 0.5 + 2.949 s fit holds of 3.5, 3.5 and 4.5 s. `t07d` hold of 17 s covers D1 (about 1.6 s) + 5.4 s + 9.53 s. |

## R2 timing findings: status

| R2 finding | Status in r4 | Evidence |
|---|---|---|
| M1 D2 cues | Fixed | Three cues 0.30 to 6.97, 6.97 to 8.75, 8.75 to the cut. The boundaries sit in the 0.99 s and 0.59 s gaps (shot time 6.977 and 8.757 for the speech starts). |
| M2 `send` 1:1 at scale 1 | Fixed | Frame `t02b` at 43.3 s cropped to x 690 to 1230, y 540 to 1080: the Ask label, both Ask lines and Back/Send are readable at scale 2; the cover-story box (output y 10 to 52) sits under the one mask (y 540 to 600); "Send as" and the Compose fragment are outside. See m1 for a cosmetic point. |
| M3 `build_page` 16:9 | Fixed | `t03` at 10.25, 12.5, 14.35 cropped to x 372 to 1012, y 200 to 560: preview whole (address bar, padlock, heading, body, button), no game furniture, the tab row out. The divider is at x 962, so the mask over x 960 to 1012 covers it and the first letters of the right column. See m3, m4. |
| M4 primary close | Fixed | `timing` set, plate at 0.9 s (still at frame 27: wordmark, name and plate all up; frame 45 and 112 the same plus the tagline from frame 30). Wordmark and 1:1 `mark_y` set; tagline listed. |
| M5 fallback close | Fixed | Stage 1 draws (stills below); 1:1 stage 1 fits with the `only` lines, "Also inside:" and three stacked chips, no caption (`onCard: "hide"`). 9:16 and 16:9 fit. |
| m1 to m11 | Fixed or done | m1 caption fixed (12, 22, 6). m2 9:16 rectangles stated, verified on `t03b` (below). m3 narrow windows start at x 683. m4 `build_host` 1:1 at y 440 to 980: the picked row is in frame at 6.2 s (frame check). m5 split 5, 5, 7. m6 cuts rounded. m7 lint check present. m8 chip names Leo. m9 wording corrected. m10 two hook cues. m11 steps arrive inside beat 8. |

## Frame checks on the takes

Written to `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r4timing/`.

- `t03_bp_10.25.png`, `t03_bp_12.5.png`, `t03_bp_14.35.png`: the `build_page` 16:9 window at 2x. All three frames are identical; nothing moves for the 4.2 s of the shot (m3). Left edge shows the modal's bevel in the first 14 px (m4). Right edge: the divider and the column start at scaled x 1176, inside the mask.
- `t03_bh_169.png` (`t03` at 6.4 s, x 760 to 1720, y 440 to 980): picked row in frame, with the page's bottom-left corner at the top left. About 218 px of dark side band on the left and 170 px on the right (m2).
- `t03b_bp_916.png` (x 683 to 1223, y 60 to 1020, 12.5 s): title on two lines, close box, then the tab row at output y 164 to 192 inside the mask (x 700 to 1223, y 220 to 256 in take coordinates), the preview, three option groups. Pass.
- `t03b_bp_1x1.png` (y 256 to 796): preview and the first option list, no tab row. Pass.
- `t03b_bh_1x1.png` (y 440 to 980, 6.2 s): "The real Fernside order page (orders.fernside.example), after someone has broken into it" picked, in frame. Pass.
- `t02b_916.png` (x 683 to 1223, y 60 to 1020, 43.3 s): "Send as" and the "Red-team analyst" row are at output y 48 and 72, inside mask 1 (output y 36 to 82); the "Pretext" label at output y 475 inside mask 2 (y 464 to 486); the "po" of the Compose button at the top right edge, inside mask 3. Pass.
- `t02b_1x1.png`: as M2 above.

## Close card stills

Probes: `.../caclose/probe_ca10_primary.json` and `probe_ca10_fallback.json`. One still per aspect at each stage, 1:1 first.

| Probe | Aspect | Frame (s) | File |
|---|---|---|---|
| fallback stage 1 | 1:1 | 150 (5.0) | `r4timing/fallback_1x1_150.png` |
| fallback stage 1 | 1:1 | 45 (1.5) | `r4timing/fallback_1x1_45.png` |
| fallback stage 2 | 1:1 | 300 (10.0) | `r4timing/fallback_1x1_300.png` |
| primary | 1:1 | 27, 45, 112 | `r4timing/primary_1x1_27.png`, `_45.png`, `_112.png`; also `_31.png` |
| fallback stage 1 | 9:16 | 150 | `r4timing/fallback_9x16_150.png` (and `_45`) |
| fallback stage 2 | 9:16 | 300 | `r4timing/fallback_9x16_300.png` |
| primary | 9:16 | 45, 112 | `r4timing/primary_9x16_45.png`, `_112.png` |
| fallback stage 1 | 16:9 | 150 | `r4timing/fallback_16x9_150.png` (and `_45`) |
| fallback stage 2 | 16:9 | 300 | `r4timing/fallback_16x9_300.png` |
| primary | 16:9 | 45, 112 | `r4timing/primary_16x9_45.png`, `_112.png` |

All sit under the scratchpad folder named above. What they show:

- 1:1 fallback stage 1: logo, wordmark, name, three `only` lines (27, 23, 19), "Also inside:", three stacked chips ending at about y 1018 of 1080. No overlap, no caption. This was the case that failed in round 3.
- 16:9 fallback stage 1: the three chips sit in a row at y 880 to 944, clear of the `only` lines. 9:16: stacked, plenty of room.
- Stage 2 and the primary close: wordmark, name, two-line tagline, rule, plate. 1:1 plate at y 950 to 1042 is inside the frame. In the primary the plate is up at frame 27 (0.9 s), as v29 starts; the tagline arrives at frame 30.

## Minor

**m1. 1:1 `send` shows 160 px of black below the panel.** In `t02b_1x1.png` the bottom 30% of the frame (take y 920 to 1080) is the dead band under the modal. A window at y 500 to 1040 (cy 0.7130) cuts it to 120 px; it then also takes in "Greeting Hi Leo," at take y 507, harmless, and the mask grows to y 500 to 600. Optional.

**m2. `build_host` 16:9 is 40% dark side bands.** The panel column is x 978 to 1550 inside a window x 760 to 1720, so about 218 px sit on the left (the preview's corner and world) and 170 px on the right. The picked row is readable at scale 2. An optional alternative at scale 3: x 940 to 1580, y 440 to 800 (cx 0.6563, cy 0.5741) holds the heading, the picked row, the other two options and none of the bands; the row's text then runs about 520 px wide. Check the pick still sits inside y 440 to 800 at 9.5 s as the list scrolls 24 px.

**m3. `build_page` is one unmoving frame for 4.2 s in 16:9.** Frames at 10.25, 12.5 and 14.35 s are identical, since `step-chosen` at 11.565 s changes only the right column, which is masked. S1 passes (v4 is spoken over it, with chip and caption), so this is a watchability note: a viewer who mutes sees a still page with a caption. If the owner wants movement, show the picked option in the column instead of masking it. No change is needed.

**m4. The first 14 px of the 16:9 `build_page` window are the modal bevel.** Start the window at x 380 (cx 0.364583, window x 380 to 1020) and widen the mask to x 960 to 1020. Cosmetic.

**m5. About 1.6 s without a caption at the end of the film.** v28's caption ends with the clip (70.086 s), then beat 12c holds 0.69 s with the chip only and the close's halves run 0.9 s before the name and plate arrive (71.678 s). Each piece passes (the chip and the card carry words) and no single shot is over 1.0 s bare. If the caption can be held to the cut at 70.778 s without clipping the audio, it removes the gap; otherwise leave it.

**m6. The script's close section still says no still was rendered.** It says "No still was rendered for this script: M13's one still per aspect at each stage is due at the edit". Stills now exist (above) and pass; update the sentence to cite them and drop the "due at the edit" for the close (the 1:1 stills over the real footage for beat 12 are still due once `t08` exists).

## What this review could not check

- Beats 1, 3, 8, 9, 10, 12: `t07d`, `t06`, `t05c`, `t08` and their narrow twins do not exist. Their windows, the Darren framing, the stage A and B card crops, the three Also-inside frames and the v28 caption against each 1:1 and 9:16 crop are unseen. The v28 three-line caption sits over the footage at scale 2; confirm on the first frame of beat 12c that it does not cover the file name.
- Voiced lengths of v20, v21, v4c, v23, v24, v25, v26, v28 and v29: only the rate read exists. Re-run the gates after voicing; the thinnest slots are v21 and v23 (0.320 s), v5 (0.325 s) and the fallback v28 (0.313 s).
- The beat 8 step reveal at 3.792 s against "These three keys": the stops read puts the phrase at about 3.5 s, the rate read at 3.9 s; the script already says to slide the window after voicing.
- The scenario and ink citations were not re-read.
