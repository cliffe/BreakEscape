# ca15 trailer script r9: R5 combined delta check (sell, truth, silent viewer, timing)

27 Nov 2026. Reviewed: `docs/video/scripts/ca15_trailer_script_r9.md` (3efa64f10) against r8 (`git diff 3efa64f10~1 3efa64f10` is a new file, so I compared with `diff` against `ca15_trailer_script_r8.md`), `ca15_trailer_script_r8_review_R4_timing.md` and `ca15_trailer_script_r8_review_R4_sell.md`, and `docs/video/recipes/ca-trailer-rules.md`.

Counts: **0 Blocker, 0 Major, 6 minor.** Round 5, so minors only. Nothing found would visibly break the cut.

What was run: the beat grid, frame starts, every gate and slack figure recomputed by script; `lint-edit.mjs` on the writer's `probe_red.json` (0 errors, 17 warnings, all "take not found" or "not voiced") and on a copy of it, `probe_r9.json`, with beats 2 and 3 at 10 and 12 beats (6.3158 s, 7.5789 s) and two M18 insets added (0 errors, same 17 warnings); `CaSeats.tsx`, `CaInset.tsx`, `CaChapter.tsx` and `lint-edit.mjs` read for the chip, tab and inset geometry. No render, no still. Probe copy: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca15_r8/probe_r9.json`.

## R4 timing findings: do the dispositions close them?

| R4 finding | r9 disposition | My check |
|---|---|---|
| M1 red card `ATTACKER` tab | Fixed, per-shot `seat_labels` {"attack": "STAFF"} | **Closed.** The JSON in section 3 is the form `CaChapter.tsx` line 46 reads (`shot.seat_labels?.attack`), no edit-level `seat_labels` anywhere (`timeline.js` `withSeatLabels` would otherwise rename the real tabs). Lint 0 errors on the probe. Ruled point 4, sections 2, 3, 5, 10 and 12 agree; the section 10 integrator item is gone. |
| m1 M17 trade on beat 2 | Taken, 10 and 12 | **Closed.** See the recomputation below. |
| m2 v44 heard before its words | Lead 0.9 if v44 is 2.9 s or less | **Closed, with one refinement (m3 below).** |
| m3 M18 positions and wide rectangles | Positions for all three aspects, clause and subject-cell rectangles | **Closed in substance.** Geometry checked; two small geometry issues (m1, m2 below). |
| m4 beat 2 against M17 | 10 beats meets M17 | **Closed.** 0.2 + 4.752 + 0.8 = 5.75 s against 6.32 s; 9 beats (5.68 s) is too short. |

The R4 **sell** review's four minors are not in the r9 dispositions at all (m5 below).

## Recomputed, and correct

- **Beat grid.** b = 60/95 = 0.63158 s. b6 3.7895 s (frame 114), b14 8.8421 (265), b16 10.1053 (303), b28 17.6842 (531, 530.5 rounded up), b105 66.3158 (1989), b117 73.8947 (2217). Sum 6 + 10 + 12 + 5 + 8 + 10 + 10 + 8 + 7 + 5 + 4 + 8 + 12 + 12 = 117. All 14 shot starts in sections 2 and 3 match.
- **b28 on the drop.** The music starts at 37.442 s; 37.442 + 28 beats = 55.126 s, the `drop` in `guitar_motif_75.json`. Beats 2 and 3 together are 22 beats whichever way they split (10 + 12 or 11 + 11), so the cut into the red card, every later cut and the total are unchanged. The shot start is frame 531 (17.700 s), 16 ms after the beat, which is frame rounding and the same as r8.
- **Fixed line, beat 2 (10 beats).** Window 6.316 s, lead 0.1: gate 5.916 (script 5.92), clip 4.752, slack 1.16, ends 4.852, 1.46 s before the cut. Words per second at gate 11 / 5.92 = 1.86. `onlya` 3.900 to 6.370 and `onlyb` 6.370 to 8.652 (gap 2.44 to 2.51 s into the clip) are right from frame 114 (3.800 s). The cut to the wide at b14 (8.842 s) is 0.19 s after the line ends and 1.26 s of wide follows, so the shot has 1.45 s after the line, well over M17's 0.8 s tail. The wide is two beats (b14 to b16), as before.
- **v30, beat 3 (12 beats).** Window 7.579, lead 0.1: gate 7.179 (script 7.18). Eleven words, one stop: stops read 5.445 + 0.3 = 5.745; rate read 11 x 0.57 = 6.27; worst 6.27; slack 0.91; ends 6.37; 1.21 s before the cut; 1.53 words per second at gate. M17 need 0.2 + 6.27 + 0.8 = 7.27 s, which 12 beats (7.58 s) hold and 11 beats (6.95 s) do not. The re-time alternative (v30 5.95 s or less, back to 11 and 11) is arithmetically right: 0.2 + 5.95 + 0.8 = 6.95. The reserve v30r slack 1.48 is right (7.179 - 5.70).
- **Unchanged lines.** v31, v32, v41, v34, v35, v42, v43, v46 and v44 gates, both reads, slack and ends match the table to 0.01 s (words 4, 7, 10, 10, 7, 6, 3, 7, 6; stops 0, 0, 1, 1, 0, 1, 0, 1, 1). 85 narrator words. Peak 1.75 words per second, under 3.0. Every line ends 0.3 s or more before its cut.
- **v44 lead rule.** Gate at lead 0.5: 7.579 - 0.3 - 3.048 - 0.3 - 0.5 = 3.431 s. At lead 0.9: 3.031 s (the script's 3.03). With `cta_c` 2.880 s: 3.599 and 3.199 (script 3.60 and 3.20). The 2.9 s threshold is exactly "ends by 3.8 s, CTA at 4.1 s".
- **Balance figures** (16, 17, 18, 18, 12, 24 beats) and the F1 evidence (10.1 s before any card, cards 10.7 s) are right after the swap. Section 12 and the dispositions are consistent with the body; no stale 11/11 figure remains outside the stated alternative.
- **Truth and banned words.** Nothing in the r9 changes touches episode claims; the red-card tab `STAFF` adds no banned word. All chips, captions and card lines stay at 28 characters or fewer (longest 28, "building your own way round.").

## Minor

**m1. Beat 11's inset tab collides with the chip by about 6 px; the beats 5 to 8 clearance is 2 px.** The script says the chip "takes about 50 px from y 12" and that the inset tab needs y 36 or more. From the code: on a `full` seat (beats 5 to 8) the chip runs y 12 to 58 (16 px font, 11 px padding, 4 px borders). On a framed seat (beat 11, `defend`) it is `tabH` tall from y 10: 24 + 24 + 8 = 56, so it runs y 10 to 66. The inset's label tab sits 36 px above the inset (`bottom: bh - 2u`, tab 16 + 16 + 8 = 40 px tall, 4 px inside the box), so at `y` 96 its top is y 60. Beat 11 therefore overlaps the chip's lower 6 px wherever the two share x; the chip spans x 246 to 696, and a centred 600 px inset starts at x 660 in 16:9 and x 240 in 1:1 and 9:16, so it does in all three. The lint does not catch it (it only checks the tab against the top of the frame). Fix: put beat 11's inset at `y` 104 in 16:9 and 1:1 (the band is 224 px, so an inset up to 120 px tall still ends on the panel's top edge; keep it to 112 px), and say "chip 12 to 58 on a full seat, 10 to 66 on a framed one" in the table. 9:16 at `y` 160 is clear.

**m2. The 716 x 632 panel figure is the choice card; beat 11's inbox panel is 956 wide.** Row 11 of the shot table gives the panel as x 480 to 1436 (956 px), and the inbox height is not stated anywhere. The 224 px band above the panel, the 602 px side margins and the "inset above the caption" argument are all computed from 716 x 632, so beat 11's band is unmeasured, not 224. The side margin is 482 px in 16:9, still too narrow for a 1048 px inset, so the conclusion (inset above the panel) holds. Fix: add "beat 11: panel 956 wide, height to be recorded by t06b" to the M18 text; t06b already records the row rectangle.

**m3. The v44 lead rule could use lead 1.0, which is when the words appear.** The `only` lines come in at 1.0 s (`tag`), so lead 0.9 still has "Play the" about 0.1 s ahead of them. The gate at lead 1.0 is 7.579 - 0.3 - 3.048 - 0.3 - 1.0 = 2.931 s, so "v44 of 2.93 s or less takes lead 1.0, up to 3.43 s keeps 0.5" meets M13 exactly and loses nothing on the forecast (2.0 to 2.8 s). At 0.9 it is a 3-frame difference, so this is a tidy-up rather than a defect.

**m4. Windows are shorter in frames than in beat seconds on some shots.** The gate table uses beat seconds; the edit runs on whole frames. Beat 2 is 189 frames (6.300 s, not 6.316), v41's beat 189 frames (6.300 s: slack 0.20, not 0.22), v31's 94 frames (3.133 s: gate 2.733, slack 0.45), v46's and v35's 151 frames (5.033 s: slacks 0.64 and 0.54). v34 (190 frames) and the close (228 frames, 7.600 s) go the other way, which gives v44 an extra 0.02 s. No line is put at risk (thinnest is still v44 at about 0.03 s, then v34 0.12 and v41 0.20), but the "slack" column is up to 0.025 s generous. One sentence under the table saying so would do; the measured clips replace all of it at the M17 pass anyway.

**m5. The R4 sell review's findings are not dispositioned in r9.** Section 14 lists the R4 timing review only. The sell review's M1 and m1 are the timing review's M1 and m2 and so are covered. Not covered: sell m2 (`TO FIND ITS OWNER`, the 9b alternative chip, is still absent from section 3's chip list and from the chip-width table; at 17 characters it ends near 528 px on a framed seat, so it fits), sell m3 (the close says the two roles twice in 6 s; optional, owner question 1 already carries the alternative tagline) and sell m4 (name the PC line as the intended 9b cut and the find as the fallback; r9 still says "chosen on picture"). Add three rows; "no change, per CA0" is a fine disposition for m3 and m4 if that is the ruling.

**m6. Section 13 describes two different methods.** The first paragraph says the beat 2 and 3 figures "were recomputed by hand"; the first bullet says "A check script recomputes the beat sum ... Every figure in sections 2 and 3 is its output." The lint-probe bullet also describes `probe_red.json`, whose beats 2 and 3 are still the r8 durations (6.9474 s each; the probe was not rebuilt for 10 and 12). I rebuilt it (`probe_r9.json`) and it lints at 0 errors, so the claim holds, but section 13 should say which figures came from which run, and that the red-card probe is the r8 split.

## Truth, sell and silent-viewer notes (no findings)

- The change of split improves the silent viewer slightly: the title card (definition on screen) now holds 7.58 s, and v30's caption plus the card's own text give two copies of the line for the whole of it. Beat 2 is shorter, but the two fixed-line captions are unchanged and each is up for 1.9 to 2.3 s.
- The `STAFF` tab on a red ground over "Staff take the shortcut" reads as intended. R4 sell offered `THE OFFICE` as the second choice and the script keeps it as the alternative. No further point.
- The b14 wide cut lands 0.19 s after the fixed line's last word. That is a normal cut-on-the-end and sits inside M17's tail for the whole shot (1.45 s). The "walk off before mark + 7.9" check is 0.06 s later than the wide's actual start (mark + 2.79 + 5.05 = 7.84), which does no harm because the wide is the same take.

## Not checked

No take exists, so every crop, hold, bubble hide and M18 rectangle is a forecast; the 524 px figure and the inset heights are still estimates. Ten narrator lines are unvoiced, so every gate is a forecast. No render and no stills (instructed). SecGen was not opened.
