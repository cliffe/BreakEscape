# ca01 trailer script, round 6 (Invoice fraud)

Status: script round 6, 27 Nov 2026. A standalone script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`). Not voiced, not captured, not rendered. Length 70.00 s. Replaces `ca01_trailer_script_r5.md` (72.50 s). Defaults in force until the owner answers: the fixed "The only..." line, spoken once over the close and shown on the close card; a text-only "Also inside:" chip row with no VO; caption size set in the edit layer. The episode's "authorised exercise" and "red team" wording is kept out of every frame and the trailer uses none of it.

**Thread (T3):** A supplier's email says their bank account has changed: you write that email, then you sit where it lands and decide whether to pay.

**The episode's own image (T9):** the email builder with the supplier's real name and address on the From line and a real invoice number in the body. The builder is this episode's picture, so T9's 6 s cap applies to the research shot only (3.5 s).

**First-half trick and defend-half item (T4):** first half, the learner writes a bank-change email as the supplier (`pretext_bank_change`, `ca01_invoice_fraud/scenario.json.erb`:509). Defend half, the item opened is a bank-change email from a supplier, "Our bank details have changed (no rush)" (`:240`). Same trick; the defend copy drops the hurry.

**The one lesson (T2):** Adaeze, in the episode's own words: "Ring the person back on a number you already hold before you change who gets paid, and the wrong account never sees a penny." (`ca01_invoice_fraud/ink/adaeze_okafor.ink:35`). No other line states a defence.

## What this round changes

1. The topic line is spoken over a 5 s hook, and `define` is cut from 11.5 s to 6.5 s. "You play the attacker" lands at 17.0 s (r5: 20.0 s). No shot is silent except `choice`.
2. The second topic line now says the email is a fake.
3. `define` and `calm` are cropped at zoom 3 in 16:9, and the take hides the verdict buttons, the "0 of 6 sorted" line and the "Phish stopped for the team" bar.
4. The close card is built from the new `CaClose` fields: the "The only..." line and the "Also inside:" chips in stage 1, the two-line tagline and the plate in stage 2.
5. The attack run is re-recorded (`t08`), because frames of `t02_attack_run` show "Send as: Red-team analyst" in the builder and the "It landed. They acted on it." panel with its ticks straight after Send. `t02` is no longer used.
6. New take ids are `t07` and `t08`: `tools/video/takes/ca01/t06_payments_verify.mjs` already exists.
7. v24, v25 and four corner chips are reworded; one "Also inside" chip is swapped.

Rules followed: every S, T, M and W rule in the rules file. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca01_trailer_r2.json`: PeaceFolk "Guitar Motif", start 19.758 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 120 bpm, period 0.5 s, offset 0. Cuts are on the beat grid: every shot is a whole number of beats of 0.5 s.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 10 | 0.00–5.00 | 5.00 | hook | `t07_calm_item` from 0.8 s before `click-calm`: the payments inbox, six unread rows; the row "Our bank details have changed (no rush)" is clicked and the email opens, then holds 4.2 s. The click keeps the take's own sound | The topic as the first picture and the first words | **v20** | none |
| 2 | 11 | 5.00–10.50 | 5.50 | open | `ca-open`: Invoice fraud / Brightwell Foods | Brand and title | **v1** | none |
| 3 | 13 | 10.50–17.00 | 6.50 | define | `t07_calm_item`, the open email, one crop: the body lines that give the new account | What it costs, over the thing itself | **v21** | none |
| 4 | 6 | 17.00–20.00 | 3.00 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 5 | 7 | 20.00–23.50 | 3.50 | research | `t08_attack_run`: Brightwell's own suppliers page, the Harlow Packaging line noted 2.0 s in | Where the attacker gets the supplier's name | **v3** | none |
| 6 | 13 | 23.50–30.00 | 6.50 | build | `t08_attack_run`: the email being written. The sender's address lands 2.4 s in, the invoice number 6.0 s in | The episode's own image: a forged supplier email with real details | **v4**, **v4b** | none |
| 7 | 4 | 30.00–32.00 | 2.00 | send | `t08_attack_run`: the pointer goes to Send and presses it 1.9 s in. The cut is on the press | The attack goes | **v5** | none |
| 8 | 10 | 32.00–37.00 | 5.00 | reply | `t08_attack_run`: Adaeze's reply open and held: "Thanks Derek, I'll get the payee details updated before we run payment." | The consequence, in the victim's own polite words | **v22** | none |
| 9 | 7 | 37.00–40.50 | 3.50 | defend | Chapter card, blue: "Now it lands on you" | Seats flip; the same trick is now aimed at the viewer | **v23** | none |
| 10 | 18 | 40.50–49.50 | 9.00 | calm | `t07_calm_item`: the Pennine Oat Mills email, cropped to the subject, the From line and the first body lines | The same trick with the pressure taken out | **v24**, **v25** | none |
| 11 | 6 | 49.50–52.50 | 3.00 | choice | `t07_calm_item`: the same email with Trust, Report, Delete and Verify in frame. The pointer drifts towards Trust and stops. Nothing is pressed. No narrator (M9) | A choice a careful person could get wrong (S6): the email is polite, in no hurry and passes a glance | none | none |
| 12 | 15 | 52.50–60.00 | 7.50 | lesson | `t05_adaeze_end` 14.65–22.15: Adaeze, chat view. Three timed captions; the game's subtitle bar masked (M11) | The one lesson, from the finance manager | none | Adaeze: "Ring the person back on a number you already hold before you change who gets paid, and the wrong account never sees a penny." |
| 13 | 20 | 60.00–70.00 | 10.00 | close | `ca-close`, two stages. Stage 1 (1.0–7.0 s): Invoice fraud / the "The only..." line / "Also inside:" and three chips. Stage 2 (7.0–10.0 s): the tagline on two lines and the plate "Learn on Hacktivity.co.uk" | The course claim, what else is in the episode, where to go | **v30**, **v31** | none |

Total 70.00 s = 140 beats x 0.5 s (M10: 70 to 75 s). Hook 5.00 s (limit 5.0). The Pennine email is on screen for 23.5 s (r5: 26.0 s); the attack run for 17.0 s.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s. Cached clips are also held to 3.0 words a second.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v20 | An email says your supplier has changed bank. | 8 | 0 | 4.56 | 3.96 | 4.560 | hook, 0.10 | 4.66 | cut 5.00 | 0.34 | pass | 1.8 | 4.60 | **to voice** |
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | n/a | n/a | 5.112 measured | open, 5.05 | 10.16 | cut 10.50 | 0.34 | pass | 1.8 | 5.15 | voiced (`ca01/vo_v2/trim/v1.mp3`) |
| v21 | It's fake. Pay the new account and the money's gone. | 10 | 1 | 5.70 | 5.25 | 5.700 | define, 10.70 | 16.40 | cut 17.00 | 0.60 | pass | 1.8 | 6.00 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | attack, 17.20 | 19.60 | cut 20.00 | 0.40 | pass | 2.1 | 2.50 | voiced (`vo_v2/trim/v2.mp3`) |
| v3 | Their own website names the supplier. | 6 | 0 | n/a | n/a | 2.496 measured | research, 20.20 | 22.70 | cut 23.50 | 0.80 | pass | 2.4 | 3.00 | voiced (`v3.mp3`) |
| v4 | Write the email as the supplier. | 6 | 0 | n/a | n/a | 2.448 measured | build, 23.70 | 26.15 | v4b at 26.70 | 0.55 | pass | 2.5 | 2.70 | voiced (`v4.mp3`) |
| v4b | Real details make it harder to spot. | 7 | 0 | n/a | n/a | 2.712 measured | build, 26.70 | 29.41 | cut 30.00 | 0.59 | pass | 2.6 | 3.00 | voiced (`v4b.mp3`) |
| v5 | Then send it. | 3 | 0 | n/a | n/a | 1.104 measured | send, 30.20 | 31.30 | cut 32.00 | 0.70 | pass | 2.7 | 1.50 | voiced (`v5.mp3`) |
| v22 | She thanks you, and updates the account. | 7 | 1 | 3.99 | 3.77 | 3.990 | reply, 32.20 | 36.19 | cut 37.00 | 0.81 | pass | 1.8 | 4.50 | **to voice** |
| v23 | Now it lands on you. | 5 | 0 | 2.85 | 2.48 | 2.850 | defend, 37.20 | 40.05 | cut 40.50 | 0.45 | pass | 1.8 | 3.00 | **to voice** |
| v24 | This one's polite. It says no rush. | 7 | 1 | 3.99 | 3.77 | 3.990 | calm, 40.70 | 44.69 | v25 at 45.30 | 0.61 | pass | 1.8 | 4.30 | **to voice** |
| v25 | The address has one extra hyphen. | 6 | 0 | 3.42 | 2.97 | 3.420 | calm, 45.30 | 48.72 | cut 49.50 | 0.78 | pass | 1.8 | 3.90 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 6.270 | close, 60.30 | 66.57 | v31 at 67.20 | 0.63 | pass | 1.8 | 6.60 | **to voice** (once for the batch) |
| v31 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 1.710 | close, 67.20 | 68.91 | cut 70.00 | 1.09 | pass | 1.8 | 2.50 | **to voice** (once for the batch) |

14 narrator lines: 8 to voice, 6 reused from cache. The old v1b, v1c, v6, v8a, v8b, v9, v10 and v11 clips are not used. v30 and v31 are the same text in ca01, ca02 and ca06, so they are voiced once. The clips named `v30.mp3` and `v31.mp3` in `~/video-takes-local/ca16/vo/Sulafat_v2/trim/` are ca16's own lines with different text: do not reuse them.

**The open fits v1.** The cached clip is 5.112 s (`ca01/vo_v2/trim/v1.mp3`, the same audio as `ca16/vo/Sulafat_v2/trim/v1.mp3`, ending "...Security awareness training you can play."). It starts 0.05 s into the 5.50 s card and ends at 10.162 s, 0.338 s before the cut. It cannot start later than 0.088 s into the card.

After voicing, measure each trimmed clip against "Max clip". **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).** Reserves, gated the same way:

| id | Reserve wording | Words | Stops | Governs (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|---|
| v20 | Your supplier emails: new bank details. | 6 | 1 | 3.42 | 1.48 | "Your supplier emails:\nnew bank details." (21, 17) |
| v21 | It's fake. Pay, and the money's gone. | 7 | 2 | 4.07 | 2.23 | "It's fake. Pay, and\nthe money's gone." (19, 17) |
| v23 | Now it's your inbox. | 4 | 0 | 2.28 | 1.02 | "Now it's your inbox." (20) |
| v24 | It's polite. It says no rush. | 6 | 1 | 3.42 | 1.18 | "It's polite.\nIt says no rush." (12, 16) |
| v25 | It has one extra hyphen. | 5 | 0 | 2.85 | 1.35 | "It has one extra hyphen." (24) |

v30 and v31 are fixed strings and take no reserve; their room comes from the layout (0.63 s and 1.09 s). Expect the address in v31 to read long: ca16 measured an address line 0.48 s over its estimate, and the max clip of 2.50 s allows 0.79 s over.

No narrator line sits over a cast line (M9). Adaeze's line runs 14.946–21.722 in the take (6.776 s): with the in at 14.65 it starts 0.30 s into the shot and ends at 7.07 s of 7.50, 0.43 s before the cut. `choice` is 3.0 s with no voice, under the 4 s limit in S1, and is the only unvoiced shot.

Where each line rests in the episode (T11); paths under `scenarios/`, `att` is `ca01_invoice_fraud/scenario.json.erb`:

- **v20**: the topic line (T1) and the T10 line: the request comes from a supplier. `att:240` (subject "Our bank details have changed (no rush)"), `att:242` (the body), `att:509` (the attack template).
- **v1**: W4, shared opening line.
- **v21**: "It's fake": `att:251` (`isPhish: true`) and `att:265`, the sender's domain is not Pennine's. The cost: `att:268`, "you'd pay it to the sender's account, and Pennine would still be waiting to be paid"; `ink/adaeze_okafor.ink:37`, "the money was gone that same afternoon".
- **v2**: the attack stage is real: `att:350-357`, one email built and sent.
- **v3**: `att:636-643`, the suppliers page names Harlow Packaging and Derek Mason.
- **v4**: attacker's side, imperative (S2). `att:487-502`, the From line takes the supplier contact's name and address.
- **v4b**: `att:764`, "The From line carries Derek Mason's real Harlow address, so it reads as the supplier she trusts"; the invoice number is the open one from `att:649-656`.
- **v5**: attacker's side, imperative (S2). One message, `maxMessages: 1` (`att:370`).
- **v22**: `att:776`, the reply on screen; `ink/adaeze_okafor.ink:37` confirms the details "went onto the supplier file".
- **v23**: the episode's own heading, `att:380` `flipHeading`.
- **v24**: `att:240` "(no rush)" and `att:242` "there's no rush at all"; `att:266` says the calm tone does the work the urgency did. "This one" marks it as a different email from the one the viewer has just sent.
- **v25**: `att:237` `accounts@pennine-oatmills.example`; `att:265`, "Pennine's real domain is pennineoatmills.example; this one puts a hyphen between pennine and oatmills."
- **v30**: the batch's fixed S4 line. It is a claim about the course; the episode has an attack the learner builds and sends, so it is also true here.
- **v31**: W3, exact string, the last words of the film.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5). Narrator captions go in `vo[].caption` with `\n` (M7). Cast-line shots take `"caption_breaks": true`, `\n` in `lines[].text` and no `speaker` (M6). The pixel size of "small" is set in the edit layer.

- v20: "An email says your\nsupplier has changed bank." (18, 26)
- v1: no caption: `ca-open` shows its own text
- v21: "It's fake.\nPay the new account and\nthe money's gone." (10, 23, 17)
- v2: `onCard: "hide"`: the red card reads "You play the attacker"
- v3: "Their own website\nnames the supplier." (17, 19)
- v4: "Write the email\nas the supplier." (15, 16)
- v4b: "Real details make it\nharder to spot." (20, 15)
- v5: "Then send it." (13)
- v22: "She thanks you, and\nupdates the account." (19, 20)
- v23: `onCard: "hide"`: the blue card reads "Now it lands on you"
- v24: "This one's polite.\nIt says no rush." (18, 16)
- v25: "The address has\none extra hyphen." (15, 17)
- v30: `onCard: "hide"`: the close card shows the same words as `ca.only`
- v31: `onCard: "hide"`: the plate reads "Learn on Hacktivity.co.uk"
- lesson (cast): "Ring the person back\non a number you already hold" (20, 28)
- lesson (cast): "before you change\nwho gets paid," (17, 14)
- lesson (cast): "and the wrong account\nnever sees a penny." (21, 19)

The four hidden captions each sit over a card that shows the line's words, so a muted viewer still reads them; a second copy at the foot would repeat the card. The `.srt` keeps all 14 narrator cues and three for Adaeze.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "Invoice fraud" (13) / "Brightwell Foods" (16) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now it lands on you" (19) |
| close, stage 1 | `ca-close`, `ca.only` and `ca.alsoInside` | "Invoice fraud" (13) / "The only security awareness" (27) / "training where you play" (23) / "the attacker first." (19) / "Also inside:" (12) / three chips |
| close, stage 2 | `ca-close`, `ca.tagline` and `ca.cta` | "Invoice fraud" (13) / "Play the attack" (15) / "Learn to stop it" (16) / "Learn on Hacktivity.co.uk" (25) |

**Close card fields (edit list, `shot.ca` on the `ca_close` shot, duration 10.0 s).** This is edit-layer work only; no take or voice depends on it.

| Field | Value |
|---|---|
| `name` | "Invoice fraud" |
| `only` | ["The only security awareness", "training where you play", "the attacker first."] |
| `alsoInside` | ["Urgent payment requests", "Fake requests from the boss", "A bank change done right"] |
| `tagline` | "Play the attack · Learn to stop it" (drawn one clause to a line in every aspect) |
| `cta` | "Learn on Hacktivity.co.uk" |
| `timing` | `slide_end` 0.4, `shrink_end` 0.8, `text` 0.8, `url` 0.8, `tag` 1.0 (seconds) |
| `stages` | `split` 7.0 (after `timing.tag`; stage 2 lasts 3.0 s) |

Stage 1 holds 6.0 s under v30 (60.30–66.57). Stage 2 comes on 0.2 s before v31 starts. Chips sit in a row in 16:9 and stack one to a line in 9:16 and 1:1. Check on the render that the stage 1 block draws at 32 px or more in 1:1; if it falls to 24 px, drop the third chip.

**"Also inside:" chips (S5).** Text only, never spoken, never burned into a take.

| Chip | Characters | In the episode |
|---|---|---|
| Urgent payment requests | 23 | `att:173`, "Updated bank details, please action today"; the opposite of the featured calm item |
| Fake requests from the boss | 27 | `att:273-281`, "Need this paid today"; `att:297`, the chief executive's name on a personal address |
| A bank change done right | 24 | `att:309-317`, Marsh End Eggs: the change Adaeze rang to confirm before saving |

Corner chips (edit-list text, none is a panel name):

- hook: `THE PAYMENTS INBOX` (18)
- define: `WHAT IS INVOICE FRAUD?` (22)
- research: `BRIGHTWELL'S OWN WEBSITE` (24)
- build, send: `YOUR EMAIL, AS THE SUPPLIER` (27)
- reply: `HER REPLY` (9)
- calm: `SAME TRICK, NO HURRY` (20)
- choice: `WHAT WOULD YOU DO?` (18)
- lesson: `BRIGHTWELL FOODS` (16)

Seat tabs: left `ATTACKER`, right `DEFENDER`. Both are true here: the learner builds and sends the attack (S3). The `define` chip speaks the title that v1 leaves to the card. The `research` chip names the firm that v3's "Their" points at.

## Framing per aspect

Whole-multiple scales only (M1): 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. No push-ins, no animated scale. Centres are whole source pixels, taken from the take's box marks and rounded. Nominal 16:9 centres below were measured on 1920x1080 frames of `t04_payments_inbox` and `t02_attack_run`, which share the layout; confirm each against the new take's marks.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook (`t07`; narrow `t07n` for 9:16 and 1:1) | zoom 2, window 960x540, nominal centre (960, 420) | zoom 1.125 on `t07n` | zoom 1 on `t07n` | List and reading pane both in frame. The window starts below the stage tabs (y 74) and the two counters (y 113 to 158), which the take also hides |
| define (`t07`, `t07n`) | zoom 3, window 640x360, centre x 1117, centre y on the "New account name" line from `body-box` | zoom 1.6875 on `t07n` if the reading pane is 640 px wide or less, else 1.125 | zoom 2 on `t07n` if the pane is 540 px wide or less, else 1 | The reading pane is 581 px wide (x 826 to 1407), so zoom 3 holds its full width. Only "ending 2290" of the account number shows |
| calm (`t07`, `t07n`) | zoom 3, window 640x360, centre x 1117, top edge 12 px above the `card-box` top (nominal centre y 340) | as define | as define | Subject, From line with the hyphen, and the first body lines. The window ends above the `buttons-box` top; the take hides the buttons as well |
| choice (`t07`, `t07n`) | zoom 2, window 960x540, centre x 1117, bottom edge 12 px below the `buttons-box` bottom | zoom 1.125 on `t07n` | zoom 1 on `t07n` | The only shot with buttons. No narrator. Counters hidden |
| research (`t08`; `t08n` for 9:16 and 1:1) | zoom 2, centre on the `harlow-box` mark (nominal (836, 500)) | zoom 1.6875 on `t08n` | zoom 2 on `t08n` if the page block is 540 px wide or less, else 1 | Brightwell's page title, "Our suppliers" and the Harlow line |
| build (`t08`, `t08n`) | zoom 2, nominal centre (960, 395), window y 125 to 665 | zoom 1.6875 on `t08n` | zoom 2 if the form is 540 px wide or less, else 1 | The window starts under the "Send as" row, which the take also hides. The Red flags panel is hidden in the take |
| send (`t08`, `t08n`) | zoom 2, centre on `send-box`, shifted so Send sits in the lower left third | zoom 1.6875 on `t08n` | as build | Ends on the last frame before the green panel |
| reply (`t08`, `t08n`) | zoom 2, centre on `reply-box` | zoom 1.6875 on `t08n` | as build | Only the reply and its subject line. The mail list's "Authorised exercise: Brightwell Foods" row is outside the window and hidden in the take |
| lesson (`t05`) | zoom 1, cx 0.5 cy 0.5 | zoom 1.125, centre on the portrait | zoom 1 | Chat view: lowest scale that keeps Adaeze and the caption (M2) |

9:16 at 1.6875 shows a 640 px wide source window, so a 560 px narrowed panel fits; 1.125 shows 960 px, which the 760 px narrowed inbox needs.

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new take shows no score, tally, grade or debrief page, rests no cursor on an option unless the shot says so, and keeps the episode brief and any text reading "Authorised exercise", "Red-team" or "red team" out of frame. Record with `window.__test.throttleFps(20)` as the existing takes do.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t05_adaeze_end` | lesson | 14.65–22.15 | A3 line 14.946–21.722; `chat-closed` 22.363. Recorded on the caught branch. The window is the chat view, a full-frame portrait from about 10 s to 22.3 s, so no coffee machine or cooler position shows and the needs-stand change does not apply. Check one frame; do not re-record |

Cached VO reused: v1, v2, v3, v4, v4b, v5 in `~/video-takes-local/ca01/vo_v2/trim/`.

Not used: `t01_gwen_hook`, `t03_adaeze_flip` (her line says "the other seat at the kiosk"), `t04_payments_inbox` (opens the pushy item and hovers all four buttons), `t02_attack_run` (see change 5; its marks still give the timings `t08` must match), `t06_payments_verify`, `zprobe`.

### New takes

Four recordings: `t07_calm_item`, `t07n_calm_item_narrow`, `t08_attack_run`, `t08n_attack_run_narrow`.

**`t07_calm_item` and `t07n_calm_item_narrow`.** Copy `t04_payments_inbox.mjs`; same entry state.

- Run flags: `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t07_calm_item "--set episode_e1_invoice_fraud_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_supplier_contact_attempts=1" "--hide-hud --zoom-step 1"`. The narrow take uses the same flags and `narrowPanel` at 760 px (as ca02's `t05n_inbox_narrow`; `BE_NARROW_PX` overrides).
- Hidden from the start of the take, by an added style tag: `.tri-progress, .aw-team-tally, .tri-actions { visibility: hidden !important }`. That is the "0 of 6 sorted" line, the "Phish stopped for the team" bar and the verdict buttons. The take throws if any `.tri-verdict` button, or either counter, has a computed visibility other than hidden while the card is held. If `.tri-actions` is not the buttons' wrapper, hide `.tri-verdicts` instead.
- Action: list held 1.5 s; click row 4, Pennine Oat Mills, "Our bank details have changed (no rush)"; hold the open card 14 s with the pointer off the panel; then un-hide `.tri-actions` only (the counters stay hidden), move the pointer to rest just left of Trust and hold 4.0 s. Press nothing.
- Marks: `list-up`, `row_boxes`, `click-calm`, `card-open`, `card-box`, `body-box`, `buttons-hidden`, `buttons-shown`, `buttons-box`, `pointer-rest`, `end`.
- Feeds four shots: hook (from 0.8 s before `click-calm`, 5.0 s), define (6.5 s of the hold), calm (9.0 s of the hold; the card is static, so frames may be reused) and choice (3.0 s of the last hold).

**`t08_attack_run` and `t08n_attack_run_narrow`.** Copy `t02_attack_run.mjs`; fresh game.

- Run flags: `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t08_attack_run "" "--hide-hud --zoom-step 1"`. The narrow take adds `narrowPanel` at 560 px on `.osint-browser-game-container` and `.mail-client` (as ca02's `t02n_attack_run_narrow`).
- Hidden: `.mail-redflag-meter { visibility: hidden !important }` (the Red flags panel and its count); the builder's "Send as" row, whose value reads "Red-team analyst", with `hideText(page, /Red-team analyst/)` or the row's selector; the mail-list row "Authorised exercise: Brightwell Foods" with `hideText(page, /Authorised exercise/)`. The take throws if any of the three is visible by computed style.
- Action: as `t02` up to Send, with the same pauses, so the three slots land about 3.6 s apart. After Send the green "It landed" panel shows; wait for `reply-in`, press Done, click the row "Re: Invoice INV-2217", check that "Thanks Derek" is visible, hold the open reply 6.0 s with the pointer off it, then close mail.
- Marks: as `t02`, plus `harlow-box`, `send-box`, `reply-open`, `reply-box`, `frame:reply-held`, `reply-hold-end`.
- Windows, from marks then confirmed on frames: research = `note-harlow` minus 2.0 s, 3.5 s long; build = `slot2` minus 2.4 s, 6.5 s long, and it must end before the pointer starts for Send; send = the 2.0 s ending 0.1 s after the press, with no frame of the green panel; reply = 5.0 s from 0.3 s after `reply-open`.

## Notes for the edit

- The hook, `define` and `calm` show the same email on purpose: the viewer meets it cold, writes one like it, then meets it again knowing what it is. Do not swap in the pushy item.
- v20 starts 0.10 s into the film. The inbox is up from the first frame; the click lands at 0.8 s under the line's first words.
- The crop changes between `define` (body) and `calm` (head). Each is one static hold.
- `choice` is silent by rule M9. Keep the music up. The pointer stops near Trust and does not press.
- v25 names the tell and Adaeze gives the defence. They are one argument: you would not spot a hyphen, so ring.
- Close card: stage 1 from 1.0 s, stage 2 from 7.0 s. v30 `onCard: "hide"` and v31 `onCard: "hide"`, or `ca.vo_caption: false` on the shot.
- The builder shows the game's own field label "Pretext". It stays: it is in-game text, small, and no trailer text uses the word.
- Never on screen: a score, tally, grade or debrief page; "0 of 6 sorted"; the "Phish stopped for the team" bar; the Red flags panel; the "It landed" panel and its ticks; the episode brief; "Send as: Red-team analyst"; the seeded "Authorised exercise" email.
- No human voice is heard until Adaeze at 52.5 s. Accepted for this round; if a render shows the middle flat, the reply shot is the place for one.

## Owner questions

1. **"The only..." on the card or as a caption?** Default: on the close card in large type (`ca.only`), with no second copy as a small caption.
2. **Chips.** Default: "Urgent payment requests", "Fake requests from the boss", "A bank change done right".
3. **"It's fake."** v21 tells the viewer outright. Default: keep.
4. **Re-record the attack run.** `t08` replaces `t02` so that "Red-team analyst" and the "It landed" panel never show. Default: yes.

## Episode text changes requested

No scenario or ink file is edited by this script. These rows log wording the trailer keeps out of frame; they are for the owner's batch decision and do not block the trailer.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | `ca01_invoice_fraud/scenario.json.erb:5` and `:379`; `_defend/scenario.json.erb:336` | "You're on an authorised exercise at Brightwell Foods ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the scammer: ..." | Logged, open |
| 2 | `scenario.json.erb:349`; `_defend:323` (`scopeNote`) | "Authorised exercise at Brightwell Foods ... In scope: ..." | As row 1 | Logged, open |
| 3 | `scenario.json.erb:592-593` (seeded email) | Subject "Authorised exercise: Brightwell Foods" | As row 1. Hidden in `t08` | Logged, open |
| 4 | `ink/adaeze_okafor.ink:49` and `:47` | "Welcome to the Brightwell exercise ... write one email as the red team"; "take the other seat at the kiosk" | As row 1; neither line is used | Logged, open |
| 5 | The builder's "Send as" account (`defaultAccount: "analyst"`, `scenario.json.erb:368`) | Displays as "Red-team analyst" | As row 1. Hidden in `t08` | Logged, open |

## R2 dispositions

| Review | Finding | Disposition |
|---|---|---|
| sell | M1: the pitch arrives at 20 s, behind a silent hook and 11.5 s of one still email; the email is never called a fake | Fixed. v20 over a 5 s hook, `define` 6.5 s, red card at 17.0 s. v20 is the reviewer's line. v21 is the reviewer's line with "the money's gone" for "the money is gone" (10 words, 5.70 s), which takes `define` half a second under the reviewer's 7.0 s. Both re-gated |
| sell | m1: "invoice fraud" is never spoken | Fixed: `define` chip `WHAT IS INVOICE FRAUD?` |
| sell | m2: "one hyphen out" can be heard as a hyphen missing | Fixed: v25 "The address has one extra hyphen." |
| sell | m3: "Now it lands on you" is followed by an email the viewer has seen | Fixed: v24 "This one's polite. It says no rush."; `calm` gains a beat so v24 keeps 0.61 s |
| sell | m4: the `calm` chip carries a timestamp | Fixed: `SAME TRICK, NO HURRY` |
| sell | m5: the first chip repeats the hyphen | Fixed: "Urgent payment requests" replaces "Look-alike addresses" |
| sell | m6: "Their" in v3 has no one to point at | Fixed: chip `BRIGHTWELL'S OWN WEBSITE`; v3 stays cached |
| sell | m7: no human voice until 55 s | Accepted, no change (now 52.5 s); noted for the render review |
| timing | M-1: the edit layer cannot build the close card | Fixed against the new `CaClose` fields: `only`, `alsoInside`, `stages`, `timing`, the tagline split in every aspect, and close captions with `onCard: "hide"`. Values are in "Close card fields" |
| timing | M-2: verdict buttons and counters would be in the `define` and `calm` crops | Fixed: zoom 3 in 16:9, and `t07` hides `.tri-actions`, `.tri-progress` and `.aw-team-tally`; the bar is in "Never on screen"; the same hiding applies to `t07n` |
| timing | m-1: the needs-stand check is not needed on the lesson shot | Fixed: NS dropped, one frame check, no re-record |
| timing | m-2: Red flags counter inside the build window | Fixed: `t08` hides `.mail-redflag-meter` |
| timing | m-3: the tagline count in the Cards table | Fixed by M-1: the tagline is two lines in every aspect, 15 and 16 |
| timing | Edit-layer note: the narrator caption repeats the chapter card heading | Fixed: `onCard: "hide"` on v2 and v23 |
| own check | `t02_attack_run` frames show "Send as: Red-team analyst" at 33 s and the "It landed. They acted on it." panel with ticks from 38.88 s, inside r5's build and send windows; the reply text is never on screen in `t02` | Fixed: `t08` re-records the run with those hidden, cuts `send` on the press and opens the reply |
| own check | r5's new take id `t06_attack_reply` collides with the existing `t06_payments_verify.mjs` | Fixed: new ids `t07` and `t08` |
