# ca11 notepad (sheet-marker, taker mode): delta build review R3

Commits reviewed: 54362a672 (code, CSS, tests, fixture) and 5b78ada4e (layout proof, fix log), on branch video/ca-trailers-15-01, worktree b-ca-trailers-next. Checked against R2 (`ca11_notepad_review_R2.md`, 0B/1M/13m) and the fix log (`ca11_notepad_fixes_R2.md`).

What I did: read both diffs, the current taker view (renderTaker, doPickRow, doToggle, renderSteps, the pad, the call log, the reveal, the end panel, announceCall, ring, stop), the CSS and the new tests. Looked at the after_r2 shots at 1366x768 (04, 05, 07, 09, 11, 21, 22, 30) and 1920x1080 (08, 11, 31). Sampled pixels on 768/07 and compared row positions between 768/04 and 768/05. Read only: no servers, no test runs of my own.

Paths: `view` = public/break_escape/js/minigames/sheet-marker/sheet-marker-minigame.js, `model` = .../sheet-marker-model.js, `css` = public/break_escape/css/sheet-marker-minigame.css, `vtest` = test/js/social-sheet-marker-view.test.mjs. Shots: `after_r2/<size>/<name>` under the session scratchpad `ca11_ux/`.

## R2 findings: fixed?

| R2 | Status | Evidence |
|----|--------|----------|
| M1 sheet loses cell boxes after the run | Fixed. `cellBoxes: true` always from renderTaker (view:204). | 1080/11 and 1080/31: columns aligned, cells padded. Proof measures 2px 3px padding after landing and Stop at both sizes. |
| m1 step link looks like Payroll's question | Fixed as asked: the question is ink on a pale fill with an accent underline, and the link is a bordered button. The new button causes a layout shift and a box inside a box (R3 m2). | 768/05, 768/09. |
| m2 sender header buttons 28px | Fixed. 32px for the sender, 44px on coarse pointers (css:86, css:154). The taker-scoped 28px rule (css:72) is dead (n4). | Proof check on sender `thBtnH`. |
| m3 end of the reveal takes focus back | Fixed in code (view:489-495). A td click on another row sets `focusKey = row-i` (view:167), so that path counts as "moved on" too. **The skipped test is not acceptable (R3 m4).** | Read only. |
| m4 held Enter | Fixed: `keydown` with `repeat` is cancelled (view:359), and Chrome's Enter activation runs off keydown, so this stops the click. **The skip is acceptable.** The silent cooldown applies only on the reduced-motion path and only swallows a double click, which is the intended result. Disabling a focused Ring would drop focus to body, which is worse. | vtest:652. |
| m5 row switch says nothing | Fixed. "Mandla's notes are kept. Click Mandla to go back." shows and is announced. | 768/30. |
| m6 end panel marks a row Payroll never heard | Fixed in the end panel (model:162-175). The rest of the screen still shows the other row (R3 m3). | 1080/31: the list is Mandla's. |
| m7 button cut off | Fixed. | 768/11, 768/22, 1080/11, 1080/31: border whole. |
| m8 refused jot invisible at 768 | **Not fixed (R3 m1).** The class is added, but the hover and focus rules beat it, so the cell shows the normal green dashed aim look. | 768/07. |
| m9 browser focus ring on "Call n" | Fixed. The ring is now a 2px square in house style (1080/08). It still shows on a mouse-driven reveal, which is acceptable because the heading is where focus really is. | 1080/08. |
| m10 4px rules | Fixed. Nudge and current step are 2px. | css:52, css:129. |
| m11 fixture and README | Fixed. Stub nudges name no column. | scenarios/test_sheet_marker/scenario.json.erb:250-256. |
| m12 "These three" before the list | Fixed. Out-of-calls and Stop announce the list (view:541, view:578, revealText). | vtest. |
| m13 a, b, d, e, f | Done. (c) is skipped, see R3 m4. The proof's 17 real-browser checks cover cell padding, column x, button heights, finish inside the body, no sideways scroll and border widths. | 5b78ada4e. |
| R1 21 X then reopen | Owner decision. Not ruled on here. | |

## Rules check

- Pixel font: no new `font-family`. `font: inherit` on the step link. See n2 for the arrow glyph.
- No border radius. All borders are now 2px. Focus outlines are 3px on buttons and 2px on the call heading (focus outlines, so not part of the border rule).
- X closes, and there is no Cancel. "Stop calling Payroll" is a game action, not a cancel.
- textContent only. No innerHTML in the diff.
- UK English throughout the new strings.
- No leaks. The nudges and the fixture stubs name no payroll number, date of birth or postcode. The announced end list repeats what the end panel shows, and only after the run.

## Fresh-eyes read (first-time learner)

Clear. Read top to bottom on 768/04: the goal ("Get someone's Friday pay sent to you."), the plan ("Ring Payroll as one of these people and ask them to put your bank details on their account."), the email ("they'll take you through security as usual"), three numbered actions, "Payroll will check who you are. If you can't answer, you'll hear what they asked for.", the pad reason, and "N calls before Payroll gets wary". A first-timer knows what to do, why the pad is small, and how many tries they get. The first failed call shows Payroll's first question in the log (the designed feedback). Hint1 points at "what would your bank ask you" and hint2 at "columns that describe the person rather than the job". Both leave the deduction to the player. The kept-notes line covers the row-switch worry. What is left that confuses: the sheet jumping when the step button appears (m2), and the stopped screen showing one person's pad beside another person's call (m3).

## Blocker

None.

## Major

None.

## minor

**m1. The refused-cell mark never shows red: the hover and focus rules win (R2 m8 not fixed).** `css:90` against `css:91`.
`.smk-cell-btn.smk-jot:not(.smk-on-pad):hover` and `...:focus-visible` have a specificity of 0,4,0. `.smk-cell-btn.smk-refused` has 0,2,0. A mouse player who has just clicked is hovering the cell, and focus is restored to it, so the colour comes out accent green. In 768/07 the refused "Ewa Kowal" cell has only #2f6f5e (accent) dashes and the #1f2933 focus outline. No #a4262c pixel is anywhere in the cell. That is the same look as aiming at any cell, so the fifth click still does nothing anyone can see at 768. The test (vtest:664-672) checks the class and a CSS regex, so it passes.
Fix: `.smk-cell-btn.smk-jot.smk-refused, .smk-cell-btn.smk-jot.smk-refused:hover, .smk-cell-btn.smk-jot.smk-refused:focus-visible { border: 2px dashed var(--smk-bad); background: #fff3f3; }`, placed after line 90. In ca11-sheet-layout-proof.mjs, fill the pad, hover and click a fifth cell, and assert that `getComputedStyle(cell).borderTopColor` is `rgb(164, 38, 44)`. Re-shoot 07 at 768.

**m2. The new step-3 button moves the sheet about 10px down, and back up during each call.** `view:304-315`, `css:55-57`.
After the first jot, step 3 changes from a 22px text line into a button with a 2px border and a 32px min-height, inside the current-step chip, which has its own 2px accent border. The steps column grows and pushes the table down. On 768/04 the Priya row sits at about y=392. On 768/05, one jot later, it is at about y=402. While a call plays the link goes back to plain text (`!this.isRevealing()`, 1080/08) and returns afterwards, so the sheet moves up and then down again on every call. A pointer resting in the top 10px of the picked row is over the row above after the shift, and a click there picks that row. The box inside a box also looks heavy (768/05, 768/07). The hover fill #dcefe7 with an accent border is the look of a pressed cell and the picked name button (css:57 against css:87).
Fix: let the chip be the button instead of putting a button inside the chip: `.smk-step-link { display: block; width: 100%; margin: 0; padding: 0; min-height: 0; line-height: 22px; border: 0; background: transparent; }`, keep the arrow, and put `cursor: pointer` plus a hover fill on `.smk-step-current:has(.smk-step-link)`. The height then stays 22px. Also keep the link rendered but `disabled` during the reveal, so step 3 does not swap elements mid-call. Add a proof check that the first `tbody tr` y is the same before the first jot, after it, mid-reveal and after the reveal, at 1366x768.

**m3. After a row switch and Stop, the sheet and pad still show the other person.** `view:352`, `view:198-205`, `model:151` (stopCalling).
1080/31: the call and the end panel are Mandla's, as R2 m6 asked. The sheet, though, still highlights Aisha, the pad reads "Name: Aisha Karim" with four blank lines, and under it the live instruction "Click cells on the sheet to jot them down." appears in an ended run. The `padEmpty` note has no `!over` guard. A learner reads the end list ("Payroll number? CL-40355. You did not have it.") beside an empty pad for someone else, and the lesson ("your pad could not answer") weakens.
Fix: once the run is over, show the row and pad that Payroll heard. In `stopCalling` (and wherever status becomes out-of-calls), set `row` and `pad` from the last log entry (`last.row`, `last.padColumns`). Or, in renderTaker, when `over`, pass `selectedRow`/`pad` from the last entry and use them in renderPad. Gate the `padEmpty` note with `!over` (view:352). Extend the R2 m6 view test to assert that the pad name and the `.smk-row-picked` row after Stop are the ringing row's.

**m4. The m3 focus test was skipped for a reason that does not hold (R2 m13c).** `vtest:413-440`.
The fix log says a mid-reveal jot "needs real timers and focus". The existing R1 M2 test already runs with motion on (`withMotion`), uses real timers (`wait(350 * 6 + 300)`) and checks `document.activeElement`. The m3 guard (view:489-495) is the kind of focus code that regresses quietly.
Fix: copy the R1 M2 test. After `click('.smk-ring')`, `jot('rate')` (or click `[data-key="cell-rate"]`), `await wait(350 * 6 + 300)`, then assert that `active().dataset.key === 'cell-rate'` and that `.smk-live` still holds the call summary. Add a second case without the jot, where focus still returns to Ring, which the R1 M2 test already covers.

## nit

**n1. The pale fill now has three meanings, and on the question it spans the whole line.** `css:52`, `css:74`, `css:124`.
#e9f3ef marks the picked row, the current step and Payroll's question. On the question, `.smk-said` is `flex: 1 1 0`, so the fill runs to the right edge (768/09, 1080/11) and reads like a selected row, not a highlighted phrase. Fix: on `.smk-ask .smk-said` use `flex: 0 1 auto` (or wrap the text in an inline span that takes the fill), or drop the fill and keep the accent underline with ink text. Optionally move the hard-coded #e9f3ef and #dcefe7 into `--smk-*` tokens.

**n2. The step link's arrow.** `css:56`.
`content: ' \2193'` is read out by screen readers ("Ring Payroll. down arrow"). I could not confirm that GNF has U+2193. If it does not, the glyph falls back to Source Sans 3, which is not a pixel face. Fix: `content: ' \2193' / '';` so screen readers skip it, and check the glyph in GNF. If it is missing, draw the arrow as a 2px CSS shape or a small pixel sprite.

**n3. The step link's name says "Ring Payroll." but it only scrolls to Ring and focuses it.** `view:305-312`. A screen-reader user expects a call. Fix: `aria-label="Go to the Ring Payroll button"` on the link, so the visible text stays.

**n4. Dead rule.** `css:72` `.smk-root[data-mode="taker"] .smk-th-btn { min-height: 28px; }`: taker headers are plain `th` cells, not buttons. Remove it, or note why it stays.

**n5. Step 3 stays "current" after the run has ended** (1080/31: accent chip on "Ring Payroll."). This was there before R2. Fix: when `M.isOver(st)`, mark all three steps done (or none current).

## Verdict

Not clean. R3: 0B/0M/4m/5n. Nothing blocks the trailer shot or play, and there are no leaks. The fixes for m1 and m2 are CSS changes plus a check in the proof, and m3 is a small model or view change. After them, a Sonnet delta check of those four items with a 768 re-shoot of 04, 05, 07 and 31 should be enough.
