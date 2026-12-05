# ca18 trailer script r2: review R2 (silent viewing and timing)

29 Nov 2026. Reviews `ca18_trailer_script_r2.md`. Script not edited. Nothing taken, rendered or voiced.

Method: `ffprobe` on every existing clip; stills pulled with `ffmpeg` from `~/video-takes-local/ca18/takes/*.trimmed.mkv` (full 1920x1080, panel crops, 0.5 s contact sheets, frame-by-frame diff of the wiki row); `silencedetect` on the cast lines in t01, t03 and t05. Clips: narrator in `~/video-takes-local/ca18/vo/Sulafat_v2/trim/`, batch in `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`.

## Measured clips and fit (all pass)

| Clip | ffprobe s | Script s | Cue end vs next cut | Verdict |
|---|---|---|---|---|
| v1 | 5.112 | 5.112 | 8.91 vs 9.30 | fits |
| v2 | 2.400 | 2.400 | 17.60 vs 18.00 | fits |
| v3 | 3.792 | 3.792 | 21.99 vs 22.50 | fits |
| v4 | 3.144 | 3.144 | 25.84 vs 26.20 | fits |
| v5 | 4.272 | 4.272 | 30.67, v6 at 32.76 | fits |
| v6 | 1.152 | 1.152 | 33.91 vs Ama 34.51 | fits |
| v8b | 1.248 | 1.248 | 50.01 vs 51.36 | fits |
| only | 4.752 | 4.752 | 67.91 vs 68.56 (ceiling 5.10) | fits |
| cta | 3.048 | 3.048 | 71.81 vs 72.61 (ceiling 3.55) | fits |

Shot lengths sum to 72.61 s exactly. Cast lines checked in the takes: Ama hook speech starts 0.15 s after the in-point (10.145), A6 starts 24.908 (0.148 after in) and ends 30.34, Lorna L1 runs 6.52 to 9.52 inside the 5.85 to 9.85 window. Nothing clips. The four new lines (v12, v15, v16, v17) are still estimates; gates are fine on the M3 reads.

## Findings

### Major

**M1. Alerts shot at 16:9 zoom 3 cuts the opened card's title in half.** The window in the scale table is x 470 to 1110, y 105 to 465. In t04 the list column ends near x 790 and the card title bar runs x 832 to 1406 (574 px). At 3x only 832 to 1110 of it shows, so the viewer sees "Some accounts were briefly" and no more, plus a clipped From/To block. v16 and v8b ("Is this one real?") then play over a card the viewer cannot read.
Fix: 16:9 alerts at zoom 2 (allowed), window 960 x 540, x 470 to 1430, y 90 to 630. This holds the six-row list (both lockout rows), the full title, From/To/Time, "Hello," and the patched button area (patch rect x 832 to 1407, y 268 to 473). List text is small at 2x (about 22 px); the two lockout rows are the point and stay legible. Update the lint `scaleOk` note: 2 is an allowed zoom, no exception needed.

**M2. Lesson shot opens on 1.7 s of nothing, lands "did not work" after the VO, and cannot hold one window.** From the stills and diff:
- 52.6 to about 54.2: all three "from somewhere else" rows say "waiting", button "(19..5 to go)". Nothing changes.
- work email opens about 54.0 to 54.5, supplier portal about 55.0 to 55.5.
- **"did not work" first appears on frame 56.967** (the 56.933 frame still says "waiting", with the unstruck row; 57.0 onward is struck through). Not 57.2; the script's "seen at 57.2, shot about 4.4" is 0.23 s late.
- About 57.5 to 58.1 the list scrolls to the "Finish and see the results" view, moving the wiki row up 70 px and pushing "3 of 5 accounts opened" off the top.
- Take switches at 59.926 (flip-up), so out must stay at or before 59.4 to 59.9.

With in 52.6, the wiki row resolves at shot 4.37. v17 is 0.2 to about 4.6 s, so the picture lands as the line ends, and the line says "No words off the website" over a row still saying "waiting". The shot then holds 2.2 s after the VO with no new event (v17 ends about 59.96 against out 62.16).
Fix: **lesson in 53.8, out 59.4 (5.6 s).** The wiki row resolves at shot 3.17, in the middle of "No words off the website" (cue 0.2 to about 4.6). Total 72.61 minus 1.2 = 71.41 s, still inside 70 to 75. Re-time v17 cue to 55.56 (unchanged: shot start plus 0.2 if the previous cuts hold; recompute after the edit moves everything after it by 1.2 s). Window for the 16:9, 3x lesson: x 640 wide on the panel centre (x 640 to 1280), y 500 to 860: holds the "3 of 5" row (548 or 497 depending on scroll), the three reuse rows and the greyed buttons at 59.4; the result row leaves the top of the window after the scroll (about 58) and that is fine, the wiki row stays in. Keep the window fixed (no pan; M1 rule on animated scale).

**M3. The build shot does not show a staff list.** v4 says "Turn them into a staff list and a word list." In the take the guess list is scrolled to its foot from about 32.5 onward. At 38.9 to 42.6 the only changes in view are two word rows ("Verrow!", "Autumn2026") going waiting to collected, at about 40.1 and 41.1. The staff roster rows (names, emails, "Who works here") change at roster-built 38.705 but sit out of view above the window; they are on screen only at 31.1 to about 32.4, which is all "waiting", and that stretch includes the list's top note (banned word "exercise", S2). A silent viewer sees two tick-offs on word rows and no staff list.
Fix, in order of preference:
1. Optional re-take t02c: hold the list scrolled to "Who works here" while roster-built and words-built fire (staff rows and emails going collected), top note out of frame. Owner decision via CA0 (the script said no new take is required).
2. Without a take: keep 38.9 to 42.6 and accept the word-list half, but move the window up (see m5) so the two collected rows plus the "Words from the practice's own website" heading are in; change nothing else. The staff half is then carried by the VO and the research shot's "Noted" lines only. Record it as a known gap.
Not recommended: using 31.1 to 32.4 (all "waiting", 1.3 s, banned-word note adjacent).

### Minor

**m1. The "28 s of guess-list footage" figure is wrong, and the real risk is one 11.9 s run.** Topic 5.70, build 3.70, spray 8.16, lesson 6.80 = **24.36 s**; with research (4.50, same take, browser rather than list) it is 28.86 s. Neither is 28.36. The shots are interleaved with cards, Ama, alerts and Lorna, so no single stretch is long except build plus spray, 22.50 to 34.36 (11.86 s of the same white panel on black, with a jump cut at 42.6 to 44.12). Judgement: does not drag in total; the build/spray run is the one place to watch. After M3 and the spray note below it reads as one build-up with moving state (collected, then four passes, then the red result), which is enough. If the owner finds it flat, the cheapest relief is the lesson trim in M2.
Fix: correct the figure in the script's Shape/Total paragraph (24.36 s list, 28.86 s with research).

**m2. Topic shot is a freeze frame at 16:9.** 33.0 to 38.7 in the 640 x 360 window (the heading, the four passes) has no visible change: all rows read "waiting" throughout; only the button counter (19 to 15 "to go", y about 897) moves and it is outside the window. 5.7 s, of which v12 covers about 0.2 to 3.7 s. At 9:16 (s=2, whole panel) and 1:1 the counter is on screen.
Fix: accept at 16:9 (the heading is the point and it is a definition line), and after voicing trim the shot to measured v12 plus 0.2 plus 0.4 (about 4.1 to 4.3 s; out about 37.2), giving the 1.4 s to `only`'s tail per M17. Do not trim before the measured clip exists.

**m3. Insets duplicate the base at 16:9.** The 16:9 base for t02b is already 3x, so the "3 of 5 accounts opened" inset (spray from 6.5) and the wiki-row inset (lesson, label USED NOWHERE ELSE) at 3x show the same pixels at the same size.
Fix: insets at 9:16 and 1:1 only. At 16:9, keep the label USED NOWHERE ELSE as a chip beside the row, or drop it (the row's own text says "used nowhere else"). Update the shot table cell that applies the inset to all aspects.

**m4. Alerts list sits 4.9 s before the card opens.** v16 covers 0.2 to about 3.0; the list is then static for 1.9 s (take 6.0 to 10.9). Optional: in 6.6 (t04) and 6.7 (t04b), out 14.0 and 14.1; card opens at 4.3 s, v8b at 4.8 (card plus 0.5, same offset as now). Saves 0.6 s; shot 7.4 s. Do not apply if M2 already brings the total close to 70 s: with both, 70.81 s, which is inside range but leaves 0.81 s, so choose one or re-check after voicing.

**m5. Topic window shows an empty "waiting" box.** Below "Autumn2026" in every frame before the result (33.0, 38.9, 42.6) there is a blank-labelled "waiting" row: the result placeholder. In a tight 3x window it reads as a bug.
Fix: windows by shot (16:9, 3x, 640 x 360, x 640 to 1280): topic and build y 186 to 546 (holds the two word rows at 196 and 242, the "One password, every account" heading at 288, the passes 365 to 540, and stops above the placeholder at 548); spray y 360 to 720 (the four passes 365 to 540, the placeholder becoming the result row at 548 to 640, scroll stable 44.1 to 52.3); lesson y 500 to 860 (M2). The window moves between shots, not within them.

### Notes

**n1. Spray 8.16 s (44.12 to 52.28): keep, no cut.** Pass ticks at 44.42, 46.15, 47.85, 49.59, result 50.63. v5 runs 0.2 to 4.47 across passes 1 to 3; a 2.1 s gap carries pass 4 coming in; result lands 0.05 s before v6 (6.557 vs result 6.507). The ticking is the content, a cut inside would jump the counters, and each tick changes a visible row. Only slack is 0.45 s after v6 ends plus the 0.3 s before pass 1. If CA0 wants it tighter, in 44.27 / out 52.05 (saves 0.38 s) without touching the beats. Rule honoured: it does not drag, so no cut.

**n2. 9:16 crop on the guess list loses only frame.** The panel's white content is x 692 to 1228 (536 px, centred on 960); the 540 px window at 1.125 (s=2) spans 690 to 1230. The "30 px per side" is navy border; no text, button or scrollbar is cut (checked on a still at 57.2, window x 690 to 1230, y 60 to 1020, whole panel in frame). The fallback of 0.5625 with bars is not needed. Research browser: frame 680 to 1240 (560), content 710 to 1210, a 5 px loss each side of frame only. Both pass.

**n3. Scales are whole numbers throughout.** 16:9: 1, 3, 3, 2 (M1 changes alerts from 3 to 2, still allowed); 9:16: 1.125 (s=2) except t04b at 0.5625 (s=1, bars, ruling) and hook/ama_flip 1.125; 1:1: 1, 2. Insets at 3x. No push-ins. Other silent-read calls: hook, cards and close read alone; research reads (names, address pattern highlighted); alerts list reads once M1 is fixed; Lorna reads from the burned caption only (room view, bubble hidden, M12 minor stands); t01, t03 stills were not re-pulled this round.

## Silent viewing, shot by shot (sound off)

| Shot | Reads alone? |
|---|---|
| hook, ama_flip | Yes: portrait plus the game bar. |
| open, red, blue, close | Yes: cards. |
| topic | Yes for the heading, static at 16:9 (m2). |
| research | Yes: People and Contact pages, "Noted" lines appear. |
| build | Weak (M3). |
| spray | Yes: four ticks, red result. |
| alerts | Not at 16:9 until M1 is fixed; yes at 9:16 and 1:1 with the inset. |
| lorna | Caption only; acceptable. |
| lesson | Yes once M2 is applied: reuse rows open, wiki row struck through. |

Research plus build at 8.2 s against T9's 6 s guide: over by 2.2 s, accepted. The floor is set by the clip lengths (v3 plus 0.2 needs 4.0 s, v4 plus 0.2 needs 3.35 s), so a cut needs a shorter line, not a shorter shot. The list is the episode's image and the research is the only non-panel footage in the run.

## Counts

B 0, M 3, m 5, n 3.
