# ca11 notepad (sheet-marker, taker mode): delta review R4

Commits reviewed: 74946bba8 (code, CSS, tests, proof) and 3018372c2 (proof y-measure), on video/ca-trailers-15-01, worktree b-ca-trailers-next. Checked against R3 (`ca11_notepad_review_R3.md`, 0B/0M/4m/5n) and `ca11_notepad_fixes_R3.md`.

What I did: read both diffs, the taker view (doPickRow, doToggle, renderSteps, shownRowPad, renderPad, scrollLatestCall), the CSS, the new tests and the layout proof. Looked at the after_r3 shots at 1080 (02, 04, 05, 07, 08, 30, 31) and 768 (07, 09). Measured every shot in both sets by pixel: dialog top and bottom (light surface at x=960) and the y of the table header band (colour #f6f8f7 at x=500). Read only: no servers, no test runs.

Paths: `view` = public/break_escape/js/minigames/sheet-marker/sheet-marker-minigame.js, `css` = public/break_escape/css/sheet-marker-minigame.css, `fw` = public/break_escape/css/minigames-framework.css, `proof` = tools/playtest/ca0_proofs/ca11-sheet-layout-proof.mjs. Shots under `scratchpad/ca11_ux/after_r3/<size>/`.

## R3 findings: fixed?

| R3 | Status | Evidence |
|----|--------|----------|
| m1 refused mark loses to hover/focus | Fixed. | css:92 now covers `:hover` and `:focus-visible` at 0,5,0. 768/07: the Ewa Kowal cell at x 874-970, y 410-443 is a red dashed 2px border on a pale red fill, with the focus outline, while hovered. The proof asserts the computed colour. |
| m2 step-3 control moves the sheet | **Half fixed.** The chip no longer grows (link 22px line, no border, rendered but disabled mid-call), so the title-to-table distance is constant. The sheet still moves under the pointer, because the dialog re-centres (M1). | 1080: header band y 351 (04), 367 (05). |
| m3 stopped screen shows the other person | Fixed. | 1080/31: pad name Mandla Dube, "1. Hours: 41", highlighted row Mandla, no "Click cells" line. `shownRowPad` (view:328-333), `!over` gate (view:364). Test covers it (Stop after a row switch). |
| m4 focus-after-reveal test | Fixed. Real timers, motion on, asserts `active().dataset.key === 'cell-rate'` and the live text. | vtest R3 m4. |
| n1 pale fill spans the question | Fixed. | css:125 `flex: 0 1 auto`; 768/09: the fill hugs "Payroll number?". |
| n2 arrow read aloud | Fixed. | css:57 `content: ' \2193' / ''`. Glyph shows in GNF (768/07, 1080/08). |
| n3 link name | Fixed. | view:309 `aria-label="Go to Ring Payroll"`. It contains the visible text, so label-in-name holds. |
| n4 dead rule | Fixed. | Removed; the test asserts it is gone. |
| n5 step 3 current after the run | Fixed. | view:290-296; 1080/31 shows no current chip, "Ring Payroll." ticked. No `aria-current` once over. |
| R1 21 X then reopen | Owner decision. Not ruled on. | |

## Rules check

- Pixel font: no new `font-family`. Link uses `font: inherit`.
- Borders and radius: link border 0, radius 0, new refused border 2px dashed. Focus outlines 3px (outlines, not borders). No radius anywhere in the delta.
- X closes: untouched, visible top right in every shot (1080: x 1478-1507, y 62-90 at the top of the dialog, moving with it). No Cancel added.
- textContent only, no innerHTML in the delta. UK English in the new strings.
- Screen reader: the disabled link keeps its name and is announced as unavailable during the call. `aria-current` moves correctly, and is absent once over. The `(done)` marker is added to all three steps after the run.

## Blocker

None.

## Major

**M1. The whole dialog moves vertically as its content changes, so the sheet moves under the pointer. R3 m2's symptom is still there at 1920x1080, and the proof cannot see it.** `fw:3-22` (container is `justify-content: safe center`), `css:169`, `view:364` (padEmpty line), `proof:47`.

Cause confirmed. The game container is `height: auto` inside a flex column that centres it vertically (fw:22, fw:607-612). Anything that changes its content height moves the top edge by half the change. At 1080 the dialog is far below its cap (`max-height: calc(100% - 40px)`), so every change moves the sheet. At 768 the dialog is already at its cap (52 to 715 in every shot), so nothing moves, only the body's own scroll.

Measured at 1920x1080 (dialog top; table header band y):

| Step | Dialog top | Header y | Shift | Cause |
|---|---|---|---|---|
| 02 notepad open, no row | 85 | 367 | | |
| 04 row picked | 69 | 351 | -16 | pad lines, padEmpty and padReason notes appear (+32px body) |
| 05 first jot | 85 | 367 | +16 | padEmpty goes (-32px body). This is the one the orchestrator found. |
| 06 pad full | 85 | 367 | 0 | |
| 07 fifth click | 58 | 340 | -27 | red "The pad is full..." message, 2 lines (+54px body) |
| 08 Ring pressed | 85 | 367 | +27 | message cleared |
| 09 after call 1 | 67 | 349 | -18 | log grows |
| 10 after call 2 | 52 | 192 | -157 | cap reached, body scrolls |
| 30 row switch (stopped test) | 54 | 336 | | "kept" note plus padEmpty on a blank pad |

So the first jot moves the table 16px down, and so does every later state change. Rows are 34px pitch, so 16px is half a row and 27px is nearly a row: the cell the player just clicked slides out from under the pointer, and the next click at the same spot picks the row above or below. The R3 fix log noticed the 16px on 1080/05 and dismissed it ("the dialog is centred so it moves 16px as a whole; title-to-table distance is 272px in both"). That distance is not what the pointer sees.

The orchestrator's diagnosis is right and incomplete: padEmpty (view:364) is one of five sources. Reserving its space would fix 04/05 only, and the 07/08 message (+54px) and the log growth would remain. Fixing the cause is better.

Fix (anchor the top, which removes every case at once). In css, replace line 169 with:

```
.minigame-container.minigame-framed[data-minigame="sheet-marker"] { justify-content: flex-start; }
.minigame-container.minigame-framed[data-minigame="sheet-marker"] > .minigame-game-container { width: min(1180px, 96vw); margin: 20px auto 0; }
```

20px is where the capped dialog already sits (768: frame top about 20), so the 768 look does not change, and `max-height: calc(100% - 40px)` still leaves 20px at the bottom. Check that `.minigame-container` has no padding of its own that changes this (fw:3-30 shows none). The dialog then grows downward only, and the table stays at the same viewport y through pick, jots, the pad-full message, the row-switch note and the reveal, until the body starts to scroll (point below). If the owner prefers, a `min-height: calc(100% - 40px)` on the game container also works, but leaves a tall empty frame in the early states, so anchoring is better.

After the change re-shoot 1080 04, 05, 07, 08, 09 and check that the header band y is identical in all of them (expect about 351 to 367 minus the 16px of top change, whichever it settles at, the same in all five).

**Why the proof passed, and what to change: see m1.**

## minor

**m1. The proof checks the wrong size and the wrong coordinate, so it cannot catch M1.** `proof:46-47`, `proof:67`.
`proof:46` sets 1366x768 before the y check, which is the one size at which the dialog cannot move (it is at its cap). `ty()` then subtracts the body's top and adds `scrollTop`, so even a dialog move cancels out (body and sheet move together). The first run failing at 3018372c2's parent was the proof being right (it measured viewport y and saw the body scroll after the call); the follow-up then hid that along with the real shift.
Fix: `ty()` returns `{ y: Math.round(tr.getBoundingClientRect().y), scroll: Math.round(body.scrollTop) }` with no body offset. Run the sequence at both 1920x1080 and 1366x768. Require `y` identical through pick, jots, a refused fifth jot (add: it shows the 54px message), a row switch with a kept note, and mid-call; for after-call allow a difference only equal to the change in `scroll` (see n3). Add a first-jot check by itself (`y` before and after the first jot), since that is the reported case.

**m2. The step chip's hover fill covers the whole chip, but only the inner link is clickable.** `css:50` (li has `padding: 2px 10px`), `css:56`, `css:58`.
The hover rule fills the li (accent, white text) including its 10px side and 2px top and bottom padding, while the button is `width: 100%` of the content box. A pointer on the chip edge sees the pressed look, and the click does nothing. 
Fix: `.smk-step-current:has(.smk-step-link) { padding: 0; }` and `.smk-step-link { padding: 2px 10px; }`. The link line stays 22px, so the chip height does not change (keep 22px line-height, so total is 26px as the li had). Check with the chip height assertion in the proof.

## nit

**n1. The disabled step-3 link keeps its arrow and its current-step look mid-call.** 1080/08: "Ring Payroll. ↓" in the accent chip while the Ring button below is greyed. The arrow invites a click that does nothing. Fix: `.smk-step-link:disabled::after { content: ''; }`.

**n2. The chip's hover look is the jotted-cell look.** `css:58` against `css:90`. Accent fill with white text is what a jotted cell and the Ring button wear (1080/07: the green cells). The fix log says it differs from the pale fill of a pressed cell, but the pale fill is not what a jotted cell uses. This is close to "one look per concept" without breaking it, since the chip does lead to the Ring button. Fix if it bothers: use the 2px accent border plus the pale fill that the current step already has, and add only an underline on hover.

**n3. The reveal's auto-scroll moves the sheet too (intended, but worth knowing).** `view:522`. 768/09: after call 1 the table header is scrolled off the top (header band at y 334 in 08, not visible in 09) and the notepad is half under the fold. At 1080 call 2 scrolls it up 157px (header 349 to 192). This brings the feedback into view, which is the point. With the anchor in M1 this is the only remaining sheet movement, and it happens after the call ends, not under a click. No action, unless the owner wants the sheet to stay put: then scroll only the log pane, not the body.

## Other places the sheet moves, and how M1's fix covers them

- Pad filling up: no move on jots 2 to 4 (06 equals 05). The fifth-click message moves it by 27px (07), covered by M1.
- Call start and end: start is steady (08 equals 06); end moves by -18, then scroll (09, 10). M1 plus n3.
- Row switch: 04 to 30 differ by -15 (the kept note adds a line). M1.
- End of the run: the end panel and its scroll move the sheet by design (31, header y 198). n3.
- Stop: pad and sheet now stay on the ringing row, no jump (m3 fixed).

## Verdict

Not clean. R4: 0B/1M/2m/3n. Nothing leaks and the R3 m1, m3, m4 and all nits are fixed, but R3 m2 is not: at 1920x1080 the first jot still moves the table 16px under the pointer, and four other state changes do the same (-16, +16, -27, +27, -18). One CSS change (anchor the dialog to the top, css:169) fixes it, and the proof needs to measure viewport y at both sizes (m1) or it will pass again. After those, a Sonnet check of 1080 04, 05, 07, 08, 09 (the header band y identical) and the proof at both sizes should be enough.
