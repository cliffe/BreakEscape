# ca08 trailer script, round 4 (After the click): an hour in someone else's account

Status: script, 28 Nov 2026. Not captured (two new takes, two changed), not voiced (seven new narrator lines), not rendered. Owner card: none yet. **For the full episode only (`ca08_after_the_click`); not for the `_defend` course page**, which has no attacker seat, so "First, you play the attacker" would break S3 there. Episode: `scenarios/ca08_after_the_click/scenario.json.erb` (SC; stages brief, play, flip, defend, debrief; `play.scene` "takeover-clock"). Checklist: `docs/video/recipes/ca-trailer-rules.md`, then `course-trailer.md`.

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
- Settlement email framed to subject, From, To, 15:08 and the first sentence only; the "Remittance_advice.pdf" chip may stay (it carries no detail and is the one cue on screen that the email is about payment).
- The lesson shot is framed so Anjali's bubble text is at least 32 output px.
- Anjali's chat bar (text 24 px, below 32) is masked by an opaque full-width band in the edit in every aspect, and her line is burned as three caption cues split at her silences.
- Probe facts of 28 Nov override anything earlier about the hour panel (656 px wide, 654 to 780 tall, scrolls), the end panel, Anjali's line (an ink line in person-chat, second after 2211702f, shown in the chat bar) and the settlement card geometry.
- Measured-clip budget (M17): office in at take 7.116, hour_c, landed and hour_b at 7 beats; n6's short tail is an accepted exception.

## Shape

Niamh's hook: half the floor locked out. The open card. The topic over Hana's screen as the stranger first sees it. Red card: you're in Hana's account. Three moves in her hour (read her mail; hide the replies and swap the bank details; copy the claims folder while she sees nothing), then the end panel: the whole hour, and nobody rang IT. Anjali says what a trusted account is worth to whoever is inside. Blue card: you are Ayaan, caught by the same page. His inbox, and the settlement email he never wrote. Darren's screen locks and he tells Anjali; the narrator gives the lesson over her reply. Close with the "only" line and the CTA.

**Bookend.** The hook (Niamh: half the floor locked out) and the office (Darren locked out of his screen) both show what an unreported account turns into. The hour between is the quiet before it. The Hana-seat replay is skipped; the blue card, n5 and the From line carry that Ayaan is a second account.

Seats: `full` for hook, open, topic; `attack` for red_card to landed (tab ATTACKER; S3 holds: the learner takes the stranger's actions in the first hour); anjali_inside `full`; the flip join runs from anjali_inside into blue_card; `defend` for blue_card to triage_card (tab DEFENDER); `full` for office, lesson, close.

Chips (edit labels, not game text): SERVICE DESK (hook), THE FIRST HOUR (topic, hour_a to landed; the play step's own `stepLabels.play`), TRAINING ROOM (anjali_inside, office, lesson), AYAAN'S INBOX (triage_list, triage_card).

## Shot table

All cuts after the open sit on the beat grid (table under Music). Hook and open are cut by voice; the open ends on beat 14. Take times are the take's own clock; `hour-up` is the mark when the scene is up.

| Time (s) | Shot (length) | On screen | Narrator (VO) | Game voice |
|---|---|---|---|---|
| 0.00 to 2.80 | hook (2.80) | t01_niamh_hook in 3.12, out 5.92 · SERVICE DESK · Niamh's person-chat portrait; the bar masked (it prints "Proper pain when it happens.", never heard) and sentence 1 burned, shown 0.0 to 2.75 · **valid** | none | Niamh: "Half the floor was locked out of a system earlier." (8619ed72, sentence 1) |
| 2.80 to 9.29 | open (6.493, beat 14) | Title: After the click / Quayholt Insurance | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." cue 3.00, 5.112 s, tail 1.18 | none |
| 9.29 to 14.53 | topic (5.239, 8 beats) | t02_first_hour, hour-up + 0.3 to + 5.539, nothing pressed · THE FIRST HOUR · the panel at 14:52 in its starting layout: heading "The first hour", Hana Novak, "In a claims meeting, phone face down", her line "14:52. The sign-in page asked me twice. Odd. Late for the meeting.", clock 14:52, "60 min", the action list. Inset I1 from 0.2 · **new take** | **t1** "One fake sign-in page hands a stranger her account." cue 9.49 | none |
| 14.53 to 18.46 | red_card (3.929, 6 beats) | attack chapter card, title only: "You're in Hana's account", tab ATTACKER | **v2** "First, you play the attacker." cue 14.73, 2.400 s, tail 1.33 | none |
| 18.46 to 22.39 | hour_a (3.929, 6 beats) | t02_first_hour, act-read − 1.31 to + 2.619: the cursor hovers "Read her recent mail" from shot 0.51, click at shot 1.31 (19.77); clock 14:57 "55 min", Hana's line "Still in the meeting." held 2.62 s. Layout switches from starting to after-read at the click. The log's note "Two more things to do." is out of every inset. Inset I2 from 1.35 | **n1** "She's in a meeting. Read her mail." cue 18.66 | none |
| 22.39 to 26.97 | hour_b (4.584, 7 beats) | t02_first_hour, act-rule − 1.31 to + 3.274: hover from 0.51, click "Add a mailbox rule: replies and security notices skip the inbox" at shot 1.31 (23.70, beat 36; log note "Replies skip the inbox."), hover from 1.82, click "Reply in the settlement thread with new bank details for the excess due on the claim" at shot 2.62 (25.01, beat 38; note "New bank details sent."), clock 15:12 held 1.96 s (about 2.0 s). Layout goes to full height at the rule click. Inset I3 from 1.31 | **n2** "Hide the replies. Swap the bank details." cue 22.59 | none |
| 26.97 to 31.56 | hour_c (4.584, 7 beats) | t02_first_hour, act-copy − 1.31 to + 3.274 (the take's scroll target is set in the 0.4 s gap before the shot): click "Copy the claims folder from the shared drive" at shot 1.31 (28.28, beat 43); clock 15:32 "20 min", status "Back at her desk", log rows "15:20 Hana is back at her desk." and "15:32 Copy the claims folder from the shared drive / Client records.", her line "Nothing odd in my inbox." Inset I4 1.5 to 3.0, I5 3.0 to the out | **n3** "Copy the claims folder. She sees nothing." cue 27.17 | none |
| 31.56 to 36.14 | landed (4.584, 7 beats) | t02_first_hour, end-up + 0.1 to + 4.684 · the end panel cropped to the heading "You had the whole hour in Hana's account.", the six counters (Minutes in the account 60, Messages sent in her name 1, Systems reached 1, Records copied 1, Ways back in 1, Hana rang the desk at never) and the line "Real cases often run over days of quiet reading, not one hour." The buttons "Go again" and "Take Hana's seat" and the end panel's close X are patched in all three aspects (framing) · **new take** | **n4** "And nobody rang IT." cue 31.76 | none |
| 36.14 to 45.97 | anjali_inside (9.824, 15 beats) | t06_anjali_inside, in = audio start + 0.085, out = in + 9.824 (her speech runs 0.200 to 9.376 in the shot at -40 dB, so the tail is 0.45 s; the clip decodes to 9.68 s from its own start, so the last 0.23 s of the shot is the take's picture with no clip audio; the chat menu does not appear until in + 10.1) · TRAINING ROOM · Anjali's person-chat portrait; the chat bar masked by the opaque band (framing) and her line burned as three caption cues (see Captions) · **new take** | none | Anjali: "To whoever's inside, a trusted account is one its own colleagues won't question, and the quiet between the click and the report is when they spend it." (eaef20ca, 9.744 s) |
| 45.97 to 49.24 | blue_card (3.274, 5 beats) | flip join (12 to 16 frames inside the shot), then the defend chapter card, title only: "You are Ayaan", tab DEFENDER | **n5** "Ayaan clicked it too." cue 46.17 | none |
| 49.24 to 53.17 | triage_list (3.929, 6 beats) | t04_ayaan_inbox 1.80 to 5.729 · AYAAN'S INBOX · the six rows (list column only: rows, no tab strip); "0 of 6 sorted" (y 113) and the team counter (y 133 to 157) are outside the window or patched; nothing opened · **valid** | **v8** "Six things turn up in his inbox." cue 49.44, 2.472 s, tail 1.26 | none |
| 53.17 to 57.76 | triage_card (4.584, 7 beats) | t04c_settlement, card-open − 0.5 to card-open + 4.084 · the pane reads "Select a message to read it." for 0.5 s, then the "Your settlement payment" row (row 2; no row opens selected) opens the email. Framed to the subject, From (Ayaan Warsame), To, Time 15:08, the chip "Remittance_advice.pdf", "Hello," and the first sentence "We're ready to settle your claim." Everything after "claim." (the rest of line 1, lines 2 onwards, the sign-off), the verdict cards (start y 564) and the counters is out of frame or patched flat in every aspect (framing). Cursor parked on the list; no verdict hovered or pressed · **changed take** | **v10** "Which ones say someone else is using his account?" cue 53.67 (as the card opens), 3.168 s, tail 0.92 | none |
| 57.76 to 62.34 | office (4.584, 7 beats) | t05_machine_out 7.116 to 11.70 · TRAINING ROOM · Darren walks to Anjali; his bubble (up from take 7.29, shot 0.17) shows "My screen's locked me out / and a shared folder won't / open. If someone's in my", which is the whole of sentence 1 and the first words of sentence 2. Bubble kept as the caption (text 48 px at scale 2); no burned caption. Darren's voice from shot 0.88 (take 8.00), his last word ends at shot 4.37 (take 11.48) · **valid footage** | none | Darren: "My screen's locked me out and a shared folder won't open." (1119ebe8, sentence 1) |
| 62.34 to 64.96 | lesson (2.620, 4 beats) | t05_machine_out 17.40 to 19.936 (2.536 s, the take's last frame), then the last frame held 0.084 s (2 to 3 frames; Darren and Anjali are idle there, confirm in the dry run) · TRAINING ROOM · Darren's bubble has gone (it ends at take 17.35, before the in point), so no unvoiced text is up. Darren is back in his seat at the left, Anjali stands at the top wall; her bubble "Thank you. We can shut that account down before it gets past your machine." stays up to take 19.05 (shot 1.65), no voice under the narrator (A10 audio ended 16.42, D1 16.50) · **valid footage** | **n6 (the lesson)** "Report it straight away." cue 62.54 | none |
| 64.96 to 74.61 | close (9.65) | `ca-close`, two stages. Stage 1 (0 to 6.05): the fixed line as `ca.only` and "Also inside:" with chips "Leave the device as it is" and "Reporting your own slip"; stage 2 (6.05 to 9.65): name "After the click", tagline "Play the attack · Learn to stop it", plate "Learn on Hacktivity.co.uk". Explicit `ca.timing` (M13 probe 2: slide_end 0.4, shrink_end 0.8, text 0.8, url 0.9, tag 1.0) | **only** (batch clip, cue +1.0 = 65.96) "The only security awareness training where you play the attacker first." then **cta** (batch clip, +6.25 = 71.21) "Learn on Hacktivity.co.uk." Both `onCard: "hide"` | none |

**Total 74.61 s**: 2.80 + 6.493 + 5.239 + 3.929 + 3.929 + 4.584 + 4.584 + 4.584 + 9.824 + 3.274 + 3.929 + 4.584 + 4.584 + 2.620 + 9.65. Inside 70 to 75 s with 0.39 s spare. Hook 2.80 s (limit 5.0). The lesson is the only shot at the take's limit; if a dry run shows movement in the held frames, end the lesson at take 19.936 (2.536 s) and let the close start 0.084 s ahead of beat 99 (the music start stays 41.31).

**Close timing.** `only` starts at +1.0 s, when its words are on the card (`ca.timing` text 0.8). It ends at 5.752; the stage split is 6.05 (0.30 s clear); `cta` cues at 6.25 and ends 9.298; tail 0.35 s to the 9.65 s end. The batch ceilings: `only` 5.85 s from its cue to the split, `cta` 3.15 s from its cue to the end less 0.3 s tail. Fallback if either grows: `only_b` / `cta_c` spares, else one beat from `landed`.

## Narrator fit (M3, M17)

Measured: v1, v2, v8, v10 (`~/video-takes-local/ca08/vo/Sulafat_v2/trim/`); `only` 4.752 s and `cta` 3.048 s (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`). NEW lines are estimates. The paper gate is words x 0.57 s (rate read) and words x 0.495 s + 0.3 s per stop (stops read); the real estimate uses the measured Sulafat pace of about 0.41 s a word (range 0.29 to 0.54; `docs/video/ca_final5_vo_measured.json`). Cue = shot start + 0.2 unless stated. M17: the measured lines are re-timed to the fewest whole beats giving 0.2 s lead, the clip and at least 0.8 s tail.

| Line | Text | Words / stops | Rate read | Stops read | Real est. (range) | Slot (shot) | Need on paper (0.2 + read + 0.3) | Slack on the real estimate |
|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | measured | | | 5.112 | 6.493 | 5.61 | 1.18 tail |
| **t1** | One fake sign-in page hands a stranger her account. | 9 / 0 | 5.13 | 4.46 | 3.7 (3.0 to 4.9) | 5.239 | 5.63 | 1.34 tail (0.14 at the worst read) |
| v2 | First, you play the attacker. | measured | | | 2.400 | 3.929 | 2.90 | 1.33 tail |
| **n1** | She's in a meeting. Read her mail. | 7 / 1 | 3.99 | 3.77 | 2.9 (2.2 to 3.6) | 3.929 | 4.49 | 0.83 tail (0.13 at the worst read) |
| **n2** | Hide the replies. Swap the bank details. | 7 / 1 | 3.99 | 3.77 | 2.9 (2.2 to 3.6) | 4.584 | 4.49 | 1.48 tail |
| **n3** | Copy the claims folder. She sees nothing. | 7 / 1 | 3.99 | 3.77 | 2.9 (2.2 to 3.6) | 4.584 | 4.49 | 1.48 tail |
| **n4** | And nobody rang IT. | 4 / 0 | 2.28 | 1.98 | 1.7 (1.2 to 2.2) | 4.584 | 2.78 | 2.68 tail |
| **n5** | Ayaan clicked it too. | 4 / 0 | 2.28 | 1.98 | 1.7 (1.2 to 2.2) | 3.274 | 2.78 | 1.37 tail |
| v8 | Six things turn up in his inbox. | measured | | | 2.472 | 3.929 | 2.97 | 1.26 tail |
| v10 | Which ones say someone else is using his account? | measured | | | 3.168 | 4.584 (cue 0.5) | 3.97 | 0.92 tail |
| **n6** | Report it straight away. | 4 / 0 | 2.28 | 1.98 | 1.8 (1.2 to 2.2) | 2.620 | 2.78 | 0.62 tail (0.22 at the worst read) |
| only + cta | batch | measured | | | 4.752 + 3.048 | 9.65 | see Close timing | 0.35 tail |

**M3 on paper fails for t1 (needs 5.63 against 5.239), n1 (4.49 against 3.929) and n6 (2.78 against 2.62).** All three pass on the measured pace, and M3 accepts a real read that is faster than the paper read when the transcript matches and it sounds unhurried. The longest clip each slot takes with a 0.3 s tail: t1 4.74 s, n1 3.43 s, n6 2.12 s. A voiced clip over that is re-rolled once, then swapped for its reserve (never trimmed). If a reserve is still over: t1's shot takes one more beat (topic 9 beats, 5.894 s) and landed gives one up (6 beats, 3.929 s, the end panel still holds for reading); n1's shot takes one more beat (hour_a 7 beats) and hour_c gives one up (6 beats, the click stays at shot 1.31). Both moves keep the total at 74.61 s. This is a recorded exception (below), not a pass.

**Reserve lines (M4)**, gated in the same slots: t1 "A fake sign-in page hands over her account." (8 / 0, needs 5.06); n1 "In a meeting. Read her mail." (6 / 1, needs 3.92); n2 "Hide the replies. New bank details." (6 / 1, needs 3.92); n3 "Copy the folder. She sees nothing." (6 / 1, needs 3.92); n4 "Nobody rang IT." (3 / 0, needs 2.21); n5 "Ayaan was caught too." (4 / 0, needs 2.78); n6 "Report it now." (3 / 0, needs 2.21).

**Clearances around cast lines.** Hook: Niamh's sentence ends 5.716 in the take, out 5.92 (0.2 s after); v1 starts at 3.00 in the edit (0.40 s clear). t1 to n4 have no cast voice under them. n4 ends by about 33.5; Anjali's speech starts at 36.34 (2.8 s clear). Anjali's speech ends 45.52; n5 starts 46.17 (0.65 s clear). v10 ends by 56.84; Darren's voice starts 58.64 (1.80 s clear). Darren's last word ends at shot 4.37 (take 11.48); the cut is 0.22 s after it and 0.13 s before A10's bubble first shows (take 11.83). n6 starts 62.54, after both barks ended (A10 audio 16.42, D1 16.50; in at 17.40): 0.9 s clear of any cast voice. No narrator while verdict cards are in frame: they are out of the 16:9 window and patched in 9:16 and 1:1 for the whole triage_card shot.

**Office cut, measured on the take file** (`t05_machine_out.trimmed.mkv`, silencedetect -40 dB, d 0.1 and 0.2): speech 7.998 to 11.483; a 48 ms blip at 11.723 to 11.771; sentence 2 starts 12.160; A10 bubble marker 11.854 (first visible frame 11.833). D1 sentence 1 ends at 11.48. Out 11.70 is 0.22 s after the last word (gate 0.15), 0.13 s before the A10 bubble and before the blip, so no fade is needed. In 7.116 (7 beats before the out) shows Darren walking in with his bubble up from shot 0.17. For a re-take the A10 bubble lands about 4.2 to 4.4 s after the D1 audio starts; set the out from the new take's own silencedetect and bubble marks.

**Accepted tails under 0.8 s:** v10 0.92 passes; below 0.8 are n6 0.62 (estimate; CA0 accepts, exception 8), Anjali's cast line 0.45 (to the cut) and the close 0.35. The lesson cannot grow (the take file ends at 19.936 s); a t05 re-take with a 2 s longer final hold would give n6 a full 0.8 s tail and is the fix if the voiced n6 reads over 1.6 s.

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
| Anjali | three burned cues over the band (exception 7); cue table below |
| n5 | "Ayaan clicked it too." [21] |
| v8 | "Six things turn up" [18] / "in his inbox." [13] |
| v10 | "Which ones say someone" [22] / "else is using his account?" [26] |
| Darren | the game's bubble (M11), no trailer caption |
| n6 | "Report it straight away." [24] |
| only, cta | on the card, `onCard: "hide"` |
| Card titles | "You're in Hana's account" [24]; "You are Ayaan" [13] |
| Chips | "Also inside:" [12]; "Leave the device as it is" [25]; "Reporting your own slip" [23] |

**Anjali cue table (eaef20ca).** Text from the line's sidecar (`tts_cache/ca08_after_the_click/eaef20cacca978a054efe527f35e8f3e.json`). Shot time is clip time minus 0.085 (the in-point offset). `silencedetect` at -40 dB (d 0.1 and 0.15) on the clip: speech 0.285 to 1.745, 1.932 to 5.098, 5.743 to 8.236, 8.526 to 9.461; pauses 1.745 to 1.932, 5.098 to 5.743 and 8.236 to 8.526; a 0.14 s dip at 7.03 to 7.17 appears only at d 0.1 and is not a cut. Each cue changes in the middle of its pause; the first starts at her first word and the last ends 0.12 s after her last. The 0.25 s between cues does not apply (cast line, one continuous voice).

| Cue | In (shot s) | Out (shot s) | Caption (lines at most 28 characters) |
|---|---|---|---|
| A1 | 0.20 | 1.75 | "To whoever's inside," [20] |
| A2 | 1.75 | 5.34 | "a trusted account is one" [24] / "its own colleagues" [18] / "won't question," [15] |
| A3 | 5.34 | 9.50 | "and the quiet between" [21] / "the click and the report" [24] / "is when they spend it." [22] |

In the edit (shot start 36.14): A1 36.34 to 37.89, A2 37.89 to 41.48, A3 41.48 to 45.64. A3 is 67 characters in 4.16 s (16.1 a second), slower than A2 (16.5). Boundary check: the pauses come from the energy envelope, not a transcript, and the word at each side of a pause is inferred from the punctuation (after "inside,", after "question,"). Listen to the take at each boundary before the edit; if a cue splits a phrase, move the words, not the time.

M18: the hour panel's changing text sits above the caption footprint (the lowest 26% of the frame) at the take's scroll target; the end panel (y 389 to 731 in the take) is above it in 16:9. Check one still per hour shot per aspect; if a caption overlaps an inset, that shot takes `voPos: "top"`.

## Framing, scale and insets (M1, M2, M14, M15, M18)

**Hour panel facts (probe, 1920 x 1080 source).** `.epr-tc-root` is 656 wide (x 632 to 1288) inside a 720 px bezel (x 600 to 1320). Root height is 654 at the start, 716 after read, 780 after the rule (its `max-height` min(92vh, 780)), then it scrolls: scrollHeight 868 after the reply, 974 after the copy, 1040 after the phone. The bezel is centred and grows from y 159 (761 tall) to y 96 (887 tall) after the rule. The game focuses the next action button after each click, which moves scrollTop (30 after the reply, 86 to 102 after the copy and phone). At scrollTop 0 after the reply the copy button sits at about y 915 to 958 while the scrolling area ends at about y 926, so it is mostly clipped. The panel is text at 16 source px; no narrow take can cap it below 656 without a font change, and font injection is not used.

**Layouts and what each shot shows.** topic: starting layout (panel top about y 182, 64 px lower than full height); hour_a: after-read layout (about 32 px lower than full height); hour_b: after-read until the rule click, then full height (top at y 150); hour_c: full height with the take's scroll target; landed: end panel.

**Take rule (scroll).** From the `hour-up` mark a `scroll` listener on `.epr-tc-root` holds `scrollTop` at the target value, so the game's focus scroll inside a click handler is undone before the next paint and no frame shows the jump. The target is 0 from `hour-up` to the end of hour_b. In the 0.4 s gap after hour_b's out point the target becomes the smallest value that shows the copy button whole (about 32; take it from the button box with 6 px clear) and stays there to the end of hour_c, with the heading row partly hidden as in the game's own after-reply frame. The take marks `scroll_target` (the value) and `scroll_off` for any captured frame whose scrollTop differs from the target (there should be none). Every box mark (root, bezel, Hana block, clock row, log rows, the close X, the copy, phone and reset buttons) is recorded in the layout and scroll state of that moment. All hover and click actions use pointer coordinates from those boxes (`page.mouse`), never `click(selector)`, which scrolls the element into view on its own. After hour_c's out the hold is released so the game's own scroll can bring the phone and reset buttons into view; the end panel does not scroll.

**Positions.** Insets use these probe-frame rectangles until the dry run's boxes replace them (use the recorded element boxes, padded 6 px). Positions in the full-height and after-read layouts are those of the probe frames `_02_hour_up`, `_03_after_read`, `_05_after_reply`.

**16:9.** Every hour shot is scale 1, window the whole frame (the bezel is 720 wide and 887 tall at most, the content to read lies above y 800), plus per-beat insets at scale 2 (output text 32 px). An inset is a live crop of the take's frame, 540 source px wide or less (I1 and I2 are 620 wide in 16:9 only, so "60 min" and "55 min" reach the viewer), so the same rectangle serves 16:9, 1:1 and 9:16. At scale 2 an inset is 1080 px wide, wider than the 600 px black margin beside the panel, so in 16:9 it sits over the panel (x 420 to 1500), below the content it magnifies where that is free and clear of the caption footprint (output y 799 to 1080); in 9:16 and 1:1 it fills the width. Every 16:9 and 1:1 inset ends above y 799.

**Inset table (all insets).** Source rectangles are in the 1920 x 1080 take frame, in the layout named. `from` and `to` are shot seconds. `at` is the output top-left in that aspect's frame (16:9 1920 x 1080, 9:16 1080 x 1920, 1:1 1080 x 1080). The 9:16 and 1:1 `at` values are layout rectangles to **confirm in dry run**.

| Id | Shot (layout) | Aspect | Source rectangle (x, y, w x h) | Scale | Output text px | From to (s) | `at` (output px) | Carries |
|---|---|---|---|---|---|---|---|---|
| I1 | topic (starting) | 16:9 | x 646 to 1266, y 362 to 472 (620 x 110) | 2 | 32 (clock 64) | 0.2 to 5.239 | x 340, y 500 | Hana's line (32 px), clock "14:52" (64 px) and "60 min" at x 1218 to 1262 (confirm its size in dry run) |
| I1 | topic | 9:16, 1:1 | x 646 to 1186, y 362 to 472 (540 x 110) | 2 | 32 (clock 64) | 0.2 to 5.239 | 9:16 x 0, y 140; 1:1 x 0, y 500 | Hana's line and the clock "14:52"; "60 min" stays in the panel at 16 px as context |
| I2 | hour_a (after-read) | 16:9 | x 646 to 1266, y 332 to 482 (620 x 150) | 2 | 32 | 1.35 to 3.929 | x 340, y 490 | "Still in the meeting." (32 px), clock 14:57 and "55 min", the log label "Read her recent mail"; it stops above the note "Two more things to do." (about y 485; confirm) |
| I2 | hour_a | 9:16, 1:1 | x 646 to 1186, y 332 to 482 (540 x 150) | 2 | 32 | 1.35 to 3.929 | 9:16 x 0, y 140; 1:1 x 0, y 490 | same without "55 min" |
| I3 | hour_b (full height) | 16:9, 1:1 | x 720 to 1260, y 478 to 640 (540 x 162) | 2 | 32 | 1.31 to 4.584 | 16:9 x 420, y 470; 1:1 x 0, y 470 | the rule row ("Replies skip the inbox.") from 1.31 and the reply row ("New bank details sent.") from 2.62; row labels 32 px; the clock row stays visible above the inset |
| I3 | hour_b | 9:16 | x 720 to 1260, y 478 to 640 | 2 | 32 | 1.31 to 4.584 | x 0, y 140 | same |
| I4 | hour_c A (full height, scroll target s) | 16:9, 1:1 | x 646 to 1186, y 228 − s to 420 − s (540 x 192) | 2 | 32 | 1.5 to 3.0 | 16:9 x 420, y 400; 1:1 x 0, y 400 | status "Back at her desk", "Nothing odd in my inbox." (32 px), clock 15:32 |
| I4 | hour_c A | 9:16 | same | 2 | 32 | 1.5 to 3.0 | x 0, y 140 | same |
| I5 | hour_c B (full height, scroll target s) | 16:9, 1:1 | x 646 to 1186, y 634 − s to 746 − s (540 x 112) | 2 | 32 | 3.0 to 4.584 | 16:9 x 420, y 420; 1:1 x 0, y 420 | the rows "15:20 Hana is back at her desk." and "15:32 Copy the claims folder from the shared drive / Client records." with their times (the time column is x 656 to 695) |
| I5 | hour_c B | 9:16 | same | 2 | 32 | 3.0 to 4.584 | x 0, y 140 | same |
| I6 | landed | 9:16, 1:1 | x 646 to 1186, y 395 to 437 (540 x 42; the heading measures x 658 to 1136, 478 px, so it fits) | 2 | 48 (24 px source) | 0.2 to 4.584 | 9:16 x 0, y 140; 1:1 x 0, y 40 | the heading "You had the whole hour in Hana's account." |
| I8 | lesson | 9:16 | x 790 to 1245, y 135 to 270 (455 x 135) | 2 | 48 | 0.0 to 1.65 | x 85, y 140 | Anjali's bubble |
| I8 | lesson | 1:1 | x 790 to 1245, y 135 to 270 (455 x 135) | 2 | 48 | 0.0 to 1.65 | x 85, y 10 | the bubble, over its own spot in the 1:1 window (bubble at window x 555 to 998, y 138 to 265); Darren (window x 185 to 260, y 565 to 735) stays clear |

With s about 32, I4 is y 196 to 388 and I5 y 602 to 714. Hour_c shows inset A, then inset B at 3.0 s (not together). I7 (a second copy of Darren's bubble) is not used: at 1.125 the 9:16 office window already shows the bubble at output scale 2 (text 48 px). Landed in 16:9 has no inset: it is the scale-2 window itself.

**Landed window, 16:9.** Scale 2, window x 480 to 1440, y 281 to 821 (960 x 540); the end panel is x 632 to 1288, y 389 to 731, heading 24 px source (48 output), counters 16 px (32). The buttons "Go again" and "Take Hana's seat" (y 677 to 719) sit inside that window, so patch x 640 to 1280, y 668 to 724 in the panel's own colour, sampled from the frame (**confirm in dry run**). The end panel's close X (x 1246 to 1272, y 352 to 377) is inside this window and is patched with the X patch below.

**9:16** (zoom 0.5625, 1.125 or 1.6875; windows 1080, 540 or 360 source px wide). The panel is 656 wide, so the whole panel is 0.5625 (window x 480 to 1560 holds the bezel, 1080 source px at one output px each, M14), which gives 16 px text; no point rests on it. Each must-read item is an inset at scale 2 (the inset table, all 540 source px wide or less, 1080 output) over the 0.5625 panel: the window (1080 x 1080 source, y 0 to 1080) placed at output y 840 to 1920 as context, the inset at output y 140, above the caption footprint (y 1421 to 1920). 1.125 (window 540 wide) is not used on the hour shots: a 540 window shows only the middle of the 656 panel and clips the long rule and reply labels. Landed uses the 0.5625 panel plus inset I6 on the heading. The counters cannot be magnified: a counter row spans 604 source px (label at x 658, value column x 1230 to 1260), which is 1208 px at scale 2, wider than the 1080 frame. In 9:16 and 1:1 the counters therefore stay at 16 px in the panel as context, and the two points that matter reach a muted viewer as the heading (I6) and the n4 caption "And nobody rang IT.".

**1:1.** Scale 1, window x 420 to 1500 (1080 square, y 0 to 1080 holds the bezel), with the same insets at scale 2 (inset table).

**Close X patches (1:1 and 9:16; 16:9 keeps the X as part of the unchanged game frame).** The kiosk's red close X is in frame on every hour shot, so it is patched from its recorded box (the `scroll_set` marks hold it per layout), padded 6 px, flat in the colour sampled beside it. Expected rectangles from the probe, per layout: starting and after-read (topic, hour_a, and hour_b before the rule click): x 1235 to 1285, y 195 to 260; full height (hour_b after the click, hour_c): x 1235 to 1285, y 150 to 205 (X about y 166 to 191); end panel (landed, all three aspects): x 1230 to 1290, y 336 to 393 (X x 1246 to 1272, y 352 to 377). Hour_b uses the union x 1235 to 1285, y 150 to 260 for the whole shot. The hook's X is patched separately (framing table).

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 1 (whole chat frame); Skip and X stay | 1.125 on the portrait and the bar | 1, close X patched (x 1850 to 1920, y 0 to 70; **confirm in dry run**) |
| topic, hour_a, hour_b, hour_c | 1 plus inset at 2 | 0.5625 panel plus inset at 2, X patched | 1 plus inset at 2, X patched |
| landed | 2 on the landed window above, buttons and X patched | 0.5625 plus inset I6 at 2, X patched | 1 plus inset I6 at 2, buttons (x 640 to 1280, y 668 to 724) and X patched |
| anjali_inside | 1, band over the bar, three burned cues | 1.125, source window x 1090 to 1630, y 30 to 990 (her head at x 1215 to 1455 from y about 40; Skip, at x 1383 to 1557 and y 977 to 1037, sits under the band), band, three burned cues | 1, source window x 480 to 1560, y 0 to 1080 (portrait and bar fit), band to y 1060, three burned cues |
| triage_list | 2, window x 500 to 1460, y 175 to 715 | 1.125 on t04b, source window x 600 to 1140, y 120 to 1080, team counter patched (y 112 to 148), rows only | 2, window x 500 to 1040, y 175 to 715 |
| triage_card | 3, window x 790 to 1430, y 170 to 530, patches P1 and P2 | 1.125 on t04d, source window x 600 to 1140, y 120 to 1080 (the t04b column; **confirm on t04d**), team counter patched (y 112 to 148), P1/P2 equivalents from the end of "claim." to the pane's bottom | 2, window x 828 to 1368, y 165 to 705, patches P1, P2 and P3 |
| office | 2, window x 400 to 1360, y 230 to 770 (bubble x 522 to 930, y 240 to 368; Darren, Anjali, the player) | 1.125 on x 480 to 1020, y 100 to 1060 (the bubble at output scale 2) | 2, window x 400 to 940, y 240 to 780 |
| lesson | 2, window x 282 to 1242, y 130 to 670 (Anjali's bubble x 795 to 1238, y 138 to 265; Darren seated x 430 to 500, y 565 to 670, head and shoulders) | 0.5625 whole room, source window x 240 to 1320, y 0 to 1080, placed at output y 420 to 1500, plus the I8 inset above it (output y 140 to 410) | 1 whole room (source x 240 to 1320, y 0 to 1080) plus I8 at x 85, y 10 |

**Settlement patches (flat, in the reader pane's one colour, which hides them).** P1: x 1072 to 1400, y 376 to 400 (the rest of body line 1 after "claim."). P2: x 830 to 1400, y 400 to 545 (body lines 2 to 4 and the sign-off). P3 (1:1 only): x 828 to 1368, y 545 to 705 (the verdict row, which starts at y 564). In the 16:9 window (y 170 to 530) the verdict cards and counters are below the edge; the team counter (y 133 to 157) and "0 of 6 sorted" (y 113) are above it. The chip "Remittance_advice.pdf" (x 836 to 1068, y 286 to 339) stays. Frame check: nothing after "claim." is readable in any aspect, including the rest of its own line, and no verdict card or counter shows.

**Anjali band (all aspects).** The chat bar is translucent and her portrait runs down behind it, so a patch of one colour would show as a slab. The edit covers the whole bar with an opaque band: full width of the output window, from the bar's measured top edge (about y 848; measure it on the t06 frame at in + 0.1) to y 1060 (the frame's black border), filled with the bar's own darkest colour. The band also hides the Skip button, so no separate Skip patch is used. The three burned cues sit on the band. In 9:16 the band runs from y 848 to the window's bottom (y 990).

**Text sizes.** The world bubble's text is about 24 source px (line pitch 36), so it is 48 px at scale 2 and meets the 32 px floor in 16:9 and in the 1:1 office window; the 9:16 and 1:1 lesson shots use the scale-2 bubble inset (text 48 px) and the 9:16 office shot shows the bubble at output scale 2. Anjali's chat bar text is 24 px at scale 1, below 32, so it is covered by the band and burned as cues (exception 7).

## Exceptions recorded

1. **Hook bar mask.** Niamh's line is two sentences and only the first is heard; the bar prints both. The bar is masked and sentence 1 burned, against M11's no-mask default.
2. **Darren's bubble.** In the office shot the bubble shows sentence 1 and the first words of sentence 2 ("If someone's in my"), and sentence 1 only is heard. Kept as the caption; the partial words are the tie to the account and sit under no narrator.
3. **M3 on paper** for t1, n1 and n6, as above.
4. **Anjali's line out of game order.** eaef20ca plays after the defend half in the game (not-caught branch). The trailer puts it after the hour as the host's comment on what the stranger did. The words are true of the hour shown.
5. **Beat grid (M10).** The hook and the open are cut by voice; the open ends on beat 14, so every later cut is on the grid. The only off-grid points are the open's start (2.80, beat 4 at 2.74, +0.06) and the close end (74.61, beat 114 at 74.78).
6. **Anjali's tail.** Out is in + 9.824. Her speech ends at shot 9.376, so the tail is 0.45 s, over the 0.3 s gate. The clip decodes to 9.68 s from its own start (shot 9.595), so the last 0.23 s has no audio from the clip; the take's picture holds the same chat frame until the menu at in + 10.1.
7. **Anjali's bar band.** The bar's text is 24 px, below the 32 px floor (M18), so in all three aspects the bar is covered by an opaque band and the line burned as three cues split at her silences, against M11's no-mask default and as the hook's bar is masked (exception 1). The words are the whole line, which is heard in full.
8. **n6 tail.** The lesson shot is capped by the take (ends 19.936 s), so n6's tail is 0.62 s on the real estimate, under M17's 0.8 s (CA0 accepts). Its gate still holds (clip at most 2.12 s).
9. **T7 on Darren's line.** Darren's line is a statement, not a question. His bubble's "If someone's in my" sets it up, and Anjali's "We can shut that account down" bubble with n6 answers it, so the loop closes in the office.

## Truth check (T11)

- t1: Hana's line "14:52. The sign-in page asked me twice." (`play.params.hana.openingLine`); the brief "a colleague's sign-in page asked her twice" and "you sit in the stranger's chair" (`strings.brief`); the play stage "You are the stranger, signed in as Hana Novak" (`strings.stages.play.text`).
- Red card: same play-stage text. v2: the play stage runs first (stages brief, play, flip, defend, debrief).
- n1: status "In a claims meeting, phone face down"; action "Read her recent mail" (`play.params`); "She's in a meeting" is her status.
- n2: actions "Add a mailbox rule: replies and security notices skip the inbox" and "Reply in the settlement thread with new bank details for the excess due on the claim" (`play.params.actions.rule`, `.reply`).
- n3: action "Copy the claims folder from the shared drive". "She sees nothing": the rule finished 15:02, before the reply's sign landed at 15:12, so it is hidden (`takeover-clock-model.js` `ruleHides`); back at 15:20 she has no pips and says "Nothing odd in my inbox." (`lines.quiet`).
- n4 and landed: end heading "You had the whole hour in Hana's account." and "Hana rang the desk at: never" (`play.params.end`, `.count`). "IT" is the episode's own word for the desk (the button reads "Tell IT now", SC lines 593 to 616); the counter in frame reads "the desk" and sits beside the line. The run read, rule, reply, copy, phone, reset ends at 15:52 with no ring.
- Anjali: `anjali_rao.ink` hub, not-caught branch, line 41 (eaef20ca), second after 2211702f.
- n5: SC line 504 (`flipPlay.landed`): "The same page had caught Ayaan Warsame too, and he told no one." The flip heading is "Now you are Ayaan, and it is just gone three" (`flipAftermath.heading`); his settlement email is in his Sent folder "sent while someone else was signed in as him" (`fa_sent`). The line does not cite Anjali's "Then you swap".
- v8: the inbox brief "Six things have turned up." v10: the defend set is signs that someone else is in the account (`strings.defendIntro`).
- triage_card: row "Ayaan Warsame, Your settlement payment, 15:08" and the opening "Hello, / We're ready to settle your claim." (`e8_sent_invoice`). The rest of the body (the new account, "keep this to yourself") is out of frame, so the trailer shows no copyable lure. The chip carries a file name only.
- n6: debrief "report it straight away" (SC line 62) and `strings.mondayCard`.
- Chips: "Leave the device as it is" (`conceptPanel` "First steps and recovery"); "Reporting your own slip" from `strings.noBlameLine` ("a colleague who reports their own slip is doing exactly the right thing").

## Takes

New: 2 (t02_first_hour, t06_anjali_inside). Changed: 2 (t04c_settlement, t04d_settlement_narrow). Valid: 4 (t01, t04, t04b with a check, t05). Dropped or obsolete: t02b_first_hour_narrow (never recorded; every 9:16 and 1:1 hour inset is a crop of t02, since `.minigame-game-container` already measures 720 px), t02_attack_run, t02b_builder_narrow, t03_anjali_flip.

| Take | Status | Entry state | Actions and marks | Feeds |
|---|---|---|---|---|
| t01_niamh_hook | **valid** | `--set kit_defend_done=true --set kit_attack_done=true` | as recorded 23 Nov; in 3.12, out 5.92 | hook |
| t02_first_hour | **new** | fresh game, `--set episode_e8_after_the_click_state={"done":["brief"]}` | open the kiosk on "Open the first hour", press; mark `hour-up`; install the scroll hold (target 0) and mark `scroll_set` with the boxes; hold 7.0 s, nothing pressed; hover "Read her recent mail" 0.8 s, click (`act-read`); hold 3.4 s; hover rule 0.8 s, click (`act-rule`); hold 0.5 s; hover reply 0.8 s, click (`act-reply`; 1.31 s after `act-rule`); hold 2.87 s; set the scroll target to the copy-button value (mark `scroll_target`); hover copy 0.8 s, click (`act-copy`; 3.67 s after `act-reply`); hold 4.5 s; release the hold; hover phone 0.8 s, click (`act-phone`), hold 1.0 s; hover reset 0.8 s, click (`act-reset`); mark `end-up` when `.epr-tc-end` renders; hold 6.0 s, press nothing. All pointer actions by coordinates. Mark every box in the layout of that moment (root, bezel, Hana block, clock row, log rows, X, buttons) and `scroll_off` for any frame whose scrollTop differs from the target. Assert the end heading and counters 60, 1, 1, 1, 1, never | topic, hour_a, hour_b, hour_c, landed (and every 9:16 and 1:1 inset) |
| t04_ayaan_inbox | **valid** (re-taken 28 Nov) | `{"done":["brief","play","flip"]}` | list 1.80 to 5.73 | triage_list |
| t04b_inbox_narrow | **valid, with a check**: its row 3 carries the old subject, and the 9:16 triage_list window holds all six rows, so re-take unless a frame check at 3.0 shows the current text | as t04 | list window | triage_list 9:16 |
| t04c_settlement | **changed** | as t04 | Start, list held 3.0 s, click row 2 "Your settlement payment" by coordinates (`card-open`), hold 6.0 s, cursor parked on the list; no verdict hovered or pressed. The shot starts at `card-open` − 0.5, so the placeholder "Select a message to read it." shows first. Frame check: nothing after "claim." readable in any aspect, including the rest of its own line | triage_card |
| t04d_settlement_narrow | **changed**, as t04c at 760 px | as t04 | same; mark the body's line wrap and the reader box so the patches start at the end of "claim." | triage_card 9:16 |
| t05_machine_out | **valid footage**; entry state `{"done":["brief","play","flip","defend"]}` plus `episode_e8_after_the_click_defend_complete=true`, `kit_defend_done=true`, `kit_attack_done=true`, `episode_e8_after_the_click_defend_percent=60` (`kit_quiet` is set when the kiosk opens) | as recorded | windows 7.116 to 11.70 and 17.40 to 19.936 (+0.084 s hold) | office, lesson |
| t06_anjali_inside | **new** | fresh game, `--set kit_defend_done=true` (kit_key_caught and kit_caught unset: the not-caught branch) | walk to Anjali, talk (the interact may need one retry); 2211702f "Left to run..." plays first (8.05 s, 0.58 s gap), then eaef20ca (9.665 s); marks `a-left-start/end`, `a-inside-audio-start/end` from silencedetect; frame mark for the bar's top edge at in + 0.1; close the chat before the menu (about 10.2 s after the eaef20ca audio start) | anjali_inside |

`BE_SPRITE=female_office_worker_v2` on every take that shows the room. Fresh game per take.

## Never on screen or spoken

The replay "What Hana did" and its outcome buttons; the "Hana rang the desk" branch; the flip's landed or missed line; "0 of 6 sorted" and the team counter; any verdict pressed or hovered in frame; the inbox feedback and result; the debrief; Anjali's caught-branch lines and her rehearsal; Niamh's second sentence; D1 sentences 2 and 3 as audio; the settlement body past "We're ready to settle your claim."; the end panel's "Go again" and "Take Hana's seat".

## Music and beat table

Gently Decaying Again (`PeaceFolk/Gently Decaying Again.mp3`, `gently_decaying_again_75.json`; 91.62 bpm, beat 0.6549 s, bar 2.620 s, the committed ca08 choice in `tools/video/edits/ca08_trailer_r1.json`). **Start 41.31 s (unchanged)**, `length` 74.61, `fade_out` 2.5, window 41.31 to 115.92 inside the 191.6 s file. Grid phase 0.124 s (beat k at 0.124 + 0.6549 k). The lift at 106.27 lands on the close start (beat 99, 64.96), the drop at 101.031 on beat 91 (59.72, 1.97 s into the office shot, under Darren) and the lift at 64.356 on beat 35 (23.05, 0.65 s into hour_b, while the cursor travels to the rule button; the rule click is on beat 36 at 23.70).

| Cut | Time | Beat | Beat time | Error |
|---|---|---|---|---|
| open | 2.80 | (4) | (2.74) | +0.06 (voice cut) |
| topic | 9.293 | 14 | 9.293 | 0 |
| red_card | 14.532 | 22 | 14.532 | 0 |
| hour_a | 18.461 | 28 | 18.461 | 0 |
| hour_b | 22.391 | 34 | 22.391 | 0 |
| hour_c | 26.975 | 41 | 26.975 | 0 |
| landed | 31.559 | 48 | 31.559 | 0 |
| anjali_inside | 36.144 | 55 | 36.144 | 0 |
| blue_card | 45.967 | 70 | 45.967 | 0 |
| triage_list | 49.242 | 75 | 49.242 | 0 |
| triage_card | 53.171 | 81 | 53.171 | 0 |
| office | 57.755 | 88 | 57.755 | 0 |
| lesson | 62.340 | 95 | 62.340 | 0 |
| close | 64.959 | 99 | 64.959 | 0 |
| split | 71.009 | 108.2 | | +0.16 off beat 108 (70.85) |
| end | 74.609 | 113.7 | | -0.17 off beat 114 (74.78) |

Clicks inside shots sit on beats: read click beat 30 (19.77), rule click beat 36 (23.70), reply click beat 38 (25.01), copy click beat 43 (28.28). The re-sum keeps the music start at 41.31: every cut lands on a beat of the same grid, so no shift is needed.

## New narrator lines to voice (exact text, Sulafat)

- **t1** "One fake sign-in page hands a stranger her account." (est. 3.7 s; range 3.0 to 4.9; gate 4.74)
- **n1** "She's in a meeting. Read her mail." (est. 2.9 s; range 2.2 to 3.6; gate 3.43)
- **n2** "Hide the replies. Swap the bank details." (est. 2.9 s; range 2.2 to 3.6)
- **n3** "Copy the claims folder. She sees nothing." (est. 2.9 s; range 2.2 to 3.6)
- **n4** "And nobody rang IT." (est. 1.7 s; range 1.2 to 2.2)
- **n5** "Ayaan clicked it too." (est. 1.7 s; range 1.2 to 2.2)
- **n6** "Report it straight away." (est. 1.8 s; range 1.2 to 2.2; gate 2.12)

Kept as voiced: v1, v2, v8, v10; batch `only` and `cta`. Not used: v1b, v1c, v9, v11, and v3 to v6. Cast lines all cached: 8619ed72, eaef20ca, 1119ebe8 (2211702f plays in the t06 take before the cut).

## Confirm in the dry run

The bar's top edge on the t06 frame (about y 848) and the band colour; the copy button's box and the scroll target (about 32), with I4 and I5 shifted by it; the I1 and I2 box edges (including the size of "60 min" and "55 min" in the 16:9 insets, and the note's top edge for I2); the X boxes per layout; the inset `at` values for 9:16 and 1:1; the t04d column, the body's line wrap and its patches; the 0.084 s hold on the lesson's last frame; the t04b row-3 subject.

## Question for the owner

**Seven new narrator lines** and **two new takes plus two changed** (t02_first_hour, t06_anjali_inside; t04c_settlement and t04d_settlement_narrow; the batch Sulafat route for voicing).

## Episode text changes requested

None.
