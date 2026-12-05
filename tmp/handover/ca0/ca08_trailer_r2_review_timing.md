# ca08 trailer script r2, R1 review (timing / silent-viewing lens)

Script: `docs/video/scripts/ca08_trailer_script_r2.md` (e9ced648f). Reviewer: Sonnet 5.5, 28 Nov 2026. Script not edited.
Result: 0 Blocker, 4 Major, 7 minor.

Measured here: narrator clips (ffprobe), cached cast clips and take `t05_machine_out` / `t01_niamh_hook` audio (silencedetect -40 dB), frames of t05 around the cut (ffmpeg, 30 fps), `public/break_escape/css/takeover-clock-minigame.css`, `tools/video/edits/music/gently_decaying_again_75.json`.

## Major

**M-1. The close cannot be 8.6 s (M13, M10).** Close row 65.88 to 74.48 puts `only` at +0.2 and `cta` right after (gate table: 0.2 + 4.752 + 0.25 + 3.048 + 0.3 = 8.55). `ca.timing` (probe 2) shows the card text at +0.8 s, so the voice starts 0.6 s before its words are on the card (M13: text on screen by the time the voice starts). ca17 r5 and ca07 r10 both start `only` at +1.0 s. Doing that here: only ends 5.752, split about 6.05 (0.3 s clear), cta +0.2 + 3.048 + 0.35 = 3.6, so the close is about 9.65 s, and 10.15 s at M17's 0.8 s tail. Total becomes 75.53 s (76.03), over M10's 75 s.
Fix: close 9.65 s, cue `only` at +1.0, split about 6.05. Pay the extra 1.05 s from slack that real reads leave (see m-1): topic 6.2 to 5.4 (t1 real read about 4.1 s, 0.2 + 4.1 + 0.8 = 5.1), and office lead 2.4 to 1.4 s (m-5). Net total about 74.5 s. Rewrite the shot table, the fit table and the close row together.

**M-2. Takeover-clock panel: the script's first choices are impossible by the CSS, and the 32 px floor fails in 9:16 (M1, M14, M18).** The CSS gives the panel `max-width: 680px`, `max-height: min(92vh, 780px)` (780 at 1080), base text 16 px, `.epr-tc-time` 32 px, headings 24 px, `.epr-tc-root` scrolls if taller. Consequences, independent of the probe's exact size:
- 16:9 "2 if the panel fits 960 x 540": a 780 px tall panel cannot fit 540. The hour shots are scale 1 (whole panel) unless cropped to the top half, which loses the action rows where the clicks happen. Write 1 as the first choice, not a conditional 2.
- 9:16 1.125 (540 px window) cannot hold a 680 px wide panel. `t02b` (panel capped 520 px) is required for every 9:16 hour shot and for 1:1 at scale 2 (540 window; the counter rows are `space-between`, so a 540 crop of a 680 panel cuts the right-hand values, including "never"). The script lists t02b as optional and 1:1 `landed` as 2 on t02.
- M18 (game text that carries the point at least about 32 output px): 16 px text at 1.125 is 18 px, at 1.6875 is 27 px (and the 1.6875 window is only 360 wide, narrower than the 520 panel). Log rows, Hana's line, counter rows and action labels cannot reach 32 px in 9:16 at any permitted scale. Passing: the clock (32 px, 36 px at 1.125), the end heading at 1.6875 (40 px), and any 16:9/1:1 shot at scale 2.
Fix: make t02b mandatory and record it with an injected larger root font (for example 24 px, so 27 px at 1.125) or with the panel capped at 360 wide for 1.6875; otherwise record an owner-facing M18 exception for 9:16 on log, Hana line and counters. State a 9:16 window per hour shot (M14). Also flag: a 780 px panel at 16:9 scale 1 ends at about y 800, right at the top of the 26% caption footprint (M18); check a still per hour shot per aspect, as the script already says. All of this depends on the probe's measured panel size.

**M-3. Lesson shot opens with Darren's three-sentence bubble still up (M11, exception 2).** `lesson` is t05 16.55 to 19.45. Darren's bubble ends 17.35 (markers), so for the first 0.80 s of the 2.9 s shot, with n6 already speaking from 0.2 s, the viewer sees his full bubble ("...If someone's in my account, they'll be sending as me. Reporting it now.") beside Anjali's. That is the unvoiced text exception 2 burns only sentence 1 to avoid, and it pre-empts the lesson. The script says only "both barks end".
Take audio (silencedetect on the take): Darren's speech ends 16.16, Anjali's before it, so 16.55 is 0.39 s clear of voice; the problem is the bubble, not the audio.
Fix: in 17.40, out 19.90 (2.5 s; last file frame is 19.936, so do not run to the end). n6 needs 0.2 + 1.7 + 0.3 = 2.2 s, fits. The shot gives back 0.4 s, which can go to the close. Alternative: retake with a longer hold and bubbles hidden.

**M-4. No beat table; the cuts as written sit up to 0.31 s off any single beat grid (M10).** Track: Gently Decaying Again (`PeaceFolk/Gently Decaying Again.mp3`, `gently_decaying_again_75.json`; 91.62 bpm, beat 0.6549 s, bar 2.620 s, the same track as `ca08_trailer_r1.json`). The script defers snapping ("after voicing") but M10 asks for a beat table in the script, and ca07 r10 has one. Best phase for the written cuts leaves mean error 0.13 s, worst 0.31 s.
Start choice, measured against the analysis: **start 40.39 s** puts the track's lift at 106.27 (a bar line) exactly on the close start (65.88), the drop at 101.031 at edit 60.64 (under Darren in `office`), and a lift at 64.356 at edit 23.97, which is the rule click in `hour_b` (24.0). With that grid (downbeat 65.88, beat 0.6549) cuts land at errors: 56.78 -0.00, 65.88 0.00, 37.10 +0.04, 52.78 -0.07, 74.48 +0.09, 22.80 +0.14; the rest need M17 re-timing to the nearest beat (open/topic 8.50 +0.25, red/hour_a 17.70 +0.28, blue/list 49.78 +0.27, office/lesson 62.98 -0.28). Window 40.39 to 114.87 is inside the 191.6 s file; the fade-out lands in a loud passage, so keep `fade_out` 2.5. Add the table (beats and seconds) and the start to the script's Music section.

## minor

**m-1. The fit table's "Est. real" is low and t1 shows 0.00 slack on paper.** Measured Sulafat reads (ca_final5 JSON, 50 lines) run 0.29 to 0.54 s a word, mean about 0.41, with nearest ten-word lines at 3.7 to 4.5 s. Real estimates and worst cases in the slots:

| Line | Words | Real est (range) | Slot | Tail at estimate |
|---|---|---|---|---|
| t1 | 10 | 4.1 (3.5 to 5.0) | 6.20 | 1.9 (1.0 worst) |
| n1 | 8 | 3.3 (2.5 to 4.1) | 5.10 | 1.6 |
| n2 | 7 | 2.9 (2.2 to 3.6) | 5.00 | 1.9 |
| n3 | 7 | 2.9 (2.2 to 3.6) | 4.80 | 1.7 |
| n4 | 5 | 2.1 (1.5 to 2.7) | 4.50 | 2.2 |
| n5 | 4 | 1.7 (1.2 to 2.2) | 3.00 | 1.1 |
| n6 | 4 | 1.8 (1.2 to 2.2, "straight away" is slow) | 2.90 | 0.9 |

Every line fits at worst case, so no reserve is likely to be needed, and t1's 0.00 is a paper figure (the gate is a 0.57 s a word rule, not the voice). Keep the table, but note t1 and the hour shots will be re-timed shorter at M17, which is where the close's extra second comes from. n1 and n2 land on the clicks well (n2 "Hide the replies" 0.2 to 1.2, rule click 1.2; "Swap the bank details" to about 3.1, reply click 3.0).

**m-2. First player action arrives at 20.7 s.** 5.7 s title card, 6.2 s static topic panel, 3.0 s card, then 3.0 s of the same still panel before the first click. Also `topic` (hour-up + 0.3 to +6.5) and `hour_a` (starts act-read - 3.0 = hour-up + about 4.8) reuse about 1.7 s of identical footage three seconds apart. Fix: start `hour_a` at act-read - 1.6 (click at shot 1.6, n1 still reads "Start with her mail" over the hover) and cut `topic` to 5.4 s as in M-1.

**m-3. Hook caption rate.** Niamh's sentence 1 runs 3.272 to 5.730 in the take (2.46 s, 10 words); the two caption lines are 49 characters, about 19 characters a second if shown for 2.6 s. Show the caption from 0.0 to 2.75 (17.8 cps) rather than 0.15 to 2.6. Cut check: out 5.92 is 0.19 s after the word and 0.24 s before sentence 2 (6.156), inside the real 0.43 s gap (5.73 to 6.156). Fine; same trade as ca17's hook.

**m-4. Anjali shot (`anjali_inside`).** The cached clip `eaef20ca` is 9.744 s, onset 0.285, speech ends about 9.46; the script's out (clip 9.761) is 0.017 s past the file; clamp to the take's real end. The caption is the game bar: 27 words, about 150 characters, 9.2 s of speech (16 characters a second), the longest static shot (9.68 s). The bar's text is 16 px game text (18 px at 9:16 1.125) and its width against the 540 px 9:16 window is unmeasured in this script (ca07 r10 left the same open). Add to "measure at take": bar x extent and text size per aspect; if it fails M18, that aspect keeps burned captions (M11, M12). Clearances confirmed: n4 ends about 35.65, Anjali onset 37.30; her speech ends 46.48, n5 at 46.98 (0.50 s).

**m-5. Office shot.** Corrects exception 3: D1 sentence 1 ends at take 11.49 (take silencedetect; the earlier 11.88 came from a 0.25 s window merging a 45 ms blip at 11.72 to 11.77 and Darren's sentence 2 onset at 12.16). Out 11.80 is 0.31 s after the last word, not 0.08 s inside it; no clipped "open", and the 45 ms blip at 11.72 sits just inside the cut (fade the audio over the last 40 ms). The A10 bubble first shows in frame 355 (11.833; frames 351 to 354 clean), so 11.80 is correct with one frame spare; out must not exceed 11.80. Darren's burned caption should start at his onset (take 8.00, shot 2.40); his bubble is up from take 7.29 (shot 1.69) with unvoiced text for 0.7 s, and it is static once he arrives, so a crop (not a flat patch: the room behind is textured) is feasible, but cropping the bubble also crops the room at 9:16. The shot has a 2.4 s silent lead after v10 ends (3.0 s of no voice from 56.15 to 59.18). In at 6.60 (lead 1.4 s) saves 1.0 s and still shows him crossing; use that for the close.

**m-6. n6 caption and Anjali's bubble.** In `lesson` her bubble ("Thank you. We can shut that account down before it gets past your machine.") stays to 19.05 while n6's burned caption plays, two text layers for a 2.5 s shot. Acceptable (the bubble supports the lesson), but note it, and note the line is never heard.

**m-7. Sound-off followability.** Flow reads without sound: card titles, chips and captions carry every beat. Weak points: (a) "rang the desk" (n4) leans on the end panel's "Hana rang the desk at: never", legible only if M-2 is solved for `landed` (heading 24 px at scale 2 is 48 px, counters 32 px at 16:9; 1:1 needs t02b); (b) the muted viewer meets "Ayaan" first on the blue card, fine; (c) Darren's last cast line is a statement, not a question (T7), answered by n6 over Anjali's reply; ok if the owner accepts. Read times: triage_card at 4.0 s on subject/From/To/body at scale 3 (48 px) is fine; verdicts stay out of frame; v10 ends 56.15, tail 0.63.

## Checked and fine

Caption lines all at most 28 characters (counted). Card titles 24 and 13 characters, 3.0 s each with v2 and n5 well inside. Hook 2.80 s, hook cut in real gap; v1 3.00 start is 0.40 s clear of Niamh. Cast cuts: lesson in 16.55 is 0.39 s after both voices (audio). Whole-number scales in the table are all from the allowed sets. Measured narrator clips confirmed: v1 5.112, v2 2.400, v8 2.472, v10 3.168, only 4.752, cta 3.048. Original total arithmetic is right (74.48).

## Depends on the pending takeover-clock probe

M-2 in full (panel size, t02b, scales, 32 px, 1:1 cut-off), m-2 (framing of hour shots), the `landed` legibility in m-7(a), and caption footprint against the panel foot (M18).
