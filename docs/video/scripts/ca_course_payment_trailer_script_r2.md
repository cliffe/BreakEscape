# Payment fraud course trailer, script r2 (pilot draft)

Status: draft for review, 12 Dec 2026. Not voiced (except the cached lines named below), not recorded, not rendered. Length 72.5 s. Edit lists: `tools/video/edits/ca_course_payment_r2.json` (16:9) and `ca_course_payment_r2_narrow.json` (9:16 and 1:1). Rules: `docs/video/recipes/ca-trailer-rules.md` (it wins over `course-trailer.md`); outline `docs/video/CA_TRAILER_OUTLINE.md` section 4 row 2.

## Brief

- **Audience:** staff who handle or approve payments, executive assistants and PAs, and the people who buy training for them. The course page plays muted first, so every narrator line is captioned.
- **What it sells:** the Payment fraud course (ca01 invoice fraud, ca04 executive impersonation, ca07 cloned voice). Seed listing: "Send the fake invoice yourself, then guard the payments inbox it lands in." (`Hacktivity/db/seeds/awareness_event.rb:164-166`). The course also holds a starting and a final finance check (`:73-74`, `:82-83`).
- **Aims:** the attacker seat first (you build each scam), then the defender seat on the same trick, one habit, and a payoff on each side: the scam lands, and a defender catches one. Curious tone, no fear. No padding.
- **Habit line.** First sentence, quoted exactly from `/home/cliffe/Files/Projects/Code/Hacktivity/db/seeds/awareness_event.rb:162-163` (course "Payment fraud"): "Before you pay, or change anyone's bank details, ring a number you already hold." (The full seed line continues "Never use the one in the message, however senior it sounds."; the trailer shows only the first sentence.)
- **Rules applied:** narrator Sulafat through the film; short chapter cards (attacker, defend) and each point said over footage; the open is an in-world voiced line; no narrator over a cast line, and none over a visible game dialogue bar; the game's own bar is the caption in 16:9, and in 9:16 and 1:1 the bar is masked and a burned caption replaces it, so no aspect shows both; no spoiler masks (CA); pixel art at whole scales only (16:9 zoom 1 or 2; 9:16 zoom 0.5625 or 1.125; 1:1 zoom 1 or 2; chat shots at zoom 1 and 1.125); narrator at most 3.0 words per second by the M3 stops read, at least 0.4 s clear after every cue; UK English, no em dashes, "Cyber Security" not used; caption, card and chip lines at most 28 characters.
- **Music:** PeaceFolk "Guitar Motif", 120 bpm, as ca01. Every shot is a multiple of 0.5 s, so every cut is on the beat.
- **Cards:** the open card, the two chapter cards and the close, plus one 3.0 s check card, because no take of the finance-check screen exists (see Retakes, N1).

## Shot table

Takes are in `~/video-takes-local/<episode>/takes/`. "Text px" is the output size of the game's 16 px UI font at 16:9 / 9:16 / 1:1 (16 source px x output scale, as measured in the ca07 trailer script; the `t04n` panel width below was measured from a frame). Values under 32 are marked and go on the retake list.

| # | Time | Dur | Footage (source in to out) | On screen | Narrator cue | Game line | Text px |
|---|---|---|---|---|---|---|---|
| 1 | 0.0-5.0 | 5.0 | ca01 `t01_gwen_hook` 9.42-14.42, Gwen in chat view. Zoom 1 / 1.125 / 1 | 16:9: the game's bar. 9:16 and 1:1: bar masked, burned caption | none | Gwen: "Heard you've been through the inbox. Some real traps in there lately." | bar 16:9; burned caption elsewhere |
| 2 | 5.0-9.5 | 4.5 | `ca-open` card | "Payment fraud" / "Three scams." / "You run each one first." | c1: "Three ways to trick someone into paying." | none | card |
| 3 | 9.5-12.5 | 3.0 | red chapter card | "You play the attacker" | v2 (cached ca01 clip): "First, you play the attacker." caption hidden (card says it) | none | card |
| 4 | 12.5-16.5 | 4.0 | ca01 `t02_attack_run` 20.5-24.5, supplier email being built (From, Pretext, Ask). Zoom 2 / 0.5625 / 1 | chip INVOICE FRAUD | a1: "Fake the supplier's bank change." | none | 32 / **16** / **16** (narrow retake R1) |
| 5 | 16.5-21.0 | 4.5 | ca04 `t02_attack_run` 19.475-23.975 (narrow `t02n_attack_run` 19.4-23.9): email as the managing partner to her assistant. Zoom 2 / 1.125 / 2 | chip EXECUTIVE IMPERSONATION | a2: "Email the boss's assistant, as the boss." | none | 32 / 32 / 32 |
| 6 | 21.0-25.0 | 4.0 | ca07 `t02_attack_run` 34.5-38.5 (narrow `t02b_attack_run_narrow` 32.2-36.2): the email built to back the cloned call, pretext and slot set. Zoom 2 / 1.125 / 2 | chip CLONED VOICE | a3: "Email to confirm the cloned call." | none | 32 / 32 / 32 (`t02b` panel position assumed, check one still) |
| 7 | 25.0-29.0 | 4.0 | ca04 `t02_attack_run` 35.84-39.84 (narrow `t02n` 35.2-39.2): the PA's reply "Will do, Catherine. I'll get it paid before you land and keep it off the finance thread." Zoom 2 / 1.125 / 2 | chip EXECUTIVE IMPERSONATION | l1: "Then watch it land." | none | 32 / 32 / 32 |
| 8 | 29.0-31.5 | 2.5 | blue chapter card | "Now you defend" | b1: "Now you defend." caption hidden | none | card |
| 9 | 31.5-35.5 | 4.0 | ca01 `t04_payments_inbox` 7.0-11.0: the bank-change email open in the payments inbox. Zoom 2 / 0.5625 / 1 | chip INVOICE FRAUD | d1: "Spot the fake bank change." | none | 32 / **16** / **16** (R2) |
| 10 | 35.5-39.5 | 4.0 | ca04 `t04_pa_inbox.B` 5.0-9.0 (narrow `t04n_pa_inbox.B` 5.5-9.5): PA inbox, "About to board: need this paid" and the voicemail rows lit in turn. Zoom 2 / 0.5625 / 1 (narrow) | chip EXECUTIVE IMPERSONATION | d2: "Urgent boss message? Check first." | none | 32 / **16** / **16** (R4) |
| 11 | 39.5-47.5 | 8.0 | ca07 `t06_graham_pick` 19.95-27.95, Graham in chat view. Zoom 1 / 1.125 / 1 | 16:9: the game's bar. 9:16 and 1:1: bar masked, burned caption. chip CLONED VOICE | none | Graham: "Sounds just like him. Ashcarr Haulage have changed bank, and he wants them paid today. Go ahead?" | bar 16:9; burned caption elsewhere |
| 12 | 47.5-50.5 | 3.0 | check card | "Finance check" / "Before and after" | k1 starts here: "A short check before and after shows what changed." (burned caption on) | none | card |
| 13 | 50.5-57.5 | 7.0 | ca01 `t06_payments_verify` 5.1-12.1: the bank-change card, the Verify choice hovered (about 53.0) and clicked (54.0), the "what made you say that" sheet. Zoom 2 (cy 0.4) / 0.5625 / 1 | chip INVOICE FRAUD. Habit sentence as the h1 caption, three lines | k1 tail to 52.83, then h1: "Ring a number you already hold." | none | 32 / **16** / **16** (R3) |
| 14 | 57.5-63.0 | 5.5 | ca01 `t05_adaeze_end` 9.3-14.8, Adaeze in chat view. Zoom 1 / 1.125 / 1 | 16:9: the game's bar. 9:16 and 1:1: bar masked, burned caption. chip INVOICE FRAUD | none | Adaeze: "You stopped the bank-change email, so Harlow got paid the right way." | bar 16:9; burned caption elsewhere |
| 15 | 63.0-72.5 | 9.5 | `ca-close`, split at 5.6 s | name, "The only security awareness / training where you play / the attacker first.", then "Play the attack · Learn to stop it", "Learn on Hacktivity.co.uk" | only (batch clip 4.752 s) then cta (batch clip 3.048 s), both caption hidden | none | card |

The close is the same one shipped in `ca16_trailer_r6.json` (same three `only` lines, same Sulafat_v2 `only.mp3` and `cta.mp3` batch clips, same timing block), so the "only" claim is the house line already in use. No flag.

## Narrator cues

M3: rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s per internal stop; the longer governs. Pace is words divided by the governing read (so 1.75 words/s for every unvoiced line; the cached and batch clips are measured). Slack is the time from the cue's end to the next cut or cue.

| id | Text | Words | Stops | Rate (s) | Stops read (s) | Start | End | Slack | Words/s |
|---|---|---|---|---|---|---|---|---|---|
| c1 | Three ways to trick someone into paying. | 7 | 0 | 3.99 | 3.47 | 5.10 | 9.09 | 0.41 to the 9.5 cut | 1.75 |
| v2 | First, you play the attacker. | 5 | 1 | 2.40 measured | | 9.70 | 12.10 | 0.40 to the 12.5 cut | 2.08 |
| a1 | Fake the supplier's bank change. | 5 | 0 | 2.85 | 2.48 | 12.70 | 15.55 | 0.95 | 1.75 |
| a2 | Email the boss's assistant, as the boss. | 7 | 1 | 3.99 | 3.77 | 16.60 | 20.59 | 0.41 to the 21.0 cut | 1.75 |
| a3 | Email to confirm the cloned call. | 6 | 0 | 3.42 | 2.97 | 21.10 | 24.52 | 0.48 | 1.75 |
| l1 | Then watch it land. | 4 | 0 | 2.28 | 1.98 | 25.20 | 27.48 | 1.52 | 1.75 |
| b1 | Now you defend. | 3 | 0 | 1.71 | 1.49 | 29.20 | 30.91 | 0.59 | 1.75 |
| d1 | Spot the fake bank change. | 5 | 0 | 2.85 | 2.48 | 31.70 | 34.55 | 0.95 | 1.75 |
| d2 | Urgent boss message? Check first. | 5 | 1 | 2.85 | 2.78 | 35.70 | 38.55 | 0.95 | 1.75 |
| k1 | A short check before and after shows what changed. | 9 | 0 | 5.13 | 4.46 | 47.70 | 52.83 | 0.37 to h1 | 1.75 |
| h1 | Ring a number you already hold. | 6 | 0 | 3.42 | 2.97 | 53.20 | 56.62 | 0.88 | 1.75 |
| only | The only security awareness training where you play the attacker first. | 11 | | 4.752 measured | | 63.80 | 68.55 | 0.05 to the split | 2.31 |
| cta | Learn on Hacktivity.co.uk. | 3 | | 3.048 measured | | 68.90 | 71.95 | 0.55 to the end | 0.98 |

Every cue has at least 0.4 s clear, except the `only` clip against the close card's stage split (0.05 s; the same as ca16 r6, so the call to action starts on stage 2 as intended). No cue is over 3.0 words/s. No narrator runs over a game line (shots 1, 11 and 14 carry cast lines only).

**k1 crosses a cut.** The card (shot 12) is 3.0 s but k1 needs 5.13 s, so its last 2.3 s plays over the first part of shot 13, before the Verify is hovered. This breaks the rule that a line ends before the cut. It goes away if a finance-check take exists (N1): shot 12 becomes 5.5 s of footage and the card is dropped.

## Captions and on-screen text (each line at most 28 characters)

- c1: "Three ways to trick" (19) / "someone into paying." (20).
- v2 and b1: shown by the cards, caption hidden.
- a1: "Fake the supplier's" (19) / "bank change." (12).
- a2: "Email the boss's assistant," (27) / "as the boss." (12).
- a3: "Email to confirm" (16) / "the cloned call." (16).
- l1: "Then watch it land." (19).
- d1: "Spot the fake" (13) / "bank change." (12).
- d2: "Urgent boss message?" (20) / "Check first." (12).
- k1: "A short check before and" (24) / "after shows what changed." (25).
- h1 (caption is the habit sentence, exact first sentence from the seed): "Before you pay, or change" (25) / "anyone's bank details, ring" (27) / "a number you already hold." (26).
- Open card company line: "Three scams." (12) / "You run each one first." (23).
- Chips: INVOICE FRAUD, EXECUTIVE IMPERSONATION (23, the episode title), CLONED VOICE.
- Cast lines: 16:9 uses the game's own bar; 9:16 and 1:1 mask the bar (rectangle y 890-1080 of the take) and burn the line as a caption.

## What each line claims, and where it is true

- c1, a1-a3: each episode has an attack the learner builds and sends: ca01 a bank-change email in the supplier's name (`ca01_invoice_fraud/scenario.json.erb:546-549`), ca04 an email as the managing partner to her assistant Tomás (`ca04_exec_whaling/scenario.json.erb:385`), ca07 an email that backs a cloned-voice call (`ca07_voice_ceo/scenario.json.erb:5`, `:29`).
- l1 and shot 7: the ca04 reply in the attacker's inbox, "Will do, Catherine. I'll get it paid before you land and keep it off the finance thread." The landed screen reads "It landed. They acted on it."
- d1, d2, shot 10: bank-change emails in the ca01 payments inbox (`ca01_invoice_fraud/scenario.json.erb:186`, `:352`); "About to board: need this paid before I land" and the voicemails in the ca04 PA inbox (`ca04_exec_whaling/scenario.json.erb:177`, `:210`, `:245`).
- Shot 11: Graham's cast line in ca07's defend half, the cloned call working on someone.
- k1: seed briefs, "to measure what changes" and "to measure what changed" (`awareness_event.rb:82-83`); the finance pair is `ca_pre_finance_ab` and `ca_post_finance_ab` (`:73-74`).
- h1 and the caption: first sentence of the course habit (`awareness_event.rb:162-163`). Shot 13 shows the Verify choice, whose label in the game reads "I would check this by ringing a number I already hold."
- Shot 14: Adaeze's line after the learner stops the bank-change email (ca01 end of mission).

## Lint sprite check

Every source range now comes from a take whose player sprite is not `cliffe_schreuders`: ca01 `t01_gwen_hook`, `t05_adaeze_end` (female_office_worker_v2); ca01 `t02_attack_run`, `t04_payments_inbox`, `t06_payments_verify` (no sprite marker, so the check cannot flag them); ca04 `t02`, `t02n`, `t04`, `t04n` (female_office_worker_v2); ca07 `t02_attack_run`, `t02b_attack_run_narrow`, `t06_graham_pick` (female_office_worker_v2). The ca07 `t02c`, `t02d`, `t05c`, `t05d` and `t04c` takes carry `cliffe_schreuders` from their first mark to the end, so no range of them is usable.

## Retakes and new takes

Takes must set `BE_SPRITE` so the player is not `cliffe_schreuders`. Narrow means the viewport that gives a game panel of about 500 px (as ca07 `t02d`/`t05d`, whose panel boxes are 444-496 px wide); recorded for 9:16 at zoom 1.125 and 1:1 at zoom 2.

| Id | Episode | Layout | Exactly what must be on screen | Why |
|---|---|---|---|---|
| R1 `t02n_attack_run` | ca01 | narrow | The email composer with the From, To, Subject, Pretext and Ask rows, 4.0 s around the pretext being set (as the wide 20.5-24.5 range). | Wide panel is 960 px; at the whole scales that fit 9:16 and 1:1 (0.5625 and 1) the 16 px UI text is 16 output px, under the 32 floor. 2x would crop the panel. |
| R2 `t04n_payments_inbox` | ca01 | narrow | The payments inbox with the "Updated bank details, please action today" card open, From line and body readable, the Trust / Report / Delete / Verify buttons in view, 4.0 s. | Same reason as R1. |
| R3 `t06n_payments_verify` | ca01 | narrow | The same card, the Verify button hovered, clicked, the "what made you say that" sheet, 7.0 s (as wide 5.1-12.1). | Same reason as R1. This is the habit shot (h1). |
| R4 `t04n_pa_inbox.C` | ca04 | narrow, redo | The PA inbox list with the "About to board: need this paid" row and the voicemail rows lit in turn, 4.0 s. | Frame check of `t04n_pa_inbox.B`: its panel is x 580-1339, 760 px wide (the wide take is 480-1439, 960 px). That is not narrow. At 1.125 the 540 px window crops the panel; at 0.5625 and 1 the text is 16 output px. |
| N1 `t_check_pre` | any | wide and narrow | The finance check's first question screen (`ca_pre_finance_ab`), 5.5 s, with the question text and answers readable. | Lets k1 sit on footage and removes the 3.0 s card. No take of this screen exists. |
| N2 `t01b_gwen_caught` | ca01 | wide | Gwen Pritchard in chat view after the learner has caught the bank-change email, her voiced line "Good spot on that bank-details email. That one would've sailed straight through." (`scenarios/_office_kit/ink/gwen_pritchard_ambient.ink:28`), the game bar on, 5.5 s with 0.3 s lead and 0.8 s tail. | Optional upgrade of shot 14, which uses Adaeze's line because no Gwen take of this state exists. It also answers Gwen's opener. |
| N3 `t05e_cloned_play` | ca07 | wide and narrow | The cloned voicemail playing through its second line, "The Leeds site: the agent needs the deposit, eighteen thousand four hundred, before five today or it goes to the other bidder." (`ca07_voice_ceo/scenario.json.erb:245`), transcript in the panel, about 6 s, from 14 s into the voicemail. | Optional new opener on a money line. A take with that audio exists (`t05c`, `t05d`) but it carries `cliffe_schreuders`, so the lint rejects every range of it. Not used in r2. |

Not retakes: shots 1, 5, 6, 7, 11 and 14 render at all three aspects as they are. Shot 6 in 9:16 and 1:1 assumes the `t02b` panel sits where the `t02d` panel does; confirm with one still.

## Open questions for the owner

1. **Opener.** r2 keeps Gwen's hook at 5.0 s because no clean-sprite take has a money line (N3) and no take has her "Good spot" line (N2). Retake N3 or accept Gwen?
2. **h1 caption.** The caption shows the whole first sentence of the habit (14 words); the narrator says only "Ring a number you already hold." The edit format has no text overlay for gameplay shots, so the caption plate carries the quote for the 3.4 s the cue lasts. Accept, or ask for the narrator to say the full sentence (about 7.5 s by the stops read, so shot 13 would grow)?
3. **k1 over a cut** (see above): accept until N1 exists?
4. **Shot 11** is 8.0 s of one talking head, with no narrator. Trim it to Graham's first two sentences if the film feels slow, at the cost of cutting his line before "Go ahead?"
5. **c1 and the open card** both say "three". If the card line is kept, c1 could become "Three ways to get a payment made."
6. **Length** is 72.5 s, within the shipped 71-75 s range.
