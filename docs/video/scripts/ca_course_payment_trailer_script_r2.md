# Payment fraud course trailer, script r2 (pilot draft)

Status: draft for review, 12 Dec 2026. Not voiced (except the cached lines named below), not recorded, not rendered. Length 75.0 s. Several shots rest on takes that are not recorded yet (list at the end); the edit lists point at their planned file names and the lint reports them as missing. Edit lists: `tools/video/edits/ca_course_payment_r2.json` (16:9) and `ca_course_payment_r2_narrow.json` (9:16 and 1:1). Rules: `docs/video/recipes/ca-trailer-rules.md` (it wins over `course-trailer.md`); outline `docs/video/CA_TRAILER_OUTLINE.md` section 4 row 2.

## Brief

- **Audience:** staff who handle or approve payments, executive assistants and PAs, and the people who buy training for them. The course page plays muted first, so every narrator line is captioned.
- **What it sells:** the Payment fraud course (ca01 invoice fraud, ca04 executive impersonation, ca07 cloned voice). Seed listing: "Send the fake invoice yourself, then guard the payments inbox it lands in." (`Hacktivity/db/seeds/awareness_event.rb:164-166`). The course also holds a starting and a final finance check (`:73-74`, `:82-83`).
- **Aims:** the attacker seat first (you build each scam), then the defender seat on the same trick, one habit, and a payoff on each side: the scam lands, and a defender catches one. Curious tone, no fear. No padding.
- **Habit line.** First sentence, quoted exactly from `/home/cliffe/Files/Projects/Code/Hacktivity/db/seeds/awareness_event.rb:162-163` (course "Payment fraud"): "Before you pay, or change anyone's bank details, ring a number you already hold." (The full seed line continues "Never use the one in the message, however senior it sounds."; the trailer shows only the first sentence.)
- **Rules applied:** narrator Sulafat through the film; short chapter cards (attacker, defend) and each point said over footage; the open is an in-world voiced line; no narrator over a cast line, and none over a visible game dialogue bar; the game's own bar is the caption in 16:9, and in 9:16 and 1:1 the bar is masked and a burned caption replaces it, so no aspect shows both; no spoiler masks (CA); pixel art at whole scales only (16:9 zoom 1 or 2; 9:16 zoom 0.5625 or 1.125; 1:1 zoom 1 or 2; chat shots at zoom 1 and 1.125); narrator at most 3.0 words per second by the M3 stops read, at least 0.4 s clear after every cue; UK English, no em dashes, "Cyber Security" not used; caption, card and chip lines at most 28 characters.
- **Music:** PeaceFolk "Guitar Motif", 120 bpm, as ca01. Every shot is a multiple of 0.5 s, so every cut is on the beat.
- **Cards:** the open card, the two chapter cards and the close only. no check card: the finance-check screen is planned as footage (take N1).

## Shot table

Takes are in `~/video-takes-local/<episode>/takes/`. "Text px" is the output size of the game's 16 px UI font at 16:9 / 9:16 / 1:1 (16 source px x output scale, as measured in the ca07 trailer script; the `t04n` panel width below was measured from a frame). Values under 32 are marked and go on the retake list.

| # | Time | Dur | Footage (source in to out) | On screen | Narrator cue | Game line | Text px |
|---|---|---|---|---|---|---|---|
| 1 | 0.0-5.0 | 5.0 | ca07 N3 `t05e_cloned_play` (narrow `t05f_cloned_play`) 0.0-5.0: the cloned voicemail playing, "The Leeds site: the agent needs the deposit, eighteen thousand four hundred, before five today." Zoom 1 / 1.125 / 1 | 16:9: the game's bar. 9:16 and 1:1: bar masked, burned caption | none | Voicemail, as left (lines 0.3-4.4) | bar 16:9; burned caption elsewhere |
| 2 | 5.0-9.5 | 4.5 | `ca-open` card | "Payment fraud" / "Three scams." / "You run each one first." | c1: "Three ways to get a payment made." | none | card |
| 3 | 9.5-12.5 | 3.0 | red chapter card | "You play the attacker" | v2 (cached ca01 clip): "First, you play the attacker." caption hidden (card says it) | none | card |
| 4 | 12.5-16.5 | 4.0 | ca01 `t02_attack_run` 20.5-24.5, supplier email being built (From, Pretext, Ask). Zoom 2 / 0.5625 / 1 | chip INVOICE FRAUD | a1: "Fake the supplier's bank change." | none | 32 / **16** / **16** (retake R1) |
| 5 | 16.5-21.0 | 4.5 | ca04 `t02_attack_run` 19.475-23.975 (narrow `t02n_attack_run` 19.4-23.9): email as the managing partner to her assistant. Zoom 2 / 1.125 / 2 | chip EXECUTIVE IMPERSONATION | a2: "Email the boss's assistant, as the boss." | none | 32 / 32 / 32 |
| 6 | 21.0-25.0 | 4.0 | ca07 `t02_attack_run` 34.5-38.5 (narrow `t02b_attack_run_narrow` 32.2-36.2): the email built to back the cloned call. Zoom 2 / 1.125 / 2 | chip CLONED VOICE | a3: "Email to confirm the cloned call." | none | 32 / 32 / 32 (`t02b` panel position assumed, check one still) |
| 7 | 25.0-29.0 | 4.0 | ca04 `t02_attack_run` 35.84-39.84 (narrow `t02n` 35.2-39.2): the PA's reply "Will do, Catherine. I'll get it paid before you land and keep it off the finance thread." Zoom 2 / 1.125 / 2 | chip EXECUTIVE IMPERSONATION | l1: "Then watch it land." | none | 32 / 32 / 32 |
| 8 | 29.0-31.5 | 2.5 | blue chapter card | "Now you defend" | b1: "Now you defend." caption hidden | none | card |
| 9 | 31.5-35.5 | 4.0 | ca01 `t04_payments_inbox` 7.0-11.0: the bank-change email open in the payments inbox. Zoom 2 / 0.5625 / 1 | chip INVOICE FRAUD | d1: "Spot the fake bank change." | none | 32 / **16** / **16** (R2) |
| 10 | 35.5-39.5 | 4.0 | ca04 `t04_pa_inbox.B` 5.0-9.0 (narrow `t04n_pa_inbox.B` 5.5-9.5): PA inbox rows lit in turn. Zoom 2 / 0.5625 / 1 (narrow) | chip EXECUTIVE IMPERSONATION | d2: "Urgent boss message? Check first." | none | 32 / **16** / **16** (R4) |
| 11 | 39.5-45.5 | 6.0 | ca07 `t06_graham_pick` 20.05-26.05, Graham in chat view: "Sounds just like him. Ashcarr Haulage have changed bank, and he wants them paid today." Zoom 1 / 1.125 / 1 | 16:9: the game's bar. 9:16 and 1:1: bar masked, burned caption. chip CLONED VOICE | none | Graham, as left (lines 0.12-5.9) | bar 16:9; burned caption elsewhere |
| 12 | 45.5-51.5 | 6.0 | N1 `t_check_pre` (narrow `t_check_pre_n`) 0.0-6.0: the finance check's first question screen. Zoom 2 / 1.125 / 2 (placeholder framing until the take exists) | none | k1: "A short check before and after shows what changed." | none | 32 / 32 / 32 if the take shows the 16 px UI at 2x |
| 13 | 51.5-60.5 | 9.0 | ca01 `t06_payments_verify` 5.1-14.1: the bank-change card, Verify hovered and clicked, the "what made you say that" sheet, the result. Zoom 2 (cy 0.4) / 0.5625 / 1 | chip INVOICE FRAUD. Habit sentence as the cue caption, three lines | h1: "Before you pay, or change anyone's bank details, ring a number you already hold." | none | 32 / **16** / **16** (R3) |
| 14 | 60.5-65.5 | 5.0 | N2 `t01b_gwen_caught` (narrow `t01c_gwen_caught`) 0.0-5.0, Gwen in chat view: "Good spot on that bank-details email. That one would've sailed straight through." (lines 0.3-4.0). Zoom 1 / 1.125 / 1 | 16:9: the game's bar. 9:16 and 1:1: bar masked, burned caption. chip INVOICE FRAUD | none | Gwen, as left | bar 16:9; burned caption elsewhere |
| 15 | 65.5-75.0 | 9.5 | `ca-close`, split at 5.6 s | name, "The only security awareness / training where you play / the attacker first.", then "Play the attack · Learn to stop it", "Learn on Hacktivity.co.uk" | only (batch clip 4.752 s) then cta (batch clip 3.048 s), both caption hidden | none | card |

Fallbacks, if a planned take is late or fails: shot 1 becomes Gwen's hook, ca01 `t01_gwen_hook` 9.42-14.42 (5.0 s, voiced, "Heard you've been through the inbox. Some real traps in there lately.", zoom 1 / 1.125 cx .7 / 1). Shot 14 becomes Adaeze, ca01 `t05_adaeze_end` 9.3-14.8 (5.5 s, voiced, "You stopped the bank-change email, so Harlow got paid the right way.", cx .69); it needs 0.5 s taken from another shot to stay at 75.0 s. Shot 12 becomes a 3.0 s card ("Finance check" / "Before and after") and k1 then runs 2.3 s into shot 13.

The close is the same one shipped in `ca16_trailer_r6.json` (same three `only` lines, same Sulafat_v2 `only.mp3` and `cta.mp3` batch clips, same timing block), so the "only" claim is the house line already in use. No flag.

## Narrator cues

M3: rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s per internal stop; the longer governs. Pace is words divided by the governing read (so 1.75 words/s for every unvoiced line; the cached and batch clips are measured). Slack is the time from the cue's end to the next cut or cue.

| id | Text | Words | Stops | Rate (s) | Stops read (s) | Start | End | Slack | Words/s |
|---|---|---|---|---|---|---|---|---|---|
| c1 | Three ways to get a payment made. | 7 | 0 | 3.99 | 3.47 | 5.10 | 9.09 | 0.41 to the 9.5 cut | 1.75 |
| v2 | First, you play the attacker. | 5 | 1 | 2.40 measured | | 9.70 | 12.10 | 0.40 to the 12.5 cut | 2.08 |
| a1 | Fake the supplier's bank change. | 5 | 0 | 2.85 | 2.48 | 12.70 | 15.55 | 0.95 | 1.75 |
| a2 | Email the boss's assistant, as the boss. | 7 | 1 | 3.99 | 3.77 | 16.60 | 20.59 | 0.41 to the 21.0 cut | 1.75 |
| a3 | Email to confirm the cloned call. | 6 | 0 | 3.42 | 2.97 | 21.10 | 24.52 | 0.48 | 1.75 |
| l1 | Then watch it land. | 4 | 0 | 2.28 | 1.98 | 25.20 | 27.48 | 1.52 | 1.75 |
| b1 | Now you defend. | 3 | 0 | 1.71 | 1.49 | 29.20 | 30.91 | 0.59 | 1.75 |
| d1 | Spot the fake bank change. | 5 | 0 | 2.85 | 2.48 | 31.70 | 34.55 | 0.95 | 1.75 |
| d2 | Urgent boss message? Check first. | 5 | 1 | 2.85 | 2.78 | 35.70 | 38.55 | 0.95 | 1.75 |
| k1 | A short check before and after shows what changed. | 9 | 0 | 5.13 | 4.46 | 45.80 | 50.93 | 0.57 to the 51.5 cut | 1.75 |
| h1 | Before you pay, or change anyone's bank details, ring a number you already hold. | 14 | 2 | 7.98 | 7.53 | 51.90 | 59.88 | 0.62 to the 60.5 cut | 1.75 |
| only | The only security awareness training where you play the attacker first. | 11 | | 4.752 measured | | 66.30 | 71.05 | 0.05 to the split | 2.31 |
| cta | Learn on Hacktivity.co.uk. | 3 | | 3.048 measured | | 71.40 | 74.45 | 0.55 to the end | 0.98 |

Every cue has at least 0.4 s clear, except the `only` clip against the close card's stage split (0.05 s; the same as ca16 r6, so the call to action starts on stage 2 as intended). No cue is over 3.0 words/s. No narrator runs over a game line (shots 1, 11 and 14 carry cast lines only).

The cast lines in shots 1, 11 and 14 are game audio; no narrator cue overlaps them. The voicemail line in shot 1 is about 15 words and assumes it fits in 0.3-4.4 s; the cold-open limit is 5.0 s.

## Captions and on-screen text (each line at most 28 characters)

- c1: "Three ways to get" (17) / "a payment made." (15).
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
- l1 and shot 7: the ca04 reply in the attacker's inbox, "Will do, Catherine. I'll get it paid before you land and keep it off the finance thread."
- d1, d2, shot 10: bank-change emails in the ca01 payments inbox (`ca01_invoice_fraud/scenario.json.erb:186`, `:352`); "About to board: need this paid before I land" and the voicemails in the ca04 PA inbox (`ca04_exec_whaling/scenario.json.erb:177`, `:210`, `:245`).
- Shot 1: the ca07 cloned voicemail (`ca07_voice_ceo/scenario.json.erb:245`). Shot 11: Graham's cast line in ca07's defend half, the cloned call about to work on someone; the cut ends before his "Go ahead?", so check the audio does not clip a word.
- k1: seed briefs, "to measure what changes" and "to measure what changed" (`awareness_event.rb:82-83`); the finance pair is `ca_pre_finance_ab` and `ca_post_finance_ab` (`:73-74`).
- h1 and the caption: first sentence of the course habit (`awareness_event.rb:162-163`). Shot 13 shows the Verify choice being hovered and clicked.
- Shot 14: Gwen's line after the learner has caught the bank-change email (`scenarios/_office_kit/ink/gwen_pritchard_ambient.ink:28`, state `kit_key_caught` true).

## Lint sprite check

Every source range comes from a take whose player sprite is not `cliffe_schreuders`: ca01 `t02_attack_run`, `t04_payments_inbox`, `t06_payments_verify` (no sprite marker, so the check cannot flag them); ca04 `t02`, `t02n`, `t04`, `t04n`; ca07 `t02_attack_run`, `t02b_attack_run_narrow`, `t06_graham_pick` (female_office_worker_v2). The planned takes must set `BE_SPRITE` the same way. The ca07 `t02c`, `t02d`, `t05c`, `t05d` and `t04c` takes carry `cliffe_schreuders` from their first mark to the end, so no range of them is usable.

## Retakes and new takes (final list for the recording agent)

Every take sets `BE_SPRITE` to something other than `cliffe_schreuders` and keeps 0.3 s of lead before the first line and at least 0.8 s of tail after the last. Narrow means a viewport giving a game panel of about 500 px (as ca07 `t02d`/`t05d`), used at 9:16 zoom 1.125 and 1:1 zoom 2. Chat takes are the full-frame conversation view with the game's dialogue bar visible.

| Name | Episode | Layout | On screen | Length | Source line or scenario state |
|---|---|---|---|---|---|
| N3 `t05e_cloned_play` | ca07 | wide | Chat view, the cloned voicemail playing, bar showing the line | 5.0 s trimmed, voice from 0.3 s | `scenario.json.erb:245`: "The Leeds site: the agent needs the deposit, eighteen thousand four hundred, before five today or it goes to the other bidder. I've emailed you about it." The cut ends after "before five today". State: the voicemail played from its start. |
| N3 `t05f_cloned_play` | ca07 | narrow | Same, narrow chat view | 5.0 s | As above |
| N1 `t_check_pre` | any CA episode with the start check | wide | The finance check's first question screen, question and answers readable, UI at 2x | 6.0 s | `ca_pre_finance_ab` (`awareness_event.rb:73`), first question shown, no answer clicked |
| N1 `t_check_pre_n` | same | narrow | Same, narrow | 6.0 s | As above |
| N2 `t01b_gwen_caught` | ca01 | wide | Chat view, Gwen Pritchard speaking, bar showing the line | 5.0 s, voice from 0.3 s | `gwen_pritchard_ambient.ink:28`: "Good spot on that bank-details email. That one would've sailed straight through." State `kit_key_caught` true (the learner has caught the bank-change email) |
| N2 `t01c_gwen_caught` | ca01 | narrow | Same, narrow chat view | 5.0 s | As above |
| R1 `t02n_attack_run` | ca01 | narrow | The composer: From, To, Pretext, Ask rows, 4.0 s around the pretext being set (as wide 20.5-24.5) | 4.5 s | Attack phase, composer open for the supplier bank-change email |
| R2 `t04n_payments_inbox` | ca01 | narrow | The payments inbox with the "Updated bank details, please action today" card open, From and body readable, Trust / Report / Delete / Verify buttons in view | 4.5 s | Defend phase, `scenario.json.erb:186` email selected |
| R3 `t06n_payments_verify` | ca01 | narrow | The same card, Verify hovered about 2.5 s in, clicked, the "what made you say that" sheet, the result | 9.5 s | As R2 (as wide `t06_payments_verify` 5.1-14.1) |
| R4 `t04n_pa_inbox.C` | ca04 | narrow, redo | The PA inbox list, "About to board: need this paid" row and the voicemail rows lit in turn | 4.5 s | Defend phase. Frame check of the existing `t04n_pa_inbox.B`: its panel is x 580-1339, 760 px wide (the wide take is 960 px). That is too wide for a 540 px window at 2x, and at 1x the text is 16 px. |

Not retakes: shots 5, 6, 7 and 11 render at all three aspects from existing takes. Shot 6 in 9:16 and 1:1 assumes the `t02b` panel sits where the `t02d` panel does; one still would confirm it.

## Open questions for the owner

1. The planned takes (N1, N2, N3) do not exist yet. If any is late, the fallbacks in the shot table apply.
2. Shot 11 ends at "paid today" (6.0 s), before Graham's "Go ahead?". Listen to the cut; extending it to about 7.8 s would include it. His later reply ("You're right. I'll hang up...") lies past the end of the take, so it cannot be used.
3. The voicemail line in shot 1 is about 15 words in 4.1 s. If the take runs slower, the cold-open limit (5.0 s) is the constraint.
4. The habit is spoken and captioned in full (14 words, 8.0 s). The close's "only" claim is the house line already shipped in the ca16 batch.
