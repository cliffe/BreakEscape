# ca11 notepad: R2 build review fixes

Review: tmp/handover/ca0/ca11_notepad_review_R2.md (0B/1M/13m). Branch video/ca-trailers-15-01.
Fix commit: 54362a672 (code, CSS, unit tests, fixture). Proof script and this log: follow-up commit (see git log).

| Finding | Fix |
|---|---|
| M1 | `buildTable` takes `cellBoxes`; `renderTaker` always passes it, so every plain cell holds `.smk-cell-text` after a landing, a stop and out-of-calls. View tests check `tbody td` boxes after a landing and after a stop. 54362a672 |
| m1 | Step-3 link is a button look (2px accent border, raised fill, trailing arrow, 32px high), no underline. Payroll's question keeps the 2px underline, now ink text on a pale `#e9f3ef` fill so it no longer leans on green. Test pins both. 54362a672 |
| m2 | `.smk-th-btn` back to 32px for the sender; 28px only under `[data-mode="taker"]`; `.smk-th-btn` added to the coarse-pointer 44px rule. Proof measures sender header buttons. 54362a672 |
| m3 | End of the reveal moves focus and scrolls only if focus is still on the call heading or body. Announces either way. Code only; no jsdom test (a mid-reveal jot needs real timers and focus; covered by reading). 54362a672 |
| m4 | Ring cancels auto-repeat keydown (`e.repeat`). Test dispatches a repeat keydown. Skipped: the visible cooldown state on the instant path, because disabling Ring while it holds focus drops focus to the body. |
| m5 | Leaving a row that has notes shows "{name}'s notes are kept. Click {name} to go back." in the pad message, announced. `padKept` in the engine defaults (generic wording, first name only). Test added; the older row-switch test now expects the note. 54362a672 |
| m6 | Each log entry stores its `row`; `reveal()` uses the last call's row and pad, so the end panel marks only what Payroll heard. Model test (ring as A, pick B, stop) and a view test. 54362a672 |
| m7 | `.smk-end { scroll-margin-bottom: 24px }`. Landed and stopped shots at 1080 and 768 show the button's border whole. 54362a672 |
| m8 | A refused jot (pad full) puts a dashed red 2px edge on that cell for one render, so it shows even with the pad off screen. Test added. 54362a672 |
| m9 | `.smk-call-head:focus` has no browser outline; `:focus-visible` gets a 2px square one. 54362a672 |
| m10 | Nudge rule is 2px; the current step is a 2px accent border with the pale fill (no 4px edge). Test: no border above 2px (focus outlines excepted). 54362a672 |
| m11 | test_sheet_marker taker has two stub nudges in its own `taker.strings`; README now names `sheet-marker` (taker). Generic copy kept for everything else. 54362a672 |
| m12 | Out-of-calls and Stop announcements now include the end panel's list ("Payroll number? CL-... You did not have it."). Test on the out-of-calls path. 54362a672 |
| m13 a-e | Tests added: boxes after landing and stop (a), sender header buttons (b, in the proof and a CSS pin), repeat Enter (d), stop after a row switch (e). (c) is skipped as m3 above. |
| m13 f | `tools/playtest/ca0_proofs/ca11-sheet-layout-proof.mjs` now measures in a real browser at 1920x1080 and 1366x768: computed cell padding after landing and after stop, column spacing before and after the first pick and after the run, finish button inside the body and 44px high, no sideways scroll, nudge and step borders 2px, sender header button height 32px. |
| R1 21 (X then reopen) | Still an owner decision; untouched. |

Changing-row note, borders, one-look-per-concept and the fixture are covered by m5, m10, m1 and m11.

## Tests

- `bin/test-js`: Files: 1173 passed, 0 failed, 1173 total.
- social-sheet-marker 20/20, social-sheet-marker-view 48/48, social-ca11-scoring 9/9.
- `scripts/validate_scenario.rb scenarios/ca11_misdirected_data/scenario.json.erb --strict-social`: 0 errors, 1 warning (desk boxes, pre-existing).
- ca11-sheet-layout-proof.mjs (game 14523, :3456, headless, DISPLAY unset): 17/17 checks, PASS, no page errors. sheet-marker-proof.mjs landed with KIOSK=training_kiosk against ca11 (game 14522): PASS, ERRS []. Output in scratchpad/ca11_ux/proof_r2/.

## Shots

scratchpad/ca11_ux/after_r2/{1080,768}/ (1920x1080 and 1366x768): happy (04-12, 11_landed), fail (20-22), stop after a row switch (30, 31_stopped). Landed and stopped shots: sheet padded, button whole, the stopped end panel lists the row that rang (Mandla), not the row picked after.
