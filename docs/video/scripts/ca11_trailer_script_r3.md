# ca11 trailer script (Misdirected data): the notepad, then the desk that sent it

Status: script, 28 Nov 2026, against the reworked episode (stages `brief, play, flip, defend, debrief`; `scenarios/ca11_misdirected_data/scenario.json.erb:412-418`). Not captured, not voiced (eleven new narrator lines), not rendered. Length **74.11 s**. It supersedes `ca11_trailer_script_r2.md`. The takes named below were checked in dry runs on 28 Nov (bridge barks, notepad, inbox); every figure marked "measured" comes from those runs or from `ffprobe` on the cached clips.

## Owner rules in force

The trailer stands alone as a sell for the training, with narrator VO about the course throughout; points are spoken over the footage that shows them, never put on a slide. Open on an in-game line, cut to the 5.0 s cold-open limit; open card with v1. Name and define the topic over footage of it. Red chapter card, attack footage, the flip, blue chapter card, then mostly defend footage; cards are title only and the narrator speaks across them. No narrator over a cast line or over verdict buttons. The first half is told in the attacker's terms. CA spoilers are fine; scores, tallies, grades and debrief pages stay off screen. The close carries the fixed "The only..." line and "Learn on Hacktivity.co.uk". UK English, "Cyber Security" two words, no "Break Escape" on screen, no real case named, no filler such as "and that's the point". Whole-number output scales only (16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875); less zoom on NPC chats. Captions at most 28 characters a line, breaks between phrases. Game text that carries a point is at least about 32 output px (an inset at scale 2 of 16 px text). VO gate: rate read = words x 0.57 s, stops read = words x 0.495 s + 0.3 s per internal stop; plain lines are planned at 0.42 s a word (measured Sulafat reads of plain lines run at 0.42 on average) and colon definitions at the 0.57 figure; 0.2 s lead; at least 0.3 s clear after a line, 0.8 s where the picture allows. Narrator Sulafat. Music: PeaceFolk "Quietly Cinematic".

## Thread (one sentence)

A staff file goes to the wrong Sam; you are the stranger who reads it and uses three of its columns to get someone's pay sent to you, then you work the desk that sent it, where "Sam says he's deleted it" is the message that must still be passed on.

Every shot serves that sentence: the hook is the sender owning up, the attack half is the file being used, the defend half opens on the same file's aftermath (the 08:52 forward and the 09:35 look-alike quoting the same Priya row), and the end line is the lesson in the sender's own voice.

| Half | Trick | Matches |
|---|---|---|
| Attack (notepad) | the HR export sent to the wrong Sam: payroll number, date of birth and postcode pass Payroll's phone check | |
| Defend (inbox) | 08:52 "Fwd: Sam says he's deleted it", the same file; 09:35 look-alike quoting Priya Nair's payroll number and start date from that file | yes: same file, same Priya row |

Seat labels: ATTACKER from the red card to land (the notepad is a real attacker seat, `play.params.mode: "taker"`, goal "Get someone's Friday pay sent to you."); DEFENDER from the blue card to fake; none on the room and title shots. The flip join runs from land into the blue card.

Chips are the edit's own overlays, not game DOM: **CARRHOLME SERVICES** [18] (hook, end, principle: Yusuf's firm, which the wall sign in his room also reads, and the desk of the second half), **HOLLINSBROOK HOUSE** [18] (topic to land), **CARE LAUNDRY DESK** [17] (list, key, fake). The game's own strip reads Brief, The notepad, Wednesday, Defend, Debrief; no chip claims to copy it.

## Shot table

Take status: **NEW** = new take; **CHANGED** = existing take script, new entry state or actions; **VALID** = existing take, usable as recorded. Times are film time; "beat" is the music-grid beat at the shot's end (the close row gives its start). Cue = when the narrator clip starts.

| Time (s) | Beat | Shot | On screen (take, entry state, marks) | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.000–2.300 | off-grid (exception 1) | hook | **t01b_yusuf_monday_bark (NEW)** · CARRHOLME SERVICES · Yusuf seated in the room, camera static; the take writes `episode_e11_misdirected_data_state` to a defend-stage value from the page (see takes). In = `bark_start` − 0.20; out = `bark_start` + 1.79 + 0.30 (shot 2.29, set at 2.30). Bubble hidden in every format; sentence 1 burned as the caption from 0.20 to 2.10. Marks: `bubble_hidden_on`, `state_set`, `bark_start`, `s1_end`, `yusuf_pos`, `end` | none | Yusuf: "That Monday email was mine." (sentence 1 of cached `186962e1`, speech ends 1.79 s; sentence 2 starts 2.50 s and is cut) |
| 2.300–8.100 | k12 | open | Title: Misdirected data / Carrholme Services (5.80 s) | **v1** cue 2.50 | none |
| 8.100–14.033 | k21 | topic | **t03n_notepad_run (NEW)** · HOLLINSBROOK HOUSE · first screen, `.smk-body` scrollTop 0: the covering email above the six-row, eleven-column sheet, empty pad, "Jotted: 0 of 4", "Calls left: 3"; nothing picked. Whole panel only, no inset. Marks `first_screen`, `panel_box` | **v1b** cue 8.30 | none |
| 14.033–17.329 | k26 | red_card | attack chapter card, title only: "An email that isn't yours" (3.30 s), seat ATTACKER | **v2** cue 14.23 | none |
| 17.329–21.944 | k33 | goal | t03n · scrollTop 0 · the goal line "Get someone's Friday pay sent to you." with an inset at 2 on `goal_box`; the cursor travels to the Priya Nair row and rests on it (no click yet) | **v3** cue 17.53 | none |
| 21.944–25.899 | k39 | pad | t03n · scrollTop 0 · Priya Nair's row picked at 0.3 s (her name goes on the pad free), then four cells jotted about 0.6 s apart: Payroll number, Date of birth, Hours, Rate; inset at 2 on `pad_box` from 0.9 s as the list fills; "Jotted: 4 of 4" and "Calls left: 3" stay in the panel | **v4** cue 22.14 | none |
| 25.899–29.854 | k45 | call | t03n · Ring Payroll pressed at 0.3 s; `.smk-body` scrollTop set to the bottom value (about 152 measured) so the sheet, Ring button and the whole call log are in frame; inset at 2 on `log1_box` from 0.8 s: "Call 1 / Payroll number? / Answered from the pad. / Date of birth? / Answered from the pad. / Home postcode? / Give me a second, I haven't got it to hand. / Ring back when you have." | **v5** cue 26.10 | none |
| 29.854–35.128 | k53 | land | t03n · scrollTop kept at the call value for the swap: Rate cell un-jotted (0.3 s), Home postcode cell jotted (0.9 s), Ring Payroll (1.6 s); `landed` mark at **2.4 s or earlier**; then scrollTop set to `landed_top` so the landed paragraph sits mid-frame, inset at 2 on `landed_box`: "Bank details changed. It'll take effect for Friday. Three columns out of eleven. Hours and rate, the reason this file was sent, were no use to you." held to the cut. Never press "Stop calling" or "See what happened" | **v6** cue 30.85 | none |
| 35.128–39.083 | k59 | blue_card | flip join land to blue card (12 to 16 frames, 0.40–0.53 s), then the defend chapter card, title only: "Wednesday: the sender's desk", seat DEFENDER (card on screen about 3.4 s) | **v7** cue 35.73 (after the join) | none |
| 39.083–43.697 | k66 | list | **t06_inbox_list (CHANGED)** · CARE LAUNDRY DESK · the six-row list, nothing selected ("Select a message to read it."); tally "0 of 6 sorted" and team badge hidden; inset at 2 on `row_0852_box` (Yusuf Demir, his headshot, "Fwd: Sam says he's deleted it", 08:52) | **v8** cue 39.28 | none |
| 43.697–48.971 | k74 | key | t06 · the 08:52 row clicked at 0.2 s, card open: From Yusuf Demir, body "Hi, / Sam at Hollinsbrook says the email I sent on Monday wasn't for him and he's deleted it. I'd attached the HR file by mistake too. Since it's gone, do we still need to tell anyone? / Yusuf"; inset at 2 on `line_tell_anyone_box` ("Since it's gone, do we still need to tell anyone?") from 0.6 s, unlabelled; verb buttons and `.tri-actions` hidden | **v9** cue 44.20 | none |
| 48.971–52.926 | k80 | fake | t06 · the 09:35 row clicked at 0.2 s: "Confirm bank details to keep Friday's payment"; inset at 2 on `priya_line_box` ("For Priya Nair, payroll number CL-40217, start date 02/05/2022") from 0.4 to 1.7 s, then on `from_box` ("Carrholme Payroll <payroll@carrholme-payroll.example>") to the cut; buttons hidden | **v10** cue 49.27 | none |
| 52.926–58.200 | k88 | end | **t09_yusuf_finished (NEW)** · CARRHOLME SERVICES · Yusuf seated, camera static; the take writes `kit_defend_done` = true from the page (see takes). In = `audio_start` − 0.20, out = `audio_start` + 4.35 + 0.30 (shot 4.85, held to 5.27). Bubble hidden in every format; two burned cues from the clip timings: cue 1 from 0.20 to 4.10 (speech 0.00–3.17 of the clip, held across the gap), cue 2 "It isn't." from 4.10 to the cut (word at 3.97–4.35 of the clip). Marks `global_set`, `audio_start`, `s1_end`, `s2_start`, `speech_end`, `yusuf_pos`, `end` | none | Yusuf: "Sam said he'd deleted it, so it felt finished. It isn't." (cached `9f1f36b1`, 4.776 s; word gap 1.61–1.84, sentence gap 3.17–3.97, speech ends 4.35) |
| 58.200–63.473 | k96 | principle | t09 tail: the same clip continued, no cut and no change of picture (one shot of 10.55 s in the edit list: end plus principle); Yusuf stays seated (measured 8 s, no cooler walk); chip kept | **v11** cue 58.50 | none |
| 63.473–74.113 | k96 | close | `ca-close`, two stages (below). Stage 1 63.473–70.063: wordmark, the "The only..." line, "Misdirected data", "Also inside:" and three chips. Stage 2 70.063–74.113: the plate "Learn on Hacktivity.co.uk" | **only** cue 64.47; **cta** cue 70.26 (both `onCard: "hide"`) | none |

Total **74.11 s**: 2.30 + 5.80 + 5.933 + 3.296 + 4.615 + 3.955 + 3.955 + 5.274 + 3.955 + 4.614 + 5.274 + 3.955 + 5.274 + 5.273 + 10.64. Inside 70 to 75 s with 0.89 s in hand. Hook 2.30 s (limit 5.0). The close is 10.64 s: stage 1 6.59 s (10 beats), stage 2 4.05 s.

The notepad itself (topic to land, without the red card) is 23.7 s of the 74.11. That is the episode's own image: no research page, no email builder.

## VO table

Kept as voiced: **v1** (5.112 s, `Sulafat_v2`), **only** and **cta** (batch clips: `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` 4.752 s, `cta.mp3` 3.048 s; spares `only_b` 4.896 s, `cta_c` 2.880 s). Everything else is NEW. Estimates: plain lines 0.42 s a word; v1b is a colon definition at 0.57 a word; v2 and v7 from their measured twins (ca07 "First, you're the scammer." 2.064 s; ca13 "Then send it to the shared inbox." 2.28 s). Gate = cut − cue − 0.30 s (the longest clip that still clears).

| Line | Text | Words | Stops | Est. / measured | Cue | Cut | Gate | Est. tail |
|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | **5.112 measured** | 2.50 | 8.100 | 5.30 | 0.49 (accepted) |
| v1b NEW | Misdirected data: details sent to the wrong person. | 8 | 1 | 4.56 (colon, rate read) | 8.30 | 14.033 | 5.43 | 1.17 |
| v2 NEW | First, you're the stranger. | 4 | 1 | 2.10 | 14.23 | 17.329 | 2.80 | 1.00 |
| v3 NEW | Get someone's Friday pay sent to you. | 7 | 0 | 2.94 | 17.53 | 21.944 | 4.11 | 1.48 |
| v4 NEW | Pick four details. Then ring Payroll. | 6 | 1 | 2.52 | 22.14 | 25.899 | 3.46 | 1.24 |
| v5 NEW | Miss one, and they tell you which. | 7 | 1 | 2.94 | 26.10 | 29.854 | 3.45 | 0.82 |
| v6 NEW | Three details. Friday's pay comes to you. | 7 | 1 | 2.94 | 30.85 | 35.128 | 3.98 | 1.33 |
| v7 NEW | Then work the desk that sent it. | 7 | 0 | 2.40 | 35.73 | 39.083 | 3.05 | 0.95 |
| v8 NEW | Now you know what that file's worth. | 7 | 0 | 2.94 | 39.28 | 43.697 | 4.12 | 1.47 |
| v9 NEW | Sam says he's deleted it. Still tell anyone? | 8 | 1 | 3.36 | 44.20 | 48.971 | 4.47 | 1.41 |
| v10 NEW | Her real details. A fake sender. | 6 | 1 | 2.52 | 49.27 | 52.926 | 3.36 | 1.14 |
| v11 NEW | Tell your data protection officer the same day. | 8 | 0 | 3.36 | 58.50 | 63.473 | 4.67 | 1.61 |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | **4.752 measured** | 64.47 | 70.063 | 5.29 | 0.84 |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | **3.048 measured** | 70.26 | 74.113 | 3.55 | 0.80 |

Pace: v7 is seven monosyllables at 2.40 s (2.9 words a second, inside the 3.0 estimate limit); if a real take comes out faster than 3.5 words a second or sounds hurried, re-roll it or use its reserve. Every plain line has at least 0.4 s of slack between its estimate and its gate (the longest measured 7-word read is 3.34 s, inside every gate above), so only v1b and v11 carry real insurance reserves.

**Reserves** (voice only if a read misses its gate; M4: a long clip is swapped, never trimmed or given a neighbour's time):

| Line | Reserve | Words | Est. | Purpose |
|---|---|---|---|---|
| v1b | "Misdirected data: sent to the wrong person." | 7 | 3.99 | length (colon definition, the longest new read) |
| v11 | "Tell your data protection officer today." | 6 | 2.52 | length and pace (13 syllables in one breath) |
| v6 | "Three details. Her pay is redirected." | 6 | 2.52 | wording fallback: "is yours" would claim the money has already moved; on Tuesday the change is only booked |
| v7 | "Then take the sender's desk." | 5 | 2.10 | pace fallback, matches the blue card |
| only | `only_b` 4.896 s | | | fits the 5.29 gate |
| cta | `cta_c` 2.880 s | | | fits the 3.55 gate |

**Clearances around cast lines.** Hook: Yusuf's sentence 1 ends at 1.99 s of the shot (0.20 lead + 1.79); the cut is at 2.30 and v1 starts 2.50 (0.51 s clear). End: v10 ends at about 51.79 on the estimate; Yusuf's audio starts 53.126, so 1.3 s clear. His speech ends at 57.47 (53.126 + 4.35); v11 starts 58.50 (1.03 s clear). No narrator line sits over verdict buttons: they are hidden in list, key and fake, and the notepad has none.

## Burned captions

Each line at most 28 characters (counted); breaks fall between phrases.

| Cue | Caption |
|---|---|
| hook (bubble hidden) | "That Monday email [17] / was mine." [9] |
| v1 | "Hacktivity Cyber Aware: [23] / Security awareness training [27] / you can play." [13] |
| v1b | "Misdirected data: details [25] / sent to the wrong person." [25] |
| v2 | "First, you're the stranger." [27] |
| v3 | "Get someone's [13] / Friday pay sent to you." [23] |
| v4 | "Pick four details. [18] / Then ring Payroll." [18] |
| v5 | "Miss one, [9] / and they tell you which." [24] |
| v6 | "Three details. [14] / Friday's pay comes to you." [26] |
| v7 | "Then work the desk [18] / that sent it." [13] |
| v8 | "Now you know what [17] / that file's worth." [18] |
| v9 | "Sam says he's deleted it. [25] / Still tell anyone?" [18] |
| v10 | "Her real details. [17] / A fake sender." [14] |
| end, cue 1 | "Sam said he'd deleted it, [25] / so it felt finished." [20] |
| end, cue 2 | "It isn't." [9] |
| v11 | "Tell your [9] / data protection officer [23] / the same day." [13] |
| only, cta | hidden (`onCard: "hide"`); the card shows the words |
| Card titles | "An email that isn't yours" [25]; "Wednesday: the sender's desk" [28] (two lines "Wednesday:" / "the sender's desk" if the 9:16 card type is smaller than 32 px) |

v7's cue sits after the flip join (35.73 against a join that ends at 35.66), so the caption does not flicker over the glitched frames.

**Caption footprint.** The notepad's call and land beats put their point low in the panel. Set `voPos: "top"` on call and land (and on pad if its inset sits low), and place each inset above the caption footprint (the lowest 26% of the frame in 16:9, the lowest 26% of the 1920 px height in 9:16 and 1:1). Check by still in every aspect.

## Cards and chips

- Red card: "An email that isn't yours", seat ATTACKER. Truth: "This came into the office inbox overnight. It isn't for you." (`strings.stages.play.text`).
- Blue card: "Wednesday: the sender's desk", seat DEFENDER. Truth: `flipHeading` "Wednesday morning"; `flipPlay.landed` "Now you're on the Care Laundry desk at Carrholme, where your colleague Yusuf sent that email on Monday."
- **Close, two stages**, shaped as in the closed ca07 and ca17 trailers (chips on stage 1, plate alone on stage 2). No tagline.

```json
"ca": {
  "name": "Misdirected data",
  "hacktivity": "Hacktivity",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "alsoInside": ["Send only what's needed", "Same name, wrong address", "Bank-change notices"],
  "stages": { "split": 6.59 },
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 }
}
```

  - 0.0–1.0 s: the halves slide in, meet and shrink, then the text. 1.0–6.59 s, stage 1: the three `only` lines (27, 23, 19), "Misdirected data" (16), "Also inside:" (12) and the chips (23, 24, 19), one to a line in 9:16 and 1:1; 5.6 s on screen. From 6.59 s (70.063 s), stage 2: the plate "Learn on Hacktivity.co.uk" (25) alone. `only` cue at close +1.0 s (the words are on the card by 0.8 s); `cta` cue at stage 2 +0.2 s. The timing block is the one already checked in stills for ca17; the split differs, so still-probe stage 1 and stage 2 in all three aspects before the render (the 1:1 stack has the least room).
  - Nothing in `vo[]` refers to the chips. None repeats the featured lesson (tell the DPO the same day, even after a delete):
    - "Send only what's needed": the practice step "Send it properly", strike columns and pick the right Sam (`scenario.json.erb:423-437`, `defend.practice`, sender mode).
    - "Same name, wrong address": two "Sam W" entries one line apart is how Monday's file went astray (`sheet-marker-defaults.js` `DEFAULT_SENDER.recipients`, `monday.lines`; the same practice step).
    - "Bank-change notices": Payroll's weekly notice (`scenario.json.erb:221`, `e11_payroll_notice`).

## Lesson

The lesson is said once, in two voices back to back: Yusuf's "Sam said he'd deleted it, so it felt finished. It isn't." then v11 "Tell your data protection officer the same day." It is the episode's own habit line: "When personal data goes somewhere it should not, tell your DPO the same day, even if the other person says they have deleted it" (`strings.habitLine`). The ending closes its own loop: v9 asks the question over Yusuf's card, Yusuf answers it, v11 gives the principle, then the close.

## Framing and scale

Cards render full frame. Insets are rectangles of the take's own frame at scale 2 (a live crop of the playing video), labelled only where stated, with a source rectangle of 540 px wide or less so that the same inset fits 16:9, 9:16 (1080 output) and 1:1. No push-ins and no animated scale on gameplay.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, end, principle (room) | 2, source window 960 x 540 at x 385–1345, y 270–810 (Yusuf at about (684, 520) of the 1920 x 1080 frame) | 1.125, source window 540 x 960 at x 414–954, y 0–960 | 2, source window 540 x 540 at x 414–954, y 250–790 |
| topic, goal, pad, call, land (notepad) | `t03n_notepad_run` at 1: whole bezel (1180 x 838 first screen, 1040 after call 1); insets at 2 | `t03n_narrow` at 0.5625: 1080 source px wide holds the whole panel (at most 1060); inset at 2 in the band above the caption | `t03n_narrow` at 1: whole panel; inset at 2 |
| list | `t06` at 1: client 960 x 900 whole; the first-row inset at 2 | `t06b` at 1.125 (client 520 px wide, 540 window) | `t06b` at 2 |
| key, fake | `t06` at 2: source window 960 x 540 at x 480–1440, y 170–710 (list column and card pane) | `t06b` at 1.125 | `t06b` at 2 |

Both notepad takes also carry two take-page style caps (the same pattern as the narrow inbox take): the landed paragraph and the "What Payroll asked" block are wrapped to 520 px, so `landed_box` is 540 px or less in every aspect; and `t03n_narrow` caps `.minigame-game-container` at 1060 px. The dry run must measure that the eleven-column table then shows the Payroll number, Date of birth and Home postcode columns without horizontal scroll. If the table is wider than the narrowed panel, shrink cell padding in the take style; the last fallback is a set `scrollLeft` per beat with its own mark, and the name column must stay reachable for the row pick.

Text sizes on screen: every inset is 16 px game text at scale 2, so 32 output px. The notepad's own panel at scale 1 or 0.5625 is context only; no point rests on it.

## Notepad scroll plan

The panel body (`.smk-body`) scrolls inside a fixed-height bezel. `ring()` scrolls it to the bottom after every call and moves focus to "See what happened" once the run ends, so every beat sets `scrollTop` explicitly and marks it (`scroll_set` with the value and the three element rects).

| Beat | `.smk-body` scrollTop | In frame |
|---|---|---|
| topic, goal, pad | 0 | goal line, covering email, whole sheet (1084 x 272), pad, Ring button, "Calls left: 3" |
| call | bottom (about 152 measured after call 1; take the value from the dry run) | sheet rows, pad (5 lines), Ring button, "Stop calling" (never pressed), the whole call log including "Home postcode? / Give me a second, I haven't got it to hand." |
| land, swap | same as call | Rate cell (x about 705) and Home postcode cell (x about 1450) both clickable at y about 158; Ring button at y about 697 |
| land, after ring 2 | `landed_top` (the bottom value `ring()` lands on; read it in the dry run) | pad, "Call 1" and "Call 2" logs, the landed paragraph, "What Payroll asked" rows; the sheet is off the top |

## Takes

| Take | Status | Entry state | Actions | Marks | Serves |
|---|---|---|---|---|---|
| t01b_yusuf_monday_bark | **NEW** | fresh game, kiosk never opened, `BE_SPRITE=female_office_worker_v2` | camera static on the room; hide Yusuf's bubble from the start; hold at least 1 s; then in `page.evaluate`: `window.stateSync.writeGlobal('episode_e11_misdirected_data_state', {done:['brief','play','flip'], stage:'defend'})` (the bridge has no `setGlobal`); hold 7 s. Measured: bubble +0.01 s after the write, `/tts` 200 and bark audio +0.06 s, Yusuf seated at game (100, 185), camera static. Run within 15 s of load (his thirst sends him to the cooler about 30 s in) | `bubble_hidden_on`, `state_set`, `bark_start`, `s1_end` (+1.79), `s2_start` (+2.50), `audio_log`, `yusuf_pos`, `end` | hook |
| t03n_notepad_run | **NEW** (replaces t03, t03b) | fresh game, no flags (a game already opened once is not fresh) | open the kiosk, through Brief to "Open the notepad"; hold the first screen 6 s (scrollTop 0); move to the Priya Nair row by name, rest 1 s; click it; jot Payroll number, Date of birth, Hours, Rate about 0.6 s apart (`cell-payrollNumber`, `cell-dob`, `cell-hours`, `cell-rate`); hold 1 s; Ring Payroll; set scrollTop to the bottom value; hold 4 s; un-jot Rate, jot Home postcode (`cell-postcode`); Ring Payroll; set scrollTop to `landed_top`; hold 3.5 s; "See what happened"; hold the flip 3 s | `first_screen`, `panel_box`, `goal_box`, `row_pick`, `jot_1`..`jot_4`, `pad_box`, `ring_1`, `scroll_set` (each, with rects), `log1_box`, `swap_off`, `swap_on`, `ring_2`, `landed` (at most 2.4 s into the land shot's own clock), `landed_box`, `flip_shown`, `end` | topic, goal, pad, call, land; flip spare |
| t03n_narrow | **NEW** | as t03n, with `.minigame-game-container` capped at 1060 px and the paragraph caps | as t03n | as t03n, plus `table_fit` (table width against root width, columns 6, 8 and 11 in view) | 9:16 and 1:1 notepad shots |
| t06_inbox_list | **CHANGED** | `--set episode_e11_misdirected_data_state={"done":["brief","play","flip"],"practice":{"done":true}}` | open the kiosk, press Start; **pre-roll**: wait for Yusuf's "Whitaker and Whitlow" bark (mapping `:749`, fires on that first state write) to finish (`bark_end`), then `rec_start`; hold the list 4.5 s, mouse parked, nothing selected; click the 08:52 row (found by subject), hold 5.3 s; click the 09:35 row (found by subject), hold 4.2 s | `bark_start`, `bark_end`, `rec_start`, `tab:*`, `list`, `row_boxes` (six), `row_0852_box`, `click_0852`, `card_0852`, `line_tell_anyone_box` (box of the sentence, found by text: it is mid-body, followed by the forwarded block), `click_0935`, `card_0935`, `from_box`, `priya_line_box`, `end` | list, key, fake |
| t06b_inbox_list_narrow | **CHANGED** | as t06 | as t06 with `.mail-client` capped at 520 px; check the From address (33 characters, one line) and the tell-anyone sentence wrap in the dry run | as t06 | 9:16 and 1:1 |
| t09_yusuf_finished | **NEW** | fresh game, `kit_key_caught` false, `kit_quiet` false, kiosk closed | camera static on the room; hide the bubble from the start; hold at least 1 s; then in `page.evaluate`: `window.stateSync.writeGlobal('kit_defend_done', true)`; hold 12 s. Measured: bubble +2.31 s (1.5 s mapping delay), `/tts` 200, audio start +2.35 s, audio end +7.06 s, Yusuf stays seated for the full 8 s | `bubble_hidden_on`, `global_set`, `audio_start`, `s1_end` (+3.17), `s2_start` (+3.97), `speech_end` (+4.35), `yusuf_pos`, `end` | end, principle |
| t08_yusuf_cooler | **VALID** (25 Nov capture stands) | as recorded | as recorded | as recorded | principle fallback if t09's tail is unusable |
| t07_printout_beat, t07b, t07c | not used in this cut | | | | spares |
| t01_yusuf_hook, t03_choices_reveal, t03b | retired (line and stage gone) | | | | |

Hazards:

- **Bridge writes (t01b, t09).** `writeGlobal` is the engine's own writer, so the mapping fires. On the real take, writing the state global also trips Tomasz's mappings (`kit_quiet`, `kit_attack_done`); harmless in the room. Dry-run both before recording; if a write ever fails to fire, play the real path (Continue on the flip for t01b, finish the inbox for t09) and close the kiosk with X at once.
- **Bubble.** Hidden in every format on both room takes. The hook bubble prints both sentences across three lines and the cut is after sentence 1, so it cannot be used. The end bubble would stay up for the whole line (it was still up at +8.0 s), but its text is 16 px game text, which is under 32 output px at 1.125 in 9:16, so the edit burns the two cues in every format and the take hides it.
- **Notepad.** Priya Nair is chosen for continuity: the 09:35 fake quotes her payroll number CL-40217 and start date. Never pick Hannah Osei (Payroll, "That's my desk-mate. Who is this?"); Callum Reid's date of birth is a dash. "Stop calling" appears from call 1 on; keep the cursor off it. "Calls left: 3" (as printed) and "Jotted: 4 of 4" are resource counts, not scores, and may show.
- **Inbox.** Six rows in order: 08:52 Yusuf, 09:10 Payroll notice, 09:35 look-alike, 10:48 Wychbourne, 11:15 Sam Whitlow, 11:40 Gwen Pryce (measured). No row opens selected: the take clicks 08:52, then 09:35. The header "0 of 6 sorted / Items passed on for the team: 0" is hidden. **"Whitaker and Whitlow" bark:** it fires on the Start press and would sit under the list shot. Chosen fix: fire it in the take's pre-roll (the clip starts at `rec_start`, after `bark_end`), and the edit also leaves the take's audio off under list, key and fake, since no cast line is meant to be heard there.
- **Pre-roll length.** t06's in point must be at least 0.3 s after `bark_end`, so the take script waits for the bubble to drop before any hold begins.
- `BE_SPRITE=female_office_worker_v2` on every room take; `__test.throttleFps(20)`; commit take scripts before running them.

## Music and the beat grid

PeaceFolk "Quietly Cinematic" (`quietly_cinematic_75.json`), 91.02 bpm, beat period 0.6592 s. The edit's start offset is set so beat 0 sits at film time 0.19 s (grid phase 0.19 s); beat k is at 0.19 + 0.6592 k.

Every cut after the hook sits on a beat: open k12, topic k21, red card k26, goal k33, pad k39, call k45, land k53, blue card k59, list k66, key k74, fake k80, end k88, principle k96 (the point where the picture continues and the caption and voice change), close k96, close stage split k106 (70.063 s). Shot lengths are whole beats chosen as the fewest that hold the lead, the estimated clip and the tail (the notepad beats and the cards keep their reading time).

Exceptions recorded:

1. **Hook cut, off the grid.** The hook is cut at 2.30 s, 0.13 s after beat 3 (2.167 s) and 0.53 s before beat 4 (2.826 s). Sentence 1 ends at 1.99 s in the shot; 0.30 s of clearance and the next sentence's start at 2.70 s leave the cut between 2.29 and 2.40 s, and no beat falls there. The hook is cut by voice, as in the ca17 trailer.
2. **Hook and end bubbles hidden** (an exception to using the game's own subtitle as the caption), reasons under Bubble above.
3. **Tails under 0.8 s:** v1 0.49 s (the open card; the same accepted case as the other CA trailers); Yusuf's end line 0.73 s after speech (gate 0.3 s); everything else is 0.80 s or more on the estimate.
4. **Landed paragraph.** It is 26 words on screen for about 2.9 s after the 2.4 s mark. Only "Bank details changed. It'll take effect for Friday." is meant to be read in that time; v6 carries the rest ("Three details", the columns). The inset holds the whole paragraph because it is one block of the game's own text.

## Notes for the edit

- The flip join runs from land into the blue card (one flip per trailer). The flip panel (`flip_shown`) is a spare if the "Wednesday" heading is wanted on screen.
- Never on screen or spoken: tallies ("0 of 6 sorted"), the team badge, any verdict or review text after a pick, the debrief, Tomasz's sign-offs, the reveal's "did not land" line, Yusuf's `kit_key_caught` lines, the practice result screen's score lines. The reported-branch bark ("Glad we said it the same day...") is not used.
- "Break Escape" must not be readable in any frame; check the kiosk bezel and the notepad's title at full size.
- End and principle are one continuous clip: put it in the edit list as one shot with two caption cues and one VO cue so the lint does not read two adjacent shots from one unbroken take.
- Lint and still-probe before the render: the close at both stages in three aspects (M13); one still per aspect of each room shot and each notepad and inbox inset; the 9:16 and 1:1 narrow takes for clipped edges.

## Truth check

| Line | Rests on |
|---|---|
| v1b | Title "Misdirected data"; Monday's email to the wrong Sam (`strings.brief`, `play.text`); the sheet on screen |
| v2 | `strings.stages.play.text`: "This came into the office inbox overnight. It isn't for you... You saw it first." |
| v3 | `sheet-marker-defaults.js` goal, word for word |
| v4 | `padSize: 4`; "Ring Payroll"; the covering email "Any queries ring Payroll on 214" |
| v5 | The call stops at the first question the pad cannot answer and shows it (`questions`, `callBack`); measured log "Home postcode? / Give me a second, I haven't got it to hand. / Ring back when you have." |
| v6 | `taker.strings.landedLine`: "Bank details changed. It'll take effect for Friday. Three columns out of eleven..." (booked, not yet paid, so "comes to you" holds; `flipPlay.landed` "Friday is pay day") |
| v7 | `flipPlay.landed`: "...the Care Laundry desk at Carrholme, where your colleague Yusuf sent that email on Monday." |
| v8 | The notepad's `landedLine` ("Three columns out of eleven") and the concept panel "To a real attacker, a file sent astray is a gift" (`scenario.json.erb:456`); the 08:52 row's headshot and name tie the file to the hook's Yusuf |
| v9 | Yusuf's 08:52 body: "Sam at Hollinsbrook says the email I sent on Monday wasn't for him and he's deleted it... Since it's gone, do we still need to tell anyone?"; subject "Fwd: Sam says he's deleted it" is in frame |
| v10 | `e11_payroll_lookalike` quotes Priya Nair's payroll number and start date from the file (`whyFine.addressedTo`: "They are columns from Monday's file"; "Real details do not make a sender real"); the From address `payroll@carrholme-payroll.example` is in frame |
| v11 | `strings.habitLine`; `defendIntro` glosses DPO as "the data protection officer" |
| only | The episode has an attacker seat before the defend half (`play`, taker mode) |
| Yusuf, hook | Cached `186962e1`, sentence 1; fires on `stage === 'defend'` (`:743-746`), a Wednesday line used out of order for the hook |
| Yusuf, end | Cached `9f1f36b1`, his not-reported bark (`kit_defend_done` with `kit_key_caught !== true`, `:761-766`); nothing in the trailer blames him |

## Owner questions

1. **Close without a tagline.** Stage 2 is the plate alone and the tagline "Play the attack · Learn to stop it" is dropped, as in ca07 and ca17. The alternative keeps it on stage 2 with the episode name moved there, at about 75 characters in 4.05 s.
2. **Exceptions needing a yes:** the hook cut off the grid (1), the two hidden bubbles (2), the 0.49 s tail on v1 (3).
3. **Eleven new narrator lines** (v1b to v11) need voicing; about 33 s of audio on the estimates. Two real reserves (v1b, v11) are written but only voiced if a read misses.
4. **Three new takes and two changed** (t01b, t03n with its narrow twin, t09 new; t06 and t06b changed).

## Episode text changes requested

None.
