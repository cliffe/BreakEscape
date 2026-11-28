# ca11 trailer script r5: review R4 (delta)

Script: `docs/video/scripts/ca11_trailer_script_r5.md` (be40a357f) against r4 (5784549b6) and the R3 review (`ca11_trailer_r4_review_R3.md`, 99d987cf2). Probe numbers from `ca11_probe_HANDOVER.md`. Delta only; accepted rulings (hook off-grid, hidden bubbles, v1 and Yusuf tails, the t03n crop) not reopened.

**Counts: 0 B, 0 M, 4 m.**

## R3 status

| R3 | r5 | Status |
|---|---|---|
| m1 call inset on the buttons | stall crop in all three aspects: 16:9 x 760-1840, y 320-764 (log text ends x 739, buttons x 557, "Calls left" x 655); 1:1 y 300-490; land y 320-520 / 300-500 | Resolved. Clears Ring (y 672-722) and Stop calling (726-770) |
| m2 swap under the caption | swap at scrollTop about 60, row y 250, Ring y 788, no clamp | Resolved in kind; timing and caption wording open (m1, m2) |
| m3 glyph figures, cell clip | values 1471-1475, header 1476, fallback 12-17 px, 4 px clip accepted, `table_fit` tests the header | Resolved. Arithmetic checked (1492-1476 = 16, 1492-1471 = 21, 1488-1476 = 12; border 1494-1495 cut by 3-4 px) |
| m4 pad and goal places | goal y 540-600, pad y 530-830, pinned y list, 2.8 s fallback deleted | Resolved; one wording claim wrong (m3) |
| m5 key/fake 9:16 | top-anchored x 0-1080, y 48-152; row in the footprint table; dry-run check | Resolved |
| m6 v5 | six-word primary, seven-word reserve, tail 0.93 / 0.46, rulings list | Resolved. See v5 check below |

## Checks that pass

- **v5 consistency.** Primary "Miss one, they tell you which.": 6 words, 2.82 s, tail 29.854 - 26.10 - 2.82 = 0.93 (VO table), worst read 2.6-3.2 gives slack 0.25 and tail 0.55 (worst-case table), caption counts [9]/[20], truth check unchanged, closeness sentence now names v9 and v10 (0.17, 0.16). Reserve "and they tell you which.": 7 words, 3.29 s, tail 0.46, caption [9]/[24], purpose and Exceptions 3 say it is accepted only if voiced. The "0.05 / 0.35" row and the "v5 comes within 0.05 s" text are gone; no stale v5 figure remains (grep for 0.05, 0.35, 0.46).
- **Counts.** Eleven new lines (v1b-v11); reserves: three length (v1b, v9, v11) plus v5, v6, v7, only, cta = eight rows in the reserve table. Matches Owner question 2.
- **Total and grid.** Shot lengths sum to 74.113; cuts, cues and gates unchanged from r4 (R3 verified the grid). The only edits to the shot table are the call and land rows' inset and scroll text.
- **Caption footprint against the inset table.** Shot rows and the footprint table agree on the call inset (three stall lines, about 190 px at 2), the land inset (landed_box from 2.5 s), goal and pad (one inset each) and key/fake (9:16 only). 1:1 frame equals the 16:9 y values with x 0-1080 (window x 412-1492 at 1). Call/land insets start at y 300-320, below the 2-line top caption (about y 190) and below the 26% three-line band (281). Pad inset ends y 830, above the 2-line foot caption (about y 890+); it would touch a three-line foot caption (band from y 799), but v4 is two lines.
- **Glyph and pin values.** Pinned y values are the frame-06 values less 61 px (root y 113 to 52 matches the handover's bezel y 22 after call 1). Row y 310, sheet bottom 521, pad box 582-737, Ring 848 all consistent with scroll 152 giving row y 158 and 60 giving 250 / 788.
- **Clamp.** At about 60, un-jotting Rate (scrollHeight down about 28, max scroll 152 to about 124) does not clamp. The fallback paragraph is coherent.

## Minor

### m1. The scrollTop 60 write is described as "at the shot start" in two places and "at `swap_off`" in three, and those are 0.3 s apart

- **Where:** shot row land ("set to about 60 at the start of the shot"); scroll plan land/swap ("set at `swap_off` (the shot start)"); t03n actions ("at `ring_1` + 3.955 set scrollTop to about 60, un-jot Rate"); timeline table (`swap_off` = `ring_1` + 3.955).
- **Problem:** the call shot is 3.955 s with Ring at 0.3 s, so the land shot starts at `ring_1` + 3.655. `ring_1` + 3.955 is 0.3 s into land, which is when Rate is un-jotted (shot row: 0.3 s) and when `ring_2` = `swap_off` + 1.3 lands at 1.6 s. A write at `swap_off` shows the call's 152 view for the first 0.3 s of the land shot, then a 92 px jump. "Shot start" and `swap_off` are different instants.
- **Fix:** write the scroll at `ring_1` + 3.655 (land start; mark `scroll_set` there, with the three rects), un-jot at `swap_off`. Change the scroll plan to "set at the land shot's start, `ring_1` + 3.655" and the t03n action to "at `ring_1` + 3.655 set scrollTop to about 60; at `ring_1` + 3.955 un-jot Rate". Add the instant to the timeline table. (Both writes must still follow the call shot's last frame, so +3.655 is the earliest.)

### m2. "Below the top caption" holds for v6's two lines, not for the 26% band the script defines

- **Where:** land shot row ("row at y about 250 ... sits below the top caption"); footprint note ("The top caption band is the highest 26% of the frame (3-line footprint)").
- **Problem:** 26% of 1080 is 281 px, so a row at y 250 sits inside the band as defined. It clears only because v6's caption is two lines (about y 190, R3's figure) and its cue is 1.0 s in, after the jot at 0.9 s. The claim is true but rests on an unstated assumption, and a reader applying the band rule would think it fails.
- **Fix:** say "clears v6's two-line caption (about y 190)" in the land row, and add "row y 250 is inside the 3-line band, so check by still at 1.0 s and later" to the footprint note.

### m3. The goal inset does not "cover nothing"

- **Where:** footprint table, goal row ("the pad area is empty, so it covers nothing"); pad row; pad shot row ("Jotted: 4 of 4" and "Calls left: 3" stay in the panel).
- **Problem:** the first-screen strings (handover) run sheet, then "Notepad", "Click cells on the sheet to jot them down.", "Jotted: 0 of 4", the caller hint, Ring Payroll, "Calls left: 3". With the sheet bottom at y 521 the goal inset (y 540-600) sits over the "Notepad" heading and the hint line, and the pad inset (y 530-830) over the heading, hint, "Jotted: 4 of 4" and the pad lines. Nothing needed is hidden (the pad inset shows the pad's own lines), but "covers nothing" is wrong and the counter will not be visible at 16:9 and 1:1 during the pad shot.
- **Fix:** reword to "covers only the empty pad's heading and hint line (goal) and the pad itself (pad)", and drop "Jotted: 4 of 4" from the list of things that stay visible, or accept it hidden. Confirm in the dry run.

### m4. Exceptions 3 says everything else is "0.84 s or more"; cta is 0.80

- **Where:** Exceptions item 3 (edited in this round); VO table cta row.
- **Problem:** 74.113 - 70.26 - 3.048 = 0.805, which the table prints as 0.80. It is not under 0.8, so no exception is needed, but the sentence is false as written. (Carried from r4; the line was rewritten this round.)
- **Fix:** "0.80 s or more".

## No finding

The v5 change, the caption counts, the reserve counts, the inset table against the shot rows in three aspects, the clamp logic, total 74.113 and the cut beats hold.
