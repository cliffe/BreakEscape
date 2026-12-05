# Review R4 (timing and silent viewing): ca07 trailer script r5

Script: `docs/video/scripts/ca07_trailer_script_r5.md` (branch `video/ca-trailers-15-01`). Rules: `docs/video/recipes/ca-trailer-rules.md` (M1 to M18). Baseline: `ca07_trailer_script_r4_review_R3_timing.md` (commit 2eda56a78).

Method: beat grid, every VO gate (11 lines and 6 reserves) and both batch clips recomputed in Python; `only.mp3` 4.752 s and `cta.mp3` 3.048 s re-measured with ffprobe. The writer's 1:1 close still is no longer at the path given (the scratchpad was cleared), so a probe edit was built from the script's `ca` block (10.955 s, split 7.163 s, no tagline, the three `alsoInside` chips) and stills were rendered with `nice -n 19 node tools/video/remotion/scripts/still.mjs`: 16:9, 9:16 and 1:1, stage 1 at frame 120 (4.0 s) and stage 2 at frame 270 (9.0 s). Six stills, no encodes. Framing was checked against `timeline.js` `visibleRect` (default `cx`/`cy` are 0.5 and the window is clamped to the source), `person-chat-minigame.css`, and frames from the 23 Nov takes: `t01_graham_call` (room, 7.5 s), `t03_agnieszka_flip` (chat, 20 s; same `chatBackground` as Graham's), `t04b_finance_line_narrow` (list 9 s, card 14 s). No ports or display used.

Counts: 0 Blocker, 0 Major, 7 minor.

All four R3 Majors and all eight R3 minors are answered in the script. Two of the answers carry arithmetic that does not hold against the engine (m1, m3); neither breaks a gate.

## R3 findings, status

| R3 | State |
|---|---|
| M1 pick answers outside the 9:16 window | Fixed: `t06b` narrow take, 520 px column asserted at 540 or less, `cx` on the column, `cy` 0.556. See m2, m4, m5 for details |
| M2 answer text 16 px at scale 1 | Fixed: 2x in every aspect (32 px); 16:9 uses a scale-2 inset. Confirmed the game's choice text is 16 px (`.person-chat-choice-button`) and capture px equal CSS px (dialogue lines in `t03` sit 45 px apart, 30 px x 1.5) |
| M3 topic 9:16 window clips the list; caption covers the last row | Fixed in the table (2 / 1.125 / 2). The stated output rows do not survive the window clamp: m3 |
| M4 hook/office 9:16 window and Graham at its edge | Fixed: `cx` 0.306, x 318-858, Graham x 548-628 central. See m1, m2 |
| m1 to m8 | All answered (centre x 768, 72% rule, 30 px offset, cursor rest on the 07700 row, 2.9 s before the click, music 168.600 s / 166.92 s / 0.91 s, re-time) |

## What passes

**Length and grid.** 7+14+17+7+10+13+7+15+10+17+16+18+17+9 = 177 beats; 177 x 0.42135 = 74.579 s (74.57895). 178 beats is 75.0003 s, so 177 is the ceiling. Every cut in the beat table matches beats x 0.42135 to the millisecond. The re-time table sums: 15+13+7+11+12+7+13+9+14+17+10+18 = 146, plus hook 7 and office 17 = 170 beats, 71.630 s; freed 12, spent 5, net 7. The close shot is 26 beats = 10.955 s and the split 17 beats = 7.163 s.

**VO gates (M3).** Governing read = max(0.57 s/word, 0.495 s/word + 0.3 s per stop), or the measured clip.

| id | Governs (s) | End (s) | Cut (s) | Gate (s) | Words/s | Max clip (s) |
|---|---|---|---|---|---|---|
| v1 | 5.112 measured | 8.161 | 8.848 | 0.687 | 1.76 | 5.499 |
| v20 | 6.27 | 15.318 | 16.011 | 0.693 | 1.75 | 6.663 |
| v21 | 2.28 | 18.491 | 18.961 | 0.470 | 1.75 | 2.449 |
| v4 | 3.480 measured | 22.641 | 23.174 | 0.533 | 2.87 | 3.713 |
| v23 | 4.56 | 27.934 | 28.652 | 0.718 | 1.75 | 4.978 |
| v24 | 2.28 | 31.132 | 31.601 | 0.469 | 1.75 | 2.449 |
| v25 | 5.70 | 37.501 | 37.922 | 0.421 | 1.75 | 5.821 |
| v26 | 3.42 | 41.542 | 42.135 | 0.593 | 1.75 | 3.713 |
| v27 | 6.84 | 63.080 | 63.624 | 0.544 | 1.75 | 7.084 |
| only | 4.752 measured | 69.376 | 70.787 | 1.411 | 2.31 | 5.863 |
| cta | 3.048 measured | 73.935 | 74.579 | 0.644 | 0.98 | 3.392 |

All figures match the script. Every gate is 0.3 s or more, none is over 3.0 words/s (v4 2.87 is the highest, measured), and v25 at 0.421 s (script: 0.420) is the tightest. The six reserves recompute to 1.263, 1.039, 1.858, 0.964, 2.701 and 1.733 s.

**Batch clips (M16).** `only.mp3` 4.752 s against a ceiling of 5.863 s (1.111 s spare); `cta.mp3` 3.048 s against 3.392 s (0.344 s spare). The 8-beat plate allows 2.971 s, so 9 beats is right. The one-beat plate fallback (17/9 to 16/10, split 6.742 s) gives `only` 5.442 s and `cta` 3.813 s; both still cover the measured clips, so the fallback has room. Stage 1 at 16 beats leaves the chips 0.99 s after `only` ends (6.742 - 5.752): the script's "cannot go below 16" holds.

**Cast lines (M9).** G1 ends 2.493 s into the hook (0.456 s before the cut, 0.556 s before v1); G2 ends 6.438 s (0.725 s clear); the reply ends 6.145 s of 6.742 s (0.597 s clear). Take spec (cursor in at take +1.0 s, move at +2.9 s, click at +3.4 s, window from click minus 2.9 s) gives cursor rest 0.5-2.4 s and click 2.9 s in the shot, as the beat table says. Gaps between office captions are 0.04 s, 0.08 s and 0.04 s (tight but each caption is on a new line group).

**Captions and chips (M5).** Every caption line, chip, card line and the inset label is 28 characters or fewer. Longest: 27 ("Security awareness training", "The only security awareness"). Longest chip 22 (`HIS VOICE. HIS NUMBER.`); inset label `YOUR TWO ANSWERS` 16 (limit 20). `.srt` count: 11 narrator + 6 cast = 17.

**Inset (M15).** Scale 2 (limit 1.5-4), a rectangle of the take's own frame, labelled, 16 characters. At the dry-run width (576 x about 116 px of buttons, 8 px a character at 16 px) the wrong answer is one line and the right one two, so about 1152 x 240 on screen is plausible. In `t06b` the union is about 520 wide, so a 1:1 fallback inset is about 1040 px in a 1080 frame.

**9:16 geometry (M14).** 1.125 = 540 x 960 source (checked in `visibleRect`: s = 1.778 x 1.125 = 2.0, window 0.28125 x 0.889 of the source). 0.5625 and 1.6875 are not used for any shot. Hook/office window x 318-858 holds Graham (x 548-628) in the middle with the whole desk (x 400-770) and the orange-haired colleague (x 543-610, y 295-445).

**M18, 32 px.** The game's choice text, the list rows and the voicemail card text are all 16 px in CSS, so 2x gives 32. The pick is covered at 2x in all three aspects. The caption footprint rule is stated for every panel row.

**Close card (M13).** Rendered 16:9, 9:16 and 1:1. Stage 1 (4.0 s): wordmark, "Cloned voices", the three `only` lines, "Also inside:", three chips; nothing overlaps or clips in any aspect (chips in one row at 16:9, stacked at 9:16 and 1:1; the 1:1 stack ends about 53 px above the frame foot). Stage 2 (9.0 s): the plate at the foot, alone, clear in all three. No burned caption on either stage.

## Minor

### m1. Hook and office: "default y 720" is not the default

The framing row says the vertical centre is "default y 720 (16:9 and 1:1 window y 450-990)". In `timeline.js` an unset `cy` is 0.5, which is y 540, so a 540-px-tall window is y 270-810. In the 23 Nov frame that window holds both standing colleagues whole (woman y 275-430, orange-haired y 295-445) and cuts the desk (y 725-885) at 810. The y 450-990 window the script wants (bystanders out, Graham y 565-725 mid-upper, desk and chairs whole, caption area over chairs) needs `cy` 0.667 stated.

Fix: write `cy` 0.667 for 16:9 and 1:1 (window y 450-990) in the table, keep "re-derive on the retake" (each bystander whole or out). 9:16 at 1.125 is 960 of 1080 high, so its default y 60-1020 is fine.

### m2. `cx`/`cy` values are not whole source pixels

The table says crop centres are on whole source pixels, but 0.306 x 1920 = 587.52, 0.693 x 1920 = 1330.56, and 0.556 x 1080 = 600.48 (clamps to 0.5556, which is fine). A half-pixel window offset resamples the pixel art and softens it at 2x.

Fix: state the pixel, then the fraction to five places: x 588 is 0.30625; for the pick pick a whole x and write it the same way. `cy` 0.5556 (y 120-1080 at 9:16) and 0.75 (1:1) are already at the clamp and exact.

### m3. Topic: the 30 px offset cannot be reached, so the stated rows are wrong and a black bar shows

The kiosk frame sits at y 20-1060 of the 1080-tall take; the top and bottom 20 px are black (see `t04b`). With the tabs and count hidden, the list box is about y 79-377 (the script's own "about 62 px up" from y 141-439), so its centre is y 228 and "30 px below" is y 258. A 540-px window centred there starts at y -12 and clamps to y 0-540. At 16:9 and 1:1 the rows then land at output y about 158-754 (not 187-773), and the top 40 output px is the black bar. At 9:16 the 960-px window clamps to y 0-960 (cy 0.444), so the rows land at output y about 158-754 of 1920, not 607-1193, with a 40 px black strip above them and about 1170 px of empty panel below under the caption. The 72% rule still holds (rows end above y 800 at 16:9 and 1:1, above 1420 at 9:16), so no gate fails.

Fix: state the clamped result, and choose to crop the bar instead: window y 20-560 (`cy` 0.2685) at 16:9 and 1:1 puts the rows at output y 118-714 with no black strip. At 9:16, either accept the top-heavy layout (y 20-980, `cy` 0.463) or hide the unused lower pane in the take's stylesheet so the panel is shorter. Have the dry run report the list box's top and the rendered window.

### m4. Pick, 9:16 and 1:1: the windows include the chat's bottom black bar

The chat spans y 20-1060 (`t03`: black at y 0-20 and 1060-1080). The 9:16 window y 120-1080 and the 1:1 window y 540-1080 both end 20 px below the band, so the output has a 40 px black strip at the foot, which the burned reply caption then sits over.

Fix: 9:16 `cy` 0.537 (y 100-1060); 1:1 `cy` 0.731 (y 520-1060). Both keep the band's foot inside and put the answers 40 px higher in the output. Re-check the hair top at 9:16 (y 40 in the `t03` frame): the window cuts it at y 100, which is acceptable (face y 120-300 stays whole).

### m5. Pick, 16:9: the inset's right edge touches the speaker's shoulder

`at["16:9"]` is x 64, so a 1152-px inset runs x 64-1216, y 300-540. In the `t03` frame (same background, same portrait placement) the figure's cardigan starts at about x 1190-1230 over y 380-540, so the inset overlaps 20-30 px of shoulder. The script already says to move it on the dry-run frame.

Fix: x 16 (right edge 1168) as the default, which clears the figure by 20 px. If the answer union is wider than 1152, use `scale` 2 only with the narrow take's union or accept a smaller margin.

### m6. Pick, 1:1: the speaker is a headless torso during his own reply

At 1:1 scale 2 the window is x 1060-1600, y 520-1060 (after m4): the figure from the chest down (the face is y 120-300). The answers are readable at 32 px, which was the point, but for the 3.2 s of Graham's reply the viewer sees a caption over a torso and an empty band. The writer flagged this and wrote a fallback.

Fix: make the fallback the default. `t06b` at 1, window 1080 x 1080 centred on the column (x 790-1870), the same scale-2 inset of the two answers (about 1040 wide, so a 20 px margin each side, placed at y 300-540 below the chin), and the chip. Graham stays whole for his reply. Look at the first still before committing either way.

### m7. Pick, 9:16: centre the window on the column, with the margin checked

The text says `cx` goes on the portrait's centre (about x 1330), and the narrow take puts the column "under the portrait". The two are the same only if the column is centred on the figure. The 540-px window has 10 px each side of a 520-px column, so a 10 px error crops an answer's border. The `t03` frame puts the figure's face centre at about x 1340 and its body at x 1190-1560, so 0.693 is a fair estimate, but the figure's centre is a property of Graham's talk sprite on the shared background.

Fix: set `cx` from the measured centre of `.person-chat-choices-container` in the take (assert it in the take), not from the portrait, and assert both edges are within the window.

## Observations, no fix required

- Stage 1 text at 16:9 is small: the `only` lines and chips are about 14-16 px glyphs on a 1080-line frame (they read about 11 px in the half-size comparison). It is the shared `ca-close` design, passed in every other trailer, and not this script's to change; it is the one place the 32 px rule (M18, game text) does not apply.
- At 9:16 and 1:1, stage 2 leaves a large blank between "Cloned voices" and the plate. Same shared pattern.
- Voicemail and email windows at 2x (y about 450-990) include the dark area below the panel (y 920-990); cosmetic, and the dry run will show it.

## Fix list

1. Hook/office row: state `cy` 0.667 for 16:9 and 1:1 (m1).
2. Give every `cx`/`cy` as an exact pixel fraction to five places (m2).
3. Topic row: state the clamp, window y 20-560 at 16:9 and 1:1, and the 9:16 choice (m3).
4. Pick 9:16 `cy` 0.537, 1:1 `cy` 0.731 (m4).
5. Pick 16:9 inset default x 16 (m5).
6. Pick 1:1: use the `t06b` scale-1 plus inset layout as the default unless the first still says otherwise (m6).
7. Pick `cx` from the choice column's measured centre, asserted in the take (m7).

## Not checked

- Anything about takes that do not exist: `t01r`, `t04c`, `t02c/d`, `t05/b`, `t06/b`. The pick framing is judged on `t03`, the nearest chat frame, not a Graham frame; Graham's talk sprite position is assumed to match it (same `chatBackground`).
- The 16:9 inset against the chip and the seat tab (needs the take).
- Whether the hover state and cursor show in the capture (dry-run item).
- The writer's 1:1 still: missing from its stated path; the probe stills above stand in for it.
