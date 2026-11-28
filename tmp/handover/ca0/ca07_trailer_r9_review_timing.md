# ca07 trailer script r9: timing and silent-viewing review

Reviewer: Sonnet 5.5, 28 Nov 2026. Script: `docs/video/scripts/ca07_trailer_script_r9.md`. Read-only except this file.

Result: 0 Blocker, 1 Major, 6 minor. Option A (the default) is sound. The Major is the window rule's late-load branch. Option B adds up to 182 beats and fits the M10 ceiling only by trimming three shots below reviewed floors.

## Measured (ffprobe, ffmpeg silencedetect)

Cloned clip `9f65...mp3`, 26.040 s. Speech runs from 0.00 (no leading silence). At -40 dB: pause 1.572-1.862, speech ends 6.019, next speech starts 6.783 ("The Leeds site"). At -45 dB the tail ends 6.19; at -50 dB, 6.25; next onset 6.782 at every threshold. So the script's 6.02 / 6.78 are right at -40 dB, and the "mobile" decay reaches 6.25 at -50 dB.

Cut at clip 6.30: 0.05 s after the -50 dB tail, 0.48 s before "The". "The Leeds site" and the deposit cannot be heard. The text in the cache json confirms the order: first sentence block, then "The Leeds site: ... deposit, eighteen thousand four hundred".

Genuine clip `b4b3...mp3`, 16.848 s: speech ends 1.612 (1.656 at -50 dB), "I'm on the train" starts 2.019 (2.008 at -50 dB). Pick reply `b3a015ec...mp3`, 3.624 s: speech 0.312-3.245, pause 0.954-1.307. All as the script says.

Narrator clips (trim files): v1 5.112, v20 4.824, v21 2.064, v4 3.480, v23 3.432, v24 1.296, v26 1.848, v27 4.512, only 4.752, cta 3.048. All equal the VO table. v25 3.936 s still exists (unused).

## Assumptions

Assumption: the clip's speech edges in the take equal the cache clip's edges plus a fixed load time L (the script's own model); the real browser playback is unmeasured until the take exists.
Assumption: M3's 0.3 s clear-of-cut applies to cast lines as it did in earlier reviews (R2 timing accepted 0.304 s for G2).
Assumption: "reviewed floor" means the values in the re-time table's parentheses (lands 12, email 9) and the pick's 18 (r8, two beats over its r7 length), as the script itself labels them.

## Arithmetic re-added

- Beats: 7+15+14+8+11+12+7+18+9+17+18+14+17+10 = 177. 177 x 0.42135 = 74.579 s. 178 beats = 75.000 s with the 0.42135 period (exactly at, not under, the ceiling; the script says "over", which is a wording point only, 75 s is the limit of "70 to 75").
- Every cut time in the beat table recomputed from cumulative beats x 0.42135: all match to the millisecond. Beat 8 7.584 (18 beats), later cuts are exactly 5 beats = 2.107 s after r8. Beat 11 end 57.3036 prints as 57.304 and beat 12 end 63.2025 as 63.203: consistent with the script's rounding.
- VO table (lead 0.2, 1.0 for `only`): starts, ends, cuts, windows, tails and max clips all reproduce within 1 ms (differences: `only` end 68.954 vs 68.955 and cta window 4.014 vs 4.013, rounding only). Smallest tail v20 0.875 s, then v4 0.955, cta 0.966. All at or above M17's 0.8 s; no clip over its max; v24 3.09 w/s and v26 3.25 w/s inside the accepted 3.5.
- Beat 8: 18 beats = 7.584 s. Speech 1.284 to 7.304, cut at clip 6.300, 0.280 s after speech. Press shows at 1.284 - L, so L <= 0.884 puts it at 0.4 s or later. Correct.
- v26 cue = 38.764 + 0.2 = 38.964. The VM cue (1.28-7.48 in shot) runs to 38.660 absolute, so it ends 0.304 s before the v26 caption.

## Findings

### M1 (Major). Beat 8 window rule, 19-beat branch: the cut leaves the pause at both ends of the stated L range

Script lines 141: "If L is 0.906 to 1.506 s, beat 8 takes 19 beats (8.006 s) with in = press minus 0.4 s". Then speech starts at 0.4 + L in the shot, and the cut falls at clip time 8.006 - 0.4 - L = 7.606 - L:

| L (s) | clip time at the cut | Effect |
|---|---|---|
| 0.884 (18-beat limit) | 6.30 (18 beats) | pass |
| 0.906 | 6.700 | 0.08 s before "The Leeds site" onset (6.78): a 5-10 ms fade leaves the "Th" onset one frame away; fails |
| 1.000 | 6.606 | 0.17 s clear: marginal |
| 1.006 to 1.356 | 6.25 to 6.60 | pass (after the -50 dB tail, 0.18 s or more before "The") |
| 1.506 | 6.100 | inside the "mobile" decay (tail reaches 6.25 at -50 dB); clips the word |

Fix: state the 19-beat branch as L = 1.00 to 1.35 s. For L between 0.884 and 1.00 keep 18 beats with V at 1.284, so the press shows at 0.28 to 0.40 s (the control and cursor are still on screen; the "0.4 s" is a comfort margin, not a limit). Above 1.35, retake (or start the clip closer to the press); the current "above 1.5 s" is too late. Total stays 177 in both branches.

### m1. The 19-beat branch also takes lands from 12 to 11 beats, under its labelled floor

Lines 115-122 call lands 12 beats the floor ("11 would fit"). Tail 1.003 s is fine, but Tom's one line (66 characters) then has 4.6 s on screen. It is a floor set for reading time, so this is a decision for CA0, not an automatic fallback. Lands is beat 6, so the branch also moves beat 7 and 8 one beat earlier (v24 start 28.430 becomes 28.009); the VO table rows for v23 and v24 change, cuts after beat 8 do not.

### m2. Cast clearance at the voicemail cut is 0.280 s, under the 0.3 s used for G2

The pause (6.02-6.78) allows more. Moving the cut to clip 6.33 gives 0.31 s after speech and 0.45 s before "The", at the cost of V at 1.254 in the shot (press limit L <= 0.854). Or keep as is and say so: it is a pause in a sound clip, not a line end against a beat. Either is acceptable; pick one and state it.

### m3. Stale r8 numbers left in r9

- Line 36 (Music paragraph): "The trailer ends at 163.902 s of the track, so the audible spare is 3.02 s", "split at 68.259 s", "`fade_out` from 69.972 s". r9 values: ends 166.009; the close's split is 63.203 + 7.163 = 70.366 s; fade_out starts 74.579 - 2.5 = 72.079 s. The changes list (line 13) is right; the body contradicts it. The "some 12 dB down" figure also needs re-measuring: I measured the track at 158 s -17.1 dB, 162 s -27.0, 164 s -30.0, 166 s -44.0, 166.5 s -50.1 (mean_volume, 0.5 s windows). The close's split now sits at track 161.8 s (about -27 dB), so the plate plays near silence, as before.
- Line 221: "From 7.163 s (68.259 s), stage 2" should read 70.366 s.
- Line 201 (lesson row): "on at 2.3 s into the card (57.497 s)". The lesson card now starts at 57.304, so the body reveal is at 59.604 s (the reveal is relative, `at: [2.3]`; only the absolute figure is stale).
- Line 122: "leaving 172 beats, 72.472 s. Five beats remain under the 177 ceiling and are not used" and line 124 "only 5 are spare". Now all five are used by beat 8.
- Line 347 (owner question 8): "13.1 s of the 72.5" and "The re-time left five beats unused". Scammer seat is still 13.1 s (beats 4 to 6: 3.371+4.635+5.056 = 13.062 s) but of 74.6 s; no unused beats remain.
- Line 134 and elsewhere: "17 words" for the voicemail line. The line has 16 words (Hi, it's Ravinder. = 3; I'm on a borrowed phone, = 5; mine's died, = 2; so don't bother trying my mobile. = 6), so 2.66 words a second over 6.02 s, not 2.82 (line 141).
- Lines 90 and 98: the reserve table still carries v25. The prose says reserves are "no longer needed" yet the table is kept. Mark the v25 row "retired" or delete it; v25's reserve caption "It sounds like Ravinder,\nyour boss." now conflicts with M9 if reused over beat 8, so leave a warning. Line 152 (Sources) keeps `v25:` as the source of the voicemail text; relabel as "beat 8 (cast)". `v25.mp3` stays on disk, unused.

### m4. VM `.srt` cue is four lines

"Hi, it's Ravinder. I'm on a / borrowed phone, mine's died, / so don't bother trying / my mobile." (27, 28, 22, 10) at 1.28 to 7.48, a 6.2 s cue. Each line is at the 28-character limit but four lines is more than most players show in a 9:16 or 1:1 frame. Split in two: "Hi, it's Ravinder." 1.28-2.90 (clip 0-1.57, plus hold) and "I'm on a borrowed phone,\nmine's died, so don't bother\ntrying my mobile." (24, 28, 17) at 3.15 (clip 1.86 + 1.284) to 7.48. That makes 18 cues. No overlaps either way.

### m5. Option B genuine-card cut is lopsided

The genuine pause is 1.61 to 2.02. The planned cut at clip 1.857 is 0.20 s after "Ravinder." and 0.15 s before "I'm". Move the cut to clip 1.83 (in = V - 0.277 for 5 beats), 0.22 and 0.19 s, or accept 0.15 s. The genuine card's own transcript line is long (it shows the whole train message), so 2.1 s of picture shows far more text than the shot plays; hide everything after the first sentence as for the cloned card.

## Checks that pass

- The cut never lets "The Leeds site" or the deposit be heard (clip 6.30, onset 6.78, 0.48 s clear), subject to M1 for L > 0.884.
- Minimum tails and max clips (above). VO `end` = cut - 0.1 for all ten narrator cues.
- Music: start 91.43 + 74.579 = 166.009 s. The track is 168.600 s; at -50 dB it is silent from 167.117 s (the script says 166.92; its figure is a stricter threshold). At 166.0 s the track is already -44 dB, and the 2.5 s fade_out reaches 0 at the last frame, so there is no hard cut. Moving 5 beats earlier (89.323) keeps the grid phase (a whole 5-beat shift); not needed. Beat grid phase of 91.43: 216.99 beats, 1.7 ms off whole.
- `.srt`: 17 cues = ten narrator (v1, v20, v21, v4, v23, v24, v26, v27, only, cta) + G1, G2a-d, VM, reply. No overlaps: hook cue off 2.90 against v1 at 3.149; G2d runs to the cut; pick cue 4.01-7.28 (53.729-57.0 absolute) against v27 at 57.504; VM off 38.660 against v26 at 38.964. Cast cue times match speech (VM 1.284-7.304, reply 4.012-6.945, clear of cut 0.639).
- Captions and chips: all chips at or under 22 characters (limit 28); VM transcript at 16 source px, 32 output px at scale 2 in all three; no narrator caption on beat 8, so the 72% rule does not bind; the framing row keeps 24 source px of margin and keeps verdict buttons, count, step tabs, badge and transcript lines 2 and 3 out of every window. The idle card is on screen from frame 1, so the whole first line is readable before the voice starts. 1:1 fits 492 source px for `vm-block` (to be measured in the dry run, as the takes doc says).
- Muted autoplay: beat 3 rests on the stranger's number, beat 8 shows the control pressed, "Stop"/"Playing.", waveform stepping and the line the voice says, chip `A VOICEMAIL`, then v26's caption "Then an email backs it up." The loss of v25 costs nothing muted: the transcript carries "don't bother trying my mobile". Seen and read, the idea of a copied voice comes from v20 ("copies your boss's voice") and the lesson card. 7.6 s of one static card is long for a muted viewer, but the button state change and the waveform keep it moving.

## Option B (A/B, "one of these is him")

Arithmetic: 5 + 177 = 182 beats = 76.686 s, 1.686 s over the ceiling. Trimming pick 18 to 16, lands 12 to 11, email 9 to 7 takes 5 back and gives exactly 177 / 74.579 s.

- New 5-beat shot 2.107 s: cut at clip 1.857, speech in the shot 0.25 to 1.86 (see m5).
- Pick 16 beats = 6.742 s: click at 2.9 s, speech 3.212 to 6.145, 0.597 s clear of the cut. Passes M3. The reading budget falls from 3.7 s to 2.9 s of answers on screen before the click; the wrong answer (57 characters) needs about 3.8 s at 15 characters a second (the script's own figure, line 67), so 2.9 s is 76% of that. This is the reviewed floor of 18 breached, not a clip problem.
- Lands 11 beats = 4.635 s: tail 1.003 s on v23, floor (12) breached by one beat.
- Email 7 beats = 2.949 s: v26 0.2 + 1.848 = 2.048 s, tail 0.901 s (at or over 0.8). Floor (9) breached by two beats; subject and From on screen 2.95 s.
- Chips: `TWO VOICEMAILS` (14) and `ONE OF THESE IS HIM` (19), each on for a 2.1 s and 7.6 s shot. Both fit 28. The first is on for 2.1 s only.
- Interaction with M1: B leaves no spare beat, so the 19-beat late-load branch (L above 0.884) cannot also be used: 183 beats. B is feasible only if L <= 0.884, or if CA0 accepts a lands of 10 beats.
- The `.srt` gains cues: "Hi, it's Ravinder." (genuine) makes 18 (19 if m4 is applied).

Verdict: option B is feasible on timing arithmetic (exactly 177 beats, every tail at or over 0.8 s, every speech edge clear of its cut) and breaches three reviewed floors, the pick most seriously. Recommend leaving it as an option and not the default, as the script does. If CA0 wants it, take the 5 beats from the pick (-2), lands (-1), email (-2) and re-run stills for reading time on the pick.

## Leftovers

v25 in the reserve table and sources (m3); line 36 and 221 old close times; lesson reveal absolute time; "172 beats" and "Five beats remain" prose; owner question 8 numbers; 17-word and 2.82 w/s figures.
