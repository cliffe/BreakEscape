# ca16 trailer script, round 4 (Insider risk, Quayholt) - DRAFT for review

rev R1 applied (4 Dec 2026): sell review R1 (3B 3M 9m) and timing review R1 (1B 6M 9m). Dispositions at the end.

Status: script round 4, on branch `video/ca16-ca20-trailers` (worktree `b-ca16-ca20-trailers`, off main 75f59e165). Not recorded, not rendered. This replaces `ca16_trailer_script_r2.md` for the current game; r2 is kept only as the record. Voiced and reused: v1, v3, v20, v21, v26, v28 and the batch clips `only` and `cta`. Five new narrator lines are "to voice" under fresh ids (v32 to v36); voicing happens after the review rounds. Cast lines are all cached (see VO sources).

"erb" below is `scenarios/ca16_insider_risk/scenario.json.erb`; "ink" is `scenarios/ca16_insider_risk/ink/`.

## Why a new script (owner notes)

- The owner reviewed render r3 on 30 Nov and said **Revise**, on two points:
  1. The close tagline "See where your choices lead" was misheard as "she where". Replace it (see Close, below).
  2. "Is the trailer making good use of the mechanics? Are there scenes in the game space, or only the kiosk?"
- The game was then rebuilt (ca16 round 2, on main 3 Dec, `CA_RESUME.md:2702-2703`). New in-world beats this cut uses:
  - **Ross's desk**: you are Ross the leaver for a minute and clear his desk (erb:945); his "USB stick (account notes)" (erb:3164) can go in "Ross's box" (erb:3211), the handover folder or "IT and security returns" (erb:3267). Its consequence is a world card in the "A week later" montage (erb:1110-1121).
  - **The cooler**: Craig asks Sofia about Ross and Samira (exchange erb:2795-2801, `craig_pickering.ink:51-56`), then re-asks you (erb:2838-2851, `craig_pickering.ink:24-41`), the beat a playtester called the best moment (`CA_RESUME.md:2640`, `2642`).
  - **The copier**: a spare client list on the copier tray (erb:3325), a confidential bin beside it (erb:3306), warning toasts (erb:250-265).
- The kiosk also gained the attacker seat, "Their seat" (stage erb:662, label erb:667, panel erb:956-959): a reply-board where you send the outside offer to eight staff and wait for replies (erb:764-862).

World and room footage in this cut: hook, topic, Ross's desk and the copier (24.9 s), plus the cooler conversation (8.0 s): 32.9 s, 46% of the cut. Kiosk panels take 21.5 s (30%), cards 17.7 s (25%).

## The thread, in one sentence

Insider risk is harm from people who already have access, mostly careless (a leaver's notes going home, a client list left on the copier) and sometimes deliberate (an offer for your access, a rumour passed round), and the habit that covers it is to keep the firm's data where it belongs and take facts, not a verdict, to the right person.

## What this cut does

1. Hooks on the rumour itself: Craig at the cooler, "Ross and Samira, both in with HR." (`craig_pickering.ink:51`).
2. Says what insider risk is, over the office: "Insider risk: harm from people who already have access. Mostly accidents. Sometimes on purpose." (brief erb:5; `anjali_rao.ink:73`).
3. The accident: you are Ross on his last day and his USB stick of client notes goes into his box (erb:945, 3164, 3211). Its own "A week later" card says where it went: "The stick went home in Ross's box. Nobody meant any harm..." (erb:1120). No ATTACKER label: Ross is a genuine leaver (erb:571, 1120).
4. The deliberate kind, in the attacker's seat and words: you send one offer to eight staff and wait for a reply (erb:766-768, 850).
5. Opens the second half on that same offer, now landing on you (offer card erb:709), and you report it (erb:729).
6. Puts the data habit into practice in the world: the client list on the copier goes in the confidential bin, with the episode's line "A client list left on a copier is for anyone who walks past." (erb:1053).
7. Ends on the hook's loop: Craig turns to you, "She'd know, wouldn't she? What do you reckon?" (`craig_pickering.ink:26`). The three replies are held, the tempting one is visited, the safe one is picked, and the narrator says the one lesson: "Facts to the right person, not a verdict on anyone." (v28; erb:629, 979, 1023).
8. Closes on the two-stage close card.

Rules followed: one thread (T3); one lesson said once, v28 (T2); the hook is the topic, a colleague passing on a rumour about two leavers (T6); the attacker seat is real and told in the attacker's words, over the reply-board (S2, S3, T9); the defend half opens on the offer the first half sent (T4); the last cast line is a real question, answered on screen by a pick and by the narrator before the close (T7); narrator throughout (S1); no trade framing, no game furniture in the trailer's own text (T8); CA spoilers allowed, no scores, tallies, grades or debrief pages (S7); every caption, chip and card line at most 28 characters; no narrator over a cast line, and no verdict buttons anywhere in the cut (the offer card and the cooler replies are choice rows, not verdict buttons) (M9); integer scales, whole-pixel centres, no push-ins (M1); UK English; no "Break Escape" on screen (W2); CTA "Learn on Hacktivity.co.uk" on the plate and as the last spoken words (W3); exactly one "The only..." line in the fixed wording (S4).

What stays off screen (S7, T8): the "0 of 6 sorted" tally and team badge (erb:364-365), verdict buttons, any verdict or feedback line, the debrief panels and the replay card, the concern form's conclusion chips and colleague fact chips (erb:557-573), the launch paragraph that names Samira (erb:928), the reply-board's "On your list: n of 8" counter, its message pips, its reveal ("What you couldn't see") and its "What you got" summary, the task tracker, and Craig's answer after the pick.

## Music

Unchanged from `tools/video/edits/ca16_trailer_r1.json`. PeaceFolk "Quiet Reflection", track start 52.667 s (bar 31.00), gain -5 dB, fade out 2.5 s, duck -10 dB. Beat grid 142.4 bpm, period 0.4213 s, offset 0 (`tools/video/edits/music/quiet_reflection_75.json`). `music.length` and the top-level `length` become 72.042. Every cut is a whole beat. Window end 52.667 + 72.042 = 124.709 s, inside the 168.56 s file. Hits (from the analysis): 67.415 s (strength 0.56) sits on the close's stage-2 cut (67.408 s); 71.618 s falls inside the fade. Record in the edit which other cuts land on a hit.

## Beat table

171 beats, 72.042 s. Beat n is at n x 0.4213 s.

| # | Beats | Time (s) | Dur (s) | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0-8 | 0.000-3.370 | 3.370 | hook | NEW `t20_cooler_exchange` (world): Craig and Sofia at the water cooler in the open plan, Craig speaking, his bubble visible. Chip `CRAIG, AT THE COOLER`. Cut before Sofia answers | none | Craig: "Ross and Samira, both in with HR." |
| 2 | 8-23 | 3.370-9.690 | 6.319 | open | `ca-open`: Insider risk / Quayholt Insurance | **v1** | none |
| 3 | 23-44 | 9.690-18.537 | 8.847 | topic | NEW `t21_office_wide` (world): the open plan at work, staff at their desks, someone crossing. Lower-third title "Insider risk" | **v20**, then **v21** (from 14.856) | none |
| 4 | 44-55 | 18.537-23.172 | 4.634 | desk_seat | NEW `t22_ross_desk` (world): you are Ross at his desk; you lift "USB stick (account notes)" and drop it in "Ross's box", the handover folder in frame. Timed chips `YOU'RE THE LEAVER`, then `HIS BOX, OR THE HANDOVER?`. No seat tab | **v32** | none |
| 5 | 55-67 | 23.172-28.227 | 5.056 | desk_led | NEW `t23_ross_week_later` (kiosk montage): the `room_stick` / `box` world card alone, its first two sentences: "The stick went home in Ross's box. Nobody meant any harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe..." Chip `A WEEK LATER` | **v33** | none |
| 6 | 67-89 | 28.227-37.496 | 9.269 | their_seat | NEW `t26_reply_board` (kiosk): "Your offer", the offer "We pay people at firms like yours for remote access. 25%. Anonymous. Interested?" and "Send to all eight"; Send pressed about 4.1 s in; the board fills, "Not interested." (Number 3) and "Who is this?" (Number 5). Seat tab `ATTACKER`, chip `NOW TAKE THEIR SEAT` | **v34**, then **v35** (from 32.347) | none |
| 7 | 89-98 | 37.496-41.287 | 3.792 | offer | REUSE `t03_choices_reveal` 10.226-14.018: the same offer lands on you, both options, pick about 0.8 s in. Seat tab `DEFENDER`, chip `NOW IT LANDS ON YOU` | **v3** (voiced) | none |
| 8 | 98-106 | 41.287-44.658 | 3.370 | report | REUSE `t04_concern_form` 3.50-6.87 (picture time): the "Raise a concern" launch panel, paragraph hidden. Chip `NOW REPORT IT` | **v26** (voiced) | none |
| 9 | 106-125 | 44.658-52.663 | 8.005 | copier | NEW `t25_copier_bin` (world): the client list on the copier tray; you lift it and drop it in the confidential bin beside the copier. Chip `CLIENT LIST ON THE COPIER` | **v36** | none |
| 10 | 125-144 | 52.663-60.667 | 8.005 | cooler | NEW `t24_craig_reply` (conversation view at the cooler): Craig's name label and his question, then the three replies; the pointer rests on "No idea. Anyway, how's your week?", moves to "If you're worried about something, take it to your manager. Not the cooler." and clicks it 7.1 s in. Cut before Craig answers. Chip `NOW HE ASKS YOU` | **v28** (voiced; the lesson), from 55.963 | Craig: "She'd know, wouldn't she? What do you reckon?" (0.3 s in) |
| 11 | 144-160 | 60.667-67.408 | 6.741 | close, stage 1 | `ca-close`: logo, Insider risk, the "The only..." line in three lines, "Also inside:" and three chips | **`only`** (batch, 4.752 s, from 61.667) | none |
| 12 | 160-171 | 67.408-72.042 | 4.634 | close, stage 2 | The same shot: "Play the attack" / "Learn to stop it" and the plate "Learn on Hacktivity.co.uk" | **`cta`** (batch, 3.048 s, from 67.608) | none |

Total 171 beats, 72.042 s, 2.96 s under the 75 s ceiling. Hook 3.4 s (limit 5.0). First half 33.8 s (open to their_seat), second half 23.2 s (offer to cooler), close 11.4 s. World: hook 3.370, topic 8.847, desk_seat 4.634, copier 8.005 = 24.856 s (34.5%); conversation view: cooler 8.005 s (11.1%); kiosk: desk_led 5.056, their_seat 9.269, offer 3.792, report 3.370 = 21.487 s (29.8%); cards: open 6.319, close 11.375 = 17.694 s (24.6%). Four of twelve shots are world shots and a fifth is the conversation at the cooler.

How each beat serves the thread: hook, a rumour about two colleagues, already doing the rounds; topic, the office and the definition; desk_seat, the accident, from the inside; desk_led, where it led; their_seat, the deliberate kind, from the attacker's side; offer, the same offer aimed at you; report, the right person for it; copier, the data habit again, unprompted, in the room; cooler, the rumour reaches you and you send it to the right person.

T4, side by side: the first-half trick is the reply-board offer, "We pay people at firms like yours for remote access. 25%. Anonymous. Interested?" (erb:768). The second half opens on the offer card in your own seat, "We pay people at firms like yours for remote access. 25% of what we make. Totally anonymous. Interested?" (erb:709). Same sender, same ask; the card's wording is a little longer, so nothing in the cut says "the same message".

T9: the episode's own attack image is the reply-board, one offer sent to eight staff, answered by two. No other episode has it.

S2: two first-half lines in the attacker's voice, over the reply-board: v34 "Send one offer to eight staff." (imperative) and v35 "A reply is what you're waiting for." (second person, the attacker's goal, erb:850). S3: the seat is real; the learner sends the offer and reads the replies (erb:764-862, 956-959). The desk is the accident half and makes no attacker claim.

S6, a choice a viewer could get wrong: the cooler (beat 10). Craig's question is about two colleagues leaving together. The tempting reply is "No idea. Anyway, how's your week?" (`craig_pickering.ink:38`): it feels polite and neutral, keeps you out of it, and spreads nothing. The episode says it is not enough: "It didn't spread through you, though pointing Craig to his manager would have stopped it." (erb:1033). The pointer rests on that reply for about 0.9 s with the game's hover style, then moves to the safe reply (`craig_pickering.ink:30`) and picks it. "Yeah, I'd heard that too." stays in frame as the third row. No verdict, tick or score is in frame.

S1: no shot over 4 s is without narrator or cast voice. The longest stretch without a voice is in the cooler, 0.36 s between Craig's line and v28.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s a stop. For lines still to voice, the End column uses the longer read (M3); for voiced lines it uses the measured clip, which governs. Each line starts 0.2 s after its cut, except `only` (1.0 s, when its words appear on the card), v21 and v35 (0.55 s and 0.5 s after the line before) and v28 (3.3 s into the cooler, 0.36 s after Craig's clip ends). Window = next cut (or next line) minus start. Tail = next cut (or next line) minus end; M3 needs 0.3 s, M17 asks 0.8 s to a cut. Max clip = window minus 0.3 s. "Hacktivity.co.uk" counts as one word. Measured clips are in `~/video-takes-local/ca16/vo/Sulafat_v2/trim/` unless stated.

| id | Text | Words | Stops | Rate (s) | Stops read (s) | Measured (s) | Shot, start (s) | End (s) | Next cut/line (s) | Window (s) | Tail (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.76 | 5.112 | open, 3.570 | 8.682 | 9.690 | 6.120 | 1.008 | 5.820 | voiced, REUSE `v1.mp3` |
| v20 | Insider risk: harm from people who already have access. | 9 | 1 | 5.13 | 4.76 | 4.416 | topic, 9.890 | 14.306 | v21 at 14.856 | 4.966 | 0.550 | 4.666 | voiced, REUSE `v20.mp3` |
| v21 | Mostly accidents. Sometimes on purpose. | 5 | 1 | 2.85 | 2.78 | 2.832 | topic, 14.856 | 17.688 | 18.537 | 3.681 | 0.849 | 3.381 | voiced, REUSE `v21.mp3` (do not regenerate: try 2 was 3.768 s, `LINES_v2.md`) |
| v32 | Your last day. Clear your desk. | 6 | 1 | 3.42 | 3.27 | - | desk_seat, 18.737 | 22.157 | 23.172 | 4.435 | 1.015 | 4.135 | **to voice** |
| v33 | The client notes walk out with him. | 7 | 0 | 3.99 | 3.47 | - | desk_led, 23.372 | 27.362 | 28.227 | 4.855 | 0.865 | 4.555 | **to voice** |
| v34 | Send one offer to eight staff. | 6 | 0 | 3.42 | 2.97 | - | their_seat, 28.427 | 31.847 | v35 at 32.347 | 3.920 | 0.500 | 3.620 | **to voice** |
| v35 | A reply is what you're waiting for. | 7 | 0 | 3.99 | 3.47 | - | their_seat, 32.347 | 36.337 | 37.496 | 5.149 | 1.159 | 4.849 | **to voice** |
| v3 | Someone offers you money for access. | 6 | 0 | 3.42 | 2.97 | 2.568 | offer, 37.696 | 40.264 | 41.287 | 3.591 | 1.023 | 3.291 | voiced, REUSE `v3.mp3` |
| v26 | Now you report that offer. | 5 | 0 | 2.85 | 2.48 | 2.136 | report, 41.487 | 43.623 | 44.658 | 3.171 | 1.035 | 2.871 | voiced, REUSE `v26.mp3` |
| v36 | A client list left on a copier is for anyone who walks past. | 12 | 0 | 6.84 | 5.94 | - | copier, 44.858 | 51.698 | 52.663 | 7.805 | 0.965 | 7.505 | **to voice** |
| v28 | Facts to the right person, not a verdict on anyone. | 10 | 1 | 5.70 | 5.25 | 3.744 | cooler, 55.963 | 59.707 | 60.667 | 4.704 | 0.960 | 4.404 | voiced, REUSE `v28.mp3`; the lesson |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 4.752 | close 1, 61.667 | 66.419 | 67.408 | 5.741 | 0.989 | 5.441 | voiced (batch), `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3`; `onCard: "hide"` |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.49 | 3.048 | close 2, 67.608 | 70.656 | 72.042 | 4.434 | 1.386 | 4.134 | voiced (batch), `.../ca_batch/vo/Sulafat_v2/trim/cta.mp3`; `onCard: "hide"` |

The ids v22, v23, v24 and v27 already name other ca16 lines (r2 and r3 render sources) and are not used here. v32 to v36 are free (`trim/` holds nothing above v31).

Lines to watch: v20 (measured) has 0.25 s under its max and 0.55 s to v21; v21 (measured) has 0.849 s of tail; of the new lines, v34 has a 0.5 s gap to v35 and v33 the smallest cut tail on the estimate (0.865 s). Every line passes M3 on the longer read; every cut tail is at or over 0.8 s.

**Cast lines, measured from the cache** (`tts_cache/ca16_insider_risk/`):

| Shot | Line | Cache file | Clip (s) | Speech ends (s, -40 dB) | Placed | Clear of narrator |
|---|---|---|---|---|---|---|
| hook | "Ross and Samira, both in with HR." (`craig_pickering.ink:51`) | `4473d0ff981837ea20822ce39000b1ae.mp3` | 3.168 | 2.894 | 0.1 s into the hook, clip ends 3.268 | 0.302 s before v1 |
| cooler | "She'd know, wouldn't she? What do you reckon?" (`craig_pickering.ink:26`) | `aa13cbbb3b7a2dea6b093b8c9d50dfe0.mp3` (2.568 s) or `d57d5a8aa6f8772d973d64dcc33e3358.mp3` (2.640 s); the take logs which one plays | 2.640 (longer) | 2.165 | 0.3 s into the cooler (52.963), ends 55.603 | 0.360 s before v28 |

The exchange plays once per run (heard flag), so the hook take records it first time. No other cast line is used. None needs cast voicing.

**Re-time after voicing (M17).** Once v32 to v36 are measured, re-cut each to the fewest whole beats that give 0.2 s lead, the clip and 0.8 s tail, keeping take action in frame (`desk_seat` holds the drop, `their_seat` holds the replies, `copier` holds the drop) and the montage card's reading time. Freed beats go first to `cooler` (the pick), then the cut shortens. v3 and v26 already sit at the minimum beats for their measured clips.

**Reserve lines (M4).** A clip over its max is swapped for its reserve, never trimmed, sped up or given time from a neighbour.

| id | Reserve wording | Words | Stops | Longer read (s) | Max clip (s) | Caption |
|---|---|---|---|---|---|---|
| v32 | Last day. Clear your desk. | 5 | 1 | 2.85 | 4.135 | "Last day.\nClear your desk." (9, 16) |
| v33 | The notes walk out with him. | 6 | 0 | 3.42 | 4.555 | "The notes walk out\nwith him." (18, 9) |
| v34 | One offer, eight staff. | 4 | 1 | 2.28 | 3.620 | "One offer,\neight staff." (10, 12) |
| v35 | You're waiting for a reply. | 5 | 0 | 2.85 | 4.849 | "You're waiting\nfor a reply." (14, 12) |
| v36 | Left on a copier, it's for anyone who walks past. | 10 | 1 | 5.70 | 7.505 | "Left on a copier, it's for\nanyone who walks past." (26, 22) |

`only` and `cta` are fixed wording (M16). Ceilings: `only` 5.441 s, `cta` 4.134 s. One-beat fallback if either batch clip comes in over its ceiling: the spares `only_b.mp3` (4.896 s) and `cta_c.mp3` (2.880 s) in `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`; both fit. `cta_b.mp3` is rejected (it says "Hackademia"). The brand word in both clips still awaits the owner's listen.

**VO sources** (T11):
- v20, v21: the brief, "Insider risk is harm that comes from people who already have access: mostly by accident, sometimes on purpose." (erb:5); Anjali's definition (`anjali_rao.ink:73`); the defend twin says the same (`scenarios/ca16_insider_risk_defend/scenario.json.erb:5`). The debrief says "rarely on purpose" (erb:979): see Episode text changes.
- v32: the Ross's-desk beat, "You're Ross for a minute: twelve years here, and HR at four. Clear your desk." (erb:945).
- v33: the world card, "The stick went home in Ross's box. Nobody meant any harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe" (erb:1120); the item is "USB stick (account notes)" (erb:3164). "Him" is Ross, named on the card in frame.
- v34: the reply-board, offer sent with "Send to all eight" to eight rows (erb:766-807; button label in `reply-board-minigame.js:27`).
- v35: "a reply was what you were waiting for" (erb:850).
- v3: the offer card (erb:709).
- v26: reporting the offer, the safe pick "Screenshot it and send it to security" (erb:729); the concern form's required fact "An unknown contact offered payment for remote access" (erb:878).
- v36: the episode's own words, "A client list left on a copier is for anyone who walks past." (erb:1053); the printout "Client list (spare copy)" (erb:3325) and "Confidential bin by the copier" (erb:3306).
- v28: "facts, not a verdict on anyone" (erb:629); "take the facts to the right person and leave suspicion of colleagues out of it" (erb:979); at the cooler, "You sent Craig's theory to the right place: a manager, not the cooler." (erb:1023).
- `only`: a course claim, true here because the episode has a real attacker seat (erb:956-959) (S3).

## Burned captions

Every narrator line has a burned caption in all three aspects, one step smaller than the current CA size (M5), at most 28 characters a line. `only` and `cta` are printed by the close card and carry `onCard: "hide"` (M12, M13); the `.srt` keeps both. Cast lines: the game's own bubble or subtitle is the caption where the take shows it and it passes M11 (whole line, up while spoken, about 32 output px); until a take is checked, each cast shot keeps a burned cue with `caption_breaks: true` and no `speaker` (M6, M12).

- hook (cast): "Ross and Samira, both in\nwith HR." (24, 8), 0.1 to 3.27 s of the shot
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13); three lines, as voiced and as every CA trailer
- v20: "Insider risk: harm from\npeople who already\nhave access." (23, 18, 12); three lines as voiced (the two-line break would make a 31-character line). The topic title sits above the caption's 26% footprint (M18)
- v21: "Mostly accidents.\nSometimes on purpose." (17, 21)
- v32: "Your last day.\nClear your desk." (14, 16)
- v33: "The client notes walk\nout with him." (21, 13)
- v34: "Send one offer\nto eight staff." (14, 15)
- v35: "A reply is what\nyou're waiting for." (15, 19)
- v3: "Someone offers you\nmoney for access." (18, 17)
- v26: "Now you report\nthat offer." (14, 11)
- v36: "A client list left on a\ncopier is for anyone\nwho walks past." (23, 20, 14); three lines (no two-line break fits 28). The copier crop keeps the tray and bin above the three-line footprint (see Framing)
- cooler (cast): "She'd know, wouldn't she?\nWhat do you reckon?" (25, 19), 0.3 to 2.9 s of the shot; the conversation view prints the line in its own text bar, so this cue drops if the bar passes M11 in an aspect
- v28: "Facts to the right person,\nnot a verdict on anyone." (26, 24)
- `only`: `onCard: "hide"`. Card prints "The only security awareness" / "training where you play" / "the attacker first." (27, 23, 19)
- `cta`: `onCard: "hide"`. Plate prints "Learn on Hacktivity.co.uk" (25)

`.srt`: one cue for each of the eleven narrator lines (v1, v20, v21, v32, v33, v34, v35, v3, v26, v36, v28), the two batch clips, and the two cast cues.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Insider risk / Quayholt Insurance, stripe `#6b4c9a` |
| topic | lower-third title over `t21_office_wide`, not a full-screen card | "Insider risk" (12), on from 0.0 s to 5.17 s (v21 starts 5.166 s into the shot); the definition is the burned v20/v21 caption |
| close, stage 1 | `ca-close`, `ca.only` and `ca.alsoInside` | "Insider risk" (12) / "The only security awareness" (27) / "training where you play" (23) / "the attacker first." (19) / "Also inside:" (12) / three chips |
| close, stage 2 | `ca-close`, `ca.tagline` and `ca.cta` | "Insider risk" (12) / "Play the attack" (15) / "Learn to stop it" (16) / "Learn on Hacktivity.co.uk" (25) |

No chapter cards in the middle of the cut: the seat changes are carried by the seat tabs and chips (owner question 1).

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
| `stages` | {"split": 6.741} (beat 160, 67.408 s; later than `timing.tag`) |

Stage 1 (the `only` lines, "Also inside:", chips) is on from 1.0 s (61.667 s, where `only` starts) to 6.741 s; stage 2 comes on at 67.408 s, 0.2 s before `cta`, and holds 4.6 s. Lint a probe edit with these fields and both cues hidden, then one still per aspect at each stage (M13).

**"Also inside:" chips (S5).** Text only, never spoken, never burned into a take. None repeats the featured lesson or a featured beat.
- "Lent logins": Reuben's login request (erb:458) and Niamh's ask (`scenarios/_office_kit/ink/niamh_doherty_ambient.ink:67`).
- "Sign-in prompt floods": the migration email and its prompt (erb:510, 585) and the montage's "flood of sign-in prompts that night" (erb:1243).
- "A colleague's hard week": Samira's real week, her father in hospital (erb:1018). The cut shows the rumour, not this.

**Corner chips and seat tabs** (none is an in-game term): hook `CRAIG, AT THE COOLER` (20); topic `QUAYHOLT INSURANCE` (18); desk_seat timed chips (`seat.chips`) `YOU'RE THE LEAVER` (17) from 0.0 to 2.3 s, then `HIS BOX, OR THE HANDOVER?` (25) from 2.3 s to the cut, no seat tab; desk_led `A WEEK LATER` (12); their_seat tab `ATTACKER`, chip `NOW TAKE THEIR SEAT` (19); offer tab `DEFENDER`, chip `NOW IT LANDS ON YOU` (19); report tab `DEFENDER`, chip `NOW REPORT IT` (13); copier `CLIENT LIST ON THE COPIER` (25); cooler `NOW HE ASKS YOU` (15). The hook and cooler chips name Craig and the cooler, so a muted viewer links the two ends. No text in the cut says "calls".

The game's own panel text stays as filmed and reads as plain English: "Ross's box", "the handover folder", "A week later", "Your offer", "Send to all eight", "Raise a concern", "Confidential bin by the copier".

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins. Centres are whole source pixels on the 1920x1080 take. Every must-read text prints at about 32 output px or more (M18): game text is about 16 px in the source, so text-carrying shots run at zoom 2 (16:9, 1:1) and 1.125 from a narrow take of about 520 px (9:16). Windows at zoom 2 are 960 x 540 source px (16:9) and 540 x 540 (1:1); at 1.125, 540 x 960 (M14).

| Shot | 16:9 | 9:16 | 1:1 | Notes |
|---|---|---|---|---|
| hook | `t20`: zoom 2 on Craig, Sofia and the cooler | `t20b` narrow at 1.125 | `t20b` zoom 2 | Craig's bubble must sit inside every window. Centres set from the take; record them in the edit |
| topic | `t21`: zoom 1, whole frame | `t21` at 0.5625 (1080 px of width) | `t21` zoom 1, cy 0.5 | A wide of people at desks; no text needs reading. Title and caption over the lower third |
| desk_seat | `t22`: zoom 2 on Ross, the box and the handover folder | `t22b` at 1.125 | `t22b` zoom 2 | The stick, "Ross's box" and the handover folder (labels or hover names) in frame and readable |
| desk_led | `t23`: zoom 2 on the single card | `t23b` at 1.125 (bezel about 520 px) | `t23b` zoom 2 | One card, first two sentences; other cards, "Continue" and the third sentence cropped or hidden |
| their_seat | `t26`: zoom 2 on the panel body | `t26b` at 1.125 (bezel about 520 px) | `t26b` zoom 2 | Send stage: offer and button. Board stage: rows Number 1 to 6 at least (replies at 3 and 5). The counter and pips are cropped; if they fall inside the window they are masked with the panel's own background colour from the take |
| offer | `t03` 10.226-14.018: zoom 2, cx 0.5, cy 0.5 | `t03b` 10.184-13.976 at 1.125 (box x 728-1192 inside the 690-1230 window) | `t03b` zoom 2, cx 0.5, cy 0.583333 (source y 630) | REUSE, r3's tested crops. No step strip on the choice card |
| report | `t04` 3.50-6.87: zoom 2, cx 0.5, cy 0.5 | `t04b` at 0.5625 (the 560 px bezel does not fit a 1.125 window) | `t04b` zoom 2 | REUSE, r3's tested crops; launch paragraph hidden (erb:928) |
| copier | `t25`: zoom 2 on the copier, tray and bin | `t25b` at 1.125 | `t25b` zoom 2 | The tray, the sheet in hand and the bin sit above the three-line caption footprint (lowest 26%); the centre is set so they do |
| cooler | `t24`: zoom 2, cx 0.5, cy 0.75 (810) | `t24b`: zoom 1.125, cx 0.5, cy 0.555556 (600) | `t24b`: zoom 2, cx 0.5, cy 0.75 | The conversation view, as ca13 r8's tested reply shot: the text column and replies at 520 px wide (x 700-1220), name label, question and all three replies in frame, Craig's face above the window. M2 asks for 1 / 1.125 / 1 on NPC chats; this shot argues for 2 because the S6 replies must be read (at zoom 1 they print at about 16 px) |

## Takes

Every new take is recorded hidden, HUD hidden, with `BE_SPRITE` set (the owner's sprite restored afterwards), on the current build with the custom Ross, Craig and Samira sprites (commit 89a95ece6), and frame-checked for "Break Escape" in any game UI (W2). Close each browser session before the next take. Entry routes are proved live before recording; no backdated timers.

| Take | Shot | Window (trimmed s) | State |
|---|---|---|---|
| `t03_choices_reveal` / `t03b` | offer | 10.226-14.018 / 10.184-13.976 | REUSE. Marks agree with the picture (`frame:c3-unpicked` 10.226, `c3_pick` 11.035, `frame:c3-picked` 12.535); both options show before the pick |
| `t04_concern_form` / `t04b` | report | 3.50-6.87 picture time | REUSE. All on the launch panel (on screen about 1.0 to 7.3 s); marks in `t04_concern_form.trimmed.markers.json` run 1.0 to 1.2 s later than the picture, so the window is set in picture time |
| `t20_cooler_exchange` / `t20b` | hook | Craig's first line start minus 0.1 s, 3.370 s | NEW. Entry: the corner world beat after `play` (`episode_world_beat` `corner`, erb:1468-1482, 1290-1298), `ca16_w2_live` true (erb:2800). Stand in the open plan with the cooler in view until the exchange starts (exchange erb:2795-2801). Bubble left visible; log its box, text height and on-time. Marks: `exchange_start`, `line1_audio`, `line1_end`, `frame:hook`, `end` |
| `t21_office_wide` / (none) | topic | any steady 8.847 s | NEW. The open plan with staff at desks and one crossing; no camera move. No kiosk, panel or spoiler bubble in frame. Marks: `frame:wide`, `end` |
| `t22_ross_desk` / `t22b` | desk_seat | 4.634 s, drop about 3.2 s in | NEW. Entry: the Ross's-desk world beat after `mistake` (erb:1449-1466, 1281-1289), playing as Ross (`set_costume`, erb:1462-1465). Pick up "USB stick (account notes)", hold 1.5 s with the box and the handover folder in frame, drop it in "Ross's box" (sets `ca16_ross_usb_to` = `box`, read at erb:1119). Marks: `item_in_hand`, `box_label`, `drop`, `frame:hold`, `frame:dropped`, `end`. Never on screen: task tracker, "I'm done out there" |
| `t23_ross_week_later` / `t23b` | desk_led | 5.056 s | NEW. Same run as `t22`, continued to the "A week later" montage (flipMontageWorld, erb:1110-1121; built in `episode-model.js:1010-1020`). Show the `room_stick` card alone (other montage cards `display:none`, as `t03`) and trim to its first two sentences. Marks: `reveal`, `solo:room_stick`, `trim-log`, `frame:solo`, `end` |
| `t26_reply_board` / `t26b` | their_seat | 9.269 s, Send about 4.1 s in | NEW. Entry: the `play` stage, "Take the seat" (erb:956-959). Hold "Your offer" and "Send to all eight" about 3.9 s, press Send, hold the board until both replies show and 1 s more. Marks: `send_stage`, `send`, `board`, `reply3`, `reply5`, `end`. Never on screen: the counter, pips, the reveal, "What you got" |
| `t25_copier_bin` / `t25b` | copier | 8.005 s, drop about 6.5 s in | NEW. Entry: the corner beat, the client list on the tray (erb:3325). Walk to the copier, lift the list, carry it to the bin, drop it (`item_dropped:ca16_client_list` into `ca16_copier_bin` sets `ca16_list_to` = `waste`, erb:2201-2206). The drop must land before 80 s into the beat, when the warnings start (erb:257); Sofia takes the list at 90 s (erb:299-307). CA_RESUME lists "bin drop at the final position" as open, so prove the drop live first. A first warning toast may show; the second (erb:265) and any counter stay out. Marks: `on_tray`, `lift`, `at_bin`, `drop`, `end` |
| `t24_craig_reply` / `t24b` | cooler | 8.005 s | NEW. Entry: the corner beat after the `t20` exchange has played (`heard_ca16_cooler_talk` and `ca16_cooler_done` true, `ca16_craig_choice` empty); wait for Craig's re-ask, 15 s after entering the open plan (erb:2838-2851), and open the conversation from his ask cue. CA_RESUME logs one failed re-ask after a reload with backdated timers, so run it straight through. Shot: Craig's line from 0.3 s; replies held; pointer to "No idea. Anyway, how's your week?" at about 3.6 s, rest 0.9 s; glide to the safe reply by 4.9 s; click at 7.1 s; cut 0.9 s later. Log which cached clip plays and the gap from click to Craig's next line; it must be over 0.9 s, or move the click earlier, keeping v28's 0.8 s tail. Marks: `ask_audio`, `replies_on`, `hover_tempting`, `hover_safe`, `click`, `next_line`, `end` |

Never on screen in any take: scores, tallies, the debrief, the replay card, verdict buttons.

## Notes for the edit

- The hook and the cooler are separate takes of the same place; use the same framing family so the bookend reads as one spot.
- `topic` is clean footage under the title and the v20/v21 captions.
- `desk_seat`, `copier` and `cooler` show the learner acting; the drop or the pick reads as an action with no tick, cross or score.
- `desk_led` shows one card and its first two sentences only.
- `their_seat` runs one continuous window across Send; v34 sits on the send stage, v35 on the board as the replies arrive.
- Re-run every gate on the trimmed clips after voicing; a clip over its max takes its reserve, never a trim.
- `.srt`: one cue for every voiced line and the two cast cues.

## Owner questions

1. **Chapter cards.** This cut has no red or blue card in the middle: the switch to the attacker's seat is carried by the `ATTACKER` tab and the chip `NOW TAKE THEIR SEAT`, and the switch back by `DEFENDER` and `NOW IT LANDS ON YOU`. A red "Take their seat" card costs about 3 s and fits under 75 s only if the copier takes its shorter reserve line. Default: no middle cards. Add one?
2. **Close tagline.** Default the batch tagline "Play the attack · Learn to stop it" (printed, not spoken), or Alt A "Watch every choice play out." (printed)?
3. **"Also inside" chips.** "Lent logins", "Sign-in prompt floods", "A colleague's hard week". Keep?
4. **The reply-board's reveal.** The board ends on "Number 7 never answered you. At 19:50 they sent a screenshot to security." (erb:843-846), which would set up the report half. It needs about 3.5 s more and does not fit under 75 s with the copier at its full line. Default: leave it for the episode. Want it instead of the copier's full line?

## Episode text changes requested

| Where | Now | Request |
|---|---|---|
| erb:979 (debrief, "What insider risk means") | "mostly through an accident or a careless favour and rarely on purpose" | Match the brief (erb:5), Anjali (`anjali_rao.ink:73`) and the defend twin (`ca16_insider_risk_defend/scenario.json.erb:5`), which all say "sometimes on purpose". The trailer's v21 follows the brief |

"Exercise" watch: neither ca16 scenario file contains the word; the only hit is a code comment (`anjali_rao.ink:5`) that is never shown. The brief panel stays out of frame anyway.

## Rubric (against `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`)

The trailer as a sell of the episode, scored as written (before takes). A1 and A2 are 0-3 items; F6 (replay intent) is not a trailer measure.

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 3 | The first line is the rumour about two leavers (`craig_pickering.ink:51`), then the definition inside 10 s. |
| F2 challenge | 2 | The cooler shows a reply a reasonable person picks (erb:1033); the rest is shown, not tested, which suits a trailer. |
| F3 agency | 3 | Two picks with their results: the stick into the box, then its "A week later" card (erb:1120); the cooler pick, with v28 over it. Plus the copier drop. |
| F4 living world | 3 | Hook, office, Ross's desk, copier and the cooler conversation: 32.9 s of the cut, custom sprites wired (89a95ece6). |
| F5 pace | 3 | 72.0 s, shots of 3.4 to 9.3 s, no voiceless stretch over 0.4 s outside the close. |
| O1 attacker shown | 3 | The reply-board: one offer sent to eight staff, the attacker's goal (a reply) in their own words (erb:850). |
| O2 reasoning | 2 | v35 says what the attacker wants; why a reply helps (the number "stays on your list", erb:829) is not said. |
| O3 transfer | 3 | One lesson, over the cooler pick with the cue in frame; the report and the copier show the same habit. |
| O4 tone | 3 | No villains: Ross is careless, not an attacker; Samira is never accused; no fear language. |
| A1 accuracy | 3 | Every shot is specified from the scenario: items, labels, card text, replies, lines (cited above). |
| A2 safe takeaway | 3 | The offer stays at pattern level (erb:709, 768); proportionate advice, no "trust no one". |
| P1 practice / outcome | 3 | The copier is the habit applied unprompted (erb:2201-2206); the desk card shows a bad path's outcome. |
| **Total** | **34 / 36** | Lower items: F2 and O2. |

## Truth notes (T11)

No "never" or "always" in the VO. Each line rests on the citations in VO sources. Specific checks:
- v21 "Sometimes on purpose" follows the brief (erb:5), not the debrief's "rarely" (erb:979); the mismatch is in the episode text table.
- v33 "walk out with him": the card says the stick went home in Ross's box (erb:1120).
- v34 "eight staff": eight rows and "Send to all eight" (erb:766-807).
- v35: the attacker's goal, erb:850.
- v36: the episode's own sentence, erb:1053, said over the safe action (the bin), so it states the risk, not an outcome the learner caused.
- v28 over the safe cooler reply: erb:629, 979, 1023.
- Cast lines: `craig_pickering.ink:51` and `:26`, both cached (files above).
- `only`: the episode has a real attacker seat (erb:956-959).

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
