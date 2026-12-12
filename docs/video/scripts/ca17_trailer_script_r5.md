# ca17 trailer script (Acceptable use): the outsider first

Status: script r5, 28 Nov 2026. Not rendered. Narrator lines v1 to v13 other than v1c and v9 are voiced and measured. v1c and v9 are new and still to voice (estimates below). Takes marked "to capture" are in `docs/video/takes_ca17.md`. Owner card: none yet.

## What this script does

1. Opens on Nilesh with his name and his point: "Every rule here has a 'because'."
2. Names the course (open card, v1), the firm (v1b), the topic with a definition (v1c, over a card from the drill), then lets Nilesh set out the order.
3. Red card, the attacker seat: you planted a free converter. At the shared dispatch PC the outsider opens the one file that answers "what can it reach?" and sends it.
4. The flip. Blue card: the same desk, your chair. The week's call about the free converter, then the "can I?" cards (a bin sweep and three cards), then one inbox with the Formatmoor email opened.
5. The lesson is said once: "Not sure it's allowed? Ask first." (v9, over the drinks machine), then Fatima joins Chidi.
6. Closes in two stages. Stage 1: the Hacktivity Cyber Aware mark, the "The only..." line on the card and spoken (`only`), the episode name, and "Also inside:" with three chips. Stage 2: the plate "Learn on Hacktivity.co.uk", spoken (`cta`).

ca17 has an attacker seat since the 27 Nov play stage: the learner is the outsider who planted a converter and now picks and sends one file from the shared dispatch PC (`scenario.json.erb:725`, `:963` onwards; stage order brief, play, flip, defend, debrief, `:444`). The tab ATTACKER, the red card, v11 and v12 are true to it.

## Owner rules in force

The trailer stands alone as a sell for the training, with narrator VO about the course throughout. Open on a strong in-game line, cut to the 5.0 s cold-open limit; open card with v1. Name the topic in VO over footage that shows it, with a definition of at most 12 words. Chapter cards are title only; each says what is being done. In-game cast lines are never doubled by narrator VO. The trailer states its one lesson once, in words the episode has. Spoilers are fine except scores, tallies, grades, debrief pages and a full worked lure that could be copied and sent. No narration over verdict buttons. The narration never says "kiosk". PeaceFolk bed (D331); one track per episode. VO budget: M3's two reads (rate and stops), 0.25 s between cues, 0.2 s clear of cast lines, 0.2 s lead and at least 0.3 s tail per shot (0.8 s where the clip is measured, M17). Caption lines at most 28 characters. The close runs in two stages (S4, S5, W3): the "The only..." line and "Also inside:" on stage 1, then the plate "Learn on Hacktivity.co.uk", the last words spoken. No "Break Escape" on screen; no real case named. Whole-number output scales only.

## Shape

Nilesh opens with his name and his point. The office, the topic, then Nilesh sets out the order. Red card: you planted the converter. At the desk the learner, as the outsider, opens the one file that answers "what can it reach?" on a PC someone else left open, and sends it. The flip. Blue card: the same desk, your chair. The week's call about a free converter, the "can I?" sort, then one inbox where the Formatmoor email asks a question. The lesson over the drinks machine, Fatima joining Chidi, then the two-stage close.

Seats: `full` for hook, room, topic, format and room_end; `attack` for red_card and desk (seat label ATTACKER); the flip join runs from desk into blue_card; `defend` from blue_card to inbox (seat label DEFENDER).

Chips are the edit's own labels, not game text: SERVICE DESK (hook, format), TRAINING ROOM (room, room_end), "CAN I?" CARDS (topic, bins, cards), THE DESK (desk), YOUR WEEK (week), INBOX (inbox). THE DESK is also the play step's label in the kiosk strip (`stepLabels.play`); YOUR WEEK is the week scene's own strip label (`DEFAULT_WEEK_TEXT.stripLabel`). The week shot's strip reads "Defend" when the kiosk strip is in frame, so no chip claims to copy the strip.

## Shot table

| Time (s) | Shot | On screen | Narrator (VO) | Game voice |
|---|---|---|---|---|
| 0.00–4.91 | hook | t01_nilesh_talk, in = clip 0.01 (take 9.173; the first picture frame is 9.133, never start earlier), out = clip 4.92 (take 14.09) · SERVICE DESK · Nilesh's person-chat portrait, first visit, `kit_quiet` true; the game bar masked (it prints all four sentences); burned captions "Nilesh, service desk." (clip 0.21 to 1.62) then "Every rule here / has a 'because'." (2.54 to 4.73) | — | Nilesh: "Nilesh, service desk. Every rule here has a 'because'." (sentences 1 and 2 of `bc83cd94`, 12.072 s) |
| 4.91–10.61 | open | Title: Acceptable use / Tarrowby Logistics (5.7 s) | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." (cue at +0.2) | — |
| 10.61–13.81 | room | t06_room_end 10.4 to 13.6 s · TRAINING ROOM · the depot office from a fixed camera, Fatima and Chidi seated at the table, Nilesh by the training screen; Chidi gets up at shot 2.57 s and is walking at the cut. Silent take. Fallback t02_room_wide 3.2 to 6.4 s | **v1b** "A working day at a haulage firm." | — |
| 13.81–18.41 | topic | t04_sort_cards, card S11 "Plug in a USB stick a supplier handed you at a fair" held · "CAN I?" CARDS · card text only, bins out of frame, nothing pressed · **to capture** | **v1c (NEW)** "Acceptable use: the rules for work kit and data." (9 words) | — |
| 18.41–23.62 | format | t01_nilesh_talk, in = clip 4.92 (take 14.09), out = clip 10.137 (take 19.30; the take's chat closes at 19.31 and the frame at 19.333 is the room map, so the out is the last chat frame) · SERVICE DESK · same take and framing as the hook; the bar masked; burned captions in three cues: "First the dispatch desk," (clip 5.03 to about 7.5), "as an outsider, / then the week," (about 7.5 to 9.06), "then the 'can I?' cards." (9.06, set by ear, to 10.137) | — | Nilesh: "First the dispatch desk, as an outsider, then the week, then the 'can I?' cards." (sentence 3, speech 5.03 to 9.875; sentence 4 is never heard) |
| 23.62–26.82 | red_card | attack chapter card, title only: "You planted a free converter" (3.2 s), tab ATTACKER | **v11** "You play the attacker first." | — |
| 26.82–33.82 | desk | t08_dispatch_desk · THE DESK · attacker seat · the shared dispatch PC on the monitor bezel. Shot clock: the look screen's intro holds, cursor parked, to 2.6 s (text is background; v12 carries the question); the cursor moves to the desktop file "Customers_all" and **clicks at 3.0 s**; its line shows ("Every customer, address and contact. It's on the desktop, so it opens for anyone signed in here.") and is held 2.8 s; the cursor moves to "Send this one" (0.5 s), rests 0.5 s showing the button's hover fill, **mousedown at 6.8 s, held 0.2 s, mouseup at 7.0 s = the cut**. The Ridgeline Shield is never clicked (reserve). The "Ways in found" tracker is hidden · **to capture** | **v12** "Your converter's on the dispatch PC. What can it reach?" | — |
| 33.82–36.82 | blue_card | flip join desk to blue_card (12 to 16 frames, inside the 3.0 s), then the defend chapter card, title only: "You sit at the same desk" (3.0 s), tab DEFENDER | **v2** "Then you make the calls." | — |
| 36.82–40.92 | week | t09_week_desk · YOUR WEEK · defender seat · the week scene with **Tuesday's tile selected**: the free converter call ("A price list will not open ... A search result offers a free converter with an Install button.", `:487`) shows as the call card, the five-day strip all unset, cursor parked off the card and strip. The intro line and the card are texture, not text to read in 4.1 s; the Install button and the word "converter" are the picture. Options row and run row hidden, nothing set, no lunchtime run · **to capture** | **v13** "Set five calls, then see what held." | — |
| 40.92–43.22 | bins | t04_sort_cards (or t04b), card S03 "Install a free PDF editor you found online" with all three bins in frame; the cursor sweeps **Allowed, Not allowed, Ask first** (the order the next three cards answer in) at about 0.75 s each; nothing pressed, no reason panel · "CAN I?" CARDS · **to capture** | — (silent) | — |
| 43.22–45.82 | card_a | t04_sort_cards, S01 "Stream the football on your work laptop at lunch", card only · **to capture** | **v4** "Football at lunch." | — |
| 45.82–49.22 | card_b | t04_sort_cards, S09 "Paste a customer's complaint into a free public chatbot", card only · **to capture** | **v6** "A complaint into a free chatbot." | — |
| 49.22–52.22 | card_c | t04_sort_cards, S12 "Take your work laptop on holiday abroad", card only · **to capture** | **v6b** "A laptop on holiday abroad." | — |
| 52.22–59.72 | inbox | t05_inbox, **one continuous shot** · INBOX · the six-row list held (six unread rows, "0 of 6 sorted" hidden with the badge; the first row keeps its focus ring; subjects only), the cursor clicks the Formatmoor row ("Convert any file, free, no install") at **shot 4.4 s**, and the opened card is held 3.1 s, framed on From, subject and body ("Everyone uses Formatmoor! Upload your file and convert it here, free, no install needed: ..."); no verb buttons in frame, nothing pressed · **to capture** | **v7** "Then six emails to handle." (cue +0.2); **v7b** "Some want a rule bent." (0.25 s after v7); **v8** "What would you do with this one?" (cue at the click + 0.2) | — |
| 59.72–65.05 | room_end | t06_room_end 25.48 to 30.81 s (voiced run): Chidi drinking at the machine, Fatima walks over; world bubbles hidden, her line as a burned caption (shot 3.83 to 5.03 s); the cut is her speech end + 0.30 · TRAINING ROOM | **v9 (NEW)** "Not sure it's allowed? Ask first." (the lesson) | Fatima: "Depot's heaving today." (her first pair-chat draw in the recorded take) |
| 65.05–71.35 | close, stage 1 | `ca-close`, stage 1: the wordmark, the "The only..." line (three lines, from 0.8 s into the close), "Acceptable use", "Also inside:" and three chips; `only` cue at +1.0 s, `onCard: "hide"` | **only** (batch clip) "The only security awareness training where you play the attacker first." | — |
| 71.35–74.95 | close, stage 2 | `ca-close`, stage 2: the plate "Learn on Hacktivity.co.uk"; `cta` cue at +0.2 s, `onCard: "hide"` | **cta** (batch clip) "Learn on Hacktivity.co.uk." | — |

Total **74.95 s**: 4.91 + 5.70 + 3.20 + 4.60 + 5.21 + 3.20 + 7.00 + 3.00 + 4.10 + 2.30 + 2.60 + 3.40 + 3.00 + 7.50 + 5.33 + 6.30 + 3.60. Inside 70 to 75 s with 0.05 s in hand. Hook 4.91 s (limit 5.0); the close runs 9.9 s in two stages. If a voiced clip needs more than its slot, the levers in order are: `bins` 2.30 to 1.80 (0.6 s a bin), then dropping `room` with v1b (3.2 s), never `inbox` or the cards.

### Close card

```json
"ca": {
  "name": "Acceptable use",
  "hacktivity": "Hacktivity",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "alsoInside": ["'Log in as me'", "Passwords on sticky notes", "What work monitors"],
  "stages": { "split": 6.3 },
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 }
}
```

- The `only` line is a claim about the course, and ca17 now has an attacker seat, so the default order is honest here: wordmark, the line under it, the name, "Also inside:", the chips. No `only_pos`.
- 0.0 to 1.0 s: the halves slide in, meet and shrink (0.4 s each), then the text. 1.0 to 6.3 s, stage 1: the three `only` lines (27, 23, 19), "Also inside:" (12) and the chips (14, 25, 18), one to a line in 9:16 and 1:1. From 6.3 s (71.35 s), stage 2: the plate "Learn on Hacktivity.co.uk" (25). No `tagline`.
- `only` starts at 1.0 s as its words are on the card; both clips carry `onCard: "hide"`. The `.srt` keeps both cues. Nothing in `vo[]` refers to the chips.
- Lint and still-probe the close in all three aspects at both stages before the render (M13). The 1:1 stack has the least room.
- "Also inside" sources, none repeating the lesson: "'Log in as me'" is Colin's "Watch my inbox?" email, "Could you log in as me and keep an eye on my inbox? You've got my password from last time." (`:282` to `:284`). "Passwords on sticky notes" is Wednesday's call: "The note on the monitor has her password. Anyone at this desk can read it." (`:513`). "What work monitors" is the intranet notice "What we monitor and why" (`:325`) and the debrief heading "What's monitored, and the limits" (`:738`).

## Narrator fit

Measured clips are the trimmed Sulafat files in `~/video-takes-local/ca17/vo/Sulafat_v2/trim/`; `only` and `cta` are the batch clips `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s) and `cta.mp3` (3.048 s). Measurements are in `docs/video/ca_final5_vo_manifest.md` and `ca_final5_vo_measured.json`. v1c and v9 are **estimates until voiced**.

Cue start = shot start + 0.2, except `only` (+1.0) and v8 (the row click + 0.2). v7b follows v7 by 0.25.

| Line | Text | Audible s | Cue start | Cue end | Next cut or cue | Tail s |
|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 5.112 | 5.11 | 10.22 | 10.61 | 0.39 |
| v1b | A working day at a haulage firm. | 2.136 | 10.81 | 12.95 | 13.81 | 0.86 |
| **v1c** (EST, new) | Acceptable use: the rules for work kit and data. | about 3.6 (3.2 to 4.0); ceiling 4.1 | 14.01 | 17.61 | 18.41 | 0.80 (0.30 at the ceiling) |
| v11 | You play the attacker first. | 2.160 | 23.82 | 25.98 | 26.82 | 0.84 |
| v12 | Your converter's on the dispatch PC. What can it reach? | 3.816 (pause 2.52 to 2.93) | 27.02 | 30.84 | 33.62 (mousedown) | 2.78 |
| v2 | Then you make the calls. | 1.824 | 34.02 | 35.84 | 36.82 | 0.98 |
| v13 | Set five calls, then see what held. | 3.072 (pause 1.44 to 1.83) | 37.02 | 40.09 | 40.92 | 0.83 |
| v4 | Football at lunch. | 1.584 | 43.42 | 45.00 | 45.82 | 0.82 |
| v6 | A complaint into a free chatbot. | 2.592 | 46.02 | 48.61 | 49.22 | 0.61 |
| v6b | A laptop on holiday abroad. | 2.328 | 49.42 | 51.75 | 52.22 | 0.47 |
| v7 | Then six emails to handle. | 1.872 | 52.42 | 54.29 | (v7b) | 0.25 gap |
| v7b | Some want a rule bent. | 1.968 | 54.54 | 56.51 | 56.82 (v8) | 0.31 |
| v8 | What would you do with this one? | 1.656 | 56.82 | 58.48 | 59.72 | 1.24 |
| **v9** (EST, new) | Not sure it's allowed? Ask first. | about 2.2 (1.9 to 2.4) | 59.92 | 62.12 | Fatima 63.55 | 1.43 (1.23 at 2.4) |
| only | The only security awareness training where you play the attacker first. | 4.752 | 66.05 | 70.80 | 71.35 (split) | 0.55 |
| cta | Learn on Hacktivity.co.uk. | 3.048 | 71.55 | 74.60 | 74.95 | 0.35 |

**The two new lines.**

- v1c: 9 words, one stop (the colon). M3's script-estimate reads are 5.13 s (rate) and 4.76 s (stops); both are longer than the 4.1 s the slot allows, so the shot rests on a syllable estimate instead: 13 syllables at the measured Sulafat pace of 0.26 to 0.31 s a syllable (v1 at 0.256, the old v1c "This episode: acceptable use." at 0.31 with the colon pause) gives 3.3 to 4.0 s, 2.5 words a second at 3.6 s. After voicing the real-take clause of M3 governs: the clip must be at most 4.1 s (0.2 + clip + 0.3 inside the 4.6 s shot) and should be at most 3.6 s to keep the 0.8 s tail.
- v9: 6 words, one stop. Rate read 3.42 s, stops read 3.27 s; the slot from the cue (59.92) to 0.2 s before Fatima (63.35) is 3.43 s, so the longer read fits with 0.01 s slack. Real Sulafat reads of this size run about 2.0 to 2.4 s.

**Clearances around cast lines.** Hook: Nilesh's "because" ends in the shot at 4.72 s; v1 starts at 5.11 (0.39 s clear). v1c ends 17.61 on the estimate (18.11 at the ceiling); Nilesh's sentence 3 starts in the shot at 18.52 (0.91 s clear; 0.41 at the ceiling). His speech ends at 23.37; v11 starts 23.82 (0.45 s clear). v12 ends by 30.84; the Send mousedown is at 33.62, so no narration sits over the press. v9 ends 62.12 on the estimate (62.32 at 2.4 s); Fatima starts 63.55. Fatima's speech ends 64.75; the cut is 0.30 s later; `only` starts 66.05 (1.30 s clear).

**Accepted tails under 0.8 s.** v1 0.39, v6 0.61, v6b 0.47, `only` 0.55 (to the stage split), `cta` 0.35, v7b 0.31 to v8; all at or above M3's 0.3 s gate. Meeting 0.8 s on v1, v6, v6b and `cta` would add about 1.9 s, past 75 s. Lines that meet it: v1b, v11, v12, v2, v13, v4, v8, v9 (on the estimate), and v1c on the estimate.

### Captions (each line at most 28 characters; counts in brackets)

| Cue | Caption |
|---|---|
| Hook, sentence 1 | "Nilesh, service desk." [21] |
| Hook, sentence 2 | "Every rule here [15] / has a 'because'." [16] |
| v1 | "Hacktivity Cyber Aware: [23] / Security awareness training [27] / you can play." [13] |
| v1b | "A working day [14] / at a haulage firm." [19] |
| v1c | "Acceptable use: the rules [25] / for work kit and data." [22] |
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
| v9 | "Not sure it's allowed? [22] / Ask first." [10] |
| Fatima (bubble hidden) | "Depot's heaving today." [22] |
| only | "The only security awareness [27] / training where you play [23] / the attacker first." [19]; on the card, cue hidden (`onCard: "hide"`) |
| cta | "Learn on Hacktivity.co.uk." [26]; on the plate, cue hidden |
| Card titles | "You planted a free converter" [28]; "You sit at the same desk" [24] |
| Chips | "'Log in as me'" [14]; "Passwords on sticky notes" [25]; "What work monitors" [18] |

**v12 split.** Cue 1 runs to the middle of the measured pause, clip 2.72 s (29.74 s in the film); cue 2 starts there. Set both from `silencedetect` on the clip. The Customers_all click is at 29.82 s, about 0.13 s before the question is spoken (clip 2.93); at that gap it reads as one moment, so the click stays at shot 3.0.

**Format cues.** Cue 1 and cue 2 boundaries come from `silencedetect` on the recorded take: pauses at clip 7.45 to 7.53 and 7.73 to 7.83 (-40 dB). There is no pause of 0.08 s or more between "week," and "then the 'can I?' cards"; a dip near clip 9.02 to 9.09 marks it. **Cue 3 starts at clip 9.06 and is set by ear.** It runs to 10.137, about 1.08 s for 24 characters (22 characters a second): at the edge, acceptable for a short line. If the real read sounds rushed, re-roll the welcome line instead of stretching the captions.

**Caption footprint (M18).** At 16:9 zoom 2 the lowest 26% of the 540 px window is source y 509 to 579, which overlaps the lower part of the two-line card box (to y 583) on the football and chatbot cards. Set `voPos: "top"` on card_a, card_b and card_c (all three, so the caption sits in one place). Check one still per shot at 16:9, 9:16 and 1:1 before the render on the cards, **the desk** (the look line and Send are must-read) **and the week card**, once t08 and t09 are measured.

## Scale table (output scales, whole numbers only)

16:9 and 1:1 use zoom 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. Cards are rendered full frame in each aspect (no take scale). "Fallback" applies when the dry-run measurement says the first choice does not fit.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, format | 1 (whole frame; the close X may stay) | 1.125, window x about 1103 to 1643 (Nilesh's 518 px portrait, 11 px each side) | 1, window x 840 to 1920, **close X patched** (below) |
| room | 1, or 2 on the table and machine | 1.125 | 1, or 2 on the table and machine |
| topic | 2 (card foot above the bin tops) | 1.125 (t04b) | 2 (t04b) |
| desk | 2 if the bezel is 960 px or narrower, else 1 | 0.5625 whole bezel, with an **inset at `scale: 2`** (a 1.125 zoom) on the look panel and Send (`scale: 3` if the panel is under 360 px) | 1; fallback 2 if the bezel is 540 px or narrower |
| week | 2; fallback 1 | 1.125 on intro and card; fallback 0.5625 | 2; fallback 1 |
| bins | 2, whole panel (y about 270 to 810) | 1.125 (t04b) | 2 (t04b) |
| card_a, card_b, card_c | 2, window foot above the bin tops | 1.125 (t04b), bins patched | 2 (t04b), bins patched or window foot above them |
| inbox | 2 if the list and the card pane fit one window, else 1 | 0.5625 whole panel for the list; 1.125 on the card pane after the row click (the crop changes at the click frame; the lint is checked on the first pass) | 1; 2 on the card pane after the click |
| room_end | 1, or 2 on the machine | 1.125 | 1, or 2 on the machine |

The inset's `scale` is in output pixels per source pixel (the lint accepts 1.5 to 4), so a 9:16 zoom of 1.125 is written as `scale: 2` and 1.6875 as `scale: 3`.

**Close X in 1:1.** The hook and format window (zoom 1, x 840 to 1920) includes the kiosk close X at about (1890, 30). Cover it with a flat patch in the frame's own background colour (about 70 by 70 px at x 1850 to 1920, y 0 to 70, sampled from the take), on both shots. 9:16 and 16:9 at zoom 1 are not patched (16:9 keeps the X, which is part of the unchanged chat frame). Check the full-size 1:1 still for the patch edge.

## Exceptions recorded

1. **Hook and format cuts.** The gap after "because" is 0.294 s at -40 dB (0.14 s at -55 dB), so 0.3 s cannot sit on both sides. Both cuts are centred on the -55 dB gap at clip 4.92 (take 14.021 to 14.166), 0.15 s from the words each side. The hook is 4.91 s.
2. **Bar mask (M11).** The hook and format shots mask the game's subtitle bar in every aspect and burn sentence-timed captions. The bar prints all four sentences of the welcome, one of which is never heard, and four sentences cannot be read in 4.9 s. This departs from M11's "the game's own subtitle is the caption, no mask". Owner-facing: needs CA0's yes.
3. **Tails under 0.8 s** (list above).
4. **Beat grid (M10).** Cuts are driven by voice, takes and clearances; none is snapped to the music grid, and the close's stage split (71.35 s) sits 0.47 s after a bar (bars every 2.726 s from the track start). Owner-facing: needs CA0's yes.
5. **Reading rate on the desk.** The Customers_all line (16 words) is on screen 4.0 s (4.0 words a second), at the top of the comfortable muted rate, and the cursor is moving for the last 1.0 s. Accepted because the line is the payoff of the shot and v12 has already named what it answers.
6. **T7 ending.** The shot after the lesson is Fatima's "Depot's heaving today.", which is not a question about the topic. The lesson (v9) is said over the drinks machine before her line, and the close follows. Owner-facing: needs CA0's yes.
7. **S2 and S3.** v11 and v12 are the two attacker-side narrator lines S2 asks for ("Your converter's on the dispatch PC. What can it reach?" is the outsider's own question, in second person). S3's ca17 line was updated on 28 Nov for the play stage; the attacker claims rest on `:725` and the play params (`:963` onwards). The "The only..." line is the batch's fixed course claim.

## Music

Gently Decaying (`PeaceFolk/Gently Decaying.mp3`, analysis `gently_decaying_75.json`), the choice committed in `tools/video/edits/ca17_trailer_r1.json` (one track per episode).

- **Start 74.492 s** (bar 27 of the analysis grid: 66.314 + 3 x 2.726), `length` 74.95, `fade_out` 2.5, `gain_db` -5 as in the committed edit. The opening bar reads rms 0.146, the same level as the committed start (0.137).
- The track's drop sits at absolute 131.737 s and the lift at 139.915 s (rms 0.053 to 0.087). From 74.492 the drop lands at 57.245 s in the edit, under the opened Formatmoor card and 2.5 s before `room_end`, so the low bed runs under v9 and Fatima, and the lift lands at 65.423 s, 0.37 s into the close, so the bed builds as the card slides in and carries `only` and `cta`. The fade-out covers 72.45 to 74.95 s.
- The window 74.492 to 149.44 s of the 187.2 s file holds the whole edit (bars at 145.367 and 148.093 read rms 0.115 and 0.125).

## New narrator lines to voice (exact text)

- **v1c** "Acceptable use: the rules for work kit and data." (replaces "This episode: acceptable use.")
- **v9** "Not sure it's allowed? Ask first." (replaces "Out in the depot, the day goes on.")

Estimates until voiced are in the table above. Nothing else needs voicing; v1, v1b, v2, v4, v6, v6b, v7, v7b, v8, v11, v12 and v13 stay as voiced, and `only` and `cta` are the batch clips. Retired to the reserve (voiced, unused): old v1c "This episode: acceptable use.", old v9 "Out in the depot, the day goes on.", v10 "Make the calls, learn where the line sits, on Hacktivity.co.uk.", v3 "A borrowed badge.", v5 "A colleague's login." Reserve footage: the Ridgeline Shield click and its look line ("Paused 'indefinitely' since Monday. Nobody checked your converter when it arrived.").

## Truth check of the lines and cards

- v11: the play stage casts the learner as "someone outside Tarrowby" who planted a fake converter (`strings.stages.play.text`), and it runs before the defend stages.
- Red card "You planted a free converter": "Last week you put a 'free PDF converter' where a search would find it. Somebody at the dispatch desk installed it." (`:725`). The past tense is the episode's own.
- v12: "Your converter is running on the shared dispatch PC" (`play.params.intro`); the bezel reads "Dispatch PC" (`play.params.heading`). "What can it reach?" is the attacker's question; the Customers_all line answers it.
- Customers_all and "Send this one": desktop file with `send: true`; "Send this one" is the shared-desk default `sendLabel`, shown once a sendable item is selected.
- Blue card "You sit at the same desk": the flip heading is "The same desk, from the chair", and the brief says "Then you sit at that desk for a week".
- v13: "Five calls came up at that desk ... Set them the way you would have, then run the two lunchtimes to see what held." (`defend.practice.strings.launchText`). Tuesday's call (`:485` to `:487`) is the free converter with an Install button, the same trick the red card set up.
- v1c: the brief frames the episode as what the firm's own rules allow; the cards cover kit (a USB stick, a laptop abroad, antivirus) and data (a complaint pasted into a chatbot). The definition has 9 words, under the 12 allowed.
- v9: paraphrases `habitLine` "When you are not sure whether something is allowed, ask first rather than assume." (`:748`) and the send-off "When the rules really leave it open, ask first" (`:753`).
- The inbox has six emails (four rule-breaking requests, two genuine notices) and follows the cards (`episode-model.js`: practice, then the sort drill, then the inbox, inside the defend stage). The opened email is `e17_free_tool`, Formatmoor, "Convert any file, free, no install" (`:383` to `:393`); its body is 19 words and names no one to copy. It ties the inbox back to the converter in the red card, the week and the bins' PDF-editor card.
- Week chip YOUR WEEK is the week scene's own strip label (`DEFAULT_WEEK_TEXT.stripLabel`).
- Nilesh's sentence 3 is the ink's welcome line word for word (`nilesh_solanki.ink`, hub, not `defend_complete`). Sentence 4 ("If you're not sure, ask.", ink `:36`) is never heard in the cut; the lesson is said by v9.
- Montage: S01 is Allowed, S09 Not allowed, S12 Ask first, one per answer. The bins sweep runs in that same order, so a muted viewer can match each card to a bin.

## Cast cut points (welcome clip)

`tts_cache/ca17_acceptable_use_defend/bc83cd940ac6d53ec6a7427ea37019bb.mp3` (nilesh_solanki, 12.072 s), `silencedetect` at -40 dB, 0.12 s: "Nilesh," 0.21 to 0.79; "service desk." 0.93 to 1.62; gap 1.62 to 2.54; "Every rule here has a 'because'." 2.54 to 4.73; gap 4.73 to 5.03; "First the dispatch desk, as an outsider," 5.03 to 8.42; gap 8.42 to 8.75; "then the week, then the 'can I?' cards." 8.75 to 9.87; gap 9.87 to 10.42; "If you're not sure, ask." 10.42 to 11.79. At -55 dB the edges widen to about 4.86 ("because" ends) and 5.00 ("First" starts), so the middle of the gap is 4.92 to 4.93.

On the 28 Nov take (n1_start 9.163 on the take clock): hook in take 9.173, out 14.09 (4.92 s); format in 14.09, out 19.30 (clip 10.137). "cards" ends at clip 9.875 (-40 dB) or 9.92 (-55 dB), so the format cut is 0.22 to 0.26 s after the words and 0.28 s before "If". The chat closes at take 19.314 and the frame at 19.333 is the room map; frame-check the last three frames of the format shot.

- Set the cuts from `silencedetect` on the recorded take's own audio, expressed from the take's speech start, not from `n1_start` plus a constant. If the take's gap moves, keep the hook at or under 5.0 s by moving the in-point, never by cutting into "because".
- The open card sits between hook and format, so the two halves of the take need not join.

## Notes for the takes and edit

- **Hook and format are one take (t01).** Fresh game, first visit, `--set kit_quiet=true`; no bark within 2 s of the chat opening. The bar prints the whole four-sentence line, so it is masked in every aspect (exception 2) and burned captions carry the line, sentence-timed.
- **Desk (t08).** The tracker ("Ways in found N of 5" and the pips that name the ways in) is a tally and is hidden. The summary after the send ("You sent the customer list. You used: ...") never shows. The Send press is a split click (mousedown, 0.2 s held, mouseup); the cut is the mouseup frame. The button has a hover and focus fill but no pressed state, so the hold reads as the hover fill, not a visible press; the script does not claim one, and no game CSS is added for the trailer. The send handler is a `click` listener that renders the summary synchronously, so the check is in two parts: in-page just before `mouse.up()`, assert no `.shd-summary` exists; then, on the extracted frames, check that the last frame inside the out-point shows the look panel and no summary. Details in `docs/video/takes_ca17.md`.
- **Week (t09).** Click Tuesday's strip tile before the hold (`select()` marks nothing, `shared-desk-week-minigame.js:79`), then park the cursor off the card and the strip. The week's option buttons sit next to each call and point at the safe choice, so they are hidden. The lunchtime results, the finds and the points never show. The flip screen ("You got out with something worth selling...", a branch line) is skipped by the entry state.
- **Cards (t04).** Wanted cards S11 (topic), S03 (bins), S01, S09, S12. The deck baseline changed on 27 Nov, so the seed must be found again. Never press the drill's X: it closes the whole kiosk. The topic card is held 4.6 s.
- **Inbox (t05).** One continuous take: the list held 4.4 s with no row open, the click on the Formatmoor row (wherever it sorts; the row is timed 15:30), the opened card held at least 3.1 s. The first row's focus ring cannot be avoided, and its subject truncates before the app name; the list shows subjects only. The inbox shot keeps 7.5 s whatever else moves.
- **End (t06).** In 25.48, out 30.81 (speech end + 0.30); `room` takes t06 10.4 to 13.6 s.
- **Flip into the blue card.** The join desk to blue_card is the flip (12 to 16 frames, 0.4 to 0.53 s), then the blue chapter card, as `CA_THEME_TWO_SEATS.md` orders it (red card, attack footage, flip, blue card). The flip frames sit inside the card's 3.0 s, so the title is readable for about 2.5 s and v2, at +0.2, begins mid-flip; five words read fine. Lint acceptance of a flip join into a chapter card is to be confirmed on the first lint run (one flip per trailer).
- **Never on screen or spoken:** the sort intro, the bin hint "Only when the rules really leave it open.", every feedback line and reason, "Where the cards went", any score, count or percentage, the inbox badge, the HR "reasonable personal use" body, the Brief card, the desk tracker and summary, the week's options, results, finds and points, the flip's landed or missed line, Fatima's `ca17_react` lines and the debrief.
- **"playtest" label:** no shot may frame the player's chat portrait or any "playtest" label; check every take's frames at full size.
- `BE_SPRITE=female_office_worker_v2` on every take that shows the room. Commit take scripts before running them.

## Open questions for the owner

1. **The attacker half.** Keep; the episode has one and the trailer follows its order.
2. **Card titles.** Red "You planted a free converter", blue "You sit at the same desk". Alternatives: red "You work the open desk", blue "You take the other chair".
3. **Three cards, not five.** Football, chatbot and laptop abroad, one per answer.
4. **v12 wording.** "the dispatch PC" matches the bezel and Nilesh's "dispatch desk". Fallback: "Your converter's on the dispatch PC." alone.
5. **The reserved shield click.** Kept out of the trailer; available if a later cut wants the attacker's reasoning and the week shot shows a different day's card.
6. **Length 74.95 s**, inside 70 to 75 s with 0.05 s spare. Any voiced clip that runs long takes its time by the levers under the shot table.
7. **Recorded exceptions needing a yes:** the bar mask (exception 2), the beat grid (4) and the T7 ending (6).
