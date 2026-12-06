# ca01 trailer script, round 8 (Invoice fraud)

Status: script round 8, 27 Nov 2026. r8 is r7 with the R4 review fixes only (one Major, the minors it accepted); length, cut times and VO lines are unchanged. A standalone script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`). Not voiced, not captured, not rendered. Length 70.50 s. Replaces `ca01_trailer_script_r7.md` (70.50 s). The learner plays the attacker and then the defender; the trailer says so and uses none of the episode's "authorised exercise" or "red team" wording, in voice or in any frame.

**Thread (T3):** A supplier's email says their bank account has changed: you write that email, then you sit where it lands and decide whether to pay.

**The episode's own image (T9):** the email builder with the supplier's real name and address on the From line and a real invoice number in the body. The builder is this episode's picture, so T9's 6 s cap applies to the research shot only (3.5 s).

**First-half trick and defend-half item (T4):** first half, the learner writes a bank-change email as the supplier (`pretext_bank_change`, `ca01_invoice_fraud/scenario.json.erb`:509). Defend half, the item opened is a bank-change email from a supplier, "Our bank details have changed (no rush)" (`:240`). Same trick; the defend copy drops the hurry.

**The one lesson (T2):** Adaeze, in the episode's own words: "Ring the person back on a number you already hold before you change who gets paid, and the wrong account never sees a penny." (`ca01_invoice_fraud/ink/adaeze_okafor.ink:35`). No other line states a defence.

## What this round changes

1. v21 names its noun: "The email's fake. Pay that account and the money's gone." Heard without the picture, the old line followed "training you can play" with "It's fake."
2. v24 is "This one doesn't push. It says no rush." v25 moves to 45.60 s. v3 is re-voiced as "Brightwell's website names the supplier."
3. v1 has a burned caption, as ca16 has. `ca-open` does not draw the brand line.
4. The close card has its wordmark, 1:1 layout and an explicit timing. v30 starts 0.8 s into the card, on the frame its words appear, and the close gains one beat (10.5 s). Checked with a linted probe edit and four stills.
5. Narrow takes are recorded at 520 px, and every 9:16 gameplay shot is at 1.125 on the narrow take (a 540 px wide source window). The r6 widths were the 16:9 figures.
6. `t08` hides the whole seeded "Red team lead" row and the mail client's account label, and sweeps the panel for the banned words.
7. Chips: `THE FINANCE MANAGER REPLIES` on the reply, `ADAEZE, FINANCE MANAGER` on the lesson, and "When a bank change is real" in the "Also inside" row.
8. An underline comes on under `pennine-oatmills` when v25 starts (a timed `shot.masks` bar).
9. `choice`: Trust lights under the pointer for the last 1.5 s. Nothing is pressed.
10. The send window ends at the `send` mark + 0.03 s; zoom-2 windows are centred on x 960; the lesson captions have times.

11. r8 (R4 fixes, no change to length, times or VO): the lesson shot masks the game's subtitle bar and the close X in every aspect; the underline is in whole source pixels and in the caption colour or blue, not red; `t07n` marks are measured in the post-hide layout; `t08`'s text sweep matches S2's list and runs on the research window, the `send` frame and the reply list; the research chip reads `WHAT ANYONE CAN READ`; the 9:16 lesson centre is x 1350. See the R4 dispositions at the foot.

Rules followed: every S, T, M and W rule in the rules file. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca01_trailer_r2.json`: PeaceFolk "Guitar Motif", start 19.758 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 120 bpm, period 0.5 s, offset 0. Every shot is a whole number of beats of 0.5 s, so every cut is on the grid.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 10 | 0.00–5.00 | 5.00 | hook | `t07_calm_item` from 0.8 s before `click-calm`: the payments inbox, six unread rows; the row "Our bank details have changed (no rush)" is clicked and the email opens, then holds 4.2 s. The click keeps the take's own sound | The topic as the first picture and the first words | **v20** | none |
| 2 | 11 | 5.00–10.50 | 5.50 | open | `ca-open`: Invoice fraud / Brightwell Foods, with v1's words as a burned caption | Brand and title | **v1** | none |
| 3 | 13 | 10.50–17.00 | 6.50 | define | `t07_calm_item`, the open email, one crop: the body lines that give the new account | What it costs, over the account it would go to | **v21** | none |
| 4 | 6 | 17.00–20.00 | 3.00 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 5 | 7 | 20.00–23.50 | 3.50 | research | `t08_attack_run`: Brightwell's own suppliers page, the Harlow Packaging line noted 2.0 s in | Where the attacker gets the supplier's name | **v3** | none |
| 6 | 13 | 23.50–30.00 | 6.50 | build | `t08_attack_run`: the email being written. The sender's address lands 2.4 s in, the invoice number 6.0 s in | The episode's own image: a forged supplier email with real details | **v4**, **v4b** | none |
| 7 | 4 | 30.00–32.00 | 2.00 | send | `t08_attack_run`: Send lights under the pointer and is pressed 1.97 s in. The cut is one frame after the press | The attack goes | **v5** | none |
| 8 | 10 | 32.00–37.00 | 5.00 | reply | `t08_attack_run`: Adaeze's reply open and held: "Thanks Derek, I'll get the payee details updated before we run payment." | The consequence, in the finance manager's own polite words | **v22** | none |
| 9 | 7 | 37.00–40.50 | 3.50 | defend | Chapter card, blue: "Now it lands on you" | Seats flip; the same trick is now aimed at the viewer | **v23** | none |
| 10 | 18 | 40.50–49.50 | 9.00 | calm | `t07_calm_item`: the Pennine Oat Mills email, cropped to the subject, the From line and the first body lines. An underline comes on under `pennine-oatmills` at 5.10 s into the shot | The same trick with the pressure taken out, and the one mark that gives it away | **v24**, **v25** | none |
| 11 | 6 | 49.50–52.50 | 3.00 | choice | `t07_calm_item`: the same email with Trust, Report, Delete and Verify in frame. Trust lights 1.5 s in and stays lit. Nothing is pressed. No narrator (M9) | The viewer's turn. They know it is a fake by now; the open question is what to do about it, and the next shot answers | none | none |
| 12 | 15 | 52.50–60.00 | 7.50 | lesson | `t05_adaeze_end` 14.65–22.15: Adaeze, chat view. Three timed captions; the game's subtitle bar and the close X masked for the whole shot (M11): `masks: [{"x":0,"y":890,"w":1920,"h":170,"from":0,"to":7.5},{"x":1870,"y":14,"w":40,"h":32,"from":0,"to":7.5}]` | The one lesson, from the person the viewer's email fooled | none | Adaeze: "Ring the person back on a number you already hold before you change who gets paid, and the wrong account never sees a penny." |
| 13 | 21 | 60.00–70.50 | 10.50 | close | `ca-close`, two stages. Stage 1 (0.8–7.5 s): Invoice fraud / the "The only..." line / "Also inside:" and three chips. Stage 2 (7.5–10.5 s): the tagline on two lines and the plate "Learn on Hacktivity.co.uk" | The course claim, what else is in the episode, where to go | **v30**, **v31** | none |

Total 70.50 s = 141 beats x 0.5 s (M10: 70 to 75 s), recomputed by script from the beat counts. Hook 5.00 s (limit 5.0). The Pennine email is on screen for 23.5 s; the attack run for 17.0 s.

`choice` is honest about what it is. The viewer was told "The email's fake" at 10.7 s and shown the hyphen at 45.6 s, so the shot is no longer a quiz on real or fake. It asks which of four buttons, with the wrong one lit, and Adaeze answers.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s. Cached clips are also held to 3.0 words a second. Every figure in this table was recomputed by script for this round.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v20 | An email says your supplier has changed bank. | 8 | 0 | 4.56 | 3.96 | 4.560 | hook, 0.10 | 4.66 | cut 5.00 | 0.34 | pass | 1.8 | 4.60 | **to voice** |
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | n/a | n/a | 5.112 measured | open, 5.05 | 10.16 | cut 10.50 | 0.34 | pass | 1.8 | 5.15 | voiced (`ca16/vo/Sulafat_v2/trim/v1.mp3`) |
| v21 | The email's fake. Pay that account and the money's gone. | 10 | 1 | 5.70 | 5.25 | 5.700 | define, 10.70 | 16.40 | cut 17.00 | 0.60 | pass | 1.8 | 6.00 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | attack, 17.20 | 19.60 | cut 20.00 | 0.40 | pass | 2.1 | 2.50 | voiced (`ca01/vo_v2/trim/v2.mp3`) |
| v3 | Brightwell's website names the supplier. | 5 | 0 | 2.85 | 2.48 | 2.850 | research, 20.20 | 23.05 | cut 23.50 | 0.45 | pass | 1.8 | 3.00 | **to voice** (re-voice) |
| v4 | Write the email as the supplier. | 6 | 0 | n/a | n/a | 2.448 measured | build, 23.70 | 26.15 | v4b at 26.70 | 0.55 | pass | 2.5 | 2.70 | voiced (`v4.mp3`) |
| v4b | Real details make it harder to spot. | 7 | 0 | n/a | n/a | 2.712 measured | build, 26.70 | 29.41 | cut 30.00 | 0.59 | pass | 2.6 | 3.00 | voiced (`v4b.mp3`) |
| v5 | Then send it. | 3 | 0 | n/a | n/a | 1.104 measured | send, 30.20 | 31.30 | cut 32.00 | 0.70 | pass | 2.7 | 1.50 | voiced (`v5.mp3`) |
| v22 | She thanks you, and updates the account. | 7 | 1 | 3.99 | 3.77 | 3.990 | reply, 32.20 | 36.19 | cut 37.00 | 0.81 | pass | 1.8 | 4.50 | **to voice** |
| v23 | Now it lands on you. | 5 | 0 | 2.85 | 2.48 | 2.850 | defend, 37.20 | 40.05 | cut 40.50 | 0.45 | pass | 1.8 | 3.00 | **to voice** |
| v24 | This one doesn't push. It says no rush. | 8 | 1 | 4.56 | 4.26 | 4.560 | calm, 40.70 | 45.26 | v25 at 45.60 | 0.34 | pass | 1.8 | 4.60 | **to voice** |
| v25 | The address has one extra hyphen. | 6 | 0 | 3.42 | 2.97 | 3.420 | calm, 45.60 | 49.02 | cut 49.50 | 0.48 | pass | 1.8 | 3.60 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 6.270 | close, 60.80 | 67.07 | v31 at 67.70 | 0.63 | pass | 1.8 | 6.60 | **to voice** (once for the batch) |
| v31 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 1.710 | close, 67.70 | 69.41 | cut 70.50 | 1.09 | pass | 1.8 | 2.50 | **to voice** (once for the batch) |

14 narrator lines: 9 to voice (v20, v21, v3, v22, v23, v24, v25, v30, v31) and 5 reused from cache (v1, v2, v4, v4b, v5). v30 and v31 are the same text in ca01, ca02 and ca06, so they are voiced once. The clips named `v30.mp3` and `v31.mp3` in `~/video-takes-local/ca16/vo/Sulafat_v2/trim/` are ca16's own lines with different text: do not reuse them.

**The open fits v1 (W4).** The clip is 5.112 s (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`; `ca01/vo_v2/trim/v1.mp3` is the same audio). It starts 0.05 s into the 5.50 s card and ends at 10.162 s, 0.338 s before the cut. It cannot start later than 0.088 s into the card.

After voicing, measure each trimmed clip against "Max clip". **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).** Reserves, gated the same way, with the neighbouring lines left where the table puts them:

| id | Reserve wording | Words | Stops | Governs (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|---|
| v20 | Your supplier emails: new bank details. | 6 | 1 | 3.42 | 1.48 | "Your supplier emails:\nnew bank details." (21, 17) |
| v21 | The email's fake. Pay, and the money's gone. | 8 | 2 | 4.56 | 1.74 | "The email's fake.\nPay, and the money's gone." (17, 26) |
| v3 | Their own website names the supplier. (the cached r6 clip, `ca01/vo_v2/trim/v3.mp3`) | 6 | 0 | 2.496 measured | 0.80 | "Their own website\nnames the supplier." (17, 19) |
| v23 | Now it's your inbox. | 4 | 0 | 2.28 | 1.02 | "Now it's your inbox." (20) |
| v24 | No pressure. It says no rush. | 6 | 1 | 3.42 | 1.48 | "No pressure.\nIt says no rush." (12, 16) |
| v25 | It has one extra hyphen. | 5 | 0 | 2.85 | 1.05 | "It has one extra hyphen." (24) |

v24 and v25 each have under 0.2 s between the estimate and the maximum, so expect to use a reserve for one of them. v30 and v31 are fixed strings and take no reserve; their room comes from the layout (0.63 s and 1.09 s). Expect the address in v31 to read long: ca16 measured an address line 0.48 s over its estimate, and the max clip of 2.50 s allows 0.79 s over.

No narrator line sits over a cast line (M9). Adaeze's line runs 14.946–21.722 in the take (6.776 s): with the in at 14.65 it starts 0.30 s into the shot and ends at 7.07 s of 7.50, 0.43 s before the cut. `choice` is 3.0 s with no voice, under the 4 s limit in S1, and is the only unvoiced shot. Between Adaeze's last word (59.57 s) and v30 (60.80 s) the music carries 1.23 s while the close card forms.

Where each line rests in the episode (T11); paths under `scenarios/`, `att` is `ca01_invoice_fraud/scenario.json.erb`:

- **v20**: the topic line (T1) and the T10 line: the request comes from a supplier. `att:240` (subject "Our bank details have changed (no rush)"), `att:242` (the body), `att:509` (the attack template).
- **v1**: W4, shared opening line.
- **v21**: "The email's fake": `att:251` (`isPhish: true`) and `att:265`, the sender's domain is not Pennine's. The cost: `att:268`, "you'd pay it to the sender's account, and Pennine would still be waiting to be paid"; `ink/adaeze_okafor.ink:37`, "the money was gone that same afternoon". "that account" points at the crop, which is centred on the "New account name" line.
- **v2**: the attack stage is real: `att:350-357`, one email built and sent.
- **v3**: `att:636-643`, Brightwell's suppliers page names Harlow Packaging and Derek Mason. The firm is named in the line, so "the attacker" is no longer the nearest noun for a pronoun.
- **v4**: attacker's side, imperative (S2). `att:487-502`, the From line takes the supplier contact's name and address.
- **v4b**: `att:764`, "The From line carries Derek Mason's real Harlow address, so it reads as the supplier she trusts"; the invoice number is the open one from `att:649-656`.
- **v5**: attacker's side, imperative (S2). One message, `maxMessages: 1` (`att:370`).
- **v22**: `att:776`, the reply on screen; `ink/adaeze_okafor.ink:37` confirms the details "went onto the supplier file". The reply chip says who "She" is.
- **v23**: the episode's own heading, `att:380` `flipHeading`.
- **v24**: `att:240` "(no rush)" and `att:242` "there's no rush at all"; `att:266` says the calm tone does the work the urgency did. "doesn't push" names what a viewer expects a scam to do. "This one" marks it as a different email from the one the viewer has just sent.
- **v25**: `att:237` `accounts@pennine-oatmills.example`; `att:265`, "Pennine's real domain is pennineoatmills.example; this one puts a hyphen between pennine and oatmills."
- **v30**: the batch's fixed S4 line. It is a claim about the course; the episode has an attack the learner builds and sends, so it is also true here.
- **v31**: W3, exact string, the last words of the film.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5); the counts were recomputed by script. Narrator captions go in `vo[].caption` with `\n` (M7). Cast-line shots take `"caption_breaks": true`, `\n` in `lines[].text` and no `speaker` (M6). The pixel size of "small" is set in the edit layer.

- v20: "An email says your\nsupplier has changed bank." (18, 26)
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13), over `ca-open`. `CaVo` does draw captions over `ca_open` shots (its header comment says otherwise and is stale). Frame-check the three-line plate against the title card in 1:1 and 9:16
- v21: "The email's fake.\nPay that account and\nthe money's gone." (17, 20, 17)
- v2: `onCard: "hide"`: the red card reads "You play the attacker", the spoken line less its first word, "First,"
- v3: "Brightwell's website\nnames the supplier." (20, 19)
- v4: "Write the email\nas the supplier." (15, 16)
- v4b: "Real details make it\nharder to spot." (20, 15)
- v5: "Then send it." (13)
- v22: "She thanks you, and\nupdates the account." (19, 20)
- v23: `onCard: "hide"`: the blue card reads "Now it lands on you"
- v24: "This one doesn't push.\nIt says no rush." (22, 16)
- v25: "The address has\none extra hyphen." (15, 17)
- v30: `onCard: "hide"`: the close card shows the same words as `ca.only`, from the frame the voice starts to after it ends
- v31: `onCard: "hide"`: the plate reads "Learn on Hacktivity.co.uk"
- lesson (cast), 0.30–3.12 s of the shot (52.80–55.62): "Ring the person back\non a number you already hold" (20, 28)
- lesson (cast), 3.12–4.81 s (55.62–57.31): "before you change\nwho gets paid," (17, 14)
- lesson (cast), 4.81–7.07 s (57.31–59.57): "and the wrong account\nnever sees a penny." (21, 19)

The lesson times are by word share (10, 6 and 8 of 24 words over the 6.776 s line, which starts 0.296 s into the shot). Confirm them against the words in the take's audio and move a boundary if a caption leads its words.

The four hidden captions each sit over a card or plate that shows the line's words in all three aspects for the length of the speech, which rule M12 allows. The `.srt` keeps all 14 narrator cues and three for Adaeze.

A two-line caption plate covers roughly the bottom fifth of the output and a three-line plate the bottom quarter. Each crop below keeps the line the narrator is talking about above that.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "Invoice fraud" (13) / "Brightwell Foods" (16) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now it lands on you" (19) |
| close, stage 1 | `ca-close`, `ca.only` and `ca.alsoInside` | "Invoice fraud" (13) / "The only security awareness" (27) / "training where you play" (23) / "the attacker first." (19) / "Also inside:" (12) / three chips |
| close, stage 2 | `ca-close`, `ca.tagline` and `ca.cta` | "Invoice fraud" (13) / "Play the attack" (15) / "Learn to stop it" (16) / "Learn on Hacktivity.co.uk" (25) |

**Close card fields (edit list, `shot.ca` on the `ca_close` shot, duration 10.5 s).** Edit-layer work only; no take depends on it.

| Field | Value |
|---|---|
| `name` | "Invoice fraud" |
| `wordmark` | ["HACKTIVITY", "CYBER AWARE"] (draws the logo, as ca02 and ca16) |
| `layout` | {"1:1": {"mark_y": 0.14}} |
| `only` | ["The only security awareness", "training where you play", "the attacker first."] |
| `alsoInside` | ["Urgent payment requests", "Fake requests from the boss", "When a bank change is real"] |
| `tagline` | "Play the attack · Learn to stop it" (drawn one clause to a line in every aspect) |
| `cta` | "Learn on Hacktivity.co.uk" |
| `timing` | `slide_end` 0.4, `shrink_end` 0.8, `text` 0.8, `url` 0.8, `tag` 0.8 (seconds from the close's start; M13) |
| `stages` | `split` 7.5 (after `timing.tag`; stage 2 lasts 3.0 s) |

Times on the card: the halves meet at 0.4 s and are the mark by 0.8 s. Stage 1 comes on at 0.8 s (60.80 s, frame 24 of the card), the same frame v30 starts, and holds to 7.5 s (67.50 s). v30 ends at 67.07 s by estimate and no later than 67.40 s at its maximum clip, so its words are on screen for the whole of the speech. Stage 2 comes on at 67.50 s, 0.2 s before v31.

**Probe (M13).** A one-shot edit with these exact fields, 10.5 s, v30 at 0.8 s and v31 at 7.7 s with `onCard: "hide"`, was linted with `tools/video/remotion/scripts/lint-edit.mjs`: the only errors are the two a one-shot edit always gives (a seam join on the first shot, no `ca_open`), plus "not voiced yet" warnings. Stills from it (`still.mjs`, frames 90 and 260):

| Aspect | Stage 1, frame 90 | Size drawn (from the still's chip widths) | Stage 2 |
|---|---|---|---|
| 16:9 | Logo, name, three `only` lines, "Also inside:", three chips in one row | 48 px. The row is 76 characters; 74 would draw at 56 px | not rendered; r6's layout, unchanged |
| 9:16 | The same, chips stacked one to a line | 56 px | not rendered |
| 1:1 | The same, chips stacked, all inside the frame | 32 px | frame 260: logo, name, two tagline lines and the plate, nothing overlapping |

All three chips fit in all three aspects, so none is dropped. The probe and stills are scratch files and are not committed; the render round repeats one still per aspect at each stage.

**"Also inside:" chips (S5).** Text only, never spoken, never burned into a take.

| Chip | Characters | In the episode |
|---|---|---|
| Urgent payment requests | 23 | `att:173`, "Updated bank details, please action today"; the opposite of the featured calm item |
| Fake requests from the boss | 27 | `att:273-281`, "Need this paid today"; `att:297`, the chief executive's name on a personal address |
| When a bank change is real | 26 | `att:309-317`, Marsh End Eggs: some bank changes are real, and the learner has to tell which |

Chip 3 no longer restates the lesson: it says the episode also holds the real thing.

Corner chips (edit-list text, none is a panel name):

- hook: `THE PAYMENTS INBOX` (18)
- define: `WHAT IS INVOICE FRAUD?` (22)
- research: `WHAT ANYONE CAN READ` (20). It says what the shot shows and the caption "Brightwell's website names the supplier." does not: the page is public. Reserve if the owner wants the firm named in the chip: `PUBLIC, ON THEIR SITE` (21)
- build, send: `YOUR EMAIL, AS THE SUPPLIER` (27)
- reply: `THE FINANCE MANAGER REPLIES` (27)
- calm: `SAME TRICK, NO HURRY` (20)
- choice: `WHAT WOULD YOU DO?` (18)
- lesson: `ADAEZE, FINANCE MANAGER` (23)

Seat tabs: left `ATTACKER`, right `DEFENDER`. Both are true here: the learner builds and sends the attack (S3). The reply and lesson chips tie "She" to the woman who gives the lesson: Adaeze is Brightwell's finance manager and the target of the learner's email (`att:5`, `att:379`). The person the viewer fooled is the one who says how to stop it.

**The underline on `calm` (edit layer).** The edit layer has no outline-box element. It has `shot.masks`, flat bars in source pixels with `from` and `to` in shot-local seconds, drawn inside the scaled picture so each aspect keeps them. One bar does the job:

- `{ "x": hyphen-box x, "y": hyphen-box bottom + 1, "w": hyphen-box width, "h": 2, "from": 5.10, "to": 9.0, "color": <caption colour from the edit layer, or the defender blue> }`. Not the attacker red `#8c3b2e`: this is the defend half, and the underline is the only moving mark in it. Check the colour on the first still.
- `Masks` draws at `left: m.x, top: m.y` with no rounding, and a DOM Range rectangle is fractional, so the take rounds `x`, `y` and `w` to whole source pixels (`Math.round`, as the ca18 takes do) and `h` is 2. Otherwise the edge blurs at scale 2 or 3.
- The bar underlines all 16 characters of `pennine-oatmills`, not the hyphen alone. Keep it. If the first still shows the hyphen does not read inside it, add a second 2 px bar under the hyphen only (`hyphen-char` mark, one character, same `from` and `to`, rounded the same way).
- Check on the first still that the `+1` row under the box does not touch the To line when the address wraps at 520 px (`t07n`).
- It comes on hard at 45.60 s, the frame v25 starts, and holds to the cut. 2 source px is 6 output px at zoom 3 and 4 at the 9:16 and 1:1 scale of 2.
- `hyphen-box` is a new mark in `t07` and `t07n` (below). The narrow edit takes its numbers from `t07n`, measured in the post-hide layout (see `t07n` below).
- It is an overlay; the footage is not scaled or moved (M1).

## Framing per aspect

Whole-multiple scales only (M1). Source windows, from `timeline.js` `visibleRect` on a 1920x1080 take (M14):

| Aspect | Zoom | Source window (px) |
|---|---|---|
| 16:9 | 1 / 2 / 3 | 1920x1080 / 960x540 / 640x360 |
| 9:16 | 0.5625 / 1.125 / 1.6875 | 1080 wide with bars / 540x960 / 360x640 |
| 1:1 | 1 / 2 / 3 | 1080x1080 / 540x540 / 360x360 |

No push-ins, no animated scale. Centres are whole source pixels, taken from the take's box marks and rounded.

The narrow takes `t07n` and `t08n` hold their panel at 520 px, centred on x 960 (x 700 to 1220). Every 9:16 gameplay shot is zoom 1.125 on the narrow take and every 1:1 gameplay shot is zoom 2 on it: a 540 px window, x 690 to 1230, with 10 px of ground either side. Narrow-take y values come from that take's own marks, because text wraps differently at 520 px. A 9:16 window is 960 px tall, so its centre y can only run from 480 to 600.

| Shot | 16:9 (wide take) | 9:16 (narrow take, 1.125, 540x960) | 1:1 (narrow take, 2, 540x540) | Note |
|---|---|---|---|---|
| hook (`t07`, `t07n`) | zoom 2, 960x540, centre (960, 420): x 480 to 1440, y 150 to 690 | centre x 960; top edge 12 px above the `list-box` top, clamped to centre y 480 to 600 | centre x 960; top edge 12 px above the `list-box` top | List and reading pane both in frame. The 16:9 window starts below the stage tabs (y 74) and the counters (y 113 to 158). A 960 px tall window cannot always clear the tabs, so `t07n` hides the stage stepper row as well as the counters |
| define (`t07`, `t07n`) | zoom 3, 640x360, centre x 1117 (x 797 to 1437), centre y on the "New account name" line from `body-box` | centre x 960, centre y on the "New account name" line, clamped | centre x 960, centre y on the "New account name" line | The wide reading pane is 581 px (x 826 to 1407), so zoom 3 holds its full width. Only "ending 2290" of the account number shows. The named line sits at the window's middle, clear of the three-line plate |
| calm (`t07`, `t07n`) | zoom 3, 640x360, centre x 1117, top edge 12 px above the `card-box` top (nominal y 160 to 520) | centre x 960, top edge 12 px above the `card-box` top, clamped | centre x 960, top edge 12 px above the `card-box` top | Subject, From line with the hyphen, first body lines, and the underline from 5.10 s. The top 12 px of the button strip (from y 508) is inside the 16:9 window and blank, because the take hides the buttons. The From line must sit in the top three quarters of the window, above the caption plate |
| choice (`t07`, `t07n`) | zoom 2, 960x540, centre x 960 (x 480 to 1440), bottom edge 12 px below the `buttons-box` bottom | centre x 960, bottom edge 12 px below the `buttons-box` bottom, clamped | centre x 960, bottom edge 12 px below the `buttons-box` bottom | The only shot with buttons: list, pane and all four buttons, nothing cut. No narrator, so no plate. Counters hidden |
| research (`t08`, `t08n`) | zoom 2, 960x540, centre on the `harlow-box` mark (nominal (836, 500)); shift x if the window would cut the page block's edge | centre x 960, centre y on `harlow-box`, clamped | centre x 960, centre y on `harlow-box` | Brightwell's page title, "Our suppliers" and the Harlow line |
| build (`t08`, `t08n`) | zoom 2, centre (960, 395): x 480 to 1440, y 125 to 665 | centre x 960; top edge under the hidden "Send as" row, clamped | centre x 960; window holds the From line and the body down to the invoice number | The window starts under the "Send as" row, which the take also hides. The Red flags panel is hidden in the take |
| send (`t08`, `t08n`) | zoom 2, centre on `send-box`, shifted so Send sits in the lower left third and above the one-line plate | centre x 960, centre y on `send-box`, clamped | centre x 960, Send in the lower third, above the plate | Ends on the last builder frame |
| reply (`t08`, `t08n`) | zoom 2, 960x540, centre x 960 (x 480 to 1440); top edge 12 px above the `reply-box` top | centre x 960, top edge 12 px above the `reply-box` top, clamped | centre x 960, top edge 12 px above the `reply-box` top | The whole mail list column (x 512 to 816) is inside the 16:9 window, so the seeded row and the account label are hidden in the take, not cropped out. The "Thanks Derek..." line must end within the top 420 source px of the 16:9 window (the two-line plate starts 432 px down); check on the first still. The body draws at about 32 px in the output |
| lesson (`t05`) | zoom 1, cx 0.5 cy 0.5; masks as in the beat table | zoom 1.125, cx 0.703 (x 1350), cy 0.5; the 540 px window is x 1080 to 1620 and the portrait body is x 1130 to 1570, so 50 px spare; masks as in the beat table (the bar shows as a band about 125 px tall under the caption plate); no push-in | zoom 1; masks as in the beat table | Chat view: lowest scale that keeps Adaeze and the caption (M2) |

Nominal 16:9 numbers were measured on 1920x1080 frames of `t04_payments_inbox` and `t02_attack_run`, which share the layout; confirm each against the new take's marks.

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new take shows no score, tally, grade or debrief page, and keeps the episode brief and any text reading "Authorised exercise", "Red-team" or "red team" out of every frame, hidden or not in the window. Record with `window.__test.throttleFps(20)` as the existing takes do.

**The captures have no pointer.** Frames of `t02` and `t04` show hover glows and no cursor. Nothing in this script relies on seeing a pointer: Send and Trust are shown lit by the game's own button hover style (`.minigame-button:hover`).

**"Hidden" means computed style.** `visible()` in `_ca01.mjs` tests `offsetParent`, which is non-null for a `visibility: hidden` element. Every throw below uses `getComputedStyle(el).visibility`, and the scripts wait for `.tri-actions` to exist, not to be "visible".

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t05_adaeze_end` | lesson | 14.65–22.15 | A3 line 14.946–21.722; `chat-closed` 22.363. The window is the chat view, a full-frame portrait from about 10 s to 22.3 s, so no coffee machine or cooler position shows. Check one frame; do not re-record |

Cached VO reused: v1, v2, v4, v4b, v5 in `~/video-takes-local/ca01/vo_v2/trim/`; the old v3 there is v3's reserve.

Not used: `t01_gwen_hook`, `t03_adaeze_flip` (her line says "the other seat at the kiosk"), `t04_payments_inbox` (opens the pushy item and hovers all four buttons), `t02_attack_run` (it shows "Send as: Red-team analyst" and the "It landed" panel; its marks still give the timings `t08` must match), `t06_payments_verify`, `zprobe`. The first 9 s of `t05_adaeze_end` (the room, with a 0.83 s walk to Adaeze) is not used either: see the dispositions, sell m6.

### New takes

Four recordings: `t07_calm_item`, `t07n_calm_item_narrow`, `t08_attack_run`, `t08n_attack_run_narrow`. Both narrow takes run with `BE_NARROW_PX=520`.

**`t07_calm_item` and `t07n_calm_item_narrow`.** Copy `t04_payments_inbox.mjs`; same entry state.

- Run flags: `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t07_calm_item "--set episode_e1_invoice_fraud_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_supplier_contact_attempts=1" "--hide-hud --zoom-step 1"`. The narrow take uses the same flags with `BE_NARROW_PX=520` and `narrowPanel(page, '.mail-client', 520)`.
- Hidden from the start, by an added style tag: `.tri-progress, .aw-team-tally, .tri-actions { visibility: hidden !important }`. That is the "0 of 6 sorted" line, the "Phish stopped for the team" bar and the verdict buttons. `t07n` also hides the stage stepper row. The take throws if any `.tri-verdict` button, or either counter, has a computed visibility other than hidden while the card is held. If `.tri-actions` is not the buttons' wrapper, hide `.tri-verdicts` instead.
- Action: list held 1.5 s; click row 4, Pennine Oat Mills, "Our bank details have changed (no rush)"; hold the open card 14 s with the pointer off the panel; un-hide `.tri-actions` only (the counters stay hidden) and hold 2.5 s with the pointer still off the panel; move the pointer onto the Trust button and hold 2.5 s. Press nothing.
- Trust must light. The take reads Trust's computed background and border before and after the move and throws if neither changes. If the hover style cannot be made to show, record the hold anyway and say in the take notes that `choice` is a still.
- Judge the lit Trust on the first still (sell R4 m2). If it reads as hover (lighter fill and edge), keep it. If it reads as chosen or as the game's recommendation, fall back to the unlit still (owner question 1's other option) and write that in the take spec and notes; nothing else changes. Do not add a drawn pointer (M15 allows insets of real game assets only).
- Marks: `list-up`, `row_boxes`, `list-box`, `click-calm`, `card-open`, `card-box`, `body-box`, `hyphen-box`, `buttons-hidden`, `buttons-shown`, `buttons-box`, `trust-hover`, `end`. `hyphen-box` is the client rectangle of the substring `pennine-oatmills` in the From address (a DOM Range over those 16 characters; the From address is one text node, `mail-reader.js:296`). The take frame is 1920x1080 with the canvas at (0, 0), so client rectangles equal source pixels. Round x, y and w to integers before writing the mark.
- Narrow checks (`t07n`). The verdict row stacks only under a viewport media query (`inbox-triage-minigame.css:338`, `max-width: 767px`), so narrowing the panel in a 1920 px window keeps the four buttons in one row: the take throws if any button's label is cut (`scrollWidth > clientWidth`). It also throws if the From address wraps or is cut at 520 px. If it does either, hide the list column once the hook section is over, so the reading pane takes the full 520 px for the three card holds, and record again.
- Two layouts in `t07n` (R4 timing m-2). If the list column is hidden after the hook section, the hook (list and reading pane in frame) and the define, `calm` and `choice` shots (reading pane at the full 520 px) are different layouts. Record a `list-hidden` mark at the hide. `body-box`, `card-box`, `hyphen-box` and `buttons-box` are measured in the post-hide layout, so `define`, `calm` and `choice` never take numbers from the hook layout; only `list-box` and `row_boxes` come from the pre-hide layout. If nothing wraps and the list is never hidden, there is one layout and the marks are as listed. In `t07` (16:9) there is one layout: `body-box`, `card-box` and `hyphen-box` are measured once, with the card open.
- Helper: `narrowPanel` is not exported by `_ca01.mjs` (it re-exports `../ca15/_ca15.mjs`, which re-exports `../ca12/_ca12b.mjs`; neither has it). Copy it from `tools/video/takes/ca08/_ca08.mjs:28` into the take or the helper. It reads `BE_NARROW_PX=520`. `t07n` and `t08n` both need it.
- Feeds four shots: hook (from 0.8 s before `click-calm`, 5.0 s), define (6.5 s of the first hold), calm (9.0 s of the first hold; the card is static, so frames may be reused) and choice (3.0 s from 1.5 s before `trust-hover`).

**`t08_attack_run` and `t08n_attack_run_narrow`.** Copy `t02_attack_run.mjs`; fresh game.

- Run flags: `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t08_attack_run "" "--hide-hud --zoom-step 1"`. The narrow take adds `BE_NARROW_PX=520` and `narrowPanel` on `.osint-browser-game-container` and `.mail-client`.
- Hidden, all with `visibility: hidden !important`:
  1. `.mail-redflag-meter`: the Red flags panel and its count.
  2. The builder's "Send as" row, whose value reads "Red-team analyst".
  3. The whole seeded row: the `.mail-row` whose text matches `/Authorised exercise|Red team/i`. Its sender, "Red team lead" (`att:587`), is drawn as `.mail-row-who` on the row's first line, so hiding the subject alone leaves it.
  4. `.mail-account-label`, which the mail client fills with "Red-team analyst <analyst@brightwellfoods.example>" (`mail-client-minigame.js:347`).
- The take throws if any of the four is visible by computed style. It then sweeps the panel: at `frame:reply-held` and at each build slot, every text node whose own and ancestors' computed visibility is visible is tested against S2's full list, `/red[- ]?team|authoris|exercise|\bscope\b|audit|engagement|assessment|pen[- ]?test/i` (plain "test" is left out: it hits "latest" and "contest"), and a match throws with the node's text. The sweep runs on `.mail-client` at `frame:reply-held`, at each build slot, at the `send` mark and on the reply list column, and on the research window (`.ob-root`) at `note-harlow`.
- Blank slot: hiding the seeded row with `visibility: hidden` leaves a blank slot in the list, and the whole list column is inside the 16:9 reply window. Check on the first `reply` still. If the blank reads as a missing row, set `display: none` on that row instead. The row check accepts either (computed `visibility` hidden, or `display` none).
- The reply card's To line prints the message's `to` address, not the account's display name (`mail-reader.js:297`), so it should not read "Red-team analyst". The sweep is the proof: if it throws on the To row, hide that row too.
- Action: as `t02` up to Send, with the same pauses, so the three slots land about 3.6 s apart. After Send the green "It landed" panel shows; wait for `reply-in`, press Done, click the row "Re: Invoice INV-2217", check that "Thanks Derek" is visible, hold the open reply 6.0 s with the pointer off it, then close mail.
- Marks: as `t02`, plus `harlow-box`, `send-box`, `reply-open`, `reply-box`, `frame:reply-held`, `reply-hold-end`.
- Windows, from marks then confirmed on frames:
  - research = `note-harlow` minus 2.0 s, 3.5 s long.
  - build = `slot2` minus 2.4 s, 6.5 s long; it must end before Send lights.
  - send = the 2.0 s ending at the `send` mark + 0.03 s, so it starts at `send` minus 1.97 s. The last frame is the builder with Send lit, one frame after the mark. In `t02` the green panel is up 0.06 s after the press, so 0.1 s is too late. No frame of the green panel.
  - reply = 5.0 s from 0.3 s after `reply-open`.

## Notes for the edit

- The hook, `define` and `calm` show the same email on purpose: the viewer meets it cold, writes one like it, then meets it again knowing what it is. Do not swap in the pushy item.
- v20 starts 0.10 s into the film. The inbox is up from the first frame; the click lands at 0.8 s under the line's first words.
- The crop changes between `define` (body) and `calm` (head). Each is one static hold; the underline is the only thing that moves in `calm`.
- `choice` is silent by rule M9. Keep the music up. Trust lights and is not pressed.
- v25 names the tell and Adaeze gives the defence. They are one argument: you would not spot a hyphen, so ring.
- Close card: stage 1 from 0.8 s, stage 2 from 7.5 s. v30 `onCard: "hide"` and v31 `onCard: "hide"`.
- The 16:9 edit and the narrow edit are two files, as ca16's are. Mask and crop numbers differ between them; VO, cards and times do not.
- The builder shows the game's own field label "Pretext". It stays: it is in-game text, small, and no trailer text uses the word.
- Never on screen: a score, tally, grade or debrief page; "0 of 6 sorted"; the "Phish stopped for the team" bar; the Red flags panel; the "It landed" panel and its ticks; the episode brief; "Send as: Red-team analyst"; the mail client's account label; the seeded "Authorised exercise" row with its sender "Red team lead".
- Render-review notes (not script changes): (1) `choice` shows the answer on the button faces. Verify reads "I would check this by ringing a number I already hold." and is readable at zoom 2 (about 28 px output), so a muted viewer reads the lesson 3 s before Adaeze says it. It reinforces and does not spoil; kept as is (timing R4 m-4). (2) No ambient staff and no human voice before 52.5 s (sell R4 m5): when the render review runs, look at the 17.0 to 52.5 s stretch, not at the close. (3) On `calm` the underline is on from 45.60 s and "hyphen" is spoken near 48.3 s; a muted viewer has the caption pair and 3.9 s of bar, which works (timing R4 m-5, no change).
- Stage 1 of the close shows 6.7 s for a 6.3 s line; `ca.stages.split` 8.0 would give the chips 0.5 s more and leave 2.5 s of stage 2. Accepted (timing R4 m-7).
- No human voice is heard until Adaeze at 52.5 s. Accepted for this round; if a render shows the middle flat, the reply shot is the place for one.

## Owner questions

1. **Trust lit in `choice`.** The wrong button glows for 1.5 s and nobody presses it. Default: yes. The other option is a plain still.
2. **The 16:9 chip row at 48 px.** Three chips fit at 48 px; 56 px needs two characters fewer in the row. Default: keep the three chips as worded.
3. **Episode wording** (table below): still open for the batch. The trailer does not wait on it.

## Requests to CA0 (not in this commit)

- Rules file: M12 already lets a line drop its burned caption when a card shows its words, but it sits under cast lines. One sentence in M5 saying the same for narrator lines would stop the next reviewer logging v2, v23, v30 and v31.
- `CaVo.tsx` header comment says "ca_open shots: no caption"; the code captions them. One-line fix.

## Episode text changes requested

No scenario or ink file is edited by this script. These rows log wording the trailer keeps out of frame; they are for the owner's batch decision and do not block the trailer.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | `ca01_invoice_fraud/scenario.json.erb:5` and `:379`; `_defend/scenario.json.erb:336` | "You're on an authorised exercise at Brightwell Foods ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the scammer: ..." | Logged, open |
| 2 | `scenario.json.erb:349`; `_defend:323` (`scopeNote`) | "Authorised exercise at Brightwell Foods ... In scope: ..." | As row 1 | Logged, open |
| 3 | `scenario.json.erb:587` and `:592-593` (seeded email) | From "Red team lead", subject "Authorised exercise: Brightwell Foods" | As row 1. The whole row is hidden in `t08` | Logged, open |
| 4 | `ink/adaeze_okafor.ink:49` and `:47` | "Welcome to the Brightwell exercise ... write one email as the red team"; "take the other seat at the kiosk" | As row 1; neither line is used | Logged, open |
| 5 | The sending account (`displayName`, `scenario.json.erb:557`; `defaultAccount: "analyst"`, `:368`) | Displays as "Red-team analyst" in the builder's "Send as" row and the mail client's account label | As row 1. Both hidden in `t08` | Logged, open |

## R3 dispositions

| Review | Finding | Disposition |
|---|---|---|
| sell | M1: "It's fake." lands 0.54 s after "...training you can play." | Fixed. v21 is "The email's fake. Pay that account and the money's gone." (10 words, 5.70 s, gap 0.60 s), with the review's reserve and captions |
| sell | m1: "This one's polite." contrasts with nothing | Fixed. v24 "This one doesn't push. It says no rush."; v25 at 45.60 s; reserve "No pressure. It says no rush." |
| sell | m2: nobody says who "She" is | Fixed with two chips: `THE FINANCE MANAGER REPLIES`, `ADAEZE, FINANCE MANAGER`. v22 unchanged |
| sell | m3: the picture does not point at the hyphen | Fixed as an underline. The edit layer has no outline box; `shot.masks` draws a timed flat bar, so one 2 px bar under `pennine-oatmills` comes on at v25's start. New mark `hyphen-box` |
| sell | m4: chip 3 is the lesson again | Fixed: "When a bank change is real" (26) |
| sell | m5: "Their own website" follows "the attacker" | Fixed: v3 re-voiced as "Brightwell's website names the supplier." (2.85 s, gap 0.45 s). The cached clip is its reserve |
| sell | m6: the film never shows the office | Not taken. The only walk-up on disk is the first seconds of `t05_adaeze_end`: a 0.83 s walk (marks `walk-start` 2.007, `walk-end` 2.840) in the training room, small in a black surround at zoom 1, with the coffee machine and cooler in frame. It is not a clean office shot, and a new take is out of scope for this round. Left for the render review |
| timing | M-1: v1 has no caption and `ca-open` does not show its words | Fixed: v1 burned as ca16's three lines (23, 27, 13); frame check in 1:1 and 9:16 noted |
| timing | M-2: the 1:1 close does not fit; no wordmark or layout given | Fixed: logo wordmark, `mark_y` 0.14, explicit `timing`. Probe linted and stilled: 48, 56 and 32 px in 16:9, 9:16 and 1:1, three chips kept. The "drop the third chip" instruction is gone |
| timing | M-3: 9:16 widths were the 16:9 figures | Fixed: the window table gives 1080, 540 and 360 px; `t07n` and `t08n` at 520 px; every 9:16 gameplay shot at 1.125 and every 1:1 gameplay shot at 2 on the narrow take; each narrow window re-derived from marks. The verdict row's stacking rule is a viewport query and does not fire in a narrowed panel; the take checks the row and the From line at 520 px |
| timing | M-4: "Red team lead" shows in the reply shot | Fixed: the whole seeded row hidden and in the throw list and "Never on screen"; a text sweep of the panel added. The To line prints an address (`mail-reader.js:297`); the sweep proves it |
| timing | m-1: the send window includes green-panel frames | Fixed: the window ends at the `send` mark + 0.03 s; the press is 1.97 s in |
| timing | m-2: crop centre x 1117 is wrong at zoom 2 | Fixed: `choice` and `reply` centred on x 960 (x 480 to 1440). Zoom-3 windows keep x 1117 |
| timing | m-3: no pointer in the captures | Fixed: the script says so and relies on no pointer. `choice` moves the pointer onto Trust so the button lights for the last 1.5 s; if the hover cannot be shown the shot is logged as a still |
| timing | m-4: v30's words appear 0.70 s after the voice | Fixed: `tag` 0.8 and v30 starts at 0.8 s of the card, the same frame. The close gains one beat so v31 keeps its gaps |
| timing | m-5: `onCard: "hide"` needs a rule note; v2's card drops "First," | v2's note changed. The rule sentence is a request to CA0; M12 already allows it |
| timing | m-6: the `calm` crop does not end above the buttons | Fixed: the clause is replaced by what is true (12 px of the hidden strip is inside the window) |
| timing | m-7: hidden checks must use computed style | Fixed: stated once for both takes; waits use existence, throws use `getComputedStyle` |
| timing | m-8: the lesson captions have no times | Fixed: 0.30–3.12, 3.12–4.81, 4.81–7.07 s of the shot, by word share, to confirm against the take |
| timing | m-9: `choice` is no longer a choice a viewer could get wrong | Accepted and said plainly: the shot is the viewer's turn on what to do, with the wrong button lit. Moving it ahead of v25 would not help, because v21 has already said the email is a fake |
| timing | m-10: chip 3 repeats the lesson | Fixed with sell m4 |
| timing | m-11: `reply` text size and plate; stale `CaVo` comment | Reply window set so the body ends above the plate, check on the first still. The comment is a request to CA0 |
| own check | The mail client's account label reads "Red-team analyst <...>" (`mail-client-minigame.js:347`) and sits in the reply window | Fixed: `.mail-account-label` hidden in `t08` and in the throw list |
| own check | "When a bank change is real" makes the 16:9 chip row 76 characters; 56 px needs 74 | Accepted: the still shows 48 px in 16:9, readable. Owner question 2 |

## R4 dispositions (r7 to r8)

| Review | Finding | Disposition |
|---|---|---|
| timing | M-1: the lesson shot's subtitle bar has no mask geometry; the first 0.3 s shows the previous line | Fixed. Beat-table lesson row gives `{x:0,y:890,w:1920,h:170,from:0,to:7.5}` over the whole shot in all three aspects, plus `{x:1870,y:14,w:40,h:32,from:0,to:7.5}` over the close X. One still per aspect to check |
| timing | m-1: underline bar not in whole pixels; marks all 16 characters | Fixed: x, y, w rounded to whole source pixels, h 2; the `+1` clearance checked on the first still; 16-character bar kept with the hyphen-only second bar as the fallback |
| timing | m-2: `t07n` may need two layouts | Fixed: `list-hidden` mark; `body-box`, `card-box`, `hyphen-box` and `buttons-box` measured post-hide; `t07` is one layout |
| timing | m-3: `narrowPanel` not in the helper chain | Fixed: copy from `tools/video/takes/ca08/_ca08.mjs:28`; reads `BE_NARROW_PX=520` |
| timing | m-4: `choice` button faces carry the answer | Kept as is, per owner. Added to the render-review notes |
| timing | m-5: no `hyphen` word until v25's last word | No change; logged in the render-review notes |
| timing | m-6: 9:16 lesson has no centre | Fixed: zoom 1.125, cx 0.703 (x 1350), window x 1080 to 1620 |
| timing | m-7: stage 1 is 6.7 s on a 6.3 s line | Accepted; `split` 8.0 noted as the option. No change to length or cuts |
| sell | m1: `t08` sweep narrower than S2's list and in too few places | Fixed: regex widened to S2's list; runs on `.mail-client` (reply, each build slot, `send`, reply list column) and on `.ob-root` at `note-harlow`; blank-slot check added with `display: none` fallback |
| sell | m2: lit Trust may read as a recommendation | Fixed as a rule: judge on the first still; if it reads as chosen or recommended, use the unlit still and note it in the take spec. No drawn pointer |
| sell | m3: research chip repeats v3's caption | Fixed: `WHAT ANYONE CAN READ` (20); `PUBLIC, ON THEIR SITE` (21) as reserve. No VO or time change |
| sell | m4: underline in the attacker's red | Fixed: caption colour or defender blue, checked on the first still; hyphen-only bar as the fallback |
| sell | m5: no ambient staff, no human voice until 52.5 s | Note for the render review only, as the reviewer asked |
