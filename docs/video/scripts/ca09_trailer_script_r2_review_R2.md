# ca09 trailer script r2: review R2 (silent viewing and timing)

29 Nov 2026. Reviewed `docs/video/scripts/ca09_trailer_script_r2.md` against `docs/video/recipes/ca-trailer-rules.md` (M and W rules, T2, S7). Review only: the script is not edited. Nothing was taken, rendered or voiced; no ports or displays touched.

Method: `ffprobe` on every clip, arithmetic on every gate and cut, `silencedetect` on the takes, full-size (1920 x 1080) stills from `~/video-takes-local/ca09/takes/*.trimmed.mkv` at the in and out points of each shot, and contact strips to find state changes. Stills are in the session scratchpad (`.../scratchpad/r2rev/`). t06 and t06b do not exist yet, so the card shot was checked against t04's genuine-prompt frame (same layout).

## What passed

- **VO clips (ffprobe, `Sulafat_v2/trim`)**: v1 5.112, v3 2.712, v4 4.848, v5 1.992, v6 2.376, v9 1.560, v10 3.576; batch `only` 4.752, `cta` 3.048. All match the digest.
- **Every gate** recomputed (cue + longer read, or + measured clip, against the next cut or voice): v1 ends 10.312 (tail 0.62), v3 24.392, v4 30.478 (0.88), v5 33.552 then v6 at 33.80 (gap 0.25), v6 36.176 (1.12), v9 44.33, n5 gate 51.76 (0.69), v10 63.476 (0.84), `only` 70.072 against the split at 70.65 (0.58), `cta` 73.998 against the end (0.86). No negative slack. M16 ceilings hold (`only` 4.752 against 5.03; `cta` 3.048 against 3.61).
- **Beat sums**: 9+10+6+6+9+9+4+4+5+10+11+7+16 = 106 beats; every cut time in the shot table matches 5.00 + n x 0.6592 to 0.01 s. Exact end is 74.875 (script says 74.86), so the margin under 75 s is 0.125 s, not 0.14. Still inside M10.
- **Player sprite**: `player-sprite` marker is `female_office_worker_v2` in t01, t03 and t05 (raw and trimmed). Never `cliffe_schreuders`. The player is visible in the t05 frame (blonde, white shirt) and is not the owner's sprite. See m4 for the takes that carry no marker.
- **Hook mask band**: the bar in t01 runs y 893 to 1060, then a 20 px black letterbox to 1080. The band 892 to 1062 covers it, the Skip button and the "Welcome to the Tarrowby exercise." text. t05 frames confirm the game bar is the only subtitle layer in that shot.
- **`0 of 8 sorted`**: at y 105 to 122 in t04 (count text y 107 to 120). Present in every t04 frame, so it must be out of every window (see B1 and M2).
- **Flip shot at 2x**: window x 480 to 1440 holds the panel (x 583 to 1337). Heading at y 215, card y 387 to 565, caption "A sign-in prompt you did not start, at 02:40..." at y 587. Text is 16 px source, so 32 px at 2x: passes M18. The tab strip ("5 Defend", "6 Debrief") is at y 153, above the window top at 160. Good.
- **Chidi at 2x**: bubble text about 24 px source, 48 px output.
- **Music grid**: bpm 91.02, beat 0.6592, offset 0.155, downbeat 0.814, bars every 2.637 s. The cut grid is internally consistent. What is missing is the music start (M4).

## Findings

### B (blocks the render or a take)

**B1. The `card` shot cannot be framed as written: no whole-number window hides both the tally and the verdict buttons.**
In t04's genuine-prompt frame, the tally is at y 105 to 122, the card at y 145 to 345 (x 838 to 1226), the three verdict buttons at y 368 to 495. A window that excludes both has at most 246 source px of height (368 minus 122). Whole-number windows are 540 tall (16:9 at 2x), 360 (3x), 540 (1:1 at 2x) and 960 (9:16 at 1.125). The script's "window y ≤ 365 bottom edge at zoom 2" would start above the panel at y -175. At 1.125, "window bottom ≤ 440" needs y -520 to 440. Same impossibility for t06b (tally y 127 to 143, buttons from y 446: a 960-tall window cannot sit between them, and a window starting at 144 ends at 1104, past the 1080 frame).
Fix: make the take do the hiding, as M12 already allows ("retake specs list the bubble hide"). Add to the t06 and t06b specs: hide the verdict-button row and the "N of 8 sorted" line with `hideText` or a CSS rule in `DEFEND_HIDE_CSS`, nothing else. Then frame without relying on crop height: 16:9 at 2x, window x 500 to 1460, y 125 to 665 (list column, card, empty space where the buttons were); 1:1 at 2x on t06b, 540 x 540 around list plus card; 9:16 at 1.125 on t06b, window y 120 to 1080 (card at about y 145 to 345 sits in the top third, which is above the caption footprint). Card text is 16 px source, so 32 px at 2x passes M18. Add a recorded `mark` for the hide so the checker can confirm it. Without this, t06 gets recorded to a spec that cannot be cut.

### M (must fix before voicing)

**M1. `topic` and `build` share source frames, and `topic` ends after the first guess has resolved.**
In t02, "Guess list" opens at take 29.88 (frames 29.8 old page, 29.9 panel). All rows read "waiting" until take 36.10, where the first row flips to "did not work" (10 fps strip of the Pennington row: waiting through 36.0, struck through from 36.1). So the waiting state spans 29.9 to 36.1 only, 6.2 s. `topic` is in 30.20, out 36.79 (6.59 s), so its last 0.69 s shows guess 1 already resolved, and `build` (in 36.10) repeats those same 0.69 s. A viewer sees the first "did not work" twice, and the topic shot gives away the build beat early.
Fix (keeps the grid):
- `topic`: 9 beats (5.93 s), in 30.07, out 36.00, 10.93 to 16.86.
- t1 loses one word so the longer read fits: "A password reused elsewhere is a free way in." (9 words, 0 stops, rate 5.13). Cue 11.13, end 16.26, tail 0.60 to the 16.86 cut. Caption: "A password reused elsewhere" [27] / "is a free way in." [17]. Truth check unchanged (scn `:616`, ink `:37`).
- The freed beat goes to `flip` (4 to 5 beats, 3.30 s). The flip shot reads a heading, a paragraph and a 13-word caption line in 2.64 s with no VO, which is tight (see n2). t02 is only 53.03 s long, so use in 49.70, out 53.00 (the panel is up from take 49.6); t02b is 53.43 s if more margin is wanted. Everything after shifts earlier by 0.66 s and the grid still holds; recompute the cue table and the close at 63.66.
- Alternative if the owner wants the original wording: voice t1r ("Reuse one password and one breach opens the rest.", 9 words) for the 9-beat shot. Same fit.

**M2. The `list` and `rows` windows for 9:16 and 1:1 are not feasible on t04b, and t04b truncates the very text the rows shot is about.**
t04b's list column is about 220 px wide and clips rows to "Which pa...", "A passwo...", "A securit...", "How to si...". Row 8 ("A password on a sti...") is the sticky-note payoff for Chidi and reads as "A passwo...". The script's 9:16 window (1.125, 960 tall) must sit above the tally at y 127 to 143 and fit inside 1080: impossible (it would end at 1104).
Fix, no retake: use the wide take t04 for all three aspects.
- 16:9: 2x, window x 500 to 1460, y 130 to 670 (as written; the tally at 113 is excluded).
- 9:16: 1.6875 (360 x 640 window), x 505 to 865, y 130 to 770. The list column is x 515 to 815, so it fits; rows 1 to 8 (y 135 to 580) fit; the tally at y 113 is excluded. Row text 15 px source becomes 25 px output.
- 1:1: 2x (540 x 540), x 505 to 1045, y 130 to 670.
Drop t04b from the take table for these shots.

**M3. The `rows` shot as cut never reaches the sticky-note row.**
Hover in t04 moves down the list: row 4 ("Which password is st...") 10.8 to 11.5, row 5 12.0 to 13.5, row 6 about 14.0, row 7 about 15.0, **row 8 ("A password on a sti...") only at about 15.7 to 16.4**, then jumps to row 2 at about 17.0. The script cuts in 10.80, out 15.41, so row 8 never shows, and the script text says it does. Silent viewers see a faint hover (a slightly lighter row, no cursor in the recording) drift past four rows, and Chidi's sticky note has no visual answer.
Fix: in 11.90, out 16.51 (same 4.61 s, 7 beats), ending on row 8 with 0.1 s to spare before the jump. Confirm on the real edit list at 30 fps that the cut lands before the row-2 hover. Also correct the shot table text to say the hover passes rows 5 to 8.

**M4. The music start is not stated, so the "grid holds" claim cannot be checked.**
The script gives bpm and period but no `music.start`, gain, duck or fade (ca20 r8 does). Check against `quietly_cinematic_75.json`: bars at 0.814 + 2.637 n, section lifts at 19.272 and 21.909, a drop at 58.826 (rms 0.052), a lift at 64.100. The cut grid at 5.00 + 0.6592 n lines up with the track's beats only if the track start s satisfies 5.00 + s = 0.155 + 0.6592 m.
- As the script stands: **s = 0.43** (m = 8). The 21.909 lift lands on `research` (21.48), the quiet bar (58.826 to 61.463 in the track) falls on 58.40 to 61.03, so Chidi's line ends in the quiet and v10 (59.90) is heard over the thinnest music, and the 64.100 lift arrives at 63.67, one beat before the close.
- After M1's changes (research at 20.82): **s = 1.088** (m = 9, track 6.088 is a bar downbeat). The `open` card at 5.00 then sits on a bar, the 21.909 lift lands on `research` (20.82), the quiet bar falls 57.74 to 60.37, and the late lift arrives at 63.01, two beats before the close at 64.32. Fine, but state it.
Fix: add one line to the script: track `Quietly Cinematic`, start s as above, gain, duck -10 dB, fade out 2.5 s from 72.4 (the close ends 74.86; last bar not on the grid, as ca20 r8). Run the edit lint's beat check after.

**M5. Chidi's bubble pages, and the script's timings for the cast line are off.**
Frames (1.5 fps and a 10 fps strip): page 1 "Right, sorted. New one's on a / sticky note on my" is up from take 9.9 to **14.6**; page 2 "screen so I don't forget it. / Owt I should flag?" from 14.6 to the end. The script says the page turns "about take 16". `silencedetect` on the take audio finds speech at 10.67 to 11.90, 12.37 to 15.13 and 15.66 to 16.47 (a longer burst at 8.05 to 10.05 is earlier audio). So Chidi is heard from shot 0.77 to 6.57, not 0.33 to 6.79: he starts at 53.22 and ends at 59.02, not 52.78 and 59.24. Gaps become n5 gate end 51.76 to Chidi 53.22 (1.46), Chidi 59.02 to v10 59.90 (0.88). Both safe.
Rule check (M11): a bubble counts as the game's subtitle "when it shows the whole line". This one shows half a line at a time, which the script says is acceptable ("both pages must be on screen inside the shot"). That is a ruling the rules do not give. Fix: either CA0 rules that a paged bubble that shows the whole line in sequence counts (check the ca12 and ca15 scripts for precedent, then cite it in the script), or keep a burned caption on this shot in all aspects. Until ruled, treat as Major.
Also: the in point 9.90 includes 0.15 s of the earlier burst (ends 10.05); nudge to in 10.10, out 17.35 (take is 20.04 s; silence from 16.47). Confirm in the cached clip `86f035a2` which burst is the earlier one.

### m (minor)

**m1. v1 against the hook tail.** The script says a 0.10 s overlap. Measured on t01 audio: the speech ends at take 17.24 (shot 5.14), followed by silence to 19.34. With the out at 17.10 and `audio.post` 0.3, the audible tail is the last 0.14 s of "over." plus 0.16 s of silence. v1 at 5.20 starts 0.06 s after the last word, so no overlap, but no breath either; it will sound like a pile-up. Fix: v1 cue 5.40. End 10.512, tail 0.42 (clears the 0.3 s rule; the open card holds its text anyway). The `.srt` and caption times shift with it.

**m2. The hook cut clips "over." by 0.14 s.** Out 17.10 against speech end 17.24. The L-cut hides it, but only if `audio.post` is set (script says 0.3: confirm it is in the edit list). Cue-2 caption ends at 5.00 while the word runs to 5.14; harmless.

**m3. Hook mask.** The game bar is semi-transparent: Nilesh's belt and hands show through it (x 1080 to 1500). A flat mask will cut his body at y 892 like a letterbox. Acceptable, but sample the mask colour from the bar's own background (as the script says) and not the letterbox. The close "x" button (x 1876 to 1902, y 18 to 42) stays visible in 16:9 at 1x; it is excluded at 1:1 (window x 780 to 1860) and at 9:16. Leave it, or note it as accepted.

**m4. No sprite marker on t02, t02b, t04, t04b, and t06 will copy that gap.** Only t01, t03 and t05 call `checkSprite`. The panel shots hide the player, so nothing is visible, but the check is the only proof. Fix: add `checkSprite(page, mark)` to the t06 and t06b scripts (they are copied from t04), run with `BE_SPRITE=female_office_worker_v2`, and confirm the marker in the output before accepting the take.

**m5. Guess-list text size (M18).** Row text in the guess list is a 14 px source font. At 2x (16:9) that is 28 px, against the 32 px of M18. At 9:16 on t02b (1.125) it is 16 px, at 1:1 on t02b (2x) 28 px. There is no whole-number scale that reaches 32 without breaking something else:
- 3x (42 px) with a 640 x 360 window holds the three guess rows and the reuse row, and excludes the buttons only for y 440 to 800 (waiting) or 426 to 786 (after the panel shifts up 14 px when the reuse row turns red). The reuse row then lands at output y 795 to 1000, inside the caption footprint (below 800), so it fails M18's other half. Rejected.
- Proposed fix, in two parts. (a) Keep 2x on 16:9 and 2x on t02b for 1:1; t02b's row content is 480 px wide (x 720 to 1200), so it fits a 540 window (the panel is 596, the rows are not). The 28 px residual is within "about 32"; ask CA0 to rule it acceptable. (b) For `lands`, add an M15 inset of the red reuse row (the line's whole point), integer scale: 16:9 3x of x 668 to 1252, y 690 to 785 (1752 x 285 out, 42 px text), placed top-centre above the caption footprint, chip "REUSED PASSWORD" [15]; 9:16 and 1:1 inset 2x of the t02b row (960 px wide, 28 px text). The inset source is a rectangle of the take's own frame, as M15 requires. If CA0 prefers no inset, keep (a) and log the residual.
- In `lands` the panel shifts up 14 px when the row turns red; fixed windows must allow for it (y 380 to 920 becomes 366 to 906 after take 43.5). Use the larger window or key the crop to the post-red position for the whole shot.
- At the 9:16 scale of 1.125 text is 16 px on any rows or card on the narrow take; the captions carry the words (v3 to v6 all name the content), so keep.

**m6. Buttons and counter in the `topic` frame.** The 2x window y 380 to 920 includes "Try the next guess (9 to go)" while the panel shows three guesses and one reuse row. The counter (9, 7, 5, 4, 3, 2, 1 across the shot) disagrees with what is shown and is game furniture (T8). The buttons begin at y 802 in the waiting state, so end the window above them: y 262 to 802 for `topic` and `build` (guess rows at 470 to 600 and the reuse row at 705 to 772 stay in; the two notice boxes at y 280 to 392 are in frame at the top edge, acceptable), and y 248 to 788 for `lands`, where the panel sits 14 px higher. Recheck by still.

**m7. Research text size.** The Friendface posts are about 12 px source (24 px at 2x). Not the point of the line (the captions carry it), and the shot is the 3.96 s T9 footage. Accept, note under M18 with m5.

**m8. Window for `chidi`.** x 100 to 1060, y 290 to 830 cuts Nilesh's head: he stands at x 780 to 830, head at y 283. Fix: y 270 to 810 (still holds the bubble at y 460 to 545, both seated NPCs at y 570 to 730 and the table top). Check the player (x 930 to 990) stays in.

**m9. `list` shot shows the 08:12 row with the gold focus ring while v9 asks about a sign-in "you didn't start" and the next shot is the 02:40 card.** The selected row is the genuine prompt, not the unstarted one. For a muted viewer the ring draws the eye to the wrong row. If the take can start with no focus ring, retake t04 with row 2 focused (matches t06, which clicks row 2); otherwise accept.

### n (note)

**n1. Silent-viewing pass, shot by shot.**
- hook (0 to 5.0): reads (caption on the masked band; Nilesh's portrait; Tarrowby sign sets the place). Good.
- open (5.0 to 10.93): card plus v1 caption (3 lines); text only, 5.9 s, fine for the brand line.
- topic (10.93 to 17.52): weakest silent shot. A static panel for 6.6 s, and the only motion is the "to go" counter. M1's 9-beat version cuts the dead time; the picture still shows the reuse row waiting, which is the intended set-up.
- red_card (17.52 to 21.48): title card, 4 beats of reading time for a 4-word title. Fine.
- research (21.48 to 25.43): posts, a yellow highlight when the dog post is noted (about take 19) and a green tick on the team post from the start. The shot ends with the forum post un-noted, so v5 ("angling forum") has no visual set-up before `lands`; acceptable since the forum row is in the guess list.
- build (25.43 to 31.36): three rows flip to struck-through "did not work" at about 36.1, 38.5 and 40.5 (on the 6 s of source). With M1 all three show.
- lands (31.36 to 37.30): the reuse row turns red at take 43.5 to 43.6 (shot 1.6). Works silently.
- flip (37.30 to 39.93): 2.6 s is short to read a heading, paragraph, card and 13-word line. M1 gives it a fifth beat.
- blue_card, list, card: titles then static panels; card is the strongest (the prompt text is large) once B1 is fixed.
- chidi: bubble with page turn; reads silently if the bubble caption ruling (M5) goes the owner's way.
- rows: faint hover; M3's retime gives the sticky-note row a visual.
- close: layout C as ca20 r8.

**n2. Pace.** There are no cuts under 2.6 s and no shot with fast motion. The film is slow by nature (panels). The 74.86 s total is a tight fit, so M1's rearrangement should not add a beat net.

**n3. T2.** t1 ("free way in"), n5 ("someone has your password") and v10 ("one password per account, kept in a manager") are three statements of one idea; only v10 is the instruction. n5 reads as the consequence that sets up v10, not a second lesson. Passes, but R1 should confirm the wording.

**n4. M3 reserves.** n5r is a reserve for n5's gate; with Chidi starting at 53.22 (M5) n5 has 1.46 s spare after its gate end, so there is no pressure on n5.

**n5. Hook caption lengths** all at most 28 and breaks fall on phrase edges. W1, W2 (no "Break Escape" in any frame checked), W3 and W4 pass.

## Counts

B 1, M 5, m 9, n 5.

Top items: B1 (the card shot cannot be framed without the take hiding the tally and buttons); M1 (topic and build overlap, with a 9-beat fix); M2 (list and rows should use the wide take at 1.6875 and 2x); M3 (the rows shot never reaches the sticky-note row); M4 (music start missing, s = 0.43 now or 1.088 after M1); M5 (Chidi's paged bubble needs a ruling and the audio timings are 0.4 s off).
