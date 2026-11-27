# ca20 trailer script r2, review R1 (sell and truth)

Reviewed: `docs/video/scripts/ca20_trailer_script_r2.md` at 37522db0f, against `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`, `ink/zainab_hussain.ink`, `mission.json` and `scenarios/_office_kit/ink/chidi_okeke_ambient.ink` as they stand on `video/ca-trailers-15-01` (284e2624e; the scenario file is unchanged since 8d3acabe9, the commit the script cites). Rules: `docs/video/recipes/ca-trailer-rules.md`, S and T sections. No take or frame was viewed and no component code was read. Timings for replacement lines use the script's own gate (rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s a stop; 0.2 s lead, 0.3 s clear) and need the timing reviewer's check. Line references with a bare `:n` are to `scenario.json.erb`.

Counts: **0 Blocker, 3 Major, 8 minor.**

## Verdict

This is a clear trailer. A first-time viewer can say what the threat is after one watch (a network named after the café, a page that takes the work password), sees one mistake and what it cost, and leaves with one sentence to repeat. Every narrator line except v21 rests on text the episode has, and the lesson is the episode's own sentence word for word. Nothing from the security trade is in the voice, cards, chips or captions; I searched the same list the script did and found none.

The scammer's-side telling works as two lines. It stops working as a whole because nothing in the cut says whose side v20 is, and three other things then point the same way: "you" changes owner three seconds later, the blue card says "Next, it's your turn", and v29 says "you play the attacker first" over a list of this episode's contents. Each is defensible alone. Together they tell a viewer that ca20 lets them run the hotspot, which it does not (`:8`, `"disableAttacks": true`; the first half is five everyday choices, `:428` to `:496`). M1 and M2 fix that with one new line each and no change to the structure.

The other weakness is the picture. From 9.0 s to 34.3 s the screen is paragraphs of text on cards, and the one image that belongs to this episode, a Wi-Fi list with two networks under one name and the wrong one already selected, does not arrive until 37.1 s (M3).

## Major

### M1. v29 over this episode's contents list reads as a promise about this episode (S3, T11)

> v29: "The only security awareness training where you play the attacker first." spoken over the card "Also inside:" with chips "Screens read on trains", "Calls overheard in queues", "Lost work devices"

Evidence. S3 forbids saying "First, you play the attacker" over ca20; v29's last five words are that sentence with the order changed. S4 lets the line stand because it is about the course. In this cut the viewer has no way to know that: the screen under the line says what is "inside" the episode, the first half opened with imperatives from the scammer's side (v20), and the course name was last heard 53 s earlier. In the episode the learner never plays an attacker: `:8` sets `"disableAttacks": true`, the brief says "make five everyday calls on the road" (`:5`), and the scenario's only uses of the word are in outcome text about someone else ("the one the attackers were hoping you'd pick", `:557`). A buyer who plays ca20 after this trailer has been told something that turns out false.

Fix (my recommendation for owner question 1): the three no-seat episodes (ca11, ca17, ca20) carry one variant that names the line's subject as the course this episode comes from.

- v29 becomes: **"From the only security awareness training where you play the attacker first."** 12 words, 0 stops. Rate read 6.84 s, stops read 5.94 s. Start 61.7, end 68.54. The `also` card grows from 7.0 to 7.4 s, the close cut moves from 68.5 to 68.9, v30 starts at 69.1 and ends at 70.81, total 72.5 s. Slack 0.36 s.
- Caption: "From the only security\nawareness training where\nyou play the attacker first." (22, 24, 28).
- One clip serves ca11, ca17 and ca20. It no longer shares with ca13.
- It fails S4's literal check ("exactly one line that starts 'The only'"), so it needs the owner's yes; the rules file already lists this as its open question 1.

If the owner keeps the fixed line as written, M2 becomes the minimum: it removes the other two cues that make v29 sound like a description of this episode.

### M2. Nobody is named as the scammer, and "you" changes sides (S3, T3)

> v20: "Name a hotspot after the café. Wait for a work password."
> v21: "That's the whole trick."
> v22: "The stronger signal wins. You sign in."
> v6n: "Next, it's your turn."

Evidence. v20 is addressed to the viewer in the imperative, so the viewer is the one naming the hotspot. In v22, 3.1 s later, "you" is the person who signs in. In v23 the scammer is "someone", and the word "scammer" (or any other name for that person) is never spoken or shown. Then v6n says it is the viewer's turn straight after a half in which the viewer has been both people; "turn" at what is left to the picture. The script's own answer to this (header, point 2, and owner question 2) is that v21 frames v20 as a description. v21 does not say whose trick it is.

v21 also overstates. Its cited source, "None of it takes anything clever" (`:576`), is about the learner's five everyday choices ("Those were the everyday calls... just a moment's attention at the right time"), not about the scam. And the trick has a second part that v20 leaves out: the sign-in page (`:117`, "A Wi-Fi sign-in page asking for your work password"; `:531`, "a network named to look like the venue's, and a page that asks for your work password"). "The whole trick" is stronger than the episode (T11).

Fix. Keep v20 as it is: the imperative is the best line in the script and S2 asks for it. Change the two lines around it.

- v21 becomes: **"That's the scammer's trick."** 4 words, 0 stops. Rate read 2.28 s, stops read 1.98 s. Start 15.8, end 18.08, slack 0.32 s: the same gate as now. Caption "That's the scammer's trick." (27). Reserve: "The scammer's trick." (3 words, 1.71 s, caption 20).
- v6n becomes: **"Next, spot the fake."** 4 words, 1 stop. Rate read 2.28 s, stops read 2.28 s. Start 34.5, end 36.78, slack 0.32 s: the same gate as now, and the comma keeps the pace under the 3.0 cap as the script's "Next," does. Reserve: "Spot the fake." (3 words, 1.71 s).
- Blue card title: **"Spot the fake"** (13) in place of "Now it's your turn" (18). The episode supports the word: "This page was a fake, after your work password" (`:268`), and Zainab's "you sort the real networks from the fakes" (`ink/zainab_hussain.ink:63`).

After this, "you" is the member of staff from v22 to the end, and the scammer is named once, at the point where the viewer needs to know whose voice v20 was.

### M3. No picture of the trick for the first 37 s, and the script names no episode image (T9, T1)

> Beat table, shots 3 to 6: "the choice card's situation text alone", "the picked option alone under the situation", "the 'where it led' page with the café Wi-Fi card alone, first sentence only", "Same card, second sentence added"

Evidence. T9's check is "the script names the episode's own image"; the script does not name one. T1 wants the topic line "over footage of the thing". For 25.3 s (9.0 to 34.3) the footage is four states of text on a card, about 80 words of it, under five narrator lines that say nearly the same things in other words. The picture that only ca20 has is the hotel list: two rows, "Haverbridge Lodge Guest" (fair signal) and "Haverbridge Lodge FREE" (strong), the second with "Already selected for you" (`:211` to `:219`). It gets 7.4 s at 37.1, and v25's 12 words fill all but 0.36 s of that, so the viewer listens and has no time to read the two names.

The episode limits this: its first half is text choices and has nothing else to film. What the script can change is how long the text half runs. `led_a` is the cheapest cut, because it tells the viewer for the third time in 14 s that the network was named after the café (v20, the topic card, then v23 and the card under it). The reveal has nothing left to reveal.

Fix. Name the image in the header ("the hotel Wi-Fi list: two networks under one name, the look-alike already selected") and move 4.0 s from the text half to it.

- Fold `led_a` and `led_b` into one shot, `led`, 7.4 s (22.9 to 30.3), the full two-sentence card on screen from the cut.
- v23 and v24 become one line: **"It was never the café's. By mid-afternoon, someone's signed in as you."** 12 words, 2 stops. Rate read 6.84 s, stops read 6.54 s. Start 23.1, end 29.94, slack 0.36 s. Captions, two timed entries: "It was never the café's." (24), then "By mid-afternoon,\nsomeone's signed in as you." (17, 27). "Across town" stays readable on the card. Reserve: "It was never the café's. Someone's signed in as you." (10 words, 5.70 s).
- Spend the 4.0 s on the defend half: `list` 7.4 to 9.4 s, `page_fake` 5.7 to 6.7 s, `page_real` 6.3 to 7.3 s. Total length unchanged. Footage becomes 21.3 s first half, 23.4 s defend half. The 16:9 fallback for `page_real` would then hold its last frame for 2.9 s, which argues for the new take.

If the owner wants both `led` shots kept, the smaller fix is v23 alone: **"That network was never the café's."** (6 words, 3.42 s, slack 2.08 s; caption "That network was never\nthe café's." 22, 11). It pays off v20 where the current v23 repeats it. See also m2.

## minor

### m1. v26 only reads the form (T8)

> v26: "Then a page wants your work email and password."

The fields on screen say "Work email" and "Work password" (`:256`, `:257`); the line adds nothing to them. S7 lets the trailer give the verdict, and the episode has it: "This page was a fake, after your work password" (`:268`).

Fix: **"This page wants your work password. It's a fake."** 9 words, 1 stop. Rate read 5.13 s, stops read 4.76 s: the same gate as now (start 44.7, end 49.83, slack 0.37 s). Captions: "This page wants\nyour work password." (15, 19), then "It's a fake." (12). v27's "The café's real page" then lands as the contrast. Reserve: "This page is a fake." (5 words, 2.85 s).

### m2. v24, if M3's fold is not taken: "they" and a change of tense

> v23: "Someone had named a hotspot..." / v24: "By mid-afternoon, they're signed in as you, across town."

Past perfect, then present, with "they" for a "someone" five seconds back. Fix: **"By mid-afternoon, someone's signed in as you, across town."** 9 words, 2 stops, same gate (5.13 s, slack 0.37 s). Caption "By mid-afternoon,\nsomeone's signed in as you,\nacross town." (17, 27, 12).

### m3. Three nouns for one thing

> v20, v23 "hotspot"; v22 "signal"; v25 "networks"

T4 depends on the viewer seeing the hotel list as the same trick. The first half calls it a hotspot and the second half calls it a network. Fix, v25: **"Two hotspots carry the hotel's name. One is already selected for you."** 12 words, same gate. Caption first entry "Two hotspots carry\nthe hotel's name." (18, 17). The episode uses the word this way (`:235`, "Anyone can name a hotspot to look like the venue's"). Low priority; the chip `THE HOTEL WI-FI` already helps.

### m4. S2 asks for two attacker-side lines; the script has one cue

> "The first half has at least two narrator lines in the imperative or first person from the attacker's side." (rules, S2)

v20 holds two imperatives in one cue; no other first-half line is in the scammer's voice. I read the rule as met in substance, since the cue already has two timed captions. Splitting it into two cues costs 0.3 s the window does not have. No change; say so in the script's "How the rules are read here" paragraph so the next reviewer does not reopen it.

### m5. S6: the reason a sensible person picks wrongly is not written down

> "S6: no option list is held on screen; the topic shot shows the situation only and the pick shot shows the picked option alone."

The check asks the script to say why a reasonable person could choose the unsafe option. The reason is there in the material (the look-alike has the stronger signal, `:479`; "A look-alike network... catches careful people on the road", `:527`) and v22 says it. Add one sentence to the S6 note. No change to the cut.

### m6. Right-hand seat label `DEFENDER` on an episode with no attacker

> "Seat labels for this edit: left `YOUR CHOICES` (12)... right `DEFENDER` (8)."

"Defender" implies the other seat was the attacker's. With M2's card, **`SPOT THE FAKE`** (13) says the same as the card and the voice. If the batch keeps `DEFENDER` on every trailer for consistency, leave it.

### m7. Two citations to correct

- "Also inside" table, train row: the situation "On the 07:42, you open the client list..." is at `:428`, not `:431`. The option (`:438`) and the outcome (`:560`) are right.
- v21's source (`:576`) does not support the line; see M2. With the new v21 the source is `:557` ("the one the attackers were hoping you'd pick") for who, and `:116` and `:117` for the trick.

### m8. Hook: two conditions to write into the `t10` notes

> Zainab: "...a password typed into the wrong Wi-Fi page."

The clause is the last of four items in a list (`ink/zainab_hussain.ink:62`), so it will be spoken with list-final intonation and may sound like the tail of something. Add to the `t10` checks: listen to the window cold, with no picture; if it sounds cut off, or the clause runs over 3.1 s, the hook goes to the fallback in my answer to owner question 4, not to a faster or tighter trim.

## What holds up (claims checked)

| Claim | In the episode |
|---|---|
| Hook, "a password typed into the wrong Wi-Fi page" | `ink/zainab_hussain.ink:62`, word for word |
| v20, hotspot named after the café, to get a work password | `:235`, `:556` |
| v22, the stronger network, you sign in | `:479`, `:483` |
| v23, v24, named to match the café's; signed in as you by mid-afternoon from across town | `:556` |
| v25, two networks with the hotel's name, one already selected | `:211`, `:216`, `:219` |
| v26, a page asking for work email and password | `:254` to `:257` |
| v27, the café's page asks for a tick and nothing else | `:286`, `:297`, `:308` ("accept the terms and nothing more"); rightly limited to this café, given `:274` and `:535` |
| v28, "No Wi-Fi page needs your work password." | `:278`, word for word; also `:274` |
| Chips: trains, queues, lost devices | `:428` and `:560`; `:445` and `:564`; `:496`, `:314`, `:342` |
| Open and close cards | `mission.json:2`; `:5` (Tarrowby Logistics) |
| "0 of 6 sorted" kept off screen | six triage items, `:163` to `:342` |
| `_defend` twin, same items 15 lines later | `:213`, `:257`, `:297` in the `_defend` file |
| Cast lines quoted in owner question 3 | `chidi_okeke_ambient.ink:152`; `ink/zainab_hussain.ink:57` |

Rule checks that pass: S1 (every shot over 4 s has a line), S5 (three chips, each sourced, none is the lesson, no VO refers to them), S7, T2 (one lesson, v28), T3 (thread stated, each row tied to it), T4 (café look-alike, then hotel look-alike), T5 (one pick, consequence next), T6 (cover the title and the hook still says Wi-Fi and password), T7 (no cast line at the end). S2's word search: no hit in VO, cards, chips, tabs or captions. The close tagline, "Make the choices / See where they lead", describes this episode truthfully and is the right thing to have on screen at the end.

## Owner questions: recommended answers

1. **"Where you play the attacker first" on a no-seat episode.** Use a course-level variant on ca11, ca17 and ca20: "From the only security awareness training where you play the attacker first." (M1; 12 words, +0.4 s, total 72.5 s). If the fixed line stays, apply M2 so it is the only thing in the cut that could be heard as a seat claim.
2. **Does v20 read as an instruction to the viewer?** Keep the imperative. It is the hook of the first half and it stays at pattern level; nothing in it could be lifted. Do not swap to "Someone names a hotspot...", which is flatter and one word over the window. Name the scammer in the next line instead: v21 "That's the scammer's trick." (M2).
3. **The lesson: narrator or cast.** Narrator and card, as the script has it. Chidi's line is too long and "nowt else" needs the character to make sense; Zainab's says "always", is spoken only after the episode is finished, and she already has the hook. v27's "Nothing else." carries the echo of Chidi's line without a take.
4. **Hook length and wording.** Keep the fragment at 3.5 s. It names the topic in eight words and the caption reads as a headline. Fallback if `t10` fails either check in m8: a silent 3.5 s shot of the hotel list (`e20_wifi_eviltwin`, from `t09`) with the burned caption "Two networks. One hotel." (24) and no cast line, which also answers M3. Do not use the whole 9 s line.
5. **Which opening clip.** The W4 clip, 5.112 s, as the script has it. The rule fixes the wording and the batch shares it.
6. **"Also inside" as its own card.** Yes, a separate card, and these three chips: they are the episode's other three situations and each is sourced. The problem with the card is the line spoken over it, not the card (M1).
7. **Café, then hotel.** Accept the hotel. `e20_wifi_venue` has no look-alike in it (its second network is a different business, "The Daily Grind", `:192`), so opening on it would break T4. "The same trick somewhere else" is a selling point for an episode about working away, and v25 says "hotel" so picture and voice agree.

## Not checked

- No frame, take or voiced clip. Whether the hook clause sounds complete is unknown until `t10`.
- Gates for every replacement line are the worst-case formula, not measurements, and the 0.4 s added by M1 has not been put on the beat grid.
- Whether the `ca` chapter card accepts "Spot the fake" as a title-only card (same component as now, shorter text).
- The other no-seat scripts (ca11, ca17) were not read; the M1 variant is proposed for them on the strength of S3 alone.
