# ca06 trailer script r5: review R5 (timing and silent viewing, delta)

27 Nov 2026. Reviewer: Sonnet 5.5, delta read of `ca06_trailer_script_r5.md` against `ca06_trailer_script_r4.md` (`git diff d5227ce1d fe4622e5d -- docs/video/scripts/`) and the findings in `ca06_trailer_script_r4_review_R4_timing.md`. Checked against `ca-trailer-rules.md` (M13 to M18), `tools/video/remotion/src/timeline.js`, `src/components/CaInset.tsx` and `scripts/lint-edit.mjs`. Stills only (no renders, no encodes, no servers, no ports). The script was not edited.

Result: 0 Blocker, 1 Major, 3 minor.

## Recomputed, no finding

| Check | Result |
|---|---|
| Grid | 6+9+9+6+8+5+8+5+5+8+8+9+5+17 = 108 beats x 60/88.04 = 73.603 s. Shot starts at beats 0, 6, 15, 24, 30, 38, 43, 51, 56, 61, 69, 77, 86, 91 as written. |
| VO gates | Every gap recomputed from the beat grid: v1 0.82, v20 0.80, v21 0.47, v22 0.69, v2 0.81, v4 0.43 (measured), v4b 0.50, v26a to v26b 0.50, v26b 0.53, v23 0.93, v24 0.69, v25 0.80. All 0.30 s or more; max clips match (5.63, 5.63, 3.59, 4.95, 2.91, 2.00, 2.65, 1.34, 1.37, 2.91, 4.95, 5.63). Word counts checked by hand (v1 9, v20 9, v21 6, v22 8, v24 8, v25 9, v30 11, v31 3). |
| Words per second | v1 1.76, v2 2.08, v4 2.14, v4b 2.86; all other lines at the 0.57 s/word rate, 1.75. All under 3.0. |
| Captions, chips, labels | Counted by script: every caption line is 28 or fewer (longest: "The only security awareness" 27, "TO: KAYLEE, WAREHOUSE STAFF" 27). The reply chip `HER REPLY: "SCANNING IT NOW"` is exactly 28 (HER 3, space, REPLY: 6, space, "SCANNING 9, space, IT 2, space, NOW" 4). Chips are upper case. Inset label `THE SAME NOTICE` is 15, upper case, under 20. |
| Inset lint limits | Scale 4 is inside 1.5 to 4. The label tab needs 40 px above the inset at 1080 output (u 2, tab 16, `th` 40 in `lint-edit.mjs:289`), as the script says (y 40 or more). 48 x 64 source px at 4x is 192 x 256, inside every output frame. |
| Fallback v4b, narrow | At write +3.00 the narrow ask (33.45) falls inside v4b (31.85 to 34.30). The edit-only timeline numbers (32.30 to 34.75, gap 0.68 before the 35.44 cut, 0.93 after v4) are right. Wide case: see m1. |
| Hook (R4 m1) | Taken. Window cx 925 (655 to 1195) matches the R4 measurements: notice 660 to 702 (5 px margin), bubble 1187 (8 px margin), wall 738 so about 83 px black at the end. 9:16 zoom 1.125 is 540 x 960 and 1:1 zoom 2 is 540 x 540. Owner question 4 carries the black strip. |
| Close (R4 M2) | Taken. v30 and v31 carry `onCard: "hide"` and `ca.vo_caption: false` in the captions list, the close table and the edit notes. Probe lint (see Stills): 0 errors, 2 warnings (not voiced yet). `tag` 1.2 is under 11.59, split 7.8 over `tag`, v30 starts on `tag`. |

## Batch clips (M16), measured

| Clip | Length | Words | Words/s | Script ceiling | Verdict |
|---|---|---|---|---|---|
| `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (v30) | 4.752 s | 11 | 2.31 | 6.50 s | pass. Ends 67.97; stage 1 text stays up 1.85 s more until the split (69.82) |
| `.../trim/cta.mp3` (v31) | 3.048 s | 3 | 0.98 | 3.29 s | pass. 70.02 + 3.048 = 73.07, 0.53 s clear of the cut (the script's working gate was 2.96 s, so the real clip is 0.09 s longer than the working figure and 0.24 s inside the ceiling) |

The one-beat fallback is not triggered. (An earlier probe of these files read 4.896 s and 2.688 s; they were re-voiced. The numbers above are the current files.)

## Stills

The writer's probe in the scratchpad was gone after the restart. I rebuilt the same two-shot probe (open, then the close with the script's fields, v30 and v31 with `onCard: "hide"` at their table positions) and lint-checked it (0 errors). Stills with `nice -n 19 node tools/video/remotion/scripts/still.mjs`, at close +6.0 s (frame 364, stage 1) and close +9.5 s (frame 469, stage 2), in `.../scratchpad/r5/c_{16x9,9x16,1x1}_{s1,s2}.png`.

- 16:9 stage 1: wordmark, name, three "The only..." lines at full size, "Also inside:", three chips in a row; no clash, no caption band held back.
- 9:16 stage 1: same block, chips stacked, lowest chip ends at 1620 of 1920.
- 1:1 stage 1: fits (chips stacked, bottom about 1027 of 1080 on the writer's still; the same layout renders now).
- Stage 2 in all three aspects: wordmark, name, two-line tagline and plate all inside the frame; plate bottom 1044 of 1080 (16:9), 1883 of 1920 (9:16), 1043 of 1080 (1:1). Nothing overlaps.

## Majors

### M1. The 9:16 sticker shot still gets a 1.33x inset: the "71 x 95" and "2.4x" figures are wrong

`timeline.js:84` sets the output scale to `max(outW/sw, outH/sh) x zoom`. For 9:16 (1080 x 1920 from a 1920 x 1080 take) that is 1.7778 x zoom, so zoom 1.6875 is exactly 3.0 output px per source px (this is why M14 says 1.6875 shows 360 x 640). The script's own sticker row says the same ("zoom 1.6875 (360 x 640)"). The notice (42 x 56 source px) is therefore 126 x 168 output px in the 9:16 frame, not 71 x 95. The inset at scale 4 is 168 x 224, a gain of 1.33x, not the 2.4x written in the gain table and relied on in the R4 disposition. This is the defect R4 M1 raised for zoom 3 (a second poster rather than a closer look), left in place for 9:16. (The R4 review table carried the same wrong 9:16 numbers; that was my error and is corrected here.)

16:9 and 1:1 at zoom 2 are right (notice 84 x 112, inset 168 x 224, 2x).

Fix: run the 9:16 sticker window at zoom 1.125 (540 x 960 source, output scale 2.0), which gives notice 84 x 112 and a 2x gain, the same as the other two aspects, with the same wall-shift rule (the window is 540 wide, the same as the hook, so confirm Zainab, the notice and the player's approach fit it in the `t13` dry run). Change the framing row, the gain table row ("9:16 | 1.125 | 84 x 112 | 168 x 224 | 2x") and the "doubles what the frame shows" sentence; the fallback (no inset) stays at 1.6875. If 540 px is too narrow for the walk, accept the 1.33x in 9:16 and drop the claim, or give 9:16 no inset and a chip only.

## Minor

### m1. Fallback `write`: in the wide recording v4b still ends 0.03 s before the ask appears

At write +3.00, v4b is take time 31.10 to 33.55 on the wide recording, and the ask is set at 33.58, so the last word ("code") ends as the ask appears, not under it. The narrow recording is fine (31.85 to 34.30, ask at 33.45). Fix, fallback only: v4b at write +3.20. It ends 5.65 of 6.13 (0.48 s clear, passes), is 1.13 s after v4, and is take time 31.30 to 33.75 wide (ask inside) and 32.05 to 34.50 narrow.

### m2. Cite the batch clips by path and replace the working gate with the measured lengths

M16 asks scripts to cite `ca_batch/vo/Sulafat_v2/trim/only.mp3` and `cta.mp3`, not per-episode ids. The script names v30 and v31 and "shared across the batch" but gives no path, and v31 still gates on a working 2.96 s. Update the VO rows and the close layout table to the measured 4.752 s and 3.048 s: v30 ends 67.97 (gap to v31 2.05 s), v31 ends 73.07 (0.53 s clear), v31 words per second 0.98, and say the ceilings 6.50 and 3.29 hold. The "ends 72.98, 0.63 s clear" figures and the sentence about the one-beat fallback can go.

### m3. Idle stage 1 after v30 (optional, M17)

With the real clip, v30 is finished 1.85 s before stage 2 and the stage 1 text sits up for 6.6 s for a 4.75 s line. M17 re-timing could take a beat from the close (16 beats) only if v31 still has 0.30 s clear and the plate keeps 3 s or more; v31 needs `split` + 0.2 + 3.048 + 0.30, so a 16-beat close (10.91 s) fits only with the split at 7.1 or earlier, which leaves stage 1 on screen for 5.9 s. Not required; keep 17 beats unless the owner wants the film shorter than 73.6 s, which is still inside M10.

## R4 timing findings: status

| R4 finding | Status in r5 |
|---|---|
| M1 sprite-file inset not buildable | Fixed for 16:9 and 1:1 (take-frame inset, zoom 2, scale 4, label 15 characters, chip on `seat.chip`); 9:16 gain wrong, see M1 here |
| M2 `onCard: "hide"` on close cues | Fixed, probe and stills confirm |
| m1 hook geometry | Fixed (cx 925, measured numbers, owner question 4) |
| m2 fallback v4b | Taken; wide case 0.03 s short, see m1 |
| m3 chip and label limits | Fixed |

## Not checked

- `t11`, `t12`, `t13` and the re-recorded `t02` do not exist, so the inset `src`, the walk, the status line wrap and the pacing are untested, as the script says.
- No renders, audio mix or captures. Selling and truth are the sell reviewer's.
