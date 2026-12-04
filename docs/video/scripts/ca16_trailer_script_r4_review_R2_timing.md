# ca16 trailer script r4: review R2 (timing and silent read)

Reviewed: `docs/video/scripts/ca16_trailer_script_r4.md` (330 lines, rev R1 applied, commit d3e3c94ce), branch `video/ca16-ca20-trailers`, 4 Dec 2026. Read-only apart from this file. Line refs are to the script. Rules are from `docs/video/recipes/ca-trailer-rules.md`.

Counts: **B 0, M 2, m 8.**

## 1. R1 timing findings: status

Every R1 finding is fixed or skipped with a stated reason (script lines 310 to 330). Checked against the text, not just the table:

| R1 | Script now | Verified |
|---|---|---|
| B1 | v20, v21 marked voiced with measured 4.416 s and 2.832 s (lines 85, 86) | Yes. ffprobe on `ca16/vo/Sulafat_v2/trim/`: v20 4.416, v21 2.832. Gates recomputed: v20 end 14.306, tail 0.550 to v21; v21 end 17.688, tail 0.849 |
| M1 | v20, v21, v26, v28 reused; new lines v32 to v36; v22, v23, v24, v27 dropped (line 98) | Yes. Texts in `Sulafat/v20.json` etc. match the script. v32 to v36 do not exist in `ca16/vo/` (trim holds up to v31/v31r) or in `LINES_v2.md` / `VO_MANIFEST.md`. No existing id is reused with new text |
| M2 | End column on the longer read for unvoiced lines | Method fixed, but one word count is wrong (M1 below), so the claim "all cut tails at or over 0.8 s" (lines 100, 316) is still false |
| M3 | Report window 3.50 to 6.87 picture time, 8 beats | Frame-checked, see section 4. Clean on `t04`; one-frame margin on `t04b` (m5) |
| M4 | Offer 1:1 zoom 2 cy 0.583333, 9:16 1.125; report 9:16 0.5625; cooler zoom 2 argued | Present (lines 208 to 211). Two loose ends (m4) |
| M5, M6 | Chips `CLIENT LIST ON THE COPIER`, `HIS BOX, OR THE HANDOVER?` | Present; see silent read |
| m1 | Percentages recomputed | All right except "first half 33.8 s" (m6) |
| m2 | Offer window 10.226 to 14.018 | Frame-checked: unpicked at 10.226, picked by 14.0, card unchanged. Clean |
| m3, m4 | Skipped (Niamh and lesson card gone) | Reasons hold |
| m5 | Counts and three-line captions | Rechecked below: one new miscount (v36 line 3, m7) |
| m6 to m9 | Topic title 5.17 s, cast cue times, M9 line, M17 beats | All present and arithmetically right |

## 2. Timing pass

### What checks out

- **Grid.** `quiet_reflection_75.json`: bpm 142.4, `beat_period` 0.4213, first downbeat 0.421.
- **Beat table.** 12 shots: 8, 15, 21, 11, 12, 22, 9, 8, 19, 19, 16, 11 = **171 beats**, 171 x 0.4213 = 72.042 s. Every start and duration in lines 51 to 62 matches n x 0.4213 to the millisecond; starts chain with no gap. Inside 70 to 75 (M10); hook 3.37 s (limit 5.0).
- **Music window.** Track start 52.667 is on a bar line (bar 31, (52.667 - 0.421) / 1.6852 = 31.00). End 124.709 s against a 168.56 s analysis (ffprobe of the mp3 says 168.60; no effect). Fade starts 69.542 s. The analysis hit at track 120.082 s is video 67.415 s, 7 ms from the stage-2 cut (67.408 s): the claim at line 43 is right.
- **Percentages.** World 24.856 + cooler 8.005 = 32.861 s (45.6 %); kiosk 21.487 (29.8 %); cards 17.694 (24.6 %); the three sum to 72.042. Lines 20 and 64 agree.
- **Measured clips** (ffprobe): v1 5.112, v3 2.568, v20 4.416, v21 2.832, v26 2.136, v28 3.744, `only` 4.752, `cta` 3.048, `only_b` 4.896, `cta_c` 2.880. All match the table.
- **Cast clips** (`tts_cache/ca16_insider_risk/`): `4473d0ff...` 3.168 s, text "Ross and Samira, both in with HR.", speech ends 2.894 s at -40 dB; `aa13cbbb...` 2.568 s and `d57d5a8a...` 2.640 s, both "She'd know, wouldn't she? What do you reckon?", speech ends 2.165 and 2.163 s. Table (lines 106, 107) matches.
- **No overlap with cast lines.** Hook clip 0.1 to 3.268 s, v1 from 3.570 s: gap 0.302 s (clears the 0.3 s floor by 2 ms; keep the 0.1 s placement exact). Cooler cast clip 52.963 to 55.603 s (longer read), v28 from 55.963 s: gap 0.360 s. With the shorter clip (2.568 s) the gap is 0.432 s.
- **Gates on measured clips.** v1 tail 1.008; v20 slack 0.250 under max, tail 0.550 to v21; v21 tail 0.849; v3 tail 1.023; v26 tail 1.035; v28 tail 0.960; `only` 0.989; `cta` 1.386 (and it sits inside the fade, which is fine under the duck). v3 (9 beats) and v26 (8 beats) are at the M17 minimum for their clips.
- **Gates on estimates, v32 to v35.** Words 6, 7, 6, 7 (counted). Reads 3.42, 3.99, 3.42, 3.99 s, stops reads shorter, so rate governs. Ends 22.157, 27.362, 31.847, 36.337 s; tails 1.015, 0.865, 0.500 (to v35, not a cut), 1.159 s. Each is the fewest whole beats that give 0.2 s lead, clip and 0.8 s tail (v32 needs 10.5 beats so 11; v33 11.8 so 12; their_seat 21.1 so 22). v34 coincides with Send at about 4.1 s in (32.327 s) and v35 starts 32.347 s: good.
- **Cooler action.** Click 7.1 s in = 59.763 s, v28 ends 59.707 s; cut 0.9 s later = 8.0 s of the 8.005 s shot. Consistent.
- **Fresh ids.** See section 1.
- **Captions** (counted by script, all 28 or under): hook 24/8; v1 23/27/13; v20 23/18/12; v21 17/21; v32 14/16; v33 21/13; v34 14/15; v35 15/19; v3 18/17; v26 14/11; v36 23/20/**15**; cooler 25/19; v28 26/24; `only` 27/23/19; `cta` 25; reserves 9/16, 18/9, 10/12, 14/12, 26/22; tagline 15/16; chips 11/21/23 and all corner chips 12 to 25. Three-line captions are v1, v20, v36 (stated), plus the hidden `only`.
- **Integer scales.** `visibleRect` (`tools/video/remotion/src/timeline.js:83`): output scale s = max(w/1920, h/1080) x zoom. 16:9 and 1:1 zoom 1, 2, 3 give 1, 2, 3. 9:16 s0 = 1.7778: zoom 0.5625, 1.125, 1.6875 give 1, 2, 3. All the zooms in lines 203 to 211 are on those lists. Windows (source px): 16:9 zoom 2 = 960 x 540; 9:16 at 1.125 = 540 x 960, at 0.5625 = 1080 wide with letterbox; 1:1 zoom 2 = 540 x 540.
- **Source rectangles** inside 1920 x 1080 for the stated centres: cooler 16:9 cx 0.5 cy 0.75 gives x 480 to 1440, y 540 to 1080; 9:16 cy 0.555556 (y 600) gives y 120 to 1080, x 690 to 1230 (the 520 px column x 700 to 1220 fits); 1:1 cy 0.75 gives y 540 to 1080, x 690 to 1230. Offer `t03` 16:9 cx 0.5 cy 0.5 gives x 480 to 1440, y 270 to 810; `t03b` 9:16 box x 728 to 1192 inside 690 to 1230; 1:1 cy 0.583333 (y 630) gives y 360 to 900. All inside. The cooler windows touch the bottom edge exactly (y 1080), so any change of centre must go up, not down.
- **Lint reality.** `seat: "full"` draws only the chip (no frame, no tab), `attack` and `defend` draw the red or blue frame and the ATTACKER or DEFENDER tab (`CaSeats.tsx`); chips are at most 28 characters. The script's chips and tabs are all valid.

### M1. v36 has 13 words, not 12: its gate row, tail and the "all tails at or over 0.8 s" claim are wrong (lines 93, 100, 121, 316)

"A client list left on a copier is for anyone who walks past." is A, client, list, left, on, a, copier, is, for, anyone, who, walks, past = **13 words**. The row (line 93) uses 12.

| | Script | Corrected |
|---|---|---|
| Words | 12 | 13 |
| Rate read | 6.84 | 7.41 |
| Stops read | 5.94 | 6.435 |
| End (44.858 + 7.41) | 51.698 | 52.268 |
| Tail to the 52.663 cut | 0.965 | **0.395** |
| Max clip 7.505 | slack 0.665 | slack **0.095** |

It still clears M3 (0.3 s) but fails M17 (0.8 s tail) and the statements at lines 100 and 316 ("every cut tail is at or over 0.8 s", "v33 the smallest cut tail"). Its slack of 0.095 s means a slightly slow voicing swaps to the reserve (r36, 10 words, 5.70 s) with no margin for argument. By M17 the copier needs 0.2 + 7.41 + 0.8 = 8.41 s = 19.96 beats, so **20 beats**.

Fix, in order of preference:

- **A.** Copier 20 beats (8.426 s), total 172 beats = **72.463 s** (still 2.5 s under 75). Everything after the copier moves 0.4213 s: cooler 53.084 to 61.088 (cast clip from 53.384, ends 56.024; v28 from 56.384, ends 60.128), close stage 1 from 61.088, `only` 62.088, stage-2 cut 67.829, `cta` 68.029, `music.length` and `length` 72.463, window end 125.130, fade from 69.963 s. Tail becomes 0.816 s. The stage-2 cut then sits 0.41 s after the 67.415 s hit; the script only wanted that alignment recorded (line 43), so state that it is given up.
- **B.** Keep 171 beats and use the episode line minus one word, "A client list on a copier is for anyone who walks past." (12 words, 6.84 s, the table as written). Loses "left", which carries the meaning, and departs from erb:1053. Not preferred.
- **C.** Use r36 as the line. Loses the episode's own sentence; not preferred.

Then fix line 100 (name v36 or v33 as the line to watch), line 316, the Max-clip statement, and the caption counts (m7).

### M2. Silent read: "She'd know" has no antecedent for a muted viewer (lines 60, 152, 193)

The cooler cast caption is "She'd know, wouldn't she? What do you reckon?" and the chip is `NOW HE ASKS YOU`. The "she" is Sofia, whom Craig was questioning in the hook exchange (`craig_pickering.ink:26`, `ca16_cooler_talk`). The hook cuts before Sofia speaks and shows Craig's line only; 40 s later a muted viewer reads "she" with no one it can mean. The likely guess is Samira, which turns Craig's question into the rumour about her, the opposite of what the episode says. The pick and v28 then land on an unclear question.

Fix (text only, no re-voicing, no take change): change the cooler chip to `HE ASKS YOU ABOUT HR` (20) or `NOW CRAIG ASKS YOU, TOO` (23) and, at the hook, put Sofia in the chip: `CRAIG ASKS SOFIA, AT THE COOLER` is 31, too long; use `CRAIG AND SOFIA, COOLER` (23) so the viewer has met her. The second is the stronger fix because "she" then points back to a name the viewer has read; do both if the owner wants the loop closed.

### m1. Line 76 and rubric F5 (line 266): voice gaps are not 0.36 s or "no voiceless stretch over 0.4 s"

Gaps between voices (end to next start): v1 to v20 1.208, v21 to v32 1.049, v32 to v33 1.215, v33 to v34 1.065, v35 to v3 1.359, v3 to v26 1.224, v26 to v36 1.235, v36 to cast 0.695 (corrected word count; script's 1.265 on the old count), v28 to `only` 1.960. The shortest is the 0.302 s hook gap. S1 (no shot over 4 s without voice) is satisfied everywhere, but both statements are false. Fix: line 76 "the longest stretch without a voice is 1.96 s, between v28 and `only`, across the cut to the close"; line 266 "no voiceless stretch over 2.0 s".

### m2. Reply-board arrival time is not budgeted (line 56, 225)

`their_seat` is 9.269 s; Send is at about 4.1 s; v35 ends at 8.11 s into the shot, leaving 1.16 s. The take says "hold the board until both replies show and 1 s more" with no limit. `reply-board-minigame.js` has no timers, so the arrival is whatever the take script does. Fix: add "both replies visible by 7.5 s in (reply3 and reply5 marks), else retake", so the replies show while v35 is still speaking; and mask or crop the counter as the framing table already says.

### m3. Hook caption pause

The hook clip has a 0.4 s pause inside the line (silence from about 1.2 s to 1.6 s at -40 dB). The caption window "0.1 to 3.27 s" holds the whole line from 0.1 s, which is right for M11; no change, but record it so the edit does not time a split caption to it.

### m4. Framing: report shot, loose ends (lines 199, 209)

- Line 199 says every must-read text prints at about 32 output px or more. The report at 9:16 is `t04b` at 0.5625 (s = 1), so the launch panel's game text prints at about 16 px. The heading "Raise a concern" is larger (heading box 40 px tall in `launch-boxes`) and the caption "Now you report that offer." carries the point, but the blanket claim is false. Fix: add "except the report at 9:16, 16 px, accepted (heading about 24 px, the caption carries the line)" or move to 1.125 on a narrower take (R1 M4 option).
- 1:1 report: `t04b` zoom 2 gives no centre. The panel is 560 x 484 (x 680 to 1240, y 298 to 782), the window 540 x 540. cx 0.5, cy 0.5 (y 270 to 810) shows the whole panel height and cuts 10 px of border each side; the content (strip 536 px, x 692 to 1228) fits. State it; r3 used cy 0.583333 for this crop and that cuts less of the top but starts at y 360 (loses the panel's top 62 px), so cy 0.5 is the better one.
- The hook, topic, desk, copier, `their_seat` rows give no centres for the new takes. That is fine until recording, but add "record `cx`, `cy` in whole source pixels per shot after the take and re-check against `visibleRect`" to the Notes (line 231).
- Topic 1:1 gives "cy 0.5" and no cx; the window is 1080 of 1920 width, so cx is needed (0.5 is fine).

### m5. REUSE take `t04b`: the launch panel ends one frame after the window (lines 58, 209, 220)

Frame grabs (ffmpeg on the trimmed takes, picture time):

| Take | 3.40 / 3.47 / 3.50 | 6.84 | 6.87 | 6.90 | 7.0 | 7.30 | 7.6 |
|---|---|---|---|---|---|---|---|
| `t04` (wide) | launch | launch | launch | launch | launch | launch | intro |
| `t04b` (narrow) | launch | launch | **intro** | intro | intro | intro | n/a |

The wide take is safe for 3.50 to 6.87 (0.4 s spare). The narrow take (`t04b`, 9:16 and 1:1) switches to the intro panel between 6.84 and 6.87 s, so the last frame in the window (6.84 s) is clean by one frame. A frame-rounded `out` could draw the intro. Fix: give `t04b` its own window, 3.40 to 6.77 s (3.370 s), and say in line 220 that the narrow take's launch panel ends at about 6.86 s. The `t03`, `t03b` windows (10.226 to 14.018, 10.184 to 13.976) are clean at both edges: unpicked at the start, picked at the end, no card change before 15.7 s.

### m6. "First half 33.8 s" (line 64)

Open start 3.370 to their_seat end 37.496 is 34.126 s (37.496 s including the hook). Second half 23.171 s and close 11.375 s are right; 3.370 + 34.126 + 23.171 + 11.375 = 72.042. Fix: "First half 34.1 s (open to their_seat)".

### m7. Caption count (line 151)

v36 line 3 "who walks past." is 15 characters, not 14. Nothing breaks 28. If M1 option A is taken no caption changes; if option B or C is taken, recount.

### m8. Two chips could say more (lines 54, 56, 59, 193)

Not blockers; the story holds without them. See the silent read.

## 3. Silent read (captions, chips and tabs only)

In order, as a muted viewer sees it:

1. Hook: chip CRAIG, AT THE COOLER; caption "Ross and Samira, both in with HR."
2. Open card: Insider risk / Quayholt Insurance; v1 caption "Hacktivity Cyber Aware: Security awareness training you can play."
3. Topic: lower third "Insider risk"; "Insider risk: harm from people who already have access." then "Mostly accidents. Sometimes on purpose."
4. Desk (no frame): YOU'RE THE LEAVER, then HIS BOX, OR THE HANDOVER?; "Your last day. Clear your desk."
5. A WEEK LATER: "The client notes walk out with him." over the card "The stick went home in Ross's box. Nobody meant any harm..."
6. Red frame, ATTACKER tab, NOW TAKE THEIR SEAT: "Send one offer to eight staff." then "A reply is what you're waiting for." over the reply-board.
7. Blue frame, DEFENDER tab, NOW IT LANDS ON YOU: "Someone offers you money for access." over the offer card.
8. DEFENDER, NOW REPORT IT: "Now you report that offer." over the "Raise a concern" panel.
9. CLIENT LIST ON THE COPIER: "A client list left on a copier is for anyone who walks past."
10. NOW HE ASKS YOU: "She'd know, wouldn't she? What do you reckon?" then "Facts to the right person, not a verdict on anyone."
11. Close: "The only security awareness training where you play the attacker first." / Also inside chips / "Play the attack" "Learn to stop it" / "Learn on Hacktivity.co.uk".

**Does the story hold?** Yes, 2 to 9 and the close, with one hole at 10 (M2). Definition, an accident, where it went, the deliberate version in the attacker's words, the same offer aimed at you, the report, the habit, a social pick with the one lesson, the claim "play the attacker first" backed by shot 6.

**Does the seat change read without chapter cards?** Yes, and better than R1 expected, because the frame colour does the work: no frame (leaver, shot 4), a red frame with an ATTACKER tab (shot 6), then a blue frame with a DEFENDER tab (7, 8). The red-to-blue change is the strongest signal in the cut and the join (offer on the reply-board's offer text, line 68) carries it. What is weak:

- **Ross is not tied to the leaver (shots 1, 4).** The hook says "Ross and Samira", and the leaver's chip says YOU'RE THE LEAVER; the only text naming Ross is the in-world "Ross's box" label and the A WEEK LATER card. A viewer can follow it, but the hook's "Ross" and the desk's "leaver" are linked only by inference. Fix (m): chip `YOU'RE ROSS, THE LEAVER` (23) for the first 2.3 s of the desk.
- **Chip `NOW TAKE THEIR SEAT` (shot 6) says "their" with no one named.** The tab says ATTACKER, which does the job, and "their seat" is the game's own tab label. Change the chip to `NOW YOU SEND THE OFFER` (22), which says what the viewer is about to watch, leaving the tab to name the role. A one-line change.
- **Copier states the item, not the choice (shot 9).** The viewer sees paper, a bin, the chip CLIENT LIST ON THE COPIER and the caption stating the risk. The bin is only in the picture. Fix: a second timed chip from about 5.0 s, `INTO THE CONFIDENTIAL BIN` (25), before the drop at about 6.5 s, matching the desk's two-step chips.
- **Copier and cooler have no seat frame (shots 9, 10), after two DEFENDER shots.** A muted viewer may read them as the same seat or as a change. This is consistent with the rules (room and hook shots are `seat: "full"`), so it is a note rather than a fix; if the owner wants the habit shots to read as the defender's, set `seat: "defend"` on shots 9 and 10 (the tab sits at top-left and the cooler's top is Craig's face above the window, so it fits).
- **Hook chip and topic chip.** The topic chip QUAYHOLT INSURANCE (line 193) repeats the open card; it is a spare chip that could say `OPEN PLAN, 9 AM` or be dropped. Not a timing issue.

## 4. REUSE take frame checks

Grabs from the trimmed takes in `~/video-takes-local/ca16/takes/` (scaled to 640 or 480 wide, read by eye):

- `t03_choices_reveal.trimmed.mkv` (37.44 s): 10.226 s shows choice 3 with both options unpicked ("Reply to find out who's really behind it" / "Screenshot it and send it to security"); 11.5 s shows the first option highlighted; 14.0 s shows it picked and "Next choice" lit; no card change. Window 10.226 to 14.018 is clean at both ends.
- `t03b_choices_reveal_narrow.trimmed.mkv` (37.34 s): 10.184 s unpicked, 13.96 s picked. Window 10.184 to 13.976 is clean.
- `t04_concern_form.trimmed.mkv` (16.10 s): 3.50, 5.0, 6.84, 6.87, 6.90, 7.0, 7.30 s all show the white "Raise a concern" launch panel with the six-step strip (Brief, Choices, Where it led, Their seat, Defend, Debrief) and "Open the form"; the intro panel ("Write it as facts...", Start) first appears by 7.6 s. Window 3.50 to 6.87 is clean (picture time).
- `t04b_concern_form_narrow.trimmed.mkv` (15.57 s): launch panel at 3.40, 3.47, 3.50, 6.84 s; intro panel from 6.87 s. Window 3.50 to 6.87 holds one clean frame margin (m5).

All four takes are 1920 x 1080 at 30 fps and the trimmed durations are longer than every window.

## 5. Order of fixes

1. M1 (v36: 13 words, option A: copier 20 beats, shift everything after it by 0.4213 s, fix lines 93, 100, 316).
2. M2 (cooler chip, and the hook chip so "she" has a name).
3. m1, m2, m5, m6, m7 (text and window fixes).
4. m4 and the silent-read chips (`NOW YOU SEND THE OFFER`, `YOU'RE ROSS, THE LEAVER`, `INTO THE CONFIDENTIAL BIN`).
5. Re-run this timing pass after the v32 to v36 voicing.
