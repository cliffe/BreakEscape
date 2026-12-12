# ca08 trailer script r3: review R2 (sell/truth and timing)

Script: `docs/video/scripts/ca08_trailer_script_r3.md` (78747b8b8), compared with r2 (e9ced648f) and the R1 reviews (28a744578 sell, 9957b7beb timing). Checked against `ca-trailer-rules.md`, `course-trailer.md`, `scenarios/ca08_after_the_click/scenario.json.erb` (SC), the eaef20ca sidecar, the probe handover and its frames (`ca08-probe/hour`, `anj_set`, `settle`, `t05`), and frames pulled from the recorded takes `t05_machine_out.trimmed.mkv` (17.45, 9.50) and `t04b_inbox_narrow.trimmed.mkv` (3.0). CA0 rulings were not reopened. Script not edited.

Counts: **B 0, M 6, m 11.**

## What checks out

- **Sums.** The fifteen shots add to 74.61 s; every edit time in the shot table, clearance note and cue table follows from the shot lengths. Hook 2.80 s.
- **Beat table.** Every beat time checks against phase 0.124 s and beat 0.6549 s (k = 4 to 114). Music start 41.31 puts the 106.27 lift at 64.96 (beat 99, the close start), the 101.031 drop at 59.72 and the 64.356 lift at 23.05, 0.05 s after the rule click (23.00). Window 41.31 to 115.92 fits the file.
- **Clicks against the words.** n2 "Hide the replies" lands on the rule click (23.00) and "Swap the bank details" ends on the reply click (24.80). n3's "Copy the claims folder" ends on the copy click (28.20), and "She sees nothing" plays over "Nothing odd in my inbox.". The t02 spec's holds fit each shot: hour_a ends 1.2 s before the rule hover, hour_b ends 1.0 s before the copy hover, and topic and hour_a share no footage (0.5 s apart).
- **Cast clearances.** Niamh out 0.20 s after her word, v1 0.40 s clear. Anjali speech 37.50 to 46.68, n5 at 47.26 (0.58 s). Darren's out 11.70 is 0.22 s after his word (take silencedetect 11.483) and before the A10 bubble; the probe's 11.84 came from applying the clip's offset to the speech onset, and the script's reading is the right one. The lesson's in point (17.40) is after both bubbles' audio and after Darren's bubble has gone. The recorded take matches the script's bubble boxes (office bubble x 523 to 928, y 243 to 366; lesson bubble x 795 to 1238, y 140 to 265; Darren seated x 425 to 500, y 565 to 735).
- **Anjali cue table.** The sidecar text matches the four cues word for word. Each boundary is the midpoint of a measured pause (shot 1.75, 5.34, 8.30) and the syllable rates per cue (4.1 to 5.3 a second) make the inferred words at each pause plausible. All caption lines are 28 characters or fewer (counted).
- **Truth.** t1, v2, n1 to n4, v8, v10 and n6 rest on the cited SC lines. `ranLength`, `realCases`, `rangAt` and "Tell IT now" (SC 593 to 616) are as quoted. The end panel's heading measures x 658 to 1136, so it fits I6's 540 px.
- **S2/S4/S5/W3.** The first half is imperatives from the stranger's seat, with no trade words. One "only" line, late, cued at +1.0 after its text is up. Two chips, both sourced. CTA exact.
- **Sell.** The hour is the episode's own image (T9): a clock, Hana's calm lines and three moves. n4 lands on the end panel, Anjali says why a trusted account is worth having, and the blue card turns the trick on a second colleague. A muted viewer gets the thread from the red card, the n1 to n4 captions, the end heading and the Anjali cues, then the settlement email "from" Ayaan, Darren's bubble and n6.

## Major

### M1. triage_card: the stated bottom edge leaves the second sentence on screen, and the 16:9 window is not a 16:9 shape

**Where:** shot table triage_card; framing row triage_card; never list ("the settlement body past its first sentence").

**Problem:** in the probe frame (`settle/probe_settlement_02_card.png`) the first body line, y 378 to 398, reads "We're ready to settle your claim. Please make the payment to the account". The script places "Please make the payment..." on the next line (y 404). With the bottom edge at y 410, the start of sentence 2 stays legible at scale 3 in 16:9 and on t04d in 9:16, which breaks the CA0 framing ruling. The 16:9 window x 790 to 1430, y 170 to 410 is 640 x 240, and scale 3 needs 640 x 360. A 360 px window ending at y 410 starts at y 50 and takes in the team counter (y 133 to 157), while one starting at y 170 runs to y 530 and takes in the whole body. The shot row also says the attachment chip is out of frame, but the chip (y 287 to 338) sits between Time (y 269) and "Hello," (y 362), inside any frame that holds both. The 1:1 row gives no x range.

**Fix:** 16:9 at 3: window x 790 to 1430, y 170 to 530, with flat patches in the reader-pane colour over x 1072 to 1400, y 376 to 400 (the rest of line 1 after "claim.") and x 830 to 1400, y 400 to 545 (body lines 2 to 4 and the sign-off). The pane is one flat colour, so the patches will not show. 1:1 at 2: window x 828 to 1368, y 165 to 705, with the same two patches plus the verdict row to y 705. 9:16 (t04d): measure t04d's own wrap in the dry run and patch from the end of "claim." onwards, with the window rectangle stated (M14). Change the frame check to: "nothing after 'claim.' readable in any aspect, including the rest of its own line". For the chip, see m11.

### M2. The Anjali bar mask cuts a flat block through her figure

**Where:** "Bar mask rectangle"; framing row anjali_inside; exception 7.

**Problem:** the chat bar is translucent and Anjali's portrait runs down behind it (x about 1130 to 1560 at bar height, `anj_set/probe_anjali_02_eaef_playing.png`). With three lines of text the bar's top edge is at about y 848, not 870. Line 1 of her text runs to x 1300, so any mask that hides the words crosses her jacket and trousers from about x 1150. A rectangle filled with one colour "sampled beside it" will show as a dark slab over her body and leave the bar's top strip (848 to 870) as a band of a different shade. M12 says retakes keep the game's subtitles, so hiding the text in the take is not an option.

**Fix:** mask the whole bar as a band: full frame width, from the bar's measured top edge (about y 846) to y 1060 (the frame's black border), opaque, filled with the bar's own darkest colour. That reads as a caption band, it is where the four burned cues sit, and it also removes the Skip button, so the 1:1 Skip patch can go (that patch, y 950 to 1000, also missed the button's lower half, y 977 to 1037). Measure the bar top on the t06 frame at in + 0.1 and state it.

### M3. The 9:16 Anjali window leaves her face out

**Where:** framing row anjali_inside, 9:16 "1.125, window x 700 to 1240".

**Problem:** her head and face sit at about x 1215 to 1455 in the take frame, and Skip at x 1383 to 1557. The window x 700 to 1240 holds the kiosk screen, her braid and her left sleeve, with no face. The 1:1 window x 420 to 1500 also trims her right arm (to about x 1530).

**Fix:** 9:16 at 1.125: window x 1090 to 1630, y 30 to 990 (head from about y 40, the band from M2 at the bottom with the cues inside it; Skip is under the band). 1:1 at 1: window x 480 to 1560. State both as source rectangles (M14).

### M4. The hour inset rectangles mix layouts and miss what they claim to carry

**Where:** "Positions at scrollTop 0" and the inset table, I1 to I5.

**Problem:** the positions given are for the full-height panel (top at y 150). The topic shot is in the starting layout and hour_a in the after-read layout, which sit about 64 px and 32 px lower (probe frames `_02_hour_up`, `_03_after_read`).
- I1 (topic), y 300 to 410: in the starting layout Hana's line box is y 367 to 403 and the clock row y 428 to 467, so I1 shows her status, the attention row and her line, but not the clock. "60 min" sits at x 1218 to 1262, outside every inset that starts at x 646, so it can't be in I1 in any layout.
- I2 (hour_a), y 300 to 470: in the after-read layout the log label "Read her recent mail" is at y 459 to 473, so the bottom of it is cut.
- I3 (hour_b), y 418 to 640: this takes in the read row, whose note "Two more things to do." (y about 452 to 468 at full height) is magnified to 32 px, though the script framed it out of hour_a on purpose. Placed at output y 350 in 16:9 and 1:1, I3 also covers the clock row (y 366 to 406), so the "15:12" in the shot row is not visible in those aspects.
- I5 (hour_c B), x 720 to 1260: the log's time column is x 656 to 695, so "15:20" and "15:32", which the inset claims to carry, are cut off.

**Fix:** use the element boxes that the `scroll_set` marks record and pad them by 6 px. Until the dry run gives those boxes, use these probe-frame values:
- I1 (starting layout): x 646 to 1186, y 362 to 472. It carries Hana's line (32 px) and the clock "14:52" (64 px). Take "60 min" out of Carries.
- I2 (after-read layout): x 646 to 1186, y 332 to 482 (300 output px). It carries the line, the clock 14:57 and the read label, and stops above the note (about y 485; confirm). 16:9 and 1:1 at y 490.
- I3 (full height): x 720 to 1260, y 478 to 640 (324 output). Rule and reply rows only. 16:9 and 1:1 at y 470, so the clock stays visible above.
- I5 (full height, scrollTop 0): x 646 to 1186, y 634 to 746 (224 output). Both rows with their times. 16:9 at y 420 is unchanged.
- I4 stands.
Every 16:9 and 1:1 inset still ends above y 799.

### M5. t02's scroll handling shows a one-frame jump, and at scrollTop 0 the copy button is almost hidden

**Where:** "Take rule"; t02_first_hour actions.

**Problem:** (a) the spec waits one frame after each click before setting scrollTop to 0. The game's focus scroll happens inside the click handler, so the frame after the reply click (scrollTop 30) and the copy click (86) is painted scrolled. Both clicks fall inside shots (hour_b 3.0, hour_c 1.4), and the inset crops show the wrong rows for that frame. (b) At scrollTop 0 after the reply, the copy button is at about y 915 to 958, while the scrolling area ends at about y 926 (in `_05_after_reply`, at scrollTop 30, it is at 885 to 928). The hover and click in hour_c (shot 0.6 to 1.4) aim at a button that is mostly clipped. The phone and reset buttons are fully below the clip. A Playwright `click(selector)` also scrolls the element into view on its own.

**Fix:**
1. From `hour-up` on, keep the scroll position in place with a `scroll` listener on `.epr-tc-root` that sets `scrollTop` to the target value. Scroll events run before paint, so no frame shows the jump. Mark every captured frame whose scrollTop differs from the target (there should be none).
2. Set the target to 0 for topic to hour_b. For hour_c, set it, in the 0.4 s gap after hour_b's out point, to the smallest value that shows the copy button whole (about 32; take it from the button box), and shift I4 and I5 up by that amount. The heading row is then partly hidden, as in the game's own after-reply frame.
3. Hover and click by pointer coordinates from the marked boxes (`page.mouse`), never `click(selector)`.
4. Off-shot (phone, reset), release the hold so the game's own scroll can bring the buttons into view, and re-check the end panel, which does not scroll.

### M6. M17 is not applied to the clips that are already measured, and the projection runs over 75 s

**Where:** "Accepted tails under 0.8 s"; the total; the lesson shot.

**Problem:** v1, v2, v8, v10, `only` and `cta` are measured now, and M17 re-times a shot as soon as its clip is measured. At 0.2 s lead plus the clip plus a 0.8 s tail, rounded up to whole beats: open 10 beats (6.55, +0.85), red_card 6 (3.93, +0.93), triage_list 6 (3.93, +0.93), triage_card 7 (4.58, +0.28). That is +2.99 s against 0.39 s of spare. With the new lines at their real estimates (topic 8 beats, hour_a 6, hour_b 7, hour_c 8, landed 7, blue_card 5), office 5.10, lesson 2.50 and close 9.65, the projected cut is about **75.6 s**. The lesson cannot grow, because the take file ends at 19.936 s, so n6's tail stays at 0.5 s or less whatever M17 says.

**Fix:** add an M17 projection table now, with measured clips where they exist and estimates for the rest, and pick the savings:
- office in at take 7.12 instead of 6.60, so the shot is 7 beats to the 11.70 out (4.58, −0.52). Darren's bubble appears at shot 0.17 and his voice at shot 0.88.
- hour_c at 7 beats (4.58, −0.66), with I4 from 1.5 to 3.0 and I5 from 3.0 to the out.
- landed at 7 beats (4.58).
That gives about 74.5 s, all inside the grid. Record the lesson as an M17 exception (the take ends at 19.936, n6 tail at most 0.5 s), or plan a t05 re-take with a 2 s longer hold. State which reserve swap or beat cut applies if t1 comes in at its worst read (4.9 s, +1.3 s).

## Minor

- **m1. t02b does nothing.** `.minigame-game-container` already measures 720 px wide (probe), so capping it at 720 changes nothing. Every inset is a crop of t02, and the 9:16 and 1:1 rows name no other take. Mark t02b as obsolete. The counts don't agree: the header says "four new takes, one changed" and the owner question says "four new plus two changed", but the list is t02 and t06 new, with t04c and t04d changed. Fix both.
- **m2. Close X patches.** The 1:1 patch (y 195 to 260) covers the X in the starting and after-read layouts, but not at full height (about y 166 to 191) in hour_b and hour_c. It also misses the end panel's X (x 1246 to 1272, y 352 to 377), which is inside the landed window in all three aspects. The shot row says the X is cropped "in every aspect", and the 16:9 landed note says it is "above the window (y 243)"; both are wrong. 9:16 has no rule for the X at all. Fix: add the X box to the `scroll_set` marks and patch from it per shot in 1:1 and 9:16. Patch landed in all three aspects, or drop the "cropped in every aspect" claim.
- **m3. hour_b clock hold.** "clock 15:12 held 0.8 s" should read 2.0 s (the reply click is at 3.0 and the out at 5.0).
- **m4. I7 duplicates the bubble.** At 1.125 the 9:16 office window is already output scale 2, so the bubble is 48 px in place. I7 shows a second copy of it at the same size, 136 px higher. Drop I7.
- **m5. The 1:1 lesson inset hides Darren.** I8 at y 480 to 750 covers Darren seated (output x 185 to 260, y 565 to 735) from 0 to 1.65 s. Place it at x 85, y 10, over the bubble's own spot. The 9:16 lesson row doesn't say where the 0.5625 room window sits vertically; state it.
- **m6. 9:16 triage rectangles (M14).** triage_list on t04b: a 540 x 960 window must start by y 120 to stay inside the frame, and the team counter sits at y 119 to 143. Use x 600 to 1140, y 120 to 1080 and patch y 112 to 148. triage_card on t04d: state the rectangle along with the M1 patches.
- **m7. Cue A4 is fast.** A4 is 22 characters in 1.2 s (18.3 a second), faster than A2, which the script calls the longest. Optional: merge A3 and A4 into one three-line cue from 5.34 to 9.50 ("and the quiet between" / "the click and the report" / "is when they spend it.", 68 characters, 16.3 a second).
- **m8. n5's citation.** Cite SC line 504 (`flipPlay.landed`: "The same page had caught Ayaan Warsame too, and he told no one."), the episode's own words, rather than PLAN line 37.
- **m9. T7.** Darren's line is a statement, not a question. Add a T7 note to the exceptions: his bubble's "If someone's in my" sets it up, and Anjali's "We can shut that account down" bubble with n6 answers it.
- **m10. No defender action on screen.** The defend half holds the list and then cuts to the card already open. Start triage_card at card-open − 0.5 so the card opens in shot (in 16:9 the pane changes from "Select a message to read it." to the email; in 1:1 and 9:16 the row-2 click shows). The cut stays the same length, and v10 lands as the card opens.
- **m11. The chip question for CA0.** Once the body is cut at "claim.", "Remittance_advice.pdf" is the only thing on screen that says the email is about payment, which is the tie to "Swap the bank details" (T4). It carries no detail. Ask CA0 whether it may stay. If not, add its patch (x 836 to 1068, y 286 to 339) to M1.

## Open "confirm in dry run" items

These are reasonable as listed: the 9:16 and 1:1 inset placements, the button patch, the X patches, the bar extent and the heading width (the heading measures 478 px, so I6 is fine). Add the bar's top edge (M2), the copy button's box and scroll target (M5), and the t04d wrap (M1).

## Rubric (trailer-observable, r3 as written)

F1 2 (Niamh's lockout hook; the first click at 18.5 s). F4 2 (Hana's "Still in the meeting." and "Nothing odd in my inbox."; Darren and Anjali in the room). O1 3 (read, hide replies, new bank details, copy, then the end panel shows the result). O2 2 (Anjali gives the reason: a trusted account nobody questions, and the quiet before the report; n1 gives the "why now"). O4 3 (no blame; the "Reporting your own slip" chip; calm host). A1 3 (every claim checks against the model and the SC). A2 2 (as specified, "Please make the payment to the account" is legible: 3 once M1 is fixed). P1 2 (Darren reports and Anjali's reply shows the outcome; the defender's own action is not shown, m10). **19 of 24**, 20 with M1.
