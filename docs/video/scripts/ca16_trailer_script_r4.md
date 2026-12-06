# ca16 trailer script, round 4 (Insider risk, Quayholt) - DRAFT for review

rev R5 applied (4 Dec 2026): delta review R5 (0B 0M 6m: m1 to m6 applied, m1 by orchestrator decision), then delta review R4 (0B 1M 7m) and the measured voice-over lengths of v32 to v36 (Sulafat, trimmed), on top of R3 (sell 0B 0M 5m, delta 0B 1M 8m), R2 and R1. Dispositions at the end. Two owner decisions from R3 stand: the 67.415 s music hit stays given up, and the copier takes the 13-word "left" line at 20 beats.

Status: script round 4, on branch `video/ca16-ca20-trailers` (worktree `b-ca16-ca20-trailers`, off main 75f59e165). Not recorded, not rendered. This replaces `ca16_trailer_script_r2.md` for the current game; r2 is kept only as the record. Voiced and reused: v1, v3, v20, v21, v26, v28 and the batch clips `only` and `cta`. The five new narrator lines, v32 to v36, are now voiced (Sulafat, trimmed, `~/video-takes-local/ca16/vo/Sulafat_v2/trim/`) and the VO table carries their measured lengths. Cast lines are all cached (see VO sources).

"erb" below is `scenarios/ca16_insider_risk/scenario.json.erb`; "ink" is `scenarios/ca16_insider_risk/ink/`.

## Why a new script (owner notes)

- The owner reviewed render r3 on 30 Nov and said **Revise**, on two points:
  1. The close tagline "See where your choices lead" was misheard as "she where". Replace it (see Close, below).
  2. "Is the trailer making good use of the mechanics? Are there scenes in the game space, or only the kiosk?"
- The game was then rebuilt (ca16 round 2, on main 3 Dec, `CA_RESUME.md:2702-2703`). New in-world beats this cut uses:
  - **Ross's desk**: you are Ross the leaver for a minute and clear his desk (erb:945); his "USB stick (account notes)" (erb:3164) can go in "Ross's box" (erb:3211), the handover folder or "IT and security returns" (erb:3267). Its consequence is a world card in the "A week later" montage (erb:1110-1121).
  - **The cooler**: Craig asks Sofia about Ross and Samira (exchange erb:2795-2801, `craig_pickering.ink:51-56`), then asks you in the same visit (erb:2881-2895, `craig_pickering.ink:24-41`), the beat a playtester called the best moment (`CA_RESUME.md:2640`, `2642`).
  - **The copier**: a spare client list on the copier tray (erb:3325), a confidential bin beside it (erb:3306), warning toasts, the first at 60 s (erb:242-253).
- The kiosk also gained the attacker seat, "Their seat" (stage erb:662, label erb:667, panel erb:956-959): a reply-board where you send the outside offer to eight staff and wait for replies (erb:764-862).

World and room footage in this cut: hook, topic, Ross's desk and the copier (25.3 s), plus the cooler conversation (8.0 s): 33.3 s, 45% of the cut. Kiosk panels take 23.6 s (32%), cards 17.7 s (24%).

## The thread, in one sentence

Insider risk is harm from people who already have access: mostly careless (a leaver's notes going home, a client list left on the copier), sometimes deliberate (an offer for your access). The habit that covers it is to keep the firm's data where it belongs and take facts, not a rumour, to the right person.

## What this cut does

1. Hooks on the rumour itself: Craig, at his desk beside the cooler, "Ross and Samira, both in with HR." (`craig_pickering.ink:51`). The chip `CRAIG, TO SOFIA IN HR` says who he is speaking to (Sofia is Quayholt's HR adviser, erb:3043; the episode says "HR can't discuss anyone's situation", erb:1023), so "She'd know" at the end has someone to point at.
2. Says what insider risk is, over the office: "Insider risk: harm from people who already have access. Mostly accidents. Sometimes on purpose." (brief erb:5; `anjali_rao.ink:73`).
3. The accident: you are Ross on his last day (chip `YOU'RE ROSS, THE LEAVER`) and his USB stick of client notes goes into his box (erb:945, 3164, 3211). Its own "A week later" card says where it went, shown whole (the 35-word card is texture, not a reading task: the label, the chip, the caption and the first sentence carry the story, see the `desk_led` rows): "The stick went home in Ross's box. Nobody meant any harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe, and on Monday he starts at a competitor." (erb:1120). No ATTACKER label: Ross is a genuine leaver (erb:571, 1120).
4. The deliberate kind, in the attacker's seat and words. The seat is named out loud and in the chip, so no one reads it as Ross selling access: "Now you're the outsider. Send one offer to eight staff." You send the offer and the replies come in (erb:766-768, 850; the panel's own line "That offer came from someone. Take their seat", erb:958).
5. Opens the second half on that offer, now landing on you, under the chip `YOU WERE ONE OF THE EIGHT` (erb:852), and you report it (the safe pick "Screenshot it and send it to security", erb:718).
6. Puts the data habit into practice in the world: the client list on the copier goes in the confidential bin, before the copier's first nudge, with the episode's own sentence: "A client list left on a copier is for anyone who walks past." (erb:1053).
7. Ends on the hook's loop: Craig turns to you, "She'd know, wouldn't she? What do you reckon?" (`craig_pickering.ink:26`; the chip `NOW HE ASKS YOU`). The three replies are held, the tempting one is visited, the safe one is picked, and the narrator says the one lesson: "Facts to the right person, not a verdict on anyone." (v28; erb:629, 979, 1023).
8. Closes on the two-stage close card.

Rules followed: one thread (T3); one lesson said once, v28 (T2); the hook is the topic, a colleague passing on a rumour about a leaver and a colleague (T6); the attacker seat is real, named aloud and in the chip, and told in the attacker's words, over the reply-board (S2, S3, T9); the defend half opens on the offer the first half sent (T4); the last cast line is a real question, answered on screen by a pick and by the narrator before the close (T7); narrator throughout (S1); no trade framing, no game furniture in the trailer's own text (T8); CA spoilers allowed, no scores, grades or debrief pages (S7); every caption, chip and card line at most 28 characters; no narrator over a cast line, and no verdict buttons anywhere in the cut (the offer card and the cooler replies are choice rows, not verdict buttons) (M9); integer scales, whole-pixel centres, no push-ins (M1); UK English; no "Break Escape" on screen (W2); CTA "Learn on Hacktivity.co.uk" on the plate and as the last spoken words (W3); exactly one "The only..." line in the fixed wording (S4).

What stays off screen (S7, T8): the "0 of 6 sorted" tally and team badge (erb:364-365), verdict buttons, any verdict or feedback line, the debrief panels and the replay card, the concern form's conclusion chips and colleague fact chips (erb:557-573), the launch paragraph that names Samira (erb:928), the reply-board's reveal ("What you couldn't see") and its "What you got" summary, the task tracker, and Craig's answer after the pick. The reply-board's counter ("On your list: n of 8") and pips stay in frame (R2): they are plain English from the attacker's side, not a score, and nothing is masked or drawn over the game (M15).

## Music

Unchanged from `tools/video/edits/ca16_trailer_r1.json`. PeaceFolk "Quiet Reflection", track start 52.667 s (bar 31.00), gain -5 dB, fade out 2.5 s, duck -10 dB. Beat grid 142.4 bpm, period 0.4213 s, offset 0 (`tools/video/edits/music/quiet_reflection_75.json`). `music.length` and the top-level `length` become 74.570. Every cut is a whole beat. Window end 52.667 + 74.570 = 127.237 s, inside the 168.56 s file; the fade starts at 72.070 s. Hits (analysis, track time minus 52.667):

- **Given up, by decision (R3): the 67.415 s hit (strength 0.56).** On this timeline it falls 3.220 s into `only` (starts 64.195 s) and 2.521 s before the stage-2 swap (beat 160 is 67.408 s). Winning it would cost spoken lines (R3 delta section 4), and the stage-2 change is a text swap on the same card, not a picture cut. The clip's two pauses (2.445 s and 3.924 s) bracket the phrase "where you play the"; at the measured pace the hit falls on about "you", well before "attacker", so it is not claimed as a landed hit. The clip is not word-timed: measure it in the built edit.
- **Possible, to confirm:** the 68.263 s hit (0.46) falls 4.068 s into `only`, 0.089 s after the second pause ends (3.979 s). If "attacker" starts at the end of that pause, the hit lands on "attacker". Claim it only if the measured word onset is within 0.1 s.
- **Not taken (R4 m4):** the 70.782 s hit (0.52) is 0.846 s after the stage-2 swap (69.936 s) and 0.646 s into `cta`. Beat 168 is 70.778 s, so moving the swap two beats later would land the swap on it with no change to the total or any shot. It costs the `cta` tail: close 2 shrinks to 9 beats (3.792 s), `cta` (3.048 s) would start at 70.978 s and end 0.544 s before the film does, under the 0.8 s tail ask (M17), and `only` to `cta` would be a 2.03 s gap. Landing it with the full tail means one more beat in close 2 (178 beats, 74.991 s, 2250 frames).
- 71.618 s (0.67) falls 1.482 s into `cta` (70.136 to 73.184 s), 0.452 s before the fade starts (72.070 s). The 74.149 s hit (0.62) falls inside the fade, 0.421 s before the end; 74.787 s (0.65) falls past the end (74.570 s) and is not heard.
- The 40.039 s hit (0.48) fell on the offer cut at 178 beats. With `desk_seat` back at 11 beats the offer cut is beat 94 (39.602 s), 0.437 s before the hit, so that cut no longer lands on one. It can be won back at no cost in total by moving one beat from `copier` (measured v36 leaves a 3.786 s tail) to `their_seat` (28 beats): not applied, because the takes are scripted to the current durations.

No picture cut and no text swap lands on a hit on the 177-beat timeline (checked against every hit in the window; 13.452, 15.135 and 15.774 s fall inside `topic`, on no cut, and 15.135 s is 0.279 s after the v21 caption swap, not taken); the 68.263 s hit may land on "attacker" (above). Record in the edit what lands.

## Beat table

177 beats, 74.570 s (2237 frames at 30 fps). Beat n is at n x 0.4213 s.

| # | Beats | Time (s) | Dur (s) | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0-8 | 0.000-3.370 | 3.370 | hook | NEW `t20_cooler_exchange` (world): Craig at his desk beside the open-plan water cooler, Sofia at the cooler, Craig speaking, his bubble visible. Chip `CRAIG, TO SOFIA IN HR`. Cut before Sofia answers | none | Craig: "Ross and Samira, both in with HR." |
| 2 | 8-23 | 3.370-9.690 | 6.319 | open | `ca-open`: Insider risk / Quayholt Insurance | **v1** | none |
| 3 | 23-44 | 9.690-18.537 | 8.847 | topic | NEW `t21_office_wide` (world): the open plan at work, staff at their desks, someone crossing. Lower-third title "Insider risk" | **v20**, then **v21** (from 14.856) | none |
| 4 | 44-55 | 18.537-23.172 | 4.634 | desk_seat | NEW `t22_ross_desk` (world): you are Ross at his desk; you lift "USB stick (account notes)" and drop it in "Ross's box", the handover folder in frame. Timed chips `YOU'RE ROSS, THE LEAVER`, then `HIS BOX, OR THE HANDOVER?`. No seat tab | **v32** | none |
| 5 | 55-67 | 23.172-28.227 | 5.056 | desk_led | NEW `t23_ross_week_later` (kiosk montage): the `room_stick` / `box` world card alone, whole, its situation label "Ross's USB stick" (erb:1113) and its one line (erb:1120): "The stick went home in Ross's box. Nobody meant any harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe, and on Monday he starts at a competitor." Chip `A WEEK LATER`, `seat: "full"` (chip only, as for the copier). The card is texture: label, chip, caption and the first sentence carry the story and are readable from 0.4 s; the rest is not meant to be read in full. The caption stays at the bottom default and covers only the texture sentences: the card is framed so its label and first sentence sit above the caption footprint in every aspect | **v33** | none |
| 6 | 67-94 | 28.227-39.602 | 11.375 | their_seat | NEW `t26_reply_board` (kiosk): "Your offer", the offer "We pay people at firms like yours for remote access. 25%. Anonymous. Interested?" and "Send to all eight"; Send pressed about 2.65 s in, on the "Send" of v34 (v34 starts 0.2 s in and "Send" starts 2.445 s into its clip, measured at -35 dB). The board is drawn whole on Send (`reply-board-minigame.js:145`): eight rows, "Not interested." (Number 3) and "Who is this?" (Number 5), with the counter and pips in frame. Both replies visible by 4.0 s in. Seat tab `ATTACKER`, chip `THE OUTSIDER, NOT ROSS` | **v34**, then **v35** (from 35.627, 7.4 s in) | none |
| 7 | 94-103 | 39.602-43.394 | 3.792 | offer | REUSE `t03_choices_reveal` 10.226-14.018: the same offer lands on you, both options, pick about 0.8 s in. Seat tab `DEFENDER`, chip `YOU WERE ONE OF THE EIGHT` | **v3** (voiced) | none |
| 8 | 103-111 | 43.394-46.764 | 3.370 | report | REUSE `t04_concern_form` 3.50-6.87 (picture time; narrow take `t04b` 3.40-6.77): the "Raise a concern" launch panel, paragraph hidden. Seat tab `DEFENDER`, no chip (the caption and the panel heading say it) | **v26** (voiced) | none |
| 9 | 111-131 | 46.764-55.190 | 8.426 | copier | NEW `t25_copier_bin` (world): the client list on the copier tray; you lift it and drop it in the confidential bin beside the copier. Timed chips `LEAVE IT, OR BIN IT?` (0 to 5.0 s), then `INTO THE CONFIDENTIAL BIN` | **v36** (from 48.364, 1.6 s in) | none |
| 10 | 131-150 | 55.190-63.195 | 8.005 | cooler | NEW `t24_craig_reply` (conversation view at the cooler): Craig's name label and his question, then the three replies; the pointer rests on "No idea. Anyway, how's your week?", moves to "If you're worried about something, take it to your manager. Not the cooler." and clicks it 7.1 s in. Cut before Craig answers. Chip `NOW HE ASKS YOU`. Accepted: v28 (3.3 to 7.044 s in) plays over the hover and the glide, and the click lands 0.056 s after it ends, because Craig's answer must start 0.9 s or more after the click and cannot run under v28. The muted viewer reads the lesson caption, then sees the pick; the sound-on viewer hears the lesson as the pointer moves. It still reads as lesson, then pick | **v28** (voiced; the lesson), from 58.490 | Craig: "She'd know, wouldn't she? What do you reckon?" (0.3 s in) |
| 11 | 150-166 | 63.195-69.936 | 6.741 | close, stage 1 | `ca-close`: logo, Insider risk, the "The only..." line in three lines, "Also inside:" and three chips | **`only`** (batch, 4.752 s, from 64.195) | none |
| 12 | 166-177 | 69.936-74.570 | 4.634 | close, stage 2 | The same shot: "Play the attack" / "Learn to stop it" and the plate "Learn on Hacktivity.co.uk" | **`cta`** (batch, 3.048 s, from 70.136) | none |

Total 177 beats, 74.570 s: 2237 frames at 30 fps (74.567 s), 13 frames under the 2250 that 75.0 s would take (R3 had 178 beats, 74.991 s, which rounds to exactly 2250 frames; `desk_seat` is back at 11 beats because v32 measures 2.544 s). Hook 3.4 s (limit 5.0). First half 36.2 s (open to their_seat), second half 23.6 s (offer to cooler), close 11.4 s. World: hook 3.370, topic 8.847, desk_seat 4.634, copier 8.426 = 25.277 s (33.9%); conversation view: cooler 8.005 s (10.7%); kiosk: desk_led 5.056, their_seat 11.375, offer 3.792, report 3.370 = 23.593 s (31.6%); cards: open 6.319, close 11.375 = 17.695 s (23.7%). Four of twelve shots are world shots and a fifth is the conversation at the cooler. One beat of room is left under the ceiling (178 beats is 74.991 s, 2250 frames); the measured lines leave long tails, so M17 can free more (see Re-time after voicing).

How each beat serves the thread: hook, a rumour about a leaver and a colleague, already doing the rounds, with Sofia named; topic, the office and the definition; desk_seat, the accident, from the inside; desk_led, where it led; their_seat, the deliberate kind, from the outsider's seat; offer, the same offer aimed at you, and you were one of the eight; report, the right person for it; copier, the data habit again, in the room and before any nudge; cooler, the rumour reaches you and you send it to the right person.

T4, side by side: the first-half trick is the reply-board offer, "We pay people at firms like yours for remote access. 25%. Anonymous. Interested?" (erb:768). The second half opens on the offer card in your own seat, "We pay people at firms like yours for remote access. 25% of what we make. Totally anonymous. Interested?" (erb:709). Same sender, same ask; the card's wording is a little longer, so nothing in the cut says "the same message". The link is the chip `YOU WERE ONE OF THE EIGHT`, the episode's own payoff line: "From this seat, you were number 7." (erb:852). In the game the offer card comes first (mistake stage, erb:707-721; stage order brief, mistake, flip, play, erb:658-665) and the reply-board after it; "you were one of the eight" is true of the game whichever order the cut shows them, which "now it lands on you" was not.

T9: the episode's own attack image is the reply-board, one offer sent to eight staff, answered by two. No other episode has it.

S2: two first-half lines in the attacker's voice, over the reply-board: v34 "Now you're the outsider. Send one offer to eight staff." (names the seat, then an imperative) and v35 "Any reply keeps them on your list." (the episode's own line, erb:829, said over "Not interested.": even a refusal helps the attacker). S3: the seat is real; the learner sends the offer and reads the replies (erb:764-862, 956-959). The desk is the accident half and makes no attacker claim.

S6, a choice a viewer could get wrong: the cooler (beat 10). Craig's question is about two colleagues who are both in with HR. The tempting reply is "No idea. Anyway, how's your week?" (`craig_pickering.ink:38`): it feels polite and neutral, keeps you out of it, and spreads nothing. The episode says it is not enough: "It didn't spread through you, though pointing Craig to his manager would have stopped it." (erb:1033). The pointer rests on that reply for about 0.9 s with the game's hover style, then moves to the safe reply (`craig_pickering.ink:30`) and picks it. "Yeah, I'd heard that too." stays in frame as the third row. No verdict, tick or score is in frame.

S1: no shot over 4 s is without narrator or cast voice. With v36 placed 1.6 s into `copier` and v35 7.4 s into `their_seat` (R5 m1) the voiceless stretches on the measured lengths are 2.78 s from v33 to v34 (the longest), 2.69 s from v36 (ends 52.804 s) to Craig's cooler clip (55.490 s), 2.63 s from v26 to v36, 2.35 s from v34 to v35, 2.09 s from v32 to v33, 2.06 s from v35 (ends 37.739 s) to v3, and 1.96 s from v28 to `only`. Every shot has a voice, so S1 holds as written.

## VO table

Voice: Sulafat, ca15 style. All lines are now voiced and measured. Rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s a stop; both stay as the house read estimates, but the Measured column governs and the End column uses it. Each line starts 0.2 s after its cut, except v36 (1.6 s after, R5 m1), `only` (1.0 s, when its words appear on the card), v21 (0.55 s after v20), v35 (fixed 7.4 s into their_seat, 2.352 s after v34's measured end; R3 put it 0.5 s after v34's estimated end), v36 (1.6 s into copier, R5 m1) and v28 (3.3 s into the cooler, 0.432 s after Craig's clip ends). Window = next cut (or next line) minus start. Tail = next cut (or next line) minus end. One tail convention for Max clip: window minus 0.8 s (M17) where the next thing is a cut, the stage-2 swap or the end of the film, and window minus 0.3 s (M3) where another line follows (v20 and v34). The rows for v32 to v36 use exact beat times. "Hacktivity.co.uk" counts as one word. Measured clips are in `~/video-takes-local/ca16/vo/Sulafat_v2/trim/` unless stated.

| id | Text | Words | Stops | Rate (s) | Stops read (s) | Measured (s) | Shot, start (s) | End (s) | Next cut/line (s) | Window (s) | Tail (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.76 | 5.112 | open, 3.570 | 8.682 | 9.690 | 6.120 | 1.008 | 5.320 | voiced, REUSE `v1.mp3` |
| v20 | Insider risk: harm from people who already have access. | 9 | 1 | 5.13 | 4.76 | 4.416 | topic, 9.890 | 14.306 | v21 at 14.856 | 4.966 | 0.550 | 4.666 | voiced, REUSE `v20.mp3` |
| v21 | Mostly accidents. Sometimes on purpose. | 5 | 1 | 2.85 | 2.78 | 2.832 | topic, 14.856 | 17.688 | 18.537 | 3.681 | 0.849 | 2.881 | voiced, REUSE `v21.mp3` (do not regenerate: try 2 was 3.768 s, `LINES_v2.md`) |
| v32 | Your last day. Pack up your desk. | 7 | 1 | 3.99 | 3.77 | 2.544 | desk_seat, 18.737 | 21.281 | 23.172 | 4.434 | 1.890 | 3.634 | voiced, `v32.mp3` |
| v33 | The client notes walk out with Ross. | 7 | 0 | 3.99 | 3.47 | 2.280 | desk_led, 23.372 | 25.652 | 28.227 | 4.856 | 2.576 | 4.056 | voiced, `v33.mp3` |
| v34 | Now you're the outsider. Send one offer to eight staff. | 10 | 1 | 5.70 | 5.25 | 4.848 | their_seat, 28.427 | 33.275 | v35 at 35.627 | 7.200 | 2.352 | 6.900 | voiced, `v34.mp3`; silence 1.778 to 2.445 s after "outsider." (measured at -35 dB); "Send" starts 2.445 s into the clip (shot 2.645 s) |
| v35 | Any reply keeps them on your list. | 7 | 0 | 3.99 | 3.47 | 2.112 | their_seat, 35.627 | 37.739 | 39.602 | 3.975 | 1.863 | 3.175 | voiced, `v35.mp3` |
| v3 | Someone offers you money for access. | 6 | 0 | 3.42 | 2.97 | 2.568 | offer, 39.802 | 42.370 | 43.394 | 3.592 | 1.024 | 2.792 | voiced, REUSE `v3.mp3` |
| v26 | Now you report that offer. | 5 | 0 | 2.85 | 2.48 | 2.136 | report, 43.594 | 45.730 | 46.764 | 3.170 | 1.034 | 2.370 | voiced, REUSE `v26.mp3` |
| v36 | A client list left on a copier is for anyone who walks past. | 13 | 0 | 7.41 | 6.44 | 4.440 | copier, 48.364 | 52.804 | 55.190 | 6.826 | 2.386 | 6.026 | voiced, `v36.mp3` |
| v28 | Facts to the right person, not a verdict on anyone. | 10 | 1 | 5.70 | 5.25 | 3.744 | cooler, 58.490 | 62.234 | 63.195 | 4.705 | 0.961 | 3.905 | voiced, REUSE `v28.mp3`; the lesson |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 4.752 | close 1, 64.195 | 68.947 | 69.936 | 5.741 | 0.989 | 4.941 | voiced (batch), `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3`; `onCard: "hide"` |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.49 | 3.048 | close 2, 70.136 | 73.184 | 74.570 | 4.434 | 1.386 | 3.634 | voiced (batch), `.../ca_batch/vo/Sulafat_v2/trim/cta.mp3`; `onCard: "hide"` |

R3 word counts, recounted by hand (unchanged): v32 7 (Your, last, day, Pack, up, your, desk; the R2 "Clear your desk" was 6); v33 7 (The, client, notes, walk, out, with, Ross); v34 10 (Now, you're, the, outsider, Send, one, offer, to, eight, staff); v35 7 (Any, reply, keeps, them, on, your, list); v36 13 (A, client, list, left, on, a, copier, is, for, anyone, who, walks, past). Stops: v32 1, v34 1 (the full stop after "outsider"); v33, v35, v36 none. The estimates ran long. Measured against the longer read: v32 2.544 s (3.99), v33 2.280 s (3.99), v34 4.848 s (5.70; it holds 0.667 s of silence between "outsider." and "Send", 1.778 to 2.445 s), v35 2.112 s (3.99), v36 4.440 s (7.41): about 0.30 to 0.36 s a word for the single-sentence lines, not 0.57. Every voiced line passes with a tail of 0.849 s or more to a cut (v21; v28 0.961 s, `only` 0.989 s) and v34 has 2.352 s to v35. `desk_seat` is back at 11 beats: v32 needs 0.2 + 2.544 + 0.8 = 3.544 s and the 11-beat window is 4.434 s (R3 had 12 beats on the 3.99 s estimate). `their_seat` no longer needs 27 beats to hold the lines (0.2 + 4.848 + 0.5 + 2.112 + 0.8 = 8.46 s is 21 beats), but keeps them for the take (see Re-time after voicing). The stage-2 cut is unchanged (see Music).

The ids v22, v23, v24 and v27 already name other ca16 lines (r2 and r3 render sources) and are not used here. v32 to v36 are the new lines, voiced in `trim/` to the R3 wording.

Lines to watch: v20 (measured) has 0.25 s under its max and 0.55 s to v21; v21 (measured) has 0.049 s under its 0.8 s max (tail 0.849 s, the smallest cut tail); of the other cut tails, v28 has 0.961 s and `only` 0.989 s; the five new lines have 1.863 to 2.576 s (v35 1.863 s, v36 2.386 s, v32 1.890 s, v33 2.576 s, v34 2.352 s to v35). Every cut tail is at or over 0.8 s. Gaps between voices: 0.302 s hook clip to v1 (the shortest), 0.432 s cooler clip to v28, 1.0 to 1.4 s from v21 to v32, v3 to v26 and `only` to `cta`; 1.96 s v28 to `only`, 2.06 s v35 to v3, 2.09 s v32 to v33, 2.35 s v34 to v35, 2.63 s v26 to v36, 2.69 s v36 to the cooler clip, 2.78 s v33 to v34 (the longest).

**Cast lines, measured from the cache** (`tts_cache/ca16_insider_risk/`):

| Shot | Line | Cache file | Clip (s) | Speech ends (s, -40 dB) | Placed | Clear of narrator |
|---|---|---|---|---|---|---|
| hook | "Ross and Samira, both in with HR." (`craig_pickering.ink:51`) | `4473d0ff981837ea20822ce39000b1ae.mp3` | 3.168 | 2.894 | 0.1 s into the hook, clip ends 3.268 | 0.302 s before v1; speech ends 0.376 s before the 3.370 s cut, the file's trailing silence runs to 0.102 s before it, accepted |
| cooler | "She'd know, wouldn't she? What do you reckon?" (`craig_pickering.ink:26`, `#delivery: conspiratorial, low`) | `aa13cbbb3b7a2dea6b093b8c9d50dfe0.mp3` (the conversation view's line; `d57d5a8a...`, 2.640 s, is the world bark at erb:2844 and erb:2890, not used here; the take logs which one plays) | 2.568 | 2.165 | 0.3 s into the cooler (55.490), ends 58.058 | 0.432 s before v28 |

The exchange plays once per run (heard flag), so the hook take records it first time. No other cast line is used. None needs cast voicing.

**Re-time after voicing (M17).** The five lines are measured. Done: `desk_seat` is back at 11 beats (v32, 2.544 s, is under its 3.634 s max, the script's own threshold). Not done, because the R4 brief named only `desk_seat` and the takes are scripted to the current durations: the measured lines are much shorter than the estimates, so several shots now have long tails. The fewest whole beats for 0.2 s lead, the clip and 0.8 s tail would be `desk_seat` 9 (3.544 s needed; the take's drop at about 3.2 s in and the chip switch at 2.3 s keep 11), `desk_led` 8 (3.28 s; the card's reading time keeps 12), `their_seat` 21 (8.46 s with v35 0.5 s after v34; 23 with v35 at 6.4 s in) and `copier` 13 (5.44 s). That is up to 19 beats; M10's 70 s floor limits the cut to about 10 of them (167 beats is 70.357 s). Freed beats go first to `cooler` (the pick), then the cut shortens; each beat given back adds 0.421 s of margin under the ceiling. v3 and v26 already sit at the minimum beats for their measured clips. All five new lines fit their max, so a reserve is needed only for a re-voice. Decision (VID2, 4 Dec): Shot lengths kept (VID2, 4 Dec): take scripts are written to them; the owner judges pace on the review page. The voiceless stretches are evened out by placing v36 and v35 later in their shots (R5 m1, see S1).

**Reserve lines (M4).** A clip over its max is swapped for its reserve, never trimmed, sped up or given time from a neighbour. None is in use now (all five lines fit); the reserves stay for a re-voice. v34's reserve is the R2 alternative (the chip `THE OUTSIDER, NOT ROSS` stays either way); v32's reserve is the sell review's R3 shortening; v36's reserve is the R2 line without "left" (12 words, which fits 19 beats); v35's reserve uses the minigame's own word (`reply-board-minigame.js:5`). Max clip is window minus 0.8 s to a cut, 0.3 s to a following line (v34). R5 m1 moved v35 and v36 later, so their max clips are now 3.175 s and 6.026 s; the v36 reserve below (longer-read estimate 6.84 s) would need its measured length to come in under 6.026 s, so re-measure it before use.

| id | Reserve wording | Words | Stops | Longer read (s) | Max clip (s) | Caption |
|---|---|---|---|---|---|---|
| v32 | Last day. Pack up your desk. | 6 | 1 | 3.42 | 3.634 | "Last day.\nPack up your desk." (9, 18) |
| v33 | The notes walk out with Ross. | 6 | 0 | 3.42 | 4.056 | "The notes walk out\nwith Ross." (18, 10) |
| v34 | You're the outsider now. One offer, eight staff. | 8 | 2 | 4.56 | 5.900 | "You're the outsider now.\nOne offer, eight staff." (24, 23) |
| v35 | Any reply is a foothold. | 5 | 0 | 2.85 | 4.175 | "Any reply\nis a foothold." (9, 14) |
| v36 | A client list on a copier is for anyone who walks past. | 12 | 0 | 6.84 | 7.426 | "A client list on a\ncopier is for anyone\nwho walks past." (18, 20, 15) |

`only` and `cta` are fixed wording (M16). Ceilings (window minus 0.8 s): `only` 4.941 s, `cta` 3.634 s; the measured clips (4.752 s, 3.048 s) fit. One-beat fallback if either batch clip comes in over its ceiling: the spares `only_b.mp3` (4.896 s) and `cta_c.mp3` (2.880 s) in `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`; both fit. `cta_b.mp3` is rejected (it says "Hackademia"). The brand word in both clips still awaits the owner's listen.

**VO sources** (T11):
- v20, v21: the brief, "Insider risk is harm that comes from people who already have access: mostly by accident, sometimes on purpose." (erb:5); Anjali's definition (`anjali_rao.ink:73`); the defend twin says the same (`scenarios/ca16_insider_risk_defend/scenario.json.erb:5`). The debrief says "rarely on purpose" (erb:979): see Episode text changes.
- v32: the Ross's-desk beat, "You're Ross for a minute: twelve years here, and HR at four. Clear your desk." (erb:945), paraphrased as "Pack up your desk" (R3 sell m1: "clear your desk" is also the UK idiom for being sacked).
- v33: the world card, "The stick went home in Ross's box. Nobody meant any harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe" (erb:1120); the item is "USB stick (account notes)" (erb:3164). The line names Ross aloud; the card in frame names him too.
- v34: the seat, "That offer came from someone. Take their seat" (erb:958), and the reply-board, offer sent with "Send to all eight" to eight rows (erb:766-807; button label in `reply-board-minigame.js:27`). The outsider is the sender of the offer, not Ross (erb:571).
- v35: the episode's own note on a reply, "Still a reply. You know this number is read and answered, so it stays on your list." (erb:829); the goal line is erb:850.
- v3: the offer card (erb:709).
- v26: reporting the offer, the safe pick "Screenshot it and send it to security" (erb:718); the concern form's required fact "An unknown contact offered payment for remote access" (erb:878).
- v36: the episode's own words, whole, "A client list left on a copier is for anyone who walks past." (erb:1053); the printout "Client list (spare copy)" (erb:3325) and "Confidential bin by the copier" (erb:3306).
- v28: "facts, not a verdict on anyone" (erb:629); "take the facts to the right person and leave suspicion of colleagues out of it" (erb:979); at the cooler, "You sent Craig's theory to the right place: a manager, not the cooler." (erb:1023).
- `only`: a course claim, true here because the episode has a real attacker seat (erb:956-959) (S3).

## Burned captions

Every narrator line has a burned caption in all three aspects, one step smaller than the current CA size (M5), at most 28 characters a line. `only` and `cta` are printed by the close card and carry `onCard: "hide"` (M12, M13); the `.srt` keeps both. Cast lines: the game's own bubble or subtitle is the caption where the take shows it and it passes M11 (whole line, up while spoken, about 32 output px); until a take is checked, each cast shot keeps a burned cue with `caption_breaks: true` and no `speaker` (M6, M12).

- hook (cast): "Ross and Samira, both in\nwith HR." (24, 8), 0.1 to 3.27 s of the shot. The clip has a 0.4 s pause inside the line (about 1.2 to 1.6 s); the caption holds the whole line from 0.1 s and is not split at the pause
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13); three lines, as voiced and as every CA trailer
- v20: "Insider risk: harm from\npeople who already\nhave access." (23, 18, 12); three lines as voiced (the two-line break would make a 31-character line). The topic title sits above the caption's 26% footprint (M18)
- v21: "Mostly accidents.\nSometimes on purpose." (17, 21)
- v32: "Your last day.\nPack up your desk." (14, 18)
- v33: "The client notes walk\nout with Ross." (21, 14)
- v34: two cues, split at the measured stop (silence 1.778 to 2.445 s in the clip, after "outsider."). Cue A "Now you're the outsider." (24), shot 0.2 to 1.978 s. Cue B "Send one offer\nto eight staff." (14, 15), shot 2.645 to 5.048 s ("Send" starts 2.445 s into the clip); two lines, since one would be 30 characters. Both play over the send stage and the board, so the offer line, "Send to all eight" and the first rows sit above the two-line footprint (see Framing)
- v35: "Any reply keeps them\non your list." (20, 13)
- v3: "Someone offers you\nmoney for access." (18, 17)
- v26: "Now you report\nthat offer." (14, 11)
- v36: "A client list left on a\ncopier is for anyone\nwho walks past." (23, 20, 15); three lines (no two-line break keeps the phrases whole). The copier crop keeps the tray and bin above the three-line footprint (see Framing)
- cooler (cast): "She'd know, wouldn't she?\nWhat do you reckon?" (25, 19), 0.3 to 2.9 s of the shot; the conversation view prints the line in its own text bar, so this cue drops if the bar passes M11 in an aspect
- v28: "Facts to the right person,\nnot a verdict on anyone." (26, 24)
- `only`: `onCard: "hide"`. Card prints "The only security awareness" / "training where you play" / "the attacker first." (27, 23, 19)
- `cta`: `onCard: "hide"`. Plate prints "Learn on Hacktivity.co.uk" (25)

`.srt`: one cue for each of the eleven narrator lines (v1, v20, v21, v32, v33, v34, v35, v3, v26, v36, v28), the two batch clips, and the two cast cues; v34 gives two cues, split as above.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Insider risk / Quayholt Insurance, stripe `#6b4c9a` |
| topic | lower-third title over `t21_office_wide`, not a full-screen card | "Insider risk" (12), on from 0.0 s to 5.17 s (v21 starts 5.166 s into the shot); the definition is the burned v20/v21 caption |
| close, stage 1 | `ca-close`, `ca.only` and `ca.alsoInside` | "Insider risk" (12) / "The only security awareness" (27) / "training where you play" (23) / "the attacker first." (19) / "Also inside:" (12) / three chips |
| close, stage 2 | `ca-close`, `ca.tagline` and `ca.cta` | "Insider risk" (12) / "Play the attack" (15) / "Learn to stop it" (16) / "Learn on Hacktivity.co.uk" (25) |

No chapter cards in the middle of the cut: the seat changes are carried by the seat tabs, the chips and v34, which names the seat aloud (owner question 1, answered).

**Close tagline, replacing "See where your choices lead".** Default: the standard batch tagline "Play the attack · Learn to stop it", drawn one clause to a line ("Play the attack" 15, "Learn to stop it" 16), printed and not spoken. Alternative: **Alt A** "Watch every choice play out." (card "Watch every choice" / "play out", 18 / 8), also printed only. Neither can be heard as "she where", since neither is spoken.

**Close card fields** (edit layer only):

| Field | Value |
|---|---|
| `name` | "Insider risk" |
| `only` | ["The only security awareness", "training where you play", "the attacker first."] |
| `alsoInside` | ["Lent logins", "Sign-in prompt floods", "A colleague's hard week"] (11, 21, 23) |
| `tagline` | "Play the attack · Learn to stop it" (default; or Alt A) |
| `cta` | "Learn on Hacktivity.co.uk" |
| `wordmark` | ["HACKTIVITY", "CYBER AWARE"] |
| `layout` | {"1:1": {"mark_y": 0.14}} (three stacked chips) |
| `timing` | {"slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0} |
| `stages` | {"split": 6.741} (beat 166, 69.936 s; later than `timing.tag`) |

Stage 1 (the `only` lines, "Also inside:", chips) is on from 1.0 s (64.195 s, where `only` starts) to 6.741 s; stage 2 comes on at 69.936 s, 0.2 s before `cta`, and holds 4.634 s. Lint a probe edit with these fields and both cues hidden, then one still per aspect at each stage (M13).

**"Also inside:" chips (S5).** Text only, never spoken, never burned into a take. None repeats the featured lesson or a featured beat.
- "Lent logins": Reuben's login request (defend item `e16_shared_login_req`, erb:466-475; mistake beat `shared_login`, erb:674-676) and Niamh's ask (`scenarios/_office_kit/ink/niamh_doherty_ambient.ink:67`).
- "Sign-in prompt floods": the migration email and its prompt (erb:510, 585) and the montage's "flood of sign-in prompts that night" (erb:1243).
- "A colleague's hard week": Samira's real week, her father in hospital (erb:1018). The cut shows the rumour, not this.

**Corner chips and seat tabs** (none is an in-game term; every chip at most 28 characters): hook `CRAIG, TO SOFIA IN HR` (21); topic `QUAYHOLT INSURANCE` (18); desk_seat timed chips (`seat.chips`) `YOU'RE ROSS, THE LEAVER` (23) from 0.0 to 2.3 s, then `HIS BOX, OR THE HANDOVER?` (25) from 2.3 s to the cut, no seat tab; desk_led `A WEEK LATER` (12), `seat: "full"` with the chip only, as for the copier; their_seat tab `ATTACKER`, chip `THE OUTSIDER, NOT ROSS` (22); offer tab `DEFENDER`, chip `YOU WERE ONE OF THE EIGHT` (25); report tab `DEFENDER`, no chip; copier timed chips `LEAVE IT, OR BIN IT?` (20) from 0.0 to 5.0 s, then `INTO THE CONFIDENTIAL BIN` (25) to the cut (the drop is about 6.5 s in; set the switch from the take); cooler `NOW HE ASKS YOU` (15). No chip repeats its caption: the outsider chip names the seat and rules out Ross, so it answers a muted viewer who reads "outsider" straight after a leaver "who starts at a competitor"; the copier's first chip is the choice (the list was left, or binned, erb:1047-1053), the second the safe action; the cooler chip says the question is now yours, and Sofia is named by the hook chip, so "She'd know" has its referent. `NOW REPORT IT` is dropped (the caption, the panel heading "Raise a concern" and the DEFENDER tab already say it). Ross is named only as the leaver you play, never as a villain. No text in the cut says "calls". Copier and cooler stay `seat: "full"` (no frame, no tab), as room shots do; a muted viewer reads them as the world, not a third seat (accepted).

The game's own panel text stays as filmed and reads as plain English: "Ross's box", "the handover folder", "A week later", "Your offer", "Send to all eight", "Raise a concern", "Confidential bin by the copier".

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875 (output scale s = max(w/1920, h/1080) x zoom, `visibleRect`, `tools/video/remotion/src/timeline.js:83`). No push-ins. Centres are whole source pixels on the 1920x1080 take, and every source rectangle sits inside 1920x1080. Game text is about 16 px in the source, so text-carrying shots run at zoom 2 (16:9, 1:1) and 1.125 from a narrow take of about 520 px (9:16), which prints it at about 32 output px (M18). One exception, accepted: the report at 9:16 is `t04b` at 0.5625 (scale 1), so its panel text prints at about 16 px; the heading "Raise a concern" is about 24 px and the caption "Now you report that offer." carries the line. Windows at zoom 2 are 960 x 540 source px (16:9) and 540 x 540 (1:1); at 1.125, 540 x 960 (M14). After each take, record `cx`, `cy` in whole source pixels per shot and re-check them against `visibleRect`.

| Shot | 16:9 | 9:16 | 1:1 | Notes |
|---|---|---|---|---|
| hook | `t20`: zoom 2 on Craig, Sofia and the cooler | `t20b` narrow at 1.125 | `t20b` zoom 2 | Craig's bubble must sit inside every window. Centres set from the take |
| topic | `t21`: zoom 1, whole frame | `t21` at 0.5625 (1080 px of width) | `t21` zoom 1, cx 0.5, cy 0.5 | A wide of people at desks; no text needs reading. Title and caption over the lower third |
| desk_seat | `t22`: zoom 2 on Ross, the box and the handover folder | `t22b` at 1.125 | `t22b` zoom 2 | The stick, "Ross's box" and the handover folder (labels or hover names) in frame and readable. Centres set from the take |
| desk_led | `t23`: zoom 2 on the single card | `t23b` at 1.125 (bezel about 520 px) | `t23b` zoom 2 | One card, whole line in frame with its situation label "Ross's USB stick"; other cards and "Continue" cropped or hidden. The 35-word card is texture, not a reading task: the label "Ross's USB stick", the chip `A WEEK LATER`, the caption "The client notes walk out with Ross." and the card's first sentence "The stick went home in Ross's box." carry the story, and all four must be readable from 0.4 s; the remaining sentence is not meant to be read in full. The caption keeps the bottom default (no `voPos`) and covers only the texture sentences: its two-line footprint is the lowest 20% of the frame (about y 861 to 1015 of 1080). The card is framed so its label and first sentence sit above that footprint in every aspect, and the chip (top left, about y 12 to 58) is nowhere near it; the M18 still per aspect proves both. The shot is `seat: "full"`, chip only. The shot is not shortened. The competitor clause stays on the card and is not cropped (nothing is drawn over the game, M15); the chip `THE OUTSIDER, NOT ROSS` and v34 carry the next shot's seat so it does not bleed |
| their_seat | `t26`: zoom 2 on the panel body | `t26b` at 1.125 (bezel about 520 px) | `t26b` zoom 2 | Send stage: offer and button. The offer line and "Send to all eight" sit above the two-line v34 caption footprint (cue B, lowest 20%) in every aspect; the centre is set so they do. Board stage: heading, counter and pips, and rows Number 1 to 6 at least (replies at 3 and 5), all above the same footprint (v34 runs over the board for "one offer to eight staff"). If the narrow window cannot hold the counter and six rows, drop the lower rows (7, 8), never the counter. No mask |
| offer | `t03` 10.226-14.018: zoom 2, cx 0.5, cy 0.5 | `t03b` 10.184-13.976 at 1.125 (box x 728-1192 inside the 690-1230 window) | `t03b` zoom 2, cx 0.5, cy 0.583333 (source y 630) | REUSE, r3's tested crops. No step strip on the choice card |
| report | `t04` 3.50-6.87: zoom 2, cx 0.5, cy 0.5 | `t04b` 3.40-6.77 at 0.5625 (the 560 px bezel does not fit a 1.125 window) | `t04b` 3.40-6.77: zoom 2, cx 0.5, cy 0.5 (window x 690-1230, y 270-810; the panel x 680-1240 loses 10 px of border each side, its content strip x 692-1228 fits) | REUSE, r3's tested crops with the narrow window corrected; launch paragraph hidden (erb:928) |
| copier | `t25`: zoom 2 on the copier, tray and bin | `t25b` at 1.125 | `t25b` zoom 2 | The tray and the bin sit above the three-line caption footprint (lowest 26%); the centre is set so they do |
| cooler | `t24`: zoom 2, cx 0.5, cy 0.75 (810) | `t24b`: zoom 1.125, cx 0.5, cy 0.555556 (600) | `t24b`: zoom 2, cx 0.5, cy 0.75 | The conversation view, as ca13 r8's tested reply shot: the text column and replies at 520 px wide (x 700-1220), name label, question and all three replies in frame, Craig's face above the window. M2 asks for 1 / 1.125 / 1 on NPC chats; this shot argues for 2 because the S6 replies must be read (at zoom 1 they print at about 16 px). The 16:9 and 1:1 windows touch the bottom edge (y 1080), so any change of centre goes up, not down |

## Takes

Every new take is recorded hidden, HUD hidden, with `BE_SPRITE` set (the owner's sprite restored afterwards), on the current build with the custom Ross, Craig and Samira sprites (commit 89a95ece6), and frame-checked for "Break Escape" in any game UI (W2). Close each browser session before the next take. Entry routes are proved live before recording; no backdated timers.

| Take | Shot | Window (trimmed s) | State |
|---|---|---|---|
| `t03_choices_reveal` / `t03b` | offer | 10.226-14.018 / 10.184-13.976 | REUSE. Marks agree with the picture (`frame:c3-unpicked` 10.226, `c3_pick` 11.035, `frame:c3-picked` 12.535); both options show before the pick |
| `t04_concern_form` / `t04b` | report | 3.50-6.87 picture time (`t04`) / 3.40-6.77 (`t04b`) | REUSE. All on the launch panel (on screen about 1.0 to 7.3 s in `t04`; the narrow take's launch panel ends at about 6.86 s, so it gets its own earlier window); marks in `t04_concern_form.trimmed.markers.json` run 1.0 to 1.2 s later than the picture, so the window is set in picture time |
| `t20_cooler_exchange` / `t20b` | hook | Craig's first line start minus 0.1 s, 3.370 s | NEW. Entry: the corner world beat after `play` (`episode_world_beat` `corner`, erb:1468-1482, 1290-1298), `ca16_w2_live` true (erb:2800). Stand in the open plan with the cooler in view until the exchange starts (exchange erb:2795-2801). Bubble left visible; log its box, text height and on-time. Marks: `exchange_start`, `line1_audio`, `line1_end`, `frame:hook`, `end` |
| `t21_office_wide` / (none) | topic | any steady 8.847 s | NEW. The open plan with staff at desks and one crossing; no camera move. No kiosk, panel or spoiler bubble in frame. Marks: `frame:wide`, `end` |
| `t22_ross_desk` / `t22b` | desk_seat | 4.634 s, drop about 3.2 s in | NEW. Entry: the Ross's-desk world beat after `mistake` (erb:1449-1466, 1281-1289), playing as Ross (`set_costume`, erb:1462-1465). Pick up "USB stick (account notes)", hold 1.5 s with the box and the handover folder in frame, drop it in "Ross's box" (sets `ca16_ross_usb_to` = `box`, read at erb:1119). Marks: `item_in_hand`, `box_label`, `drop`, `frame:hold`, `frame:dropped`, `end`. Never on screen: task tracker, "I'm done out there" |
| `t23_ross_week_later` / `t23b` | desk_led | 5.056 s | NEW. Same run as `t22`, continued to the "A week later" montage (flipMontageWorld, erb:1110-1121; built in `episode-model.js:1010-1020`). Show the `room_stick` card alone (other montage cards `display:none`, as `t03`), its whole line in frame (a montage world beat with `taken: false` draws no "Your call" tag or warn border, `episode-model.js:1033-1035`, `flip-view.js:185-194`). Show the label, the chip and the card's first sentence from 0.4 s; the caption is at the bottom default, so frame the card with its label and first sentence above the lowest 20% of the window in every aspect; `seat: "full"`, chip only. Marks: `reveal`, `solo:room_stick`, `frame:solo`, `end` |
| `t26_reply_board` / `t26b` | their_seat | 11.375 s, Send about 2.65 s in | NEW. Entry: the `play` stage, "Take the seat" (erb:956-959). Hold "Your offer" and "Send to all eight" about 2.4 s, press Send at about 2.65 s: that is the measured onset of "Send" in v34 (at -35 dB) (v34 starts 0.2 s in and "Send" starts 2.445 s into its clip), so the click mark is v34's start plus 2.445 s, and the edit places v34 at the `send` mark minus 2.445 s. The board is drawn whole on Send (`reply-board-minigame.js:145`), so the replies are not an animation: both must be visible by 4.0 s in (marks `reply3`, `reply5` within 0.6 s of `send`), else retake. v34 runs 0.2 to 5.048 s in, with its silence at 1.978 to 2.645 s where the caption cue splits: over the send stage up to "Send", then over the board for "one offer to eight staff"; v35 runs 7.4 to 9.512 s in, so the board is already on screen under v35. Hold the board to the end of the shot with the counter and pips in frame. Marks: `send_stage`, `send`, `board`, `reply3`, `reply5`, `end`. Never on screen: the reveal, "What you got" |
| `t25_copier_bin` / `t25b` | copier | 8.426 s, drop about 6.5 s in | NEW. Entry: the corner beat, the client list on the tray (erb:3325). Walk to the copier, lift the list, carry it to the bin, drop it (`item_dropped:ca16_client_list` into `ca16_copier_bin` sets `ca16_list_to` = `waste`, erb:2201-2206). The drop must land before the first warning, which fires 60 s after `ca16_w2_on` (`ca16_w2_t_warn1`, erb:242-253; the second at 80 s, erb:255-266; Sofia takes the list at 90 s, erb:299-307). Aim for the drop inside 40 s of `ca16_w2_on`: no warning toast is in frame, so the shot is the habit applied before any nudge. CA_RESUME lists "bin drop at the final position" as open, so prove the drop live first. v36 starts 1.6 s in (48.364 s) and ends 6.04 s in, so the sentence runs over the carry to the bin; anchor it on the `lift` mark plus about 0.3 s if the take lifts earlier. Marks: `on_tray`, `lift`, `at_bin`, `drop`, `end` |
| `t24_craig_reply` / `t24b` | cooler | 8.005 s | NEW. Entry, the direct path: record straight after `t20` in the same run and the same visit (one entry, two trims). The exchange's fifth line (`npc_chatted:ca16_op_cooler`, `ca16_cooler_talk:5`) fires Craig's ask 6 s later, "She'd know, wouldn't she? What do you reckon?", with an ask cue (erb:2881-2895, `ca16_craig_asked_l5`); open the conversation from the cue. The exchange must be heard within 30 s of entering the open plan, or the pre-exchange ask fires first (erb:2822-2836, the "You heard? ..." variant) and the conversation opens on that line instead. Fallback only: leave and re-enter the open plan once `ca16_cooler_done` is true (5.5 s after line 5, erb:2921-2927) with `ca16_craig_asked` false; the ask comes 15 s after entering (erb:2838-2851). CA_RESUME logs one failed re-ask after a reload with backdated timers, so run it straight through. Shot: Craig's line from 0.3 s; replies held; pointer to "No idea. Anyway, how's your week?" at about 3.6 s, rest 0.9 s; glide to the safe reply by 4.9 s; click at 7.1 s; cut 0.9 s later. The click falls 0.056 s after v28 ends (accepted, see the beat table). The cast audio is `aa13cbbb` (2.568 s); log which cached clip plays and the gap from click to Craig's next line; it must be over 0.9 s, or move the click earlier, keeping v28's 0.8 s tail. Marks: `ask_audio`, `replies_on`, `hover_tempting`, `hover_safe`, `click`, `next_line`, `end` |

Never on screen in any take: scores, tallies, the debrief, the replay card, verdict buttons.

## Notes for the edit

- Take findings (4 Dec): Craig speaks seated at his desk (606,243), about 50 px from the cooler (656,224); Sofia walks over to the cooler. The hook frames both with the cooler between them, so "at the cooler" means the spot, not where Craig stands. A held item is not drawn on the player sprite: the stick in `desk_seat` and the list in `copier` show only as the tray icon (outside the crops) and the drop. The chips (`HIS BOX, OR THE HANDOVER?`, `LEAVE IT, OR BIN IT?`) and the drop carry those moments; no line or chip claims the item is seen in hand.
- The hook and the cooler are separate takes of the same place (the cooler is a trim of the same run, direct path); use the same framing family so the bookend reads as one spot.
- `topic` is clean footage under the title and the v20/v21 captions.
- `desk_seat`, `copier` and `cooler` show the learner acting; the drop or the pick reads as an action with no tick, cross or score.
- `desk_led` shows one card, whole. It is texture: the label, chip, caption and first sentence carry the story, with the caption at the bottom, over the texture sentences only.
- `their_seat` runs one continuous window across Send; v34 runs over the send stage up to "Send" (the click at about 2.65 s lands on the measured onset of the word) and over the board for "one offer to eight staff"; v35 sits on the board, which is already drawn whole.
- **M18 stills (planned, per aspect, with the source rectangle and the caption footprint checked, M14):** `their_seat` at 2.0 s (offer line and Send above the two-line v34 caption, cue B) and at 8.0 s (board heading, counter, pips and rows Number 1 to 6 clear); `desk_led` at 0.5 s and 3.0 s (label, chip and first sentence readable, label and sentence above the bottom caption's footprint, in every aspect); `copier` at the drop (tray, sheet and bin above the three-line v36 caption).
- Record in the edit which cuts land on a hit (none does on the 177-beat timeline) and which words of `only` the 67.415 s hit (about "you") and the 68.263 s hit (possibly "attacker") fall on, measured from the clip.
- Record `cx`, `cy` in whole source pixels per shot after each take and re-check against `visibleRect` (source rectangles inside 1920x1080).
- Re-run every gate on the trimmed clips after voicing; a clip over its max takes its reserve, never a trim.
- `.srt`: one cue for every voiced line and the two cast cues.

## Owner questions

1. **Chapter cards.** Answered by the R2 fix, recorded as the default: no middle cards. The switch to the attacker's seat is carried by the `ATTACKER` tab, the chip `THE OUTSIDER, NOT ROSS` and v34 "Now you're the outsider. Send one offer to eight staff."; the switch back by `DEFENDER` and `YOU WERE ONE OF THE EIGHT`. No red card.
2. **Close tagline.** Default the batch tagline "Play the attack · Learn to stop it" (printed, not spoken), or Alt A "Watch every choice play out." (printed)?
3. **"Also inside" chips.** "Lent logins", "Sign-in prompt floods", "A colleague's hard week". Keep?
4. **The reply-board's reveal.** The board ends on "Number 7 never answered you. At 19:50 they sent a screenshot to security." (erb:843-846), which would set up the report half. It needs about 3.5 s more (74.1 s plus 3.5 s is over 75 s) and does not fit. Default: leave it for the episode. Want it instead of the copier?

## Episode text changes requested

| Where | Now | Request |
|---|---|---|
| erb:979 (debrief, "What insider risk means") | "mostly through an accident or a careless favour and rarely on purpose" | Match the brief (erb:5), Anjali (`anjali_rao.ink:73`) and the defend twin (`ca16_insider_risk_defend/scenario.json.erb:5`), which all say "sometimes on purpose". The trailer's v21 follows the brief |

"Exercise" watch: neither ca16 scenario file contains the word; the only hit is a code comment (`anjali_rao.ink:5`) that is never shown. The brief panel stays out of frame anyway.

## Rubric (against `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`)

The trailer as a sell of the episode, scored as r4 rev R4 is written (before takes). A1 and A2 are 0-3 items; F6 (replay intent) is not a trailer measure. The R3 sell review scored 37 / 39 with F6 (35 / 36 without), and the lower items are F2 and F6.

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 3 | The first line is the rumour about a leaver and a colleague (`craig_pickering.ink:51`), the episode's own opening situation (erb:5), then the definition inside 10 s. |
| F2 challenge | 2 | The cooler shows a reply a reasonable person picks (erb:1033); the rest is shown, not tested, which suits a trailer. |
| F3 agency | 3 | Two picks with their results: the stick into the box, then its "A week later" card (erb:1120); the cooler pick, with v28 over it. Plus the copier drop. |
| F4 living world | 3 | Hook, office, Ross's desk, copier and the cooler conversation: 33.3 s of the cut (45%), custom sprites wired (89a95ece6). |
| F5 pace | 2 | 74.6 s (74.570, 2237 frames), shots of 3.4 to 11.4 s, every shot has a voice. With v36 and v35 placed later in their shots (R5 m1) the longest voiceless stretch is 2.78 s (v33 to v34), down from 4.09 s, still over the 2 s that scored 3 in R3. Shot lengths kept (VID2, 4 Dec); stays 2. |
| O1 attacker shown | 3 | The reply-board: one offer sent to eight staff, the attacker's goal (a reply) in their own words (erb:829, 850), and the seat named aloud as the outsider's (v34). |
| O2 reasoning | 3 | v35 says why a reply helps: it keeps them on the attacker's list (erb:829), said over a refusal. |
| O3 transfer | 3 | One lesson, over the cooler pick with the cue in frame; the report and the copier show the same habit. |
| O4 tone | 3 | No villains: Ross is careless, not an attacker, and the offer is clearly an outsider's; Samira is never accused; no fear language. |
| A1 accuracy | 3 | Every shot, chip and line is specified from the scenario: items, labels, card text, replies, lines, the copier timer (60 s) and the board's real behaviour (cited above). |
| A2 safe takeaway | 3 | The offer stays at pattern level (erb:709, 768); proportionate advice, no "trust no one". |
| P1 practice / outcome | 3 | The copier is the habit applied before the first nudge (erb:242-253, 2201-2206); the desk card shows a bad path's outcome. |
| **Total** | **34 / 36** | Lower items: F2, F5. |

## Truth notes (T11)

No "never" or "always" in the VO. Each line rests on the citations in VO sources. Specific checks:
- v21 "Sometimes on purpose" follows the brief (erb:5), not the debrief's "rarely" (erb:979); the mismatch is in the episode text table.
- v33 "walk out with Ross": the card says the stick went home in Ross's box (erb:1120).
- v34 "outsider", "eight staff": the offer comes from someone outside (erb:958; Ross is a genuine leaver, erb:571), eight rows and "Send to all eight" (erb:766-807).
- v35: the episode's own note on a reply, erb:829.
- v36: the episode's own sentence, erb:1053, whole ("left" kept), said over the safe action (the bin), so it states the risk, not an outcome the learner caused.
- v28 over the safe cooler reply: erb:629, 979, 1023.
- Cast lines: `craig_pickering.ink:51` and `:26`, both cached (files above).
- `only`: the episode has a real attacker seat (erb:956-959).
- Chips: `YOU WERE ONE OF THE EIGHT` is erb:852; `CRAIG, TO SOFIA IN HR` rests on Sofia's role (erb:3043) and the cooler exchange (ink:51-53); `NOW HE ASKS YOU` on the ask (ink:26); `THE OUTSIDER, NOT ROSS` on erb:571 (Ross is a genuine leaver) and erb:958 (the offer came from someone); `LEAVE IT, OR BIN IT?` on the two outcomes of the list, left (`found`, erb:1052-1053) or binned (`waste`, erb:1047-1048); `YOU'RE ROSS, THE LEAVER` on erb:945.
- v32 "Pack up your desk" paraphrases "Clear your desk" (erb:945), which in UK English also means being sacked; the chip names Ross as the leaver, and he is leaving for a new job (erb:571, 1120).

## Review R4 dispositions

Delta review (`ca16_trailer_script_r4_review_R4_delta.md`, 0B 1M 7m), and the measured voice-over lengths (v32 2.544, v33 2.280, v34 4.848, v35 2.112, v36 4.440 s):

| Id | Result | How |
|---|---|---|
| Measured VO | applied | The VO table carries the measured lengths, starts, ends, windows, tails and max clips; the house read estimates stay as columns. Every cut tail is at or over 0.8 s (smallest: v21 0.849 s, v28 0.961 s) |
| Change 1, `desk_seat` | done | v32 is 2.544 s, under the 3.634 s max, so `desk_seat` is 11 beats. 177 beats, 74.570 s, 2237 frames (under 2250). Starts: hook 0.000, open 3.370, topic 9.690, desk_seat 18.537, desk_led 23.172, their_seat 28.227, offer 39.602, report 43.394, copier 46.764, cooler 55.190, close 1 63.195, close 2 69.936. Music window end 127.237 s, fade from 72.070 s |
| M1 | fixed | `voPos: top` dropped; the caption stays at the bottom and covers only the texture sentences. The card is framed so its label and first sentence sit above the two-line footprint (lowest 20%) in every aspect; the chip is top left, far from it. Stills at 0.5 s and 3.0 s per aspect check it (rows for `desk_led`, take, notes) |
| m1 | covered | 2237 frames, 13 under 2250; the close-2 shortening to 4.600 s is not needed |
| m2 | fixed | One tail convention for Max clip: window minus 0.8 s to a cut, the stage-2 swap or the end, minus 0.3 s to a following line (v20, v34). Table and reserve table corrected; the garbled "0.009 s margin" phrase is gone |
| m3 | fixed | v32 reserve caption count is (9, 18) |
| m4 | not applied | Moving the stage-2 swap to beat 168 (70.778 s) lands it on the 70.782 s hit with no change in beats, but close 2 becomes 9 beats and `cta` ends 0.544 s before the film does, under the 0.8 s tail ask, with a 2.03 s gap from `only`. Recorded under Music |
| m5 | fixed | The 67.415 s hit is 3.220 s into `only` on this timeline: about "you", inside "where you play the", not "attacker". The 68.263 s hit may land on "attacker" (0.089 s after the second pause); to measure |
| m6 | fixed | Send click mark is v34's start in the shot (0.2 s) plus the measured onset of "Send" (2.445 s): about 2.65 s. `t26` take spec and the cue-to-mark note updated; v34 runs 0.2 to 5.048 s in, v35 6.4 to 8.512 s in R4 (7.4 to 9.512 s from R5) |
| m7 | fixed | `desk_led` has `seat: "full"`, chip only; the blank line before the R2 heading is restored |
| Captions | done | v34 splits at the measured stop into two cues: A "Now you're the outsider." (shot 0.2 to 1.978 s), B "Send one offer\nto eight staff." (shot 2.645 to 5.048 s) |
| New, from the measured lengths | decided (R5) | The 40.039 s hit no longer lands on the offer cut (offer is beat 94, 39.602 s; win it back with `their_seat` 28 and `copier` 19 beats at no cost in total). Orchestrator decision recorded: Shot lengths kept (VID2, 4 Dec): take scripts are written to them; the owner judges pace on the review page. The voiceless stretches are evened out with no beat change (R5 m1): v36 starts 1.6 s into `copier`, v35 7.4 s into `their_seat`; longest now 2.78 s, F5 stays 2 |

## Review R3 dispositions

The R1 to R3 tables below record the wording and figures of those rounds (old chips, 176 and 178 beats, v36 without "left", v32 at 12 beats, 74.991 s); the R4 section above supersedes them where they differ. Orchestrator decisions are marked "decision".

Delta review (`ca16_trailer_script_r4_review_R3_delta.md`, 0B 1M 8m):

| Id | Result | How |
|---|---|---|
| M1 | fixed | `desk_led` card stated as texture: label, chip, caption and first sentence carry the story, readable from 0.4 s, the rest not meant to be read in full. `voPos: top` (field exists: `CaVo.tsx`, `shot.voPos`, string or per aspect). M18 stills planned (Notes). The shot keeps its 12 beats |
| m1 | fixed | Music paragraph corrected on the R3 timeline: 71.618 s falls under `cta`, 0.873 s before the fade (72.491 s); 74.149 s falls inside the fade. The 67.415 s hit sits 2.799 s into `only` |
| m2 | fixed | v34 has one stop; stops read 5.25 s; the longer read, 5.70 s, still governs |
| m3 | fixed | `their_seat` chip is `THE OUTSIDER, NOT ROSS`; copier first chip is `LEAVE IT, OR BIN IT?`; `NOW REPORT IT` dropped (decision) |
| m4 | fixed | Same chip, `THE OUTSIDER, NOT ROSS`, rules out Ross for a muted viewer (decision) |
| m5 | fixed, option A taken | v36 is "A client list left on a copier is for anyone who walks past." (13 words), copier 20 beats, tail 0.816 s (decision). The 12-word line is its reserve. The delta's 177 beats became 178 because of v32 (below) |
| m6 | fixed | Send click moved to about 3.0 s so it lands near the spoken "Send"; the note says v34 runs over the send stage to "Send" and over the board for "one offer to eight staff" |
| m7 | accepted, with a note | The pick is not under the lesson: v28 plays over the hover and glide, the click lands 0.056 s after it ends, because Craig's answer must start 0.9 s or more after the click and cannot run under v28. The muted viewer reads lesson, then pick; written into the cooler row |
| m8 | fixed | M18 stills planned: `their_seat` at 2.0 s and 8.0 s, `desk_led`, and the copier drop, per aspect, source rectangle and caption footprint checked |
| Section 4 (the hit) | given up (decision) | The 67.415 s hit stays unmatched; the reserve lines are not used to win it back. Reason: the sell review's m5 says it does not matter, and every option costs spoken lines. The 40.039 s hit now lands on the offer cut (16 ms after it), which the edit records |

Sell review (`ca16_trailer_script_r4_review_R3_sell.md`, 0B 0M 5m):

| Id | Result | How |
|---|---|---|
| m1 | fixed, with a knock-on | v32 is "Your last day. Pack up your desk." (decision). It is 7 words, not 6, so it needs 0.2 + 3.99 + 0.8 = 4.99 s: `desk_seat` goes from 11 to 12 beats (11 leaves a 0.444 s tail). Total 178 beats, 74.991 s. If the voiced clip measures 3.634 s or less, `desk_seat` returns to 11 beats (total 177, 74.570 s); the reserve "Last day. Pack up your desk." (6 words, tail 1.436 s at 12 beats, 1.014 s at 11) is the fallback |
| m2 | fixed | Copier first chip `LEAVE IT, OR BIN IT?`; `NOW REPORT IT` dropped; `YOU'RE ROSS, THE LEAVER` and `INTO THE CONFIDENTIAL BIN` kept |
| m3 | fixed | The `their_seat` framing row says the offer line and Send sit above the three-line caption footprint in every aspect, and the centre is set so they do; the board rows too |
| m4 | fixed | Cooler chip `NOW HE ASKS YOU` (15); thread item 7 and the truth note updated |
| m5 | fixed | Recorded where the 67.415 s hit lands (2.799 s into `only`) and that the edit notes the word; no change to the cut |

## Review R2 dispositions

Sell review (`ca16_trailer_script_r4_review_R2_sell.md`):

| Id | Result | How |
|---|---|---|
| M1 | fixed | Chip `NOW YOU'RE THE OUTSIDER`; v34 "Now you're the outsider. Send one offer to eight staff." (10 words, 5.70 s; `their_seat` grows 22 to 27 beats); reserve "You're the outsider now. One offer, eight staff."; no red card; owner question 1 answered |
| M2 | fixed | Hook chip `CRAIG, TO SOFIA IN HR`; cooler chip `HE ASKS YOU ABOUT HR`; no re-voice |
| M3 | fixed | Offer chip `YOU WERE ONE OF THE EIGHT` (erb:852); T4 paragraph rewritten; no new take |
| m1 | fixed | v26 cited at erb:718 |
| m2 | fixed | "Lent logins" cited at erb:466-475 and 674-676 |
| m3 | fixed | The copier drop lands before the 60 s first warning (erb:242-253); no toast in frame; "unprompted" now "before any nudge" |
| m4 | fixed | The card is one line; shown whole with its label "Ross's USB stick" (erb:1113, 1120); the "third sentence" crop dropped |
| m5 | fixed | Board described as drawn whole on Send (`reply-board-minigame.js:145`); counter and pips in frame; no mask; both replies visible by 4.0 s in |
| m6 | fixed | v35 is "Any reply keeps them on your list." (erb:829) |
| m7 | fixed | Cooler cast clip is `aa13cbbb` (2.568 s); the take logs which one plays |
| m8 | fixed | `t24` takes the direct ask in the same visit (erb:2881-2895), with the 30 s condition; re-entry is the fallback |
| m9 | fixed | v33 says "Ross"; the hook is "a leaver and a colleague"; the thread no longer files the rumour under deliberate insider risk |

Timing review (`ca16_trailer_script_r4_review_R2_timing.md`):

| Id | Result | How |
|---|---|---|
| M1 | fixed | v36 is "A client list on a copier is for anyone who walks past." (12 words): tail 0.965 s, slack 0.665 s, copier stays 19 beats. The 67.415 s hit alignment is given up, but because v34 needs five more beats (sell M1), not because of v36 |
| M2 | fixed | Same as sell M2 |
| m1 | fixed | Longest voiceless stretch is 1.96 s (v28 to `only`); rubric F5 corrected |
| m2 | fixed | Replies visible by 4.0 s in (marks `reply3`, `reply5`), else retake; counter kept in frame |
| m3 | fixed | Recorded under the hook caption: 0.4 s pause, caption not split |
| m4 | fixed | 32 px claim corrected (report at 9:16 about 16 px, accepted); 1:1 report centre cx 0.5, cy 0.5; per-shot centres to be recorded after each take; topic 1:1 cx 0.5 |
| m5 | fixed | `t04b` window 3.40-6.77 |
| m6 | fixed | First half stated correctly: 34.1 s at R1, now 36.2 s with the longer `their_seat` |
| m7 | fixed | v36 caption counts 18, 20, 15 |
| m8 | partly fixed | Added `YOU'RE ROSS, THE LEAVER` and `INTO THE CONFIDENTIAL BIN`; `NOW YOU SEND THE OFFER` not used (the outsider chip replaces it); seat frames on the copier and cooler skipped (room shots are `seat: "full"`), topic chip kept |

## Review R1 dispositions

Sell review (`ca16_trailer_script_r4_review_R1_sell.md`):

| Id | Result | How |
|---|---|---|
| B1 | fixed | The first-half attacker seat is the reply-board (`their_seat`) with v34/v35 in the attacker's voice, tab `ATTACKER`. Ross's desk has no ATTACKER label |
| B2 | fixed | Desk is the USB stick into Ross's box; `desk_led` is its own "A week later" world card (erb:1116-1121); v23 replaced by v33; panel text list corrected |
| B3 | fixed | The cooler is the conversation: Craig's voiced ask, the three replies, the tempting one visited, the safe one picked; no narrator over Craig; v24 dropped |
| M1 | fixed | The offer is shown first on the reply-board; the second half opens on it (T4 paragraph) |
| M2 | fixed | Niamh bookend replaced by the cooler: hook is Craig's exchange line, the end is his re-ask, the pick and v28. Both cast lines cached; none needs voicing |
| M3 | fixed | v27 replaced by v36, the episode's line (erb:1053); chip names the client list; thread widened |
| m1 | fixed | Art question deleted; takes record on the current build (89a95ece6) |
| m2 | fixed | Citations now erb:5 and `anjali_rao.ink:73`; "rarely/sometimes" added to Episode text changes |
| m3 | fixed differently | The cooler is a conversation shot; it runs 2 / 1.125 / 2 as ca13 r8's tested reply shot, with the reason stated (S6 replies must be read) |
| m4 | fixed | "Rumours about colleagues" replaced by "A colleague's hard week" (erb:1018) |
| m5 | fixed | Alt B dropped |
| m6 | fixed | One count, recomputed (Beat table note) |
| m7 | fixed | Entry routes written into each take, with the 80 s copier limit and live proof of the bin drop |
| m8 | fixed | "Ross boxing up" dropped from the topic shot |
| m9 | fixed | "Exercise" watch narrowed (Episode text changes) |

Timing review (`ca16_trailer_script_r4_review_R1_timing.md`):

| Id | Result | How |
|---|---|---|
| B1 | fixed | v20 and v21 marked voiced and gated on 4.416 s and 2.832 s |
| M1 | fixed | v20, v21, v26, v28 reused; new lines under fresh ids v32 to v36; v22, v23, v24, v27 not reused |
| M2 | fixed | End column uses the longer read for every unvoiced line; all cut tails at or over 0.8 s |
| M3 | fixed | Report window 3.50-6.87 s in picture time, all on the launch panel (shot now 8 beats, 3.370 s) |
| M4 | fixed | Offer 1:1 zoom 2 cy 0.583333, 9:16 1.125; report 9:16 0.5625; cooler decided (zoom 2, argued); every "if" removed |
| M5 | fixed | Chip `CLIENT LIST ON THE COPIER`; v36 says what the paper is |
| M6 | fixed | The take drops the stick in Ross's box; chip `HIS BOX, OR THE HANDOVER?`; the card states the result; no ATTACKER on the desk (sell B1 wins over the tab suggestion) |
| m1 | fixed | Percentages recomputed from the new beat table |
| m2 | fixed | Offer window 10.226-14.018 (t03b 10.184-13.976); strip caveat dropped for the offer |
| m3 | skipped | Niamh shots removed (sell M2) |
| m4 | skipped | The lesson card is gone; v28 is over the cooler pick |
| m5 | fixed | Counts rechecked; three-line captions (v1, v20, v36) stated; tagline given as two lines (15, 16) |
| m6 | fixed | Topic title timed to v21's start, 5.166 s into the shot |
| m7 | fixed | Cast cues timed against the measured cached clips; re-measure on the takes |
| m8 | fixed | The rules line says the choice rows are not verdict buttons |
| m9 | fixed | Applied now: offer stays 9 beats, report cut to 8; freed time went to the copier and cooler |
| Silent read | fixed | Hook chip names Craig and the cooler; end chip `NOW HE ASKS YOU`; desk and copier chips state the choice and the item |
