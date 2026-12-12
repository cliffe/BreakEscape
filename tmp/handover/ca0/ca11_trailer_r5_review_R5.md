# ca11 trailer script r5: review R5 (delta, final)

Script `docs/video/scripts/ca11_trailer_script_r5.md`, be40a357f to 0a8954ca6 (2becf213c fixes), against `ca_final5_vo_manifest.md` and `ca_final5_vo_measured.json` (0d8670144). Script not edited.

**Counts: 0 B, 0 M, 3 m.** No clearance under 0.3 s and no overlap with a cast line. Smallest clearance to a cast line is v10 to Yusuf, 0.784 s. Smallest tail to a cut is v10, 0.584 s.

## R4 status

| R4 | Status |
|---|---|
| m1 scrollTop 60 | Fixed and consistent. Land row, scroll plan, t03n actions and timeline table all say write at `ring_1` + 3.655 (land start: 25.899 + 0.3 ring + 3.655 = 29.854 checks), un-jot Rate at `swap_off` = `ring_1` + 3.955 (0.3 s into land), Home postcode 0.9 s, ring_2 1.6 s. |
| m2 caption clearance | Fixed in the land row (two-line caption, about y 190; row y 250; band y 281; still check at 1.0 s and later). No change to the footprint note; the land row carries it. Acceptable. |
| m3 inset wording | Fixed. Goal row names the "Notepad" heading and hint line; pad row says "Jotted: 4 of 4" is hidden at 16:9 and 1:1 (accepted); the pad shot row no longer lists the counters. See m2 and m3 below. |
| m4 "0.80 s or more" | Fixed in Exceptions 3 (cta 0.805 supports it). Needs the measured update below. |

## Measured against the script (cue and cut from the shot table; end = cue + measured duration)

| Line | Cue | Dur | Speech end | Cut | Tail to cut | Next cue / cast line | Clearance |
|---|---|---|---|---|---|---|---|
| v1 | 2.50 | 5.112 | 7.612 | 8.100 | 0.488 | v1b 8.30 | 0.688 |
| v1b | 8.30 | 3.672 | 11.972 | 14.033 | 2.061 | v2 14.23 | 2.258 |
| v2 | 14.23 | 1.680 | 15.910 | 17.329 | 1.419 | v3 17.53 | 1.620 |
| v3 | 17.53 | 2.832 | 20.362 | 21.944 | 1.582 | v4 22.14 | 1.778 |
| v4 | 22.14 | 2.976 | 25.116 | 25.899 | **0.783** | v5 26.10 | 0.984 |
| v5 | 26.10 | 1.968 | 28.068 | 29.854 | 1.786 | v6 30.85 | 2.782 |
| v6 | 30.85 | 3.264 | 34.114 | 35.128 | 1.014 | v7 35.73 | 1.616 |
| v7 | 35.73 | 2.040 | 37.770 | 39.083 | 1.313 | v8 39.28 | 1.510 |
| v8 | 39.28 | 2.088 | 41.368 | 43.697 | 2.329 | v9 44.20 | 2.832 |
| v9 | 44.20 | 3.144 | 47.344 | 48.971 | 1.627 | v10 49.27 | 1.926 |
| v10 | 49.27 | 3.072 | 52.342 | 52.926 | **0.584** | Yusuf audio 53.126 | 0.784 |
| v11 | 58.50 | 2.808 | 61.308 | 63.473 | 2.165 | only 64.47 | 3.162 |
| only | 64.47 | 4.752 | 69.222 | 70.063 | 0.841 | cta 70.26 | 1.038 |
| cta | 70.26 | 3.048 | 73.308 | 74.113 | 0.805 | end | n/a |

Yusuf's end line speech ends 57.476; v11 starts 58.50 (1.024 clear). Hook: v1 starts 0.51 after the hook cut, unchanged. Every clip is inside its gate (cut - cue - 0.30). Gate slack: v1b 1.76, v2 1.12, v3 1.35, v4 0.48, v5 1.48, v6 0.72, v7 1.01, v8 1.82, v9 1.33, v10 0.29, v11 1.86.

## Exact list of figure updates in the script

1. **Status line (line 3):** "Not captured, not voiced (eleven new narrator lines)" becomes voiced 28 Nov 2026 (v1b to v11, Sulafat), not captured.
2. **VO table, Est./measured and Est. tail columns:** replace estimates with measured and bold them. Durations/tails: v1b 3.672 / 2.06; v2 1.680 / 1.42; v3 2.832 / 1.58; v4 2.976 / **0.78**; v5 1.968 / 1.79; v6 3.264 / 1.01; v7 2.040 / 1.31; v8 2.088 / 2.33; v9 3.144 / 1.63; v10 3.072 / **0.58**; v11 2.808 / 2.17. Only (0.84) and cta (0.80) unchanged. Gate, cue and cut columns unchanged.
3. **Paragraph above the VO table ("Kept as voiced..."):** say v1b to v11 are now voiced too; "Everything else is NEW" and the estimate sentence (0.42 s a word) become history. Measured plain lines ran well under 0.42 (v3 0.40, v7 0.29, v8 0.30 s a word).
4. **Pace paragraph (line 71):** v7 is 2.040 s (3.43 words a second), not 2.40 s and 2.9; it is inside the 3.5 limit, not the "3.0 estimate limit". Also record v8 3.35 and v5 3.05 w/s (manifest marks all three FAIL(pace) on the older 3.0 convention; all inside the 3.5 limit).
5. **Worst-case table and its sentence (lines 73-86):** obsolete once measured. Replace by measured slack and tail (above). "v9 (0.17 s) and v10 (0.16 s) come closest" becomes v10 (slack 0.29) and v4 (0.48).
6. **Reserves table:** none voiced. v9 purpose ("primary comes within 0.17 s of its gate") is moot (measured slack 1.33); v1b, v11 length reserves moot (slack 1.76, 1.86); v7 stays a pace fallback only; v5 reserve (tail 0.46) still hypothetical. Mark all as not needed or keep as spare.
7. **Clearances around cast lines (line 101):** "v10 ends at about 52.09 on the estimate (52.47 at the slowest predicted read); Yusuf's audio starts 53.126, so 1.0 s clear (0.66 s at the slowest read)" becomes v10 ends 52.342, 0.78 s clear of Yusuf's audio at 53.126. v11 "1.03 s clear" becomes 1.02 (1.024).
8. **Exceptions 3 (accepted tails):** add v4 0.78 s and v10 0.58 s (CA0 accepts 0.784 and 0.588) next to v1 0.49 and Yusuf's end line 0.73. "Everything else is 0.80 s or more on the estimate" becomes "on the measure" (next lowest: cta 0.805, only 0.84). Drop the extension sentence ("extended after voicing") or mark done.
9. **CA0 rulings used (line 278):** add v4 (0.78 s) and v10 (0.58 s).
10. **Owner question 2 (line 286):** "need voicing; about 33 s on the estimates" becomes voiced, 29.54 s measured; the reserve counts are moot.
11. **Captions timing:** no change. Captions start at the cue and hold to the cut (v1b, v8, v11 are on screen 2.1 to 2.3 s past speech; v4 and v10 about 0.6 to 0.8 s). Cue table unchanged: no cue moves.
12. **Cut and cue table, shot lengths, total 74.113:** no change.

## Minor

- **m1. Manifest tails are rounded off the gate, not the cut.** The manifest's tail = rounded max + 0.3 - dur, so it prints v4 0.784 and v10 0.588; from cue and cut they are 0.783 and 0.584. The CA0 figures are within 0.004 s, so the ruling stands. Quote 0.78 and 0.58 in the script (two decimals, as the rest of Exceptions 3 does) so the two sources agree.
- **m2. Pad row typo.** The pad shot row now ends "(placement under Caption footprint)| **v4**", with no space before the pipe. Markdown renders it, but the table row is the one edited this round. Cosmetic.
- **m3. Goal inset and "Jotted: 0 of 4".** The goal row says the inset (y 540-600) covers the "Notepad" heading and the hint line, but the counter "Jotted: 0 of 4" sits in the same stack and may fall under it. Nothing needed is hidden (the counter reads 0 and the topic shot shows it), so the dry run only needs to confirm, not a design change.

## No finding

Scroll plan, takes table and timeline agree on the 60 write. v2 sits entirely inside the red card; v7 starts after the flip join; v9 and v10 captions fit their holds; every line clears its next line by 0.69 s or more.
