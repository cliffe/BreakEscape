# ca08 trailer script r4: review R3 (sell/truth, timing, framing)

Script: `docs/video/scripts/ca08_trailer_script_r4.md` (068ac021c), compared with r3 (78747b8b8) and review R2 (72118cc78). Checked against `ca-trailer-rules.md`, `course-trailer.md`, the probe frames (`ca08-probe/hour`, `settle`, `anj_set`), frames pulled from `t05_machine_out.trimmed.mkv` (19.40 to 19.936, framemd5 and pixel diffs) and `t04b_inbox_narrow.trimmed.mkv` (8.5), the trimmed VO files, and the narrator figures CA0 sent from dee70a38c (t1 3.768, n1 2.448, n2 3.240, n3 2.928, n4 1.800, n5 1.296, n6 1.464 s; silencedetect -40 dB on the clips for the word timing below). CA0 rulings not reopened. Script not edited.

Counts: **B 0, M 2, m 7**, plus the r5 figure updates listed at the end (not findings).

## R2 findings

| R2 | Status in r4 |
|---|---|
| M1 settlement framing | Fixed: 16:9 window y 170 to 530 at 3, P1/P2 patches, 1:1 window x 828 to 1368 with P3, frame check reworded. 9:16 left to the t04d dry run (see m6). |
| M2 Anjali bar | Fixed: opaque full-width band from the bar top to y 1060; Skip patch dropped. Caption fit, see m4. |
| M3 Anjali 9:16/1:1 windows | Fixed as proposed (x 1090 to 1630, y 30 to 990; x 480 to 1560). |
| M4 hour insets | Fixed: I1/I2 in the right layouts (620 px wide in 16:9), I3 y 478 to 640, I5 with the time column. The I3 placement I proposed at y 470 hides the reply click: see M2 below. |
| M5 scroll | Fixed in principle (scroll listener, pointer by coordinates, release after hour_c). The take spec sets the new target at the wrong moment: see M1. |
| M6 M17 budget | Fixed: re-timed to 74.61 on the grid; office in 7.116; lesson as an exception. Now moot with n6 measured (figure updates). |
| m1 to m11 | All fixed (t02b obsolete and counts agree; X patches per layout; 1.96 s hold; I7 dropped; I8 placed at x 85, y 10 in 1:1 and the 9:16 lesson placement stated; t04b rectangle and counter patch; A3+A4 merged; n5 cites SC 504; T7 note; card opens in shot; chip ruled). |

## What checks out

- **Grid and sum.** Every cut from topic to close is on beat k = 14, 22, 28, 34, 41, 48, 55, 70, 75, 81, 88, 95, 99 (phase 0.124, beat 0.6549). The shot lengths sum to 74.607 (the table's 74.61); the cumulative edit times drift at most 3 ms from the beat times because each length is rounded to 1 ms, which is below a frame. Build the edit list from the beat times, not by summing the rounded lengths.
- **Clicks on the measured VO.** n2 (cue 22.59): "Hide the replies." 22.59 to 24.05, rule click 23.70 on "replies"; "Swap the bank details." 24.31 to 25.83, reply click 25.01 on "bank". n3 (cue 27.17): "Copy the claims folder." 27.17 to 28.41, copy click 28.28 on "folder"; "She sees nothing." 28.90 to 30.10, under I4 (28.47 to 29.97) with "Nothing odd in my inbox." in it. Good sync. n1 is the exception (m1).
- **t02 take spec arithmetic.** Topic out H + 5.539, hour_a in H + 6.49 (0.95 s clear); hour_a out act-read + 2.619, hour_b in act-read + 2.89 (0.27 s clear); hover marks at shot 0.51 and 1.82 match the 0.8 s hovers; hour_b out act-reply + 1.964, hour_c in act-reply + 2.36 (the 0.4 s gap); landed fits the 6.0 s hold. 1.31 s rule-to-reply is written as 0.5 + 0.8 = 1.30 in the actions: 10 ms, below a frame.
- **Lesson's held frame.** The t05 file's last frame starts at 19.900 and ends 19.936. From 19.40 every frame-to-frame change sits in one box, x 768 to 896, y 256 to 448: Anjali's idle at the top wall, standing in place (strip at 17.40, 18.40, 19.00, 19.50, 19.90). Darren, the player and the colleague at the right are static (diffs elsewhere are 0 to 57 px of noise). Her idle steps every 2 to 4 video frames, so holding the last frame 0.084 s (about 3.5 frames on screen in all) sits inside her own cadence and will not read as a freeze. The hold is fine as written.
- **"60 min" and "55 min" in the 16:9 I1/I2.** Same font as Hana's line (digits 11 px tall in both, the 16 px face), so 32 output px. "60 min" at x 1218 to 1262 is inside I1 (to 1266), 4 px from the edge (6 px pad would be x 1268; cosmetic). I1 16:9 at x 340 is 1240 wide, to x 1580, and ends at y 720; I2 at y 490 ends at 790. Both inside 1920 x 1080 and above the caption footprint. I2's bottom (482) clears the note "Two more things to do." (glyphs from about y 486 in the after-read probe frame).
- **v10 at shot 0.5.** Cue 53.67, ends 56.84, tail 0.92 to the 57.76 cut. The card opens on the cue; no verdict card is in any window (16:9 window ends y 530, cards from y 564; P3 in 1:1; the 9:16 patch runs to the pane's bottom).
- **Window and inset fits.** Landed 16:9 x 480 to 1440, y 281 to 821 at 2: panel 389 to 731 maps to output 216 to 900, the "Real cases" line to about 744 to 776, above a one-line caption; buttons and X patched. triage_list 16:9 x 500 to 1460, y 175 to 715 at 2 clears "0 of 6 sorted" (113) and the counter (133 to 157). triage_card 16:9 at 3 is exactly 1920 x 1080; the placeholder "Select a message to read it." (y 197) sits above P1/P2, so the first 0.5 s reads correctly. Office 16:9/1:1/9:16 hold the bubble (x 522 to 930) at 48 px. Lesson 16:9 holds the bubble and Darren; 1:1 I8 is x 85 to 995, y 10 to 280 and clears Anjali's head (from about y 283). Anjali 9:16 at 1.125 holds her face (x 1215 to 1455); the band is 284 output px there.
- **Truth and sell.** Unchanged from R2 and still true. The muted viewer gets the red card, the n1 to n4 captions with the insets that show each move landing, the end heading, Anjali's three cues, the blue card, the settlement email from Ayaan, Darren's bubble and n6.

## Major

### M1. hour_c's scroll target is set 0.51 s into the shot, not in the gap

**Where:** Takes, t02_first_hour actions: "hold 2.87 s; set the scroll target to the copy-button value (mark `scroll_target`); hover copy 0.8 s, click (`act-copy`; 3.67 s after `act-reply`)". The shot row and "Take rule (scroll)" both say the target changes in the 0.4 s gap before hour_c.

**Problem:** hour_b ends at act-reply + 1.964 and hour_c starts at act-copy − 1.31 = act-reply + 2.36. The spec sets the target at act-reply + 2.87, which is hour_c shot 0.51, the moment the hover starts. The whole panel jumps up 32 px in frame in all three aspects, and the copy button the cursor is heading for moves under it.

**Fix:** "hold 2.1 s; set the scroll target to the copy-button value (mark `scroll_target`); hold 0.77 s; hover copy 0.8 s, click (`act-copy`; 3.67 s after `act-reply`)". 2.1 sits inside the gap (1.964 to 2.36). Take the copy button's box after the target is set, as the take rule already says.

### M2. I3 covers the reply button while the cursor hovers and clicks it (16:9 and 1:1)

**Where:** inset table I3, `at` 16:9 x 420, y 470 and 1:1 x 0, y 470, from 1.31 to the out. (R2 M4 proposed this y.)

**Problem:** I3 is 1080 x 324 output, so it covers output y 470 to 794. Both aspects show the panel at scale 1 with output y equal to source y. At full height and scrollTop 0 the reply button is at about y 656 to 716 (probe `_04_after_rule`, taken at scrollTop 0). The cursor hovers it from shot 1.82 and clicks at 2.62. Both happen under the inset, so the "Swap the bank details" move, the beat's own action, is never seen being made in 16:9 or 1:1. Only its result appears in the inset.

**Fix:** place I3 above the action list, over the title row and Hana's block, which carry nothing in hour_b: 16:9 x 420, y 36 (to 360); 1:1 x 0, y 36. At full height the clock row is y 366 to 406, so 15:02 and then 15:12 stay visible below the inset, and the rule and reply buttons stay in view. 9:16 is unaffected (the inset is above the panel there).

## Minor

- **m1. The read click lands before "Read her mail".** n1 measured: "She's in a meeting." 18.66 to 19.67, pause, "Read her mail." 20.05 to 21.11. The click is at 19.77, in the pause, so the move comes before the instruction. n2 and n3 both click on their phrase. Fix (edit only, no re-take): hour_a in = act-read − 1.965, so the click is at shot 1.965 = 20.43, beat 31, on "her". Hover from shot 1.165; I2 from 2.0 (1.93 s of "Still in the meeting." left). The take already allows it: topic out H + 5.539, new in H + 5.835.
- **m2. I3 shows cut text for its first 1.31 s.** From 1.31 to 2.62 (before the reply row exists), the I3 rectangle y 478 to 640, from x 720, holds the rule log row and then the DONE action row "Read her recent mail" cut at x 720 ("ad her recent mail ... DONE") and the top of the next DONE row. At 32 px that is readable clutter. Fix: two rectangles, I3a 1.31 to 2.62 at y 478 to 548 (the rule log row only), I3b 2.62 to the out at y 478 to 640. Same `at`.
- **m3. 9:16 landed shows "Go again" and "Take Hana's seat".** The shot row says the buttons are patched in all three aspects, but the 9:16 framing row patches only the X. At 0.5625 (scale 1) the buttons sit at output y about 1517 to 1559 and are in frame (never list). Fix: add the button patch (source x 640 to 1280, y 668 to 724) to 9:16 landed.
- **m4. A three-line cue may be taller than the band.** The band is 212 px in 16:9 and 1:1 (y 848 to 1060). The rules give a three-line caption about the lowest 26% of the frame (about 281 px), so A2 and A3 may start above the band's top edge, over her jacket, with the black border below. Fix: in the dry-run still, set the band top to whichever is higher, the bar top or the three-line caption's top less 12 px, and state the value. In 9:16 (284 px) it fits.
- **m5. t06's close timing contradicts itself.** "close the chat before the menu (about 10.2 s after the eaef20ca audio start)": the menu is at in + 10.1 = audio + 10.185, so 10.2 is after it. The shot ends at audio + 9.909, so nothing needs to happen before the menu. Fix: "no input until audio start + 10.5, then close; the shot ends at audio start + 9.91".
- **m6. t04d's provisional window: what holds and what to mark.** On the t04b frame (same 760 px layout) the reader is x 858 to 1307 and the body text about 7.8 px a character. In x 600 to 1140, "We're ready to settle your claim." (about 257 px from x 866) ends near x 1123, so it fits with about 17 px to spare. The From address "<ayaan.warsame@...>" is cut at the window edge, and the start of "Please" (if it follows on line 1) is at the edge, under the patch. The list column is in the window, so the row-2 click shows. Fix: keep the window, but make t04d mark the end of "claim." and the From line box, patch the From row after "Ayaan Warsame" if the cut address looks broken, and confirm the patch "from the end of 'claim.' to the pane's bottom" covers the verdict cards (y 468 to 715 in this layout).
- **m7. Hook 9:16 has no source rectangle (M14).** "1.125 on the portrait and the bar" gives no window, and the bar mask with the burned sentence 1 needs one. Fix: state the rectangle and the mask box, as anjali_inside now does.

## Figure updates for r5 (not findings)

- **VO measured (dee70a38c).** Replace the estimates with t1 3.768, n1 2.448, n2 3.240, n3 2.928, n4 1.800, n5 1.296, n6 1.464 s; tails t1 1.27, n1 1.28, n2 1.14, n3 1.46, n4 2.58, n5 1.78, n6 0.96. Drop the "M3 on paper fails" paragraph and its beat-swap fallbacks, exception 3 (M3 on paper) and exception 8 (n6 tail). Update "Accepted tails under 0.8 s" (n6 now 0.96; the t05 re-take note is no longer needed) and the clearance line (n4 ends 33.56; n5 ends 47.47).
- **t04b re-taken (CA0).** Status "re-take" with its own entry state, actions and marks (list box, rows, counter box), not "valid, with a check". The header, takes summary and owner question then count three new or re-taken takes and two changed. Remove "the t04b row-3 subject" from Confirm in the dry run.
- **Confirmed here.** The lesson hold is static enough (the frames above); "60 min" and "55 min" are 16 px source, 32 output. Remove both from the dry-run list.

## Rubric (CA, trailer-observable, r4 as written)

F1 2 (Niamh's lockout hook; the first click at 19.8 s, 20.4 with m1). F4 2 (Hana's calm lines against the clock; Darren and Anjali in the room). O1 3 (read, hide, swap, copy, each landing in an inset, then the end panel). O2 2 (Anjali gives the why; n1 the "why now"). O4 3 (no blame; "Reporting your own slip"). A1 3 (every claim checks against the SC and the model). A2 3 (the settlement body stops at "claim." in every aspect). P1 3 (the card opens in shot; Darren reports and Anjali answers). **21 of 24.** Fun: the hour reads as a heist against a clock, with the reply click hidden in 16:9 until M2 is fixed. Accuracy: sound. USP: the attacker's seat runs from 14.5 to 36.1 s, in imperatives, and the "only" line closes on it.
