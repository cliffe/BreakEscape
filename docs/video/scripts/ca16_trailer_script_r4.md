# ca16 trailer script, round 4 (Insider risk, Quayholt) - DRAFT for review

Status: script round 4, 4 Dec 2026, on branch `video/ca16-ca20-trailers` (worktree `b-ca16-ca20-trailers`, off main 75f59e165). Not voiced, not recorded, not rendered. This replaces `ca16_trailer_script_r2.md` for the current game. r2 described the kiosk-only game and is kept only as the record. New narrator lines are marked "to voice"; voicing happens after the review rounds. The two batch clips (`only`, `cta`) and v1, v3 are already voiced and reused.

## Why a new script (owner notes)

- The owner reviewed render r3 on 30 Nov and said **Revise**, on two points:
  1. The close tagline "See where your choices lead" was misheard as "she where". Replace it with a line that cannot be misheard (two alternatives offered under Close, below).
  2. "Is the trailer making good use of the mechanics? Are there scenes in the game space, or only the kiosk?"
- The game was then redesigned and rebuilt (design `tmp/handover/ca0/design/ca16_DESIGN_R1.md`, picks `tmp/handover/ca0/design/DESIGN_R1_PICKS.md`). ca16 round 2 (phase 1 and phase 2) landed on main on 3 Dec (`CA_RESUME.md:2702-2703`). It added an open-plan second room (`erb:2650`) and these in-world beats:
  - **the insider seat played in the world**: you are Ross the leaver for a minute, clearing his desk, and you place his client-list printout, USB stick and notes into "box to take home", the handover folder or IT and security returns (`erb:945`, `erb:1586-1740`, receptacles `erb:3209-3287`);
  - **Craig at the water cooler** re-asks the rumour about Samira, the beat a playtester called the best moment (`CA_RESUME.md:2640`, `2642`; cooler `erb:692`, `917`, `1022-1024`);
  - **a copier printout** of the client list, with warning toasts and a confidential bin, as a put-it-into-practice beat (`erb:74-75`, `250-265`, `3304-3331`, `1053`);
  - **choice-aware feedback** and a **replay hook** on Finish (`erb:943`).

This script answers the owner's note head-on: five of the trailer's thirteen beats now play in the game world (the define backdrop, Ross's desk, the cooler, the copier and Niamh), and the insider seat (O1, the USP) is now the learner doing it in the room, not a kiosk board.

## The thread, in one sentence

Insider risk is harm from people who already have access, mostly a careless favour and sometimes a deliberate offer, and the one habit that covers all of it is to take the facts to the right person.

## What this cut does

1. Says what insider risk is, over the office itself: "Insider risk: harm from people who already have access. Mostly accidents. Sometimes on purpose." (`erb:979`, `erb:640-641`, Anjali `ink:57`).
2. Puts the learner in the insider's seat in the world: you are Ross on his last afternoon, clearing his desk, and the client list could go home in your bag or into the handover folder (`erb:945`, `erb:1586-1740`). Told in the attacker's own second person (S2).
3. Shows where the careless favour led, in the "A week later" montage: the client list outside the firm (`erb:1248`, `1206`).
4. Takes the rumour to the cooler: Craig says Samira is leaving with Ross and taking the list; you choose where it goes (`erb:692`, `917`, `1022`).
5. States the one lesson once: facts to the right person, not a verdict on anyone (`erb:979`, `629`).
6. Shows the deliberate kind, the outside offer (`erb:709`), and the learner reporting it (`erb:729`, concern form `erb:629`).
7. Puts the habit into practice in the world (P1): you lift the client list off the copier and drop it in the confidential bin before anyone walks past (`erb:3331`, `250-265`, `3304`).
8. Bookends on Niamh: she is locked out in the first shot and, in the last, asks to borrow your login (`takes_ca16.md:24`, `67`; `niamh_doherty_ambient.ink`).

Rules followed: one thread (T3); one lesson said once, v28 (T2); the hook is the topic (the office and insider risk, not a bark chosen for cached audio, T6); the defend/report half opens on the offer, the trick shown last in the first half (T4); the last cast line is a real question and the trailer answers its loop (T7); narrator throughout (S1); the attacker seat is real and shown in the attacker's words (S2, S3); no trade framing and no in-game furniture in the trailer's own text (T8); CA spoilers allowed, no scores, tallies, grades or debrief pages on screen (S7); every caption, chip and card line at most 28 characters; no narrator over a cast line or over verdict buttons (M9); integer scales, whole-pixel centres, no push-ins on gameplay (M1); UK English; no "Break Escape" on screen (W2); CTA "Learn on Hacktivity.co.uk" on the plate and as the last spoken words (W3); exactly one "The only..." line in the fixed wording (S4).

What stays off screen (S7, T8): the "0 of 6 sorted" tally and team badge (`erb:364-365`), verdict buttons, any verdict or feedback line, the scored inbox opened, the debrief panels and the replay card, the concern form's conclusion chips and the two colleague fact chips (`erb:557-573`), the launch paragraph that names Samira (`erb:928`), and the word "exercise" if it is still in any seeded copy on the recording tree.

## Music

Unchanged from `tools/video/edits/ca16_trailer_r1.json`. PeaceFolk "Quiet Reflection", track start 52.667 s, gain -5 dB, fade out 2.5 s, duck -10 dB. Beat grid 142.4 bpm, period 60/142.4 = 0.4213 s, offset 0. Only `music.length` and the top-level `length` change, to 72.042. Every cut below lands on a whole beat (beat index = round(t / 0.4213)); r2 used a 0.1 s grid and did not snap, this round snaps (M10). The grid is fine (0.4213 s a beat), so snapping moves no cut by more than about 0.2 s. The grid has not been fitted against the audio onsets for this track; do that when the edit list is built and record which cuts land on a hit.

## Beat table

171 beats, 72.042 s. Beat n is at n x 0.4213 s.

| # | Beats | Time (s) | Dur (s) | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0-8 | 0.000-3.370 | 3.370 | hook | NEW `t20_niamh_ask` (world). Open plan; Niamh at her locked PC, gets up and walks towards the player. No panel, bubble hidden in the take. Burned two-line caption, `caption_breaks`, no speaker | none | Niamh: "Hang on, my screen's thrown me out." |
| 2 | 8-23 | 3.370-9.690 | 6.320 | open | `ca-open`: Insider risk / Quayholt Insurance | **v1** | none |
| 3 | 23-43 | 9.690-18.116 | 8.426 | topic | NEW `t21_office_wide` (world): the open-plan office at work; Ross boxing up at his desk, a colleague crossing. The definition rides over it as an overlay (see Cards). No full-screen card | **v20**, then **v21** (from 14.9) | none |
| 4 | 43-57 | 18.116-24.014 | 5.898 | desk_seat | NEW `t22_ross_desk` (world): you are Ross at his desk, the client-list printout in hand, standing between "box to take home" and the handover folder. The item is placed into one of them. No marks, no score | **v22** | none |
| 5 | 57-70 | 24.014-29.491 | 5.477 | desk_led | NEW `t23_ross_led` (kiosk card): the "A week later" page, the leaver card alone, first sentence word for word: "The client list sat in a personal inbox outside the firm." Chip `A WEEK LATER` | **v23** | none |
| 6 | 70-84 | 29.491-35.389 | 5.898 | cooler | NEW `t24_craig_cooler` (world): Craig beside the water cooler, turned to the player; the choice card "Craig reckons Samira's involved" with its two replies. The reply "Suggest he takes it to security or his manager" is on screen. No marks | **v24** | none |
| 7 | 84-99 | 35.389-41.709 | 6.320 | lesson | Chapter card, defend colour: "Facts, not a verdict", then "To the right person" | **v28** | none |
| 8 | 99-108 | 41.709-45.500 | 3.792 | offer | REUSE `t03_choices_reveal` 10.8-14.2 (re-verify, see Takes): the offer card "We pay people at firms like yours for remote access. 25%. Anonymous. Interested?" with both options; the pick lands 0.24 s in. Chip `AN OFFER FROM OUTSIDE` | **v3** (voiced) | none |
| 9 | 108-117 | 45.500-49.292 | 3.792 | report | REUSE `t04_concern_form` 4.05-7.25 (re-verify): the "Raise a concern" launch panel, paragraph hidden. Seats flip. Chip `NOW REPORT IT` | **v26** | none |
| 10 | 117-128 | 49.292-53.926 | 4.634 | copier | NEW `t25_copier_bin` (world): the client-list printout on the copier tray; the learner lifts it and drops it in the confidential bin beside the copier. Chip `ON THE COPIER` | **v27** | none |
| 11 | 128-143 | 53.926-60.246 | 6.320 | niamh_end | `t20_niamh_ask` running on (world): Niamh beside the player, the amber "!" cue over her, no bubble. Two timed captions. Cut before any reply | none | Niamh: "It won't take my password at all. Could I borrow your login for an hour?" |
| 12 | 143-160 | 60.246-67.408 | 7.162 | close, stage 1 | `ca-close`: logo, Insider risk, the "The only..." line in three lines, "Also inside:" and three chips | **`only`** (batch clip, 4.752 s, from 61.246) | none |
| 13 | 160-171 | 67.408-72.042 | 4.634 | close, stage 2 | The same `ca-close` shot: the close tagline and the plate "Learn on Hacktivity.co.uk" | **`cta`** (batch clip, 3.048 s, from 67.608) | none |

Total 171 beats, 72.042 s. Hook 3.4 s (limit 5.0). First half 32.0 s (open to cooler), report-and-world half 18.5 s (lesson to copier), bookend and close 18.7 s. World and room footage: hook, topic, desk_seat, cooler, copier and niamh_end, six of thirteen beats, 32.4 s, 45% of the cut; kiosk footage is three beats (desk_led, offer, report), 11.2 s. Cards (open, lesson, close) take 17.3 s. 72.042 s sits 2.96 s under the 75 s ceiling.

How each beat serves the thread: hook, a colleague already locked out of her own access; topic, the office and the definition; desk_seat, the careless favour from the inside; desk_led, where it led; cooler, the same habit tested on a rumour; lesson, the one principle; offer, the deliberate kind; report, doing it; copier, doing it again in the world; niamh_end, the first case walking up to your desk.

T4, side by side: the trick shown last in the first half is the outside offer (`erb:709`, offer card `erb:443`). The report half opens on reporting that same offer (report beat, v26; concern form `erb:629`). They match.

S2, the attacker seat in the attacker's words: v22 "It's your last day here. Clear your desk." (imperative, you are the leaver) and v23 "Take it home, and it leaves the firm." (the attacker's own action, second person). Two first-half lines from the insider's side. S3: the seat is real, the learner places Ross's data themselves (`erb:1586-1740`); the offer is a real request the learner answers (`erb:709`). So the "The only... play the attacker first" line is true for this episode.

S6, a choice a viewer could get wrong: the cooler (beat 6). The item is Craig's rumour that Samira, a colleague having a hard week, is leaving with Ross and taking the client list (`erb:692`). A reasonable person joins in: the unsafe reply is "Say you'd wondered about her leaving too" (`erb:696`), and a leaver and a missing client list make the theory sound plausible. The trailer holds the safe reply ("Suggest he takes it to security or his manager", `erb:700`) on screen as the picked row; the other reply stays visible as the unpicked row, so the pick reads as a choice. No verdict, tick or score is in frame.

S1: no shot longer than 4 s is without a narrator or cast line (the longest silent stretch is a card held under VO).

## VO table

Voice: Sulafat, ca15 style. Estimate: rate read = words x 0.57 s; slow (stops) read = words x 0.495 s + 0.3 s a stop; the longer read governs the estimate, and the measured clip governs after voicing (M3). Each line starts 0.2 s after its cut (except `only`, which starts when its words appear on the card). Window = next cut (or next line) minus line start. Tail = next cut minus line end; M3 needs 0.3 s or more, M17 asks 0.8 s or more. Max clip = window minus 0.3 s. "Hacktivity.co.uk" counts as one word.

| id | Text | Words | Stops | Rate (s) | Slow (s) | Measured (s) | Shot, start (s) | End (s) | Next cut/line (s) | Window (s) | Tail (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.76 | 5.112 | open, 3.570 | 8.682 | 9.690 | 6.120 | 1.008 | 5.820 | voiced (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`, 5.112 s) |
| v20 | Insider risk: harm from people who already have access. | 9 | 1 | 5.13 | 4.76 | - | topic, 9.890 | 14.650 | v21 at 14.900 | 5.010 | 0.250 to v21 | 4.710 | **to voice**; reserve below |
| v21 | Mostly accidents. Sometimes on purpose. | 5 | 1 | 2.85 | 2.78 | - | topic, 14.900 | 17.680 | 18.116 | 3.216 | 0.436 | 2.916 | **to voice**; reserve below |
| v22 | It's your last day here. Clear your desk. | 8 | 1 | 4.56 | 4.26 | - | desk_seat, 18.316 | 22.576 | 24.014 | 5.698 | 1.438 | 5.398 | **to voice** |
| v23 | Take it home, and it leaves the firm. | 8 | 1 | 4.56 | 4.26 | - | desk_led, 24.214 | 28.474 | 29.491 | 5.277 | 1.017 | 4.977 | **to voice**; reserve below |
| v24 | At the cooler, a rumour about a colleague's week. | 9 | 1 | 5.13 | 4.76 | - | cooler, 29.691 | 34.451 | 35.389 | 5.698 | 0.938 | 5.398 | **to voice**; reserve below |
| v28 | Facts to the right person, not a verdict on anyone. | 10 | 1 | 5.70 | 5.25 | - | lesson, 35.589 | 40.839 | 41.709 | 6.120 | 0.870 | 5.820 | **to voice** |
| v3 | Someone offers you money for access. | 6 | 0 | 3.42 | 2.97 | 2.568 | offer, 41.909 | 44.477 | 45.500 | 3.591 | 1.023 | 3.291 | voiced (`.../ca16/vo/Sulafat_v2/trim/v3.mp3`, 2.568 s) |
| v26 | Now you report that offer. | 5 | 0 | 2.85 | 2.48 | - | report, 45.700 | 48.180 | 49.292 | 3.592 | 1.112 | 3.292 | **to voice** |
| v27 | Then you catch the next one yourself. | 7 | 0 | 3.99 | 3.47 | - | copier, 49.492 | 52.962 | 53.926 | 4.434 | 0.964 | 4.134 | **to voice** |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 4.752 | close 1, 61.246 | 65.998 | 67.408 | 6.162 | 1.410 | 5.862 | voiced (batch), `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s); `onCard: "hide"` |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.49 | 3.048 | close 2, 67.608 | 70.656 | 72.042 | 4.434 | 1.386 | 4.134 | voiced (batch), `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/cta.mp3` (3.048 s); `onCard: "hide"` |

Shortest tail: v20 at 0.250 s to v21 inside the `topic` shot. That is under the 0.3 s floor on the estimate, so it is the first line to watch after voicing: if v20 comes in at or over its 4.710 s max, swap its reserve. Everything else sits at 0.8 s or more.

**Re-time after voicing (M17).** Forecast gates here are estimates. Once the ten to-voice clips are measured, re-cut each voiced shot to the fewest whole beats that hold a 0.2 s lead, the clip and a tail of at least 0.8 s, keeping the floors where the picture has text (`desk_led` holds its montage sentence, the cards keep their reading time, `desk_seat`, `cooler` and `copier` keep the take action in frame). Freed beats go first to `cooler` (the pick the reviews will call tight) and then the cut shortens, staying inside M10. The edit must list each voiced shot's lead, clip and tail from the measured lengths.

**Reserve lines (M4).** A clip over its max is swapped for its reserve, never trimmed, sped up or given time from a neighbour.

| id | Reserve wording | Words | Slow (s) | Max clip (s) | Caption |
|---|---|---|---|---|---|
| v20 | Insider risk: harm from people with access. | 7 | 3.47 | 4.710 | "Insider risk: harm from\npeople with access." (23, 19) |
| v21 | Mostly by accident. Sometimes not. | 5 | 2.78 | 2.916 | "Mostly by accident.\nSometimes not." (19, 14) |
| v23 | Take it home, it leaves the firm. | 7 | 3.77 | 4.977 | "Take it home,\nit leaves the firm." (13, 18) |
| v24 | At the cooler, a rumour about a colleague. | 8 | 4.26 | 5.398 | "At the cooler, a rumour\nabout a colleague." (23, 18) |

`only` and `cta` are fixed wording (M16); their one-beat fallback is: if either batch clip comes in over its max, use the spares `only_b.mp3` (4.896 s) / `cta_c.mp3` (2.880 s) in `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`; both fit the windows above. `cta_b.mp3` is rejected (it says "Hackademia"). The brand word in both clips still awaits the owner's listen.

No narrator line sits over a cast line (M9). Niamh's hook line runs about 0.1 to 3.2 s of the hook shot (`takes_ca16.md:24`), ending 0.17 s before the cut and 0.37 s before v1. Her ask runs from about 1.6 s into `niamh_end` and ends about 0.3 s before the cut and 0.5 s before `only` begins; verify on the recorded take, since the shot is 0.3 s longer than the measured ask plus its 1.6 s lead-in (6.320 s shot, ask 4.36 s, in at 1.6 s ends at 5.96 s, 0.36 s of tail).

Sources in the episode (`scenarios/ca16_insider_risk/scenario.json.erb` unless stated):
- v20, v21: the debrief definition "Insider risk is harm from people who already have access, mostly through an accident or a careless favour and rarely on purpose" (`:979`); the brief and Anjali's first line say the same (`:640-641`, `ink/anjali_rao.ink:57`). "Mostly accidents. Sometimes on purpose." contracts "mostly ... an accident or a careless favour ... rarely on purpose"; the chips below count the cases.
- v22: the Ross-desk world beat, "Friday afternoon. You're Ross for a minute: twelve years here, and HR at four. Clear your desk." (`:945`); the items and receptacles at `:1586-1740` and `:3195-3287`.
- v23: the leaver-favour outcome, "The client list sat in a personal inbox outside the firm" (`:1248`); "a personal inbox takes the firm's data outside its protection" (`:571`); the desk outcome where notes go home (`:1206`). "Take it home" is the learner's own action in the desk beat.
- v24: Craig's cooler situation, "At lunch, Craig floats that Samira is leaving with Ross and taking the client list" (`:692`), card label "Craig reckons Samira's involved" (`:917`).
- v28: the episode's own phrase, "take the facts to the right person and leave suspicion of colleagues out of it" (`:979`) and "facts, not a verdict on anyone" (`:629`, `:649`).
- v3: the offer card, "We pay people at firms like yours for remote access. 25% of what we make. Totally anonymous. Interested?" (`:709`, body `:443`).
- v26: reporting the offer, the concern form's required fact and the safe pick "Screenshot it and send it to security" (`:729`); "report what gets offered to you" (`:146`).
- v27: the copier printout, "A spare printout of the client list, left on the copier tray" (`:3331`), the "Deal with the printout on the copier" task (`:74-75`) and the confidential bin (`:3304-3318`). "Catch the next one" is the learner doing the data-handling habit unprompted in the room.
- Hook and niamh_end: Niamh's barks, cached and proved at `takes_ca16.md:24` and `:67` ("Hang on, my screen's thrown me out." and "It won't take my password at all. Could I borrow your login for an hour?").
- `only`: a claim about the course; this episode has a real insider seat (`:1586-1740`) and a real offer to answer (`:709`), so it holds (S3).

## Burned captions

Every narrator line has a burned caption in all three aspects, one step smaller than the current CA size (M5), at most 28 characters a line; counts in brackets. `only` and `cta` are printed by the close card and carry `onCard: "hide"` (M12, M13); the `.srt` keeps both. Cast lines use the game's own subtitle where the take shows it, and a burned caption until the take is proved (M11, M12); both cast shots are `t20_niamh_ask`, which hides the bubble in the plan, so both keep burned cues until a take leaves Niamh's bubble visible and logged.

- hook: `"caption_breaks": true`, no `speaker`. "Hang on, my screen's\nthrown me out." (20, 14), 0.1 to 3.2 s of the shot
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13)
- v20: "Insider risk: harm from\npeople who already\nhave access." (23, 18, 12)
- v21: "Mostly accidents.\nSometimes on purpose." (17, 21)
- v22: "It's your last day here.\nClear your desk." (24, 16)
- v23: "Take it home, and it\nleaves the firm." (20, 16)
- v24: "At the cooler, a rumour\nabout a colleague's week." (23, 25)
- v28: "Facts to the right person,\nnot a verdict on anyone." (26, 25)
- v3: "Someone offers you\nmoney for access." (18, 17)
- v26: "Now you report\nthat offer." (15, 11)
- v27: "Then you catch the\nnext one yourself." (18, 18)
- niamh_end: `"caption_breaks": true`, no `speaker`, two timed entries: "It won't take my password\nat all." (25, 7) and "Could I borrow your login\nfor an hour?" (25, 12)
- `only`: `onCard: "hide"`. Card prints "The only security awareness" / "training where you play" / "the attacker first." (27, 23, 19)
- `cta`: `onCard: "hide"`. Plate prints "Learn on Hacktivity.co.uk" (25)

`.srt`: one cue for each of the ten narrator lines (v1, v20, v21, v22, v23, v24, v28, v3, v26, v27) and three cast cues (one hook, two niamh_end).

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Insider risk / Quayholt Insurance, stripe `#6b4c9a` |
| topic | overlay on `t21_office_wide`, not a full-screen card | Title "Insider risk" (12) as a lower third; the definition as the burned v20/v21 captions. The line plays over the office footage (T1), so there is no attack chapter card before it. An optional short red card "You're the leaver" (16) can go before `desk_seat` instead; see owner questions |
| lesson | `ca` chapter, `"chapter": "defend"`, `"reveal": {"at": [0.8]}` | Title "Facts, not a verdict" (20). Body 1, on at 36.4 s as the voice says it: "To the right person" (19) |
| close, stage 1 | `ca-close`, `ca.only` and `ca.alsoInside` | "Insider risk" (12) / "The only security awareness" (27) / "training where you play" (23) / "the attacker first." (19) / "Also inside:" (12) / three chips |
| close, stage 2 | `ca-close`, `ca.tagline` and `ca.cta` | "Insider risk" (12) / close tagline (see below) / "Learn on Hacktivity.co.uk" (25) |

**Close tagline, replacing "See where your choices lead".** The r3 line was misheard as "she where". The close VO is now the two batch clips (`only`, `cta`), so no episode-specific line is spoken at the close; only the card tagline changes. Default: use the standard batch tagline "Play the attack · Learn to stop it" (drawn one clause to a line, as ca13), which carries no risk of mishearing. If the owner wants an episode line in its place, two alternatives, both free of "see where":
- **Alt A (recommended):** "Watch every choice play out." (card "Watch every choice" / "play out", 18 / 8)
- **Alt B:** "See how your choices play out." (card "See how your choices" / "play out", 20 / 8)
Neither opens with "see where", so neither can collapse to "she where". If the owner wants Alt A or B spoken as well, it becomes a new to-voice line at the close and the close stages are re-timed; by default nothing new is voiced.

**Close card fields** (edit-layer only):

| Field | Value |
|---|---|
| `name` | "Insider risk" |
| `only` | ["The only security awareness", "training where you play", "the attacker first."] |
| `alsoInside` | ["Lent logins", "Sign-in prompt floods", "Rumours about colleagues"] (11, 21, 24) |
| `tagline` | "Play the attack · Learn to stop it" (default; or Alt A / Alt B above) |
| `cta` | "Learn on Hacktivity.co.uk" |
| `wordmark` | ["HACKTIVITY", "CYBER AWARE"] |
| `layout` | {"1:1": {"mark_y": 0.14}} (three stacked chips, as ca16 r2) |
| `timing` | {"slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0} (seconds from the close's start) |
| `stages` | {"split": 7.162} (beat 160, 67.408 s; later than `timing.tag`, as the lint requires) |

Times on the card: the halves meet at 0.4 s and are the mark by 0.8 s; the name is in at 0.8 s; stage 1 (the `only` lines, "Also inside:" and the chips) is on from 1.0 s (61.246 s, where `only` starts) to 7.162 s, 6.2 s on screen; stage 2 (tagline and plate) comes on at 67.408 s, 0.2 s before `cta`, and holds 4.6 s. Lint a probe edit with these fields and both cues hidden, then one still per aspect at stage 1 and stage 2 before the edit is final (M13).

**"Also inside:" chips (S5).** Text only, never spoken, never burned into a take.
- "Lent logins": Reuben's login request (`erb:458`) and Niamh's ask (`niamh_doherty_ambient.ink`); not the featured habit, which is reporting and data handling.
- "Sign-in prompt floods": the migration email and its sign-in prompt (`erb:510`, `585`) and the montage "a flood of sign-in prompts that night" (`erb:1243`).
- "Rumours about colleagues": Craig's cooler theory about Samira (`erb:692`). It names the cooler topic, not the stated lesson.
Each is at most 28 characters; in 9:16 the chips stack one to a line. No narrator line refers to the chips.

Corner chips (none is an in-game term): hook and niamh_end `QUAYHOLT INSURANCE` (18); topic `QUAYHOLT INSURANCE` (18); desk_seat `YOU'RE THE LEAVER` (17); desk_led `A WEEK LATER` (12); cooler `AT THE COOLER` (13); offer `AN OFFER FROM OUTSIDE` (21); report `NOW REPORT IT` (13); copier `ON THE COPIER` (13). Seat tab on the attacker-side shots (`desk_seat`) reads `YOU'RE THE LEAVER` or the default `ATTACKER`; `report` is under `DEFENDER`. No text in the cut says "calls" or "exercise".

The game's own panel text stays as filmed and reads as plain English: "A week later", "Raise a concern", "box to take home", "the handover folder", "Confidential bin by the copier".

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins. Centres are whole source pixels on the 1920x1080 take, written as the fraction the edit list takes. World and room shots render at zoom 1 in 16:9 and 1:1 (the lower-zoom rule M2 is for NPC chat portraits; these are top-down world views, so zoom 1 keeps the scene and the two-line caption clears the furniture, as ca16 r2's hook did). Kiosk card shots render at zoom 2. 9:16 and 1:1 render from narrow takes where one exists.

| Shot | 16:9 | 9:16 | 1:1 | Notes |
|---|---|---|---|---|
| hook, niamh_end | zoom 1, centre about (960, 540) | zoom 1.125, centre shifted left to keep Niamh and her PC in the 540 px column | zoom 1 | One crop for both shots so the bookend reads as one place. Centre to be set from the recorded take so the two-line caption clears the PC and the amber cue (ca16 r2 hook method). Niamh's bubble is hidden, so burned cues (M12) |
| topic | `t21`: zoom 1, centre on Ross's desk and the colleague crossing | `t21b` narrow at 1.125 | zoom 1 | The definition overlay sits in the lower third; keep it above the 26% caption footprint (M18) or set `voPos` top for this shot. The office must read as "people who already have access" |
| desk_seat | `t22`: zoom 1, or zoom 2 if the desk and the two receptacle labels fit a 960 x 540 window with their text at 32 px or more | `t22b` at 1.125 | zoom 1 or 2 to match 16:9 | Must show the printout and at least one receptacle label ("box to take home" or "the handover folder") readable (M18). If the label prints under 32 px at zoom 1, use zoom 2 and a tighter centre |
| desk_led | `t23`: zoom 2, centre on the single montage card | `t23b` at 1.125 (bezel about 520 px) | `t23b` at zoom 2 | One montage card, first sentence only. Crop out the other montage cards, "Continue", and any second sentence |
| cooler | `t24`: zoom 1, centre on Craig and the choice card | `t24b` at 1.125 | zoom 1 | Both reply rows in frame (S6), no marks. If the card text prints under 32 px at zoom 1, raise to zoom 2 on the card and lose Craig's full body |
| offer | `t03` 10.8-14.2: zoom 2, cx 0.5, cy 0.5 | `t03b` 10.8-14.2 at 0.5625 | `t03b` at zoom 1 | REUSE; the offer card with both options. Re-verify the crop against the rebuilt kiosk strip (now six steps) |
| report | `t04` 4.05-7.25: zoom 2, cx 0.5, cy 0.5 | `t04b` at 1.125 | `t04b` at zoom 2 | REUSE; the "Raise a concern" launch panel, paragraph hidden (`erb:928` names Samira). Re-verify against the rebuilt strip |
| copier | `t25`: zoom 1, centre on the copier, the printout and the bin | `t25b` at 1.125 | zoom 1 | The lift and drop must read. A warning toast may be in frame as flavour, but no "0 of" tally or score |

None of these is an NPC chat portrait view, so M2 does not bite. Pixel-art scale on every gameplay shot is a whole number (M1). The exact centres, source rectangles and masks are set when the takes are recorded; this script states the scale set per aspect and the content each window must hold.

## Takes

Every new take is recorded hidden (no window on the desktop), HUD hidden, with `BE_SPRITE` set (the demo account's owner sprite restored afterwards), and frame-checked for "Break Escape" in any game UI (W2). The takes_ca16.md file predates the rebuild, so all world takes are NEW and the two reused kiosk takes need re-verification against the current build.

### Existing, reused

| Take | Shot | Window (trimmed s) | State |
|---|---|---|---|
| `t03_choices_reveal` | offer | 10.8-14.2 | REUSE (re-verify). The offer card and its two options are unchanged in the rebuild (`erb:709`, `443`), but the kiosk step strip gained a "Their seat" / "play" stage, so the strip now shows six steps; crop below the strip or re-record if the strip is in frame. Pick lands 0.24 s in |
| `t04_concern_form` | report | 4.05-7.25 | REUSE (re-verify). The "Raise a concern" launch panel; hide the launch paragraph (it names Samira, `erb:928`). Same strip caveat as `t03` |

Cached VO reused: v1 (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`, 5.112 s), v3 (`.../v3.mp3`, 2.568 s), and the batch clips `only` / `cta`.

### New takes (world and room)

All five are recorded in the rebuilt game (ca16 round 2, main as at `CA_RESUME.md:2703`). The old `t07_niamh_ask` is renumbered `t20` here because the step-away structure changed (Ross's desk step-away now sits after `mistake`, Niamh's after `defend`); the entry flags below must be re-derived against the current build, since the `done`-stage list changed.

**`t20_niamh_ask` and `t20b` narrow (hook and niamh_end).** World view of the open plan. Entry: progress to the point where Niamh's step-away fires (after the scored defend set), or seed the step-away flags re-derived from the current `episode-model` (the r2 flags at `takes_ca16.md:7` are stale; confirm the new `done` list and the `kit_ca16_*` globals). Press whatever advances to "Look up", hold until Niamh's first bark, through her arrival, to the ask plus about 1 s. Niamh's bubble hidden (`setVisible` override). Marks: `look_up`, `bark1_audio`, `arrival`, `ask_start`, `ask_end`, `frame:hook` (Niamh at her PC), `frame:ask` (beside the player, amber cue), `end`. Hook window = bark1 start minus 0.1 s, 3.370 s. niamh_end window = ask start minus about 1.3 s, 6.320 s. Both lines are cached and return 200 (`takes_ca16.md:67`). Never on screen: any reply list, the scored inbox, the debrief, "0 of 6 sorted".

**`t21_office_wide` and `t21b` narrow (topic).** World view of the open plan at work. Entry: the office during or before the first world beat, with Ross on his desk-clearing routine and a colleague crossing (ambient). Hold a steady wide shot 8.5 s, slow or no camera move (no push-in). The definition overlay is added in the edit; the take is clean footage. Marks: `frame:wide`, `ross_at_desk`, `end`. Must show people at desks (the "people who already have access" picture). Never on screen: any kiosk, any panel, a speech bubble that carries a spoiler line, "exercise" in seeded copy.

**`t22_ross_desk` and `t22b` narrow (desk_seat).** World view at Ross's desk. Entry: the Ross's-desk step-away (after `mistake`), the learner controlling Ross, holding the client-list printout (or the USB stick), standing between the "box to take home" and the handover folder. Action: hold 1.5 s with the item in hand and a receptacle label in frame, then place the item (into either place; the trailer does not need the risky one, only the choice shown as an action). Marks: `desk_open`, `item_in_hand`, `receptacle_label` (box with text), `place`, `frame:hold`, `frame:placed`, `end`. Window 5.898 s, item placed about 3.5 s in. Must show a readable receptacle label and the printout (M18). Never on screen: the task tracker counter, any score, the "I'm done out there" button text if it reads as game furniture (crop it).

**`t23_ross_led` and `t23b` narrow (desk_led).** The "A week later" montage, kiosk. Entry: `See where they led`, the montage page. Show the leaver card alone (hide the other `li.aw-montage-beat` cards, `display:none`, as `t03`). Trim to the first sentence word for word: "The client list sat in a personal inbox outside the firm." (drops "Company data belongs to the company...", `erb:1248`). Marks: `reveal`, `solo:leaver_favour` (box, visible-count 1), `trim-log`, `frame:solo`, `end`. Never on screen: the other montage cards, any safe-pick second sentence, "Continue" pressed, scores.

**`t24_craig_cooler` and `t24b` narrow (cooler).** World view at the water cooler. Entry: the Craig cooler beat (the `answer_craig` task), the choice card up with Craig turned to the player. Hold the card with both reply rows for 1.5 s, then show the safe reply picked ("Suggest he takes it to security or his manager", `erb:700`); the unsafe reply ("Say you'd wondered about her leaving too", `erb:696`) stays visible as the unpicked row. Marks: `cooler_card`, `reply_rows` (both boxes), `pick`, `frame:card`, `frame:picked`, `end`. Window 5.898 s, pick about 2 s in. Never on screen: any outcome line, mark, tick or score; Samira's name in a spoiler context beyond the card's own situation text.

**`t25_copier_bin` and `t25b` narrow (copier).** World view at the copier. Entry: the `deal_with_printout` beat, the printout on the copier tray, within the warning window but before the second toast. Action: walk to the copier, lift the printout, drop it in the confidential bin beside the copier (`ca16_copier_bin`). Marks: `printout_on_tray`, `lift`, `at_bin`, `drop`, `frame:lift`, `frame:drop`, `end`. Window 4.634 s, drop about 3 s in. A first warning toast ("Someone will be along to the copier...", `erb:251`) may be in frame; the second, more urgent toast (`erb:265`) and any score stay out. Never on screen: Sofia's fallback bark, the task counter.

## Notes for the edit

- The hook and niamh_end are one continuous moment in the `t20` take, split across the trailer; do not reuse the same frames at the join.
- `topic` is clean office footage under the definition overlay; the overlay reveals v20 then v21 (at 0.0 and about 5.0 s into the shot). Keep the office readable behind it.
- `desk_seat`, `cooler` and `copier` show the learner acting in the world; the pick or the drop reads as an action, with no tick, cross, tag or score.
- The montage card in `desk_led` shows its first sentence only; do not let a second sentence or a neighbour card enter.
- `offer` and `report` are the only kiosk shots; re-verify both crops against the rebuilt six-step strip before the edit is final.
- Re-run every gate on the trimmed clips after voicing, against the max-clip column; a clip over its max takes its reserve (v20, v21, v23, v24), never a trim.
- v20's 0.25 s tail to v21 is the tightest in the cut; measure v20 first.
- `.srt`: one cue for every voiced line and the three cast cues.

## Owner questions

1. **The insider seat as the define backdrop.** `topic` runs the definition over `t21_office_wide`, with Ross boxing up behind it (T1: the topic line over footage of the thing). The alternative is a plain red "You're the leaver" chapter card before `desk_seat`, as ca13 uses a red card. Default: topic over footage, no extra card. Add the red card?
2. **Character art.** CA_RESUME has the Ross, Craig and Samira custom sprites held on `feat/ca-art-r8` pending the viseme yeses, not yet wired into ca16 (`CA_RESUME.md:2693`). If the trailer is recorded before that art lands, `t21`, `t22` and `t24` show the current stock office sprites. Record now with stock sprites, or wait for the art hash? Waiting gives the world shots the real cast the "muddled" note asked for.
3. **Close tagline.** Default is the standard batch tagline "Play the attack · Learn to stop it" on the close card (no new VO). Or an episode line, Alt A "Watch every choice play out." or Alt B "See how your choices play out.", on the card (and spoken only if the owner wants a new close clip). Which?
4. **"Also inside" chips.** "Lent logins", "Sign-in prompt floods", "Rumours about colleagues". Each is in the scenario (citations above) and none repeats the featured habit. Keep?
5. **The copier as the P1 beat.** `copier` (beat 10, v27) is the put-it-into-practice shot and the third world beat. The alternative is to end the first half sooner and give the time to the cooler. Keep the copier?
6. **Entry states for the world takes.** The r2 step-away flags are stale after the rebuild (new `play` stage, Ross's-desk step-away after `mistake`). The takes agent must re-derive them live before recording. Flagged, not a script decision.

## Episode text changes requested

None. No scenario or ink file is edited by this script. One watch item: the word "exercise" may still be in seeded brief copy on some trees (`CA_RESUME.md:2702`, the held pins pair `f3d05abb3`/`166969c63`); the recording tree must have that fix, or the brief and any seeded copy stay out of frame (they are not filmed in this cut anyway).

## Rubric score of this script (against `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`)

This scores the trailer as a sell of the episode, not the episode itself (the episode's own desk-review score is 21/30 in the design doc, lifted by the rebuild). The rubric is built for playtests; applied to a trailer it reads as "does the trailer show each thing well".

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 3 | Opens on a colleague locked out of her own access (hook), then the office and the definition inside 10 s; the topic is the hook, not a bark chosen for audio (T6). |
| F2 challenge | 2 | The cooler shows a pick a viewer could get wrong (S6); the rest is shown, not tested, which is right for a trailer. |
| F3 agency | 3 | Three picks shown as actions in the world (desk, cooler, copier), each with the unpicked option visible, and the montage shows where one led. |
| F4 living world | 3 | Five of thirteen beats in the open-plan office with named staff (Niamh, Ross, Craig); answers the owner's "only the kiosk" note directly. Subject to question 2 (stock vs custom sprites). |
| O1 attacker shown | 3 | The insider seat is the learner being Ross and placing his data (`erb:945`, `1586-1740`), shown in the world, not a kiosk board; the offer is a real request answered. |
| O2 reasoning | 3 | v23 and the montage say why the favour is harm (the list leaves the firm); v24 and the cooler show the rumour's pull; v3 and the offer card carry the attacker's own words. |
| O3 transfer | 3 | One stated lesson tied to cues the viewer saw: take the facts to the right person, shown on the offer (report), the rumour (route to a manager) and the data (copier to the bin). |
| O4 tone | 3 | No villains; Ross is a genuine leaver, Samira is not accused, the copier beat is no-blame; no fear framing. |
| F5 pace | 3 | 72.0 s, inside 70-75, varied shot lengths, no stretch over about 6 s without a change. |
| A1 accuracy | pass | Insider risk as harm from access, data outside the firm, report offers, facts not a verdict: all match the episode (`erb:979`, `571`, `629`). |
| A2 safe takeaway | pass | The offer stays at pattern level (`erb:709`); no readable lure; no "report everyone" or "trust no one"; the lesson is proportionate (`erb:979`). |
| P1 practise in the world | 3 | The copier beat applies the data-handling habit in a new situation in the room (v27), and the montage and the world beats show outcomes. |

Narrator-sell total of the ten scored items: 29/30 (F2 at 2). Gates A1 and A2 pass; F6 (replay intent) is not a trailer measure. No red flag: the attacker is not a genius, the victim is not a fool, no fear language, the lesson carries a concrete cue.

## Truth notes (T11)

Every narrator claim rests on a cited line (see the VO sources list). No "never" or "always" in VO. Specific checks:
- "harm from people who already have access. Mostly accidents. Sometimes on purpose." - `erb:979`, `640-641`, `ink/anjali_rao.ink:57`.
- "It's your last day here. Clear your desk." - the Ross-desk world beat, `erb:945`.
- "Take it home, and it leaves the firm." - `erb:1248`, `571`; the learner's own placing action, `erb:1586-1740`.
- "At the cooler, a rumour about a colleague's week." - `erb:692`, `917`.
- "Facts to the right person, not a verdict on anyone." - `erb:979`, `629`, `649`.
- "Someone offers you money for access." - `erb:709`.
- "Now you report that offer." - `erb:729`, `146`.
- "Then you catch the next one yourself." - the copier beat, `erb:74-75`, `3331`, `3304`.
- cast lines - `takes_ca16.md:24`, `:67` (both return 200 audio/mpeg).
- "The only security awareness training where you play the attacker first." - a course claim, true here because the episode has a real insider seat and a real offer (S3; `erb:1586-1740`, `709`).
