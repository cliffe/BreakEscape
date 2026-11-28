# ca20 trailer script, round 3 (Working away from the office)

Status: script round 3, 27 Nov 2026. It answers the two R1 reviews of round 2 (`ca20_trailer_script_r2_review_R1_sell.md`, 0 B / 3 M / 8 m; `ca20_trailer_script_r2_review_R1_timing.md`, 0 B / 6 M / 6 m); the dispositions are at the end. Nothing is voiced, captured or rendered. Length 74.4 s (74.95 s in the reserve layout, see owner question 1). Rules: `docs/video/recipes/ca-trailer-rules.md` (27 Nov). Full episode only (`ca20_remote_and_mobile_working`); no trailer for the `_defend` variant.

Engine dependencies, all on this branch: forced caption and bullet breaks (048d15134); the close card's `ca.alsoInside` chips and `ca.stages` two-stage close (6725cb75a); the two-line tagline at every aspect and narrator captions over the close (c71b582a5). The edit lint and every render for this script run on a tree that has all three.

**The thread, in one sentence (T3):** the café network with the stronger signal is not the café's, and its sign-in page takes your work password.

**The episode's own image (T9):** the hotel Wi-Fi list, with two networks under one name and the look-alike already selected for you.

## What this round does

1. Opens on Zainab saying the topic: "a password typed into the wrong Wi-Fi page."
2. Tells the trick from the scammer's side in two imperative lines, then names whose trick it is: "Name a hotspot after the café." "Wait for a work password." "That's the scammer's trick."
3. Shows one pick and where it led, in one shot each.
4. Puts the viewer in front of the same trick somewhere else: a hotel list with two networks under one name, a sign-in page that wants a work password, and the café's real page that wants a tick.
5. States one lesson, in the episode's own words: "No Wi-Fi page needs your work password."
6. Closes in two stages: "Also inside:" with three chips and no voice, then the "The only..." line and the call to action over the Hacktivity plate.

ca20 has no attacker seat (`scenario.json.erb:8`, `"disableAttacks": true`). Nothing in the voice, on a tab or on a chip says the learner plays the attacker in this episode. The left tab reads `YOUR CHOICES`, the right tab `SPOT THE FAKE`. The scammer is named once (v21), straight after the two lines told in the scammer's voice, and from v22 to the end "you" is the member of staff. The "The only..." line is a claim about the course; it is spoken over the Hacktivity Cyber Aware mark and the call to action, never over the list of this episode's contents.

How the rules are read here.

- S2: two narrator lines in the imperative from the scammer's side, v20a and v20b, each its own clip and cue. The trade-word search (audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment) finds nothing in VO, cards, chips, tabs or captions. The episode's brief and Zainab's first line say "exercise"; neither is in a used window.
- S3: see the paragraph above.
- S4: one line starting "The only" (v29), late, over the close.
- S5: three chips on the close card, each sourced, none is the lesson, no voice over them.
- S6: no option list is held on screen. The topic shot shows the situation only and the pick shot shows the picked option alone. A sensible person picks it because the look-alike has the café's name and the stronger signal, and a sign-in page is normal on public Wi-Fi (`:479`; "catches careful people on the road", `:527`). v22 says so: "The stronger signal wins."
- S7: the trick, the tell and the lesson are shown and said. Off screen: scores, the "0 of 6 sorted" tally, verdict buttons, reason panels, the debrief.
- T4: first-half trick is the look-alike café network and its password page; the defend half opens on the look-alike hotel network (`e20_wifi_eviltwin`), then the password page (`e20_wifi_page_fake`).
- T5: one pick, followed at once by its consequence.
- T7: no cast line at the end.

Music: as `tools/video/edits/ca20_trailer_r1.json`. PeaceFolk "Gently Decaying Again", track start 35.541 s, gain -5 dB, fade out 2.5 s; beat grid 91.62 bpm, period 0.6549 s, offset 0; duck -10 dB. `music.length` and the top-level `length` are 74.4. Every cut is on a beat and every shot has `snap: true`.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0–5 | 0.000–3.275 | 3.275 | hook | New take `t10_zainab_wifi`: Zainab in the chat view, the last clause of her third line. In = 0.1 s before the onset of "a password". The game's subtitle bar is masked (y 890 to 1080), with a burned two-line caption, `caption_breaks`, no speaker name. Chip `TARROWBY LOGISTICS` | none | Zainab: "...a password typed into the wrong Wi-Fi page." |
| 2 | 5–14 | 3.275–9.169 | 5.894 | open | `ca-open`: Working away from the office / Tarrowby Logistics | **v1** | none |
| 3 | 14–29 | 9.169–18.992 | 9.823 | topic | New take `t08_wifi_choice`: the choice card's situation text alone, option list hidden: "The café Wi-Fi list shows two networks that look like the venue's. The stronger one's page asks for your work email and password to get online. What do you do?" Chip `THE CAFÉ WI-FI`. Serves the thread: the trick, set | **v20a**, **v20b**, **v21** | none |
| 4 | 29–36 | 18.992–23.576 | 4.584 | pick_wifi | `t08`: the picked option alone under the situation, "Join the stronger network and sign in with your work account", with its pick border and no marks. Same chip. Serves the thread: the mistake, made | **v22** | none |
| 5 | 36–48 | 23.576–31.435 | 7.859 | led | `t08`: the "where it led" page with the café Wi-Fi card alone, both sentences from the cut: "The stronger network wasn't the café's; it was named to look like it. Your work password went to whoever set it up, and by mid-afternoon someone had signed in as you from across town." Chip `WHERE IT LED`. Serves the thread: whose network it was and what it cost | **v23** (two captions) | none |
| 6 | 48–53 | 31.435–34.710 | 3.275 | blue_card | Chapter card, defend colour, tab `SPOT THE FAKE`, title only: "Now it's your turn" | **v6n** | none |
| 7 | 53–66 | 34.710–43.223 | 8.514 | list | New take `t09_wifi_defend`: the hotel Wi-Fi list item open (`e20_wifi_eviltwin`). "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE", the second with the note "Already selected for you". Verdict buttons, reason panel and tally out of frame or hidden. Chip `THE HOTEL WI-FI`. The voice is done by 41.75 at the latest, leaving 1.5 s or more of quiet to read the two names. Serves the thread: the same look-alike, somewhere else | **v25** (two captions) | none |
| 8 | 66–75 | 43.223–49.118 | 5.894 | page_fake | `t09`: the sign-in page item open (`e20_wifi_page_fake`). Heading "Free Wi-Fi sign-in", fields "Work email" and "Work password". Chip `A SIGN-IN PAGE`. Serves the thread: the page that takes the password | **v26** (two captions) | none |
| 9 | 75–85 | 49.118–55.667 | 6.549 | page_real | `t09`: the café's own page open (`e20_wifi_page_genuine`). "Welcome to The Bean and Barrow. Tick to accept the terms and connect." and the tick box "I accept the terms". 16:9 fallback `t05_inbox_list`, frozen (see Takes). Chip `THE CAFÉ'S OWN PAGE`. Serves the thread: what a real one looks like | **v27** (two captions) | none |
| 10 | 85–92 | 55.667–60.251 | 4.584 | lesson | Plain `ca` card, defend tint: "No Wi-Fi page needs" / "your work password", both lines on from the cut | **v28**, the lesson | none |
| 11 | 92–end | 60.251–74.400 | 14.149 | close | `ca-close`, two stages. Stage 1 (1.2 to 3.929 s into the shot): "Also inside:" and three chips, no voice. Stage 2 (from 64.180 s, on beat 98): the name, the two-line tagline and the plate "Learn on Hacktivity.co.uk" | **v29** from 64.38, **v30** from 70.98 | none |

Total 74.4 s: 92 beats (60.251 s) plus a 14.149 s close. Hook 3.275 s (limit 5.0). First-half footage 22.27 s (shots 3 to 5; round 2 had 25.3), second-half footage 20.96 s (shots 7 to 9; round 2 had 19.4). No shot over 4 s is without a narrator or cast line, the close card excepted (S1): the close has no voice for its first 4.1 s, while the card builds and the chips are read.

## VO table

Voice: Sulafat, in the ca15 style. Gate (M3): rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s for each internal stop; the longer governs. Each line ends at least 0.3 s before its cut or the next line. Pace cap: a voiced clip must be at least words / 3.0 s long ("min clip"). "Hacktivity.co.uk" counts as one word in the gate; v30 is given a 3.10 s window instead, on the reviewer's evidence that the phrase runs 2.4 to 2.8 s. Figures are from a script, not by hand.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Start (s) | Gate end (s) | Cut or next (s) | Slack (s) | Min clip (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.75 | 3.325 | 8.44 (5.112 measured) | 9.169 | 0.73 | 3.00 | 5.54 | voiced: `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`, 5.112 s (re-probed for this round) |
| v20a | Name a hotspot after the café. | 6 | 0 | 3.42 | 2.97 | 9.37 | 12.79 | v20b at 13.12 | 0.33 | 2.00 | 3.45 | **to voice** |
| v20b | Wait for a work password. | 5 | 0 | 2.85 | 2.48 | 13.12 | 15.97 | v21 at 16.30 | 0.33 | 1.67 | 2.88 | **to voice** |
| v21 | That's the scammer's trick. | 4 | 0 | 2.28 | 1.98 | 16.30 | 18.58 | 18.992 | 0.41 | 1.33 | 2.39 | **to voice** |
| v22 | The stronger signal wins. You sign in. | 7 | 1 | 3.99 | 3.76 | 19.19 | 23.18 | 23.576 | 0.39 | 2.33 | 4.08 | **to voice** |
| v23 | It was never the café's. By mid-afternoon, someone's signed in as you. | 12 | 2 | 6.84 | 6.54 | 23.78 | 30.62 | 31.435 | 0.82 | 4.00 | 7.36 | **to voice** |
| v6n | Next, spot the fake. | 4 | 1 | 2.28 | 2.28 | 31.64 | 33.92 | 34.710 | 0.79 | 1.33 | 2.77 | **to voice** |
| v25 | Two networks carry the hotel's name. One is already selected for you. | 12 | 1 | 6.84 | 6.24 | 34.91 | 41.75 | 43.223 | 1.47 | 4.00 | 8.01 | **to voice** |
| v26 | This page wants your work password. It's a fake. | 9 | 1 | 5.13 | 4.76 | 43.42 | 48.55 | 49.118 | 0.56 | 3.00 | 5.39 | **to voice** |
| v27 | The café's real page asks for a tick. Nothing else. | 10 | 1 | 5.70 | 5.25 | 49.32 | 55.02 | 55.667 | 0.65 | 3.33 | 6.05 | **to voice** |
| v28 | No Wi-Fi page needs your work password. | 7 | 0 | 3.99 | 3.46 | 55.87 | 59.86 | 60.251 | 0.39 | 2.33 | 4.08 | **to voice** (the lesson) |
| v29 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 64.38 | 70.65 | v30 at 70.98 | 0.33 | 3.67 | 6.30 | **to voice**; same text as ca13, one clip can serve both |
| v30 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 70.98 | 72.69 (window to 74.08) | 74.400 | 1.71 on the gate; 0.32 on a 3.10 s clip | 1.00 | 3.10 | **to voice**; same text as ca13, one clip can serve both |

Thirteen narrator lines: one reused clip (v1) and twelve to voice. No negative slack; the smallest is 0.33 s.

**Cues.** v23, v25, v26 and v27 are one clip each with two captions. Each is entered as two `vo[]` cues: the first carries the `file` and the first caption, the second has no file and carries the second caption, starting at the stop between the two sentences (set on the voiced clip). The lint warns on the first cue of each pair ("audio runs ... but the cue is ..."); that warning is expected here. The `.srt` gets two cues for each.

**v1.** The 5.112 s clip in the ca16 folder carries the W4 wording. The ca20 folder's own `v1.mp3` (4.704 s) has the older words and must not be used; copy the ca16 clip in before the edit.

**Reserves (M4).** A voiced clip over its "max clip" is swapped for its reserve, never trimmed, sped up or given time from a neighbour.

| id | Reserve wording | Words | Governing read (s) | Caption (counts) |
|---|---|---|---|---|
| v20a | Copy the café's Wi-Fi name. | 5 | 2.85 | "Copy the café's Wi-Fi name." (27) |
| v20b | Wait for a password. | 4 | 2.28 | "Wait for a password." (20) |
| v21 | The scammer's trick. | 3 | 1.71 | "The scammer's trick." (20) |
| v22 | You pick the stronger one. | 5 | 2.85 | "You pick the stronger one." (26) |
| v23 | It was never the café's. Someone's signed in as you. | 10 | 5.70 | "It was never the café's." (24) then "Someone's signed in as you." (27) |
| v6n | Spot the fake. | 3 | 1.71 | hidden on the card |
| v25 | Two networks have the hotel's name. One is already selected. | 10 | 5.70 | "Two networks have\nthe hotel's name." (17, 17) then "One is already selected." (24) |
| v26 | This page is a fake. | 5 | 2.85 | "This page is a fake." (20) |
| v27 | The real page wants a tick. | 6 | 3.42 | "The real page\nwants a tick." (13, 13) |
| v28 | No Wi-Fi page needs your password. | 6 | 3.42 | hidden on the card; the card keeps "work" |

v29 and v30 are fixed wording with no reserve. If v29 runs over 6.30 s, or v30 over 3.10 s, move v30 and the end of the film later by the difference; the close has no cut after it, and the length may reach 75.0 s. Past that it comes back to the owner.

**Pace cap, measured after voicing.** Short lines read fast: round 1's four-word "Now it's your turn." measured 1.15 s, 3.5 words a second. After voicing, check each clip against "min clip".

- v20a or v20b too fast: voice the joined line "Name a hotspot after the café. Wait for a work password." as one clip (11 words, 6.27 s, min clip 3.67 s) on two cues from 9.37; v21 then starts 0.33 s after it and still clears its cut. S2 is then met by two imperative sentences in one clip.
- v21 or v6n too fast: no longer wording fits their windows. The clip comes back to the owner with its measured pace.

**Sources in the episode.** Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`, spot-checked for this round on the branch.

- Hook: `ink/zainab_hussain.ink:62`, "A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the wrong Wi-Fi page."
- v20a, v20b: "Anyone can name a hotspot to look like the venue's, and a stronger signal says nothing about who runs it." (`:235`); "it was named to look like it. Your work password went to whoever set it up" (`:556`).
- v21: who, "the one the attackers were hoping you'd pick" (`:557`); the trick's two parts, a network named to look like the venue's and a page asking for your work password (`:116`, `:117`). "Scammer" is the trailer's plain word for the episode's "attackers".
- v22: `:479` (the stronger one's page asks for your work email and password) and `:483` (the option).
- v23: `:556`.
- v6n and the tab: "This page was a fake" (`:268`); "you sort the real networks from the fakes" (`ink/zainab_hussain.ink:63`). The card title "Now it's your turn" is from `:576`.
- v25: `e20_wifi_eviltwin` (`:198`), "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE" (`:211`, `:216`), "Already selected for you" (`:219`).
- v26: `e20_wifi_page_fake`, fields "Work email", "Work password" (`:256`, `:257`); "This page was a fake, after your work password" (`:268`).
- v27: "Welcome to The Bean and Barrow. Tick to accept the terms and connect." (`:286`), "I accept the terms" (`:297`), "A real venue page asks you to accept the terms and nothing more." (`:308`). The line is about this café's page; other venues may ask for an email or a room number (`:274`), so it does not say "every real page".
- v28: "No Wi-Fi page needs your work password." word for word (`:278`).
- v29: the batch's fixed line (S4), a claim about the course.

## Burned captions

Each line is at most 28 characters in every aspect (counted by script). Breaks fall between phrases.

- hook: `"caption_breaks": true`, no `speaker`. "A password typed into\nthe wrong Wi-Fi page." (21, 21)
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13)
- v20a: "Name a hotspot\nafter the café." (14, 15)
- v20b: "Wait for a work password." (25)
- v21: "That's the scammer's trick." (27)
- v22: "The stronger signal wins.\nYou sign in." (25, 12)
- v23: "It was never the café's." (24), then "By mid-afternoon,\nsomeone's signed in as you." (17, 27)
- v6n: `onCard: "hide"`; `.srt` cue "Next, spot the fake." (20)
- v25: "Two networks carry\nthe hotel's name." (18, 17), then "One is already\nselected for you." (14, 17)
- v26: "This page wants\nyour work password." (15, 19), then "It's a fake." (12)
- v27: "The café's real page\nasks for a tick." (20, 16), then "Nothing else." (13)
- v28: `onCard: "hide"`, since the card shows the same words; `.srt` cue "No Wi-Fi page needs\nyour work password." (19, 19)
- v29, over the close, `cue.caption`: "The only security\nawareness training where\nyou play the attacker first." (17, 24, 28)
- v30, over the close, `cue.caption`: "Learn on Hacktivity.co.uk." (26)

## Cards

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Working away from the office (28) / Tarrowby Logistics (18), stripe `#6b4c9a` |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title only: "Now it's your turn" (18). The only defend chapter card in the edit |
| lesson | plain `ca` card, `"style": "ca"`, `"seat": "defend"`, no `chapter`, no `reveal` | `text: ["No Wi-Fi page needs", "your work password"]` (19, 18), both lines together |
| close | `ca-close`, staged | See below |

Seat labels: `seat_labels.attack` = `YOUR CHOICES` (12), `seat_labels.defend` = `SPOT THE FAKE` (13). The blue card and the lesson card both take the right-hand label as their tab. The tab says what the turn is, so the blue card's title and tab do not repeat each other.

**The close card.**

```json
"ca": {
  "name": "Working away from the office",
  "tagline": "Make the choices · See where they lead",
  "cta": "Learn on Hacktivity.co.uk",
  "alsoInside": ["Screens read on trains", "Calls overheard in queues", "Lost work devices"],
  "timing": { "slide_end": 0.5, "shrink_end": 1.0, "text": 1.0, "url": 1.1, "tag": 1.2 },
  "stages": { "split": 3.929 }
}
```

- Stage 1, 1.2 to 3.929 s into the shot (2.7 s): "Also inside:" and the three chips, 22, 25 and 17 characters, in a row in 16:9 and one to a line in 9:16 and 1:1. No voice, no caption, and `ca.only` is not set: the "The only..." line never shares the screen with the list of this episode's contents.
- Stage 2, from 64.180 s (beat 98): the mark, the name, the tagline on two lines ("Make the choices" 16, "See where they lead" 19) and the plate "Learn on Hacktivity.co.uk" (25). v29 and v30 play here with their captions above the plate. The plate is on screen for 10.2 s and is up 6.8 s before the voice says the address.
- The timing values are a starting point; the lint needs them rising and the split after `tag`.

The chips, each in the scenario files:

| Chip | In the episode |
|---|---|
| Screens read on trains | the train choice, "On the 07:42, you open the client list to check it before the meeting" (`:428`, option at `:438`), and where it led, "The student in the row behind read three clients' names off your screen" (`:560`) |
| Calls overheard in queues | the café queue choice, "a client rings and asks you to read out the building's alarm code" (`:445`), and where it led, "Everyone in the queue heard the alarm code" (`:564`) |
| Lost work devices | the missing tablet choice (`:496`) and two scored items, `e20_lost_device_genuine` (`:314`) and `e20_lost_device_fake` (`:342`) |

Corner chips on gameplay shots (none is an in-game term): hook `TARROWBY LOGISTICS` (18); topic and pick_wifi `THE CAFÉ WI-FI` (14); led `WHERE IT LED` (12); list `THE HOTEL WI-FI` (15); page_fake `A SIGN-IN PAGE` (14); page_real `THE CAFÉ'S OWN PAGE` (19).

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins. Centres are whole source pixels on the 1920x1080 take. 9:16 and 1:1 render from the narrow takes where one exists. Every value on a new take is a starting point to confirm from that take's marks.

| Shot | 16:9 | 9:16 | 1:1 | Source of the values |
|---|---|---|---|---|
| hook | cx 0.5, cy 0.5, zoom 1 | cx 0.695833, cy 0.444444, zoom 1.125 | cx 0.680208, cy 0.5, zoom 1 | Round 1's hook framing on `t01` (same room, same chat view). Chat view at the lowest scale (M2) |
| topic, pick_wifi | cx 0.5, cy 0.5, zoom 2 | cx 0.5, cy 0.5, zoom 1.125 on the narrow take | cx 0.5, cy 0.5, zoom 2 on the narrow take if the `panel-box` mark is 540 px tall or less, otherwise zoom 1 | Round 1's pick shots used 2 / 0.5625 / 1 on the wide take with both options showing. With the list hidden the panel is shorter; the mark decides. One zoom for both shots in each aspect |
| led | cx 0.5, zoom 2; centre y from the take's `layout-card-y` mark, whole pixel | cx 0.5, zoom 1.125 on the narrow take, centre y from the mark | cx 0.5, zoom 2 on the narrow take, centre y from the mark | One card, far smaller than round 1's three-card page (zoom 1) |
| list | cx 0.5, zoom 2, centre y from the open card's `card-box` mark | narrow take, zoom 1.125, centre from the mark | narrow take, zoom 2, centre from the mark | If the card is taller than 540 px at zoom 2, use zoom 1 in 16:9 and 1:1 for all three second-half shots |
| page_fake | as list, from its own `card-box` mark | as list | as list | Same panel, different item |
| page_real | as list. Fallback `t05`: cx 0.583333 (1120), cy 0.238889 (258), zoom 3 | narrow take as list. Fallback `t05`: cx 0.570833, cy 0.462963, zoom 1.125 | narrow take as list. Fallback `t05`: cx 0.570833, cy 0.342593, zoom 2 | The 16:9 fallback is a 640 x 360 window, x 800 to 1440, y 78 to 438. It holds the whole card (x 836 to 1358, y 120 to 397) and none of the six-row list or step tabs. The other two fallbacks are round 1's and already crop to the card |

## Takes

For every window, `frame:` marks and frame grabs are the source of truth. Selectors come from the round 1 take scripts (`tools/video/takes/ca20/`) where one exists; the rest are unverified and say so.

### Existing, reused

**`t05_inbox_list`, `page_real` fallback only.** Marks (`t05_inbox_list.trimmed.markers.json`, re-read for this round): `row_click` 10.487, `card-open` 10.837, `frame:card` 12.964, `card-end` 15.264, file 15.74 s. The engine cannot hold a last frame, and the lint rejects a source span shorter than the shot. So: `"freeze": true, "freezeAt": 12.964`, source `in` 9.1, `out` 15.7 (6.6 s, longer than the 6.549 s shot), and the shot's `audio.gain_db` at -60, because freeze is picture only and the take's row-click sound at 10.49 would otherwise play. The card is static from 10.84 to 15.70, so the frozen frame matches the take.

Not reused: `t01_zainab_hook` (stops before the Wi-Fi clause), `t03_choices_reveal` and `t03n` (they click through the Wi-Fi choice with no hold), `t02`, `t02n`, `t05n`, `t06_room`, `t07_chidi_end`.

### New takes (required)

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
- Then show only the unsafe option: un-hide the list with the safe option's row hidden (`venue_or_hotspot`), pick "Join the stronger network and sign in with your work account" 0.4 s later, hold 5.2 s picked (shot 4.584 s). No tick, cross, tag or colour beyond the pick border, no pointer resting on the row. Then `Next`.
- Beat 5 (tablet): pick either, no hold. Then the "where it led" page.
- On that page show the café Wi-Fi card alone: hide every other `li.aw-montage-beat` and `.aw-montage-headline`. Which element carries the Wi-Fi text when it is the page's lead card is unverified; log both boxes. "Your call" tags hidden and borders neutral, as `t03`. The card's text is left whole. Hold 8.6 s (shot 7.859 s).
- Never on screen in a used window: the other four cards, any safe-pick line, the page's heading if it names the kiosk or says "exercise", `Continue` pressed, the launch panel for the second half.
- Marks: `c4_text_done`, `options-hidden` (proof: the list's box is `[0,0,0,0]`), `c4_option_shown`, `c4_pick`, `frame:c4-picked`, `panel-box`, `c4_next`, `reveal`, `solo:cafe_wifi` with a visible count of 1, `layout-card-y`, `frame:led`, `end`.

**`t09_wifi_defend` and `t09n_wifi_defend`** (narrow). Entry and hides as `t05_inbox_list.mjs`: its stylesheet removes `.aw-team-tally`, `.tri-progress`, `.tri-brief-text`, `.tri-flags`, `.tri-false-flags` and `.tri-live`, and sets `span.tri-verdict-hint` and `.tri-actions` to `visibility: hidden`; verb buttons are also hidden by text.

- Open three items one after another without giving a verdict: `e20_wifi_eviltwin`, hold 9.3 s (shot 8.514 s); `e20_wifi_page_fake`, hold 6.6 s (shot 5.894 s); `e20_wifi_page_genuine`, hold 7.3 s (shot 6.549 s).
- If a card cannot be left without a verdict, record three separate runs, one item each.
- In frame: the opened card only. Out of frame or hidden: the row list, the step tabs, verdict buttons, the reason panel, the tally, any tell or highlight. On the hotel card both network rows and the "Already selected for you" note must be readable; the tell text (`:235`) must not be showing.
- The narrow take's card pane was broken in round 1 (`t05n`). If it still is, 9:16 and 1:1 crop the wide take.
- Marks per item: `row_click`, `card-open`, `card-box`, `card-lines` (visible text, to prove no tell, verdict or tally), `frame:card-<id>`, `card-end`; then `hidden-proof`, `end`.

Frame-check all three new takes for the word "exercise" and for "Break Escape" in any panel before use (S2, W2).

## Notes for the edit

- `topic` is one static card for 9.8 s under three short lines. Do not shorten its text and do not add movement.
- `pick_wifi` shows one option, picked. Do not bring the second option back.
- `list` is the picture this trailer is built on. Leave the quiet after v25; do not pull the cut in when the clip measures short.
- The first half says "café" and the hotel appears in `list`: the same trick somewhere else. v27 then returns to the café for the real page.
- Frame-check stage 2 of the close in all three aspects with the three-line v29 caption showing. If the caption touches the tagline, leave `ca.tagline` unset (a staged close shows the tagline only when asked) and keep the caption.
- Copy the ca16 `v1.mp3` into the ca20 VO folder before the edit.
- `.srt`: one cue for the hook, one for each single-caption line and two for each two-caption line.
- Never on screen or spoken: scores, the "0 of 6 sorted" tally, verdict buttons, reason panels and tells, the debrief, the Brief paragraph, "exercise" in any panel, the second option on the Wi-Fi card, the other four choices and their outcomes.
- After voicing, re-run every gate on the trimmed clips against "max clip" and "min clip".
- When the clips are measured, the end of the film may come in (v29 and v30 will likely be shorter than their gates), as long as the length stays at 70 s or more and the cuts do not move.

## Owner questions

1. **The "The only..." line on an episode with no attacker seat.** Default: the fixed line, "The only security awareness training where you play the attacker first.", spoken over the Hacktivity plate and not over this episode's list. Alternative: the course-level variant, "From the only security awareness training where you play the attacker first." It would serve ca11, ca17 and ca20 with one clip, and it breaks S4's literal check (a line that starts "The only"). Reserve layout if you pick it, no cut moves: v29 at 64.38 (12 words, gate 6.84 s, ends 71.22, max clip 6.87 s), v30 at 71.55 with the same 3.10 s window, close 14.70 s, length 74.95 s. Caption "From the only security\nawareness training where\nyou play the attacker first." (22, 24, 28).
2. **Hook.** Default: Zainab's fragment, 3.3 s, from a new take. If the take fails its length or cold-listen check, the fallback is a silent shot of the hotel list from `t09` (framed as `list`) with the burned caption "Two networks. One hotel." (24). Agree the fallback?
3. **Right-hand tab.** Default: `SPOT THE FAKE`, because `DEFENDER` implies the other seat was the attacker's. Say if the batch should keep `DEFENDER` everywhere.
4. **The lesson's speaker.** Default: narrator and card. Chidi's and Zainab's versions each need a take, and Chidi's is too long for the shot.
5. **The three chips.** Default: trains, queues, lost devices. They are the episode's other three situations.
6. **Café, then hotel.** Default: accept. The episode's café list item has no look-alike in it (`:192`), so the hotel list is the only picture of the trick.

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

## R1 dispositions

Sell and truth review.

| Finding | Disposition |
|---|---|
| M1, v29 over the contents list | Fixed, with the fixed line kept. The chips moved to stage 1 of the close with no voice; v29 plays in stage 2 over the mark and the plate. The course-level variant is owner question 1, with a gated reserve layout |
| M2, nobody named as the scammer | Fixed. v21 "That's the scammer's trick.", v6n "Next, spot the fake.", tab `SPOT THE FAKE`. The card title stays "Now it's your turn" so title and tab do not repeat; the tab and the voice say what the turn is |
| M3, no picture of the trick | Fixed. `led_a` and `led_b` are one 7.86 s shot with one line. The hotel list is named as the image and grows from 7.4 to 8.51 s with 1.5 s of quiet; `page_fake` and `page_real` grow by 0.2 s each. First-half footage falls by 3.0 s. The rest of the freed time went to the staged close and to beat snapping, not to the second half; the full 4.0 s did not fit under 75 s |
| m1, v26 reads the form | Taken: "This page wants your work password. It's a fake." |
| m2, v24 "they" and tense | Closed by the M3 fold; the line uses "someone's" |
| m3, hotspot or network | Not taken. The screen under v25 is headed "Wi-Fi networks", and the episode also uses "hotspot" for your own phone's (`:278`). The chip `THE HOTEL WI-FI` and the repeated look-alike carry the link |
| m4, S2 counted as one cue | Fixed by splitting v20 into two clips. See timing finding 5 |
| m5, S6 reason not written | Taken; see "How the rules are read here" |
| m6, `DEFENDER` label | Taken: `SPOT THE FAKE`. Owner question 3 |
| m7, two citations | Taken: `:428` for the train; v21 now cites `:557`, `:116`, `:117` |
| m8, hook checks | Taken: the cold listen and the length limit are in the `t10` notes, with the fallback as owner question 2 |

Timing and rules review.

| Finding | Disposition |
|---|---|
| 1, M10, cuts off the beat grid | Fixed. Every cut is on a beat, the table gives beats and seconds, and every gate was re-run after the line changes. The reviewer's 74.33 s layout no longer applies; this one is 74.4 s |
| 2, M8, second defend chapter card | Fixed. `lesson` is a plain `ca` card with `seat: "defend"` and no reveal |
| 3, S5, unsupported chip card | Fixed. The chips are `ca.alsoInside` on the close card |
| 4a, M5, 38-character tagline | Fixed by c71b582a5: the tagline splits on " · " at every aspect (16, 19) |
| 4b, W3, plate after the voice | Fixed. The plate arrives at the stage split, 6.8 s before v30, with `ca.timing` set |
| 5, S2, one attacker-side line | Fixed by two imperative clips, v20a and v20b. v21 was not made a third imperative: on an episode with no attacker seat the sell review needs that line to say whose voice the first two were, and a third instruction to the viewer would deepen the misreading it flagged. Both reviews are met: two lines in the form S2 names, and the scammer named |
| 6, `t05` fallback cannot hold | Fixed: `freeze`, `freezeAt` 12.964, a 6.6 s source span, low audio gain |
| 7, fallback frame and "Nothing else." | Crop taken (zoom 3 on the card). The line stays: the episode says the same, "accept the terms and nothing more" (`:308`), and Connect is a button, not something the page asks for |
| 8, two-entry captions | Taken: two cues, the expected lint warning named |
| 9, hook measurement | Taken: hook is 5 beats, 3.275 s; the clause limit is 2.85 s |
| 10, words-a-second column | Taken: replaced by a minimum clip length checked on the voiced clips; v30 has a 3.10 s window |
| 11, breaks inside a phrase | Taken for v25 and v29; v26 is reworded |
| 12, v1 and the citation | Taken: clip re-probed at 5.112 s; `:428`. The stale ca16 `VO_MANIFEST.md` is outside this script |

## Not checked

- No frame was viewed for this round. The option-list selector in `t08`, which element holds the lead Wi-Fi card, whether a triage card can be left without a verdict, and the size of the hotel and sign-in cards are unverified.
- Whether the three-line v29 caption clears the tagline in stage 2 of the close, in any aspect.
- Whether three chips of 22, 25 and 17 characters sit in one row in 16:9 at a readable size; the component steps the size down until they fit.
- The `ca.timing` values were not run through the lint. No edit list exists for this round.
- Whether a plain `ca` card with `seat: "defend"` passes the lint beside the one chapter card; the component supports it and the R1 timing review proposed it.
- Every new VO time is the gate's worst case, not a measurement.
- Whether any panel in the new shots prints "exercise" or "Break Escape".
- `mission.json:3` and the `_defend` line numbers in the episode table.
