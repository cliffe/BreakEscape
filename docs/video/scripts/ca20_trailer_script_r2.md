# ca20 trailer script, round 2 (Working away from the office)

Status: script round 2, first draft, 27 Nov 2026. No review round has run on it yet (R1 sell and R1 timing are owed). Nothing is voiced, captured or rendered. It replaces the structure of `ca20_trailer_script.md` (round 1, 74.4 s scripted, 70.3 s rendered as `ca20_trailer_r1`), which stays as the record of the landed cut. Length 72.1 s. Rules: `docs/video/recipes/ca-trailer-rules.md` (27 Nov). Layout model: `ca16_trailer_script_r2.md`. Full episode only (`ca20_remote_and_mobile_working`); no trailer for the `_defend` variant.

Engine dependency: the forced caption and bullet breaks from 048d15134 (`caption_breaks` on cast-line shots, `\n` in chapter bullets and narrator captions, 28 a line in the lint). The edit lint and every render for this script run on a tree that has it.

**The thread, in one sentence (T3):** the café network with the stronger signal is not the café's, and its sign-in page takes your work password.

Why round 1 is replaced. The rules file lists what it breaks: the first half never shows Wi-Fi (T4), it has three picks and then three consequences (T5), its blue card reads "Sort the networks and pages" (T8), three captions run over 28 characters (M5), and its lines were gated on the old estimate with no reserves (M3, M4). It also has no "The only..." line and no "Also inside" row (S4, S5).

## What this round does

1. Opens on Zainab saying the topic: "a password typed into the wrong Wi-Fi page."
2. Tells the trick from the scammer's side, in two short imperatives, over the café Wi-Fi situation from the episode: "Name a hotspot after the café. Wait for a work password."
3. Shows one pick and where it led. The pick is the stronger network; the consequence is someone signed in as you from across town by mid-afternoon.
4. Puts the viewer in the other seat on the same trick: a hotel list with two networks under one name, a sign-in page that wants a work password, and the café's real page that wants a tick.
5. States one lesson, in the episode's own words: "No Wi-Fi page needs your work password."
6. Names three other things the episode covers as chips, with the fixed "The only..." line spoken over them, then the close.

ca20 has no attacker seat (S3). Nothing in the voice, on a tab or on a chip says the learner plays the attacker in this episode. The left tab reads `YOUR CHOICES`. The attacker's side is told as what the scammer does (v20, v21, v23, v24).

Dropped from round 1: the Brief panel, the red card "Make the everyday calls", the train, phone-call and laptop picks and their three consequences, the "Defend" launch panel, the inbox list, the silent room shot, Chidi's closing line, and the lines v1b, v1c, v2 to v11. None of their clips is reused; they stay cached.

How the rules are read here. S7: the trick, the tell and the lesson are shown and said. Off screen: scores, the "0 of 6 sorted" tally, verdict buttons, reason panels, the debrief. S2: no trade words in the trailer's own text (searched: audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment; none in VO, cards, chips, tabs or captions). The episode's brief and Zainab's first line say "exercise"; neither is in a used window. S6: no option list is held on screen; the topic shot shows the situation only and the pick shot shows the picked option alone. T5: one pick, followed at once by its consequence. T4: first-half trick is the look-alike café network and its password page; the defend half opens on the look-alike hotel network (`e20_wifi_eviltwin`) and then the password page (`e20_wifi_page_fake`). T7: no cast line at the end; the lesson, the "The only..." line and the CTA close it.

Music: unchanged from `tools/video/edits/ca20_trailer_r1.json`. PeaceFolk "Gently Decaying Again", track start 35.541 s, gain -5 dB, fade out 2.5 s; beat grid 91.62 bpm, period 0.6549 s, offset 0; duck -10 dB. `music.length` and the top-level `length` become 72.1. Round 1 kept cuts on the 0.1 s script grid and did not snap them to beats; this round does the same, as the ca16 model does. M10 asks for cuts on the beat grid, so the edit decides whether to snap, and any snap re-runs the gates below.

## Beat table

| # | Time (s) | Dur | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|
| 1 | 0.0–3.5 | 3.5 | hook | New take `t10_zainab_wifi`: Zainab in the chat view, the last clause of her third line. In = 0.1 s before the onset of "a password". The game's subtitle bar is masked as in round 1 (y 890 to 1080), with a burned two-line caption, `caption_breaks`, no speaker name. Chip `TARROWBY LOGISTICS` | none | Zainab: "...a password typed into the wrong Wi-Fi page." |
| 2 | 3.5–9.0 | 5.5 | open | `ca-open`: Working away from the office / Tarrowby Logistics | **v1** | none |
| 3 | 9.0–18.4 | 9.4 | topic | New take `t08_wifi_choice`: the choice card's situation text alone, option list hidden: "The café Wi-Fi list shows two networks that look like the venue's. The stronger one's page asks for your work email and password to get online. What do you do?" Chip `THE CAFÉ WI-FI`. Serves the thread: this is the trick, set | **v20**, then **v21** (from 15.8) | none |
| 4 | 18.4–22.9 | 4.5 | pick_wifi | `t08`: the picked option alone under the situation, "Join the stronger network and sign in with your work account", with its pick border and no marks. The other option is not shown. Same chip. Serves the thread: the mistake, made | **v22** | none |
| 5 | 22.9–28.6 | 5.7 | led_a | `t08`: the "where it led" page with the café Wi-Fi card alone, first sentence only, word for word: "The stronger network wasn't the café's; it was named to look like it." Chip `WHERE IT LED`. Serves the thread: whose network it was | **v23** | none |
| 6 | 28.6–34.3 | 5.7 | led_b | Same card, second sentence added: "Your work password went to whoever set it up, and by mid-afternoon someone had signed in as you from across town." Same chip. Serves the thread: what it cost | **v24** | none |
| 7 | 34.3–37.1 | 2.8 | blue_card | Chapter card, defend colour, title only: "Now it's your turn". Seats flip | **v6n** | none |
| 8 | 37.1–44.5 | 7.4 | list | New take `t09_wifi_defend`: the hotel Wi-Fi list item open (`e20_wifi_eviltwin`). "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE", the second with the note "Already selected for you". Verdict buttons, reason panel and tally out of frame or hidden. Chip `THE HOTEL WI-FI`. Serves the thread: the same look-alike, from the other seat | **v25** | none |
| 9 | 44.5–50.2 | 5.7 | page_fake | `t09`: the sign-in page item open (`e20_wifi_page_fake`). Heading "Free Wi-Fi sign-in", fields "Work email" and "Work password". Chip `A SIGN-IN PAGE`. Serves the thread: the page that takes the password | **v26** | none |
| 10 | 50.2–56.5 | 6.3 | page_real | `t09`: the café's own page open (`e20_wifi_page_genuine`). "Welcome to The Bean and Barrow. Tick to accept the terms and connect." and the tick box "I accept the terms". 16:9 fallback `t05_inbox_list` 10.84–15.26 (see Takes). Chip `THE CAFÉ'S OWN PAGE`. Serves the thread: what a real one looks like | **v27** | none |
| 11 | 56.5–61.5 | 5.0 | lesson | Chapter card, defend colour: "No Wi-Fi page needs" then a second line "your work password" | **v28**, the lesson | none |
| 12 | 61.5–68.5 | 7.0 | also | Card: "Also inside:" and three chips that build one at a time (see Cards) | **v29**, the fixed "The only..." line | none |
| 13 | 68.5–72.1 | 3.6 | close | `ca-close`: Working away from the office / tagline on two lines / plate "Learn on Hacktivity.co.uk" | **v30** | none |

Total 72.1 s: 3.5 + 5.5 + 9.4 + 4.5 + 5.7 + 5.7 + 2.8 + 7.4 + 5.7 + 6.3 + 5.0 + 7.0 + 3.6 (summed by script). Hook 3.5 s (limit 5.0). First half 25.3 s of footage (shots 3 to 6), defend half 19.4 s of footage (shots 8 to 10). No shot over 4 s is without a narrator or cast line (S1).

Change from the handover design, which had the hook at 3.2 s and a total of 71.8 s: the hook is 3.5 s here and every later cut is 0.3 s later. Reason: the clause has to end 0.3 s before the cut. On `t01_zainab_hook` the first eight words of the same line run 3.3 s with their comma, and the whole clip is about 8.9 s by its byte size (73,197 bytes at the 8.2 kB/s the two measured lines give), which puts the last clause at roughly 2.6 to 2.9 s. In a 3.2 s shot that leaves 0.2 to 0.5 s; in 3.5 s it leaves 0.5 to 0.8 s. The clause is not in any existing take, so this is an estimate until `t10` is recorded. No VO gate changed: every line keeps its offset from its cut.

Why this order works for a viewer who has never seen the game: Zainab names the mistake, the narrator says how the scammer sets it up, one card shows the choice and the next shows the cost, then the same trick comes back from the other side with the one thing to remember.

## VO table

Voice: Sulafat, in the ca15 style, as round 1. Gate (M3): rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s for each internal stop. The longer read governs. Each line must end at least 0.3 s before its cut or the next line. Estimated clip = words / 2.33 + 0.15 s, used only for the words-a-second column (cap 3.0). "Hacktivity.co.uk" counts as one word. All figures below are from a script, not by hand.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Start (s) | End (s) | Cut or next (s) | Slack (s) | Words/s | Max clip for 0.3 s (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.75 | 3.55 | 8.66 (5.112 measured) | 9.0 | 0.34 | 1.8 | 5.15 | voiced; use `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` (see note) |
| v20 | Name a hotspot after the café. Wait for a work password. | 11 | 1 | 6.27 | 5.75 | 9.2 | 15.47 | v21 at 15.8 | 0.33 | 2.3 | 6.30 | **to voice**; reserve below |
| v21 | That's the whole trick. | 4 | 0 | 2.28 | 1.98 | 15.8 | 18.08 | 18.4 | 0.32 | 2.1 | 2.30 | **to voice**; reserve below |
| v22 | The stronger signal wins. You sign in. | 7 | 1 | 3.99 | 3.76 | 18.6 | 22.59 | 22.9 | 0.31 | 2.2 | 4.00 | **to voice**; reserve below |
| v23 | Someone had named a hotspot to match the café's. | 9 | 0 | 5.13 | 4.46 | 23.1 | 28.23 | 28.6 | 0.37 | 2.2 | 5.20 | **to voice**; reserve below |
| v24 | By mid-afternoon, they're signed in as you, across town. | 9 | 2 | 5.13 | 5.05 | 28.8 | 33.93 | 34.3 | 0.37 | 2.2 | 5.20 | **to voice**; reserve below |
| v6n | Next, it's your turn. | 4 | 1 | 2.28 | 2.28 | 34.5 | 36.78 | 37.1 | 0.32 | 2.1 | 2.30 | **to voice**; reserve below |
| v25 | Two networks carry the hotel's name. One is already selected for you. | 12 | 1 | 6.84 | 6.24 | 37.3 | 44.14 | 44.5 | 0.36 | 2.3 | 6.90 | **to voice**; reserve below |
| v26 | Then a page wants your work email and password. | 9 | 0 | 5.13 | 4.46 | 44.7 | 49.83 | 50.2 | 0.37 | 2.2 | 5.20 | **to voice**; reserve below |
| v27 | The café's real page asks for a tick. Nothing else. | 10 | 1 | 5.70 | 5.25 | 50.4 | 56.10 | 56.5 | 0.40 | 2.3 | 5.80 | **to voice**; reserve below |
| v28 | No Wi-Fi page needs your work password. | 7 | 0 | 3.99 | 3.46 | 56.7 | 60.69 | 61.5 | 0.81 | 2.2 | 4.50 | **to voice** (the lesson) |
| v29 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 61.7 | 67.97 | 68.5 | 0.53 | 2.3 | 6.50 | **to voice**; same text as ca13, one clip can serve both |
| v30 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 68.7 | 70.41 | 72.1 | 1.69 | 2.1 | 3.10 | **to voice**; same text as ca13, one clip can serve both |

Thirteen narrator lines: one reused clip (v1) and twelve to voice (v20 to v30 and v6n). No negative slack; the smallest is 0.31 s (v22).

**v1, measured.** `ffprobe` on the trim folders, 27 Nov:

- `~/video-takes-local/ca20/vo/Sulafat_v2/trim/v1.mp3` is 4.704 s, and its source text (`ca20/vo/Sulafat/v1.json`) is the older wording, "Hacktivity Cyber Aware: Cyber Security training you play." ca13's v1 is the same file (same checksum).
- `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` is 5.112 s and carries the W4 wording, "Hacktivity Cyber Aware: Security awareness training you can play." ca15's v1 is the same file.

W4 fixes the wording, so this script uses the 5.112 s clip and gates on it: start 3.55, end 8.66, slack 0.34 s. The ca20 folder's own v1 must not be used; copy the ca16 clip in before the edit. If the owner prefers the older line, the 4.704 s clip ends at 8.25 with 0.75 s of slack.

v6n is a new id and new wording because round 1's v6, "Now it's your turn.", measured 1.128 s for four words, 3.5 words a second, over the 3.0 cap. The cache is keyed on text, so the same words would return the same clip. The card still reads "Now it's your turn"; see the caption list.

Reserves (M4). The gate above already assumes the slowest cached pace (0.57 s a word); cached plain clips run 0.31 to 0.43 s a word, so most lines will land well inside. A voiced clip over its "max clip" is swapped for its reserve, never trimmed, sped up or given time from a neighbour. Every line with under 0.45 s of slack has one:

| id | Reserve wording | Words | Governing read (s) | Slack with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|
| v20 | Name a hotspot after the café. Wait for a password. | 10 | 5.70 | 0.90 to v21 | "Name a hotspot\nafter the café." (14, 15) then "Wait for a password." (20) |
| v21 | That's the trick. | 3 | 1.71 | 0.89 | "That's the trick." (17) |
| v22 | You pick the stronger one. | 5 | 2.85 | 1.45 | "You pick the stronger one." (26) |
| v23 | Someone named a hotspot to match the café's. | 8 | 4.56 | 0.94 | "Someone named a hotspot\nto match the café's." (23, 20) |
| v24 | By mid-afternoon, they're signed in as you. | 7 | 3.99 | 1.51 | "By mid-afternoon,\nthey're signed in as you." (17, 25) |
| v6n | Your turn. | 2 | 1.14 | 1.46 | suppressed on the card |
| v25 | Two networks have the hotel's name. One is already selected. | 10 | 5.70 | 1.50 | "Two networks have\nthe hotel's name." (17, 17) then "One is already selected." (24) |
| v26 | Then a page wants your work password. | 7 | 3.99 | 1.51 | "Then a page wants\nyour work password." (17, 19) |
| v27 | The real page wants a tick. | 6 | 3.42 | 2.68 | "The real page\nwants a tick." (13, 13) |

The v20 reserve drops "work"; the card on screen still says "work email and password" and v26 and v28 say it later. The v24 reserve drops "across town", which stays readable on the card.

No narrator line sits over a cast line (M9): the hook has no narrator and v1 starts 0.05 s after its cut. No verdict buttons are on screen under any line. No dashes in any VO text.

Sources in the episode for each line. Line numbers are from `scenarios/ca20_remote_and_mobile_working/scenario.json.erb` (the full episode, which the takes record), read on 27 Nov at 8d3acabe9; the `_defend` twin has the same triage items 15 lines later.

- Hook: `ink/zainab_hussain.ink:62`, "A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the wrong Wi-Fi page."
- v20: the tell on the look-alike network, "Anyone can name a hotspot to look like the venue's, and a stronger signal says nothing about who runs it." (`:235`), and the consequence line "it was named to look like it. Your work password went to whoever set it up" (`:556`).
- v21: the episode's own summing-up, "None of it takes anything clever" (`:576`).
- v22: the situation "The stronger one's page asks for your work email and password" (`:479`) and the option "Join the stronger network and sign in with your work account" (`:483`).
- v23 and v24: the two sentences of `:556`, "The stronger network wasn't the café's; it was named to look like it. Your work password went to whoever set it up, and by mid-afternoon someone had signed in as you from across town."
- v6n and the blue card: "Now it's your turn" (`:576`).
- v25: the hotel item `e20_wifi_eviltwin` (`:198`), two networks named Haverbridge Lodge, one with the note "Already selected for you" (`:219`).
- v26: `e20_wifi_page_fake` (`:242`), heading "Free Wi-Fi sign-in", fields "Work email" and "Work password" (`:257`).
- v27: `e20_wifi_page_genuine` (`:282`), "Welcome to The Bean and Barrow. Tick to accept the terms and connect." (`:286`). The line is about this café's page. The episode says elsewhere that a venue's page may ask for an email or a room number (`:535`), so v27 does not say "every real page".
- v28: "No Wi-Fi page needs your work password." word for word (`:278`).
- v29: the batch's fixed line (rules S4). It is a claim about the course. See owner question 1.

Burned captions (each line at most 28 characters in every aspect, counted by script):

- hook: `"caption_breaks": true`, no `speaker`. "A password typed into\nthe wrong Wi-Fi page." (21, 21). The spoken clause starts mid-sentence with "a"; the caption capitalises it and drops the leading ellipsis
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13), as the ca16 model
- v20: two timed entries, "Name a hotspot\nafter the café." (14, 15), then "Wait for a work password." (25)
- v21: "That's the whole trick." (23)
- v22: "The stronger signal wins.\nYou sign in." (25, 12)
- v23: "Someone had named a hotspot\nto match the café's." (27, 20)
- v24: "By mid-afternoon,\nthey're signed in as you,\nacross town." (17, 25, 12)
- v6n: suppressed on the card, which reads "Now it's your turn"; keep the `.srt` cue with the spoken words, "Next, it's your turn." (21)
- v25: two timed entries, "Two networks carry\nthe hotel's name." (18, 17), then "One is already selected\nfor you." (23, 8)
- v26: "Then a page wants your\nwork email and password." (22, 24)
- v27: two timed entries, "The café's real page\nasks for a tick." (20, 16), then "Nothing else." (13)
- v28: "No Wi-Fi page needs\nyour work password." (19, 19). Suppressed on the card, which shows the same words; keep the `.srt` cue
- v29: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v30: "Learn on Hacktivity.co.uk." (26)

The split point of each two-entry caption is set on the voiced clip, at the stop between its two sentences.

## Cards

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Working away from the office (28) / Tarrowby Logistics (18), stripe `#6b4c9a` |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title only: "Now it's your turn" (18) |
| lesson | `ca` chapter, `"chapter": "defend"`, `"reveal": { "at": [1.6] }` | Title "No Wi-Fi page needs" (19). Body 1, on at 58.1 s as the voice reaches it: "your work password" (18). It has 3.4 s on screen |
| also | text card, see below, `"reveal": { "at": [1.0, 2.2, 3.4] }` | Title "Also inside:" (12). Chips "Screens read on trains" (22), "Calls overheard in queues" (25), "Lost work devices" (17). The last chip has 3.6 s on screen |
| close | `ca-close` | Working away from the office / "Make the choices" (16) / "See where they lead" (19) / plate "Learn on Hacktivity.co.uk" (25) |

The lesson is one sentence broken over the title and the body line, so the card says exactly what the voice says and nothing else. It is the topic's defence, which S1 and M8 allow a chapter card to carry with the narrator speaking across it.

"Also inside" (S5). The row is a text layer in the edit list: it is not in a take and the voice does not mention it, so the topics can change without a re-voice. v29 is spoken over it and makes no reference to the chips. In 9:16 the chips stack one to a line. Each chip names something in the scenario files:

| Chip | In the episode |
|---|---|
| Screens read on trains | the train choice, "On the 07:42, you open the client list to check it before the meeting" (`:431`, option at `:438`), and where it led, "The student in the row behind read three clients' names off your screen" (`:560`) |
| Calls overheard in queues | the café queue choice, "a client rings and asks you to read out the building's alarm code" (`:445`), and where it led, "Everyone in the queue heard the alarm code" (`:564`) |
| Lost work devices | the missing tablet choice (`:496`) and two scored items, `e20_lost_device_genuine` (`:314`) and `e20_lost_device_fake` (`:342`) |

"Hotspot or VPN", a candidate in the rules file, is left out because it is the featured lesson.

The card style for `also` is not settled. The rules put the row "on or just before the close card". It is its own 7.0 s card here so that v29 has room and the close stays short. Whether `ca-close` can hold a chip row, and whether a `ca` chapter card with a title and three body lines passes the lint for this use, have not been checked; the edit picks the component. The wording and the 28-character limit do not depend on it.

Seat labels for this edit: left `YOUR CHOICES` (12), set in the edit's `seat_labels.attack` (round 1 had `YOUR CALLS`); right `DEFENDER` (8). The close card's tagline uses the same word.

Chips (corner labels, none is an in-game term): hook `TARROWBY LOGISTICS` (18); topic and pick_wifi `THE CAFÉ WI-FI` (14); led_a and led_b `WHERE IT LED` (12); list `THE HOTEL WI-FI` (15); page_fake `A SIGN-IN PAGE` (14); page_real `THE CAFÉ'S OWN PAGE` (19). Round 1's chips `YOUR CALLS`, `YOUR TURN` and `ON THE ROAD` are not used.

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins. Centres are whole source pixels on the 1920x1080 take. 9:16 and 1:1 render from the narrow takes where one exists. Every value on a new take is a starting point to confirm from that take's marks.

| Shot | 16:9 | 9:16 | 1:1 | Source of the values |
|---|---|---|---|---|
| hook | cx 0.5, cy 0.5, zoom 1 | cx 0.695833, cy 0.444444, zoom 1.125 | cx 0.680208, cy 0.5, zoom 1 | Round 1's hook framing on `t01` (same room, same chat view). Chat view at the lowest scale (M2) |
| topic, pick_wifi | cx 0.5, cy 0.5, zoom 2 | cx 0.5, cy 0.5, zoom 1.125 on the narrow take | cx 0.5, cy 0.5, zoom 2 on the narrow take if the `panel-box` mark is 540 px tall or less, otherwise zoom 1 | Round 1's pick shots used 2 / 0.5625 / 1 on the wide take, where the panel is 714 px wide and about 572 px tall with both options. With the option list hidden the panel is shorter; the mark decides. One zoom for both shots in each aspect |
| led_a, led_b | cx 0.5, zoom 2; centre y from the take's `layout-card-y` mark, whole pixel | cx 0.5, zoom 1.125 on the narrow take, centre y from the mark | cx 0.5, zoom 2 on the narrow take, centre y from the mark | A single card is far smaller than round 1's three-card page (zoom 1). The centre is fixed on the two-sentence layout and used for both shots, so the card does not jump when the second sentence appears |
| list | cx 0.5, zoom 2, centre y from the open card's `card-box` mark | narrow take, zoom 1.125, centre from the mark | narrow take, zoom 2, centre from the mark | The network list sits in the opened item's card. Round 1's opened card was at x 836 to 1358, y 120 to 397 on the wide take; the hotel card's size is not known. If the card is taller than 540 px at zoom 2, use zoom 1 in 16:9 and 1:1 for all three defend shots |
| page_fake | as list, from its own `card-box` mark | as list | as list | Same panel, different item |
| page_real | as list; fallback `t05` cx 0.5, cy 0.268519, zoom 2 | narrow take as list; fallback `t05` cx 0.570833, cy 0.462963, zoom 1.125 | narrow take as list; fallback `t05` cx 0.570833, cy 0.342593, zoom 2 | The fallback values are round 1's `card` shot on `t05_inbox_list`, used in all three aspects there because the narrow take's card pane was broken |

## Takes

Marks in the existing takes lag the screen. For every window, `frame:` marks and frame grabs are the source of truth. Selectors named below come from the round 1 take scripts (`tools/video/takes/ca20/`) where one exists; the rest are unverified and say so.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t05_inbox_list` | page_real, fallback only | 10.84–15.26, 4.42 s | Round 1's edit note: the opened café page card (padlock, address, certificate, "I accept the terms", Connect), static to 15.26, verdict buttons hidden in the take. The shot is 6.3 s, so the fallback holds the last frame for 1.9 s; the card is static, so the hold cannot be seen. v27 stays as written. If the frozen tail shows in review, swap to the v27 reserve and cut the shot's tail to the footage, in a new revision |

Not reused: `t01_zainab_hook` (the take stops at about 25.0 s, before the Wi-Fi clause), `t03_choices_reveal` and `t03n` (they click through the Wi-Fi choice with no hold: shown 20.39, picked 20.41), `t02`, `t02n`, `t05n`, `t07_chidi_end`, and `t06_room` (a walk to the drinks machine, at risk from the needs-stand fix).

Cached VO reused: v1 only, from the ca16 folder as above.

### New takes (required)

**`t10_zainab_wifi`.** As `t01_zainab_hook.mjs`: fresh game, talk to Zainab, let lines 1 and 2 play. The change is the end: hold the chat open until line 3's audio has finished, plus 0.5 s. `t01` set `h_out` at line start plus 3.89 s and the chat closed at 25.04 s.

- Marks: as `t01`, plus `l3_audio_end` and, from `silencedetect` at -40 dB after capture, `clause_start` (the onset of "a password", after the pause that follows "minute,") and `clause_end`.
- Window: `clause_start` minus 0.1 s, for 3.5 s. Needs `clause_end` minus `clause_start` to be 3.1 s or less. If it is longer, the hook goes back to the owner; it is not sped up.
- The window must open after "minute," has finished, so no part of the earlier clause is heard.
- The subtitle bar shows the whole line (`bar-box` y 950, name box y 920 in `t01`); mask y 890 to 1080 as round 1 did, and burn the caption (M11).
- Zainab's line 1 says "Welcome to the Tarrowby exercise"; it is never in the window.

**`t08_wifi_choice` and `t08n_wifi_choice`** (narrow, bezel at 520 px as `t03n`). Copy `t03_choices_reveal.mjs`.

- Entry: fresh game, open the kiosk, start the choices. Click through beats 1 to 3 (train, queue, laptop) without a hold, picking either option; a click during the typewriter may not register, so wait for each card's text to finish. None of the three is used.
- Beat 4, `cafe_wifi`: before the card shows, hide the option list with one injected stylesheet (`page.addStyleTag`, `!important`), not per-element styles. Mark `c4_text_done` at the first frame with the full situation text. Hold 10.5 s (shot 9.4 s). The option-list selector is unverified.
- Then show only the unsafe option: un-hide the list with the safe option's row hidden (`venue_or_hotspot`, "Ask the staff which network is theirs, or use your phone's hotspot"), pick "Join the stronger network and sign in with your work account" 0.4 s later, hold 5.0 s picked (shot 4.5 s, cut in after the pick has landed so the option appears already chosen, or with the pick 0.4 s in if the appearance is clean). No tick, cross, tag or colour beyond the pick border, no pointer resting on the row. Then `Next`.
- Beat 5 (tablet): pick either, no hold. Then the "where it led" page.
- On that page show the café Wi-Fi card alone. In `t03` it was hidden with `li.aw-montage-beat[data-beat="cafe_wifi"]`, `li.aw-montage-beat[data-beat="lost_tablet"]` and `.aw-montage-headline` set to `display: none`; here the reverse: hide every other `li.aw-montage-beat`, keep the Wi-Fi one. Which of the two elements carries the Wi-Fi text when it is the page's lead card is unverified; log both boxes. "Your call" tags hidden and borders neutral, as `t03`.
- Trim the card's text in the DOM to its first sentence, word for word, ending "to look like it." Hold 6.5 s (shot 5.7 s). Then restore the full text and hold 6.5 s (shot 5.7 s). Take the layout mark on the two-sentence state.
- Never on screen in a used window: the other four cards, any safe-pick line, the page's heading if it names the kiosk or says "exercise", `Continue` pressed, the Defend launch panel.
- Marks: `c4_text_done`, `options-hidden` (proof: the list's box is `[0,0,0,0]`), `c4_option_shown`, `c4_pick`, `frame:c4-picked`, `panel-box`, `c4_next`, `reveal`, `solo:cafe_wifi` with a visible count of 1, `layout-card-y`, `frame:led-a`, `text-restored`, `frame:led-b`, `trim-log`, `end`.

**`t09_wifi_defend` and `t09n_wifi_defend`** (narrow). Entry and hides as `t05_inbox_list.mjs`: its stylesheet removes `.aw-team-tally`, `.tri-progress`, `.tri-brief-text`, `.tri-flags`, `.tri-false-flags` and `.tri-live`, and sets `span.tri-verdict-hint` and `.tri-actions` to `visibility: hidden`; verb buttons are also hidden by text.

- Open three items one after another without giving a verdict: `e20_wifi_eviltwin` ("At Haverbridge Lodge: the Wi-Fi list"), hold 8.5 s (shot 7.4 s); `e20_wifi_page_fake` ("From the Wi-Fi: 'Sign in to get online'"), hold 6.5 s (shot 5.7 s); `e20_wifi_page_genuine` ("From the café Wi-Fi: accept and connect"), hold 7.0 s (shot 6.3 s).
- If a card cannot be left without a verdict, record three separate runs, one item each.
- In frame: the opened card only. Out of frame or hidden: the row list if it shows a sorted state, verdict buttons, the reason panel, the tally, any tell or highlight on the card. On the hotel card both network rows and the "Already selected for you" note must be readable; the tell text (`:235`) must not be showing.
- The narrow take's card pane was broken in round 1 (`t05n`). If it still is, 9:16 and 1:1 crop the wide take as round 1 did.
- Marks per item: `row_click`, `card-open`, `card-box`, `card-lines` (visible text, to prove no tell, verdict or tally), `frame:card-<id>`, `card-end`; then `hidden-proof`, `end`.

Frame-check all three new takes for the word "exercise" and for "Break Escape" in any panel before use (S2, W2). Not checked for this script.

## Notes for the edit

- `topic` is one static card for 9.4 s under two lines of voice. Its 30 words are the trick in the game's own words; do not shorten it, and do not add movement.
- `pick_wifi` shows one option, picked. It is an action, not a list to weigh (S6). Do not bring the second option back.
- `led_a` and `led_b` are one card across a cut; the second sentence arriving is the only change. Use the same centre for both.
- v23 and v24 say the card's two sentences from the scammer's side, in fewer words. They are not a reading of the card.
- The first half says "café" and the hotel only appears in `list`. That is on purpose: the same trick somewhere else. v27 then returns to the café for the real page.
- Copy the ca16 `v1.mp3` (5.112 s) into the ca20 VO folder before the edit. The ca20 folder's own v1 has different words.
- `.srt`: one cue for every voiced line and one for the hook.
- Never on screen or spoken: scores, the "0 of 6 sorted" tally, verdict buttons, reason panels and tells, the debrief, the Brief paragraph, "exercise" in any panel, the second option on the Wi-Fi card, the other four choices and their outcomes.
- After voicing, re-run every gate on the trimmed clips against the "max clip" column. A clip over its maximum is swapped for its reserve. v28, v29 and v30 have no reserve and 0.5 s or more of slack; if one runs over, it comes back to the owner.
- v29 and v30 are the same text as ca13's. Voice each once and copy.

## Owner questions

1. **"Where you play the attacker first", on an episode with no attacker seat.** v29 is the batch's fixed line, "The only security awareness training where you play the attacker first." It is true of the course and S4 allows it on every episode. In ca20 the learner never plays the attacker, and a viewer who hears the line over this trailer may expect to. Options: keep it as written (default, the rule as it stands); or let the three no-seat episodes (ca11, ca17, ca20) carry a course-level variant that does not promise it of the episode. No variant is written here.
2. **Does v20 read as an instruction to the viewer?** "Name a hotspot after the café. Wait for a work password." is the scammer's method in the imperative, which is how S2 wants the first half told, and v21 ("That's the whole trick.") frames it as a description. It is how the trick works at pattern level, with nothing a viewer could lift. Is the imperative right for an episode where the learner does not do it, or should it be "Someone names a hotspot after the café, and waits for a work password."?
3. **The lesson: narrator or cast.** v28 is the narrator saying the episode's own sentence, "No Wi-Fi page needs your work password." Two cast lines say nearly the same: Chidi's "A café wifi page wanting your work password is the trap, dressed up on a near-enough web address. Accept the terms, nowt else." (`scenarios/_office_kit/ink/chidi_okeke_ambient.ink:152`, his reaction line after a miss) and Zainab's "A Wi-Fi page asking for your work password is always a fake." (`ink/zainab_hussain.ink:57`). Neither is known to be cached, both need a take, and Chidi's is long for a 5 s shot. Default: the narrator and the card.
4. **Hook length and wording.** The hook is the tail of a sentence, "...a password typed into the wrong Wi-Fi page.", 3.5 s, and depends on a new take. It is a fragment; the caption reads "A password typed into the wrong Wi-Fi page." Keep, or use the whole line (about 9 s, over the 5 s limit) or a different line?
5. **Which opening clip.** The ca20 and ca13 folders hold v1 with the older words ("Cyber Security training you play.", 4.704 s); ca15 and ca16 hold the W4 wording (5.112 s). This script uses the W4 clip. Confirm.
6. **"Also inside" as its own card.** Three chips on a 7.0 s card with the "The only..." line spoken over it, then a 3.6 s close. The alternative is the chip row on the close card and v29 over the lesson's tail, which the gates do not allow at this length. Is a separate card right, and are these the three topics to name?
7. **Café, then hotel.** The first half is a café; the defend half's look-alike list is a hotel's, because that is the item the episode has. v25 says "the hotel's name" so the picture and voice agree. Acceptable, or should the defend half open on the café list item (`e20_wifi_venue`), which has no look-alike in it?

## Episode text changes requested

No scenario or ink file is edited by this script. Paths are under `scenarios/ca20_remote_and_mobile_working/`, line numbers as at 8d3acabe9. All rows are open and none blocks the trailer.

| # | File:line | Text now | Requested | Status |
|---|---|---|---|---|
| 1 | `scenario.json.erb:5` (`scenario_brief`), `:520` (`brief`) | "You're on an authorised exercise at Tarrowby Logistics..." | Wording without "authorised exercise", for a general audience (rules S2, open question 2 in the rules file) | Open. Not in any used window |
| 2 | `scenario.json.erb:409` (`scopeNote`) | "Authorised exercise at Tarrowby Logistics... In scope: ..." | As row 1 | Open |
| 3 | `scenario.json.erb:816`, `:820` (kiosk text) | "...training kiosk for the Tarrowby remote-working exercise..." | As row 1 | Open |
| 4 | `ink/zainab_hussain.ink:60` | "Welcome to the Tarrowby exercise." | As row 1 | Open. Line 1 of the hook take, never in the window |
| 5 | `mission.json:3` | listed in the handover as carrying the same wording | As row 1 | Open; not re-read for this script |
| 6 | `_defend` twin: `scenario.json.erb:5`, `:424`, `:439` | the same phrases | Change with rows 1 and 2 | Open |

## Not checked

- No frame was viewed and no component or minigame code was read for this draft. The option-list selector in `t08`, which element holds the lead Wi-Fi card on the "where it led" page, whether a triage card can be left without a verdict, and the size of the hotel and sign-in cards are all unverified.
- The hook clause's length is an estimate from `t01`'s marks and the clip's byte size. `t10` settles it.
- Every new VO time is the gate's worst case, not a measurement.
- The `also` card's component, and whether the lint accepts a title with three body lines there.
- `YOUR CHOICES` as the left seat label has been used in the ca16 script but not run through `lint-edit.mjs` for ca20; no edit list exists for this round.
- Whether any panel in the new shots prints "exercise".
- Cuts are on the 0.1 s grid, not the 0.6549 s beat grid.
- `mission.json:3` and the `_defend` line numbers in the table above, beyond a search for "exercise".
