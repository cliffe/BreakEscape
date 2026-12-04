# ca16 trailer script r4: review R5 (delta, final)

Reviewed: `docs/video/scripts/ca16_trailer_script_r4.md` (428 lines, rev R4 applied, commit 424026896e), delta `325fbda0b0..424026896e`, branch `video/ca16-ca20-trailers`, 4 Dec 2026. Read-only apart from this file. Line refs are to the script at 424026896e. Rules are from `docs/video/recipes/ca-trailer-rules.md`.

Counts: **B 0, M 0, m 6.** Nothing here would make the takes, the edit or the render go wrong. The script can go to takes as it stands; the minors are wording and one optional VO placement.

## 1. R4 findings: status

| Id | Status | Check |
|---|---|---|
| M1 `desk_led` `voPos: top` | Fixed | `voPos` now appears only in the dispositions (lines 311, 330). Row, framing, take and notes (63, 216, 234, 248) all say bottom default, label and first sentence above the lowest 20%, still per aspect at 0.5 s and 3.0 s |
| m1 2250 frames | Fixed by the re-time | 177 x 0.4213 x 30 = 2237.10, so 2237 frames = 74.567 s, 13 under 2250 (line 72) |
| m2 one Max clip limit | Fixed | Recomputed every row: window minus 0.8 s to a cut, the swap or the end; minus 0.3 s to a following line (v20, v34). All thirteen Max clip cells match. Line 121 now says "adds 0.421 s" |
| m3 v32 reserve count | Fixed | (9, 18) at line 127 |
| m4 hit list | Fixed or not applied, with reasons | 70.782 and 74.787 are listed (lines 47, 48). The beat-168 swap is not taken; arithmetic right (close 2 at 9 beats, `cta` ends 0.544 s before the end; 10 beats gives 0.965 s) |
| m5 word under the 67.415 s hit | Fixed | 3.220 s into `only` (64.195 s start), between the clip's pauses at 2.445 and 3.924 s; "about 'you'" is right to within a word at about 0.35 s a word after the first pause. Not claimed as landed |
| m6 Send click | Fixed differently | Mark is v34 start 0.2 s plus 2.445 s = 2.645 s, and the edit places v34 at the `send` mark minus 2.445 (lines 64, 235, 247). That absorbs a late click. See m6 below for the threshold |
| m7 `seat: "full"`, blank line | Fixed | Lines 63, 203; blank line at 302 |

## 2. Re-time to 177 beats: all pass

Beats 8, 15, 21, 11, 12, 27, 9, 8, 20, 19, 16, 11 = 177 (checked against the table's beat ranges).

- Starts at 0.4213 s a beat: hook 0.000, open 3.370, topic 9.690, desk_seat 18.537, desk_led 23.172, their_seat 28.227, offer 39.602, report 43.394, copier 46.764, cooler 55.190, close 1 63.195, close 2 69.936. All match the table and the dispositions (line 310).
- End 74.570 s; 2237.103 frames, 2237. Inside M10 (70 to 75 s).
- Music: 52.667 + 74.570 = 127.237 s (file 168.56 s); fade 74.570 - 2.5 = 72.070 s. Right at lines 43 and 310.
- Splits: first half 36.232, second half 23.593, close 11.375. World 25.277 s (33.9%), with the cooler 33.282 s (44.6%, stated 45%), kiosk 23.593 (31.6%), cards 17.695 (23.7%). Lines 20, 72, 278 agree. Rubric total recounts to 34 / 36.
- Stage split 6.741 s (69.936 - 63.195); `cta` starts 0.2 s after it.

### Measured clips (ffprobe)

v32 2.544, v33 2.280, v34 4.848, v35 2.112, v36 4.440: all match. Reused: v1 5.112, v20 4.416, v21 2.832, v3 2.568, v26 2.136, v28 3.744, `only` 4.752, `cta` 3.048: all match the table.

| Line | Start | End | Next | Tail or gap | Result |
|---|---|---|---|---|---|
| v1 | 3.570 | 8.682 | cut 9.690 | 1.008 | pass |
| v20 | 9.890 | 14.306 | v21 14.856 | 0.550 | pass |
| v21 | 14.856 | 17.688 | cut 18.537 | 0.849 | pass (smallest cut tail; see m2) |
| v32 | 18.737 | 21.281 | cut 23.172 | 1.891 | pass |
| v33 | 23.372 | 25.652 | cut 28.227 | 2.575 | pass |
| v34 | 28.427 | 33.275 | v35 34.627 | 1.352 | pass |
| v35 | 34.627 | 36.739 | cut 39.602 | 2.863 | pass |
| v3 | 39.802 | 42.370 | cut 43.394 | 1.024 | pass |
| v26 | 43.594 | 45.730 | cut 46.764 | 1.034 | pass |
| v36 | 46.964 | 51.404 | cut 55.190 | 3.786 | pass |
| Craig (cooler) | 55.490 | 58.058 (speech 57.655) | v28 58.490 | 0.432 | pass |
| v28 | 58.490 | 62.234 | cut 63.195 | 0.961 | pass |
| `only` | 64.195 | 68.947 | swap 69.936 | 0.989 | pass |
| `cta` | 70.136 | 73.184 | end 74.570 | 1.386 | pass |

Hook: Craig 0.1 to 3.268 s, then v1 at 3.570 s, gap 0.302 s (just over 0.3). No narrator over a cast line.

v34 cues: ffmpeg silencedetect at -35 dB gives 1.778 to 2.445 s in the clip. Cue A "Now you're the outsider." (24 characters) runs shot 0.2 to 1.978 s; cue B "Send one offer / to eight staff." (14, 15) runs 2.645 to 5.048 s (0.2 + 4.848). Right. The click at 2.645 s sits on the onset of "Send", inside the 4.0 s reply budget (1.35 s of slack).

Hits against cuts (analysis hits minus 52.667): none of the eleven cuts is within 0.43 s of a hit; nearest is the offer cut, 0.437 s before the 40.039 s hit. Line 51 holds.

## 3. Orchestrator decision: shot lengths kept

Voiceless stretches, recomputed: v32 to v33 2.09 s, v33 to v34 2.775, v35 to v3 3.063, v36 to the cooler clip 4.086, v28 to `only` 1.961, others 1.05 to 1.35. Every shot has a voice, so S1 holds. Silent read: each shot has a chip or card text for its whole length (hook chip; open card; topic title then `QUAYHOLT INSURANCE`; desk_seat two timed chips; `A WEEK LATER`; `ATTACKER` tab and chip with the counter and pips; `DEFENDER` tab and chip; copier chip 1 to 5.0 s then chip 2; `NOW HE ASKS YOU`; close cards), and the music runs under all of it. No shot reads as dead air. See m1 for the one placement that helps.

## 4. Findings

### m1. Two lines can sit later in their own shots and take the longest gap from 4.09 s to 2.78 s, with no beat change (lines 84, 101, 235, 236, 279)

Voice-to-voice silence between v26 (ends 45.730) and Craig's clip (starts 55.490) is 9.76 s with only v36 (4.440 s) in it, split 1.234 s and 4.086 s today. Splitting it evenly is free: nothing else changes.

1. **v36 starts 1.6 s into `copier` (48.364 s), not 0.2 s.** Ends 52.804 s; gap after v26 2.634 s, gap to Craig 2.686 s, tail to the 55.190 s cut 2.386 s (needs 0.8). It also moves the sentence over the carry to the bin (the line ends about 6.0 s in; the drop is about 6.5 s in), where the truth note at line 296 says it is said, instead of ending at 4.64 s, 1.9 s before the drop. Chip 1 (to 5.0 s) is unaffected. Anchor it on the take's `lift` mark plus about 0.3 s if the take lifts earlier.
2. **v35 starts 7.4 s into `their_seat` (35.627 s), not 6.4 s.** Ends 37.739 s; gap from v34 2.352 s (was 1.352), gap to v3 2.063 s (was 3.063), tail to the 39.602 s cut 1.863 s. The board is on screen from the click, so the line still sits on it. Update lines 64, 235 and 247 ("v35 runs 6.4 to 8.512 s" becomes 7.4 to 9.512 s) and line 88.

After both, the longest gap is v33 to v34 at 2.775 s. Moving v33 by 0.34 s would even that pair out, but the gain is 0.35 s and the card needs its first sentence read from 0.4 s, so leave it. Every tail still passes. Fix: apply both, update the S1 sentence (line 84), the "Lines to watch" gaps (line 110) and F5 (line 279, longest 2.78 s). Optional; the cut is valid without it.

### m2. "Tail of 0.96 s or more to a cut (v28 is the smallest)" is wrong: v21 is 0.849 s (lines 106, 309)

The table (line 94) and line 110 give v21 a 0.849 s tail to the 18.537 s cut, under v28's 0.961 s. Gate still passes (0.8 s). Fix: "0.849 s or more (v21; v28 0.961 s, `only` 0.989 s)" at line 106, and "smallest: v21 0.849 s, v28 0.961 s" at line 309.

### m3. The orchestrator decision is not recorded (lines 121, 279, 320)

Line 121 still says "Decision for the orchestrator: re-time per M17 ... or keep the durations", and line 320 says "left to the orchestrator". Fix: record "Decision (R5): shot lengths kept, takes scripted to them; M17 not applied to desk_led, their_seat, copier" and keep the F5 score at 2 unless m1 is applied (then say the longest voiceless stretch is 2.78 s).

### m4. The hook's cast clip has a short file tail to its cut and the script never states it (lines 116, 151)

Craig's clip runs 0.1 to 3.268 s against the 3.370 s cut: 0.102 s of file, 0.376 s of speech (speech ends 2.894 s into the clip). M3 asks 0.3 s before a cut; the speech passes, the file does not, and the last 0.27 s of the file is silence. Fix: add one clause to line 116: "speech ends 0.376 s before the cut; the file's trailing silence runs to 0.102 s before it, accepted". No timing change.

### m5. Line 51 says "checked against every hit in the window" but three hits are not listed (lines 43 to 51)

Hits at 13.452 s (0.61), 15.135 s (0.52) and 15.774 s (0.47) are also in the window, inside `topic`. None is on a cut. 15.135 s is 0.279 s after the v20 to v21 caption swap (14.856 s), close but not a landing. Fix: add "13.452, 15.135 and 15.774 s fall inside `topic`, on no cut; 15.135 s is 0.279 s after the v21 caption swap, not taken" to line 51.

### m6. The 2.445 s "Send" onset depends on the silence threshold (lines 97, 157, 235)

silencedetect with a 0.1 s minimum gives the pause as 1.778 to 2.445 s at -35 dB, 1.766 to 2.449 s at -30 dB, but 1.782 to 2.360 s at -40 dB (the fricative "S" starts quietly). The click and cue B could be 0.085 s early or late, which is well under a frame pair and inside the 0.3 s edge of the word. Fix: add "(measured at -35 dB)" to line 97 and have the edit place v34 from the take's `send` mark, as line 235 already says; no other change.

## 5. Whole-script skim

Checked for stale figures: 177 beats, 74.570 s, 2237 frames, 127.237 s and 72.070 s (lines 3, 43, 55, 72, 310, 324); 33.3 s and 45% (lines 20, 278); the rubric 34 / 36 and F5 text; the beat table, take lengths and cooler take times (7.1 s click plus 0.9 s = 8.0 s, v28 ends 7.044 s in, click 0.056 s later); the stage-2 split; caption counts (all at most 28); chip counts; the re-time thresholds at line 121 (9, 8, 21 or 23, 13 beats; 19 beats saved; 167 beats is 70.357 s). The only contradictions found are m2 and m3. Older tables (R1 to R3) are marked as superseded at line 324. No old 178 beats, 74.991 s or 12-beat `desk_seat` figure sits in a current section outside the "R3 had" and alternative notes.

## 6. Order of fixes

All optional and text only, none needs a new take: m2, m3, m4, m5, m6 (wording, one pass), then m1 if the orchestrator wants the voiceless stretches shorter.
