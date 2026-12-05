# ca09 trailer script r2: review R3 (delta: sell, truth, timing)

29 Nov 2026. Delta review of `docs/video/scripts/ca09_trailer_script_r2.md` (commit cd4a4fbd6), covering only the rows of its "Changes since R1/R2" table and anything they break. Owner rulings (t06/t06b CSS hide, 28 px guess list at 2x, Chidi burned caption, red card retitle, f1, wide take for 9:16 list and rows) were not reopened; only checked for correct application. The script is not edited. Nothing was taken, rendered or voiced; no servers or displays touched.

Method: recomputed every cut (5 + n x 60/91.02), every cue, gate end and tail in the Narrator fit table, and the music block against `tools/video/edits/music/quietly_cinematic_75.json` (sections, bars, duration). Read the cited lines only: scn `:264`–`:285`, `:503`, `:530`–`:536`, `:584`–`:590`, `:614`–`:617`; ink `:35`–`:46`. Read the t04 take script, `_ca09.mjs`, the `visible`/`waitVisible`/`mouseClick` helpers in `ca01/_ca01.mjs`, and the triage and mail-reader code and CSS that the t06 spec relies on. Decoded frames in full with burned timestamps (scratchpad `r3/`): t02 35.6–36.3 (guess rows, 10 fps), t02 49.4–49.8 and 52.5–53.0 (flip panel), t02 43.6–43.7 with the inset rectangle drawn on, t04 11.8–17.1 (list column, 10 fps, 54 frames), t05 10.0–10.17 (30 fps) and 14.3–14.8 (bubble). `silencedetect` -40 dB, d 0.2 on t05 and t01. Last packet of t02: 53.000.

## What passed

- **Cuts and beats.** 9+9+6+6+9+9+5+4+5+10+11+7+16 = 106; every cut in the shot table matches 5 + n x 0.6592 to 0.01 s; total 74.875. Every shot's in/out span equals its beat length (topic 5.93, research 3.96, build 5.93, lands 5.93, flip 3.30, chidi 7.25, rows 4.61).
- **Narrator gates.** t1 9 words, 5.13 (cue 11.133, end 16.263, tail 0.60); t2 2.85 (end 19.92, tail 0.90); f1 5 words ("it's" one word), 2.85, cue 36.741, end 39.591, tail 0.346; n5 10 words, 5.70, cue 46.07, end 51.77, tail 0.69; v1 at 5.40 ends 10.512 (0.42); v5 ends 32.901, v6 at 33.21 (0.31); v6 35.586 (1.06); v9 44.334 (1.54); v10 63.489 (0.84); `only` 70.078 against the split 70.656 (0.58); `cta` 74.004 against 74.875 (0.87). M16 ceilings 5.03 and 3.62 hold. No line under 0.3 s.
- **Music.** Edit 0 = track 1.088; edit 5.00 = track 6.088, which is bar 3 (0.814 + 2 x 2.637) and beat m = 9. The edit grid offset from the track's beats is (0.155 − 1.088) mod 0.659196 = 0.3854; the script's 0.3856 (5.00 − 7 beats) differs by 0.2 ms, so every cut is on the track grid (drift over 106 beats under 1 ms). Sections land where claimed: 19.272 → 18.18 (inside `red_card`), 21.909 → 20.82 (the `research` cut, to the millisecond), the 58.826 drop → 57.74–60.37 (Chidi's last words at 58.84, v10 at 59.91), 64.100 → 63.01 (two beats before the close). The track is 172 s, so the edit's end at track 75.96 is well inside it; the fade from 72.375 runs over a loud bar (rms 0.142), so it is needed.
- **t02 topic out.** All four rows read "waiting" through 36.0; Pennington flips to struck-through "did not work" at 36.1. Out 36.00 is clean.
- **t02 flip.** Old guess-list page at 49.5; "Now it's your phone." panel from 49.6, unchanged through 52.9; last frame 53.000. In 49.70, out 53.00 works with one frame to spare. The 02:40 push card and its caption line are in the 2x window.
- **t04 rows.** Row 8 ("A password on a sti…") is hovered 15.8 to 16.9; row 6 at 17.0. Out 16.51 ends on row 8 with 0.49 s before the jump. The shot text "rows 5 to 8" is right (see n1 for small pin drift).
- **t05 Chidi.** Speech 10.657–15.393 and 15.658–16.479 (matches the script). Bubble page 2 is up at 14.6, page 1 at 14.5. In 10.10 is after the earlier burst (ends 10.059); out 17.35 is in silence. Edit times 53.02–58.84 and the page turn at 56.96 are right.
- **Lands inset.** On take 43.6 and 43.7 (after the 14 px shift) the rectangle x 668–1252, y 690–785 holds the whole red row: "The password from RiverReach Angling, tried on the work account / opens the account / One breach of a small site opened the work account." It stops above the buttons. Source text about 14–16 px, so 42–48 px at 3x.
- **Truth.** f1 "Now it's your reused password." rests on scn `:586` ("You watched a reused password open a colleague's account. Here is the other end: your own phone") and `:588` ("Someone has a password of yours, from a breach of a site you forgot you used"); `:589` adds "a reused password is what opens an account". True. t1 matches scn `:616` and ink `:37` ("a reused one is a free way in") almost word for word. n5 is `:280` generalised (see n4). Red card: target `colin` (`:503`), landsOn `work` (`:534`). True.
- **Caption lengths** of changed captions: t1 27/17, f1 13/16, n5 25/17/14, Chidi 24/22 and 28/18, red card 16/13, chip 15. All ≤ 28.
- **S2.** No audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment in any VO, caption, card, chip or tab. The flip window (y 160–700) holds no brief or scope text; the tab strip is above it.
- **The /02:40/ match is safe.** "02:40" occurs only in `e9_push_unstarted` (time `:266`, and its note `:280`, which is not in the row text); the IT desk row is 02:46. `.mail-row` innerText includes `.mail-row-time`, so `mouseClick(page, '.mail-row', /02:40/)` finds row 2.
- **Owner rulings applied.** Red card retitled with t2 `onCard: "hide"`; f1 placed over `flip` with reserve f1r; Chidi burned caption in two cues on the page turn; 9:16 list and rows on the wide takes at 1.6875; inset on `lands`; t06/t06b CSS hide with `visibility`.

## Findings

### B (blocks the render or a take)

**B1. The t06/t06b asserts, written as specified with the house helpers, fail on every run.**
The spec says "after `card-open`, throw if any `.tri-verdict` is visible". The house `visible()` (`ca01/_ca01.mjs:10`) tests `e.offsetParent`, which is non-null for an element with `visibility: hidden` (it still has layout). So with the hide working, `visible(page, '.tri-verdict')` returns true and the take throws. The setup assert ("after the CSS, throw if `.tri-verdicts` or `.tri-progress` has computed visibility other than hidden") runs before Start and before any card exists: `.tri-verdicts` is built only when a card renders (`inbox-triage-minigame.js:720`), so the check either throws on a null element or passes with nothing checked.
Card-open detection is unaffected: t04's `waitVisible(page, '.tri-verdict')` still succeeds through `offsetParent`, so keep it.
Fix (spec text): (a) after `list-up`, require exactly one `.tri-progress` and throw unless `getComputedStyle(el).visibility === 'hidden'`; (b) after `card-open`, require at least one `.tri-verdict` (count > 0) and throw unless every one has computed `visibility === 'hidden'` (it inherits from `.tri-verdicts`); (c) do not use `visible()` for either; (d) log both results as marks (`hide-check-progress`, `hide-check-verdicts`). Say in the spec that `visible()` cannot see a visibility hide.

### M (must fix before voicing)

**M1. v9's "this" still depends on a conditional step: the 02:40 hover alone is too faint, and the gold ring sits on 08:12.**
In t04 (same layout) the pointer hover is a slightly lighter row background and no cursor shows; across 11.8–17.1 it is hard to see at 10 fps. The loud cue on the list is the 3 px gold `:focus-visible` outline (`inbox-triage-minigame.css:331`–`:334`), which `_focusStep()` puts on the first row (`inbox-triage-minigame.js:439`): the 08:12 genuine prompt, in every t04 frame. The t06 spec only says "if the list's focus ring sits on row 1, move it with `.focus()` (no click) and log whether it moved". If it does not move, `list` shows a gold ring on 08:12 while v9 asks "Did you start this sign-in?" and the next shot is 02:40: the R1 m3 fault returns. That is the line's meaning, so it must be settled before t06 runs.
Fix: make the move required. Before the pointer starts towards the row, call `.focus()` on the `.mail-row` matching /02:40/; then assert `document.activeElement` is that row and that its computed `outline-style` is not `none` (the `:focus-visible` ring), and mark `focus-0240`. If it fails, throw (the take is not usable for `list`). Pin `list`'s in point on the first frame where both the ring and the hover are on 02:40, so the ring does not jump inside the shot. The dwell of 4.0 s still leaves 0.7 s over the 3.30 s shot; count from the later of the two.

### m (minor)

**m1. Hiding `.tri-verdicts` leaves the verdict bar's empty box in the card shot.**
The buttons sit inside `.tri-actions.tri-actions-open`, a sticky bar with its own raised background, a 2 px top border and a hard shadow (`inbox-triage-minigame.css:91`–`:100`). With only `.tri-verdicts` hidden, the card shot shows a blank button bar under the card (16:9 window y 130–490 includes it; in t04 the buttons were at y 368–495), where the spec expects "empty space". It reads as a missing control. Fix: add `.triage-client .tri-actions` to the hide rule (still `visibility: hidden`, so nothing reflows) and assert on it as in B1. Same owner ruling, one more selector.

**m2. Pointer park during the card hold puts a hover inside the 16:9 card window.**
"Pointer parked on the list column (x < 815)" hovers whatever row it lands on, and the 16:9 card window (x 712–1352) includes x 712–815 of the list. A lighter row there competes with the selected 02:40 row. Fix: park the pointer on the 02:40 row itself (already `.selected`, gold border), at its left half (x about 560), so any hover is on the row the card belongs to.

**m3. Chidi in point 10.10 has no frame of margin.**
At 30 fps, frame 10.067 still shows the previous bubble ("That's me booted out. Wants a brand new password, of course."); 10.100 is the first frame of page 1. 10.10 x 30 in floating point is 302.99999…, so a renderer that floors frame indices takes frame 302 (10.067) and flashes the old bubble. Fix: in 10.12, out 17.37 (silence to 20.04, so the out is free), or state in the edit list that `in` is rounded to the nearest frame and lint for it. Speech and caption edit times shift by 0.02 s at most; no gate changes.

### n (note)

**n1. Small pin drift, nothing breaks.** t1 tail is 0.60, not 0.61. On t04 the hover is on row 5 from at least 11.8 (not 12.0) to 12.9, row 6 13.0–14.3, row 7 14.4–15.7, row 8 15.8–16.9. The inset note says the struck-through guesses are at output y 444–704; after the 14 px shift (the whole inset period) they are at 416–676. The inset at y 60–345 clears both.

**n2. Hook caption edges.** With d 0.2, sentence 2 starts at take 12.205 (shot 0.10), not 12.29, and ends 14.367. Cue 1 could start at 0.10; harmless as written.

**n3. Sell of f1 and T2.** f1 lands the seat change: "your" turns the viewer from Colin's attacker into the target, and the screen heading "Now it's your phone." answers it with the device. The two near-matching sentences (heading at output y about 110, caption at the bottom) read as a contrast rather than a duplicate, which is fine. t1 (threat), f1 (it's now you), n5 (what the prompt means) and v10 (what to do) are one chain; only v10 is an instruction, so T2 passes. f1 and n5 both say "someone has your password" in different words 10 s apart; acceptable as set-up and pay-off, but if the voiced f1 comes in long, f1r "Now it's yours." loses nothing.

**n4. n5 generalises `:280`.** `:280` says the 02:40 prompt from abroad means someone has your password; n5 says any prompt you did not start does. `:588` ("deny what you didn't start") and the thread support it, and it is true of password-then-push sign-ins. Within T11.

**n5. The gold ring on 08:12 also shows through the whole `rows` shot (t04).** v10 is not about that row and the owner accepted t04 for `rows`, so leave it; mentioned so nobody reads it as a new fault.

**n6. Chidi caption break.** Cue 1 ends "on my" and cue 2 begins "screen", mid-phrase, because it mirrors the bubble's pages as ruled. Correct application of the ruling.

## Counts

B 1 · M 1 · m 3 · n 6
