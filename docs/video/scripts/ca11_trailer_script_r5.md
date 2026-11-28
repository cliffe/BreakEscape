# ca11 trailer script r5 (Misdirected data): the notepad, then the desk that sent it

Status: script, 28 Nov 2026, against the reworked episode (stages `brief, play, flip, defend, debrief`; `scenarios/ca11_misdirected_data/scenario.json.erb:412-418`). Not captured, not voiced (eleven new narrator lines), not rendered. Length **74.11 s**. It supersedes `ca11_trailer_script_r4.md`. The takes named below were checked in dry runs on 28 Nov (bridge barks, notepad, inbox); every figure marked "measured" comes from those runs or from `ffprobe` on the cached clips.

## Owner rules in force

The trailer stands alone as a sell for the training, with narrator VO about the course throughout; points are spoken over the footage that shows them, never put on a slide. Open on an in-game line, cut to the 5.0 s cold-open limit; open card with v1. Name and define the topic over footage of it. Red chapter card, attack footage, the flip, blue chapter card, then mostly defend footage; cards are title only and the narrator speaks across them. No narrator over a cast line or over verdict buttons. The first half is told in the attacker's terms. CA spoilers are fine; scores, tallies, grades and debrief pages stay off screen. The close carries the fixed "The only..." line and "Learn on Hacktivity.co.uk". UK English, "Cyber Security" two words, no "Break Escape" on screen, no real case named, no filler such as "and that's the point". Whole-number output scales only (16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875); less zoom on NPC chats. Captions at most 28 characters a line, breaks between phrases. Game text that carries a point is at least about 32 output px (an inset at scale 2 of 16 px text). VO gate: rate read = words x 0.57 s, stops read = words x 0.495 s + 0.3 s per internal stop; plain lines are planned at 0.42 s a word (measured Sulafat reads of plain lines run at 0.42 on average), lines with an internal stop or a question at 0.47 s a word (measured analogues run 0.44 to 0.54) and colon definitions at the 0.57 figure; 0.2 s lead; at least 0.3 s clear after a line, 0.8 s where the picture allows. Narrator Sulafat. Music: PeaceFolk "Quietly Cinematic".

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
| 8.100–14.033 | k21 | topic | **t03n_notepad_run (NEW)** · HOLLINSBROOK HOUSE · first screen, `.smk-body` scrollTop 0, bezel top pinned at y 20: the covering email above the six-row, eleven-column sheet, empty pad, "Jotted: 0 of 4", "Calls left: 3"; nothing picked. Whole panel only, no inset (9:16 and 1:1: the 1080 px window, see Framing). Marks `first_screen`, `panel_box` | **v1b** cue 8.30 | none |
| 14.033–17.329 | k26 | red_card | attack chapter card, title only: "An email that isn't yours" (3.30 s), seat ATTACKER | **v2** cue 14.23 | none |
| 17.329–21.944 | k33 | goal | t03n · scrollTop 0 · the goal line "Get someone's Friday pay sent to you." with an inset at 2 on `goal_box` (540 px rect of the text); the cursor travels to the Priya Nair row and rests on it (no click yet) | **v3** cue 17.53 | none |
| 21.944–25.899 | k39 | pad | t03n · scrollTop 0 · Priya Nair's row picked at 0.3 s (her name goes on the pad free), then four cells jotted about 0.6 s apart: Payroll number, Date of birth, Hours, Rate; inset at 2 on `pad_box` (540 px rect of the pad text) from 0.9 s as the list fills, placed clear of the cells being jotted (placement under Caption footprint)| **v4** cue 22.14 | none |
| 25.899–29.854 | k45 | call | t03n · Ring Payroll pressed at 0.3 s; `.smk-body` scrollTop set to the bottom value (about 152 measured) so the sheet, Ring button and the whole call log are in frame; `voPos: "top"`; inset at 2 on `log1_box` from 0.8 s, the same three stall lines in every aspect ("Home postcode? / Give me a second, I haven't got it to hand. / Ring back when you have."; about 190 px tall at 2 in the 16:9 and 1:1 frames, fitting the 420 px band in 9:16); placement under Caption footprint | **v5** cue 26.10 | none |
| 29.854–35.128 | k53 | land | t03n · scrollTop set to about 60 at the start of the shot (`ring_1` + 3.655) for the swap (Priya's row at y about 250, Ring Payroll about 788; row y 250 clears the top caption only because v6's caption is two lines, about y 190, not the full 26% band at y 281; the dry run checks by still at 1.0 s and later): Rate cell un-jotted at `swap_off` (0.3 s), Home postcode cell jotted (0.9 s), Ring Payroll (1.6 s), after which `ring()` scrolls to the bottom; `landed` mark at **2.4 s or earlier**; then the panel sits at `landed_top` (one value, see the scroll plan); `voPos: "top"`; inset at 2 on `landed_box` from 2.5 s of the shot (the `landed` mark plus about 0.1 s): "Bank details changed. It'll take effect for Friday. Three columns out of eleven. Hours and rate, the reason this file was sent, were no use to you." held to the cut. Never press "Stop calling" or "See what happened" | **v6** cue 30.85 | none |
| 35.128–39.083 | k59 | blue_card | flip join land to blue card (12 to 16 frames, 0.40–0.53 s), then the defend chapter card, title only: "Wednesday: the sender's desk", seat DEFENDER (card on screen about 3.4 s) | **v7** cue 35.73 (after the join) | none |
| 39.083–43.697 | k66 | list | **t06_inbox_list (CHANGED)** · CARE LAUNDRY DESK · the six-row list, nothing selected ("Select a message to read it."); tally "0 of 6 sorted" and team badge hidden; inset at 2 on `row_0852_box` (Yusuf Demir, his headshot, "Fwd: Sam says he's deleted it", 08:52) | **v8** cue 39.28 | none |
| 43.697–48.971 | k74 | key | t06 · the 08:52 row clicked at 0.2 s, card open: From Yusuf Demir, body "Hi, / Sam at Hollinsbrook says the email I sent on Monday wasn't for him and he's deleted it. I'd attached the HR file by mistake too. Since it's gone, do we still need to tell anyone? / Yusuf"; **9:16 only:** inset at 2 on `line_tell_anyone_box` (the sentence alone: "Since it's gone, do we still need to tell anyone?") from 0.6 s, unlabelled; 16:9 and 1:1 carry the line at scale 2 with no inset; verb buttons and `.tri-actions` hidden | **v9** cue 44.20 | none |
| 48.971–52.926 | k80 | fake | t06 · the 09:35 row clicked at 0.2 s: "Confirm bank details to keep Friday's payment"; **9:16 only:** inset at 2 on `priya_line_box` ("For Priya Nair, payroll number CL-40217, start date 02/05/2022") from 0.4 to 1.7 s, then on `from_box` ("Carrholme Payroll <payroll@carrholme-payroll.example>") to the cut; 16:9 and 1:1 carry both lines at scale 2 with no inset; buttons hidden | **v10** cue 49.27 | none |
| 52.926–58.200 | k88 | end | **t09_yusuf_finished (NEW)** · CARRHOLME SERVICES · Yusuf seated, camera static; the take writes `kit_defend_done` = true from the page within 10 s of load (see takes). In = `audio_start` − 0.20, out = `audio_start` + 4.35 + 0.30 (shot 4.85, held to 5.27). Bubble hidden in every format; two burned cues from the clip timings: cue 1 from 0.20 to 4.10 (speech 0.00–3.17 of the clip, held across the gap), cue 2 "It isn't." from 4.10 to the cut (word at 3.97–4.35 of the clip). Marks `global_set`, `audio_start`, `s1_end`, `s2_start`, `speech_end`, `yusuf_pos` (at write +8, +10 and +12.7 s), `end` | none | Yusuf: "Sam said he'd deleted it, so it felt finished. It isn't." (cached `9f1f36b1`, 4.776 s; word gap 1.61–1.84, sentence gap 3.17–3.97, speech ends 4.35) |
| 58.200–63.473 | k96 | principle | t09 tail: the same clip continued, no cut and no change of picture (one shot of 10.55 s in the edit list: end plus principle); Yusuf must stay seated to write + 12.7 s (measured seated to +8 s; the `yusuf_pos` marks at +10 and +12.7 settle it, and t08 is the fallback); chip kept | **v11** cue 58.50 | none |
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
| v4 NEW | Pick four details. Then ring Payroll. | 6 | 1 | 2.82 (0.47 a word) | 22.14 | 25.899 | 3.46 | 0.94 |
| v5 NEW | Miss one, they tell you which. | 6 | 1 | 2.82 (0.47 a word) | 26.10 | 29.854 | 3.45 | 0.93 |
| v6 NEW | Three details. Friday's pay comes to you. | 7 | 1 | 3.29 (0.47 a word) | 30.85 | 35.128 | 3.98 | 0.99 |
| v7 NEW | Then work the desk that sent it. | 7 | 0 | 2.40 | 35.73 | 39.083 | 3.05 | 0.95 |
| v8 NEW | Now you know what that file's worth. | 7 | 0 | 2.94 | 39.28 | 43.697 | 4.12 | 1.47 |
| v9 NEW | Sam says he's deleted it. Still tell anyone? | 8 | 1 | 3.76 (0.47 a word) | 44.20 | 48.971 | 4.47 | 1.01 |
| v10 NEW | Her real details. A fake sender. | 6 | 1 | 2.82 (0.47 a word) | 49.27 | 52.926 | 3.36 | 0.84 |
| v11 NEW | Tell your data protection officer the same day. | 8 | 0 | 3.36 | 58.50 | 63.473 | 4.67 | 1.61 |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | **4.752 measured** | 64.47 | 70.063 | 5.29 | 0.84 |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | **3.048 measured** | 70.26 | 74.113 | 3.55 | 0.80 |

Pace: v7 is seven monosyllables at 2.40 s (2.9 words a second, inside the 3.0 estimate limit); if a real take comes out faster than 3.5 words a second or sounds hurried, re-roll it or use its reserve.

Worst case against the gate, from measured Sulafat analogues (lines with a stop or a question run 0.44 to 0.54 s a word; colon definitions about 0.45 to 0.5):

| Line | Predicted read | Gate | Worst slack | Worst tail to the cut |
|---|---|---|---|---|
| v1b | 3.8 to 4.4 | 5.43 | 1.03 | 1.33 |
| v2 | 2.0 to 2.2 | 2.80 | 0.60 | 0.90 |
| v4 | 2.5 to 3.2 | 3.46 | 0.26 | 0.56 |
| v5 | 2.6 to 3.2 | 3.45 | 0.25 | 0.55 |
| v6 | 3.0 to 3.4 | 3.98 | 0.58 | 0.88 |
| v9 | 3.4 to 4.3 | 4.47 | 0.17 | 0.47 |
| v10 | 2.6 to 3.2 | 3.36 | 0.16 | 0.46 |
| v11 | 3.2 to 3.8 | 4.67 | 0.87 | 1.17 |

Every line fits its gate at the slow end; v9 (0.17 s) and v10 (0.16 s) come closest. The v9 reserve is written for that reason (plus v1b and v11 for length). The accepted-tails list (Exceptions, item 3) is extended after voicing: any measured tail under 0.8 s is added then.

**Reserves** (voice only if a read misses its gate; M4: a long clip is swapped, never trimmed or given a neighbour's time):

| Line | Reserve | Words | Est. | Purpose |
|---|---|---|---|---|
| v1b | "Misdirected data: sent to the wrong person." | 7 | 3.99 | length (colon definition, the longest new read) |
| v11 | "Tell your data protection officer today." | 6 | 2.52 | length and pace (13 syllables in one breath) |
| v5 | "Miss one, and they tell you which." | 7 | 3.29 (0.47 a word); tail 0.46 | wording fallback if the six-word primary reads flat; longer, so a tail under 0.8 s that is accepted only if this reserve is the one voiced |
| v9 | "Sam says it's gone. Still tell anyone?" | 7 | 3.29 (0.47 a word); tail 1.48 | length: the primary comes within 0.17 s of its gate at the slow end |
| v6 | "Three details. Her pay is redirected." | 6 | 2.52 | wording fallback: "is yours" would claim the money has already moved; on Tuesday the change is only booked |
| v7 | "Then take the sender's desk." | 5 | 2.10 | pace fallback, matches the blue card |
| only | `only_b` 4.896 s | | | fits the 5.29 gate |
| cta | `cta_c` 2.880 s | | | fits the 3.55 gate |

**Clearances around cast lines.** Hook: Yusuf's sentence 1 ends at 1.99 s of the shot (0.20 lead + 1.79); the cut is at 2.30 and v1 starts 2.50 (0.51 s clear). End: v10 ends at about 52.09 on the estimate (52.47 at the slowest predicted read); Yusuf's audio starts 53.126, so 1.0 s clear (0.66 s at the slowest read). His speech ends at 57.47 (53.126 + 4.35); v11 starts 58.50 (1.03 s clear). No narrator line sits over verdict buttons: they are hidden in list, key and fake, and the notepad has none.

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
| v5 | "Miss one, [9] / they tell you which." [20] |
| v6 | "Three details. [14] / Friday's pay comes to you." [26] |
| v7 | "Then work the desk [18] / that sent it." [13] |
| v8 | "Now you know [12] / what that file's worth." [23] |
| v9 | "Sam says he's deleted it. [25] / Still tell anyone?" [18] |
| v10 | "Her real details. [17] / A fake sender." [14] |
| v5 reserve | "Miss one, [9] / and they tell you which." [24] |
| v9 reserve | "Sam says it's gone. [19] / Still tell anyone?" [18] |
| end, cue 1 | "Sam said he'd deleted it, [25] / so it felt finished." [20] |
| end, cue 2 | "It isn't." [9] |
| v11 | "Tell your [9] / data protection officer [23] / the same day." [13] |
| only, cta | hidden (`onCard: "hide"`); the card shows the words |
| Card titles | "An email that isn't yours" [25]; "Wednesday: the sender's desk" [28] (two lines "Wednesday:" / "the sender's desk" if the 9:16 card type is smaller than 32 px) |

v7's cue sits after the flip join (35.73 against a join that ends at 35.66), so the caption does not flicker over the glitched frames.

**Caption footprint and inset placement.** Call and land set `voPos: "top"` (their points sit low in the panel). Insets on those two shots go below the top caption band and clear of the buttons (Ring Payroll, Stop calling, See what happened), whose rects the `scroll_set` marks record. Coordinates are frame pixels at the 16:9 frame (1920 x 1080) and the 1:1 frame (1080 x 1080). Per aspect:

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| goal (caption at the foot) | inset x 420–1500, y 540–600 on the first screen (it covers the "Notepad" heading and the hint line; clear of the row where the cursor rests, y about 310) | inset in the 420 px band above the panel | as 16:9 with x 0–1080 |
| pad (caption at the foot) | inset x 420–1500, y 530–830, from 0.9 s (below the sheet, above Ring, above the foot caption, clear of every jotted cell; at 16:9 and 1:1 it hides the "Jotted: 4 of 4" counter, accepted) | inset in the 420 px band above the panel | as 16:9 with x 0–1080 |
| call (caption at the top) | three-line stall crop at x 760–1840, y 320–764 (the log text ends at x 739, the buttons at x 557, "Calls left" at x 655: clear of Ring Payroll and Stop calling) | inset in the 420 px band below the panel | the stall crop at y 300–490, x 0–1080 |
| land (caption at the top) | inset x 420–1500, y 320–520 | inset in the 420 px band below the panel | inset x 0–1080, y 300–500 |
| key, fake (caption at the foot) | none | inset top-anchored at x 0–1080, y 48–152 (one line at 540 px each; above the caption, the sentence sits mid-body) | none |

Re-measure all of these in the dry run; for key and fake it confirms the card header starts below y 152.

The top caption band is the highest 26% of the frame (3-line footprint). Check by still in every aspect.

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

Cards render full frame. Insets are rectangles of the take's own frame at scale 2 (a live crop of the playing video), labelled only where stated, with a source rectangle of 540 px wide or less so that the same inset fits 16:9, 9:16 (1080 output) and 1:1. An inset mark (`goal_box`, `pad_box`, `log1_box`, `landed_box`, `line_tell_anyone_box` and the rest) is a 540 px wide rectangle of the text it shows, starting at the text's left edge, with its height from the mark. It is not the element's own rect (the goal line, pad and log elements are 1060 to 1088 px wide). No push-ins and no animated scale on gameplay.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, end, principle (room) | 2, source window 960 x 540 at x 385–1345, y 270–810 (Yusuf at about (684, 520) of the 1920 x 1080 frame) | 1.125, source window 540 x 960 at x 414–954, y 0–960 | 2, source window 540 x 540 at x 414–954, y 250–790 |
| topic, goal, pad, call, land (notepad) | `t03n_notepad_run` at 1: whole bezel (1180 x 838 first screen, 1040 after call 1); insets at 2 | `t03n_notepad_run` at 0.5625 (a factor of 1 on the source), off-centre 1080 px window **x 412–1492**, full height; insets at 2 in the 420 px band above or below the panel (see Caption footprint) | the same window at 1; inset at 2 |
| list | `t06` at 1: client 960 x 900 whole; the first-row inset at 2 | `t06b` at 1.125 (client 520 px wide, 540 window) | `t06b` at 2 |
| key, fake | `t06` at 2: source window 960 x 540 at x 480–1440, y 170–710 (list column and card pane) | `t06b` at 1.125 | `t06b` at 2 |

The 9:16 and 1:1 notepad shots crop `t03n` itself; there is no narrow notepad take, because capping the container at 1060 px leaves about 968 px for a 1084 px table and hides the Home postcode column. The window x 412–1492 (centre 952) drops the bezel sides, the table's right border and half of the close X. Glyph check on the probe frames (full-frame coordinates at the unpinned bezel position; x does not change with the top pin): the title "The notepad" starts at x 413, the goal line at 416, the Name cell buttons at x 424, the Home postcode values end at x 1471 to 1475 and its header at x 1476 (16 to 21 px inside the window), and the pad box's right border sits at x 1489. The title is the tight one (1 px inside the window's left edge): the still-probe must confirm the T is not clipped, and if it is, the window shifts to x 408–1488 (postcode text and header still inside by 12 to 17 px, only the pad border clipped). Accepted: the Home postcode cell frame (x 1408–1495, border at 1494–1495) is clipped by about 4 px at x 1492 in every notepad shot, including the jotted green frame in the land shot, since no 1080 px window holds both the T at 413 and that border.

`t03n_notepad_run` carries two take-page styles: the landed paragraph and the "What Payroll asked" block are wrapped to 520 px, so `landed_box` is 540 px or less in every aspect; and the bezel's top is pinned at y 20 from the first screen (for example `.minigame-container { align-items: flex-start; padding-top: 20px }`). Without the pin the bezel is centred, so it moves up about 10 px for each pad line (`.smk-root` at y 153 on the first screen, 113 with four jotted, 52 after call 1) and a fixed inset rect on `pad_box` would jitter by about 20 output px. With it the panel grows downwards and nothing above the pad moves. Pinned y values (probe frames less the 61 px of pad drift): Priya's row y about 310 (cells and cursor), rows 2 to 6 y 349–501, sheet bottom y 521, pad box y 582–737 (text lines y 604–716), Ring Payroll y about 848. Re-measure every rect in the dry run.

The sheet-height change inside the swap is the other mover: un-jotting Rate removes a pad line, and if the pad has no minimum height `scrollHeight` falls about 28 px and a `scrollTop` of 152 would clamp to about 124, so the sheet would slide down between `swap_off` and `swap_on`. At the swap value of about 60 nothing clamps. Record `scrollTop` and the rects at both marks. If the dry run shows the caption already clears the row at 152, that value may be kept instead; then accept a clamp as the game's own scroll (no inset sits on the sheet in that beat), note the value, and do not fight it with a second scroll write.

Text sizes on screen: every inset is 16 px game text at scale 2, so 32 output px. The notepad's own panel at scale 1 or 0.5625 is context only; no point rests on it.

## Notepad scroll plan

The panel body (`.smk-body`) scrolls inside a fixed-height bezel. `ring()` scrolls it to the bottom after every call and moves focus to "See what happened" once the run ends, so every beat sets `scrollTop` explicitly and marks it (`scroll_set` with the value and the three element rects).

| Beat | `.smk-body` scrollTop | In frame |
|---|---|---|
| topic, goal, pad | 0 | goal line, covering email, whole sheet (1084 x 272), pad, Ring button, "Calls left: 3" |
| call | bottom (about 152 measured after call 1, before the bezel pin; take the value from the dry run) | sheet rows, pad (5 lines), Ring button, "Stop calling" (never pressed), the whole call log including "Home postcode? / Give me a second, I haven't got it to hand." |
| land, swap | about 60, set at `ring_1` + 3.655 (the shot start; Rate is un-jotted 0.3 s later, at `swap_off`); no clamp when Rate is un-jotted. Fallback: keep the call value 152 (clamping to about 124) if the dry run shows the top caption clears the row | Rate cell (x about 705) and Home postcode cell (x about 1450) both clickable at y about 250 (row y = 310 less scrollTop); Ring button at y about 788 |
| land, after ring 2 | `landed_top`: the bottom value that `ring()` itself scrolls to after ring 2 (no extra scroll write; read it once in the dry run, and use that one value in every aspect and for the `landed_box` rect) | pad, "Call 1" and "Call 2" logs, the landed paragraph, "What Payroll asked" rows; the sheet is off the top |

## Takes

| Take | Status | Entry state | Actions | Marks | Serves |
|---|---|---|---|---|---|
| t01b_yusuf_monday_bark | **NEW** | fresh game, kiosk never opened, `BE_SPRITE=female_office_worker_v2` | camera static on the room; hide Yusuf's bubble from the start; hold at least 1 s; then in `page.evaluate`: `window.stateSync.writeGlobal('episode_e11_misdirected_data_state', {done:['brief','play','flip'], stage:'defend'})` (the bridge has no `setGlobal`); hold 7 s. Measured: bubble +0.01 s after the write, `/tts` 200 and bark audio +0.06 s, Yusuf seated at game (100, 185), camera static. Run within 15 s of load (his thirst sends him to the cooler about 30 s in) | `bubble_hidden_on`, `state_set`, `bark_start`, `s1_end` (+1.79), `s2_start` (+2.50), `audio_log`, `yusuf_pos`, `end` | hook |
| t03n_notepad_run | **NEW** (replaces t03, t03b; no narrow twin) | fresh game, no flags (a game already opened once is not fresh); take-page styles: 520 px caps on the landed paragraph and "What Payroll asked", bezel top pinned at y 20 | wait-until timeline (below); open the kiosk, through Brief to "Open the notepad"; hold the first screen 6 s (scrollTop 0); move to the Priya Nair row by name, rest 1 s; click it (`row_pick`); jot Payroll number, Date of birth, Hours, Rate about 0.6 s apart (`cell-payrollNumber`, `cell-dob`, `cell-hours`, `cell-rate`); Ring Payroll at `row_pick` + 3.955; set scrollTop to the bottom value; at `ring_1` + 3.655 set scrollTop to about 60; at `swap_off` (`ring_1` + 3.955) un-jot Rate, jot Home postcode (`cell-postcode`) 0.6 s later, Ring Payroll 0.7 s after that; read `landed_top`; hold 4.2 s after `landed`; "See what happened"; hold the flip 3 s | `first_screen`, `panel_box`, `goal_box`, `row_pick`, `jot_1`..`jot_4`, `pad_box`, `ring_1`, `scroll_set` (each, with `scrollTop` and the rects of the three elements, including at `swap_off` and `swap_on`), `log1_box`, `swap_off`, `swap_on`, `ring_2`, `landed` (at most 2.4 s into the land shot's own clock), `landed_top`, `landed_box`, `table_fit` (Name text, Home postcode values and its header at x 1476 inside x 412–1492), `flip_shown`, `end` | topic, goal, pad, call, land (all three aspects); flip spare |
| t06_inbox_list | **CHANGED** | `--set episode_e11_misdirected_data_state={"done":["brief","play","flip"],"practice":{"done":true}}` | open the kiosk, press Start; **pre-roll**: log every `/tts` response and bubble after Start, and wait for the last Yusuf bark to finish (`bark_end`): the "Whitaker and Whitlow" bark (mapping `:749`) fires on the first state write, and the first write that carries `stage: 'defend'` may also fire his Monday bark (`:742-746`); then `rec_start`; wait-until timeline: list held at least 5.0 s from `rec_start`, mouse parked, nothing selected; click the 08:52 row (found by subject) at the shot table's offset; `click_0935` at `click_0852` + 5.274; hold 4.2 s after it | `bark_start`, `bark_end` (last bark), `rec_start`, `tab:*`, `list`, `row_boxes` (six), `row_0852_box`, `click_0852`, `card_0852`, `line_tell_anyone_box` (the sentence alone, from the `getClientRects()` of its text range, found by text: it is mid-body and wraps, so the paragraph's own box would take in the previous sentence), `click_0935`, `card_0935`, `from_box`, `priya_line_box`, `end` | list, key, fake |
| t06b_inbox_list_narrow | **CHANGED** | as t06 | as t06 with `.mail-client` capped at 520 px and the same timeline; check the From address (33 characters, one line) and the tell-anyone sentence wrap in the dry run; the sentence box is at most 540 px wide | as t06 | 9:16 and 1:1 |
| t09_yusuf_finished | **NEW** | fresh game, `kit_key_caught` false, `kit_quiet` false, kiosk closed | camera static on the room; hide the bubble from the start; hold at least 1 s; then in `page.evaluate`, within 10 s of load: `window.stateSync.writeGlobal('kit_defend_done', true)`; hold **14 s** after the write (the one clip needs him seated to write + 12.7 s). Measured: bubble +2.31 s (1.5 s mapping delay), `/tts` 200, audio start +2.35 s, audio end +7.06 s, Yusuf seated for the first 8 s measured | `bubble_hidden_on`, `global_set`, `audio_start`, `s1_end` (+3.17), `s2_start` (+3.97), `speech_end` (+4.35), `yusuf_pos` at write +8, +10 and +12.7 s, `end`; the out point is set from the last mark that shows him seated | end, principle |
| t08_yusuf_cooler | **VALID** (25 Nov capture stands) | as recorded | as recorded | as recorded | principle fallback: if Yusuf has stood by +12.7 s in t09, cut the principle from t08 |
| t07_printout_beat, t07b, t07c | not used in this cut | | | | spares |
| t01_yusuf_hook, t03_choices_reveal, t03b, t03n_narrow | retired (line and stage gone, or replaced by the 1080 px window on t03n) | | | | |

**Take timelines (wait-until, not holds).** Each take script waits until the time the shot table needs, so every mark falls where the edit cuts:

| Take | Wait-until time | Why |
|---|---|---|
| t03n | `ring_1` = `row_pick` + 3.955 | pad (3.955 s, pick at 0.3 s) to call (ring at 0.3 s) |
| t03n | scrollTop about 60 at `ring_1` + 3.655 (the land shot's start); `swap_off` = `ring_1` + 3.955; `ring_2` at `swap_off` + 1.3; `landed` at most `swap_off` + 2.1 (2.4 s into the land shot) | call to land; the 2.4 s mark |
| t03n | hold 4.2 s after `landed` before "See what happened" | the land shot runs about 2.9 s past `landed`, leaving over 1 s of clean land frames for the flip join (0.40–0.53 s) |
| t06, t06b | list shown at least 5.0 s from `rec_start` before `click_0852`; `click_0935` = `click_0852` + 5.274 | the list shot needs 4.814 s before the click; key shot length |

Hazards:

- **Bridge writes (t01b, t09).** `writeGlobal` is the engine's own writer, so the mapping fires. On the real take, writing the state global also trips Tomasz's mappings (`kit_quiet`, `kit_attack_done`); harmless in the room. Dry-run both before recording; if a write ever fails to fire, play the real path (Continue on the flip for t01b, finish the inbox for t09) and close the kiosk with X at once.
- **Bubble.** Hidden in every format on both room takes. The hook bubble prints both sentences across three lines and the cut is after sentence 1, so it cannot be used. The end bubble would stay up for the whole line (it was still up at +8.0 s), but its text is 16 px game text, which is under 32 output px at 1.125 in 9:16, so the edit burns the two cues in every format and the take hides it.
- **Notepad.** Priya Nair is chosen for continuity: the 09:35 fake quotes her payroll number CL-40217 and start date. Never pick Hannah Osei (Payroll, "That's my desk-mate. Who is this?"); Callum Reid's date of birth is a dash. "Stop calling" appears from call 1 on; keep the cursor off it. "Calls left: 3" (as printed) and "Jotted: 4 of 4" are resource counts, not scores, and may show.
- **Inbox.** Six rows in order: 08:52 Yusuf, 09:10 Payroll notice, 09:35 look-alike, 10:48 Wychbourne, 11:15 Sam Whitlow, 11:40 Gwen Pryce (measured). No row opens selected: the take clicks 08:52, then 09:35. The header "0 of 6 sorted / Items passed on for the team: 0" is hidden. **"Whitaker and Whitlow" bark:** it fires on the Start press and would sit under the list shot. Chosen fix: fire it in the take's pre-roll (the clip starts at `rec_start`, after `bark_end`), and the edit also leaves the take's audio off under list, key and fake, since no cast line is meant to be heard there.
- **Pre-roll length.** t06's in point must be at least 0.3 s after `bark_end`, the end of the last bark, so the take script waits for the bubble to drop before any hold begins.
- `BE_SPRITE=female_office_worker_v2` on every room take; `__test.throttleFps(20)`; commit take scripts before running them.

## Music and the beat grid

PeaceFolk "Quietly Cinematic" (`quietly_cinematic_75.json`), 91.02 bpm, beat period 0.6592 s. The edit's start offset is set so beat 0 sits at film time 0.19 s (grid phase 0.19 s); beat k is at 0.19 + 0.6592 k.

Every cut after the hook sits on a beat: open k12, topic k21, red card k26, goal k33, pad k39, call k45, land k53, blue card k59, list k66, key k74, fake k80, end k88, principle k96 (the point where the picture continues and the caption and voice change), close k96, close stage split k106 (70.063 s). Shot lengths are whole beats chosen as the fewest that hold the lead, the estimated clip and the tail (the notepad beats and the cards keep their reading time).

Exceptions recorded:

1. **Hook cut, off the grid.** The hook is cut at 2.30 s, 0.13 s after beat 3 (2.167 s) and 0.53 s before beat 4 (2.826 s). Sentence 1 ends at 1.99 s in the shot; 0.30 s of clearance and the next sentence's start at 2.70 s leave the cut between 2.29 and 2.40 s, and no beat falls there. The hook is cut by voice, as in the ca17 trailer.
2. **Hook and end bubbles hidden** (an exception to using the game's own subtitle as the caption), reasons under Bubble above.
3. **Tails under 0.8 s:** v1 0.49 s (the open card; the same accepted case as the other CA trailers) and Yusuf's end line 0.73 s after speech (gate 0.3 s), both accepted (CA0 rulings used, below); the v5 reserve 0.46 s if it is the one voiced; everything else is 0.80 s or more on the estimate. The accepted-tails list is extended after voicing with every measured tail under 0.8 s.
4. **Landed paragraph.** It is 26 words on screen for about 2.9 s after the 2.4 s mark. Only "Bank details changed. It'll take effect for Friday." is meant to be read in that time; v6 carries the rest ("Three details", the columns). The inset holds the whole paragraph because it is one block of the game's own text.

## Notes for the edit

- The flip join runs from land into the blue card (one flip per trailer). The flip panel (`flip_shown`) is a spare if the "Wednesday" heading is wanted on screen.
- Never on screen or spoken: tallies ("0 of 6 sorted"), the team badge, any verdict or review text after a pick, the debrief, Tomasz's sign-offs, the reveal's "did not land" line, Yusuf's `kit_key_caught` lines, the practice result screen's score lines. The reported-branch bark ("Glad we said it the same day...") is not used.
- "Break Escape" must not be readable in any frame; check the kiosk bezel and the notepad's title at full size.
- End and principle are one continuous clip: put it in the edit list as one shot with two caption cues and one VO cue so the lint does not read two adjacent shots from one unbroken take.
- Lint and still-probe before the render: the close at both stages in three aspects (M13); one still per aspect of each room shot and each notepad and inbox inset; the 9:16 and 1:1 notepad crops (window x 412–1492) for a clipped title or pad border, and the narrow inbox take t06b for clipped edges.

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

## CA0 rulings used

- Sub-0.8 s tails are accepted on v1 (0.49 s) and on Yusuf's end line (0.73 s after speech, gate 0.3 s).
- The three-line stall crop is the call inset in all three aspects; the land swap holds at scrollTop about 60.
- The 4 px clip of the Home postcode cell frame in the 1080 px notepad window is accepted.
- v5 is "Miss one, they tell you which." (6 words, tail 0.93 s); the seven-word line is the reserve.

## Owner questions

1. **Close without a tagline.** Stage 2 is the plate alone and the tagline "Play the attack · Learn to stop it" is dropped, as in ca07 and ca17. The alternative keeps it on stage 2 with the episode name moved there, at about 75 characters in 4.05 s.
2. **Eleven new narrator lines** (v1b to v11) need voicing; about 33 s of audio on the estimates. Three length reserves (v1b, v9, v11) and five others (v5, v6, v7, only, cta) are written but only voiced if a read misses.
3. **Three new takes and two changed** (t01b, t03n, t09 new; t06 and t06b changed). One fewer than before: the notepad has no narrow twin.

## Episode text changes requested

None.
