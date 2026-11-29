# ca11 notepad: R3 build review fixes

Review: tmp/handover/ca0/ca11_notepad_review_R3.md (0B/0M/4m/5n). Branch video/ca-trailers-15-01.
Code commit: 74946bba8. Proof y-measure follow-up: 3018372c2. This log: next commit.

| Finding | Status | Fix |
|---|---|---|
| m1 refused mark loses to hover/focus | Fixed, 74946bba8 | `.smk-cell-btn.smk-jot.smk-refused` plus `:hover` and `:focus-visible` variants set the 2px dashed red border and a pale red fill. Layout proof fills the pad, hovers and clicks a fifth cell and asserts computed `borderTopColor` rgb(164, 38, 44), dashed, while hovered. |
| m2 step-3 control shifts the sheet | Fixed, 74946bba8 | The chip is the control: link has no border, 0 padding, 22px line, transparent. Rendered but `disabled` during the reveal (no element swap). Hover is the inverse (accent fill, white text), unlike the pale fill of a pressed cell. Proof asserts the first row's y (in body coordinates) is identical after pick, after jots, mid-call and after the call, plus link border 0, height under 25px, disabled mid-call. |
| m3 stopped screen shows the other person | Fixed, 74946bba8 | New `shownRowPad()`: once the run is over, sheet highlight, pad name and pad lines come from the last call's `row` and `padColumns`. `padEmpty` note gated with `!over`. View test (Stop after a row switch) checks pad name, `.smk-row-picked`, pad item, no "Click cells" note. |
| m4 focus-after-reveal test | Fixed, 74946bba8 | Real-timer test with motion on: jot a cell mid-reveal, wait, focus stays on that cell and the call is still announced. Also a test that the step link is rendered and disabled mid-reveal. |
| n1 pale fill on the question | Fixed, 74946bba8 | `.smk-ask .smk-said { flex: 0 1 auto }`: the fill hugs the phrase. Tokens not introduced. |
| n2 arrow read aloud | Fixed, 74946bba8 | `content: ' \2193' / ''`. GNF has U+2193 (tools/fonts/build_gnf_bitmap.py:77). |
| n3 link name | Fixed, 74946bba8 | `aria-label="Go to Ring Payroll"`. |
| n4 dead taker `.smk-th-btn` rule | Fixed, 74946bba8 | Removed; test asserts it is gone. |
| n5 step 3 stays current after the run | Fixed, 74946bba8 | When over, no step is current and all three read as done (no aria-current). |
| R1 21 (X then reopen) | Untouched (owner decision) | |

## Tests

- social-sheet-marker-view 51/51 (3 new), with social-sheet-marker and social-ca11-scoring: 80 total, 0 failed (before the new tests were counted: 79 + 1 fixed).
- `bin/test-js`: Files: 1173 passed, 0 failed, 1173 total.
- Scenario not touched, validator not re-run.

## Proofs (keyless :3456, headless)

- ca11-sheet-layout-proof.mjs on fresh game 14527: 21/21 checks, PASS, no page errors. The first run (game 14526) failed only the y check because it measured viewport y while the body scrolled after the call; the proof now measures in body coordinates (3018372c2). The two `interact-failed` lines in its log are the proof's own re-open step and match R2.
- sheet-marker-proof.mjs landed (KIOSK=training_kiosk, game 14536): PASS, ERRS [], reload after finish stays on the flip stage. (An earlier run was killed by my own 150s timeout, not a failure.)
- Output: scratchpad/ca11_ux/proof_r3/.

## Shots

scratchpad/ca11_ux/after_r3/{1080,768}/ (18 each). Note: the shot script's sed only swapped the first `after_r2` per line, so the r3 shots were first written over the same names in after_r2 and then copied to after_r3. after_r2 no longer holds the R2 images.
Looked at: 768/07 (refused cell: red dashed border and pale red fill with the black focus outline, hovered), 1080/04 and 1080/05 (the dialog is centred so it moves 16px as a whole; title-to-table distance is 272px in both, the chip is the same height with and without the link), 1080/31 (stopped: pad and sheet are the ringing row, no "Click cells" line, all three steps ticked, question phrase highlight hugs the text).
