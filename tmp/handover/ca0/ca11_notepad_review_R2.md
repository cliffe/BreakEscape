# ca11 notepad (sheet-marker, taker mode): delta build review R2

Commits reviewed: 82d5fefaf, 1c06a5c72 (worktree b-ca-trailers-next, branch video/ca-trailers-15-01), against R1 (`ca11_notepad_review_R1.md`, 0B/2M/19m) and the fix log (`ca11_notepad_fixes_R1.md`).

What I did: read both diffs and the current view, model, defaults, CSS and the ca11 play block. Ran social-sheet-marker (19/19), social-sheet-marker-view (41/41) and social-ca11-scoring (9/9). Looked at the after-shots in after_r1/1080 (02, 05, 08, 09, 10, 11) and 768b (05, 07, 09, 11). Grepped scenarios/ for other sheet-marker users. No live run of my own.

Paths: `view` = public/break_escape/js/minigames/sheet-marker/sheet-marker-minigame.js, `model` = .../sheet-marker-model.js, `defaults` = .../sheet-marker-defaults.js, `css` = public/break_escape/css/sheet-marker-minigame.css, `erb` = scenarios/ca11_misdirected_data/scenario.json.erb, `vtest` = test/js/social-sheet-marker-view.test.mjs.

## R1 findings: fixed?

| R1 | Status | Test proves behaviour? |
|----|--------|------------------------|
| 1 M double Ring | Fixed. 700 ms cooldown on both paths, and Ring stays disabled through the reveal. The cooldown is silent: Ring looks enabled and does nothing. A held Enter still rings again once 700 ms have passed (m4). | Yes: two clicks give one call, and a click after 750 ms gives a second. |
| 2 M screen reader / focus | Fixed. The summary and new nudges are announced when the reveal ends, each nudge once. Focus sits on the call heading during the reveal, then moves to Ring or Finish. | Yes: live-region text and `document.activeElement` on both paths, plus close mid-reveal. New side effects in m3, m9 and m12. |
| 3 step 2 ticked early | Fixed ([2,3] both current after one jot). | Yes (DOM). |
| 4 stale pad-full line | Fixed. | Yes. At 768 the line is below the fold anyway (m8). |
| 5 dead bold, no emphasis | Fixed: no `font-weight` left, and the question gets accent plus a 2px underline. The look now clashes with the step-3 link (m1). | Partly: a CSS-text regex plus a DOM check that the class is on the question. |
| 6 double spacing | Fixed (09/10 shots: wrapped opener is single-spaced). | CSS pin only. The shots are the proof. |
| 7 nudge look | Fixed (own label, left rule). The rule is 4px (m10). | CSS pin plus DOM label. |
| 8 details collapse | Fixed. | Yes, with a hand-dispatched `toggle`. Acceptable in jsdom. |
| 9 focus after cross-off | Fixed. | Yes. |
| 10 stray click wipes pad | Fixed with per-row pads. New feedback gap (m5) and a row mismatch in the end panel (m6). | Yes (model and view). |
| 11 scroll every tick | Fixed. | No test. Checked by reading the code (view:470-488). |
| 12 speakers.you | Fixed. | Data check only. Fine. |
| 13 copy in defaults | Fixed for ca11. test_sheet_marker (taker, no params) now shows the generic copy (m11). The defend scenario is sender mode and is unaffected. | Yes: the no-column hint check runs on ca11's resolved params. |
| 14 "Give up" | Fixed ("Stop calling Payroll"). | Yes. |
| 15 columns shift | Fixed during play: 02 against 05 at 1080, Mobile and Payroll number at the same x. **Regressed once the run is over (M1).** | CSS pin plus a DOM check, but only before the run ends. |
| 16 tap targets | Fixed for cells and pad. The sender's header buttons dropped from 32 to 28px (m2). | CSS pin. |
| 17 Ring below the fold at 768 | Mitigated: step 3 is a link that scrolls to Ring and focuses it (768b/05). | Yes, with a stubbed `scrollIntoView`. |
| 18 sender spacing | Body, goal and `.smk-h` restored to the pre-rework values exactly. Missed one: `.smk-th-btn` min-height (m2). | CSS pin. It did not catch m2. |
| 19 landing shot | Re-shot. "See what happened" is cut off at the bottom edge at both 1080 and 768 (m7). | n/a |
| 20 test gaps | Mostly closed. What is left is in m13. | |
| 21 X then reopen | Skipped, as an owner decision. Still open for the owner. | |

## The owner's question

**Clarity:** yes, for a first-time player. The order works: goal, then plan ("Ring Payroll as one of these people..."), the email ("they'll take you through security as usual"), the three steps, the step-3 note ("If you can't answer, you'll hear what they asked for"), the pad reason and "3 calls before Payroll gets wary". It says why, what and how many tries. The gaps left are small: there is no word that a row's notes are kept when you switch (m5), and at 768 the "pad is full" note cannot be seen (m8).

**Nudges:** hint1 ("Payroll checks things the real person would know without looking. What would your bank ask you?") and hint2 ("Look at which columns describe the person rather than the job.") name no payroll number, date of birth or postcode. The test now runs the column and label check against ca11's own strings (`test/js/social-sheet-marker.test.mjs:252`). The live region announces `Call n: stopped at "Payroll number?"`, the same clue the sighted player sees on screen, and never ahead of it (it waits for the reveal). Nothing leaks.

## House rules

- Pixel font everywhere (`font: inherit`, `--se-font-readable`). No `font-weight`. Every radius is 0. X closes, and there is no Cancel.
- Borders: 2px everywhere except the 4px current-step bottom (from before this round) and the new 4px hint rule (m10).
- textContent only. No innerHTML in view or model.
- UK English. None of "red team", "authorised exercise" or "and that's the point" appear in view, defaults, CSS or the ca11 erb.
- Colour plus underline on Payroll's question: readable at 1080 and 768. #2f6f5e on white is about 6:1, and the 2px underline sits clear of the descenders. Two problems: the same look is used for the step-3 link (m1), and the green of the question is close to the green of "You: CL-40355" (#1d6b3a). The underline is the only thing that tells them apart.

## Findings

### Major

**M1. Once the run ends, the sheet loses its cell padding and the values run together.** `view:160-162`, `css:69`.
`.smk-root[data-mode="taker"] .smk-td { padding: 0 }` relies on every cell holding a `.smk-cell-text` span or a cell button. When the run is over, `renderTaker` passes `pickRow: null` and `padToggle: null` (view:199-200), so `buildTable` falls through to `td.textContent = value`, which has no padding. In after_r1/1080/11_landed.png the end-state sheet reads "Mandla DubeLaundry", "02/05/202214/03/1989", "07700 900204CL-40006" and "14/02/2024-". The columns jump, the rows shrink, and this is what every player sees beside the end panel, on landing, out of calls and on Stop. The m15 test (vtest:557-571) only checks before the run ends.
Fix: in taker mode always render the span. Replace `if (opts.pickRow) td.appendChild(el('span', 'smk-cell-text', value)); else td.textContent = value;` with `if (this.mode === 'taker') ...`, or pass a `cellBoxes: true` option from `renderTaker`. Add a view test: land, then assert that every `tbody td` holds `.smk-cell-text` or `.smk-cell-btn`. Re-shoot 11_landed with the sheet in view.

### Minor

**m1. The step-3 link and Payroll's question look the same (one look per concept).** `css:55` (`.smk-step-link`: accent, 2px underline) against `css:118` (`.smk-ask .smk-said`: accent, 2px underline, offset 3px).
In 768b/05 "Ring Payroll." in step 3 and "Payroll number?" in the call log share a style. One is a control and the other is a clue. A player may try to click the question, or miss that the step is clickable. The underline also matches the framework's `strong` emphasis (minigames-framework.css:206-210), and that is how the "Call n" heading is drawn.
Fix: keep the underline for emphasis (the question). Give the step-3 control a button look: 2px accent border, raised fill and a trailing "↓", or the `.smk-stop` secondary-button style at min-height 32px. Optionally give the question a pale highlighter fill (for example `background: #e9f3ef`) so it no longer relies on a green close to `.smk-good`.

**m2. The sender's column-heading buttons shrank from 32 to 28px.** `css:83`.
82d5fefaf added `min-height: 28px` to `.smk-th-btn`. Before the rework (c40ca0ce2^:css:46-47) the header buttons inherited 32px, and in sender mode they are the main target ("Click a column heading to strike it out"). The `(pointer: coarse)` block (css:147-150) leaves them out too, so on touch they are 28px against the file's own 44px rule. The m18 CSS pin did not notice.
Fix: scope it with `.smk-root[data-mode="taker"] .smk-th-btn { min-height: 28px }` (taker headers are not buttons anyway), so sender gets 32px back. Add `.smk-th-btn` to the coarse-pointer rule. Extend the m18 test to pin `.smk-th-btn` for sender.

**m3. The end of the reveal takes focus and scroll back from a player who has moved on.** `view:476-481`.
Jotting during the reveal is allowed (only Ring and Stop are locked), and each jot sets `focusKey` to `cell-<key>`. When the reveal ends, `focusKey` is forced to `ring`/`finish` and `scrollLatestCall()` runs. A keyboard player working on the sheet is pulled to Ring, and at 768 the view scrolls down away from the sheet.
Fix: in the last branch of `scheduleReveal`, move focus and scroll only if the player is still on the call heading: `const still = document.activeElement?.dataset?.key === 'call-head' || document.activeElement === document.body;` then `if (still) { this.focusKey = ...; } ... if (still) this.scrollLatestCall();`. Still announce. Add a test: ring with motion on, jot a cell, wait for the reveal to end, and expect focus on `cell-<key>`.

**m4. A held Enter still burns a second call under reduced motion.** `view:541-548`.
Chrome fires `click` on every auto-repeated Enter keydown on a button. Under reduced motion Ring is enabled again at once, so holding Enter for more than about 0.7 s makes a second call. The cooldown also gives no visible sign: Ring looks live and ignores the click.
Fix: on the Ring button, add a `keydown` listener that does `if (e.repeat) e.preventDefault()`. During the cooldown on the instant path, set `ring.disabled = true` and re-enable it with a timer that `cleanup()` clears. Test: dispatch a keydown with `repeat: true` and expect `callsUsed` unchanged.

**m5. Switching row now says nothing, so a player thinks their jots are lost.** `view:227-231`.
The "Changing row clears the pad." note is gone, which is right. A player who clicks another row by mistake now sees an empty pad with no word that the first row's notes are kept, and is likely to jot them again on the wrong row.
Fix: in `doPickRow`, if the row being left had a non-empty pad, set `this.padNote = { text: M.fmt(S.padKept, { name: <first name of the row being left> }), kind: 'info' }` and announce it. `.smk-pad-msg-info` already exists (css:105). Put `padKept: "{name}'s notes are kept. Click {name} to go back."` in the defaults, or in ca11 strings if you want it in-fiction.

**m6. After a row switch, the end panel marks a row Payroll never heard.** `model:162-171`, `model:150-156`.
`reveal()` uses `state.row` and `state.pad`. Stop is allowed after any call, and row changes are still allowed. A player who rang twice as Mandla, clicked Priya and pressed Stop gets "Payroll number? CL-40217. You did not have it." for Priya. With per-row pads this is easier to reach, because switching no longer costs anything.
Fix: store `row` on each log entry in `ringPayroll`. Make `reveal()` use the last entry's `row` and `padColumns` (fall back to `state.row`/`state.pad` when there is no call). Add a model test: ring as A, pick B, stop, and expect the reveal values to be A's.

**m7. "See what happened" is cut off at the bottom edge.** `view:490-497`, `css:128`.
`scrollIntoView({ block: 'end' })` on `.smk-end` aligns the panel's bottom with the scrollport's bottom, but the phone panel's padding and border sit below it. After_r1/1080/11 and 768b/11 both show the button's lower border hidden. The fix log calls it "on the bottom edge".
Fix: add `.smk-end { scroll-margin-bottom: 24px; }`, or scroll `.smk-phone` with `block: 'end'`. Re-shoot.

**m8. At 768 the "pad is full" note is below the fold.** `view:238-240`, `view:339-341`. See 768b/07: the fifth click does nothing anyone can see, because the pad and its note are off screen.
Fix: also mark the refused cell. Briefly add a `.smk-refused` class with a 2px dashed `--smk-bad` border, cleared on the next render, or give the button `aria-describedby` pointing at the note. Alternatively, put the pad-full note in the step-2 chip area, which is in view whenever the sheet is.

**m9. A stray browser focus ring around "Call n" during the reveal.** `view:437-439`.
The heading takes programmatic focus, and Chrome draws its default outline (after_r1/1080/08: a thin box around "Call 1"). That ring is not the house 2px square style, and a mouse player wonders what is selected.
Fix: `.smk-call-head:focus { outline: none; } .smk-call-head:focus-visible { outline: 2px solid var(--smk-ink); outline-offset: 2px; }`.

**m10. Two 4px rules against the 2px border rule.** `css:123` (`.smk-hint` border-left 4px, new; R1 suggested it), `css:52` (`.smk-step-current` 4px bottom, older).
Fix: hint `border-left: 2px solid var(--smk-accent); padding-left: 10px;` (the "Nudge:" label already marks it out). Mark the current step with a 2px accent border on all sides plus the `#e9f3ef` picked-row fill instead of the thicker bottom edge.

**m11. test_sheet_marker now runs on generic copy, and its README is stale.** `scenarios/test_sheet_marker/scenario.json.erb:247-251`, `scenarios/test_sheet_marker/README.md:3`, `defaults:33,54-56`.
The fixture's taker has no params, so it now shows "Sheet marker", "Work the sheet.", "Ring." and no nudges. The fixture can no longer demo or prove the nudges in a live run. The README still says the scene is `play-stage-test` with "Land it"/"Miss it".
Fix: give the fixture a small `taker.strings` block with stub hint1/hint2 (column-free) so the live proof can see a nudge. Rewrite README line 3 to name `sheet-marker` (taker). Optionally make the default goal read as an instruction, for example "Pick a row, jot, ring." ("Work the sheet." says little).

**m12. The fail and stop announcements say "These three" before the list is heard.** `view:519-539`, `view:558-565`, `erb:513-514`.
On out-of-calls the live region says `Call 3: stopped at "Date of birth?" Out of calls. These three were all it took...`, and `stop()` announces the stopped line. A screen-reader user has not heard the three questions in the end panel, and focus jumps to Finish, past the list.
Fix: on an end that is not a landing, append the reveal lines (`r.ask r.value. revealYes/No.`) to the announcement, or move focus to the end panel's `.smk-end-line` (tabindex -1) instead of Finish so the reader reads down the list. Sighted players see the same list, so this leaks nothing.

**m13. Test gaps left.**
- (a) No check of the sheet once the run is over (M1).
- (b) Sender `.smk-th-btn` height (m2). The m18 pin covers only body, goal and `.smk-h`.
- (c) Focus is not checked when the player jots during the reveal (m3).
- (d) A held or repeated Enter (m4).
- (e) Stop after a row switch (m6).
- (f) The tests for R1 m6, m7, m15 and m16 are CSS-source regexes. jsdom cannot lay out, so they pin the rule, not the result. Add three measurements to tools/playtest/ca0_proofs/sheet-marker-proof.mjs (Playwright):
  - a column's `getBoundingClientRect().x` before the pick, after it, and after the end;
  - the height of the sender header button;
  - that `.smk-finish` is fully inside `.smk-body`'s client rect after the landing.

R2: 0B/1M/13m
