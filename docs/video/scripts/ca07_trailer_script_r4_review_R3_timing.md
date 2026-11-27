# Review R3 (timing and silent viewing): ca07 trailer script r4 (commit 47317df39)

Script: `docs/video/scripts/ca07_trailer_script_r4.md`. Rules: `docs/video/recipes/ca-trailer-rules.md` (M1 to M15). Reference: `ca07_trailer_script_r3_review_R2_timing.md` through the script's dispositions table.

Method: beat grid and VO gates recomputed in Python (the writer's `calc.py` re-run, and the sums checked by hand). Close card rendered from the writer's probe edit with `nice -n 19 node tools/video/remotion/scripts/still.mjs`, eight stills: 1:1 at frames 30, 90, 229 and 270; 9:16 and 16:9 at frames 90 and 270. Music file probed with ffprobe, silencedetect (-45 dB) and volumedetect per second. Framing checked against `timeline.js` `visibleRect`, `components/CaVo.tsx` (caption size and position) and `public/break_escape/css/person-chat-minigame.css` (the chat's choice column), with one frame each from `t01_graham_call.trimmed.mkv` (13 s) and `t03_agnieszka_flip.trimmed.mkv` (20 s). No encodes. `t01r`, `t02c/d`, `t04c`, `t05/b` and `t06` do not exist yet, so those shots are checked as specs.

Counts: 0 Blocker, 4 Major, 8 minor.

The grid, every VO gate and the close card pass. All four Majors are in the "Framing per aspect" table: three are source-window sizes that disagree with M14, and one is the size of the answer text on the pick.

## What passes

**Beat grid.** 7 + 14 + 17 + 7 + 10 + 14 + 7 + 15 + 10 + 17 + 15 + 18 + 18 + 8 = 177 beats. 177 x 0.42135 = 74.579 s; 178 beats is 75.0003 s, so 177 is the ceiling as stated. Every cut in the beat table matches beats x 0.42135 to the millisecond. Music start 91.43 s is beat 217 of the same grid (91.433 s), 3 ms off.

**VO gates (M3).** Recomputed for all eleven lines; every figure in the VO table matches.

| id | Words | Stops | Governing read (s) | End (s) | Cut (s) | Gate (s) | Words/s |
|---|---|---|---|---|---|---|---|
| v1 | 9 | 1 | 5.112 measured | 8.161 | 8.848 | 0.687 | 1.76 |
| v20 | 11 | 0 | 6.27 | 15.318 | 16.011 | 0.693 | 1.75 |
| v21 | 4 | 1 | 2.28 | 18.491 | 18.961 | 0.470 | 1.75 |
| v4 | 10 | 0 | 3.480 measured | 22.641 | 23.174 | 0.533 | 2.87 |
| v23 | 8 | 2 | 4.56 | 27.934 | 29.073 | 1.139 | 1.75 |
| v24 | 4 | 0 | 2.28 | 31.553 | 32.023 | 0.470 | 1.75 |
| v25 | 10 | 2 | 5.70 | 37.923 | 38.343 | 0.420 | 1.75 |
| v26 | 6 | 0 | 3.42 | 41.963 | 42.556 | 0.593 | 1.75 |
| v27 | 12 | 1 | 6.84 | 63.080 | 63.624 | 0.544 | 1.75 |
| v28 | 11 | 0 | 6.27 | 70.894 | 71.208 | 0.314 | 1.75 |
| v29 | 3 | 0 | 2.40 planning | 73.708 | 74.579 | 0.871 | 1.25 |

All gates are 0.3 s or more and no line is over 3.0 words a second. The six reserve lines recompute to the stated gates (1.263, 1.040, 2.279, 0.965, 2.700, 1.733). v28 at 0.314 s is the tightest and has no reserve; the script already says what gives if it comes back long.

**Cast lines (M9).** No narrator cue overlaps a cast line. G1 ends 2.493 s into the hook, 0.456 s before the cut and 0.556 s before v1. G2 ends 0.725 s before its cut. The pick reply ends 0.575 s before its cut. The pick's take spec (cursor on the wrong answer at +1.0 s, click at +3.0 s, window from `pick` minus 2.5 s) agrees with the beat table's 0.5 s, 2.0 s and 2.5 s.

**Captions and chips (M5).** Every narrator caption line, cast caption line, chip, card line and close-card line is 28 characters or fewer. Longest: 27 ("Security awareness training", "The only security awareness"). Longest chip: 24 (`HIS NUMBER ON THE SCREEN`).

**Close card (M13).** Rendered at stage 1 and stage 2 in all three aspects; nothing overlaps or clips.

| Aspect | Stage 1 (frame 90, 3.0 s) | Stage 2 (frame 270, 9.0 s) |
|---|---|---|
| 1:1 | Wordmark, "Cloned voices", the three `only` lines (y 735 to 815), "Also inside:", three chips stacked. First chip "If you can't reach them" (23) draws 316 px wide (x 382 to 698 of 1080). The last chip's lower edge is at y 1028, 52 px clear of the frame | Plate "Learn on Hacktivity.co.uk" x 92 to 988; name above, nothing between |
| 9:16 | Same stack, chips x 271 to 808 of 1080, block ends at y 1620 of 1920 | Plate at the foot, clear |
| 16:9 | Chips in one row, x 110 to 1810 of 1920, under "Also inside:" | Plate x 559 to 1361, clear |

At 1:1 frame 30 (1.0 s) the `only` lines and chips are already drawn, so the words are on the card when v28 starts. At frame 229 (0.05 s after the 7.584 s split) the plate is fully on, before v29 starts at 7.684 s. No burned caption appears on either stage, as intended.

**Music length.** `public/break_escape/assets/music/PeaceFolk/Quiet Reflection.mp3` is 168.600 s by ffprobe (the analysis file says 168.56). See m7 for what that leaves at the end.

## Major

### M1. Pick: the two answers are not inside the 9:16 window, and are cut at 1:1

The framing table gives the pick as 1 / 1.125 / 1 from one wide take with no `cx` or `cy`.

In the chat view the text and controls sit in a 1200 px column centred in the 1920 frame (x 360 to 1560, `.person-chat-caption-content`). The choices are in the right-hand part of that column, at most 48% of it (576 px), so they sit at about x 984 to 1560, and the band runs to about y 1040 (the Skip button in the `t03` frame is at x 1383 to 1557, y 978 to 1035).

- 9:16 at 1.125 shows 540 x 960 source pixels (M14). At the default centre that is x 690 to 1230, y 60 to 1020. Less than half of the choice column is inside it, and the lowest 15 to 20 px of the band is below it. The lower answer is the wrong one, the one the viewer is meant to read.
- Even with the window moved, a choice column at its full 576 px is wider than the 540 px window.
- 1:1 at 1 shows 1080 px of width. At the default centre that is x 420 to 1500, so the right 60 px of the column is cut.

Fix: record a narrow twin, `t06b_graham_pick_narrow`, at about 520 px wide, as the script already does for `t02d` and `t05b`, and use it at 1.125 for 9:16 and at 2 for 1:1. The dry run confirms how the phone layout stacks the two answers and that the hover state shows. If a narrow take is not wanted, state `cx` about 0.66 and `cy` about 0.55 for 9:16 and `cx` about 0.60 for 1:1, and have the dry run measure the choice column: it must be 540 px or less.

### M2. Pick, 16:9 and 1:1: the answer text is 16 px at scale 1

`.person-chat-choice-button` sets `font-size: 16px`. At 16:9 scale 1 and 1:1 scale 1 that is 16 px text in a 1080-line frame; the burned captions in the same frame are 60 px. On a muted course-page player a few hundred pixels wide the answers cannot be read, however long the cursor rests on one. The beat exists so the viewer reads the trap (S6), and round 3's fix gave it time but not size.

Fix, one of:

1. Use the narrow take from M1 at 2 for 1:1, and for 16:9 add an inset of the two answer buttons at scale 2 (M15: a real game panel, whole-number scale, labelled by the chip), placed clear of Graham's face. The frame stays at 1, as M2 of the rules wants for chats.
2. 16:9 at 2 centred on the answers (a 960 x 540 window holds the column), accepting that Graham's face leaves the frame until the reply. The script would need to argue this against the chat-zoom rule.

Option 1 keeps Graham in frame for his reply. Either way the dry run should report the rendered height of the answer text per aspect.

### M3. Topic: the 9:16 window clips the list, and the 16:9 caption covers its last row

The table gives the topic as 3 / 1.6875 / 2 over rows that are 496 x 293 source pixels.

- 9:16 at 1.6875 shows 360 x 640 source pixels, not "a 640-px-wide window" (M14). 68 px of every row is cut on each side. These are the values the R2 timing review proposed, so the error came from that review; M14 has since fixed the table.
- 16:9 at 3 is a 640 x 360 window, so the rows fill 879 of the 1080 output lines (about y 100 to 980). The v20 caption is three lines of 60 px text with its foot at 6% (`CaVo.tsx`), which puts its box at about y 800 to 1015. It covers the fifth row and part of the fourth for the whole shot, because `vo[].end` holds the caption to the cut.

Fix: 2 / 1.125 / 2. At 9:16 1.125 is a 540-px window with 22 px either side of the rows. At 16:9 scale 2 the rows are 586 output lines; centre the window about 30 source pixels below the list's centre so the last row ends near y 770, above the caption. The same 30 px offset is needed at 1:1 (see m3).

### M4. Hook and office, 9:16: the stated window is twice the real one, and Graham sits at its edge

The table says 9:16 at 1.125 with `cx` 0.40 "is exactly the room (x 288–1248)". That is 960 px. At 1.125 the window is 540 px wide (M14); with `cx` 0.40 it runs x 498 to 1038. In the 23 Nov frame Graham is at x 548 to 628, so he is 50 source pixels from the left edge, the frame's centre is empty floor, and the standing colleague at x 790 to 840 is nearer the middle than he is. With the bubble hidden nothing else marks the speaker, and the script's own check is that Graham is the figure a first-time viewer looks at. The whole room at 9:16 would need 0.5625, which leaves it 960 lines tall in a 1920 frame with bars.

Fix: keep 1.125 and centre on Graham: `cx` 0.306 (x 318 to 858) holds Graham and the whole desk. If the player should be in the office beat as the person he asks, `cx` 0.375 (x 450 to 990) holds both and loses 50 px of the desk. Correct the sentence to state the 540 x 960 rectangle, and re-derive from the retake's canvas position as the note already says.

## Minor

### m1. Hook and office, 16:9: "full width" and "centred on Graham" cannot both hold

A 960 x 540 window that is the room's full width is centred on x 768. Centred on Graham (x 588) it runs x 108 to 1068 and shows 180 px of black left of the room. State the centre as x 768. With the vertical centre at y 640 the window is y 370 to 910, which cuts the two standing colleagues (y 270 to 450) through the body. On the retake, pick the vertical centre so each bystander is whole or out.

### m2. Panel shots: keep the content clear of the caption's footprint

A three-line narrator caption occupies about the lowest 26% of the frame (two lines, about 20%) in every aspect. At scale 2 that leaves the top 400 of the window's 540 source lines. The table says "centre from the take's card marks" for the voicemail and "centred on the reply" for lands. Centring a card can put the transcript's first line or Tom's one line under v25 or v23. State the rule as: the last line that must be read ends above 72% of the window height.

### m3. Topic, 1:1: the caption touches the last row

At 1:1 scale 2 the rows end at about y 833 and the caption box starts near y 800. Use the 30 px downward window offset from M3.

### m4. The topic list does not mark the copied voice

The writer's note stands: with the sound off, v20's caption is the only thing that says a voice was copied. Two fixes need no new shot, both inside `t04c`, which is not recorded yet:

- From about 3 s, rest the cursor on the "07700 900771 (not in your contacts)" row so the game's own hover state marks it. Beat 8 then opens the row the viewer has already been pointed at.
- Or change the chip from `FINANCE OFFICE` to one that carries the stake, for example `WHICH CALL IS REAL?` (19). Wording is for the sell review.

### m5. Pick: 57 characters in 2.5 s is a skim

The wrong answer is on screen for 2.5 s before the click, about 23 characters a second, with a second answer and a 24-character chip beside it. CA0 ruled the 2.5 s hold, and no beat is free: topic, the two chapter cards and the voicemail fail their gates one beat shorter, and lands is as loaded (m6). Size (M2) is the stronger lever. After voicing, if v27 measures 6.24 s or less, a new revision can move two beats from the lesson card to the pick (click at 3.34 s) with every gate still passing.

### m6. Beats 6 and 8 carry about 21 to 25 characters a second

Beat 8 shows the number line, a 92-character transcript line, a 55-character caption and a chip in 6.32 s. Beat 6 shows sender, subject, Tom's 68-character line, a 42-character caption and a chip in 5.90 s. The captions paraphrase the screen text, so a viewer who reads only the caption still follows. No change asked for; if either take can be framed so the game text is larger than the caption's competition for it (transcript line in the upper half, nothing else in the window), do that.

### m7. Music: correct the end figure, and note that the track fades itself

The file is 168.600 s, but silence starts at 166.92 s. The trailer ends at 166.009 s of the track, so the audible spare is 0.91 s, not 2.55 s. The track's own level falls from about 158 s: mean volume per second is -17 dB at 158 s, -22 at 160, -29 at 162, -35 at 163, -37 at 165 and -46 at 166. In trailer time that is from about 67 s. By the split at 71.208 s the music is already some 12 dB down, and the 2.5 s `fade_out` from 72.08 s works on a signal that is nearly gone. The plate and v29 play close to unaccompanied. That suits a call to action and matches the shipped r1 cut, so no change is required; state it in the music paragraph so nobody reads the quiet ending as a mix fault. `fade_out` could drop to 1.0 s with no audible difference.

### m8. Cards hold the last 18.5 s

Lesson (7.584 s) and the two close stages (10.955 s) are a quarter of the cut, and on the predicted read rate about 2.7 s of the lesson and 2.3 s of stage 1 are a still card under music. The formula governs before voicing, so nothing changes now. After voicing, the m5 re-cut is the place to spend that time.

## Fix list

1. Framing table, pick row: add `t06b_graham_pick_narrow` for 9:16 (1.125) and 1:1 (2), or state `cx`/`cy` per aspect with a measured column width (M1).
2. Pick, 16:9: add a scale-2 inset of the two answers, or argue scale 2 (M2). Have the dry run report answer-text height per aspect.
3. Topic row: 2 / 1.125 / 2, window centre 30 source pixels below the list's centre at 16:9 and 1:1 (M3, m3).
4. Hook and office row: 9:16 window stated as 540 x 960, `cx` 0.306 or 0.375; 16:9 centred on x 768; vertical centre chosen on the retake (M4, m1).
5. Add the caption-footprint rule to the panel rows (m2).
6. `t04c`: cursor rest on the 07700 row, or a new topic chip (m4).
7. Music paragraph: 168.600 s file, audible to 166.92 s, 0.91 s spare, the track's own fade (m7).
8. After voicing: if v27 is 6.24 s or less, move two beats from the lesson to the pick in a new revision (m5, m8).

## Not checked

- The 24-character pick chip's drawn width at 1:1 next to the seat tab. It is a corner chip in Press Start 2P, wider per character than the caption font; check it on the first 1:1 preview frame.
- v1's three-line caption over the `ca-open` card at 1:1; it is the shared ca16 pattern and was not re-rendered here.
- Anything about the takes that do not exist yet beyond their written specs.
