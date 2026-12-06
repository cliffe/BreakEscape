# ca08 trailer script, round 2 (After the click): an hour in someone else's account

Status: script, 28 Nov 2026. Not captured (three new takes, one changed), not voiced (seven new narrator lines), not rendered. Owner card: none yet. Episode: `scenarios/ca08_after_the_click/scenario.json.erb` (stages brief, play, flip, defend, debrief; `play.scene` "takeover-clock"). Checklist: `docs/video/recipes/ca-trailer-rules.md`, then `course-trailer.md`.

**Thread (T3):** a stranger signed in as a colleague spends a quiet hour in her account, and reporting straight away is what ends it.

**Lesson (T2):** n6 "Report it straight away.", with the why given once by Anjali (eaef20ca, "the quiet between the click and the report is when they spend it").

**Episode image (T9):** the first hour inside Hana Novak's account: the clock, her status, and one move at a time.

**T4 pair:** first half, the stranger replies in Hana's settlement thread with new bank details (hour_b). Second half opens Ayaan's "Your settlement payment" in his inbox, sent from his account by someone else (triage_card).

## Owner rules in force

Narrator VO sells start to finish (S1), the first half in the attacker's own words (S2), CA spoilers fine (S7) except scores, tallies ("0 of 6 sorted"), grades and the debrief. No narration over a cast line or while verdict buttons are in frame (M9). Chapter cards title only. The narration never says "kiosk". End on a living-office moment that closes its own loop (T7). "The only..." line late (S4), "Also inside" chips on the close (S5), CTA "Learn on Hacktivity.co.uk" (W3). M3 gate on both reads, 0.25 s between cues, 0.2 s clear of cast lines, 0.2 s lead, 0.3 s tail at least. Caption lines at most 28 characters. Whole-number output scales only (M1), less zoom on NPC chats (M2). No "Break Escape" on screen, no real case named, UK English, "Cyber Security" two words.

CA0 rulings used: Anjali's not-caught line eaef20ca may be used, taken from a not-caught take. The end-of-hour counters may be shown as the attack landing, framed as what the stranger got, never as a score.

## Shape

Niamh's hook: half the floor locked out. The open card. The topic over Hana's screen as the stranger first sees it. Red card: you're signed in as Hana. Three moves in her hour (read her mail; hide the replies and swap the bank details; copy the claims folder while she sees nothing), then the end panel: the whole hour, and nobody rang the desk. Anjali says what a trusted account is worth to whoever is inside. The swap. Blue card: you are Ayaan. His inbox, and the settlement email he never wrote. Darren's screen locks and he tells Anjali; the narrator gives the lesson over her reply. Close with the "only" line and the CTA.

Seats: `full` for hook, open, topic; `attack` for red_card to landed (tab ATTACKER; S3 holds: the learner takes the stranger's actions in the first hour); anjali_inside `full`; the flip join runs from anjali_inside into blue_card; `defend` for blue_card to triage_card (tab DEFENDER); `full` for office, lesson, close.

Chips (edit labels, not game text): SERVICE DESK (hook), THE FIRST HOUR (topic, hour_a to landed; the play step's own `stepLabels.play`), TRAINING ROOM (anjali_inside, office, lesson), AYAAN'S INBOX (triage_list, triage_card).

## Shot table

| Time (s) | Shot | On screen | Narrator (VO) | Game voice |
|---|---|---|---|---|
| 0.00–2.80 | hook | t01_niamh_hook in 3.12, out 5.92 · SERVICE DESK · Niamh's person-chat portrait; the bar masked (it prints "Proper pain when it happens.", never heard) and sentence 1 burned (exception 1) · **valid** (framing changed to whole scales) | — | Niamh: "Half the floor was locked out of a system earlier." (8619ed72, sentence 1) |
| 2.80–8.50 | open | Title: After the click / Quayholt Insurance (5.7 s) | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." | — |
| 8.50–14.70 | topic | t02_first_hour, hold window from hour-up + 0.3 s, 6.2 s, nothing pressed · THE FIRST HOUR · the scene just opened: heading "The first hour", Hana Novak, "In a claims meeting, phone face down", her line "14:52. The sign-in page asked me twice. Odd. Late for the meeting.", clock 14:52, 60 min, the action list · **new take** | **t1 (NEW)** "One fake sign-in page, and a stranger has your account." | — |
| 14.70–17.70 | red_card | attack chapter card, title only: "You're signed in as Hana" (3.0 s), tab ATTACKER | **v2** "First, you play the attacker." | — |
| 17.70–22.80 | hour_a | t02_first_hour, from act-read − 3.0 s: cursor on "Read her recent mail", click at shot 3.0 s, clock 14:57, log row "Read her recent mail", Hana's line "Still in the meeting." held 2.1 s · **new take** | **n1 (NEW)** "Hana's in a meeting. Start with her mail." | — |
| 22.80–27.80 | hour_b | t02_first_hour, from act-rule − 1.2 s: click "Add a mailbox rule: replies and security notices skip the inbox" at shot 1.2 s (log "Replies skip the inbox."), click "Reply in the settlement thread with new bank details..." at shot 3.0 s (log "New bank details sent."), clock 15:12 held · **new take** | **n2 (NEW)** "Hide the replies. Swap the bank details." | — |
| 27.80–32.60 | hour_c | t02_first_hour, from act-copy − 1.4 s: click "Copy the claims folder from the shared drive" at shot 1.4 s; clock 15:32, log "Hana is back at her desk.", status "Back at her desk", her line "Nothing odd in my inbox." held 3.4 s · **new take** | **n3 (NEW)** "Copy the claims folder. She sees nothing." | — |
| 32.60–37.10 | landed | t02_first_hour, from end-up + 0.1 s, 4.5 s · end panel framed on "You had the whole hour in Hana's account." and the six counter rows (60, 1, 1, 1, 1, never); the buttons below may show, nothing pressed. The phone and reset moves (15:32 to 15:52) are taken in the take but not shown · **new take** | **n4 (NEW)** "And nobody rang the desk." | — |
| 37.10–46.78 | anjali_inside | t06_anjali_inside, in = eaef20ca onset − 0.2, out = speech end + 0.3 (clip 0.085 to 9.761, 9.68 s) · TRAINING ROOM · Anjali's person-chat portrait; the game bar is the caption (M11; the whole line is heard) · **new take** | — | Anjali: "To whoever's inside, a trusted account is one its own colleagues won't question, and the quiet between the click and the report is when they spend it." (eaef20ca, 9.744 s) |
| 46.78–49.78 | blue_card | flip join (12 to 16 frames inside the 3.0 s), then the defend chapter card, title only: "You are Ayaan", tab DEFENDER | **n5 (NEW)** "Then you swap seats." | — |
| 49.78–52.78 | triage_list | t04_ayaan_inbox 1.80 to 4.80 · AYAAN'S INBOX · the six rows, framed below "0 of 6 sorted" and the team counter (both out of frame); nothing opened · **valid** | **v8** "Six things turn up in his inbox." | — |
| 52.78–56.78 | triage_card | t04c_settlement, card-open + 0.05 s, 4.0 s · the "Your settlement payment" row (Ayaan Warsame, 15:08) opened, framed on subject, From, To, time and the first body lines; the verdict cards out of frame (16:9) or patched (9:16, 1:1); cursor parked on the list · **changed take** (t04 with row 2 opened, not row 3) | **v10** "Which ones say someone else is using his account?" | — |
| 56.78–62.98 | office | t05_machine_out 5.60 to 11.80 · TRAINING ROOM · Darren's screen already locked, he gets up and walks to Anjali, D1 sentence 1; out before A10's bubble (11.85) and audio (12.16) · **valid footage** (entry state in the takes doc to update) | — | Darren: "My screen's locked me out and a shared folder won't open." (1119ebe8, sentence 1; audio onset take 8.00) |
| 62.98–65.88 | lesson | t05_machine_out 16.55 to 19.45 · TRAINING ROOM · Darren with Anjali after both barks end (D1 audio ends 16.50); her bubble "Thank you. We can shut that account down before it gets past your machine." still up to 19.05, no voice under the narrator · **valid footage** | **n6 (NEW, the lesson)** "Report it straight away." | — |
| 65.88–74.48 | close | `ca-close` (8.6 s), split: stage 1 the fixed line as `ca.only` with "Also inside:" chips "Leave the device as it is" and "No blame for reporting"; stage 2 name "After the click", tagline "Play the attack · Learn to stop it", plate "Learn on Hacktivity.co.uk". Explicit `ca.timing` (M13 probe 2) | **only** (batch) "The only security awareness training where you play the attacker first." then **cta** (batch) "Learn on Hacktivity.co.uk." Both `onCard: "hide"` | — |

Total **74.48 s**: 2.80 + 5.70 + 6.20 + 3.00 + 5.10 + 5.00 + 4.80 + 4.50 + 9.68 + 3.00 + 3.00 + 4.00 + 6.20 + 2.90 + 8.60. Inside 70 to 75 s with 0.52 s spare. Hook 2.80 s (limit 5.0). After voicing, M17 re-times every voiced shot to whole beats; the total must stay inside 70 to 75 (M10).

## Narrator fit (M3)

Measured: v1, v2, v8, v10 (`~/video-takes-local/ca08/vo/Sulafat_v2/trim/`); `only.mp3` 4.752 s and `cta.mp3` 3.048 s (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`). NEW lines are estimates from the nearest measured reads (Sulafat runs about 2.3 to 3.0 words a second here); each must pass both M3 reads in its slot. Stops count commas and full stops inside the line. Cue = shot start + 0.2 unless noted.

| Line | Text | Words / stops | Rate read | Stops read | Est. real | Slot (shot) | Need (0.2 + read + 0.3) | Slack |
|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | measured | — | — | 5.112 | 5.70 | 5.61 | 0.09 (tail 0.39) |
| **t1** | One fake sign-in page, and a stranger has your account. | 10 / 1 | 5.70 | 5.25 | about 3.6 | 6.20 | 6.20 | 0.00 |
| v2 | First, you play the attacker. | measured | — | — | 2.400 | 3.00 | 2.90 | 0.10 (tail 0.40) |
| **n1** | Hana's in a meeting. Start with her mail. | 8 / 1 | 4.56 | 4.26 | about 2.9 | 5.10 | 5.06 | 0.04 |
| **n2** | Hide the replies. Swap the bank details. | 7 / 1 | 3.99 | 3.77 | about 2.7 | 5.00 | 4.49 | 0.51 |
| **n3** | Copy the claims folder. She sees nothing. | 7 / 1 | 3.99 | 3.77 | about 2.7 | 4.80 | 4.49 | 0.31 |
| **n4** | And nobody rang the desk. | 5 / 0 | 2.85 | 2.48 | about 1.8 | 4.50 | 3.35 | 1.15 |
| **n5** | Then you swap seats. | 4 / 0 | 2.28 | 1.98 | about 1.5 | 3.00 | 2.78 | 0.22 |
| v8 | Six things turn up in his inbox. | measured | — | — | 2.472 | 3.00 | 2.97 | 0.03 (tail 0.33) |
| v10 | Which ones say someone else is using his account? | measured | — | — | 3.168 | 4.00 | 3.67 | 0.33 (tail 0.63) |
| **n6** | Report it straight away. | 4 / 0 | 2.28 | 1.98 | about 1.5 | 2.90 | 2.78 | 0.12 |
| only + cta | (batch) | measured | — | — | 4.752 + 0.25 + 3.048 | 8.60 | 8.55 | 0.05 (tail 0.35) |

Every estimate is at or under 3.0 words a second (t1 1.75 on the rate read). The hour shots also need reading time for the log rows, which is why they run past the gate.

**Reserve lines (M4)**, gated in the same slots, swapped in if a voiced clip runs over: t1 "A fake sign-in page lets a stranger in." (8 / 0, needs 5.06); n1 "She's in a meeting. Read her mail." (7 / 1, needs 4.49); n2 "Hide the replies. New bank details." (6 / 1, needs 3.92); n3 "Copy the folder. She sees nothing." (6 / 1, needs 3.92); n4 "Nobody rang the desk." (4, needs 2.78); n5 "Then swap seats." (3, needs 2.21); n6 "Report it now." (3, needs 2.21). The batch clips' ceiling is 8.05 s of speech in the close; fallback if either grows: `only_b` / `cta_c` spares, else the close takes 0.3 s from `landed`.

**Clearances around cast lines.** Hook: Niamh's sentence ends 5.716 in the take, out 5.92; v1 starts 3.00 in the edit (0.40 s clear). t1 is the first narrator line after the open; no cast voice in the topic or hour shots. n4 ends by 35.65 (rate read); Anjali's onset at 37.30 (1.65 s clear). Anjali's speech ends 46.48; n5 starts 46.98 (0.50 s clear). v10 ends 56.14; Darren's onset 59.18. The office cut is at take 11.80 (inside D1's last word tail; frame and sound check, exception 3); n6 starts 63.18. In the lesson shot both barks have ended (A10 audio 16.42, D1 16.50; in at 16.55), so n6 is 0.25 s clear of any cast voice. No narrator while the verdict cards are in frame: they are out of the 16:9 window and patched in 9:16 and 1:1 for the whole triage_card shot.

**Accepted tails under M17's 0.8 s** (pre-voicing; M17 re-times after): v1 0.39, v2 0.40, v8 0.33, v10 0.63, close 0.35.

## Captions (M5; each line at most 28 characters)

| Cue | Caption |
|---|---|
| Hook (burned, exception 1) | "Half the floor was locked" [25] / "out of a system earlier." [24] |
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| t1 | "One fake sign-in page," [22] / "and a stranger" [14] / "has your account." [17] |
| v2 | "First, you play" [15] / "the attacker." [13] |
| n1 | "Hana's in a meeting." [20] / "Start with her mail." [20] |
| n2 | "Hide the replies." [17] / "Swap the bank details." [22] |
| n3 | "Copy the claims folder." [23] / "She sees nothing." [17] |
| n4 | "And nobody rang the desk." [25] |
| Anjali | the game's bar (M11), no trailer caption |
| n5 | "Then you swap seats." [20] |
| v8 | "Six things turn up" [18] / "in his inbox." [13] |
| v10 | "Which ones say someone" [22] / "else is using his account?" [26] |
| Darren (burned, exception 2) | "My screen's locked me out" [25] / "and a shared folder" [19] / "won't open." [11] |
| n6 | "Report it straight away." [24] |
| only, cta | on the card, `onCard: "hide"` |
| Card titles | "You're signed in as Hana" [24]; "You are Ayaan" [13] |
| Chips | "Also inside:" [12]; "Leave the device as it is" [25]; "No blame for reporting" [22] |

M18: the hour panel's changing lines (clock, the newest log row, Hana's line) and the end panel's heading and counters must sit above the caption footprint in every aspect, or the shot takes `voPos: "top"`. Check one still per hour shot per aspect.

## Scale table (M1, M2, M14)

Panel sizes for t02_first_hour are not yet measured; the take's first frame decides between first choice and fallback. Cards are full frame.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 1 (whole chat frame) | 1.125 on the portrait and bar | 1, kiosk close X patched if in frame |
| topic, hour_a to hour_c | 2 if the scene panel fits 960 x 540 with Hana's panel, clock, log and actions; else 1 | 1.125 (540 x 960 of source) on Hana's panel, clock and the action rows that change; fallback t02b_first_hour_narrow (panel about 520 px wide) at 1.125 | 1; fallback 2 on Hana's panel and log |
| landed | 2 on heading and counters | 1.125 | 2 |
| anjali_inside | 1 | 1.125 | 1 |
| triage_list | 2, window x 500 to 1460, y 175 to 715 (rows; tally and counter out) | 1.125 (t04b, 760 px panel), rows only | 2, window x 500 to 1040, y 175 to 715 |
| triage_card | 3, window x 790 to 1430, y 75 to 435 (subject, From, body; verdict cards start at y 435) | 1.125 on t04d (narrow), verdict row patched in the pane colour | 2, window y 170 to 710, verdict row (y 430 to 625) patched |
| office, lesson | 1, or 2 on Darren and Anjali | 1.125 | 1, or 2 on Darren and Anjali |

## Exceptions recorded

1. **Hook bar mask.** Niamh's line is two sentences and only the first is heard; the bar prints both. The bar is masked and sentence 1 burned (as ca17's hook), against M11's no-mask default.
2. **Darren's bubble.** The world bubble shows all three D1 sentences while only sentence 1 is heard. Burn sentence 1 and hide or crop the bubble in the edit; a re-take with bubbles hidden would remove the exception.
3. **Office out point.** Out 11.80 sits before A10's bubble (11.85) and 0.08 s inside D1's last-word tail (silence from 11.88). Check the frame and the word end; if "open" clips, move the out to 11.84 and accept one frame of A10's bubble edge only if it is not visible.
4. **Anjali's line out of game order.** eaef20ca plays after the defend half in the game (not-caught branch). The trailer puts it after the hour as the host's comment on what the stranger did. The words are true of the hour shown.

## Truth check (T11)

- t1: Hana's line "14:52. The sign-in page asked me twice." (`play.params.hana.openingLine`); the brief: "a colleague's sign-in page asked her twice" and "you sit in the stranger's chair" (`strings.brief`); the play stage: "You are the stranger, signed in as Hana Novak" (`strings.stages.play.text`).
- Red card: same play-stage text. v2: the play stage runs first (`stages` brief, play, flip, defend, debrief).
- n1: status "In a claims meeting, phone face down"; action "Read her recent mail" (`play.params`).
- n2: actions "Add a mailbox rule: replies and security notices skip the inbox" and "Reply in the settlement thread with new bank details..." (`play.params.actions.rule`, `.reply`).
- n3: action "Copy the claims folder from the shared drive". "She sees nothing": the rule finished 15:02, before the reply's sign landed at 15:12, so it is hidden (`takeover-clock-model.js` `ruleHides`); back at 15:20 she has no pips and says "Nothing odd in my inbox." (`lines.quiet`).
- n4 and landed: end heading "You had the whole hour in Hana's account." and counters with "Hana rang the desk at: never" (`play.params.end`, `.count`). The run read, rule, reply, copy, phone, reset ends at 15:52 with no ring (model: rule hides the three email signs; "send" is never taken).
- Anjali: `anjali_rao.ink` hub, not-caught branch, line 41.
- n5: Anjali's welcome "Then you swap." (`anjali_rao.ink` line 55); the flip heading "Back to three o'clock" and flipAftermath "Now you are Ayaan".
- v8: inbox brief "Six things have turned up." (t04 frame). v10: the defend set is signs that someone else is in the account (`strings.defendIntro`).
- triage_card: row "Ayaan Warsame · Your settlement payment · 15:08" (t04 list frame); flipAftermath item `fa_sent`: "it is in his Sent folder, sent while someone else was signed in as him."
- n6: debrief "report it straight away" (scenario line 62) and `strings.mondayCard`.
- Chips: "Leave the device as it is" (`conceptPanel` "First steps and recovery": "leave it as it is"); "No blame for reporting" (`strings.noBlameLine`). Both from the rules table's ca08 row.

## Takes

| Take | Status | Entry state | Actions and marks | Feeds |
|---|---|---|---|---|
| t01_niamh_hook | **valid** | `--set kit_defend_done=true --set kit_attack_done=true` | as recorded 23 Nov (re-take for visemes); in 3.12, out 5.92 | hook |
| t02_first_hour | **new** | fresh game, `--set episode_e8_after_the_click_state={"done":["brief"]}` (separate `--set` words) | open kiosk on "Open the first hour", press; mark `hour-up`; hold 7.0 s, nothing pressed; hover "Read her recent mail" 0.8 s, click (`act-read`), hold 2.5 s; hover rule 0.8 s, click (`act-rule`), hold 1.0 s; hover reply 0.8 s, click (`act-reply`), hold 2.5 s; hover copy 0.8 s, click (`act-copy`), hold 3.5 s; click phone (`act-phone`), click reset (`act-reset`); mark `end-up` when `.epr-tc-end` renders; hold 6 s; press nothing. Assert the end heading is the ranLength text and the counters read 60, 1, 1, 1, 1, never | topic, hour_a, hour_b, hour_c, landed |
| t02b_first_hour_narrow | **new**, optional | as t02 | same body with the scene panel capped at about 520 px wide (M14) | 9:16 fallback |
| t04_ayaan_inbox | **valid** (re-taken 28 Nov) | `{"done":["brief","play","flip"]}` | list 1.80 to 4.80 only | triage_list |
| t04b_inbox_narrow | **valid**, old subject on row 3 (re-take if row 3 is ever in frame; the list window shows it truncated) | as t04 | list window | triage_list 9:16 |
| t04c_settlement | **changed** (t04 choreography) | as t04 | Start, list held 3 s, click row 2 "Your settlement payment" (`card-open`), hold 6 s with the cursor parked on the list; no verdict hovered or pressed. Frame check: the body is pattern level (no full bank change text readable as a copyable lure) | triage_card |
| t04d_settlement_narrow | **changed**, as t04c at 760 px | as t04 | same | triage_card 9:16 |
| t05_machine_out | **valid footage**; the takes doc's entry state is stale (`osint`, `write`); on any re-take use `{"done":["brief","play","flip","defend"]}` with the other step-away flags | as recorded | windows 5.60 to 11.80 and 16.55 to 19.45 | office, lesson |
| t06_anjali_inside | **new** | fresh game, `--set kit_defend_done=true` (kit_key_caught and kit_caught false: the not-caught branch) | walk to Anjali, talk; 2211702f "Left to run..." plays first (cached, 8.136 s), then eaef20ca; marks `a-left-start/end`, `a-inside-audio-start/end` (cut on silencedetect onsets); close the chat before the menu | anjali_inside |
| t02_attack_run, t02b_builder_narrow, t03_anjali_flip | **obsolete** (OSINT, builder, "It landed" and the old flip line are gone) | — | — | — |

`BE_SPRITE=female_office_worker_v2` on every take that shows the room. Fresh game per take.

## Never on screen or spoken

The replay "What Hana did" and its outcome buttons and summaries; the "Hana rang the desk" branch; the flip's landed or missed line ("You had the whole hour... Go back to three o'clock: this is his account."); "0 of 6 sorted" and the team counter; any verdict pressed or hovered in frame; the inbox feedback and result; the debrief; Anjali's caught-branch lines and her rehearsal; Niamh's second sentence; D1 sentences 2 and 3 as audio.

## Music

Gently Decaying Again (the committed ca08 choice, `tools/video/edits/ca08_trailer_r1.json`). Start offset re-picked at the edit for the 74.48 s length so a lift lands in the close; cuts snapped to the beat grid after voicing (M10, M17).

## New narrator lines to voice (exact text, Sulafat)

- **t1** "One fake sign-in page, and a stranger has your account."
- **n1** "Hana's in a meeting. Start with her mail."
- **n2** "Hide the replies. Swap the bank details."
- **n3** "Copy the claims folder. She sees nothing."
- **n4** "And nobody rang the desk."
- **n5** "Then you swap seats."
- **n6** "Report it straight away."

Kept as voiced: v1, v2, v8, v10; batch `only` and `cta`. Not used in this cut: v1b, v1c (T1: names the title, defines nothing), v9 (T8 filler), v11 (W3: the close now ends on the batch CTA), and v3 to v6 (their footage is gone). Cast lines are all cached: 8619ed72, eaef20ca, 1119ebe8 (and 2211702f plays in the take before the cut).

## Open questions for the owner

1. **Seven new narrator lines** and **three new takes plus one changed** (t02_first_hour, t06_anjali_inside, t04c/t04d settlement; t02b optional). Voicing is the batch Sulafat route.
2. **Topic over the stranger's screen.** The topic line plays over the first hour as it opens, before the red card, because that is the footage that shows a stranger in someone's account. Alternative: the inbox list as a still (`freezeAt`), which repeats triage_list.
3. **Anjali's not-caught line after the hour** (exception 4). Alternative: her rehearsal opener c018f352 ("Let's say it out loud...", 7.128 s), which is Hana's side, not the stranger's.
4. **Counters on screen.** Shown as the attack landing (CA0 ruling); the narrator names none of them (T8).
5. **Format beat dropped for length.** Anjali's "You get one hour, one move at a time." (2e75d4f4, clip 7.96 to 10.86, 2.9 s) is the reserve if a voiced line comes in short.
6. **Two burned-caption exceptions** (hook bar, Darren's bubble). Re-takes with the bar or bubbles hidden would remove both; not proposed now.
7. **Card titles.** Red "You're signed in as Hana", blue "You are Ayaan". Alternative red: "You're in Hana's account".

## Episode text changes requested

None.
