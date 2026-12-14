# Payment fraud course trailer, script r3: review

Reviewed: `ca_course_payment_trailer_script_r3.md`, `tools/video/edits/ca_course_payment_r3.json` and `ca_course_payment_r3_narrow.json` at 6eeed0183b. One pass, sell and truth plus timing and silences. Claims checked against `scenarios/ca01_invoice_fraud*`, `ca04_exec_whaling*`, `ca07_voice_ceo*` and the Payment fraud habit in Hacktivity `db/seeds/awareness_event.rb` (lines 157-166).

**Counts: B0 / M2 / m11.**

## Verdict

Close to shippable. It sells: a money-and-deadline voicemail as the cold open, three attacks in 12 s, the assistant agreeing to pay, then the same three from the defender's side, and the habit spoken word for word from the course seed. Every narrator claim holds against the scenarios. The two Majors are a caption that leaves out an audible sentence in the cold open, and a defend shot whose reading pane stays empty for its whole 4 s.

## Timing and silences (measured)

- Words per second: highest is the old close line at 2.31 (11 words, 4.75 s); every other cue is 1.75 to 2.1. All within 3.0.
- Slack to the next cue: 0.4 s or more everywhere except l1 (0.15 s to the shot cut, 0.45 s to b1). Ruling below (m1).
- Total 75.0 s in both lists. Cold open 5.0 s.
- No narration over a voiced game line: hook 0-5 (c1 starts 5.1), Graham 38-46 (d2 ends 37.05, k1 starts 46.3), Gwen 60.5-65.5 (h1 ends 60.08, `only` starts 66.3).
- Cut points against audio (silencedetect, -32 dB, 60 ms), both lists:

| Shot | Wide take in / out | Silence found | Narrow take in / out | Silence found |
|---|---|---|---|---|
| hook | 18.66 / 23.66 | 18.60-18.73; 23.16-23.82 | 18.47 / 23.47 | 18.41-18.53; 22.97-23.63 |
| def_voice_a | 22.69 / 25.19 | 22.60-22.79; 25.03 on | 22.63 / 25.13 | 22.52-22.74; 24.94 on |
| def_voice_c | 31.70 / 35.70 | 31.00-32.12; 35.06 on | 31.74 / 35.74 | 31.00-32.15; 35.03 on |
| caught | 3.40 / 8.40 | 3.00-3.52; 7.76 on | 2.52 / 7.52 | 2.14-2.66; 6.83 on |

Every in and out sits in a pause, so no cut lands inside a word, and the cold open ends on a word boundary in both lists. The hook and def_voice_a start at a sentence pause inside a longer recorded line; that is a clean cut and I do not count it against the "never cut inside a line" rule. The attack, landed, def_invoice, def_pa, check_pre and habit windows carry no game voice.

Note on Graham: the take's `line-end` mark is 25.39, but the audio ends at 25.03, so the out at 25.19 is after the voice, as the script says.

## Majors

**M1. The hook caption leaves out "I've emailed you about it."** The hook runs from the pause before "eighteen" to the pause after the whole Leeds sentence. The audio between 22.27 and 23.16 (wide take; 22.07-22.97 narrow) is the last sentence of the transcript, "I've emailed you about it." (scenario `ca07_voice_ceo_defend`, transcript entry 2), and it is on screen in the transcript too. The burned caption stops at "other bidder." yet runs to 4.51 s, so a hearing viewer reads one thing and hears another, and the `.srt` will be wrong.
Fix: caption text in both lists becomes "Eighteen thousand four hundred, before five today or it goes to the other bidder. I've emailed you about it." It also sets up the email beats that follow. (Fallback if the owner wants a shorter open: out at 22.20 wide / 22.00 narrow, in the pause before "I've", hook 3.5 s, and give the 1.5 s to the open card.)

**M2. def_pa shows an empty reading pane for the whole shot, in every aspect.** Frames at 5.05 and 8.95 (wide take B) and 6.0 (narrow take C) show the PA list with the right pane reading "Select a message to read it." Neither take opens a message (markers: hover-row-1 to 5, no click). The narrator says "Urgent boss message? Check first." over a frame where nothing is checked, and half the picture is blank for 4 s. That breaks the house rule of no empty screens, and the owner will see it. The narrow take also truncates the sender names ("Catherine Me...").
Fix: record a short PA-inbox take (wide and narrow) that clicks the 09:41 Catherine Merrin row ("About to board: need this paid...") at about 3 s and holds the open card for 4 s with the cursor on Verify, and cut def_pa from the open card. If no capture is possible, the fallback is a 16:9 zoom 3 (integer) crop on rows 2 to 4 of the list so the boss's urgent rows fill the frame; weaker, but not blank.

## Minors

**m1. (b) l1 slack 0.15 s.** Keep it. The 2.85 s slot is an estimate for a 5-word cue; a voiced clip at the house pace runs about 1.8 to 2.2 s, which would leave about 0.6 s. Gate after TTS: l1 must end by 27.10 (0.4 s before the cut to the blue card). If the voiced clip runs longer, end `landed` and start the blue card 0.25 s later (blue card 2.25 s; b1 still fits, 1.71 s from 27.8 ending 29.51).

**m2. (a) check_pre text size.** Our VO caption covers it: k1's caption says what the screen is ("A short check before and after shows what changed."), and the viewer does not need to read the check's mail rows. It does not matter. Correct the script's figure, though: 9:16 at zoom 1.125 is a 2x scale (max(1080/1920, 1920/1080) x 1.125 = 2.0), so the narrow check text is about 24 to 28 px, the same as 16:9, not 16 px. The first 1.4 s show an empty reading pane before the card opens at 6.9; the take ends at 11.42, so the window cannot move later. Accept.

**m3. (a) def_voice_b choices (24-26 px at 2x).** Graham's captioned reply that follows ("You're right. I'll hang up and ring them both myself.") carries the choice, and the yellow hover moving from option 2 to option 1 reads without the words. It does not matter; no caption needed. Two polish points: 1.5 s is short for the move to register (the skill asks chat shots to hold about 0.5 s longer so choices show), and in 9:16 the cx 0.5 framing shows a whiteboard with only Graham's shoulder at the right edge. Fix: lengthen to 2.0 s (in 28.27 wide / 28.17 narrow; the choices are up from 25.91), paid for by the time the shorter close line frees (m8). Keep cx 0.5 in 9:16: moving right to keep Graham would clip the choice column.

**m4. (a) narrow panels (att_invoice, att_pa, def_invoice, habit at 24-32 px).** The VO captions carry each beat, so the panel text is texture. It does not matter. No change.

**m5. a3 "Email to confirm the cloned call."** The ca07 attack is writing "the message that would go with a cloned-voice call" (scenario brief). The email on screen ("Tom, it's me, I've only got a minute between site visits...") never mentions a call, so "confirm" overstates it. Fix: "Write the email behind a cloned call." (7 words over 3.42 s, 2.0 words/s); caption "Write the email behind / a cloned call."

**m6. att_invoice and att_pa open on the same empty inbox.** Frames at 20.55 (ca01) and 19.5 (ca04) both show the attacker's inbox with "Select a message to read it." The ca01 compose opens at 21.10 and the ca04 one at 20.59, so 0.6 s and 1.1 s of two near-identical empty frames play back to back while the narrator describes the attack. Fix: att_invoice 21.2-24.7; att_pa 20.7-25.2 (pretext set at 22.95, still in shot). Do the same on the narrow takes after reading their compose marks.

**m7. Graham's "he" has no referent.** The cut starts at "And he wants them paid today. Go ahead?", so a viewer never hears "Sounds just like him", the phrase that makes this a cloned-voice beat. Optional fix: start def_voice_a at 18.89 (pause before the line) for the whole line (6.1 s), or add the first sentence as its own 1.2 s shot, paid for from the close. Find the exact pause after "him." by ear or a frame check before cutting; I have not placed it.

**m8. (c) Decided: close becomes "Security awareness training where you play the attacker first."** Nine words. Slot 66.3 to 71.05 (0.4 s before cta at 71.45) is 4.75 s, so at most 1.9 words/s: it fits. At the old clip's pace (2.31 words/s) the new clip runs about 3.9 s and ends near 70.2, about 1.25 s before cta. Fix in both lists: `vo.only` text, caption and file, and the close card's `ca.only` array ("Security awareness" / "training where you play" / "the attacker first."); re-check slack against the new clip. Optional: start cta at about 70.6 and shorten the close by 0.8 s to fund m3 or m7.

**m9. c1 "Three ways to get a payment made." is flat.** It is the first narrated line, and "get a payment made" is passive. Fix: "Three ways to trick someone into paying." (7 words, 1.75 words/s); caption "Three ways to trick / someone into paying."

**m10. cta "Learn on Hacktivity.co.uk."** The course-trailer recipe says no URL on the end card until the course page link is confirmed. This is the site root, not a course link, and the ca16 r4 trailer uses the same wording, so keep it, but list it with the close for the owner's sign-off.

**m11. (d) The 16:9 hook crops the left edge of the inbox list and the "(not in your contacts)" heading.** At cx 0.58, cy 0.42 the crop starts at x 634, y 184: list names are cut ("...toena") and the heading with the unknown number is above the frame. That number is the best visual clue in the shot. Fix: cx 0.5, cy 0.36 (crop x 480, y 119); frame checked: the whole list, "07700 900771 (not in your contacts)", the Stop button and the full transcript are in, at 2x. Check on the render that the burned caption sits over the empty pane below the transcript rather than over the Leeds paragraph.

## Truth check (claims that hold)

- Open card "Three scams. You run each one first.": ca01, ca04 and ca07 each start in the attacker's seat.
- a1 "Fake the supplier's bank change.": ca01 compose shows From Derek Mason (Harlow Packaging) to Adaeze Okafor, pretext "our bank account has changed".
- a2 "Email the boss's assistant, as the boss.": ca04 compose, From Catherine Merrin to Tomás Carvalho (Executive Assistant).
- l1 "The assistant agrees to pay.": ca04 reply on screen, "Will do, Catherine. I'll get it paid before you land...".
- d1 "Spot the fake bank change.": ca01 defend card from accounts@brightwe11foods.example (digit 1 for l), bank change on INV-2217.
- Graham's line and reply match the take marks and the on-screen bar word for word; the "ringback" pick is the one the scenario rewards.
- k1: Hacktivity pairs a pre check with a post check that imports its baseline (`ca_pre_<role>_ab` / `ca_post_<role>_ab`), so "before and after shows what changed" is true.
- h1 is the first sentence of the seed habit verbatim. The second sentence ("Never use the one in the message, however senior it sounds.") is left out; that is fine for time, and the "however senior" idea is carried by the ca04 and ca07 beats.
- Habit footage shows the Verify button reading "I would check this by ringing a number I already hold" and the result "Checking first is a sound habit", so picture and habit agree.
- Gwen's caught line matches the take and the ca01 defend outcome.

## Frames viewed

All opened with the Read tool, cut with the edit's crop maths (source 1920x1080; scale = max(outW/1920, outH/1080) x zoom; crop centred on cx, cy and clamped):

- hook wide 18.7 (as cut) and 18.7 at the proposed cx 0.5, cy 0.36; hook wide full frame at 20.0
- hook narrow 9:16 at 20.0 and 1:1 at 20.0
- att_invoice 20.55 and 23.95; att_pa 19.5 and 23.95; att_voice 34.55 and 38.45; landed 35.9 and 38.8 (16:9)
- def_invoice 7.05 and 10.95; def_pa 5.05 and 8.95 (16:9); def_pa narrow 9:16 at 6.0
- def_voice_b 16:9 28.8 and 30.25; 9:16 at 29.5
- check_pre 16:9 5.55 and 11.45; 9:16 at 9.0
- habit 16:9 5.35 and 13.75
- caught 16:9 at 4.0
