# ca15 trailer script r8: R4 delta timing and silent-viewing review

27 Nov 2026. Reviewed: `docs/video/scripts/ca15_trailer_script_r8.md` (635412c97) against `docs/video/recipes/ca-trailer-rules.md` at b071fcc8f (M1 to M18), and against the R3 timing review of r7 (`ca15_trailer_script_r7_review_R3_timing.md`, e8c4af123).

Counts: **0 Blocker, 1 Major, 4 minor.**

What was run: the beat grid, frame starts, every unvoiced line's gates and the close's ceilings recomputed by script; ffprobe and silencedetect on `only.mp3` and `cta.mp3`; `guitar_motif_75.json` read for bars and sections; `lint-edit.mjs` on the writer's probe (0 errors, 17 warnings, all "take not found" or "not voiced") and on a copy with a fix applied; the six writer stills, the 9:16 title card and the red card opened; one new 1:1 still of the red card with the fix. No full render. The new still and probe copy are in `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca15_r8/` (`probe_red.json`, `red_staff.png`).

## R3 timing findings: status

| R3 finding | Status in r8 |
|---|---|
| B1 close does not fit 1:1, poor in 16:9 | Fixed. Staged close, split 4.0 s. Stills at close + 2.5 s and + 5 s read cleanly in 1:1, 16:9 and 9:16 (9:16 opened by me; the writer had not opened it). Chips are up 3.0 s (frames 2019 to 2109), checked. |
| M1 v44 caption under the halves | Fixed. No burned caption on the close; v44 hidden at lead 0.5 (but see m2). |
| M2 v30 lint | Fixed. Three-line `caption`, 27 maximum; probe lints at 0 errors with `kind: "product"`. |
| M3 bubble under a caption | Fixed in the specs (t19, t11b hide the bubble layer, marks from game state). The hide has no switch yet; listed for the integrator. |
| m1 frame-rounded cues | Fixed. All 14 shot starts match the script (0, 114, 322, 531, 625, 777, 966, 1156, 1307, 1440, 1535, 1611, 1762, 1989; end 2217). `onlya` 3.900 to 6.370 follows from frame 114. |
| m2 9b load | Fixed. Two captions, switch at 1.90 s, line ends 0.32 s before the cut. |
| m3 brand twice | Fixed. Title card shows only the `CYBER AWARE` tab (9:16 still). |
| m4 rules reference | Fixed. b071fcc8f is the latest commit on the rules file. |
| m5 chip row 1.8 s | Fixed, 3.0 s. |
| m6 Nilesh switch | Fixed, 2.35 s. |
| m7 v11 path | Fixed. |

## What passes (rechecked)

- **Length.** 6 + 11 + 11 + 5 + 8 + 10 + 10 + 8 + 7 + 5 + 4 + 8 + 12 + 12 = 117 beats = 73.895 s, inside 70 to 75 s. Close is 12 beats; split 4.0 s; the close lasts 228 frames (7.600 s). Balance figures (17 / 16 / 18 / 18 / 12 / 24 / 12 = 117) are right.
- **VO gates.** All nine unvoiced lines recomputed: gate, stops read, rate read, slack and words per second match the table to 0.01 s. Thinnest: v44 0.01, v34 0.12, v41 0.22, v30 0.28. Peak 1.75 words/s at gate, against 3.0. Every line ends 0.3 s or more before the cut or next line. 85 narrator words is right.
- **v44.** Gate 3.43 s is the close (7.579) less 0.3 clear, less the 3.048 s CTA, less 0.3 clear, less lead 0.5. Rate read 3.42 s (6 x 0.57), stops read 3.27 s. It passes the rule as written with 0.01 s. The forecast from cached six-word clips is 2.0 to 2.8 s, so the real slack is near 0.6 s to 1.4 s, and v44r is the stated reserve. Accepted.
- **Batch clips.** ffprobe: `only.mp3` 4.752 s, `cta.mp3` 3.048 s. `only`: ceiling 6.55, 1.80 s spare. `cta` starts 4.1 s, ends 7.148 s; tail to the beat cut (7.579) 0.43 s, to frame 2217 (7.600) 0.45 s. Meets 0.3 s clear. silencedetect puts the fixed line's mid gap at 2.440 to 2.510 s, so the A to B switch at 2.47 s is inside it.
- **Captions and chips.** Every caption line, chip, card line and close chip counted: longest is 28 ("building your own way round."), then 27 for six lines. None over 28. Chip right edges recomputed: `HAND IT TO THE SERVICE DESK` 712, `PLUG IT IN, OR HAND IT IN?` 696.
- **Music against the analysis.** `guitar_motif_75.json`: first downbeat 2.075 s, bar 2.526 s. 37.442 s is bar 14, so the start is on a bar line. 55.126 s is bar 21 and is listed as a `drop` section; it is 28 beats (7 bars) from the start, so b28 is the cut into the red card. 117 beats is 29 bars + 1 beat, as stated; the 2.5 s fade begins at about 71.4 s, under the CTA, which is already ducked. Nothing wrong. One observation, no action: a `lift` section sits at b104 (103.124 s), one beat before the close starts at b105. Moving the cut to b104 would leave beat 12 at 11 beats (6.95 s), which cannot hold Nilesh's 6.94 s line with 0.2 s lead and 0.3 s clear, so leave it.
- **Clearances.** Joanne's hook ends 2.63 s in, fixed line starts 3.90 s. 9b: Joanne ends 0.32 s before the cut; v43 starts 0.43 s after it. v42 ends 0.90 s before 9b. v34 ends 0.42 s (forecast worst) before its cut and the click is set 0.3 s after "Like". Nilesh ends 0.44 s before b105. No narrator over a cast line.
- **Stills.** 9:16 close at stage 1 shows logo, "Shadow IT", the two `only` lines, "Also inside:" and three stacked chips, nothing clipped; stage 2 shows the two-line tagline and the plate with a rule between them. 1:1 and 16:9 stage 1 also read cleanly (16:9 chips in one row, 8 px apart, legible). 9:16 title card: `CYBER AWARE` tab only, definition two lines, legible.

## Major

**M1. The red card still shows an `ATTACKER` tab, against the script's own seat rule and the Sell M1 fix.** The red-card still (1:1) shows `ATTACKER` top left over "Staff take the shortcut" and the line "The official way's slow." Ruled point 4 says the tab first appears on gameplay at 9a (43.6 s), and ruled point 5 says "Play the attacker." at 43.6 s is the first role the viewer is given. The card at 17.7 s hands the viewer the attacker role 26 s early and over a card that says staff take the shortcut, which is the exact confusion R3 Sell M1 fixed in the wording. The disposition marks it "Fixed" while section 10 leaves the tab to the integrator with "how to switch the tab off was not looked up". It is on screen in all three aspects.

Fix, tested: a per-shot `seat_labels` on the red card, with no edit-level `seat_labels` (the script already says it stays at defaults). `CaChapter.tsx` line 46 reads `shot.seat_labels?.attack`. In the probe:

```json
{ "id": "red", "type": "card", "style": "ca", "chapter": "attack",
  "text": ["Staff take the shortcut"], "seat_labels": { "attack": "STAFF" } }
```

`lint-edit.mjs`: 0 errors. 1:1 still at frame 545 shows a red tab reading `STAFF`, no other change. `THE OFFICE` (10) is an alternative that matches the chips. Edit sections 3, 10 and 14 to say so and delete the integrator item. Do not set `seat_labels` at edit level: it would rename the real `ATTACKER` and `DEFENDER` tabs on 9a to 9b, 11 and 12.

## Minor

**m1. The M17 trade in section 2 is not the only one.** The script says shortening beat 2 pulls the red card off the drop unless the music starts a beat late. It need not. Move the beat from beat 2 to beat 3 instead: beat 2 at 10 beats (6.316 s), title card at 12 beats (7.579 s). Cut points b6, b16, b28 are unchanged from b28 on, so the drop, every later cut and the total (117) stay. Beat 2 under M17 needs 0.2 + 4.752 + 0.8 = 5.75 s: 10 beats gives 6.32. Beat 3 under M17 needs 0.2 + v30's forecast worst 6.27 + 0.8 = 7.27 s: 12 beats gives 7.58, where 11 beats (6.95 s) leaves a 0.58 s tail on the forecast. The b15 wide tail keeps its two beats (b14 to b16, from 8.842 s; the fixed line ends 8.652 s). Do it at the M17 pass if v30 measures over about 6.0 s; otherwise leave. Update the sentence in section 2 and the 10 item "M17 on beat 2".

**m2. v44 is heard 0.5 s before its words are on screen.** The `only` lines appear at close + 1.0 s (`tag`), v44 starts at 0.5 s. "Play the" (about 0.3 to 0.5 s of speech) is spoken over the closing halves with no text. M13 says spoken text should be on screen by the time the voice starts. The lead of 0.5 was chosen for the gate. Fix: after voicing, if v44 measures 2.9 s or less, set its lead to 0.9 (gate at lead 0.9 is 3.03 s, forecast 2.0 to 2.8 s). If it measures more, keep 0.5 and accept; the muted viewer loses nothing. Add to the M17 list in section 3. A second spare helps the gate: M16 records a `cta_c` of 2.880 s, which would lift v44's gate to 3.60 s at lead 0.5; note it as a fallback beside v44r.

**m3. M18 insets: placement is unspecified and two rectangles probably exceed 524 px.** Geometry itself is right: a rectangle of 524 px at scale 2 is 1048 px, inside 1080 with 16 px gutters, and the lint wants scale 1.5 to 4, a `y` of at least 36 px for the label tab, and the inset inside the frame. The table gives a position only for 16:9 ("upper half"). In 9:16 and 1:1 the space is above the panel: in 1:1 the panel (716 x 632) leaves about 224 px above it, with the chip taking about 50, so an inset of up to about 130 px (two lines plus tab) fits and the caption below is clear; in 9:16 the void above is 420 px. In 16:9 the 602 px side margins are too narrow for a 1048 px inset, so it must go above the panel as well, over the same 224 px. Say that in the table, with `at` y for each aspect. Two rectangles are likely too wide as written: beat 8's sentence "It carried a program that ran on yours and copied the folders it could reach" (77 characters, about 600 px at 16 px) and beat 11's row if the rectangle includes sender and time columns. Fix: take beat 8's inset as the clause "copied the folders it could reach" (about 270 px, 540 px at scale 2), which is what v35 says, and beat 11's as the subject cell, not the row. Then the exception listed for CA0 shrinks to the picked options of beats 5 and 7 if their button boxes are used; say the rectangle is the text, not the button.

**m4. Beat 2's 11 beats against M17.** Left at 11 for the b15 wide, with the music trade named as the reason (m1 removes it). If m1 is not taken, M17's rule ("fewest whole beats that give 0.2 lead, the clip, 0.8 tail") is not met on beat 2 by one beat, and the script should say that the exception is the written reason. It already records it as an integrator item, so this is a wording point only.

## Not checked

No full edit exists, so the lint of insets, `lines[]` captions with `caption_breaks`, seats and chips is not run beyond the probe's cards, close and cues. No take exists: the t19 hold, the bubble hide, every crop and every M18 rectangle are forecasts, and the 524 px figure in m3 is estimated from a 16 px font, not measured. Ten narrator lines are unvoiced, so every gate is a forecast; voicing order in section 11 is right (v44 first).
