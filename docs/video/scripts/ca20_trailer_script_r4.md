# ca20 trailer script, round 4 (Working away from the office)

Status: script round 4, 27 Nov 2026. Nothing is voiced, captured or rendered; a probe of the cards and the close was linted and six close stills were viewed (see "Close card"). Length 73.0 s (73.65 s in the variant layout, owner question 1). Rules: `docs/video/recipes/ca-trailer-rules.md` (27 Nov). Full episode only (`ca20_remote_and_mobile_working`); no trailer for the `_defend` variant.

Engine dependencies, all on this branch: forced caption and bullet breaks (048d15134); the close card's `ca.alsoInside` chips, `ca.only` and the `ca.stages` two-stage close (6725cb75a); narrator captions over the close (c71b582a5). The edit lint and every render for this script run on a tree that has all three.

**The thread, in one sentence (T3):** the café network with the stronger signal is not the café's, and its sign-in page takes your work password.

**The episode's own image (T9):** the hotel Wi-Fi list, with two networks under one name and the look-alike already selected for you.

## What this script does

1. Opens on Zainab saying the topic: "a password typed into the wrong Wi-Fi page."
2. Names whose trick it is, then tells it from the scammer's side in two imperative lines: "Here's the scammer's trick." "Name a network after the café." "Wait for a work password."
3. Shows one pick, made on screen, and where it led, in one shot each.
4. Puts the viewer in front of the same trick somewhere else: a hotel list with two networks under one name, the sign-in page it opens, which wants a work password, and the café's real page, which wants a tick.
5. States one lesson, in the episode's own words: "No Wi-Fi page needs your work password."
6. Closes in two stages. Stage 1: the Hacktivity Cyber Aware mark, the episode name, the "The only..." line printed on the card and spoken, and "Also inside:" with three chips. Stage 2: the mark, the name and the plate "Learn on Hacktivity.co.uk", spoken.

ca20 has no attacker seat (`scenario.json.erb:8`, `"disableAttacks": true`). Nothing in the voice, on a tab or on a chip says the learner plays the attacker in this episode. The scammer is named first (v21), before the two lines told in the scammer's voice, and from v22 to the end "you" is the member of staff. The topic shot carries no seat tab; `YOUR CHOICES` appears on the pick and its consequence only; the right-hand tab reads `SPOT THE FAKE`. The "The only..." line is a claim about the course. It is spoken over stage 1 of the close, where the episode name and the chips are also on screen; whether that reads as a claim about this episode is owner question 1.

How the rules are read here.

- S2: two narrator lines in the imperative from the scammer's side, v20a and v20b, each its own clip and cue. The trade-word search (audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment) finds nothing in VO, cards, chips, tabs or captions. The episode's brief and Zainab's first line say "exercise"; neither is in a used window.
- S3: see the paragraph above.
- S4: one line starting "The only" (v29), late, over the close, and printed on the close card as `ca.only`.
- S5: three chips on the close card, each sourced, none is the lesson, and no line in `vo[]` refers to them.
- S6: no option list is held on screen. The topic shot shows the situation only; the pick shot shows the one option, unpicked for 2.6 s and then picked. A sensible person picks it because the look-alike has the café's name and the stronger signal, and a sign-in page is normal on public Wi-Fi (`:479`; "catches careful people on the road", `:527`). v22 says so: "The stronger signal wins."
- S7: the trick, the tell and the lesson are shown and said. Off screen: scores, the "0 of 6 sorted" tally, verdict buttons, reason panels, the debrief.
- T4: first-half trick is the look-alike café network and its password page; the defend half opens on the look-alike hotel network (`e20_wifi_eviltwin`), then the password page (`e20_wifi_page_fake`). The blue card says so: "Same trick, new place".
- T5: one pick, followed at once by its consequence.
- T7: no cast line at the end.

Music: as `tools/video/edits/ca20_trailer_r1.json`. PeaceFolk "Gently Decaying Again", track start 35.541 s, gain -5 dB, fade out 2.5 s; beat grid 91.62 bpm, period 0.6549 s, offset 0; duck -10 dB. `music.length` and the top-level `length` are 73.0. Every cut is on a beat. Shots 1 to 10 have `snap: true`. The close has no `snap`: no cut follows it and its end is not on the grid. The close's stage split is on beat 104.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0–5 | 0.000–3.275 | 3.275 | hook | New take `t10_zainab_wifi`: Zainab in the chat view, the last clause of her third line. In = 0.1 s before the onset of "a password". The game's subtitle bar is masked (y 890 to 1080), with a burned two-line caption, `caption_breaks`, no speaker name. Chip `TARROWBY LOGISTICS`, no seat tab | none | Zainab: "...a password typed into the wrong Wi-Fi page." |
| 2 | 5–14 | 3.275–9.169 | 5.894 | open | `ca-open`: Working away from the office / Tarrowby Logistics. `voPos` top in 1:1 | **v1** | none |
| 3 | 14–29 | 9.169–18.992 | 9.823 | topic | New take `t08_wifi_choice`: the choice card's situation text alone, option list hidden: "The café Wi-Fi list shows two networks that look like the venue's. The stronger one's page asks for your work email and password to get online. What do you do?" Chip `THE CAFÉ WI-FI`, no seat tab. Serves the thread: the trick, set | **v21**, **v20a**, **v20b** | none |
| 4 | 29–36 | 18.992–23.576 | 4.584 | pick_wifi | `t08`: the one option under the situation, "Join the stronger network and sign in with your work account". Unpicked from the cut; the pick lands on beat 33 (21.61 s), under "You sign in."; pick border, no marks. Same chip, tab `YOUR CHOICES`. Serves the thread: the mistake, made | **v22** | none |
| 5 | 36–48 | 23.576–31.435 | 7.859 | led | `t08`: the "where it led" page with the café Wi-Fi card alone, both sentences from the cut: "The stronger network wasn't the café's; it was named to look like it. Your work password went to whoever set it up, and by mid-afternoon someone had signed in as you from across town." Chip `WHERE IT LED`, tab `YOUR CHOICES`. Serves the thread: whose network it was and what it cost | **v23** (two captions) | none |
| 6 | 48–53 | 31.435–34.710 | 3.275 | blue_card | Chapter card, defend colour, tab `SPOT THE FAKE`, title only: "Same trick, new place" | **v6n** | none |
| 7 | 53–66 | 34.710–43.223 | 8.514 | list | New take `t09_wifi_defend`: the hotel Wi-Fi list item open (`e20_wifi_eviltwin`). "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE", the second with the note "Already selected for you". Verdict buttons, reason panel and tally out of frame or hidden. Chip `THE HOTEL WI-FI`. The voice is done by 41.75 at the latest, leaving 1.5 s or more of quiet to read the two names. Serves the thread: the same look-alike, somewhere else | **v25** (two captions) | none |
| 8 | 66–75 | 43.223–49.118 | 5.894 | page_fake | `t09`: the sign-in page item open (`e20_wifi_page_fake`). Heading "Free Wi-Fi sign-in", fields "Work email" and "Work password". Chip `THE PAGE IT OPENS`. Serves the thread: the page that takes the password | **v26** (two captions) | none |
| 9 | 75–85 | 49.118–55.667 | 6.549 | page_real | `t09`: the café's own page open (`e20_wifi_page_genuine`). "Welcome to The Bean and Barrow. Tick to accept the terms and connect." and the tick box "I accept the terms". 16:9 fallback `t05_inbox_list`, frozen (see Takes). Chip `THE CAFÉ'S OWN PAGE`. Serves the thread: what a real one looks like | **v27** (two captions) | none |
| 10 | 85–92 | 55.667–60.251 | 4.584 | lesson | Plain `ca` card, defend tint, tab `SPOT THE FAKE`: "No Wi-Fi page needs" / "your work password", both lines on from the cut | **v28**, the lesson | none |
| 11 | 92–end | 60.251–73.000 | 12.749 | close | `ca-close`, two stages. Stage 1 (all on by 1.0 s into the shot, to the split): the mark, the name, the "The only..." line in three lines, "Also inside:" and three chips. Stage 2 (from 68.110 s, beat 104): the mark, the name and the plate "Learn on Hacktivity.co.uk" | **v29** from 61.45, **v30** from 68.41 | none |

Total 73.0 s: 92 beats (60.251 s) plus a 12.749 s close. Hook 3.275 s (limit 5.0). First-half footage 22.27 s (shots 3 to 5), second-half footage 20.96 s (shots 7 to 9). No shot over 4 s is without a narrator or cast line (S1); the close has a voice from 1.2 s in.

## VO table

Voice: Sulafat, in the ca15 style. Gate (M3): rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s for each internal stop; the longer governs. Each line ends at least 0.3 s before its cut, the stage split or the next line. Pace cap: a voiced clip must be at least words / 3.0 s long ("min clip"). "Hacktivity.co.uk" counts as one word in the gate; v30 is given a 3.10 s window instead, because the phrase measures 2.79 s and 2.96 s in the two existing clips of it. Figures are from a script, not by hand.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Start (s) | Gate end (s) | Cut or next (s) | Slack (s) | Min clip (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.75 | 3.325 | 8.44 (5.112 measured) | 9.169 | 0.73 | 3.00 | 5.54 | voiced: `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`, 5.112 s |
| v21 | Here's the scammer's trick. | 4 | 0 | 2.28 | 1.98 | 9.37 | 11.65 | v20a at 11.98 | 0.33 | 1.33 | 2.31 | **to voice** |
| v20a | Name a network after the café. | 6 | 0 | 3.42 | 2.97 | 11.98 | 15.40 | v20b at 15.73 | 0.33 | 2.00 | 3.45 | **to voice** |
| v20b | Wait for a work password. | 5 | 0 | 2.85 | 2.48 | 15.73 | 18.58 | 18.992 | 0.41 | 1.67 | 2.96 | **to voice** |
| v22 | The stronger signal wins. You sign in. | 7 | 1 | 3.99 | 3.77 | 19.19 | 23.18 | 23.576 | 0.40 | 2.33 | 4.08 | **to voice** |
| v23 | It was never the café's. By mid-afternoon, someone's signed in as you. | 12 | 2 | 6.84 | 6.54 | 23.78 | 30.62 | 31.435 | 0.81 | 4.00 | 7.35 | **to voice** |
| v6n | Next, spot the fake. | 4 | 1 | 2.28 | 2.28 | 31.64 | 33.92 | 34.710 | 0.79 | 1.33 | 2.77 | **to voice** |
| v25 | Two networks carry the hotel's name. One is already selected for you. | 12 | 1 | 6.84 | 6.24 | 34.91 | 41.75 | 43.223 | 1.47 | 4.00 | 8.01 | **to voice** |
| v26 | This page wants your work password. It's a fake. | 9 | 1 | 5.13 | 4.76 | 43.42 | 48.55 | 49.118 | 0.57 | 3.00 | 5.39 | **to voice** |
| v27 | The café's real page asks for a tick. Nothing else. | 10 | 1 | 5.70 | 5.25 | 49.32 | 55.02 | 55.667 | 0.65 | 3.33 | 6.04 | **to voice** |
| v28 | No Wi-Fi page needs your work password. | 7 | 0 | 3.99 | 3.47 | 55.87 | 59.86 | 60.251 | 0.39 | 2.33 | 4.08 | **to voice** (the lesson) |
| v29 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 61.45 | 67.72 | split at 68.110 | 0.39 | 3.67 | 6.36 | **to voice**; the batch's fixed line, one clip can serve every trailer that keeps it |
| v30 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.49 | 68.41 | 70.12 (3.10 s window to 71.51) | 73.000 | 2.88 on the gate; 1.49 on a 3.10 s clip | 1.00 | 3.10 | **to voice**; fixed wording, one clip can serve the batch |

Thirteen narrator lines: one reused clip (v1) and twelve to voice. No negative slack; the smallest is 0.33 s.

**Cues.** v23, v25, v26 and v27 are one clip each with two captions. Each is entered as two `vo[]` cues: the first carries the `file` and the first caption, the second has no file and carries the second caption, starting at the stop between the two sentences (set on the voiced clip). The lint warns on the first cue of each pair ("audio runs ... but the cue is ..."); that warning is expected here. The `.srt` gets two cues for each.

**Caption dwell.** A cue may outlast its voice. The short captions are held to 0.1 s before the next cue or the cut, not to the end of the voice: "Here's the scammer's trick." to 11.88; "It's a fake." to 49.02; "Nothing else." to 55.57. Without this they would be up for about 0.8 to 1.4 s.

**v1.** The 5.112 s clip in the ca16 folder carries the W4 wording. The ca20 folder's own `v1.mp3` (4.704 s) has the older words and must not be used; copy the ca16 clip in before the edit.

**Reserves (M4).** A voiced clip over its "max clip" is swapped for its reserve, never trimmed, sped up or given time from a neighbour.

| id | Reserve wording | Words | Governing read (s) | Caption (counts) |
|---|---|---|---|---|
| v20a | Copy the café's Wi-Fi name. | 5 | 2.85 | "Copy the café's Wi-Fi name." (27) |
| v20b | Wait for a password. | 4 | 2.28 | "Wait for a password." (20) |
| v22 | You pick the stronger one. | 5 | 2.85 | "You pick the stronger one." (26) |
| v23 | It was never the café's. Someone's signed in as you. | 10 | 5.70 | "It was never the café's." (24) then "Someone's signed in as you." (27) |
| v25 | Two networks have the hotel's name. One is already selected. | 10 | 5.70 | "Two networks have\nthe hotel's name." (17, 17) then "One is already selected." (24) |
| v26 | This page is a fake. | 5 | 2.85 | "This page is a fake." (20) |
| v27 | The real page wants a tick. | 6 | 3.42 | "The real page\nwants a tick." (13, 13) |

No reserve is written for four lines. v21 and v6n are four words in windows of 2.31 s and 2.77 s against an expected read of about 1.4 s; running long is not their risk (see the pace cap). v28's caption is the card, so its words cannot change without changing the card, and dropping "work" would change the claim (a hotel page may fairly ask for a room number or an email); a long read is re-rolled. v29 and v30 are fixed wording.

**v29, v30 and the end of the film.** v29 will probably measure near 4.5 s (the product trailer's 12-word version of the line is 4.61 s), well inside its 6.36 s. After measuring: the split may move to the first beat that is 0.3 s or more after v29 ends, v30 starts 0.3 s after the split, and the film ends 1.0 s or more after v30 ends, as long as the length stays at 70.0 s or more. Cuts 1 to 10 do not move. If v30 runs over 3.10 s the end moves later by the difference; there is 1.49 s in hand.

**Pace cap, measured after voicing, every line.** Check each voiced clip against "min clip". Short, mostly one-syllable lines read fastest: an earlier four-word line, "Now it's your turn.", measured 1.13 s, 3.5 words a second. Most at risk here: v21 and v6n (floor 1.33 s, expected 1.3 to 1.5 s, about even odds), v20b (floor 1.67 s), v26 (floor 3.00 s) and v27 (floor 3.33 s). The lint computes its 3.0 words a second warning on the cue window, so it fires when cues are set to the clip length.

- The remedy for a fast read is a re-roll of the same words. Rolls vary widely (one line in this batch went from 2.83 s to 3.77 s on a re-roll). The shorter reserves are for long reads only; they make a fast line faster.
- v20a or v20b still too fast after two re-rolls: voice the joined line "Name a network after the café. Wait for a work password." as one clip (11 words, gate 6.27 s, min clip 3.67 s) on two cues from 11.98; it ends by 18.25 and clears the cut by 0.74 s. S2 is then met by two imperative sentences in one clip.
- v21 or v6n still too fast after two re-rolls: the clip comes back to the owner with its measured pace.

**Sources in the episode.** Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`.

- Hook: `ink/zainab_hussain.ink:62`, "A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the wrong Wi-Fi page."
- v21: the trick's two parts, a network named to look like the venue's and a page asking for your work password (`:116`, `:117`); who, "the one the attackers were hoping you'd pick" (`:557`). The episode's word is "attackers"; "scammer" is the trailer's plain word for them.
- v20a, v20b: "Anyone can name a hotspot to look like the venue's, and a stronger signal says nothing about who runs it." (`:235`); "it was named to look like it. Your work password went to whoever set it up" (`:556`). The trailer says "network" for the fake throughout, because the episode's safe advice is "use your phone's hotspot" (`:238`, `:278`, `:488`).
- v22: `:479` (the stronger one's page asks for your work email and password) and `:483` (the option).
- v23: `:556`.
- v6n and the tab: "This page was a fake" (`:268`); "you sort the real networks from the fakes" (`ink/zainab_hussain.ink:63`).
- v25: `e20_wifi_eviltwin` (`:198`), "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE" (`:211`, `:216`), "Already selected for you" (`:219`).
- v26 and the chip `THE PAGE IT OPENS`: `e20_wifi_page_fake`, fields "Work email", "Work password" (`:256`, `:257`); "This page was a fake, after your work password" (`:268`); "the sign-in page it opens is the next step of the trap" (`:237`).
- v27: "Welcome to The Bean and Barrow. Tick to accept the terms and connect." (`:286`), "I accept the terms" (`:297`), "A real venue page asks you to accept the terms and nothing more." (`:308`). The line is about this café's page; other venues may ask for an email or a room number (`:274`), so it does not say "every real page".
- v28: "No Wi-Fi page needs your work password." word for word (`:278`).
- v29: the batch's fixed line (S4), a claim about the course.

## Burned captions

Each line is at most 28 characters in every aspect (counted by script). Breaks fall between phrases.

- hook: `"caption_breaks": true`, no `speaker`. "A password typed into\nthe wrong Wi-Fi page." (21, 21)
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13). The `open` shot sets `"voPos": {"1:1": "top"}`: at 1:1 the three-line plate at the foot would touch the `SPOT THE FAKE` tab. Seen in a probe still at 1:1: plate at the top, clear of the title card and of both tabs.
- v21: "Here's the scammer's trick." (27)
- v20a: "Name a network\nafter the café." (14, 15)
- v20b: "Wait for a work password." (25)
- v22: "The stronger signal wins.\nYou sign in." (25, 12)
- v23: "It was never the café's." (24), then "By mid-afternoon,\nsomeone's signed in as you." (17, 27)
- v6n: shown, "Next, spot the fake." (20). The card's title and tab are different words, so the caption is not hidden. Seen in a probe still at 1:1: it sits above the CYBER AWARE plate and clear of the tab.
- v25: "Two networks carry\nthe hotel's name." (18, 17), then "One is already\nselected for you." (14, 17)
- v26: "This page wants\nyour work password." (15, 19), then "It's a fake." (12)
- v27: "The café's real page\nasks for a tick." (20, 16), then "Nothing else." (13)
- v28: `onCard: "hide"`; the card shows the same words for the whole line (M5). `.srt` cue "No Wi-Fi page needs\nyour work password." (19, 19)
- v29: `onCard: "hide"`; the close card prints the line as `ca.only` for the whole of stage 1 (M5, M13). `.srt` cue and `cue.caption`: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v30: `onCard: "hide"`; the plate shows "Learn on Hacktivity.co.uk" (25) for the whole line. `.srt` cue "Learn on Hacktivity.co.uk." (26). Shown, the caption repeats the plate one line above it and sits flush on the plate at 9:16 and 1:1 (seen in the probe stills).

## Cards

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Working away from the office (28) / Tarrowby Logistics (18), stripe `#6b4c9a` |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title only: "Same trick, new place" (21). The only chapter card in the edit |
| lesson | plain `ca` card, `"style": "ca"`, `"seat": "defend"`, no `chapter`, no `reveal` | `text: ["No Wi-Fi page needs", "your work password"]` (19, 18), both lines together |
| close | `ca-close`, staged | See below |

Seat labels: `seat_labels.attack` = `YOUR CHOICES` (12), `seat_labels.defend` = `SPOT THE FAKE` (13). Per shot: hook and topic have no seat tab (`"seat": "full"` with the chip only); pick_wifi and led take the left label, where "you" is the member of staff; list, page_fake and page_real take the right label; the blue card and the lesson card take the right label as their tab. Do not copy the first-half seat from the round 1 edit list onto the topic shot: a `YOUR CHOICES` tab over "Name a network after the café." would say the learner does the naming.

### Close card

```json
"ca": {
  "name": "Working away from the office",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "alsoInside": ["Screens read on trains", "Calls overheard in queues", "Lost work devices"],
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 7.859 }
}
```

`ca.tagline` is not set. A staged close then shows no tagline in either stage, and nothing sits where a caption or the `only` block needs room.

- Stage 1, on by 1.0 s into the shot and held to the split (61.25 to 68.110, 6.9 s): the logo wordmark, the name, the "The only..." line on three lines (27, 23, 19), "Also inside:" and the three chips (22, 25, 17), in a row in 16:9 and one to a line in 9:16 and 1:1. v29 plays from 61.45, after the text is up, with its burned caption hidden. A viewer has 6.9 s for the 22 words on the card.
- Stage 2, from 68.110 s (beat 104) to the end (4.9 s): the mark, the name and the plate "Learn on Hacktivity.co.uk" (25). v30 starts 0.3 s after the plate arrives, with its caption hidden. The plate holds for 1.5 s or more after the voice.
- The name is on screen in both stages (it arrives at the `text` time).
- No burned caption appears anywhere on the close.

**Probe.** A four-shot probe edit (open, blue card, lesson card and this close, with these `ca`, `vo[]` and `seat_labels` values) passes `lint-edit.mjs` with 0 errors. Its warnings are the unvoiced cues and "defend chapter card without an attack chapter card", which is expected for an episode with no attacker seat. Stills were rendered at stage 1 and stage 2 in each aspect and looked at:

| Aspect | Stage 1 | Stage 2, v30 caption shown | Stage 2, v30 caption hidden (chosen) |
|---|---|---|---|
| 16:9 | Mark, name, three `only` lines, "Also inside:" and the chips in one row; nothing touches or clips | Caption plate directly above the CTA plate, same words twice; divider visible between them | Mark, name, plate; clean |
| 9:16 | Stacked; chips one to a line at full size; block ends at about y 1590 of 1920 | Caption plate rests on the CTA plate with no gap | Clean |
| 1:1 | Stacked with `mark_y` 0.14; `only` and chips at a smaller size, all readable; lowest chip ends at about y 998 of 1080 | Caption plate rests on the CTA plate with no gap | Clean |

The stills were made in a scratch folder and are not in the repository; the edit stage repeats the check on the real edit list.

The chips, each in the scenario files:

| Chip | In the episode |
|---|---|
| Screens read on trains | the train choice, "On the 07:42, you open the client list to check it before the meeting" (`:428`, option at `:438`), and where it led, "The student in the row behind read three clients' names off your screen" (`:560`) |
| Calls overheard in queues | the café queue choice, "a client rings and asks you to read out the building's alarm code" (`:445`), and where it led, "Everyone in the queue heard the alarm code" (`:564`) |
| Lost work devices | the missing tablet choice (`:496`) and two scored items, `e20_lost_device_genuine` (`:314`) and `e20_lost_device_fake` (`:342`) |

The episode has four situations besides the café Wi-Fi: the train, the queue call, the laptop left with a stranger (`:462`) and the tablet. The chips cover three; the laptop is left out.

Corner chips on gameplay shots (none is an in-game term): hook `TARROWBY LOGISTICS` (18); topic and pick_wifi `THE CAFÉ WI-FI` (14); led `WHERE IT LED` (12); list `THE HOTEL WI-FI` (15); page_fake `THE PAGE IT OPENS` (17); page_real `THE CAFÉ'S OWN PAGE` (19).

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins. Centres are whole source pixels on the 1920x1080 take. 9:16 and 1:1 render from the narrow takes where one exists; narrow takes are recorded with the bezel at 520 px, so a 9:16 window at 1.125 (540 x 960 of source, M14) holds the panel whole. Every value on a new take is a starting point to confirm from that take's marks.

| Shot | 16:9 | 9:16 | 1:1 | Source of the values |
|---|---|---|---|---|
| hook | cx 0.5, cy 0.5, zoom 1 | cx 0.695833, cy 0.444444, zoom 1.125 | cx 0.680208, cy 0.5, zoom 1 | Round 1's hook framing on `t01` (same room, same chat view). Chat view at the lowest scale (M2) |
| topic, pick_wifi | cx 0.5, cy 0.5, zoom 2 | cx 0.5, cy 0.5, zoom 1.125 on the narrow take | cx 0.5, cy 0.5, zoom 2 on the narrow take if the `panel-box` mark is 540 px tall or less, otherwise zoom 1 | Round 1's pick shots used 2 / 0.5625 / 1 on the wide take with both options showing. With the list hidden the panel is shorter; the mark decides. One zoom for both shots in each aspect. At 16:9 zoom 2, check that the two-line caption plate (154 px, y 861 to 1015 of the output) does not sit over the situation text; if it does, set `voPos` top on these two shots |
| led | cx 0.5, zoom 2; centre y from the take's `layout-card-y` mark, whole pixel | cx 0.5, zoom 1.125 on the narrow take, centre y from the mark | cx 0.5, zoom 2 on the narrow take, centre y from the mark | One card, far smaller than round 1's three-card page (zoom 1) |
| list | cx 0.5, zoom 2, centre y from the open card's `card-box` mark | narrow take, zoom 1.125, centre from the mark | narrow take, zoom 2, centre from the mark | If the card is taller than 540 px at zoom 2, use zoom 1 in 16:9 and 1:1 for all three second-half shots |
| page_fake | as list, from its own `card-box` mark | as list | as list | Same panel, different item |
| page_real | as list. Fallback `t05`: cx 0.583333 (1120), cy 0.259259 (280), zoom 3 | narrow take as list. Fallback `t05`: cx 0.570833 (1096), cy 0.537037 (580), zoom 1.125 | narrow take as list. Fallback `t05`: cx 0.570833 (1096), cy 0.342593 (370), zoom 2 | Fallback windows on the wide `t05`: 16:9 x 800 to 1440, y 100 to 460; 9:16 x 826 to 1366, y 100 to 1060; 1:1 x 826 to 1366, y 100 to 640. Each holds the whole card (x 836 to 1358, y 120 to 397) and starts below the step tabs and the close button (y 52 to 96) |

## Takes

For every window, `frame:` marks and frame grabs are the source of truth. Selectors come from the round 1 take scripts (`tools/video/takes/ca20/`) where one exists; the rest are unverified and say so.

### Existing, reused

**`t05_inbox_list`, `page_real` fallback only.** Marks (`t05_inbox_list.trimmed.markers.json`): `row_click` 10.487, `card-open` 10.837, `frame:card` 12.964, `card-end` 15.264, file 15.74 s. The engine cannot hold a last frame, and the lint rejects a source span shorter than the shot. So: `"freeze": true, "freezeAt": 12.964`, source `in` 9.1, `out` 15.7 (6.6 s, longer than the 6.549 s shot), and the shot's `audio.gain_db` at -60, because freeze is picture only and the take's row-click sound at 10.49 would otherwise play. The card is static from 10.84 to 15.26, so the frozen frame matches the take.

Not reused: `t01_zainab_hook` (stops before the Wi-Fi clause), `t03_choices_reveal` and `t03n` (they click through the Wi-Fi choice with no hold), `t02`, `t02n`, `t05n`, `t06_room`, `t07_chidi_end`.

### New takes (required)

Five recordings: `t10_zainab_wifi`, `t08_wifi_choice`, `t08n_wifi_choice`, `t09_wifi_defend`, `t09n_wifi_defend`.

**`t10_zainab_wifi`.** As `t01_zainab_hook.mjs`: fresh game, talk to Zainab, let lines 1 and 2 play, then hold the chat open until line 3's audio has finished, plus 0.5 s.

- Marks: as `t01`, plus `l3_audio_end` and, from `silencedetect` at -40 dB after capture, `clause_start` (the onset of "a password", after the pause that follows "minute,") and `clause_end`.
- Window: `clause_start` minus 0.1 s, for 3.275 s. The cached clip of this line measures the clause at 2.60 s (5.793 to 8.396 of an 8.688 s clip), which leaves 0.57 s. The take passes if `clause_end` minus `clause_start` is 2.85 s or less.
- Listen to the window cold, with no picture. The clause is the last item of a list and may sound like the tail of something.
- If it sounds cut off, or runs over 2.85 s, the hook goes to its fallback (owner question 2). It is not sped up or trimmed tighter.
- The window opens after "minute," has finished, so no part of the earlier clause is heard.
- Mask y 890 to 1080 (the subtitle bar shows the whole line) and burn the caption (M11).
- Zainab's line 1 says "Welcome to the Tarrowby exercise"; it is never in the window.

**`t08_wifi_choice` and `t08n_wifi_choice`** (narrow, bezel at 520 px as `t03n`). Copy `t03_choices_reveal.mjs`.

- Entry: fresh game, open the kiosk, start the choices. Click through beats 1 to 3 without a hold; wait for each card's text to finish, since a click during the typewriter may not register.
- Beat 4, `cafe_wifi`: before the card shows, hide the option list with one injected stylesheet (`page.addStyleTag`, `!important`). Mark `c4_text_done` at the first frame with the full situation text. Hold 10.8 s (shot 9.823 s). The option-list selector is unverified.
- Then show only the unsafe option: un-hide the list with the safe option's row hidden (`venue_or_hotspot`). Hold the option "Join the stronger network and sign in with your work account" on screen unpicked for 3.0 s, pick it, then hold 2.5 s picked. No tick, cross, tag or colour beyond the pick border; the pointer leaves the row after the click. Then `Next`.
- The edit opens the `pick_wifi` window 2.62 s before `c4_pick`, which puts the pick on beat 33 (21.61 s), under "You sign in." The window then needs 1.96 s after the pick; the 2.5 s hold covers it.
- Beat 5 (tablet): pick either, no hold. Then the "where it led" page.
- On that page show the café Wi-Fi card alone: hide every other `li.aw-montage-beat` and `.aw-montage-headline`. Which element carries the Wi-Fi text when it is the page's lead card is unverified; log both boxes. "Your call" tags hidden and borders neutral, as `t03`. The card's text is left whole. Hold 8.6 s (shot 7.859 s).
- Never on screen in a used window: the other four cards, any safe-pick line, the page's heading if it names the kiosk or says "exercise", `Continue` pressed, the launch panel for the second half.
- Marks: `c4_text_done`, `options-hidden` (proof: the list's box is `[0,0,0,0]`), `c4_option_shown`, `c4_pick`, `frame:c4-unpicked`, `frame:c4-picked`, `panel-box`, `c4_next`, `reveal`, `solo:cafe_wifi` with a visible count of 1, `layout-card-y`, `frame:led`, `end`.

**`t09_wifi_defend` and `t09n_wifi_defend`** (narrow, 520 px). Entry and hides as `t05_inbox_list.mjs`: its stylesheet removes `.aw-team-tally`, `.tri-progress`, `.tri-brief-text`, `.tri-flags`, `.tri-false-flags` and `.tri-live`, and sets `span.tri-verdict-hint` and `.tri-actions` to `visibility: hidden`; verb buttons are also hidden by text. If the panel header carries a team or seat row, hide it too (not checked on this episode's panel).

- Open three items one after another without giving a verdict: `e20_wifi_eviltwin`, hold 9.3 s (shot 8.514 s); `e20_wifi_page_fake`, hold 6.6 s (shot 5.894 s); `e20_wifi_page_genuine`, hold 7.3 s (shot 6.549 s).
- If a card cannot be left without a verdict, record three separate runs, one item each.
- In frame: the opened card only. Out of frame or hidden: the row list, the step tabs, verdict buttons, the reason panel, the tally, any tell or highlight. On the hotel card both network rows and the "Already selected for you" note must be readable; the tell text (`:235`) must not be showing.
- The narrow take's card pane was broken in round 1 (`t05n`). If it still is, 9:16 and 1:1 crop the wide take.
- Marks per item: `row_click`, `card-open`, `card-box`, `card-lines` (visible text, to prove no tell, verdict or tally), `frame:card-<id>`, `card-end`; then `hidden-proof`, `end`.

Frame-check all new takes for the word "exercise" and for "Break Escape" in any panel before use (S2, W2).

## Notes for the edit

- `snap: true` on shots 1 to 10 only. The close has none.
- `topic` is one static card for 9.8 s under three short lines. Do not shorten its text and do not add movement. The card is in the member of staff's voice and the captions are in the scammer's; v21 comes first so that the first caption under "What do you do?" says whose trick it is.
- `pick_wifi` shows one option, picked on beat 33. Do not bring the second option back. It is the only movement between the hook and the blue card; keep the pick where the voice says "You sign in."
- `list` is the picture this trailer is built on. Leave the quiet after v25; do not pull the cut in when the clip measures short.
- The first half says "café" and the hotel appears in `list`: the same trick somewhere else, as the blue card says. v27 then returns to the café for the real page.
- The close: no `ca.tagline`; v29 and v30 both `onCard: "hide"`. Repeat the six-still check on the real edit list.
- Expected lint warnings: the first cue of each two-caption pair, and "defend chapter card without an attack chapter card".
- Copy the ca16 `v1.mp3` into the ca20 VO folder before the edit.
- `.srt`: one cue for the hook, one for each single-caption line (v28, v29 and v30 included), and two for each two-caption line.
- Never on screen or spoken: scores, the "0 of 6 sorted" tally, verdict buttons, reason panels and tells, the debrief, the Brief paragraph, "exercise" in any panel, the second option on the Wi-Fi card, the other four choices and their outcomes.
- After voicing, re-run every gate on the trimmed clips against "max clip" and "min clip", then set the split and the end as in "v29, v30 and the end of the film".

## Owner questions

1. **The "The only..." line on an episode with no attacker seat.** Default: the fixed line, "The only security awareness training where you play the attacker first.", printed and spoken on stage 1 of the close. The episode name and the "Also inside:" chips are on screen with it, so a viewer may hear it as a claim about this episode, which has no attacker to play. Alternative: the course-level variant, "From the only security awareness training where you play the attacker first." It would serve ca11, ca17 and ca20 with one clip, and it breaks S4's literal check (a line that starts "The only"). Layout if you pick it, no cut moves: v29 at 61.45 (12 words, gate 6.84 s, ends 68.29), split on beat 105 (68.765 s, `split` 8.514, 0.47 s clear), v30 at 69.07 with the same 3.10 s window, close 13.40 s, length 73.65 s. `ca.only` and the `.srt` cue: "From the only security" / "awareness training where" / "you play the attacker first." (22, 24, 28).
2. **Hook.** Default: Zainab's fragment, 3.3 s, from a new take. If the take fails its length or cold-listen check, the fallback is a silent shot of the hotel list from `t09` (framed as `list`) with the burned caption "Two networks. One hotel." (24). Agree the fallback?
3. **Right-hand tab.** Default: `SPOT THE FAKE`, because `DEFENDER` implies the other seat was the attacker's. Say if the batch should keep `DEFENDER` everywhere.
4. **The lesson's speaker.** Default: narrator and card. Chidi's and Zainab's versions each need a take, and Chidi's is too long for the shot.
5. **The three chips.** Default: trains, queues, lost devices; three of the episode's four other situations. The laptop left with a stranger is the one left out.
6. **Café, then hotel.** Default: accept, with the blue card titled "Same trick, new place". The episode's café list item has no look-alike in it (`:192`), so the hotel list is the only picture of the trick.

## Episode text changes requested

No scenario or ink file is edited by this script, and none of these rows blocks the trailer: the wording is kept out of every used window.

| # | File:line | Text now | Requested | Status |
|---|---|---|---|---|
| 1 | `scenario.json.erb:5` (`scenario_brief`), `:520` (`brief`) | "You're on an authorised exercise at Tarrowby Logistics..." | Wording without "authorised exercise", for a general audience (S2) | Open |
| 2 | `scenario.json.erb:409` (`scopeNote`) | "Authorised exercise at Tarrowby Logistics... In scope: ..." | As row 1 | Open |
| 3 | `scenario.json.erb:816`, `:820` (kiosk text) | "...training kiosk for the Tarrowby remote-working exercise..." | As row 1 | Open |
| 4 | `ink/zainab_hussain.ink:60` | "Welcome to the Tarrowby exercise." | As row 1 | Open |
| 5 | `mission.json:3` | reported to carry the same wording | As row 1 | Open; not re-read |
| 6 | `_defend` twin: `scenario.json.erb:5`, `:424`, `:439` | the same phrases | Change with rows 1 and 2 | Open; not re-read |

## Dispositions of the round 3 reviews

Sell and truth review (`ca20_trailer_script_r3_review_R2_sell.md`).

| Finding | Disposition |
|---|---|
| Major 1, v29 reads as a claim about this episode | Open, with the owner (question 1). The fixed line stays as the default by ruling; the "From the only..." variant is written out with a gated layout. Under M13 the line now sits on stage 1 with the name and the chips, so the question is put to the owner in those terms |
| Major 2, the scammer's lines land under "What do you do?" unattributed | Fixed as given. v21 "Here's the scammer's trick." is first at 9.37, v20a at 11.98, v20b at 15.73, same shot and cut |
| minor 1, seat tab on shots 3 to 5 | Taken. No tab on topic; `YOUR CHOICES` on pick_wifi and led only; written into Cards |
| minor 2, "hotspot" and "networks" | Taken. v20a is "Name a network after the café."; the joined pace-cap line follows |
| minor 3, the blue card does not say the place changed | Taken. Title "Same trick, new place" (21) |
| minor 4, v30's caption repeats the plate | Taken, after seeing it in stills: v30 `onCard: "hide"`, `.srt` cue kept |
| minor 5, 2.7 s for eleven words on stage 1 | Closed by the M13 layout: stage 1 holds 6.9 s for 22 words, with the voice reading eleven of them. Three chips kept |
| minor 6, the page is not tied to the list | Taken. Chip `THE PAGE IT OPENS` (17) |
| minor 7, the pick is a held state | Taken. The take holds the option unpicked for 3.0 s; the window opens 2.62 s before the pick, which lands on beat 33 |
| minor 8, three statements to correct | Taken. Chips are three of four other situations; the name is on in both stages; `:557` says "attackers" |

Timing and silent-viewing review (`ca20_trailer_script_r3_review_R2_timing.md`).

| Finding | Disposition |
|---|---|
| M1, three-line v29 caption covers the tagline | Fixed. `ca.tagline` unset; the line is `ca.only` on stage 1 with v29 `onCard: "hide"` (M13). No burned caption on the close. Seen in stills at all three aspects |
| M2, `wordmark` and 1:1 `mark_y` missing | Fixed. Both are in the close block; 1:1 stage 1 fits with the lowest chip ending near y 998 |
| M3, `snap` on the close | Fixed. `snap: true` on shots 1 to 10 only |
| m1, v30 window tighter than stated | Taken. Expectation recorded as 2.79 to 2.96 s; 3.10 s window; 1.49 s in hand before the end |
| m2, dead air between v29 and v30 | Taken. After measuring, the split moves to the first beat 0.3 s or more after v29 ends, and the close shortens, with a 70.0 s floor |
| m3, pace cap covered for four lines only | Taken. The paragraph covers every line, names v21, v6n, v20b, v26 and v27, and makes a re-roll the remedy |
| m4, reserves for v21 and v6n point the wrong way | Taken. Both reserves removed, with the reason |
| m5, v28 reserve drops "work" | Taken in part. The reserve is removed. The offered "wants" wording is not used, because the card is v28's caption and would then differ from the voice; a long read is re-rolled |
| m6, `t05` fallback crop shows the step tabs | Taken. 16:9 cy 280, 9:16 cy 580, 1:1 unchanged; windows listed |
| m7, v1 caption touches the tab at 1:1 | Taken. `voPos: {"1:1": "top"}` on `open`; seen in a still |
| m8, stacked captions rest on the CTA plate | No longer arises here: no caption is burned over the close. Seen in the stills before v30 was hidden; engine behaviour for the rest of the batch |
| m9, v6n hidden against M5 | Taken. The caption is shown; seen in a 1:1 still |
| m10, caption dwell on short cues | Taken. Cue ends for the three short captions are set 0.1 s before the next cue or cut |
| m11, card and captions compete on the topic shot | Partly taken. Attribution first (sell Major 2) so the first caption explains the voice; the frame check for the plate over the situation text is in Framing, with `voPos` top as the remedy. Not checkable until `t08` exists |
| m12, items unverifiable without takes | Stays in "Not checked" |

## Not checked

- No gameplay frame was viewed. The option-list selector in `t08`, which element holds the lead Wi-Fi card, whether a triage card can be left without a verdict, and the size of the hotel and sign-in cards are unverified.
- Whether the caption plate sits over the situation text on the topic and pick shots at 16:9 zoom 2.
- The close and the three cards were seen only in probe stills (close at 16:9, 9:16 and 1:1; open, blue card and lesson at 1:1). The open, blue card and lesson were not viewed at 16:9 or 9:16.
- The `t05` fallback windows are computed from the stated coordinates; no frame was re-grabbed with the new centres.
- Every new VO time is the gate's worst case, not a measurement.
- Whether one voiced clip of v29 and v30 is shared with other trailers in the batch.
- Whether any panel in the new shots prints "exercise" or "Break Escape", or a team row.
- `mission.json:3` and the `_defend` line numbers in the episode table.
- Colour and contrast of the chips and the plate; the music duck and loudness.
