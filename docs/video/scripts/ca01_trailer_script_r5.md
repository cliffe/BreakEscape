# ca01 trailer script, round 5, rev R1 (Invoice fraud)

Status: script round 5, rev R1, 27 Nov 2026. A standalone re-script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`). Not voiced, not captured, not rendered. Length 72.50 s. Replaces `ca01_trailer_script.md` (round 4, 73.1 s; edit lists `ca01_trailer_r1.json` and `_r2.json`), which stays as the record of the earlier cut. Defaults in force until the owner answers: the fixed "The only..." line, spoken once, late; a text-only "Also inside:" row with no VO; caption size set in the edit layer; the episode's "authorised exercise" wording kept out of frame and logged under "Episode text changes requested".

**Thread (T3):** A supplier's email says their bank account has changed: you write that email, then you sit where it lands and decide whether to pay.

**The episode's own image (T9):** the email builder with the supplier's real name and address on the From line and a real invoice number in the body. The builder is this episode's picture, so T9's 6 s cap applies to the research shot only (3.5 s).

**First-half trick and defend-half item (T4):** first half, the learner writes a bank-change email as the supplier (`pretext_bank_change`, `ca01_invoice_fraud/scenario.json.erb`:509). Defend half, the item opened is a bank-change email from a supplier, "Our bank details have changed (no rush)" (`ca01_invoice_fraud/scenario.json.erb`:240). Same trick; the defend copy drops the hurry.

**The one lesson (T2):** Adaeze, in the episode's own words: "Ring the person back on a number you already hold before you change who gets paid, and the wrong account never sees a penny." (`ca01_invoice_fraud/ink/adaeze_okafor.ink:35`). No other line states a defence.

## What this round changes

1. Defines the topic in two sentences over the email itself (T1): what arrives, and what it costs. "This episode: invoice fraud." is gone.
2. Opens on the topic (T6): the bank-change email arriving. Gwen's "Some real traps in there lately." is dropped.
3. Drops "It landed." (T8). The reply from Adaeze is on screen and the narrator says what she does.
4. Opens the calm bank change in the defend half (S6), not the pushy one. "New bank details, and a rush?" contradicted the item the episode is proudest of and is gone (T11).
5. States one lesson, in Adaeze's voice, and says what this episode adds to "ring back": the request comes from a supplier (T10, lines v20 and v4).
6. Re-gates every line at 0.57 s a word and writes reserves (M3, M4). Whole-multiple scales replace 1.05, 1.25, 1.4 and 1.6 and the two push-ins (M1).
7. Adds the "The only..." line (S4) and the "Also inside:" row (S5).

Rules followed: `docs/video/recipes/ca-trailer-rules.md`, every S, T, M and W rule; the R1 reviews beside this file go down the checks one by one. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca01_trailer_r2.json`: PeaceFolk "Guitar Motif", start 19.758 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 120 bpm, period 0.5 s, offset 0. Only the lengths change. Cuts are on the beat grid: every shot is a whole number of beats of 0.5 s.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 0.00–3.00 | 3.00 | hook | New take `t07_calm_item`: the payments inbox, six unread rows; the row "Our bank details have changed (no rush)" is clicked 0.8 s in and the email opens. No tally. The click and the open carry the take's own sounds | The topic, as the first picture: the email arrives | none | none (game sound only) |
| 2 | 11 | 3.00–8.50 | 5.50 | open | `ca-open`: Invoice fraud / Brightwell Foods | Brand and title | **v1** | none |
| 3 | 23 | 8.50–20.00 | 11.50 | define | `t07_calm_item`, the open email, two crops of one hold: sender and subject for v20, then the body lines about the new account for v21. Verdict buttons out of frame | Says what invoice fraud is and what it costs, over the thing itself | **v20**, **v21** | none |
| 4 | 6 | 20.00–23.00 | 3.00 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 5 | 7 | 23.00–26.50 | 3.50 | research | `t02_attack_run` 9.9–13.4: Brightwell's own suppliers page, the Harlow Packaging line noted at 2.0 s | Where the attacker gets the supplier's name | **v3** | none |
| 6 | 13 | 26.50–33.00 | 6.50 | build | `t02_attack_run` 29.8–36.3: the email being written. The sender's address lands 2.4 s in, the invoice number 6.0 s in | The episode's own image: a forged supplier email with real details | **v4**, **v4b** | none |
| 7 | 4 | 33.00–35.00 | 2.00 | send | `t02_attack_run` 38.3–40.3: Send pressed 0.5 s in | The attack goes | **v5** | none |
| 8 | 10 | 35.00–40.00 | 5.00 | reply | New take `t06_attack_reply`: Adaeze's reply held on screen: "Thanks Derek, I'll get the payee details updated before we run payment." | The consequence, in the victim's own polite words | **v22** | none |
| 9 | 7 | 40.00–43.50 | 3.50 | defend | Chapter card, blue: "Now it lands on you" | Seats flip; the same trick is now aimed at the viewer | **v23** | none |
| 10 | 17 | 43.50–52.00 | 8.50 | calm | `t07_calm_item`: the Pennine Oat Mills email, cropped to sender, subject and body. Buttons out of frame | The same trick with the pressure taken out | **v24**, **v25** | none |
| 11 | 6 | 52.00–55.00 | 3.00 | choice | `t07_calm_item`: the same email with Trust, Report, Delete and Verify in frame. The pointer drifts towards Trust and stops. Nothing is pressed. No narrator (M9) | A choice a careful person could get wrong | none | none |
| 12 | 15 | 55.00–62.50 | 7.50 | lesson | `t05_adaeze_end` 14.65–22.15 (NS): Adaeze, chat view. Three timed captions; the game's subtitle bar masked (M11) | The one lesson, from the finance manager | none | Adaeze: "Ring the person back on a number you already hold before you change who gets paid, and the wrong account never sees a penny." |
| 13 | 20 | 62.50–72.50 | 10.00 | close | `ca-close`: Invoice fraud / "Also inside:" row on at 0.6 s / plate "Learn on Hacktivity.co.uk" on at 6.8 s | The course claim, what else is in the episode, where to go | **v30**, **v31** | none |

Total 72.50 s = 145 beats x 0.5 s. Hook 3.00 s (limit 5.0).

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | n/a | n/a | 5.112 measured | open, 3.05 | 8.16 | cut 8.50 | 0.34 | pass | 1.8 | 5.15 | voiced (`ca01/vo_v2/trim/v1.mp3`) |
| v20 | An email says your supplier's bank account has changed. | 9 | 0 | 5.13 | 4.46 | 5.130  | define, 8.70 | 13.83 | v21 at 14.20 | 0.37 | pass | 1.8 | 5.20 | **to voice** |
| v21 | Pay the new account, and the money is gone. | 9 | 1 | 5.13 | 4.75 | 5.130  | define, 14.20 | 19.33 | cut 20.00 | 0.67 | pass | 1.8 | 5.50 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | attack, 20.20 | 22.60 | cut 23.00 | 0.40 | pass | 2.1 | 2.50 | voiced (`vo_v2/trim/v2.mp3`) |
| v3 | Their own website names the supplier. | 6 | 0 | n/a | n/a | 2.496 measured | research, 23.20 | 25.70 | cut 26.50 | 0.80 | pass | 2.4 | 3.00 | voiced (`v3.mp3`) |
| v4 | Write the email as the supplier. | 6 | 0 | n/a | n/a | 2.448 measured | build, 26.70 | 29.15 | v4b at 29.70 | 0.55 | pass | 2.5 | 2.70 | voiced (`v4.mp3`) |
| v4b | Real details make it harder to spot. | 7 | 0 | n/a | n/a | 2.712 measured | build, 29.70 | 32.41 | cut 33.00 | 0.59 | pass | 2.6 | 3.00 | voiced (`v4b.mp3`) |
| v5 | Then send it. | 3 | 0 | n/a | n/a | 1.104 measured | send, 33.20 | 34.30 | cut 35.00 | 0.70 | pass | 2.7 | 1.50 | voiced (`v5.mp3`) |
| v22 | She thanks you, and updates the account. | 7 | 1 | 3.99 | 3.76 | 3.990  | reply, 35.20 | 39.19 | cut 40.00 | 0.81 | pass | 1.8 | 4.50 | **to voice** |
| v23 | Now it lands on you. | 5 | 0 | 2.85 | 2.48 | 2.850  | defend, 40.20 | 43.05 | cut 43.50 | 0.45 | pass | 1.8 | 3.00 | **to voice** |
| v24 | It's polite. It says no rush. | 6 | 1 | 3.42 | 3.27 | 3.420  | calm, 43.70 | 47.12 | v25 at 48.10 | 0.98 | pass | 1.8 | 4.10 | **to voice** |
| v25 | The address is one hyphen out. | 6 | 0 | 3.42 | 2.97 | 3.420  | calm, 48.10 | 51.52 | cut 52.00 | 0.48 | pass | 1.8 | 3.60 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 6.270  | close, 62.70 | 68.97 | v31 at 69.50 | 0.53 | pass | 1.8 | 6.50 | **to voice** |
| v31 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 1.710  | close, 69.50 | 71.21 | cut 72.50 | 1.29 | pass | 1.8 | 2.70 | **to voice** |

14 narrator lines: 8 to voice, 6 reused from cache. v20 to v25 are new ids; the old v1b, v1c, v6, v8a, v8b, v9 and v10 clips are not used. v30 and v31 are the same text in ca01, ca02 and ca06, so they are voiced once.

After voicing, measure each trimmed clip against "Max clip". **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).** Lines with under 0.50 s of gap on the governing read have a reserve written now:

| id | Reserve wording | Words | Governs (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|
| v20 | An email says your supplier has changed bank. | 8 | 4.56 | 0.94 | "An email says your\nsupplier has changed bank." (18, 26) |
| v23 | Now it's your inbox. | 4 | 2.28 | 1.02 | "Now it's your inbox." (20) |
| v25 | One hyphen is wrong. | 4 | 2.28 | 1.62 | "One hyphen is wrong." (20) |

No narrator line sits over a cast line (M9). Adaeze's line runs 14.946–21.722 in the take (6.776 s): with the in at 14.65 it starts 0.30 s into the shot and ends at 7.07 s of 7.50, 0.43 s before the cut. The `choice` shot before it is 3.0 s with no voice, under the 4 s limit in S1. The hook is 3.0 s with game sound only.

Where each line rests in the episode (T11); paths under `scenarios/`:

- **v1**: W4, shared opening line.
- **v20**: the topic line (T1) and the T10 line: the request comes from a supplier. `ca01_invoice_fraud/scenario.json.erb`:240 (subject "Our bank details have changed (no rush)"), `:509` (the attack template).
- **v21**: `ink/adaeze_okafor.ink:37`: "the run paid the account it named, not Harlow ... the money was gone that same afternoon".
- **v2**: the attack stage is real: `ca01_invoice_fraud/scenario.json.erb`:350-357, one email built and sent.
- **v3**: `ca01_invoice_fraud/scenario.json.erb`:636-647, the suppliers page names Harlow Packaging and Derek Mason.
- **v4**: attacker's side, imperative (S2). `ca01_invoice_fraud/scenario.json.erb`:487-503, the From line takes the supplier contact's name and address.
- **v4b**: `ca01_invoice_fraud/scenario.json.erb`:764: "The From line carries Derek Mason's real Harlow address, so it reads as the supplier she trusts"; the invoice number is the open one from `:649-659`.
- **v5**: attacker's side, imperative (S2). One message, `maxMessages: 1` (`ca01_invoice_fraud/scenario.json.erb`:370).
- **v22**: `ca01_invoice_fraud/scenario.json.erb`:776, the reply on screen: "Thanks Derek, I'll get the payee details updated before we run payment."
- **v23**: the episode's own heading, `ca01_invoice_fraud/scenario.json.erb`:380 `flipHeading`.
- **v24**: `ca01_invoice_fraud/scenario.json.erb`:240 subject "(no rush)" and the body's "there's no rush at all"; `:266` says the calm tone does the work the urgency did.
- **v25**: `ca01_invoice_fraud/scenario.json.erb`:265: "Pennine's real domain is pennineoatmills.example; this one puts a hyphen between pennine and oatmills."
- **v30**: the batch's fixed S4 line (`ca-trailer-rules.md` S4 and the brief's default). It is a claim about the course. All three episodes here have an attack the learner builds and sends, so it is also true of the episode. Same text in every trailer of the batch: voice it once and reuse the cached clip.
- **v31**: W3, exact string. Same text across the batch: voice once, reuse. Expect the address to read long (ca16 measured an address line 0.48 s over its estimate); the max clip column allows for it.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5). Narrator captions go in `vo[].caption` with `\n` (M7). Cast-line shots take `"caption_breaks": true`, `\n` in `lines[].text` and no `speaker` (M6). The pixel size of "small" is set in the edit layer, not here.

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13)
- v20: "An email says your\nsupplier's bank account\nhas changed." (18, 23, 12)
- v21: "Pay the new account,\nand the money is gone." (20, 22)
- v2: "First, you play\nthe attacker." (15, 13)
- v3: "Their own website\nnames the supplier." (17, 19)
- v4: "Write the email\nas the supplier." (15, 16)
- v4b: "Real details make it\nharder to spot." (20, 15)
- v5: "Then send it." (13)
- v22: "She thanks you, and\nupdates the account." (19, 20)
- v23: "Now it lands on you." (20)
- v24: "It's polite.\nIt says no rush." (12, 16)
- v25: "The address is\none hyphen out." (14, 15)
- v30: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v31: "Learn on Hacktivity.co.uk." (26)
- lesson (cast): "Ring the person back\non a number you already hold" (20, 28)
- lesson (cast): "before you change\nwho gets paid," (17, 14)
- lesson (cast): "and the wrong account\nnever sees a penny." (21, 19)

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "Invoice fraud" (13) / "Brightwell Foods" (16) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now it lands on you" (19) |
| close | `ca-close`, tagline on two lines | "Invoice fraud" (13) / "Play the attack" (15) / "Learn to stop it" (16) / "Also inside:" (12) / "Learn on Hacktivity.co.uk" (25) |

**"Also inside:" row (S5, default form).** A text layer on the close card, on at 0.6 s, text only, never spoken and never burned into a take. In 9:16 the chips stack one to a line.

| Chip | Characters | In the episode |
|---|---|---|
| Look-alike addresses | 20 | `ca01_invoice_fraud/scenario.json.erb`:170, `accounts@brightwel1foods.example`, a 1 for an l (confirmed) |
| Fake requests from the boss | 27 | `ca01_invoice_fraud/scenario.json.erb`:273-281, the chief executive's name on a personal address, "Need this paid today" (confirmed) |
| A bank change done right | 24 | `ca01_invoice_fraud/scenario.json.erb`:309-317, Marsh End Eggs: the change Adaeze rang to confirm before saving (confirmed) |

Corner chips (edit-list text, none is a panel name):

- hook, define: `THE PAYMENTS INBOX` (18)
- research: `THEIR OWN WEBSITE` (17)
- build: `YOUR EMAIL, AS THE SUPPLIER` (27)
- reply: `HER REPLY` (9)
- calm: `11:30 · NO RUSH` (15)
- choice: `WHAT WOULD YOU DO?` (18)
- lesson: `BRIGHTWELL FOODS` (16)

Seat tabs: left `ATTACKER`, right `DEFENDER`. All three half labels are true here: the learner builds and sends the attack (S3). "Look-alike addresses" names a topic the cut touches in v25; it is not the featured lesson (ring back), so it passes S5, and the 1-for-l item it points to is a different email from the one shown. The old tagline "Play the attack · Learn to stop it" is 33 characters on one line, so the close card breaks it in two.

## Framing per aspect

Whole-multiple scales only (M1): 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. No push-ins, no animated scale. Centres are whole source pixels; where a centre is "from marks" the take logs the box and the edit rounds to a whole pixel.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook, define, calm, choice (`t07`, narrow `t07n` for 9:16 and 1:1) | zoom 2, centre from the take's `card-box` mark | zoom 1.125 on `t07n` | zoom 2 on `t07n`, or 1 if the card is taller than 540 px | `define` and `calm` use the same crop rule: top of the card to the last body line. `choice` moves the centre down so the four buttons are inside; it is the only crop with buttons |
| research, build, send (`t02`; `t06n` for 9:16 and 1:1) | zoom 2; start from the r2 centres (research cx 0.503, build cx 0.5 cy 0.4, send cx 0.36 cy 0.4) and round to whole pixels | zoom 1.125 on `t06n` | zoom 2 on `t06n` | The r2 list ran these at 1.25, 1.05 and 1.4 with two push-ins; all of that goes. If the builder does not fit a 960 px window, use zoom 1. Keep the mail list's "Authorised exercise: Brightwell Foods" row out of the window |
| reply (`t06`, `t06n`) | zoom 2, centre on the reply's box from marks | zoom 1.125 | zoom 2 | Only the reply and the sent email's subject in frame |
| lesson (`t05`) | zoom 1, cx 0.5 cy 0.5 | zoom 1.125, centre on the portrait | zoom 1 | Chat view: lowest scale that keeps Adaeze and the caption (M2) |

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new take hides any tally ("0 of N sorted"), shows no score, grade or debrief page, rests no cursor on an option unless the shot says so, and keeps the episode brief and any text reading "Authorised exercise" or "red team" out of the recorded panel area used by the shot. Record with `window.__test.throttleFps(20)` as the existing takes do. **Needs-stand check:** takes marked NS were recorded before the fix that changed where an NPC stands at a coffee machine, water cooler or drinks machine. Compare one frame of each NS window with the current build before the edit; if a background NPC stands somewhere else now, re-record that take so every shot of the room matches.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t02_attack_run` | research | 9.9–13.4 | `note-harlow` at 11.93; browser open from 5.69 to 17.91 |
| `t02_attack_run` | build | 29.8–36.3 | slots land at 28.57, 32.23 and 35.82; `send` is at 38.84, so the window stops 2.5 s short of it |
| `t02_attack_run` | send | 38.3–40.3 | `send` 38.84, `landed` 38.88. Frame-check that the result panel shows no score or factor ticks; if it does, end the window at 39.6 and hold the last clean frame |
| `t05_adaeze_end` (NS) | lesson | 14.65–22.15 | A3 line 14.946–21.722; chat closes at 22.36. Recorded on the caught branch (`kit_key_caught`). Background staff (Gwen, Agnieszka) use the coffee machine and cooler in this room |

Cached VO reused: v1, v2, v3, v4, v4b, v5 in `~/video-takes-local/ca01/vo_v2/trim/`.

Not used: `t01_gwen_hook` (NS; Gwen has the caffeine need), `t03_adaeze_flip` (her line says "the other seat at the kiosk"), `t04_payments_inbox` (opens the pushy item and hovers all four buttons), `zprobe`.

### New takes

| Take | Entry state | What it records | Marks |
|---|---|---|---|
| `t06_attack_reply` and `t06n_attack_reply_narrow` (bezel 520 px) | Fresh game on `ca01_invoice_fraud`, as `t02_attack_run`; copy its script | The same run as `t02`. After `reply-in`, hold the reply 6.0 s before closing mail (`t02` closes it after 0.87 s). The narrow take also supplies research, build and send for 9:16 and 1:1 | As `t02`, plus `reply-box`, `frame:reply-held`, `reply-hold-end` |
| `t07_calm_item` and `t07n_calm_item_narrow` | As `t04_payments_inbox` (copy its script; same entry) | List held 1.5 s; click row 4, Pennine Oat Mills, "Our bank details have changed (no rush)"; hold the open card 13 s with the pointer off the panel; then move the pointer to rest just left of Trust and hold 4.0 s. Press nothing. Hide the tally with `visibility: hidden` | `list-up`, `row_boxes`, `click-calm`, `card-open`, `card-box`, `body-box`, `buttons-box`, `pointer-rest`, `end` |

`t07` feeds four shots: hook (list, click, open: from 0.8 s before `click-calm`, 3.0 s), define (11.5 s of the 13 s hold, two crops), calm (8.5 s of the same hold; the edit may reuse frames of a static card) and choice (3.0 s of the last hold).

## Notes for the edit

- `define` and `calm` show the same email on purpose: the viewer meets it cold, writes one like it, then meets it again knowing what it is. Do not swap `define` for the pushy item.
- `define` is one hold of 11.5 s with a crop change at v21 (5.7 s in); no stretch of it is unvoiced for more than 0.6 s.
- The body of the Pennine email is short and names no real bank; it may be readable. Do not show the account digits at a size a viewer could copy; crop above them if the take shows any.
- `choice` is silent by rule M9. Keep the music up. The pointer stops near Trust and does not press: the shot asks the question.
- v25 names the tell and Adaeze gives the defence. They are one argument: you would not spot a hyphen, so ring.
- Close card: title at 0, "Also inside:" row at 0.6 s, plate at 6.8 s with v31. It never holds more than 6.2 s without a change.
- `.srt`: one cue per narrator line and three for Adaeze.
- Never on screen: a score, tally, grade or debrief page; the episode brief; the seeded "Authorised exercise" email; the Red flags counter if the crop can lose it.

## Owner questions

1. **Hook with no voice.** The trailer opens on the email arriving (3.0 s, game sound only), because no cast bark in ca01 is short and about bank details. The alternative is Gwen's "Someone caught that bank change." (`_office_kit/ink/gwen_pritchard_ambient.ink:44`), which needs a new take, cuts her line after its first sentence and is a coffee-machine NPC. Keep the silent hook?
2. **The calm item.** The defend half shows only the polite "no rush" email, and v25 gives away its tell (the hyphen). Under S7 that is allowed. Is naming the tell right, or should the line stop at "It's polite. It says no rush." and leave the address for the learner?
3. **"The only..." over the close card.** v30 and v31 run over a 10 s close card that builds (title, "Also inside", plate). The other choice is v30 over a held shot of the finished forged email, which needs 7 s of static builder from `t06`. Card or footage?
4. **"Also inside" chips.** "Look-alike addresses", "Fake requests from the boss", "A bank change done right". The rules doc also offered "Calm requests, no rush" (now the featured item) and "Urgent payment requests". Change any?
5. **Old clips.** Six round-4 clips are reused and eight are dropped. Eight lines go to voicing (six for ca01, plus v30 and v31 once for the batch). Agreed?

## Episode text changes requested

No scenario or ink file is edited by this script. Rows 1 to 4 are the "authorised exercise" and "red team" wording the trailer keeps out of frame; they are logged for the owner's batch decision (rules doc, open question 2) and do not block the trailer.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | `ca01_invoice_fraud/scenario.json.erb:5` and `:379`; `_defend/scenario.json.erb:336` | "You're on an authorised exercise at Brightwell Foods ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the scammer: ..." | Logged, open |
| 2 | `scenario.json.erb:349`; `_defend:323` (`scopeNote`) | "Authorised exercise at Brightwell Foods ... In scope: ..." | As row 1 | Logged, open |
| 3 | `scenario.json.erb:592-593` (seeded email) | Subject "Authorised exercise: Brightwell Foods" | As row 1. Kept out of every window | Logged, open |
| 4 | `ink/adaeze_okafor.ink:49` and `:47` | "Welcome to the Brightwell exercise ... write one email as the red team"; "take the other seat at the kiosk" | As row 1; neither line is used | Logged, open |

## R1 dispositions

| Review | Finding | Disposition |
|---|---|---|
| timing | Major: v24 was 'This one is polite. It says no rush.', 8 words, 4.56 s; it ran 0.16 s into v25 | Fixed: v24 is now 'It's polite. It says no rush.' (6 words) |
| timing | Minor: v20 has 0.37 s to v21 and had no reserve | Fixed: reserve written |
| timing | Minor: v30 had 0.43 s to v31; v30 is the fixed line and cannot take a reserve | Fixed: v31 starts 0.1 s later (7.0 s into the card), gap 0.53 s; plate on at 6.8 s |
| sell | Minor: the hook has no voice | Kept; owner question 1 |
| sell | Minor: v25 names a tell one shot before the lesson and could be heard as a second lesson | Kept: a tell is not a defence, and the edit note says how the two join; owner question 2 |
| sell | Minor: v22 says she 'updates the account'; the reply on screen is a promise to | Kept: `ink/adaeze_okafor.ink:37` confirms the details went onto the supplier file |
