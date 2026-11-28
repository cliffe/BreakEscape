# ca08 trailer script, round 3 (After the click): an hour in someone else's account

Status: script, 28 Nov 2026. Not captured (four new takes, one changed), not voiced (seven new narrator lines), not rendered. Owner card: none yet. **For the full episode only (`ca08_after_the_click`); not for the `_defend` course page**, which has no attacker seat, so "First, you play the attacker" would break S3 there. Episode: `scenarios/ca08_after_the_click/scenario.json.erb` (stages brief, play, flip, defend, debrief; `play.scene` "takeover-clock"). Checklist: `docs/video/recipes/ca-trailer-rules.md`, then `course-trailer.md`.

**Thread (T3):** a stranger signed in as a colleague spends a quiet hour in her account, and reporting straight away is what ends it.

**Lesson (T2):** n6 "Report it straight away.", with the why given once by Anjali (eaef20ca, "the quiet between the click and the report is when they spend it").

**Episode image (T9):** the first hour inside Hana Novak's account: the clock, her status, and one move at a time.

**T4 pair:** first half, the stranger replies in Hana's settlement thread with new bank details (hour_b). Second half opens Ayaan's "Your settlement payment" in his inbox, sent from his account by someone else (triage_card). The same fake sign-in page caught both of them at 14:52.

## Owner rules in force

Narrator VO sells start to finish (S1), the first half in the attacker's own words (S2), CA spoilers fine (S7) except scores, tallies ("0 of 6 sorted"), grades and the debrief. No narration over a cast line or while verdict buttons are in frame (M9). Chapter cards title only. The narration never says "kiosk". End on a living-office moment that closes its own loop (T7). "The only..." line late (S4), "Also inside" chips on the close (S5), CTA "Learn on Hacktivity.co.uk" (W3). M3 gate on both reads, 0.25 s between cues, 0.2 s clear of cast lines, 0.2 s lead, 0.3 s tail at least. Caption lines at most 28 characters. Whole-number output scales only (M1), less zoom on NPC chats (M2), game text that carries a point at least about 32 output px (M18). No "Break Escape" on screen, no real case named, UK English, "Cyber Security" two words.

## CA0 rulings used

- Anjali's not-caught line eaef20ca may be used, taken from a not-caught take, after the hour (as the host's comment on what the stranger did; her rehearsal opener is not used).
- The end-of-hour counters may show as the attack landing, framed as what the stranger got, never as a score. The narrator names none of them.
- The topic line plays over the first hour as it opens, before the red card.
- Anjali's "You get one hour, one move at a time." (2e75d4f4) is the reserve if a voiced line comes in short.
- The hook bar mask (exception 1) and Darren's unvoiced bubble text (exception 2) stand.
- Red card title "You're in Hana's account", blue card "You are Ayaan".
- Chip "Reporting your own slip" in place of "No blame for reporting".
- Settlement email framed to subject, From, To, 15:08 and at most the first sentence.
- The lesson shot is framed so Anjali's bubble text is at least 32 output px.
- Probe facts of 28 Nov override anything earlier about the hour panel (656 px wide, 654 to 780 tall, scrolls), the end panel, Anjali's line (an ink line in person-chat, second after 2211702f, shown in the chat bar) and the settlement card geometry.

## Shape

Niamh's hook: half the floor locked out. The open card. The topic over Hana's screen as the stranger first sees it. Red card: you're in Hana's account. Three moves in her hour (read her mail; hide the replies and swap the bank details; copy the claims folder while she sees nothing), then the end panel: the whole hour, and nobody rang IT. Anjali says what a trusted account is worth to whoever is inside. Blue card: you are Ayaan, caught by the same page. His inbox, and the settlement email he never wrote. Darren's screen locks and he tells Anjali; the narrator gives the lesson over her reply. Close with the "only" line and the CTA.

**Bookend.** The hook (Niamh: half the floor locked out) and the office (Darren locked out of his screen) both show what an unreported account turns into. The hour between is the quiet before it. The Hana-seat replay is skipped; the blue card, n5 and the From line carry that Ayaan is a second account.

Seats: `full` for hook, open, topic; `attack` for red_card to landed (tab ATTACKER; S3 holds: the learner takes the stranger's actions in the first hour); anjali_inside `full`; the flip join runs from anjali_inside into blue_card; `defend` for blue_card to triage_card (tab DEFENDER); `full` for office, lesson, close.

Chips (edit labels, not game text): SERVICE DESK (hook), THE FIRST HOUR (topic, hour_a to landed; the play step's own `stepLabels.play`), TRAINING ROOM (anjali_inside, office, lesson), AYAAN'S INBOX (triage_list, triage_card).

## Shot table

Whole-second starts are given to the centisecond. Take times are the take's own clock; `hour-up` is the mark when the scene is up.

| Time (s) | Shot | On screen | Narrator (VO) | Game voice |
|---|---|---|---|---|
| 0.00 to 2.80 | hook | t01_niamh_hook in 3.12, out 5.92 · SERVICE DESK · Niamh's person-chat portrait; the bar masked (it prints "Proper pain when it happens.", never heard) and sentence 1 burned, shown 0.0 to 2.75 · **valid** | none | Niamh: "Half the floor was locked out of a system earlier." (8619ed72, sentence 1) |
| 2.80 to 8.50 | open | Title: After the click / Quayholt Insurance (5.7 s) | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." | none |
| 8.50 to 13.90 | topic | t02_first_hour, hour-up + 0.3 to + 5.7 (5.4 s), nothing pressed · THE FIRST HOUR · the panel at 14:52: heading "The first hour", Hana Novak, "In a claims meeting, phone face down", her line "14:52. The sign-in page asked me twice. Odd. Late for the meeting.", clock 14:52, "60 min", the action list. Scale and inset below · **new take** | **t1** "One fake sign-in page hands a stranger her account." | none |
| 13.90 to 16.90 | red_card | attack chapter card, title only: "You're in Hana's account" (3.0 s), tab ATTACKER | **v2** "First, you play the attacker." | none |
| 16.90 to 21.80 | hour_a | t02_first_hour, act-read − 1.6 to + 3.3 (4.9 s): cursor hovers "Read her recent mail", click at shot 1.6 s; clock 14:57 "55 min", Hana's line "Still in the meeting." held 3.3 s. The log's note "Two more things to do." is framed out. Inset on the clock and Hana's line | **n1** "She's in a meeting. Read her mail." | none |
| 21.80 to 26.80 | hour_b | t02_first_hour, act-rule − 1.2 to + 3.8 (5.0 s): click "Add a mailbox rule: replies and security notices skip the inbox" at shot 1.2 s (log note "Replies skip the inbox."), click "Reply in the settlement thread with new bank details for the excess due on the claim" at shot 3.0 s (note "New bank details sent."), clock 15:12 held 0.8 s. Inset on the log's three rows | **n2** "Hide the replies. Swap the bank details." | none |
| 26.80 to 31.90 | hour_c | t02_first_hour, act-copy − 1.4 to + 3.7 (5.1 s): click "Copy the claims folder from the shared drive" at shot 1.4 s; clock 15:32 "20 min", status "Back at her desk", log rows "15:20 Hana is back at her desk." and "15:32 Copy the claims folder from the shared drive / Client records.", her line "Nothing odd in my inbox." held 3.7 s. Inset on Hana's status and line, and one on the two new rows | **n3** "Copy the claims folder. She sees nothing." | none |
| 31.90 to 37.30 | landed | t02_first_hour, end-up + 0.1 to + 5.5 (5.4 s) · the end panel cropped to the heading "You had the whole hour in Hana's account.", the six counters (Minutes in the account 60, Messages sent in her name 1, Systems reached 1, Records copied 1, Ways back in 1, Hana rang the desk at never) and the line "Real cases often run over days of quiet reading, not one hour." The buttons "Go again" and "Take Hana's seat" and the close X are cropped out in every aspect · **new take** | **n4** "And nobody rang IT." | none |
| 37.30 to 46.98 | anjali_inside | t06_anjali_inside, in = audio start + 0.085, out = in + 9.68 (the clip's decoded length; speech ends at shot 9.376, tail 0.22 s) · TRAINING ROOM · Anjali's person-chat portrait, her line in the chat bar (not a bubble), which is the caption (M11; the whole line is heard); Skip button cropped at 1:1 and 9:16, accepted in 16:9 (see Framing) · **new take** | none | Anjali: "To whoever's inside, a trusted account is one its own colleagues won't question, and the quiet between the click and the report is when they spend it." (eaef20ca, 9.744 s) |
| 46.98 to 49.98 | blue_card | flip join (12 to 16 frames inside the 3.0 s), then the defend chapter card, title only: "You are Ayaan", tab DEFENDER | **n5** "Ayaan clicked it too." | none |
| 49.98 to 52.98 | triage_list | t04_ayaan_inbox 1.80 to 4.80 · AYAAN'S INBOX · the six rows (list column only: rows, no tab strip); "0 of 6 sorted" (y 113) and the team counter (y 145) are above the window; nothing opened · **valid** | **v8** "Six things turn up in his inbox." | none |
| 52.98 to 57.28 | triage_card | t04c_settlement, card-open + 0.05 s, 4.3 s · the "Your settlement payment" row opened (row 2; no row opens selected). Framed to the subject, From (Ayaan Warsame), To, Time 15:08 and "Hello, / We're ready to settle your claim." at most; the body below that first sentence, the attachment chip, the verdict cards (start y 564) and the counters are out of frame or patched in every aspect (bottom edges below). Cursor parked on the list · **changed take** | **v10** "Which ones say someone else is using his account?" | none |
| 57.28 to 62.38 | office | t05_machine_out 6.60 to 11.70 (5.10 s) · TRAINING ROOM · Darren walks to Anjali; his bubble (up from take 7.29, shot 0.69) shows "My screen's locked me out / and a shared folder won't / open. If someone's in my", which is the whole of sentence 1 and the first words of sentence 2. Bubble kept as the caption (text 48 px at scale 2, see Framing); no burned caption. Darren's voice from shot 1.40 · **valid footage** | none | Darren: "My screen's locked me out and a shared folder won't open." (1119ebe8, sentence 1; speech take 8.00 to 11.48) |
| 62.38 to 64.88 | lesson | t05_machine_out 17.40 to 19.90 (2.5 s) · TRAINING ROOM · Darren's bubble has gone (it ends at take 17.35, before the in point), so no unvoiced text is up. Darren is back in his seat at the left, Anjali stands at the top wall; her bubble "Thank you. We can shut that account down before it gets past your machine." stays up to take 19.05 (shot 1.65), no voice under the narrator (A10 audio ended 16.42, D1 16.50) · **valid footage** | **n6 (the lesson)** "Report it straight away." | none |
| 64.88 to 74.53 | close | `ca-close` (9.65 s), two stages. Stage 1 (0 to 6.05): the fixed line as `ca.only` and "Also inside:" with chips "Leave the device as it is" and "Reporting your own slip"; stage 2 (6.05 to 9.65): name "After the click", tagline "Play the attack · Learn to stop it", plate "Learn on Hacktivity.co.uk". Explicit `ca.timing` (M13 probe 2: slide_end 0.4, shrink_end 0.8, text 0.8, url 0.9, tag 1.0) | **only** (batch clip, cue +1.0) "The only security awareness training where you play the attacker first." then **cta** (batch clip, +6.25) "Learn on Hacktivity.co.uk." Both `onCard: "hide"` | none |

Total **74.53 s**: 2.80 + 5.70 + 5.40 + 3.00 + 4.90 + 5.00 + 5.10 + 5.40 + 9.68 + 3.00 + 3.00 + 4.30 + 5.10 + 2.50 + 9.65 = 74.53 (the Anjali shot is 9.68). Inside 70 to 75 s with 0.47 s spare. Hook 2.80 s (limit 5.0). After voicing, M17 re-times every voiced shot to whole beats; the total must stay inside 70 to 75 (M10).

**Close timing.** `only` starts at +1.0 s, when its words are on the card (`ca.timing` text 0.8). It ends at 5.752; the stage split is 6.05 (0.3 s clear); `cta` cues at 6.25 and ends 9.298; tail 0.35 s to the 9.65 s end. The batch ceilings: `only` 5.85 s from its cue to the split, `cta` 3.15 s from its cue to the end less 0.3 s tail. Fallback if either grows: `only_b` / `cta_c` spares, else 0.3 s from `landed`.

## Narrator fit (M3)

Measured: v1, v2, v8, v10 (`~/video-takes-local/ca08/vo/Sulafat_v2/trim/`); `only` 4.752 s and `cta` 3.048 s (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`). NEW lines are estimates. The paper gate is words x 0.57 s (rate read) and words x 0.495 s + 0.3 s per stop (stops read); the real estimate uses the measured Sulafat pace of about 0.41 s a word (range 0.29 to 0.54; `docs/video/ca_final5_vo_measured.json`). Cue = shot start + 0.2.

| Line | Text | Words / stops | Rate read | Stops read | Real est. (range) | Slot (shot) | Need on paper (0.2 + read + 0.3) | Slack on the real estimate |
|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | measured | | | 5.112 | 5.70 | 5.61 | 0.39 tail |
| **t1** | One fake sign-in page hands a stranger her account. | 9 / 0 | 5.13 | 4.46 | 3.7 (3.0 to 4.9) | 5.40 | 5.63 | 1.5 tail (0.3 at the worst read) |
| v2 | First, you play the attacker. | measured | | | 2.400 | 3.00 | 2.90 | 0.40 tail |
| **n1** | She's in a meeting. Read her mail. | 7 / 1 | 3.99 | 3.77 | 2.9 (2.2 to 3.6) | 4.90 | 4.49 | 1.8 tail |
| **n2** | Hide the replies. Swap the bank details. | 7 / 1 | 3.99 | 3.77 | 2.9 (2.2 to 3.6) | 5.00 | 4.49 | 1.9 tail |
| **n3** | Copy the claims folder. She sees nothing. | 7 / 1 | 3.99 | 3.77 | 2.9 (2.2 to 3.6) | 5.10 | 4.49 | 2.0 tail |
| **n4** | And nobody rang IT. | 4 / 0 | 2.28 | 1.98 | 1.7 (1.2 to 2.2) | 5.40 | 2.78 | 3.5 tail |
| **n5** | Ayaan clicked it too. | 4 / 0 | 2.28 | 1.98 | 1.7 (1.2 to 2.2) | 3.00 | 2.78 | 1.1 tail |
| v8 | Six things turn up in his inbox. | measured | | | 2.472 | 3.00 | 2.97 | 0.33 tail |
| v10 | Which ones say someone else is using his account? | measured | | | 3.168 | 4.30 | 3.67 | 0.93 tail |
| **n6** | Report it straight away. | 4 / 0 | 2.28 | 1.98 | 1.8 (1.2 to 2.2) | 2.50 | 2.78 | 0.5 tail (0.1 at the worst read) |
| only + cta | batch | measured | | | 4.752 + 3.048 | 9.65 | see Close timing | 0.35 tail |

**M3 on paper fails for t1 (needs 5.63 against 5.40) and n6 (needs 2.78 against 2.50).** Both pass on the measured pace, and M3 accepts a real read that is faster than the paper read when the transcript matches and it sounds unhurried. Re-roll or swap to the reserve if a voiced clip comes out over: t1 needs at most 4.9 s and n6 at most 2.0 s from their cues. This is a recorded exception (below), not a pass.

**Reserve lines (M4)**, gated in the same slots, swapped in if a voiced clip runs over (never trimmed): t1 "A fake sign-in page hands over her account." (8 / 0, needs 5.06); n1 "In a meeting. Read her mail." (6 / 1, needs 3.92); n2 "Hide the replies. New bank details." (6 / 1, needs 3.92); n3 "Copy the folder. She sees nothing." (6 / 1, needs 3.92); n4 "Nobody rang IT." (3 / 0, needs 2.21); n5 "Ayaan was caught too." (4 / 0, needs 2.78); n6 "Report it now." (3 / 0, needs 2.21).

**Clearances around cast lines.** Hook: Niamh's sentence ends 5.716 in the take, out 5.92 (0.2 s after); v1 starts at 3.00 in the edit (0.40 s clear). t1 to n4 have no cast voice under them. n4 ends by about 34.4; Anjali's speech starts at 37.50 (3.1 s clear). Anjali's speech ends 46.68; n5 starts 47.18 (0.50 s clear). v10 ends by 56.35; Darren's voice starts 58.68. Darren's last word ends at shot 4.88 (take 11.48); the cut is 0.22 s after it and 0.13 s before A10's bubble first shows (take 11.83). n6 starts 62.58, after both barks ended (A10 audio 16.42, D1 16.50; in at 17.40): 0.9 s clear of any cast voice. No narrator while verdict cards are in frame: they are out of the 16:9 window and patched in 9:16 and 1:1 for the whole triage_card shot.

**Office cut, re-measured on the take file** (`t05_machine_out.trimmed.mkv`, silencedetect -40 dB, d 0.1 and 0.2): speech 7.998 to 11.483; a 48 ms blip at 11.723 to 11.771; sentence 2 starts 12.160; A10 bubble marker 11.854 (first visible frame 11.833). The take decides: D1 sentence 1 ends at 11.48, so the earlier readings of 11.84 (a clip offset applied to the wrong start) are dropped. Out 11.70 is 0.22 s after the last word (gate 0.15), 0.13 s before the A10 bubble, and before the blip, so no fade is needed. For a re-take the A10 bubble lands about 4.2 to 4.4 s after the D1 audio starts; set the out from the new take's own silencedetect and bubble marks.

**Accepted tails under 0.8 s** (before M17 re-times): v1 0.39, v2 0.40, v8 0.33, close 0.35, n6 0.5.

## Captions (M5; each line at most 28 characters)

| Cue | Caption |
|---|---|
| Hook (burned, exception 1) | "Half the floor was locked" [25] / "out of a system earlier." [24] |
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| t1 | "One fake sign-in page" [21] / "hands a stranger" [16] / "her account." [12] |
| v2 | "First, you play" [15] / "the attacker." [13] |
| n1 | "She's in a meeting." [19] / "Read her mail." [14] |
| n2 | "Hide the replies." [17] / "Swap the bank details." [22] |
| n3 | "Copy the claims folder." [23] / "She sees nothing." [17] |
| n4 | "And nobody rang IT." [19] |
| Anjali | the game's chat bar (M11), no trailer caption |
| n5 | "Ayaan clicked it too." [21] |
| v8 | "Six things turn up" [18] / "in his inbox." [13] |
| v10 | "Which ones say someone" [22] / "else is using his account?" [26] |
| Darren | the game's bubble (M11), no trailer caption |
| n6 | "Report it straight away." [24] |
| only, cta | on the card, `onCard: "hide"` |
| Card titles | "You're in Hana's account" [24]; "You are Ayaan" [13] |
| Chips | "Also inside:" [12]; "Leave the device as it is" [25]; "Reporting your own slip" [23] |

M18: the hour panel's changing text sits above the caption footprint (the lowest 26% of the frame) at scrollTop 0; the end panel (y 335 to 745 in the take) is above it in 16:9. Check one still per hour shot per aspect; if a caption overlaps an inset, that shot takes `voPos: "top"`.

## Framing, scale and insets (M1, M2, M14, M15, M18)

**Hour panel facts (probe, 1920 x 1080 source).** `.epr-tc-root` is 656 wide (x 632 to 1288) inside a 720 px bezel (x 600 to 1320). Root height is 654 at the start, 716 after read, 780 after the rule (its `max-height` min(92vh, 780)), then it scrolls: scrollHeight 868 after the reply, 974 after the copy, 1040 after the phone. The bezel is centred and grows from y 159 (761 tall) to y 96 (887 tall) after the rule. The log scrolls once it passes four rows, and the game focuses the next action button after each click, which moved scrollTop to 30 after the reply and 86 to 102 after the copy and phone. The panel is text at 16 source px. No narrow take can cap it below 656 without a font change, and font injection is not used.

**Take rule.** Before each beat's window (and again 0.1 s after each click's own change has drawn) the take sets `.epr-tc-root.scrollTop = 0` and marks `scroll_set` with the value found and the root, bezel, Hana block, clock row and log-row boxes. The click sequence and the clock text are unaffected. Every beat window below is stated at scrollTop 0.

**Positions at scrollTop 0** (approximate, from the probe frames; the dry run's boxes replace them). Panel top y 150 once the bezel is full height (y 182 after the read): heading y 178, Hana's name y 228, status y 252, her line box y 304 to 340 (text x 671 to 1152), clock row y 366 to 406, log rows from y 418 (row heights 61 to 86, the 15:20 row 40).

**16:9.** Every hour shot is scale 1, window the whole frame (the bezel is 720 wide and 887 tall at most, the content to read lies above y 800), plus per-beat insets at scale 2 (output text 32 px). An inset is a live crop of the take's frame, 540 source px wide or less, so the same rectangle fits 16:9, 1:1 and 9:16. Insets sit in the black margin beside the panel (16:9 only) or over the panel's lower action rows, which are never read.

| Shot | Inset source rectangle (x, y, w x h) | What it carries (output px) |
|---|---|---|
| topic | x 646 to 1186, y 300 to 410 (540 x 110) | Hana's line and the clock "14:52" / "60 min" (line text 32 px, clock 64 px) |
| hour_a | x 646 to 1186, y 300 to 470 (540 x 170) | her line "Still in the meeting.", clock 14:57 "55 min", the one log row's top line "Read her recent mail" (the note "Two more things to do." sits at y 492 to 505 and is outside) |
| hour_b | x 720 to 1260, y 418 to 640 (540 x 222) | the three log rows: the rule row (note "Replies skip the inbox."), the reply row (note "New bank details sent."); row labels at 32 px |
| hour_c | x 646 to 1186, y 228 to 420 (540 x 192) for status "Back at her desk" and her line "Nothing odd in my inbox." plus clock 15:32; second inset x 720 to 1260, y 560 to 740 (540 x 180) for "Hana is back at her desk." and the copy row with "Client records." | |
| landed | the end panel itself: x 632 to 1288, y 389 to 731; at 16:9 scale 2 on the window x 480 to 1440, y 280 to 820 (960 x 540), the buttons (y 677 to 719) cropped by moving the window to y 280 to 800 and patching y 780 to 800 | heading 24 px source = 48, counters 16 px = 32 |

**9:16** (zoom 0.5625, 1.125 or 1.6875; windows 1080, 540 or 360 source px wide). The panel is 656 wide, so the whole panel is 0.5625 (window x 480 to 1560 holds the bezel, 1080 px source), which makes the text 9 px; no point rests on it. Each must-read item is an inset at scale 2 (the insets above, all 540 source px wide, 1080 output) stacked over the 0.5625 panel: the panel in the lower two thirds (context), the inset in the top band above the caption footprint. 1.125 (window 540 wide) is not used on the hour shots: a 540 window shows only the middle of the 656 panel and clips the long rule and reply labels. The same inset rectangles as 16:9. Landed: 1.125, window x 700 to 1240 is too narrow for the counters' value column (x 1230 to 1260), so landed also uses the 0.5625 panel with a scale-2 inset on heading and counters in two pieces (heading and first three counters; last three counters and the "Real cases" line).

**1:1.** Scale 1, window x 420 to 1500 (1080 square, y 0 to 1080 holds the bezel), with the same insets at scale 2 over the lower action rows. The close X is cropped by the inset covering that region on the shots where it is in frame (topic and hour shots show the X at (1259, 211 to 243); a patch in the panel's heading colour, 40 x 40 px, over x 1240 to 1280, y 195 to 235 or wherever the dry run puts it, sampled from the frame).

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 1 (whole chat frame); Skip and X stay | 1.125 on the portrait and the bar | 1, close X patched (x 1850 to 1920, y 0 to 70) |
| topic, hour_a, hour_b, hour_c | 1 plus inset at 2 | 0.5625 panel plus inset at 2 | 1 plus inset at 2 |
| landed | 2 on the panel window above | 0.5625 plus two insets at 2 | 1 plus inset at 2, buttons cropped |
| anjali_inside | 1 | 1.125, window x 700 to 1240 | 1, window x 420 to 1500 (portrait and bar fit), Skip patched |
| triage_list | 2, window x 500 to 1460, y 175 to 715 | 1.125 on t04b (760 px panel), rows only | 2, window x 500 to 1040, y 175 to 715 |
| triage_card | 3, window x 790 to 1430, y 170 to 410 (bottom edge y 410: the body ends at "claim." (line 2, y 387 to 399), the next body line "Please make the payment..." starts at y 404 and is cut by the edge) | 1.125 on t04d (narrow), bottom edge y 410, verdict row and body below patched in the pane colour | 2, window y 165 to 705 (540 source), body and verdict row below y 410 patched |
| office | 2, window x 400 to 1360, y 230 to 770 (bubble x 522 to 930, y 240 to 368; Darren, Anjali, the player) | 1.125 on x 480 to 1020, y 100 to 1060, plus a bubble inset at 2 (x 520 to 935, y 238 to 372) | 2, window x 400 to 940, y 240 to 780 |
| lesson | 2, window x 282 to 1242, y 130 to 670 (Anjali's bubble x 795 to 1238, y 138 to 265; Darren seated x 430 to 500, y 565 to 670, head and shoulders) | 0.5625 whole room (x 240 to 1320) plus a bubble inset at 2 (x 790 to 1245, y 135 to 270, 910 output px wide) | 1 whole room (x 240 to 1320, y 0 to 1080) plus the same bubble inset at 2 |

**Text sizes.** The world bubble's text is about 24 source px (line pitch 36), so it is 48 px at scale 2 and meets the 32 px floor in 16:9 and in the 1:1 office and lesson windows; the 9:16 and 1:1 lesson shots and the 9:16 office shot use the scale-2 bubble inset (text 48 px). Anjali's chat bar text (take frame: speaker name y 884, three lines y 928 to 1018, text 24 source px) is 24 px at scale 1, below 32, so in 16:9 the bar is the caption but the viewer reads it at 24 px: **accepted** only if the first still passes; otherwise burned captions cover this shot (M11), counted in the record. In 9:16 the bar is a 1920-wide element and a 540 window cuts it, so 9:16 uses 1.125 with the burned caption (three lines, from the quoted words, at most 28 characters a line: "To whoever's inside, a" / "trusted account is one its own" ...) split by silencedetect pauses (1.73 to 1.93, 5.08 to 5.74, 8.21 to 8.53) into four cues. Measure the bar's text size and x extent in the dry run.

**Exceptions to the hook bar:** see Exceptions.

## Exceptions recorded

1. **Hook bar mask.** Niamh's line is two sentences and only the first is heard; the bar prints both. The bar is masked and sentence 1 burned, against M11's no-mask default.
2. **Darren's bubble.** In the office shot the bubble shows sentence 1 and the first words of sentence 2 ("If someone's in my"), and sentence 1 only is heard. Kept as the caption; the partial words are the tie to the account and sit under no narrator.
3. **M3 on paper** for t1 and n6, as above.
4. **Anjali's line out of game order.** eaef20ca plays after the defend half in the game (not-caught branch). The trailer puts it after the hour as the host's comment on what the stranger did. The words are true of the hour shown.
5. **Beat grid (M10).** The hook and the open are cut by voice, not by the grid; other cuts sit within 0.26 s of a beat before M17 snaps them.
6. **Anjali's tail.** Out at the clip's decoded length leaves 0.22 s after her speech, under the 0.3 s gate. The take's picture allows out = in + 9.76 (0.3 s tail; the chat menu appears 10.1 s after the in point) at a cost of 0.08 s from the spare.

## Truth check (T11)

- t1: Hana's line "14:52. The sign-in page asked me twice." (`play.params.hana.openingLine`); the brief "a colleague's sign-in page asked her twice" and "you sit in the stranger's chair" (`strings.brief`); the play stage "You are the stranger, signed in as Hana Novak" (`strings.stages.play.text`).
- Red card: same play-stage text. v2: the play stage runs first (stages brief, play, flip, defend, debrief).
- n1: status "In a claims meeting, phone face down"; action "Read her recent mail" (`play.params`); "She's in a meeting" is her status.
- n2: actions "Add a mailbox rule: replies and security notices skip the inbox" and "Reply in the settlement thread with new bank details for the excess due on the claim" (`play.params.actions.rule`, `.reply`).
- n3: action "Copy the claims folder from the shared drive". "She sees nothing": the rule finished 15:02, before the reply's sign landed at 15:12, so it is hidden (`takeover-clock-model.js` `ruleHides`); back at 15:20 she has no pips and says "Nothing odd in my inbox." (`lines.quiet`).
- n4 and landed: end heading "You had the whole hour in Hana's account." and "Hana rang the desk at: never" (`play.params.end`, `.count`). "IT" is the episode's own word for the desk (the button reads "Tell IT now"); the counter in frame reads "the desk" and sits beside the line. The run read, rule, reply, copy, phone, reset ends at 15:52 with no ring.
- Anjali: `anjali_rao.ink` hub, not-caught branch, line 41 (eaef20ca), second after 2211702f.
- n5: the same fake sign-in page caught Ayaan too (`caepfix/ca08_PLAN.md` line 37: both handlers were caught at 14:52); the flip heading is "Now you are Ayaan, and it is just gone three" (`flipAftermath.heading`); his settlement email is in his Sent folder "sent while someone else was signed in as him" (`fa_sent`). The line does not cite Anjali's "Then you swap".
- v8: the inbox brief "Six things have turned up." v10: the defend set is signs that someone else is in the account (`strings.defendIntro`).
- triage_card: row "Ayaan Warsame, Your settlement payment, 15:08" and the opening "Hello, / We're ready to settle your claim." (`e8_sent_invoice`). The rest of the body (the new account, "keep this to yourself") is out of frame, so the trailer shows no copyable lure.
- n6: debrief "report it straight away" (scenario line 62) and `strings.mondayCard`.
- Chips: "Leave the device as it is" (`conceptPanel` "First steps and recovery"); "Reporting your own slip" from `strings.noBlameLine` ("a colleague who reports their own slip is doing exactly the right thing").

## Takes

| Take | Status | Entry state | Actions and marks | Feeds |
|---|---|---|---|---|
| t01_niamh_hook | **valid** | `--set kit_defend_done=true --set kit_attack_done=true` | as recorded 23 Nov; in 3.12, out 5.92 | hook |
| t02_first_hour | **new** | fresh game, `--set episode_e8_after_the_click_state={"done":["brief"]}` | open the kiosk on "Open the first hour", press; mark `hour-up`; set scrollTop 0 and mark; hold 7.0 s, nothing pressed; hover "Read her recent mail" 0.8 s, click (`act-read`), hold 4.5 s; hover rule 0.8 s, click (`act-rule`; at least 5.3 s after `act-read`), hold 1.0 s; hover reply 0.8 s, click (`act-reply`), hold 3.0 s; hover copy 0.8 s, click (`act-copy`), hold 4.5 s; hover phone 0.8 s, click (`act-phone`), hold 1.0 s; hover reset 0.8 s, click (`act-reset`); mark `end-up` when `.epr-tc-end` renders; hold 6.0 s, press nothing. After every click: one frame, set scrollTop 0, mark `scroll_set` (value found, boxes). Assert the end heading and counters 60, 1, 1, 1, 1, never | topic, hour_a, hour_b, hour_c, landed |
| t02b_first_hour_narrow | **required** (the narrow hour take for 9:16 and 1:1 insets): as t02 with `.minigame-game-container` capped to 720 px and the 16:9 frame left otherwise unchanged; no font change | as t02 | same body | 9:16 and 1:1 hour shots |
| t04_ayaan_inbox | **valid** (re-taken 28 Nov) | `{"done":["brief","play","flip"]}` | list 1.80 to 4.80 only | triage_list |
| t04b_inbox_narrow | **valid** (old subject on row 3; re-take if row 3 is in frame) | as t04 | list window | triage_list 9:16 |
| t04c_settlement | **changed** | as t04 | Start, list held 3.0 s, click row 2 "Your settlement payment" (`card-open`), hold 6.0 s, cursor parked on the list; no verdict hovered or pressed. Frame check: no body text past "We're ready to settle your claim." in any aspect | triage_card |
| t04d_settlement_narrow | **changed**, as t04c at 760 px | as t04 | same | triage_card 9:16 |
| t05_machine_out | **valid footage**; entry state `{"done":["brief","play","flip","defend"]}` plus `episode_e8_after_the_click_defend_complete=true`, `kit_defend_done=true`, `kit_attack_done=true`, `episode_e8_after_the_click_defend_percent=60` (`kit_quiet` is set when the kiosk opens) | as recorded | windows 6.60 to 11.70 and 17.40 to 19.90 | office, lesson |
| t06_anjali_inside | **new** | fresh game, `--set kit_defend_done=true` (kit_key_caught and kit_caught unset: the not-caught branch) | walk to Anjali, talk (the interact may need one retry); 2211702f "Left to run..." plays first (8.05 s, 0.58 s gap), then eaef20ca (9.665 s); marks `a-left-start/end`, `a-inside-audio-start/end` from silencedetect; close the chat before the menu (about 10.2 s after the eaef20ca audio start) | anjali_inside |
| t02_attack_run, t02b_builder_narrow, t03_anjali_flip | **obsolete** | | | |

`BE_SPRITE=female_office_worker_v2` on every take that shows the room. Fresh game per take.

## Never on screen or spoken

The replay "What Hana did" and its outcome buttons; the "Hana rang the desk" branch; the flip's landed or missed line; "0 of 6 sorted" and the team counter; any verdict pressed or hovered in frame; the inbox feedback and result; the debrief; Anjali's caught-branch lines and her rehearsal; Niamh's second sentence; D1 sentences 2 and 3 as audio; the settlement body past its first sentence; the end panel's "Go again" and "Take Hana's seat".

## Music and beat table

Gently Decaying Again (`PeaceFolk/Gently Decaying Again.mp3`, `gently_decaying_again_75.json`; 91.62 bpm, beat 0.6549 s, bar 2.620 s, the committed ca08 choice in `tools/video/edits/ca08_trailer_r1.json`). **Start 41.39 s**, `length` 74.53, `fade_out` 2.5, window 41.39 to 115.92 inside the 191.6 s file. The lift at 106.27 lands on the close start (64.88), the drop at 101.031 at 59.64 (under Darren, 2.4 s into the office shot) and the lift at 64.356 at 22.97 (the rule click, shot 22.99). Grid phase 0.044 s (beat k at 0.044 + 0.6549 k).

| Cut | Time | Beat | Beat time | Error |
|---|---|---|---|---|
| open | 2.80 | 4 | 2.66 | +0.14 |
| topic | 8.50 | 13 | 8.56 | -0.06 |
| red_card | 13.90 | 21 | 13.80 | +0.10 |
| hour_a | 16.90 | 26 | 17.07 | -0.17 |
| hour_b | 21.80 | 33 | 21.66 | +0.14 |
| hour_c | 26.80 | 41 | 26.89 | -0.09 |
| landed | 31.90 | 49 | 32.13 | -0.23 |
| anjali_inside | 37.30 | 57 | 37.37 | -0.07 |
| blue_card | 46.98 | 72 | 47.20 | -0.22 |
| triage_list | 49.98 | 76 | 49.82 | +0.16 |
| triage_card | 52.98 | 81 | 53.09 | -0.11 |
| office | 57.28 | 87 | 57.02 | +0.26 |
| lesson | 62.38 | 95 | 62.26 | +0.12 |
| close | 64.88 | 99 | 64.88 | 0.00 |
| split | 70.93 | 108 | 70.77 | +0.16 |
| end | 74.53 | 114 | 74.70 | -0.17 |

The span from the rule click to the close start is 41.88 s (the track's 64 beats are 41.91 s). M17 moves the voiced cuts to the nearest beat after voicing; the close start stays on beat 99. The hook and the open are cut by voice. The ruled start 40.39 put the lifts on a close start of 65.88, which with a 9.65 s close runs to 75.53 s; this timeline closes at 64.88, so the start moves one second later to 41.39.

## New narrator lines to voice (exact text, Sulafat)

- **t1** "One fake sign-in page hands a stranger her account."
- **n1** "She's in a meeting. Read her mail."
- **n2** "Hide the replies. Swap the bank details."
- **n3** "Copy the claims folder. She sees nothing."
- **n4** "And nobody rang IT."
- **n5** "Ayaan clicked it too."
- **n6** "Report it straight away."

Kept as voiced: v1, v2, v8, v10; batch `only` and `cta`. Not used: v1b, v1c, v9, v11, and v3 to v6. Cast lines all cached: 8619ed72, eaef20ca, 1119ebe8 (2211702f plays in the t06 take before the cut).

## Question for the owner

**Seven new narrator lines** and **four new takes plus two changed** (t02_first_hour, t02b_first_hour_narrow, t06_anjali_inside, t04c and t04d; the batch Sulafat route for voicing).

## Episode text changes requested

None.
