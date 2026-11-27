# ca06 trailer script r4: review R4, delta sell and truth

27 Nov 2026. Delta review of `docs/video/scripts/ca06_trailer_script_r4.md` (commit d5227ce1d) against `docs/video/scripts/ca06_trailer_script_r3.md`, the R3 dispositions table, the R3 sell findings (`ca06_trailer_script_r3_review_R3_sell.md`), `docs/video/recipes/ca-trailer-rules.md` and `scenarios/ca06_texts_and_qr/scenario.json.erb`. Scope is what changed. The script is not edited. Line numbers are the scenario file unless another file is named.

**Counts: 0 Blocker, 0 Major, 5 minor.**

## Verdict

Every R3 sell finding is fixed in the script, and each fix holds when checked against the scenario, the sprite and the arithmetic. The story is the same one: a QR code hides its address, a scammer's code goes on a notice, you send a colleague to one, one turns up for you, the phone shows where it goes. The first-half beats now each carry something the viewer can see: the inset gives the sticker a face, the reply chip gives Kaylee a voice, and the unpressed button on the last picture makes it a "your turn". The five minors below are things the dry run or the edit layer will settle; none changes the beat table or a spoken line.

## R3 sell findings, one by one

| R3 finding | Fixed? | What I checked |
|---|---|---|
| M1 v24 miscounted | Yes | "Same trick, taped to the car park barrier." is eight words with one stop. Rate 4.56 s, stops 4.26 s, governs 4.56 s. Starts 41.77, ends 46.33, cut 47.02, 0.69 s clear. Caption 20 / 21. The reserve ("The same trick, on the barrier.", 6 words, 1 stop, 3.42 s, ends 45.19) and its caption (15 / 15) recount correctly |
| M2 "before you scan it" | Yes, as the default | v25 is "Check where a code goes before you open it." (9 words, 5.13 s, 0.80 s clear, caption 23 / 19). Episode row 6 asks for `:413` to change and `:157` to gain a line; both quotes match the file. Owner question 1 keeps the "scan" alternative with its own caption count. The trailer says something the episode does not yet say; the script states this and the T11 reasoning (the picture shows the address read and nothing opened) |
| M3 sticker not visible | Yes, with fallbacks | `t13` plus a 12x inset of `aw_notice_qr_parking1.png`, chip `A STICKER OVER THE CODE` (23). I upscaled the sprite 12x: blue header, grey text bar, and a yellow panel carrying the code over the lower half. It reads as a sticker over a notice, and the chip says so. M15 allows the inset. The edit lists already use `insets` with `src`, `label` and per-aspect `at` (`ca00_trailer_r1.json:340`), so the mechanism exists; a sprite file as the source and a start time are the unproven parts, and the script says so. The zoom 2 fallback is gone |
| m1 "over a real one" | Yes | v22 is "Scammers stick their code on a real notice." (8 words, 4.56 s, 0.69 s clear). `:1241` says "A printed notice about staff parking permits. The code is on a sticker, stuck over whatever was printed there." |
| m2 one cue, two moments | Yes, see m1 below for one gap | v26a and v26b are separate cues. Gates recomputed: v26a 34.86 to 36.00, v26b 36.50 to 37.64, gap between 0.50 s, cut gap 0.52 s (the table says 0.53, a rounding of the beat time). 14 lines, 10 to voice, 4 cached: counted |
| m3 chip repeats v4 | Yes | `KAYLEE: "SCANNING IT NOW"` (25 counted) from `:789`, "Cheers Dev, scanning it now so I'm on the list." |
| m4 v31 gate | Yes | Working gate 2.96 s on a 17-beat close: v30 at +1.2 (63.22) ends 69.49; split 7.8 (69.82); v31 at +8.0 (70.02) ends 72.98; cut 73.60. All recomputed. v30 maximum 6.50 s leaves exactly 0.30 s before v31. The 9:16 and 1:1 timing and the fallbacks are the timing reviewer's ground |
| m5 `ON YOUR WORK PHONE` | Yes | Define chips are `A NOTICE AT WORK` (16) |
| m6 third parking story | Yes | `zainab_end` chip is `ANOTHER ONE, ON THE WALL` (24) |
| m7 last picture hides the check | Yes | `t12` shows `.tri-qr-where`, unpressed, with an assert that throws if the status line shows. The button text is "Where does this code go?" (`triage-kinds.js:553`) and the status prefix "This would have gone to: " (`inbox-triage-minigame.js:272`) |
| m8, m9 | Kept as recommended | Zainab's bubble and caption both stay (M12 allows it); "Pretext" cropped only if free |

Arithmetic across the delta: beats 6+9+9+6+8+5+8+5+5+8+8+9+5+17 = 108, 108 x 0.68151 = 73.60 s, all fourteen shot starts recomputed and matching. Every caption and chip count in the script was recounted and holds (the 28-character cap is met, longest 27). Word counts for all fourteen narrator lines recounted; no miscount this round.

Truth lines newly checked: `:241` (card and number plate wording), `:244` (barrier), `:255` and `:256` (the address and tarrowby.example), `:421` ("The sticker came down"), `:535` (the ask), `:668` (Tarrowby's own YardPass notice), `:789` (the reply), `:1081` and `:1096` (both Zainab barks, exact), `:1241`. The `t13` seed: Zainab's first bark (`:1075-1081`) is gated on `kit_ca06_out` and `kit_quiet` only, and `kit_ca06_out` is set by the `episode_step_away` mapping (`:934-940`) that the Look up click fires, so seeding `kit_ca06_notice_choice=silent` leaves the first line and the notice in place and removes only the lines gated on an empty choice (`:1093`, `:1102`, `:1155`). The script's reading of the mappings is right.

## Majors

None.

## Minors

### m1. The `lands` chip is on from the first frame, and the `lands` window is keyed to the wrong mark

Two linked gaps in the same shot.

- **Chip timing.** The chip `KAYLEE: "SCANNING IT NOW"` is meant to start with v26b at 1.74 s, but "otherwise on for the whole shot". For the first 0.4 s the viewer sees the compose form with Send unpressed and a chip saying Kaylee is already scanning. The game's own paragraph under "It landed." also says "Their reply is on its way" (`mail-bridge.js:790`), so a muted viewer reads a reply the screen says has not come. Fix: if the edit layer cannot start a chip late, drop the chip on this shot rather than run it whole, and keep the caption "Kaylee scans." If it can, word it as hers: **`HER REPLY: "SCANNING IT NOW"`** (24 characters; not spoken, so no gate). That also stops the chip and the v26b caption reading as the same words.
- **Window keyed to the result.** `lands` opens at `frame:result-shown` minus 0.42 s, which puts the result at 0.42 s. The table then puts the Send click "about 0.4 s in" and says the result "follows at once". v26a is placed 0.30 s before the click, so it depends on the click, not the result. The click-to-result latency has never been measured on this panel (the old take showed the result from 0.3 s with a different in point). If the latency is 0.2 s, the click falls 0.2 s before the shot opens and "Send it." has nothing to sit on. Fix: key the window to the `send` mark (in = `send` minus 0.40 s, out = in + 3.41 s), mark `frame:result-shown`, and have the take throw if the result is more than 0.15 s after the click. The edit-only fallback already drops v26a, so nothing else moves.

### m2. The take assert looks for two phrases; S2's list is longer

The `t02` and `t11` asserts throw on `/red.?team/i` and "Authorised exercise". S2's check also lists audit, authoris, booked, test, scope, pen test, exercise, engagement and assessment. `scopeNote` (`:365`, "Authorised exercise ... In scope: ...") is drawn by the brief panel and the pretext card (`pretext-card.js:153`, `intel-board-minigame.js:164`), and the seeded mail body at `:617` has "In scope". The script hides the mail row and the sender row but a frame in the `write` window could still catch a stray scope line if a panel is open behind the mail client. Fix: widen the assert on visible text in every take to `/red.?team|authoris|in scope|scope note|exercise|engagement|pen.?test|assessment/i`, and look at the `write` dry-run frame for any of them. It costs nothing and protects S2 from a layout surprise.

### m3. Row 6 changes an episode line the trailer already speaks against, and the default does not say what happens if the owner says no

Default for owner question 1 is "open", so the shipped trailer would say "before you open it" while `:413` says "before you would scan it". The script gives the swap (caption 23 / 19) but not what the dry run or the voicing batch should do about the already-requested episode edit if the owner answers late. Fix: add one line to question 1, "If the answer is 'scan', re-voice v25 only; no other line, gate or shot changes", so the cost of the other branch is on the page.

### m4. One source citation has drifted

The script cites `mail-reader.js:262` for the "Back to list" button. The button is created at `public/break_escape/js/minigames/mail-client/mail-reader.js:264`, and the path in the script has no directory, so a reader cannot find it by the name alone. Fix: cite the full path and `:264`. Every other `file:line` I checked matches.

### m5. `item` repeats `define_b`'s words for a third viewing of the same card

`define_b` crops the heading and body, `item` shows the whole notice, and `reveal` shows the card again with the button. The only new thing in `item` is the location, and that is in the narrator line, not the picture ("Tarrowby Facilities" and `10:20 · STAFF CAR PARK` are the only on-screen additions). It is a deliberate T4 beat ("same trick") and the card is the trailer's one repeatable picture, so this is a preference, not a fault. If a later round wants a fresher picture there, the notice location from `:244` ("Taped to the barrier at the staff car park entrance") is already in the card's data: if the take can show the "Seen:" location line, the picture would carry the barrier and v24 could drop to the shorter reserve. That means un-hiding a line the script hides on purpose (T8), so it is only worth it if the dry-run frame looks flat. No change needed now.

## The rules, delta only

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | Silent shot is `choice` at 3.41 s, under 4 s |
| S2 | Pass, with m2 | No audit, test, scope, exercise or red team wording in VO, cards, chips, tabs, captions or the inset. Attacker-side imperatives: v4, v4b, v26a |
| S3 | Pass | The learner writes and sends one message to a named member of staff (`:535`, `:700-705`, `:789`); the sticker is told in the third person |
| S4 | Pass | One "The only..." line, the fixed wording, on the card and spoken once |
| S5 | Pass | Three chips, 16, 18 and 17 characters, each cited |
| S6 | Pass | `choice` is the genuine canteen code (`:275`, `:278`), with the check and the four verdicts in frame |
| S7, W7 | Pass | No tally or grade; nothing forbids saying the lesson |
| T1, T2, T3, T4, T7, T8, T9 | Pass | One lesson (v25) said once; the colleague's question is answered by `reveal`; builder footage 5.45 s |
| T11 | Pass | The one new gap, "open" against `:413`, is stated and logged (row 6, owner question 1) |
| M3 | Pass | Recomputed for every line; v21 and v4 sit under 0.50 s gap and the script has a reserve or a measured clip for each |
| M5, M6, M7 | Pass | Counts recounted |
| M9 | Pass | No narrator over a cast line; hook and `zainab_end` ends are 0.52 s and 0.51 s clear |
| M10 | Pass | 73.60 s, whole beats |
| M12 | Pass | `onCard: "hide"` on v2 and v23. v23's words equal its card title. v2 says "First, you play the attacker." against the card "You play the attacker"; the audio and `.srt` keep "First", and v23's card covers the second seat |
| M13, M14, M15 | Pass | Explicit `ca.timing`, wordmark, 1:1 `mark_y`; source windows stated; the inset is an integer scale of a game sprite with a label |
| W1 to W6 | Pass | "Pretext" is the in-game label and is cropped only if free |

## Sell to a general viewer

What works, and is better than R3: the first half now has a person (Kaylee) with words, the sticker has a face, and the last picture asks "your turn" with the tool in view. The attacker half is still four short orders and a result in the attacker's terms, 12.3 s from red card to blue card (25.90 to 38.16). The lesson is still a line people can repeat.

What stays thin, and was already named in R3: the same phone card for 21.8 s across four shots, the same wall for 15.0 s across three, and the attacker card at 25.9 s. The R3 fixes add something new to three of those frames, which is the cheap way to help. I would not change the beat table for this.

## CA fun and USP rubric

Scored from the script alone, on the 13 items in `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md` (R3 also scored 13, out of 39; the brief says 12). No playtest was run, so these are script-level stand-ins.

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | 0.0 s: Zainab, "Is that new? I've not seen a parking notice up in here before." An oddity with no stake yet |
| F2 Challenge | 2 | `choice`: a genuine code with the check and four verdicts in frame; one hard item |
| F3 Agency | 2 | `write` to `lands`: the learner writes, presses Send and a result follows (credited here; R3 scored 1 and did not count the Send). No defender choice is made on screen |
| F4 Characters | 2 | Zainab twice; Kaylee named, acts, and has a quoted reply (m1 on timing) |
| F5 Pace | 2 | 73.60 s on the beat grid; half of it on two pictures |
| F6 Wants more | 2 | Ends on an open decision and the call to action; not observed in a viewer |
| O1 Attacker's method shown | 3 | Sticker, pretend to be Facilities, ask her to scan, send, she scans; goal in v21 |
| O2 Attacker reasoning | 1 | Why it works on Kaylee (a manager's name, a deadline) is not said; the result is shown, the reason is not |
| O3 Transfer | 3 | v25 "before you open it": a concrete action with a visible cue, and the picture shows the address read |
| O4 Tone | 3 | Kaylee is not mocked; Zainab asks a sensible question |
| A1 Correct | 3 | v22 and v25 now follow the episode and the phone; `:1241` and `:241` cited |
| A2 Safe takeaway | 3 | A `.example` address; the last picture says some codes are fine |
| P1 Practice or outcome | 2 | The check is done on screen in answer to a colleague; the choice at the end is left open |

Total 30 of 39, no zeros. R3 was 27, 29 with its fixes. The Accuracy bar (3 on A1 and A2) is met. O2 is the one low score and is not a rule fail.

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 Early hook | partly | Scores the hook, but a trailer has a hook by rule (T6, M-rules); the item added nothing the rules did not |
| F2 Challenge | yes | Made me look at whether `choice` was a hard item; S6 covers the same ground, and the rubric's "no trivial stretches" caught that the code is genuine |
| F3 Agency | partly | Sent me back to `write` and `lands`; the score moved by 1 only because R3 and I credited the Send differently, which is noise between reviewers |
| F4 Characters | yes | Prompted the check that Kaylee has words on screen (m1 chip), where no rule asks for a character voice |
| F5 Pace | partly | The repeated-frames point is only caught here; no S, T or M rule measures it |
| F6 Wants more | no | Cannot be scored without a viewer |
| O1 Attacker's method shown | yes | Forced a count of the attacker's steps (sticker, pretend, ask, send, scan) and a check of each against the episode |
| O2 Attacker reasoning | yes | The only item that notes the trailer shows the attack working and never why; the house rules ask for the attacker's words, not the reasoning |
| O3 Transfer | yes | Caught "before you scan it" in R3 (T11 passed it); confirmed the fix this round |
| O4 Tone | no | Nothing in the delta touched tone |
| A1 Correct | yes | "Nothing a practitioner would object to" is what found "scan" and "over a real one" in R3; this round it confirmed both fixes |
| A2 Safe takeaway | partly | Checked the last picture and the `.example` address; S6 and the `.example` rule already cover it |
| P1 Practice or outcome | partly | Prompted the check that the lesson is shown being done; T2 and the `reveal` shot already say that |

Usefulness rows, for `tmp/handover/ac0/CA_RUBRIC_USEFULNESS.md`:

| Date | Run / review | Episode | Item | Finding | New? | Change (hash or none) | Score before → after |
|---|---|---|---|---|---|---|---|
| 27 Nov | ca06 trailer r4 R4 sell | ca06 | A1 / O3 | R3's "before you scan it" and "over a real one" fixes verified against `:413`, `:1241` and the picture | No new finding; the rubric confirmed the fixes | none (review only) | A1 2 → 3, O3 2 → 3 |
| 27 Nov | ca06 trailer r4 R4 sell | ca06 | F3 / F4 | Kaylee's quoted reply gives a character voice; the chip would run before the Send click if the edit layer cannot time it (m1) | Yes: no rule covers chip timing against the click | none | F4 2 → 2 |
| 27 Nov | ca06 trailer r4 R4 sell | ca06 | O2 | Why it works on Kaylee is still not shown | No: raised in R3 | none | 1 → 1 |
| 27 Nov | ca06 trailer r4 R4 sell | ca06 | F5 | Repeated frames unchanged at 21.8 s and 15.0 s; the new layers help three of them | No: raised in R3 | none | 2 → 2 |
| 27 Nov | ca06 trailer r4 R4 sell | ca06 | F1, F6, O4 | Stand-in scores from a script; nothing in the delta moved them | Noise for a delta review | none | n/a |

## Not checked

- No frame of any take was viewed; the hook and `zainab_end` framing, the `lands` panel and the "Pretext" position are taken from the script's own checks. The only image I looked at is the notice sprite at 12x.
- Whether the edit layer can use a sprite file as an inset source, give a chip a start time, or place the inset clear of the characters in 9:16 and 1:1.
- Whether `t13` records as described (the string seed, the walk time, any proximity prompt), whether `narrowMail(520)` lays out, and the click-to-result latency of the re-recorded `t02`.
- v31's real length (2.96 s is the figure from a ca15 clip, not a measurement of this line).
- Timing and silent-viewing questions, which the R4 timing review covers.
- The `_defend` scenario file, ink routes and the validator: no episode file changed.
