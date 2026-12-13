# Review R2 (delta): Critical Cases pair trailer script, timing and truth

Script: `sis_pair_trailer_script.md` at head e98e993965 (1769 f, 58.97 s). Reviewer: Sonnet 5.5, 7 Dec 2026. Read-only desk review: table arithmetic by script, cast clips re-checked with ffprobe against `tts_cache/` (durations only, silences taken from the R1 measurements), take scripts and the single-case script grepped. Owner decisions (CutScene then Noir, no VO, de301f end line at 2x, mosaics stay) not reopened.

**Counts: B 0, M 2, m 9.**

## (1) R1 blockers and majors

| R1 item | Status |
|---|---|
| Sell B1 end line gone | Resolved in the table (Sarah de301f, clip 4.008 s present in cache). Take list not updated: see M1. |
| Sell M1 hydrogen hook contradicts "Screens Fine" | Resolved: hook_b is 947018 "normal", hydrogen follows card_d "Before the / Gas Alarm". |
| Sell M2 stale take scripts | Not resolved here: M1. |
| Sell M3 3x close-up | Resolved (2x). |
| Sell M4 three cards in 11 s | Resolved (card_c and side_b dropped, hard cut Ravi to mechanic). |
| Timing B1 | Same as Sell B1. |
| Timing M1 ransom hold | Resolved (take hold 6.5 s against 5.33 s of picture). |
| Timing M2 montage labels | Resolved (montage_a 29/23/23, montage_b 25/25/25, jump server out). |
| Timing M3 which site | Resolved enough: place tags on hook_a, hook_b, ahmed, montage_b entry, ravi, mechanic. |
| Timing M4 beat-grid slack | Not resolved: M2. |

## (2) Arithmetic

All 18 rows contiguous (0 to 1769), each Dur equals end minus start, Time column equals frames / 30 to 0.01 s, durations sum to 1769 = 58.97 s (checked by script). Montage A 29+23+23 = 75, montage B 25x3 = 75, crescendo 15+15+8+7+8+7+6x4+5x3 = 99, the eleven named late crescendo shots = 6 + 5. Card starts 721, 921, 1246 match the beat-grid line. Crescendo 1416 and end 1515 match.

Cast windows (window s x 30 against shot frames), all fit exactly:

| shot(s) | window | s | frames | shot frames |
|---|---|---|---|---|
| hook_a + ransom | 024fc8 0.21 to 8.01 | 7.80 | 234 | 74 + 160 = 234 |
| hook_b | 947018 3.756 to 8.656 | 4.90 | 147 | 147 (81 + 66) |
| ahmed + bed4 | 7ddd76 0.03 to 7.363 | 7.333 | 220 | 117 + 103 = 220; cut at clip 3.93 inside break 3.728 to 4.236 |
| ravi | e1d540 0.06 to 1.927 | 1.867 | 56 | 56 |
| mechanic | 849f3b 4.684 to 7.384 | 2.70 | 81 | 81 |
| side_a | 6b0a5b 0.19 to 4.79 | 4.60 | 138 | 138 (88 + 50); cut at clip 3.12 inside 2.977 to 3.297 |
| hydrogen | 46aae3 0.04 to 4.04 | 4.00 | 120 | 120 (60 + 60) |
| end | de301f 0.07 to 3.86 | 3.79 | 113.7 | 114 (36 + 78); cut at clip 1.27 inside break 1.159 to 1.400 |

All clip files exist and their lengths agree with R1 (8.208, 7.608, 8.904, 6.168, 7.704, 9.048, 5.568, 4.008). Speech gaps between consecutive cast shots stay at or above 0.34 s.

Voice order times do not match the table: see m1.

## (3) New findings

### Major

**M1. Takes list and take scripts still describe the dead end line.** The takes section lists "sis01: t01_cutscene (hook, ahmed, end)" and no Sarah hub take, but the end row is now a hub take (de301f, "I'll come back when I know more."). In this worktree `tools/video/takes/sis01/t01_cutscene.mjs:17` still waits for "Whatever you decide up there lands down here" and `t05_ravi_line.mjs:1` still waits for fdd5cf, neither in the current ink (R1 sell M2). The status paragraph says they are "fixed separately", but nothing at head shows it. Fix: change the list to "t01_cutscene (hook, ahmed)" plus a named hub take for the end shot (route the `briefing_played` game to the hub first), and say where the t01 and t05 fixes live (hash or branch) so the edit stage does not record from the stale scripts.

**M2. Beat-grid slack plan still cannot fit the cards (R1 timing M4, carried).** The beat-grid text is unchanged: "let only the montages flex (up to 6 f)". Card_b (921) to card_d (1246) is a fixed 325 f (10.83 s) because ravi, mechanic and side_a are cast windows. Only card_a to card_b (200 f, the montages) can flex, by about 12 f. So the Noir seek offset can put card_a on a bar, the flex can put card_b on a beat, and card_d lands wherever 325 f falls; crescendo (card_d + 120) and end (+99 more) are likewise fixed. Fix: one sentence stating that card_d, the crescendo and the end are the fixed set and the Noir offset is chosen to land card_d and the crescendo on beats first, with card_a and card_b the floating cards; or allow the ravi tail (0.17 s) and the side_a tail to flex by 3 f as a named exception.

### Minor

**m1. Voice order times are wrong again** (table rows vs the note under the total): Helen "normal" speech starts at 7.80 + 0.30 = 8.10 s (note says 8.0); Ravi 32.37 + 0.197 = 32.57 s (note 32.4); hydrogen 43.20 + 0.202 = 43.40 s (note says 43.5, "0.30 lead", but the lead is 0.20); Sarah end 50.50 + 0.204 = 50.70 s (note 50.6). Correct: Sarah hook 0.20, Ahmed 16.90, mechanic 34.53, side_a 37.12 are right.

**m2. The "0.30 s lead after a card" rule is broken in three rows, and two first words land inside the 8 f dissolve.** ahmed (row 501): speech at shot frame 6, lead 0.20, dissolve from the title runs to frame 8 (R1 timing m2, unfixed). hydrogen (row 1296): lead 0.202, frame 6 of the dissolve from card_d, and the note claims 0.30. ravi (row 971): lead 0.197 after a cut from card_b (clip only has 0.257 s of lead-in, so use in 0.00 for 0.257). Fix: start the audio 2 to 3 f late and borrow the frames from the previous shot, or make those two joins cuts; correct the hydrogen note.

**m3. Header claim "every cut sits in a measured silence or a sentence break" is untrue as worded.** hook_a to ransom is a picture-only cut at clip 2.677, mid-sentence (audio runs on, stated in the row), and hydrogen's picture cut at 2.0 s lands mid-sentence on "in there". Reword to "every audio cut".

**m4. Stale text after the fold.** Total-check line says "a side_b of 108 f could return" (side_b is dropped, and the owner confirmed it out). Owner question 3 says "64 s cut" (now 58.97 s). Owner question 4 lists "Emergency / Shutdown" and "The Clock / Is Running", neither used; the cards are "Screens Dark. / Screens Fine.", "Two / Signatures", "Before the / Gas Alarm". The Idea section still says each case "hands the player a rule" and cards use "the two cases' own words" (only some do). "Changes from review" is still empty. Q7 refers to "7.8 s", which is correct.

**m5. Crescendo repeats and a rule.** The ESD guard flip (15 f) repeats the mechanic shot seen 20 s earlier; Helen's face is flashed although she has lines (recipe: faces are for NPCs with none; R1 sell m7, unfixed); the Facility Status Board limit ("no reading text legible beyond the board header", single-case script) is not restated in the Spoilers section for side_a or the crescendo. The 39 f tail lists sis01 shots then sis02 shots, which is not the alternation the row claims. Fix: replace the guard flip with the access-log chips, swap Helen's face for the Marcus and Tom avatars, interleave the 4 f and 3 f cuts by case, add the board limit.

**m6. Crop shots still have no zoom** (R1 sell m8): ransom, pump keypad, checker, HUD timer. State 1, 2 or 3 (9:16: 0.5625, 1.125, 1.6875) or mark `scaleOk`.

**m7. Card text.** "Screens Dark. / Screens Fine." keeps its full stops where the other cards have none and is not in either game's ink (R1 sell m1). Mrs Kowalski b8d111 "That big screen went dark last night." could earn it; otherwise drop the stops.

**m8. Margins against neighbouring speech (R1 timing m4, unfixed).** hydrogen out 4.04 leaves 0.07 s before "That's" (4.112); mechanic in 4.684 is 0.066 s after "...ask for" (4.618); mechanic tail is 0.146 s against the stated 0.15 s. Use hydrogen out 3.95 (117 f, 3 f to the title... the title row can take them), mechanic in 4.72.

**m9. Smaller carried items and one honesty note.** Ravi's plate is 1.0 s although it is his first appearance (45 f is the rule; R1 timing m1). The title now lands at 12.70 s (21.5 percent of the runtime, recipe says near 8 s): put it on owner question 3 as a stated choice. "Before the / Gas Alarm" is honest (the card is the single-case script's own rationale and the 25-minute timer), but t02_hall_alarm shows red racks, so the viewer sees an alarm under a card that says "Before". Hold the card text for the whole of the first 60 f chat shot and keep the cut to the racks after "in there" as the row already does; no table change needed. With the Emergency Shutdown card gone, "Anybody can press one" depends on the station's own label ("EMERGENCY SHUTDOWN - BATTERY HALL 1", seen in `t09_esd_station.mjs` header); make sure the guard-open frame at 0.3 s shows that label legibly for at least 1 s.

## Brand, spoilers, continuity

No SAFETYNET, HaX, ENTROPY, Cyber Aware or Break Escape text on screen (SAFETYNET appears once in the music note as a track-choice reason, not an overlay). Close card uses only "Incident Simulations: Critical Cases", the two case lines and "Play now on Hacktivity.co.uk". Spoiler list intact: ransom group name, wallet and address mosaicked, pump on keypad and entry row, checker rows 1 to 5, no SESSION DETAIL, no attack-path panel, no pressed ESD button. Hook order logic holds: hook inside 5 s ("ransom note" at about 2.5 s), site change at 7.80 s marked by new voice, plate and amber place tag, hydrogen escalates "too normal" after the dilemma. De301f end line is not a spoiler and echoes the hook's monitoring stake.

B 0 / M 2 / m 9
