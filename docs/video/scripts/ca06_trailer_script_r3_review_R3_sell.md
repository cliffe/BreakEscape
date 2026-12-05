# ca06 trailer script r3: review R3, sell and truth

27 Nov 2026. Independent review of `docs/video/scripts/ca06_trailer_script_r3.md` (a821093e6) against `docs/video/recipes/ca-trailer-rules.md`, the ca06 scenario and the CA fun and USP rubric. No earlier review file was read; the script's own R2 dispositions table was. The script is not edited by this review.

**Counts: 0 Blocker, 3 Major, 9 minor.**

Gate used for every replacement line: the longer of words x 0.57 s and (words x 0.495 s + 0.3 s for each internal stop), ending at least 0.30 s before the cut or the next line. Line numbers are `scenarios/ca06_texts_and_qr/scenario.json.erb` unless another file is named.

## Verdict

The script tells one story a first-time viewer can follow: a QR code hides its address, a scammer puts one on a parking notice, you send a colleague to it, then one turns up for you and the phone shows where it goes. The attacker seat is honest, the lesson is said once, and the colleague's question is answered before the close. It is close to voicing.

Three things stop it. One narrator line is miscounted and fails its gate. The lesson line tells people to check a code "before you scan it", which a phone cannot do, since the address appears when you scan. The sticker shot gives 5.45 s to a sticker that is about 36 pixels wide on screen. Each has a one-line or one-layer fix below, and none changes the beat table.

## Majors

### M1. v24 is nine words, not eight, and fails its gate (M3)

"The same trick, taped to the car park barrier." counts The, same, trick, taped, to, the, car, park, barrier: nine. The VO table has eight. At nine the rate read is 5.13 s and the stops read 4.76 s, so the line runs 41.77 to 46.90 against a cut at 47.02: 0.12 s clear, under the 0.30 s floor.

- Replacement: **"Same trick, taped to the car park barrier."**
- Words: 8, one internal stop.
- Gate: rate 4.56 s, stops 4.26 s, governs 4.56 s. Starts 41.77, ends 46.33, cut 47.02, 0.69 s clear. Pass. These are the figures the table already shows, so nothing else moves.
- Caption: "Same trick, taped to" (20) / "the car park barrier." (21).
- Truth is unchanged: `:244` "Taped to the barrier at the staff car park entrance".

### M2. The lesson says "before you scan it", and scanning is how a phone shows the address (T11, rubric A1)

v25, "Check where a code goes before you scan it.", is the one line a viewer is meant to repeat. Pointing a phone camera at a code is scanning it, and that is when the address appears; what a person can do is read the address before opening it. The picture under the line makes the gap plain, because it shows a "Where does this code go?" button that no real notice has. A viewer who asks "how?" has no answer, and a practitioner would object to the wording.

The line follows the episode (`:413`, "check where the code goes before you would scan it"), so T11's "no stronger than the episode" is met. The fault is inherited, and the trailer should not repeat it in its headline.

- Replacement: **"Check where a code goes before you open it."**
- Words: 9, no internal stop.
- Gate: rate 5.13 s, stops 4.46 s, governs 5.13 s. Starts 52.68, ends 57.81, cut 58.61, 0.80 s clear. Pass, same slot.
- Caption: "Check where a code goes" (23) / "before you open it." (19).
- It still matches the reveal shot: the address is read, nothing is opened.
- Add a row to "Episode text changes requested": `:413` and `:157` say "before you would scan it" and never say that a phone camera shows the address when pointed at a code. Suggested: "On a notice, check where the code goes before you open it."

If the owner wants the episode's exact words kept, this drops to a minor, but the rubric's Accuracy bar (3 on every item) is then not met by the trailer.

### M3. The sticker cannot be seen in the sticker shot (T1, owner question 1)

`sticker` exists to show "how a fake code gets in front of staff". The notice sprite (`public/break_escape/assets/objects/aw_notice_qr_parking1.png`) is 16 x 21 pixels. At zoom 3 it is 48 x 63 pixels in a 1920-wide frame, and the yellow sticker on it is about 36 x 39. The sprite does draw the sticker, slightly off-square over the code area, so the art is honest; it is too small to read as a sticker in any aspect. The script half admits this ("if the sticker cannot be made out at 3x, use zoom 2 and let v22 carry it"). On that fallback the shot is the third view of the same wall with nothing new in it, and v22 describes something the picture does not show.

Fix, in order of preference:

1. Record `t13` as scripted and add an edit-layer inset of the notice sprite itself at a whole multiple, 12x (192 x 252 pixels), beside Zainab, on from 0.6 s. At 12x the sticker is 144 pixels wide and reads at once. Change the corner chip on this shot from `TARROWBY LOGISTICS` to **`A STICKER OVER THE CODE`** (23 characters; not spoken, so no gate). M1 names gameplay shots only; an inset of an object sprite at a whole multiple keeps its intent. AC0 to confirm insets are allowed in this batch.
2. If insets are out: keep the shot at zoom 3 with the new chip, so that a muted viewer is at least told what the yellow patch is.
3. Do not take the zoom 2 fallback. If neither 1 nor 2 can be built, cut the shot and v22 as owner question 1 offers; the trailer still runs, but loses the link between "wants your card details" and "you play the attacker".

v22's wording is handled in m1.

## Minors

### m1. v22, "over a real one", is a little stronger than the episode

`:1241` says the sticker is "stuck over whatever was printed there". Nothing says a real code was underneath. What the episode does support is a real notice: "A printed notice about staff parking permits" (`:1241`), "The sticker came down" (`:421`), and Tarrowby's own parking notice on the board (`:668`).

- Replacement: **"Scammers stick their code on a real notice."**
- Words: 8, no internal stop.
- Gate: rate 4.56 s, stops 3.96 s, governs 4.56 s. Starts 20.64, ends 25.20, cut 25.90, 0.70 s clear. Pass.
- Caption: "Scammers stick their code" (25) / "on a real notice." (17).
- It also matches the picture, which shows a notice.

### m2. One cue cannot put "Send it." on the click and "Kaylee scans." on the result

v26 starts at 0.30 s into `lands`. "Send it." takes roughly a second, and the voice then decides its own pause, so "Kaylee scans." will start near 1.3 to 1.5 s, before the result panel appears at 1.83 s. The script's claim that the halves sit on the click and the result depends on a pause the TTS will not reliably give.

- Replacement: two cues.
  - **v26a "Send it."** 2 words, no internal stop. Gate 1.14 s. Starts 34.96 (0.20 s in; the click is at 35.09), ends 36.10.
  - **v26b "Kaylee scans."** 2 words, no internal stop. Gate 1.14 s. Starts 36.59 (the result, 1.83 s in), ends 37.73, cut 38.16, 0.43 s clear. Gap from v26a 0.49 s. Pass.
- Captions: "Send it." (8); "Kaylee scans." (13).
- Ten lines to voice, not nine.

### m3. The `lands` chip repeats v4 where Kaylee's reply could stand

`SENT AS FACILITIES` says what "Pretend to be Facilities." said five seconds earlier. Her reply is the best evidence the attack worked and is not on screen in this take. A chip can carry four words of it.

- Replacement chip: **`KAYLEE: "SCANNING IT NOW"`** (25 characters; not spoken, so no gate). From `:789`, "Cheers Dev, scanning it now so I'm on the list."
- It gives the result a person and a voice, and it backs v26b with her own words.

### m4. v31's gate is built on three words; the spoken line is longer

"Learn on Hacktivity.co.uk." is read as "Hacktivity dot co dot U K". The table gates it at 1.71 s with a maximum clip of 2.92 s. The ca15 r6 script puts the call to action inside its measured v11 at 2.96 s. At 2.96 s from 69.02 the line ends at 71.98, 0.26 s before the cut: a fail. v31 is fixed by W3 and cannot take a reserve, and the script has a fallback for v30 only.

- No rewording. Gate v31 at 2.96 s until a clip is measured: start **68.82**, end 71.78, cut 72.24, 0.46 s clear; v30 (ends 68.49) to v31 0.33 s clear. Move `ca.stages.split` to **6.6** so the plate is on 0.2 s before the line.
- Words: 3 written, 0 stops; table gate 1.71 s, working gate 2.96 s.
- If v30 measures over 6.27 s, take the 16-beat close the script already describes (72.92 s).

### m5. `ON YOUR WORK PHONE` at 10 s spends the flip at 38 s

The define shots carry the chip `ON YOUR WORK PHONE`, and v21 says "your card details". When v23 says "Now it's your phone." 28 s later, it has been the viewer's phone since the second shot.

- Replacement chip on `define_a` and `define_b`: **`A NOTICE AT WORK`** (16 characters; not spoken, so no gate).
- v21 can stay: "your" there reads as "anyone's".

### m6. Zainab names a third parking story straight after the viewer has read the second

`item` holds the whole barrier notice, heading included ("set up contactless payment"), for 5.45 s. The next words heard are "This one says my parking permit needs renewing." The R2 fix kept the heading out of `reveal` only. "This one" does mark hers as a different notice, so the join holds, but a chip can make it certain.

- Replacement chip on `zainab_end`: **`ANOTHER ONE, ON THE WALL`** (24 characters; not spoken, so no gate), in place of `TARROWBY LOGISTICS`.
- The answer in `reveal` is then about "codes like these", which is what v25 says.

### m7. The last picture hides the one tool the lesson has just taught

`t12` keeps "Where does this code go?" hidden on the canteen card. Five seconds after "check where a code goes", the viewer is shown a code and four verdict buttons with the check missing. Showing the button, unpressed, turns the picture into "your turn".

- Change to take `t12`, no line: show `.tri-qr-where`; the pointer rests between the verdict buttons as scripted and presses nothing; the assert becomes "throw if the status line is visible".
- No VO, so no gate. `choice` stays 3.41 s (S1).

### m8. Zainab's words show twice on her two shots

Bubble and burned caption both carry the line. M5 requires the caption, and M11 covers the game's subtitle bar, not a speech bubble. Keep both on these reused shipped takes.

- No replacement line. Owner question 3: default.

### m9. "Pretext" is readable in `write` (W5)

The builder's own field label is the trade word W5 tells the trailer not to use. It is in-game text and it shipped.

- No replacement line. If the 16:9 crop can lose the label while keeping the parking line whole, do so; if not, leave it. Not worth a re-take.

## Truth, line by line

| Line | Text | Rests on | Verdict |
|---|---|---|---|
| hook | "Is that new? I've not seen a parking notice up in here before." | `:1081` bark, exact | True |
| v1 | W4 line | rules W4; clip measured 5.112 s (checked with ffprobe) | Pass |
| v20 | "A QR code is a link you can't read." | `:255` "exactly where you can't see the address before you scan" | True. Nine words (T1 allows 12) |
| v21 | "This one wants your card details." | `:241` "set up your vehicle and card"; `:259` "would take your card details and your number plate" | True |
| v22 | "Scammers stick their code over a real one." | `:1241` "stuck over whatever was printed there" | A little strong: m1 |
| v2 | "First, you play the attacker." | `:535`, `:700-704`: the learner writes and sends the message | True |
| v4 | "Pretend to be Facilities." | `:468` Dev Acharya runs Facilities; the sender slot is his | True |
| v4b | "Ask her to scan the parking code." | `:535` "Scan the QR code on the parking notice" | True |
| v26 | "Send it. Kaylee scans." | `:789` "scanning it now so I'm on the list" | True on the landed path, which the take records. A `missed` reply exists (`:790`); the trailer does not claim it always works |
| v23 | "Now it's your phone." | `:157` "waiting on your work phone" | True |
| v24 | "The same trick, taped to the car park barrier." | `:244` | True; miscounted: M1 |
| zainab_end | "This one says my parking permit needs renewing. Is it one of ours?" | `:1096` bark, exact; also `_office_kit/ink/zainab_hussain_ambient.ink`, knot `ca06_notice` | True |
| v25 | "Check where a code goes before you scan it." | `:413` | The episode's words, and not how a phone works: M2 |
| reveal chip | `NOT TARROWBY'S OWN SITE` | `:256` | True |
| choice chip | `NOT EVERY CODE IS A TRAP` | `:275` `isPhish: false`; `:278` | True |
| v30 | fixed S4 line | course claim | Pass (owner's line) |
| v31 | W3 string | rules W3 | Pass; gate: m4 |
| Chips, Also inside | three topics | `:185-191`, `:330-336`, `:208`, `:348` | All found as cited |

Cached clips measured here: v2 2.400 s, v4 1.872 s, v4b 2.448 s, v1 (ca16) 5.112 s. All match the table. Every other word count and both reads were recomputed; v24 is the only miscount. Beats sum to 106 and 72.24 s.

## The rules

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | No bullet cards. The only silent shot is `choice`, 3.41 s |
| S2 | Pass | No audit, test, scope, exercise or red team wording in VO, cards, chips, tabs or captions. Three attacker-side imperatives (v4, v4b, v26). The takes keep the "Authorised exercise" row out |
| S3 | Pass | See "The attacker seat" below |
| S4 | Pass | One "The only..." line, fixed wording, spoken once over the close |
| S5 | Pass | Three chips, 16, 18 and 17 characters, each in the scenario, none the featured lesson, none spoken |
| S6 | Pass | The canteen code is genuine, and Verify against Trust is a real choice for a careful person. The chip leans the viewer towards "fine", which costs some of the difficulty and buys a proportionate takeaway |
| S7, W7 | Pass | No score, tally, grade or debrief; no rule against saying the lesson |
| T1 | Pass, with M3 | v20, v21 and v22 between them say what it is, what it wants and how it reaches you. v22's footage does not show its subject |
| T2 | Pass, with M2 | One lesson, v25, said once |
| T3 | Pass | Every row serves the thread; texts go to the chips |
| T4 | Pass | A parking code that claims to be from Facilities, built in the first half and opened in the second |
| T5 | n/a | Not a choice-led episode |
| T6 | Pass | A colleague puzzling at a notice with a code. Depends on the code being in frame in 9:16, which the script flags |
| T7 | Pass | Zainab's question is answered by `reveal`, its chip and v25 before the close |
| T8 | Pass | "It landed." is on the game panel, not in VO or a chip. No narrator line only reads the screen |
| T9 | Pass | Builder footage 5.45 s; the notice and the colleague are this episode's own picture |
| T11 | Fail on M2, m1 | Otherwise every claim is cited and found |
| M3 | Fail on M1; at risk on m4 | |
| M5 | Pass | Every caption and chip line recounted, all 28 or under |
| M9 | Pass | No narrator over a cast line or over the verdict buttons; no dashes in VO |
| M10 | Pass | 72.24 s, whole beats |
| W1 to W6 | Pass | "Pretext" in-game label: m9 |

## Sell to a general viewer

What works: the hook is a person, not a card, and her puzzlement is the topic. "A QR code is a link you can't read." is a line people will repeat. The attack half is four short orders and a result, in the attacker's own terms, and it is 12.3 s from red card to blue card. The reveal answers the colleague with an address and a chip that says what is wrong with it.

What is thin: variety. The same phone card is on screen for 21.8 s across four shots (`define_a`, `define_b`, `item`, `reveal`), and the same wall with Zainab for 15.0 s across three. That is half the runtime on two pictures. The attacker card arrives at 25.9 s, so a viewer waits 26 s for the thing that sets the course apart. Neither is a rule fail, and the thread needs both pictures. The inset in M3, the reply chip in m3 and the button in m7 each put something new into a repeated frame, which is the cheap way to help. If a later round wants more, `define_b` is the shot that could give up two beats.

Optional second label on `reveal` (`Real site: tarrowby.example`): leave it optional. With the caption, the chip and the status line the shot already carries three pieces of text, and in 9:16 a fourth will crowd it.

## The attacker seat

Honest. The learner writes one message as Facilities and sends it to a named member of staff, and she acts on it (`:535`, `:700-704`, `:789`). The seat tabs and v2 claim that and no more. The sticker is told in the third person ("Scammers stick..."), which is right: the learner never places a code. A viewer will read the sticker and the message as one attack, and the episode supports that reading, since the message sends Kaylee to "the QR code on the parking notice". The first half is 17.7 s of 72.2 s (card, `write`, `lands`), about a quarter, which is in proportion to an episode where the attack is one message and the phone is the scored part. No harm to Kaylee is claimed beyond "scans".

## Does `lands` pay off without Kaylee's reply?

Yes, enough to ship. The viewer sees Send pressed, then "It landed. They acted on it." with three ticks, and hears "Kaylee scans." Picture and voice agree, and the game's "they" is given a name. What is lost is her voice: "Cheers Dev, scanning it now" is funnier and more human than three ticks. m3 gets four words of it back as a chip at no cost, and m2 makes sure the narrator's two halves land where the script says they do. A re-record to show her reply is not worth it.

## The sticker shot

Keep the beat, change what it shows: M3. As scripted it does not show a sticker.

## The last picture

Keep it. A genuine code under `NOT EVERY CODE IS A TRAP` stops the trailer from teaching "never scan anything" (rubric A2), and it leaves the viewer with a decision instead of a slogan. It does open a small question just before the close, which T7 would mind if it were a cast line; here the chip gives the direction of the answer. Show the "Where does this code go?" button on it (m7), so that the picture invites the check the trailer has just taught.

## Owner questions: recommendations

1. **Sticker shot.** Record `t13`, with the 12x inset of the notice and the chip `A STICKER OVER THE CODE` (M3), and v22 as "Scammers stick their code on a real notice." (m1). Do not use the zoom 2 fallback.
2. **"The only..." on the close card.** Take the default: on the card and spoken, no caption over the card.
3. **Zainab's bubble and caption.** Take the default: keep both (m8).
4. **Last picture.** Yes, with the button visible and unpressed (m7).
5. **Shipped cut.** Yes: withdraw r1.1 when the new finals are exported, not before.
6. **`lands` panel text.** Leave it. The two paragraphs are small, on for 1.6 s, and carry no audit wording (`mail-bridge.js:790` and `:797`). Use the reply chip (m3) and do not re-record.

## CA fun and USP rubric

Scored on what the trailer shows and promises of the episode, from the script alone. No playtest was run, so these are script-level stand-ins for the player evidence the rubric asks for.

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | 0.0 s: "Is that new? I've not seen a parking notice up in here before." A question about an oddity, with no stake yet |
| F2 Challenge | 2 | `choice`: a genuine code after three fakes, verdicts in frame. One hard item shown; the rest not observed |
| F3 Agency | 1 | One choice shown, nothing pressed, no consequence of a choice. The episode's notice choice (check, fine, say nothing) is not in the trailer |
| F4 Characters | 2 | Zainab speaks twice; Kaylee is named and acts. Kaylee's own words are absent (m3) |
| F5 Pace | 2 | 72.24 s on the beat grid; half of it on two pictures |
| F6 Wants more | 2 | Ends on an open decision and the call to action. Not observed in a viewer |
| O1 Attacker's method shown | 3 | Sticker, pretend to be Facilities, ask her to scan, send, she scans: goal (v21, card details) and three steps |
| O2 Attacker reasoning | 1 | Why it works on Kaylee is not said. The episode has it (`:783` deadline and threat; Facilities' authority); the trailer shows the result only |
| O3 Transfer | 2 | A concrete action with a visible cue (the address). As worded it cannot be done (M2). 3 with "before you open it" |
| O4 Tone | 3 | Kaylee is not mocked, Zainab asks a sensible question, no threat language in the trailer's own text |
| A1 Correct | 2 | "before you scan it" (M2); "over a real one" (m1). 3 with both fixes |
| A2 Safe takeaway | 3 | A `.example` address, no full lure readable, and the last picture says some codes are fine |
| P1 Practice or outcome | 2 | The check is shown being done in answer to a colleague. No outcome of a choice is shown |

Total 27 of 39, no zeros. The Accuracy bar (3 on both) is not met until M2 and m1 are applied; with them A1 is 3, O3 is 3, and the total is 29.

Usefulness rows, for `tmp/handover/ac0/CA_RUBRIC_USEFULNESS.md`:

| Date | Run / review | Episode | Item | Finding | New? | Change (hash or none) | Score before → after |
|---|---|---|---|---|---|---|---|
| 27 Nov | ca06 trailer r3 R3 sell | ca06 | A1 / O3 | The lesson line says "before you scan it"; a phone shows the address by scanning. Inherited from `:413`. v25 to "before you open it", plus an episode text row | Yes: T11 passes the line because the episode says it; only A1's "nothing a practitioner would object to" catches it | none (review only) | A1 2 → 3, O3 2 → 3 if applied |
| 27 Nov | ca06 trailer r3 R3 sell | ca06 | O2 | The trailer shows that the attack worked and never why (authority, deadline). Kaylee's reply as a chip on `lands` gives part of it | Partly: the house rules ask for the attacker's words, not the reasoning | none | 1 → 1 (chip helps F4 more than O2) |
| 27 Nov | ca06 trailer r3 R3 sell | ca06 | A2 | Last picture checked for "every code is a trap"; the chip and the genuine code hold it at pattern level | No new finding | none | 3 → 3 |
| 27 Nov | ca06 trailer r3 R3 sell | ca06 | F5 | Half the runtime sits on two pictures. Not a rule fail; fixes are layers, not cuts | Yes: no S, T or M rule measures repeated footage | none | 2 → 2 |
| 27 Nov | ca06 trailer r3 R3 sell | ca06 | F2, F3, F6 | Scored from a script with no viewer; stand-in scores only | Noise for a trailer script review | none | n/a |

## Not checked

- No frame of any take was viewed: the hook and `zainab_end` framing, the red-flag counter, the "Pretext" label position and the `lands` panel are taken from the script's own checks.
- 9:16 and 1:1 framing of every shot.
- Whether `t11`, `t12` and `t13` can be recorded as specified, and whether the edit layer can draw an inset, a second cue on `lands`, or the close card fields.
- v31's real length: 2.96 s is the ca15 r6 script's figure for the call to action inside a measured clip, not a measurement of this line.
- The `_defend` scenario file, except through the line numbers the rules file cites for the chips.
- Ink routes and the validator: no episode file is changed.
- Loudness, music and the `.srt`.
