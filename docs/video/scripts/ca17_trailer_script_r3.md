# ca17 trailer script, round 3 (Acceptable use): the outsider first

## Changes since round 2

The episode changed on 27 Nov (`1a27404eb`, `10543ce1b`, `3289bae50`), and the trailer is re-planned around it. Scenario files read at `c44e295d2`: `scenarios/ca17_acceptable_use_defend/scenario.json.erb`, `ink/nilesh_solanki.ink`, and the episode runner (`public/break_escape/js/minigames/episode-runner/episode-model.js`, `episode-runner-minigame.js`) for the stage order.

- **The episode now has an attacker half, so the trailer does too.** Real order: Brief, then **play** ("Lunchtime at the dispatch desk": you are someone outside Tarrowby whose free PDF converter a dispatch clerk installed; you click round the shared dispatch PC and spend one send), then the **flip** ("The same desk, from the chair"), then **defend**: the week ("Your week at that desk", five calls, two lunchtimes), then the "can I?" cards, then the inbox, then the debrief. The kiosk's step labels are "The desk" and "Your desk". Round 2's "no attacker seat or flip" shape is retired. The chapter-card rule now applies: a red card, the desk in the attacker seat, the flip, a blue card, then defend.
- **Hook re-timed** to the new welcome clip (`bc83cd94...`, 12.072 s): "Nilesh, service desk. Every rule here has a 'because'." runs 4.87 s (was 4.1 s), under the 5.0 s limit.
- **Format beat re-planned.** Nilesh's sentence 3 is now "First the dispatch desk, as an outsider, then the week, then the 'can I?' cards." (5.11 s with lead and tail; was 6.2 s with the old card and inbox line). It moves from after the blue card to just before the red card, so the trailer then follows the order he gives: desk, week, cards. He no longer names the inbox; v7 still introduces it, and the inbox is still the last thing the learner does.
- **New shots:** `red_card` (3.0 s), `desk` (6.5 s, new take t08), `week` (4.5 s, new take t09). The blue card's title changes and it moves after the desk, behind the flip.
- **Montage cut from five cards to three**, one per answer: football (Allowed), the chatbot (Not allowed), laptop abroad (Ask first). The badge (v3) and the colleague's login (v5) go to the reserve list: the desk and the week already cover shared sign-ins. `topic` (the USB stick) and `bins` (the PDF editor) stay.
- **Trims:** `room` 7.7 to 5.0 s (on t06, per the edit plan), `bins` 4.0 to 3.0 s, `inbox_card` 6.5 to 5.5 s, `room_end` set to the measured 5.23 s.
- **Three new narrator lines** (v11, v12, v13, below) and two changed card titles. Nothing else needs voicing; v1, v1b, v1c, v2, v4, v6, v6b, v7, v7b, v8, v9 and v10 are kept as voiced on 25 Nov.
- **Length** 71.7 s nominal (70.11 s in the edit plan) to **74.11 s**, inside the 70 to 75 s brief.
- **Takes:** t01, t04, t04b and t05 are to capture again (new welcome; new entry state, since a fresh game now reaches the dispatch desk first, not the cards); t08_dispatch_desk and t09_week_desk are new. t02, t06 and t07 are unaffected. Details in `docs/video/takes_ca17.md`.
- **Scales:** whole-number output scales only (16:9 and 1:1 at zoom 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875). The edit plan's 1.35, 1.32, 2.8, 0.96 and 0.78 framings are replaced in the takes doc.

Status: script round 3, 28 Nov 2026. Not captured, not voiced (v11 to v13), not rendered. Owner card: none yet. Next: a review round (Opus sell and truth, Sonnet silent read and timing), then owner sign-off of v11 to v13 and the card titles through CA0.

## Owner rules in force

The trailer stands alone as a sell for the training, with narrator VO about the course throughout. Open on a strong in-game line, cut to the 5.0 s cold-open limit; open card with v1. Name the topic in VO over footage that shows it. Chapter cards are title only; each says what is being done, never what to check. In-game cast lines, no narrator over a character line. End on a living-office moment, never host advice. `ca-close` carries the tagline and the Hacktivity.co.uk call, and the card text and the spoken close use the same words. Spoilers are fine except answers, tells, advisory lines and tallies. No narration over verdict buttons. The narration never says "kiosk". PeaceFolk bed (D331); music is left to the edit. VO budget: 2.3 words/s plus 0.3 s per internal stop, 0.25 s between cues, 0.2 s clear of cast lines, 0.2 s lead and 0.15 s tail per shot (Sulafat). Close 5.5 s. No "Break Escape" on screen; no real case named.

## Shape

Nilesh opens with his name and his point. The office, the topic, then Nilesh sets out the order. Red card: you plant the converter. At the desk the learner, as the outsider, clicks round a PC someone else left open and sends the customer list. The flip. Blue card: the same desk, your chair. Five calls set for the week, then the "can I?" sort, then an inbox where some emails want a rule bent. The end is Fatima joining Chidi at the drinks machine.

Seats: `full` for hook, room, topic, format and room_end; `attack` for red_card and desk (seat label ATTACKER); the flip join between desk and blue_card; `defend` from blue_card to inbox_card (seat label DEFENDER). Chips (the edit's own labels, not game text): SERVICE DESK (hook, format), TRAINING ROOM (room, room_end), "CAN I?" CARDS (topic, bins, cards), THE DESK (desk), YOUR DESK (week), INBOX (inbox_list, inbox_card). THE DESK and YOUR DESK copy the kiosk's own step labels.

## Shot table

| Time (s) | Shot | On screen | Narrator (VO) | Game voice |
|---|---|---|---|---|
| 0.00–4.87 | hook | t01_nilesh_talk, in = clip 0.01 (0.20 s before "Nilesh,"), out = clip 4.88 (middle of the 4.73 to 5.03 gap) · SERVICE DESK · Nilesh's person-chat portrait, first visit, `kit_quiet` true; the game bar masked (it prints all four sentences); burned captions "Nilesh, service desk." (clip 0.21 to 1.62) then "Every rule here has a 'because'." (2.54 to 4.73) · **to capture** (t01 re-take) | — | Nilesh: "Nilesh, service desk. Every rule here has a 'because'." (sentences 1 and 2 of `bc83cd94`, 12.072 s) |
| 4.87–10.27 | open | Title: Acceptable use / Tarrowby Logistics (5.4 s) | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." | — |
| 10.27–15.27 | room | t06_room_end 10.4 to 15.4 s · TRAINING ROOM · the depot office from a fixed camera, Fatima and Chidi seated at the table, Nilesh by the training screen; Chidi gets up at shot 2.57 s and heads for the machine. Silent take (t06 is silent to 26 s). Fallback t02_room_wide 3.2 to 8.2 s | **v1b** "A working day at a haulage firm." | — |
| 15.27–18.67 | topic | t04_sort_cards, card S11 "Plug in a USB stick a supplier handed you at a fair" held · "CAN I?" CARDS · card text only, bins out of frame, nothing pressed · **to capture** | **v1c** "This episode: acceptable use." | — |
| 18.67–23.78 | format | t01_nilesh_talk, in = clip 4.91 (0.12 s before "First"), out = clip 10.02 (0.15 s after "cards", 0.40 s before sentence 4) · SERVICE DESK · same take and framing as the hook; burned captions "First the dispatch desk, / as an outsider," (clip 5.03 to 8.42) then "then the week, / then the 'can I?' cards." (clip 8.45 to 10.02, held to the cut) · **to capture** (t01 re-take) | — | Nilesh: "First the dispatch desk, as an outsider, then the week, then the 'can I?' cards." (sentence 3, speech 5.03 to 9.87; sentence 4 is never heard) |
| 23.78–26.78 | red_card | attack chapter card, title only: "You plant a free converter" (3.0 s), tab ATTACKER | **v11** "You play the attacker first." | — |
| 26.78–33.28 | desk | t08_dispatch_desk · THE DESK · attacker seat · the shared dispatch PC on the monitor bezel; the cursor clicks "Ridgeline Shield" on the taskbar and its line shows ("Paused 'indefinitely' since Monday. Nobody checked your converter when it arrived."), then clicks the desktop file "Customers_all" ("Every customer, address and contact. It's on the desktop, so it opens for anyone signed in here."), moves to "Send this one" and presses it; the cut lands on the press, before the summary. The "Ways in found" tracker is hidden · **new take** | **v12** "Your converter's on their PC. What can it reach?" | — |
| 33.28–36.28 | blue_card | flip join, then the defend chapter card, title only: "You sit at the same desk" (3.0 s), tab DEFENDER | **v2** "Then you make the calls." | — |
| 36.28–40.78 | week | t09_week_desk · YOUR DESK · defender seat · the week scene just opened: the line "Rewind to Monday. This is your desk and your shift. Five calls come up this week, each one yours. ..." and Monday's call card ("The route planner is crawling. The antivirus ... offers ..."), the five-day strip all unset; the options row and the run row hidden, nothing set, no lunchtime run · **new take** | **v13** "Set five calls, then see what held." | — |
| 40.78–43.78 | bins | t04_sort_cards (or t04b), card S03 "Install a free PDF editor you found online" with all three bins in frame; the cursor sweeps Allowed, Not allowed, Ask first with equal dwell; nothing pressed, no reason panel · "CAN I?" CARDS · **to capture** | — (silent) | — |
| 43.78–46.78 | card_a | t04_sort_cards, S01 "Stream the football on your work laptop at lunch", card only · **to capture** | **v4** "Football at lunch." | — |
| 46.78–50.38 | card_b | t04_sort_cards, S09 "Paste a customer's complaint into a free public chatbot", card only · **to capture** | **v6** "A complaint into a free chatbot." | — |
| 50.38–53.38 | card_c | t04_sort_cards, S12 "Take your work laptop on holiday abroad", card only · **to capture** | **v6b** "A laptop on holiday abroad." | — |
| 53.38–57.88 | inbox_list | t05_inbox list hold · INBOX · six unread rows, "0 of 6 sorted" hidden with the badge; the first row keeps its focus ring (subject truncates before the app name); no row opened · **to capture** | **v7** "Then six emails to handle."<br>**v7b** "Some want a rule bent." | — |
| 57.88–63.38 | inbox_card | t05_inbox, the genuine row "What we monitor and why" (Tarrowby intranet) opened, framed on From, subject and body; no verb buttons in frame, nothing pressed · **to capture** | **v8** "What would you do with this one?" | — |
| 63.38–68.61 | room_end | t06_room_end 25.48 to 30.71 s (voiced run): Chidi drinking at the machine, Fatima walks over; world bubbles hidden, her line as a burned caption (shot 3.83 to 5.03 s) · TRAINING ROOM | **v9** "Out in the depot, the day goes on." | Fatima: "Depot's heaving today." (her first pair-chat draw in the recorded take) |
| 68.61–74.11 | close | End card: Acceptable use / Make the calls · Learn where the line sits / plate "Learn on Hacktivity.co.uk" (5.5 s) | **v10** "Make the calls, learn where the line sits, on Hacktivity.co.uk." | — |

Total **74.11 s**: 4.87 + 5.40 + 5.00 + 3.40 + 5.11 + 3.00 + 6.50 + 3.00 + 4.50 + 3.00 + 3.00 + 3.60 + 3.00 + 4.50 + 5.50 + 5.23 + 5.50. Hook 4.87 s (limit 5.0), close 5.5 s.

## Narrator fit

Measured clips are the trimmed Sulafat files in `~/video-takes-local/ca17/vo/Sulafat_v2/trim/`. New lines are estimated from the 2.3 words/s rule and checked against measured lines of the same length (real reads run 10 to 20% under on plain lines).

| Line | Text | Audible s | Need s (0.2 lead + audible + 0.15 tail) | Slot s | Spare s |
|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 5.112 (at card start, own preroll) | 5.14 | 5.40 | 0.26 |
| v1b | A working day at a haulage firm. | 2.136 | 2.49 | 5.00 | 2.51 |
| v1c | This episode: acceptable use. | 2.808 | 3.16 | 3.40 | 0.24 |
| **v11** (new) | You play the attacker first. | about 1.9 (5 words; v2's 5 words read 1.824) | 2.25 (estimate rule 2.52) | 3.00 | 0.48 to 0.75 |
| **v12** (new) | Your converter's on their PC. What can it reach? | about 3.0 (9 words, one stop; estimate rule 3.91 + 0.3) | 3.35 (estimate rule 4.56) | 6.50 | 1.9 to 3.1 |
| v2 | Then you make the calls. | 1.824 | 2.17 | 3.00 | 0.83 |
| **v13** (new) | Set five calls, then see what held. | about 2.3 (7 words, one stop; v1b's 7 words read 2.136) | 2.65 (estimate rule 3.69) | 4.50 | 0.8 to 1.8 |
| v4 | Football at lunch. | 1.584 | 1.93 | 3.00 | 1.07 |
| v6 | A complaint into a free chatbot. | 2.592 | 2.94 | 3.60 | 0.66 |
| v6b | A laptop on holiday abroad. | 2.328 | 2.68 | 3.00 | 0.32 |
| v7 + v7b | Then six emails to handle. / Some want a rule bent. | 1.872 + 1.968 | 0.2 + 1.872 + 0.25 + 1.968 + 0.15 = 4.44 | 4.50 | 0.06 |
| v8 | What would you do with this one? | 1.656 | 2.01 | 5.50 | 3.49 |
| v9 | Out in the depot, the day goes on. | 2.160 | in + 0.2 to in + 2.36; Fatima's speech from shot 3.83 (1.47 s clear) | 5.23 | — |
| v10 | Make the calls, learn where the line sits, on Hacktivity.co.uk. | 5.256 | 5.36 (cue at 0.1) | 5.50 | 0.14 |

Clearances around cast lines: v1c ends about 18.28 s; Nilesh's sentence 3 starts at 18.79 s (0.51 s clear). His speech ends 23.63 s; v11 starts 23.98 s (0.35 s clear). v12 ends by about 30.0 s; the Send press is at about shot 6.3 s (33.1 s), so no narration sits over the press.

Captions (two lines of at most 32 characters, no one-word last line): v11 "You play the attacker first." (28, one line); v12 "Your converter's on their PC." / "What can it reach?" (29 / 18, two cues if the read has a clear stop); v13 "Set five calls, / then see what held." (15 / 19). Cast captions: "Nilesh, service desk." (21); "Every rule here has a 'because'." (32); "First the dispatch desk, / as an outsider," (24 / 15); "then the week, / then the 'can I?' cards." (14 / 24). Card titles: "You plant a free converter" (26), "You sit at the same desk" (24).

## New narrator lines to voice (exact text)

- **v11** "You play the attacker first."
- **v12** "Your converter's on their PC. What can it reach?"
- **v13** "Set five calls, then see what held."

Changed card text (not voiced): blue card "You sort the everyday moments" becomes "You sit at the same desk"; new red card "You plant a free converter".

Retired to the reserve (voiced, unused): v3 "A borrowed badge.", v5 "A colleague's login."

## Truth check of the new lines

- v11: the play stage casts the learner as "someone outside Tarrowby" who planted a fake converter (`strings.stages.play.text`), and it runs before the defend stages (`stages`: brief, play, flip, defend, debrief).
- Red card "You plant a free converter": "Last week you put a 'free PDF converter' where a search would find it. Somebody at the dispatch desk installed it." (same string).
- v12: "Your converter is running on the shared dispatch PC" (`play.params.intro`). "What can it reach?" is the attacker's question; the game asks it of the week's lunchtime visit (`visits[0].lines`, file layer). The trailer shows the desktop file that answers it.
- Blue card "You sit at the same desk": the flip heading is "The same desk, from the chair", and the brief says "Then you sit at that desk for a week".
- v13: "Five calls came up at that desk ... Set them the way you would have, then run the two lunchtimes to see what held." (`defend.practice.strings.launchText`).
- Nilesh's sentence 3 is the ink's welcome line word for word (`nilesh_solanki.ink`, hub, not `defend_complete`).
- The inbox still has six emails (four rule-breaking requests, two genuine notices) and follows the cards (`episode-model.js`: practice, then the sort drill, then the inbox, inside the defend stage).

## Cast cut points (new clip)

`tts_cache/ca17_acceptable_use_defend/bc83cd940ac6d53ec6a7427ea37019bb.mp3` (nilesh_solanki, 12.072 s), `silencedetect` at -40 dB, 0.12 s: "Nilesh," 0.21 to 0.79; "service desk." 0.93 to 1.62; gap 1.62 to 2.54; "Every rule here has a 'because'." 2.54 to 4.73; gap 4.73 to 5.03; "First the dispatch desk, as an outsider," 5.03 to 8.42; gap 8.42 to 8.75; "then the week, then the 'can I?' cards." 8.75 to 9.87; gap 9.87 to 10.42; "If you're not sure, ask." 10.42 to 11.79.

- Set both cuts from `silencedetect` on the recorded take's own audio, and express them from the take's speech start, not from `n1_start` plus a constant (on the old take, real speech came 0.23 s after the mark). Hook: in = speech start minus 0.20 s, out = the middle of the gap after "because" (clip 4.88). If the take's gap moves, keep the hook at or under 5.0 s by moving the in-point, never by cutting into "because". Format: in = sentence 3 start minus 0.12 s, out = its end plus 0.15 s, which must stay at least 0.25 s before "If".
- The open card sits between hook and format, so the two halves of the take need not join.

## Notes for the takes and edit

- **Hook and format are one take (t01).** Fresh game, first visit, `--set kit_quiet=true`; no bark within 2 s of the chat opening. The chat stays open, with no menu, through sentence 3's end plus 0.15 s. The bar prints the whole four-sentence line, so it is masked in every aspect and burned captions carry the line, sentence-timed.
- **Desk (t08).** The look lines are the attacker's reasoning and may be read on screen. The tracker ("Ways in found N of 5", and the pips that name the ways in) is a tally and names the week's answers, so it is hidden. The summary after the send ("You sent the customer list. You used: ...") is never in a window; the cut lands on the press.
- **Week (t09).** The week's option buttons sit next to each call and point at the safe choice, so they are hidden. The lunchtime results, the "finds" and the points never show. The flip screen ("You got out with something worth selling...", a branch line) is skipped by the entry state.
- **Cards (t04).** Wanted cards now S11 (topic), S03 (bins), S01, S09, S12. The deck baseline changed on 27 Nov, so the seed must be found again. Never press the drill's X: it closes the whole kiosk.
- **Inbox (t05).** The list hold shows rows only. The genuine card holds at least 6.5 s in the take (the old take held 5.55 s).
- **End (t06).** Unchanged: in 25.48, out 30.71; "depot" in v9 and in Fatima's line 1.5 s apart (edit plan question 3).
- **Never on screen or spoken:** the sort intro, the bin hint "Only when the rules really leave it open.", every feedback line and reason, "Where the cards went", any score, count or percentage, the inbox badge, any fake's body, the HR "reasonable personal use" body, the Brief card, Nilesh sentence 4, the desk tracker and summary, the week's options, results, finds and points, the flip's landed or missed line, Fatima's `ca17_react` lines and the debrief.
- **"playtest" label:** no shot may frame the player's chat portrait or any "playtest" label; check every take's frames at full size.
- `BE_SPRITE=female_office_worker_v2` on every take that shows the room. Commit take scripts before running them.

## Open questions for the owner

1. **The attacker half.** The trailer now shows the outsider's desk (red card, desk shot, flip) because the episode has one. Recommendation: keep; it lifts O1 and O2, which round 2 scored 0. Alternative: the round 2 defend-only shape at about 66 s, which no longer matches the episode.
2. **Card titles.** Red "You plant a free converter", blue "You sit at the same desk". Recommendation: keep. Alternatives: red "You work the open desk", blue "You take the other chair".
3. **Three cards, not five.** Football, chatbot and laptop abroad (one per answer) make room for the desk and the week. The badge and login cards (v3, v5, already voiced) are dropped. Recommendation: accept.
4. **v12 "Your converter's on their PC. What can it reach?"** The question uses the game's own words for the attacker's next step. Recommendation: keep. Fallback: "Your converter's on their PC." alone.
5. **The desk's look line on screen.** The shield line shows why the converter got in ("Nobody checked your converter when it arrived."). It is attacker reasoning, not a defend answer. Recommendation: show it.
6. **Length 74.11 s**, inside 70 to 75 s. The music block copied from ca13 (start 95.545 s) must still have 74.11 s of track before its silent tail; check before the edit.
7. Carried over: the close tagline (one per episode type), the end moment, the opened inbox card, the inbox lines and the title ("Acceptable use") stand as round 2 recommended.
