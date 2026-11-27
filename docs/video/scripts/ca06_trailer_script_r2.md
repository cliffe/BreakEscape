# ca06 trailer script, round 2, rev R1 (Texts and QR codes)

Status: script round 2, rev R1, 27 Nov 2026. A standalone re-script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`). Not voiced, not captured, not rendered. Length 71.56 s. Replaces `ca06_trailer_script.md` (round 1.1, voiced 23 Nov, shipped 25 Nov at 73.0 s; edit lists `ca06_trailer_r1.json` and `_r1_narrow.json`), which stays as the record of the earlier cut. Defaults in force until the owner answers: the fixed "The only..." line, spoken once, late; a text-only "Also inside:" row with no VO; caption size set in the edit layer; the episode's "authorised exercise" wording kept out of frame and logged under "Episode text changes requested".

**Thread (T3):** A QR code is a link you cannot read before you scan it: you send staff to one, then you find one taped to the car park barrier.

**The episode's own image (T9):** a parking notice with a sticker over its code, and a colleague standing in front of it asking if it is new. Builder footage is 5.45 s, under T9's 6 s; there is no research shot.

**First-half trick and defend-half item (T4):** first half, the learner writes as Facilities and tells Kaylee to "Scan the QR code on the parking notice" (`ca06_texts_and_qr/scenario.json.erb`:535). Defend half, the item opened is a parking code, "Staff car park: set up contactless payment", taped to the barrier and captioned Tarrowby Facilities (`:243-244`). Same trick: a parking code that claims to be from Facilities.

**The one lesson (T2):** narrator, v25: "Check where a code goes before you scan it." The episode says it at `ca06_texts_and_qr/scenario.json.erb`:413 ("On a notice, check where the code goes before you would scan it."), and the phone has a button for it, "Where does this code go?" (`public/break_escape/js/minigames/inbox-triage/triage-kinds.js:553`).

## What this round changes

1. Says what the threat is and what it is after (T1): a link you cannot read, after your card.
2. States one lesson (T2) and shows it being done: the phone reveals where the code goes.
3. Follows one thread, QR codes (T3). The texts go to the "Also inside" row. "Texts, notices and an email.", "You decide what to do with each." and "Then a colleague asks." are gone (T8, T7).
4. Opens the defend half on a parking code (T4). The shipped cut opened the canteen menu code; that code is now the hard choice (S6), because it is genuine.
5. Answers Zainab's question (T7): she asks if the notice is one of ours, and the next shot shows how to find out.
6. Does not claim the learner makes a QR code. In the episode they write one message that points at a code; the sticker line is told about scammers, in the third person (S3, T11).
7. Breaks every caption at 28 (M5), re-gates at 0.57 s a word with reserves (M3, M4), adds the "The only..." line (S4) and the "Also inside:" row (S5).

Rules followed: `docs/video/recipes/ca-trailer-rules.md`, every S, T, M and W rule; the R1 reviews beside this file go down the checks one by one. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca06_trailer_r1.json`: PeaceFolk "Gently Decaying", start 28.151 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 88.04 bpm, period 0.6815 s, offset 0. Only the lengths change. Cuts are on the beat grid: every shot is a whole number of beats of 0.6815 s.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 0.00–4.09 | 4.09 | hook | `t08_zainab_to_notice` 6.465–10.554 (NS): Zainab walks to the notice on the wall. Two timed captions, no speaker name | The topic as a colleague meets it: a notice nobody remembers | none | Zainab: "Is that new? I've not seen a parking notice up in here before." |
| 2 | 8 | 4.09–9.54 | 5.45 | open | `ca-open`: Texts and QR codes / Tarrowby Logistics | Brand and title | **v1** | none |
| 3 | 15 | 9.54–19.76 | 10.22 | define | New take `t11_parking_qr`: the phone, the notice "Staff car park: set up contactless payment" open, the code large in frame, the address not yet shown. Buttons out of frame | Says what a QR code is and what this one wants, over a QR code | **v20**, **v21** | none |
| 4 | 8 | 19.76–25.22 | 5.45 | sticker | `t07_notice_beat` 0.15–5.60 (NS): the notice on the wall, fixed camera, at 3x so the sticker over the code can be seen | How a fake code gets in front of staff: the attacker's side of a notice | **v22** | none |
| 5 | 5 | 25.22–28.62 | 3.41 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 6 | 8 | 28.62–34.08 | 5.45 | write | `t02_attack_run` 28.10–33.55: the message being written. The parking line is set as the shot opens and the scheme name fills 3.3 s in. The From line already reads Dev Acharya, Facilities | The learner's attack: send someone to a code | **v4**, **v4b** | none |
| 7 | 5 | 34.08–37.48 | 3.41 | lands | `t02_attack_run` 36.60–40.01: Send at 0.3 s; Kaylee's reply at 1.8 s: "Cheers Dev, scanning it now so I'm on the list." | It works: she scans | **v26** | none |
| 8 | 5 | 37.48–40.89 | 3.41 | defend | Chapter card, blue: "Now it's your phone" | Seats flip | **v23** | none |
| 9 | 8 | 40.89–46.34 | 5.45 | item | `t11_parking_qr`: the same notice, cropped to its heading, the line "Taped to the barrier at the staff car park entrance" and the code | The same trick, aimed at the viewer | **v24** | none |
| 10 | 8 | 46.34–51.79 | 5.45 | zainab_end | `t07_notice_beat` 10.59–16.04 (NS): Zainab at the notice. Two timed captions | The question a QR code leaves you with | none | Zainab: "This one says my parking permit needs renewing. Is it one of ours?" |
| 11 | 9 | 51.79–57.93 | 6.13 | reveal | `t11_parking_qr`: "Where does this code go?" is pressed 0.4 s in and the address appears: `tarrowby-parking.example/pay`. Buttons out of frame | The answer to Zainab, and the one lesson, shown being done | **v25** | none |
| 12 | 5 | 57.93–61.33 | 3.41 | choice | `t05_work_phone_runB` 16.60–20.01: the canteen menu code, "How was lunch? Rate this week's menu", with the verdict buttons in frame. Nothing pressed. No narrator (M9) | A second code, and a choice a careful person could get wrong: this one is real | none | none |
| 13 | 15 | 61.33–71.56 | 10.22 | close | `ca-close`: Texts and QR codes / "Also inside:" row on at 0.6 s / plate on at 6.8 s | The course claim, what else is inside, where to go | **v30**, **v31** | none |

Total 71.56 s = 105 beats x 0.6815 s. Hook 4.09 s (limit 5.0).

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | n/a | n/a | 4.704 measured | open, 4.19 | 8.89 | cut 9.54 | 0.65 | pass | 1.9 | 5.05 | voiced (`ca06/vo/Sulafat_v2/trim/v1.mp3`) |
| v20 | A QR code is a link you can't read first. | 10 | 0 | 5.70 | 4.95 | 5.700  | define, 9.74 | 15.44 | v21 at 15.84 | 0.40 | pass | 1.8 | 5.80 | **to voice** |
| v21 | This one wants your card details. | 6 | 0 | 3.42 | 2.97 | 3.420  | define, 15.84 | 19.26 | cut 19.76 | 0.50 | pass | 1.8 | 3.62 | **to voice** |
| v22 | Scammers stick their code over a real one. | 8 | 0 | 4.56 | 3.96 | 4.560  | sticker, 19.96 | 24.52 | cut 25.22 | 0.69 | pass | 1.8 | 4.95 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | attack, 25.42 | 27.82 | cut 28.62 | 0.81 | pass | 2.1 | 2.91 | voiced (`v2.mp3`) |
| v4 | Pretend to be Facilities. | 4 | 0 | n/a | n/a | 1.872 measured | write, 28.82 | 30.70 | v4b at 31.12 | 0.43 | pass | 2.1 | 2.00 | voiced (`v4.mp3`) |
| v4b | Ask her to scan the parking code. | 7 | 0 | n/a | n/a | 2.448 measured | write, 31.12 | 33.57 | cut 34.08 | 0.50 | pass | 2.9 | 2.65 | voiced (`v4b.mp3`) |
| v26 | Then send it to Kaylee. | 5 | 0 | 2.85 | 2.48 | 2.850  | lands, 34.28 | 37.13 | cut 37.48 | 0.36 | pass | 1.8 | 2.91 | **to voice** |
| v23 | Now it's your phone. | 4 | 0 | 2.28 | 1.98 | 2.280  | defend, 37.68 | 39.96 | cut 40.89 | 0.93 | pass | 1.8 | 2.91 | **to voice** |
| v24 | A code taped to the car park barrier. | 8 | 0 | 4.56 | 3.96 | 4.560  | item, 41.09 | 45.65 | cut 46.34 | 0.69 | pass | 1.8 | 4.95 | **to voice** |
| v25 | Check where a code goes before you scan it. | 9 | 0 | 5.13 | 4.46 | 5.130  | reveal, 51.99 | 57.12 | cut 57.93 | 0.80 | pass | 1.8 | 5.63 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 6.270  | close, 61.53 | 67.80 | v31 at 68.33 | 0.53 | pass | 1.8 | 6.50 | **to voice** |
| v31 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 1.710  | close, 68.33 | 70.04 | cut 71.56 | 1.51 | pass | 1.8 | 2.92 | **to voice** |

13 narrator lines: 9 to voice, 4 reused from cache. v20 to v26 are new ids. The cached v5 ("Send it to Kaylee.", 4 words in 1.320 s) runs at 3.03 words a second, over the 3.0 cap in M3, so v26 replaces it. The old v1b, v1c, v3, v3b, v5, v8a, v8b, v10, v10b and v11 clips are not used. v30 and v31 are shared with ca01 and ca02 and voiced once.

After voicing, measure each trimmed clip against "Max clip". **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).** Lines with under 0.50 s of gap on the governing read have a reserve written now:

| id | Reserve wording | Words | Governs (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|
| v20 | A QR code is a link you can't read. | 9 | 5.13 | 0.97 | "A QR code is a link\nyou can't read." (19, 15) |
| v26 | Send it to her. | 4 | 2.28 | 0.93 | "Send it to her." (15) |

No narrator line sits over a cast line (M9). Hook: Zainab's two lines run 0.15–0.89 and 1.51–3.58 s of a 4.09 s shot, 0.51 s before the cut. `zainab_end`: her lines run 0.35–3.48 and 3.68–4.60 s of 5.45, 0.85 s before the cut; the out (16.04) is 0.11 s before the take's `end` mark at 16.15. The `choice` shot is 3.41 s with no voice, under the 4 s limit in S1.

Where each line rests in the episode (T11); paths under `scenarios/`:

- **v1**: W4, shared opening line.
- **v20**: the topic line (T1), ten words. `ca06_texts_and_qr/scenario.json.erb`:413: "check where the code goes before you would scan it"; the phone hides the address until "Where does this code go?" is pressed.
- **v21**: `ca06_texts_and_qr/scenario.json.erb`:243, the code goes to `tarrowby-parking.example/pay`; the notice says "Scan to set up your vehicle and card"; `:417`: "one scan from a staff phone is a card number to drain or a work sign-in".
- **v22**: `ca06_texts_and_qr/scenario.json.erb`:1241: "A printed notice about staff parking permits. The code is on a sticker, stuck over whatever was printed there."; `:421`: "There was no new permit scheme. The sticker came down". Third person: the learner does not do this (S3).
- **v2**: the learner writes and sends one message (`ca06_texts_and_qr/scenario.json.erb`:700-719).
- **v4**: attacker's side, imperative (S2). The From line is Dev Acharya, Facilities (`ca06_texts_and_qr/scenario.json.erb`:467-486, `:511-515`).
- **v4b**: attacker's side, imperative (S2). `ca06_texts_and_qr/scenario.json.erb`:535 and `:565`.
- **v26**: attacker's side, imperative (S2). Target `mobile_staff`, Kaylee Dunford (`ca06_texts_and_qr/scenario.json.erb`:700-702); her reply at `:789` is on screen.
- **v23**: `ca06_texts_and_qr/scenario.json.erb`:157: "six things are waiting on your work phone".
- **v24**: `ca06_texts_and_qr/scenario.json.erb`:244: "Taped to the barrier at the staff car park entrance".
- **v25**: the lesson (T2). `ca06_texts_and_qr/scenario.json.erb`:413, and `:256`: "The code goes to tarrowby-parking.example. Tarrowby's own pages are on tarrowby.example".
- **v30**: the batch's fixed S4 line (`ca-trailer-rules.md` S4 and the brief's default). It is a claim about the course. All three episodes here have an attack the learner builds and sends, so it is also true of the episode. Same text in every trailer of the batch: voice it once and reuse the cached clip.
- **v31**: W3, exact string. Same text across the batch: voice once, reuse. Expect the address to read long (ca16 measured an address line 0.48 s over its estimate); the max clip column allows for it.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5). Narrator captions go in `vo[].caption` with `\n` (M7). Cast-line shots take `"caption_breaks": true`, `\n` in `lines[].text` and no `speaker` (M6). The pixel size of "small" is set in the edit layer, not here.

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13)
- v20: "A QR code is a link\nyou can't read first." (19, 21)
- v21: "This one wants\nyour card details." (14, 18)
- v22: "Scammers stick their code\nover a real one." (25, 16)
- v2: "First, you play\nthe attacker." (15, 13)
- v4: "Pretend to be Facilities." (25)
- v4b: "Ask her to scan\nthe parking code." (15, 17)
- v26: "Then send it to Kaylee." (23)
- v23: "Now it's your phone." (20)
- v24: "A code taped to the\ncar park barrier." (19, 17)
- v25: "Check where a code goes\nbefore you scan it." (23, 19)
- v30: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v31: "Learn on Hacktivity.co.uk." (26)
- hook (cast): "Is that new?" (12)
- hook (cast): "I've not seen a parking\nnotice up in here before." (23, 25)
- zainab_end (cast): "This one says my parking\npermit needs renewing." (24, 22)
- zainab_end (cast): "Is it one of ours?" (18)

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "Texts and QR codes" (18) / "Tarrowby Logistics" (18) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now it's your phone" (19) |
| close | `ca-close`, tagline on two lines | "Texts and QR codes" (18) / "Play the attack" (15) / "Learn to stop it" (16) / "Also inside:" (12) / "Learn on Hacktivity.co.uk" (25) |

**"Also inside:" row (S5, default form).** A text layer on the close card, on at 0.6 s, text only, never spoken and never burned into a take. In 9:16 the chips stack one to a line.

| Chip | Characters | In the episode |
|---|---|---|
| Parcel fee texts | 16 | `ca06_texts_and_qr/scenario.json.erb`:185-210, the £1.45 redelivery fee text (confirmed at `:208`) |
| 'New number' texts | 18 | `ca06_texts_and_qr/scenario.json.erb`:330-349, "it's Dermot, lost my old phone so this is my new number" (confirmed at `:348`) |
| Reporting to 7726 | 17 | `ca06_texts_and_qr/scenario.json.erb`:208 and `:411`: forward a scam text to 7726 (confirmed) |

Corner chips (edit-list text, none is a panel name):

- hook, sticker, zainab_end: `TARROWBY LOGISTICS` (18)
- define: `ON YOUR WORK PHONE` (18)
- write: `YOUR MESSAGE, AS FACILITIES` (27)
- lands: `HER REPLY` (9)
- item: `10:20 · STAFF CAR PARK` (22)
- reveal: `WHERE IT REALLY GOES` (20)
- choice: `AND THIS ONE?` (13)

Seat tabs: left `ATTACKER`, right `DEFENDER`. All three half labels are true here: the learner builds and sends the attack (S3). The title keeps "Texts"; the cut follows the QR half and the first two chips say the texts are in the episode. `'New number' texts` uses straight single quotes so the count holds in every font.

## Framing per aspect

Whole-multiple scales only (M1): 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. No push-ins, no animated scale. Centres are whole source pixels; where a centre is "from marks" the take logs the box and the edit rounds to a whole pixel.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook (`t08`) | zoom 2, cx 0.5 cy 0.48148 (960, 520 px), as r1 | zoom 1.125 | zoom 2 | Room shot; camera follows Zainab until 14.49, outside the window |
| sticker (`t07`) | zoom 3, centre on the notice from a frame grab (start from 520, 480 px) | zoom 1.6875, same centre | zoom 3, same centre | Fixed camera, static. If the sticker cannot be made out at 3x, use zoom 2 and let v22 carry it |
| zainab_end (`t07`) | zoom 2, cx 0.27083 cy 0.44444 (520, 480 px), as r1 | zoom 1.125 | zoom 2 | As the shipped `office` shot |
| write (`t02`; `t02b` 27.97–33.42) | zoom 2, cx 0.5 cy 0.37037 (960, 400 px) | zoom 0.5625 on `t02b` | zoom 1 on `t02b` | As r1 and r1_narrow. Keep the mail list's "Authorised exercise: Tarrowby Logistics" row out of the window |
| lands (`t02`; `t02b` 36.47–39.88) | zoom 2, cx 0.5 cy 0.25926 (960, 280 px) | zoom 0.5625 on `t02b` | zoom 1 on `t02b` | As r1 and r1_narrow |
| define, item, reveal (`t11`, `t11b`) | zoom 2, centre from the `card-box` mark | zoom 1.125 on `t11b` | zoom 2 on `t11b`, or 1 if the card is over 540 px tall | `define` centres on the code; `item` on the heading and the barrier line; `reveal` on the button and the address |
| choice (`t05_work_phone_runB`; `t05b` 15.60–19.01) | zoom 2, cx 0.55417 cy 0.30556 (1064, 330 px), moved down if the buttons are below the window | zoom 0.5625 on `t05b` | zoom 1 on `t05b` | As r1's `phone_card`. Frame-check that the verdict buttons are in the take at all; see Takes |

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new take hides any tally ("0 of N sorted"), shows no score, grade or debrief page, rests no cursor on an option unless the shot says so, and keeps the episode brief and any text reading "Authorised exercise" or "red team" out of the recorded panel area used by the shot. Record with `window.__test.throttleFps(20)` as the existing takes do. **Needs-stand check:** takes marked NS were recorded before the fix that changed where an NPC stands at a coffee machine, water cooler or drinks machine. Compare one frame of each NS window with the current build before the edit; if a background NPC stands somewhere else now, re-record that take so every shot of the room matches.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t08_zainab_to_notice` (NS) | hook | 6.465–10.554 | walk starts 6.15, arrives 8.16; lines 0.15–3.58 s of the shot (r1). The second bubble is at 10.99, after the out. Zainab has the thirst need and uses the drinks machine |
| `t07_notice_beat` (NS) | sticker | 0.15–5.60 | fixed camera; the first bubble is marked at 5.63. Check the last frame; if the bubble shows, end at 5.50 and hold the last frame 0.10 s |
| `t07_notice_beat` (NS) | zainab_end | 10.59–16.04 | second bark audio from 10.69, 4.8 s; take `end` at 16.15 |
| `t02_attack_run`, `t02b` | write | 28.10–33.55 | pretext set 28.04, scheme slot 31.44; the ask is set at 33.58, just after the out |
| `t02_attack_run`, `t02b` | lands | 36.60–40.01 | send 36.93, landed 38.43, mail closes 40.09 |
| `t05_work_phone_runB`, `t05b` | choice | 16.60–20.01 | canteen card geometry logged at 16.49, held to 22.02 |

Cached VO reused: v1, v2, v4, v4b in `~/video-takes-local/ca06/vo/Sulafat_v2/trim/`.

Not used: `t04_chidi_flip` (his line says "take the other seat"), `t05_work_phone_runA`, `t10_fatima_drinks` (NS).

### New takes

| Take | Entry state | What it records | Marks |
|---|---|---|---|
| `t11_parking_qr` and `t11b_parking_qr_narrow` (bezel as `t05b`) | As `t05_work_phone_runB` (copy its script; same entry) | Open row 3, "Staff car park: set up contactless payment". Hold the card 11.0 s with the address hidden and the pointer off the panel (define 10.22 s; item reuses 5.45 s of the same hold). Press "Where does this code go?"; hold 7.0 s with the address showing (reveal 6.13 s, the press 0.4 s in). Press no verdict. Hide the tally with `visibility: hidden` | `list`, `row_open`, `card-box`, `qr-box`, `location-box`, `where-press`, `address-box`, `frame:address-shown`, `end` |
| `t12_canteen_choice` and `t12b` (only if needed) | As `t05_work_phone_runB` | Needed only if the frame check shows the verdict buttons are not on screen in `t05_work_phone_runB` 16.60–20.01. Open row 4, the canteen code; do not press "Where does this code go?"; rest the pointer near the buttons and hold 4.5 s | `card-box`, `buttons-box`, `pointer-rest`, `end` |

## Notes for the edit

- `define` and `item` use the same held card with different crops, as ca16 uses one take for several shots. `define` is voiced end to end with one 0.4 s breath.
- `sticker` is a static wall for 5.45 s with v22 across it. If the frame check shows Zainab already walking in, that is fine; no bubble and no speech may be in the window.
- `lands` shows Kaylee's reply. The narrator does not describe it; her words do the work.
- `reveal` shows the address `tarrowby-parking.example/pay`. A `.example` address cannot be visited or lifted.
- `choice` is the genuine canteen code. Nothing in the trailer says it is genuine; the chip only asks. The buttons are on screen, so no narrator (M9).
- Close card: title at 0, "Also inside:" row at 0.6 s, plate at 6.8 s with v31.
- Never on screen: a score, tally, grade or debrief page; the episode brief; the seeded "Authorised exercise" email; Chidi's welcome line.

## Owner questions

1. **The definition.** "A QR code is a link you can't read first." then "This one wants your card details." Keep, or change a word?
2. **The sticker line.** "Scammers stick their code over a real one." is told in the third person over the notice in the room, because the learner's own attack is a message, not a sticker. It is the only attacker line the learner does not act out. Keep it, or cut the 5.45 s and give the time to the write shot?
3. **One thread.** The trailer is all QR codes, and the three texts appear only as "Also inside" chips, though the title is "Texts and QR codes". Agreed, or should one text (the parcel fee) get a shot?
4. **The last choice is the genuine code.** The canteen menu code is real, and the cut leaves the viewer on it with the chip `AND THIS ONE?`. Is that the right last picture, or should the buttons sit over the parking code?
5. **The shipped cut.** ca06 r1.1 was exported on 25 Nov. This script replaces it; confirm the old finals are withdrawn when the new ones land (rules doc, open question 4).
6. **"The only..." over the close card** (10.22 s, building). Same question as ca01 and ca02.

## Episode text changes requested

No scenario or ink file is edited by this script. Rows 1 to 3 are the wording the trailer keeps out of frame; row 4 is a mismatch found while checking claims.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | `ca06_texts_and_qr/scenario.json.erb:5` and `:397`; `_defend/scenario.json.erb:306` | "You're on an authorised exercise at Tarrowby Logistics ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the scammer: ..." | Logged, open |
| 2 | `scenario.json.erb:365`, `:616-617`; `_defend:293` | `scopeNote` and the seeded email "Authorised exercise: Tarrowby Logistics" / "In scope: ..." | As row 1. Kept out of every window | Logged, open |
| 3 | `ink/chidi_okeke.ink:52` and `:50` | "Welcome to the Tarrowby exercise."; "Now take the other seat" | As row 1; neither line is used | Logged, open |
| 4 | `scenario.json.erb:535` and `:668` against `:1096` and `:243` | The learner's message is about registering for the YardPass scheme; Zainab's notice says her permit "needs renewing"; the phone's barrier code is about contactless payment | Three parking stories in one episode. The trailer calls all of them "the parking code" and names none. Consider one story in the episode | Requested, open; does not block |

## R1 dispositions

| Review | Finding | Disposition |
|---|---|---|
| timing | Major: cached v5 runs at 3.03 words a second, over the M3 cap | Fixed: new line v26 'Then send it to Kaylee.' with a reserve |
| timing | Minor: v30 to v31 gap 0.43 s | Fixed: v31 starts at 7.0 s, gap 0.53 s |
| sell | Minor: three parking stories (YardPass, permit renewal, contactless payment) sit under one phrase | Kept in the trailer, which names none; logged as episode text row 4 |
| sell | Minor: 'This one wants your card details.' is said about 30 s before the notice comes back as the defend item | Kept: the code is on screen under the line, and `item` then places it |
| sell | Minor: the title says Texts and no text message is shown | Kept; owner question 3 |
