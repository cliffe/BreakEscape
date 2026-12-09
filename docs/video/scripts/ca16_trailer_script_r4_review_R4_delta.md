# ca16 trailer script r4: review R4 (delta)

Reviewed: `docs/video/scripts/ca16_trailer_script_r4.md` (405 lines, rev R3 applied, commit 325fbda0b0), delta `f9ab059edb..325fbda0b0`, branch `video/ca16-ca20-trailers`, 4 Dec 2026. Read-only apart from this file. Line refs are to the script at 325fbda0b0. Rules are from `docs/video/recipes/ca-trailer-rules.md`.

Counts: **B 0, M 1, m 7.**

Recomputed from the beat grid (`tools/video/edits/music/quiet_reflection_75.json`, period 0.4213 s, 24 analysis hits), `ffprobe` and `silencedetect` on the reused clips, `timeline.js`, `CaVo.tsx` and `CaSeats.tsx`; nothing is copied from the script.

## 1. R3 findings: status

Delta R3 (`_R3_delta.md`):

| Id | Status | Check |
|---|---|---|
| M1 desk_led card | Role fixed, caption position not (see M1 below) | Card stated as texture (lines 61, 214, 244); `voPos: top` added; shot kept at 12 beats; stills planned (line 246) |
| m1 fade claim | Fixed | Line 47: 71.618 s under `cta`, 0.873 s before the fade (72.491 s). Recomputed on the new timeline: right |
| m2 v34 stops | Fixed | One stop, stops read 5.25 s, longer read 5.70 s governs (lines 95, 104) |
| m3 chip doubling | Fixed | `THE OUTSIDER, NOT ROSS`, `LEAVE IT, OR BIN IT?`; `NOW REPORT IT` dropped (line 201) |
| m4 outsider vs leaver | Fixed | Same chip |
| m5 option A for v36 | Taken: 13-word line at 20 beats | Gate holds (section 3). The delta's 177 beats became 178 through v32; owner decision recorded (line 3) |
| m6 click and v34 note | Fixed | Click about 3.0 s; notes at lines 62, 233, 245 say "Send" then the board. See m6 below for one residue |
| m7 cooler pick vs lesson | Accepted, with a note | Written into the cooler row (line 66); the reason holds (Craig's answer needs 0.9 s or more after the click) |
| m8 M18 stills | Fixed | Line 246: `their_seat` at 2.0 s and 8.0 s, `desk_led` at 0.5 s and 3.0 s, `copier` at the drop. No `desk_led` check for the caption against the label (M1) |
| Section 4, the 67.415 s hit | Given up by decision | Recorded at line 45; arithmetic right (section 2). Words in m4 and m5 below |

Sell R3 (`_R3_sell.md`):

| Id | Status | Check |
|---|---|---|
| m1 "clear your desk" | Fixed | v32 "Your last day. Pack up your desk." (7 words, not 6; the knock-on to 12 beats is right, section 3). Source note at line 135 and truth note at line 299 |
| m2 chips | Fixed | As delta m3 |
| m3 framing row | Fixed | Line 215 states offer line and Send above the caption footprint |
| m4 `HE ASKS YOU ABOUT HR` | Fixed | `NOW HE ASKS YOU` (lines 34, 66, 201, 298) |
| m5 record the hit | Fixed | Lines 45 and 247 (the word itself: m5 below) |

The R2 and R1 disposition tables still carry the old chip and beat figures, and line 303 says they are superseded. That is enough.

## 2. Arithmetic (all pass unless noted)

- Beats 8, 15, 21, 12, 12, 27, 9, 8, 20, 19, 16, 11 = **178**; 178 x 0.4213 = **74.9914, so 74.991 s**. Table durations sum to 74.991 exactly.
- Shot starts: hook 0.000, open 3.370, topic 9.690, desk_seat 18.537, desk_led 23.593, their_seat 28.648, offer 40.023 (40.0235), report 43.815, copier 47.186, cooler 55.612, close 1 63.616, close 2 70.357. All the stated starts match to the millisecond, and the beat columns (44, 56, 68, 95, 104, 112, 132, 151, 167, 178) chain.
- Music: 52.667 + 74.991 = **127.658 s**, inside the 168.56 s file (40.9 s spare). Fade 74.991 - 2.5 = **72.491 s**. Both right (line 43).
- Splits: first half 36.653 (36.7), second half 23.593, close 11.375, sum 74.991 with the 3.370 hook. World 25.699 s = 34.3%; with the cooler 33.704 s = 44.9% (45%); kiosk 23.593 = 31.5%; cards 17.695 = 23.6%. Lines 20 and 70 agree.
- Hits (analysis time minus 52.667): 40.039 (0.484), 67.415 (0.561), 68.263, 70.782 (0.524), 71.618 (0.665), 74.149 (0.619), 74.787 (0.647). The offer cut at 40.0235 is 16 ms before the first. The 67.415 s hit is 2.799 s into `only` (64.616 to 69.368) and 2.942 s before the cut; beat 160 is 67.408 s. 71.618 is 1.061 s into `cta` (70.557 to 73.605), 0.873 s before the fade. All as the script says.

### The total at 30 fps (the point of the brief)

`timeline.js:31-44` gives each shot `startFrame = round(cumulative x 30)` and `totalFrames` = the last `endFrame`, so the render length is `round(sum x 30)`. 74.991 x 30 = 2249.73, which rounds to **2250 frames = 75.000 s exactly**, not 74.991 s. It is not over 75 (M10 range 70 to 75), but the 0.009 s margin in lines 3, 70 and 285 is really zero, and the picture is 9 ms longer than `music.length` (74.991), so the music ends 0.27 of a frame early; harmless under the fade. The frame count stays 2250 for any sum from 74.983 to 75.017, so it will not round up to 2251 (75.033 s) unless the edit's durations are changed by 26 ms or more in total. The house build rule (durations are beats x grid, `music.length` equals the shot total) keeps it at 2250 frames. The risk is only an encoder or mux that pads the container past 75.000 (AAC priming), which I have not tested; see m1.

### Reused clips (`ffprobe`, `silencedetect -40 dB`)

`only` and `cta` are batch clips, not in the ca16 r3 edit lists (those hold v1 to v31 only); they are at `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`.

| Clip | Measured | Start | End | Next | Tail | Result |
|---|---|---|---|---|---|---|
| `only` | 4.752 s (container start 0.046 s) | 64.616 | 69.368 | stage-2 cut 70.357 | 0.989 | pass; internal pauses 0.065 s at 2.445 and 0.055 s at 3.924 |
| `cta` | 3.048 s | 70.557 | 73.605 | end 74.991 | 1.386 | pass; pauses 0.18 s at 1.586 (inside "Learn on / Hacktivity.co.uk"), 0.09 s at 1.953 |
| spares `only_b`, `cta_c` | 4.896, 2.880 | | | | 0.845 and 1.554 | both fit (line 131 right) |

The other reused clips match the table: v1 5.112, v20 4.416, v21 2.832, v3 2.568, v26 2.136, v28 3.744.

## 3. VO gates (longer read = max(words x 0.57, words x 0.495 + 0.3 x stops))

| id | Words (counted) | Stops | Longer read | Start | End | Next | Tail | Gate |
|---|---|---|---|---|---|---|---|---|
| v32 | 7 | 1 | 3.99 | 18.737 | 22.727 | cut 23.593 | 0.866 | pass; 11 beats leave 0.444, fail |
| v33 | 7 | 0 | 3.99 | 23.793 | 27.783 | cut 28.648 | 0.866 | pass (the table shows 0.865, rounding) |
| v34 | 10 | 1 | 5.70 | 28.848 | 34.548 | v35 35.048 | 0.500 gap | pass (needs 0.3, a line not a cut) |
| v35 | 7 | 0 | 3.99 | 35.048 | 39.038 | cut 40.023 | 0.985 | pass |
| v36 | 13 | 0 | 7.41 | 47.386 | 54.796 | cut 55.612 | 0.816 | pass by 16 ms over the 0.8 s ask; 19 beats leave 0.395, fail |

v34 plus v35: 0.2 + 5.70 + 0.5 + 3.99 + 0.8 = 11.19 s = 26.56 beats, so 27 holds. Voice gaps all at or over 0.3 s: hook clip to v1 0.302, cooler clip to v28 0.432, v34 to v35 0.500; the rest 1.05 to 1.24 s; v28 to `only` 1.961 s is the longest voiceless stretch (line 82). No narrator over a cast line: v36 ends 54.796, the cooler clip starts 55.912.

The v36 margin is real but thin (16 ms on an estimate that runs long: the measured voiced lines average about 0.43 s a word). It is a reserve-line decision after voicing, which line 119 already covers.

## 4. Findings

### M1. `desk_led`: `voPos: top` puts the caption over the content the shot says must be read (lines 61, 214, 244, 246)

`voPos: top` is a valid form: `CaVo.tsx:65-67` reads `shot.voPos` as a string or `{ "16:9": "top" }`, and "top" places the plate under the tab zone at `12u + round(tabFont x 1.8) + 4u` from the top edge. At 1080 px output height that is y 75 (u 2, tab font 24); the caption is 60 px type, so a two-line caption is about 154 px tall and covers **y 75 to 229, the top 21% of the frame**. The chip (`CaSeats.tsx:36-37`, top-left, about y 12 to 58) clears it; that check in line 214 is fine.

The problem is what sits under it. Line 214 says the card's label "Ross's USB stick" and its first sentence "The stick went home in Ross's box." are the content that carries the story and must be readable from 0.4 s, and that the later sentences are texture. A card's situation label and first sentence sit at the top of the card, which at zoom 2 on a single card is the top of the window. The R3 move to `voPos: top` was made so the caption would not cover the lower lines (R3 delta M1 step 2), but those are now declared not-to-be-read; the top caption is over the lines that are. The bottom default (6% up, y 861 to 1015, the lowest 20%) would cover only the texture sentences. The M18 stills at line 246 check "label, chip, first sentence readable, top caption clear of the chip" but only against the chip, so the plan would catch the clash only if someone reads "readable" strictly.

Fix, one of:
1. Drop `voPos: top` and leave the caption at the bottom default. The label, chip and first sentence are then clear; the competitor clause is partly under the caption, which line 214 already accepts (it is not claimed readable). Change line 61, line 214 (the `voPos` sentence), line 244 and line 246 (still at 0.5 s: label and first sentence clear of the caption). This is the cheapest and matches the stated priority.
2. Keep `voPos: top` and require, in line 214 and the take (line 232), that the card is framed so its label and first sentence sit below y 229 of 1080 in every aspect (the same fraction in 9:16 and 1:1), with a still per aspect that proves it. Costs a take that frames the card low, and the 9:16 narrow window (960 px tall) has less room.

I recommend option 1. This is the only new rule problem in the delta, hence M.

### m1. The render is 2250 frames, 75.000 s, not 74.991 s; the margin is zero (lines 3, 70, 285; Music)

See section 2. It passes M10 (70 to 75 s). If the first render's `ffprobe` shows a container duration over 75.0 (mux padding), the cheapest fix with no line or cut change is to shorten close 2, which has no cut after it (as ca20's close, `snap` off): close 2 = 4.600 s (was 4.634). Numbers: total 74.957 s, 2248.7 frames, so **2249 frames = 74.967 s**; `music.length` and `length` 74.957; window end 127.624 s; fade starts 72.457 s; `cta` tail 1.352 s (was 1.386); every other time unchanged. The stage-2 split (6.741 s) and the `only` tail are not affected. Either state "renders 2250 frames, 75.000 s, at the ceiling" in the script, or apply this; do not leave "0.009 s under" as written.

### m2. "Max clip" column and the re-time paragraph give two different limits for the same decision (lines 93-102, 119, 123-129)

The table defines Max clip as window minus 0.3 s (M3), but the cut-tail ask is 0.8 s (M17) and line 119 uses it. Numbers for the same lines: v32 table 4.556, line 119 4.056; v33 4.555 against 4.055; v35 4.675 against 4.175; v36 7.926 against 7.426. A reader taking the table's figure for v36 would accept a 7.8 s clip that leaves a 0.4 s tail before the cooler cut. The reserve table (lines 125-129) repeats the 0.3 s figures. Fix: for lines that end at a cut, define Max clip as window minus 0.8 s and correct the four cells and the reserve table; keep 0.3 s for v34 (a line, not a cut). The same line 119 has a garbled phrase, "each beat given back is 0.421 s of the 0.009 s margin"; say "each beat given back adds 0.421 s of margin".

### m3. The `v32` reserve caption count is wrong (line 125)

"Last day.\nPack up your desk." is (9, 18), not (9, 17). Within 28; count only. All other counted lines are right. Every chip and caption line is at most 28 (longest 27: "Security awareness training", "The only security awareness"); chips are 12 to 25.

### m4. The hit list is incomplete and one hit is a cheap win (lines 43-49)

Two hits are not listed: **70.782 s** (strength 0.524), 0.425 s after the stage-2 text swap, and **74.787 s** (0.647), which falls 0.204 s before the end, under the fade. Beat 168 is 70.778 s, 4 ms from the 70.782 hit. If the stage-2 split moves one beat later (split 7.162 s, 70.778 s) and `cta` starts 0.2 s after it (70.978 s, ends 74.026, tail 0.965 s), the text swap lands on a hit at no cost in beats or total. The `only` tail grows to 1.41 s; the plate would still show the stage-1 text for 0.2 s longer. It is optional (the swap is not a picture cut) and it needs the `stages.split` and the `cta` start changed together, so list it as an option or state it was not taken. At minimum list the two missing hits so that line 49's "no other cut lands on a hit" is checked against all of them.

### m5. Which word of `only` takes the 67.415 s hit (lines 45, 247)

The script says "on estimate about 'where you play'". The hit is 2.799 s into the line (clip time 2.799 minus the 0.046 s container start is 2.75 s). The clip's own pauses are at 2.445 to 2.509 s and 3.924 to 3.979 s, which bracket one phrase; at about 0.43 s a word that is "training where you", so "where you play" is probably one word late (the hit is on or just after "training"). Not "attacker" in either reading, so the conclusion (not claimed as a landed hit) stands. Fix: change the wording to "about 'training where'" or say "between the clip's two pauses, measure".

### m6. `their_seat` Send click: consistent, but the estimate and the anchor are loose (lines 62, 233, 245)

Check: the click at about 3.0 s, replies drawn whole on Send (`reply-board-minigame.js:145` per the script), both marks within 0.6 s of `send` (3.6 s) and the 4.0 s deadline leave 1.0 s of slack; v35 at 6.4 s sits on a board that has been up 3.4 s; the 2.8 s send-stage hold gives 0.2 s before the press. All consistent with the marks list. Residue: line 233 puts "Send" at 2.8 to 3.35 s (rate read plus a full stop), but on the longer read alone it is 2.48 to 3.05 s, and at the measured pace (0.43 s a word) about 2.2 to 2.65 s, so the click lands 0 to 0.8 s after the word, not on it. Fix: add to Re-time after voicing (line 119) that the take's `send` mark is trimmed to the measured onset of "Send" plus 0.1 to 0.3 s once v34 is voiced, and widen line 233 to "about 2.2 to 3.35 s". The 4.0 s budget is unaffected.

### m7. `desk_led` seat is not stated; one stray markdown break (lines 61, 201, 328-329)

The `desk_led` row and the chip list give a chip (`A WEEK LATER`) but no seat or tab. `CaSeats` draws a chip only through a `seat` object, and "full" is what the other room shots use; say `seat: "full"`, chip only, as for the copier. Separately, line 328 runs straight into `## Review R2 dispositions` with no blank line, which breaks the heading in some renderers.

## 5. Whole-script skim for stale figures

Checked every figure that changed in R3: 178 beats and 74.991 s (lines 53, 70, 277, 324), 0.009 s (lines 3, 70: see m1), window end and fade (line 43), the hit distances (lines 45 to 47), the shot table, the VO table starts and ends, tails (line 108), the 36.7 / 23.6 / 11.4 splits and the percentages (lines 20, 70), the rubric total 35 / 36 (recounted: 3+2+3+3+3 + 12 + 3+3+3 = 35), 20 beats and 8.426 s for the copier, 12 beats and 5.056 s for desk_seat, the re-time thresholds (3.634 s for v32 at 11 beats, 7.426 s and 7.0 s for v36, 177 beats = 74.570 s), and the reserve tails (1.436 and 1.014 s for v32; 1.386 s for v36). All hold. The only stale items are m2, m3 and m4. R3 broke nothing else: no gate fails, no overlap with a cast line, no chip or caption over 28 characters, no scale or rectangle error (the zoom values at lines 207 to 219 are all on the whole-number lists), the total is in range, and the stage-2 split (6.741 s) is later than `timing.tag`.

## 6. Order of fixes

1. M1 (drop `voPos: top`, or prove the label and first sentence clear it).
2. m2 (one limit per line), m3, m7 (text).
3. m1 (state 2250 frames, or shorten close 2 to 4.600 s), then m4 (list the two hits; optional beat-168 split).
4. m5, m6 (wording; after voicing re-run every gate on the trimmed clips).
