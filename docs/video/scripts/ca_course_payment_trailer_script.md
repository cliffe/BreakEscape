# Payment fraud course trailer, script r1 (pilot draft)

Status: draft for review rounds, 12 Dec 2026. Not voiced, not recorded, not rendered. Length 60.0 s. Edit lists: `tools/video/edits/ca_course_payment_r1.json` (16:9) and `ca_course_payment_r1_narrow.json` (9:16 and 1:1). Rules: `docs/video/recipes/ca-trailer-rules.md` (wins over `course-trailer.md`), outline `docs/video/CA_TRAILER_OUTLINE.md` section 4 row 2.

## Brief

- **Audience:** staff who handle or approve payments, executive assistants and PAs, and the people who buy training for them. Reads the course page with the sound off first, so every narrator line is captioned.
- **What it sells:** the Payment fraud course (ca01 invoice fraud, ca04 executive impersonation, ca07 cloned voice). Seed listing: "Send the fake invoice yourself, then guard the payments inbox it lands in." (`Hacktivity/db/seeds/awareness_event.rb:164-166`). The course also holds a starting and a final finance check (`:73-74`, `:82-83`).
- **Aims:** the attacker seat first (you build the scam in each episode), then the defender seat on the same trick; one habit at the end. Curious tone, no fear. No padding: every shot carries a narrator line or a game voice.
- **Thread:** three ways to get a payment sent, each built by you, each stopped by one habit.
- **Rules applied:** narrator voice Sulafat (ca15/ca01 style) through the film; short chapter titles, points spoken over footage, no bullet slides; opens on an in-world line (Gwen, Brightwell Foods); no masks (CA); no narrator over a character's voiced line or over a visible game dialogue bar; at most 3.0 words per second (estimated reads below are 1.75); UK English, no em dashes, "Cyber Security" in two words (not used); pixel art at whole scales only (16:9 zoom 2 or 1, 9:16 zoom 0.5625 or 1.125, 1:1 zoom 2 or 1; chat shots 1 / 1.125 / 1). Panels are shown at zoom 2, which is the magnified view; no separate insets in r1.
- **Habit line, quoted exactly** from `/home/cliffe/Files/Projects/Code/Hacktivity/db/seeds/awareness_event.rb:162-163` (course "Payment fraud"): "Before you pay, or change anyone's bank details, ring a number you already hold. Never use the one in the message, however senior it sounds."
- **Music:** as ca01 (PeaceFolk "Guitar Motif", 120 bpm); every shot is a multiple of 0.5 s, so every cut is on the beat.

## Shot table

Shot source files are in `~/video-takes-local/<episode>/takes/`. Scale 16:9 / 9:16 / 1:1 as zoom values.

| # | Time | Dur | Footage | On screen | Narrator (cue) | Game line |
|---|---|---|---|---|---|---|
| 1 | 0.0-4.5 | 4.5 | ca01 `t01_gwen_hook` 9.42-13.92: Gwen in chat view. 1 / 1.125 / 1 | The game's own dialogue bar in 16:9; burned caption in 9:16 and 1:1 | none | Gwen: "Heard you've been through the inbox. Some real traps in there lately." |
| 2 | 4.5-9.0 | 4.5 | `ca-open` card | "Payment fraud" / "Three episodes" | c1: "Three ways to trick someone into paying." | none |
| 3 | 9.0-12.0 | 3.0 | red chapter card | "You play the attacker" | v2 (cached ca01 clip): "First, you play the attacker." | none |
| 4 | 12.0-16.0 | 4.0 | ca01 `t02_attack_run` 20.5-24.5: supplier email being built. 2 / 0.5625 / 1 (9:16 and 1:1 placeholders, see retakes) | chip INVOICE FRAUD | a1: "Send the fake invoice yourself." | none |
| 5 | 16.0-20.0 | 4.0 | ca04 `t02_attack_run` 19.475-23.475 (narrow: `t02n_attack_run` 19.4-23.4): email as the managing partner to her assistant. 2 / 1.125 / 2 | chip EXECUTIVE FRAUD | a2: "Email her assistant as the boss." | none |
| 6 | 20.0-24.0 | 4.0 | ca07 `t02c_attack_reply` 29.458-33.458 (narrow `t02d` 29.447-33.447): the email that backs up the call. 2 / 1.125 / 2 | chip CLONED VOICE | a3: "Back up the cloned call." | none |
| 7 | 24.0-26.5 | 2.5 | blue chapter card | "Now you defend" | b1: "Now you defend." | none |
| 8 | 26.5-30.5 | 4.0 | ca01 `t04_payments_inbox` 7.0-11.0: the bank-change email open in the payments inbox. 2 / 0.5625 / 1 (placeholders) | chip INVOICE FRAUD | d1: "Spot the fake bank change." | none |
| 9 | 30.5-34.5 | 4.0 | ca04 `t04_pa_inbox.B` 3.0-7.0 (narrow `t04n_pa_inbox.B` 3.2-7.2): the PA inbox, two voicemails from the boss. 2 / 0.5625 / 2 (narrow 1:1: 1) | chip EXECUTIVE FRAUD | d2: "Urgent, from the boss? Check first." | none |
| 10 | 34.5-39.5 | 5.0 | ca07 `t05c_cloned_play` 12.285-17.285 (narrow `t05d` 12.183-17.183): the copied voicemail playing. 2 / 1.125 / 2 | chip HIS VOICE, COPIED; the transcript is in the panel | none (game voice) | Ravinder (cloned): "I'm on a borrowed phone, mine's died, so don't bother trying my mobile." |
| 11 | 39.5-44.5 | 5.0 | card, no chapter colour | "Finance check" / "A few questions before," / "a matching set after." | k1: "Answer a few questions before, and after." | none |
| 12 | 44.5-50.5 | 6.0 | card | "The habit" and the habit line quoted in full (six lines) | h1: "Ring a number you already hold." | none |
| 13 | 50.5-60.0 | 9.5 | `ca-close`, split at 5.6 s | Payment fraud / "The only security awareness training where you play the attacker first." then "Play the attack · Learn to stop it" and "Learn on Hacktivity.co.uk" | only (batch clip 4.752 s), cta (batch clip 3.048 s) | none |

## Narrator cues

Rate read = words x 0.57 s (the governing figure here, M3). Voice files not yet made except v2, only and cta.

| id | Words | Start | End | Rate read (s) | Window to cut/next (s) | Words/s (clip) | State |
|---|---|---|---|---|---|---|---|
| c1 | 7 | 4.70 | 8.69 | 3.99 | 0.31 | 1.75 | to voice |
| v2 | 5 | 9.20 | 11.60 | 2.40 measured | 0.40 | 2.08 | cached `ca01/vo_v2/trim/v2.mp3` |
| a1 | 5 | 12.20 | 15.05 | 2.85 | 0.95 | 1.75 | to voice |
| a2 | 6 | 16.20 | 19.62 | 3.42 | 0.38 | 1.75 | to voice |
| a3 | 4 | 20.20 | 22.48 | 2.28 | 1.52 | 1.75 | to voice |
| b1 | 3 | 24.20 | 25.91 | 1.71 | 0.59 | 1.75 | to voice |
| d1 | 5 | 26.70 | 29.55 | 2.85 | 0.95 | 1.75 | to voice |
| d2 | 6 | 30.70 | 34.12 | 3.42 | 0.38 | 1.75 | to voice |
| k1 | 7 | 39.70 | 43.69 | 3.99 | 0.81 | 1.75 | to voice |
| h1 | 6 | 45.00 | 48.42 | 3.42 | 2.08 | 1.75 | to voice |
| only | 11 | 51.30 | 56.05 | 4.752 measured | 0.05 to split at 56.1 | 2.31 | batch clip `ca_batch/vo/Sulafat_v2/trim/only.mp3` |
| cta | 3 | 56.40 | 59.45 | 3.048 measured | 0.55 | 0.98 | batch clip `cta.mp3` |

c1, a2 and d2 have 0.3-0.4 s slack: use a reserve if a take comes in long (c1: "Three ways to talk someone into paying." is not shorter; reserve "Three scams, one habit." 4 words). No narrator over a game line: shot 1 and shot 10 are voiced by cast only.

## Why each line is true (T11)

- c1, a1-a3: each episode has an attack the learner builds and sends (ca01 invoice email, ca04 email as Catherine to Tomás, ca07 email backing a cloned call).
- d1: the ca01 inbox holds a fake bank change. d2: ca04's PA inbox holds voicemails and a payment email from "the boss". The defend half of ca07 is the copied voicemail (shot 10).
- k1 and the check card: seed briefs, "A few quick questions before the episodes ... A matching set of questions after the episodes" (`awareness_event.rb:82-83`); the finance pair is `ca_pre_finance_ab` / `ca_post_finance_ab`.
- h1: first sentence of the course habit.

## Questions for the owner

- The recipe's "no pass mark" is not on the check card: the seed says nothing is scored only for core_00 (`:84`), not for the checks. Say it only if confirmed.
- The habit card quotes all 26 words in 6.0 s, a quick read. Option: show only the first sentence and give the card 4.0 s.
- "Three episodes" as the open card's company line: fine, or leave blank?
- The three attack shots and three defend shots are about 4 s each, shorter than the outline's 12 s per episode; the order is attack block then defend block (T4 holds per episode).

## Shots needing a retake

1. **Shot 4 (ca01 attack build)** and **shot 8 (ca01 payments inbox), 9:16 and 1:1 only.** ca01 has no narrow takes. The wide take shows a panel 960 px wide with text about 11 px: at the only whole scales that fit (9:16 zoom 0.5625, 1:1 zoom 1) it is unreadable, and at 1.125 / zoom 2 the window (540 px) cuts the panel in half. Retake in the narrow layout (as ca07 `t02d`, `t05d`), then set 9:16 1.125 and 1:1 zoom 2. 16:9 is fine at zoom 2 (the 960 px window is the panel).
2. **Shot 9 (ca04 PA inbox), narrow, to check.** The `t04n_pa_inbox.B` panel looked wider than the other narrow takes in a cropped frame. If it is still full width, retake it narrow; the draft uses 9:16 zoom 0.5625 and 1:1 zoom 1 there.
3. The ca04 r3 episode list used fractional zooms (1.15, 1.6, 0.62, 0.75); none carried over here.
