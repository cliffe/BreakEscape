# ca17 trailer script, round 4 (Acceptable use): the outsider first

## Changes since round 3

- **Desk (t08):** the Ridgeline Shield click is dropped and kept in reserve. The shot is the look screen's intro under v12, a click on Customers_all at 3.0 s, its line on screen 4.0 s, then Send. 6.5 s becomes 7.0 s.
- **Send press:** mousedown, 0.2 s held with the button pressed, mouseup; the cut is the mouseup frame, one frame before `.shd-summary` can render. A frame check proves no summary shows. The same recipe is in `docs/video/takes_ca17.md` (t08).
- **Week (t09):** the intro and Monday's prompt are background texture, not text to read. Monday's card may show, because the shield line is gone. The chip is **YOUR WEEK**; the claim that the chips copy kiosk step labels is corrected.
- **v12** is now "Your converter's on the dispatch PC. What can it reach?", captioned in two cues of at most 28 characters a line.
- **Timing:** hook out at clip 4.92 and format in at 4.92 (recorded exception, below); format out at clip 10.17 (5.25 s); open card 5.7 s with v1 at +0.2; red card 3.4 s; `room` 5.0 to 4.0 s; `card_b` 3.6 to 3.4 s; `inbox_list` 4.5 to 4.8 s; `room_end` 5.23 to 5.33 s (speech end + 0.3); close 5.5 to 5.7 s. **Total 74.89 s.**
- **Format caption** is three cues, broken near the clip's pauses. Every caption line is rebroken to 28 characters or fewer, including v1, v10 and the hook.
- **Music:** Gently Decaying (the committed ca17 choice), start moved from 66.314 to 69.04 s so its drop at relative 65.42 lands before `room_end` and the lift lands in the close. ca13's block is not used.
- **New:** per-shot scale table, caption-overlap rule for the three cards, close-X patch in 1:1, bar-mask exception, accepted-tails list, close-text reveal at 0.1 s.
- Unchanged from r3: shot order, seats, chapter-card titles, the three cards, the montage order and the voiced lines v1 to v10 (as voiced 25 Nov). Still to voice: v11, v12 (new text) and v13; all three durations below are estimates.

Status: script round 4, 28 Nov 2026. Not captured, not voiced (v11 to v13), not rendered. Owner card: none yet.

## Owner rules in force

The trailer stands alone as a sell for the training, with narrator VO about the course throughout. Open on a strong in-game line, cut to the 5.0 s cold-open limit; open card with v1. Name the topic in VO over footage that shows it. Chapter cards are title only; each says what is being done, never what to check. In-game cast lines, no narrator over a character line. End on a living-office moment, never host advice. `ca-close` carries the tagline and the Hacktivity.co.uk call, and the card text and the spoken close use the same words. Spoilers are fine except answers, tells, advisory lines and tallies. No narration over verdict buttons. The narration never says "kiosk". PeaceFolk bed (D331); one track per episode. VO budget: M3's two reads (rate and stops), 0.25 s between cues, 0.2 s clear of cast lines, 0.2 s lead and at least 0.3 s tail per shot. Caption lines at most 28 characters. Close 5.7 s. No "Break Escape" on screen; no real case named. Whole-number output scales only.

## Shape

Nilesh opens with his name and his point. The office, the topic, then Nilesh sets out the order. Red card: you plant the converter. At the desk the learner, as the outsider, opens the one file that answers "what can it reach?" on a PC someone else left open, and sends it. The flip. Blue card: the same desk, your chair. Five calls set for the week, then the "can I?" sort, then an inbox where some emails want a rule bent. The end is Fatima joining Chidi at the drinks machine.

Seats: `full` for hook, room, topic, format and room_end; `attack` for red_card and desk (seat label ATTACKER); the flip join runs from desk into blue_card; `defend` from blue_card to inbox_card (seat label DEFENDER).

Chips are the edit's own labels, not game text: SERVICE DESK (hook, format), TRAINING ROOM (room, room_end), "CAN I?" CARDS (topic, bins, cards), THE DESK (desk), **YOUR WEEK** (week), INBOX (inbox_list, inbox_card). THE DESK is also the play step's label in the kiosk strip (`stepLabels.play`); YOUR WEEK is the week scene's own strip label. The week shot's strip reads "Defend" when the kiosk strip is in frame, so no chip claims to copy the strip.

## Shot table

| Time (s) | Shot | On screen | Narrator (VO) | Game voice |
|---|---|---|---|---|
| 0.00–4.91 | hook | t01_nilesh_talk, in = clip 0.01 (0.20 s before "Nilesh,"), out = clip 4.92 · SERVICE DESK · Nilesh's person-chat portrait, first visit, `kit_quiet` true; the game bar masked (it prints all four sentences); burned captions "Nilesh, service desk." (clip 0.21 to 1.62) then "Every rule here / has a 'because'." (2.54 to 4.73) · **to capture** (t01 re-take) | — | Nilesh: "Nilesh, service desk. Every rule here has a 'because'." (sentences 1 and 2 of `bc83cd94`, 12.072 s) |
| 4.91–10.61 | open | Title: Acceptable use / Tarrowby Logistics (5.7 s) | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." (cue at +0.2) | — |
| 10.61–14.61 | room | t06_room_end 10.4 to 14.4 s · TRAINING ROOM · the depot office from a fixed camera, Fatima and Chidi seated at the table, Nilesh by the training screen; Chidi gets up at shot 2.57 s and is still walking at the cut. Silent take. Fallback t02_room_wide 3.2 to 7.2 s | **v1b** "A working day at a haulage firm." | — |
| 14.61–18.01 | topic | t04_sort_cards, card S11 "Plug in a USB stick a supplier handed you at a fair" held · "CAN I?" CARDS · card text only, bins out of frame, nothing pressed · **to capture** | **v1c** "This episode: acceptable use." | — |
| 18.01–23.26 | format | t01_nilesh_talk, in = clip 4.92, out = clip 10.17 (0.30 s after "cards", 0.25 s before "If") · SERVICE DESK · same take and framing as the hook; the bar masked; burned captions in three cues: "First the dispatch desk," (clip 5.03 to about 7.4), "as an outsider, / then the week," (about 7.4 to 9.0), "then the 'can I?' cards." (about 9.0 to 10.17) · **to capture** (t01 re-take) | — | Nilesh: "First the dispatch desk, as an outsider, then the week, then the 'can I?' cards." (sentence 3, speech 5.03 to 9.87; sentence 4 is never heard) |
| 23.26–26.66 | red_card | attack chapter card, title only: "You plant a free converter" (3.4 s), tab ATTACKER | **v11** "You play the attacker first." | — |
| 26.66–33.66 | desk | t08_dispatch_desk · THE DESK · attacker seat · the shared dispatch PC on the monitor bezel. Shot clock: the look screen's intro holds, cursor parked, to 2.6 s (text is background; v12 carries the question); the cursor moves to the desktop file "Customers_all" and **clicks at 3.0 s**; its line shows ("Every customer, address and contact. It's on the desktop, so it opens for anyone signed in here.") and is held 2.8 s; the cursor moves to "Send this one" (0.5 s), rests 0.5 s, **mousedown at 6.8 s, held 0.2 s with the button pressed, mouseup at 7.0 s = the cut**. The Ridgeline Shield is never clicked (reserve). The "Ways in found" tracker is hidden · **new take** | **v12** "Your converter's on the dispatch PC. What can it reach?" | — |
| 33.66–36.66 | blue_card | flip join desk to blue_card (12 to 16 frames, inside the 3.0 s), then the defend chapter card, title only: "You sit at the same desk" (3.0 s), tab DEFENDER | **v2** "Then you make the calls." | — |
| 36.66–41.16 | week | t09_week_desk · YOUR WEEK · defender seat · the week scene just opened: the intro line and Monday's call card show as background texture (neither is meant to be read in 4.5 s), with the five-day strip all unset; the options row and the run row hidden, nothing set, no lunchtime run · **new take** | **v13** "Set five calls, then see what held." | — |
| 41.16–44.16 | bins | t04_sort_cards (or t04b), card S03 "Install a free PDF editor you found online" with all three bins in frame; the cursor sweeps **Allowed, Not allowed, Ask first** (the order the next three cards answer in) with equal dwell; nothing pressed, no reason panel · "CAN I?" CARDS · **to capture** | — (silent) | — |
| 44.16–47.16 | card_a | t04_sort_cards, S01 "Stream the football on your work laptop at lunch", card only · **to capture** | **v4** "Football at lunch." | — |
| 47.16–50.56 | card_b | t04_sort_cards, S09 "Paste a customer's complaint into a free public chatbot", card only · **to capture** | **v6** "A complaint into a free chatbot." | — |
| 50.56–53.56 | card_c | t04_sort_cards, S12 "Take your work laptop on holiday abroad", card only · **to capture** | **v6b** "A laptop on holiday abroad." | — |
| 53.56–58.36 | inbox_list | t05_inbox list hold · INBOX · six unread rows, "0 of 6 sorted" hidden with the badge; the first row keeps its focus ring (subject truncates before the app name); no row opened · **to capture** | **v7** "Then six emails to handle."<br>**v7b** "Some want a rule bent." | — |
| 58.36–63.86 | inbox_card | t05_inbox, the genuine row "What we monitor and why" (Tarrowby intranet) opened, framed on From, subject and body; no verb buttons in frame, nothing pressed · **to capture** | **v8** "What would you do with this one?" | — |
| 63.86–69.19 | room_end | t06_room_end 25.48 to 30.81 s (voiced run): Chidi drinking at the machine, Fatima walks over; world bubbles hidden, her line as a burned caption (shot 3.83 to 5.03 s); the cut is her speech end + 0.30 · TRAINING ROOM | **v9** "Out in the depot, the day goes on." | Fatima: "Depot's heaving today." (her first pair-chat draw in the recorded take) |
| 69.19–74.89 | close | End card: Acceptable use / Make the calls · Learn where the line sits / plate "Learn on Hacktivity.co.uk" (5.7 s); card text revealed at 0.1 s so it is up when v10 starts | **v10** "Make the calls, learn where the line sits, on Hacktivity.co.uk." (cue at +0.1) | — |

Total **74.89 s**: 4.91 + 5.70 + 4.00 + 3.40 + 5.25 + 3.40 + 7.00 + 3.00 + 4.50 + 3.00 + 3.00 + 3.40 + 3.00 + 4.80 + 5.50 + 5.33 + 5.70. Inside 70 to 75 s with 0.11 s in hand. Hook 4.91 s (limit 5.0), close 5.7 s.

## Narrator fit

Measured clips are the trimmed Sulafat files in `~/video-takes-local/ca17/vo/Sulafat_v2/trim/`. v11, v12 and v13 are **estimates until voiced**; they are taken from the nearest measured lines (5-word reads run 1.82 to 2.59 s; v1b's 7 words read 2.14 s) and checked against M3's two reads.

Cue start = shot start + 0.2, except v10 (+0.1). v7b follows v7 by 0.25.

| Line | Text | Audible s | Cue start | Cue end | Next cut | Tail s |
|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 5.112 | 5.11 | 10.22 | 10.61 | 0.39 |
| v1b | A working day at a haulage firm. | 2.136 | 10.81 | 12.95 | 14.61 | 1.66 |
| v1c | This episode: acceptable use. | 2.808 | 14.81 | 17.62 | 18.01 | 0.39 |
| **v11** (EST) | You play the attacker first. | about 1.9; ceiling 2.5 | 23.46 | 25.36 to 25.96 | 26.66 | 1.30 to 0.70 |
| **v12** (EST) | Your converter's on the dispatch PC. What can it reach? | about 3.7 (3.3 to 4.0); rate read 5.7 | 26.86 | 30.56 (rate read 32.56) | 33.46 (mousedown) | 2.9 (0.9 on the rate read) |
| v2 | Then you make the calls. | 1.824 | 33.86 | 35.68 | 36.66 | 0.98 |
| **v13** (EST) | Set five calls, then see what held. | about 2.5 (2.3 to 2.8) | 36.86 | 39.36 | 41.16 | 1.80 |
| v4 | Football at lunch. | 1.584 | 44.36 | 45.94 | 47.16 | 1.22 |
| v6 | A complaint into a free chatbot. | 2.592 | 47.36 | 49.95 | 50.56 | 0.61 |
| v6b | A laptop on holiday abroad. | 2.328 | 50.76 | 53.09 | 53.56 | 0.47 |
| v7 | Then six emails to handle. | 1.872 | 53.76 | 55.63 | (v7b) | 0.25 gap |
| v7b | Some want a rule bent. | 1.968 | 55.88 | 57.85 | 58.36 | 0.51 |
| v8 | What would you do with this one? | 1.656 | 58.56 | 60.22 | 63.86 | 3.64 |
| v9 | Out in the depot, the day goes on. | 2.160 | 64.06 | 66.22 | Fatima 67.69 | 1.47 |
| v10 | Make the calls, learn where the line sits, on Hacktivity.co.uk. | 5.256 | 69.29 | 74.55 | 74.89 | 0.34 |

M3 second read (the longer read governs), for the three estimated lines: v11 5 words, rate 2.85 s, needs 0.2 + 2.85 + 0.3 = 3.35 s in 3.4 s (slack 0.05); v12 10 words, rate 5.70 s (stops read 5.25 s), needs 6.20 s in 7.0 s (slack 0.80); v13 7 words, rate 3.99 s, needs 4.49 s in 4.5 s (slack 0.01). If a voiced clip runs longer than its slot allows, the shot lengthens from `room` first, never from `inbox_list`.

**Clearances around cast lines.** Hook: Nilesh's "because" ends in the shot at 4.72 s; v1 starts at 5.11 (0.39 s clear). v1c ends 17.62; Nilesh's sentence 3 starts in the shot at 18.12 (0.50 s clear). His speech ends 22.96; v11 starts 23.46 (0.50 s clear). v12 ends by 32.56 on the slowest read; the Send mousedown is at 33.46, so no narration sits over the press. v9 ends 66.22; Fatima starts 67.69 (1.47 s). Fatima's speech ends 68.89; the cut is 0.30 s later; v10 starts 69.29 (0.40 s clear).

**Accepted tails under M17's 0.8 s.** v1 0.39, v1c 0.39, v6 0.61, v6b 0.47, v7b 0.51, v10 0.34 (all at or above M3's 0.3 s gate). Meeting 0.8 s on all six would add about 2.3 s, past 75 s. Lines that already meet it: v1b, v11 (on the 1.9 s read), v12, v2, v13, v4, v8, v9.

**v10 and the close card.** The card text is revealed at 0.1 s (not M13's validated 0.8 s) so the words are on screen when v10 starts. This needs a lint and still probe in all three aspects at the edit; if the probe fails, fall back to v10 at +0.8 and a 6.4 s close, paid for by `room` (4.0 to 3.4 s) and `card_b` (3.4 to 3.0 s).

### Captions (each line at most 28 characters; counts in brackets)

| Cue | Caption |
|---|---|
| Hook, sentence 1 | "Nilesh, service desk." [21] |
| Hook, sentence 2 | "Every rule here [15] / has a 'because'." [16] |
| v1 | "Hacktivity Cyber Aware: [23] / Security awareness training [27] / you can play." [13] |
| v1b | "A working day [14] / at a haulage firm." [19] |
| v1c | "This episode: [14] / acceptable use." [18] |
| Format cue 1 | "First the dispatch desk," [24] |
| Format cue 2 | "as an outsider, [15] / then the week," [14] |
| Format cue 3 | "then the 'can I?' cards." [24] |
| v11 | "You play the attacker first." [28] |
| v12 | cue 1 "Your converter's [16] / on the dispatch PC." [21]; cue 2 "What can it reach?" [18] |
| v2 | "Then you make the calls." [24] |
| v13 | "Set five calls, [15] / then see what held." [19] |
| v4 | "Football at lunch." [18] |
| v6 | "A complaint into [16] / a free chatbot." [15] |
| v6b | "A laptop on [12] / holiday abroad." [15] |
| v7 | "Then six emails [15] / to handle." [10] |
| v7b | "Some want [9] / a rule bent." [13] |
| v8 | "What would you do [18] / with this one?" [14] |
| v9 | "Out in the depot, [18] / the day goes on." [16] |
| Fatima (bubble hidden) | "Depot's heaving today." [22] |
| v10 | "Make the calls, learn [21] / where the line sits, [19] / on Hacktivity.co.uk." [20]; hidden if the card shows the same words (`onCard: "hide"`) |
| Card titles | "You plant a free converter" [26]; "You sit at the same desk" [24] |

Format cue boundaries are estimates: set them from `silencedetect` on the recorded take (small pauses near clip 7.4 to 7.6 s and 8.42 to 8.75 s), not from the numbers here. Cue 3 is 24 characters in about 1.2 s (20 characters a second); if the take makes it tighter, start cue 3 at the pause and let cue 2 end with it. If the real read sounds rushed (the clause is 8 words in about 1.1 s of speech), re-roll the welcome line instead of stretching the captions.

**Caption footprint on the cards (M18).** At 16:9 zoom 2 the lowest 26% of the 540 px window is source y 509 to 579, which overlaps the lower part of the two-line card box (to y 583) on the football and chatbot cards. Set `voPos: "top"` on card_a, card_b and card_c (all three, so the caption sits in one place), and check one still per card at 16:9 and 1:1 before the render.

## Scale table (output scales, whole numbers only)

16:9 and 1:1 use zoom 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. Cards are rendered full frame in each aspect (no take scale). "Fallback" applies when the dry-run measurement says the first choice does not fit.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, format | 1 (whole frame; the close X may stay) | 1.125, window x about 1103 to 1643 (Nilesh's 518 px portrait, 11 px each side) | 1, window x 840 to 1920, **close X patched** (below) |
| room | 1, or 2 on the table and machine | 1.125 | 1, or 2 on the table and machine |
| topic | 2 (card foot above the bin tops) | 1.125 (t04b) | 2 (t04b) |
| desk | 2 if the bezel is 960 px or narrower, else 1 | 0.5625 whole bezel, with an **inset magnifier at 1.125** on the look panel and Send (1.6875 if the panel is under 360 px) | 1; fallback 2 if the bezel is 540 px or narrower |
| week | 2; fallback 1 | 1.125 on intro and card; fallback 0.5625 | 2; fallback 1 |
| bins | 2, whole panel (y about 270 to 810) | 1.125 (t04b) | 2 (t04b) |
| card_a, card_b, card_c | 2, window foot above the bin tops | 1.125 (t04b), bins patched | 2 (t04b), bins patched or window foot above them |
| inbox_list | 2 if the list fits one window, else 1 | 0.5625 whole panel | 1 |
| inbox_card | 2 on the card pane | 1.125 on the pane | 2 on the pane |
| room_end | 1, or 2 on the machine | 1.125 | 1, or 2 on the machine |

**Close X in 1:1.** The hook and format window (zoom 1, x 840 to 1920) includes the kiosk close X at about (1890, 30). Cover it with a flat patch in the frame's own background colour (about 70 by 70 px at x 1850 to 1920, y 0 to 70, sampled from the take), on both shots. 9:16 and 16:9 at zoom 1 are not patched (16:9 keeps the X, which is part of the unchanged chat frame). Check the full-size 1:1 still for the patch edge.

## Exceptions recorded

1. **Hook and format cuts.** The gap after "because" is 0.294 s at -40 dB (0.14 s at -55 dB), so 0.3 s cannot sit on both sides. Both cuts are centred on the -55 dB gap at clip 4.92, 0.15 s from the words each side. The hook is 4.91 s.
2. **Bar mask (M11).** The hook and format shots mask the game's subtitle bar in every aspect and burn sentence-timed captions. The bar prints all four sentences of the welcome, one of which is never heard, and four sentences cannot be read in 4.9 s. This departs from M11's "the game's own subtitle is the caption, no mask".
3. **Tails under 0.8 s** (list above).
4. **Beat grid.** Cuts are driven by voice, takes and clearances; none is snapped to the music grid (offsets not computed; open and close are not placed on bars). Music start 69.04 gives bars every 2.726 s; choose a start offset at the edit only if a bar lands within 0.1 s of open or close for free.
5. **Reading rate on the desk.** The Customers_all line (16 words) is on screen 4.0 s (4.0 words a second), at the top of the comfortable muted rate, and the cursor is moving for the last 1.0 s. Accepted because the line is the payoff of the shot and v12 has already named what it answers.

## Music

Gently Decaying (`PeaceFolk/Gently Decaying.mp3`, analysis `gently_decaying_75.json`), the choice committed in `tools/video/edits/ca17_trailer_r1.json` (one track per episode, commit 2badd683b). ca13's Guitar Motif block is not used.

- **Start 69.04 s** (the bar after 66.314, +2.726 s), `length` 74.89, `fade_out` 2.5, `gain_db` -5 as in the committed edit.
- The track's drop sits at relative 65.42 s from 66.314 (absolute 131.737 s) and stays low (bar rms 0.05) to relative 73.6 s. From 66.314 that drop would land 1.56 s into `room_end` (under v9) and keep the close on a flat bed. From 69.04 the drop lands at 62.69 s in the edit, 1.17 s before `room_end` (near the end of `inbox_card`), and the lift returns at 70.87 s, 1.68 s into the close, so the close builds under v10 and the fade-out covers the last 2.5 s (72.39 to 74.89). Bars at 69.04 and after read rms 0.136 to 0.146, the same level as the committed start.
- The window 69.04 to 143.93 s of the 187.2 s file holds the whole edit.

## New narrator lines to voice (exact text)

- **v11** "You play the attacker first."
- **v12** "Your converter's on the dispatch PC. What can it reach?"
- **v13** "Set five calls, then see what held."

Durations are estimates until voiced (table above). Nothing else needs voicing; v1, v1b, v1c, v2, v4, v6, v6b, v7, v7b, v8, v9 and v10 are kept as voiced on 25 Nov. Old v12 "Your converter's on their PC. What can it reach?" is retired (not voiced).

Retired to the reserve (voiced, unused): v3 "A borrowed badge.", v5 "A colleague's login." Reserve footage: the Ridgeline Shield click and its look line ("Paused 'indefinitely' since Monday. Nobody checked your converter when it arrived.").

## Truth check of the new lines

- v11: the play stage casts the learner as "someone outside Tarrowby" who planted a fake converter (`strings.stages.play.text`), and it runs before the defend stages (`stages`: brief, play, flip, defend, debrief).
- Red card "You plant a free converter": "Last week you put a 'free PDF converter' where a search would find it. Somebody at the dispatch desk installed it." (same string).
- v12: "Your converter is running on the shared dispatch PC" (`play.params.intro`); the bezel reads "Dispatch PC" (`play.params.heading`). "What can it reach?" is the attacker's question; the Customers_all line answers it.
- Customers_all and "Send this one": desktop file with `send: true`; "Send this one" is the shared-desk default `sendLabel`, shown once a sendable item is selected.
- Blue card "You sit at the same desk": the flip heading is "The same desk, from the chair", and the brief says "Then you sit at that desk for a week".
- v13: "Five calls came up at that desk ... Set them the way you would have, then run the two lunchtimes to see what held." (`defend.practice.strings.launchText`).
- Week chip YOUR WEEK is the week scene's own strip label (`DEFAULT_WEEK_TEXT.stripLabel`).
- Nilesh's sentence 3 is the ink's welcome line word for word (`nilesh_solanki.ink`, hub, not `defend_complete`).
- The inbox has six emails (four rule-breaking requests, two genuine notices) and follows the cards (`episode-model.js`: practice, then the sort drill, then the inbox, inside the defend stage).
- Montage: S01 is Allowed, S09 Not allowed, S12 Ask first, one per answer. The bins sweep runs in that same order (Allowed, Not allowed, Ask first), so a muted viewer can match each card to a bin.

## Cast cut points (welcome clip)

`tts_cache/ca17_acceptable_use_defend/bc83cd940ac6d53ec6a7427ea37019bb.mp3` (nilesh_solanki, 12.072 s), `silencedetect` at -40 dB, 0.12 s: "Nilesh," 0.21 to 0.79; "service desk." 0.93 to 1.62; gap 1.62 to 2.54; "Every rule here has a 'because'." 2.54 to 4.73; gap 4.73 to 5.03; "First the dispatch desk, as an outsider," 5.03 to 8.42; gap 8.42 to 8.75; "then the week, then the 'can I?' cards." 8.75 to 9.87; gap 9.87 to 10.42; "If you're not sure, ask." 10.42 to 11.79. At -55 dB the edges widen to about 4.86 ("because" ends) and 5.00 ("First" starts), so the middle of the gap is 4.92 to 4.93.

- Set the cuts from `silencedetect` on the recorded take's own audio, expressed from the take's speech start, not from `n1_start` plus a constant. Hook: in = speech start minus 0.20 s, out = the gap's middle (clip 4.92). Format: in = clip 4.92, out = sentence 3's end + 0.30 (clip 10.17), which stays at least 0.25 s before "If". If the take's gap moves, keep the hook at or under 5.0 s by moving the in-point, never by cutting into "because".
- The open card sits between hook and format, so the two halves of the take need not join.

## Notes for the takes and edit

- **Hook and format are one take (t01).** Fresh game, first visit, `--set kit_quiet=true`; no bark within 2 s of the chat opening. The chat stays open, with no menu, through sentence 3's end plus 0.30 s. The bar prints the whole four-sentence line, so it is masked in every aspect (exception 2) and burned captions carry the line, sentence-timed.
- **Desk (t08).** The tracker ("Ways in found N of 5" and the pips that name the ways in) is a tally and is hidden. The summary after the send ("You sent the customer list. You used: ...") never shows. The Send press is a split click (mousedown, 0.2 s held, mouseup); the cut is the mouseup frame, and a frame check on every frame of the shot window asserts no `.shd-summary` appears. Details in `docs/video/takes_ca17.md`.
- **Week (t09).** The week's option buttons sit next to each call and point at the safe choice, so they are hidden. The lunchtime results, the finds and the points never show. The flip screen ("You got out with something worth selling...", a branch line) is skipped by the entry state. The intro and Monday's prompt are texture (see the shot table).
- **Cards (t04).** Wanted cards S11 (topic), S03 (bins), S01, S09, S12. The deck baseline changed on 27 Nov, so the seed must be found again. Never press the drill's X: it closes the whole kiosk.
- **Inbox (t05).** The list hold shows rows only. The genuine card holds at least 6.5 s in the take; the shot uses 5.5 s. `inbox_list` keeps its 4.8 s whatever else moves.
- **End (t06).** In 25.48, out 30.81 (speech end + 0.30); "depot" in v9 and in Fatima's line 1.5 s apart (edit plan question 3). `room` takes t06 10.4 to 14.4 s.
- **Flip into the blue card.** The join desk to blue_card is the flip (12 to 16 frames, 0.4 to 0.53 s), then the blue chapter card, as `CA_THEME_TWO_SEATS.md` orders it (red card, attack footage, flip, blue card). The flip frames sit inside the card's 3.0 s, so the title is readable for about 2.5 s and v2, at +0.2, begins mid-flip; five words read fine. Lint acceptance of a flip join into a chapter card is to be confirmed on the first lint run (one flip per trailer, which this is).
- **Never on screen or spoken:** the sort intro, the bin hint "Only when the rules really leave it open.", every feedback line and reason, "Where the cards went", any score, count or percentage, the inbox badge, any fake's body, the HR "reasonable personal use" body, the Brief card, Nilesh sentence 4, the desk tracker and summary, the week's options, results, finds and points, the flip's landed or missed line, Fatima's `ca17_react` lines and the debrief.
- **"playtest" label:** no shot may frame the player's chat portrait or any "playtest" label; check every take's frames at full size.
- `BE_SPRITE=female_office_worker_v2` on every take that shows the room. Commit take scripts before running them.

## Open questions for the owner

1. **The attacker half.** Keep; the episode has one and the trailer follows its order.
2. **Card titles.** Red "You plant a free converter", blue "You sit at the same desk". Alternatives: red "You work the open desk", blue "You take the other chair".
3. **Three cards, not five.** Football, chatbot and laptop abroad, one per answer.
4. **v12 wording.** "the dispatch PC" matches the bezel and Nilesh's "dispatch desk". Fallback: "Your converter's on the dispatch PC." alone.
5. **The reserved shield click.** Kept out of the trailer; available if a later cut wants the attacker's reasoning and the week shot shows a different day's card.
6. **Length 74.89 s**, inside 70 to 75 s with 0.11 s spare. Any voiced clip that runs long takes its time from `room` (4.0 s floor 3.4 s), never from `inbox_list`.
7. Carried over: the close tagline, the end moment, the opened inbox card, the inbox lines and the title "Acceptable use" stand as round 2 recommended.
