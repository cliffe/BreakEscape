# ca16 trailer script r4: review R3 (delta: timing and silent read)

Reviewed: `docs/video/scripts/ca16_trailer_script_r4.md` (368 lines, rev R2 applied, commit f9ab059edb), delta `d3e3c94ce..f9ab059edb`, branch `video/ca16-ca20-trailers`, 4 Dec 2026. Read-only apart from this file. Line refs are to the script. Rules are from `docs/video/recipes/ca-trailer-rules.md`.

Counts: **B 0, M 1, m 8.**

Every number below was recomputed from the beat grid (`tools/video/edits/music/quiet_reflection_75.json`, period 0.4213 s), the measured clips (`ffprobe`), the cached cast clips (`ffmpeg silencedetect`) and frame grabs of the takes, not copied from the script.

## 1. R2 findings: status

Timing R2 (`_R2_timing.md`):

| R2 id | Status | Check |
|---|---|---|
| M1 v36 word count | Fixed, option B (12 words) | Gate holds: 0.2 + 6.84 + 0.965 tail in 19 beats. Reason for refusing option A is thin: m5 |
| M2 "she" antecedent | Fixed | Chips `CRAIG, TO SOFIA IN HR` (21) and `HE ASKS YOU ABOUT HR` (20); see silent read |
| m1 voice gaps | Fixed | Longest voiceless stretch is v28 end 61.813 to `only` 63.774 = 1.961 s. Other gaps recomputed: 1.208, 1.049, 1.215, 1.066, 0.5 (v34 to v35), 1.185, 1.224, 1.234, 1.265, 0.432. Lines 76, 102 and F5 are right |
| m2 board arrival | Fixed | Replies by 4.0 s in, else retake (line 227) |
| m3 hook pause | Fixed | Silence 1.2175 to 1.6149 s in the clip, measured; caption not split |
| m4 centres and 32 px claim | Fixed | See section 5 |
| m5 `t04b` window | Fixed | 3.40 to 6.77, clean: section 6 |
| m6 first half | Fixed | 3.370 to 39.602 = 36.232 s, line 64 right |
| m7 v36 caption count | Fixed | 18, 20, 15 |
| m8 chips | Partly fixed, reasons stated | `YOU'RE ROSS, THE LEAVER` and `INTO THE CONFIDENTIAL BIN` added; `seat: "full"` on room shots accepted. Reasons hold |

Sell R2 (`_R2_sell.md`): M1 (outsider named in chip and v34), M2 (hook and cooler chips), M3 (`YOU WERE ONE OF THE EIGHT`, erb:852, T4 paragraph rewritten) are in the text. m1 to m9 are in the text; spot-checked erb:718, 829, 852, 958, 1053 and `reply-board-minigame.js:145` against the files: all match. The stale words ("two leavers", `NOW TAKE THEIR SEAT`, "walk out with him") survive only inside the historical R1 table (line 368 and the dispositions).

## 2. Arithmetic (all pass)

- Beats 8, 15, 21, 11, 12, 27, 9, 8, 19, 19, 16, 11 = **176**; 176 x 0.4213 = **74.1488, so 74.149 s**; 0.851 s under 75 (line 64 says 0.85).
- Shot starts, recomputed: hook 0.000, open 3.370, topic 9.690, desk_seat 18.537, desk_led 23.172, their_seat 28.227, offer 39.602, report 43.394, copier 46.764, cooler 54.769, close 1 62.774, close 2 69.514. All 12 rows of the table match to the millisecond and chain with no gap.
- Music: window end 52.667 + 74.149 = **126.816 s**, inside 168.56 s; fade (2.5 s) starts **71.649 s**. Both match line 43. Track start 52.667 is bar 31.00.
- Splits: first half 36.232, second half 23.172, close 11.375; sum 74.149. World 24.856 s (33.5%), cooler 8.005 s (10.8%), kiosk 23.593 s (31.8%), cards 17.695 s (23.9%); world plus cooler 32.861 s = 44.3%. Lines 20 and 64 agree.

## 3. VO gates (rate read = words x 0.57; stops read = words x 0.495 + 0.3 per internal stop; the longer governs)

| id | Words | Longer read | Start | End | Next | Tail | Gate |
|---|---|---|---|---|---|---|---|
| v32 | 6 | 3.42 | 18.737 | 22.157 | 23.172 cut | 1.014 | pass (>= 0.8) |
| v33 | 7 | 3.99 | 23.372 | 27.361 | 28.227 cut | 0.866 | pass |
| v34 | 10 | 5.70 | 28.427 | 34.127 | 34.627 (v35) | 0.500 gap | pass (>= 0.3, a line, not a cut) |
| v35 | 7 | 3.99 | 34.627 | 38.617 | 39.602 cut | 0.985 | pass |
| v36 | 12 | 6.84 | 46.964 | 53.804 | 54.769 cut | 0.965 | pass; max clip 7.505, slack 0.665 |

v34 and v35 together: 0.2 + 5.70 + 0.5 + 3.99 + 0.8 = 11.19 s = 26.56 beats, so 27 is the minimum. The reserve v34 (8 words, 4.56 s) also fits its window. The 13-word "left on" v36 would end 54.374, a 0.395 s tail: R2's finding is right and the 12-word wording does clear it. Voiced lines recomputed on measured clips: v1 5.112 (tail 1.008), v20 4.416 (0.550 to v21), v21 2.832 (0.849), v3 2.568 (1.024), v26 2.136 (1.034), v28 3.744 (0.961), `only` 4.752 (0.989), `cta` 3.048 (1.386). v3 (9 beats) and v26 (8 beats) are the fewest beats that give 0.2 + clip + 0.8. Every shot is at its minimum beats for its line; nothing can give a beat back without a line change (this matters for section 4).

Words per second (M3, 3.0 limit): the estimates run at 1.75 words a second, well inside.

Cast overlaps (measured, `tts_cache/ca16_insider_risk/`):

- Hook `4473d0ff...`: 3.168 s, speech ends 2.894 s. Placed 0.1 s in, ends 3.268; v1 starts 3.570: gap **0.302 s**, 2 ms over the 0.3 s floor. The placement must stay exactly 0.1 s.
- Cooler `aa13cbbb...`: 2.568 s, speech ends 2.165 s. Placed 55.069, ends 57.637; v28 starts 58.069: gap **0.432 s** (0.835 s on speech).
- No narrator over a cast line anywhere (M9). v36 ends 53.804, the cooler clip starts 55.069 (1.265 s).

## 4. The lost 67.415 s music hit

The analysis hit at track 120.082 s (strength 0.56) is video 67.415 s, which is 160.0 beats (160 x 0.4213 = 67.408 s). The stage-2 cut is at beat 165 (69.514 s), so the hit now falls 2.099 s before it, 3.641 s into the `only` line (63.774 to 68.526). Confirmed: the script is right that the alignment is gone. For the record, no cut lands on a hit now; the nearest are the 40.039 s hit (0.437 s after the offer cut, 0.237 s after v3 starts) and the final 74.149 s hit (0.62), which falls exactly at the music window end, under the fade.

To win it back the stage-2 cut must move to beat 160, which means removing **5 beats** before the close, with close 1 staying at 16 beats (`only` needs 1.0 + 4.752 + 0.8 = 6.552 s = 15.55 beats). Every shot already sits at its minimum (section 3), so no beat can come out without swapping a line to its reserve. The options, each total 171 beats = 72.042 s, window end 124.709 s, fade from 69.542 s, close 1 from 60.667, `only` 61.667 to 66.419 (tail 0.989), stage-2 cut **67.408** (hit 7 ms later), `cta` tail 1.386:

| Option | Change | Beats saved | New gate numbers | What it costs |
|---|---|---|---|---|
| A | Both reserves in `their_seat`: v34 "You're the outsider now. One offer, eight staff." and v35 "Any reply is a foothold." | `their_seat` 27 to 22 (-5) | 0.2 + 4.56 + 0.5 + 2.85 + 0.8 = 8.91 s = 21.15 beats, so 22 (9.269 s); v35 tail 1.159. Later starts: offer 37.496, report 41.287, copier 44.658, cooler 52.663, close 60.667 | Loses v35's reason for a reply (erb:829 "on your list", rubric O2 3 to 2) and "Send" in v34, so the click no longer lands near a spoken word. Cheapest in beats, dearest in content |
| B | v34 reserve (24 beats, -3; 0.2 + 4.56 + 0.5 + 3.99 + 0.8 = 10.05 s = 23.86 beats) and v36 reserve "Left on a copier, it's for anyone who walks past." (16 beats, -3; 0.2 + 5.70 + 0.8 = 6.70 s, tail 0.841), then +1 beat to `cooler` (20) so the pick gets room | -6 +1 = -5 | their_seat 38.338 start of offer, copier 45.500 to 52.241, cooler 52.241 to 60.667 (8.426 s) | Keeps v35's "on your list" reason and the outsider naming; gives back the episode's "left" in v36 (see m5). The copier take must drop the list by about 4.5 s in (it was 6.5 s), so the chips move to 0 to 3.5 s and then `INTO THE CONFIDENTIAL BIN`. The v36 caption becomes 26 and 22 characters, two lines |
| C | Add reserve v32 (-1, 10 beats, tail 1.163) and v33 (-1, 11 beats, tail 1.014) to a v36 reserve (-3) | -5 | | Shortens `desk_led` to 4.634 s for a 35-word card (M1 below). Not recommended |

My read: the hit is mid-strength (0.56 of a 0.4 to 0.7 band) and it already falls inside `only`, three-quarters of the way through the clip. Option B is the only one that costs nothing the sell reviews asked for, and it needs two reserve lines used on purpose before the voicing rather than after a failed read. If the owner does not care about the hit, leave it. If the owner does, take B. Do not apply either until the lines are voiced.

## 5. Findings

### M1. `desk_led`: a 35-word card, shown whole, in 5.056 s with a caption over it; reading time and caption footprint are not budgeted (lines 55, 208, 226, 240)

R2 sell m4 asked for the card to be shown whole (erb:1120, 35 words by count). The R2 apply did that, but the shot is 12 beats = 5.056 s, v33 and its caption run 0.2 to 4.2 s, and the card needs to be fully on screen and fully readable to count as "whole". That is about 7 words a second if the card's reveal is at 0.0 s and the viewer reads all of it; a viewer reads about 3 to 4. M17 says holds that carry text keep their reading time; M18 says must-read panel content sits above the caption footprint (about the lowest 26% of the frame with a two-line caption, a little less); the framing row (line 208) states neither. A whole 35-word card at zoom 2 fills most of the window, so the lowest lines of the paragraph, the competitor clause that carries the stake, are the ones the caption covers.

Fix, in order:
1. State the role of the card in the script: it is texture; the story is carried by the label "Ross's USB stick", the chip `A WEEK LATER`, the caption "The client notes walk out with Ross." and the card's first sentence "The stick went home in Ross's box." Require those four readable from 0.4 s, and say the remaining sentence is not meant to be read in full.
2. Give the shot `voPos: top` for the caption (M18 allows it) or require a still per aspect showing the card text above the footprint, and add the check to Notes (line 240).
3. Do not shorten the shot for any option in section 4 (option C).

This is the only change in the delta that creates a rule problem, hence M. It fails nothing in the numbers (the shot is at its voice minimum); it fails the reading-time rule the script itself invokes (line 113: "the montage card's reading time").

### m1. Line 43: "71.618 s falls inside the fade" is wrong by 31 ms

The hit is at video 71.618 s (track 124.285, strength 0.67); the fade starts at 71.649 s. It falls 0.031 s before the fade and 1.9 s into `cta` (69.715 to 72.763), not inside the fade. Fix: "71.618 s falls under `cta`, 31 ms before the fade". The other claim on that line, that the 67.415 s hit falls inside `only`, is right.

### m2. v34 stops are 1, not 2 (line 89, and the line-98 gate sentence)

"Now you're the outsider. Send one offer to eight staff." has one internal stop (the full stop after "outsider"). The table counts 2, so the stops read shows 5.55; it should be 5.25 (10 x 0.495 + 0.3). The longer read, 5.70 s, still governs, so no gate changes. Fix the cell. (The reserve "You're the outsider now. One offer, eight staff." does have 2 stops: the full stop and the comma; its 4.56 s is right.)

### m3. Chip and caption say the same thing at the same time in three shots

- `their_seat`: chip `NOW YOU'RE THE OUTSIDER` against caption "Now you're the outsider." for the first 2.5 s.
- `copier`: chip `CLIENT LIST ON THE COPIER` against caption "A client list on a copier..." for 0 to 5.0 s.
- `report`: chip `NOW REPORT IT` against caption "Now you report that offer." (carried over from R1, only noting it).

A muted viewer reads each twice, which wastes the chip's job. Fix for `their_seat`, which is the one that matters: make the chip carry what the caption does not. `THE OUTSIDER, NOT ROSS` (22) names the seat and answers m4 at the same time; or keep the chip and accept the doubling, because the owner chose "Now you're the outsider". For the copier, the second chip `INTO THE CONFIDENTIAL BIN` already does new work from 5.0 s; start it earlier (from 3.0 s) so the doubling is shorter, once the copier take shows when the lift happens.

### m4. Silent read: "the outsider" straight after "he starts at a competitor" can be read as Ross

The cut now says (muted) "The client notes walk out with Ross." over a card ending "on Monday he starts at a competitor", then, in a red frame under an ATTACKER tab, "Now you're the outsider. Send one offer to eight staff." A leaver at a competitor is an outsider. R2 sell M1 was about exactly this and the fix (naming the seat) moves it from likely to possible, not to impossible. The red frame, the ATTACKER tab, "Your offer" and the board all point to the learner, so the risk is low, and the owner picked the word. Fix (cheap, optional): chip `THE OUTSIDER, NOT ROSS` (m3), or state in the script that the reading is accepted for the owner's wording and that the ATTACKER tab carries it.

### m5. Option A for v36 was not refused on stated grounds, and it still fits (lines 98, 286, 315)

R2 timing M1 preferred option A (copier 20 beats). The script took option B (drop "left") and the stated reason is only that the 13-word version fails M17 at 19 beats, which says why 19 beats is wrong, not why 20 is. With v34 at 27 beats, A gives **177 beats = 74.570 s**, still 0.43 s under 75, window end 127.237 s, fade from 72.070 s, v36 tail 0.816 s, cooler 55.190 to 63.195, close 1 63.195, `only` 64.195, stage-2 cut 69.936, `cta` tail 1.386. It also keeps the episode's own "left" (erb:1053), without which "A client list on a copier is for anyone who walks past" reads as a general rule and not as the unattended list the shot shows (a T11 nit, over the safe action, so fairly harmless). Fix: either state the reason A was refused (for example "keeps the total under 75 s with margin for the voicing") or take A. Option B in section 4 also restores "left" through the reserve, so the choice can wait for the voicing.

### m6. `their_seat`: the click lands after "Send", and the note says v34 sits on the send stage (lines 227, 239)

On the estimate, "Send" is spoken at about 2.8 to 3.35 s in (0.2 lead, "Now you're the outsider." 4 words, 0.3 s stop), and the click is at 3.4 s. So the board appears at the start of "one offer to eight staff", and the last 2.5 s of v34 (to about 5.9 s) play over the board, not over the send stage; Notes line 239 says the opposite. The result is better than the note (the board with eight rows under "eight staff"), so only the notes are wrong. Fix: "v34 runs over the send stage to 'Send' and over the board for 'one offer to eight staff'", and aim the click for about 3.0 s so it lands on the word. The 4.0 s reply deadline and v35 at 6.4 s are unaffected.

### m7. Cooler: the lesson plays over the hover, the click lands 0.056 s after it ends (lines 60, 229)

v28 runs 3.3 to 7.044 s into the shot; the pointer rests on the tempting reply from about 3.6 to 4.5 s, glides to the safe reply by 4.9 s, and clicks at 7.1 s. The pick is not under the lesson. Moving the click earlier is not free: Craig's answer must start at least 0.9 s after the click and must not run under v28, which is why the click sits at 7.1 s. Accept it, but say so in the script: the muted viewer reads the lesson caption (3.3 to 7.0 s) and then sees the pick; the sound-on viewer hears the lesson as the pointer moves. It still reads as lesson, then pick.

### m8. M18 stills are not planned for the three-line v34 caption and the whole-card shot (lines 149, 209, 241)

The three-line v34 caption (24, 14, 15) sits over the send stage at 0.2 to 5.9 s; the framing table asks for "offer and button" at zoom 2 (16:9, 1:1) and 1.125 (9:16), and for the board "heading, counter and pips, rows Number 1 to 6", but states no output sizes and no check that the button and the rows clear the lowest 26%. Fix: add to the takes list "still per aspect of `their_seat` at 2.0 s and 8.0 s and of `desk_led`, source rectangle and caption footprint checked (M14, M18)", as the offer and report shots already have from r3.

## 6. Captions, chips, framing, take windows

**Characters per line** (counted): chips `CRAIG, TO SOFIA IN HR` 21, `NOW YOU'RE THE OUTSIDER` 23, `YOU WERE ONE OF THE EIGHT` 25, `YOU'RE ROSS, THE LEAVER` 23, `INTO THE CONFIDENTIAL BIN` 25, `HE ASKS YOU ABOUT HR` 20, `HIS BOX, OR THE HANDOVER?` 25, `CLIENT LIST ON THE COPIER` 25, `A WEEK LATER` 12, `NOW REPORT IT` 13, `QUAYHOLT INSURANCE` 18. Captions: v34 24, 14, 15; v35 20, 13; v33 21, 14; v32 14, 16; v36 18, 20, 15; v1 23, 27, 13; hook 24, 8; cooler 25, 19; v28 26, 24; `only` 27, 23, 19; `cta` 25; v21 17, 21. Reserves: 24 and 23 (v34), 26 and 22 (v36), the rest shorter. **All at most 28.** (The longest is 27, v1 and `only`.)

**Framing** against `visibleRect` (`timeline.js:83`): s = max(w/1920, h/1080) x zoom. 16:9 and 1:1 zoom 1, 2, 3 give scale 1, 2, 3; 9:16 s0 = 1.7778, so 0.5625, 1.125, 1.6875 give 1, 2, 3. Every zoom in lines 203 to 211 is on those lists; no push-ins. Source windows: 16:9 zoom 2 = 960 x 540; 9:16 at 1.125 = 540 x 960, at 0.5625 = 1080 wide with letterbox; 1:1 zoom 2 = 540 x 540. Stated centres, with the clamp the code applies:

- Cooler 16:9 and 1:1 cx 0.5, cy 0.75 (y 540 to 1080, the clamp's own limit); 9:16 cy 0.555556 (y 600; window y 120 to 1080, x 690 to 1230, the clamp's limit). Inside 1920 x 1080 and unclamped.
- Offer `t03` 16:9 x 480 to 1440, y 270 to 810; `t03b` 9:16 box x 728 to 1192 inside 690 to 1230; 1:1 cy 0.583333 (y 630): y 360 to 900.
- Report `t04b` 1:1 cx 0.5, cy 0.5: x 690 to 1230, y 270 to 810, a 540 x 540 window on a panel measured in the take at about x 684 to 1236, y 294 to 774 (so it loses about 6 px of border each side, not 10; content fits). 9:16 at 0.5625: scale 1, panel text about 16 px, as the script states.
- Topic 1:1 zoom 1: vw 1080 of 1920, cx 0.5, cy irrelevant (vh = 1). Fine.

The new 1:1 centres are all whole source pixels and inside the frame. The shots whose centres are "set from the take" (hook, desk, desk_led, their_seat, copier) cannot be checked until the takes exist; the script says to record them (line 201, 240).

**`t04b` window 3.40 to 6.77** (frame grabs from `~/video-takes-local/ca16/takes/t04b_concern_form_narrow.trimmed.mkv`, 30 fps): 3.40, 3.50, 6.74, 6.77, 6.80, 6.84 all show the white "Raise a concern" launch panel with "Open the form"; the intro panel ("Write it as facts...") first appears at 6.87 s. The last frame in the window (6.77 s minus one frame) is clean with 0.10 s spare, and the first is clean. The wide take `t04` 3.50 to 6.87: 3.50, 6.84, 6.87, 6.90 and 7.0 all launch panel; clean. `t03` and `t03b` windows were checked in R2 and are unchanged.

## 7. Silent read (captions, chips, tabs only)

1. Hook: chip `CRAIG, TO SOFIA IN HR`; caption "Ross and Samira, both in with HR."
2. Open card: Insider risk / Quayholt Insurance; "Hacktivity Cyber Aware: Security awareness training you can play."
3. Topic: lower third "Insider risk"; "Insider risk: harm from people who already have access." then "Mostly accidents. Sometimes on purpose."
4. Desk, no frame: `YOU'RE ROSS, THE LEAVER` then `HIS BOX, OR THE HANDOVER?`; "Your last day. Clear your desk."
5. `A WEEK LATER`: "The client notes walk out with Ross." over the card.
6. Red frame, ATTACKER tab, `NOW YOU'RE THE OUTSIDER`: "Now you're the outsider. Send one offer to eight staff." then "Any reply keeps them on your list."
7. Blue frame, DEFENDER tab, `YOU WERE ONE OF THE EIGHT`: "Someone offers you money for access."
8. DEFENDER, `NOW REPORT IT`: "Now you report that offer."
9. `CLIENT LIST ON THE COPIER`, then `INTO THE CONFIDENTIAL BIN`: "A client list on a copier is for anyone who walks past."
10. `HE ASKS YOU ABOUT HR`: "She'd know, wouldn't she? What do you reckon?" then "Facts to the right person, not a verdict on anyone."
11. Close: "The only security awareness training where you play the attacker first." / "Play the attack" / "Learn to stop it" / "Learn on Hacktivity.co.uk".

Does it read as leaver, outsider, defender? **Yes, better than at R2.** The hook now names who is speaking to whom, "HR" in the hook chip and the cooler chip closes the loop, "She'd know" points back at Sofia, and the leaver is named Ross in the first desk chip, so the "Ross" in the hook line and the person you play are the same man. The attacker half is named in four channels (tab, frame, chip, caption). The return to the defender is carried by `YOU WERE ONE OF THE EIGHT`, which is the strongest link in the cut: after "eight staff" the viewer reads "you were one of the eight", and the red frame turns blue on the same offer. The remaining weak points are m3 (chips that repeat their captions), m4 (the word "outsider" next to a leaver at a competitor) and M1 (the card is more text than a muted viewer can read, though its story is also in the caption and the chip). The copier and cooler have no seat frame after two DEFENDER shots; that is accepted at line 195 and still reads as the room, not a third seat.

## 8. Anything new the fixes broke

- Line 43: the fade claim (m1) and, again, the fact that the music note says "Record in the edit which cuts do land on a hit": none does now. Record that.
- Line 89 and line 98: v34 stops (m2).
- Line 239: the v34 note (m6).
- `desk_led` (M1), made worse by the R2 "show it whole" change.
- No gate fails; no overlap; no caption or chip over 28; no scale or rectangle error; the total is inside 70 to 75 s. The v34 five-beat cost is real but accounted: the first half is 36.2 s, the total 74.149 s, 0.85 s under the ceiling, so any future line that needs one more beat has 2 beats (0.85 s) of room and no more.

## 9. Order of fixes

1. M1 (desk_led card role, caption position, still check).
2. m1, m2, m6 (text only).
3. m3 and m4 together (one chip, `THE OUTSIDER, NOT ROSS`, or accept and say so).
4. m5 (state the reason or take option A).
5. m7, m8 (notes).
6. Decide the hit (section 4) after voicing; option B if wanted. Re-run the gates on the trimmed clips after v32 to v36 are voiced.
