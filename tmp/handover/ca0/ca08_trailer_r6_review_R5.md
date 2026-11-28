# ca08 trailer script r6: review R5 (delta of r5 to r6)

Script: `docs/video/scripts/ca08_trailer_script_r6.md` (91c253df5), diffed against r5; compared with review R4 (`ca08_trailer_r5_review_R4.md`, 6409507af). Checked against the end-panel probe still (`scratchpad/ca08-probe/hour/probe_first_hour_09_end.png`), the hook frame (`scratchpad/r4rev08/niamh35.png`, t01 at 3.5 s; crops in `scratchpad/r5rev08/`), and `tools/video/remotion/src/components/CaVo.tsx` and `ca.ts` for the caption geometry. Script not edited.

Counts: **B 0, M 0, m 4.** R4 m1, m4 and m5 are fixed; m2 is fixed in substance with new loose ends (m2, m3 below); m3 is changed but the number is still wrong (m1 below).

## R4 findings, status in r6

| R4 | Status |
|---|---|
| m1 landed patch | Fixed (lines 162, 174). Probe still: end-panel fill (29, 46, 61) runs x 648 to 1271, border (74, 97, 118) at x 646 to 647 and 1272 to 1273, outer (20, 32, 43); bottom border y 729 to 730, fill still (29, 46, 61) at y 724. Patch x 648 to 1270, y 668 to 724 flat (29, 46, 61) touches no border and leaves no step. Buttons y 676 to 719, x 658 to 910, inside. |
| m2 hook bar | Bar top now 894 (line 181), mask boxes added for 16:9 and 1:1 (line 172), dry-run list extended (line 274). New loose ends: m2, m3. |
| m3 9:16 band | Rule now applied in 9:16 (line 185), but with the wrong input: m1. |
| m4 stale layout line | Fixed (line 133: starting layout until the read click at shot 1.965, then after-read). |
| m5 A3 rate | Fixed (line 125). 69 characters with spaces (24 + 22 + 21 + 2 breaks... 21 + 24 + 22 = 67, plus 2 = 69), 4.16 s gives 16.6; A2 is 57 + 2 = 59 in 3.59 s, 16.4. Both figures recompute. Slots 36.34 / 37.89 / 41.48 / 45.64 give 1.55, 3.59, 4.16 s. |

Hook stills: bar top gradient y 892 to 896, solid by 900; text row 1 at y about 920 and row 2 about 965; black border from y 1060; Skip x 1383 to 1557, y 977 to 1037; row 1 text ends x 1352. The 16:9 mask x 0 to 1370 clears the text by 18 px and Skip by 13 px, so "Skip stays" works. 894 is right to within the 2 px of edge gradient (892 is the first changed row).

## Major

None.

## Minor

- **m1. The 9:16 Anjali band top "y 843" uses the 16:9 cue height in a 9:16 frame; the correct value is about y 820 (line 185, and "y 843" in line 274).** The 281 px is not "the cue plus 12". It is the distance from the frame's bottom edge to the top of a three-line cue in a 1080-high output: `bottom` 6% of the frame height (65) plus the plate (3 x 60 px lines + 2 x 13 padding + 2 x 4 border = 214), which is 279 to 281. In `CaVo.tsx` the size is `voSize = round(min(w, h) x 0.056 / 4) x 4` = 60 in all three aspects (min side 1080), the border is 2 x unit (unit = 2), and `bottom = round(h x 0.06)` is a fraction of the output height, so in 9:16 (h = 1920) it is 115, not 65. So the three-line cue plus the 12 px clearance is 115 + 214 + 12 = **341 output px**, not 293, and the 293 / 2 step is applied to a number that belongs to the 1080-high frame. Both of the script's coordinate spaces are right in themselves (2 output px per source px, window bottom y 990 = output 1920, window top y 30 = output 0); only the input is wrong. Formula for any aspect: `band top (output y) = H_out - (round(0.06 x H_out) + 3 x 60 + 2 x 13 + 4 + 12)`, then source y = window top + output y / s, with s output px per source px. Values: 16:9 and 1:1 (H 1080, s 1): 1080 - 291 = 789 (the script's 787 comes from a 799 measured top; 801 by this formula; the dry-run still decides, within 2 px); 9:16 (H 1920, s 2): output 1579, source 30 + 1579 / 2 = **819.5, use y 820** (equivalently 990 - 341 / 2). With 843 the cue top would sit about 35 output px above the band, over her jacket, with 12 px of clearance missing: the same defect R4 m3 reported, 9 px then and about 47 px now (relative to the rule). 820 is above the bar top (848), so the rule's "higher of" picks it; the band then covers 28 source px (56 output) of her jacket above the bar, which is fine (her head ends far above, y 35 to about 300). Fix: line 185, "the same rule applies with the 9:16 bottom margin (6% of 1920 = 115): the three-line cue plus 12 px is 341 output px, so the band top is 990 - 341 / 2 = y 820 (source)"; line 274, "(y 820)". If the shot sets `shot.dialogue` with a live line, `CaVo` moves the plate (16:9 and 1:1 landscape: `0.23 h + gap`; portrait unchanged), so also state in the dry run that the band top is read from the actual burned still, not the formula.
- **m2. The hook mask's own "whichever is higher" sentence contradicts its numbers (line 181).** "The band top is 894, or the two-line caption's top less 12 px, whichever is higher." A two-line burned cue is 2 x 60 + 26 + 8 = 154 px tall on a 65 px margin, so its top is y 1080 - 219 = 861 in 16:9 and 1:1, minus 12 = **849**, which is higher than 894 and so wins; in 9:16 it is 990 - (115 + 154 + 12) / 2 = 849.5 (source). The boxes in line 172 (y 894 to 1060) and the 9:16 box (y 894 to 990) then don't follow the sentence. The mask only has to hide the bar's own two text rows (y about 900 to 1000) because the burned plate is itself opaque; the Anjali band has to reach up to the cue only to avoid a strip of bar and portrait between plate and band. Fix: either drop the sentence and say "the plate is opaque, so the mask stays at the bar's top edge (892 to 894)", or apply the rule to give 849 in all three aspects and write that in the table. Pick the first (smaller change). Also the bar edge is a gradient from y 892 to 900; say "about 892" so the mask doesn't leave a 2 px light line above it.
- **m3. The 1:1 hook mask stops 13 px short of Skip, and the row leaves Skip undecided (line 172).** The 1:1 hook row has the mask over "the same box as 16:9 (x 840 to 1370, y 894 to 1060)" and then "Skip patched or under the mask". Skip is x 1383 to 1557 on the still, so it is not under that mask, and a flat patch there sits on the translucent bar with the green jacket showing through (x 1080 to 1650 on the still), a visible slab. In 16:9 Skip is meant to stay; in 1:1 it is not. Fix: 1:1 mask x 840 to 1920, y 894 to 1060 (the window's full width, as the Anjali band is), which hides Skip and needs no patch; say so, and keep the 16:9 mask at x 0 to 1370.
- **m4. The 9:16 landed button patch's output range does not follow from its source box (lines 164, 174).** The patch is source y 668 to 724, 56 px, which at 0.5625 is 31.5 output px; the stated "output y about 1517 to 1559" is 42 px (the buttons' own height at scale 1, y 677 to 719), and the script does not say where the 0.5625 panel window is placed in the landed shot (the hour shots place it at output y 840). Carried over from r5, so R4 passed it as a dry-run item; the new x and y box makes it visible. Fix: state the placement (window top output y = P) and give the range as P + 668 x 0.5625 to P + 724 x 0.5625 (for P = 840: 1216 to 1247), or drop the output figure and keep "confirm in the dry run".

## Checks that pass

- **Hunks touched by the diff.** Title and status (no stale "round 5" in the body), A3 rate (m5), hour_a layout (m4), landed patch x and y (16:9 window x 480 to 1440, y 281 to 821 holds it), framing table hook row (16:9 mask x 0 to 1370 clears row-1 text x 1352 and Skip x 1383), 1:1 hook window x 840 to 1920 (1080 square, holds Niamh x 1090 to 1620 and the X patch x 1850 to 1920), landed rows (9:16 and 1:1 match the patch), Hook 9:16 paragraph, band paragraph, dry-run list. No other line in r6 differs from r5.
- **Hook 9:16 window x 1090 to 1630, y 30 to 990, mask y 894 to 990** is 96 source px, 192 output px, below the portrait. Skip (y 977 to 1037) is under the mask where it overlaps the window, as r5.
- **Neighbours.** Exceptions 1 and 6 still point at the hook and band. The dry-run list items match the text they cite, except for the 843 (m1). VO figures, gates and sums are untouched by the diff (R4 recomputed them).

## Rubric (CA, trailer-observable, r6 as written)

Unchanged from R4: 21 of 24 (F1 2, F4 2, O1 3, O2 2, O4 3, A1 3, A2 3, P1 3). The r6 edits are framing details and do not move any item.

## Assumptions

- The three-line cue height uses `CaVo.tsx` (plate, 60 px size, 6% margin); the real burned cues may use a different component or a `caption_top` override, so the dry-run still decides the last 2 px.
- The hook frame at 3.5 s (r4rev08/niamh35.png) stands for t01 at in + 0.1, since the bar is static during the line.
