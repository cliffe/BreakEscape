# Payment fraud course trailer, script r3

Cyber Aware pilot of a course-trailer series. Covers ca01 invoice fraud, ca04 executive impersonation and ca07 cloned voice. 75.0 s. Narrator voice-over throughout, no bullet slides: chapter cards, then points spoken and captioned over footage. Draft: nothing is voiced or rendered yet.

Edit lists: `tools/video/edits/ca_course_payment_r3.json` (16:9) and `ca_course_payment_r3_narrow.json` (9:16 and 1:1). Takes are read from a flat folder, `~/video-takes-local/ca_course_payment/takes/`, of symlinks named `<ep>_<take>` (for example `ca04_t02_attack_run.trimmed.mkv`, because ca01, ca04 and ca07 all hold a `t02_attack_run`), with each `.trimmed.markers.json` beside its video. The two check takes keep their own names.

## Aims

- Sell the fun and the learning in 75 s or less. The learner plays the attacker first, then defends.
- One habit lands at the end: ring a number you already hold before paying or changing bank details.
- Open on an in-world line. Never narrate over a voiced game line, never cut inside one.

## Rules applied

- Pixel scale is a whole number. 16:9 zoom 1 or 2. 9:16 zoom 0.5625, 1.125 or 1.6875. 1:1 zoom 1 or 2.
- Game text should be 32 px or more on output unless our caption covers it. Where it cannot be, see "Text size" below.
- Narrator at most 3.0 words per second, at least 0.4 s of slack after each cue.
- Caption lines at most 28 characters. UK English. "Cyber Security" with a space. No em dashes.
- Cold open at most 5 s (lint rule).

## Shot table

Times are in the finished trailer. Source in/out are seconds in the take. The narrow list uses the narrow take named second.

| Time | Shot | Source (16:9 take, in to out) | Narrow take, in to out | Narrator |
|---|---|---|---|---|
| 0.0-5.0 | hook | ca07 t05e_cloned_play 18.66-23.66 | t05f_cloned_play 18.47-23.47 | none (voicemail line, voiced in game) |
| 5.0-9.5 | open card | "Payment fraud" ca-open | same | "Three ways to get a payment made." |
| 9.5-12.5 | red card | "First, you play the attacker" | same | "First, you play the attacker." |
| 12.5-16.0 | att_invoice | ca01 t02_attack_run 20.5-24.0 | ca01 t02n_attack_run 20.2-23.7 | "Fake the supplier's bank change." |
| 16.0-20.5 | att_pa | ca04 t02_attack_run 19.475-23.975 | ca04 t02n_attack_run 19.4-23.9 | "Email the boss's assistant, as the boss." |
| 20.5-24.5 | att_voice | ca07 t02_attack_run 34.5-38.5 | ca07 t02b_attack_run_narrow 32.2-36.2 | "Email to confirm the cloned call." |
| 24.5-27.5 | landed | ca04 t02_attack_run 35.84-38.84 | ca04 t02n_attack_run 35.2-38.2 | "The assistant agrees to pay." |
| 27.5-30.0 | blue card | "Now you defend" | same | "Now you defend." |
| 30.0-34.0 | def_invoice | ca01 t04_payments_inbox 7.0-11.0 | ca01 t04n_payments_inbox 6.7-10.7 | "Spot the fake bank change." |
| 34.0-38.0 | def_pa | ca04 t04_pa_inbox.B 5.0-9.0 | ca04 t04n_pa_inbox_c 3.3-7.3 | "Urgent boss message? Check first." |
| 38.0-40.5 | def_voice_a | ca07 t06c_graham_pick 22.69-25.19 | t06d_graham_pick_narrow 22.63-25.13 | none (Graham, voiced in game) |
| 40.5-42.0 | def_voice_b | ca07 t06c_graham_pick 28.77-30.27 | t06d_graham_pick_narrow 28.67-30.17 | none (the two choices, silent) |
| 42.0-46.0 | def_voice_c | ca07 t06c_graham_pick 31.7-35.7 | t06d_graham_pick_narrow 31.74-35.74 | none (Graham, voiced in game) |
| 46.0-52.0 | check_pre | ca_checks t_check_pre 5.5-11.5 | t_check_pre_n 5.5-11.5 | "A short check before and after shows what changed." |
| 52.0-60.5 | habit | ca01 t06_payments_verify 5.3-13.8 | ca01 t06n_payments_verify 5.3-13.8 | "Before you pay, or change anyone's bank details, ring a number you already hold." |
| 60.5-65.5 | caught | ca01 t01b_gwen_caught 3.4-8.4 | t01c_gwen_caught 2.52-7.52 | none (Gwen, voiced in game) |
| 65.5-75.0 | close | ca-close: "The only security awareness training where you play the attacker first." then the Hacktivity mark | same | "The only security awareness training where you play the attacker first." then "Learn on Hacktivity.co.uk." |

Total 75.0 s. Cut points sit in silence on every voiced game line: the hook starts 0.06 s before "eighteen" and runs to the end of the Leeds segment; Graham's first part starts in the pause after "bank," and ends 0.15 s after "Go ahead?"; his reply starts 0.1 s before the voice; Gwen's line starts 0.12 s in.

## Narrator cues

| Cue | Start | End | Slack after | Text | Caption |
|---|---|---|---|---|---|
| c1 | 5.1 | 9.09 | 0.41 | Three ways to get a payment made. | Three ways to get / a payment made. |
| v2 | 9.7 | 12.1 | 0.6 | First, you play the attacker. (voiced, cached) | First, you play / the attacker. |
| a1 | 12.7 | 15.55 | 0.45 | Fake the supplier's bank change. | Fake the supplier's / bank change. |
| a2 | 16.1 | 20.09 | 0.41 | Email the boss's assistant, as the boss. | Email the boss's assistant, / as the boss. |
| a3 | 20.6 | 24.02 | 0.48 | Email to confirm the cloned call. | Email to confirm / the cloned call. |
| l1 | 24.5 | 27.35 | 0.15 | The assistant agrees to pay. | The assistant agrees to pay. |
| b1 | 27.8 | 29.51 | 0.49 | Now you defend. | none (card text) |
| d1 | 30.2 | 33.05 | 0.95 | Spot the fake bank change. | Spot the fake / bank change. |
| d2 | 34.2 | 37.05 | 0.95 | Urgent boss message? Check first. | Urgent boss message? / Check first. |
| k1 | 46.3 | 51.43 | 0.57 | A short check before and after shows what changed. | A short check before and / after shows what changed. |
| h1 | 52.1 | 60.08 | 0.42 | Before you pay, or change anyone's bank details, ring a number you already hold. | three lines |
| only | 66.3 | 71.052 | 0.4 | The only security awareness training where you play the attacker first. (cached) | on the close card |
| cta | 71.45 | 74.498 | 0.5 | Learn on Hacktivity.co.uk. (cached) | on the close card |

The l1 cue runs to a shot boundary (27.5) with 0.15 s of slack. It is the one place under 0.4 s, and it sits on the picture, not on a game line; keep it or shorten the voice. Cues not marked cached are not voiced yet.

## Game-line captions burned over footage

Burned in all three aspects, with the game's own bottom bar masked out (so the caption is the only text there):

- Hook (voicemail, no game bar): "Eighteen thousand four hundred, before five today or it goes to the other bidder."
- Graham, part one: "And he wants them paid today. Go ahead?"
- Graham, reply: "You're right. I'll hang up and ring them both myself."
- Gwen: "Good spot on that bank-details email. That one would've sailed straight through."

The defend choices (def_voice_b) carry the game's own text, no caption.

## What is true on screen

- Invoice fraud: the learner writes a bank-change email as a supplier, then spots one as a finance clerk, and the verify sheet lists what gave it away.
- Executive impersonation: the learner emails a boss's assistant as the boss and the assistant agrees to pay, then triages a PA inbox.
- Cloned voice: the voicemail with the supplier's voice and the deposit demand, then Graham asking whether to go ahead; the choice to ring back on a saved number is the right one.
- The close line "the only security awareness training where you play the attacker first" is the house line shared with the ca16 trailer. The owner sign-off for it is not recorded here.

## Text size

Game text at 32 px on output or more, except:

- check_pre (all aspects): the check screen text is about 12 to 14 px in the take, so 24 to 28 px at 2x (16:9, 1:1) and about 16 px at 9:16 zoom 1.125. Fits the panel; not 32.
- def_voice_b choices: 12 px source, 24 to 26 px at 2x.
- def_pa narrow: sender names truncate ("Catherine Me...").
- Narrow att_invoice, att_pa, def_invoice and habit panels hold 12 to 16 px source text, so 24 to 32 px at 1.125 or 2.

These are limits of the take layouts at the allowed zooms. Raising zoom would clip panels or break the integer-scale rule.

## Lint

Run with `cd tools/video/remotion && node scripts/lint-edit.mjs ../edits/<list>.json --takes-dir ~/video-takes-local/ca_course_payment/takes --final`. Both lists: 17 shots, 75.00 s, 0 errors. The only warnings are 10 per list reading "not voiced yet (caption only)", one for each cue without a cached file (c1, a1, a2, a3, l1, b1, d1, d2, k1, h1). They go when TTS runs.

## Open points

- Confirm the ca07 narrow take `t02b_attack_run_narrow` panel position against a rendered 9:16 frame (a still at 32.2 to 36.2 shows the panel inside the crop).
- Voice the ten unvoiced cues (not run here), then re-check slack against the real file lengths.
- Owner sign-off for the "only" claim.
