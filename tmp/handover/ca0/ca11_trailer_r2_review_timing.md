# ca11 trailer script r2: R1 review, timing and silent-viewing lens

Reviewed: `docs/video/scripts/ca11_trailer_script_r2.md` (commit 2a4463ec2) against `ca-trailer-rules.md` (M1-M18, S, T, W), `course-trailer.md`, `GUIDELINES.md`, the closed `ca07_trailer_script_r10.md` and `ca17_trailer_script_r4.md`, `ca_final5_vo_manifest.md` / `ca_final5_vo_measured.json`, the cached Yusuf clips, and the notepad's own CSS and strings (`public/break_escape/css/sheet-marker-minigame.css`, `sheet-marker-defaults.js`). Nothing was captured or voiced; every figure is from files or `ffmpeg`.

Result: **1 B, 4 M, 7 m.**

## How the real reads compare with the script's estimates

The script's "Est." column is the M3 rate read (words x 0.57 s). Across the 53 measured final-five lines plus v1, only, cta and the three ca17 lines, the real rate is 0.42 s a word on average, and by word count:

| Words | n | Measured min / mean / max (s) |
|---|---|---|
| 6 | 7 | 1.85 / 2.23 / 2.57 |
| 7 | 11 | 2.18 / 2.85 / 3.34 |
| 8 | 3 | 2.30 / 3.27 / 4.08 (the 4.08 is a colon definition, ca12 v20) |
| 9-10 | 13 | 3.14 / 4.13 / 5.23 |

Only title-style lines with a colon (ca12 v20 8 words 4.08 s; ca15 v30 11 words 5.47 s; v1 9 words 5.112 s) approach the M3 figure. The 0.11 s "slack" on v3, v5, v6, v7, v8 and v10 is therefore an artefact of the estimate, not a real risk. My predicted reads, from the nearest measured analogues:

| Line | Script est. | Predicted real (s) | Slot (s) | Predicted tail after voice (s) | Verdict |
|---|---|---|---|---|---|
| v1b | 4.56 | 3.9-4.3 (colon definition) | 5.20 | 0.7-1.1 | fits; the only one near its slot; M17 0.8 is borderline |
| v2 | 2.28 | 2.0-2.2 (ca07 v21, same frame, was 2.064) | 3.00 | 0.6-0.8 | tail under 0.8 |
| v3 | 3.99 | 2.6-3.1 | 4.60 | 1.3-1.8 | fits |
| v4 | 3.42 | 2.4-2.8 (ca15 v42 2.496) | 4.40 | 1.4-1.8 | fits |
| v5 | 3.99 | 2.6-3.1 | 4.60 | 1.3-1.8 | fits |
| v6 | 3.99 | 2.6-3.1 | 4.60 | 1.3-1.8 | fits |
| v7 | 3.99 | 2.2-2.4 (ca13 v22 same shape, 2.28) | 4.60 | 2.0-2.2 | fits; pace 2.9-3.2 w/s, see m3 |
| v8 | 3.99 | 2.6-3.0 | 4.60 | 1.4-1.8 | fits |
| v9 | 4.56 | 3.4-3.9 | 6.00 | 1.9-2.4 | fits |
| v10 | 3.99 | 3.0-3.4 | 4.60 | 1.0-1.4 | fits |
| v11 | 4.56 | 3.6-4.1 (ca07 v23 3.432) | 5.10 | 0.8-1.3 | fits |

No narrator line is at risk of overrunning its slot. Reserve lines are needed only as insurance for v1b and v11 (a colon definition and a 13-syllable line). The other six reserves (v3, v5, v6, v7, v8, v10) can stay unwritten, and the "reserve" table can say so; the existing reserves are harmless.

## Findings (B1, M1-M4; C1 and C2 are checks with no finding)

### B1. The notepad framing plan cannot be executed as written, and its text fails M18 in all three aspects

Location: Scale table, row "topic, goal, pad, call, land (notepad)"; "Hazards: Notepad"; shots topic to land (22.8 s, 31 percent of the film).

Problem: the table assumes the notepad panel is "about 760 px wide" (borrowed from the step-away panel) and treats the eleven-column width as unmeasured. It is not unmeasured. `sheet-marker-minigame.css:88` sets the frame to `min(1180px, 96vw)`, so in a 1920 take the panel is **1180 px** wide, and the sheet takes the full row (`.smk-left {flex: 1 1 100%}`) with the pad and call log in a full-width box under it. Consequences:
- 16:9: scale 1 is the only whole-number scale that holds the panel (2 needs 960 px or narrower, which never applies). The text is 16 px in the source (`font-size: 16px` throughout), so it is 16 output px at scale 1. M18 asks for about 32 px for text that carries the point. The goal line, pad entries, the stall lines and the landed line are exactly that text, and they sit unreadable for a sound-off viewer.
- 9:16 at 0.5625: the window is 1080 source px, the panel is 1180. About 50 px per side is cut, which takes off the sheet's edge columns. "Whole panel (1080 px of source width)" is wrong by 100 px. The inset "at 2 on the pad and reply strip" needs a source rectangle of 540 px or less at 9:16; the log and pad box is the full 1148 px wide. The text lines inside it are short (the landed line is about 420 px, the goal line about 300 px), so an inset on a text block fits, an inset on the box does not.
- 1:1 at scale 1: a 1080 window, same 100 px loss.

Fix: replace "whole panel at 1" with per-beat text insets (M15, scale 2, source rectangle 540 px or less so it also fits 9:16): goal line; pad list; the call 1 log from "Call 1" to the stall; the landed line; each is one block of short lines. Keep the whole-panel framing only as the establishing frame in the topic shot, at 1 (16:9) and as a crop at 1 (1:1, 9:16 letterbox) and accept losing 50 px each side there, or record `t03n_narrow` with `.minigame-game-container` capped at 1060 px (the sheet's `overflow-x: auto` then scrolls the table; check that the Payroll number, Date of birth and Home postcode columns are all in view without scrolling, since Home postcode is the eleventh column and the swap in the land shot clicks it). State the inset boxes in the take marks (`goal-box` already exists; add `pad-box`, `log1-box`, `landed-box`). Record the panel and table `getBoundingClientRect()` in the dry run to replace the "unmeasured" line.

### M1. The body is taller than the frame; the landed line sits below the fold and focus moves the scroll

Location: shots call and land; take t03n marks `stall_postcode`, `landed`.

Problem: from the CSS, the body is `overflow-y: auto` inside a fixed-height frame. Stacking goal (26) + covering note (about 4 lines, 96) + heading (32) + sheet (about 270) + pad box (about 150) + count and note (about 90) + actions and stop button (about 110) + two call logs (about 236 + 208) + end block (about 220) gives roughly 1,500 px by my estimate (call 1 alone reaches about 1,100). If the frame is 900 to 1,000 px, the stall lines (shot call) and the landed line (shot land) are partly or wholly below the fold. Separately, `ring()` sets `focusKey = 'finish'` once the run is over, so the "See what happened" button takes focus and the browser scrolls the end block into view, which moves the sheet and the pad off screen at the moment of the land. The script's "the reply strip answers..." and "landed line held to the cut" assume both are visible with the sheet; the shot cannot show both unless the frame is tall enough.

Fix: the dry run records `scrollHeight` and `clientHeight` of `.smk-body` at topic, after ring 1, and after ring 2. Where it scrolls, plan the land shot as the end block (landed line plus the first reveal row), which is what the sound-off viewer needs, and say so. For the call shot, either show the log with the sheet scrolled up out of frame or cut the first pad hold; do not rely on a scroll animation inside the shot (no push-ins, M1). Also confirm the reply strip needs no timing budget: the call log renders at once on click (no timers in `sheet-marker-minigame.js`), so the stall is on screen from press to the end of the shot (about 4.3 s in call), and the landed line appears at the second ring.

### M2. Close card: stage 2 holds about 140 characters for 3.4 s, and the cta tail is 0.35 s

Location: Shot table, close (64.20-72.70); VO table, only and cta rows; "Cards and chips".

Problem: the script puts the fixed line on stage 1 and "Misdirected data", the tagline, the three "Also inside" chips and the plate on stage 2, with explicit `ca.timing` not given. Stage 1 is `only` (cue +0.1, 4.752 s, ends 4.85 s into the close). The cta cue is at 5.10, so stage 2 can start no earlier than about 5.0 s and runs to 8.5: 3.5 s. Stage 2 then carries the title (16 characters), the tagline (34), three chips (23 + 25 + 19 = 67) and the plate (25): about 142 characters in 3.5 s, about 40 characters a second. A muted viewer reads about 15. The closed pattern (ca07 r10 lines 66-67, 231) puts the "Also inside" row on stage 1 with 6.16 s on screen and leaves the plate alone on stage 2 (4.2 s). Also, cta ends at 8.15, leaving 0.35 s to the end of the film, against M17's 0.8 (ca07 gave 0.966 s; ca17 accepted 0.34 on a list the ca11 script does not have).

Fix: move the chips to stage 1 with `only`, as ca07 does, and keep stage 2 as title, tagline and plate. Stage 1 needs the voice (ends 4.85) plus about 1.4 s of chip reading time: split at about 6.3 s. Stage 2 needs 0.2 lead + 3.048 + 0.8 tail: 4.05 s. Close = 10.35 s, total 74.55 s (inside 75). If the owner prefers 72.7, shorten stage 1's reading hold to 1.0 s (split 5.9) and accept a 0.45 s cta tail on an accepted-tails line, but then the chips cannot move and the stage-2 density must be cut (drop the tagline or the title line). Write the explicit `ca.timing` in the script (M13).

### M3. Land shot hold: the payoff has about 1.7 s after the swap, and the 0.6 s on the blue card is available

Location: shots land (29.80-34.40) and blue_card (34.40-39.00).

Problem: in the land shot the rate cell is un-jotted (one click), the postcode cell is clicked (travel to column 11, about 0.5 to 0.8 s), Ring Payroll is pressed, and the landed line appears. With jots about 0.6 s apart that is about 1.8 s of action, so the landed line shows at about 2.3 to 2.6 s into the shot and holds for about 2 s. That works, and v6's "Friday's pay comes to you" (cue 30.0, spoken at about 32.0 to 32.9) lands on it. The danger is a slow cursor. Meanwhile the blue_card shot is 4.6 s: join 0.4 to 0.53 s, card about 4.1 s for a 28-character title, with v7 about 2.2 to 2.4 s. A 4.1 s read of a one-line title is double what is needed.

Fix: add a mark requirement: `landed` must be at 2.4 s or earlier in the land shot (retake if the swap is slower than 1.8 s). Take 0.6 s off blue_card (4.0 s; card 3.5 s, v7 tail about 1.0 s) and add it to land (5.0 s), which the owner's rules still allow (total unchanged at 72.7). Alternatively keep the lengths and use the extra for the close (M2).

### M4. Caption breaks fall inside phrases on eight cues (M5)

Location: "Burned captions", v3, v5, v6, v8, v9, v10, v11, plus the hook.

Problem: M5 asks for breaks between phrases. As written: v9 "He's deleted it. Do / you still tell anyone?" (splits the question), v5 "Miss one? They tell / you what's missing.", v6 "Three details. Friday's / pay comes to you.", v8 "Six emails. The first / is from Yusuf.", v10 "And someone is already / using that file.", v3 "Get someone's Friday / pay sent to you.", v11 "Tell your data protection / officer the same day." (splits "data protection officer", the term the line is about). All are within 28 characters, so the lint passes; the muted viewer reads them as broken.

Fix (character counts in brackets):
- v3: "Get someone's [13] / Friday pay sent to you." [24]
- v5: "Miss one? They tell you [23] / what's missing." [15] (the natural second line, "They tell you what's missing.", is 29 characters)
- v6: "Three details. [15] / Friday's pay comes to you." [27]
- v8: "Six emails. [11] / The first is from Yusuf." [26]
- v9: "He's deleted it. [16] / Do you still tell anyone?" [24]
- v10: "And someone is [14] / already using that file." [26]
- v11: three lines, "Tell your [9] / data protection officer [23] / the same day." [13]. Three lines raise the caption's footprint; on the principle shot the frame is the room with Yusuf, no panel text, so it costs nothing there.

### C1. Cast-line cut points and the end-line caption plan (checked, no finding; two notes)

Location: hook and end shots; "Cast cut points".

Measured (ffprobe, 50 ms RMS envelope and `silencedetect`):
- `186962e1`, 5.568 s: speech starts at 0.00 s with no lead-in (the cached clip is trimmed hard). Sentence 1 decays from 1.55 s and ends at 1.79 s by -30 dB (1.81 by -40 dB). Real gap to sentence 2: 1.80 to 2.45 s (a blip at -40 dB at 2.25, inaudible), sentence 2 onset at 2.45. Cut at 2.09 to 2.10 s: 0.30 clear of the end, 0.35 clear of sentence 2. Good. The hook cannot be longer than about 2.35 s (0.2 lead + 1.79 + 0.3, with 0.30 clear of the onset at 2.45); the script's 2.30 is at its limit, which also answers "is the hook too short": it can only be 2.3 s unless the spare hook is used. In the take there must be at least 0.2 s of room before the bark starts; the cached clip has none.
- `9f1f36b1`, 4.776 s: speech 0 to about 3.10 s ("Sam said he'd deleted it, so it felt finished."), small pauses at 1.61 to 1.84 and 2.25 to 2.35, gap **3.17 to 3.97 s (0.80 s)**, then "It isn't." 3.97 to about 4.34 s (0.37 s of speech). Speech end 4.34 s by -30 dB. Shot 0.2 + 4.34 + 0.3 = 4.84; the script's 4.9 is right. If the bubble caps at about 4.0 s (script hazard), it drops 0.3 s before "It isn't." ends, so the burned two-cue plan is the likely outcome, not the fallback.
- Cue plan: cue 1 "Sam said he'd deleted it, / so it felt finished." from 0.2 to 3.2; cue 2 "It isn't." from about 3.9 to the cut at 4.9 (about 1.0 s on screen for 2 words and 9 characters; enough). Do not leave a blank frame at the cue boundary: let cue 1 hold until 3.9.
- No VO over a cast line: v10 ends at about 53.0 to 53.4 on the real reads (53.79 on the rate read, not "53.99" as the clearances paragraph says; the correction only widens the gap) and Yusuf's cue starts 54.40. Yusuf speech ends 54.40 + 4.34 = 58.74; v11 starts 59.30 (0.56 s clear). The script's "about 58.80" is fine.
- The end and principle shots are one continuous take (t09), 10.0 s. Cut them as one clip with the captions and VO on the same timeline, or the edit lint may flag two adjacent shots from one unbroken take (a hard cut with no change of picture).

### C2. v1, v1b and v2 sequence, open card tails (checked, no finding)

Location: open and topic and red_card.

Observations, no change needed except where noted: v1 tail 0.39 s on the 5.7 s open card is the accepted pattern (ca17 lists it at 0.39). Gap between v1's end (7.61) and v1b's start (8.20) is 0.59 s; fine. Add an accepted-tails list to the script as ca17 does: v1 0.39; v2 about 0.6 to 0.8 on the real read; cta 0.35 if the close is left at 8.5 s. For v2 specifically (m1 below) one 0.2 s on the red card clears it.

## Minor (m1-m7)

### m1. v2 tail under M17's 0.8 s

Red card 3.00 s, cue 13.40, real read about 2.0 to 2.2 s (ca07 v21, the same frame "First, you're the scammer.", measured 2.064 s and flagged at 0.685 in the manifest). Tail about 0.6 to 0.8. Fix: red card 3.2 s (card read time is also 2.8 s now with the glitch join about 0.2 s; 3.2 gives 3.0). Total 72.9 s.

### m2. v7 cue overlaps the flip join

Cue at 34.60 sits inside the 12 to 16 frame join (34.40 to 34.93), so the caption flickers over the glitched frames. Move v7's cue to 34.90 (join end plus 0.0 to 0.1); the real read ends about 37.3, tail about 1.7 s inside the 39.0 cut. v2 on the red card (cue 13.40, join about 0.2 s) is fine.

### m3. v7 pace

"Then work the desk that sent it." is seven monosyllables, 7 words in about 2.2 to 2.4 s = 2.9 to 3.2 words a second. Its twin ca13 v22 ("Then send it to the shared inbox.", 7 words, 2.28 s) came in at 3.07 and was marked FAIL(pace) in the manifest. M3 accepts up to 3.5 with a matching transcript and an unhurried sound, so this is a re-roll risk, not a block. The reserve "Then work the sending desk." (5 words) would read slower; note it as the pace fallback, not only the length fallback.

### m4. Beat grid not given; a free phase exists

Location: "Notes for the edit, Music"; M10.

Problem: no track, bpm or beat table, and no statement of the exception as ca17 gives (r4 line 140). The earlier edit (`tools/video/edits/ca11_trailer_r1.json`) used PeaceFolk "Quietly Cinematic", start 95.742, 91.02 bpm, `beat_period` 0.6592, analysis `quietly_cinematic_75.json`. I tested the r2 cut times against that grid: with the start phase at 0.19 s, 10 of the 15 cuts are within 0.10 s of a beat and 11 within 0.15 s; the three structural cuts (red card 13.2, blue card 34.4, close 64.2) are all within 0.12 s of a beat at phase 0.133 s. The 72.70 s end is 110.29 beats.
Fix: name the track in the script (or say "choose at the edit") and add the ca17-style line: cuts are driven by voice and takes; the start offset is chosen at the edit to put the red card, flip and close within 0.12 s of a beat (phase 0.133 s on Quietly Cinematic at 91.02 bpm), at no cost to the cuts.

### m5. t06b cap 560 px is wider than the 9:16 window

Location: Takes, t06b; Scale table, key and fake at 9:16.
At zoom 1.125 the 9:16 window is 540 source px (M14). A 560 px `.mail-client` loses 10 px a side, which clips the card's border and the first characters of lines. `takes_ca11.md` shows the step-away narrow takes were also capped at 560. M14 says narrow takes are recorded at about 520. Fix: cap at 520 to 536 and re-check that the From address (`payroll@carrholme-payroll.example`, 33 characters, no wrap in 520 px at 16 px) fits on one line, since it is the must-read in the fake shot.

### m6. Key shot: caption, inset and chip together

Location: key (43.60-49.60).
Caption (two lines, 41 characters), the inset on the line "Since it's gone, do we still need to tell anyone?" (49 characters, which at 16 px is about 400 px and at the inset's 2x is about 800 px output; in 9:16 that is wider than the 540 px source rectangle, so the line wraps in the narrow take) and a chip on screen at once. The inset carries the same words as the caption, so only one needs to be read, but both are visible for about 3.4 s of voice. Fix: bring the inset in at 44.2 s (after the caption has been read), label it "TO TELL, OR NOT" or leave it unlabelled, and say in the script that the inset's wrap in `t06b` is checked in the dry run. Inset label must be 20 upper-case characters or fewer.

### m7. List shot count and the `t06` "seven rows"

Location: list; v8; "Hazards: Inbox".
The scenario has six messages (ids `e11_wrong_sam_breach`, `e11_payroll_notice`, `e11_payroll_lookalike`, `e11_wychbourne_inbound`, `e11_cardigan_update`, `e11_rota_sent`), which matches the script; the "seven" in `takes_ca11.md` refers to an older run. Since v8 is voiced after the dry run, confirm the number first, because "Six" to "Seven" changes the reserve line and the caption. At scale 1 (16:9) the rows are 16 px and unreadable muted, so the count rests on the caption alone. Use scale 2 on the list's top rows if the first three rows fit a 960 x 540 window; the first row (Yusuf, headshot, subject) is what v8 names.

## Checked and fine

- All caption lines are at most 28 characters (counted: longest 28 is the blue card title "Wednesday: the sender's desk", exactly at the limit; set it as two lines, "Wednesday:" / "the sender's desk", if the 9:16 card type is smaller than 32 px). Chips 14 to 25 characters.
- Total 72.70 s (sum of the shot table checked), inside 70 to 75; hook 2.30 s; every shot has narrator or cast voice in it (no silent stretch over 2 s except the 1.2 s tails).
- Integer scales: every scale in the table is from the allowed sets (16:9 and 1:1 at 1 or 2; 9:16 at 0.5625 or 1.125). Room shots at 2 (16:9), 1.125 (9:16) and 2 (1:1) are whole-number outputs (1.778 x 1.125 = 2.0).
- No VO over cast lines; no VO over verdict buttons (notepad has none; list, key and fake hide them). "Stop calling" appears from call 1 on (`callsUsed >= 1`); it is not a verdict, but keep it out of the cursor path.
- Real timing for the closing phrase: only 4.752 s in 0.10 to 4.85 s, cta 3.048 s at 5.10: gap 0.25 s, fine.
- Strings on the notepad that are on screen from the start: "Calls left: 3" (the script says "3 calls left"), "Jotted: n of 4". Both are counts of a resource, not scores.
