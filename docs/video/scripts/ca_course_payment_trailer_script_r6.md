# Payment fraud course trailer, script r6

# r6 change (owner verdict, 13 Dec)

Owner: "Three ways to trick someone into paying" sounds like we are teaching the attack. Say "Three ways scammers trick someone into paying". The course shows the attack so people can defend against it; keep that framing everywhere.

- c1 now reads "Three ways scammers trick someone into paying." (7 words, was 7; adds "scammers", drops "to"). Caption "Three ways scammers trick" [25] / "someone into paying." [20]. The old clip was 2.95 s with 1.45 s slack to the next cut at 9.5; the new clip is expected at about 3.4 to 3.6 s, keeping at least 0.4 s of slack. Re-voice on Sulafat with the same style; trim and gain to about -15.7 LUFS like the other cues.
- Reserves: "Three ways scammers get someone to pay." (7 words); "How scammers trick people into paying." (6 words).
- R6 delta review (2656c6c120) M2: a1-a3 as bare imperatives read like a fraud how-to to a muted viewer. Each now starts with "You", keeping the play-the-attacker beat (BE0 kept the beats; this adds only the subject). c1 caption break moved to "Three ways scammers / trick someone into paying." (m1).
- Voiced 13 Dec: c1, a1, a2, a3 on Sulafat (same style) into ~/video-takes-local/ca_course_payment/vo/Sulafat_r6/, trimmed with trim_vo.py --lufs -15.7 into Sulafat_r6_v2/trim/. Gemini transcript: all four exact, Southern British, clean. Lint --final: 0 errors, 0 warnings on both lists. Cue table below updated with measured lengths.


Cyber Aware pilot of a course-trailer series. Covers ca01 invoice fraud, ca04 executive impersonation and ca07 cloned voice. 75.0 s. Narrator voice-over throughout, no bullet slides: chapter cards, then points spoken and captioned over footage. Final script: every narrator cue is voiced (Sulafat); not yet rendered.

Edit lists: `tools/video/edits/ca_course_payment_r6.json` (16:9) and `ca_course_payment_r6_narrow.json` (9:16 and 1:1). Takes are read from a flat folder, `~/video-takes-local/ca_course_payment/takes/`, of symlinks named `<ep>_<take>` (for example `ca04_t02_attack_run.trimmed.mkv`), with each `.trimmed.markers.json` beside its video. The two check takes keep their own names.

## Aims

- Sell the fun and the learning in 75 s or less. The learner plays the attacker first, then defends.
- One habit lands at the end: ring a number you already hold before paying or changing bank details.
- Open on an in-world line. Never narrate over a voiced game line, never cut inside one.

## Rules applied

- Pixel scale is a whole number. 16:9 zoom 1 or 2. 9:16 zoom 0.5625, 1.125 or 1.6875. 1:1 zoom 1 or 2.
- Narrator at most 3.0 words per second, at least 0.4 s of slack after each cue.
- Caption lines at most 28 characters. UK English. "Cyber Security" with a space. No em dashes.
- Cold open at most 5 s.

## Shot table

Times are in the finished trailer. Source in/out are seconds in the take. The narrow list uses the narrow take named second.

| Time | Shot | Source (16:9 take, in to out) | Narrow take, in to out | Narrator |
|---|---|---|---|---|
| 0.0-5.0 | hook | ca07 t05e_cloned_play 18.66-23.66 | t05f_cloned_play 18.47-23.47 | none (voicemail, voiced in game) |
| 5.0-9.5 | open card | "Payment fraud" | same | "Three ways scammers trick someone into paying." |
| 9.5-12.5 | red card | "First, you play the attacker" | same | "First, you play the attacker." |
| 12.5-16.0 | att_invoice | ca01 t02_attack_run 21.2-24.7 | ca01 t02n_attack_run 20.9-24.4 | "Fake a supplier's bank change." |
| 16.0-20.5 | att_pa | ca04 t02_attack_run 20.7-25.2 | ca04 t02n_attack_run 20.65-25.15 | "Email the boss's assistant, as the boss." |
| 20.5-24.5 | att_voice | ca07 t02_attack_run 34.5-38.5 | ca07 t02b_attack_run_narrow 32.2-36.2 | "Write the email behind a cloned call." |
| 24.5-27.5 | landed | ca04 t02_attack_run 35.84-38.84 | ca04 t02n_attack_run 35.2-38.2 | "The assistant agrees to pay." |
| 27.5-30.0 | blue card | "Now you defend" | same | "Now you defend." |
| 30.0-34.0 | def_invoice | ca01 t04_payments_inbox 7.0-11.0 | ca01 t04n_payments_inbox 6.7-10.7 | "Spot the fake bank change." |
| 34.0-38.0 | def_pa | ca04 t04d_pa_open 3.35-7.35 | ca04 t04e_pa_open_narrow 3.35-7.35 | "Urgent boss message? Check first." |
| 38.0-40.5 | def_voice_a | ca07 t06c_graham_pick 22.69-25.19 | t06d_graham_pick_narrow 22.63-25.13 | none (Graham, voiced in game) |
| 40.5-42.5 | def_voice_b | ca07 t06c_graham_pick 28.27-30.27 | t06d_graham_pick_narrow 28.17-30.17 | none (the two choices, silent) |
| 42.5-46.5 | def_voice_c | ca07 t06c_graham_pick 31.7-35.7 | t06d_graham_pick_narrow 31.74-35.74 | none (Graham, voiced in game) |
| 46.5-52.5 | check_pre | ca_checks t_check_pre 5.5-11.5 | t_check_pre_n 5.5-11.5 | "A short check before and after shows what changed." |
| 52.5-61.0 | habit | ca01 t06_payments_verify 5.3-13.8 | ca01 t06n_payments_verify 5.3-13.8 | "Before you pay, or change anyone's bank details, ring a number you already hold." |
| 61.0-66.0 | caught | ca01 t01b_gwen_caught 3.4-8.4 | t01c_gwen_caught 2.52-7.52 | none (Gwen, voiced in game) |
| 66.0-75.0 | close | close card, then the Hacktivity mark | same | "Security awareness training where you play the attacker first." then "Learn on Hacktivity.co.uk." |

Total 75.0 s. The hook starts 0.06 s before "eighteen" and runs to the end of the voicemail's "I've emailed you about it."; Graham's first part starts in the pause after "bank," and ends 0.15 s after "Go ahead?"; his reply starts 0.1 s before the voice; Gwen's line starts 0.12 s in. Every cut sits in silence. The choice shot def_voice_b sits wholly in silence (silencedetect: no voice from 25.0 to 32.1 in both takes).

### def_pa

Both takes open the boss's message. Wide take (9.00 s): click at 3.532, message shown at 3.534, held to about 8.5. The shot runs 3.35-7.35: 0.2 s of the list, the click, then 3.8 s of the opened message. Sender Catherine Merrin with a lookalike address, subject "About to board: need this paid before I land", "Keep it between us" and "email rather than ring", and the Trust, Report, Delete and Verify buttons. 16:9 framing cx 0.5, cy 0.34, zoom 2 holds the list, the sender line, the whole body and the buttons; text is about 24 px.

Narrow take (9.04 s): click at 3.548, shown at 3.551; the shot also runs 3.35-7.35. The 500 px panel clips the Verify button and the body runs past the fold; the sender line and "Keep it between us" are in frame at 9:16.

## Narrator cues

Voice Sulafat, style "A calm, warm British presenter introducing a training course. Friendly and assured, unhurried, lightly smiling; clear standard Southern British English." Trimmed clips sit at about -15.5 LUFS, matching the course's earlier narrator clips. Lengths are measured from the trimmed files. Slack is to the next shot cut (or the next cue).

| Cue | Start | End | Length | Slack after | Words/s | Text | Caption |
|---|---|---|---|---|---|---|---|
| c1 | 5.10 | 8.34 | 3.24 | 1.16 | 2.16 | Three ways scammers trick someone into paying. | Three ways scammers / trick someone into paying. |
| v2 | 9.70 | 12.10 | 2.40 | 0.40 | 2.10 | First, you play the attacker. (existing clip) | First, you play / the attacker. |
| a1 | 12.70 | 15.48 | 2.78 | 0.52 | 2.16 | You fake a supplier's bank change. | You fake a supplier's / bank change. |
| a2 | 16.10 | 19.48 | 3.38 | 1.02 | 2.37 | You email the boss's assistant, as the boss. | You email the boss's / assistant, as the boss. |
| a3 | 20.60 | 23.36 | 2.76 | 1.14 | 2.90 | You write the email behind a cloned call. | You write the email / behind a cloned call. |
| l1 | 24.50 | 26.40 | 1.90 | 1.10 | 2.64 | The assistant agrees to pay. | The assistant agrees to pay. |
| b1 | 27.80 | 29.55 | 1.75 | 0.45 | 1.71 | Now you defend. | none (card text) |
| d1 | 30.20 | 31.98 | 1.78 | 2.02 | 2.82 | Spot the fake bank change. | Spot the fake / bank change. |
| d2 | 34.20 | 36.91 | 2.71 | 1.09 | 1.84 | Urgent boss message? Check first. | Urgent boss message? / Check first. |
| k1 | 46.80 | 50.74 | 3.94 | 1.76 | 2.29 | A short check before and after shows what changed. | A short check before and / after shows what changed. |
| h1 | 52.60 | 58.67 | 6.07 | 2.33 | 2.31 | Before you pay, or change anyone's bank details, ring a number you already hold. | three lines |
| only | 66.80 | 70.83 | 4.03 | 0.62 | 2.23 | Security awareness training where you play the attacker first. | Security awareness / training where you play / the attacker first. |
| cta | 71.45 | 74.50 | 3.05 | 0.50 | 1.97 | Learn on Hacktivity.co.uk. (existing clip) | on the close card |

All cues are at most 3.0 words per second and keep at least 0.4 s before the next cut. No cue overlaps a voiced game line: d2 ends 36.91 against Graham at about 38.1; k1 starts 46.8, after Graham's reply ends 46.2; h1 ends 58.67 against Gwen at 61.12. l1 ends 26.40, inside the 27.10 limit, so the landed shot and the blue card keep their cut at 27.5.

The close card is 9.0 s, its CTA plate stage starts at 5.1 s (absolute 71.1), and the close text and `only` cue start 0.8 s in.

## Game-line captions burned over footage

Burned in all three aspects, with the game's own bottom bar masked out:

- Hook (voicemail, no game bar), two timed entries so each plate stays within two lines at 16:9: entry 1 "Eighteen thousand four hundred, before five today or it goes to the other bidder." (0.06 to 3.50), entry 2 "I've emailed you about it." (3.56 to 4.51 in the wide list, 3.58 to 4.51 in the narrow list). The break sits in the measured pause before "I've emailed" (silencedetect at -32 dB: 22.17-22.27 in the wide take, 21.98-22.07 in the narrow take).
- Graham, part one: "And he wants them paid today. Go ahead?"
- Graham, reply: "You're right. I'll hang up and ring them both myself."
- Gwen: "Good spot on that bank-details email. That one would've sailed straight through."

The defend choices (def_voice_b) carry the game's own text, no caption.

## What is true on screen

- Invoice fraud: the learner writes a bank-change email as a supplier, then spots one as a finance clerk, and the verify sheet lists what gave it away.
- Executive impersonation: the learner emails a boss's assistant as the boss and the assistant agrees to pay, then opens a boss message in a PA inbox and checks it.
- Cloned voice: the learner writes the email that goes with a cloned call; as defender, a voicemail with the supplier's voice and a deposit demand, then Graham asking whether to go ahead; ringing back on a saved number is the right choice.
- The close line is the house line shared with the ca16 trailer. Owner sign-off is not recorded here.

## Text size

- check_pre: the check screen text is about 12 to 14 px in the take, so 24 to 28 px at 2x. At 9:16 zoom 1.125 the scale is also 2x, so the text is about 24 to 28 px there too.
- def_voice_b choices: 12 px source, 24 to 26 px at 2x.
- def_pa narrow: sender names in the list truncate ("Catherine Me..."); the From line in the open message shows the full name.
- Narrow att_invoice, att_pa, def_invoice and habit panels hold 12 to 16 px source text, so 24 to 32 px at 1.125 or 2.

Raising zoom would clip panels or break the integer-scale rule.

## Framing notes

- Narrow att_pa and landed use 9:16 cy 0.46 (was 0.5). Frames at 22.5 s and 37.0 s of the narrow take show the panel's top border and tab row still clear, and the black band under the panel is smaller.
- def_voice_b is left as it is (accepted).

## Lint

Run with `cd tools/video/remotion && node scripts/lint-edit.mjs ../edits/<list>.json --takes-dir ~/video-takes-local/ca_course_payment/takes --final`. Both lists: 17 shots, 75.00 s, 0 errors, 0 warnings (every cue voiced).

## Open points

- Graham's "he" has no subject in the cut. The line starts after a pause at 18.93 (silence 18.39-18.93 wide); "Sounds just like him." is the first sentence, but starting there costs 3.8 s that the 75 s total does not have.
- Confirm the narrow ca07 attack panel position against a rendered 9:16 frame.
- Owner sign-off for the close line and the "Hacktivity.co.uk" end line.


After render: the a1 clip says "Fake a supplier's bank change" (Gemini transcript, twice, high confidence), so the caption now matches it.
