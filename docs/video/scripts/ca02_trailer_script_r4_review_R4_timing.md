# ca02 trailer script r4: delta timing and silent-viewing review (R4)

27 Nov 2026. Reviewer: timing and silent viewing, delta review. Script: `docs/video/scripts/ca02_trailer_script_r4.md`, against `ca02_trailer_script_r3.md`, the dispositions table and each finding in `ca02_trailer_script_r3_review_R3_timing.md`. Rules: `ca-trailer-rules.md` (M3, M4, M13, M14). Stills only, from probe edits built from the script's own framings and close block, on the cached takes `t02_attack_run` and `t02n_attack_run_narrow`. The script was not edited. The probe edits and 30 stills are in `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r4t/` (scratchpad, not committed).

**Verdict: 0 Blockers, 0 Majors, 5 minors.** All 13 R3 timing findings are fixed or validly answered. The three departures all hold on real frames.

## Rechecks

| Check | Result |
|---|---|
| 113 beats = 74.49 s | Pass. Beats 5,9,11,5,7,10,4,6,5,9,5,10,5,8,14 sum to 113; 113 x 0.6592 = 74.4896. Every cut time in the table matches cumulative beats x 0.6592. build_a 10 + build_b 4 = the old 14. |
| VO gates | Pass on the script's numbers. Tightest gaps: v26a 0.35 (rate read, to be voiced), v3 0.36 (measured), v23 0.50, v22 0.55. v25 is 8 words, rate and stops both 4.56, gap 1.17. v22 gap is taken to the cut (33.62); to v5 (33.82) it is 0.75, so conservative. |
| 0.3 s clear, 3.0 words/s | Pass. Cached 1.76 to 2.22; to-voice lines 1.75; v30 at the 5.80 s ceiling is 1.9. |
| v30 at or under 5.80 s | Rule is arithmetically right: 71.46 - 0.30 - 65.36 = 5.80, and v31 ends 74.16 on 2.70 s. Evidence for it is thin but reasonable: the near-identical product line is 12 words in 4.608 s (2.6 words/s, so about 4.3 to 4.6 s here). It is a measured-clip rule, not an M3 estimate pass; the script says so and writes owner question 2 in advance. Acceptable. |
| v31 at 2.70 s | Matches the 2.66 s CTA read inside ca16 v30. It is carved from a longer clip, so it is evidence, not a stand-alone measure; the script voices v30 and v31 first. |
| Captions at 28 | Pass. Longest: v25 line 1 "Locked for privacy, it says." is exactly 28; 27 for v1, v20, `only`. Chips 23, 18, 24; corner chips at most 25 (`A JOB APPLICATION ARRIVES`); tagline 15, 16; CTA 25. |

## R3 findings

M1 v31 (gate 2.70, split 6.20, v30 rule): fixed. M2 1:1 build cutting the Attach field: fixed (departure 2). M3 1:1 close at 24 px: fixed (departure 3). M4 lands (masks, later start, claim dropped): fixed in the script; masks not rendered here. m1 to m9: fixed or applied as the dispositions say. m4 now prints both reads. m9's t02n windows are listed.

## The three departures, on frames

**1. Build split (stills `s_16x9_f135/f234`, `s_1x1_f135/f234`, `s_9x16_f135/f234`).** Works. build_a (16:9 cy 374, 1:1 cy 416) puts "Fatima Begum (Recruitment Lead)" at output y 74 to 104, 6 px under the chip band, clear of the caption in every aspect. build_b (16:9 cy 446, 1:1 cy 536) shows the Attach field filled with the caption 18 px below it. Attach flips between 6.87 and 7.07 s (0.28 to 0.48 s into build_b), which matches the script. 9:16 keeps one framing, the whole form, and the caption sits below the Attach field. The R3 fix (1:1 cy 450, `s_1x1_cy450_f234`) is confirmed bad: the To line is cut and the caption covers the Attach text. The split is justified.

**2. 1:1 attach framing, cy 536.** Clears the caption (`s_1x1_b_f234`, `s_1x1_f266`): field y 760 to 847, caption from y 862. Masks hide Red flags and Back/Send cleanly.

**3. 1:1 close, mark_y 0.08 against 0.14 (logo wordmark, script's props, `c_1x1_*`).** Both fit at stage 1 and stage 2 with no overlap and nothing overflowing. 0.08: mark top y 88, stage-1 lines on a 40 px pitch, chips end y 1019; 0.14: mark top 152, 32 px pitch, chips end y 1027, 13 px above the frame edge. Stage 2 tagline clears the plate rule in both (0.14 gap about 40 px; 0.08 about 95 px). 16:9 and 9:16 closes at 0.08 are unaffected (the layout key is 1:1 only) and also clean. So 0.14 does not overflow with this card, and the script's 32 against 40 px table is right. Verdict on M13: the rule's "or the 1:1 chips overflow" is too strong for a logo plus three chips plus `only`. Suggest M13 read "0.14 fits at about 32 px; use 0.08 where the card carries the S4 line and three chips and 40 px matters."

## Minors

**m1. "Her" lands on the cut.** The script says the To line is on screen for the 6.59 s in which "from her" is spoken. On the rate read "her" runs about 6.4 to 7.0 s into build, after the 6.59 s cut; at the measured 0.45 to 0.48 s a word it ends within 0.1 s of the cut. Rule for voicing: "her" must end by 30.98 s global; if not, start v22 up to 0.2 s earlier (v23 has 0.50 s clear) before touching beats.

**m2. 9:16 build still shows "New message" and "Send as" headers** (masks cover only the two address lines). Harmless, but a mask over y 70 to 112 on t02n tidies it. The foot of the 9:16 window also shows the bezel base and thin border ticks around the masked Red flags area; acceptable.

**m3. 1:1 build_b tail.** After v22's caption ends (8.68 s) the last 0.55 s shows a blank panel foot (about 160 px of mask colour). Tolerable; the cut follows at 9.23 s.

**m4. Take text glitch in frame.** The Attach field reads "CV (Word document) (document)". Legible, but a doubled label on a hero shot; log it with the episode text notes. Also a scroll bar flashes in 1:1 at 0.5 s of build_a (`s_1x1_f15`).

**m5. Chip band over the To field.** The corner chip covers the top border of the To box and, in build_b 16:9 and 1:1, the head of a sliced Subject field. Intentional, but a viewer sees a half field behind the chip.

## Not checked

v30 and v31 real reads; the `lands` masks and the t10 and t07r takes (not recorded); stage-2 caption suppression (`onCard hide`) in a render; audio.

## Assumptions

Assumption: the probe edits use the script's fractional centres (pixel / 1080) and the mask boxes as written, with the panel colour sampled at #161c2f.
Assumption: stills were taken at 30 fps frames 15, 135, 199 to 266 for build and 90, 210 for the close.
Assumption: I copied the two ca02 takes into the gitignored `tools/video/remotion/public/takes` and added them to its manifest (not committed).
