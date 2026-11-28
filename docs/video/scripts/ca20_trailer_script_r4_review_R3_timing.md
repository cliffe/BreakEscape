# ca20 trailer script r4: review R3, timing and silent viewing

27 Nov 2026. Script reviewed: `docs/video/scripts/ca20_trailer_script_r4.md` (a7e4d4e01). Rules: `docs/video/recipes/ca-trailer-rules.md` as of b071fcc8f (M13 `mark_y` note and M16 clip lengths both landed after the script was written). The script was not edited.

Method: arithmetic by script on the beat table and the VO table; `ffprobe` on the batch clips and v1; a probe edit (open, blue card, lesson, close, with the script's `ca`, `vo[]` and `seat_labels` values and the close at 12.749 s) linted with `lint-edit.mjs` (0 errors) and rendered as stills with `still.mjs`; single frames pulled with ffmpeg from the round 1 takes `t03_choices_reveal`, `t03n_choices_reveal` and `t05_inbox_list`. No encode, no server, no take recorded.

The writer's stills folder and its probe JSON were gone from the scratch area when this review resumed after a process restart, so they could not be viewed as left. The same stills were re-rendered from a rebuilt probe: close at stage 1 and stage 2 in 16:9, 9:16 and 1:1, and the open, blue and lesson cards in all three aspects (fifteen stills).

**Result: 0 Blocker, 2 Major, 9 minor.**

## R2 timing findings: are they fixed?

| R2 finding | State in r4 |
|---|---|
| M1, v29 caption over the tagline | Fixed. No tagline, `ca.only` on stage 1, v29 hidden. Seen in six close stills: nothing overlaps in any aspect |
| M2, `wordmark` and 1:1 `mark_y` missing | Fixed. Both in the close block. 1:1 stage 1: lowest chip ends at y 997 of 1080 |
| M3, `snap` on the close | Fixed. Shots 1 to 10 only, stated twice |
| m1, v30 window | Superseded: the clip now exists (3.048 s). See Major 2 |
| m2, dead air before v30 | Rule written, not yet applied to the measured clips. See minor 1 |
| m3, m4, m5 | Fixed as described in the script |
| m6, `t05` fallback crop shows the step tabs | Fixed. Frames cropped to the new windows: no tab row and no close button at 16:9 (x 800 to 1440, y 100 to 460) or 9:16 (x 826 to 1366, y 100 to 1060) |
| m7, v1 caption on the tab at 1:1 | Fixed. Seen: plate at the top, clear of the card. See minor 6 for the gap to the other tab |
| m8 | Does not arise: no caption on the close |
| m9, v6n hidden | Fixed. Caption shown; seen in all three aspects |
| m10, caption dwell | Fixed in the script text |
| m11, caption over the situation text on the topic shot | Now checked against a take frame: passes at 16:9. See "Topic shot and M18" |
| m12 | Still open by nature; one part of it is now Major 1 |

## What passes

- **Length and grid.** 92 beats x 0.6549 = 60.2508 s; plus 12.749 = 72.9998 s. All eleven boundaries are within 0.0005 s of beats 0, 5, 14, 29, 36, 48, 53, 66, 75, 85 and 92. Beat 104 = 68.1096 s, so `split` 7.859 is right (frame 236 of the close, 0.02 s late, not a cut). The variant's beat 105 = 68.7645 s, `split` 8.514, length 73.651 s. The close ends at beat 111.47, which is why it must not snap.
- **Snap.** Shots 1 to 10 only. The lint's tolerance is half a frame (0.0167 s); every start and end of shots 1 to 10 is inside it.
- **VO gates.** All thirteen rows recomputed: words, stops, both reads, gate end, slack, min clip, max clip. Every figure reproduces to 0.01 s. No negative slack; smallest 0.33 s (v21, v20a). Every line starts 0.2 s after its cut except v1 (minor 3).
- **v1.** `ca16/vo/Sulafat_v2/trim/v1.mp3` probes at 5.112 s; 3.325 + 5.112 = 8.437 s, 0.73 s before the cut.
- **Batch clips against the script's ceilings (M16).** `only.mp3` 4.752 s against a 6.36 s ceiling: it ends at 66.20 s, 1.91 s before the split. `cta.mp3` 3.048 s against the 3.10 s window: it ends at 71.46 s, 1.54 s before the end. Pace 2.31 and 0.98 words a second.
- **Pick on the beat.** Beat 33 = 21.612 s; the window opens 2.62 s before it and runs 1.96 s after. Take holds (10.8, 3.0 + 2.5, 8.6, 9.3, 6.6, 7.3 s) each exceed their shots.
- **Captions.** Every caption, reserve caption, card line, chip and corner chip counted: longest in the default layout is 27; the variant's third line is 28. Lint on the probe passes at 28.
- **S1.** Longest run without a voice inside a shot is 1.5 s (list). The close has a voice from 1.2 s.
- **Cards and close, seen.** Open, blue card and lesson are clean at 16:9, 9:16 and 1:1. Close stage 1 and stage 2 are clean in all three aspects; chips sit in one row at 16:9 (x 145 to 1775 of 1920) and one to a line at 9:16 and 1:1.

## Topic shot and M18 (16:9, zoom 2)

Frame: `t03_choices_reveal.trimmed.mkv` at 20.9 s, the Wi-Fi choice card (round 1, both options showing). Cropped to the zoom 2 window (source x 480 to 1440, y 270 to 810):

| Element | Output y at zoom 2 |
|---|---|
| Panel frame | 14 to 1064 (the 525 px panel fits the 540 px window with 7 px over at the top) |
| "Choice 4 of 5" | about 280 to 320 |
| Situation text, three lines | 352 to 488 |
| Label "What do you do?" | 520 to 560 |
| Option 1 row | 580 to 660 |
| Option 2 row (to be hidden) | 682 to 766 |
| "Next choice" button | 796 to 900 |
| Two-line caption plate | 861 to 1015 |

The situation text ends 373 px above the two-line plate and is far above the three-line footprint (y 799 down). The one option on `pick_wifi` ends 201 px above the plate. Game text is 16 px in the take, so 32 px at zoom 2. **M18 passes at 16:9 with the centre at 0.5, 0.5; `voPos` top is not needed on topic or pick_wifi.** The script's "Not checked" line on this can be closed. The panel looked the same height on choices 4 and 5, so it is probably fixed height and will not move when the list is hidden; confirm from the `panel-box` mark.

## Major

### M1. The "narrow" take does not narrow the choices panel, so topic and pick_wifi clip at 9:16 and 1:1

The script frames `topic` and `pick_wifi` at 9:16 zoom 1.125 and 1:1 zoom 2 "on the narrow take", and specifies `t08n` as "narrow, bezel at 520 px as `t03n`". Both windows are 540 source px wide (M14).

Frame from `t03n_choices_reveal.trimmed.mkv` at 20.9 s: the choices panel is the same size as in the wide take, x 602 to 1318 (716 px), text column x 666 to 1254 (588 px). The marks agree (`c1_card` box x 708, w 511 in both takes). Only the "where it led" page is narrowed in `t03n` (`led-crop` 464 px wide). A 540 px window centred on 960 cuts 24 px of text off each side: the second line of the situation, "stronger one's page asks for your work email and password to get online.", is 562 px wide and loses its first and last letters, and the panel frame is out of shot on both sides.

The script's own fallbacks do not rescue it. Round 1 used 0.5625 at 9:16 and zoom 1 at 1:1 for these shots, which puts the 16 px game text at 16 output px, half of M18's 32 px floor. `led` is not affected (its card is 464 px wide in the narrow take).

**Fix.** In the `t08n` spec, say that the round 1 narrowing does not reach the choices panel and add a width rule for it (panel at 520 px or less, selector to be found; the text will re-wrap to four or five lines). Make the pass test a mark: `panel-box` width 520 or less and height 960 or less at 9:16, 540 or less at 1:1. If the panel cannot be narrowed, the 9:16 and 1:1 versions of topic and pick_wifi need a take-frame inset of the text column at a whole scale (M15) or a different picture; say which in the script. Add the item to "Not checked" until the take exists.

### M2. The script still lists v29 and v30 as "to voice" and does not cite the batch clips (M16)

M16's check is that each script cites `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` and `cta.mp3` rather than per-episode ids, and states a ceiling and a one-beat fallback for each. The r4 VO table has both lines as "to voice" under ids v29 and v30, the count says "twelve to voice", and "Not checked" asks whether one clip is shared. The clips exist: `only.mp3` 4.752 s, `cta.mp3` 3.048 s (spares `only_b` 4.896 s, `cta_c` 2.880 s; `cta_b` is rejected).

**Fix (text only, no cut moves).**
- VO table: state `only.mp3`, 4.752 s, 61.45 to 66.20, 1.91 s before the split; `cta.mp3`, 3.048 s, 68.41 to 71.46, 1.54 s before the end. Ten lines to voice, three reused.
- Ceilings: `only` 6.36 s as written. `cta` can be stated as 3.59 s (start 68.41, film end 73.0, 1.0 s tail) instead of 3.10 s, which the measured clip clears by only 0.05 s.
- One-beat fallback: a longer `only` moves the split to beat 105 (the variant layout already gates this, 73.65 s); a longer `cta` moves the end later by the difference, up to 75.0 s.
- Keep `v29` and `v30` as cue ids in the edit if wanted, with `file` pointing at the batch paths.
- Rewrite "v29, v30 and the end of the film" for the measured lengths (minor 1) and drop the "Not checked" line about sharing.
- M16 notes the brand word in `cta.mp3` awaits a listen by the owner. If it is re-rolled, re-check against the ceiling.

## minor

1. **2.2 s with no voice between the two closing lines.** With the measured clips, `only` ends at 66.20 and `cta` starts at 68.41. The script's own rule ("the split may move to the first beat that is 0.3 s or more after v29 ends") gives beat 102 (66.80 s): `cta` 67.10 to 70.15, film end 71.15 s or later, stage 1 on for 5.55 s. Keeping beat 104 gives stage 1 6.86 s for the 22 words and three chips, which is what the sell review asked for, and keeps 73.0 s. Either is inside M10. Say which is chosen and why; if beat 104 stays, the silence is a reading hold under M17 and should be named as one. A middle option is beat 103 (67.455 s): `cta` 67.76 to 70.80, 1.25 s gap.
2. **v1 has a 0.05 s lead and a 0.73 s tail.** M17 asks for 0.2 s and 0.8 s. The open shot is 9 beats (5.894 s); 0.2 + 5.112 + 0.8 = 6.112 s needs 10. M3's 0.3 s clearance is met, so this is for the M17 re-time after voicing: the list shot has 1.47 s of gate slack and can give a beat once v25 is measured, if its 1.5 s reading quiet survives.
3. **Game furniture on the choice card (topic and pick_wifi).** The round 1 frame shows, besides the situation text: the counter "Choice 4 of 5", a separate label "What do you do?" directly under a situation that already ends with those words, the panel title "Choices", and the "Next choice" button. Hiding the option list alone leaves the question printed twice and a counter in frame for 14.4 s (S7 keeps tallies off screen; T8 lists counters). Add to the `t08` hides: the counter line, the duplicate label, and the button. On `pick_wifi` the button turns yellow on the pick and its lower 39 px sit under the v22 caption plate at 16:9, so hide it there too.
4. **`t05` fallback frame (16:9 only, frozen).** Seen at the new window: the card is whole, text 48 px at zoom 3, no tabs. Two things to note: the heading "The Bean and Barrow free Wi-Fi" has a yellow outline (focus or highlight), which the take spec says should not show; and the "Connect" button ends about 11 px above the two-line caption plate. Usable as a fallback. If `t09` records the real card, hide the outline there.
5. **9:16 composition of the second-half cards on the wide take.** Cropped at 1.125 (x 826 to 1366, y 100 to 1060) the 522 px card fits the width with 8 px each side and text is 32 px, so the stated fallback for a broken narrow pane works. The card fills only the top 30% of the frame; below it is about 500 px of empty panel and then 145 px of the room behind. A lower centre is not available on `t05` (the tabs are above). Centre the card from its `card-box` mark on `t09`, and check the taller hotel card the same way.
6. **Tight clearances seen in the card stills (all pass).** 1:1 open: the v1 plate at the top starts about 8 px below the `YOUR CHOICES` tab and overlaps it horizontally. 9:16 and 1:1 blue card: the v6n caption ends about 20 px above the CYBER AWARE plate and overlaps it horizontally by about 15 px. 9:16 and 1:1 lesson: the two text lines run to within about 25 px of the card's inner border. None touches. Repeat on the real edit list, since a longer caption or tab would close these.
7. **16:9 close, stage 1 text size.** The `only` lines and chips render at about 40 px (cap height about 22 px), smaller than at 9:16, under a 1060 px wide name. Readable in the still at full size; a phone playing the 16:9 cut in portrait will show it at roughly a fifth of that. No change asked; note it for the owner's frame check.
8. **The probe did not match the script, and the stills were not kept.** The writer's probe JSON had the close at 11.749 s where the script says 12.749 s (the stage-2 still at frame 698 was still inside stage 2, so the conclusion held). The scratch folder holding the stills was cleared within the hour. Keep the probe edit and the six close stills under `tmp/handover/` or the take folder so the next round can view them instead of re-rendering.
9. **Beat table, rows 7 and 8.** "Dur" 8.514 with times 34.710 to 43.223 (8.513), then 5.894 with 43.223 to 49.118 (5.895). A 1 ms rounding slip; the durations as written sum to 73.000 and stay on the grid.

## Silent viewing, in order

Hook caption (two lines) over Zainab; title card with the three-line v1 plate; the situation card with three short captions in the scammer's voice, the first of which says whose trick it is; one option, picked; one outcome card; "Same trick, new place" with "Next, spot the fake."; hotel list, sign-in page, café page, each with a two-part caption; the lesson card; stage 1 (the fixed line, three chips); the plate. Every voiced line is on screen as a caption or as card text. The weak points for a muted viewer are M1 (the situation text clipped at 9:16 and 1:1, where most muted viewing happens) and minor 3 (the question printed twice).

## Not checked

- No new take exists (`t08`, `t08n`, `t09`, `t09n`, `t10`): the option-list selector, the lead-card element, whether a triage card can be left without a verdict, the hotel and sign-in card heights, and "exercise" or "Break Escape" in any panel stay unverified. The topic check above used the round 1 frame with both options showing.
- Whether the choices panel keeps its height when the option list is hidden.
- The 1:1 crop of topic and pick_wifi (covered by M1; no frame can pass until the panel is narrowed).
- The hook window on `t10`, and the cold listen.
- The wording heard in `only.mp3` and `cta.mp3`: lengths were probed, the audio was not listened to.
- Colour, contrast, music duck and loudness.
- The stills used here are in a session scratch folder and will not persist.
