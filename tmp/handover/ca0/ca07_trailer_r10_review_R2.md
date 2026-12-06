# ca07 trailer r10: delta review R2

Script: `docs/video/scripts/ca07_trailer_script_r10.md` (commit 92e7c3771), diffed against r9. Also read: both R1 reviews (`ca07_trailer_r9_review_sell.md`, `ca07_trailer_r9_review_timing.md`), `docs/video/takes_ca07.md` (row `t05c`/`t05d`, line 105), `recipes/course-trailer.md`, `GUIDELINES.md`, `triage-kinds.js` (`:520` to `:626`) and `inbox-triage-minigame.css` (`:425` to `:441`).

Totals: 0 B, 1 M, 5 m.

## Assumptions

Assumption: the CA0 rulings in the brief (option A only, no 19-beat branch, in = V − 1.264 s, chip `HIS VOICE, COPIED`, 18 cues, and the 0.864 < L ≤ 1.064 s ruling) are settled, so I check that the script applies them, not whether they are right.
Assumption: a take's V and L behave as the script models them (cache clip edges plus a fixed load time); nothing is captured yet.
Assumption: there is no click sound on the Play control (none found in `triage-kinds.js`), so `silencedetect` on the take's audio finds the voice, not the press.

## Clip re-measured

`ffprobe`: 26.040 s. `silencedetect`, 0.15 s:

| Threshold | Pause after "Ravinder." | "mobile" ends | "The Leeds site" starts |
|---|---|---|---|
| -40 dB | 1.572 to 1.862 | 6.019 | 6.783 |
| -45 dB | 1.691 to 1.862 | 6.191 | 6.783 |
| -50 dB | (none) | 6.253 | 6.782 |

These match the r10 figures (6.019, 6.783, the -50 dB tail at 6.25).

## Numbers re-derived (0.42135 s a beat)

- Total: 7+15+14+8+11+12+7+18+9+17+18+14+17+10 = 177 beats, 74.579 s. Beat 8 is beats 74 to 92, 31.180 to 38.764, 7.584 s. Correct.
- Beat 8 window: V at 1.264 in the shot, speech 1.264 to 7.283, cut at clip 7.584 − 1.264 = 6.320. Clear of "mobile" by 0.301 s (0.067 s after the -50 dB tail) and of "The" by 0.463 s. The check band 6.319 to 6.483 is 6.019 + 0.3 and 6.783 − 0.3. Correct.
- Press bound: press at 1.264 − L ≥ 0.4 gives L ≤ 0.864. At 0.2 s (CA0 ruling) L ≤ 1.064. Correct.
- Voicemail line: 16 words in 6.019 s is 2.66 words a second. Correct.
- Music: 91.43 + 74.579 = 166.009 s of the track; spare to 166.92 is 0.911 s. Close split: 63.2025 + 7.163 = 70.365 s (also 167 beats), track 161.795 s. `fade_out` from 74.579 − 2.5 = 72.079 s. Correct.
- Lesson: card on at 136 beats, 57.304 s; body at 59.604 s; on screen 5.899 − 2.3 = 3.599 s. Correct.
- `.srt`, beat 8, in the shot: VM1 on 1.26 (V), off 2.90 (speech ends 1.264 + 1.572 = 2.836). VM2 on 3.13 (1.264 + 1.862 = 3.126), off 7.48 (speech to 7.283, 0.104 s before the cut). Gap between them 0.23 s. Absolute: VM1 32.440 to 34.080, VM2 34.310 to 38.660. v24 caption ends 31.080 before VM1; v26 starts 38.964, 0.304 s after VM2. VM2 is 69 characters over 4.35 s, about 16 characters a second. No overlaps. Ten narrator plus eight cast cues is 18. Correct.
- Scammer seat: beats 4 to 6, 3.371 + 4.635 + 5.056 = 13.062 s of 74.6. Correct.
- VO table rows (v26 on) and every cut after beat 8 are unchanged from r9, which R1 already re-added; nothing in r10 moves them.

## R1 findings: status

Sell review:
- M1 (muted viewer not told the voice is a copy): resolved. Chip `HIS VOICE, COPIED` in the beat row (`:59`), T3 (`:71`), T9 (`:73`), the chip list (`:235`) and the sell note (`:343`).
- M2 (stale times): resolved. Lines 44, 129, 131, 209, 229, 354 and 355 all carry the re-derived figures. The music paragraph also takes the timing review's measured levels in place of "some 12 dB down".
- m1 (v25 reserve and source): resolved. Row deleted; source relabelled "Beat 8 (cast; v25 retired)" (`:159`); a warning not to reuse its caption (`:98`).
- m2 (loading state): resolved (`:59`, `:249`, takes `:105`).
- m3 (0.280 s clearance): resolved by in = V − 1.264 s.
- m4, m7 (option B): moot, B removed.
- m5 (reduced motion): resolved (takes `:105`, script `:73`, `:299`).
- m6 (speaker label in `vm-block`): resolved (`:59`, `:249`, takes `:105`).

Timing review:
- M1 (19-beat branch): resolved by removal (`:148`, `:358`).
- m1 (lands floor): moot; lands stays 12.
- m2 (0.280 s): resolved.
- m3 (stale numbers, 17 words, 2.82 w/s, v25 rows): resolved, with one leftover (m1 below).
- m4 (four-line VM cue): resolved as the review proposed.
- m5 (option B cut): moot.

## Sell and truth of the changed beats

- **Chip `HIS VOICE, COPIED`.** True: the record is the cloned voicemail (`vm_voice_ravinder_cloned`), and the attack half has the learner make that copy. It names the copy in the attacker's terms and gives the muted viewer the beat's point while the card itself still says "Ravinder". "HIS" leans on the hook's "Ravinder's on the line" and v20's "your boss's voice", both under 30 s earlier, so it lands. `THEN AN EMAIL` still follows on, and `HIS VOICE. HIS NUMBER.` on the pick now reads as a callback: the viewer has been told the voice is fake and is asked to see that the number is too. 17 characters. Pass.
- **Loading state.** The labels match the code: idle "Play voicemail" (`:558`, `:571`), loading "Loading, press to cancel" with "Loading the voicemail." (`:558`, `:618`), playing "Stop" with "Playing." (`:626`). Up to 0.864 s of "press to cancel" reads as an app at work, not an error. Pass, with m3 and m4 on measurement.
- **`vm-block` framing.** The box now runs from the `VOICEMAIL` label to the foot of transcript line 1, with the control, the waveform and the "Ravinder" label inside. The speaker label is inline in the row, so it adds width, not height; the 492 source px test for 1:1 stands. Pass, with m3.

## Findings

**M1. The CA0 ruling for 0.864 < L ≤ 1.064 s is not in the script or the takes doc, and both tell the capture agent to retake.** Script `:148`: "Accepted range: L from 0 to 0.864 s ... Above 0.864 s ... outside the range, retake". Takes `:105`: "Accepted L is 0 to 0.864 s (press on screen at 0.4 s or later); above that, retake." As written, a take CA0 has ruled acceptable would be thrown away.

The ruling fits without breaking anything. The window is set from V, so the cut stays at clip 6.320 for any L; the 18 beats, the total and the `.srt` cue times (all relative to V) do not move. Two things on screen change, and the text should say so:
- The cursor moves for 0.4 s and rests for 0.3 s before the click, so it reaches the control at 0.964 − L s into the shot. For L above 0.964 s it is already resting on the control on the first frame, and the beat row's "The cursor reaches the control and presses it" (`:59`) is not what plays.
- The idle "Play voicemail" label is on screen for only 1.264 − L s, down to 0.2 s (6 frames) at L = 1.064. The press still reads as a change of state, because the loading label holds for L seconds and is the longest of the three.

Fix, script `:148`, replace from "**Accepted range" to "lands stays at 12 beats.": "**Accepted range: L from 0 to 0.864 s**, so the press is on screen at 0.4 s or later. **CA0 ruling: L above 0.864 s and up to 1.064 s is also accepted**, with the press at 0.2 to 0.4 s; the cursor may already rest on the control from the first frame, and the idle label shows for as little as 0.2 s. Above 1.064 s, retake. There is no 19-beat variant and lands stays at 12 beats." Beat row `:59`: "The cursor reaches (or already rests on) the control and presses it." Takes `:105`: "Accepted L is 0 to 0.864 s (press at 0.4 s or later), and by CA0 ruling up to 1.064 s (press at 0.2 s or later); above that, retake."

**m1. Re-time table: voicemail speech is 6.020 s (`:122`) but 6.019 s in the cast table and `:148`.** Fix: "press, then 6.019 s of speech".

**m2. Takes `:105` keeps option B leftovers.** The entry state still requires `b4b3574d...mp3` (the genuine clip, no longer played), and the steps run (1) then (3), with (2), the genuine card play, removed. Fix: "with `tts_cache/ca07_voice_ceo/9f65ffb2...mp3` present (the genuine clip may stay; it is not played)", and renumber (3) as (2).

**m3. `vm-block` is "measured while the loading label shows" (`:249`, takes `:105`), but the takes row allows that the loading state may not be caught** ("if L is long enough to catch"). With a short L there is no frame to measure. Fix: record `vm-block` as the union of the boxes at `card-open:cloned`, `vm-loading` (if caught) and `vm-playing:cloned`. In the dry run, delay POST /tts by about 0.5 s (route on the `/tts` pathname only, never a `**/tts**` glob, which blocks `tts-manager.js`) so the loading label is held long enough to measure its width once.

**m4. The loading-label wrap check (`:59`, `:249`, takes `:105`) names no action if it fails.** `.tri-vm-player` is `flex-wrap: wrap`, so a wider button can push "Loading the voicemail." onto a second line and move the transcript down mid-shot, then back up when "Playing." shows. A retake cannot fix layout, and game text stays as it is. Fix: add "If the status wraps in an aspect, measure `vm-block` on the wrapped layout and report it to CA0 with stills of the jump; do not hide or restyle the status."

**m5. "Notes for the edit" leaves beat 8 out of the cast-line bullet** (`:335`, unchanged since r9): "Hook, office and pick: cast lines (M11, M12). `lines[]` from the cue table feeds the `.srt` only". VM1 and VM2 need the same handling, and the recipe asks for shot-level `"dialogue": true` on cast shots (`course-trailer.md:87`), which the script never names. Fix: "Hook, office, voicemail and pick: cast lines (M11, M12), shot-level `"dialogue": true`. `lines[]` ..." The beat 8 audio bullet (`:344`) already covers the duck.

## Leftover search

No live mention of option B, a 19-beat branch, v25 as a used line, 0.280, 1.284, 0.884, 7.304, 17 words, 2.82, 172 beats or stale script line numbers. The one cross-reference r9 had to its own line numbers ("lines 181 to 185") now points at "the cue table under Burned captions" (`:245`). v25 appears only as retired (`:14`, `:98`, `:159`, `:352`). Option B appears only in the changes list and as closed (`:5`, `:358`). The genuine clip appears only as "not used in the cut" (`:18`) and in the "Also inside" source note (`:233`), both correct. Takes leftovers are m2.
