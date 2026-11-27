# ca12 trailer script, round 10, FINAL (Visitors and tailgating)

## Changes since r9

Re-timed to the measured narrator clips (`docs/video/ca_final5_vo_measured.json`, 27 Nov). Words, shots, order and cast lines are unchanged.

- **Length** 73.603 s (108 beats), unchanged. Beat period unchanged, 0.6815 s; every cut is on the grid, and the film still ends on a bar line (27 bars).
- **Tails** (the time from the end of each voice to the cut): every voiced shot has at least 0.8 s (M17). The shortest is the red card (v2) at 0.808 s; the next are v1 at 0.822, v7 at 0.894 and v21 at 0.904. Before, the open (0.24 s), the red card (0.13 s) and the blue card (0.21 s) were under it.
- **Beats moved** (net zero): open 8 to 9; red card 4 to 5; blue card 3 to 4; watch 6 to 5; flip 7 to 5; same_trick stays at 7 (delta review R_retime m4: the card has about 14 words to read, the flip one heading). Hook (5), topic (8), kit_a (5), kit_b (3), tailgate (9), choice (5), door_ask (7), door_reply (4), door_walk (4), lorna (6), also (11) and close (6) keep their beats. Every cut from the end of `same_trick` (44.298 s) on is where it was; the cuts before it moved by a beat or two.
- **Take windows that follow**: `watch` is 3.408 s (was 4.089), cut from the same out, so its in is later; `flip` is 3.408 s (was 4.771) and `same_trick` stays 4.771 s. The tailgate hero starts a beat later in the cut (27.260 s); the take's own points are unchanged, and Yusuf's bark falls at 30.824 s in the cut.
- **Lines**: v25 keeps its absolute start (41.009 s, which is 1.482 s after its cut at 39.527 s, since the cut moved earlier); every other line starts 0.2 s after its cut, except the fixed line (1.4 s into the close). v1 starts 0.2 s after its cut (R2: it was 0.1 s, and 0.2 s still leaves a 0.822 s tail). The three card lines (v1, v2, v7) used to start on the cut; they now start 0.2 s after it. v19 to v26b are now voiced and measured; the VO table uses the measured lengths.
- **Accepted fast take (M3)**: v26a, "Ask: can I help you find someone?", is 2.184 s for 7 words, 3.21 words a second. The transcript matches word for word, and it is inside the 3.5 limit. Its caption and reserve line are unchanged. v22 (2.87) and v25 (2.94) are under 3.0.
- **Spare time**: v26a ends 2.387 s before the `door_ask` cut. The shot keeps 7 beats because the timed chips and the visitor's walk-in, not the voice, set its length (see Takes, `t24`).
- **Cast lines on game subtitles** (owner ruling, M5, M11, M12): the cast cues are Yusuf (tailgate), Camila (door_reply) and Lorna (lorna). Their burned captions are dropped and the subtitle-bar masks removed; the game's subtitle stays up for the whole shot, including door_reply (6 words in 2.7 s). Lorna's in moves from 16.12 s to frame 496 (16.533 s; R2: frame 495 is 16.500 s and still shows the previous line's subtitle, which holds to 16.508 s) so the previous line's subtitle does not show; the shot is held on its last frame for 0.319 s. `tailgate` is a world-view shot, so Yusuf's speech bubble is its subtitle under the M11 bubble ruling (fa2b104db) if it shows the whole line, stays up while the line plays and is about 32 output px; `t23` is not yet recorded, so the shot keeps its burned caption until the bubble is logged per aspect, and drops it only in aspects that pass. Narrator captions stay, one step down in size, set on the first render. The fixed line already says "you" and the close card, text row and plate are unchanged.
- **Music notes**: the two hits at 27.26 s and 28.62 s now sit at the cut into `tailgate` and 1.36 s after it; the lift at 51.79 s comes 1.7 s after v26a ends.

Status: **FINAL**, script round 10 (re-timed to measured clips), 27 Nov 2026, written to `docs/video/recipes/ca-trailer-rules.md`. Nothing is captured or rendered. One cut, 108 beats, 73.603 s (2208 frames at 30 fps), ending on a bar line. Replaces `ca12_trailer_script_r9.md`.

Owner's verdict that started the rethink (25 Nov): "Rethink: Needs updating with the new content."

The lobby was re-dressed on 27 Nov (2f1914291). Every shot that shows the lobby is recorded fresh on a tree that has that commit.

## The thread, in one sentence

Pull on a courier's hi-vis, wait for a member of staff to badge through the door, and walk in behind him while the door is still open; then sit at the front desk, watch someone try it on you, and learn the one question that stops it.

Episode's own image (T9): the badge door held open behind a member of staff, with a hi-vis walking through it. It is the first picture of the film and the hero shot.

First-half trick and defend-half item (T4): the learner follows Jun through the badge door; the first card opened at the desk is "A visitor at the gate, no badge", who "slips in behind a badge-holder at the gate and heads into the studio".

The lesson (T2), said once, across two shots of it being done: v26a "Ask: can I help you find someone?" and v26b "Walk them to reception." It is the episode's own advice (att `:734`, def `:573`), spoken over the episode's own scene: a visitor walks onto the studio floor, the learner points her to reception, she goes, and the learner walks to the door she left by.

Topic and cost (T1): v20 names who does it ("a stranger follows staff through the door") and v24 names what it costs, from the intruder's side ("You're in, among the client plans.").

Decisions carried in: one cut, the tailgate only; Delphine and the desk conversation are not in the trailer; Jo's earpiece line is out; the "The only..." line sits late, on the close card and spoken over it; "attacker" stays (it matches the fixed line).

S2 search of the trailer's own text (VO, cards, chips, captions): no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment.

## Beat table

Music: PeaceFolk "Gently Decaying" from 88.123 s, 88.04 bpm, beat 0.6815 s. Every cut is on the beat grid, offset 0 from the music in-point (the in-point is beat 129 and a downbeat in `gently_decaying_75.json`). Time = beat x 60 / 88.04. In the edit list: `beat: {bpm: 88.04, period: 0.6815, offset: 0}`.

| # | Beats | Time (s) | Dur (s) | Frames | Shot | On screen | Serves the thread by | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0–5 | 0.000–3.408 | 3.408 | 0–102 | hook | `t23_tailgate`: Jun is through the badge door, the door is still open, and a courier in yellow walks at it. The cut comes on the threshold. Chip `THE BADGE DOOR` | the trick, cold | **v19**, 0.2 s after the cut | none |
| 2 | 5–14 | 3.408–9.541 | 6.134 | 102–286 | open | `ca-open`: Visitors and tailgating / Merrin & Sallow Architects | title | **v1**, 0.2 s after the cut | none |
| 3 | 14–22 | 9.541–14.993 | 5.452 | 286–450 | topic | New take `t22_door_holds`: Jun is through, the door stands open with nobody near it, then swings shut. Yusuf at his post. Chip `THE BADGE DOOR` | the gap a stranger uses | **v20** | none |
| 4 | 22–27 | 14.993–18.401 | 3.408 | 450–552 | red_card | Chapter card, attack colour, title only: "Get in without a badge" | seat change | **v2**, 0.2 s after the cut | none |
| 5 | 27–32 | 18.401–21.808 | 3.408 | 552–654 | kit_a | New take `t17r_kit_bag`: the kit dialog that offers the hi-vis ("Put the hi-vis on? In it you pass for a delivery, and staff may let you follow them through the studio door." is its middle). No chip | the disguise | **v21** | none |
| 6 | 32–35 | 21.808–23.853 | 2.045 | 654–716 | kit_b | `t17r_kit_bag`: the dialog closes and the learner's figure changes to a courier in yellow. Chip `COURIER'S HI-VIS` | the disguise, seen | none | none |
| 7 | 35–40 | 23.853–27.260 | 3.408 | 716–818 | watch | `t23_tailgate`: the courier waits at the desk end of the lobby; Jun leaves the desk and heads for the door. Chip `THE BADGE DOOR` | waiting for a badge | **v22** | none |
| 8 | 40–49 | 27.260–33.394 | 6.134 | 818–1002 | tailgate (hero) | `t23_tailgate`: the door is open, Jun goes through, the courier follows him in while it holds; Yusuf lets the courier pass. Same chip | the trick, with the guard's answer | **v23** | Yusuf: "Delivery? Studio's straight through." |
| 9 | 49–54 | 33.394–36.801 | 3.408 | 1002–1104 | flip | New take `t21r_flip_tailgated`: the panel heading "In behind a member of staff", with the panel's second line hidden. Seats flip | what it cost | **v24** | none |
| 10 | 54–58 | 36.801–39.527 | 2.726 | 1104–1186 | blue_card | Chapter card, defend colour, title only: "You run the front desk" | seat change | **v7**, 0.2 s after the cut | none |
| 11 | 58–65 | 39.527–44.298 | 4.771 | 1186–1329 | same_trick | New take `t12r_tailgater_card`: the card "A visitor at the gate, no badge": "Cheers, I'm with them." / "(slips in behind a badge-holder at the gate and heads into the studio)". Verdict buttons hidden. Chip `THE SAME TRICK, YOUR DESK` | the same trick, from the desk | **v25**, 1.482 s after the cut (starts 41.009 s) | none |
| 12 | 65–70 | 44.298–47.706 | 3.408 | 1329–1431 | choice | New take `t11r_colleague_card`: "Staff member back from leave, no badge" over the four buttons; the pointer hovers on "Let them in", crosses to "Turn away", then moves to "Check first" and rests there, unpressed. Chip `NO BADGE. LET THEM IN?` | a door decision that is hard, and its answer | none (M9) | none |
| 13 | 70–77 | 47.706–52.476 | 4.771 | 1431–1574 | door_ask | New take `t24_studio_door`: on the studio floor, the badge door opens for a visitor and she walks in alone towards the desks. The learner's figure is nearby. Timed chips: `LATER, ON THE STUDIO FLOOR` until the take's `visitor-visible` mark (1.0 s at least), then `A VISITOR YOU DON'T KNOW` | the lesson, first half, at a door | **v26a** | none |
| 14 | 77–81 | 52.476–55.202 | 2.726 | 1574–1656 | door_reply | `t24_studio_door`: the visitor, after the learner points her to reception. Chip `YOU POINT HER TO RECEPTION` | pointing her to reception works | none (M9) | Camila: "Oh, of course. I'll do that." |
| 15 | 81–85 | 55.202–57.928 | 2.726 | 1656–1738 | door_walk | `t24_studio_door`: the chat closes; the learner's figure walks from 5 tiles out to the badge door she has just gone out by, which is probably still open. Chip `SHE SIGNS IN` | the lesson, second half | **v26b** | none (Delphine's bark silenced in the take) |
| 16 | 85–91 | 57.928–62.017 | 4.089 | 1738–1861 | lorna | `t14_lorna_noblame` 16.533 (frame 496) to 20.303, then hold the last frame 0.319 s: Lorna's portrait | asking is safe | none | Lorna: "Nobody's in trouble for slowing a pushy visitor down." |
| 17 | 91–102 | 62.017–69.514 | 7.497 | 1861–2085 | also | `ca-close`, stage 1: Visitors and tailgating / "Also inside:" and two chips / the "The only..." line in three lines | breadth, and the course claim | `only.mp3`, 1.4 s after the cut | none |
| 18 | 102–108 | 69.514–73.603 | 4.089 | 2085–2208 | close | `ca-close`, stage 2: plate "Learn on Hacktivity.co.uk" | CTA | `cta.mp3` | none |

Total 108 beats, 73.603 s (M10: 70 to 75). 108 beats is 27 bars exactly, so the cut ends on a bar line. The frame column rounds each cumulative boundary, so the total is 2208 frames (73.600 s); round boundaries, never durations. First half (rows 3 to 9) 27.94 s; defend half (rows 10 to 16) 24.53 s. Beats 17 and 18 are the two stages of one `ca-close` shot (17 beats, 11.586 s, 347 frames, split at frame 224 of the shot).

Game footage runs to 57.9 s. The last 15.7 s is a portrait and the close card.

No shot runs more than 4 s without a narrator or cast line (S1): the silent shots are `kit_b` (2.045 s) and `choice` (3.408 s). The longest gap between spoken lines is 4.86 s, from v25's end (43.049 s) to v26a's start (47.906 s), across the silent `choice` shot; v25's late start (1.482 s after its cut) keeps it from being longer.

S6, the `choice` shot: a colleague back from leave has left their pass at home and asks to be let in. A reasonable person could wave them through (they sound like staff) or turn them away (no badge). Both are wrong: the staff list confirms them and the answer is a day pass (def `:453`, `:478`, `:487`). The take hides the transcript lines, one of which ("You can check me on the staff list") gives the answer away, so the frame holds the heading and the four buttons. The pointer tries the two wrong answers, then finds "Check first" and rests on it for the last 0.7 s. Nothing is pressed and no verdict shows.

S6, the studio door: the visitor names a real member of staff and says she was told to come straight up, so waving her through is what a polite colleague does. That introduction is in none of the shots: `door_ask` ends 0.1 s before her line ("Hi, I'm Camila, here for Yasmin Chaudhry. She said to come straight up.") and `door_reply` opens on her reply, so the film does not show why she might be waved through. The chip `A VISITOR YOU DON'T KNOW` carries the cue. The game offers three replies (`scenarios/_office_kit/ink/camila_ospina_ca12.ink:37`, `:42`, `:47`). The choice list is in none of the three shots: the pick happens between `door_ask` and `door_reply`, and the `door_reply` chip says what was picked, so her reply answers something the viewer has read.

T7: the last cast line is Lorna's. It is a statement that stands alone, and the studio-door visitor, met just before, gives "a pushy visitor" a subject, though she herself is polite. The fixed line and the CTA follow it.

## VO table

Voice: Sulafat, ca15 style. Every clip is measured (`ca_final5_vo_measured.json`; the five reused clips v1, v2, v7, `only` and `cta` were measured earlier). The rate and stops reads are the old script estimates, kept for comparison; the measured clip governs. Each line starts at its lead after the cut: 0.2 s, v25 (1.482 s: it keeps its absolute start, 41.009 s, so the card has 1.5 s to read before the voice and the gap to v26a does not grow), the fixed line (1.4 s, the moment its words appear on the card) and the CTA (0.2 s after the stage change). Window = cut minus line start. Slack = cut minus line end, which is the tail; M17 needs 0.8 s or more. Max clip = window minus 0.3 s.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Measured clip (s) | Words/s | Shot, start (s) | End (s) | Cut (s) | Window (s) | Slack = tail (s) | Max clip (s) | `vo[].end` (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v19 | He badged in. You didn't. | 5 | 1 | 2.85 | 2.77 | 2.088 | 2.39 | hook, 0.200 | 2.288 | 3.408 | 3.208 | 1.120 | 2.908 | 3.308 | voiced |
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.75 | 5.112 | 1.76 | open, 3.608 | 8.720 | 9.541 | 5.933 | 0.822 | 5.633 | 9.441 | cached, shared (`~/video-takes-local/ca12/vo/Sulafat_v2/trim/v1.mp3`) |
| v20 | Tailgating: a stranger follows staff through the door. | 8 | 1 | 4.56 | 4.26 | 4.080 | 1.96 | topic, 9.741 | 13.821 | 14.993 | 5.252 | 1.172 | 4.952 | 14.893 | voiced |
| v2 | First, you play the attacker. | 5 | 1 | 2.85 | 2.77 | 2.400 | 2.08 | red_card, 15.193 | 17.593 | 18.401 | 3.208 | 0.808 | 2.908 | 18.301 | cached (`ca12/vo/Sulafat_v2/trim/v2.mp3`); `onCard: "hide"` |
| v21 | Pull on a courier's hi-vis. | 5 | 0 | 2.85 | 2.48 | 2.304 | 2.17 | kit_a, 18.601 | 20.905 | 21.808 | 3.208 | 0.904 | 2.908 | 21.708 | voiced |
| v22 | Wait for someone with a badge. | 6 | 0 | 3.42 | 2.97 | 2.088 | 2.87 | watch, 24.053 | 26.141 | 27.260 | 3.208 | 1.120 | 2.908 | 27.160 | voiced (re-rolled 27 Nov; the 2.088 s take is the only one under 3.0 w/s) |
| v23 | Then walk in behind him. | 5 | 0 | 2.85 | 2.48 | 1.848 | 2.71 | tailgate, 27.460 | 29.308 | 30.824 | 3.364 | 1.516 | 3.064 | 30.724 | voiced; the cut is Yusuf's bark |
| v24 | You're in, among the client plans. | 6 | 1 | 3.42 | 3.27 | 2.208 | 2.72 | flip, 33.594 | 35.802 | 36.801 | 3.208 | 0.999 | 2.908 | 36.701 | voiced |
| v7 | Now swap seats. | 3 | 0 | 1.71 | 1.48 | 1.632 | 1.84 | blue_card, 37.001 | 38.633 | 39.527 | 2.526 | 0.894 | 2.226 | 39.427 | cached (`ca12/vo/Sulafat_r3_v2/trim/v7.mp3`); `onCard: "hide"` |
| v25 | Watch someone try it on you. | 6 | 0 | 3.42 | 2.97 | 2.040 | 2.94 | same_trick, 41.009 | 43.049 | 44.298 | 3.289 | 1.249 | 2.989 | 44.198 | voiced; starts 1.482 s after the cut (39.527), so the card is read before the voice and the line ends where it did |
| v26a | Ask: can I help you find someone? | 7 | 1 | 3.99 | 3.76 | 2.184 | 3.21 | door_ask, 47.906 | 50.090 | 52.476 | 4.571 | 2.387 | 4.271 | 52.376 | voiced (re-rolled 27 Nov); accepted fast take under M3 (3.21 w/s; the transcript matches) |
| v26b | Walk them to reception. | 4 | 0 | 2.28 | 1.98 | 1.536 | 2.60 | door_walk, 55.402 | 56.938 | 57.928 | 2.526 | 0.990 | 2.226 | 57.828 | voiced |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 4.752 | 2.31 | also, 63.417 | 68.169 | 69.514 | 6.097 | 1.345 | 5.797 | 69.414 | batch clip (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3`); `onCard: "hide"`; cut is the stage change |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 3.048 | 0.98 | close, 69.714 | 72.762 | 73.603 | 3.889 | 0.841 | 3.589 | 73.503 | batch clip (`.../trim/cta.mp3`); `onCard: "hide"` |

Shortest tail: v2 at 0.808 s. No clip is over its max. Words a second: v26a 3.21 is over the 3.0 script estimate cap and is accepted as a real take under M3 (the limit is 3.5; the transcript matches); every other clip is 2.94 or less (v25 2.94, v22 2.87).

Fourteen narrator lines: five reused clips (v1, v2, v7, the fixed line and the CTA) and nine voiced for this episode (v19, v20, v21, v22, v23, v24, v25, v26a, v26b). The new ids do not overwrite any cached ca12 clip. `ca12/vo/Sulafat_v2/LINES_v2.md` gives v1 as 4.704 s; that figure is stale, and the clip measures 5.112 s.

Batch clip ceilings (M16), measured with `ffprobe` on 27 Nov:

| Clip | Length (s) | Start (s) | Ceiling (s) | Fallback if a re-voice comes in over it |
|---|---|---|---|---|
| `only.mp3` | 4.752 | 63.417 (`tag`, 1.4 s into stage 1) | 5.797 (to 0.3 s before the stage change at 69.514 s) | stage 1 back to 12 beats (stage change at beat 103, 70.195 s, `split_frames` 245), ceiling 6.478 s; total 109 beats, 74.284 s |
| `cta.mp3` | 3.048 | 69.714 | 3.589 (to 0.3 s before the end at 73.603 s) | stage 2 to 7 beats, ceiling 4.271 s; total 109 beats, 74.284 s |

Stage 1 after the voice (M17): 1.4 s lead, 4.752 s clip, 1.345 s tail. 11 beats is the fewest that give a 0.8 s tail. The freed beat shortens the cut, so the film now ends on a bar line.

Measured words a second: v19 2.39, v1 1.76, v20 1.96, v2 2.08, v21 2.17, v22 2.87, v23 2.71, v24 2.72, v7 1.84, v25 2.94, v26a 3.21, v26b 2.60, the fixed line 2.31. Cast lines, on speech alone: Yusuf 1.76, Lorna 3.17, Camila 4.5 (6 words in 1.33 s). The 3.0 limit (M3) is the narrator's; the two quick cast lines are owner question 1.

After frame rounding every start that sits on a cut moves with the cut; the smallest tail (v2, 0.808 s) stays above 0.8 s.

### Re-time after voicing (M17), done

Each voiced shot is set to the fewest whole beats that hold its lead, the measured clip and a tail of at least 0.8 s, with the floors where the picture carries text or a take sets the length (hook 5, because the take's window is set from the door; topic 8; kit_a 5; tailgate 9, the hero's own window; flip 5 and same_trick 7, where the panel is read while the line plays; door_ask 7, the timed chips; the close 11 and 6).

| Shot | Before (beats) | Lead + clip (s) | After (beats, s) | Tail after voice (s) |
|---|---|---|---|---|
| hook (v19) | 5 | 0.2 + 2.088 | 5, 3.408 | 1.120 |
| open (v1) | 8 | 0.2 + 5.112 | 9, 6.134 | 0.822 |
| topic (v20) | 8 | 0.2 + 4.080 | 8, 5.452 | 1.172 |
| red card (v2) | 4 | 0.2 + 2.400 | 5, 3.408 | 0.808 |
| kit_a (v21) | 5 | 0.2 + 2.304 | 5, 3.408 | 0.904 |
| watch (v22) | 6 | 0.2 + 2.088 | 5, 3.408 (4 would not fit: 2.726 s) | 1.120 |
| tailgate (v23) | 9 | 0.2 + 1.848 | 9, 6.134 (the hero's window) | 1.516 before Yusuf |
| flip (v24) | 7 | 0.2 + 2.208 | 5, 3.408 (4 would fit; the heading is read) | 0.999 |
| blue card (v7) | 3 | 0.2 + 1.632 | 4, 2.726 | 0.894 |
| same_trick (v25) | 7 | 1.482 + 2.040 | 7, 4.771 (the card has about 14 words, so its reading time is kept) | 1.249 |
| door_ask (v26a) | 7 | 0.2 + 2.184 | 7, 4.771 (the timed chips) | 2.387 |
| door_walk (v26b) | 4 | 0.2 + 1.536 | 4, 2.726 | 0.990 |
| also (`only`) | 11 | 1.4 + 4.752 | 11, 7.497 | 1.345 |
| close (`cta`) | 6 | 0.2 + 3.048 | 6, 4.089 | 0.841 |

Net zero: three beats spent (open, red card, blue card) and three freed (watch, and two from flip). `same_trick` keeps its 7.

Reserve lines (M4). A voiced clip over its gate is swapped for its reserve; it is never trimmed, sped up or given time from a neighbour.

| id | Reserve wording | Words | Stops | Governs (s) | Slack with reserve (s) | Caption |
|---|---|---|---|---|---|---|
| v19 | Follow the badge. | 3 | 0 | 1.71 | 1.50 | "Follow the badge." (17) |
| v20 | Tailgating: a stranger follows staff in. | 7 | 1 | 3.99 | 1.26 | "Tailgating: a stranger\nfollows staff in." (22, 17) |
| v21 | Pull on a hi-vis. | 4 | 0 | 2.28 | 0.93 | "Pull on a hi-vis." (17) |
| v23 | Then follow him in. | 4 | 0 | 2.28 | 1.08 before Yusuf | "Then follow him in." (19) |
| v24 | You're in. Nobody checked. | 4 | 1 | 2.28 | 1.61 | "You're in.\nNobody checked." (10, 15) |
| v25 | Someone tries it on you. | 5 | 0 | 2.85 | 0.44 | "Someone tries\nit on you." (13, 10) |
| v26a | Ask: can I help you? | 5 | 1 | 2.85 | 1.72 | "Ask: can I help you?" (20) |
| v26b | Walk them back. | 3 | 0 | 1.71 | 0.82 | "Walk them back." (15) |

The v24 reserve gives up the cost and says "Nobody checked." one shot after the guard spoke, so it is the last resort for that line; with v20 naming the stranger, T1 still holds on the topic line. The v26b reserve drops the word "reception" from the voice; the `YOU POINT HER TO RECEPTION` chip on the shot before carries it.

### The hook and the hero beat

Both come from one run of `t23_tailgate` and are timed from one mark, E = `room_entered:training_room`.

- Hook: out = E − 0.1 s, in = out − 3.408 s. The cut lands as the courier reaches the threshold, before Yusuf speaks.
- Hero: out = E + 2.57 s, in = out − 6.134 s, so E is 3.564 s after the in, at 30.824 s in the cut (the hero starts at 27.260 s). v23 ends at 29.308 s, 1.52 s before Yusuf's bark, which fires on E. Yusuf's cached clip is 2.568 s with speech to 2.272 s, so he ends 0.297 s before the cut. Jo's earpiece clip starts 2.60 s after E (`barkDelay`, att `:1921`) and its first sound is 0.289 s into the clip, so she is first heard 0.32 s after the out.

The hook shows the same 3.4 s that open the hero shot. That is meant: the film opens on the trick with no context and returns to it 24 s later with the kit, the wait and the guard's answer.

What the take has to deliver:

- The end of Jun's second "Morning, Yusuf." (speech end, from `silencedetect`) falls 3.66 s or more before E. That clears the hero in by 0.1 s and the hook in by 0.15 s, so v19 and v23 never sit over his bark. The take script sets when the courier starts walking: aim for E 4.5 to 5.3 s after the tap, and check that the door is still held (it holds while Jun is within 64 px and for 2.5 s after he leaves that radius).
- Yusuf says "Delivery? Studio's straight through." only when the desk conversation did not end in `got_it` (att `:2325`); otherwise he says "Morning. Mind the step." The setup conversation ends on "Not to worry, I'll leave it at the desk. Cheers.", and the take logs Yusuf's line text and fails if it is the other one.
- The hero out sits in a window of about 0.6 s: Yusuf's speech ends 0.297 s before it and Jo is first heard 0.32 s after it. Run `silencedetect` on the take. If Jo is audible before the out, move the out earlier by whole frames, by 8 frames (0.267 s) at most; a ninth frame clips Yusuf. Do not trust the sum of `barkDelay` and the lead-in.
- `ca12_tailgated`, and with it Jo's bark, is set only by the first entry in the hi-vis (att `:1346`–`:1352`), so each attempt starts from a fresh game.

If the hold will not allow an entry that late: use the v23 reserve, cut `tailgate` to 8 beats (5.452 s; E 2.882 s after the in, the measured v23 ends 0.83 s before Yusuf, so the reserve is not needed) and give the beat to `watch` (6 beats, 4.089 s). The total is unchanged. Jun's speech then has to end 2.98 s or more before E for the hero, and the hook keeps its own limit of 3.51 s; if the hook cannot be met, drop v19 and let the picture and the chip carry the hook.

### Cast lines against the narrator (M9)

- Hook: no cast line in the window (see above).
- Tailgate: v23 ends 1.52 s before Yusuf.
- `door_ask`: the window ends 0.1 s before Camila's arrival line starts, and the take checks that no other voice (Thandiwe, the learner's reply sound, chatter) falls inside it. v26a ends 2.39 s before the cut.
- `door_reply`: no narrator. Camila's cached reply is 1.944 s with speech from 0.236 to 1.568 s; the shot's in is her `line-start` − 0.1 s, so she speaks from about 52.81 to 54.14 s and ends 1.06 s before the cut and 1.16 s before v26b.
- `door_walk`: no cast line inside it. Delphine's "Pop your name in the book and I'll let Yasmin know you're here." fires when the visitor reaches the door tile (`kit_ca12_done`, att `:2161`–`:2164`). Camila's walk is a scripted `patrolOverride` move, which never pauses for the player (`npc-behavior.js:1233`–`:1236`), so it runs during the chat, and the bark is held while the person-chat is open (`npc-barks.js:330`) and released at `chat-closed` (`:432`), which is the `door_walk` in. Her clip is 3.984 s with speech from 0.300 to 3.630 s, so it would run under v26b. Re-gating v26b after her line does not fit: it needs the in at her speech end + 0.2 s, about 5.3 s or more after the pick, and the door is expected to have shut by about 4.0 to 4.4 s after the pick (see `t24`). **The take silences her bark completely**: no voice, no phone beep and no on-screen toast. These are take-level choices, like the hidden speech bubbles; see `t24` for how.
- Lorna: no narrator. Her speech runs 16.579–19.418 in the take (in 16.533 s), so 57.974–60.813 in the cut, 1.204 s before the cut and 2.604 s before the fixed line. Her lead is 0.046 s (in at frame 496, 16.533 s; the speech starts at 16.579 s), under M17's 0.2 s: accepted exception for a cast line, because the previous line's subtitle holds to 16.508 s and the in cannot move earlier than the next frame without showing it. The tail is 1.204 s.
- No narrator while verdict buttons or a choice list are on screen: `choice` is silent, `same_trick` hides the buttons in the take, and the studio-door choice list is in no shot.

### What each line rests on (T11)

Paths are under `scenarios/`; "att" is `ca12_visitor_tailgater/scenario.json.erb`, "def" is `ca12_visitor_tailgater_defend/scenario.json.erb`.

- v19: Jun taps the reader on his way through (att `:1837`–`:1870`); the learner in the hi-vis follows through the held door without a badge (att `:2130`–`:2132`, `:1346`–`:1352`).
- v20: the glossary entry "Tailgating (following someone through a badged door)" (att `:259`, def `:105`); "An unbadged stranger" (def `:251`); "They came in behind someone else's badge" (def `:248`); the flip heading "In behind a member of staff" (att `:701`). The definition is 7 words.
- v2: the episode has an attacker's half the learner plays (att `:5`, aim at `:34`).
- v21: "You'll pull on a hi-vis jacket" (att `:5`); the dialog on screen is att `:2025`.
- v22, v23: "staff may let you follow them through the studio door" (att `:2025`); the gate opens for Jun and lets the learner pass in the hi-vis (`openRadius` 64, `holdMs` 2500, `playerMayPassIf` `ca12_wearing_hivis`, att `:2130`–`:2132`); following him in sets `ca12_tailgated` (att `:1346`–`:1352`).
- Yusuf: "Delivery? Studio's straight through." (att `:2329`).
- Flip panel heading: "In behind a member of staff" (att `:701`).
- v24: "An unbadged stranger is loose on the studio floor, where client plans and screens are open." (att `:378`, def `:251`); Lorna, "a stranger gets the run of the studio floor, with client plans and screens open" (def folder, `ink/lorna_easton.ink:28`). Reserve: Jo's "Nobody checked." (att `:1922`).
- v25: the card "A visitor at the gate, no badge", "(slips in behind a badge-holder at the gate and heads into the studio)" (def `:225`, `:238`).
- `choice`: "Staff member back from leave, no badge" (def `:453`); buttons "Let them in", "Report", "Turn away", "Check first" (att `:331`–`:334`); the answer is the staff list and a day pass (def `:478`, `:487`).
- v26a, v26b: "if you don't recognise someone, help them, 'Can I help you find someone? I'll walk you to reception.'" (att `:734`, def `:573`).
- The studio-door scene: Camila's "Hi, I'm Camila, here for Yasmin Chaudhry. She said to come straight up." (`_office_kit/ink/camila_ospina_ca12.ink:33`, and the bark at att `:1676`, which fires only while `kit_quiet` is true, att `:1674`); the learner's reply "Reception's just through there. They'll sign you in." (`:37`), which the `door_reply` chip `YOU POINT HER TO RECEPTION` names; her answer "Oh, of course. I'll do that." (`:39`); she walks back to the door tile 0.5 s after the pick and is hidden there (att `:1688`–`:1704`); Lorna's recap is "You sent Camila to Delphine's desk to sign in." (att folder, `ink/lorna_easton.ink:39`).
- Lorna: "Nobody's in trouble for slowing a pushy visitor down." (att folder, `ink/lorna_easton.ink:49`).
- The fixed line: the course claim for episode trailers (S4). It is also true here: the attacker's half comes first.

Three compressions, none of which makes a narrator line false:

- The tailgate is one of two ways in; a learner who talks their way past the desk does not use it (att `:1347`, `:1356`). Jun starts his loop only after the learner has spoken to the desk and walked away (att `:1330`–`:1335`). The trailer shows the tailgate with no desk visit, and the takes reach the state by the real path.
- The studio-door scene comes after the desk queue, when the learner has stepped away from it (att `:1248`–`:1251`). The trailer goes from the desk to the studio floor with no card between; the timed chip `LATER, ON THE STUDIO FLOOR` on `door_ask` marks the change of place and time.
- In the game the visitor goes back to reception on her own once she is pointed there. `door_walk` shows the learner's figure walking to the open door she has just gone out by; the learner does not walk her there. v26b is the episode's own advice ("I'll walk you to reception"), and the shot shows the direction she went, not the learner walking with her. The take walks the player by ordinary play; nothing is scripted that the game does not allow.

## Burned captions

Each line is at most 28 characters in every aspect; counts in brackets, checked by script.

- v19: "He badged in.\nYou didn't." (13, 11)
- v1: "Hacktivity Cyber Aware:\nSecurity awareness\ntraining you can play." (23, 18, 22)
- v20: "Tailgating: a stranger\nfollows staff\nthrough the door." (22, 13, 17)
- v2: "First, you play\nthe attacker." (15, 13)
- v21: "Pull on a courier's hi-vis." (27)
- v22: "Wait for someone\nwith a badge." (16, 13)
- v23: "Then walk in behind him." (24)
- tailgate (Yusuf, cast line): the speech bubble is the game's subtitle if it passes the M11 test in that aspect (whole line, up while the line plays, text about 32 output px or more). `t23_tailgate` is not yet recorded: record it with Yusuf's bubble visible (retake spec below) and log the bubble box, text height and on-time per aspect. Output scale is 2 in all three aspects only if `wait-spot` and the door fit the window (zoom 2 / 1.125 / 2; the framing table lets an aspect that does not fit drop to 1, where a 16 px bubble font prints at 16 and fails the 32 px test); where scale is 2 a 16 px bubble prints at 32. Confirm the scale chosen and the bubble size per aspect on `t23`; an aspect at scale 1 keeps the burned caption. In an aspect that passes there is no burned caption. In an aspect that fails the shot keeps `"caption_breaks": true`, no `speaker`, "Delivery?\nStudio's straight through." (9, 26) until the take or framing is fixed (M11). Until `t23` is recorded the shot keeps the burned caption in every aspect.
- v24: "You're in, among\nthe client plans." (16, 17)
- v7: "Now swap seats." (15)
- v25: "Watch someone\ntry it on you." (13, 14)
- v26a: "Ask: can I help you\nfind someone?" (19, 13)
- door_reply (Camila, cast line): no burned caption. The game's own subtitle bar carries "Oh, of course. I'll do that." and stays up for the whole 2.726 s shot (6 words in 2.7 s, as before).
- v26b: "Walk them to reception." (23)
- door_walk chip `SHE SIGNS IN` (12) is the only other text in the shot; the caption and the chip say different things, and share no word. It is true to the game: Delphine's bark is "Pop your name in the book and I'll let Yasmin know you're here." (att `:2164`, fired for the `reception` choice) and Lorna's recap is "You sent Camila to Delphine's desk to sign in." (`ink/lorna_easton.ink:39`). The bark is silenced in the take, so the chip rests on the game's outcome, not on a line the viewer hears.
- lorna (cast line): no burned caption. The game's own subtitle carries "Nobody's in trouble for slowing a pushy visitor down." and is up for the whole 4.089 s shot, not only the 2.84 s of speech (see the take note: the in moves to 16.533 s, frame 496, so no earlier line shows).
- fixed line (`only.mp3`): `cue.onCard: "hide"`. The three lines are on the card as `ca.only`, so no caption is drawn; keep the `.srt` cue with "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- CTA (`cta.mp3`): "Learn on Hacktivity.co.uk." (26). `cue.onCard: "hide"`: the plate shows the same words; keep the `.srt` cue

Cast lines on game subtitles (M11, M12): the cast cues are Yusuf (tailgate), Camila (door_reply) and Lorna (lorna). Each is captioned by the game's own subtitle, with no trailer caption and no subtitle mask, and the subtitle stays up for the whole shot. All three cues stay in the `.srt`. Narrator VO keeps the CA caption, one step smaller than before, shown on the first render for the owner to check (M5). The only cast shot with no game subtitle in a recorded take is `tailgate`, which keeps its burned caption until `t23` is recorded and the bubble passes the M11 test per aspect (above); `lorna` has the subtitle in its existing take, and `door_reply` is recorded with it on.

Bark bubbles (M11, M12): the new takes hide the speech bubble for Jun and Camila. Yusuf's bubble in `t23` is left visible, because it is the subtitle for his line (see `tailgate` above); the game's subtitle is never hidden. `t24` also hides `#npc-speech-container`, the toast container that `--hide-hud` leaves visible.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "Visitors and tailgating" (23) / "Merrin & Sallow Architects" (26), stripe `#6b4c9a` |
| red_card | `ca` chapter, `"chapter": "attack"` | Title "Get in without a badge" (22). No body. The v2 caption sits under it and says something different |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title "You run the front desk" (22). No body |
| also + close | one `ca_close` shot, 17 beats, 11.586 s, 347 frames | See below |

There is no lesson card. Both chapter cards are a title only (M8).

The close card, in the fields `CaClose` takes (rule M13):

- `ca.name`: "Visitors and tailgating" (23).
- `ca.wordmark`: ["HACKTIVITY", "CYBER AWARE"].
- `ca.alsoInside`: ["Fake fire inspectors" (20), "A cover story at the desk" (25)]. The component adds the "Also inside:" label (12) and stacks the chips one to a line in 9:16 and 1:1.
- `ca.only`: ["The only security awareness" (27), "training where you play" (23), "the attacker first." (19)].
- `ca.stages`: `{ "split_frames": 224 }` (beat 102, 7.497 s into the close). Stage 1 shows the chips and the `only` lines; stage 2 shows the plate.
- `ca.cta`: "Learn on Hacktivity.co.uk" (25).
- `ca.timing`: `{"slide_end": 0.6, "shrink_end": 1.0, "text": 1.1, "url": 1.2, "tag": 1.4}`. The chips and the `only` lines appear at `tag`, 1.4 s in, and `only.mp3` starts at the same moment (63.417 s), so the words are on screen as the voice begins. They hold 6.1 s.
- `ca.layout`: `{"1:1": {"mark_y": 0.14}}`.
- No `ca.tagline`. No burned caption over stage 1.

Stage 1 reads as 25 words in 6.1 s: the name (3), the label (2), two chips (9) and the fixed line (11), which is also being spoken and ends 1.34 s before the stage change.

Probe: `ca12_r7_close_probe.json` (scratchpad): a stand-alone edit whose only shot is this close, 11.586 s, `split_frames` 224, the timing above, `only.mp3` at 1.4 s and `cta.mp3` at 7.697 s as `onCard: "hide"` cues. Lint raises one error, that a CA edit needs a `ca-open` shot, which belongs to the probe's shape; the close and both cues raise nothing. One 1:1 still at close frame 200 (6.67 s, 0.8 s before the split, the latest stage-1 moment): mark, wordmark, name, the three `only` lines, "Also inside:" and two stacked chips; no overlap, about 60 px clear below the lower chip, no caption drawn. Stills at stage 2 and in 9:16 and 16:9 are still to be taken when the edit list exists. This `ca.timing` ({0.6, 1.0, 1.1, 1.2, 1.4}) is not the tested Probe 2 ({0.4, 0.8, 0.8, 0.9, 1.0}), so M13's fit claim rests on one 1:1 still only: still all three aspects at both stages on the real edit list before the first render.

"Also inside" sources (S5). Fake fire inspectors: "Visitor in hi-vis, wants the comms room" and "No fire-safety inspection booked today" (att `:431`, `:448`; def `:312`, `:329`). A cover story at the desk: the aim "Run the front-desk pretext" (att `:34`) and "One conversation got you past desk and door." (att `:705`); "cover story", not "pretext" (W5). Neither repeats the featured lesson, and no VO refers to the row. "Unlocked screens" (def `:495`, `:153`) is the third candidate if the owner wants three; the layout was proved with three in the rules' own probe.

Corner chips: hook, topic, watch and tailgate `THE BADGE DOOR` (14); kit_a none (the caption says it); kit_b `COURIER'S HI-VIS` (16); same_trick `THE SAME TRICK, YOUR DESK` (25); choice `NO BADGE. LET THEM IN?` (22); door_ask timed (`seat.chips`, M15): `[{from: 0, to: V, text: "LATER, ON THE STUDIO FLOOR"} (26), {from: V, to: 4.771, text: "A VISITOR YOU DON'T KNOW"} (24)]`, where V is the take's `visitor-visible` mark measured from the shot's in, and never less than 1.0 s so the first chip can be read (if she is visible earlier, the second chip still waits for 1.0 s), and never more than 2.5 s so the second chip holds for at least 2.0 s of the 4.771 s; the two layers, chip and caption, are checked at 9:16 across V; door_reply `YOU POINT HER TO RECEPTION` (26); door_walk `SHE SIGNS IN` (12); flip and lorna none. Seat tabs: left `ATTACKER`, right `DEFENDER`. No chip is spoken, so none has a gate.

## Framing per aspect

Whole-number output scales only (M1), and no push-ins. The values in the table are the edit list's zoom values. For 16:9 and 1:1 the zoom is the output scale: 1, 2 or 3. For 9:16 the zoom values 0.5625, 1.125 and 1.6875 are output scales 1, 2 and 3. Crop centres are whole source pixels, from the marks each take logs.

Source window by zoom (M14):

| Aspect | Zoom | Source window (w x h) |
|---|---|---|
| 16:9 | 1 / 2 | 1920 x 1080 / 960 x 540 |
| 1:1 | 1 / 2 | 1080 x 1080 / 540 x 540 |
| 9:16 | 0.5625 | 1080 x 1920: the source is 1080 high, so the picture has bars above and below |
| 9:16 | 1.125 | 540 x 960 |
| 9:16 | 1.6875 | 360 x 640 |

1:1 at 2 and 9:16 at 1.125 are both 540 px wide, so one width test decides both.

| Shot | 16:9 / 9:16 / 1:1 | Centre and fit |
|---|---|---|
| hook, watch, tailgate | 2 / 1.125 / 2 if `wait-spot` and the door fit the window (960 x 540 for 16:9; 540 wide for the other two); an aspect that fails drops to 1 (9:16 to 0.5625) for all three shots | midpoint of `wait-spot` and the door in `t23`. One static crop per aspect, shared by the three shots |
| topic | 2 / 1.125 / 2 if the door, the reader and Yusuf's post fit; else that aspect at 1 (9:16 at 0.5625) | midpoint of `reader-rect`, `gate-rect` and `yusuf-rect` in `t22` |
| kit_a | 2 / **0.5625** / **1** | `kit-panel-rect` centre. The dialog was 840 x 519 source px in the old take: it fits 960 x 540, not 540 wide |
| kit_b | 2 / 1.125 / 2 | the player at `frame:sprite-changed` |
| flip | 2 / 1.125 / 2 | `rect:aw-flip` centre. Recorded in the same 520 px column, so the panel fits 540 px wide |
| same_trick | 2 / 1.125 / 2 | `card-rect` centre. Recorded narrow (520 px column stylesheet, see Takes), so the card is 520 px wide and fits the 540 px window |
| choice | 2 / 1.125 / 2 | midpoint of `card-rect` and `buttons-rect`, recorded in the same 520 px column, so both fit 540 px wide and 540 px high in 9:16 and 1:1 (checked on the take's frame; if the card and buttons together are taller than 540 px at 1:1, that aspect takes the M15 inset below) |
| door_ask, door_walk | 2 / 1.125 / 2 if the door, `step-in` and `learner-start` fit the window; else that aspect at 1 (9:16 at 0.5625) | midpoint of the door, `step-in` and `learner-start` in `t24`. One static crop per aspect, shared by both shots |
| door_reply | 1 / 1.125 / 1 (M2), speaker centred | portrait view. 9:16: cy 490, as `lorna`, so the window is y 10 to 970 and drops the 20 px black strip along the top of the chat view (unless the dry-run frame shows no strip, then cy 480). The 1:1 cx is set from the dry-run frame so that the window clears the close X, as for `lorna` |
| lorna | 1 / 1.125 / 1 (M2) | portrait view. 16:9: centre (960, 540). 9:16: cx 1330, cy 490 (normalised 0.692708, 0.453704): window x 1060 to 1600, y 10 to 970; her figure spans about x 1105 to 1560, and cy 490 drops the 20 px black strip along the top of the chat view. 1:1: cx 1330, cy 540 (normalised 0.692708, 0.5): window x 790 to 1870, which holds her whole figure; a centred window (x 420 to 1500) would cut her right shoulder |

The cut from `watch` to `tailgate` is a jump in time only: same camera, same crop, same scale.

Text size (M18). The panel shots are recorded in a 520 px column so a whole scale of 2 fits every aspect, and the column stylesheet sets the font size of the text that carries the point to at least 16 px of source, so it is 32 output px or more at scale 2 in 16:9, 1:1 and 9:16 (1.125). The stylesheet changes only type size and column width, and the take logs the computed font size of each element named below, failing if one is under the figure shown.

| Shot | Text that carries the point | Source px in the column | Output px at scale 2 |
|---|---|---|---|
| same_trick | card heading "A visitor at the gate, no badge" | 24 | 48 |
| same_trick | "Cheers, I'm with them." and the slip-in line | 16 (was about 14) | 32 |
| choice | heading | 24 | 48 |
| choice | the four button labels | 16 (was about 13) | 32 |
| flip | heading "In behind a member of staff" | 30 | 60 |
| kit_a | the dialog | about 14 | 14 at 0.5625 and 1:1 zoom 1; 28 at 16:9 zoom 2. The text is not the point: v21 and its caption carry the beat, and nobody reads 45 words in 3.4 s. Accepted against M18 |

Centre rule for `same_trick` and `flip` (M18, caption footprint). Must-read text (the card heading and its two lines; the flip heading and the line under it) sits above the 72% line of the output frame in every aspect, so it is clear of the caption's lowest 28%. At 1:1 and 9:16 scale 2 that is above the lowest 140 px of the 540 px window at 1:1, and above about 250 px of the 960 px window at 9:16. The crop centre is set from `card-rect` or `rect:aw-flip` to meet it. If a tall card cannot meet it in an aspect, that shot's caption takes `voPos: top` in that aspect. `choice` is silent and has no caption, so it is exempt.

Fallback: if a take cannot be made legible at 32 px (the card reflows badly, or the panel will not fit in 520 px), that shot uses a whole-scale M15 inset in the aspects that fail: the card heading and, for `choice`, the four buttons, as a rectangle of the take's own frame at scale 2, labelled by the shot's chip. Stills of every panel shot in every aspect confirm the text size and that nothing that carries the point sits in the caption's footprint (the lowest 26% of the frame with a three-line caption).

Masks on `lorna` and `door_reply`: no subtitle-bar mask (M11), so the game's subtitle shows. Check on the frame that the Skip button, which sat in the old bar strip, is not in the crop in any aspect; if it is, hide it at source in the take, not with a block over the bar. The close X keeps its mask, in the take's `masks` list so it applies in every aspect: `{x: 1874, y: 0, w: 46, h: 60, color: "#000000"}` covers the X, which begins at about x 1876. The mask is cut to the X's own extent: the 1:1 window is x 790 to 1870, so its right edge falls 4 px short of the mask and no black notch shows at 1:1, and the mask still covers the X in 16:9 (it is outside the 9:16 window, x 1060 to 1600). The dry-run frame fixes the X's true left edge, border and shadow included. For 16:9 the test is "left of 1874": if the X starts left of x 1874 (so a border or shadow at 1871 to 1873 counts) the mask is widened to start at the X's left edge, so no sliver shows in 16:9. For 1:1 the notch test is "left of 1870": a widened mask that starts left of 1870 cuts a notch into the 1:1 window, which is then accepted and noted on the still. `door_reply` takes the same X mask and the same two tests if it is a portrait view. At 9:16 the window (y 10 to 970) holds the top of the subtitle bar (it starts at y 885) and the frame check decides whether the text is whole. The bar's text ("Nobody's in trouble for slowing a pushy visitor down." for `lorna`) may also be wider than the 540 px window. If the text is cut, either move the 9:16 centre y to 600 (y 120 to 1080, which holds the whole bar vertically) for `lorna` and `door_reply` only if the speaker's head is inside y 120 to 1080 at cy 600 (it drops the top 120 px that cy 490 kept, y 10 to 970, so Lorna's or Camila's head may be cut), else that aspect keeps the burned caption (M11); if the width is cut too, the burned caption is the only fix. The result goes in this row after the dry run; the current figures are unmeasured.

## Takes

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t14_lorna_noblame` | lorna | 16.533–20.303 (frame 496 to 20.303, 3.770 s), then hold the last frame 0.319 s to fill 4.089 s | speech 16.579–19.418; the subtitle bar holds the previous line until 16.508 s, and 16.51 is frame 495.3 (frame 495 is 16.500 s and still shows it), so the in is frame 496, 16.533 s, and the earlier line never shows; `chat-closed` at 20.303. A portrait view on the painted studio background (`aw_merrin_sallow_blended.png`); no lobby in frame. The bar is shown, not masked. The close X mask at 1:1 is in Framing |

Cached VO reused: v1 and v2 in `~/video-takes-local/ca12/vo/Sulafat_v2/trim/` (5.112 s, 2.400 s); v7 in `Sulafat_r3_v2/trim/` (1.632 s); the batch clips `only.mp3` (4.752 s) and `cta.mp3` (3.048 s) in `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`. Cast clips in the game cache (`tts_cache/ca12_visitor_tailgater/`): Yusuf's pass line (2.568 s, speech to 2.272 s); Camila's reply `cfdc397d...` (1.944 s, speech 0.236–1.568 at −40 dB); Lorna's line `7c7740c5...`; Delphine's sign-in line `6d665d43...` (3.984 s, speech 0.300–3.630, muted in `t24`).

Not used: `t01` to `t09`, `t11`, `t12`, `t13`, `t17`, both `t21_flip_r3` takes, `lab_t15`. The old flip take shows the pre-re-dress lobby behind the panel and is not a fallback.

Kept on disk for the other session (VID2), not in this cut: `t06w_the_call` and `t06r_the_call`. Neither is re-recorded, moved or deleted.

### New takes, with entry states

Seven new takes: `t22_door_holds`, `t23_tailgate`, `t17r_kit_bag`, `t21r_flip_tailgated`, `t12r_tailgater_card`, `t11r_colleague_card` and `t24_studio_door`. Every take runs on a tree that has 2f1914291, with `--hide-hud --zoom-step 1` and `BE_SPRITE=female_office_worker_v2`, so the change to the courier figure reads. Every take hides world speech bubbles (M12), except Yusuf's in `t23`, which stays visible as his subtitle (M11). `t24` is dry-run first (below), before the other six are recorded, because it is the one most likely to change shape.

**Lobby entry state (shared by `t22` and `t23`).** Fresh game on `ca12_visitor_tailgater`. The brief and the research are done (`--set episode_e12_visitor_tailgater_state={"done":["brief","osint"]}`, as `t17`). The hi-vis is taken from the kit bag and worn. In `setup()`, unrecorded, the take plays the desk conversation by the real path with the `t06w` steps (the sample box line, then "Not to worry, I'll leave it at the desk. Cheers."), which sets `ca12_world_on` and `ca12_runner_go` through the game's own mappings (att `:1322`–`:1335`). No global is written by hand. Recording starts after the conversation has closed and Delphine's reply has ended. Jun then runs his loop: out of the studio, a tap at the reader, five seconds at the desk, a second tap, and back through the door (att `:1837`–`:1870`).

Both takes hide, with a MutationObserver, any toast that matches `/first layer/` (att `:1417`) or `/held door beat both/`.

How the door behaves (`public/break_escape/js/systems/door-gates.js`): it opens when an `openFor` NPC's centre comes within 64 px of the door centre (Jun, Delphine and Camila are listed, att `:2125`–`:2129`), stays open while one is inside that radius, and shuts 2.5 s after the last one leaves it. It does not shut while an `openFor` NPC stands in the doorway. The reader tap is a separate action on Jun's route (1.5 s).

**`t22_door_holds`** (topic). The learner stands at the desk end of the lobby, more than two tiles from the reader and out of the crop; Yusuf challenges only within 60 px of the reader (att `:2257`–`:2261`). Static camera on the studio door. Record Jun's second approach, the tap, his walk through, and the door holding open and swinging shut with nobody behind him. Marks: `reader-rect`, `gate-rect`, `yusuf-rect`, `door_gate_opened`, `npc_used_object`, `line-start` and `line-end` for Jun's bark, `jun-through`, `door_gate_closed`. Topic: in = `jun-through` − 0.2 s, 5.452 s. `door_gate_closed` must fall inside the shot, 0.5 s or more before its out; if the door shuts later than that, slide the in later until it does. Jun's bark must have ended before the in.

**`t23_tailgate`** (hook, watch and tailgate). Same entry state; one run with `t22` is fine, with Jun's first loop for `t22` and the second for this, but a missed tailgate needs a fresh game. The courier waits at the desk end of the lobby, facing the door, on a tile where the bin, the camera and the wall hangings do not hide the figure. After Jun's second tap the courier walks to the door and through it while it holds. Marks: `wait-spot` (world and screen position), `jun-leaves-desk`, `door_gate_opened`, `npc_used_object`, `jun-through`, `room_entered:training_room`, `line-start`, `line-end` and the text of Jun's, Yusuf's and Jo's barks, `door_gate_closed`. Points: hook and tailgate as set under "The hook and the hero beat"; watch = the 3.408 s that end 0.1 s before the second `npc_used_object`, so the tap and Jun's second bark fall in the gap between `watch` and `tailgate`. The hand-back falls 7.5 s after the room entry, outside the window. Yusuf's speech bubble is left visible (Jun's stays hidden). Log its box, its text height and its on-time from `line-start` to bubble removal, then derive the output size and whether it holds the whole line for the 1.5 s or more that Yusuf's speech lasts, in 16:9, 9:16 and 1:1 (M11 test).

**`t17r_kit_bag`** (kit_a and kit_b). As `t17_kit_bag.mjs`, same entry state. Re-recorded because the old take shows the old lobby. Hold the dialog 3.7 s before "Put it on". Hide any pick-up notice that names the letter. Marks as `t17`. Points: kit_a = 3.408 s ending 0.05 s before `click:Put it on`; kit_b in = `frame:sprite-changed` − 0.3 s, 2.045 s. The dialog is 45 words and nobody reads it in the hold; v21 and its caption carry the beat. Its first sentence names "the letter"; no word from the S2 list is in frame.

**`t21r_flip_tailgated`** (flip). As `t21_flip_r3.mjs` with the seeded `tailgated` outcome. The injected stylesheet also sets a 520 px column (as the ca20 and ca13 takes do) and the font sizes in the Framing table. It hides, with `visibility: hidden` so nothing moves: the panel's second line ("The door held, so nobody had to say yes."), the tab strip ("5 Defend", "6 Debrief") and "Close with X". Marks include the computed font size of the heading. The frame holds the heading "In behind a member of staff" and, in the edit, v24's caption: 12 words in 3.408 s. The line is hidden because the shot before it has the guard saying yes. Points: in = `frame:flip-up`, 3.408 s; hold the panel 6 s. Log a `hidden` entry for each hidden part.

**`t12r_tailgater_card`** (same_trick). As `t12_tailgater_card.mjs`, fresh game, "Open the queue", "Start", open "Unknown visitor". The injected stylesheet sets a 520 px column (as the ca20 and ca13 takes do) with the font sizes in the Framing table, and hides, with `visibility: hidden`: the "0 of 6 sorted" line, the "Visitors reported or checked for the team" badge, and the four verdict buttons. Hold the card 5.8 s, pointer off the panel. Marks: `card-rect`, `frame:card-tailgater`, a `hidden` entry for the hidden parts, and the computed font size of the heading and the two lines. Points: in = `frame:card-tailgater` + 0.3 s, 4.771 s.

**`t11r_colleague_card`** (choice). As `t11_defend_queue.mjs`, but open only "Colleague back from leave". The stylesheet sets the same 520 px column and font sizes (Framing), hides the tally and the team badge, and collapses the transcript lines (`display: none`) so the heading sits over the four buttons; frame-check that the card does not look broken, and fall back to `visibility: hidden` if it does. Pointer, timed from the shot's in: on "Let them in" at 0.5 s, on "Turn away" at 1.3 s, on "Check first" by 2.7 s, at rest there to the end (0.7 s). It may pass over "Report" on the way. Nothing is pressed. Hold 4.5 s. Marks: `card-rect`, `buttons-rect`, `frame:card3`, each `hover` with the button's label, `hidden`, and the computed font size of the heading and each button label. Points: in = `frame:card3` + 0.3 s, 3.408 s. No fallback take.

**`t24_studio_door`** (door_ask, door_reply, door_walk).

Entry state. The entry state of `t09_step_away`: fresh game on `ca12_visitor_tailgater` with the verified `--set` list from that script's header (the desk queue done, so the kiosk opens on the step-away panel), plus `--set kit_quiet=true`. Camila's arrival line fires only while `kit_quiet` is true (att `:1674`), and so does the send-in (att `:1508`, `:1532`). The take reads `kit_quiet` after load, again when `kit_ca12_visitor_go` turns true and again at `npc_arrived`, logs each value, and fails at once if any is not `true`. In `setup()`, unrecorded: open the kiosk, press "Look up", and wait out the colleague's return, answering her question when it comes (her question and its pick are not filmed and do not affect this scene). The visitor is sent in 3 s after that exchange closes (att `:1520`–`:1528`), walks in from the lobby through the badge door, which opens for her, to the step-in tile (6.5, 4.5; att `:1645`–`:1657`), and speaks on arrival (att `:1673`–`:1677`). Static camera on the studio side of the door. The learner's figure stands at `learner-start`: in frame, out of her path, on the far side of the step-in tile from the door, 5 tiles (160 px) out along a clear walk from the door's inner tile. The walk then takes about 1.07 s at 150 px/s, so the motion fills most of the line (a 540 px window is 16.9 tiles, so the door, `step-in` and `learner-start` still fit; the dry-run frame confirms it). Recording starts as the colleague's exchange closes.

The take then opens the conversation with her, picks "Reception's just through there. They'll sign you in.", lets her reply play, closes the chat as soon as her `line-end` is logged, and on `chat-closed` walks the learner's figure to the door's inner tile, where it stops without crossing.

Delphine's sign-in bark is silenced in this take, with no beep and no toast. After the pick, the scripted move of Camila to the door tile runs during the chat, so `kit_ca12_done` fires while the chat is open; the bark is held and released at `chat-closed`, which is the `door_walk` in. Aborting the request would not be silent: the bark system plays its phone beep when no clip arrives (`npc-barks.js:178`–`:181`, `:547`), and with the learner on the studio floor the route is a toast, not a bubble (`:27`–`:31`, `:560`–`:600`), whose container `#npc-speech-container` `--hide-hud` leaves visible. The toast element is still built when the clip is silent; it is hidden, not absent. So the take does three things:

1. It routes `POST /tts` by pathname, never by a `**/tts**` glob (a glob blocks `tts-manager.js` and the reload never rebuilds). The one request whose text is "Pop your name in the book and I'll let Yasmin know you're here." is fulfilled with a silent MP3, status 200, `audio/mpeg`, 0.2 s long or longer, not aborted. The length matters: a header-only file reads as 0 ms and the bark system then plays the phone beep (`tts-manager.js:117`, `npc-barks.js:178`). `play()` then gets a clip with a positive duration, so no beep fires and nothing is left for `silencedetect` to find. Every other request continues. The take logs a `muted` entry with the time of the request, and every `POST /tts` with its status, so a retry shows.
2. Its stylesheet hides `#npc-speech-container` with `display: none !important` (with the speech bubbles it already hides). The `!important` is needed because `hud-lanes.js:1087` and following write inline position and size on that container, which a plain rule does not reliably beat. So no toast shows "Pop your name in the book..." or "Yasmin".
3. It checks the window: `silencedetect` finds no voice over `door_walk`, no phone beep is heard, and no toast is displayed: any toast child in `#npc-speech-container` may exist, but its computed `display` is `none` (or the element is not visible), at `chat-closed` and on every frame of the shot, and no frame of the window shows bark text.

Marks: `door-rect`, `step-in` and `learner-start` (world and screen position), `kit_quiet` (three readings), `visitor-go`, `door_gate_opened`, `visitor-visible` (first frame she is in the crop), `npc_arrived`, `line-start`, `line-end` and text for every voice in the take (hers, Thandiwe's, Delphine's), `chat-opened` with the view it opens in (portrait or world), `choice-list-shown`, `pick`, `visitor-walk-start`, `visitor-hidden`, `chat-closed`, `door_gate_closed`, `learner-walk-start`, `learner-at-door`, `muted`, `bark-release` (Delphine's bark released, with the time), any speech toast, any bark beep.

**Dry run first.** Before the take script is final, one unrecorded run of the whole scene, with Delphine not muted, logs `pick`, `visitor-walk-start`, `visitor-hidden`, `chat-closed`, `door_gate_closed` and the `line-start` and `line-end` of Delphine's bark, with whether it is heard in the studio. It logs every speech toast (any child of `#npc-speech-container`) and any bark beep (`playBarkSound`), and the time Delphine's bark is released at `chat-closed`. It logs the lag from Camila's `line-end` to `chat-closed`, and the time from the pick to each of her `visitor-hidden` and the door's `door_gate_closed`. It also logs how long Camila's arrival line blocks the chat (from its `line-start` to `chat-opened`), so the wait between `door_ask` and `door_reply` is known, and saves one frame of the portrait view for the `door_reply` masks and 1:1 centre. Expected from the scenario: she walks 90 px (128 px round the corner) at 90 px a second, from 0.5 s after the pick, so she is hidden about 1.5 to 1.9 s after the pick, while her reply is still playing in the portrait view; the chat closes about 1.8 to 2.1 s after the pick; the door then holds 2.5 s or more, so about 2 s of it is still open at the `door_walk` in. The scripted walk runs during the chat (a `patrolOverride` move never pauses for the player). If the dry run shows the door already shut at `chat-closed`, the main spec cannot be filmed; see "If the scene will not record".

Points:

- door_ask: out = `line-start` of "Hi, I'm Camila..." − 0.1 s; in = out − 4.771 s. No voice inside the window. If she is in the crop for less than 3 s of it, the shot opens on the door before she appears; accept that as long as `door_gate_opened` is 0.3 s or more after the in. The `visitor-visible` mark V, measured from the in, must be 2.5 s or less (the first chip then ends by 2.5 s and `A VISITOR YOU DON'T KNOW` holds 2.0 s or more, and v26a does not play over an empty floor for long); if V is later, slide the in later, as for `door_gate_opened`, and re-check that no voice falls in the window.
- door_reply: in = `line-start` of "Oh, of course. I'll do that." − 0.1 s. Out = the earlier of in + 2.726 s and `chat-closed`. Lorna's `chat-closed` came 0.555 s after her `line-end`; if Camila's lag is similar, `chat-closed` falls about 2.5 s after her `line-start`, up to 0.1 s short of the out. Hold the last portrait frame for any difference under 0.15 s. If the dry run's lag from `line-end` to `chat-closed` leaves a difference of 0.15 s or more, move the in earlier by the difference, as long as no other voice falls in the window and the choice list is off screen. The choice list must be off screen at the in; if it lingers, the stylesheet hides it from `pick` onward. Expected to be the portrait view, with the masks in Framing.
- door_walk: in = `chat-closed`, 2.726 s. The take passes only if all of these hold:
  - the door is open at the in (`door_gate_opened` logged and no `door_gate_closed` before the in). A shut door at the in fails the take;
  - `learner-walk-start` is within 0.2 s of the in, and the learner's figure is in the crop and moving towards the door for 0.85 s or more (5 tiles, 160 px at 150 px a second, is 1.07 s);
  - `learner-at-door` falls before the out, and the figure has not crossed the door;
  - no voice in the window.

  Camila still in sight at the in is welcome and not required. If the door shuts after the in, while the learner's figure reaches it, keep the take: it reads as her having just gone through.

  Tolerance. Hidden NPCs do not hold the gate (`door-gates.js:815`, `:833`, `:927`, `:945` skip `visible === false`). With Camila hidden 1.5 to 1.9 s after the pick and the chat closing 1.8 to 2.1 s after it, the door shuts about 4.0 to 4.4 s after the pick, which is 1.9 to 2.6 s after the in, so it probably swings shut 0.1 to 0.8 s before the out, with the learner's figure standing at it. That is within the spec: the shot may end on the door closing. If Camila does not walk until the chat closes, the door is open for the whole shot. The dry run settles which.

If the scene will not record:

1. If the dry run shows her reply plays in the world view (not expected: she is a `person` NPC and the room has a `chatBackground`), merge `door_reply` and `door_walk` into one 8-beat world-view shot: in = `pick`, her reply over her walk to the door (cast caption up for the first 2.7 s), chips as the two shots have them, and v26b 0.3 s after her `line-end`. The total is unchanged.
2. If the door is always shut by `chat-closed`, or the scene cannot be recorded at all, the lesson goes back to a defend-colour chapter card titled "Can I help you find someone?" (28) with the body "Walk them to reception." (23), 11 beats, v26a and v26b spoken across it. That makes 104 beats, 70.876 s, and it goes to the owner before it is used, because it puts the lesson on a card.

## Measure at take/edit

Not known yet; do not set from a guess.

- `t23_tailgate`: Yusuf's bubble box, text height and on-time per aspect (M11 test); drop the burned caption only in aspects that pass.
- `t14_lorna_noblame` and `t24_studio_door` (`door_reply`), 9:16: whether the subtitle bar's text is whole in the 540 px window (y 10 to 970, bar from y 885); else centre y 600 if the speaker's head is inside y 120 to 1080 there, or the burned caption. Also the in-point: frame 496 (16.533 s) for Lorna, with no earlier line visible in the first frame.
- `t24` stills: the close `ca.timing` fit at all three aspects and both stages on the real edit list.
- The re-timed `flip` (3.408 s) and `same_trick` (4.771 s) take windows against their takes' holds (`t21r` 6 s, `t12r` 5.8 s), and the blue card window now b54 to b58.

## Notes for the edit

- Music as above, gain −5 dB, 2.5 s fade out from 71.103 s, ducked under VO, −14 LUFS.
- The track is quiet (rms 0.04 to 0.06 against 0.15 elsewhere) from 13.63 to 19.08 s and from 43.61 to 51.79 s in cut time. The second stretch covers the end of `same_trick`, the whole silent `choice` shot and most of `door_ask`; the lift at 51.79 s lands 0.69 s before the cut to `door_reply` and 1.7 s after v26a ends. Accept the hush under `choice`: do not gain-automate it. Strong hits at 27.26 and 28.62 s are beats 40 and 42: the first is the cut into `tailgate`, the second falls 1.36 s into the hero, before Yusuf's line at 30.82 s. The only late hit (54.506 s) falls in `door_reply`, 0.36 s after Camila stops speaking and 0.70 s before the cut to `door_walk`. The tail is at full level to the end (bars from 70.874 s at rms 0.151 and 0.171), so the ending rests on the fade, which runs under the CTA (69.714–72.762 s); with ducking that is fine.
- Frame boundaries are in the beat table. Round each cumulative boundary to a frame; never round a duration.
- The reader tap is not in the cut: `watch` ends before it and `tailgate` starts after it. The reader is in frame in the hook, topic, watch and tailgate.
- `kit_b` and `choice` are the only silent shots.
- Never on screen or spoken: the signed letter and the "Authorisation letter" item; the brief panel; any text that calls the first half an exercise; Jo's name, toasts or voice; the research page, the cover-story card and the desk conversation; Delphine's voice; "0 of 6 sorted", the team badge, any verdict, tick or score; the debrief; the step-away panel; the studio-door choice list; "Break Escape".
- Every clip is voiced and measured, and each shot is re-timed to the measured clip (M17; see the table under the VO table). If a line is re-voiced, measure it against its gate first and swap to its reserve rather than trim it.
- Close card: `ca.timing` must be in the edit list. Lint stops a staged close with no timing; take one still per aspect at stage 1 and stage 2 before the first render (M13).
- `.srt`: one cue for every narrator line and for the three cast lines (Yusuf, Camila, Lorna).

## Owner questions

1. **Two cast lines are fast as recorded in the game.** Lorna's "Nobody's in trouble for slowing a pushy visitor down." runs at 3.17 words a second and Camila's "Oh, of course. I'll do that." at 4.5, on speech alone. The 3.0 words a second limit is a narrator rule and does not bind cast lines. Keep both, each with its caption up for the whole shot (Lorna 4.1 s, Camila 2.7 s; default), or re-voice them slower, which changes the game's audio too? Of the 32 cached Lorna clips for the two ca12 scenarios, no other makes the no-blame point.
2. **Red card title.** "Get in without a badge" replaces "You play the attacker", which the voice, the seat tab and the close already say. Default: the new title.
3. **The lesson as a scene.** The lesson is spoken over the episode's studio-door scene: a visitor walks onto the floor, the learner points her to reception (a chip says so), she says "Oh, of course. I'll do that.", and the learner's figure walks to the door she has just gone out by. Four things to know: she is heard agreeing and is probably not seen leaving (the chat's portrait view hides her walk, and she is likely out of sight by the next shot; a chip, `SHE SIGNS IN`, names the outcome); the scene has not been run on a game yet, so one dry run comes first and may change its shape; the learner does not walk with her (in the game she goes alone, and the film shows her route, not an escort); and the narrator's "Ask: can I help you find someone?" is the episode's own advice, not the reply the learner picks in the scene. Default: the scene, with the narrator's "Walk them to reception." kept after the pointing (it is the episode's own advice, and the pointing is the game's accepted answer). A text card is the last fallback and comes back to you first.
4. **Episode text row 4: the hi-vis dialog.** The current 45 words, "the letter" among them, are in frame for 3.4 s in `kit_a`. Shorten the dialog to the 22-word version before `t17r` is filmed, or film the current text? Default: film the current text and re-take only if the episode changes.
5. **Episode text row 7: the flip line.** "The door held, so nobody had to say yes." contradicts Yusuf's yes one shot earlier. The trailer hides the line either way, so the frame is the same. Change it now or later? Default: record on the current text.

## Episode text changes requested

No scenario or ink file is edited by this script. Paths under `scenarios/`.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | att `:5` (`scenario_brief`) and `:693` (`strings.brief`); `mission.json:3` | "You're on an authorised exercise at Merrin & Sallow Architects, a fictional London architecture practice. First you're on the red team with Jo Fairweather of Northlight Security, who the practice has hired to test the building." | Open on the job in plain words, for example "At Merrin & Sallow Architects, a fictional London firm, you start as the one trying to get in." Keep the fiction note | Requested, open |
| 2 | def `:5` and `:567` | "You're on an authorised exercise at Merrin & Sallow Architects, a fictional architecture practice. You're covering the reception desk..." | Open on "You're covering the reception desk at Merrin & Sallow Architects, a fictional architecture practice." | Requested, open |
| 3 | att `:659` and def `:554` (`scopeNote`) | "Authorised exercise at Merrin & Sallow Architects, a fictional company. In scope: ..." | Owner to say whether the note keeps this wording. Never in a trailer frame | Open |
| 4 | att `:2025` (hi-vis dialog); att `:1970`–`:1974` (the "Authorisation letter" item) | 45 words: "The hi-vis and the letter are in your kit now. Put the hi-vis on? In it you pass for a delivery, and staff may let you follow them through the studio door. You can leave it off and put it on from your kit later." | "Put the hi-vis on? In it you pass for a delivery, and staff may let you follow them through the studio door." (22 words) | Requested, open; owner question 4 |
| 5 | att `:33` (aim id `red_team_aim`), `:1936` (kiosk description), att `ink/lorna_easton.ink:59` ("Jo's set the red-team scope.") | "red team", "scope" | Plain words where the learner reads or hears them (Lorna's line is voiced, so a change needs a re-voice). Ids and comments can stay | Requested, open |
| 6 | att `:383`, `:547`; def `:260`, `:436` (`redFlag`) | "Someone followed an authorised person through a secure door without badging in." | None: here the word means a badge-holder. Not in any frame of this cut | No change |
| 7 | att `:700` (flip line) | "The door held, so nobody had to say yes." | "The door held, and the hi-vis did the rest." Yusuf says yes one shot earlier ("Delivery? Studio's straight through."); the guard looked and asked, so "nobody checked" would be wrong in the same way. The trailer hides the line until it changes | Requested, open; owner question 5 |
| 8 | def `:225`, `:238`; att `:352`, `:365` | "A visitor at the gate, no badge"; "slips in behind a badge-holder at the gate" | "at the door" in both, to match the rest of the episode. Lorna's voiced "at the gate" lines would need a re-voice | Requested, open |

## R4 dispositions

Findings of the two round-4 reviews of the round-7 script: sell and truth (`ca12_trailer_script_r7_review_R4_sell.md`, "Sell") and timing and silent viewing (`ca12_trailer_script_r7_review_R4_timing.md`, "Timing"). Each finding has one row.

| Finding | Disposition |
|---|---|
| Timing Major 1, the Delphine mute leaves a beep and a toast in `door_walk` | Fixed. The one request is fulfilled with a short silent MP3 instead of aborted, so a handle exists and no beep plays; the take stylesheet hides `#npc-speech-container`; matching stays by pathname only (no `**/tts**` glob). The dry run logs any toast, any beep and the bark's release time at `chat-closed`. The patrolOverride walk running during the chat is stated |
| Timing Major 2, panel shots under 32 output px at 9:16 and 1:1 (M18) | Fixed. `same_trick`, `choice` and `flip` are recorded in a 520 px column with the type sized to 16 px of source or more, so the text is 32 to 60 output px at scale 2 in every aspect; those three shots move to 2 / 1.125 / 2. The framing table states the size per shot. The whole-scale M15 inset is the fallback. `kit_a` stays small, with the reason given |
| Timing m1, `door_walk` motion under a second | Fixed. The learner starts 5 tiles out (1.07 s); the test is 0.85 s or more |
| Timing m2, the door shuts inside the last second of `door_walk` | Noted as a tolerance: the shot may end on the door closing, and the take is kept |
| Timing m3, `door_reply` may end on the world view | Fixed. Out is the earlier of in + 2.726 s and `chat-closed`; the last portrait frame is held for under 0.15 s; the dry run logs the lag from `line-end` to `chat-closed` |
| Timing m4, `door_reply` 9:16 centre | Fixed. cy 490, as `lorna`, unless the dry-run frame shows no strip |
| Timing m5, the X mask leaves a notch at 1:1 | Fixed. The mask is cut to the X's own extent (`x: 1874, w: 46`), so nothing shows at 1:1; the dry-run frame confirms where the X begins. Read from "extend the X mask to cover the notch": the mask now covers the X exactly and leaves no notch |
| Sell minor 1, her leaving is heard and not seen; v26b can read as a correction | Fixed in wording: owner question 3 says she is heard agreeing and not seen leaving; v26b stays and the question says why. No beat change |
| Sell minor 2, the `door_walk` chip repeats the caption | Fixed in round 8 with `SHE GOES TO RECEPTION` (21); changed to `SHE SIGNS IN` (12) in round 9 (R5 minor 4) |
| Sell minor 3, the thread sentence says the learner follows her | Fixed. It says the learner "walks to the door she left by" |
| Sell minor 4, the second timed chip is fixed at 1.5 s | Fixed. It keys to the take's `visitor-visible` mark, with a 1.0 s floor; the two layers are checked at 9:16 |
| Sell S6 note, "told to come straight up" shown in no shot | Fixed. One sentence in the S6 paragraph says her introduction is in none of the shots |

Nothing was skipped. The timing review's note that the 1:1 close and stage 2 stills wait for the edit list stands.

## R5 dispositions

Findings of the round-5 combined check of the round-8 script (`ca12_trailer_script_r8_review_R5.md`): 0 Blocker, 0 Major, 5 minor. The rulings below are the owner-side rulings given for them. One row per finding.

| Finding | Disposition |
|---|---|
| minor 1, check 3 of the `t24` mute fails a working take (the toast child exists, hidden); the clip and the hide need two details | Fixed. Check 3 is "no displayed toast": a child may exist, with computed `display` `none` or not visible, and no frame shows bark text. The silent clip is 0.2 s or longer, status 200, `audio/mpeg`, because a header-only file reads as 0 ms and beeps. `#npc-speech-container` is hidden with `display: none !important`, because `hud-lanes.js:1087` writes inline styles |
| minor 2, crop centre against the caption footprint not stated for `same_trick` and `flip` | Fixed. Centre rule in Framing: must-read text sits above the 72% line in every aspect (at 1:1, above the lowest 140 px of the 540 px window). A tall card that cannot meet it gives that shot's caption `voPos: top`. `choice` is silent and exempt |
| minor 3, the second timed chip has no floor at its own end; the 9:16 check reads "first 1.5 s" | Fixed. V is capped at 2.5 s from the in (else the in slides later), so the second chip holds at least 2.0 s. The 9:16 check reads "across V" |
| minor 4, the `door_walk` chip and caption share the word "reception" | Fixed. First checked against the cited lines: Delphine's bark (att `:2164`, "Pop your name in the book and I'll let Yasmin know you're here.") and Lorna's recap (`ink/lorna_easton.ink:39`, "to Delphine's desk to sign in") both say she signs in, and the `reception` choice is the one that fires both. The chip is `SHE SIGNS IN` (12). The reserve for v26b now points to the `YOU POINT HER TO RECEPTION` chip on `door_reply` |
| minor 5, a sliver at 16:9 if the X starts at 1870 to 1873 | Fixed. The widen test is "left of 1874" for 16:9; the 1:1 notch test stays "left of 1870"; `door_reply` masks follow the same two rules |

No finding was skipped. Length (108 beats, 73.603 s, 2208 frames), VO text, gates and slacks are unchanged. The 1:1 and 9:16 stage-2 close stills still wait for the edit list.

## Counts

Caption, card and chip lines were counted with a small script that splits each string on `\n`; the largest in the cut is 27 ("Pull on a courier's hi-vis.", the first `only` line), the timed and reply chips are 26, and the fallback card title is 28. No caption, chip or card line exceeds 28, and the strings are unchanged from round 9.

The beat times, frame numbers, tails and windows in the beat table, the VO table and the re-time table come from one script: `time = beat x 60 / 88.04`, `frame = round(time x 30)`, `tail = cut - (shot start + lead + measured clip)`, with the clip lengths from `ca_final5_vo_measured.json` (v22 and v26a as re-rolled on 27 Nov) and the five reused clips as measured earlier. The batch clip ceilings are unchanged because every cut from the end of `same_trick` on is unchanged.
