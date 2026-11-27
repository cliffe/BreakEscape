# ca06 trailer script r5: review R5, delta sell and truth

27 Nov 2026. Delta review of `docs/video/scripts/ca06_trailer_script_r5.md` (commit fe4622e5d) against r4 (d5227ce1d), the R4 sell findings (`ca06_trailer_script_r4_review_R4_sell.md`), `docs/video/recipes/ca-trailer-rules.md` (M1 to M18) and the cited game files. The script is not edited. Line numbers are `scenarios/ca06_texts_and_qr/scenario.json.erb` unless another file is named.

**Counts: 0 Blocker, 0 Major, 5 minor.**

Assumptions: the r5 beats, shots and narrator lines are unchanged from r4 (the script says so; I read the changed lines, not every beat again). The fixed line and CTA are present in v30 and v31 as specified, and there is no audit or authorised-test framing in anything the viewer sees or hears. Rubric scores are script-level stand-ins; nothing was played or viewed.

## Verdict

All five R4 sell findings are fixed or validly answered. The new parts are true to the game: Kaylee's reply is quoted from `:789`, the inset mechanism exists in `CaInset.tsx`, and the limits (28 for chips, 20 for labels) are met. The sell weaknesses left are small. The inset label says nothing the picture does not, the 4x inset is only a 2x gain over the frame, and the black strip in the hook is still accepted by default.

## R4 sell findings, one by one

| R4 finding | Fixed? | What I checked |
|---|---|---|
| m1 chip on from the first frame, window keyed to the result | Yes | Chip is now `HER REPLY: "SCANNING IT NOW"` as a timed `seat.chips` entry from 1.74 s to the shot end, with no plain chip, so the unsent form carries nothing. Window is cut from `frame:send` minus 0.40 s and the take throws if the result is more than 0.15 s after the click. The wording is Kaylee's landed reply, `:789` "Cheers Dev, scanning it now so I'm on the list." The chip is 28 characters, at the limit. `CaSeats.tsx:23` supports `seat.chips [{from,to,text}]` |
| m2 assert lists two phrases | Partly | Now `/red.?team\|authoris\|in scope\|scope note\|exercise\|engagement\|pen.?test\|assessment/i` over the whole page, with an `In scope` hide on `t02` and a by-eye read of the `write` frame. Better, but see m4 below: three of S2's words are missing and "authorised" is spelt one way |
| m3 owner question 1 lacks the cost of "no" | Yes | Question 1 states both costs: "scan" means re-voice v25 alone, "open" means an episode edit at `:413` and its audio |
| m4 citation drift | Yes | Now `public/break_escape/js/minigames/mail-client/mail-reader.js:264`. The "Back to list" button is created there |
| m5 `item` repeats the card | Valid answer | No change, kept as the T4 "same trick" beat. Showing the "Seen:" line would un-hide text T8 hides on purpose |

## New parts

| Part | Verdict | Notes |
|---|---|---|
| Inset label `THE SAME NOTICE` (15) | True, sells little | See m1 |
| Inset at 4x of the take frame (replaces the 12x sprite inset) | True to M15 and the mechanism | `CaInset.tsx` takes a rectangle of the take's own frame, integer scale, label tab. See m2 |
| Reply chip `HER REPLY: "SCANNING IT NOW"` | True and sells | Gives Kaylee a voice at the moment v26b says "Kaylee scans." The game's own paragraph under the result, "Their reply is on its way" (`mail-bridge.js:790`), stays on screen, so chip and panel agree: the reply arrives 1.2 s after the panel says it is coming. Chip shows for 1.67 s, enough for 28 pixel-font characters |
| Owner question 4, black strip in the hook | Honest, default is weak | See m3 |
| Wide scope-word assert | True to the scenario | `scopeNote` `:365`, mail body `:616-617`, `pretext-card.js:153` and `intel-board-minigame.js:164` are the right places. See m4 |
| Fixed line and CTA | Pass | v30 "The only security awareness training where you play the attacker first." and v31 "Learn on Hacktivity.co.uk." with `onCard: "hide"` and the 17-beat close. No audit or authorised-test wording is voiced or shown |

## Majors

None.

## Minors

### m1. The inset label `THE SAME NOTICE` adds nothing the viewer cannot see

The inset sits beside the notice it magnifies, so "same notice" tells nobody anything, and it can be read as "the same one as the hook", which is a different claim. The chip `A STICKER OVER THE CODE` already names the thing. Fix: label it with what the inset is for, `STICKER, UP CLOSE` (17) or `UP CLOSE` (8), both inside the 20-character limit. Keep the chip as is.

### m2. The 4x take-frame inset is only a 2x gain, and "reads as a sticker" is still unproven

Notice in the frame is 84 x 112 px at zoom 2 and 168 x 224 in the inset (2x); 9:16 gains 2.4x. R4's 12x sprite inset was a bigger reveal, but the script is right that the mechanism has no sprite source. The sticker is about 126 px wide in the inset against about 63 px in the frame. That may be enough, or may look like a bigger version of a yellow patch. Two parts are unproven: that the sticker reads as laid over a notice, and that a 192 x 256 inset fits clear of both characters, the caption band and the chip in the 540 px 9:16 window (about 36% of its width). Fix: make the dry-run pass test explicit, "a viewer shown the inset frame alone, with the chip covered, can say the yellow square is on top of the poster". If it fails in an aspect, go to the zoom 3 fallback for that aspect as written. The take sprite is drawn at about 2.6x, not a whole number; the script says so, and it is acceptable under M15 because the integer scale is on the frame.

### m3. Owner question 4: the default accepts black in the hook's last second at 9:16 and 1:1

Up to 82 px of 540 (15%) of the frame goes black in the last second of the first shot, and the 16:9 shipped cut already did the same. A trailer's first four seconds are its best-watched; a black wedge on the left reads as a fault. The script's other option (drop the hook at 9:16 and 1:1) takes the cut under the 70 s floor. A third option is not listed: keep the 540 px window inside the room by letting its left edge track the wall once the wall passes x 655 (a pan of about 83 px over 4 s; the wall is at 615 at the start and 738 at the end, the notice at 783 to 825 and the bubble edge at 1187 stay inside a 738 to 1278 window). Add it as option C to the question. It needs a CA0 ruling because M1 forbids push-ins but is silent on pans. Until then, keep the default but make the review-still check of the first and last hook frame a condition, not an afterthought.

### m4. The scope assert is wider but still short of S2, and spells only one variant

The pattern omits `audit` and a bare `scope`, which S2 lists, and it matches "authoris" only, so "authorized" would pass. Fix: add `audit`, `\bscope\b` and `authori[sz]` to the pattern. "booked" and bare "test" are too noisy to add; say so. The throw is the point (a false positive stops a take, which is cheap), so a wider pattern costs nothing. The reused takes `t07` and `t08` (hook and `zainab_end`) are not asserted; they show a wall and a colleague, not the mail panel, so a by-eye look at their first and last frames is enough.

### m5. The chip `HER REPLY: "SCANNING IT NOW"` has no slack

It is exactly 28 characters, and the script says any rewording must be recounted. That is correct, but a render-time font change would clip it. Fix: a shorter fallback in the edit notes, `HER REPLY: "SCANNING NOW"` (25), so the swap is ready if the render clips it. The meaning is the same and the quote still comes from `:789`.

## The rules, delta only

| Rule | Result | Note |
|---|---|---|
| M1 | Pass | Inset scale 4 is whole; the shot zooms stay 2 and 1.6875. Hook pan idea in m3 is a proposal, not in the script |
| M5 | Pass | Chip 28, label 15, sticker chip 23 |
| M12 | Pass | Cast captions unchanged |
| M13 | Pass | v30 and v31 carry `onCard: "hide"` with explicit `ca.timing` and a probe run |
| M15 | Pass | Inset is a rectangle of the take's own frame, integer scale, labelled, nothing drawn that the game does not |
| M16 | Pass | Fixed line and CTA as specified |
| M18 | Not verified | Inset placement against the caption footprint is a dry-run check (m2) |

## Sell to a general viewer

The first half is better than r4: a colleague with words (the reply chip) and a sticker with a close-up. The attacker half is still four short orders and a result, and the same phone card still runs for 21.8 s. Nothing in the delta makes that worse, and I would not move the beat table.

## CA fun and USP rubric

Scored from the script alone on the 13 items in `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md` (the brief says 12; the file has 13).

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | Zainab's "Is that new?" at 0.0 s; black strip at the end of the hook is m3 |
| F2 Challenge | 2 | `choice`: a genuine code with the check on offer |
| F3 Agency | 2 | `write` to `lands`: you write, send, and a result follows |
| F4 Characters | 3 | Kaylee now has her own quoted reply on screen (was 2 in R4) |
| F5 Pace | 2 | 73.60 s on the grid, half on two pictures |
| F6 Wants more | 2 | Ends on an open decision and the CTA; not observed in a viewer |
| O1 Attacker's method shown | 3 | Sticker, pretend to be Facilities, ask her to scan, send, she scans |
| O2 Attacker reasoning | 1 | Why it works on Kaylee still not said; unchanged |
| O3 Transfer | 3 | v25 "before you open it", with the address read on screen |
| O4 Tone | 3 | Kaylee is not mocked |
| A1 Correct | 3 | Chip quotes `:789`; `mail-bridge.js:790` and `mail-reader.js:264` match |
| A2 Safe takeaway | 3 | `.example` addresses; the last picture is a genuine code |
| P1 Practice or outcome | 2 | The check is shown being done; the choice at the end is left open |

Total 31 of 39 (R4: 30), no zeros. The Accuracy bar is met. O2 is the one low score and is not a rule fail.

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 Early hook | yes | Sent me to the hook's last frames, where the black strip is (m3); no S or T rule measures it |
| F2 Challenge | no | Nothing in the delta touched `choice` |
| F3 Agency | partly | Checked the click-to-result window fix again; already covered by the timing review |
| F4 Characters | yes | Made me judge whether the reply chip gives Kaylee a voice (it does) and whether the label adds anything (m1) |
| F5 Pace | partly | Repeated frames named again; no new finding |
| F6 Wants more | no | Cannot be scored without a viewer |
| O1 Attacker's method shown | partly | Confirmed the sticker beat still carries the first step |
| O2 Attacker reasoning | partly | Still the only item that notes the reason it works is not shown; raised in R3 and R4 |
| O3 Transfer | no | Unchanged this round |
| O4 Tone | no | Nothing in the delta touched tone |
| A1 Correct | yes | Prompted the line-by-line check of `:789`, `:790`, `:264` and the chip quote |
| A2 Safe takeaway | no | Unchanged |
| P1 Practice or outcome | no | Unchanged |

Usefulness rows, for `tmp/handover/ac0/CA_RUBRIC_USEFULNESS.md`:

| Date | Run / review | Episode | Item | Finding | New? | Change (hash or none) | Score before → after |
|---|---|---|---|---|---|---|---|
| 27 Nov | ca06 trailer r5 R5 sell | ca06 | F4 | Reply chip gives Kaylee a quoted voice; inset label adds nothing (m1) | Yes: the label point | none | 2 → 3 |
| 27 Nov | ca06 trailer r5 R5 sell | ca06 | F1 | Black strip in the last second of the hook at 9:16 and 1:1 (m3, option C) | Yes | none | 2 → 2 |
| 27 Nov | ca06 trailer r5 R5 sell | ca06 | A1 | Chip quote and three citations verified | No: confirms R4 fixes | none | 3 → 3 |
| 27 Nov | ca06 trailer r5 R5 sell | ca06 | O2 | Why it works on Kaylee still not shown | No: raised in R3 and R4 | none | 1 → 1 |

## Not checked

- No frame of any take or render was viewed; the hook geometry, the inset placement and how the sticker reads at 4x come from the script's own measurements.
- Whether the edit layer starts the timed chip and the inset at the stated seconds in all three aspects (the mechanism exists in `CaSeats.tsx` and `CaInset.tsx`; no render was run).
- No SecGen XML or exploit field guide was opened.
