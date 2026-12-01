# ca11 notepad (sheet-marker, taker mode) UX rework: build review R1

Commits reviewed: c40ca0ce2, 293b30bd1, 4a86487a2, 4faeaa1e3 (worktree b-ca-trailers-next, branch video/ca-trailers-15-01).
Plan: tmp/handover/ca0/ca11_notepad_ux_plan.md. Settled: 13A (headshots in scene, no TTS), retitle the scene bar only, 3 calls with 2 nudges that name no column.

Read: the four diffs, sheet-marker-model.js, -defaults.js, -minigame.js, sheet-marker-minigame.css, the ca11 taker block (erb:479-503), the three sheet-marker test files and the proof scripts. Ran social-sheet-marker (18/18), social-sheet-marker-view (22/22), social-ca11-scoring (9/9), ca-regate-content (13/13). Looked at every after-shot at 1080 and 768, the live/ before-shots, and the defend_old/defend_new pairs. No live run of my own.

Paths below: `view` = public/break_escape/js/minigames/sheet-marker/sheet-marker-minigame.js, `defaults` = .../sheet-marker-defaults.js, `model` = .../sheet-marker-model.js, `css` = public/break_escape/css/sheet-marker-minigame.css, `erb` = scenarios/ca11_misdirected_data/scenario.json.erb.

## Verdict on the questions asked

1. Clarity: much better than before. The email card, the plan line and the three steps tell a first-time player why they are here and what to do. The speaker-tagged call reads as a conversation, and the end panel makes it clear when they are done. The nudges are well judged. hint1 ("What would your bank ask you?") and hint2 ("describe the person rather than the job") point at the kind of answer and name no column. The player still has to work out payroll number, date of birth and postcode. What is left is polish: step 2 is ticked too early (3), a stale red "pad full" line hangs around after the call (4), the question that is the clue has no emphasis (5), and at 768p Ring is below the fold on first open (17).
2. Correctness: two majors. Ring can fire twice under reduced motion (1), and the screen-reader path misses the clue (2). The reveal timer is cleared on close and checks `isActive`, and the minigame persists no state, so there is no reopen race. "Reopen starts fresh" is pre-existing (21).
3. House UI: pixel font, 2px borders, no radius, X closes, no Cancel, the frame wraps the content, and headshots sit beside both speakers. All `font-weight: 700` rules are dead under the framework's one-weight rule (5). The hint box borrows the pad's paper and the current step's border (7).
4. Data and copy: every string goes in with textContent, and there is no innerHTML in the scene. UK English throughout. None of the banned phrases appear. The copy is in attacker terms. Most of the new ca11 copy lives in engine defaults, not the ca11 erb (13).
5. Regressions: sender mode is unchanged in structure, but shared CSS tightened its spacing (18). test_sheet_marker runs on defaults (no email, no speakers). The view handles both: no email card, and hidden face boxes that keep their width.
6. Tests: they test behaviour through the DOM and the model, not source text. The gaps are listed in 20.

## Findings

### Major

**1. M: Ring can fire twice and burn a call under reduced motion (or a held Enter).** `view:310-311`, `view:474-483`.
Ring is disabled only while `isRevealing()`. With `prefers-reduced-motion` (`instantCalls`), `ring()` re-renders straight away and the new Ring button is enabled at the same spot. The second click of a double-click lands on it, and so does each auto-repeat of a held Enter, since `render()` puts focus back on `ring`. Each one is a full call. With three calls, a reduced-motion player can lose a third of the run to one double-click. The view test at `test/js/social-sheet-marker-view.test.mjs:256` already depends on two quick clicks making two calls. With motion on this was fixed by the reveal. Before this change it applied to everyone.
Fix: give `ring()` a short cooldown whatever the motion setting (`if (Date.now() - (this.lastRingAt || 0) < 700) return; this.lastRingAt = Date.now();`). Also keep Ring disabled for that window on the instant path: set a flag, render, and clear it with a timer that `cleanup()` also clears. Add a test that clicks Ring twice inside the window and expects `callsUsed === 1`.

**2. M: a screen-reader user does not hear the clue, and loses focus during the call.** `view:478`, `view:479`, `view:311`, `view:427-444`.
- After a stopped call, `announce()` says only the stall line ("Give me a second, I haven't got it to hand."). It never says the question Payroll asked, and that question is the only clue the run gives.
- The nudges (hint1/hint2) are never announced.
- On a landing, `landedLine` is announced at once, while the call lines are still hidden by the reveal.
- During the reveal, `focusKey` is `ring` but Ring is disabled, so focus drops to `body` for 2 to 3 s. Then the final `render()` in `scheduleReveal` rebuilds the whole body under the reader and moves focus back to Ring.
Fix: announce when the reveal completes (in the last branch of `scheduleReveal`, and straight away on the instant path). Announce `summaryFor(e)` ("Call 1: stopped at "Payroll number?"") plus any new hint text, or the end line once the run is over. During the reveal, focus the latest call's heading (`.smk-call-head`, `tabindex="-1"`) instead of the disabled Ring. Move focus to Ring or Finish only when the reveal ends.

### Minor

**3. m: step 2 is ticked after a single jot.** `view:260`.
`current = pad.length === 0 ? 2 : 3`, so one jot marks "Jot what you'll need... Room for four." as done, and the highlight moves to "Ring Payroll." That nudges a first-timer to ring with one line on the pad (after/1080/05_mid_jot.png and 21_fail_call2_hint1.png show step 2 ticked with one or two jots).
Fix: tick step 2 only once the pad is full or a call has been made. Between one jot and that point, mark both 2 and 3 as current (accent border, no tick).

**4. m: the red "pad full" line outlives the call.** `view:221-232`, `view:301`.
`padNote` is cleared only by a successful toggle, so after Ring the red "The pad is full..." line still sits under the pad beside the call result (after/1080/09_after_call1.png, after/768/09_after_call1.png). It reads as a second error.
Fix: set `this.padNote = null` in `ring()` and `stop()`.

**5. m: every bold rule is dead, so Payroll's question has no emphasis.** `css:29, 50, 76, 88, 94, 102, 107, 114, 118`; framework rule `public/break_escape/css/minigames-framework.css:200-202` forces 400 inside minigames.
The pixel face has one weight, so `.smk-ask` (the question, which is the clue), `.smk-who` (the speaker tag), `.smk-step-current`, the jotted cell and `.smk-call-summary` all render as plain text. In the shots, "Payroll: Payroll number?" looks the same as "Payroll: I'll just take you through security first."
Fix: drop the `font-weight` declarations. Give `.smk-ask .smk-said` the house emphasis (2px underline, as the framework does for `strong`). Colour `.smk-who` (for example `--smk-dim`) so the tag separates from the speech. Keep the 4px bottom border as the current-step marker.

**6. m: wrapped call lines are double-spaced.** `css:108`.
`.smk-said { line-height: 32px }` centres one line beside the 32px face, but a wrapped line (the opener, in every call) gets a 32px gap ("Can you put my new details / on before Friday?" in every call shot).
Fix: `line-height: 24px; padding-top: 4px;` on `.smk-said`, and keep `min-height: 36px` on `.smk-say`.

**7. m: the nudge box borrows two other looks (one look per concept).** `css:112` against `css:85` (pad paper `#fffdf2`) and `css:50` (current step accent border).
The hint looks like a note on the pad and also like the current step.
Fix: give nudges their own look and keep it for every nudge. One option: no paper fill, a 4px left accent rule and a short label in scenario strings (for example "Nudge:"). Another: the hint-layer style other CA scenes use, if there is one.

**8. m: an expanded older call collapses on the next click anywhere.** `view:407-410`.
`render()` rebuilds `<details>` closed every time, so a player who opens "Call 1" to compare and then jots a cell loses it.
Fix: keep `this.openCalls = new Set()`, add a `toggle` listener on each `details`, and set `d.open` from the set when rendering.

**9. m: crossing a line off the pad loses keyboard focus.** `view:293` with `view:91-94`.
`focusKey` becomes `pad-<key>`, which no longer exists after the re-render, so focus drops to `body`.
Fix: after a pad cross-off, set `focusKey` to the next filled pad line, or else to `cell-<key>` on the sheet.

**10. m: a stray click on any cell of another row wipes the pad.** `view:153-157`, `view:212-219`.
Change 8 turned about 50 plain cells into row pickers. With a non-empty pad, one misclick on a neighbouring row clears it. "Changing row clears the pad." only appears after the loss.
Fix: either keep a pad per row (switching back restores it, which the model can hold as `pads[row]`), or make only the name button switch rows while the pad is non-empty. In that case, other cells of unpicked rows show the note before anything clears.

**11. m: the reveal pulls the scroll back every 350 ms.** `view:441`.
At 768p, a player who scrolls up to the sheet during the reveal is pulled back to the call on each tick.
Fix: scroll at `ring()` and once more when the reveal ends, not on each tick.

**12. m: `speakers.you` in ca11 is dead data.** `view:327-331`, `erb:491-494`.
`faceFor('you')` prefers `window.gameScenario.player.spriteSheet`, so the erb's `female_office_worker_v2` is never used. The shots show the learner's hooded avatar. If the learner's own avatar is the intent (plan 13A says so), the data entry misleads.
Fix: drop `speakers.you` from the erb, and state in the param doc (`view:11-13`) that the player's face is the learner's avatar. Otherwise, let scenario data win.

**13. m: new ca11 copy lives in the engine defaults, not in ca11.** `defaults:52` (title "Sam W's overtime sheet"), `33` (plan), `40` (padReason), `55-58` (steps), `71-72` (callsLeft "before Payroll gets wary"), `74`, `83-84` (hint1/hint2), `78-80`.
The erb owns only ringing, opener, securityLine and doneLine. `test/js/social-ca11-scoring.test.mjs:158` pins that ca11 does **not** set the title. The column-free check on the hints (`test/js/social-sheet-marker.test.mjs:236`) runs only against the defaults, so a later ca11 override of hint1/hint2 is untested.
Fix: move title, plan, padReason, steps, callsLeft, hint1 and hint2 into `erb` `taker` / `taker.strings`. Leave neutral engine defaults (for example title "Sheet", no hints). Reverse the assertion at scoring test :158. Run the no-column check against `resolveConfig(ca11 play params)` as well.

**14. m: "Give up on this one" reads as "give up on this person".** `defaults:70`.
Beside a pad headed "Name: Mandla Dube", a player who wants to try someone else may click it. It ends the run (end panel, `stoppedLine`), and changing person was free anyway.
Fix: "Stop calling Payroll" (the calls-left line under it already says how many are left), or "End the attempt".

**15. m: the sheet's columns shift sideways on the first pick.** `css:67-76`.
The picked row's cells become bordered buttons and widen their columns. Mobile moves from x 730 to 741 and Payroll number from 845 to 865 (after/1080/02 against 05). The plan's aim was to stop the target moving.
Fix: give every `.smk-td` the same box as a cell button (2px transparent border plus the same padding), or render every cell as a same-sized button shell.

**16. m: tap targets are below the file's own 44px rule.** `css:74` (cell buttons, cut from 32 to 28px in 293b30bd1), `css:86/90` (pad lines 28px).
The header comment at `css:1-3` promises 44px buttons.
Fix: put the cell min-height back to 32px. Add `@media (pointer: coarse) { .smk-cell-btn, .smk-pad > li { min-height: 44px; height: auto } }`.

**17. m: at 768p, Ring is below the fold on first open.** after/768/02_notepad_first_open.png.
Step 3 says "Ring Payroll." but the button cannot be seen until the player scrolls. The pad is half off screen too.
Fix: under about 820px height, collapse the email body to its subject line once a row is picked, and lay the three steps out as one row. Alternatively, make the step-3 chip a link-style button that scrolls to Ring and focuses it.

**18. m: the sender screen drifted.** `css:20` (`.smk-body` padding), `css:29` (`.smk-goal` margin 0), `css:56` (`.smk-h` top margin 8 to 4).
These shared rules changed, so the defend practice is about 8px tighter and its lead line sits against "Strike out what Payroll does not need" (defend_old/1080/03_picked.png against defend_new/1080/03_picked.png). The plan said the sender screen must look the same.
Fix: scope the new values to `.smk-root[data-mode="taker"]` and restore the old ones for sender.

**19. m: the 1080 landing proof was shot mid-reveal.** after/1080/11_landed.png.
Call 3 shows only up to "Payroll: Payroll number?", with no done line and no end panel. The 1080 end panel, and whether "See what happened" fits without scrolling, are unproven there. The 768 landing is fine.
Fix: re-shoot after waiting for `.smk-finish` to be visible. Do the same for 21_fail_call2_hint1 (the hint2 box is clipped at the frame edge at 1080).

**20. m: test gaps.** The view and model tests check behaviour (DOM state, model state, textContent against an `<img onerror>` body), which is good. Missing:
- (a) a double Ring in instant mode (see 1);
- (b) focus after a pad cross-off and during/after the reveal (2, 9);
- (c) with motion on, the reveal completing: the hints render, the end panel renders, and focus lands on Finish (only the first tick is tested, `view.test:333`);
- (d) `padNote` cleared by Ring (4);
- (e) `details` open state across a re-render (8);
- (f) the hint no-column check on ca11's resolved strings (13);
- (g) after `requestClose()` mid-reveal, advancing time past 350 ms renders nothing. The test only checks `revealTimer === null`.

**21. m (pre-existing, not from these commits): X then reopen starts a fresh run.** `view:16-17`.
A player who fails sees all three answers in the end panel, can close with X (finished:false) and land on a fresh attempt. Closing after call 2 also resets the calls. The landing only changes the flip text and is not scored, so this is minor.
Fix: if the owner wants the 3-call limit to hold, keep taker state for the session in the runner, or treat an X after the end panel as finish-missed.

R1: 0B/2M/19m
