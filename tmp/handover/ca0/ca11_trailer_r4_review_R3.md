# ca11 trailer script r4: review R3 (delta)

Script: `docs/video/scripts/ca11_trailer_script_r4.md` (5784549b6), against r3 (7f033e75d), the R2 review (`ca11_trailer_r3_review_R2.md`), the probe frames in the session scratchpad (`ca11-probe/np/probe_notepad_06_pad_four.png`, `_08_after_swap.png`, `np2/probe_notepad2_02_ring1_scrolled_bottom.png`), `ca-trailer-rules.md` and `ca_final5_vo_measured.json`. Delta only; accepted rulings not reopened.

**Counts: 0 B, 0 M, 6 m.**

## R2 status

| R2 | r4 | Status |
|---|---|---|
| M1 drop `t03n_narrow`, crop `t03n` at x 412-1492 | no narrow take; window in the framing table; `table_fit` mark; still-probe for the crop | Resolved. Pixel check below: every needed glyph is inside; two numbers in the script are wrong (m3) |
| M2 `t09` hold 14 s, write within 10 s, `yusuf_pos` +8/+10/+12.7, t08 fallback | all four in the take row, shot row and hazards | Resolved. Worst case: write at 10 s + 12.7 s = 22.7 s after load, 7 s inside the 30 s cooler walk |
| m1 0.47 s a word, v5 and v9 reserves, tails list | Est. column at 0.47 (v4 2.82, v5 3.29, v6 3.29, v9 3.76, v10 2.82); reserves written; Exceptions 3 lists v5 | Resolved. See m6 for what is left on v5 |
| m2 pin the bezel top | y 20 pin as a take-page style; clamp recorded at `swap_off`/`swap_on` | Resolved. After call 1 the bezel is already at y 20 (frame 02), so the pin changes only the first screen and the jot beats |
| m3 boxes are 540 px text rects | defined in Framing; 9:16 log crop to the three stall lines | Resolved for 9:16; 1:1 still uses the whole log (m1) |
| m4 `landed_top`, inset start, per-aspect place | `landed_top` = the value `ring()` lands on; inset from 2.5 s; placement table | Resolved in kind; placement values are the open items (m1, m4) |
| m5 key/fake insets 9:16 only; sentence box by `getClientRects()` | done | Resolved; inset position is open (m5) |
| m6 wait-until timelines | timeline table | Resolved. Checked: pick at 0.3 s of pad, ring at 0.3 s of call = 3.955 s; `swap_off` at 0.3 s of land; ring 2 at land 1.6 s; `landed` at 2.4 s; 4.2 s after `landed` is 1.33 s past the cut |
| m7 v8 caption | "Now you know [12] / what that file's worth." [23] | Resolved |
| m8 pre-roll logs `/tts` | `bark_end` from the last bark | Resolved |

## Checks

- **Beat grid and total:** all fourteen cuts on beat k = 0.19 + 0.6592k (k12 8.100 ... k96 63.473); split 70.063 against k106 70.065 (2 ms); sum 74.113. The hook's 2.30 is the accepted off-grid cut.
- **Planned VO against gates (cut - cue - 0.30):** v1b 5.43 / 4.56; v2 2.80 / 2.10; v3 4.11 / 2.94; v4 3.46 / 2.82; v5 3.45 / 3.29; v6 3.98 / 3.29; v7 3.05 / 2.40; v8 4.12 / 2.94; v9 4.47 / 3.76; v10 3.36 / 2.82; v11 4.67 / 3.36. Tails 1.17, 1.00, 1.48, 0.94, **0.46**, 0.99, 0.95, 1.47, 1.01, 0.84, 1.61: the script's figures are right. v10 at its slowest predicted read still ends 0.66 s before Yusuf's audio (53.126).
- **Glyphs in the 412-1492 window (probe frame 06, leftmost/rightmost dark pixel):** title "The notepad" 413 to 552; goal line 417; Name cell text 424; pad box right border 1489; Home postcode header ends 1476, cell values end 1471 to 1475, so every needed glyph is inside, with 16 to 21 px to spare on the right and 1 px on the left. The T is tight but inside. x does not change with the top pin.
- **t09 timeline:** in = write + 2.15, out = write + 12.70, hold 14 s: 1.3 s spare. Write at 10 s at the latest, so the take is done by about 24 s, before the cooler walk at about 30 s.

## Minor

### m1. 16:9 call inset ("band y 320-800, centred") lands on Ring Payroll and Stop calling; the 1:1 whole-log inset cannot clear them

- **Where:** Caption footprint table, call row; shot table, call (`log1_box` whole log in 16:9 and 1:1).
- **Problem:** at the bottom scroll (frame 02) Ring Payroll is at x 430-557, y 672-722 and Stop calling at x 430-552, y 726-770. A centred 1080 px inset (x 420-1500) over y 320-764 covers both, which contradicts "clear of the buttons". In 1:1 the inset is the full 1080 px window width, so it can only avoid them vertically, and the whole log is 444 px tall: 2-line caption (about y 190) to the Ring top (672) leaves 480 px, 12 px of margin per side with the 3-line footprint breaking it.
- **Fix:** 16:9: put the call inset at x 760-1840, y 320-764 (the log text ends at x 739, the buttons at x 557, "Calls left" at x 655), off-centre to the right and partly over black. 1:1: use the three stall lines as in 9:16 (about 190 px tall) at y 300-490; it carries v5's point and clears everything. Simplest: use the stall crop in all three aspects. The land inset (about 200 px tall, no buttons near it, "See what happened" at y about 980) can sit at y 320-520 in 16:9 and y 300-500 in 1:1, centred.

### m2. The land swap clicks Rate and Home postcode at y 158, under the top caption from 1.0 s

- **Where:** shot table, land (`scrollTop` kept at the call value); scroll plan, land/swap row.
- **Problem:** at scrollTop 152 Priya's row is at y 158 (frame 02) and the headers at y 100-140. v6's cue is 30.85, 1.0 s into the shot, and `voPos: "top"` puts its two-line caption over y 0 to about 190. The un-jot (0.3 s) and the Home postcode jot (0.9 s) just beat the caption, but the jotted cell, the visible proof of "three details", then sits under it for the rest of the shot.
- **Fix:** hold the swap at scrollTop about 60 (the row at y = 310 - scrollTop, so y about 250; Ring at 848 - scrollTop, so about 788), then let `ring()` take the sheet to the bottom after ring 2 as it does anyway. Record the three element rects at `swap_off` and `swap_on` as already planned; if the dry run shows the caption does not reach the row, keep 152 and drop this.

### m3. Two glyph figures in the Framing paragraph are wrong, and the cell frame is clipped

- **Where:** Framing, "every Home postcode value ends by about x 1462 (header too)" and the fallback "postcode text still inside by 26 px".
- **Problem:** measured on frame 06, values end at x 1471 to 1475 and the header at 1476. The window still holds them (16 to 21 px), but the fallback window x 408-1488 leaves 12 to 17 px, not 26. The Home postcode cell frame (x 1408-1495, border at 1494-1495) is cut by about 4 px at x 1492 in every notepad shot, including the jotted green frame in the land shot.
- **Fix:** correct the figures (1471/1476; fallback 12 px at the header). Note the 4 px cell-frame clip as accepted: no window of 1080 px holds the T at 413 and the cell border at 1495. Keep `table_fit` as the check, but make it test Home postcode text and header (x 1476) rather than only "text".

### m4. Pad and goal inset places are still "if no clear place exists"; the pinned values can fix them now

- **Where:** shot table, pad (inset "from 0.9 s ... if no clear place exists the pad inset starts after the last jot (2.8 s)"); Caption footprint table, goal and pad rows; Framing, "probe y values were taken unpinned".
- **Problem:** the fallback would put a 300 px inset on screen for the last 1.1 s of a 3.955 s shot. A clear place exists. Pinned values (frame 06 minus 61, frame 03 for the first screen): Priya's row y about 310 (cells and cursor), rows 2-6 y 349-501, sheet bottom y 521, pad box y 582-737 (text lines y 604-716), Ring y about 848.
- **Fix:** 16:9 and 1:1, pad: inset x 420-1500 (1:1 x 0-1080), y 530-830 (300 px, below the sheet, above Ring, above the foot caption, clear of every jotted cell); start it at 0.9 s as written and delete the 2.8 s fallback. Goal: inset y 540-600 on the first screen (the pad area is empty, so it covers nothing), clear of the row where the cursor rests (y 310). 9:16: above the panel, as written. Re-measure in the dry run.

### m5. 9:16 key and fake inset position is not stated, and the foot caption covers the card's lower half

- **Where:** shot table, key and fake (9:16 insets); Caption footprint table (no key/fake row).
- **Problem:** in 9:16 the narrow card fills most of the 1920 px frame and the caption sits at the foot (lowest 26%, y 1420+). An inset with no place stated could land on the sentence it duplicates or on the caption.
- **Fix:** top-anchored, x 0-1080, y 48-152 for all three (each is one line at 540 px: the tell-anyone sentence, the Priya line, the From line, about 100 px at 2). It is above the caption and the sentence sits mid-body. Add a "key, fake" row to the Caption footprint table (caption at the foot; 9:16 inset at the top, 16:9 and 1:1 none). The dry run only needs to confirm the card header does not start above y 152.

### m6. v5 is the one planned tail under 0.8 s and its gate fails at the slow end of the analogues

- **Where:** VO table v5; Exceptions 3; Owner question 2.
- **Problem:** the worst-case table tops out at 3.4 s (0.49 a word). The analogue the R2 review quoted for question lines ran 0.54 a word (ca17 v9 take 1), which is 3.78 s here: past the 3.45 gate. The reserve, "Miss one, they tell you which.", says the same thing in six words, with a tail of 0.93 s (the script says 0.95). Owner question 2 lists only the v1 tail among the exceptions that need a yes; v5 (0.46 s) and Yusuf's end line (0.73 s) are in Exceptions 3 but not in the question.
- **Fix:** make the six-word line the primary (drop "and") and keep the seven-word line as the fallback, or keep it as written and accept a voicing round. Either way add v5 and Yusuf's 0.73 s tail to Owner question 2, and correct the reserve's tail to 0.93.

## No finding

Beat grid, total, planned reads against gates, v1's 0.49 s tail (accepted), t09 against the cooler walk, the title T at x 413, take timelines, scroll plan wording for `landed_top`, chips, captions and counts are as above and hold. The 9:16 window is a whole-number factor of the source (one source pixel to one output pixel) as accepted in R2.
