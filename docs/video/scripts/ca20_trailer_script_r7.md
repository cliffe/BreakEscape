# ca20 trailer script, round 7, FINAL (Working away from the office)

Status: FINAL. Script round 7, 27 Nov 2026, built from r6 with the R5 review applied and CA0's rulings on its nine minors. No further script rounds; remaining work is code, takes, voicing and stills. Three of the thirteen narrator lines are voiced (v1 and the two batch clips); ten are to voice. Nothing is captured or rendered. Length 73.0 s. Rules: `docs/video/recipes/ca-trailer-rules.md` (27 Nov, M1 to M18). Full episode only (`ca20_remote_and_mobile_working`); no trailer for the `_defend` variant.

Engine dependencies. On this branch: forced caption and bullet breaks (048d15134); the close card's `ca.alsoInside` chips, `ca.only` and the `ca.stages` two-stage close (6725cb75a); narrator captions over the close (c71b582a5). Not built yet: the close card option `ca.only_pos: "top"` (layout C, see "Close card"), which CA0 codes next. **Gate: no ca20 render goes to the owner until layout C is coded and its six stills (three aspects, two stages) pass the test in "Close card" and CA0 has judged stage 2 (see below).** Option A (today's code) is not a fallback; if layout C fails, CA0 decides. Until the code lands the lint does not know `ca.only_pos`, so edit lists and probes for the rest of the film omit it; a render made without it is for timing checks only and is not shown to the owner.

**The thread, in one sentence (T3):** the café network with the stronger signal is not the café's, and its sign-in page takes your work password.

**The episode's own image (T9):** the hotel Wi-Fi list, with two networks under one name and the look-alike already selected for you.

## What this script does

1. Opens on Zainab saying the topic: "a password typed into the wrong Wi-Fi page."
2. Names whose trick it is, then tells it from the scammer's side in two imperative lines: "Here's the scammer's trick." "Name a network after the café." "Wait for a work password."
3. Shows one pick, made on screen, and where it led, in one shot each.
4. Puts the viewer in front of the same trick somewhere else: a hotel list with two networks under one name, the sign-in page it opens, which wants a work password, and the café's real page, which wants a tick.
5. States one lesson, in the episode's own words: "No Wi-Fi page needs your work password."
6. Closes in two stages. Stage 1, top to bottom: the Hacktivity Cyber Aware mark, the "The only..." line printed on the card and spoken, the episode name, "Also inside:" and three chips. Stage 2: the mark, the name and the plate "Learn on Hacktivity.co.uk", spoken.

ca20 has no attacker seat (`scenario.json.erb:8`, `"disableAttacks": true`). Nothing in the voice, on a tab or on a chip says the learner plays the attacker in this episode. The scammer is named first (v21), before the two lines told in the scammer's voice, and from v22 to the end "you" is the member of staff. The topic shot carries no seat tab; `YOUR CHOICES` appears on the consequence shot (`led`) only; the pick shot has the chip `PICK THE NETWORK` and no tab; the right-hand tab reads `SPOT THE FAKE`.

The "The only..." line is a claim about the course. On the close it is drawn directly under the course's mark and above the episode name (layout C), so it reads as the mark's line; "Also inside:" then follows the episode name, and the chips are topics this episode does contain. This placement is CA0's call, and the same layout is used on the ca11 and ca17 trailers, the other two episodes with no attacker seat. Layout C is a gate (see "Close card"): option A, the old order (mark, name, line, "Also inside:"), reads the claim as this episode's own and is not used unless CA0 decides so.

How the rules are read here.

- S2: two narrator lines in the imperative from the scammer's side, v20a and v20b, each its own clip and cue. The trade-word search (audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment) finds nothing in VO, cards, chips, tabs or captions. The episode's brief and Zainab's first line say "exercise"; neither is in a used window.
- S3: the one "attacker" claim is the batch's fixed line, a claim about the course. It is placed with the course's mark, above the episode name (paragraph above), and only if layout C passes its stills; no voice, tab or chip says this episode has an attacker seat.
- S4: one line starting "The only", late, over the close, printed on the close card as `ca.only`, voiced once for the batch (`only.mp3`).
- S5: three chips on the close card, each sourced, none is the lesson, and no line in `vo[]` refers to them.
- S6: no option list is held on screen. The topic shot shows the situation only; the pick shot shows the one option, unpicked for 2.6 s and then picked. A sensible person picks it because the look-alike has the café's name and the stronger signal, and a sign-in page is normal on public Wi-Fi (`:479`; "catches careful people on the road", `:527`). v22 says so: "The stronger signal wins."
- S7: the trick, the tell and the lesson are shown and said. Off screen: scores, the "0 of 6 sorted" tally, the choice counter, verdict buttons, reason panels, the debrief.
- T4: first-half trick is the look-alike café network and its password page; the defend half opens on the look-alike hotel network (`e20_wifi_eviltwin`), then the password page (`e20_wifi_page_fake`). The blue card says so: "Same trick, new place".
- T5: one pick, followed at once by its consequence.
- T7: no cast line at the end.

Music: as `tools/video/edits/ca20_trailer_r1.json`. PeaceFolk "Gently Decaying Again", track start 35.541 s, gain -5 dB, fade out 2.5 s; beat grid 91.62 bpm, period 0.6549 s, offset 0; duck -10 dB. `music.length` and the top-level `length` are 73.0. Every cut is on a beat. Shots 1 to 10 have `snap: true`. The close has no `snap`: no cut follows it and its end (beat 111.47) is not on the grid. The close's stage split is on beat 104.

## Beat table

Times are beat x 0.6549 s rounded to 1 ms; durations are beat counts x 0.6549 s rounded separately, so a row's end minus its start can differ from "Dur" by 1 ms (rows 7 and 8). The durations sum to 73.000.

| # | Beats | Time (s) | Dur | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0–5 | 0.000–3.275 | 3.275 | hook | New take `t10_zainab_wifi`: Zainab in the chat view, the last clause of her third line. In = 0.1 s before the onset of "a password". The game's subtitle bar is masked (y 890 to 1080), with a burned two-line caption, `caption_breaks`, no speaker name. Chip `TARROWBY LOGISTICS`, no seat tab | none | Zainab: "...a password typed into the wrong Wi-Fi page." |
| 2 | 5–14 | 3.275–9.169 | 5.894 | open | `ca-open`: Working away from the office / Tarrowby Logistics. `voPos` top in 1:1 | **v1** | none |
| 3 | 14–29 | 9.169–18.992 | 9.823 | topic | New take `t08_wifi_choice` (16:9) and `t08n_wifi_choice` (9:16, 1:1): the choice card's situation text alone, option list, counter, duplicate label and button hidden: "The café Wi-Fi list shows two networks that look like the venue's. The stronger one's page asks for your work email and password to get online. What do you do?" Chip `THE CAFÉ WI-FI`, no seat tab. Serves the thread: the trick, set | **v21**, **v20a**, **v20b** | none |
| 4 | 29–36 | 18.992–23.576 | 4.584 | pick_wifi | `t08`/`t08n`: the one option under the situation, "Join the stronger network and sign in with your work account". Unpicked from the cut; the pick lands on beat 33 (21.612 s), under "You sign in."; pick border, no marks. Chip `PICK THE NETWORK`, `"seat": "full"`, no tab. Serves the thread: the mistake, made | **v22** | none |
| 5 | 36–48 | 23.576–31.435 | 7.859 | led | `t08`/`t08n`: the "where it led" page with the café Wi-Fi card alone, both sentences from the cut: "The stronger network wasn't the café's; it was named to look like it. Your work password went to whoever set it up, and by mid-afternoon someone had signed in as you from across town." Chip `WHERE IT LED`, tab `YOUR CHOICES`. Serves the thread: whose network it was and what it cost | **v23** (two captions) | none |
| 6 | 48–53 | 31.435–34.710 | 3.275 | blue_card | Chapter card, defend colour, tab `SPOT THE FAKE`, title only: "Same trick, new place" | **v6n** | none |
| 7 | 53–66 | 34.710–43.223 | 8.514 | list | New take `t09_wifi_defend`: the hotel Wi-Fi list item open (`e20_wifi_eviltwin`). "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE", the second with the note "Already selected for you". Verdict buttons, reason panel and tally out of frame or hidden. Chip `THE HOTEL WI-FI`. The voice is done by 41.75 at the latest, leaving about 1.47 s of quiet (43.223 - 41.75) to read the two names. Serves the thread: the same look-alike, somewhere else | **v25** (two captions) | none |
| 8 | 66–75 | 43.223–49.118 | 5.894 | page_fake | `t09`: the sign-in page item open (`e20_wifi_page_fake`), address bar out of the window. Heading "Free Wi-Fi sign-in", fields "Work email" and "Work password". Chip `THE PAGE IT OPENS`. Serves the thread: the page that takes the password | **v26** (two captions) | none |
| 9 | 75–85 | 49.118–55.667 | 6.549 | page_real | `t09`: the café's own page open (`e20_wifi_page_genuine`). "Welcome to The Bean and Barrow. Tick to accept the terms and connect." and the tick box "I accept the terms". 16:9 fallback `t05_inbox_list`, frozen (see Takes). Chip `THE CAFÉ'S OWN PAGE`. Serves the thread: what a real one looks like | **v27** (two captions) | none |
| 10 | 85–92 | 55.667–60.251 | 4.584 | lesson | Plain `ca` card, defend tint, tab `SPOT THE FAKE`: "No Wi-Fi page needs" / "your work password", both lines on from the cut | **v28**, the lesson | none |
| 11 | 92–end | 60.251–73.000 | 12.749 | close | `ca-close`, two stages. Stage 1 (all on by 1.0 s into the shot, to the split): the mark, the "The only..." line in three lines, the name, "Also inside:" and three chips. Stage 2 (from 68.110 s, beat 104): the mark, the name and the plate "Learn on Hacktivity.co.uk" | **only** from 61.45, **cta** from 68.41 | none |

Total 73.0 s: 92 beats (60.251 s) plus a 12.749 s close. Hook 3.275 s (limit 5.0). First-half footage 22.27 s (shots 3 to 5), second-half footage 20.96 s (shots 7 to 9). No shot over 4 s is without a narrator or cast line (S1); the close has a voice from 1.2 s in.

## VO table

Voice: Sulafat, in the ca15 style. Gate (M3): rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s for each internal stop; the longer governs. Each line ends at least 0.3 s before its cut, the stage split or the next line. Pace cap: a voiced clip must be at least words / 3.0 s long ("min clip"). "Hacktivity.co.uk" counts as one word. "Max clip" is the ceiling: the window from the start to 0.3 s before the next cut, split or line, and for `cta` to 1.0 s before the end of the film. Figures are from a script, not by hand; measured clips are by `ffprobe`.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Start (s) | Gate end (s) | Cut or next (s) | Slack (s) | Min clip (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.75 | 3.325 | 8.44 (5.112 measured) | 9.169 | 0.73 | 3.00 | 5.54 | voiced: `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`, 5.112 s |
| v21 | Here's the scammer's trick. | 4 | 0 | 2.28 | 1.98 | 9.37 | 11.65 | v20a at 11.98 | 0.33 | 1.33 | 2.31 | **to voice** |
| v20a | Name a network after the café. | 6 | 0 | 3.42 | 2.97 | 11.98 | 15.40 | v20b at 15.73 | 0.33 | 2.00 | 3.45 | **to voice** |
| v20b | Wait for a work password. | 5 | 0 | 2.85 | 2.48 | 15.73 | 18.58 | 18.992 | 0.41 | 1.67 | 2.96 | **to voice** |
| v22 | The stronger signal wins. You sign in. | 7 | 1 | 3.99 | 3.77 | 19.19 | 23.18 | 23.576 | 0.40 | 2.33 | 4.09 | **to voice** |
| v23 | It was never the café's. By mid-afternoon, someone's signed in as you. | 12 | 2 | 6.84 | 6.54 | 23.78 | 30.62 | 31.435 | 0.81 | 4.00 | 7.35 | **to voice** |
| v6n | Next, spot the fake. | 4 | 1 | 2.28 | 2.28 | 31.64 | 33.92 | 34.710 | 0.79 | 1.33 | 2.77 | **to voice** |
| v25 | Two networks carry the hotel's name. One is already selected for you. | 12 | 1 | 6.84 | 6.24 | 34.91 | 41.75 | 43.223 | 1.47 | 4.00 | 8.01 | **to voice** |
| v26 | This page wants your work password. It's a fake. | 9 | 1 | 5.13 | 4.76 | 43.42 | 48.55 | 49.118 | 0.57 | 3.00 | 5.40 | **to voice** |
| v27 | The café's real page asks for a tick. Nothing else. | 10 | 1 | 5.70 | 5.25 | 49.32 | 55.02 | 55.667 | 0.65 | 3.33 | 6.05 | **to voice** |
| v28 | No Wi-Fi page needs your work password. | 7 | 0 | 3.99 | 3.47 | 55.87 | 59.86 | 60.251 | 0.39 | 2.33 | 4.08 | **to voice** (the lesson) |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 61.45 | 66.20 (4.752 measured; gate 67.72) | split at 68.110 | 1.91 measured; 0.39 on the gate | 3.67 | 6.36 | voiced: `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3`, 4.752 s, 2.31 words/s |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.49 | 68.41 | 71.46 (3.048 measured) | end at 73.000 | 1.54 measured | 1.00 | 3.59 | voiced: `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/cta.mp3`, 3.048 s, 0.98 words/s |

Thirteen narrator lines: three voiced (v1, `only`, `cta`) and ten to voice. No negative slack; the smallest is 0.33 s.

**The batch clips (M16).** `only` and `cta` are the batch's shared clips, cited by path above; the edit's cues may keep the ids `only` and `cta` with `file` set to those paths. Do not reuse ca20's own `v29.mp3` or `v30.mp3` if any exist, and do not voice either line again for ca20.

- Ceilings: `only` 6.36 s (61.45 to 0.3 s before the split on beat 104); `cta` 3.59 s (68.41 to 1.0 s before the 73.0 s end). Both measured clips are inside: 4.752 s and 3.048 s. The spares `only_b` (4.896 s) and `cta_c` (2.880 s) are inside too.
- The brand word in `cta.mp3` awaits a listen by the owner. If the clip is re-rolled, check the new length against 3.59 s.
- One-beat fallback, `only`: a clip over 6.36 s moves the split one beat, to beat 105 (68.765 s, `split` 8.514), which raises the ceiling to 7.01 s; `cta` then starts at 69.07 and the end moves to 1.54 s after it ends (73.65 s with the 3.048 s clip).
- One-beat fallback, `cta`: a clip over 3.59 s moves the end of the film later by the difference, to 75.0 s at most (M10). The end is not on the grid, so no beat is needed.

**Cues.** v22, v23, v25, v26 and v27 are one clip each with two captions. Each is entered as two `vo[]` cues: the first carries the `file` and the first caption, the second has no file and carries the second caption, starting at the stop between the two sentences (set on the voiced clip). For v22 the second cue ("You sign in.") starts at the stop, about 21.5 s, so the muted viewer reads it as the pick border lands on beat 33 (21.612 s); it is on screen about 1.9 s. Check at the M17 step that the pick still falls under the second sentence once v22 is voiced. The lint warns on the first cue of each pair ("audio runs ... but the cue is ..."); that warning is expected here. The `.srt` gets two cues for each.

**In-shot cue starts.** The start times of v20a and v20b in the table are worst cases. Once v21 and v20a are measured, set each in-shot cue start to the previous clip's measured end plus 0.3 to 0.5 s, and its caption dwell to match, so a short clip does not leave more than about 0.5 s of quiet before the next line. Shot cuts move only under M17.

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

No reserve is written for v21, v6n or v28. v21 and v6n are four words in windows of 2.31 s and 2.77 s against an expected read of about 1.4 s; running long is not their risk (see the pace cap). v28's caption is the card, so its words cannot change without changing the card, and dropping "work" would change the claim (a hotel page may fairly ask for a room number or an email); a long read is re-rolled. `only` and `cta` are voiced batch clips with the fallbacks above.

**The close: the split and the quiet on stage 1.** The split stays on beat 104 (68.110 s). With the measured `only`, the voice ends at 66.20 and stage 1 holds for 1.91 s more before the split, then `cta` starts 0.3 s after the split, so there are 2.21 s with no voice between the two closing lines. That quiet is a reading hold under M17: stage 1 carries 24 words besides the name (the eleven of the line, "Also inside:" and three chips), and holding to beat 104 gives them 6.86 s (61.25 to 68.11), the last 1.9 s of it with nothing spoken. The split does not move earlier than beat 104. If the M17 re-time is reopened, the two alternatives are:

| Split | Time (s) | Clear of `only` | Stage 1 | `cta` | End at the earliest |
|---|---|---|---|---|---|
| beat 102 | 66.800 | 0.60 s | 5.55 s, 4.3 words/s for a muted viewer | 67.10 to 70.15 | 71.15 s |
| beat 103 | 67.455 | 1.25 s | 6.20 s | 67.76 to 70.80 | 71.80 s |
| beat 104 (chosen) | 68.110 | 1.91 s | 6.86 s | 68.41 to 71.46 | 72.46 s; set at 73.0 |

Both alternatives stay over 70.0 s. Beat 102 gives the chips 0.6 s after the voice stops, which is too little for three chips read muted.

**Pace cap, measured after voicing, every line.** Check each voiced clip against "min clip". Short, mostly one-syllable lines read fastest: an earlier four-word line, "Now it's your turn.", measured 1.13 s, 3.5 words a second. Most at risk here: v21 and v6n (floor 1.33 s, expected 1.3 to 1.5 s, about even odds), v20b (floor 1.67 s), v26 (floor 3.00 s) and v27 (floor 3.33 s). The lint computes its 3.0 words a second warning on the cue window, so it fires when cues are set to the clip length.

- The remedy for a fast read is a re-roll of the same words. Rolls vary widely (one line in this batch went from 2.83 s to 3.77 s on a re-roll). The shorter reserves are for long reads only; they make a fast line faster.
- v20a or v20b still too fast after two re-rolls: voice the joined line "Name a network after the café. Wait for a work password." as one clip (11 words, gate 6.27 s, min clip 3.67 s) on two cues from 11.98; it ends by 18.25 and clears the cut by 0.74 s. S2 is then met by two imperative sentences in one clip.
- v21 or v6n still too fast after two re-rolls: the clip comes back to the owner with its measured pace.

**Re-time after voicing (M17).** Once the ten clips are measured, each voiced shot is cut to the fewest whole beats that give a 0.2 s lead, the clip and a tail of 0.8 s or more, except shots that carry text a viewer reads:

- Keep their reading time: `topic` (the situation text, under three short lines), `list` (the 1.5 s of quiet on the two names; do not pull its cut in when v25 measures short), `lesson` (the card), and stage 1 of the close (above).
- `pick_wifi` keeps the pick 2.62 s after the cut and 1.96 s or more of picked hold after it; it can lose a beat only if v22 then still clears its cut by 0.3 s.
- May give beats: `led`, `page_fake`, `page_real`, `blue_card`.
- Freed beats go first to `open`. v1 has a 0.05 s lead and a 0.73 s tail; 0.2 + 5.112 + 0.8 = 6.112 s needs 10 beats, one more than now. With no beat freed, `open` stays at 9 beats (M3's 0.3 s is met). Any further freed beats shorten the film, staying at 70.0 s or more.
- When a cut moves, every later cut, the pick, the split and the end move with it by whole beats; recompute the close's `split` from the new close start.

**Sources in the episode.** Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`.

- Hook: `ink/zainab_hussain.ink:62`, "A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the wrong Wi-Fi page."
- v21: the trick's two parts, a network named to look like the venue's and a page asking for your work password (`:116`, `:117`); who, "the one the attackers were hoping you'd pick" (`:557`). The episode's word is "attackers"; "scammer" is the trailer's plain word for them.
- v20a, v20b: "Anyone can name a hotspot to look like the venue's, and a stronger signal says nothing about who runs it." (`:235`); "it was named to look like it. Your work password went to whoever set it up" (`:556`). The trailer says "network" for the fake throughout, because the episode's safe advice is "use your phone's hotspot" (`:238`, `:278`, `:488`).
- v22: `:479` (the stronger one's page asks for your work email and password) and `:483` (the option).
- v23: `:556`.
- v6n and the tab: "This page was a fake" (`:268`); "you sort the real networks from the fakes" (`ink/zainab_hussain.ink:63`).
- v25: `e20_wifi_eviltwin` (`:198`), "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE" (`:211`, `:216`), "Already selected for you" (`:219`).
- v26 and the chip `THE PAGE IT OPENS`: `e20_wifi_page_fake`, fields "Work email", "Work password" (`:256`, `:257`); "This page was a fake, after your work password" (`:268`); "the sign-in page it opens is the next step of the trap" (`:237`). The episode does not tie this page to the hotel network by name; the chip follows the episode's own pattern (`:237`). The page's address, `http://tarrowby-wifi.example/login` (`:248`), is kept out of the window (Takes).
- v27: "Welcome to The Bean and Barrow. Tick to accept the terms and connect." (`:286`), "I accept the terms" (`:297`), "A real venue page asks you to accept the terms and nothing more." (`:308`). The line is about this café's page; other venues may ask for an email or a room number (`:274`), so it does not say "every real page".
- v28: "No Wi-Fi page needs your work password." word for word (`:278`).
- `only`: the batch's fixed line (S4), a claim about the course.

## Burned captions

Each line is at most 28 characters in every aspect (counted by script). Breaks fall between phrases.

- hook: `"caption_breaks": true`, no `speaker`. "A password typed into\nthe wrong Wi-Fi page." (21, 21)
- hook fallback (not voiced): "Two Wi-Fi names. One fake." (26). True of the scenario: the hotel list has two names, "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE" (`:211`, `:216`), and the second is the look-alike: `isPhish: true` (`:229`) and "This network was named to look like the hotel's; it wasn't the real one." (`:230`). The item is `e20_wifi_eviltwin` (`:198`). The caption names the topic (Wi-Fi) and no place; the picture does name the hotel, because both rows are in the crop
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13). The `open` shot sets `"voPos": {"1:1": "top"}`: at 1:1 the three-line plate at the foot would touch the `SPOT THE FAKE` tab. Seen in a probe still at 1:1: plate at the top, clear of the title card and of both tabs, about 8 px below the `YOUR CHOICES` tab.
- v21: "Here's the scammer's trick." (27)
- v20a: "Name a network\nafter the café." (14, 15)
- v20b: "Wait for a work password." (25)
- v22: "The stronger signal wins." (25), then "You sign in." (12) from the stop, about 21.5 s
- v23: "It was never the café's." (24), then "By mid-afternoon,\nsomeone's signed in as you." (17, 27)
- v6n: shown, "Next, spot the fake." (20). The card's title and tab are different words, so the caption is not hidden. Seen in probe stills: it sits about 20 px above the CYBER AWARE plate at 9:16 and 1:1 and clear of the tab.
- v25: "Two networks carry\nthe hotel's name." (18, 17), then "One is already\nselected for you." (14, 17)
- v26: "This page wants\nyour work password." (15, 19), then "It's a fake." (12)
- v27: "The café's real page\nasks for a tick." (20, 16), then "Nothing else." (13)
- v28: `onCard: "hide"`; the card shows the same words for the whole line (M5). `.srt` cue "No Wi-Fi page needs\nyour work password." (19, 19)
- `only`: `onCard: "hide"`; the close card prints the line as `ca.only` for the whole of stage 1 (M5, M13). `.srt` cue and `cue.caption`: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- `cta`: `onCard: "hide"`; the plate shows "Learn on Hacktivity.co.uk" (25) for the whole line. `.srt` cue "Learn on Hacktivity.co.uk." (26). Shown, the caption would repeat the plate one line above it.

## Cards

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Working away from the office (28) / Tarrowby Logistics (18), stripe `#6b4c9a` |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title only: "Same trick, new place" (21). The only chapter card in the edit |
| lesson | plain `ca` card, `"style": "ca"`, `"seat": "defend"`, no `chapter`, no `reveal` | `text: ["No Wi-Fi page needs", "your work password"]` (19, 18), both lines together |
| close | `ca-close`, staged | See below |

Seat labels: `seat_labels.attack` = `YOUR CHOICES` (12), `seat_labels.defend` = `SPOT THE FAKE` (13). Per shot: hook, topic and pick_wifi have no seat tab (`"seat": "full"` with the chip only); led takes the left label, where "you" is the member of staff; list, page_fake and page_real take the right label; the blue card and the lesson card take the right label as their tab. Do not copy the first-half seat from the round 1 edit list onto the topic shot: a `YOUR CHOICES` tab over "Name a network after the café." would say the learner does the naming.

### Close card

```json
"ca": {
  "name": "Working away from the office",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "only_pos": "top",
  "alsoInside": ["Screens read on trains", "Calls overheard in queues", "Lost work devices"],
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 7.859 }
}
```

`ca.tagline` is not set. A staged close then shows no tagline in either stage, and nothing sits where a caption or the `only` block needs room.

**Layout C: `ca.only_pos: "top"`. A gate, not a preference.** Stage 1 reads top to bottom:

```
HACKTIVITY CYBER AWARE
The only security awareness
training where you play
the attacker first.
Working away from the office
Also inside:
[Screens read on trains] [Calls overheard in queues] [Lost work devices]
```

The line attaches to the mark, and "Also inside:" attaches to the chips and the episode name. The words, the three line breaks and the clip are the same as in option A; only the order changes.

What the option has to do (for the code CA0 writes next; it is not built yet):

- `only_pos: "top"` draws the `only` lines between the wordmark and the name in stage 1. Absent, it draws option A, so every existing edit renders unchanged. The lint must accept `ca.only_pos` once the code lands; until then edit lists and probes omit it.
- Nothing moves at the split, with one exception (see the stage 2 check). The name keeps its stage 1 position in stage 2; the `only` lines leave and the space above the name stays empty (the mark, the gap and the name hold their places).
- Gaps, at a 1080 px frame height, scaled by frame height in the other aspects (1920 px high at 9:16 gives 43 px, 85 px and 57 px): mark to `only` lines 24 px; `only` lines to the name at least 48 px; name to "Also inside:" 32 px. All gaps are measured between line boxes, not glyph ink. The 16 px minimum between any pair is not scaled.
- If the block does not fit at 1:1 (the lowest chip ends at y 997 of 1080 in option A, so 83 px is spare before the name rule and gaps are added), it gives in this order: the `only` lines wrap first, then shrink, but never below the 1.25 times size ratio to the name (the name stays at least 1.25 times the `only` size). The name never wraps. If it still does not fit, the decision goes back to CA0; nothing else is cut or shrunk to make it fit.
- Size hierarchy: the name's type is at least 1.25 times the size of the `only` lines. The `only` lines use the biggest VT323 multiple of 8 that fits and at least the size the chips get.
- The `only` lines arrive at the `tag` time with the chips (1.0 s into the shot, 61.251 s), so the printed line is up 0.20 s before the voice starts at 61.45. That is the same lead as option A and meets M13.

Pass test for layout C, by probe (lint, then one still per aspect at stage 1 and stage 2, six in all), judged by looking. Gaps are line-box gaps, as above:

- the gap from the mark to the `only` lines (24) is smaller than the gap from the `only` lines to the name (48 or more), so the line reads as the mark's; and "Also inside:" (32 below the name) is nearer the name and chips than the name is to the `only` lines;
- the name's type is at least 1.25 times the `only` line size, so the name is not a footnote and the three lines do not read as the title's strapline;
- every pair of elements (mark, `only` lines, name, "Also inside:", each chip) is at least 16 output px apart, and nothing touches or clips;
- at 1:1 the `only` lines and the chips are about 32 px or more, with `mark_y` 0.14;
- the name does not move at the split;
- stage 2 still check: in the stage 2 stills, the empty space where the `only` lines were must not read as a gap, that is, as something missing. CA0 judges it on the still. If it fails, the name may rise in stage 2 so the mark and name sit together. That is the one allowed exception to "nothing moves", and it needs CA0's yes before it is coded. The frame at 0.9 s into stage 1 shows the mark, a hole and the name (the name arrives at 0.8 s, the `only` lines at 1.0 s); it is brief and accepted.

Keep the probe edit list and the stills under `tmp/handover/ca0/ca20_close_probe/` so a later round can view them without re-rendering: layout C in `layout_c/`, and option A's six stills in `option_a/` for comparison (the earlier ones were not kept).

**If layout C fails, CA0 decides.** The script does not fall back to option A on its own. Option A is the layout in which the claim sits directly under the episode name and above "Also inside:", which a viewer reads as this episode's claim on an episode with `"disableAttacks": true`; a render with option A carries that open Major and is not shown to the owner. CA0's options if C fails: another spacing or size for C, the line kept spoken only with no printed `ca.only` (M13 then needs the caption, so that is a script change), or a decision to accept option A in writing.

**Option A, for reference (not a fallback).** Today's layout: the mark, the name, the `only` lines, "Also inside:", the chips. It was probed (lint 0 errors, six stills, all three aspects clean): 16:9 chips in one row, 9:16 stacked with the block ending near y 1590 of 1920, 1:1 stacked with the lowest chip ending near y 997 of 1080.

The stage timings below hold in layout C and in option A:

- Stage 1, on by 1.0 s into the shot and held to the split (61.25 to 68.110, 6.86 s): the logo wordmark, the "The only..." line on three lines (27, 23, 19), the name, "Also inside:" and the three chips (22, 25, 17), in a row in 16:9 and one to a line in 9:16 and 1:1. `only` plays from 61.45, after the text is up, with its burned caption hidden.
- Stage 2, from 68.110 s (beat 104) to the end (4.89 s): the mark, the name (same position as stage 1) and the plate "Learn on Hacktivity.co.uk" (25). `cta` starts 0.3 s after the plate arrives, with its caption hidden. The plate holds for 1.54 s after the voice.
- The name is on screen in both stages (it arrives at the `text` time).
- No burned caption appears anywhere on the close.
- At 16:9 the `only` lines and chips render at about 40 px under a 1060 px wide name in option A. Readable at full size; a phone playing the 16:9 cut upright shows it far smaller. Look at it again in the layout C stills.

The chips, each in the scenario files:

| Chip | In the episode |
|---|---|
| Screens read on trains | the train choice, "On the 07:42, you open the client list to check it before the meeting" (`:428`, option at `:438`), and where it led, "The student in the row behind read three clients' names off your screen" (`:560`) |
| Calls overheard in queues | the café queue choice, "a client rings and asks you to read out the building's alarm code" (`:445`), and where it led, "Everyone in the queue heard the alarm code" (`:564`) |
| Lost work devices | the missing tablet choice (`:496`) and two scored items, `e20_lost_device_genuine` (`:314`) and `e20_lost_device_fake` (`:342`) |

The episode has four situations besides the café Wi-Fi: the train, the queue call, the laptop left with a stranger (`:462`) and the tablet. The chips cover three; the laptop is left out.

Corner chips on gameplay shots (each is plain English a new viewer understands; none is an in-game panel name except `WHERE IT LED`, the chapter label of the montage page at `episode-runner-minigame.js:948`, allowed as a stage name): hook `TARROWBY LOGISTICS` (18); topic `THE CAFÉ WI-FI` (14); pick_wifi `THE STRONGER NETWORK` (20); led `WHERE IT LED` (12); list `THE HOTEL WI-FI` (15); page_fake `THE PAGE IT OPENS` (17); page_real `THE CAFÉ'S OWN PAGE` (19).

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins. Centres are whole source pixels on the 1920x1080 take. 9:16 at 1.125 shows 540 x 960 of source and 1:1 at zoom 2 shows 540 x 540 (M14); both draw a source pixel as 2 output pixels. Game panel text is 16 px in the takes, so zoom 2 and 1.125 put it at 32 px and zoom 1 and 0.5625 at 16 px, under M18's floor. "Text out" is the output size of the game text that carries the point (M18). Every value on a new take is a starting point to confirm from that take's marks.

| Shot | 16:9 | 9:16 | 1:1 | Text out | Source of the values |
|---|---|---|---|---|---|
| hook | cx 0.5, cy 0.5, zoom 1 | cx 0.695833, cy 0.444444, zoom 1.125 | cx 0.680208, cy 0.5, zoom 1 | none: the point is the burned caption | Round 1's hook framing on `t01` (same room, same chat view). Chat view at the lowest scale (M2) |
| topic, pick_wifi | cx 0.5, cy 0.5, zoom 2 on `t08` | `t08n`, zoom 1.125, centre from the `panel-box` mark | `t08n`, zoom 2, centre from the `panel-box` mark | 32 px in all three | 16:9: the centre also comes from the `panel-box` mark on `t08` once the furniture is hidden. The figures here come from a frame of the round 1 take `t03_choices_reveal` at 20.9 s, with the counter, label and both options showing, cropped to this window; they have the 525 px panel inside the 540 px height, the situation text at output y 352 to 488, the first option at 580 to 660, and the two-line caption plate at 861 to 1015; the text clears the plate and `voPos` top is not needed; re-measure them on `t08`, since hiding the furniture moves the text and may change the panel's height. 9:16 and 1:1 need the narrowed panel in `t08n` (Takes); if it cannot be narrowed, the M15 inset below |
| led | cx 0.5, zoom 2; centre y from the take's `layout-card-y` mark, whole pixel | cx 0.5, zoom 1.125 on the narrow take, centre y from the mark | cx 0.5, zoom 2 on the narrow take, centre y from the mark | 32 px | One card, 464 px wide in the narrow take of round 1, so it fits the 540 px window |
| list | cx 0.5, zoom 2, centre y from the open card's `card-box` mark | narrow take, zoom 1.125, centre from the mark | narrow take, zoom 2, centre from the mark | 32 px: the two network names and "Already selected for you" | If the card is taller than 540 px, keep zoom 2 and centre on the must-read rows (the two names and the note, from `card-lines`), letting the card's top and bottom edges crop. Do not drop to zoom 1, which puts the names at 16 px |
| page_fake | as list, from its own `card-box` mark, address bar out of the window | as list | as list | 32 px: the heading and the two field labels | Same panel, different item |
| page_real | as list. Fallback `t05`: cx 0.583333 (1120), cy 0.259259 (280), zoom 3 | narrow take as list. Fallback `t05`: cx 0.570833 (1096), cy 0.537037 (580), zoom 1.125 | narrow take as list. Fallback `t05`: cx 0.570833 (1096), cy 0.342593 (370), zoom 2 | 32 px; the 16:9 `t05` fallback 48 px | Fallback windows on the wide `t05`: 16:9 x 800 to 1440, y 100 to 460; 9:16 x 826 to 1366, y 100 to 1060; 1:1 x 826 to 1366, y 100 to 640. Each holds the whole card (x 836 to 1358, y 120 to 397) and starts below the step tabs and the close button (y 52 to 96) |

**The choices panel at 9:16 and 1:1.** The round 1 narrow take narrowed only the "where it led" page. Its choices panel is the same size as in the wide take: x 602 to 1318 (716 px), text column x 666 to 1254 (588 px), and the situation's second line is 562 px wide. A 540 px window cuts that line's first and last letters and the panel's frame. `t08n` therefore narrows the panel itself (Takes). The pass marks, read from `panel-box` on `t08n`:

- width 520 px or less (the text re-wraps to four or five lines);
- height 960 px or less for 9:16, 540 px or less for 1:1;
- at 9:16, the situation text and the option end above the caption footprint: within the top 710 source px of the 960 px window (the lowest 26% of the frame is the three-line footprint; v21 to v20b are one line or two);
- the corner chip and (on `led`) the `YOUR CHOICES` tab sit clear of the panel's title row and text at all three aspects; at 1:1 a panel of 520 px fills the 540 px window, so if they touch the frame or title, move the window centre down by whole source pixels, and on `led` or `pick_wifi` at 9:16, where the panel (about 520 x 400 to 525) sits in a 960 px window with background above and below, centre it from `panel-box` and judge the empty background by still (it must be the game's plain background with nothing else in it);
- at 1:1, the same text ends above the two-line caption plate, output y 861, which is 430 source px into the window; if it does not, set `voPos` top on that shot at 1:1 and check by still.

**M15 inset, if the panel cannot be narrowed.** A 2x inset of the panel's text column does not fit a 1080 px wide frame while the column is 588 px wide, so the inset needs a narrower column. In `t08n`, set the text column's width (situation, and on pick_wifi the option row) to 520 px or less inside the wide panel, then:

- the shot at 9:16 is the whole panel at 0.5625 and at 1:1 the whole panel at zoom 1, centred on `panel-box`;
- one inset per shot at scale 2: source rectangle the text column from the `text-box` mark (520 px wide or less), placed centred, 20 px or more from each side (at exactly 520 px that is the minimum, with no spare) and ending above the caption plate (output y about 1420 at 9:16, 861 at 1:1); no label, since the chip names the shot;
- on pick_wifi the inset includes the option row, so the pick border shows magnified on beat 33.

If neither the panel nor its text column can be narrowed, the take comes back to CA0 before the edit: the shot cannot meet M18 at 9:16 and 1:1.

## Takes

For every window, `frame:` marks and frame grabs are the source of truth. Selectors come from the round 1 take scripts (`tools/video/takes/ca20/`) where one exists; the rest are unverified and say so.

### Existing, reused

**`t05_inbox_list`, `page_real` fallback only (16:9).** Marks (`t05_inbox_list.trimmed.markers.json`): `row_click` 10.487, `card-open` 10.837, `frame:card` 12.964, `card-end` 15.264, file 15.74 s. The engine cannot hold a last frame, and the lint rejects a source span shorter than the shot. So: `"freeze": true, "freezeAt": 12.964`, source `in` 9.1, `out` 15.7 (6.6 s, longer than the 6.549 s shot), and the shot's `audio.gain_db` at -60, because freeze is picture only and the take's row-click sound at 10.49 would otherwise play. The card is static from 10.84 to 15.26, so the frozen frame matches the take. In this frame the heading "The Bean and Barrow free Wi-Fi" has a yellow focus outline and the "Connect" button ends about 11 px above the two-line caption plate; both are accepted for the fallback, since a frozen take cannot be restyled.

Not reused: `t01_zainab_hook` (stops before the Wi-Fi clause), `t03_choices_reveal` and `t03n` (they click through the Wi-Fi choice with no hold), `t02`, `t02n`, `t05n`, `t06_room`, `t07_chidi_end`.

### New takes (required)

Five recordings: `t10_zainab_wifi`, `t08_wifi_choice`, `t08n_wifi_choice`, `t09_wifi_defend`, `t09n_wifi_defend`.

**`t10_zainab_wifi`.** As `t01_zainab_hook.mjs`: fresh game, talk to Zainab, let lines 1 and 2 play, then hold the chat open until line 3's audio has finished, plus 0.5 s.

- Marks: as `t01`, plus `l3_audio_end` and, from `silencedetect` at -40 dB after capture, `clause_start` (the onset of "a password", after the pause that follows "minute,") and `clause_end`.
- Window: `clause_start` minus 0.1 s, for 3.275 s. The cached clip of this line measures the clause at 2.60 s (5.793 to 8.396 of an 8.688 s clip), which leaves 0.57 s. The take passes if `clause_end` minus `clause_start` is 2.85 s or less.
- Listen to the window cold, with no picture. The clause is the last item of a list and may sound like the tail of something.
- If it sounds cut off, or runs over 2.85 s, the hook goes to its fallback (owner question 1). It is not sped up or trimmed tighter.
- The window opens after "minute," has finished, so no part of the earlier clause is heard.
- Mask y 890 to 1080 (the subtitle bar shows the whole line) and burn the caption (M11).
- Zainab's line 1 says "Welcome to the Tarrowby exercise"; it is never in the window.

**Hook fallback.** A silent 3.275 s shot of the hotel list from `t09` (framed as `list`, cropped to the two network rows and keeping the note "Already selected for you", which makes the picture this episode's own), burned caption "Two Wi-Fi names. One fake." (26), no corner chip. The caption names the topic (Wi-Fi) and no place; the crop shows both rows, "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE", so the hotel is named in the picture at 0 s, not by the blue card. The list then appears twice, at the start and at 34.7 s. The fallback also shows the answer twice: "One fake." plus "Already selected for you" at 0 s spends the reveal that v25 builds at 34.7 s, so the challenge on that shot is lower. That is accepted. If the fallback is used, the blue card changes to "Same trick, in a hotel" (22), because "new place" would point to a place the viewer saw at 0 s.

**`t08_wifi_choice` and `t08n_wifi_choice`** (narrow, bezel at 520 px as `t03n`). Copy `t03_choices_reveal.mjs`.

- Entry: fresh game, open the kiosk, start the choices. Click through beats 1 to 3 without a hold; wait for each card's text to finish, since a click during the typewriter may not register.
- Beat 4, `cafe_wifi`: before the card shows, inject one stylesheet (`page.addStyleTag`, `!important`) that hides the option list, the counter line ("Choice 4 of 5"), the separate label "What do you do?" under the situation (the situation already ends with those words), and the "Next choice" button. The counter and label are hidden with `display: none` (nothing clicks them); mark whether the panel keeps its height when they and the list are hidden. Hide the button with `opacity: 0`, not `display: none`, so the script can still click it; it also turns yellow on the pick and would sit under the v22 caption at 16:9. The panel title "Choices" may stay. Selectors for all four are unverified; log each element's box.
- `t08n` only, the panel width rule: the round 1 narrowing does not reach the choices panel. In the same stylesheet set the choices panel's width to 520 px or less (`max-width` on the panel; selector to be found), so the text re-wraps inside it. Mark `panel-box` after the re-wrap and check it against the pass marks in Framing. If the panel ignores the width (fixed layout), set the text column to 520 px or less instead and mark `text-box`, for the M15 inset.
- Mark `c4_text_done` at the first frame with the full situation text. Hold 10.8 s (shot 9.823 s).
- Then show only the unsafe option: un-hide the list with the safe option's row hidden (`venue_or_hotspot`). Hold the option "Join the stronger network and sign in with your work account" on screen unpicked for 3.0 s, pick it, then hold 2.5 s picked. No tick, cross, tag or colour beyond the pick border; the pointer leaves the row after the click. Then `Next`.
- The edit opens the `pick_wifi` window 2.62 s before `c4_pick`, which puts the pick on beat 33 (21.612 s), under "You sign in." The window then needs 1.96 s after the pick; the 2.5 s hold covers it.
- The pick shot has no `YOUR CHOICES` tab and carries the chip `THE STRONGER NETWORK` only (a noun label like the other chips, matching v22, "The stronger signal wins."). Look at `frame:c4-unpicked` anyway: one option and no tab should read as the moment before a choice, not as a form with one button. Do not bring the safe option back.
- Beat 5 (tablet): pick either, no hold. Then the "where it led" page.
- On that page show the café Wi-Fi card alone: hide every other `li.aw-montage-beat` and `.aw-montage-headline`. Which element carries the Wi-Fi text when it is the page's lead card is unverified; log both boxes. "Your call" tags hidden and borders neutral, as `t03`. The card's text is left whole. Hold 8.6 s (shot 7.859 s).
- Never on screen in a used window: the other four cards, any safe-pick line, the counter, the page's heading if it names the kiosk or says "exercise", `Continue` pressed, the launch panel for the second half.
- Marks: `c4_text_done`, `options-hidden` (proof: the list's box is `[0,0,0,0]`), `furniture-hidden` (boxes of the counter, label and button), `panel-box`, `text-box` (if the column was narrowed), `c4_option_shown`, `c4_pick`, `frame:c4-unpicked`, `frame:c4-picked`, `c4_next`, `reveal`, `solo:cafe_wifi` with a visible count of 1, `layout-card-y`, `frame:led`, `end`.

**`t09_wifi_defend` and `t09n_wifi_defend`** (narrow, 520 px). Entry and hides as `t05_inbox_list.mjs`: its stylesheet removes `.aw-team-tally`, `.tri-progress`, `.tri-brief-text`, `.tri-flags`, `.tri-false-flags` and `.tri-live`, and sets `span.tri-verdict-hint` and `.tri-actions` to `visibility: hidden`; verb buttons are also hidden by text. If the panel header carries a team or seat row, hide it too (not checked on this episode's panel). If the card heading shows a focus or highlight outline (as in `t05`), hide it.

- Open three items one after another without giving a verdict: `e20_wifi_eviltwin`, hold 9.3 s (shot 8.514 s); `e20_wifi_page_fake`, hold 6.6 s (shot 5.894 s); `e20_wifi_page_genuine`, hold 7.3 s (shot 6.549 s).
- If a card cannot be left without a verdict, record three separate runs, one item each.
- In frame: the opened card only. Out of frame or hidden: the row list, the step tabs, verdict buttons, the reason panel, the tally, any tell or highlight. On the hotel card both network rows and the "Already selected for you" note must be readable; the tell text (`:235`) must not be showing.
- The sign-in page's address bar (`http://tarrowby-wifi.example/login`, `:248`): frame-check it. If it is readable in the window, keep it out: crop the window below it, or hide it in the stylesheet if cropping would cut the heading. "Tarrowby" is the employer's name in the hook's chip, so a readable address would tie the fake page to the employer's network, which the trailer never says. Mark `addr-box`, and `card-lines` must not contain "tarrowby". On `e20_wifi_page_fake` the autofill note ("Your password manager did not fill this in") is allowed in `card-lines` and on screen (it is the episode's own tell, on screen throughout the shot, so the viewer can read it before v26 names the page a fake). The three text items that must be readable at 32 px are the heading "Free Wi-Fi sign-in", "Work email" and "Work password"; the note may be cropped at 9:16 and 1:1, where it competes for the text budget.
- At 9:16 the card fills only the top of the window. Centre each card from its `card-box` mark, and check the taller hotel card the same way.
- The narrow take's card pane was broken in round 1 (`t05n`). If it still is, 9:16 and 1:1 crop the wide take: at 1.125 the 522 px card fits the 540 px window with 18 px spare in all (10 and 8 in the `t05` window) and text at 32 px.
- Marks per item: `row_click`, `card-open`, `card-box`, `card-lines` (visible text, to prove no tell, verdict, tally or address), `frame:card-<id>`, `card-end`; then `hidden-proof`, `end`.

Frame-check all new takes for the word "exercise" and for "Break Escape" in any panel before use (S2, W2).

## Notes for the edit

- `snap: true` on shots 1 to 10 only. The close has none.
- `topic` carries about 28 words of card text and 15 of caption in 9.8 s for a muted viewer (about 4.4 words a second), and the card re-wraps to four or five lines at 9:16 and 1:1. No change is made. If the owner's cold viewing finds it dense, start the v21 caption later or bring the card in 0.5 s before it.
- `topic` is one static card for 9.8 s under three short lines. Do not shorten its text and do not add movement. The card is in the member of staff's voice and the captions are in the scammer's; v21 comes first so that the first caption under "What do you do?" says whose trick it is.
- `pick_wifi` shows one option, picked on beat 33. Do not bring the second option back. It is the only movement between the hook and the blue card; keep the pick where the voice says "You sign in."
- `list` is the picture this trailer is built on. Leave the quiet after v25; do not pull the cut in when the clip measures short.
- The first half says "café" and the hotel appears in `list`: the same trick somewhere else, as the blue card says. v27 then returns to the café for the real page.
- The close: layout C (`only_pos: "top"`), built and passed on stills before any render goes to the owner; no silent fallback to option A (see "Close card"); no `ca.tagline`; `only` and `cta` both `onCard: "hide"`, with `file` set to the batch paths. Repeat the six-still check on the real edit list.
- Repeat on the real edit list the tight clearances seen in probe stills: the v1 plate about 8 px below the `SPOT THE FAKE` or `YOUR CHOICES` tab at 1:1 (round 1 probe); the v6n caption about 20 px above the CYBER AWARE plate at 9:16 and 1:1; the lesson card's two lines about 25 px inside the card's border at 9:16 and 1:1. None touches now; a longer caption or tab would close them.
- Expected lint warnings: the first cue of each two-caption pair, and "defend chapter card without an attack chapter card".
- Copy the ca16 `v1.mp3` into the ca20 VO folder before the edit.
- `.srt`: one cue for the hook, one for each single-caption line (v28, `only` and `cta` included), and two for each two-caption line (v22, v23, v25, v26, v27).
- Never on screen or spoken: scores, the "0 of 6 sorted" tally, the choice counter, verdict buttons, reason panels and tells, the debrief, the Brief paragraph, "exercise" in any panel, the sign-in page's address, the second option on the Wi-Fi card, the other four choices and their outcomes.
- After voicing, re-run every gate on the trimmed clips against "max clip" and "min clip", then re-time as in "Re-time after voicing (M17)". The split stays on beat 104 relative to the close's start unless a cut before it moves.

## Close line placement (CA0's call)

The "The only..." line on an episode with no attacker seat was decided by CA0, not put to the owner. The fixed line and the batch clip stay; the card draws the line under the Hacktivity Cyber Aware mark and above the episode name (layout C). Layout C is a gate: it is coded and its stills pass before the owner sees any ca20 render. Option A is not a silent fallback; it carries the open question of whether the line reads as this episode's claim, and only CA0 can accept it. The same layout applies to the ca11 and ca17 trailers. No other wording is used, since any other would need a new clip.

## Owner questions

1. **Hook.** Default: Zainab's fragment, 3.3 s, from a new take. If the take fails its length or cold-listen check, the fallback is a silent shot of the hotel list from `t09`, cropped to the two network rows, with the burned caption "Two Wi-Fi names. One fake." (26) and no corner chip. Agree the fallback? Agreeing also retitles the blue card to "Same trick, in a hotel" (22) and shows the hotel list at 0 s and again at 34.7 s, so the answer is shown twice.
2. **Right-hand tab.** Default: `SPOT THE FAKE`, because `DEFENDER` implies the other seat was the attacker's. Say if the batch should keep `DEFENDER` everywhere.
3. **The lesson's speaker.** Default: narrator and card. Chidi's and Zainab's versions each need a take, and Chidi's is too long for the shot.
4. **The three chips.** Default: trains, queues, lost devices; three of the episode's four other situations. The laptop left with a stranger is the one left out.
5. **Café, then hotel.** Default: accept, with the blue card titled "Same trick, new place". The episode's café list item has no look-alike in it (`:192`), so the hotel list is the only picture of the trick.
6. **Close card, non-blocking veto.** ca11, ca17 and ca20 print and speak "The only security awareness training where you play the attacker first" with no attacker seat in the episode. CA0 placed it under the mark (layout C). Veto here if you do not want the line on those three.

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

## R4 dispositions (from r6)

One row per finding from the sell and truth delta review (1 Major, 5 minor) and the timing and silent-viewing delta review (9 minor). Every finding is taken; none is skipped.

| Review | Finding | Disposition |
|---|---|---|
| Sell | Major 1, layout C closes the Major on paper; the fallback is the failing layout | Taken, as a gate. Layout C is coded and its six stills pass before the owner sees any ca20 render. Option A is never a silent fallback; if C fails CA0 decides, and the script states that A carries the open Major. Look-based pass test: mark-to-`only` gap smaller than `only`-to-name gap; name type at least 1.25 times the `only` size; every pair of elements at least 16 output px apart |
| Sell | minor 1, the printed line is up 0.20 s before the voice, not 0.45 s | Taken. Figure corrected to 0.20 s (tag 1.0 s, 61.251; voice 61.45); M13 still passes |
| Sell | minor 2, the hook fallback names no topic; "One name" is loose; the note is cropped; the blue card points to a place already seen | Taken. Caption "Two Wi-Fi names. One fake." (26), checked against `:211`, `:216`, `:198`; "Already selected for you" stays in the crop; in the fallback the blue card reads "Same trick, in a hotel" (22) |
| Sell | minor 3, `YOUR CALL` is an in-game term and doubles the tab | Taken by CA0's ruling. The pick shot's chip was `PICK THE NETWORK`, `"seat": "full"`; the `YOUR CHOICES` tab is dropped on pick_wifi (chip since changed, R5 minor 5) |
| Sell | minor 4, say what stays on the fake page frame | Taken. The autofill note is allowed in `card-lines`; heading, "Work email" and "Work password" must be readable at 32 px; the note may be cropped |
| Sell | minor 5, the owner's veto on the fixed line was removed | Taken. Owner question 6, non-blocking, names ca11, ca17 and ca20 (no attacker seat) |
| Timing | minor 1, layout C leaves decisions to the coder | Taken by CA0's ruling. Name keeps its stage 1 position at the split; mark-to-`only` gap 24 px at a 1080 px frame height, scaled by height; `only`-to-name gap at least 48 px; name type at least 1.25 times the `only` size; 16 px minimum between any pair; the lint accepts `ca.only_pos` once the code lands and probes omit it until then |
| Timing | minor 2, 0.45 s lead is wrong | Taken, as Sell minor 1: 0.20 s, the same as option A |
| Timing | minor 3, narrow-take pass marks leave collisions unchecked | Taken. Chip and tab clear of the panel's title and text; 9:16 empty background judged by still with the panel centred from `panel-box`; the inset is centred, 20 px minimum each side, bottom edge about 1420 at 9:16 and 861 at 1:1 |
| Timing | minor 4, 16:9 topic figures measured on a different layout | Taken. The 16:9 centre also comes from `panel-box`; counter and label hidden with `display: none`; the round 1 figures are labelled as such; panel height with the list hidden is back in "Not checked" |
| Timing | minor 5, in-shot cue starts are worst cases | Taken. A rule under the cues: in-shot cue starts move to the previous measured end plus 0.3 to 0.5 s, caption dwell to match |
| Timing | minor 6, v22 shows "You sign in." 2.4 s before the pick | Taken. v22 is two cues, the second from the stop (about 21.5 s, on screen about 1.9 s); the pick is checked under it at the M17 step |
| Timing | minor 7, reading load on the topic shot | Taken as a note: no change; if cold viewing finds it dense, start the v21 caption later or bring the card in 0.5 s earlier |
| Timing | minor 8, small slips | Taken. List quiet stated as about 1.47 s; the 522 px card fit stated as 18 px spare (10 and 8 in the `t05` window); option A's lowest 1:1 chip y 997 |
| Timing | minor 9, probe and stills must be kept | Taken. Probe edit list and stills kept under `tmp/handover/ca0/ca20_close_probe/`, layout C in `layout_c/` and option A in `option_a/` |

Skipped: nothing.

## R5 dispositions

One row per finding from the R5 combined delta review (0 Blocker, 0 Major, 9 minor). Every finding is taken; none is skipped. Rows 1 to 3 and 4, 5 follow CA0's rulings m1 to m5; rows 6 to 9 are applied as the review wrote them.

| # | Finding | Disposition |
|---|---|---|
| 1 | Layout C has no number for "Also inside:" | Taken (CA0 m1). Name to "Also inside:" is 32 px at a 1080 px frame height, scaled by height (57 px at 1920 high). All gaps are measured between line boxes, not glyph ink |
| 2 | Layout C at 1:1: room and name wrapping | Taken (CA0 m2). If the block does not fit at 1:1, the `only` lines wrap first, then shrink, never below the 1.25 ratio to the name. The name never wraps. If it still does not fit, the decision goes back to CA0 |
| 3 | Stage 2 hole: the empty `only` space | Taken (CA0 m3). New stage 2 still check: the empty space must not read as a gap, judged by CA0 on the still. If it fails the name may rise in stage 2, the one allowed exception to "nothing moves", needing CA0's yes. The 0.9 s frame (mark, hole, name) is stated as brief and accepted |
| 4 | "None is an in-game term" is false for `WHERE IT LED` | Taken (CA0 m4). Sentence reworded: each chip is plain English a new viewer understands; `WHERE IT LED` is the montage chapter label (`episode-runner-minigame.js:948`) and is allowed as a stage name. The chip is kept |
| 5 | `PICK THE NETWORK` is the only imperative chip | Taken (CA0 m5). Chip is `THE STRONGER NETWORK` (20), a noun label matching the others and v22. Still in "Not checked" for the one-option frame |
| 6 | Fallback: "names no place" is wrong; the answer is shown twice | Taken. Text now says the caption names no place and the crop does; the double reveal ("One fake." plus "Already selected for you" at 0 s) is stated and accepted |
| 7 | Fallback truth citation: `:198` is only the item id | Taken. The claim cites `:229` (`isPhish: true`) and `:230` (the kind line); `:198` is cited only as the item id |
| 8 | Owner question 1 is silent on the blue card | Taken. Question 1 now says that agreeing also retitles the blue card to "Same trick, in a hotel" and shows the hotel list at 0 s and 34.7 s |
| 9 | Autofill note timing wording | Taken. The take spec says the note is on screen throughout the shot |

Not done yet because they wait on code or takes: layout C's stills (code is CA0's next task), every new take and the voicing of ten lines.

## Not checked

- Whether the choices panel keeps its height when the counter, label and option list are hidden, and so where the text sits at each aspect.
- Whether the `THE STRONGER NETWORK` chip on the one-option pick frame reads clearly with no tab.
- No gameplay frame was viewed for this round. The option-list, counter, label, button and panel selectors in `t08`, which element holds the lead Wi-Fi card, whether the choices panel or its text column accepts a 520 px width, whether a triage card can be left without a verdict, the size of the hotel and sign-in cards, and whether the sign-in page's address bar is in the window are unverified.
- Figures taken from round 1 frames (the topic shot's output y values at 16:9, the narrow take's panel width, the `t05` outline and button clearance, the 522 px card fit) were not re-measured for this round.
- Layout C does not exist in code; its fit at any aspect is unknown, and the gate in "Close card" stays closed until its stills pass. Option A was seen in probe stills; the open, blue and lesson cards were seen in probe stills at all three aspects.
- Every VO time for the ten unvoiced lines is the gate's worst case, not a measurement. `only.mp3` and `cta.mp3` were measured for length; their wording was not listened to.
- Whether any panel in the new shots prints "exercise" or "Break Escape", or a team row.
- `mission.json:3` and the `_defend` line numbers in the episode table.
- Colour and contrast of the chips and the plate; the music duck and loudness.
