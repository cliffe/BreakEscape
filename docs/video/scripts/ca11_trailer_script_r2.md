# ca11 trailer script (Misdirected data): the notepad, then the desk that sent it

Status: script, 28 Nov 2026, written against the reworked episode (stages `brief, play, flip, defend, debrief`; `scenarios/ca11_misdirected_data/scenario.json.erb:412-418`). Not captured, not voiced (eleven new narrator lines), not rendered. Owner card: none yet. Length **72.70 s**. It replaces `ca11_trailer_script.md`, whose choices cards, "Six months later" montage, hook line and inbox rows no longer exist in the episode.

## Owner rules in force

The trailer stands alone as a sell for the training, with narrator VO about the course throughout; points are spoken over the footage that shows them, never put on a slide. Open on an in-game line, cut to the 5.0 s cold-open limit; open card with v1. Name and define the topic over footage of it. Red chapter card, attack footage, the flip, blue chapter card, then mostly defend footage; cards are title only and the narrator speaks across them. No narrator over a cast line or over verdict buttons. The first half is told in the attacker's terms. CA spoilers are fine; scores, tallies, grades and debrief pages stay off screen. The close carries the fixed "The only..." line and "Learn on Hacktivity.co.uk". UK English, "Cyber Security" two words, no "Break Escape" on screen, no real case named, no filler such as "and that's the point". Whole-number output scales only (16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875); less zoom on NPC chats. Captions at most 28 characters a line. VO gate (house rules M3): rate read = words x 0.57 s, stops read = words x 0.495 s + 0.3 s per internal stop; the longer read governs; 0.2 s lead, at least 0.3 s tail. Narrator Sulafat. PeaceFolk bed (the scenario plays it), music placed at the edit.

## Thread (one sentence)

A staff file goes to the wrong Sam; you are the stranger who reads it and uses three of its columns to get someone's pay sent to you, then you work the desk that sent it, where "he's deleted it" is the message that must still be passed on.

Every shot below serves that sentence: the hook is the sender owning up, the attack half is the file being used, the defend half opens on the same file's aftermath (T4), and the end line is the lesson in the sender's own voice.

| Half | Trick | Matches |
|---|---|---|
| Attack (notepad) | the HR export sent to the wrong Sam: payroll number, date of birth and postcode pass Payroll's phone check | |
| Defend (inbox) | 08:52 "Fwd: Sam says he's deleted it", the same file; 09:35 look-alike quoting Priya Nair's payroll number and start date from that file | yes: same file, same Priya row |

Seats: `full` for hook, end and principle; `attack` from red_card to land (seat label **ATTACKER**: the notepad is a real attacker seat now, `play.params.mode: "taker"`, goal "Get someone's Friday pay sent to you.", `sheet-marker-defaults.js:32`); the flip join runs from land into blue_card; `defend` from blue_card to fake (seat label DEFENDER).

Chips are the edit's own overlays, not game DOM: HOLLINSBROOK HOUSE (topic to land), CARE LAUNDRY DESK (list, key, fake), TRAINING ROOM (hook, end, principle). The game's own strip reads Brief, The notepad, Wednesday, Defend, Debrief; no chip claims to copy it.

## Shot table

Take status: **NEW** = new take; **CHANGED** = existing take script, new entry state or actions; **VALID** = existing take, usable as recorded.

| Time (s) | Shot | On screen (take, entry state, marks) | Narrator (VO) | Game voice |
|---|---|---|---|---|
| 0.00–2.30 | hook | **t01b_yusuf_monday_bark (NEW)** · TRAINING ROOM · Yusuf in the room, kiosk closed; the take sets `episode_e11_misdirected_data_state` to a defend-stage value from the bridge so his mapping fires (`scenario.json.erb`, Yusuf eventMappings, `data.value.stage === 'defend'`). In = speech start − 0.20, out = sentence 1 end + 0.30 (clip 1.79 + 0.30 = 2.09 from clip start; shot about 2.3 s, set from the take's own `silencedetect`). Bubble hidden (it prints both sentences), sentence 1 burned as caption. Marks: `state-set`, `bubble-hidden-on`, `bark_start`, `s1_end`, `yusuf-pos` | — | Yusuf: "That Monday email was mine." (sentence 1 of cached `186962e1`, 5.568 s; sentence 2 "Could you resend those figures, properly?" from 2.50 s is cut) |
| 2.30–8.00 | open | Title: Misdirected data / Carrholme Services (5.7 s) | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." (cue +0.2) | — |
| 8.00–13.20 | topic | **t03n_notepad_run (NEW)** · HOLLINSBROOK HOUSE · the notepad's first screen: the covering email ("Sam, overtime for Friday's run...") above the six-row, eleven-column staff sheet; nothing picked | **v1b (NEW)** "Misdirected data: details sent to the wrong person." | — |
| 13.20–16.20 | red_card | attack chapter card, title only: "An email that isn't yours" (3.0 s), seat ATTACKER | **v2 (NEW)** "First, you're the stranger." | — |
| 16.20–20.80 | goal | t03n · the notepad's goal line "Get someone's Friday pay sent to you." in frame with the sheet and the empty pad; cursor moves to the Priya Nair row | **v3 (NEW)** "Get someone's Friday pay sent to you." | — |
| 20.80–25.20 | pad | t03n · Priya Nair's row picked (her name goes on the pad free), then four cells jotted in this order: payroll number, date of birth, hours, rate; "3 calls left" beside Ring Payroll | **v4 (NEW)** "Pick four details. Then ring Payroll." | — |
| 25.20–29.80 | call | t03n · Ring Payroll pressed at shot 0.3 s; the reply strip answers "Payroll number?" and "Date of birth?" from the pad, then stops: "Home postcode?" / "Give me a second, I haven't got it to hand." / "Ring back when you have." | **v5 (NEW)** "Miss one? They tell you what's missing." | — |
| 29.80–34.40 | land | t03n · rate swapped out for the home postcode, Ring Payroll, the landed line "Bank details changed. It'll take effect for Friday." held to the cut; the reveal's lit cells may show | **v6 (NEW)** "Three details. Friday's pay comes to you." | — |
| 34.40–39.00 | blue_card | flip join land to blue_card (12 to 16 frames inside the 4.6 s), then the defend chapter card, title only: "Wednesday: the sender's desk" (seat DEFENDER) | **v7 (NEW)** "Then work the desk that sent it." | — |
| 39.00–43.60 | list | **t06_inbox_list (CHANGED)** · CARE LAUNDRY DESK · the six-row list, first row "Fwd: Sam says he's deleted it" (Yusuf, 08:52, his headshot) in frame; tally and team badge hidden; nothing opened | **v8 (NEW)** "Six emails. The first is from Yusuf." | — |
| 43.60–49.60 | key | t06 (CHANGED) · the 08:52 card opened: From Yusuf Demir, subject, body; an inset (M15, whole-number scale) on the line "Since it's gone, do we still need to tell anyone?"; verb buttons and the `.tri-actions` bar hidden | **v9 (NEW)** "He's deleted it. Do you still tell anyone?" | — |
| 49.60–54.20 | fake | t06 (CHANGED) · the 09:35 card "Confirm bank details to keep Friday's payment" opened, framed on the From address `payroll@carrholme-payroll.example` and the body line "For Priya Nair, payroll number CL-40217, start date 02/05/2022"; buttons hidden | **v10 (NEW)** "And someone is already using that file." | — |
| 54.20–59.10 | end | **t09_yusuf_finished (NEW)** · TRAINING ROOM · Yusuf in the room, kiosk closed; the take sets `kit_defend_done=true` from the bridge with `kit_key_caught` false so his not-reported bark fires. In = speech start − 0.20, out = speech end + 0.30 (about 4.9 s). Bubble used as the caption if it stays up for the whole line (M11), else hidden and the line burned (two cues, at the 3.17–3.97 s pause) | — | Yusuf: "Sam said he'd deleted it, so it felt finished. It isn't." (cached `9f1f36b1`, 4.776 s, speech ends about 4.34 s) |
| 59.10–64.20 | principle | t09 tail: the same framing held after the bark (Yusuf's needs resume; he may walk to the cooler). Silent. Fallback **t08_yusuf_cooler (VALID)** 2.0 to 7.1 s | **v11 (NEW)** "Tell your data protection officer the same day." | — |
| 64.20–72.70 | close | `ca-close`: wordmark HACKTIVITY / CYBER AWARE; stage 1 the fixed line under the wordmark (`ca.only`), stage 2 "Misdirected data", tagline "Play the attack · Learn to stop it", the "Also inside" chips, plate "Learn on Hacktivity.co.uk" (8.5 s; explicit `ca.timing`) | **only** "The only security awareness training where you play the attacker first." (cue +0.1, `onCard: "hide"`)<br>**cta** "Learn on Hacktivity.co.uk." (cue 5.10, `onCard: "hide"`) | — |

Total **72.70 s**: 2.30 + 5.70 + 5.20 + 3.00 + 4.60 + 4.40 + 4.60 + 4.60 + 4.60 + 4.60 + 6.00 + 4.60 + 4.90 + 5.10 + 8.50. Inside 70 to 75 s with 2.3 s in hand. Hook 2.30 s (limit 5.0).

Attack footage (topic to land) is 22.8 s of the notepad. That is the episode's own image (T9): no research page, no email builder.

## VO table

Lines kept from the earlier cut: **v1** only (voiced, 5.112 s trimmed). The batch clips **only** and **cta** are the shared ones (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` 4.752 s, `cta.mp3` 3.048 s; spares `only_b` 4.896 s, `cta_c` 2.880 s). Every other line is NEW, with M3 estimates. The earlier cut's v1b to v11 are retired: they described the choices cards and montage, which are gone; v6 "Now take the other seat." and v7 "Sort the desk inbox." fail T8 ("the desk inbox", seat talk).

Cue start = shot start + 0.2, except the close cues.

| Line | Text | Words | Stops | Rate read | Stops read | Est. / measured | Window | Need | Slack |
|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | — | — | **5.112 measured** | 5.70 | 5.61 | 0.09 over the 0.3 tail; tail 0.39 |
| v1b NEW | Misdirected data: details sent to the wrong person. | 8 | 1 | 4.56 | 4.26 | est. 4.56 | 5.20 | 5.06 | 0.14 |
| v2 NEW | First, you're the stranger. | 4 | 1 | 2.28 | 2.28 | est. 2.28 | 3.00 | 2.78 | 0.22 |
| v3 NEW | Get someone's Friday pay sent to you. | 7 | 0 | 3.99 | 3.47 | est. 3.99 | 4.60 | 4.49 | 0.11 |
| v4 NEW | Pick four details. Then ring Payroll. | 6 | 1 | 3.42 | 3.27 | est. 3.42 | 4.40 | 3.92 | 0.48 |
| v5 NEW | Miss one? They tell you what's missing. | 7 | 1 | 3.99 | 3.77 | est. 3.99 | 4.60 | 4.49 | 0.11 |
| v6 NEW | Three details. Friday's pay comes to you. | 7 | 1 | 3.99 | 3.77 | est. 3.99 | 4.60 | 4.49 | 0.11 |
| v7 NEW | Then work the desk that sent it. | 7 | 0 | 3.99 | 3.47 | est. 3.99 | 4.60 | 4.49 | 0.11 |
| v8 NEW | Six emails. The first is from Yusuf. | 7 | 1 | 3.99 | 3.77 | est. 3.99 | 4.60 | 4.49 | 0.11 |
| v9 NEW | He's deleted it. Do you still tell anyone? | 8 | 1 | 4.56 | 4.26 | est. 4.56 | 6.00 | 5.06 | 0.94 (card read time after) |
| v10 NEW | And someone is already using that file. | 7 | 0 | 3.99 | 3.47 | est. 3.99 | 4.60 | 4.49 | 0.11 |
| v11 NEW | Tell your data protection officer the same day. | 8 | 0 | 4.56 | 3.96 | est. 4.56 | 5.10 | 5.06 | 0.04 |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | — | — | **4.752 measured** | close 0.10 to 4.85 | ceiling 4.95 | 0.10 before cta |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | — | — | **3.048 measured** | close 5.10 to 8.15 | ceiling 3.20 | tail 0.35 |

Real Sulafat reads of plain lines have come in at or under the rate read (v1, 9 words, 5.112 s = 0.568 s a word), so the rate read is the planning figure, not a pessimistic one. Lines with slack under 0.15 s carry a reserve (M4: a long clip is swapped, never trimmed or given a neighbour's time):

| Line | Reserve | Words | Need |
|---|---|---|---|
| v1b | "Misdirected data: sent to the wrong person." | 7 | 4.49 |
| v3 | "Get someone's pay sent to you." | 6 | 3.92 |
| v5 | "Miss one? They say what's missing." | 6 | 3.92 |
| v6 | "Three details. Friday's pay is yours." | 6 | 3.92 |
| v7 | "Then work the sending desk." | 5 | 3.35 |
| v8 | "Six emails. Yusuf's comes first." | 5 | 3.35 |
| v10 | "Someone is already using that file." | 6 | 3.92 |
| v11 | "Tell your data protection officer that day." | 7 | 4.49 |
| only | `only_b` (4.896 s) still fits the 4.95 ceiling | | |
| cta | `cta_c` (2.880 s) | | |

**Clearances around cast lines.** Hook: Yusuf's sentence 1 ends at about 1.99 s of the shot; v1 starts 2.50 (about 0.5 s clear). v10 ends by 53.99 on the rate read; Yusuf's end line starts about 54.40 (0.4 s clear, the end shot's own lead). His speech ends about 58.80; v11 starts 59.30 (0.5 s clear). No narrator line sits over verdict buttons: they are hidden in list, key and fake, and the notepad has none.

**Cast cut points.** From the cached files (`tts_cache/ca11_misdirected_data/`), `silencedetect` at -30 dB, 0.25 s: `186962e1` gap 1.79 to 2.50 (sentence 1 ends 1.79), next gap 5.12; `9f1f36b1` gap 3.17 to 3.97 between sentences, speech ends 4.34. Speech start was not caught at this threshold (under 0.25 s of lead silence); set every in point from the take's own audio.

## Burned captions (each line at most 28 characters)

| Cue | Caption |
|---|---|
| hook (bubble hidden) | "That Monday email [17] / was mine." [9] |
| v1 | "Hacktivity Cyber Aware: [23] / Security awareness training [27] / you can play." [13] |
| v1b | "Misdirected data: details [25] / sent to the wrong person." [25] |
| v2 | "First, you're the stranger." [27] |
| v3 | "Get someone's Friday [20] / pay sent to you." [16] (the goal line on screen shows the same words; `onCard` is not available on gameplay, so the caption stays, `voPos: "top"` if it would cover the goal line) |
| v4 | "Pick four details. [18] / Then ring Payroll." [18] |
| v5 | "Miss one? They tell [19] / you what's missing." [19] |
| v6 | "Three details. Friday's [23] / pay comes to you." [17] |
| v7 | "Then work the desk [18] / that sent it." [13] |
| v8 | "Six emails. The first [21] / is from Yusuf." [14] |
| v9 | "He's deleted it. Do [19] / you still tell anyone?" [22] |
| v10 | "And someone is already [22] / using that file." [16] |
| end (if the bubble fails M11) | cue 1 "Sam said he'd deleted it, [26] / so it felt finished." [20]; cue 2 "It isn't." [9] |
| v11 | "Tell your data protection [25] / officer the same day." [21] |
| only, cta | hidden (`onCard: "hide"`); the card shows the words |
| Card titles | "An email that isn't yours" [25]; "Wednesday: the sender's desk" [28] |

**Caption footprint (M18).** The notepad's reply strip sits under the sheet, low in the panel; on the call and land shots the stall lines and the landed line are the point, so set `voPos: "top"` on goal, pad, call and land if the stills show the two-line caption over the strip. The key card's inset sits in the upper half of the frame.

## Cards and chips

- Red card: "An email that isn't yours", seat ATTACKER. Truth: "This came into the office inbox overnight. It isn't for you." (`strings.stages.play.text`).
- Blue card: "Wednesday: the sender's desk", seat DEFENDER. Truth: `flipHeading` "Wednesday morning"; `flipPlay.landed` "Now you're on the Care Laundry desk at Carrholme, where your colleague Yusuf sent that email on Monday."
- Close tagline: "Play the attack · Learn to stop it" (the recipe's default, now true of this episode).
- **Also inside** (text row on stage 2 of the close; never spoken; no new takes):
  - "Send only what's needed" [23]: the practice step "Send it properly", strike columns and pick the right Sam (`scenario.json.erb:423-437`, `defend.practice`, sender mode).
  - "Data sent to you in error" [25]: the Wychbourne Court care summary (`scenario.json.erb:299`, `e11_wychbourne_inbound`).
  - "Bank-change notices" [19]: Payroll's weekly notice (`scenario.json.erb:221`, `e11_payroll_notice`).
  None repeats the featured lesson (tell the DPO the same day, even after a delete). In 9:16 they stack one to a line.

## Lesson (T2)

The lesson is said once, in two voices back to back: Yusuf's "Sam said he'd deleted it, so it felt finished. It isn't." then v11 "Tell your data protection officer the same day." It is the episode's own habit line: "When personal data goes somewhere it should not, tell your DPO the same day, even if the other person says they have deleted it" (`strings.habitLine`). The ending closes its own loop (T7): v9 asks the question over Yusuf's card, Yusuf answers it, v11 gives the principle, then the close.

## Scale table

Cards render full frame. Panel shots assume the kiosk panel is about 760 px wide in a 1920 x 1080 take (the step-away panel measured x580 w760); the notepad's eleven-column sheet may be wider. Confirm in the dry run and use the fallback if it is.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, end, principle (room) | 2 on Yusuf and the room's left half; fallback 1 | 1.125 centred on Yusuf | 2; fallback 1 |
| topic, goal, pad, call, land (notepad) | 1 (whole panel); 2 if the panel is 960 px or narrower | 0.5625 whole panel (1080 px of source width) with an inset at 2 on the pad and reply strip (M15) | 1 |
| list | 1; 2 if the list fits a 960 x 540 window | 0.5625 (or 1.125 on the t06b narrow take, 560 px) | 1 (t06b: 2) |
| key, fake | 2 on the card pane | 1.125 on t06b | 2 on t06b |

No push-ins, no animated scale on gameplay. Insets are rectangles of the take's own frame at whole-number scale, label at most 20 upper-case characters.

## Takes

| Take | Status | Entry state | Actions | Marks | Serves |
|---|---|---|---|---|---|
| t01b_yusuf_monday_bark | **NEW** | fresh game, kiosk never opened, `BE_SPRITE=female_office_worker_v2` | camera on the room; from the bridge set `episode_e11_misdirected_data_state={"done":["brief","play","flip"],"stage":"defend"}` (or the shape the dry run shows the engine writes on entering defend); hide Yusuf's bubble from the start; hold 7 s | `state-set`, `bubble-hidden-on`, `bark_start`, `s1_end`, `audio-log`, `yusuf-pos`, `end` | hook |
| t03n_notepad_run | **NEW** (replaces t03 and t03b) | fresh game, no flags | open the kiosk, through Brief to "Open the notepad"; hold the first screen 5.5 s; move to Priya Nair's row (by name), hold 1 s; pick it; jot payroll number, date of birth, hours, rate (about 0.6 s apart); hold 1 s; Ring Payroll; hold the stall 4.5 s; swap rate for home postcode; Ring Payroll; hold the landed line and reveal 5 s; "See what happened" or Continue to the flip; hold the flip 3 s | `tab:*`, `first-screen`, `goal-box`, `row-pick`, `jot_1..4`, `ring_1`, `stall_postcode`, `swap`, `ring_2`, `landed`, `reveal`, `flip_shown`, `panel-box`, `end` | topic, goal, pad, call, land; flip spare |
| t06_inbox_list | **CHANGED** | `--set episode_e11_misdirected_data_state={"done":["brief","play","flip"],"practice":{"done":true}}` | Open the inbox, Start; hold the list 5 s (mouse parked); the 08:52 row opens selected: hold its card 6.5 s; open the 09:35 row (found by subject, not position); hold 5 s | `tab:*`, `list`, `row_boxes`, `row_0852`, `card-0852`, `line-tell-anyone` (box of the last body sentence), `row_0935`, `card-0935`, `end` | list, key, fake |
| t06b_inbox_list_narrow | **CHANGED** | as t06 | as t06 with `.mail-client` capped at 560 px | as t06 | 9:16 and 1:1 |
| t09_yusuf_finished | **NEW** | fresh game, `kit_key_caught` false, `kit_quiet` false | camera on the room; from the bridge set `kit_defend_done=true` with the kiosk closed; hold 12 s after the bark (the principle shot uses the tail) | `global-set`, `bark_start`, `bubble-start/end`, `speech_end`, `yusuf-pos`, `end` | end, principle |
| t08_yusuf_cooler | **VALID** (25 Nov capture stands) | as recorded | as recorded | as recorded | principle fallback |
| t07_printout_beat | needs re-plan; **not used** in this cut | | | | spare (owner question 3) |
| t07b, t07c (step-away panel) | **VALID**; **not used** in this cut | | | | spare |
| t01_yusuf_hook, t03_choices_reveal, t03b | retired (line and stage gone) | | | | |

Hazards:

- **Bridge-set barks (t01b, t09).** Both barks are world barks from Yusuf's event mappings (`global_variable_changed`). Setting the global from the bridge with the kiosk closed should fire them in the room; dry-run first. If a bridge set does not fire the mapping, play the real path (Continue on the flip for t01b, finish the inbox for t09) and close the kiosk with X at once; the bark is heard either way, but the picture must show the room. Yusuf's thirst sends him to the cooler about 30 s after load: run the set within 15 s.
- **Bubble and cut (t01b).** The bubble prints both sentences; it is hidden from the start and sentence 1 is burned. This is a recorded exception to M11, as cutting after sentence 1 needs it.
- **Bubble length (t09).** If the bubble caps at about 4.0 s against 4.34 s of speech, it drops before "It isn't."; then hide it and burn the two cues.
- **Notepad (t03n).** Priya Nair is chosen for continuity: the 09:35 fake quotes her payroll number CL-40217 and start date. Never pick Hannah Osei (Payroll, "That's my desk-mate"), and do not pick Callum Reid (date of birth is a dash). The "Stop calling" button may appear after the stall; never press it. The goal line and the "3 calls left" count are on screen from the start; the count is a resource, not a score, so it may show.
- **Inbox (t06).** The set holds six messages (`scenario.json.erb:190-367`): 08:52 Yusuf, 09:10 Payroll notice, 09:35 look-alike, 10:48 Wychbourne, 11:15 Sam Whitlow cardigan, 11:40 Gwen Pryce rota. The take re-check counted seven rows; confirm the visible count in the dry run and change v8 to the real number if it differs. The old 11:15 lookup and 08:52 preview blanking are dropped: the 08:52 card is now the point.
- `BE_SPRITE=female_office_worker_v2` on every room take; `__test.throttleFps(20)`; commit take scripts before running them.

## Notes for the edit

- The flip join runs from land into blue_card (one flip per trailer). The flip panel (t03n `flip_shown`) is a spare if the owner wants the "Wednesday" heading on screen.
- Never on screen or spoken: tallies ("0 of 6 sorted"), the team badge, any verdict or review text after a pick, the debrief, Tomasz's sign-offs, the reveal's "did not land" line, Yusuf's `kit_key_caught` lines, the practice result screen's score lines.
- "Break Escape" must not be readable in any frame; check the kiosk bezel and any title in the notepad at full size.
- Music: PeaceFolk; choose the track and start offset at the edit so the flip join and the close land on bars where that is free. Cuts are driven by voice and takes, not snapped to the grid.

## Truth check

| Line | Rests on |
|---|---|
| v1b | Title "Misdirected data"; Monday's email to the wrong Sam (`strings.brief`, `play.text`); the sheet on screen |
| v2 | `strings.stages.play.text`: "This came into the office inbox overnight. It isn't for you... You saw it first." The player is the unnamed reader at Hollinsbrook |
| v3 | `sheet-marker-defaults.js:32` goal, word for word |
| v4 | `padSize: 4` (`:34`); "Ring Payroll" (`:55`); the covering email "Any queries ring Payroll on 214" |
| v5 | The call stops at the first question the pad cannot answer and shows it (`:36-40`, `callBack` `:61`) |
| v6 | `taker.strings.landedLine` "Bank details changed. It'll take effect for Friday. Three columns out of eleven."; `flipPlay.landed` "Friday is pay day." |
| v7 | `flipPlay.landed`: "...the Care Laundry desk at Carrholme, where your colleague Yusuf sent that email on Monday." |
| v8 | Six messages in `e11_carrholme_desk`; 08:52 Yusuf's is first by time |
| v9 | Yusuf's body: "Sam at Hollinsbrook says... he's deleted it... do we still need to tell anyone?" |
| v10 | `e11_payroll_lookalike` quotes Priya Nair's payroll number and start date; `whyFine.addressedTo` "They are columns from Monday's file"; `reportReply` "someone is already using details from Monday's file" |
| v11 | `strings.habitLine` "tell your DPO the same day, even if the other person says they have deleted it"; `defendIntro` glosses DPO as "the data protection officer" |
| only | The episode now has an attacker seat before the defend half (`play`, taker mode), so the course claim holds here too |
| Yusuf, end | Cached `9f1f36b1`, his not-reported bark; it stands alone as the lesson. Nothing in the trailer blames him: the hook is him owning it, the end is him saying the delete was not the end |

## Owner questions

1. **Seat label ATTACKER.** The rework gives ca11 a real attacker seat (the notepad), so the trailer drops YOUR CALLS and "Make the calls · See where they lead" for ATTACKER and the default "Play the attack · Learn to stop it". The batch house rules still list ca11 under "no attacker to play" (S3); they need the same update. Alternative: keep a consequence-first label.
2. **Hook.** "That Monday email was mine." (a confession, 2.3 s). Spare: "Whitaker and Whitlow, one line apart under Sam W." (sentence 1 of `6d8b6f48`, ends 3.94 s, hook about 4.4 s), which names the cause but reads oddly cold. Both are cached; both need a new take.
3. **The printout step-away.** Dropped from this cut: it is a second misdirected item, and its first bark is cut by the second one at about 3.56 s in the re-check (`cutsBackwards 1`). Putting it back as a living-office beat costs about 5 s (77.7 s, over 75) unless the fake shot goes. Recommended: leave it out.
4. **Eleven new narrator lines** (v1b to v11) need voicing (Sulafat, about 45 s of audio). No new cast lines: every Yusuf line used is cached.
5. **Three new takes and one changed** (t01b, t03n, t09 new; t06 and t06b changed). t01b and t09 depend on a bridge-set global firing a mapping, which is unproven.
6. **Inbox count.** Six in the scenario, seven in the take re-check; v8 says six.

## Episode text changes requested

None.
