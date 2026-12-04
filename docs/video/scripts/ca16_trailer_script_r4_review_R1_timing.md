# ca16 trailer script r4: review R1 (timing and silent read)

Reviewed: `docs/video/scripts/ca16_trailer_script_r4.md` (286 lines), on branch `video/ca16-ca20-trailers`, 4 Dec 2026. Read-only apart from this file. Line refs are to the script unless stated. Rules are from `docs/video/recipes/ca-trailer-rules.md` (M and W).

Counts: **B 1, M 6, m 9.**

## What checks out

- **Music grid.** The 142.4 bpm, 0.4213 s grid is the analysis for PeaceFolk "Quiet Reflection": `tools/video/edits/music/quiet_reflection_75.json` (bpm 142.4, `beat_period` 0.4213, offset 0, first downbeat 0.421, file duration 168.56 s). It is the same grid ca16 r1 to r3 used.
- **Track window.** Track start 52.667 s is exactly on a bar line (bar 31.00). Window end 52.667 + 72.042 = 124.709 s, well inside 168.56 s (ffprobe on `public/break_escape/assets/music/PeaceFolk/Quiet Reflection.mp3`).
- **Beat table.** The 13 beat counts (8, 15, 20, 14, 13, 14, 15, 9, 9, 11, 15, 17, 11) sum to 171. Every start and duration in lines 47 to 59 matches n x 0.4213 to the millisecond (rounding only: 6.319 vs 6.320). 171 x 0.4213 = 72.042 s; inside 70 to 75 (M10); hook 3.37 s. Shot starts chain with no gap or overlap.
- **Where cuts meet the music** (the script asks for this at line 39). Only the stage-2 close cut (67.408 s) lands on a hit (analysis hit at 67.415 s, strength 0.56). The section lift at 42.133 s sits one beat after the offer cut (41.709 s). The last hit (71.618 s, strength 0.67) falls inside the 2.5 s fade, which starts at 69.542 s. Five of 13 cuts are on a bar line (beats 8, 84, 108, 128, 160). Nothing to fix; record it in the edit.
- **Existing clips measured** (ffprobe): v1 5.112, v3 2.568, `only` 4.752, `cta` 3.048, `only_b` 4.896, `cta_c` 2.880. All match lines 79, 86, 89, 90, 105.
- **Word counts** for all 12 lines are right. Every caption line is 28 characters or fewer (counted below).
- **Cast overlap.** Hook cast line ends about 3.14 to 3.2 s; v1 starts at 3.570 s. The niamh_end ask ends 0.3 to 0.7 s before the cut and 1.3 s or more before `only` at 61.246 s. No narrator line overlaps a cast line.
- **REUSE takes exist.** `t03_choices_reveal` (37.44 s) and `t04_concern_form` (16.10 s), plus `t03b_choices_reveal_narrow` (37.34 s) and `t04b_concern_form_narrow` (15.57 s), all have `.trimmed.mkv` and `.trimmed.markers.json` under `~/video-takes-local/ca16/takes/`. t20 to t25 do not exist yet, as the script says.

## Findings

### B1. Topic shot only works if v20 and v21 are the clips that already exist (lines 80, 81, 92, 237)

The VO table says the longer of the two reads governs (line 75, and M3). The End column for every to-voice line uses the shorter "slow" read instead. For v20 the difference breaks the gate:

- v20, rate read: 9 x 0.57 = 5.13 s. Start 9.890 s gives an end of 15.020 s, which is 0.12 s **after** v21 starts at 14.900 s. Max clip is 4.710 s, so the estimate is over its own maximum (negative slack). The script's end of 14.650 s uses 4.76 s.
- The topic shot (8.426 s) has to hold v20 and v21: 0.2 lead + 5.13 + 2.85 = 8.18 s before any gap or tail. It does not fit on the estimate.

The "0.25 s tail is the tightest" claim (lines 92, 237) therefore rests on the wrong read. It is also stale: `v20.mp3` and `v21.mp3` are already voiced (see M1).

Fix: mark v20 and v21 as voiced, with measured lengths 4.416 s and 2.832 s. Gates on measured values: v20 ends 14.306 s, tail 0.594 s to v21 (over the 0.3 s floor, under M17's 0.8 s). v21 ends 17.732 s, tail 0.384 s, max-clip slack 0.084 s (2.832 vs 2.916). Replace "measure v20 first" with "v21 is the tightest: 0.084 s under its max, 0.384 s tail". Do not regenerate v21: `LINES_v2.md` records that a second try came out at 3.768 s and the first was kept.

### M1. Four of the "ten to-voice" lines are already voiced; four ids clash with other lines (lines 3, 80 to 84, 87, 85, 94, 236)

In `~/video-takes-local/ca16/vo/Sulafat_v2/trim/` and in the r2 and r3 edit lists:

| id | Script says | In the folder now |
|---|---|---|
| v20 | to voice | Same words, 4.416 s |
| v21 | to voice | Same words, 2.832 s |
| v26 | to voice | Same words, 2.136 s |
| v28 | to voice | Same words, 3.744 s |
| v22 | to voice, "It's your last day here. Clear your desk." | "A colleague asks to borrow your login.", 2.328 s (r2, r3) |
| v23 | to voice, "Take it home, and it leaves the firm." | "His wrong click is logged under your name.", 2.520 s |
| v24 | to voice, "At the cooler, a rumour about a colleague's week." | "A leaver wants the client list emailed home.", 3.288 s |
| v27 | to voice, "Then you catch the next one yourself." | "You don't have to solve anything.", 1.896 s |

Voicing v22, v23, v24 and v27 under those ids would overwrite the r2 and r3 render sources (M16 warns about per-episode id clashes). Re-voicing v20, v21, v26 and v28 spends TTS on lines that exist and are in the cache.

Fix:

- State in the VO table that v20, v21, v26 and v28 are voiced and reused, with measured lengths. Only four lines are new.
- Give the four new lines fresh ids (v32 to v35 are free; v1 to v31 are taken). Reserves keep their line text under the new ids (r20 and r21 have no need unless the voiced clips are rejected).
- Change line 3 ("`only`, `cta` and v1, v3 are already voiced") and line 94 ("ten to-voice clips") to match.
- Under the measured clips, v26's and v28's tails are 1.456 s and 2.376 s. M17 would then free about 1.5 beats from lesson (v28 only needs 0.2 + 3.744 + 0.8 = 4.74 s of its 6.319 s, but the card keeps its reading time).

### M2. VO gate table uses the shorter read for every new line (lines 75, 82 to 89)

Same method fault as B1, for the four genuinely new lines. Redone with the longer read, 0.2 s lead, same cuts:

| id | Start | Longer read | End | Next cut | Tail | Max clip | Gate |
|---|---|---|---|---|---|---|---|
| v22 | 18.316 | 4.56 | 22.876 | 24.014 | 1.138 | 5.398 | pass |
| v23 | 24.214 | 4.56 | 28.774 | 29.491 | 0.717 | 4.977 | pass, tail under M17's 0.8 |
| v24 | 29.691 | 5.13 | 34.821 | 35.389 | 0.568 | 5.398 | pass, 0.268 s under max, tail under 0.8 |
| v27 | 49.492 | 3.99 | 53.482 | 53.926 | 0.444 | 4.134 | pass, 0.144 s under max, tail under 0.8 |

All pass M3 (tail at or over 0.3 s), but the statement at line 92, "Everything else sits at 0.8 s or more", is false on the estimate; only v22 meets it. Fix: put the longer-read ends and tails in the table and change line 92 to name v27 (0.444 s) and v24 (0.568 s) as the lines to watch after voicing. They already have reserves (v24) or none (v27). Add a v27 reserve, for instance "Then you catch the next one." (6 words, rate 3.42 s).

### M3. Report window is 3.2 s for a 3.792 s shot (lines 56, 57, 195, 209)

`t04_concern_form` 4.05 to 7.25 is 3.200 s; beat 9 is 3.792 s. Extending the out point to 7.842 s runs into the next screen: frames sampled from the trimmed take show the "Raise a concern" launch panel up to about 7.3 s and the Start intro panel from about 8.0 s (takes_ca16.md: "Start intro 7.3 s"). The launch panel has been on screen since 1.0 s, so the problem is the chosen window, not the take.

Fix: use 3.50 to 7.29 s (3.792 s), all on the launch panel, with the paragraph hidden. Say in the script that the window is in picture time, not marks time (takes_ca16.md: marks in `t04_concern_form.trimmed.markers.json` run 1.0 to 1.2 s later than the picture; `launch-end` is mark 7.221). The `t03` marks agree with the picture, so no conversion there.

### M4. Framing: three of the reused crops fail on output text size or fit (lines 187 to 198)

M18 asks for game text of about 32 output px, and the framing table gives no output text size for any shot. Checks against the takes:

- **offer, 1:1 `t03b` at zoom 1 (line 194).** The choice card text is about 16 to 18 px in the source (card 704 x 152 wide, 464 x 224 narrow). At 1:1 and zoom 1 it prints at the same 16 to 18 px, unreadable muted. r3 used zoom 2 on 1:1 (`cy` 0.583333). Fix: zoom 2, `cx` 0.5, `cy` 0.583333 (corresponds to source y 630, whole pixel). The 464 x 224 box (x 728 to 1192) fits the 540 px window.
- **offer, 9:16 `t03b` at 0.5625 (line 194).** Game text prints at about 9 px. r3 used 1.125, which fits the same box (728 to 1192 inside 690 to 1230). Fix: 1.125.
- **report, 9:16 `t04b` at 1.125 (line 195).** The `t04b` bezel is 560 px wide (x 680 to 1240, from `launch-boxes`) and a 1.125 window shows 540 px, so 10 px of the panel border is cut each side (the 536 px strip just fits). M14 says narrow takes for 1.125 should be about 520 px. Fix: use 0.5625 as r3 did for this shot (and accept a smaller panel with bars), or record `t04b` at about 520 px.
- **cooler, zoom 1 (lines 193, 225).** At 1x the reply rows are about 16 px. S6 needs both rows readable. Decide now: zoom 2 on the card (`cx` and `cy` set at record time) and lose Craig's full body; do not leave it as an "if".

Windows are inside the 1920 x 1080 source for every stated scale: 16:9 zoom 2 needs `cx` 480 to 1440 and `cy` 270 to 810; 9:16 zoom 1.125 needs `cx` 270 to 1650 and `cy` 480 to 600; 1:1 zoom 1 needs `cy` 540. The r3 hook centre (`cx` 0.43125 = source x 828, whole pixel) and the 1:1 one (0.4 = 768) pass. The script gives no centres for the new takes, so this cannot be checked until recording.

### M5. Silent read: the copier beat does not say what is happening (lines 58, 179, 262)

A muted viewer sees a person lift a sheet of paper, drop it in a bin, a chip "ON THE COPIER" and the caption "Then you catch the next one yourself." At 1x the printout reads as paper, and "the next one" follows the report shot, so it points at another offer, not a data-handling habit. The client-list printout is never named in any text (the take marks it only as a tray item).

Fix: change the chip to `CLIENT LIST ON THE COPIER` (25 characters) and keep the caption. If the owner prefers a wording change, "Then you spot the next risk yourself." is no longer, but that re-voices a new line, which is cheap since it is not voiced yet.

### M6. Silent read: desk_seat and desk_led do not state the choice (lines 50, 51, 179, 221, 223)

Captions: v22 "It's your last day here. Clear your desk." and v23 "Take it home, and it leaves the firm." Chip `YOU'RE THE LEAVER` then `A WEEK LATER`. The trailer holds that "the item is placed into one of them" (line 221) without saying which. A muted viewer cannot tell whether the learner chose to take it home or to hand it over, and the montage sentence ("The client list sat in a personal inbox outside the firm.") then reads as if the choice was already known. Both receptacle labels are required readable (line 191), which helps only if the crop holds to zoom 2.

Fix: pick which receptacle the take shows (the risky one, "box to take home", is the one that sets up v23 and the montage) and say so in the take spec; add chip text `BOX OR HANDOVER FOLDER?` (23) on desk_seat so the options are in text; keep v23. The seat tab line at 179 ("YOU'RE THE LEAVER or the default ATTACKER") should be decided: "attacker" is what the close line promises ("play the attacker first"), and a muted viewer only meets the word there.

### m1. World, kiosk and card percentages are wrong (lines 16, 61, 262)

From the beat table: world and room shots (hook 3.370, topic 8.426, desk_seat 5.898, cooler 5.898, copier 4.634, niamh_end 6.320) = **34.546 s, 47.9 %** (script: 32.4 s, 45 %). Kiosk shots (desk_led 5.477, offer 3.792, report 3.792) = **13.061 s** (script 11.2). Cards (open 6.320, lesson 6.319, close 11.796) = **24.435 s** (script 17.3). The script's three figures total 60.9 s, not 72.04 s. "Bookend and close 18.7 s" is 18.116 s (line 61). "Five of thirteen beats" (lines 16, 262) disagrees with "six of thirteen" in line 61; the six is right if hook and niamh_end count separately, so use six.

### m2. Offer window is 3.4 s for 3.792 s, and starts after the unpicked frame (lines 54, 194, 208)

`t03` marks: `c3_shown` 9.525, `frame:c3-unpicked` 10.226, `c3_pick` 11.035, `frame:c3-picked` 12.535, `c4_shown` 15.706. The script window 10.8 to 14.2 is 3.4 s and has the pick 0.235 s in, so the unpicked state never shows. Frames sampled from the trimmed take agree with the marks (unpicked to about 10.8 s, picked by 11.8 s). Fix: 10.226 to 14.018 s (3.792 s): both options on screen first, pick about 0.8 s in, picked frame at 12.5 s, card gone only at 15.7 s. Same for `t03b` (`frame:c3-unpicked` 10.184). The "six-step strip" caveat (line 208) does not apply to the offer: the choice card carries no step strip in frame. The caveat does apply to `t04`, which already shows six steps (Brief, Choices, Where it led, Their seat, Defend, Debrief) from the 28 Nov retake.

### m3. niamh_end lead-in is 1.6 s in one place and 1.3 s in another (lines 107, 217)

Line 107 puts the ask 1.6 s into the shot (ends 5.96 s, 0.36 s before the cut). Line 217 sets the in point at ask start minus "about 1.3 s" (ends 5.66 s, 0.66 s before the cut). Per takes_ca16.md, Niamh arrives at +4.2 s and the ask starts at +6.39 s after the press. Pick 1.3 s (it leaves 0.66 s of tail and 1.66 s before `only`) and update line 107.

### m4. Lesson card reveal time (lines 148, 85)

Line 148 says body 1 comes on at 36.4 s; the stated reveal `at [0.8]` from the shot start 35.389 s gives 36.189 s. With the measured v28 (3.744 s from 35.589 s) "right person" is spoken at about 37 s. Either move the reveal to `[1.6]`, which is 36.99 s and on the words, or fix the figure to 36.2 s.

### m5. Counts and caption shape (lines 100 to 102, 132, 134, 125 to 138, 152 to 155)

- Off-by-one counts (none breaks 28): v28 line 2 is 24, not 25 (line 132); v26 line 1 is 14, not 15 (line 134); reserve v23 line 2 is 19, not 18 (line 102). All other counts match.
- Two-line rule: v1 (line 126) and v20 (line 127) are three lines, and the `only` card (line 137) is three lines but hidden. v1 cannot fit two lines at 28 characters (65 characters); v20's full wording cannot either (55 characters, the break "people who already have access." is 31). The reserve wording at line 100 is two lines. Keep v20 at three lines as voiced, but say so in the script, and keep the topic overlay above the 26 % footprint (M18).
- The tagline "Play the attack · Learn to stop it" (line 164) is 34 characters as one string. The text says "one clause to a line" (15 and 16); give the two line counts so the lint at 28 passes.

### m6. Topic overlay timing (line 232)

v21 starts at 14.900 s, which is 5.21 s into the shot, not "about 5.0 s".

### m7. Hook and niamh_end captions are timed against a take that does not exist yet (lines 125, 136, 217)

The hook caption window "0.1 to 3.2 s" and the two niamh_end entries have no times. Add in and out times per entry, for example niamh_end: first entry from the ask start (about 1.3 s in) to about 3.3 s, second from about 3.3 s to 5.7 s, so the second does not appear before "Could I borrow your login" is spoken. Re-measure on the t20 take.

### m8. M9 claim on reply rows (line 33)

Line 33 says no narrator over verdict buttons. The offer and cooler shots hold reply rows under narrator lines (v3, v24). These are choice rows, not verdict buttons, so M9 is met, but say that in the line to head off the question.

### m9. v3 and v26 unused slack (lines 86, 87)

With measured clips v3 and v26 end 1.0 to 1.5 s before their cuts; if M17 is applied, offer and report can lose a beat each and give both to the cooler (the shot the script calls tight). Do this after voicing, not now.

## Silent read

Reading only the captions, chips and cards, in order:

1. Hook: "Hang on, my screen's thrown me out." chip QUAYHOLT INSURANCE.
2. Open card: Insider risk / Quayholt Insurance, with "Hacktivity Cyber Aware: Security awareness training you can play."
3. Topic: lower third "Insider risk", then "Insider risk: harm from people who already have access." and "Mostly accidents. Sometimes on purpose."
4. desk_seat: chip YOU'RE THE LEAVER, "It's your last day here. Clear your desk."
5. desk_led: chip A WEEK LATER, "Take it home, and it leaves the firm." over "The client list sat in a personal inbox outside the firm."
6. cooler: chip AT THE COOLER, "At the cooler, a rumour about a colleague's week." over the card "Craig reckons Samira's involved" and its two replies.
7. Lesson: "Facts, not a verdict" / "To the right person", plus caption "Facts to the right person, not a verdict on anyone."
8. offer: chip AN OFFER FROM OUTSIDE, "Someone offers you money for access." over the offer card.
9. report: chip NOW REPORT IT, "Now you report that offer."
10. copier: chip ON THE COPIER, "Then you catch the next one yourself."
11. niamh_end: "It won't take my password at all." then "Could I borrow your login for an hour?"
12. Close: "The only security awareness training where you play the attacker first." / chips / tagline / "Learn on Hacktivity.co.uk".

The story holds from 2 to 9: definition, the leaver's desk, where it led, the rumour, the one lesson, an outside offer, report it. It breaks in these places:

- **Hook to topic (1 to 3).** Nothing in the first 3.4 s says "access" or "insider"; "thrown me out" can read as a glitch. It pays off only at the end (shot 11) and in the "Lent logins" chip. Low cost fix: make the hook chip `LOCKED OUT OF HER PC` (20) instead of the repeated `QUAYHOLT INSURANCE`, which the open card shows anyway.
- **Desk (4 to 5).** The choice is not stated and the link from the placed item to the montage is inferred (M6).
- **Cooler (6).** "Samira's involved" with no earlier mention; "her leaving too" in the second reply gives the context, but only if the card is readable (M4). At zoom 1 it is not.
- **Lesson (7).** The card and the caption both carry the sentence in different words on the same frame, so the viewer reads two near-identical texts. Keep the card for the principle and let the caption carry the full sentence, or hide one (the chapter card holds "Facts, not a verdict" and the caption adds "on anyone"; no `onCard: hide` applies because the words differ).
- **Copier (10).** What the paper is, and what "the next one" refers to, is not stated (M5).
- **niamh_end (11).** The speaker is never named (no speaker label by M6 rules), so the final question is "someone asks to borrow your login". A muted viewer does not link it to the hook's Niamh. The closing loop (T7) is answered only by implication: the trailer never shows the reply. Cheap fix: chip `NIAMH, AT YOUR DESK` (20) on niamh_end and on the hook so the link is stated in text, in the cut, not the take.
- **Close (12).** "Play the attacker first" is supported on screen only by the chip YOU'RE THE LEAVER (shot 4). It holds for a viewer who read the chip; add the seat tab `ATTACKER` on desk_seat, as line 179 already allows.

## Order of fixes

1. B1 and M1 together: mark the four voiced lines, re-gate on measured clips, give the four new lines new ids.
2. M2, M3, m2, m3: correct the table and windows.
3. M4: fix the three crops, decide the cooler zoom.
4. M5, M6 and the silent-read items: chips and speaker text.
5. m-level counts and wording.
