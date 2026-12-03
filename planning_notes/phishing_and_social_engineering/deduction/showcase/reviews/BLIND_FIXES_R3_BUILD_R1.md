# BLIND_FIXES_R3 build review, round 1

Review of the built R3 packets against `../BLIND_FIXES_R3.md` rev 3 (and its reviews in `BLIND_FIXES_R3_R1.md`),
3 December 2026. Commits: R3-D `9f92d0e72`, R3-E1 `e3a91f22f`, R3-1.4 `588f179e8`, R3-E2 `c4da6d120`, R3-SC1
`ff874ff00`, R3-SC3 `fd633d05a` plus the case sheet `2f092bdc1` (§18.9), R3-SC6 `d3d007a32`. Static review: no live
game was started. Line numbers are at `2f092bdc1`.

**Counts: 0 blockers, 3 majors, 8 minors.** **Verdict: GO for blind check 3 once M1 and M2 are decided and M3's
bridges have run green.** The engine work is sound and opt-in; the problems are one red herring in the SC3 text, one
recovery route the plan did not intend, and the missing proof runs.

## What I ran

| Check | Result |
|---|---|
| Validator `--strict-social --no-graph`, SC3 | 0 errors, 6 warnings (narrator voice, DOOR1 floor→lockers (pre-R3, case sheet F6), timedConversation delay, declared keycard grant, two DL8 "opening rooms and X decide every suspect") |
| Validator, SC1 | 0 errors, 2 warnings (timedConversation delay, DL12 witness without reports threshold); no DL12 nudge-read warning |
| Validator, SC6 | 0 errors, 1 warning (timedConversation delay); no DL12 `verdict_close` error, no undeclared form key |
| `bin/test-js` board model, board, concern form, coverage keeps-answer, confirm-over-form, coverage form keys, runtime events | 7 of 7 files pass; `validator-social-deduction` and `validator-exercise-station` 2 of 2 pass |
| `flock … bin/rails test deduction_case_test.rb --name=/countsView/` | 1 run, 3 assertions, 0 failures |
| Live bridges | none on these commits: `/data/tmp/scratch/ded-sc1live/sc1-board.out` (SC1 board, game 1446) failed at bootstrap ("ready" timeout, tutorial modal still up), 23 `ok:false` lines, a harness failure that says nothing about the build. No SC3 or SC6 run is recorded |

## Majors

**M1. SC3: the new lines leave Osei as the only member placed near the front desk on Monday (red herring; case
sheet F5).**
- *Where.* `sc3_manager.ink:45-46` (Wren: at the landlord's Monday and Tuesday, back Thursday; her login stays open on
  the front desk PC while she's out); `sc3_bookkeeper.ink:30-33` (Osei confirms Monday and Tuesday);
  `sc3_developer.ink:39` (Pike: "Desk 7 every day"); with the shipped book and scanner,
  `scenario.json.erb:740` ("Mon: … Sgd. M. Osei, taking it in") and `:811` ("Mon 10:12 front door … taken in: M.
  Osei"), and Osei's own "I sign the parcels in" (`sc3_bookkeeper.ink:27`). The drop was posted on Monday from the
  front desk PC on Wren's login (`:1271-1281`).
- *Failure.* A careful player asks Osei, hears that Wren was away on Monday, and now has a real question: who used
  Wren's open login on Monday? Pike says he was at desk 7 every day. The book and scanner then put Osei at
  reception at 10:12 on Monday. The only person the text places near the front desk that day is Osei, an innocent.
  The count still clears her, so the solve stands. But her notes read "Osei used Wren's login", which is exactly
  the red herring the plan's top rule forbids and §6 tells blind check 3 to watch for ("Osei especially"). Rev 3's
  elimination test (§1.2, step 3) checked only the new lines, not the new lines together with the parcel book.
- *Fix (data and ink, R3-D text then R3-SC3 paste).* Narrow Wren's absence to the day that matters: Tuesday, when
  the drop parcel was signed out. Wren: "I spent Tuesday at the landlord's, signing my life away. Back in Thursday."
  Osei: "Not Wren, for a start. She was at the landlord's Tuesday, sorting the café lease." Her alibi still covers
  `sc3_manager_parcel` (she never signed for Tuesday's parcel). Monday's post goes back to reading as "Wren's login,
  maybe Wren", which is the shared-login lesson, and leaves no Monday gap for Osei to fill. Also drop "every day"
  from Pike's line ("Desk 7, headphones on, client crunch."). Then re-run the elimination test with the parcel book
  and scanner included, and record it in the case sheet §18.4.

**M2. SC3: Osei's answer recovers Halloway's torn cell after Pike's backfire, so the gamble costs less than planned
(case sheet F1).**
- *Where.* `scenario.json.erb:1155-1159`: the `npc` route on `sc3_manager_parcel` has no `closedBy`. The claim
  check refuses a route only through `closedBy` (`deduction_case.rb:1016`) and otherwise needs only that the NPC has
  been met (`:1019`). `claim_deduction_fact!` earns with `fade_check: false` (`:262`).
- *Failure.* Gamble with no check: Pike's backfire tears Thu (Halloway) and Mon (Osei) (plan §1.3 table, row 1).
  Plan §1.3 and case sheet §12 and §15.18 say the way back is Lunt's pedestal key and the scanner. In the build,
  one talk with Osei earns the faded Halloway cell. Osei is clear by count and Lunt by the floor plan, so the
  gambler can make the call without the scanner. This weakens the felt cost, the High item R3-3.2. (This is a
  static reading, not run.)
- *Fix (one field, plus one condition).* Add `"closedBy": "deduction_faded_sc3_manager_parcel"` to that route, as
  the drawer route already has. Then Osei's "Not Wren, for a start" cannot clear Wren in words while her card stays
  torn: either add `not deduction_faded_sc3_manager_parcel` to the `ask_week` choice condition
  (`sc3_bookkeeper.ink:20`, declare the VAR and check DL32 stays quiet), or give `ask_week` a faded branch with no
  grant tag ("I'd have said, but the book's been got at."). *Alternative (owner's call):* keep it as a deliberate
  witness recovery. Then update plan §1.3, case sheet §12 and §15.18, and add a `-backfire` bridge step that asks
  Osei after the tear and asserts the cell comes back. Recommendation: close it. The plan's gamble needs its price,
  and §6 worry 1 already says the gamble is weak.

**M3. The bridges do not yet prove the plan's proof lines.**
- No SC3, SC6 or SC1 bridge has run green on the built commits (see "What I ran").
- `bridge-sc3-favours-cardholder` (plan §1.2 "Bridge jobs", the M1 guard) was not written: `ls
  tools/playtest/showcase/ | grep sc3` lists seven files, and it is not among them. The risk is small: in normal
  play no card can exist before the door. But the proof line is missing.
- The leak grep is in no bridge (plan §1.3 "Leak check (the packet must prove it)"). `bridge-sc3-favours.jsonl:150`
  asserts the earned label after the book. Nothing asserts "small box" and `shelf_life` are absent from the
  bootstrap and the `/container` replies before the drawer. My static read agrees there is no leak (below), but the
  plan made this a packet proof.
- `bridge-sc6.jsonl` (close step) asserts that `.game-confirm-overlay` exists and the form is still current. It does
  not assert that the confirm is on top: there is no `document.elementFromPoint` check inside the dialog.
- *Fix.* Write the cardholder bridge, add the pre-drawer leak assertion to `bridge-sc3-favours` J1.1 (stringify
  `window.gameScenario` and the logged `/container` answers, test `/small box|shelf_life/` against
  `sc3_developer_parcel`), and add an `elementFromPoint` check to the SC6 close step. Then run SC3 (all seven plus
  cardholder), SC6 (six) and SC1 (four) one at a time on port 3043. These must pass before blind check 3.

## Minors

- **m1. R3-E2 did not find the cause of the confirm hidden behind the form.** `confirm-over-form.test.mjs:80-104`
  runs the unchanged `gameConfirm` and `applyActions` paths in jsdom, so it would have passed before the commit too.
  The only behaviour change is the self-close on `deduction_closed`
  (`coverage-decision-form-minigame.js:152-176`). That is plausibly the real replay-2 symptom: the debrief waited
  behind the open form after "Send to HR". But the plan asked for the cause to be found and recorded. Record the
  diagnosis in the case sheet, and let M3's `elementFromPoint` step settle it in a real browser.
- **m2. A reopened, already-submitted review form never listens for the close.** `_restoreSubmitted`
  (`coverage-decision-form-minigame.js:109`) does not call `_watchCaseClose`. A player who reopens the form and then
  closes the case some other way while it is open (unlikely, since the outbox is another station) keeps the debrief
  waiting until they close the form by hand. Fix: call `_watchCaseClose()` at the end of `_restoreSubmitted` when
  submitted.
- **m3. The summary nudge can point at one card.** `deduction-model.js:250-252`: with one unmarked card left and it
  decidable, "You could settle 1 more of them now" names that card by elimination. m1's guard counts cards holding
  clues, not unmarked cards. Fix: also hide the line when fewer than two cards are unmarked and unlocked. A model
  test pins it.
- **m4. The wait-time switch is one number in the timers, but HaX's text is hard-coded.**
  `scenario.json.erb:3-4` (`sc3_pass_wait_ms`) drives both timers. HaX's "Two minutes" (`:599`, `:608`) stays as
  written, so §6's lever (150-180 s) needs a second edit. Fix: have the ERB write the minutes into both messages, or
  say so in the comment at `:2`. The van timer (240000, `:409`) is a separate number. Fine, but name it in the case
  sheet's switches.
- **m5. Parity: only Wren's ink reads her parcel cell.** `sc3_manager.ink:18` declares `se_intel_sc3_manager_parcel`
  and `:71-77` branches on it to write `sc3_manager_checked_at_favour`. Pike's ink has nothing like it. The shown
  text is the same in both branches, so the player sees nothing, but anyone reading the client inks can tell which
  asker is checkable. It is covered in substance by the accepted Osei exception: add it to the tell audit (§17.3),
  or mirror a `sc3_developer_checked_at_favour` write in Pike's `hand_over`.
- **m6. The grid is not "open by default in SC1" on narrow screens.** `deduction-view.js:97-98` opens the counts
  only at 700 px and up, as before. Accept and amend the plan's line, or open by default when `countsView` is
  `grid`.
- **m7. R3-1.4 also changed the runtime toast.** `deduction-runtime.js:1244` (the `nudgeMarked` push removed) is
  outside the plan's model and view scope, and it reaches every `nudge: true` case (SC6, fixtures). It matches the
  intent and is harmless; record it in the plan's §4 row.
- **m8. The SC1 library on `room_m09_front` has no render or first-click evidence.** `ff874ff00` moves Lark (6,5),
  the briefcase (8,3), the vanity case (7,2) and the wardrobe (2,2). The validator's DOOR1 is quiet, and the map
  has only three small collision rectangles (two at y 6.25 near x 1-3, one at the south wall). The plan's proof
  (render check, first-click `interact` from three sides on `sc1_case_file` at (3,3)) needs the SC1 bridge run (M3).

## Per question

**SC3: every lane, every order.**
- *Door first, floor plan read:* both barks (1500 and 3000 ms), HaX's offer variant at 5 s, both `*_asked` set by
  `t_sc3_ask_*`. The van and pass clocks start.
- *Door before the floor plan:* no barks, HaX's no-offer variant. The offers come later from `onEarn` and the
  small-talk fallback (`sc3_manager.ink:33`, `sc3_developer.ink:27`).
- *Check:* Osei's choice appears only after the door, is once-only, and grants Wren's cell. The keycard then opens
  the cupboard.
- *Wait:* the pass at 120 s.
- *Gamble:* Pike unlocks the door. The tamper pairs match the plan's table (`scenario.json.erb:1579-1598`, Halloway
  held means Mon and Wed).
- *Book or scanner before the call:* both set `sc3_parcel_record_seen` (`:250-283`).
- All lanes reach the cupboard and the gate. Two gaps: the cost hole in M2, and M1's text.
- *Tempting and felt:* the asks now come at the moment of wanting, and the confirm asks "Have you checked <Name>?"
  (`sc3_developer.ink:64`, `sc3_manager.ink:72-77`). "(a small box)" lands on Pike's earned label, plus "And the
  parcel was in your bag the whole time." (`:1627-1630`). §6 worry 1 stands: after the check, Pike is the last name
  and helping him is no temptation. Leave it to the logs, as the plan says.

**SC3: the final-call gate.** It is sound. `deduction-model.js:259` refuses submit unless
`g.sc3_parcel_record_seen === true`. In notes mode the board shows `notesHow` (`:1605`), which names HaX's laptop
(correct: HaX's phone `[Show me the case file.]` also opens the board). The two pickup triggers have no condition,
so a torn book counts. The gate is client-side, as the plan accepts.

**SC3: the DL32 workaround (neutral offer globals).** No leak found.
- `onEarn` is server-only: it is not in `PUBLIC_KEYS` (`deduction_case.rb:25-26`), and it writes
  `sc3_<role>_offer` and `sc3_offer_open` through the answer.
- The two roles' globals, triggers, barks and conditions are the same shape.
- The "(a small box)" label lives only in the `sc3_developer_parcel` cell. `apply_deduction_public_view!`
  (`deduction_case.rb:181-186`) deletes unearned cells from the bootstrap `intelFacts`, and entries ride only with
  an earned answer (`earned_facts.rb:78-91`). The debrief notes that name the box are not in `PUBLIC_DEBRIEF_KEYS`.
- The label ships early only through earning: the book, the scanner, or Pike's favour, which earns all his cells
  first (`deduction_case.rb:496`). That last one is a fair payoff for the gambler. M3 asks for the live proof.

**SC3: does a failed RFID interact with no card fire `door_unlock_failed`?** Yes.
- `unlock-system.js:1742-1746`: no valid card and no cloner gives `emitDoorUnlockFailed('no_card')`. A wrong
  keycard with no cloner takes the same branch.
- `:1736-1739`: an empty cloner gives the same.
- The payload carries `connectedRoom` from the floor-side door's `doorProperties` (`:1159-1164`), which matches the
  trigger's `where` (`scenario.json.erb:217`).
- A held valid card opens the door with no refusal (`:1671-1686`), so the M1 guard holds in code (proof: M3).

**SC1.**
- The grid (`deduction-view.js:111-117`) shows each value's label, its pips and the names found. With
  `countsView: grid` the remaining block is skipped (`deduction-model.js:159`), so no unfound owner and no "Not yet
  found" list appear. The empty pip is the player's to read.
- The summary line counts only unmarked, decidable, unlocked cards and needs two cards with clues (m3 aside).
- Per-card lines and `guessLine` stay off (`nudgeOn` is `=== true`, `:121`, `:274`).
- Dace's hub (`sc1_inspector.ink:45-64`) has no state readout. The advice points at the counts, not the rule, which
  is within m2-9.
- The library: m8.

**SC6.**
- *The chips are fair.* The fact chips show only once their record is found (`scenario.json.erb:747-772`) and are
  worded as the record. The two true-but-irrelevant ones say why in their own line. The two conclusions are
  judgements about the case and its rules, not trick questions. Each has its own reason, and
  `requireNoConclusion: true` holds Done.
- *The debrief note* is guarded by `sc6_concern_done` (`:1466-1470`).
- *One step.* The submit sets `sc6_review_done`, and the existing `confirm_action` opens on that click ("Send it" /
  "Not yet", `:291-296`). DL12 holds, and "Not yet" leaves the outbox route. Pre-selection works from
  `sectionDefaults` (`:820-825`).
- *The self-closing form is safe.* It listens only in a deduction scenario and only after a submit in that session.
  It ends only when it is still the current minigame (`coverage-decision-form-minigame.js:163-166`).
  `complete(false)` is the Close button's own path: the starter passes no callback (`minigame-starters.js:1133-1138`).
  The listener comes off in `cleanup`. See m1 and m2.
- *The noticeboard* gives a real choice: the hint has the opposite condition, so a second use shows only the panel.

**The engine changes: correct and opt-in.**
- R3-E1: `countsView` and `nudge: "summary"` do nothing unless set. `PUBLIC_KEYS` adds only `countsView`, and the
  Rails test pins it. DL1 accepts `"summary"`. DL12's nudge-read warning now fires for every `nudge != true`, which
  is correct, since the runtime writes `deduction_decidable_*` only for `true`.
- R3-E2: `showIf` and `feedback` are opt-in. `applyShowIf` returns the config unchanged when no chip has `showIf`.
  The label keys fall back to today's text. `sectionDefaults` is absent elsewhere. `awareness.rb` checks declared
  globals only from the exercise caller.
- R3-1.4 changes every `nudge: true` case, as the plan allows: the nudge now sits above the clues, and "Check your
  mark" is gone (plus m7).
- Other scenarios see no change apart from R3-1.4.

**Owner switches.**
- Wait time: one ERB number (m4 for the text).
- Nudge mode: `"nudge": "summary"` to `false` or `true`, one key.
- Grid: `countsView`, one key.
- Chips: per-chip `showIf` and `feedback` keys, `requireNoConclusion` and the two conclusion entries.
- Close labels: the confirm's two labels.
- Osei's check: one choice and one route. All are easy to flip.

**Bridges.** Rewritten to the plan's shape (door first, re-timed, the `-checked` and `-backfire-checked` jobs, the
notes-mode step `bridge-sc3-favours.jsonl` J1.4b, the "(a small box)" earned-label check, SC6's factsNone, the
noticeboard and the pack-chip hold). But they are unrun, and three proof lines are missing (M3).

## Response table

| ID | Severity | Owner | Switch |
|---|---|---|---|
| M1 | Major | R3-D (text), R3-SC3 (paste) | Two ink lines (Tuesday only) and Pike's "every day" |
| M2 | Major | R3-SC3 | `closedBy` on the Osei route plus Osei's choice condition, or the owner accepts and the plan is updated |
| M3 | Major | R3-SC3, R3-SC6, R3-SC1 | Bridge files and runs |
| m1, m2 | Minor | R3-E2 | Case-sheet note; one call in `_restoreSubmitted` |
| m3, m6, m7 | Minor | R3-E1 | One guard; a plan note |
| m4, m5 | Minor | R3-SC3 | ERB text or comment; tell-audit line |
| m8 | Minor | R3-SC1 | Render and first-click check |

## Fixes (round 1)

3 December 2026. Static only: no live game was started. Rails run under the shared lock.

| ID | Result |
|---|---|
| M1 | Wren (`sc3_manager.ink` `ask_own`) and Osei (`sc3_bookkeeper.ink` `ask_week`) now say Tuesday only; Pike's "every day" is dropped (`sc3_developer.ink`). The elimination re-run with the parcel book and scanner is in the case sheet §18.4: no line places only Osei at reception on the post day (Halloway is the receptionist and is not away on Monday; Osei appears only taking a parcel in). §18.4, §11.1, the tell-audit row and §18.9 F5 updated; new §18.11 |
| M2 | Closed. `closedBy: deduction_faded_sc3_manager_parcel` on Osei's `npc` route; her "Who's been in this week?" choice carries `not deduction_faded_sc3_manager_parcel` (VAR declared; DL32 quiet, validator unchanged at 0 errors, 6 warnings). Lunt's pedestal key stays the only recovery. §18.9 F1 marked closed |
| M3 leak | `bridge-sc3-favours.jsonl`: J1.1b (after the shipped-data steps) and J1.5a (after the cupboard and master key, drawer still shut) test the stringified `gameScenario` and `__reqLog` for `small box`, `'shelf_life'` and `shelf_life packet`, and that `sc3_developer_parcel` is not in `intelFacts` or the log. The public board's "Small box." (capital) is a deliberate public line and does not match |
| M3 confirm on top | `bridge-sc6.jsonl` step 187 now reads the point under the confirm's "Send it" button with `document.elementFromPoint`: it must belong to the overlay and not the form, and the overlay's nearest z-index must beat the form's |
| M3 cardholder | Written: `bridge-sc3-favours-cardholder.jsonl`. The test bridge needs no new helper: the page already exposes the engine's own give path, `window.npcGiveItem` (`npc-game-bridge.js:847`), which the ink `#give_item` tag uses. The bridge gives the guest card before the door, tries the door, and asserts it opens with `sc3_cupboard_tried`, both `_asked` globals, the offer and the pass clock all unset |
| m1 | Accepted and recorded: the confirm-behind-form root cause was not found by R3-E2; the self-close on `deduction_closed` is the only behaviour change and is the plausible cause. The new `bridge-sc6` step settles it in a real browser |
| m2 | `_restoreSubmitted` now calls `_watchCaseClose()` once restored as submitted; two tests in `confirm-over-form.test.mjs` (a submitted reopen listens and closes; an unsubmitted reopen does not) |
| m3 | `deduction-model.js`: the summary line also hides while fewer than two cards are unmarked and unlocked; pinned in `social-deduction-board-model.test.mjs` |
| m4 | `scenario.json.erb`: HaX's two "Two minutes" messages are written from `sc3_pass_wait_ms` (words: "Two minutes" at 120000). One edit moves the timers and the text. The van timer (240000) is named as separate in the ERB comment and case sheet §18.11. The bridge's regexes for "Two minutes" still match at the default |
| m5 | Recorded in the tell audit (case sheet §18.11): the `sc3_manager_checked_at_favour` write is the one listed client-side difference; neither Osei's nor HaX's ink reads Halloway's parcel cell, and none is added |
| m6 | Accepted: the grid opens by default at 700 px and up only; the plan's "open by default in SC1" line reads "on screens 700 px and wider" |
| m7 | Accepted: R3-1.4's removal of the `nudgeMarked` toast (`deduction-runtime.js:1244`) matches the intent and is harmless; to be noted in the plan's §4 row |
| m8 | Not changed: needs the SC1 bridge run (live re-run list below) |

**Checks.** Validator `--strict-social --no-graph`: SC3 (favours) 0 errors, 6 warnings (same as before); SC1 (board) 0 errors, 2 warnings;
SC6 (channels) 0 errors, 2 warnings (the DL44 note on `sc6_handler` is a warning). Ink: `scripts/compile-ink.sh` 5 of 5, dialoguelint no findings, inkcheck and
loopcheck clean on `start` and `hub` of the three changed inks. JS: 11 files pass (board model, board, concern form, coverage form
keeps-answer, confirm-over-form, runtime, runtime-events, eval, form keys, validators). Rails: the seven deduction test files, 129 runs, 4296 assertions, 0 failures.

**Live re-run list (one at a time, port 3043, none run here):** SC3: `bridge-sc3-favours` (checks J1.1b and J1.5a, "Two minutes" text), `-checked`,
`-backfire` (add: Osei is not offered after the tear; the torn Halloway cell stays torn), `-backfire-checked`, `-declined`, `-lost`, `-release`,
new `-cardholder`. SC6: `bridge-sc6` (the confirm-on-top step) then the other five. SC1: `bridge-sc1-board`, `-decline`, `-reload`, `-retry` (plus m8's
render and first-click check on `room_m09_front`).
